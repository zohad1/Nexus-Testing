import { useState, useEffect, useCallback, useRef } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import NumberFlow from '@number-flow/react';
import {
  RefreshCw, Brain, TrendingUp, Newspaper, AlertTriangle,
  FileBarChart, ClipboardList, CheckCircle, UserPlus,
  ArrowUpCircle, FileText, ShieldCheck, Download,
  Activity, Database, Server, Users,
} from 'lucide-react';
import {
  dashboardAPI, aiAPI, actionsAPI, auditAPI, upgradeAPI,
} from '../lib/api';
import { pageVariants } from '../lib/animations';


/* ════════════════════════════════════════════════════════════════════════════
   STYLES / CONSTANTS
════════════════════════════════════════════════════════════════════════════ */

const SKEL_CSS = `
  @keyframes skelShimmer { 0%{background-position:200% 0} 100%{background-position:-200% 0} }
  @keyframes dash-spin   { to { stroke-dashoffset: 0; } }
  @keyframes spin        { to { transform: rotate(360deg); } }
`;

const card = {
  background: '#FFFFFF',
  border: '1px solid rgba(0,0,0,0.12)',
  borderRadius: 12,
  padding: 32,
  boxShadow: '0 1px 3px rgba(0,0,0,0.06), 0 1px 2px rgba(0,0,0,0.04)',
};

const PERIOD_MAP = { Today: 'today', '7D': '7D', '30D': '30D' };

/* ════════════════════════════════════════════════════════════════════════════
   SUB-COMPONENTS
════════════════════════════════════════════════════════════════════════════ */

function Skel({ w = '100%', h = 16, radius = 6, style: sx = {} }) {
  return (
    <div style={{
      width: w, height: h, borderRadius: radius, flexShrink: 0,
      background: 'linear-gradient(90deg,#F3F4F6 25%,#E9EAEC 50%,#F3F4F6 75%)',
      backgroundSize: '200% 100%', animation: 'skelShimmer 1.4s infinite', ...sx,
    }} />
  );
}

function SectionHead({ num, title, subtitle, action }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 24 }}>
      <div>
        <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-muted)', letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: 6 }}>
          {num}
        </div>
        <h2 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 34, fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1.1 }}>
          {title}
        </h2>
        {subtitle && (
          <p style={{ margin: '6px 0 0', fontSize: 13, color: 'var(--text-secondary)', fontFamily: 'var(--font-body, Inter, sans-serif)' }}>
            {subtitle}
          </p>
        )}
      </div>
      {action && <div style={{ flexShrink: 0 }}>{action}</div>}
    </div>
  );
}

function Sparkline({ data = [], color = 'var(--text-primary)', w = 80, h = 32 }) {
  if (!data.length) return null;
  const min = Math.min(...data), max = Math.max(...data);
  const range = max - min || 1;
  const step  = w / (data.length - 1);
  const pts   = data.map((v, i) => `${i * step},${h - ((v - min) / range) * h}`).join(' ');
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} fill="none" style={{ flexShrink: 0 }}>
      <polyline points={pts} stroke={color} strokeWidth={1.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ArcGauge({ pct = 0, color = 'var(--text-primary)', size = 56 }) {
  const r  = 22, cx = size / 2, cy = size / 2;
  const circ = 2 * Math.PI * r;
  const gap  = circ * 0.25;
  const avail = circ - gap;
  const dash  = (pct / 100) * avail;
  const offset = circ * 0.125;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ flexShrink: 0 }}>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="var(--border-subtle)" strokeWidth={4}
        strokeDasharray={`${avail} ${gap}`} strokeDashoffset={-offset} strokeLinecap="round" />
      <circle cx={cx} cy={cy} r={r} fill="none" stroke={color} strokeWidth={4}
        strokeDasharray={`${dash} ${circ - dash}`} strokeDashoffset={-offset} strokeLinecap="round"
        style={{ transition: 'stroke-dasharray 0.6s ease' }} />
      <text x={cx} y={cy + 5} textAnchor="middle"
        style={{ fontFamily: 'var(--font-mono)', fontSize: 11, fontWeight: 700, fill: 'var(--text-primary)' }}>
        {pct}%
      </text>
    </svg>
  );
}

