import { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Plus, Search, Download, Eye, ToggleLeft, ToggleRight, Trash2,
  ChevronLeft, ChevronRight, RefreshCw, X,
} from 'lucide-react';
import { usersAPI } from '../lib/api';
import { pageVariants, staggerContainer, staggerItem } from '../lib/animations';
import Badge from '../components/ui/Badge';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { useToast } from '../hooks/useToast';

const PAGE_SIZE = 20;

/* ── Helpers ─────────────────────────────────────────────────────────────── */
function userInitials(u) {
  const name = u.full_name || u.email || '?';
  return name.split(/[\s@]/).map(w => w[0]).filter(Boolean).join('').slice(0, 2).toUpperCase();
}

function relativeTime(dateStr) {
  if (!dateStr) return '—';
  const diffMs  = Date.now() - new Date(dateStr).getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1)    return 'just now';
  if (diffMin < 60)   return `${diffMin}m ago`;
  const diffH = Math.floor(diffMin / 60);
  if (diffH < 24)     return `${diffH}h ago`;
  const diffD = Math.floor(diffH / 24);
  if (diffD < 7)      return `${diffD}d ago`;
  return dateStr.slice(0, 10);
}

/* skeleton shimmer */
const SKEL_CSS = `@keyframes skelShimmer{0%{background-position:200% 0}100%{background-position:-200% 0}}@keyframes spin{to{transform:rotate(360deg)}}`;
function Skel({ w = '100%', h = 14, radius = 4 }) {
  return (
    <div style={{
      width: w, height: h, borderRadius: radius,
      background: 'linear-gradient(90deg,#F3F4F6 25%,#E9EAEC 50%,#F3F4F6 75%)',
      backgroundSize: '200% 100%', animation: 'skelShimmer 1.4s infinite',
    }} />
  );
}

