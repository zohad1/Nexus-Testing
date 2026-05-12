import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  BarChart2, TrendingUp, AlertTriangle, MessageSquare,
  Target, Shield, Download, Trash2, RefreshCw, Check, AlertCircle,
} from 'lucide-react';
import { pageVariants, staggerContainer, staggerItem } from '../lib/animations';
import { getToken } from '../lib/api';

/* ── Shared ─────────────────────────────────────────────────────────────── */
const panel = {
  background:   '#FFFFFF',
  border:       '1px solid var(--border-subtle)',
  borderRadius: 'var(--radius-lg)',
};

const mono = (sz = 12, color = 'var(--text-primary)', fw = 400) => ({
  fontFamily: 'var(--font-mono)', fontSize: sz, color, fontWeight: fw,
});

const API = import.meta.env.VITE_API_URL || 'http://localhost:8000';

/* ── Report type definitions ────────────────────────────────────────────── */
const REPORT_TYPES = [
  {
    id:   'portfolio_summary',
    name: 'Portfolio Summary',
    desc: 'Complete portfolio overview with P&L, allocation, and performance metrics across all holdings.',
    icon: BarChart2,
  },
  {
    id:   'performance_analysis',
    name: 'Performance Analysis',
    desc: 'Returns vs benchmark analysis with risk-adjusted metrics, Sharpe ratio, and drawdown history.',
    icon: TrendingUp,
  },
  {
    id:   'risk_anomaly',
    name: 'Risk & Anomaly Report',
    desc: 'Anomaly detection history, volatility analysis, and full risk exposure breakdown per coin.',
    icon: AlertTriangle,
  },
  {
    id:   'sentiment_analysis',
    name: 'Sentiment Analysis',
    desc: 'FinBERT sentiment trends across all tracked coins with article-level scoring and trend data.',
    icon: MessageSquare,
  },
  {
    id:   'trade_history',
    name: 'Trade History',
    desc: 'All orders, AI risk assessments, and trade outcomes across all users and exchanges.',
    icon: Target,
  },
  {
    id:   'system_audit',
    name: 'System Audit',
    desc: 'Full audit trail for regulatory compliance — all system and user actions with IP logging.',
    icon: Shield,
  },
];

const PERIODS = ['7D', '30D', '90D', '1Y'];

/* ── Pill group ─────────────────────────────────────────────────────────── */
function PillGroup({ options, active, onSelect }) {
  return (
    <div style={{ display: 'flex', gap: 5 }}>
      {options.map(o => (
        <button key={o} onClick={() => onSelect(o)} style={{
          padding: '5px 12px', borderRadius: 20, fontSize: 12, cursor: 'pointer',
          fontFamily: 'var(--font-mono)',
          background: active === o ? '#0A0A0A' : 'var(--bg-elevated)',
          color:      active === o ? '#FFFFFF'  : 'var(--text-secondary)',
          border:     active === o ? 'none'     : '1px solid var(--border-base)',
          fontWeight: active === o ? 600 : 400,
          transition: 'all 0.12s',
        }}>
          {o}
        </button>
      ))}
    </div>
  );
}

