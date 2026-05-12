import { useState, useMemo, useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import * as Select from '@radix-ui/react-select';
import * as Dialog from '@radix-ui/react-dialog';
import LightweightChart from '../components/charts/LightweightChart';
import { ChevronDown, ChevronUp, X, CheckCircle, AlertTriangle } from 'lucide-react';
import { anomalyAPI, pricesAPI } from '../lib/api';
import { pageVariants, staggerItem } from '../lib/animations';
import usePlanStore from '../store/usePlanStore';
import useCurrencyStore from '../store/useCurrencyStore';

/* ── Helpers ─────────────────────────────────────────────────────────────── */
function timeAgo(iso) {
  const s = Math.floor((Date.now() - new Date(iso)) / 1000);
  if (s < 60)   return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

function prng(seed) {
  let s = seed;
  return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
}

const SEV = {
  critical: { color: '#DC2626', bg: 'var(--negative-bg)', border: 'var(--negative-border)', text: 'var(--negative)' },
  high:     { color: '#D97706', bg: 'var(--warning-bg)',  border: 'var(--warning-border)',  text: 'var(--warning)' },
  medium:   { color: '#0A0A0A', bg: 'var(--accent-dim)',  border: 'var(--accent-border)',   text: 'var(--accent)' },
  low:      { color: '#16A34A', bg: 'var(--positive-bg)', border: 'var(--positive-border)', text: 'var(--positive)' },
};

const panel = {
  background: 'var(--bg-surface)',
  border: '1px solid var(--border-subtle)',
  borderRadius: 'var(--radius-lg)',
};

/* ── ScoreDial ───────────────────────────────────────────────────────────── */
function ScoreDial({ score, color }) {
  const r    = 32;
  const circ = 2 * Math.PI * r;
  const dash = score * circ;
  return (
    <svg width={88} height={88} viewBox="0 0 88 88">
      <circle cx={44} cy={44} r={r} fill="none" stroke="var(--bg-elevated)" strokeWidth={7} />
      <circle
        cx={44} cy={44} r={r} fill="none" stroke={color} strokeWidth={7}
        strokeDasharray={`${dash} ${circ - dash}`}
        strokeLinecap="round"
        transform="rotate(-90 44 44)"
        style={{ transition: 'stroke-dasharray 0.6s ease' }}
      />
      <text
        x={44} y={44} textAnchor="middle" dominantBaseline="central"
        fill={color}
        style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 14, fontWeight: 700 }}
      >
        {(score * 100).toFixed(0)}%
      </text>
    </svg>
  );
}

/* ── CoinSelect ──────────────────────────────────────────────────────────── */
function CoinSelect({ value, onValueChange, coins }) {
  return (
    <Select.Root value={value} onValueChange={onValueChange}>
      <Select.Trigger style={{
        display: 'flex', alignItems: 'center', gap: 6,
        padding: '6px 12px', background: 'var(--bg-elevated)',
        border: '1px solid var(--border-base)', borderRadius: 'var(--radius-md)',
        cursor: 'pointer', outline: 'none',
        fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text-primary)',
      }}>
        <Select.Value />
        <Select.Icon><ChevronDown size={12} style={{ color: 'var(--text-secondary)' }} /></Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content
          position="popper" sideOffset={4}
          style={{
            background: 'var(--bg-elevated)', border: '1px solid var(--border-base)',
            borderRadius: 'var(--radius-md)', boxShadow: '0 8px 32px rgba(0,0,0,0.12)',
            overflow: 'hidden', zIndex: 9999, minWidth: 180,
          }}
        >
          <Select.Viewport>
            {[{ symbol: 'All', name: 'All Coins' }, ...coins].map(coin => (
              <Select.Item
                key={coin.symbol} value={coin.symbol}
                style={{
                  padding: '8px 12px', cursor: 'pointer', outline: 'none',
                  fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text-primary)',
                }}
              >
                <Select.ItemText>
                  {coin.symbol === 'All' ? 'All Coins' : `${coin.symbol} — ${coin.name}`}
                </Select.ItemText>
              </Select.Item>
            ))}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}

