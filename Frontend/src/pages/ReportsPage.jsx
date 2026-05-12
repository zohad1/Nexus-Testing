import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BarChart2, TrendingUp, AlertTriangle, MessageSquare,
  Target, Shield, Download, FileText, Trash2, RefreshCw,
  Loader2,
} from 'lucide-react';
import { pageVariants, staggerContainer, staggerItem } from '../lib/animations';

const BACKEND = import.meta.env.VITE_API_URL || 'http://localhost:8000';
const DATE_PRESETS = ['7D', '30D', '90D', '1Y'];

const REPORT_CARDS = [
  {
    key: 'portfolio_summary',
    icon: BarChart2,
    title: 'Portfolio Summary',
    description: 'Complete portfolio overview with P&L, allocation, and performance metrics',
  },
  {
    key: 'performance_report',
    icon: TrendingUp,
    title: 'Performance Report',
    description: 'Returns vs benchmark analysis with risk-adjusted performance metrics',
  },
  {
    key: 'risk_analysis',
    icon: AlertTriangle,
    title: 'Risk Analysis Report',
    description: 'Anomaly detection history, volatility analysis, and risk exposure breakdown',
  },
  {
    key: 'sentiment_report',
    icon: MessageSquare,
    title: 'Sentiment Report',
    description: 'FinBERT sentiment trends across all tracked coins over selected period',
  },
  {
    key: 'trade_history',
    icon: Target,
    title: 'Trade History',
    description: 'All trade orders, AI assessments, and final outcomes',
  },
  {
    key: 'ai_signals_report',
    icon: Shield,
    title: 'AI Signals Report',
    description: 'Multi-model AI fusion signal history and confidence scores',
  },
];

const panel = {
  background: '#FFFFFF',
  border: '1px solid rgba(0,0,0,0.08)',
  borderRadius: 8,
};

const monoSm = {
  fontFamily: "'JetBrains Mono', monospace",
  fontSize: 11,
};

function PillGroup({ options, active, onSelect }) {
  return (
    <div style={{ display: 'flex', gap: 6 }}>
      {options.map(opt => (
        <button
          key={opt}
          onClick={() => onSelect(opt)}
          style={{
            padding: '5px 12px',
            background: active === opt ? '#0A0A0A' : '#F1F3F5',
            color: active === opt ? '#FFFFFF' : '#4B5563',
            border: active === opt ? 'none' : '1px solid rgba(0,0,0,0.08)',
            borderRadius: 20,
            fontSize: 12,
            fontFamily: "'JetBrains Mono', monospace",
            cursor: 'pointer',
            fontWeight: active === opt ? 600 : 400,
            transition: 'all 0.12s',
          }}
        >
          {opt}
        </button>
      ))}
    </div>
  );
}

function formatReportType(key) {
  return REPORT_CARDS.find(c => c.key === key)?.title || key.replace(/_/g, ' ');
}