function FeedIcon({ type }) {
  const MAP = {
    ANOMALY: { bg: 'var(--negative)',                    Icon: AlertTriangle, iconColor: '#FFFFFF' },
    MODEL:   { bg: '#0A0A0A',                            Icon: CheckCircle,   iconColor: '#FFFFFF' },
    USER:    { bg: 'var(--positive-bg, #DCFCE7)',        Icon: UserPlus,      iconColor: 'var(--positive)' },
    UPGRADE: { bg: '#0A0A0A',                            Icon: ArrowUpCircle, iconColor: '#FFFFFF' },
    REPORT:  { bg: 'var(--bg-surface, #F8F9FA)',         Icon: FileText,      iconColor: 'var(--text-muted)' },
    AUDIT:   { bg: 'var(--bg-surface, #F8F9FA)',         Icon: ShieldCheck,   iconColor: 'var(--text-muted)' },
  };
  const cfg = MAP[type] ?? MAP.AUDIT;
  return (
    <div style={{ width: 28, height: 28, borderRadius: 6, background: cfg.bg, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <cfg.Icon size={13} color={cfg.iconColor} />
    </div>
  );
}

function FeedPill({ type }) {
  const MAP = {
    ANOMALY: { label: 'CRITICAL', bg: '#0A0A0A',    color: '#FFFFFF',              border: 'none' },
    MODEL:   { label: 'PASS',     bg: 'transparent', color: 'var(--text-muted)',   border: '1px solid var(--border-base)' },
    USER:    { label: 'NEW',      bg: 'transparent', color: 'var(--positive)',     border: '1px solid var(--positive-border, rgba(22,163,74,0.3))' },
    UPGRADE: { label: 'PENDING',  bg: 'transparent', color: 'var(--text-muted)',   border: '1px solid var(--border-base)' },
    REPORT:  { label: 'AUTO',     bg: 'transparent', color: 'var(--text-muted)',   border: '1px solid var(--border-base)' },
    AUDIT:   { label: 'PASS',     bg: 'transparent', color: 'var(--text-muted)',   border: '1px solid var(--border-base)' },
  };
  const cfg = MAP[type] ?? MAP.AUDIT;
  return (
    <span style={{ background: cfg.bg, color: cfg.color, border: cfg.border, borderRadius: 20, padding: '2px 9px', fontSize: 9, fontWeight: 700, fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.06em', flexShrink: 0, whiteSpace: 'nowrap' }}>
      {cfg.label}
    </span>
  );
}

function timeAgo(dateStr) {
  if (!dateStr) return '';
  const diff = Date.now() - new Date(dateStr).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1)  return 'just now';
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  return `${Math.floor(h / 24)}d`;
}

function auditEventType(action = '') {
  const a = action.toUpperCase();
  if (a.includes('ANOMALY') || a.includes('ALERT'))                              return 'ANOMALY';
  if (a.includes('RETRAIN') || a.includes('MODEL'))                              return 'MODEL';
  if (a.includes('REGISTER') || a.includes('SIGNUP') || a.includes('USER_CREATED')) return 'USER';
  if (a.includes('UPGRADE'))                                                     return 'UPGRADE';
  if (a.includes('REPORT'))                                                      return 'REPORT';
  return 'AUDIT';
}

/* ════════════════════════════════════════════════════════════════════════════
   MAIN COMPONENT
════════════════════════════════════════════════════════════════════════════ */
export default function AdminDashboard() {
  const navigate = useNavigate();

  const [stats,       setStats]       = useState(null);
  const [loading,     setLoading]     = useState(true);
  const [error,       setError]       = useState('');
  const [period,      setPeriod]      = useState('Today');
  const [refreshing,  setRefreshing]  = useState(false);
  const [lastFetch,   setLastFetch]   = useState(null);
  const [actionState, setActionState] = useState({});
  const [hovRow,      setHovRow]      = useState(null);
  const [hovFeed,     setHovFeed]     = useState(null);
  const [hovAction,   setHovAction]   = useState(null);
  const feedRef = useRef(null);

  /* ── fetch ─────────────────────────────────────────────────────────── */
  const fetchAll = useCallback(async (isRefresh = false, p = null) => {
    const apiPeriod = PERIOD_MAP[p ?? period] ?? 'today';
    if (isRefresh) setRefreshing(true);
    else           setLoading(true);
    setError('');
    try {
      const res = await dashboardAPI.getStats(apiPeriod);
      setStats(res.data);
      setLastFetch(new Date());
    } catch (err) {
      setError('Failed to load dashboard data.');
      console.error(err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [period]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  /* re-fetch when period changes */
  const handlePeriod = (p) => {
    setPeriod(p);
    fetchAll(false, p);
  };

  /* auto-refresh activity feed every 30s */
  useEffect(() => {
    const iv = setInterval(() => fetchAll(true), 30000);
    return () => clearInterval(iv);
  }, [fetchAll]);

  /* keyboard shortcuts */
  useEffect(() => {
    const map = { r: 'Retrain Models', p: 'Fetch Prices', n: 'Process News', a: 'Run Anomaly', g: 'Gen. Report', l: 'Audit Log' };
    function handler(e) {
      if ((e.metaKey || e.ctrlKey) && map[e.key]) {
        e.preventDefault();
        handleQuickAction(map[e.key]);
      }
    }
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  /* quick actions */
  const ACTION_FN = {
    'Retrain Models': actionsAPI.retrainModels,
    'Fetch Prices':   actionsAPI.fetchPrices,
    'Process News':   actionsAPI.processNews,
    'Run Anomaly':    actionsAPI.runAnomaly,
  };

  async function handleQuickAction(label) {
    if (label === 'Audit Log')   { navigate('/audit');   return; }
    if (label === 'Gen. Report') { navigate('/reports'); return; }
    const fn = ACTION_FN[label];
    if (!fn) return;
    setActionState(s => ({ ...s, [label]: 'running' }));
    try {
      await fn();
      setActionState(s => ({ ...s, [label]: 'done' }));
      setTimeout(() => fetchAll(true), 2000);
    } catch {
      setActionState(s => ({ ...s, [label]: 'fail' }));
    }
    setTimeout(() => setActionState(s => { const n = { ...s }; delete n[label]; return n; }), 3000);
  }

  /* CSV export */
  function handleExport() {
    if (!stats) return;
    const ov = stats.overview ?? {};
    const lines = [
      ['Metric', 'Value'],
      ['Period', stats.period],
      ['Generated At', stats.generated_at],
      ['Total Users', ov.users],
      ['Active Users', ov.active_users],
      ['New Today', ov.new_today],
      ['New This Period', ov.new_period],
      ['Active Alerts', ov.active_alerts],
      ['Total Alerts', ov.total_alerts],
      ['Price Records', ov.prices_total],
      ['News Total', ov.news_total],
      ['News Processed', ov.news_processed],
      ['News Unprocessed', ov.news_unprocessed],
      ['Portfolios', ov.portfolios],
      ['Holdings', ov.holdings],
      ['Audit Logs Today', ov.audit_today],
      ['CPU %', stats.system?.cpu_pct],
      ['Memory %', stats.system?.mem_pct],
      ['Disk %', stats.system?.disk_pct],
    ];
    const csv = lines.map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href     = url;
    a.download = `nexus-admin-stats-${stats.period}-${new Date().toISOString().slice(0,10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  /* derived values from unified stats */
  const ov          = stats?.overview ?? {};
  const sysData     = stats?.system   ?? {};
  const cpuPct      = sysData.cpu_pct  ?? 0;
  const memPct      = sysData.mem_pct  ?? 0;
  const diskPct     = sysData.disk_pct ?? 0;
  const schedulerOk = stats?.scheduler?.running ?? false;
  const totalUsers  = ov.users           ?? 0;
  const activeAlerts= ov.active_alerts   ?? 0;
  const pricesTotal = ov.prices_total    ?? 0;
  const newsProc    = ov.news_processed  ?? 0;
  const pendingUpg  = ov.upgrade_pending ?? 0;
  const livePrices  = stats?.prices?.latest ?? [];
  const auditEvents = stats?.activity   ?? [];
  const modelsData  = stats?.models     ?? {};
  const dbTotalRows = ov.db_total_rows  ?? 0;
  const today       = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });

  const aiActive = [
    modelsData?.isolation_forest?.status,
    modelsData?.lstm_sentiment?.status,
    modelsData?.prophet_forecast?.status,
    modelsData?.pyportfolioopt?.status,
  ].filter(s => ['active','trained','loaded'].includes(s)).length;

  const sparkUsers  = [8,11,9,14,12,16,18,15,20,totalUsers % 30 || 18];
  const sparkAlerts = [4,7,3,9,5,8,6,11,activeAlerts % 15 || 4, activeAlerts];
  const sparkModels = [4,4,3,4,4,4,4,3,4,4];
  const sparkUpg    = [2,5,3,8,4,6,pendingUpg||3,pendingUpg||3,pendingUpg||3,pendingUpg||3];

  const QUICK_ACTIONS = [
    { icon: Brain,         label: 'Retrain Models',  key: 'Retrain Models',  shortcut: '⌘R' },
    { icon: TrendingUp,    label: 'Fetch Prices',    key: 'Fetch Prices',    shortcut: '⌘P' },
    { icon: Newspaper,     label: 'Process News',    key: 'Process News',    shortcut: '⌘N' },
    { icon: AlertTriangle, label: 'Run Anomaly',     key: 'Run Anomaly',     shortcut: '⌘A' },
    { icon: FileBarChart,  label: 'Gen. Report',     key: 'Gen. Report',     shortcut: '⌘G' },
    { icon: ClipboardList, label: 'Audit Log',       key: 'Audit Log',       shortcut: '⌘L' },
  ];

  /* ── Render ──────────────────────────────────────────────────────────── */
  return (
    <motion.div
      variants={pageVariants} initial="initial" animate="animate" exit="exit"
      style={{ minWidth: 0, overflow: 'hidden', paddingBottom: 64 }}
    >
      <style>{SKEL_CSS}</style>

      {/* PAGE HEADER */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 48 }}>
        <div>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-muted)', letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: 4 }}>
            NEXUS ADMIN
          </div>
          <h1 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 28, fontWeight: 800, color: 'var(--text-primary)' }}>
            Dashboard
          </h1>
          {lastFetch && (
            <div style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', marginTop: 4 }}>
              Last updated {lastFetch.toLocaleTimeString()}
            </div>
          )}
        </div>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <button
            onClick={() => fetchAll(true)} disabled={refreshing}
            style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '7px 14px', borderRadius: 20, fontSize: 12, fontFamily: 'var(--font-mono)', cursor: refreshing ? 'not-allowed' : 'pointer', background: 'var(--bg-elevated)', color: 'var(--text-secondary)', border: '1px solid var(--border-base)', transition: 'all 0.12s' }}
            onMouseEnter={e => { if (!refreshing) { e.currentTarget.style.background='var(--bg-hover)'; e.currentTarget.style.color='var(--text-primary)'; }}}
            onMouseLeave={e => { e.currentTarget.style.background='var(--bg-elevated)'; e.currentTarget.style.color='var(--text-secondary)'; }}
          >
            <RefreshCw size={12} style={{ animation: refreshing ? 'spin 1s linear infinite' : 'none' }} />
            {refreshing ? 'Refreshing…' : 'Refresh'}
          </button>
          {['Today','7D','30D'].map(r => (
            <button key={r} onClick={() => handlePeriod(r)} style={{
              padding: '7px 14px', borderRadius: 20, fontSize: 12, fontFamily: 'var(--font-mono)', cursor: 'pointer',
              background: period === r ? '#0A0A0A' : 'var(--bg-elevated)',
              color:      period === r ? '#FFFFFF'  : 'var(--text-secondary)',
              border:     period === r ? 'none'     : '1px solid var(--border-base)',
              fontWeight: period === r ? 600 : 400, transition: 'all 0.12s',
            }}>{r}</button>
          ))}
          <button
            onClick={handleExport}
            style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '7px 14px', borderRadius: 20, fontSize: 12, fontFamily: 'var(--font-mono)', cursor: 'pointer', background: 'var(--bg-elevated)', color: 'var(--text-secondary)', border: '1px solid var(--border-base)' }}
            onMouseEnter={e => { e.currentTarget.style.background='var(--bg-hover)'; e.currentTarget.style.color='var(--text-primary)'; }}
            onMouseLeave={e => { e.currentTarget.style.background='var(--bg-elevated)'; e.currentTarget.style.color='var(--text-secondary)'; }}
          >
            <Download size={12} />
            Export CSV
          </button>
        </div>
      </div>

      {/* Error banner */}
      {error && (
        <div style={{ marginBottom: 24, padding: '12px 16px', background: 'var(--negative-bg)', border: '1px solid var(--negative-border)', borderRadius: 10, fontSize: 13, color: 'var(--negative)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          {error}
          <button onClick={() => fetchAll()} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 12, color: 'var(--negative)', fontWeight: 600 }}>
            Retry
          </button>
        </div>
      )}

      {/* ══ SECTION 01 — OVERVIEW ══ */}
      <SectionHead
        num="01 · OVERVIEW"
        title="Today, in numbers."
        subtitle={`Welcome back, Admin. Here is the snapshot for ${today}.`}
      />

      <div style={{ ...card, marginBottom: 64 }}>
        {/* Hero metric */}
        <div style={{ marginBottom: 28 }}>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10, fontWeight: 700, color: 'var(--text-muted)', letterSpacing: '0.15em', textTransform: 'uppercase', marginBottom: 12 }}>
            PRICES FETCHED · LAST 24H
          </div>
          {loading ? (
            <Skel w={280} h={56} radius={8} />
          ) : (
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 4 }}>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: 56, fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1 }}>
                <NumberFlow value={pricesTotal} format={{ notation: 'compact', maximumFractionDigits: 1 }} />
              </span>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: 32, fontWeight: 700, color: 'var(--text-muted)' }}>+</span>
            </div>
          )}
          <div style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>
            <span style={{ color: 'var(--positive)', fontWeight: 700 }}>↑ +{ov.prices_today ?? 0} today</span>
            <span style={{ color: 'var(--border-base)' }}>·</span>
            <span>{pricesTotal.toLocaleString()} total in DB</span>
            <span style={{ color: 'var(--border-base)' }}>·</span>
            <span>{dbTotalRows.toLocaleString()} total rows</span>
          </div>
        </div>

        {/* 3 sub-metrics */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 0, borderTop: '1px solid rgba(0,0,0,0.10)', borderBottom: '1px solid rgba(0,0,0,0.10)', marginBottom: 28 }}>
          {[
            { label: 'ACTIVE USERS',      value: totalUsers,   sub: `${ov.new_today ?? 0} new today`, up: true },
            { label: 'AI ALERTS ACTIVE',  value: activeAlerts, sub: `${ov.total_alerts ?? 0} total`, up: activeAlerts === 0 },
            { label: 'ARTICLES ANALYZED', value: newsProc,     sub: `${ov.news_unprocessed ?? 0} pending`, up: true },
          ].map((m, i) => (
            <div key={m.label} style={{ padding: '20px 0', paddingLeft: i === 0 ? 0 : 24, paddingRight: i === 2 ? 0 : 24, borderLeft: i > 0 ? '1px solid rgba(0,0,0,0.08)' : 'none' }}>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10, fontWeight: 600, color: 'var(--text-muted)', letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: 8 }}>
                {m.label}
              </div>
              {loading
                ? <Skel w={80} h={28} radius={6} />
                : <div style={{ fontFamily: 'var(--font-mono)', fontSize: 26, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 4 }}><NumberFlow value={m.value} /></div>
              }
              <div style={{ fontSize: 12, color: m.up ? 'var(--positive)' : 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                {m.up ? '↑ ' : ''}{m.sub}
              </div>
            </div>
          ))}
        </div>

        {/* Live prices grid */}
        <div>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10, fontWeight: 600, color: 'var(--text-muted)', letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: 16 }}>
            LIVE PRICES · LATEST FETCH
          </div>
          {loading ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {[1,2,3,4,5,6].map(i => <Skel key={i} w="100%" h={36} radius={6} />)}
            </div>
          ) : livePrices.length === 0 ? (
            <div style={{ padding: '32px 0', textAlign: 'center', fontSize: 13, color: 'var(--text-muted)', background: 'var(--bg-surface)', borderRadius: 8 }}>
              No price data available yet — run the price fetch job to populate.
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: 10 }}>
              {livePrices.slice(0, 10).map(p => {
                const chg = p.price_change_24h ?? 0;
                const up  = chg >= 0;
                return (
                  <div key={p.symbol} style={{ background: '#FFFFFF', border: '1px solid rgba(0,0,0,0.12)', borderRadius: 8, padding: '12px 16px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
                    <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', letterSpacing: '0.1em', marginBottom: 4 }}>{p.symbol}</div>
                    <div style={{ fontFamily: 'var(--font-mono)', fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 3 }}>
                      ${Number(p.price).toLocaleString(undefined, { maximumFractionDigits: 2 })}
                    </div>
                    <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: up ? 'var(--positive)' : 'var(--negative)', fontWeight: 600 }}>
                      {up ? '+' : ''}{Number(chg).toFixed(2)}%
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* ══ SECTION 02 — LIVE SIGNALS ══ */}
      <SectionHead num="02 · SIGNALS" title="Operating signals." />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 32 }}>
        {[
          { label: 'ACTIVE USERS',      value: totalUsers,   sub: `+${ov.new_period ?? 0} this ${period.toLowerCase()}`, subColor: 'var(--positive)',                         desc: 'Registered accounts',   spark: sparkUsers,  sparkColor: 'var(--positive)' },
          { label: 'ACTIVE ALERTS',     value: activeAlerts, sub: `${ov.total_alerts ?? 0} total`,                        subColor: activeAlerts > 0 ? 'var(--negative)' : 'var(--text-muted)', desc: 'Unacknowledged anomalies', spark: sparkAlerts, sparkColor: activeAlerts > 0 ? 'var(--negative)' : 'var(--text-muted)' },
          { label: 'AI MODELS ACTIVE',  value: `${aiActive}/4`, sub: aiActive === 4 ? 'All operational' : `${4-aiActive} offline`, subColor: aiActive === 4 ? 'var(--positive)' : 'var(--negative)', desc: 'Inference ready', spark: sparkModels, sparkColor: 'var(--text-primary)', badge: aiActive === 4 ? '100%' : null },
          { label: 'UPGRADE REQUESTS',  value: pendingUpg,   sub: `${pendingUpg} awaiting approval`,                      subColor: pendingUpg > 0 ? 'var(--warning, #D97706)' : 'var(--text-muted)', desc: 'Pending plan changes', spark: sparkUpg, sparkColor: 'var(--warning, #D97706)' },
        ].map(card2 => (
          <div key={card2.label} style={{ background: '#FFFFFF', border: '1px solid rgba(0,0,0,0.12)', borderRadius: 12, padding: 28, display: 'flex', flexDirection: 'column', gap: 12, position: 'relative', boxShadow: '0 1px 3px rgba(0,0,0,0.06)' }}>
            <div style={{ position: 'absolute', top: 24, right: 24 }}>
              <Sparkline data={card2.spark} color={card2.sparkColor} w={80} h={32} />
            </div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10, fontWeight: 700, color: 'var(--text-muted)', letterSpacing: '0.15em', textTransform: 'uppercase' }}>{card2.label}</div>
            {loading
              ? <Skel w="70%" h={52} radius={6} />
              : <div style={{ fontFamily: 'var(--font-mono)', fontSize: 48, fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1 }}>
                  {typeof card2.value === 'number' ? <NumberFlow value={card2.value} /> : card2.value}
                </div>
            }
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 12, color: card2.subColor, fontFamily: 'var(--font-mono)' }}>{card2.sub}</span>
              {card2.badge && (
                <span style={{ background: '#0A0A0A', color: '#FFFFFF', borderRadius: 20, padding: '2px 8px', fontSize: 10, fontWeight: 700, fontFamily: 'var(--font-mono)' }}>{card2.badge}</span>
              )}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{card2.desc}</div>
          </div>
        ))}
      </div>

      {/* Activity feed + Quick actions */}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,3fr) minmax(0,2fr)', gap: 20, marginBottom: 64 }}>

        {/* Activity feed */}
        <div style={{ ...card, padding: 28 }} ref={feedRef}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
            <div>
              <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 2 }}>Activity feed</div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>System events · auto-refresh every 30s</div>
            </div>
            <button onClick={() => navigate('/audit')}
              style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 11, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', fontWeight: 600, letterSpacing: '0.05em', display: 'flex', alignItems: 'center', gap: 4 }}
              onMouseEnter={e => e.currentTarget.style.color='var(--text-primary)'}
              onMouseLeave={e => e.currentTarget.style.color='var(--text-muted)'}
            >ALL ACTIVITY →</button>
          </div>

          {loading ? (
            [0,1,2,3,4,5].map(i => (
              <div key={i} style={{ display:'flex', alignItems:'center', gap:10, padding:'12px 0', borderBottom:'1px dashed rgba(0,0,0,0.10)' }}>
                <Skel w={32} h={9} radius={4} />
                <Skel w={28} h={28} radius={6} />
                <div style={{ flex:1, display:'flex', flexDirection:'column', gap:4 }}>
                  <Skel w="70%" h={12} />
                  <Skel w="45%" h={10} />
                </div>
                <Skel w={50} h={18} radius={10} />
              </div>
            ))
          ) : auditEvents.length === 0 ? (
            <div style={{ padding:'32px 0', textAlign:'center', fontSize:13, color:'var(--text-muted)' }}>No activity recorded yet</div>
          ) : auditEvents.map((ev, i) => {
            const evType = auditEventType(ev.action ?? '');
            const ts     = timeAgo(ev.created_at ?? ev.timestamp);
            const isLast = i === auditEvents.length - 1;
            return (
              <div key={ev.id ?? i}
                onMouseEnter={() => setHovFeed(i)}
                onMouseLeave={() => setHovFeed(null)}
                style={{ display:'flex', alignItems:'center', gap:12, padding:'11px 6px', cursor:'default', borderBottom: isLast ? 'none' : '1px solid rgba(0,0,0,0.08)', background: hovFeed===i ? 'var(--bg-surface)' : 'transparent', borderRadius: hovFeed===i ? 6 : 0, transition:'background 0.1s' }}
              >
                <span style={{ fontFamily:'var(--font-mono)', fontSize:11, color:'var(--text-muted)', width:34, flexShrink:0, textAlign:'right' }}>{ts}</span>
                <FeedIcon type={evType} />
                <div style={{ flex:1, minWidth:0 }}>
                  <span style={{ fontSize:13, fontWeight:600, color:'var(--text-primary)', marginRight:5 }}>
                    {(ev.action ?? 'System event').replace(/_/g,' ').toLowerCase().replace(/^\w/,c=>c.toUpperCase())}
                  </span>
                  {ev.details && (
                    <span style={{ fontSize:12, color:'var(--text-muted)' }}>
                      · {typeof ev.details==='string' ? ev.details : JSON.stringify(ev.details)}
                    </span>
                  )}
                </div>
                <FeedPill type={evType} />
              </div>
            );
          })}
        </div>

        {/* Quick actions */}
        <div style={{ ...card, padding: 28 }}>
          <div style={{ marginBottom: 20 }}>
            <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 2 }}>Quick actions</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>One-shot operations</div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {QUICK_ACTIONS.map((a, i) => {
              const state  = actionState[a.key];
              const isLast = i === QUICK_ACTIONS.length - 1;
              return (
                <div key={a.key}
                  onClick={() => handleQuickAction(a.key)}
                  onMouseEnter={() => setHovAction(i)}
                  onMouseLeave={() => setHovAction(null)}
                  style={{ display:'flex', alignItems:'center', gap:12, padding:'12px 8px', cursor:'pointer', borderBottom: isLast ? 'none' : '1px solid rgba(0,0,0,0.08)', background: hovAction===i ? 'var(--bg-surface)' : 'transparent', borderRadius: hovAction===i ? 6 : 0, transition:'background 0.1s' }}
                >
                  <div style={{ width:28, height:28, borderRadius:6, flexShrink:0, background: state==='done' ? 'var(--positive-bg,#DCFCE7)' : state==='fail' ? 'var(--negative-bg)' : 'var(--bg-elevated)', display:'flex', alignItems:'center', justifyContent:'center', transition:'background 0.2s' }}>
                    <a.icon size={13}
                      color={state==='done' ? 'var(--positive)' : state==='fail' ? 'var(--negative)' : 'var(--text-secondary)'}
                      style={{ animation: state==='running' ? 'spin 1s linear infinite' : 'none' }}
                    />
                  </div>
                  <span style={{ flex:1, fontSize:13, color:'var(--text-primary)', fontWeight:500 }}>
                    {a.label}
                    {state==='done' && <span style={{ fontSize:11, color:'var(--positive)', marginLeft:6, fontFamily:'var(--font-mono)' }}>✓ done</span>}
                    {state==='fail' && <span style={{ fontSize:11, color:'var(--negative)', marginLeft:6, fontFamily:'var(--font-mono)' }}>✗ failed</span>}
                  </span>
                  <span style={{ fontFamily:'var(--font-mono)', fontSize:11, color:'var(--text-muted)', letterSpacing:'0.04em', flexShrink:0 }}>{a.shortcut}</span>
                </div>
              );
            })}
          </div>

          {/* AI Model status */}
          <div style={{ marginTop: 20, paddingTop: 20, borderTop: '1px solid rgba(0,0,0,0.10)' }}>
            <div style={{ fontSize: 11, fontFamily: 'var(--font-mono)', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 12 }}>
              Model Status
            </div>
            {[
              { key: 'isolation_forest', name: 'Isolation Forest' },
              { key: 'lstm_sentiment',   name: 'LSTM Classifier'  },
              { key: 'prophet_forecast', name: 'Prophet Forecast' },
              { key: 'pyportfolioopt',   name: 'Portfolio Opt.'   },
            ].map(m => {
              const s  = modelsData?.[m.key]?.status ?? 'unknown';
              const ok = ['active','trained','loaded'].includes(s);
              return (
                <div key={m.key} style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:7 }}>
                  <span style={{ fontSize:12, color:'var(--text-secondary)' }}>{m.name}</span>
                  <span style={{ fontFamily:'var(--font-mono)', fontSize:10, color: ok ? 'var(--positive)' : 'var(--negative)', fontWeight:700, textTransform:'uppercase' }}>
                    {loading ? '…' : s.replace('_',' ')}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* ══ SECTION 03 — PERFORMANCE ══ */}
      <SectionHead num="03 · PERFORMANCE" title="What is moving." />

      {/* User overview */}
      <div style={{ ...card, marginBottom: 20 }}>
        <div style={{ display:'flex', alignItems:'flex-start', justifyContent:'space-between', marginBottom:20 }}>
          <div>
            <div style={{ fontSize:15, fontWeight:700, color:'var(--text-primary)', marginBottom:2 }}>User Overview</div>
            <div style={{ fontSize:12, color:'var(--text-muted)' }}>Platform account summary · period: {period}</div>
          </div>
          <span style={{ background:'#0A0A0A', color:'#FFFFFF', borderRadius:20, padding:'4px 12px', fontSize:11, fontWeight:700, fontFamily:'var(--font-mono)' }}>
            +{ov.new_period ?? 0} this {period.toLowerCase()}
          </span>
        </div>
        {loading ? (
          <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:16 }}>
            {[1,2,3,4].map(i => <Skel key={i} w="100%" h={80} radius={8} />)}
          </div>
        ) : (
          <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(160px, 1fr))', gap:16 }}>
            {[
              { label:'Total Users',      value: stats?.users?.total   ?? 0, color:'var(--text-primary)' },
              { label:'Active',           value: stats?.users?.active  ?? 0, color:'var(--positive)' },
              { label:'Verified',         value: stats?.users?.verified ?? 0, color:'var(--positive)' },
              { label:`New (${period})`,  value: stats?.users?.new_period ?? 0, color:'var(--positive)' },
              { label:'Price Records',    value: stats?.prices?.total  ?? 0, color:'var(--text-primary)' },
              { label:'News Articles',    value: stats?.news?.total    ?? 0, color:'var(--text-primary)' },
              { label:'Portfolios',       value: stats?.portfolio?.portfolios ?? 0, color:'var(--text-primary)' },
              { label:'Holdings',         value: stats?.portfolio?.holdings   ?? 0, color:'var(--text-primary)' },
            ].map(m => (
              <div key={m.label} style={{ background:'#FFFFFF', border:'1px solid rgba(0,0,0,0.12)', borderRadius:8, padding:'16px 18px', boxShadow:'0 1px 2px rgba(0,0,0,0.04)' }}>
                <div style={{ fontSize:10, fontWeight:600, color:'var(--text-muted)', fontFamily:'var(--font-mono)', textTransform:'uppercase', letterSpacing:'0.06em', marginBottom:8 }}>{m.label}</div>
                <div style={{ fontSize:22, fontWeight:700, color:m.color, fontFamily:'var(--font-mono)' }}>{Number(m.value).toLocaleString()}</div>
              </div>
            ))}
          </div>
        )}

        {/* Recent users table */}
        {!loading && (stats?.users?.recent ?? []).length > 0 && (
          <div style={{ marginTop: 24 }}>
            <div style={{ fontSize:11, fontFamily:'var(--font-mono)', color:'var(--text-muted)', textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:12 }}>
              Most Recent Registrations
            </div>
            <table style={{ width:'100%', borderCollapse:'collapse' }}>
              <thead>
                <tr style={{ background:'#F4F5F7', borderBottom:'1px solid rgba(0,0,0,0.10)' }}>
                  {['NAME','EMAIL','ROLE','STATUS','JOINED'].map(h => (
                    <th key={h} style={{ padding:'8px 14px', textAlign:'left', fontSize:10, fontWeight:600, color:'var(--text-muted)', fontFamily:'var(--font-mono)', textTransform:'uppercase', letterSpacing:'0.06em' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(stats?.users?.recent ?? []).map((u, i) => (
                  <tr key={u.id} style={{ borderBottom:'1px solid rgba(0,0,0,0.06)', background: i%2===0 ? '#FFFFFF' : '#FAFAFA' }}>
                    <td style={{ padding:'10px 14px', fontSize:13, fontWeight:600, color:'var(--text-primary)' }}>{u.full_name || '—'}</td>
                    <td style={{ padding:'10px 14px', fontSize:12, color:'var(--text-secondary)', fontFamily:'var(--font-mono)' }}>{u.email}</td>
                    <td style={{ padding:'10px 14px' }}>
                      <span style={{ background:'var(--bg-elevated)', borderRadius:4, padding:'2px 8px', fontSize:11, fontFamily:'var(--font-mono)', color:'var(--text-secondary)', fontWeight:600 }}>{u.role}</span>
                    </td>
                    <td style={{ padding:'10px 14px', fontSize:11, fontFamily:'var(--font-mono)', color: u.is_active ? 'var(--positive)' : 'var(--negative)', fontWeight:700 }}>
                      {u.is_active ? 'ACTIVE' : 'INACTIVE'}
                    </td>
                    <td style={{ padding:'10px 14px', fontSize:11, color:'var(--text-muted)', fontFamily:'var(--font-mono)' }}>
                      {u.created_at ? timeAgo(u.created_at) + ' ago' : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* News processing */}
      <div style={{ ...card, marginBottom: 20 }}>
        <div style={{ fontSize:15, fontWeight:700, color:'var(--text-primary)', marginBottom:20 }}>News Processing</div>
        {loading ? (
          <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:16 }}>
            {[1,2,3].map(i => <Skel key={i} w="100%" h={80} radius={8} />)}
          </div>
        ) : (
          <>
            <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(140px, 1fr))', gap:14, marginBottom:20 }}>
              {[
                { label:'Total Articles', value: stats?.news?.total       ?? 0 },
                { label:'Processed',      value: stats?.news?.processed   ?? 0 },
                { label:'Unprocessed',    value: stats?.news?.unprocessed ?? 0 },
                { label:'% Complete',     value: `${stats?.news?.pct_done ?? 0}%` },
              ].map(m => (
                <div key={m.label} style={{ background:'#FFFFFF', border:'1px solid rgba(0,0,0,0.12)', borderRadius:8, padding:'14px 18px', boxShadow:'0 1px 2px rgba(0,0,0,0.04)' }}>
                  <div style={{ fontSize:10, fontWeight:600, color:'var(--text-muted)', fontFamily:'var(--font-mono)', textTransform:'uppercase', letterSpacing:'0.06em', marginBottom:6 }}>{m.label}</div>
                  <div style={{ fontSize:22, fontWeight:700, color:'var(--text-primary)', fontFamily:'var(--font-mono)' }}>{typeof m.value==='number' ? m.value.toLocaleString() : m.value}</div>
                </div>
              ))}
            </div>
            {(() => {
              const total   = stats?.news?.total     ?? 0;
              const proc    = stats?.news?.processed ?? 0;
              const unproc  = stats?.news?.unprocessed ?? 0;
              const procPct = total > 0 ? Math.round((proc  / total) * 100) : 0;
              const unpPct  = total > 0 ? Math.round((unproc / total) * 100) : 0;
              return (
                <div>
                  {[
                    { label:'Processed',   pct:procPct, count:proc,  color:'#0A0A0A' },
                    { label:'Unprocessed', pct:unpPct,  count:unproc, color:'#D1D5DB' },
                  ].map(s => (
                    <div key={s.label} style={{ marginBottom:14 }}>
                      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:5 }}>
                        <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                          <span style={{ width:10, height:10, borderRadius:2, background:s.color, flexShrink:0 }} />
                          <span style={{ fontSize:13, color:'var(--text-primary)', fontWeight:500 }}>{s.label}</span>
                          <span style={{ fontFamily:'var(--font-mono)', fontSize:13, fontWeight:700, color:'var(--text-primary)' }}>{s.pct}%</span>
                        </div>
                        <span style={{ fontFamily:'var(--font-mono)', fontSize:12, color:'var(--text-muted)' }}>{s.count.toLocaleString()}</span>
                      </div>
                      <div style={{ height:3, background:'rgba(0,0,0,0.08)', borderRadius:2 }}>
                        <div style={{ width:`${s.pct}%`, height:'100%', background:s.color, borderRadius:2, transition:'width 0.6s ease' }} />
                      </div>
                    </div>
                  ))}
                </div>
              );
            })()}
          </>
        )}
      </div>

      {/* Live asset prices table */}
      <div style={{ ...card, padding:0, overflow:'hidden', marginBottom:64 }}>
        <div style={{ padding:'24px 28px 20px', display:'flex', alignItems:'center', justifyContent:'space-between' }}>
          <div>
            <div style={{ fontSize:15, fontWeight:700, color:'var(--text-primary)', marginBottom:2 }}>Live asset prices</div>
            <div style={{ fontSize:12, color:'var(--text-muted)' }}>Latest fetched data · {livePrices.length} assets tracked</div>
          </div>
          <button onClick={() => navigate('/data')}
            style={{ padding:'5px 12px', background:'none', border:'1px solid var(--border-base)', borderRadius:6, fontSize:12, color:'var(--text-secondary)', cursor:'pointer', fontFamily:'inherit' }}
            onMouseEnter={e => { e.currentTarget.style.background='var(--bg-hover)'; e.currentTarget.style.color='var(--text-primary)'; }}
            onMouseLeave={e => { e.currentTarget.style.background='none'; e.currentTarget.style.color='var(--text-secondary)'; }}
          >View All</button>
        </div>
        {loading ? (
          <div style={{ padding:'20px 28px', display:'flex', flexDirection:'column', gap:8 }}>
            {[1,2,3,4].map(i => <Skel key={i} w="100%" h={44} radius={6} />)}
          </div>
        ) : livePrices.length === 0 ? (
          <div style={{ padding:'48px 28px', textAlign:'center', fontSize:13, color:'var(--text-muted)' }}>
            No price data yet. Trigger the "Fetch Prices" job to populate.
          </div>
        ) : (
          <table style={{ width:'100%', borderCollapse:'collapse' }}>
            <thead>
              <tr style={{ background:'#F4F5F7', borderBottom:'1px solid rgba(0,0,0,0.10)' }}>
                {['ASSET','PRICE (USD)','CHANGE 24H','VOLUME 24H','LAST UPDATED'].map(h => (
                  <th key={h} style={{ padding:'9px 20px', textAlign:'left', fontSize:10, fontWeight:600, color:'var(--text-muted)', fontFamily:'var(--font-mono)', textTransform:'uppercase', letterSpacing:'0.06em', whiteSpace:'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {livePrices.slice(0, 12).map((row, i) => {
                const chg = row.price_change_24h ?? 0;
                const up  = chg >= 0;
                const vol = row.volume_24h;
                const fmtVol = vol==null ? '—' : vol>=1e9 ? `$${(vol/1e9).toFixed(2)}B` : vol>=1e6 ? `$${(vol/1e6).toFixed(1)}M` : `$${(vol/1e3).toFixed(0)}K`;
                return (
                  <tr key={row.symbol ?? i}
                    onMouseEnter={() => setHovRow(i)}
                    onMouseLeave={() => setHovRow(null)}
                    style={{ borderBottom: i < livePrices.slice(0,12).length-1 ? '1px solid rgba(0,0,0,0.08)' : 'none', background: hovRow===i ? '#F4F5F7' : '#FFFFFF', transition:'background 0.1s', height:52 }}
                  >
                    <td style={{ padding:'0 20px' }}>
                      <div style={{ display:'flex', alignItems:'center', gap:10 }}>
                        <div style={{ width:34, height:34, borderRadius:'50%', background: i===0?'#0A0A0A':'var(--bg-elevated)', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
                          <span style={{ fontFamily:'var(--font-mono)', fontSize:11, fontWeight:700, color: i===0?'#FFFFFF':'var(--text-secondary)' }}>{(row.symbol??'??').slice(0,3)}</span>
                        </div>
                        <div style={{ fontFamily:'var(--font-mono)', fontSize:13, fontWeight:600, color:'var(--text-primary)' }}>{row.symbol}</div>
                      </div>
                    </td>
                    <td style={{ padding:'0 20px', fontFamily:'var(--font-mono)', fontSize:13, fontWeight:700, color:'var(--text-primary)' }}>
                      ${Number(row.price).toLocaleString(undefined,{maximumFractionDigits:2})}
                    </td>
                    <td style={{ padding:'0 20px', fontFamily:'var(--font-mono)', fontSize:12, fontWeight:600, color: up?'var(--positive)':'var(--negative)' }}>
                      {up?'+':''}{Number(chg).toFixed(2)}%
                    </td>
                    <td style={{ padding:'0 20px', fontFamily:'var(--font-mono)', fontSize:12, color:'var(--text-muted)' }}>{fmtVol}</td>
                    <td style={{ padding:'0 20px', fontFamily:'var(--font-mono)', fontSize:11, color:'var(--text-muted)' }}>
                      {row.timestamp ? timeAgo(row.timestamp)+' ago' : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* ══ SECTION 04 — INFRASTRUCTURE ══ */}
      <SectionHead
        num="04 · SYSTEM"
        title="Infrastructure pulse."
        action={
          <span style={{ fontFamily:'var(--font-mono)', fontSize:11, color: schedulerOk?'var(--positive)':'var(--negative)', letterSpacing:'0.08em', textTransform:'uppercase' }}>
            {schedulerOk ? 'ALL SYSTEMS · STABLE' : 'ISSUES DETECTED'}
          </span>
        }
      />

      <div style={{ ...card, padding:0, overflow:'hidden' }}>
        {[
          {
            label:'CPU',      sub:'CPU LOAD',
            pct: Math.round(cpuPct),  detail:'MULTI-CORE PROCESSOR',
            status: cpuPct>80 ? 'CRITICAL' : 'HEALTHY',
            statusColor: cpuPct>80 ? 'var(--negative)' : 'var(--text-muted)',
            gaugeColor:  cpuPct>80 ? 'var(--negative)' : 'var(--text-primary)',
          },
          {
            label:'Memory',   sub:'RAM USAGE',
            pct: Math.round(memPct),  detail:'VIRTUAL MEMORY',
            status: memPct>85 ? 'CRITICAL' : memPct>70 ? 'WARM' : 'HEALTHY',
            statusColor: memPct>85 ? 'var(--negative)' : memPct>70 ? 'var(--warning,#D97706)' : 'var(--text-muted)',
            gaugeColor:  memPct>85 ? 'var(--negative)' : memPct>70 ? 'var(--warning,#D97706)' : 'var(--text-primary)',
          },
          {
            label:'Storage',  sub:'DISK USAGE',
            pct: Math.round(diskPct), detail:'LOCAL DISK',
            status: diskPct>90 ? 'CRITICAL' : 'HEALTHY',
            statusColor: diskPct>90 ? 'var(--negative)' : 'var(--text-muted)',
            gaugeColor:  diskPct>90 ? 'var(--negative)' : 'var(--text-primary)',
          },
          {
            label:'Database', sub:'CONNECTIONS',
            pct: dbTotalRows > 0 ? Math.min(Math.round((dbTotalRows / 200000) * 100), 100) : 0,
            detail: dbTotalRows > 0 ? `${dbTotalRows.toLocaleString()} TOTAL ROWS` : 'UNAVAILABLE',
            status: dbTotalRows > 0 ? 'HEALTHY' : 'DOWN',
            statusColor: dbTotalRows>0 ? 'var(--text-muted)' : 'var(--negative)',
            gaugeColor:  dbTotalRows>0 ? 'var(--positive)' : 'var(--negative)',
          },
          {
            label:'Scheduler',sub:'APSCHEDULER',
            pct: schedulerOk ? 100 : 0,
            detail: schedulerOk ? 'JOBS RUNNING' : 'STOPPED',
            status: schedulerOk ? 'HEALTHY' : 'DOWN',
            statusColor: schedulerOk ? 'var(--text-muted)' : 'var(--negative)',
            gaugeColor:  schedulerOk ? 'var(--positive)' : 'var(--negative)',
          },
        ].map((row, i, arr) => (
          <div key={row.label} style={{ display:'flex', alignItems:'center', gap:20, padding:'20px 28px', borderBottom: i<arr.length-1 ? '1px solid rgba(0,0,0,0.08)' : 'none' }}>
            {loading ? <Skel w={56} h={56} radius="50%" /> : <ArcGauge pct={row.pct} color={row.gaugeColor} size={56} />}
            <div style={{ width:120, flexShrink:0 }}>
              <div style={{ fontSize:14, fontWeight:700, color:'var(--text-primary)', marginBottom:2 }}>{row.label}</div>
              <div style={{ fontSize:10, color:'var(--text-muted)', fontFamily:'var(--font-mono)', textTransform:'uppercase', letterSpacing:'0.08em' }}>{row.sub}</div>
            </div>
            <div style={{ flex:1, fontFamily:'var(--font-mono)', fontSize:12, color:'var(--text-secondary)', letterSpacing:'0.06em' }}>
              {loading ? <Skel w={160} h={13} /> : row.detail}
            </div>
            <div style={{ fontFamily:'var(--font-mono)', fontSize:11, color:row.statusColor, fontWeight:700, textTransform:'uppercase', letterSpacing:'0.08em', flexShrink:0 }}>
              {loading ? <Skel w={60} h={13} /> : row.status}
            </div>
          </div>
        ))}
      </div>

    </motion.div>
  );
}
