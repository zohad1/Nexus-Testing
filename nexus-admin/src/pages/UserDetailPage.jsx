import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate, useParams } from 'react-router-dom';
import NumberFlow from '@number-flow/react';
import {
  ArrowLeft, Bell, AlertTriangle, Activity, FileText,
  Clock, Monitor, ChevronDown,
} from 'lucide-react';
import { pageVariants, staggerContainer, staggerItem } from '../lib/animations';
import { usersAPI } from '../lib/api';
import Badge from '../components/ui/Badge';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { useToast } from '../hooks/useToast';

/* ── Helpers ─────────────────────────────────────────────────────────────── */
function initials(name = '') {
  return (name || '?').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
}

function relTime(iso) {
  if (!iso) return '—';
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1)   return 'just now';
  if (m < 60)  return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24)  return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

function actionVariant(action = '') {
  if (action.includes('LOGIN'))   return 'success';
  if (action.includes('FAILED'))  return 'danger';
  if (action.includes('DELETE'))  return 'danger';
  if (action.includes('UPDATE') || action.includes('CHANGE')) return 'warning';
  return 'default';
}

function Skel({ w = '100%', h = 16, radius = 6, style = {} }) {
  return (
    <div style={{
      width: w, height: h, borderRadius: radius,
      background: 'linear-gradient(90deg,#F3F4F6 25%,#E9EAEC 50%,#F3F4F6 75%)',
      backgroundSize: '200% 100%', animation: 'skelShimmer 1.4s infinite', ...style,
    }} />
  );
}

const SKEL_CSS = `@keyframes skelShimmer { 0%{background-position:200% 0} 100%{background-position:-200% 0} }`;

const panel = {
  background: '#FFFFFF',
  border: '1px solid var(--border-subtle)',
  borderRadius: 'var(--radius-lg)',
  padding: 24,
  marginBottom: 20,
};

/* ── Mini stat card ──────────────────────────────────────────────────────── */
function MiniStat({ icon: Icon, label, value, color = '#0A0A0A', loading }) {
  return (
    <motion.div variants={staggerItem} style={{
      background: '#FFFFFF', border: '1px solid var(--border-subtle)',
      borderRadius: 'var(--radius-lg)', padding: '18px 20px', flex: 1,
      display: 'flex', flexDirection: 'column', gap: 10,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>{label}</div>
        <div style={{ width: 32, height: 32, borderRadius: 'var(--radius-md)', background: color, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Icon size={15} color="#FFFFFF" />
        </div>
      </div>
      <div style={{ fontSize: 26, fontWeight: 700, fontFamily: 'var(--font-mono)', color: 'var(--text-primary)' }}>
        {loading ? <Skel w={60} h={28} /> : (typeof value === 'number' ? <NumberFlow value={value} /> : value)}
      </div>
    </motion.div>
  );
}

/* ── Read-only toggle dot ────────────────────────────────────────────────── */
function ReadOnlyToggle({ on }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      <div style={{ width: 32, height: 18, borderRadius: 9, position: 'relative', background: on ? '#0A0A0A' : 'rgba(0,0,0,0.12)', flexShrink: 0 }}>
        <span style={{ position: 'absolute', top: 3, left: on ? 17 : 3, width: 12, height: 12, borderRadius: '50%', background: '#FFFFFF', boxShadow: '0 1px 3px rgba(0,0,0,0.2)' }} />
      </div>
      <span style={{ fontSize: 12, color: on ? 'var(--positive)' : 'var(--text-muted)' }}>{on ? 'On' : 'Off'}</span>
    </div>
  );
}

/* ── Account info row ────────────────────────────────────────────────────── */
function InfoRow({ label, value, isLast }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '11px 0', borderBottom: isLast ? 'none' : '1px solid var(--border-subtle)' }}>
      <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 500 }}>{label}</span>
      <span style={{ fontSize: 13, color: 'var(--text-primary)', fontFamily: 'var(--font-mono)', textAlign: 'right', maxWidth: '60%' }}>{value}</span>
    </div>
  );
}

/* ── Role dropdown ───────────────────────────────────────────────────────── */
const ROLES = ['viewer', 'analyst', 'admin'];

