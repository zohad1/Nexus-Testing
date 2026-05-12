import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  CheckCircle, AlertCircle, RefreshCw, FileText, Brain, Trash2,
  Settings, Download, Play, Pause, Copy, Check,
  TrendingUp, Database, Activity, Newspaper,
} from 'lucide-react';
import { dashboardAPI } from '../lib/api';
import { pageVariants, staggerContainer, staggerItem } from '../lib/animations';
import Badge from '../components/ui/Badge';
import GaugeChart from '../components/charts/GaugeChart';
import BarChart from '../components/charts/BarChart';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { useToast } from '../hooks/useToast';

/* ── Shared ─────────────────────────────────────────────────────────────── */
const panel = {
  background: '#FFFFFF',
  border: '1px solid var(--border-subtle)',
  borderRadius: 'var(--radius-lg)',
  padding: 24,
};

const mono = (sz = 12, color = 'var(--text-primary)', fw = 400) => ({
  fontFamily: 'var(--font-mono)', fontSize: sz, color, fontWeight: fw,
});

const SKEL_CSS = `@keyframes skelShimmer{0%{background-position:200% 0}100%{background-position:-200% 0}}`;
function Skel({ w = '100%', h = 14, radius = 4 }) {
  return (
    <div style={{
      width: w, height: h, borderRadius: radius,
      background: 'linear-gradient(90deg,#F3F4F6 25%,#E9EAEC 50%,#F3F4F6 75%)',
      backgroundSize: '200% 100%', animation: 'skelShimmer 1.4s infinite',
    }} />
  );
}

function StatusDot({ ok = true }) {
  return (
    <span style={{
      width: 7, height: 7, borderRadius: '50%', flexShrink: 0, display: 'inline-block',
      background: ok ? 'var(--positive)' : 'var(--negative)',
      boxShadow: ok ? '0 0 0 2px rgba(22,163,74,0.15)' : '0 0 0 2px rgba(220,38,38,0.15)',
    }} />
  );
}

function CopyBtn({ value }) {
  const [copied, setCopied] = useState(false);
  function doCopy() {
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  }
  return (
    <button onClick={doCopy} style={{ background: 'none', border: 'none', cursor: 'pointer', color: copied ? 'var(--positive)' : 'var(--text-muted)', padding: '0 4px', lineHeight: 1 }}>
      {copied ? <Check size={12} /> : <Copy size={12} />}
    </button>
  );
}

function ControlBtn({ icon: Icon, children, onClick, danger, loading }) {
  const [hov, setHov] = useState(false);
  return (
    <button
      onClick={onClick}
      disabled={loading}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        display: 'flex', alignItems: 'center', gap: 9, width: '100%',
        padding: '10px 14px', background: hov ? (danger ? 'var(--negative-bg)' : 'var(--bg-hover)') : 'none',
        border: `1px solid ${hov && danger ? 'var(--negative-border)' : 'var(--border-base)'}`,
        borderRadius: 'var(--radius-md)', fontSize: 13, cursor: loading ? 'not-allowed' : 'pointer', textAlign: 'left',
        color: hov ? (danger ? 'var(--negative)' : 'var(--text-primary)') : (danger ? 'var(--negative)' : 'var(--text-secondary)'),
        transition: 'all 0.12s', fontFamily: 'inherit', opacity: loading ? 0.6 : 1,
      }}
    >
      <Icon size={15} style={{ flexShrink: 0, animation: loading ? 'spin 1s linear infinite' : 'none' }} />
      {children}
    </button>
  );
}

function ServiceRow({ label, sub, meta, isLast, ok = true }) {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      padding: '13px 0', borderBottom: isLast ? 'none' : '1px solid var(--border-subtle)', gap: 12,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
        <StatusDot ok={ok} />
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-primary)' }}>{label}</div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 1 }}>{sub}</div>
        </div>
      </div>
      <span style={{ ...mono(11, 'var(--text-muted)'), flexShrink: 0 }}>{meta}</span>
    </div>
  );
}

