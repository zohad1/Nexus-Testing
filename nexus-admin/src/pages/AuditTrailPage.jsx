import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import * as Select from '@radix-ui/react-select';
import * as Tooltip from '@radix-ui/react-tooltip';
import {
  Info, Search, Download, ChevronDown, ChevronUp,
  ChevronLeft, ChevronRight, RefreshCw,
} from 'lucide-react';
import { auditAPI } from '../lib/api';
import { pageVariants, staggerContainer, staggerItem } from '../lib/animations';
import Badge from '../components/ui/Badge';
import BarChart from '../components/charts/BarChart';

/* ── Shared ─────────────────────────────────────────────────────────────── */
const panel = {
  background: '#FFFFFF',
  border: '1px solid var(--border-subtle)',
  borderRadius: 'var(--radius-lg)',
};

const mono = (sz = 12, color = 'var(--text-primary)', fw = 400) => ({
  fontFamily: 'var(--font-mono)', fontSize: sz, color, fontWeight: fw,
});

const PER_PAGE = 20;

const SKEL_CSS = `@keyframes skelShimmer{0%{background-position:200% 0}100%{background-position:-200% 0}}`;
function Skel({ w = '100%', h = 12, radius = 4 }) {
  return (
    <div style={{
      width: w, height: h, borderRadius: radius,
      background: 'linear-gradient(90deg,#F3F4F6 25%,#E9EAEC 50%,#F3F4F6 75%)',
      backgroundSize: '200% 100%', animation: 'skelShimmer 1.4s infinite',
    }} />
  );
}

/* ── Action → Badge variant ─────────────────────────────────────────────── */
const ACTION_VARIANT = {
  LOGIN:                    'default',
  LOGOUT:                   'default',
  ALERT_ACK:                'success',
  HOLDING_ADDED:            'info',
  HOLDING_UPDATED:          'info',
  HOLDING_DELETED:          'warning',
  PORTFOLIO_OPTIMIZED:      'info',
  ADMIN_ROLE_CHANGE:        'warning',
  ADMIN_USER_STATUS_CHANGE: 'warning',
  ADMIN_MODEL_RETRAIN:      'default',
  SETTINGS_CHANGED:         'warning',
  PRICE_FETCH:              'default',
  ANOMALY_SCAN:             'danger',
  PORTFOLIO_UPDATE:         'info',
  SYSTEM:                   'default',
};

const ACTION_TYPES = [
  'All Actions', 'LOGIN', 'LOGOUT', 'HOLDING_ADDED', 'HOLDING_DELETED',
  'ALERT_ACK', 'ADMIN_ROLE_CHANGE', 'ADMIN_USER_STATUS_CHANGE',
  'ADMIN_MODEL_RETRAIN', 'PORTFOLIO_OPTIMIZED',
];

const hourCats = Array.from({ length: 24 }, (_, i) => `${String(i).padStart(2,'0')}h`);

/* ── Radix Select ───────────────────────────────────────────────────────── */
function NxSelect({ value, onValueChange, options, placeholder, width = 180 }) {
  return (
    <Select.Root value={value} onValueChange={onValueChange}>
      <Select.Trigger style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        gap: 6, padding: '7px 12px', width,
        background: '#FFFFFF', border: '1px solid var(--border-base)',
        borderRadius: 'var(--radius-md)', fontSize: 13, color: 'var(--text-primary)',
        cursor: 'pointer', outline: 'none', fontFamily: 'inherit',
      }}>
        <Select.Value placeholder={placeholder} />
        <Select.Icon><ChevronDown size={12} color="var(--text-muted)" /></Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content position="popper" sideOffset={4} style={{
          background: '#FFFFFF', border: '1px solid var(--border-base)',
          borderRadius: 'var(--radius-md)', padding: 4, minWidth: width,
          boxShadow: '0 4px 20px rgba(0,0,0,0.1)', zIndex: 300,
        }}>
          <Select.Viewport style={{ maxHeight: 240 }}>
            {options.map(o => (
              <Select.Item key={o} value={o} style={{
                padding: '7px 12px', cursor: 'pointer', borderRadius: 4,
                fontSize: 13, color: 'var(--text-primary)', outline: 'none', listStyle: 'none',
              }}
                onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-hover)'}
                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
              >
                <Select.ItemText>{o}</Select.ItemText>
              </Select.Item>
            ))}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}