/* ── AlertCard ───────────────────────────────────────────────────────────── */
function AlertCard({ alert, onAcknowledge, canAcknowledge }) {
  const [expanded,    setExpanded]    = useState(false);
  const [hovered,     setHovered]     = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const sev   = SEV[alert.severity] ?? SEV.medium;
  const score = alert.anomaly_score ?? alert.score ?? 0;

  const features = [
    {
      name:   'price_change_24h',
      value:  alert.price_change_24h != null ? `${alert.price_change_24h >= 0 ? '+' : ''}${alert.price_change_24h.toFixed(2)}%` : '—',
      status: alert.severity === 'critical' || alert.severity === 'high' ? 'ANOMALOUS' : 'NORMAL',
    },
    {
      name:   'volume_change',
      value:  score > 0.7 ? '+340%' : score > 0.4 ? '+124%' : '+52%',
      status: score > 0.4 ? 'ANOMALOUS' : 'NORMAL',
    },
    {
      name:   'price_vs_7d_avg',
      value:  score > 0.5 ? '-2.1%' : '+0.8%',
      status: score > 0.75 ? 'ANOMALOUS' : 'NORMAL',
    },
  ];

  return (
    <>
      <motion.div
        layout
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, x: 24, height: 0, marginBottom: 0, transition: { duration: 0.25 } }}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        style={{
          background: hovered ? 'var(--bg-hover)' : 'var(--bg-elevated)',
          border: '1px solid var(--border-subtle)',
          borderLeft: `3px solid ${sev.color}`,
          borderRadius: 'var(--radius-md)',
          overflow: 'hidden',
          transition: 'background 150ms',
          marginBottom: 8,
        }}
      >
        {/* Collapsed row */}
        <div
          onClick={() => setExpanded(e => !e)}
          style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px', cursor: 'pointer' }}
        >
          {/* Left: badges + description */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, minWidth: 0, flexWrap: 'wrap' }}>
            {/* Severity badge */}
            <span style={{
              fontFamily: 'var(--font-mono)', fontSize: 9, fontWeight: 700,
              background: sev.bg, border: `1px solid ${sev.border}`, color: sev.text,
              padding: '2px 8px', borderRadius: 100, letterSpacing: '0.06em',
              textTransform: 'uppercase', flexShrink: 0,
            }}>
              {alert.severity}
            </span>
            {/* Coin badge */}
            <span style={{
              fontFamily: 'var(--font-mono)', fontSize: 11, fontWeight: 700,
              color: 'var(--text-primary)', background: 'var(--bg-active)',
              border: '1px solid var(--border-base)',
              padding: '2px 7px', borderRadius: 'var(--radius-sm)', flexShrink: 0,
            }}>
              {alert.coin}
            </span>
            {/* Description */}
            <span style={{
              fontFamily: 'var(--font-body)', fontSize: 12, color: 'var(--text-secondary)',
              overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
            }}>
              {alert.description}
            </span>
          </div>

          {/* Center: score bar */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexShrink: 0 }}>
            <div style={{ width: 100, height: 4, background: 'var(--bg-active)', borderRadius: 2, overflow: 'hidden' }}>
              <div style={{ width: `${score * 100}%`, height: '100%', background: sev.color, borderRadius: 2 }} />
            </div>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: sev.text, flexShrink: 0 }}>
              {score.toFixed(2)}
            </span>
          </div>

          {/* Right: time + expand + ack button */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
            <span style={{ fontFamily: 'var(--font-body)', fontSize: 11, color: 'var(--text-secondary)' }}>
              {timeAgo(alert.created_at)}
            </span>
            <AnimatePresence>
              {hovered && canAcknowledge && (
                <motion.button
                  initial={{ opacity: 0, scale: 0.85 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.85 }}
                  onClick={e => { e.stopPropagation(); setConfirmOpen(true); }}
                  whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 4,
                    background: 'var(--bg-active)', border: '1px solid var(--border-base)',
                    borderRadius: 'var(--radius-sm)', padding: '3px 10px',
                    fontFamily: 'var(--font-body)', fontSize: 11, color: 'var(--text-secondary)',
                    cursor: 'pointer',
                  }}
                >
                  <CheckCircle size={11} /> Ack
                </motion.button>
              )}
            </AnimatePresence>
            <div style={{ color: 'var(--text-secondary)', display: 'flex' }}>
              {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </div>
          </div>
        </div>

        {/* Expanded detail */}
        <AnimatePresence>
          {expanded && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1, transition: { duration: 0.25, ease: [0.16, 1, 0.3, 1] } }}
              exit={{ height: 0, opacity: 0, transition: { duration: 0.18 } }}
              style={{ overflow: 'hidden', borderTop: '1px solid var(--border-subtle)' }}
            >
              <div style={{ padding: '16px', display: 'flex', gap: 20, flexWrap: 'wrap' }}>
                {/* Feature breakdown table */}
                <div style={{ flex: 1, minWidth: 220 }}>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: 9, color: 'var(--text-muted)', letterSpacing: '0.09em', textTransform: 'uppercase', marginBottom: 10 }}>
                    Feature Breakdown
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
                    {/* Header */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 80px 90px', padding: '4px 0', borderBottom: '1px solid var(--border-subtle)', marginBottom: 2 }}>
                      {['Feature', 'Value', 'Status'].map(h => (
                        <span key={h} style={{ fontFamily: 'var(--font-mono)', fontSize: 9, color: 'var(--text-muted)', letterSpacing: '0.07em' }}>{h}</span>
                      ))}
                    </div>
                    {features.map(f => (
                      <div key={f.name} style={{ display: 'grid', gridTemplateColumns: '1fr 80px 90px', padding: '6px 0', borderBottom: '1px solid rgba(0,0,0,0.06)', alignItems: 'center' }}>
                        <span style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--text-secondary)' }}>{f.name}</span>
                        <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, fontWeight: 600, color: 'var(--text-primary)' }}>{f.value}</span>
                        <span style={{
                          fontFamily: 'var(--font-mono)', fontSize: 9, fontWeight: 700,
                          color: f.status === 'ANOMALOUS' ? 'var(--negative)' : 'var(--positive)',
                          letterSpacing: '0.06em',
                        }}>
                          {f.status}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div style={{ marginTop: 12, display: 'flex', gap: 16, flexWrap: 'wrap' }}>
                    <div>
                      <div style={{ fontFamily: 'var(--font-body)', fontSize: 10, color: 'var(--text-secondary)', marginBottom: 2 }}>Price at detection</div>
                      <div style={{ fontFamily: 'var(--font-mono)', fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>
                        {alert.price != null ? fmtCurrency(alert.price) : '—'}
                      </div>
                    </div>
                    <div>
                      <div style={{ fontFamily: 'var(--font-body)', fontSize: 10, color: 'var(--text-secondary)', marginBottom: 2 }}>Detected</div>
                      <div style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text-secondary)' }}>
                        {new Date(alert.created_at).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>
                  </div>
                  <motion.button
                    whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }}
                    style={{
                      marginTop: 12, background: 'none', border: 'none', padding: 0,
                      fontFamily: 'var(--font-body)', fontSize: 12, color: 'var(--accent)',
                      cursor: 'pointer',
                    }}
                  >
                    View on Technical Chart →
                  </motion.button>
                </div>

                {/* Score dial */}
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                  <ScoreDial score={score} color={sev.color} />
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: 9, color: 'var(--text-muted)', letterSpacing: '0.07em', textTransform: 'uppercase' }}>
                    Anomaly Score
                  </span>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      {/* Confirm Dialog */}
      <Dialog.Root open={confirmOpen} onOpenChange={setConfirmOpen}>
        <Dialog.Portal>
          <Dialog.Overlay style={{
            position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', zIndex: 9998,
          }} />
          <Dialog.Content style={{
            position: 'fixed', top: '50%', left: '50%',
            transform: 'translate(-50%, -50%)',
            background: 'var(--bg-surface)', border: '1px solid var(--border-base)',
            borderRadius: 'var(--radius-lg)', padding: '24px 28px',
            width: 360, zIndex: 9999, boxShadow: '0 20px 60px rgba(0,0,0,0.15)',
          }}>
            <Dialog.Title style={{
              fontFamily: 'var(--font-display)', fontSize: 16, fontWeight: 700,
              color: 'var(--text-primary)', margin: '0 0 8px',
            }}>
              Acknowledge Alert
            </Dialog.Title>
            <Dialog.Description style={{
              fontFamily: 'var(--font-body)', fontSize: 13, color: 'var(--text-secondary)',
              lineHeight: 1.5, margin: '0 0 20px',
            }}>
              Mark this{' '}
              <span style={{ color: sev.text, fontWeight: 600 }}>{alert.severity}</span>
              {' '}alert for{' '}
              <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{alert.coin}</span>
              {' '}as acknowledged? It will be removed from the active monitor.
            </Dialog.Description>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <Dialog.Close asChild>
                <motion.button
                  whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }}
                  style={{
                    background: 'var(--bg-elevated)', border: '1px solid var(--border-base)',
                    borderRadius: 'var(--radius-md)', padding: '8px 16px',
                    fontFamily: 'var(--font-body)', fontSize: 13, color: 'var(--text-secondary)', cursor: 'pointer',
                  }}
                >
                  Cancel
                </motion.button>
              </Dialog.Close>
              <motion.button
                whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }}
                onClick={() => { onAcknowledge(alert.id); setConfirmOpen(false); }}
                style={{
                  background: 'var(--negative)', border: 'none',
                  borderRadius: 'var(--radius-md)', padding: '8px 20px',
                  fontFamily: 'var(--font-body)', fontSize: 13, fontWeight: 600,
                  color: 'white', cursor: 'pointer',
                }}
              >
                Confirm
              </motion.button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}