function RoleDropdown({ role, onChange }) {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ position: 'relative' }}>
      <button
        onClick={() => setOpen(p => !p)}
        style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 14px', background: 'none', border: '1px solid var(--border-base)', borderRadius: 'var(--radius-md)', fontSize: 13, cursor: 'pointer', color: 'var(--text-primary)' }}
        onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-hover)'}
        onMouseLeave={e => e.currentTarget.style.background = 'none'}
      >
        Edit Role <ChevronDown size={13} style={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s' }} />
      </button>
      <AnimatePresence>
        {open && (
          <>
            <div onClick={() => setOpen(false)} style={{ position: 'fixed', inset: 0, zIndex: 98 }} />
            <motion.div
              initial={{ opacity: 0, y: -6, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.97 }}
              transition={{ duration: 0.13 }}
              style={{ position: 'absolute', top: 'calc(100% + 6px)', left: 0, width: 160, background: '#FFFFFF', border: '1px solid var(--border-base)', borderRadius: 'var(--radius-md)', boxShadow: '0 8px 24px rgba(0,0,0,0.1)', zIndex: 99, padding: 6 }}
            >
              {ROLES.map(r => (
                <div key={r} onClick={() => { onChange(r); setOpen(false); }}
                  style={{ padding: '9px 12px', borderRadius: 6, fontSize: 13, cursor: 'pointer', color: r === role ? '#0A0A0A' : 'var(--text-secondary)', fontWeight: r === role ? 600 : 400, background: r === role ? 'var(--bg-elevated)' : 'transparent', textTransform: 'capitalize', transition: 'background 0.1s' }}
                  onMouseEnter={e => { if (r !== role) e.currentTarget.style.background = 'var(--bg-hover)'; }}
                  onMouseLeave={e => { if (r !== role) e.currentTarget.style.background = 'transparent'; }}
                >
                  {r}
                </div>
              ))}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════════════ */
export default function UserDetailPage() {
  const { id }    = useParams();
  const navigate  = useNavigate();
  const { toast } = useToast();

  const [userData,      setUserData]      = useState(null);
  const [portfolio,     setPortfolio]     = useState(null);
  const [recentAudit,   setRecentAudit]   = useState([]);
  const [loading,       setLoading]       = useState(true);
  const [error,         setError]         = useState('');
  const [confirmOpen,   setConfirmOpen]   = useState(false);
  const [confirmConfig, setConfirmConfig] = useState({});

  const fetchUser = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const res = await usersAPI.getById(id);
      setUserData(res.data.user);
      setPortfolio(res.data.portfolio);
      setRecentAudit(res.data.recent_audit ?? []);
    } catch (err) {
      setError(err?.response?.data?.detail ?? 'Failed to load user.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { fetchUser(); }, [fetchUser]);

  function openConfirm(cfg) { setConfirmConfig(cfg); setConfirmOpen(true); }

  async function handleRoleChange(newRole) {
    try {
      await usersAPI.changeRole(id, newRole);
      setUserData(u => ({ ...u, role: newRole }));
      toast.success(`Role updated to ${newRole}`);
    } catch { toast.error('Failed to update role'); }
  }

  async function handleToggleStatus() {
    try {
      await usersAPI.toggleStatus(id);
      setUserData(u => ({ ...u, is_active: !u.is_active }));
      toast.success(`Account ${userData.is_active ? 'disabled' : 'enabled'}`);
    } catch { toast.error('Failed to update status'); }
  }

  const name      = userData?.full_name || userData?.email || 'User';
  const isActive  = userData?.is_active ?? true;
  const role      = userData?.role ?? 'viewer';

  /* ── Notification prefs (static — no endpoint yet) ─────────────────── */
  const notifPrefs = [
    { label: 'Critical Alerts',  inApp: true,  email: true,  sms: true  },
    { label: 'High Alerts',      inApp: true,  email: true,  sms: false },
    { label: 'Sentiment Alerts', inApp: true,  email: false, sms: false },
    { label: 'Weekly Digest',    inApp: false, email: true,  sms: false },
  ];

  /* ════════════════════════════════════════════════════════════════════════ */
  return (
    <motion.div variants={pageVariants} initial="initial" animate="animate" exit="exit">
      <style>{SKEL_CSS}</style>

      {/* Breadcrumb */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 20 }}>
        <button onClick={() => navigate('/users')} style={{ display: 'flex', alignItems: 'center', gap: 5, background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', fontSize: 13, padding: 0 }}
          onMouseEnter={e => e.currentTarget.style.color = 'var(--text-primary)'}
          onMouseLeave={e => e.currentTarget.style.color = 'var(--text-muted)'}>
          <ArrowLeft size={14} /> Users
        </button>
        <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>/</span>
        <span style={{ fontSize: 13, color: 'var(--text-primary)', fontWeight: 500 }}>
          {loading ? '...' : name}
        </span>
      </div>

      {/* Error */}
      {error && (
        <div style={{ marginBottom: 20, padding: '12px 16px', background: 'var(--negative-bg)', border: '1px solid var(--negative-border)', borderRadius: 'var(--radius-md)', fontSize: 13, color: 'var(--negative)', display: 'flex', justifyContent: 'space-between' }}>
          {error}
          <button onClick={fetchUser} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 12, color: 'var(--negative)', fontWeight: 600 }}>Retry</button>
        </div>
      )}

      {/* Profile header */}
      <div style={{ ...panel, display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, flex: 1, minWidth: 0 }}>
          <div style={{ width: 64, height: 64, borderRadius: '50%', background: '#0A0A0A', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            {loading ? <Skel w={64} h={64} radius="50%" /> : (
              <span style={{ fontFamily: 'var(--font-display)', fontSize: 22, fontWeight: 700, color: '#FFFFFF' }}>{initials(name)}</span>
            )}
          </div>
          <div>
            {loading ? (
              <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
                <Skel w={160} h={22} />
                <Skel w={200} h={14} />
                <Skel w={120} h={18} radius={10} />
              </div>
            ) : (
              <>
                <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: 'var(--text-primary)', fontFamily: 'var(--font-display)' }}>{name}</h2>
                <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 3 }}>{userData?.email}</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}>
                  <Badge variant={role === 'admin' ? 'default' : 'info'}>{role}</Badge>
                  <Badge variant={isActive ? 'success' : 'danger'}>{isActive ? 'active' : 'inactive'}</Badge>
                  {userData?.created_at && (
                    <span style={{ fontSize: 12, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                      Member since {new Date(userData.created_at).toLocaleDateString()}
                    </span>
                  )}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Action buttons */}
        {!loading && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
            <RoleDropdown role={role} onChange={handleRoleChange} />
            <button
              onClick={() => openConfirm({
                title:          `${isActive ? 'Disable' : 'Enable'} Account`,
                message:        `This will ${isActive ? 'prevent' : 'allow'} ${name} from accessing the platform.`,
                confirmLabel:   isActive ? 'Disable' : 'Enable',
                confirmVariant: isActive ? 'danger' : 'default',
                onConfirm:      handleToggleStatus,
              })}
              style={{ padding: '8px 14px', background: 'none', border: '1px solid var(--negative)', borderRadius: 'var(--radius-md)', fontSize: 13, cursor: 'pointer', color: 'var(--negative)', transition: 'background 0.12s' }}
              onMouseEnter={e => e.currentTarget.style.background = 'var(--negative-bg)'}
              onMouseLeave={e => e.currentTarget.style.background = 'none'}
            >
              {isActive ? 'Disable Account' : 'Enable Account'}
            </button>
          </div>
        )}
      </div>

      {/* 4 stat cards */}
      <motion.div variants={staggerContainer} initial="initial" animate="animate"
        style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 20 }}>
        <MiniStat icon={AlertTriangle} label="Recent Audit Logs"  value={recentAudit.length}              color="#DC2626" loading={loading} />
        <MiniStat icon={Activity}      label="Holdings"           value={portfolio?.holdings_count ?? 0}  color="#0A0A0A" loading={loading} />
        <MiniStat icon={FileText}      label="Portfolio Value"    value={`$${(portfolio?.total_value ?? 0).toLocaleString()}`} color="#16A34A" loading={loading} />
        <MiniStat icon={Clock}         label="Member Since"       value={userData?.created_at ? relTime(userData.created_at) : '—'} color="#4B5563" loading={loading} />
      </motion.div>

      {/* Two-column layout */}
      <div style={{ display: 'grid', gridTemplateColumns: '60fr 40fr', gap: 20 }}>

        {/* LEFT — Recent Audit */}
        <div style={panel}>
          <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 16 }}>Recent Activity</div>
          {loading ? (
            [0,1,2,3,4].map(i => (
              <div key={i} style={{ display:'flex', alignItems:'center', gap:10, padding:'11px 0', borderBottom: i < 4 ? '1px solid var(--border-subtle)' : 'none' }}>
                <Skel w={80} h={18} radius={10} />
                <Skel w="50%" h={12} />
                <Skel w={60} h={10} style={{ marginLeft:'auto' }} />
              </div>
            ))
          ) : recentAudit.length === 0 ? (
            <div style={{ padding: '24px 0', textAlign:'center', fontSize:13, color:'var(--text-muted)' }}>No activity yet</div>
          ) : (
            <table style={{ width:'100%', borderCollapse:'collapse' }}>
              <thead>
                <tr style={{ background:'var(--bg-surface)', borderBottom:'1px solid var(--border-subtle)' }}>
                  {['ACTION','STATUS','IP','WHEN'].map(h => (
                    <th key={h} style={{ padding:'8px 12px', textAlign:'left', fontSize:10, fontWeight:600, color:'var(--text-muted)', fontFamily:'var(--font-mono)', textTransform:'uppercase', letterSpacing:'0.05em' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {recentAudit.map((log, i) => (
                  <tr key={i} style={{ borderBottom:'1px solid var(--border-subtle)', height:40 }}>
                    <td style={{ padding:'0 12px' }}>
                      <Badge variant={actionVariant(log.action)}>{(log.action ?? '').replace(/_/g,' ')}</Badge>
                    </td>
                    <td style={{ padding:'0 12px' }}>
                      <Badge variant={log.status === 'success' ? 'success' : 'danger'}>{log.status ?? '—'}</Badge>
                    </td>
                    <td style={{ padding:'0 12px', fontSize:12, fontFamily:'var(--font-mono)', color:'var(--text-muted)' }}>
                      {log.ip_address ?? '—'}
                    </td>
                    <td style={{ padding:'0 12px', fontSize:11, color:'var(--text-muted)', fontFamily:'var(--font-mono)', whiteSpace:'nowrap' }}>
                      {relTime(log.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* RIGHT */}
        <div>
          {/* Account Info */}
          <div style={panel}>
            <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 4 }}>Account Info</div>
            {loading ? (
              [0,1,2,3,4,5].map(i => (
                <div key={i} style={{ display:'flex', justifyContent:'space-between', padding:'11px 0', borderBottom: i < 5 ? '1px solid var(--border-subtle)' : 'none' }}>
                  <Skel w={80} h={12} />
                  <Skel w={120} h={12} />
                </div>
              ))
            ) : [
              { label: 'User ID',      value: `#${userData?.id ?? '—'}` },
              { label: 'Email',        value: userData?.email ?? '—' },
              { label: 'Phone',        value: userData?.phone ?? '—' },
              { label: 'Role',         value: userData?.role ?? '—' },
              { label: 'Status',       value: <Badge variant={isActive ? 'success' : 'danger'}>{isActive ? 'active' : 'inactive'}</Badge> },
              { label: 'Verified',     value: <Badge variant={userData?.is_verified ? 'success' : 'warning'}>{userData?.is_verified ? 'Yes' : 'No'}</Badge> },
              { label: 'Joined',       value: userData?.created_at ? new Date(userData.created_at).toLocaleDateString() : '—' },
              { label: 'Portfolio',    value: portfolio?.exists ? `${portfolio.holdings_count} holdings` : 'None' },
            ].map((row, i, arr) => (
              <InfoRow key={row.label} label={row.label} value={row.value} isLast={i === arr.length - 1} />
            ))}
          </div>

          {/* Notification Preferences (static) */}
          <div style={{ ...panel, marginBottom: 0 }}>
            <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 16 }}>Notification Preferences</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 40px 48px 40px', gap: 8, padding: '0 0 8px', borderBottom: '1px solid var(--border-subtle)', marginBottom: 4 }}>
              <span style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Alert Type</span>
              <span style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', textAlign: 'center' }}>App</span>
              <span style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', textAlign: 'center' }}>Email</span>
              <span style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', textAlign: 'center' }}>SMS</span>
            </div>
            {notifPrefs.map((pref, i) => (
              <div key={pref.label} style={{ display: 'grid', gridTemplateColumns: '1fr 40px 48px 40px', gap: 8, alignItems: 'center', padding: '9px 0', borderBottom: i < notifPrefs.length - 1 ? '1px solid var(--border-subtle)' : 'none' }}>
                <span style={{ fontSize: 12, color: 'var(--text-primary)' }}>{pref.label}</span>
                <div style={{ display: 'flex', justifyContent: 'center' }}><ReadOnlyToggle on={pref.inApp} /></div>
                <div style={{ display: 'flex', justifyContent: 'center' }}><ReadOnlyToggle on={pref.email} /></div>
                <div style={{ display: 'flex', justifyContent: 'center' }}><ReadOnlyToggle on={pref.sms} /></div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Confirm dialog */}
      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={confirmConfig.onConfirm ?? (() => {})}
        title={confirmConfig.title}
        message={confirmConfig.message}
        confirmLabel={confirmConfig.confirmLabel}
        confirmVariant={confirmConfig.confirmVariant}
      />
    </motion.div>
  );
}