/* ── PillGroup ──────────────────────────────────────────────────────────── */
function PillGroup({ options, active, onSelect }) {
  return (
    <div style={{ display: 'flex', gap: 5 }}>
      {options.map(o => (
        <button key={o} onClick={() => onSelect(o)} style={{
          padding: '5px 11px', borderRadius: 20, fontSize: 12,
          fontFamily: 'var(--font-mono)', cursor: 'pointer',
          background: active === o ? '#0A0A0A' : 'var(--bg-elevated)',
          color:      active === o ? '#FFFFFF' : 'var(--text-secondary)',
          border:     active === o ? 'none' : '1px solid var(--border-base)',
          fontWeight: active === o ? 600 : 400, transition: 'all 0.12s',
        }}>{o}</button>
      ))}
    </div>
  );
}

/* ── Expanded row detail ────────────────────────────────────────────────── */
function ExpandedDetail({ entry }) {
  const fields = [
    ['Timestamp',  entry.created_at ? new Date(entry.created_at).toLocaleString() : '—'],
    ['User Email', entry.user_email ?? `User #${entry.user_id ?? '?'}`],
    ['Action',     entry.action],
    ['Details',    entry.details ?? '—'],
    ['IP Address', entry.ip_address ?? '—'],
    ['Status',     entry.status],
    ['Log ID',     `#${entry.id}`],
    ['User ID',    entry.user_id ? `#${entry.user_id}` : 'system'],
  ];
  return (
    <motion.tr
      initial={{ opacity: 0, scaleY: 0.9 }}
      animate={{ opacity: 1, scaleY: 1 }}
      exit={{ opacity: 0, scaleY: 0.9 }}
      transition={{ duration: 0.15 }}
      style={{ transformOrigin: 'top' }}
    >
      <td colSpan={7} style={{ padding: 0 }}>
        <div style={{ background: 'var(--bg-surface)', borderBottom: '1px solid var(--border-subtle)', padding: '14px 20px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '10px 24px' }}>
            {fields.map(([label, value]) => (
              <div key={label}>
                <div style={{ ...mono(10, 'var(--text-muted)', 500), textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 3 }}>{label}</div>
                <div style={{ ...mono(12, 'var(--text-primary)'), wordBreak: 'break-all' }}>{value}</div>
              </div>
            ))}
          </div>
        </div>
      </td>
    </motion.tr>
  );
}

/* ── StatusCell ─────────────────────────────────────────────────────────── */
function StatusCell({ status }) {
  const ok = status === 'success';
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
      <span style={{ width: 6, height: 6, borderRadius: '50%', background: ok ? 'var(--positive)' : 'var(--negative)', flexShrink: 0 }} />
      <span style={{ ...mono(12, ok ? 'var(--positive)' : 'var(--negative)', 500) }}>
        {ok ? 'Success' : 'Failed'}
      </span>
    </div>
  );
}

/* ── Skeleton table row ─────────────────────────────────────────────────── */
function SkeletonAuditRow({ isLast }) {
  return (
    <tr style={{ borderBottom: isLast ? 'none' : '1px solid var(--border-subtle)', height: 48 }}>
      {[100, 120, 80, 160, 90, 70, 20].map((w, i) => (
        <td key={i} style={{ padding: '0 14px' }}><Skel w={w} /></td>
      ))}
    </tr>
  );
}

/* ── Audit Row ──────────────────────────────────────────────────────────── */
function AuditRow({ entry, expanded, onToggle, isLast }) {
  const [hovered, setHovered] = useState(false);
  const variant = ACTION_VARIANT[entry.action] ?? 'default';
  const displayName = entry.user_email ?? (entry.user_id ? `User #${entry.user_id}` : 'System');
  const timestamp   = entry.created_at ? new Date(entry.created_at).toLocaleString() : '—';
  const details     = entry.details ?? '';

  return (
    <>
      <motion.tr
        variants={staggerItem}
        onClick={onToggle}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        style={{
          borderBottom: (!expanded && !isLast) ? '1px solid var(--border-subtle)' : 'none',
          background: expanded ? 'var(--bg-surface)' : hovered ? 'var(--bg-surface)' : '#FFFFFF',
          cursor: 'pointer', transition: 'background 0.1s', height: 48,
        }}
      >
        <td style={{ padding: '0 14px', ...mono(11, 'var(--text-muted)'), whiteSpace: 'nowrap' }}>
          {timestamp}
        </td>
        <td style={{ padding: '0 14px', whiteSpace: 'nowrap' }}>
          {!entry.user_id
            ? <span style={{ fontSize: 13, color: 'var(--text-muted)', fontStyle: 'italic' }}>System</span>
            : <span style={{ fontSize: 13, color: 'var(--text-primary)', fontWeight: 500 }}>{displayName}</span>
          }
        </td>
        <td style={{ padding: '0 14px', whiteSpace: 'nowrap' }}>
          <Badge variant={variant}>{entry.action}</Badge>
        </td>
        <td style={{ padding: '0 14px', maxWidth: 240 }}>
          <Tooltip.Root delayDuration={300}>
            <Tooltip.Trigger asChild>
              <span style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 220, cursor: 'default' }}>
                {details.length > 48 ? details.slice(0, 48) + '…' : (details || '—')}
              </span>
            </Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Content side="top" sideOffset={6} style={{
                background: '#0A0A0A', color: '#FFFFFF', borderRadius: 6,
                padding: '8px 12px', fontSize: 12, maxWidth: 300, lineHeight: 1.5,
                fontFamily: 'var(--font-mono)', zIndex: 999,
              }}>
                {details || '—'}
                <Tooltip.Arrow style={{ fill: '#0A0A0A' }} />
              </Tooltip.Content>
            </Tooltip.Portal>
          </Tooltip.Root>
        </td>
        <td style={{ padding: '0 14px', ...mono(11, 'var(--text-muted)'), whiteSpace: 'nowrap' }}>
          {entry.ip_address ?? '—'}
        </td>
        <td style={{ padding: '0 14px', whiteSpace: 'nowrap' }}>
          <StatusCell status={entry.status} />
        </td>
        <td style={{ padding: '0 10px', width: 28 }}>
          {expanded ? <ChevronUp size={13} color="var(--text-muted)" /> : <ChevronDown size={13} color="var(--text-muted)" />}
        </td>
      </motion.tr>

      <AnimatePresence>
        {expanded && <ExpandedDetail key={`exp-${entry.id}`} entry={entry} />}
      </AnimatePresence>
    </>
  );
}