/* ── Scheduler job table using real data ─────────────────────────────────── */
function JobTable({ jobs, onTrigger, triggering }) {
  const [hoveredRow, setHoveredRow] = useState(null);

  if (!jobs || jobs.length === 0) {
    return (
      <div style={{ padding: '32px 20px', textAlign: 'center', fontSize: 13, color: 'var(--text-muted)' }}>
        No scheduler jobs found. Scheduler may not be running.
      </div>
    );
  }

  return (
    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
      <thead>
        <tr style={{ background: 'var(--bg-surface)', borderBottom: '1px solid var(--border-subtle)' }}>
          {['JOB NAME','NEXT RUN','STATUS','ACTIONS'].map(h => (
            <th key={h} style={{ padding: '9px 16px', textAlign: 'left', ...mono(10, 'var(--text-muted)', 600), textTransform: 'uppercase', letterSpacing: '0.05em', whiteSpace: 'nowrap' }}>{h}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {jobs.map((job, i) => (
          <tr key={job.id || job.name || i}
            onMouseEnter={() => setHoveredRow(i)}
            onMouseLeave={() => setHoveredRow(null)}
            style={{ borderBottom: i < jobs.length-1 ? '1px solid var(--border-subtle)' : 'none', background: hoveredRow === i ? 'var(--bg-surface)' : '#FFFFFF', height: 50, transition: 'background 0.1s' }}>
            <td style={{ padding: '0 16px', ...mono(12, 'var(--text-primary)', 500), whiteSpace: 'nowrap' }}>
              {job.id || job.name || `job_${i}`}
            </td>
            <td style={{ padding: '0 16px', ...mono(11, 'var(--text-muted)'), whiteSpace: 'nowrap' }}>
              {job.next_run_time ? new Date(job.next_run_time).toLocaleTimeString() : '—'}
            </td>
            <td style={{ padding: '0 16px', whiteSpace: 'nowrap' }}>
              <Badge variant={job.next_run_time ? 'success' : 'warning'}>
                {job.next_run_time ? 'Scheduled' : 'Paused'}
              </Badge>
            </td>
            <td style={{ padding: '0 12px', whiteSpace: 'nowrap' }}>
              <button
                onClick={() => onTrigger(job.id || job.name)}
                disabled={triggering === (job.id || job.name)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 4, padding: '5px 9px',
                  background: 'none', border: '1px solid var(--border-base)', borderRadius: 6,
                  fontSize: 11, cursor: triggering === (job.id || job.name) ? 'not-allowed' : 'pointer',
                  color: 'var(--text-secondary)', transition: 'all 0.1s', fontFamily: 'inherit',
                  opacity: triggering === (job.id || job.name) ? 0.6 : 1,
                }}
                onMouseEnter={e => { e.currentTarget.style.background = 'var(--bg-hover)'; e.currentTarget.style.color = 'var(--text-primary)'; }}
                onMouseLeave={e => { e.currentTarget.style.background = 'none'; e.currentTarget.style.color = 'var(--text-secondary)'; }}
              >
                <Play size={11} />
                {triggering === (job.id || job.name) ? 'Running…' : 'Run Now'}
              </button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/* ── Env config ──────────────────────────────────────────────────────────── */
const ENV_CONFIG = [
  { key: 'DATABASE_URL', value: 'sqlite:///./nexus.db',             sensitive: false },
  { key: 'DEBUG',        value: 'True',                              sensitive: false },
  { key: 'APP_NAME',     value: 'NEXUS API',                        sensitive: false },
  { key: 'NEWS_API_KEY', value: '••••••••••••3a7f',                 sensitive: true  },
  { key: 'COINGECKO',    value: 'No key required (free tier)',       sensitive: false },
  { key: 'SCHEDULER',    value: 'Enabled',                           sensitive: false },
  { key: 'CORS_ORIGINS', value: 'localhost:5173, localhost:5174',    sensitive: false },
  { key: 'LOG_LEVEL',    value: 'INFO',                              sensitive: false },
];

/* ══════════════════════════════════════════════════════════════════════════
   MAIN PAGE
══════════════════════════════════════════════════════════════════════════ */
export default function SystemPage() {
  const { toast } = useToast();

  const [health,     setHealth]     = useState(null);
  const [loading,    setLoading]    = useState(true);
  const [triggering, setTriggering] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const [confirmOpen,   setConfirmOpen]   = useState(false);
  const [confirmConfig, setConfirmConfig] = useState({});

  function openConfirm(cfg) { setConfirmConfig(cfg); setConfirmOpen(true); }

  function loadHealth(isRefresh = false) {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    dashboardAPI.getSystemHealth()
      .then(res => setHealth(res.data))
      .catch(err => { console.error('System health fetch failed:', err); })
      .finally(() => { setLoading(false); setRefreshing(false); });
  }

  useEffect(() => { loadHealth(); }, []);

  const triggerJob = async (jobId) => {
    setTriggering(jobId);
    try {
      const res = await dashboardAPI.triggerJob(jobId);
      toast.success(res.data.message || `${jobId} triggered`);
    } catch (err) {
      const detail = err?.response?.data?.detail ?? 'Unknown error';
      toast.error(`Failed: ${detail}`);
      console.error('Trigger job failed:', err);
    } finally {
      setTriggering('');
    }
  };

  /* derived values */
  const cpuPct    = health?.system?.cpu_percent    ?? 0;
  const memPct    = health?.system?.memory_percent ?? 0;
  const diskPct   = health?.system?.disk_percent   ?? 0;
  const pyVersion = health?.system?.python_version ?? '—';
  const dbStats   = health?.database ?? {};
  const scheduler = health?.scheduler ?? {};
  const jobs      = scheduler?.jobs ?? [];
  const schedulerOk = scheduler?.running ?? false;

  const totalDbRows = Object.values(dbStats)
    .filter(v => typeof v === 'number')
    .reduce((a, b) => a + b, 0);

  /* DB chart data from real counts */
  const dbTableNames = Object.keys(dbStats).filter(k => typeof dbStats[k] === 'number');
  const dbRowValues  = dbTableNames.map(k => dbStats[k]);

  const CONTROLS = [
    {
      icon: RefreshCw, label: 'Fetch Prices Now', danger: false,
      jobId: 'price_fetch',
      onClick: () => openConfirm({
        title: 'Fetch Prices',
        message: 'Trigger an immediate price fetch from CoinGecko?',
        confirmLabel: 'Fetch Now',
        onConfirm: () => triggerJob('price_fetch'),
      }),
    },
    {
      icon: Newspaper, label: 'Process News', danger: false,
      jobId: 'news_fetch',
      onClick: () => triggerJob('news_fetch'),
    },
    {
      icon: Activity, label: 'Run Sentiment', danger: false,
      jobId: 'sentiment_processing',
      onClick: () => triggerJob('sentiment_processing'),
    },
    {
      icon: Brain, label: 'Run Anomaly Detection', danger: false,
      jobId: 'anomaly_detection',
      onClick: () => triggerJob('anomaly_detection'),
    },
    {
      icon: TrendingUp, label: 'Refresh Portfolio', danger: false,
      jobId: 'portfolio_refresh',
      onClick: () => triggerJob('portfolio_refresh'),
    },
    {
      icon: Trash2, label: 'Cleanup', danger: true,
      jobId: 'cleanup',
      onClick: () => openConfirm({
        title: 'Run Cleanup',
        message: 'Permanently remove old/stale data from the database? This cannot be undone.',
        confirmLabel: 'Run Cleanup',
        confirmVariant: 'danger',
        onConfirm: () => triggerJob('cleanup'),
      }),
    },
  ];

  const allOk = schedulerOk && cpuPct < 90 && memPct < 90;

  return (
    <motion.div variants={pageVariants} initial="initial" animate="animate" exit="exit">
      <style>{SKEL_CSS}</style>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 20 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700, color: 'var(--text-primary)', fontFamily: 'var(--font-display)' }}>System</h1>
          <p style={{ margin: '5px 0 0', fontSize: 13, color: 'var(--text-secondary)' }}>Server health, configuration, and controls</p>
        </div>
        <button
          onClick={() => loadHealth(true)}
          disabled={refreshing || loading}
          style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '8px 14px', background: 'none', border: '1px solid var(--border-base)', borderRadius: 'var(--radius-md)', fontSize: 12, cursor: (refreshing||loading) ? 'not-allowed' : 'pointer', color: 'var(--text-secondary)', fontFamily: 'inherit' }}
          onMouseEnter={e => { if (!refreshing) e.currentTarget.style.background = 'var(--bg-hover)'; }}
          onMouseLeave={e => { e.currentTarget.style.background = 'none'; }}
        >
          <RefreshCw size={12} style={{ animation: (refreshing||loading) ? 'spin 1s linear infinite' : 'none' }} />
          Refresh
        </button>
      </div>

      {/* Status banner */}
      {loading ? (
        <div style={{ padding: '16px 20px', background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-lg)', marginBottom: 24 }}>
          <Skel w="40%" h={16} />
          <div style={{ marginTop: 6 }}><Skel w="60%" h={12} /></div>
        </div>
      ) : (
        <div style={{
          display: 'flex', alignItems: 'center', gap: 14, padding: '16px 20px',
          background: allOk ? 'var(--positive-bg)' : 'var(--negative-bg)',
          border: `1px solid ${allOk ? 'var(--positive-border)' : 'var(--negative-border)'}`,
          borderRadius: 'var(--radius-lg)', marginBottom: 24,
        }}>
          {allOk
            ? <CheckCircle size={24} color="var(--positive)" style={{ flexShrink: 0 }} />
            : <AlertCircle size={24} color="var(--negative)" style={{ flexShrink: 0 }} />
          }
          <div>
            <div style={{ fontSize: 15, fontWeight: 600, color: allOk ? 'var(--positive)' : 'var(--negative)' }}>
              {allOk ? 'All Systems Operational' : 'Performance Warning'}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 3, fontFamily: 'var(--font-mono)' }}>
              NEXUS API v1.0.0 · Python {pyVersion} · SQLite · APScheduler ·
              Scheduler: {schedulerOk ? 'Running' : 'Stopped'} ·
              Jobs: {jobs.length}
            </div>
          </div>
        </div>
      )}

      {/* Row 1: Gauge charts */}
      <motion.div variants={staggerContainer} initial="initial" animate="animate"
        style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 20 }}>
        {loading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <motion.div key={i} variants={staggerItem} style={{ ...panel, padding: '20px 16px', textAlign: 'center' }}>
              <Skel w="50%" h={13} style={{ margin: '0 auto 8px' }} />
              <div style={{ width: 80, height: 80, borderRadius: '50%', background: '#E9EAEC', margin: '0 auto' }} />
            </motion.div>
          ))
        ) : (
          [
            { value: Math.round(cpuPct),  label: 'CPU Usage',  color: cpuPct  > 80 ? '#DC2626' : '#0A0A0A' },
            { value: Math.round(memPct),  label: 'Memory',     color: memPct  > 85 ? '#DC2626' : '#D97706' },
            { value: Math.round(diskPct), label: 'Disk Usage', color: diskPct > 90 ? '#DC2626' : '#16A34A' },
            { value: Math.min(100, jobs.length * 10), label: 'Active Jobs', color: '#4B5563' },
          ].map(g => (
            <motion.div key={g.label} variants={staggerItem} style={{ ...panel, padding: '20px 16px', textAlign: 'center' }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 4 }}>{g.label}</div>
              <GaugeChart value={g.value} max={100} label={g.label} color={g.color} />
            </motion.div>
          ))
        )}
      </motion.div>

      {/* Row 2: Services + Controls */}
      <div style={{ display: 'grid', gridTemplateColumns: '55fr 45fr', gap: 20, marginBottom: 20 }}>

        {/* Service status — real data */}
        <div style={panel}>
          <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 4 }}>Running Services</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 16 }}>
            {loading ? 'Checking…' : `${schedulerOk ? jobs.length + ' jobs' : 'Scheduler stopped'}`}
          </div>
          {loading ? (
            Array.from({ length: 5 }).map((_, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '13px 0', borderBottom: i < 4 ? '1px solid var(--border-subtle)' : 'none' }}>
                <div style={{ width: 7, height: 7, borderRadius: '50%', background: '#E9EAEC', flexShrink: 0 }} />
                <div style={{ flex: 1 }}><Skel w="60%" h={12} /></div>
                <Skel w={60} h={10} />
              </div>
            ))
          ) : (
            <>
              <ServiceRow label="FastAPI Server"  sub="Running on :8000"                                    meta="API v1.0.0"                                ok={true}          />
              <ServiceRow label="APScheduler"     sub={schedulerOk ? `${jobs.length} jobs scheduled` : 'Stopped'} meta={schedulerOk ? 'Running' : 'Down'} ok={schedulerOk}   />
              <ServiceRow label="CoinGecko API"   sub="Free tier — no key required"                         meta={`${(dbStats.price_records ?? 0).toLocaleString()} prices`}  ok={true}          />
              <ServiceRow label="SQLite Database" sub={`${totalDbRows.toLocaleString()} total rows`}         meta={`Python ${pyVersion}`}                     ok={typeof dbStats.price_records === 'number'} />
              <ServiceRow label="AI Models"       sub="Isolation Forest / Prophet"                          meta="See AI Models page"                        ok={true} isLast  />
            </>
          )}
        </div>

        {/* Quick controls — real trigger buttons */}
        <div style={panel}>
          <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 4 }}>System Controls</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 16 }}>Trigger operations manually</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {CONTROLS.map(c => (
              <ControlBtn
                key={c.label}
                icon={c.icon}
                onClick={c.onClick}
                danger={c.danger}
                loading={triggering === c.jobId}
              >
                {triggering === c.jobId ? `${c.label}…` : c.label}
              </ControlBtn>
            ))}
          </div>
        </div>
      </div>

      {/* Row 3: Scheduler jobs — real */}
      <div style={{ ...panel, padding: 0, overflow: 'hidden', marginBottom: 20 }}>
        <div style={{ padding: '18px 20px', borderBottom: '1px solid var(--border-subtle)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)' }}>Scheduled Jobs</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
              {loading ? 'Loading…' : schedulerOk ? `APScheduler — ${jobs.length} job${jobs.length !== 1 ? 's' : ''} registered` : 'Scheduler not running'}
            </div>
          </div>
          <Badge variant={schedulerOk ? 'success' : 'danger'}>{schedulerOk ? 'Running' : 'Stopped'}</Badge>
        </div>
        {loading
          ? <div style={{ padding: 20 }}>{Array.from({length:3}).map((_,i) => <div key={i} style={{ marginBottom: 10 }}><Skel h={40} /></div>)}</div>
          : <JobTable jobs={jobs} onTrigger={triggerJob} triggering={triggering} />
        }
      </div>

      {/* Row 4: Environment config */}
      <div style={{ ...panel, marginBottom: 20 }}>
        <div style={{ marginBottom: 16 }}>
          <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)' }}>Environment Configuration</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>Read-only. Edit .env file to change values.</div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 32px' }}>
          {ENV_CONFIG.map((cfg, i) => (
            <div key={cfg.key} style={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              padding: '10px 0',
              borderBottom: i < ENV_CONFIG.length - 2 ? '1px solid var(--border-subtle)' : 'none',
              gap: 12,
            }}>
              <span style={{ ...mono(12, 'var(--text-primary)', 600), flexShrink: 0 }}>{cfg.key}</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4, minWidth: 0 }}>
                <span style={{ ...mono(12, 'var(--text-muted)'), overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{cfg.value}</span>
                {cfg.sensitive && <CopyBtn value={cfg.value} />}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Row 5: DB stats */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>

        <div style={panel}>
          <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 4 }}>Table Sizes</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 16 }}>Rows per table</div>
          {loading
            ? <Skel w="100%" h={220} radius={8} />
            : dbRowValues.length > 0
              ? <BarChart data={dbRowValues} categories={dbTableNames} height={220} color="#0A0A0A" horizontal />
              : <div style={{ padding: '40px 0', textAlign: 'center', fontSize: 13, color: 'var(--text-muted)' }}>No database data available</div>
          }
        </div>

        <div style={panel}>
          <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 4 }}>Database Info</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 16 }}>Live statistics</div>
          {[
            { label: 'Engine',          value: 'SQLite'                                  },
            { label: 'Python Version',  value: loading ? '…' : pyVersion                },
            { label: 'Price Records',   value: loading ? '…' : (dbStats.price_records ?? 0).toLocaleString()  },
            { label: 'News Articles',   value: loading ? '…' : (dbStats.news_articles  ?? 0).toLocaleString()  },
            { label: 'Anomaly Alerts',  value: loading ? '…' : (dbStats.anomaly_alerts ?? 0).toLocaleString()  },
            { label: 'Users',           value: loading ? '…' : (dbStats.users          ?? 0).toLocaleString()  },
            { label: 'Audit Logs',      value: loading ? '…' : (dbStats.audit_logs     ?? 0).toLocaleString()  },
            { label: 'Holdings',        value: loading ? '…' : (dbStats.holdings       ?? 0).toLocaleString()  },
          ].map((row, i, arr) => (
            <div key={row.label} style={{
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              padding: '11px 0', borderBottom: i < arr.length - 1 ? '1px solid var(--border-subtle)' : 'none',
            }}>
              <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{row.label}</span>
              <span style={{ ...mono(13, 'var(--text-primary)', 600) }}>{row.value}</span>
            </div>
          ))}
        </div>
      </div>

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