/* ── Report card ────────────────────────────────────────────────────────── */
function ReportCard({ report, period, onGenerate, generating }) {
  const [hov, setHov] = useState(false);
  const Icon = report.icon;
  const isGen = generating[report.id];

  return (
    <motion.div
      variants={staggerItem}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        ...panel,
        padding:    24,
        cursor:     'default',
        display:    'flex',
        flexDirection: 'column',
        gap:        14,
        border:     `1px solid ${hov ? 'var(--border-strong)' : 'var(--border-subtle)'}`,
        boxShadow:  hov ? '0 4px 16px rgba(0,0,0,0.07)' : 'none',
        transition: 'border 0.15s, box-shadow 0.15s',
      }}
    >
      {/* Icon + badge row */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
        <div style={{ width: 42, height: 42, background: 'var(--bg-elevated)', borderRadius: 'var(--radius-md)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Icon size={20} color="#0A0A0A" strokeWidth={1.5} />
        </div>
        <span style={{
          background: 'rgba(22,163,74,0.1)', color: '#16A34A',
          borderRadius: 20, padding: '2px 10px', fontSize: 10,
          fontWeight: 800, fontFamily: 'var(--font-mono)',
        }}>
          READY
        </span>
      </div>

      {/* Text */}
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', fontFamily: 'var(--font-display)', marginBottom: 6 }}>
          {report.name}
        </div>
        <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
          {report.desc}
        </div>
      </div>

      {/* Generate button */}
      <button
        onClick={() => onGenerate(report.id)}
        disabled={isGen}
        style={{
          width:          '100%',
          display:        'flex',
          alignItems:     'center',
          justifyContent: 'center',
          gap:            7,
          padding:        '10px 0',
          background:     isGen ? 'var(--bg-elevated)' : '#0A0A0A',
          color:          isGen ? 'var(--text-muted)'  : '#FFFFFF',
          border:         'none',
          borderRadius:   'var(--radius-md)',
          fontSize:       13,
          fontWeight:     600,
          cursor:         isGen ? 'not-allowed' : 'pointer',
          fontFamily:     'inherit',
          transition:     'background 0.12s',
        }}
        onMouseEnter={e => { if (!isGen) e.currentTarget.style.background = '#1A1A1A'; }}
        onMouseLeave={e => { if (!isGen) e.currentTarget.style.background = '#0A0A0A'; }}
      >
        {isGen
          ? <><RefreshCw size={13} style={{ animation: 'spin 1s linear infinite' }} /> Generating {period}…</>
          : <><Download size={13} /> Generate & Download ({period})</>
        }
      </button>
    </motion.div>
  );
}

/* ══════════════════════════════════════════════════════════════════════════
   MAIN PAGE
══════════════════════════════════════════════════════════════════════════ */
export default function ReportsPage() {
  const [period,       setPeriod]       = useState('30D');
  const [history,      setHistory]      = useState([]);
  const [loadingHist,  setLoadingHist]  = useState(true);
  const [generating,   setGenerating]   = useState({});
  const [exportingAll, setExportingAll] = useState(false);
  const [deleting,     setDeleting]     = useState({});
  const [successMsg,   setSuccessMsg]   = useState('');
  const [errorMsg,     setErrorMsg]     = useState('');

  const authHeaders = () => ({ Authorization: `Bearer ${getToken()}` });

  /* ── Fetch history ── */
  const fetchHistory = useCallback(async () => {
    setLoadingHist(true);
    try {
      const res = await fetch(`${API}/admin/reports/history`, { headers: authHeaders() });
      if (res.ok) {
        const data = await res.json();
        setHistory(data.reports || []);
      }
    } catch (err) {
      console.error('History fetch failed:', err);
    } finally {
      setLoadingHist(false);
    }
  }, []);

  useEffect(() => { fetchHistory(); }, [fetchHistory]);

  /* ── Generate ── */
  const handleGenerate = async (reportId) => {
    setGenerating(prev => ({ ...prev, [reportId]: true }));
    setErrorMsg('');
    try {
      const res = await fetch(
        `${API}/admin/reports/generate/${reportId}?period=${period}`,
        { method: 'POST', headers: authHeaders() }
      );
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setErrorMsg(err.detail || `Generation failed (${res.status})`);
        return;
      }

      const disp     = res.headers.get('Content-Disposition') || '';
      const match    = disp.match(/filename=(.+)/);
      const filename = match ? match[1] : `nexus_admin_${reportId}_${period}.csv`;

      const blob = await res.blob();
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement('a');
      a.href     = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      const name = REPORT_TYPES.find(r => r.id === reportId)?.name ?? reportId;
      showSuccess(`${name} downloaded`);
      fetchHistory();
    } catch (err) {
      setErrorMsg(`Failed: ${err.message}`);
    } finally {
      setGenerating(prev => ({ ...prev, [reportId]: false }));
    }
  };

  /* ── Export All ZIP ── */
  const handleExportAll = async () => {
    setExportingAll(true);
    try {
      const res = await fetch(
        `${API}/admin/reports/export-all?period=${period}`,
        { headers: authHeaders() }
      );
      if (!res.ok) { setErrorMsg('Export all failed'); return; }

      const blob     = await res.blob();
      const url      = URL.createObjectURL(blob);
      const a        = document.createElement('a');
      const filename = `NEXUS_ADMIN_ALL_${period}_${new Date().toISOString().slice(0,10)}.zip`;
      a.href         = url;
      a.download     = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      showSuccess('All reports exported as ZIP');
      fetchHistory();
    } catch (err) {
      setErrorMsg(`Export failed: ${err.message}`);
    } finally {
      setExportingAll(false);
    }
  };

  /* ── Delete ── */
  const handleDelete = async (id) => {
    setDeleting(prev => ({ ...prev, [id]: true }));
    try {
      const res = await fetch(
        `${API}/admin/reports/${id}`,
        { method: 'DELETE', headers: authHeaders() }
      );
      if (res.ok) {
        setHistory(prev => prev.filter(r => r.id !== id));
        showSuccess('Report deleted');
      }
    } catch (err) {
      setErrorMsg(`Delete failed: ${err.message}`);
    } finally {
      setDeleting(prev => ({ ...prev, [id]: false }));
    }
  };

  function showSuccess(msg) {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(''), 3500);
  }

  return (
    <motion.div variants={pageVariants} initial="initial" animate="animate" exit="exit">
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 28 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700, color: 'var(--text-primary)', fontFamily: 'var(--font-display)' }}>
            Reports
          </h1>
          <p style={{ margin: '5px 0 0', fontSize: 13, color: 'var(--text-secondary)' }}>
            Generate and download system-wide data reports
          </p>
        </div>
        <PillGroup options={PERIODS} active={period} onSelect={setPeriod} />
      </div>

      {/* Banners */}
      {successMsg && (
        <div style={{
          display: 'flex', alignItems: 'center', gap: 8,
          background: 'rgba(22,163,74,0.08)', border: '1px solid rgba(22,163,74,0.2)',
          borderRadius: 8, padding: '11px 16px', marginBottom: 20,
          fontSize: 13, color: '#16A34A', fontWeight: 600,
        }}>
          <Check size={14} /> {successMsg}
        </div>
      )}
      {errorMsg && (
        <div style={{
          display: 'flex', alignItems: 'center', gap: 8,
          background: 'rgba(220,38,38,0.06)', border: '1px solid rgba(220,38,38,0.2)',
          borderRadius: 8, padding: '11px 16px', marginBottom: 20,
          fontSize: 13, color: '#DC2626',
        }}>
          <AlertCircle size={14} /> {errorMsg}
        </div>
      )}

      {/* Report type cards — 3 columns */}
      <motion.div
        variants={staggerContainer} initial="initial" animate="animate"
        style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16, marginBottom: 28 }}
      >
        {REPORT_TYPES.map(report => (
          <ReportCard
            key={report.id}
            report={report}
            period={period}
            onGenerate={handleGenerate}
            generating={generating}
          />
        ))}
      </motion.div>

      {/* Generated Reports table */}
      <div style={{ ...panel, overflow: 'hidden' }}>
        {/* Table header */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '18px 20px', borderBottom: '1px solid var(--border-subtle)',
        }}>
          <div>
            <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)' }}>
              Generated Reports
              {!loadingHist && (
                <span style={{
                  display: 'inline-block', marginLeft: 10,
                  background: 'var(--bg-elevated)', borderRadius: 20,
                  padding: '1px 9px', fontSize: 12, fontWeight: 700,
                  color: 'var(--text-muted)',
                }}>
                  {history.length}
                </span>
              )}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
              Real records from database
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button
              onClick={fetchHistory}
              disabled={loadingHist}
              style={{
                display: 'flex', alignItems: 'center', gap: 5,
                padding: '7px 14px', background: 'none',
                border: '1px solid var(--border-base)', borderRadius: 'var(--radius-md)',
                fontSize: 12, cursor: loadingHist ? 'not-allowed' : 'pointer',
                color: 'var(--text-secondary)', fontFamily: 'inherit',
              }}
              onMouseEnter={e => { if (!loadingHist) e.currentTarget.style.background = 'var(--bg-hover)'; }}
              onMouseLeave={e => { e.currentTarget.style.background = 'none'; }}
            >
              <RefreshCw size={12} style={{ animation: loadingHist ? 'spin 1s linear infinite' : 'none' }} />
              Refresh
            </button>
            {history.length > 0 && (
              <button
                onClick={handleExportAll}
                disabled={exportingAll}
                style={{
                  display: 'flex', alignItems: 'center', gap: 5,
                  padding: '7px 14px',
                  background: exportingAll ? 'var(--bg-elevated)' : '#0A0A0A',
                  color:      exportingAll ? 'var(--text-muted)'  : '#FFFFFF',
                  border: 'none', borderRadius: 'var(--radius-md)',
                  fontSize: 12, fontWeight: 600,
                  cursor: exportingAll ? 'not-allowed' : 'pointer',
                  fontFamily: 'inherit',
                }}
              >
                <Download size={12} />
                {exportingAll ? 'Exporting…' : 'Export All as ZIP'}
              </button>
            )}
          </div>
        </div>

        {/* Loading */}
        {loadingHist && (
          <div style={{ padding: '40px 20px', textAlign: 'center', fontSize: 13, color: 'var(--text-muted)' }}>
            Loading report history…
          </div>
        )}

        {/* Empty state */}
        {!loadingHist && history.length === 0 && (
          <div style={{ padding: '52px 20px', textAlign: 'center' }}>
            <div style={{ fontSize: 40, marginBottom: 12 }}>📋</div>
            <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 6 }}>
              No reports generated yet
            </div>
            <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
              Click Generate above to create your first report.
              All reports download as real CSV files with live data.
            </div>
          </div>
        )}

        {/* Table */}
        {!loadingHist && history.length > 0 && (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: 'var(--bg-surface)', borderBottom: '1px solid var(--border-subtle)' }}>
                {['TYPE', 'PERIOD', 'GENERATED', 'FORMAT', 'SIZE', 'USER', 'ACTIONS'].map(col => (
                  <th key={col} style={{
                    padding: '10px 16px', textAlign: 'left',
                    ...mono(10, 'var(--text-muted)', 600),
                    textTransform: 'uppercase', letterSpacing: '0.05em', whiteSpace: 'nowrap',
                  }}>
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {history.map((r, i) => (
                <tr key={r.id} style={{
                  borderBottom: i < history.length - 1 ? '1px solid var(--border-subtle)' : 'none',
                  height: 50,
                }}>
                  <td style={{ padding: '0 16px' }}>
                    <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>
                      {r.type_name || r.report_type}
                    </span>
                  </td>
                  <td style={{ padding: '0 16px', ...mono(12, 'var(--text-secondary)') }}>
                    {r.period}
                  </td>
                  <td style={{ padding: '0 16px', fontSize: 12, color: 'var(--text-muted)' }}>
                    {r.time_ago}
                  </td>
                  <td style={{ padding: '0 16px' }}>
                    <span style={{
                      background: 'var(--bg-elevated)', border: '1px solid var(--border-base)',
                      borderRadius: 4, padding: '2px 7px',
                      ...mono(11, 'var(--text-muted)', 700),
                    }}>
                      {(r.format || 'csv').toUpperCase()}
                    </span>
                  </td>
                  <td style={{ padding: '0 16px', ...mono(12, 'var(--text-muted)') }}>
                    {r.file_size || '—'}
                  </td>
                  <td style={{ padding: '0 16px', ...mono(12, 'var(--text-muted)') }}>
                    #{r.user_id}
                  </td>
                  <td style={{ padding: '0 16px' }}>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        onClick={() => handleGenerate(r.report_type)}
                        disabled={!!generating[r.report_type]}
                        title="Regenerate and download"
                        style={{
                          display: 'flex', alignItems: 'center', gap: 4,
                          padding: '5px 10px', background: '#0A0A0A', color: '#FFFFFF',
                          border: 'none', borderRadius: 6, fontSize: 11, fontWeight: 600,
                          cursor: generating[r.report_type] ? 'not-allowed' : 'pointer',
                          fontFamily: 'inherit',
                        }}
                        onMouseEnter={e => { if (!generating[r.report_type]) e.currentTarget.style.background = '#1A1A1A'; }}
                        onMouseLeave={e => { e.currentTarget.style.background = '#0A0A0A'; }}
                      >
                        <Download size={11} /> Re-download
                      </button>
                      <button
                        onClick={() => handleDelete(r.id)}
                        disabled={!!deleting[r.id]}
                        title="Delete from history"
                        style={{
                          display: 'flex', alignItems: 'center',
                          padding: '5px 8px',
                          background: 'none',
                          color: '#DC2626',
                          border: '1px solid rgba(220,38,38,0.2)',
                          borderRadius: 6,
                          cursor: deleting[r.id] ? 'not-allowed' : 'pointer',
                          opacity: deleting[r.id] ? 0.5 : 1,
                        }}
                        onMouseEnter={e => { if (!deleting[r.id]) e.currentTarget.style.background = 'rgba(220,38,38,0.06)'; }}
                        onMouseLeave={e => { e.currentTarget.style.background = 'none'; }}
                      >
                        <Trash2 size={11} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </motion.div>
  );
}