/* ── Summary stat row ───────────────────────────────────────────────────── */
function SummaryRow({ label, value, color }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', borderBottom: '1px solid var(--border-subtle)' }}>
      <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{label}</span>
      <span style={{ ...mono(14, color ?? 'var(--text-primary)', 700) }}>{value}</span>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════════════
   MAIN PAGE
══════════════════════════════════════════════════════════════════════════ */
export default function AuditTrailPage() {
  const [logs,         setLogs]         = useState([]);
  const [total,        setTotal]        = useState(0);
  const [totalPages,   setTotalPages]   = useState(1);
  const [loading,      setLoading]      = useState(true);
  const [page,         setPage]         = useState(1);
  const [actionFilter, setActionFilter] = useState('All Actions');
  const [statusFilter, setStatusFilter] = useState('All');
  const [search,       setSearch]       = useState('');
  const [expandedId,   setExpandedId]   = useState(null);

  /* summary stats derived from total counts */
  const [failedCount,   setFailedCount]   = useState(0);

  /* hourly activity chart */
  const [activityBars, setActivityBars] = useState(Array(24).fill(0));
  const [activityMeta, setActivityMeta] = useState(null);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, page_size: PER_PAGE };
      if (actionFilter !== 'All Actions') params.action = actionFilter;
      if (statusFilter === 'Success')     params.status = 'success';
      if (statusFilter === 'Failed')      params.status = 'failed';

      const res  = await auditAPI.getLogs(params);
      const data = res.data;
      setLogs(data.logs);
      setTotal(data.total);
      setTotalPages(data.total_pages ?? Math.ceil(data.total / PER_PAGE));
    } catch (err) {
      console.error('Failed to load audit logs:', err);
    } finally {
      setLoading(false);
    }
  }, [page, actionFilter, statusFilter]);

  const fetchHourly = useCallback(async () => {
    try {
      const token = localStorage.getItem('nexus_admin_token');
      const res   = await fetch(
        `${import.meta.env.VITE_API_URL || 'http://localhost:8000'}/admin/audit-logs/hourly`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (res.ok) {
        const data = await res.json();
        setActivityBars(data.hourly || Array(24).fill(0));
        setActivityMeta({
          total_7d:   data.total_7d,
          peak_hour:  data.peak_hour,
          peak_count: data.peak_count,
        });
      }
    } catch (err) {
      console.error('Hourly activity fetch failed:', err);
    }
  }, []);

  /* fetch failed count separately for summary panel */
  useEffect(() => {
    auditAPI.getLogs({ page: 1, page_size: 1, status: 'failed' })
      .then(r => setFailedCount(r.data.total))
      .catch(() => {});
    fetchHourly();
  }, [fetchHourly]);

  useEffect(() => { fetchLogs(); }, [fetchLogs]);

  function applyAction(v) { setActionFilter(v); setPage(1); setExpandedId(null); }
  function applyStatus(v) { setStatusFilter(v); setPage(1); setExpandedId(null); }
  function applySearch(v) { setSearch(v);       setPage(1); setExpandedId(null); }

  /* client-side search filter on top of server results */
  const displayed = search
    ? logs.filter(e => {
        const q = search.toLowerCase();
        return (e.user_email ?? '').toLowerCase().includes(q) ||
               (e.action ?? '').toLowerCase().includes(q) ||
               (e.details ?? '').toLowerCase().includes(q) ||
               (e.ip_address ?? '').toLowerCase().includes(q);
      })
    : logs;

  function toggleRow(id) { setExpandedId(p => p === id ? null : id); }

  const startEntry = total === 0 ? 0 : (page - 1) * PER_PAGE + 1;
  const endEntry   = Math.min(page * PER_PAGE, total);

  return (
    <Tooltip.Provider delayDuration={300}>
      <motion.div variants={pageVariants} initial="initial" animate="animate" exit="exit">
        <style>{SKEL_CSS}</style>

        {/* Header */}
        <div style={{ marginBottom: 20 }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
            <div>
              <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700, color: 'var(--text-primary)', fontFamily: 'var(--font-display)' }}>Audit Trail</h1>
              <p style={{ margin: '5px 0 12px', fontSize: 13, color: 'var(--text-secondary)' }}>
                {loading ? 'Loading…' : `${total.toLocaleString()} total log entries`}
              </p>
            </div>
            <button
              onClick={() => fetchLogs()}
              disabled={loading}
              style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '8px 14px', background: 'none', border: '1px solid var(--border-base)', borderRadius: 'var(--radius-md)', fontSize: 12, cursor: loading ? 'not-allowed' : 'pointer', color: 'var(--text-secondary)', fontFamily: 'inherit' }}
              onMouseEnter={e => { if (!loading) e.currentTarget.style.background = 'var(--bg-hover)'; }}
              onMouseLeave={e => { e.currentTarget.style.background = 'none'; }}
            >
              <RefreshCw size={12} style={{ animation: loading ? 'spin 1s linear infinite' : 'none' }} />
              Refresh
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 16px', background: 'var(--bg-surface)', border: '1px solid var(--border-base)', borderLeft: '3px solid #0A0A0A', borderRadius: 6 }}>
            <Info size={15} color="#0A0A0A" style={{ flexShrink: 0 }} />
            <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              Audit logs are immutable and tamper-evident. All entries are cryptographically signed and cannot be modified.
            </span>
          </div>
        </div>

        {/* Stats row */}
        <motion.div variants={staggerContainer} initial="initial" animate="animate"
          style={{ display: 'flex', gap: 16, marginBottom: 20 }}>
          {[
            { label: 'Total Logs',    value: loading ? '—' : total.toLocaleString(),        color: undefined             },
            { label: 'Failed Actions',value: loading ? '—' : failedCount.toLocaleString(),  color: 'var(--negative)'     },
            { label: 'This Page',     value: loading ? '—' : displayed.length.toString(),   color: undefined             },
            { label: 'Page',          value: loading ? '—' : `${page} / ${totalPages}`,     color: undefined             },
          ].map(s => (
            <motion.div key={s.label} variants={staggerItem} style={{ flex: 1, background: '#FFFFFF', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-lg)', padding: '16px 20px' }}>
              <div style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>{s.label}</div>
              <div style={{ fontSize: 22, fontWeight: 700, fontFamily: 'var(--font-mono)', color: s.color ?? 'var(--text-primary)' }}>{s.value}</div>
            </motion.div>
          ))}
        </motion.div>

        {/* Filter row */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16, flexWrap: 'wrap' }}>
          <NxSelect
            value={actionFilter}
            onValueChange={applyAction}
            options={ACTION_TYPES}
            placeholder="All Actions"
            width={200}
          />

          <PillGroup options={['All','Success','Failed']} active={statusFilter} onSelect={applyStatus} />

          <div style={{ position: 'relative', flex: 1, minWidth: 180 }}>
            <Search size={12} color="var(--text-muted)" style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
            <input
              value={search}
              onChange={e => applySearch(e.target.value)}
              placeholder="Search by email, action, or IP…"
              style={{ width: '100%', padding: '7px 12px 7px 30px', border: '1px solid var(--border-base)', borderRadius: 'var(--radius-md)', fontSize: 13, color: 'var(--text-primary)', outline: 'none', background: '#FFFFFF', boxSizing: 'border-box', fontFamily: 'inherit' }}
            />
          </div>

          <button style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '7px 14px', background: 'none', border: '1px solid var(--border-base)', borderRadius: 'var(--radius-md)', fontSize: 13, cursor: 'pointer', color: 'var(--text-secondary)', flexShrink: 0 }}
            onMouseEnter={e => { e.currentTarget.style.background = 'var(--bg-hover)'; e.currentTarget.style.color = 'var(--text-primary)'; }}
            onMouseLeave={e => { e.currentTarget.style.background = 'none'; e.currentTarget.style.color = 'var(--text-secondary)'; }}>
            <Download size={13} /> Export CSV
          </button>
        </div>

        {/* Audit Table — full width */}
        <div>
          <div style={{ ...panel, overflow: 'hidden', marginBottom: 14 }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ background: 'var(--bg-surface)', borderBottom: '1px solid var(--border-subtle)' }}>
                  {['TIMESTAMP','USER','ACTION','DETAILS','IP ADDRESS','STATUS',''].map((h, i) => (
                    <th key={i} style={{ padding: '10px 14px', textAlign: 'left', ...mono(10, 'var(--text-muted)', 600), textTransform: 'uppercase', letterSpacing: '0.05em', whiteSpace: 'nowrap' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <motion.tbody variants={staggerContainer} initial="initial" animate="animate">
                {loading ? (
                  Array.from({ length: 8 }).map((_, i) => <SkeletonAuditRow key={i} isLast={i === 7} />)
                ) : displayed.length === 0 ? (
                  <tr><td colSpan={7} style={{ padding: '40px 16px', textAlign: 'center', fontSize: 13, color: 'var(--text-muted)' }}>
                    {total === 0 ? 'No audit logs found.' : 'No entries match your search.'}
                  </td></tr>
                ) : displayed.map((entry, i) => (
                  <AuditRow
                    key={entry.id}
                    entry={entry}
                    expanded={expandedId === entry.id}
                    onToggle={() => toggleRow(entry.id)}
                    isLast={i === displayed.length - 1}
                  />
                ))}
              </motion.tbody>
            </table>
          </div>

          {/* Pagination */}
          {!loading && total > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ ...mono(12, 'var(--text-muted)') }}>Showing {startEntry}–{endEntry} of {total.toLocaleString()} entries</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                <button disabled={page === 1} onClick={() => setPage(p => p - 1)}
                  style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '6px 10px', background: 'none', border: '1px solid var(--border-base)', borderRadius: 'var(--radius-md)', fontSize: 12, cursor: page===1?'default':'pointer', color: page===1?'var(--text-muted)':'var(--text-primary)', opacity: page===1?0.5:1 }}>
                  <ChevronLeft size={13} /> Prev
                </button>
                {(() => {
                  let start = Math.max(1, page - 2);
                  let end   = Math.min(totalPages, start + 4);
                  start = Math.max(1, end - 4);
                  return Array.from(
                    { length: end - start + 1 },
                    (_, i) => start + i
                  ).map(pageNum => (
                    <button
                      key={pageNum}
                      onClick={() => setPage(pageNum)}
                      style={{
                        width: 30, height: 30, display: 'flex', alignItems: 'center', justifyContent: 'center',
                        background: page === pageNum ? '#0A0A0A' : 'none',
                        color: page === pageNum ? '#FFFFFF' : 'var(--text-secondary)',
                        border: page === pageNum ? 'none' : '1px solid var(--border-base)',
                        borderRadius: 'var(--radius-md)', fontSize: 12, fontFamily: 'var(--font-mono)',
                        cursor: 'pointer', fontWeight: page === pageNum ? 700 : 400,
                      }}
                    >
                      {pageNum}
                    </button>
                  ));
                })()}
                <button disabled={page===totalPages||totalPages===0} onClick={() => setPage(p => p+1)}
                  style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '6px 10px', background: 'none', border: '1px solid var(--border-base)', borderRadius: 'var(--radius-md)', fontSize: 12, cursor: (page===totalPages||totalPages===0)?'default':'pointer', color: (page===totalPages||totalPages===0)?'var(--text-muted)':'var(--text-primary)', opacity: (page===totalPages||totalPages===0)?0.5:1 }}>
                  Next <ChevronRight size={13} />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Below-table panels — 3 columns */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 20, marginTop: 20 }}>

          {/* Summary */}
          <div style={{ ...panel, padding: 20 }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 12 }}>Summary</div>
            <SummaryRow label="Total Logs"     value={total.toLocaleString()} />
            <SummaryRow label="Failed Actions" value={failedCount.toLocaleString()} color={failedCount > 0 ? 'var(--negative)' : undefined} />
            <SummaryRow label="Current Page"   value={`${page} / ${totalPages}`} />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0' }}>
              <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Per Page</span>
              <span style={{ ...mono(14, 'var(--text-primary)', 700) }}>{PER_PAGE}</span>
            </div>
          </div>

          {/* Hourly Activity */}
          <div style={{ ...panel, padding: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 12 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>Hourly Activity</div>
              <div style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>Last 7 days</div>
            </div>
            <BarChart data={activityBars} categories={hourCats} height={120} color="#0A0A0A" />
            {activityMeta && activityMeta.total_7d > 0 && (
              <div style={{
                display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8,
                marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--border-subtle)',
              }}>
                <div>
                  <div style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 3 }}>Total 7D</div>
                  <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', fontFamily: 'var(--font-mono)' }}>
                    {activityMeta.total_7d.toLocaleString()}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 3 }}>Peak Hour</div>
                  <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', fontFamily: 'var(--font-mono)' }}>
                    {String(activityMeta.peak_hour).padStart(2, '0')}:00
                    <span style={{ fontSize: 11, fontWeight: 400, color: 'var(--text-muted)', marginLeft: 4 }}>
                      ({activityMeta.peak_count} req)
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Action Types Filter */}
          <div style={{ ...panel, padding: 20 }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 14 }}>Action Types Filter</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {ACTION_TYPES.slice(1).map(a => (
                <div key={a}>
                  <div
                    onClick={() => applyAction(a)}
                    style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 3, cursor: 'pointer' }}
                  >
                    <span style={{ ...mono(11, actionFilter === a ? 'var(--text-primary)' : 'var(--text-secondary)', actionFilter === a ? 600 : 400) }}>{a}</span>
                  </div>
                  <div style={{ height: 3, background: 'var(--bg-elevated)', borderRadius: 2 }}>
                    <div style={{ width: actionFilter === a ? '100%' : '0%', height: '100%', background: '#0A0A0A', borderRadius: 2, transition: 'width 0.3s' }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

        </div>
      </motion.div>
    </Tooltip.Provider>
  );
}