function SkeletonRow({ isLast }) {
  return (
    <tr style={{ borderBottom: isLast ? 'none' : '1px solid var(--border-subtle)', height: 56 }}>
      <td style={{ padding: '0 16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ width: 34, height: 34, borderRadius: '50%', background: '#E9EAEC', flexShrink: 0 }} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <Skel w={120} h={12} />
            <Skel w={160} h={10} />
          </div>
        </div>
      </td>
      {[80, 70, 80, 90, 50, 40, 60].map((w, i) => (
        <td key={i} style={{ padding: '0 16px' }}><Skel w={w} /></td>
      ))}
    </tr>
  );
}

/* ── Small stat box ──────────────────────────────────────────────────────── */
function MiniStat({ label, value, valueColor, loading }) {
  return (
    <motion.div variants={staggerItem} style={{
      background: '#FFFFFF', border: '1px solid rgba(0,0,0,0.12)',
      borderRadius: 'var(--radius-lg)', padding: '16px 20px', flex: 1,
      boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
    }}>
      <div style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>
        {label}
      </div>
      {loading
        ? <Skel w="60%" h={28} radius={6} />
        : <div style={{ fontSize: 24, fontWeight: 700, color: valueColor ?? 'var(--text-primary)', fontFamily: 'var(--font-mono)' }}>{value}</div>
      }
    </motion.div>
  );
}

/* ── Pill group ──────────────────────────────────────────────────────────── */
function PillGroup({ options, active, onSelect }) {
  return (
    <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
      {options.map(o => (
        <button key={o.value} onClick={() => onSelect(o.value)} style={{
          padding: '5px 12px', borderRadius: 20, fontSize: 12, cursor: 'pointer',
          fontFamily: 'var(--font-mono)',
          background: active === o.value ? '#0A0A0A'         : 'var(--bg-elevated)',
          color:      active === o.value ? '#FFFFFF'          : 'var(--text-secondary)',
          border:     active === o.value ? 'none'             : '1px solid var(--border-base)',
          fontWeight: active === o.value ? 600                : 400,
          transition: 'all 0.12s',
        }}>{o.label}</button>
      ))}
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════════════ */
export default function UsersPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { toast } = useToast();

  const [users,        setUsers]        = useState([]);
  const [total,        setTotal]        = useState(0);
  const [totalPages,   setTotalPages]   = useState(1);
  const [loading,      setLoading]      = useState(true);
  const [error,        setError]        = useState('');
  const [page,         setPage]         = useState(1);
  const [search,       setSearch]       = useState(() => searchParams.get('search') || '');
  const [roleFilter,   setRoleFilter]   = useState('');
  const [statusFilter, setStatusFilter] = useState('');   // '' | 'true' | 'false'

  /* summary counts (from full-list or cached) */
  const [summaryStats, setSummaryStats] = useState({ total: 0, active: 0, inactive: 0, admins: 0 });

  /* confirm dialog */
  const [confirmOpen,   setConfirmOpen]   = useState(false);
  const [confirmConfig, setConfirmConfig] = useState({ title: '', message: '', onConfirm: () => {} });
  function openConfirm(cfg) { setConfirmConfig(cfg); setConfirmOpen(true); }

  /* add user modal */
  const [addUserOpen, setAddUserOpen] = useState(false);

  /* ── Fetch ───────────────────────────────────────────────────────────── */
  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { page, page_size: PAGE_SIZE };
      if (search)                     params.search    = search;
      if (roleFilter)                 params.role      = roleFilter;
      if (statusFilter === 'true')    params.is_active = true;
      if (statusFilter === 'false')   params.is_active = false;

      const res = await usersAPI.getAll(params);
      const data = res.data;
      setUsers(data.users);
      setTotal(data.total);
      setTotalPages(data.total_pages ?? Math.ceil(data.total / PAGE_SIZE));

      /* update summary stats only when no filter is active */
      if (!search && !roleFilter && statusFilter === '') {
        const active   = data.users.filter(u => u.is_active).length;
        const inactive = data.users.length - active;
        const admins   = data.users.filter(u => u.role === 'admin').length;
        setSummaryStats({ total: data.total, active, inactive, admins });
      }
    } catch (err) {
      setError('Failed to load users.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [page, search, roleFilter, statusFilter]);

  useEffect(() => { fetchUsers(); }, [fetchUsers]);

  /* reset to page 1 when filters change */
  function applySearch(val)  { setSearch(val);  setPage(1); }
  function applyRole(val)    { setRoleFilter(val);   setPage(1); }
  function applyStatus(val)  { setStatusFilter(val); setPage(1); }

  /* ── Handlers ────────────────────────────────────────────────────────── */
  const handleRoleChange = async (userId, newRole) => {
    try {
      await usersAPI.changeRole(userId, newRole);
      fetchUsers();
      toast.success('Role updated');
    } catch (err) {
      console.error('Role change failed:', err);
      toast.error('Failed to change role');
    }
  };

  const handleDeleteUser = async (user) => {
    openConfirm({
      title:          'Delete User',
      message:        `Permanently delete ${user.full_name || user.email}? This cannot be undone. Their portfolio and upgrade requests will also be removed.`,
      confirmLabel:   'Delete',
      confirmVariant: 'danger',
      onConfirm: async () => {
        try {
          await usersAPI.deleteUser(user.id);
          fetchUsers();
          toast.success(`User ${user.email} deleted`);
        } catch (err) {
          toast.error(err?.response?.data?.detail || 'Failed to delete user');
        }
      },
    });
  };

  const handleExportCSV = () => {
    if (!users.length) { toast.error('No users to export'); return; }
    const headers = ['ID', 'Email', 'Full Name', 'Role', 'Status', 'Verified', 'Joined'];
    const rows = users.map(u => [
      u.id,
      u.email,
      u.full_name || '',
      u.role,
      u.is_active ? 'active' : 'inactive',
      u.is_verified ? 'yes' : 'no',
      u.created_at ? u.created_at.slice(0, 10) : '',
    ]);
    const csv = [headers, ...rows].map(r => r.map(v => `"${v}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href = url; a.download = `nexus_users_${new Date().toISOString().slice(0,10)}.csv`;
    a.click(); URL.revokeObjectURL(url);
    toast.success('CSV exported');
  };

  const handleToggleStatus = async (user) => {
    const action = user.is_active ? 'Disable' : 'Enable';
    openConfirm({
      title:          `${action} User`,
      message:        `Are you sure you want to ${action.toLowerCase()} ${user.full_name || user.email}?`,
      confirmLabel:   action,
      confirmVariant: user.is_active ? 'danger' : 'default',
      onConfirm: async () => {
        try {
          await usersAPI.toggleStatus(user.id);
          fetchUsers();
          toast.success(`User ${action.toLowerCase()}d`);
        } catch (err) {
          console.error('Status toggle failed:', err);
          toast.error('Failed to update status');
        }
      },
    });
  };

  /* ── Pagination helpers ──────────────────────────────────────────────── */
  function pageNumbers() {
    const nums = [];
    if (totalPages <= 6) {
      for (let i = 1; i <= totalPages; i++) nums.push(i);
    } else {
      nums.push(1, 2);
      if (page > 3) nums.push('...');
      if (page > 2 && page < totalPages - 1) nums.push(page);
      if (page < totalPages - 2) nums.push('...');
      nums.push(totalPages - 1, totalPages);
    }
    return [...new Set(nums)];
  }

  const startEntry = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const endEntry   = Math.min(page * PAGE_SIZE, total);

  /* ── Styles ──────────────────────────────────────────────────────────── */
  const monoSm = { fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text-muted)' };
  const inputStyle = {
    padding: '8px 12px 8px 34px', background: '#FFFFFF',
    border: '1px solid var(--border-base)', borderRadius: 'var(--radius-md)',
    fontSize: 13, color: 'var(--text-primary)', outline: 'none',
    width: 220, fontFamily: 'inherit',
  };

  const ROLE_PILLS   = [
    { label: 'All',     value: '' },
    { label: 'admin',   value: 'admin' },
    { label: 'analyst', value: 'analyst' },
    { label: 'trader',  value: 'trader' },
  ];
  const STATUS_PILLS = [
    { label: 'All',      value: '' },
    { label: 'Active',   value: 'true' },
    { label: 'Inactive', value: 'false' },
  ];

  /* ══════════════════════════════════════════════════════════════════════ */
  return (
    <motion.div variants={pageVariants} initial="initial" animate="animate" exit="exit">
      <style>{SKEL_CSS}</style>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 24 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700, color: 'var(--text-primary)', fontFamily: 'var(--font-display)' }}>Users</h1>
          <p style={{ margin: '5px 0 0', fontSize: 13, color: 'var(--text-secondary)' }}>
            {loading ? 'Loading…' : `${total.toLocaleString()} registered accounts`}
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            onClick={() => fetchUsers()}
            disabled={loading}
            style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '10px 16px', background: 'none', border: '1px solid var(--border-base)', borderRadius: 'var(--radius-md)', fontSize: 13, fontWeight: 500, cursor: loading ? 'not-allowed' : 'pointer', color: 'var(--text-secondary)' }}
            onMouseEnter={e => { if (!loading) e.currentTarget.style.background = 'var(--bg-hover)'; }}
            onMouseLeave={e => { e.currentTarget.style.background = 'none'; }}>
            <RefreshCw size={14} style={{ animation: loading ? 'spin 1s linear infinite' : 'none' }} />
            Refresh
          </button>
          <button onClick={() => setAddUserOpen(true)} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '10px 18px', background: '#0A0A0A', color: '#FFFFFF', border: 'none', borderRadius: 'var(--radius-md)', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}
            onMouseEnter={e => e.currentTarget.style.background = '#1A1A1A'}
            onMouseLeave={e => e.currentTarget.style.background = '#0A0A0A'}>
            <Plus size={15} /> Add User
          </button>
        </div>
      </div>

      {/* Error banner */}
      {error && (
        <div style={{ marginBottom: 16, padding: '12px 16px', background: 'var(--negative-bg)', border: '1px solid var(--negative-border)', borderRadius: 'var(--radius-md)', fontSize: 13, color: 'var(--negative)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          {error}
          <button onClick={fetchUsers} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 12, color: 'var(--negative)', fontWeight: 600 }}>Retry</button>
        </div>
      )}

      {/* Stats row */}
      <motion.div variants={staggerContainer} initial="initial" animate="animate"
        style={{ display: 'flex', gap: 16, marginBottom: 20 }}>
        <MiniStat label="Total Users" value={summaryStats.total}                   loading={loading && summaryStats.total === 0} />
        <MiniStat label="Active"      value={summaryStats.active}   valueColor="var(--positive)" loading={loading && summaryStats.total === 0} />
        <MiniStat label="Inactive"    value={summaryStats.inactive} valueColor="var(--negative)" loading={loading && summaryStats.total === 0} />
        <MiniStat label="Admins"      value={summaryStats.admins}                  loading={loading && summaryStats.total === 0} />
      </motion.div>

      {/* Filter row */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
        {/* Search */}
        <div style={{ position: 'relative', flexShrink: 0 }}>
          <Search size={13} color="var(--text-muted)" style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
          <input
            value={search}
            onChange={e => applySearch(e.target.value)}
            placeholder="Search users..."
            style={inputStyle}
          />
        </div>

        {/* Pills */}
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', flex: 1, justifyContent: 'center' }}>
          <PillGroup options={ROLE_PILLS}   active={roleFilter}   onSelect={applyRole} />
          <div style={{ width: 1, background: 'var(--border-subtle)' }} />
          <PillGroup options={STATUS_PILLS} active={statusFilter} onSelect={applyStatus} />
        </div>

        {/* Export */}
        <button onClick={handleExportCSV} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 14px', background: 'none', border: '1px solid var(--border-base)', borderRadius: 'var(--radius-md)', fontSize: 13, cursor: 'pointer', color: 'var(--text-secondary)', flexShrink: 0 }}
          onMouseEnter={e => { e.currentTarget.style.background = 'var(--bg-hover)'; e.currentTarget.style.color = 'var(--text-primary)'; }}
          onMouseLeave={e => { e.currentTarget.style.background = 'none'; e.currentTarget.style.color = 'var(--text-secondary)'; }}>
          <Download size={13} /> Export CSV
        </button>
      </div>

      {/* Table */}
      <div style={{ background: '#FFFFFF', border: '1px solid rgba(0,0,0,0.12)', borderRadius: 'var(--radius-lg)', overflow: 'hidden', marginBottom: 16, boxShadow: '0 1px 3px rgba(0,0,0,0.06)' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ background: 'var(--bg-surface)', borderBottom: '1px solid var(--border-subtle)' }}>
              {['USER', 'ROLE', 'STATUS', 'JOINED', 'VERIFIED', 'ACTIONS'].map(h => (
                <th key={h} style={{ padding: '10px 16px', textAlign: 'left', fontSize: 10, fontWeight: 600, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.05em', whiteSpace: 'nowrap' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: 8 }).map((_, i) => (
                <SkeletonRow key={i} isLast={i === 7} />
              ))
            ) : users.length === 0 ? (
              <tr>
                <td colSpan={6} style={{ padding: '56px 16px', textAlign: 'center' }}>
                  <div style={{ fontSize: 14, color: 'var(--text-muted)', marginBottom: 6 }}>No users found</div>
                  {(search || roleFilter || statusFilter) && (
                    <button
                      onClick={() => { applySearch(''); applyRole(''); applyStatus(''); }}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 13, color: 'var(--text-secondary)', textDecoration: 'underline' }}>
                      Clear filters
                    </button>
                  )}
                </td>
              </tr>
            ) : users.map((user, i) => (
              <UserRow
                key={user.id}
                user={user}
                isLast={i === users.length - 1}
                onView={() => navigate(`/users/${user.id}`)}
                onToggle={() => handleToggleStatus(user)}
                onDelete={() => handleDeleteUser(user)}
                onRoleChange={(newRole) => handleRoleChange(user.id, newRole)}
                onClick={() => navigate(`/users/${user.id}`)}
              />
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {!loading && total > 0 && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={monoSm}>Showing {startEntry}–{endEntry} of {total.toLocaleString()} users</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
              style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '6px 12px', background: 'none', border: '1px solid var(--border-base)', borderRadius: 'var(--radius-md)', fontSize: 12, cursor: page === 1 ? 'default' : 'pointer', color: page === 1 ? 'var(--text-muted)' : 'var(--text-primary)', opacity: page === 1 ? 0.5 : 1 }}>
              <ChevronLeft size={13} /> Previous
            </button>

            {pageNumbers().map((p, i) => (
              <button key={i} onClick={() => typeof p === 'number' && setPage(p)} disabled={p === '...'}
                style={{
                  width: 32, height: 32, display: 'flex', alignItems: 'center', justifyContent: 'center',
                  background: page === p ? '#0A0A0A' : 'none',
                  color:  page === p ? '#FFFFFF' : p === '...' ? 'var(--text-muted)' : 'var(--text-secondary)',
                  border: page === p ? 'none'    : '1px solid var(--border-base)',
                  borderRadius: 'var(--radius-md)', fontSize: 12,
                  fontFamily: 'var(--font-mono)', cursor: p === '...' ? 'default' : 'pointer',
                  fontWeight: page === p ? 700 : 400,
                }}>{p}</button>
            ))}

            <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages || totalPages === 0}
              style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '6px 12px', background: 'none', border: '1px solid var(--border-base)', borderRadius: 'var(--radius-md)', fontSize: 12, cursor: (page === totalPages || totalPages === 0) ? 'default' : 'pointer', color: (page === totalPages || totalPages === 0) ? 'var(--text-muted)' : 'var(--text-primary)', opacity: (page === totalPages || totalPages === 0) ? 0.5 : 1 }}>
              Next <ChevronRight size={13} />
            </button>
          </div>
        </div>
      )}

      {/* Add User Modal */}
      <AddUserModal
        open={addUserOpen}
        onClose={() => setAddUserOpen(false)}
        onCreated={() => { setAddUserOpen(false); fetchUsers(); }}
        toast={toast}
      />

      {/* Confirm dialog */}
      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={confirmConfig.onConfirm}
        title={confirmConfig.title}
        message={confirmConfig.message}
        confirmLabel={confirmConfig.confirmLabel}
        confirmVariant={confirmConfig.confirmVariant}
      />
    </motion.div>
  );
}

/* ── UserRow ─────────────────────────────────────────────────────────────── */
function UserRow({ user, isLast, onView, onToggle, onDelete, onRoleChange, onClick }) {
  const [hovered, setHovered] = useState(false);
  const monoCell = { fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text-muted)' };

  const displayName = user.full_name || user.email;

  return (
    <tr
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        borderBottom: isLast ? 'none' : '1px solid var(--border-subtle)',
        background: hovered ? 'var(--bg-surface)' : '#FFFFFF',
        cursor: 'pointer', transition: 'background 0.1s', height: 56,
      }}
    >
      {/* User cell */}
      <td style={{ padding: '0 16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ width: 34, height: 34, borderRadius: '50%', background: '#0A0A0A', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, fontWeight: 700, color: '#FFFFFF' }}>
              {userInitials(user)}
            </span>
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-primary)', lineHeight: 1.2 }}>{displayName}</div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 200 }}>{user.email}</div>
          </div>
        </div>
      </td>

      {/* Role */}
      <td style={{ padding: '0 16px' }} onClick={e => e.stopPropagation()}>
        <RolePicker role={user.role} onChange={onRoleChange} />
      </td>

      {/* Status */}
      <td style={{ padding: '0 16px' }}>
        <Badge variant={user.is_active ? 'success' : 'danger'}>
          {user.is_active ? 'active' : 'inactive'}
        </Badge>
      </td>

      {/* Joined */}
      <td style={{ padding: '0 16px', ...monoCell, whiteSpace: 'nowrap' }}>
        {relativeTime(user.created_at)}
      </td>

      {/* Verified */}
      <td style={{ padding: '0 16px' }}>
        <Badge variant={user.is_verified ? 'success' : 'warning'}>
          {user.is_verified ? 'verified' : 'pending'}
        </Badge>
      </td>

      {/* Actions */}
      <td style={{ padding: '0 12px' }} onClick={e => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 2, opacity: hovered ? 1 : 0.4, transition: 'opacity 0.15s' }}>
          <IconBtn icon={Eye} onClick={onView} title="View user" />
          <IconBtn
            icon={user.is_active ? ToggleRight : ToggleLeft}
            color={user.is_active ? 'var(--positive)' : 'var(--text-muted)'}
            hoverColor={user.is_active ? 'var(--negative)' : 'var(--positive)'}
            hoverBg="var(--bg-hover)"
            onClick={onToggle}
            title={user.is_active ? 'Disable user' : 'Enable user'}
          />
          <IconBtn
            icon={Trash2}
            color="var(--text-muted)"
            hoverColor="var(--negative)"
            hoverBg="rgba(220,38,38,0.08)"
            onClick={onDelete}
            title="Delete user"
          />
        </div>
      </td>
    </tr>
  );
}

/* ── RolePicker ──────────────────────────────────────────────────────────── */
function RolePicker({ role, onChange }) {
  return (
    <select
      value={role}
      onChange={e => onChange(e.target.value)}
      onClick={e => e.stopPropagation()}
      style={{
        padding: '3px 8px', borderRadius: 6,
        border: '1px solid var(--border-base)',
        background: 'var(--bg-surface)',
        fontSize: 12, color: 'var(--text-primary)',
        fontFamily: 'var(--font-mono)', cursor: 'pointer',
        outline: 'none',
      }}
    >
      <option value="analyst">analyst</option>
      <option value="trader">trader</option>
      <option value="portfolio_manager">portfolio_manager</option>
      <option value="admin">admin</option>
    </select>
  );
}

/* ── IconBtn ─────────────────────────────────────────────────────────────── */
function IconBtn({ icon: Icon, color = 'var(--text-secondary)', hoverColor = 'var(--text-primary)', hoverBg = 'var(--bg-hover)', onClick, title }) {
  const [hov, setHov] = useState(false);
  return (
    <button onClick={e => { e.stopPropagation(); onClick(); }} title={title}
      onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)}
      style={{ background: hov ? hoverBg : 'none', border: 'none', cursor: 'pointer', padding: 6, borderRadius: 6, lineHeight: 1, color: hov ? hoverColor : color, transition: 'all 0.1s' }}>
      <Icon size={15} />
    </button>
  );
}

/* ── AddUserModal ─────────────────────────────────────────────────────────── */
const ROLES = [
  { value: 'analyst',           label: 'Analyst',           plan: 'Free',     color: '#6B7280', bg: '#F3F4F6' },
  { value: 'trader',            label: 'Trader',            plan: 'Pro',      color: '#0369A1', bg: '#E0F2FE' },
  { value: 'portfolio_manager', label: 'Portfolio Manager', plan: 'Business', color: '#7C3AED', bg: '#EDE9FE' },
  { value: 'admin',             label: 'Administrator',     plan: 'Internal', color: '#B45309', bg: '#FEF3C7' },
];

function AddUserModal({ open, onClose, onCreated, toast }) {
  const [form,        setForm]        = useState({ full_name: '', email: '', password: '', role: 'analyst' });
  const [submitting,  setSubmitting]  = useState(false);
  const [errors,      setErrors]      = useState({});
  const [showPass,    setShowPass]    = useState(false);
  const firstRef = useRef(null);

  useEffect(() => {
    if (open) {
      setForm({ full_name: '', email: '', password: '', role: 'analyst' });
      setErrors({});
      setShowPass(false);
      setTimeout(() => firstRef.current?.focus(), 80);
    }
  }, [open]);

  useEffect(() => {
    const handleKey = (e) => { if (e.key === 'Escape') onClose(); };
    if (open) window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  function validate() {
    const errs = {};
    if (!form.full_name.trim())  errs.full_name = 'Full name is required';
    if (!form.email.trim())      errs.email = 'Email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) errs.email = 'Invalid email address';
    if (!form.password)          errs.password = 'Password is required';
    else if (form.password.length < 6) errs.password = 'Minimum 6 characters';
    return errs;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) { setErrors(errs); return; }
    setSubmitting(true);
    try {
      await usersAPI.createUser({
        full_name: form.full_name.trim(),
        email:     form.email.trim().toLowerCase(),
        password:  form.password,
        role:      form.role,
      });
      toast.success(
        form.role !== 'admin'
          ? `User created — welcome email sent to ${form.email}`
          : `Admin account created for ${form.email}`
      );
      onCreated();
    } catch (err) {
      toast.error(err?.response?.data?.detail || 'Failed to create user');
    } finally {
      setSubmitting(false);
    }
  }

  const field = (hasErr) => ({
    width: '100%', padding: '10px 13px',
    background: hasErr ? 'rgba(220,38,38,0.03)' : '#FAFAFA',
    border: `1.5px solid ${hasErr ? '#EF4444' : '#E5E7EB'}`,
    borderRadius: 8, fontSize: 13.5, color: '#111827',
    outline: 'none', boxSizing: 'border-box', fontFamily: 'inherit',
    transition: 'border-color 0.15s',
  });

  const selectedRole = ROLES.find(r => r.value === form.role);
  const isAdmin = form.role === 'admin';

  return (
    <AnimatePresence>
      {open && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', backdropFilter: 'blur(3px)', zIndex: 200 }}
          />

          {/* Modal wrapper — handles centering + scroll */}
          <div style={{
            position: 'fixed', inset: 0, zIndex: 201,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            padding: '20px 16px', pointerEvents: 'none',
          }}>
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0,  scale: 1    }}
            exit={{    opacity: 0, y: 20, scale: 0.96 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            style={{
              width: '100%', maxWidth: 500,
              maxHeight: 'calc(100vh - 40px)', overflowY: 'auto',
              background: '#FFFFFF',
              borderRadius: 16,
              boxShadow: '0 24px 80px rgba(0,0,0,0.22), 0 0 0 1px rgba(0,0,0,0.06)',
              pointerEvents: 'all',
            }}
          >
            {/* Top accent bar */}
            <div style={{ height: 4, background: 'linear-gradient(90deg, #0A0A0A 0%, #374151 100%)', borderRadius: '16px 16px 0 0' }} />

            <div style={{ padding: '28px 32px 32px' }}>
              {/* Header */}
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 28 }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 5 }}>
                    <div style={{ width: 36, height: 36, borderRadius: 10, background: '#0A0A0A', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <Plus size={18} color="#FFFFFF" />
                    </div>
                    <h2 style={{ margin: 0, fontSize: 19, fontWeight: 700, color: '#0A0A0A', fontFamily: 'var(--font-display)', letterSpacing: '-0.3px' }}>
                      Add New User
                    </h2>
                  </div>
                  <p style={{ margin: 0, fontSize: 12.5, color: '#6B7280', paddingLeft: 46 }}>
                    {isAdmin ? 'Admin account — no welcome email sent.' : 'A welcome email will be sent automatically.'}
                  </p>
                </div>
                <button
                  onClick={onClose}
                  style={{ width: 32, height: 32, background: '#F3F4F6', border: 'none', borderRadius: 8, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#6B7280', flexShrink: 0, transition: 'all 0.12s' }}
                  onMouseEnter={e => { e.currentTarget.style.background = '#E5E7EB'; e.currentTarget.style.color = '#111827'; }}
                  onMouseLeave={e => { e.currentTarget.style.background = '#F3F4F6'; e.currentTarget.style.color = '#6B7280'; }}
                >
                  <X size={15} />
                </button>
              </div>

              <form onSubmit={handleSubmit}>
                {/* Name + Email side by side */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 14 }}>
                  <div>
                    <label style={{ display: 'block', fontSize: 11.5, fontWeight: 600, color: '#374151', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                      Full Name <span style={{ color: '#EF4444' }}>*</span>
                    </label>
                    <input
                      ref={firstRef}
                      value={form.full_name}
                      onChange={e => { setForm(f => ({ ...f, full_name: e.target.value })); setErrors(v => ({ ...v, full_name: '' })); }}
                      placeholder="Alice Johnson"
                      style={field(errors.full_name)}
                      onFocus={e => { e.target.style.borderColor = errors.full_name ? '#EF4444' : '#0A0A0A'; }}
                      onBlur={e  => { e.target.style.borderColor = errors.full_name ? '#EF4444' : '#E5E7EB'; }}
                    />
                    {errors.full_name && <div style={{ fontSize: 11, color: '#EF4444', marginTop: 4, display: 'flex', alignItems: 'center', gap: 4 }}>⚠ {errors.full_name}</div>}
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: 11.5, fontWeight: 600, color: '#374151', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                      Email Address <span style={{ color: '#EF4444' }}>*</span>
                    </label>
                    <input
                      type="email"
                      value={form.email}
                      onChange={e => { setForm(f => ({ ...f, email: e.target.value })); setErrors(v => ({ ...v, email: '' })); }}
                      placeholder="alice@example.com"
                      style={field(errors.email)}
                      onFocus={e => { e.target.style.borderColor = errors.email ? '#EF4444' : '#0A0A0A'; }}
                      onBlur={e  => { e.target.style.borderColor = errors.email ? '#EF4444' : '#E5E7EB'; }}
                    />
                    {errors.email && <div style={{ fontSize: 11, color: '#EF4444', marginTop: 4 }}>⚠ {errors.email}</div>}
                  </div>
                </div>

                {/* Password */}
                <div style={{ marginBottom: 20 }}>
                  <label style={{ display: 'block', fontSize: 11.5, fontWeight: 600, color: '#374151', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Password <span style={{ color: '#EF4444' }}>*</span>
                  </label>
                  <div style={{ position: 'relative' }}>
                    <input
                      type={showPass ? 'text' : 'password'}
                      value={form.password}
                      onChange={e => { setForm(f => ({ ...f, password: e.target.value })); setErrors(v => ({ ...v, password: '' })); }}
                      placeholder="Minimum 6 characters"
                      style={{ ...field(errors.password), paddingRight: 42 }}
                      onFocus={e => { e.target.style.borderColor = errors.password ? '#EF4444' : '#0A0A0A'; }}
                      onBlur={e  => { e.target.style.borderColor = errors.password ? '#EF4444' : '#E5E7EB'; }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass(p => !p)}
                      style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: '#9CA3AF', padding: 0, display: 'flex' }}
                    >
                      {showPass
                        ? <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
                        : <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                      }
                    </button>
                  </div>
                  {/* Strength bar */}
                  {form.password.length > 0 && (
                    <div style={{ marginTop: 6, display: 'flex', gap: 4 }}>
                      {[1,2,3,4].map(i => {
                        const strength = form.password.length < 6 ? 1 : form.password.length < 9 ? 2 : /[A-Z]/.test(form.password) && /[0-9]/.test(form.password) ? 4 : 3;
                        return <div key={i} style={{ flex: 1, height: 3, borderRadius: 2, background: i <= strength ? (strength <= 1 ? '#EF4444' : strength <= 2 ? '#F59E0B' : strength <= 3 ? '#3B82F6' : '#10B981') : '#E5E7EB', transition: 'background 0.2s' }} />;
                      })}
                      <span style={{ fontSize: 10, color: '#9CA3AF', minWidth: 40, textAlign: 'right', fontFamily: 'var(--font-mono)' }}>
                        {form.password.length < 6 ? 'Weak' : form.password.length < 9 ? 'Fair' : /[A-Z]/.test(form.password) && /[0-9]/.test(form.password) ? 'Strong' : 'Good'}
                      </span>
                    </div>
                  )}
                  {errors.password && <div style={{ fontSize: 11, color: '#EF4444', marginTop: 4 }}>⚠ {errors.password}</div>}
                </div>

                {/* Role selector — card style */}
                <div style={{ marginBottom: 24 }}>
                  <label style={{ display: 'block', fontSize: 11.5, fontWeight: 600, color: '#374151', marginBottom: 10, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Role &amp; Access Level
                  </label>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    {ROLES.map(r => {
                      const sel = form.role === r.value;
                      return (
                        <button
                          key={r.value}
                          type="button"
                          onClick={() => setForm(f => ({ ...f, role: r.value }))}
                          style={{
                            padding: '11px 14px', borderRadius: 10, cursor: 'pointer', textAlign: 'left',
                            border: `2px solid ${sel ? '#0A0A0A' : '#E5E7EB'}`,
                            background: sel ? '#0A0A0A' : '#FAFAFA',
                            transition: 'all 0.15s',
                          }}
                          onMouseEnter={e => { if (!sel) { e.currentTarget.style.borderColor = '#9CA3AF'; e.currentTarget.style.background = '#F3F4F6'; } }}
                          onMouseLeave={e => { if (!sel) { e.currentTarget.style.borderColor = '#E5E7EB'; e.currentTarget.style.background = '#FAFAFA'; } }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                            <span style={{ fontSize: 13, fontWeight: 600, color: sel ? '#FFFFFF' : '#111827' }}>
                              {r.label}
                            </span>
                            <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 7px', borderRadius: 20, background: sel ? 'rgba(255,255,255,0.15)' : r.bg, color: sel ? '#FFFFFF' : r.color, fontFamily: 'var(--font-mono)' }}>
                              {r.plan}
                            </span>
                          </div>
                          <div style={{ fontSize: 11, color: sel ? 'rgba(255,255,255,0.6)' : '#9CA3AF' }}>
                            {r.value === 'analyst'           && 'Read-only market access'}
                            {r.value === 'trader'            && 'Trading + AI signals'}
                            {r.value === 'portfolio_manager' && 'Full portfolio tools'}
                            {r.value === 'admin'             && 'Full system access'}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Info banner */}
                <div style={{
                  display: 'flex', alignItems: 'flex-start', gap: 10, padding: '11px 14px',
                  background: isAdmin ? '#FFFBEB' : '#F0FDF4',
                  border: `1px solid ${isAdmin ? '#FDE68A' : '#BBF7D0'}`,
                  borderRadius: 10, marginBottom: 24,
                }}>
                  <div style={{ fontSize: 15, flexShrink: 0, marginTop: 1 }}>{isAdmin ? '⚠️' : '✉️'}</div>
                  <div style={{ fontSize: 12, color: isAdmin ? '#92400E' : '#166534', lineHeight: 1.5 }}>
                    {isAdmin
                      ? 'Admin users have full system access. No welcome email will be sent.'
                      : `A welcome email with login instructions will be sent to the provided email address.`
                    }
                  </div>
                </div>

                {/* Footer actions */}
                <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    onClick={onClose}
                    style={{ padding: '10px 20px', background: '#F3F4F6', border: 'none', borderRadius: 9, fontSize: 13.5, fontWeight: 500, cursor: 'pointer', color: '#374151', fontFamily: 'inherit', transition: 'background 0.12s' }}
                    onMouseEnter={e => e.currentTarget.style.background = '#E5E7EB'}
                    onMouseLeave={e => e.currentTarget.style.background = '#F3F4F6'}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    style={{
                      padding: '10px 24px',
                      background: submitting ? '#6B7280' : '#0A0A0A',
                      color: '#FFFFFF', border: 'none', borderRadius: 9,
                      fontSize: 13.5, fontWeight: 600, cursor: submitting ? 'not-allowed' : 'pointer',
                      fontFamily: 'inherit', display: 'flex', alignItems: 'center', gap: 7,
                      transition: 'background 0.12s', minWidth: 130, justifyContent: 'center',
                    }}
                    onMouseEnter={e => { if (!submitting) e.currentTarget.style.background = '#1F2937'; }}
                    onMouseLeave={e => { if (!submitting) e.currentTarget.style.background = '#0A0A0A'; }}
                  >
                    {submitting
                      ? <><RefreshCw size={14} style={{ animation: 'spin 1s linear infinite' }} /> Creating…</>
                      : <><Plus size={14} /> Create User</>
                    }
                  </button>
                </div>
              </form>
            </div>
          </motion.div>
          </div>
        </>
      )}
    </AnimatePresence>
  );
}