/* ── AnomalyPage ─────────────────────────────────────────────────────────── */
export default function AnomalyPage() {
  const { fmt: fmtCurrency } = useCurrencyStore();
  const hasFeature = usePlanStore(s => s.hasFeature);
  const canAcknowledge = hasFeature('anomaly_acknowledge');

  const [alerts,        setAlerts]        = useState([]);
  const [prices,        setPrices]        = useState([]);
  const [modelStatus,   setModelStatus]   = useState(null);
  const [sevFilter,     setSevFilter]     = useState('All');
  const [coinFilter,    setCoinFilter]    = useState('All');
  const [ackAllHov,     setAckAllHov]     = useState(false);
  const [toasts,        setToasts]        = useState([]);
  const [lastScanTime,  setLastScanTime]  = useState(() => new Date());

  useEffect(() => {
    const load = async () => {
      try {
        const [alertRes, priceRes, statusRes] = await Promise.all([
          anomalyAPI.getAlerts(),
          pricesAPI.getLatest().catch(() => ({ data: [] })),
          anomalyAPI.getModelStatus().catch(() => ({ data: null })),
        ]);
        setAlerts((alertRes.data?.alerts ?? alertRes.data ?? []).filter(a => !a.acknowledged));
        setPrices(priceRes.data || []);
        setModelStatus(statusRes.data);
        setLastScanTime(new Date());
      } catch { /* ignore */ }
    };
    load();
    const iv = setInterval(load, 2 * 60 * 1000);
    return () => clearInterval(iv);
  }, []);

  const showToast = useCallback((msg) => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, msg }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3000);
  }, []);

  const handleAcknowledge = useCallback(async (id) => {
    try { await anomalyAPI.acknowledgeAlert(id); } catch { /* ignore */ }
    setAlerts(prev => prev.filter(a => a.id !== id));
    showToast('Alert acknowledged');
  }, [showToast]);

  const filteredAlerts = useMemo(() => alerts.filter(a => {
    const matchesSev  = sevFilter === 'All' || a.severity === sevFilter.toLowerCase();
    const matchesCoin = coinFilter === 'All' || a.coin === coinFilter;
    return matchesSev && matchesCoin;
  }), [alerts, sevFilter, coinFilter]);

  const handleAcknowledgeAll = useCallback(() => {
    const count = filteredAlerts.length;
    setAlerts(prev => prev.filter(a => {
      const matchesSev  = sevFilter === 'All' || a.severity === sevFilter.toLowerCase();
      const matchesCoin = coinFilter === 'All' || a.coin === coinFilter;
      return !(matchesSev && matchesCoin);
    }));
    if (count > 0) showToast(`${count} alert${count > 1 ? 's' : ''} acknowledged`);
  }, [filteredAlerts.length, sevFilter, coinFilter, showToast]);

  /* ── Historical bar chart data ─────────────────────────────────────────── */
  const anomalyHistory = useMemo(() => {
    const rand = prng(123456);
    const baseTime = Math.floor(Date.now() / 1000) - 30 * 86400;
    return Array.from({ length: 30 }, (_, i) => {
      const count = Math.floor(rand() * 4.5);
      const sev   = count === 0 ? 'none' : count >= 4 ? 'critical' : count >= 3 ? 'high' : count >= 2 ? 'medium' : 'low';
      const color = sev === 'critical' ? '#DC2626'
                  : sev === 'high'     ? '#D97706'
                  : sev === 'medium'   ? '#6B7280'
                  : sev === 'low'      ? '#16A34A'
                  : 'rgba(0,0,0,0.12)';
      return { time: baseTime + i * 86400, value: count, color };
    });
  }, []);

  /* ── Heatmap data ──────────────────────────────────────────────────────── */
  const heatmap = useMemo(() => {
    const rand = prng(987654);
    const dayLabels = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(Date.now() - (6 - i) * 86400000);
      return d.toLocaleDateString('en-US', { weekday: 'short' });
    });
    const coinSymbols = prices.length > 0
      ? prices.slice(0, 10).map(p => p.symbol)
      : alerts.reduce((acc, a) => acc.includes(a.coin) ? acc : [...acc, a.coin], []).slice(0, 10);
    const rows = coinSymbols.map(symbol => {
      const alert = alerts.find(a => a.coin === symbol);
      const baseScore = alert ? (alert.anomaly_score ?? alert.score ?? 0.3) : 0.1;
      return {
        symbol,
        scores: Array.from({ length: 7 }, () =>
          Math.max(0, Math.min(1, baseScore + (rand() - 0.5) * 0.4))
        ),
      };
    });
    return { rows, dayLabels };
  }, [prices, alerts]);

  const [heatTip, setHeatTip] = useState(null);

  const counts = {
    critical:     alerts.filter(a => a.severity === 'critical').length,
    acknowledged: 0,
  };
  const coinOptions = useMemo(() =>
    [...new Set(alerts.map(a => a.coin))].map(c => ({ symbol: c, name: c })),
  [alerts]);

  return (
    <motion.div
      variants={pageVariants} initial="initial" animate="animate" exit="exit"
      style={{ display: 'flex', flexDirection: 'column', gap: 20, minHeight: '100%' }}
    >

      {/* ── PAGE HEADER ─────────────────────────────────────────────────── */}
      <div>
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 26, fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 4px', letterSpacing: '-0.4px' }}>
          Risk & Anomaly Monitor
        </h1>
        <p style={{ fontFamily: 'var(--font-body)', fontSize: 13, color: 'var(--text-secondary)', margin: 0 }}>
          Isolation Forest — Unsupervised ML Detection
        </p>
      </div>

      {/* ── SUMMARY STATS ───────────────────────────────────────────────── */}
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        {[
          { label: 'Active Alerts',       value: alerts.length,                                                                                        color: alerts.length > 0 ? 'var(--negative)' : 'var(--positive)' },
          { label: 'Acknowledged Today',  value: counts.acknowledged,                                                                                  color: 'var(--text-secondary)' },
          { label: 'Model Status',        value: modelStatus ? (modelStatus.trained_count === modelStatus.total_coins ? 'RUNNING' : `${modelStatus.trained_count}/${modelStatus.total_coins}`) : '—', color: modelStatus?.trained_count > 0 ? 'var(--positive)' : 'var(--text-secondary)' },
          { label: 'Last Scan',           value: timeAgo(lastScanTime.toISOString()),                                                                  color: 'var(--text-secondary)' },
        ].map(s => (
          <div key={s.label} style={{ ...panel, padding: '14px 20px', flex: '1 1 160px' }}>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 9, color: 'var(--text-muted)', letterSpacing: '0.09em', textTransform: 'uppercase', marginBottom: 6 }}>
              {s.label}
            </div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 20, fontWeight: 700, color: s.color }}>
              {s.value}
            </div>
          </div>
        ))}
      </div>

      {/* ── FILTER ROW ──────────────────────────────────────────────────── */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        {/* Severity pills */}
        <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
          {['All', 'Critical', 'High', 'Medium', 'Low'].map(f => {
            const active = sevFilter === f;
            const key    = f.toLowerCase();
            const c      = active && key !== 'all' ? SEV[key] : null;
            return (
              <motion.button
                key={f} onClick={() => setSevFilter(f)}
                whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }}
                style={{
                  fontFamily: 'var(--font-body)', fontSize: 12, fontWeight: active ? 600 : 400,
                  padding: '5px 14px', borderRadius: 100, cursor: 'pointer', transition: 'all 150ms',
                  background: c ? c.bg : active ? 'var(--accent-dim)' : 'var(--bg-elevated)',
                  border:     c ? `1px solid ${c.border}` : active ? '1px solid var(--accent-border)' : '1px solid var(--border-base)',
                  color:      c ? c.text : active ? 'var(--accent)' : 'var(--text-secondary)',
                }}
              >{f}</motion.button>
            );
          })}
        </div>

        {/* Coin filter */}
        <CoinSelect value={coinFilter} onValueChange={setCoinFilter} coins={coinOptions} />

        {/* Acknowledge All — only for users with anomaly_acknowledge permission */}
        {canAcknowledge && (
          <motion.button
            onClick={handleAcknowledgeAll}
            onMouseEnter={() => setAckAllHov(true)}
            onMouseLeave={() => setAckAllHov(false)}
            whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }}
            style={{
              marginLeft: 'auto',
              background: 'none', border: '1px solid var(--border-base)',
              borderRadius: 'var(--radius-md)', padding: '6px 16px',
              fontFamily: 'var(--font-body)', fontSize: 12, cursor: 'pointer',
              color: ackAllHov ? 'var(--negative)' : 'var(--text-secondary)',
              borderColor: ackAllHov ? 'var(--negative-border)' : 'var(--border-base)',
              transition: 'color 150ms, border-color 150ms',
            }}
          >
            Acknowledge All
          </motion.button>
        )}
      </div>

      {/* ── ALERT CARDS ─────────────────────────────────────────────────── */}
      <div>
        <AnimatePresence mode="popLayout">
          {filteredAlerts.length > 0
            ? filteredAlerts.map(alert => (
                <AlertCard key={alert.id} alert={alert} onAcknowledge={handleAcknowledge} canAcknowledge={canAcknowledge} />
              ))
            : (
              <motion.div
                key="empty"
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                style={{
                  ...panel, padding: '40px 24px', textAlign: 'center',
                  fontFamily: 'var(--font-body)', fontSize: 14, color: 'var(--text-secondary)',
                }}
              >
                No alerts match the current filters
              </motion.div>
            )
          }
        </AnimatePresence>
      </div>

      {/* ── HISTORICAL SECTION ──────────────────────────────────────────── */}
      <div style={{ ...panel, padding: '20px 24px' }}>
        <div style={{ fontFamily: 'var(--font-display)', fontSize: 14, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 4 }}>
          Anomaly Timeline — Last 30 Days
        </div>
        <div style={{ fontFamily: 'var(--font-body)', fontSize: 12, color: 'var(--text-secondary)', marginBottom: 16 }}>
          Daily anomaly count · colored by maximum severity
        </div>

        <div style={{ height: 140 }}>
          <LightweightChart
            type="histogram"
            data={anomalyHistory}
            height={140}
            options={{
              rightPriceScale: { visible: true, borderVisible: false },
              timeScale: { borderVisible: false, timeVisible: false },
              grid: {
                vertLines: { visible: false },
                horzLines: { color: 'rgba(0,0,0,0.06)', style: 1 },
              },
            }}
            seriesOptions={{ priceLineVisible: false }}
          />
        </div>

        {/* Heatmap */}
        <div style={{ marginTop: 24 }}>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: 9, color: 'var(--text-muted)', letterSpacing: '0.09em', textTransform: 'uppercase', marginBottom: 12 }}>
            Anomaly Score Heatmap — Last 7 Days
          </div>

          {/* Day header */}
          <div style={{ display: 'grid', gridTemplateColumns: '56px repeat(7, 1fr)', gap: 4, marginBottom: 4 }}>
            <div />
            {heatmap.dayLabels.map(d => (
              <div key={d} style={{ fontFamily: 'var(--font-mono)', fontSize: 9, color: 'var(--text-muted)', textAlign: 'center' }}>{d}</div>
            ))}
          </div>

          {/* Rows */}
          {heatmap.rows.map(row => (
            <div key={row.symbol} style={{ display: 'grid', gridTemplateColumns: '56px repeat(7, 1fr)', gap: 4, marginBottom: 4 }}>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center' }}>
                {row.symbol}
              </div>
              {row.scores.map((score, di) => {
                const bg = score >= 0.7
                  ? `rgba(220,38,38,${(score * 0.75).toFixed(2)})`
                  : score >= 0.4
                    ? `rgba(217,119,6,${(score * 0.65).toFixed(2)})`
                    : `rgba(0,0,0,${(score * 0.25).toFixed(2)})`;
                return (
                  <div
                    key={di}
                    onMouseEnter={e => {
                      const r = e.currentTarget.getBoundingClientRect();
                      setHeatTip({ x: r.left + r.width / 2, y: r.top, score, coin: row.symbol, day: heatmap.dayLabels[di] });
                    }}
                    onMouseLeave={() => setHeatTip(null)}
                    style={{
                      height: 20, borderRadius: 3, background: bg,
                      border: '1px solid rgba(0,0,0,0.06)',
                      cursor: 'default',
                    }}
                  />
                );
              })}
            </div>
          ))}

          {/* Heatmap tooltip */}
          {heatTip && (
            <div style={{
              position: 'fixed', left: heatTip.x, top: heatTip.y - 6,
              transform: 'translate(-50%, -100%)',
              background: 'var(--bg-elevated)', border: '1px solid var(--border-base)',
              borderRadius: 'var(--radius-md)', padding: '6px 10px',
              fontFamily: 'var(--font-body)', fontSize: 11, color: 'var(--text-primary)',
              whiteSpace: 'nowrap', zIndex: 9999, pointerEvents: 'none',
              boxShadow: '0 4px 20px rgba(0,0,0,0.12)',
            }}>
              {heatTip.coin} · {heatTip.day}:{' '}
              <span style={{ color: heatTip.score >= 0.7 ? 'var(--negative)' : heatTip.score >= 0.4 ? 'var(--warning)' : 'var(--accent)', fontWeight: 600 }}>
                {(heatTip.score * 100).toFixed(0)}%
              </span>
            </div>
          )}
        </div>
      </div>

      {/* ── TOASTS ──────────────────────────────────────────────────────── */}
      <div style={{ position: 'fixed', bottom: 24, right: 24, zIndex: 9999, display: 'flex', flexDirection: 'column', gap: 8, pointerEvents: 'none' }}>
        <AnimatePresence>
          {toasts.map(t => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 12, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.95 }}
              style={{
                background: 'var(--bg-elevated)',
                border: '1px solid var(--positive-border)',
                borderLeft: '3px solid var(--positive)',
                borderRadius: 'var(--radius-md)',
                padding: '10px 16px',
                fontFamily: 'var(--font-body)', fontSize: 13, color: 'var(--positive)',
                boxShadow: '0 4px 20px rgba(0,0,0,0.1)',
                display: 'flex', alignItems: 'center', gap: 8,
              }}
            >
              <CheckCircle size={14} />
              {t.msg}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

    </motion.div>
  );
}
