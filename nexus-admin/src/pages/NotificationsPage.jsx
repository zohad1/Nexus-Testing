import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  Bell, AlertTriangle, ArrowUpCircle,
  Check, X, RefreshCw, CheckCircle,
} from 'lucide-react';
import { pageVariants, staggerContainer, staggerItem } from '../lib/animations';
import { useToast } from '../hooks/useToast';
import { getToken } from '../lib/api';

const API = import.meta.env.VITE_API_URL || 'http://localhost:8000';

const SEV_STYLE = {
  low:      { bg: 'rgba(22,163,74,0.08)',   text: '#16A34A', border: 'rgba(22,163,74,0.15)'  },
  medium:   { bg: 'rgba(217,119,6,0.08)',   text: '#D97706', border: 'rgba(217,119,6,0.15)'  },
  high:     { bg: 'rgba(220,38,38,0.08)',   text: '#DC2626', border: 'rgba(220,38,38,0.15)'  },
  critical: { bg: 'rgba(127,0,0,0.10)',     text: '#991B1B', border: 'rgba(127,0,0,0.20)'    },
};

function timeAgo(iso) {
  if (!iso) return '';
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60)    return 'just now';
  if (diff < 3600)  return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

function SevBadge({ severity }) {
  const s = (severity || 'low').toLowerCase();
  const c = SEV_STYLE[s] || SEV_STYLE.low;
  return (
    <span style={{
      background: c.bg, color: c.text, border: `1px solid ${c.border}`,
      borderRadius: 20, padding: '1px 8px', fontSize: 9, fontWeight: 800,
      fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.06em',
    }}>
      {s}
    </span>
  );
}

