import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { AlertTriangle, CheckCircle, RefreshCw, Bell, Search, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { anomalyAPI } from '../lib/api';
import { pageVariants, staggerContainer, staggerItem } from '../lib/animations';
import { useToast } from '../hooks/useToast';

const SEVERITY_COLORS = {
  high:     { bg: 'rgba(220,38,38,0.07)',   border: 'rgba(220,38,38,0.2)',   text: '#DC2626' },
  medium:   { bg: 'rgba(217,119,6,0.07)',   border: 'rgba(217,119,6,0.2)',   text: '#D97706' },
  low:      { bg: 'rgba(37,99,235,0.07)',   border: 'rgba(37,99,235,0.2)',   text: '#2563EB' },
  critical: { bg: 'rgba(127,0,255,0.07)',   border: 'rgba(127,0,255,0.2)',   text: '#7C3AED' },
};

function SeverityBadge({ severity }) {
  const s = (severity ?? 'low').toLowerCase();
  const c = SEVERITY_COLORS[s] ?? SEVERITY_COLORS.low;
  return (
    <span style={{
      background: c.bg, border: `1px solid ${c.border}`, color: c.text,
      borderRadius: 20, padding: '2px 10px', fontSize: 10, fontWeight: 700,
      fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.06em',
    }}>
      {s}
    </span>
  );
}

function AlertRow({ alert, onAck, acking }) {
  const [hov, setHov] = useState(false);
  const ts = alert.created_at ? new Date(alert.created_at) : null;
  const sev = (alert.severity ?? 'low').toLowerCase();
  const color = SEVERITY_COLORS[sev]?.text ?? '#2563EB';

  return (
    <motion.div
      variants={staggerItem}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        background:   '#FFFFFF',
        border:       `1px solid ${alert.acknowledged ? 'rgba(0,0,0,0.06)' : 'rgba(0,0,0,0.1)'}`,
        borderLeft:   `4px solid ${alert.acknowledged ? '#D1D5DB' : color}`,
        borderRadius: 8,
        padding:      '14px 18px',
        display:      'flex',
        alignItems:   'center',
        gap:          14,
        opacity:      alert.acknowledged ? 0.6 : 1,
        transition:   'opacity 0.2s, box-shadow 0.15s',
        boxShadow:    hov && !alert.acknowledged ? '0 2px 8px rgba(0,0,0,0.06)' : 'none',
      }}
    >
      <div style={{
        width: 34, height: 34, borderRadius: '50%', flexShrink: 0,
        background: alert.acknowledged ? '#F3F4F6' : 'rgba(220,38,38,0.08)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
        {alert.acknowledged
          ? <CheckCircle size={15} color="#9CA3AF" />
          : <AlertTriangle size={15} color={color} />
        }
      </div>

      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 3, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 13, fontWeight: 700, color: '#0A0A0A', fontFamily: 'var(--font-mono)' }}>
            {alert.coin ?? '—'}
          </span>
          <SeverityBadge severity={alert.severity} />
          {alert.acknowledged && (
            <span style={{ fontSize: 10, color: '#9CA3AF', fontFamily: 'var(--font-mono)', background: '#F3F4F6', borderRadius: 4, padding: '1px 6px' }}>
              RESOLVED
            </span>
          )}
          {alert.alert_type && (
            <span style={{ fontSize: 10, color: '#6B7280', fontFamily: 'var(--font-mono)' }}>
              {alert.alert_type}
            </span>
          )}
        </div>
        <div style={{ fontSize: 12, color: '#4B5563', marginBottom: 3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {alert.description ?? 'Anomaly detected'}
        </div>
        <div style={{ fontSize: 11, color: '#9CA3AF', fontFamily: 'var(--font-mono)', display: 'flex', gap: 12 }}>
          {ts && <span>{ts.toLocaleDateString()} {ts.toLocaleTimeString()}</span>}
          <span>Score: <strong>{(+alert.score || 0).toFixed(4)}</strong></span>
        </div>
      </div>

      {!alert.acknowledged && (
        <button
          onClick={() => onAck(alert.id)}
          disabled={acking === alert.id}
          style={{
            flexShrink: 0,
            background: acking === alert.id ? '#F3F4F6' : (hov ? '#0A0A0A' : '#F3F4F6'),
            color:      acking === alert.id ? '#9CA3AF' : (hov ? '#FFFFFF' : '#374151'),
            border:     '1px solid rgba(0,0,0,0.1)',
            borderRadius: 6,
            padding:    '6px 14px',
            fontSize:   12,
            fontWeight: 600,
            cursor:     acking === alert.id ? 'not-allowed' : 'pointer',
            transition: 'all 0.15s',
            whiteSpace: 'nowrap',
          }}
        >
          {acking === alert.id ? 'Resolving…' : 'Resolve'}
        </button>
      )}
    </motion.div>
  );
}

const PER_PAGE = 20;

export default function AlertsAdminPage() {
  const { toast } = useToast();

  const [stats,       setStats]       = useState(null);
  const [alerts,      setAlerts]      = useState([]);
  const [total,       setTotal]       = useState(0);
  const [totalPages,  setTotalPages]  = useState(1);
  const [page,        setPage]        = useState(1);

  const [loading,     setLoading]     = useState(true);
  const [statsLoad,   setStatsLoad]   = useState(true);
  const [acking,      setAcking]      = useState(null);
  const [ackingAll,   setAckingAll]   = useState(false);

  const [tab,         setTab]         = useState('active');   // active | resolved | all
  const [severity,    setSeverity]    = useState('all');
  const [coin,        setCoin]        = useState('all');
  const [search,      setSearch]      = useState('');
  const [searchInput, setSearchInput] = useState('');

  const loadStats = useCallback(async () => {
    setStatsLoad(true);
    try {
      const res = await anomalyAPI.getStats();
      setStats(res.data);
    } catch (err) {
      console.error('Stats fetch failed:', err);
    } finally {
      setStatsLoad(false);
    }
  }, []);

  const loadAlerts = useCallback(async (p = page) => {
    setLoading(true);
    try {
      const params = {
        page,
        per_page: PER_PAGE,
        status:   tab === 'all' ? undefined : tab,
      };
      if (severity !== 'all') params.severity = severity;
      if (coin !== 'all')     params.coin      = coin;
      if (search)             params.search    = search;
      params.page = p;

      const res = await anomalyAPI.getAlerts(params);
      const d   = res.data;
      setAlerts(d.alerts ?? []);
      setTotal(d.total ?? 0);
      setTotalPages(d.total_pages ?? 1);
    } catch (err) {
      console.error('Alerts fetch failed:', err);
      toast.error('Failed to load alerts');
    } finally {
      setLoading(false);
    }
  }, [tab, severity, coin, search, page]);

  useEffect(() => { loadStats(); }, []);

  useEffect(() => {
    setPage(1);
    loadAlerts(1);
  }, [tab, severity, coin, search]);

  useEffect(() => {
    loadAlerts(page);
  }, [page]);

  function refresh() {
    loadStats();
    loadAlerts(page);
  }

  async function handleAck(id) {
    setAcking(id);
    try {
      await anomalyAPI.acknowledge(id);
      toast.success('Alert resolved');
      loadStats();
      loadAlerts(page);
    } catch (err) {
      toast.error(err?.response?.data?.detail || 'Failed to resolve alert');
    } finally {
      setAcking(null);
    }
  }

  async function handleAckAll() {
    setAckingAll(true);
    try {
      await anomalyAPI.acknowledgeAll();
      toast.success('All active alerts resolved');
      loadStats();
      loadAlerts(page);
    } catch (err) {
      toast.error('Failed to resolve all alerts');
    } finally {
      setAckingAll(false);
    }
  }

  function handleSearchSubmit(e) {
    e.preventDefault();
    setSearch(searchInput.trim());
  }

  function clearSearch() {
    setSearchInput('');
    setSearch('');
  }

  const coins    = stats?.coins ?? [];
  const activeN  = stats?.active   ?? 0;
  const resolvedN= stats?.resolved ?? 0;
  const totalN   = stats?.total    ?? 0;
  const highN    = stats?.high     ?? 0;

  return (
    <motion.div variants={pageVariants} initial="initial" animate="animate" exit="exit" style={{ padding: 24 }}>

      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 28 }}>
        <div>
          <h1 style={{ fontSize: 26, fontWeight: 700, color: '#0A0A0A', margin: '0 0 6px', fontFamily: 'var(--font-display, Syne, sans-serif)' }}>
            Anomaly Alerts
          </h1>
          <p style={{ fontSize: 14, color: '#4B5563', margin: 0 }}>
            Review and resolve AI-detected market anomalies
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          {highN > 0 && (
            <div style={{
              background: 'rgba(220,38,38,0.08)', border: '1px solid rgba(220,38,38,0.2)',
              borderRadius: 8, padding: '8px 14px', fontSize: 13, fontWeight: 700, color: '#DC2626',
            }}>
              {highN} high severity
            </div>
          )}
          {activeN > 0 && (
            <button
              onClick={handleAckAll}
              disabled={ackingAll}
              style={{
                padding: '8px 14px', background: ackingAll ? '#F3F4F6' : '#0A0A0A',
                border: 'none', borderRadius: 6,
                fontSize: 12, fontWeight: 600, cursor: ackingAll ? 'not-allowed' : 'pointer',
                color: ackingAll ? '#9CA3AF' : '#FFFFFF',
              }}
            >
              {ackingAll ? 'Resolving…' : `Resolve All (${activeN})`}
            </button>
          )}
          <button
            onClick={refresh}
            disabled={loading}
            style={{
              display: 'flex', alignItems: 'center', gap: 5,
              padding: '8px 14px', background: 'none', border: '1px solid rgba(0,0,0,0.1)',
              borderRadius: 6, fontSize: 12, cursor: loading ? 'not-allowed' : 'pointer',
              color: '#6B7280',
            }}
          >
            <RefreshCw size={12} style={{ animation: loading ? 'spin 1s linear infinite' : 'none' }} />
            Refresh
          </button>
        </div>
      </div>

      {/* Stats cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px,1fr))', gap: 14, marginBottom: 24 }}>
        {[
          { label: 'Total Alerts',  value: totalN,    color: '#0A0A0A' },
          { label: 'Active',        value: activeN,   color: '#DC2626' },
          { label: 'Resolved',      value: resolvedN, color: '#16A34A' },
          { label: 'High Severity', value: highN,     color: '#D97706' },
        ].map(s => (
          <div key={s.label} style={{
            background: '#FFFFFF', border: '1px solid rgba(0,0,0,0.08)',
            borderRadius: 8, padding: '14px 18px',
          }}>
            <div style={{
              fontSize: 10, fontWeight: 600, color: '#9CA3AF',
              fontFamily: 'var(--font-mono)', textTransform: 'uppercase',
              letterSpacing: '0.06em', marginBottom: 6,
            }}>
              {s.label}
            </div>
            {statsLoad
              ? <div style={{ height: 24, width: 40, background: '#F3F4F6', borderRadius: 4 }} />
              : <div style={{ fontSize: 22, fontWeight: 700, color: s.color, fontFamily: 'var(--font-mono)' }}>{s.value}</div>
            }
          </div>
        ))}
      </div>

      {/* Filters row */}
      <div style={{ display: 'flex', gap: 10, marginBottom: 16, flexWrap: 'wrap', alignItems: 'center' }}>
        {/* Search */}
        <form onSubmit={handleSearchSubmit} style={{ position: 'relative', flex: '1 1 220px', minWidth: 160 }}>
          <Search size={13} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#9CA3AF' }} />
          <input
            value={searchInput}
            onChange={e => setSearchInput(e.target.value)}
            placeholder="Search coin, description…"
            style={{
              width: '100%', paddingLeft: 30, paddingRight: search ? 28 : 10,
              paddingTop: 7, paddingBottom: 7,
              border: '1px solid rgba(0,0,0,0.1)', borderRadius: 6,
              fontSize: 12, outline: 'none', boxSizing: 'border-box',
              fontFamily: 'inherit', background: '#FFFFFF',
            }}
          />
          {search && (
            <button type="button" onClick={clearSearch} style={{
              position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)',
              background: 'none', border: 'none', cursor: 'pointer', padding: 0,
              display: 'flex', alignItems: 'center',
            }}>
              <X size={12} color="#9CA3AF" />
            </button>
          )}
        </form>

        {/* Severity filter */}
        <select
          value={severity}
          onChange={e => setSeverity(e.target.value)}
          style={{
            padding: '7px 10px', border: '1px solid rgba(0,0,0,0.1)', borderRadius: 6,
            fontSize: 12, background: '#FFFFFF', cursor: 'pointer', outline: 'none',
            fontFamily: 'inherit', color: '#374151',
          }}
        >
          <option value="all">All Severities</option>
          <option value="critical">Critical</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>

        {/* Coin filter */}
        <select
          value={coin}
          onChange={e => setCoin(e.target.value)}
          style={{
            padding: '7px 10px', border: '1px solid rgba(0,0,0,0.1)', borderRadius: 6,
            fontSize: 12, background: '#FFFFFF', cursor: 'pointer', outline: 'none',
            fontFamily: 'inherit', color: '#374151',
          }}
        >
          <option value="all">All Coins</option>
          {coins.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 0, borderBottom: '1px solid rgba(0,0,0,0.08)', marginBottom: 20 }}>
        {[
          { key: 'active',   label: `Active (${activeN})`   },
          { key: 'resolved', label: `Resolved (${resolvedN})` },
          { key: 'all',      label: `All (${totalN})`        },
        ].map(f => (
          <button
            key={f.key}
            onClick={() => setTab(f.key)}
            style={{
              padding: '10px 20px', border: 'none', background: 'transparent', cursor: 'pointer',
              fontSize: 13, fontWeight: tab === f.key ? 700 : 400,
              color: tab === f.key ? '#0A0A0A' : '#6B7280',
              borderBottom: tab === f.key ? '2px solid #0A0A0A' : '2px solid transparent',
              marginBottom: -1, transition: 'color 0.15s',
            }}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Loading skeleton */}
      {loading && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} style={{
              height: 72, background: '#F9FAFB', borderRadius: 8,
              border: '1px solid rgba(0,0,0,0.06)', animation: 'pulse 1.5s ease-in-out infinite',
            }} />
          ))}
        </div>
      )}

      {/* Empty state */}
      {!loading && alerts.length === 0 && (
        <div style={{ textAlign: 'center', padding: 60, background: '#F9FAFB', borderRadius: 8, border: '1px solid rgba(0,0,0,0.06)' }}>
          <Bell size={36} color="#D1D5DB" style={{ marginBottom: 12 }} />
          <div style={{ fontSize: 15, fontWeight: 600, color: '#0A0A0A', marginBottom: 6 }}>
            No alerts found
          </div>
          <div style={{ fontSize: 13, color: '#6B7280' }}>
            {tab === 'active' ? 'No active anomalies detected.' : search ? 'No alerts match your search.' : `No ${tab} alerts found.`}
          </div>
        </div>
      )}

      {/* Alert list */}
      {!loading && alerts.length > 0 && (
        <motion.div variants={staggerContainer} initial="initial" animate="animate" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {alerts.map(alert => (
            <AlertRow key={alert.id} alert={alert} onAck={handleAck} acking={acking} />
          ))}
        </motion.div>
      )}

      {/* Pagination */}
      {!loading && totalPages > 1 && (
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          marginTop: 20, padding: '12px 16px',
          background: '#FFFFFF', border: '1px solid rgba(0,0,0,0.08)', borderRadius: 8,
        }}>
          <span style={{ fontSize: 12, color: '#6B7280', fontFamily: 'var(--font-mono)' }}>
            {((page - 1) * PER_PAGE) + 1}–{Math.min(page * PER_PAGE, total)} of {total}
          </span>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={page <= 1}
              style={{
                display: 'flex', alignItems: 'center', gap: 4,
                padding: '6px 12px', border: '1px solid rgba(0,0,0,0.1)',
                borderRadius: 6, background: '#FFFFFF', cursor: page <= 1 ? 'not-allowed' : 'pointer',
                fontSize: 12, color: page <= 1 ? '#D1D5DB' : '#374151',
              }}
            >
              <ChevronLeft size={13} /> Prev
            </button>
            {Array.from({ length: totalPages }, (_, i) => i + 1)
              .filter(p => p === 1 || p === totalPages || Math.abs(p - page) <= 1)
              .reduce((acc, p, idx, arr) => {
                if (idx > 0 && p - arr[idx - 1] > 1) acc.push('…');
                acc.push(p);
                return acc;
              }, [])
              .map((p, idx) =>
                p === '…'
                  ? <span key={`ellipsis-${idx}`} style={{ padding: '6px 4px', fontSize: 12, color: '#9CA3AF' }}>…</span>
                  : (
                    <button
                      key={p}
                      onClick={() => setPage(p)}
                      style={{
                        padding: '6px 11px', border: '1px solid rgba(0,0,0,0.1)',
                        borderRadius: 6, background: p === page ? '#0A0A0A' : '#FFFFFF',
                        cursor: 'pointer', fontSize: 12, fontWeight: p === page ? 700 : 400,
                        color: p === page ? '#FFFFFF' : '#374151',
                      }}
                    >
                      {p}
                    </button>
                  )
              )
            }
            <button
              onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              style={{
                display: 'flex', alignItems: 'center', gap: 4,
                padding: '6px 12px', border: '1px solid rgba(0,0,0,0.1)',
                borderRadius: 6, background: '#FFFFFF', cursor: page >= totalPages ? 'not-allowed' : 'pointer',
                fontSize: 12, color: page >= totalPages ? '#D1D5DB' : '#374151',
              }}
            >
              Next <ChevronRight size={13} />
            </button>
          </div>
        </div>
      )}

      <style>{`
        @keyframes spin  { to { transform: rotate(360deg); } }
        @keyframes pulse { 0%,100% { opacity:1; } 50% { opacity:0.5; } }
      `}</style>
    </motion.div>
  );
}