export default function ReportsPage() {
  const [dateRange, setDateRange] = useState('30D');
  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [hoveredRow, setHoveredRow] = useState(null);
  const [generating, setGenerating] = useState({}); // { [key]: 'loading' | 'done' | 'error' }
  const [genError, setGenError] = useState({});      // { [key]: string }
  const [deletingId, setDeletingId] = useState(null);
  const [redownloading, setRedownloading] = useState(null);

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    const token = sessionStorage.getItem('nexus_token');
    try {
      const res = await fetch(`${BACKEND}/reports/history`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setHistory(data.reports || data);
      }
    } catch (e) {
      console.error('Failed to load report history', e);
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => { loadHistory(); }, [loadHistory]);

  async function handleGenerate(cardKey) {
    setGenerating(prev => ({ ...prev, [cardKey]: 'loading' }));
    setGenError(prev => ({ ...prev, [cardKey]: null }));
    const token = sessionStorage.getItem('nexus_token');
    try {
      const res = await fetch(
        `${BACKEND}/reports/generate/${cardKey}?period=${dateRange}`,
        { method: 'POST', headers: { Authorization: `Bearer ${token}` } }
      );
      if (!res.ok) {
        const err = await res.json().catch(() => ({ detail: 'Generation failed' }));
        setGenError(prev => ({ ...prev, [cardKey]: err.detail || 'Generation failed' }));
        setGenerating(prev => ({ ...prev, [cardKey]: 'error' }));
        return;
      }
      const blob = await res.blob();
      const cd = res.headers.get('content-disposition') || '';
      const match = cd.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/);
      const filename = match ? match[1].replace(/['"]/g, '') : `${cardKey}_${dateRange}.csv`;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      setGenerating(prev => ({ ...prev, [cardKey]: 'done' }));
      loadHistory();
      setTimeout(() => setGenerating(prev => ({ ...prev, [cardKey]: undefined })), 2500);
    } catch (e) {
      setGenError(prev => ({ ...prev, [cardKey]: 'Network error. Is the backend running?' }));
      setGenerating(prev => ({ ...prev, [cardKey]: 'error' }));
    }
  }

  async function handleDelete(id) {
    setDeletingId(id);
    const token = sessionStorage.getItem('nexus_token');
    try {
      await fetch(`${BACKEND}/reports/history/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      setHistory(prev => prev.filter(r => r.id !== id));
    } catch (e) {
      console.error('Delete failed', e);
    } finally {
      setDeletingId(null);
    }
  }

  async function handleRedownload(report) {
    setRedownloading(report.id);
    const token = sessionStorage.getItem('nexus_token');
    try {
      const res = await fetch(
        `${BACKEND}/reports/generate/${report.report_type}?period=${report.period || '30D'}`,
        { method: 'POST', headers: { Authorization: `Bearer ${token}` } }
      );
      if (res.ok) {
        const blob = await res.blob();
        const cd = res.headers.get('content-disposition') || '';
        const match = cd.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/);
        const filename = match ? match[1].replace(/['"]/g, '') : `${report.report_type}.csv`;
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
      }
    } catch (e) {
      console.error('Re-download failed', e);
    } finally {
      setRedownloading(null);
    }
  }

  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      style={{ padding: '28px 32px', minHeight: '100vh', background: '#F8F9FA' }}
    >
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 28 }}>
        <div>
          <h1 style={{
            margin: 0, fontSize: 28, fontWeight: 700, color: '#0A0A0A',
            fontFamily: "'Syne', sans-serif", lineHeight: 1.1,
          }}>
            Reports
          </h1>
          <p style={{ margin: '6px 0 0', fontSize: 13, color: '#4B5563' }}>
            Generate and export portfolio reports as CSV
          </p>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
          <div style={{ ...monoSm, color: '#9CA3AF' }}>DATA PERIOD</div>
          <PillGroup options={DATE_PRESETS} active={dateRange} onSelect={setDateRange} />
        </div>
      </div>

      {/* Report Cards Grid */}
      <motion.div
        variants={staggerContainer}
        initial="initial"
        animate="animate"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gap: 16,
          marginBottom: 28,
        }}
      >
        {REPORT_CARDS.map(card => {
          const Icon = card.icon;
          const state = generating[card.key];
          const err = genError[card.key];
          const isLoading = state === 'loading';
          const isDone = state === 'done';

          return (
            <motion.div
              key={card.key}
              variants={staggerItem}
              whileHover={{ translateY: -2 }}
              style={{
                ...panel,
                padding: 24,
                transition: 'border 0.15s, box-shadow 0.15s',
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
              }}
              onMouseEnter={e => {
                e.currentTarget.style.border = '1px solid rgba(0,0,0,0.16)';
                e.currentTarget.style.boxShadow = '0 4px 20px rgba(0,0,0,0.06)';
              }}
              onMouseLeave={e => {
                e.currentTarget.style.border = '1px solid rgba(0,0,0,0.08)';
                e.currentTarget.style.boxShadow = 'none';
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <Icon size={32} color="#0A0A0A" strokeWidth={1.5} />
                <span style={{
                  ...monoSm, padding: '3px 8px', borderRadius: 20, fontWeight: 600,
                  background: 'rgba(22,163,74,0.08)', color: '#16A34A',
                }}>CSV</span>
              </div>

              <div style={{ flex: 1 }}>
                <div style={{
                  fontSize: 16, fontWeight: 600, color: '#0A0A0A',
                  fontFamily: "'Syne', sans-serif", marginBottom: 6,
                }}>
                  {card.title}
                </div>
                <div style={{
                  fontSize: 13, color: '#4B5563', lineHeight: 1.5,
                  display: '-webkit-box', WebkitLineClamp: 2,
                  WebkitBoxOrient: 'vertical', overflow: 'hidden',
                }}>
                  {card.description}
                </div>
              </div>

              {err && (
                <div style={{
                  fontSize: 12, color: '#DC2626',
                  background: 'rgba(220,38,38,0.06)',
                  border: '1px solid rgba(220,38,38,0.15)',
                  borderRadius: 6, padding: '6px 10px',
                }}>
                  {err}
                </div>
              )}

              <button
                onClick={() => handleGenerate(card.key)}
                disabled={isLoading}
                style={{
                  width: '100%', padding: '9px 0',
                  background: isDone ? 'rgba(22,163,74,0.08)' : isLoading ? '#F1F3F5' : 'none',
                  border: isDone ? '1px solid rgba(22,163,74,0.3)' : '1px solid #0A0A0A',
                  borderRadius: 6,
                  color: isDone ? '#16A34A' : '#0A0A0A',
                  fontSize: 13, fontWeight: 600,
                  cursor: isLoading ? 'default' : 'pointer',
                  opacity: isLoading ? 0.7 : 1,
                  transition: 'background 0.12s, color 0.12s, border 0.12s',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                }}
                onMouseEnter={e => {
                  if (!isLoading && !isDone) {
                    e.currentTarget.style.background = '#0A0A0A';
                    e.currentTarget.style.color = '#FFFFFF';
                  }
                }}
                onMouseLeave={e => {
                  if (!isLoading && !isDone) {
                    e.currentTarget.style.background = 'none';
                    e.currentTarget.style.color = '#0A0A0A';
                  }
                }}
              >
                {isLoading ? (
                  <>
                    <span style={{
                      width: 13, height: 13, border: '2px solid rgba(0,0,0,0.2)',
                      borderTopColor: '#0A0A0A', borderRadius: '50%',
                      display: 'inline-block', animation: 'spin 0.7s linear infinite',
                    }} />
                    Generating...
                  </>
                ) : isDone ? (
                  <>&#10003; Downloaded</>
                ) : (
                  <>
                    <Download size={13} />
                    Generate ({dateRange})
                  </>
                )}
              </button>
            </motion.div>
          );
        })}
      </motion.div>

      {/* Report History Table */}
      <div style={{ ...panel, overflow: 'hidden' }}>
        <div style={{
          padding: '16px 20px', borderBottom: '1px solid rgba(0,0,0,0.08)',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        }}>
          <span style={{ fontSize: 15, fontWeight: 600, color: '#0A0A0A' }}>Previously Generated</span>
          <button
            onClick={loadHistory}
            style={{
              background: 'none', border: 'none', cursor: 'pointer',
              color: '#4B5563', display: 'flex', alignItems: 'center', gap: 4, fontSize: 12,
            }}
          >
            <RefreshCw size={12} />
            Refresh
          </button>
        </div>

        {historyLoading ? (
          <div style={{ padding: '40px 20px', textAlign: 'center', color: '#9CA3AF', fontSize: 13 }}>
            Loading history...
          </div>
        ) : history.length === 0 ? (
          <div style={{ padding: '48px 20px', textAlign: 'center' }}>
            <FileText size={48} color="#9CA3AF" style={{ marginBottom: 12 }} />
            <div style={{ fontSize: 14, fontWeight: 600, color: '#4B5563', marginBottom: 4 }}>No reports generated yet</div>
            <div style={{ fontSize: 13, color: '#9CA3AF' }}>Generate your first report above</div>
          </div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: '#F8F9FA', borderBottom: '1px solid rgba(0,0,0,0.08)' }}>
                {['TYPE', 'PERIOD', 'GENERATED', 'FORMAT', 'SIZE', 'ACTIONS'].map(h => (
                  <th key={h} style={{
                    ...monoSm, padding: '10px 16px', textAlign: 'left',
                    color: '#4B5563', fontWeight: 500,
                    textTransform: 'uppercase', letterSpacing: '0.04em',
                  }}>{h}</th>
                ))}
              </tr>
            </thead>
            <motion.tbody variants={staggerContainer} initial="initial" animate="animate">
              <AnimatePresence>
                {history.map(r => (
                  <motion.tr
                    key={r.id}
                    variants={staggerItem}
                    exit={{ opacity: 0 }}
                    onMouseEnter={() => setHoveredRow(r.id)}
                    onMouseLeave={() => setHoveredRow(null)}
                    style={{
                      borderBottom: '1px solid rgba(0,0,0,0.06)',
                      background: hoveredRow === r.id ? '#F8F9FA' : '#FFFFFF',
                      transition: 'background 0.12s',
                    }}
                  >
                    <td style={{ padding: '14px 16px', fontSize: 13, color: '#0A0A0A', fontWeight: 500 }}>
                      {formatReportType(r.report_type)}
                    </td>
                    <td style={{ ...monoSm, padding: '14px 16px', color: '#4B5563' }}>
                      {r.period || '—'}
                    </td>
                    <td style={{ padding: '14px 16px', fontSize: 13, color: '#4B5563' }}>
                      {r.time_ago || r.created_at}
                    </td>
                    <td style={{ padding: '14px 16px' }}>
                      <span style={{
                        ...monoSm, fontWeight: 600, color: '#0A0A0A',
                        background: '#F1F3F5', padding: '3px 8px', borderRadius: 4,
                        textTransform: 'uppercase',
                      }}>
                        {r.format || 'CSV'}
                      </span>
                    </td>
                    <td style={{ ...monoSm, padding: '14px 16px', color: '#4B5563' }}>
                      {r.file_size || '—'}
                    </td>
                    <td style={{ padding: '14px 16px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <button
                          onClick={() => handleRedownload(r)}
                          disabled={redownloading === r.id}
                          style={{
                            display: 'flex', alignItems: 'center', gap: 5,
                            background: 'none', border: 'none',
                            cursor: redownloading === r.id ? 'default' : 'pointer',
                            color: '#4B5563', fontSize: 13, padding: '4px 0',
                            opacity: redownloading === r.id ? 0.5 : 1,
                          }}
                        >
                          <Download size={13} />
                          {redownloading === r.id ? 'Loading...' : 'Download'}
                        </button>
                        <button
                          onClick={() => handleDelete(r.id)}
                          disabled={deletingId === r.id}
                          style={{
                            display: 'flex', alignItems: 'center', gap: 4,
                            background: 'none', border: 'none',
                            cursor: deletingId === r.id ? 'default' : 'pointer',
                            color: '#DC2626', fontSize: 13, padding: '4px 0',
                            opacity: deletingId === r.id ? 0.4 : 1,
                          }}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </motion.tr>
                ))}
              </AnimatePresence>
            </motion.tbody>
          </table>
        )}
      </div>

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </motion.div>
  );
}