export default function NotificationsPage() {
  const { toast } = useToast();

  const [items,        setItems]        = useState([]);
  const [stats,        setStats]        = useState(null);
  const [loading,      setLoading]      = useState(true);
  const [lastFetch,    setLastFetch]    = useState(null);
  const [resolving,    setResolving]    = useState({});
  const [reviewing,    setReviewing]    = useState({});
  const [activeFilter, setActiveFilter] = useState('all');

  const authHeaders = () => ({ Authorization: `Bearer ${getToken()}` });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res  = await fetch(`${API}/admin/notifications`, { headers: authHeaders() });
      const data = await res.json();
      setItems(data.notifications || []);
      setStats({
        total:         data.total,
        anomaly_count: data.anomaly_count,
        upgrade_count: data.upgrade_count,
      });
      setLastFetch(new Date());
    } catch (err) {
      console.error('Notifications load failed:', err);
      toast.error('Failed to load notifications');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const iv = setInterval(load, 30000);
    return () => clearInterval(iv);
  }, [load]);

  /* ── Actions ── */
  async function resolveAnomaly(id) {
    setResolving(p => ({ ...p, [id]: true }));
    try {
      const res = await fetch(`${API}/admin/notifications/resolve-anomaly/${id}`,
        { method: 'POST', headers: authHeaders() });
      if (res.ok) {
        setItems(p => p.filter(n => !(n.type === 'anomaly' && n.id === id)));
        setStats(p => p ? { ...p, total: Math.max(0, p.total - 1), anomaly_count: Math.max(0, p.anomaly_count - 1) } : p);
        toast.success('Alert resolved');
      } else {
        toast.error('Failed to resolve alert');
      }
    } catch { toast.error('Network error'); }
    finally { setResolving(p => ({ ...p, [id]: false })); }
  }

  async function approveUpgrade(id) {
    setReviewing(p => ({ ...p, [`${id}_approve`]: true }));
    try {
      const res = await fetch(`${API}/admin/notifications/approve-upgrade/${id}`,
        { method: 'POST', headers: authHeaders() });
      if (res.ok) {
        setItems(p => p.filter(n => !(n.type === 'upgrade' && n.id === id)));
        setStats(p => p ? { ...p, total: Math.max(0, p.total - 1), upgrade_count: Math.max(0, p.upgrade_count - 1) } : p);
        toast.success('Upgrade approved — user role updated');
      } else {
        const err = await res.json().catch(() => ({}));
        toast.error(err.detail || 'Failed to approve upgrade');
      }
    } catch { toast.error('Network error'); }
    finally { setReviewing(p => ({ ...p, [`${id}_approve`]: false })); }
  }

  async function rejectUpgrade(id) {
    setReviewing(p => ({ ...p, [`${id}_reject`]: true }));
    try {
      const res = await fetch(`${API}/admin/notifications/reject-upgrade/${id}`,
        { method: 'POST', headers: authHeaders() });
      if (res.ok) {
        setItems(p => p.filter(n => !(n.type === 'upgrade' && n.id === id)));
        setStats(p => p ? { ...p, total: Math.max(0, p.total - 1), upgrade_count: Math.max(0, p.upgrade_count - 1) } : p);
        toast.success('Upgrade request rejected');
      } else {
        toast.error('Failed to reject request');
      }
    } catch { toast.error('Network error'); }
    finally { setReviewing(p => ({ ...p, [`${id}_reject`]: false })); }
  }

  const filtered = items.filter(n => {
    if (activeFilter === 'anomaly') return n.type === 'anomaly';
    if (activeFilter === 'upgrade') return n.type === 'upgrade';
    return true;
  });

  const panel = {
    background: '#FFFFFF',
    border:     '1px solid var(--border-subtle)',
    borderRadius: 'var(--radius-lg)',
  };

  return (
    <motion.div variants={pageVariants} initial="initial" animate="animate" exit="exit" style={{ padding: 24 }}>

      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 28 }}>
        <div>
          <h1 style={{ fontSize: 26, fontWeight: 700, color: '#0A0A0A', margin: '0 0 6px', fontFamily: 'var(--font-display, Syne, sans-serif)' }}>
            Notifications
          </h1>
          <p style={{ fontSize: 14, color: '#4B5563', margin: 0 }}>
            Pending upgrade requests and unresolved anomaly alerts
            {lastFetch && (
              <span style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', marginLeft: 10 }}>
                Updated {lastFetch.toLocaleTimeString()}
              </span>
            )}
          </p>
        </div>
        <button
          onClick={load}
          disabled={loading}
          style={{
            display: 'flex', alignItems: 'center', gap: 5,
            padding: '8px 14px', background: 'none', border: '1px solid var(--border-base)',
            borderRadius: 'var(--radius-md)', fontSize: 12, cursor: loading ? 'not-allowed' : 'pointer',
            color: 'var(--text-secondary)', fontFamily: 'inherit',
          }}
          onMouseEnter={e => { if (!loading) e.currentTarget.style.background = 'var(--bg-hover)'; }}
          onMouseLeave={e => { e.currentTarget.style.background = 'none'; }}
        >
          <RefreshCw size={12} style={{ animation: loading ? 'spin 1s linear infinite' : 'none' }} />
          Refresh
        </button>
      </div>

      {/* Stats cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 14, marginBottom: 24 }}>
        {[
          { label: 'Total Pending',     value: stats?.total,         icon: Bell,          color: '#0A0A0A'  },
          { label: 'Anomaly Alerts',    value: stats?.anomaly_count, icon: AlertTriangle, color: '#DC2626'  },
          { label: 'Upgrade Requests',  value: stats?.upgrade_count, icon: ArrowUpCircle, color: '#D97706'  },
        ].map(s => (
          <div key={s.label} style={{ ...panel, padding: '16px 20px', display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{ width: 40, height: 40, borderRadius: 'var(--radius-md)', background: 'var(--bg-elevated)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <s.icon size={18} color={s.color} />
            </div>
            <div>
              {loading
                ? <div style={{ height: 26, width: 40, background: 'var(--bg-elevated)', borderRadius: 4 }} />
                : <div style={{ fontSize: 26, fontWeight: 700, color: s.color, fontFamily: 'var(--font-mono)', lineHeight: 1 }}>{s.value ?? '—'}</div>
              }
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 3 }}>{s.label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Filter tabs */}
      <div style={{ display: 'flex', gap: 0, borderBottom: '1px solid rgba(0,0,0,0.08)', marginBottom: 20 }}>
        {[
          { key: 'all',     label: 'All',              count: stats?.total         },
          { key: 'anomaly', label: 'Anomaly Alerts',   count: stats?.anomaly_count },
          { key: 'upgrade', label: 'Upgrade Requests', count: stats?.upgrade_count },
        ].map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveFilter(tab.key)}
            style={{
              padding: '10px 20px', border: 'none', background: 'transparent', cursor: 'pointer',
              fontSize: 13, fontWeight: activeFilter === tab.key ? 700 : 400,
              color: activeFilter === tab.key ? '#0A0A0A' : '#6B7280',
              borderBottom: activeFilter === tab.key ? '2px solid #0A0A0A' : '2px solid transparent',
              marginBottom: -1, transition: 'color 0.15s',
              display: 'flex', alignItems: 'center', gap: 7,
            }}
          >
            {tab.label}
            {tab.count > 0 && (
              <span style={{
                background: activeFilter === tab.key ? '#0A0A0A' : 'var(--bg-elevated)',
                color: activeFilter === tab.key ? '#FFFFFF' : 'var(--text-muted)',
                borderRadius: 20, padding: '1px 7px', fontSize: 10, fontWeight: 800,
                fontFamily: 'var(--font-mono)',
              }}>
                {tab.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Loading */}
      {loading && items.length === 0 && (
        <div style={{ textAlign: 'center', padding: 60, color: '#9CA3AF' }}>Loading notifications…</div>
      )}

      {/* Empty state */}
      {!loading && filtered.length === 0 && (
        <div style={{ textAlign: 'center', padding: 60, background: '#F8F9FA', borderRadius: 8, border: '1px solid rgba(0,0,0,0.06)' }}>
          <CheckCircle size={36} color="#16A34A" style={{ marginBottom: 12 }} />
          <div style={{ fontSize: 15, fontWeight: 600, color: '#0A0A0A', marginBottom: 6 }}>All clear</div>
          <div style={{ fontSize: 13, color: '#4B5563' }}>
            {activeFilter === 'all'
              ? 'No pending actions require your attention.'
              : `No pending ${activeFilter === 'anomaly' ? 'anomaly alerts' : 'upgrade requests'}.`}
          </div>
        </div>
      )}

      {/* Notification list */}
      {filtered.length > 0 && (
        <motion.div variants={staggerContainer} initial="initial" animate="animate"
          style={{ ...panel, overflow: 'hidden' }}>
          {filtered.map((n, i) => {
            const sev    = SEV_STYLE[(n.severity || 'low').toLowerCase()] || SEV_STYLE.low;
            const isLast = i === filtered.length - 1;

            return (
              <motion.div
                key={`${n.type}-${n.id}`}
                variants={staggerItem}
                style={{
                  display: 'flex', alignItems: 'flex-start', gap: 14,
                  padding: '16px 20px',
                  borderBottom: isLast ? 'none' : '1px solid var(--border-subtle)',
                }}
              >
                {/* Icon */}
                <div style={{
                  width: 38, height: 38, borderRadius: '50%', flexShrink: 0,
                  background: sev.bg, border: `1px solid ${sev.border}`,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                  {n.type === 'anomaly'
                    ? <AlertTriangle size={16} color={sev.text} />
                    : <ArrowUpCircle size={16} color={sev.text} />
                  }
                </div>

                {/* Content */}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 3, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 13, fontWeight: 600, color: '#0A0A0A' }}>{n.title}</span>
                    <SevBadge severity={n.severity} />
                  </div>
                  <div style={{ fontSize: 12, color: '#4B5563', lineHeight: 1.5, marginBottom: 5 }}>
                    {n.message}
                  </div>
                  <div style={{ display: 'flex', gap: 12, fontSize: 11, color: '#9CA3AF', fontFamily: 'var(--font-mono)', alignItems: 'center', flexWrap: 'wrap' }}>
                    <span>{timeAgo(n.created_at)}</span>
                    {n.type === 'anomaly' && n.score != null && (
                      <span>Score: {n.score.toFixed(4)}</span>
                    )}
                    {n.type === 'upgrade' && n.current_label && (
                      <span>{n.current_label} → {n.requested_label}</span>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div style={{ display: 'flex', gap: 8, flexShrink: 0, alignItems: 'center' }}>
                  {n.type === 'anomaly' && (
                    <button
                      onClick={() => resolveAnomaly(n.id)}
                      disabled={resolving[n.id]}
                      style={{
                        display: 'flex', alignItems: 'center', gap: 5,
                        padding: '7px 14px',
                        background: resolving[n.id] ? 'var(--bg-elevated)' : 'rgba(22,163,74,0.08)',
                        color:      resolving[n.id] ? 'var(--text-muted)'  : '#16A34A',
                        border: '1px solid rgba(22,163,74,0.2)', borderRadius: 'var(--radius-md)',
                        fontSize: 12, fontWeight: 600, cursor: resolving[n.id] ? 'not-allowed' : 'pointer',
                        fontFamily: 'inherit', transition: 'all 0.15s',
                      }}
                    >
                      <Check size={12} />
                      {resolving[n.id] ? '…' : 'Resolve'}
                    </button>
                  )}

                  {n.type === 'upgrade' && (
                    <>
                      <button
                        onClick={() => approveUpgrade(n.id)}
                        disabled={reviewing[`${n.id}_approve`]}
                        style={{
                          display: 'flex', alignItems: 'center', gap: 5,
                          padding: '7px 14px',
                          background: reviewing[`${n.id}_approve`] ? 'var(--bg-elevated)' : '#0A0A0A',
                          color:      reviewing[`${n.id}_approve`] ? 'var(--text-muted)'  : '#FFFFFF',
                          border: 'none', borderRadius: 'var(--radius-md)',
                          fontSize: 12, fontWeight: 600,
                          cursor: reviewing[`${n.id}_approve`] ? 'not-allowed' : 'pointer',
                          fontFamily: 'inherit',
                        }}
                      >
                        <Check size={12} />
                        {reviewing[`${n.id}_approve`] ? '…' : 'Approve'}
                      </button>
                      <button
                        onClick={() => rejectUpgrade(n.id)}
                        disabled={reviewing[`${n.id}_reject`]}
                        style={{
                          display: 'flex', alignItems: 'center', gap: 5,
                          padding: '7px 10px',
                          background: 'none', color: '#DC2626',
                          border: '1px solid rgba(220,38,38,0.2)', borderRadius: 'var(--radius-md)',
                          fontSize: 12, fontWeight: 600,
                          cursor: reviewing[`${n.id}_reject`] ? 'not-allowed' : 'pointer',
                          fontFamily: 'inherit',
                        }}
                        onMouseEnter={e => { if (!reviewing[`${n.id}_reject`]) e.currentTarget.style.background = 'rgba(220,38,38,0.05)'; }}
                        onMouseLeave={e => { e.currentTarget.style.background = 'none'; }}
                      >
                        <X size={12} />
                        {reviewing[`${n.id}_reject`] ? '…' : 'Reject'}
                      </button>
                    </>
                  )}
                </div>
              </motion.div>
            );
          })}
        </motion.div>
      )}

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </motion.div>
  );
}
