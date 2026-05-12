import { useState, useMemo, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import * as Select from '@radix-ui/react-select';
import {
  ComposedChart, BarChart, LineChart, Bar, Line, Area, XAxis, YAxis,
  CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine, Cell,
  ReferenceDot,
} from 'recharts';
import {
  ChevronDown, ChevronUp, ChevronRight, Download, RotateCcw,
  Code, Play, AlertCircle, CheckCircle2, Settings,
} from 'lucide-react';
import { mockPrices } from '../lib/mockData';
import { pageVariants, expandDown } from '../lib/animations';

/* ── Shared styles ───────────────────────────────────────────────────────── */
const panel = {
  background: 'var(--bg-surface)',
  border: '1px solid var(--border-subtle)',
  borderRadius: 'var(--radius-lg)',
};

/* ── PRNG ────────────────────────────────────────────────────────────────── */
function prng(seed) {
  let s = seed;
  return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
}

/* ── Mock OHLCV Generator ────────────────────────────────────────────────── */
function generateOHLCV(coin, timeframe) {
  const coinData = mockPrices.find(c => c.symbol === coin) || mockPrices[0];
  const basePrice = coinData.price;
  const rand = prng(coin.charCodeAt(0) * 97 + timeframe.charCodeAt(0) * 31);

  const msMap = { '1H': 3600000, '4H': 14400000, '1D': 86400000, '1W': 604800000, '1M': 2592000000 };
  const ms = msMap[timeframe] || 86400000;
  const candles = 60;
  const now = Date.now();

  const data = [];
  let price = basePrice * (0.9 + rand() * 0.08);

  for (let i = candles; i >= 0; i--) {
    const open = price;
    const move = (rand() - 0.47) * 0.03;
    const close = open * (1 + move);
    const high = Math.max(open, close) * (1 + rand() * 0.012);
    const low = Math.min(open, close) * (1 - rand() * 0.012);
    const volume = basePrice * 1000 * (0.5 + rand() * 2);
    const ts = new Date(now - i * ms);
    const isBull = close >= open;

    data.push({ ts, open, high, low, close, volume, isBull, index: candles - i });
    price = close;
  }

  return data;
}

/* ── Indicator Calculations ──────────────────────────────────────────────── */
function calcSMA(prices, period) {
  return prices.map((_, i) =>
    i < period - 1 ? null : prices.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0) / period
  );
}

function calcEMA(prices, period) {
  const k = 2 / (period + 1);
  const ema = [null];
  let prev = prices.slice(0, period).reduce((a, b) => a + b, 0) / period;
  for (let i = 1; i < prices.length; i++) {
    if (i < period - 1) { ema.push(null); continue; }
    if (i === period - 1) { ema.push(prev); continue; }
    prev = prices[i] * k + prev * (1 - k);
    ema.push(prev);
  }
  return ema;
}

function calcBB(prices, period = 20, stdDev = 2) {
  const sma = calcSMA(prices, period);
  return prices.map((_, i) => {
    if (i < period - 1) return { upper: null, middle: null, lower: null };
    const slice = prices.slice(i - period + 1, i + 1);
    const mean = sma[i];
    const std = Math.sqrt(slice.reduce((a, v) => a + (v - mean) ** 2, 0) / period);
    return { upper: mean + stdDev * std, middle: mean, lower: mean - stdDev * std };
  });
}

function calcRSI(prices, period = 14) {
  const rsi = Array(period).fill(null);
  let avgGain = 0, avgLoss = 0;
  for (let i = 1; i <= period; i++) {
    const diff = prices[i] - prices[i - 1];
    avgGain += diff > 0 ? diff : 0;
    avgLoss += diff < 0 ? -diff : 0;
  }
  avgGain /= period;
  avgLoss /= period;
  rsi.push(100 - 100 / (1 + avgGain / (avgLoss || 0.0001)));
  for (let i = period + 1; i < prices.length; i++) {
    const diff = prices[i] - prices[i - 1];
    avgGain = (avgGain * (period - 1) + (diff > 0 ? diff : 0)) / period;
    avgLoss = (avgLoss * (period - 1) + (diff < 0 ? -diff : 0)) / period;
    rsi.push(100 - 100 / (1 + avgGain / (avgLoss || 0.0001)));
  }
  return rsi;
}

function calcMACD(prices, fast = 12, slow = 26, signal = 9) {
  const emaFast = calcEMA(prices, fast);
  const emaSlow = calcEMA(prices, slow);
  const macdLine = prices.map((_, i) =>
    emaFast[i] != null && emaSlow[i] != null ? emaFast[i] - emaSlow[i] : null
  );
  const validMacd = macdLine.filter(v => v != null);
  const signalArr = calcEMA(validMacd, signal);
  let sigIdx = 0;
  const signalLine = macdLine.map(v => v == null ? null : signalArr[sigIdx++] ?? null);
  const histogram = macdLine.map((v, i) =>
    v != null && signalLine[i] != null ? v - signalLine[i] : null
  );
  return { macdLine, signalLine, histogram };
}

function calcVWAP(candles) {
  let cumPV = 0, cumV = 0;
  return candles.map(c => {
    const typical = (c.high + c.low + c.close) / 3;
    cumPV += typical * c.volume;
    cumV += c.volume;
    return cumV > 0 ? cumPV / cumV : null;
  });
}

/* ── Candlestick Bar ─────────────────────────────────────────────────────── */
function CandlestickBar({ x, y, width, height, payload }) {
  if (!payload) return null;
  const { open, high, low, close, isBull } = payload;
  const color = isBull ? '#22C55E' : '#EF4444';
  const chartTop = y;
  const barH = Math.abs(height);
  if (!barH) return null;

  const allVals = [open, high, low, close].filter(Boolean);
  const minV = Math.min(...allVals);
  const maxV = Math.max(...allVals);
  const range = maxV - minV || 1;

  const toPixel = (v) => chartTop + (1 - (v - minV) / range) * barH;

  const bodyTop = toPixel(Math.max(open, close));
  const bodyBot = toPixel(Math.min(open, close));
  const bodyHeight = Math.max(bodyBot - bodyTop, 1);
  const midX = (x || 0) + (width || 8) / 2;
  const wickTop = toPixel(high);
  const wickBot = toPixel(low);

  return (
    <g>
      <line x1={midX} y1={wickTop} x2={midX} y2={bodyTop} stroke={color} strokeWidth={1} />
      <rect x={(x || 0) + 1} y={bodyTop} width={Math.max((width || 8) - 2, 2)} height={bodyHeight} fill={color} />
      <line x1={midX} y1={bodyBot} x2={midX} y2={wickBot} stroke={color} strokeWidth={1} />
    </g>
  );
}

/* ── Custom OHLCV Tooltip ────────────────────────────────────────────────── */
function OHLCVTooltip({ active, payload, label, activeIndicators }) {
  if (!active || !payload?.length) return null;
  const d = payload[0]?.payload;
  if (!d) return null;
  const fmt = (v) => {
    if (!v) return '—';
    if (v >= 1000) return `$${v.toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
    if (v >= 1) return `$${v.toFixed(2)}`;
    return `$${v.toFixed(4)}`;
  };
  return (
    <div style={{
      background: 'var(--bg-elevated)', border: '1px solid var(--border-base)',
      borderRadius: 'var(--radius-md)', padding: '10px 14px',
      fontFamily: 'var(--font-mono)', fontSize: 11, minWidth: 180,
      boxShadow: '0 8px 24px rgba(0,0,0,0.1)',
    }}>
      <div style={{ color: 'var(--text-muted)', marginBottom: 6, fontSize: 10 }}>
        {d.ts?.toLocaleDateString?.('en-US', { month: 'short', day: 'numeric' }) ?? label}
      </div>
      {[
        ['O', d.open], ['H', d.high], ['L', d.low], ['C', d.close],
      ].map(([k, v]) => (
        <div key={k} style={{ display: 'flex', justifyContent: 'space-between', gap: 16, marginBottom: 2 }}>
          <span style={{ color: 'var(--text-muted)' }}>{k}</span>
          <span style={{ color: k === 'C' ? (d.isBull ? '#22C55E' : '#EF4444') : 'var(--text-primary)', fontWeight: k === 'C' ? 700 : 400 }}>
            {fmt(v)}
          </span>
        </div>
      ))}
      <div style={{ marginTop: 6, paddingTop: 6, borderTop: '1px solid var(--border-subtle)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16 }}>
          <span style={{ color: 'var(--text-muted)' }}>Vol</span>
          <span style={{ color: 'var(--text-secondary)' }}>{(d.volume / 1e6).toFixed(1)}M</span>
        </div>
        {activeIndicators.includes('SMA') && d.sma != null && (
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16 }}>
            <span style={{ color: 'var(--text-muted)' }}>SMA</span>
            <span style={{ color: 'var(--accent)' }}>{fmt(d.sma)}</span>
          </div>
        )}
        {activeIndicators.includes('EMA') && d.ema != null && (
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16 }}>
            <span style={{ color: 'var(--text-muted)' }}>EMA</span>
            <span style={{ color: 'rgba(251,146,60,0.9)' }}>{fmt(d.ema)}</span>
          </div>
        )}
        {activeIndicators.includes('VWAP') && d.vwap != null && (
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16 }}>
            <span style={{ color: 'var(--text-muted)' }}>VWAP</span>
            <span style={{ color: 'rgba(255,255,255,0.5)' }}>{fmt(d.vwap)}</span>
          </div>
        )}
      </div>
    </div>
  );
}

/* ── Sub-chart Panel ─────────────────────────────────────────────────────── */
function SubChartPanel({ title, defaultOpen = true, children }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div style={{ ...panel, overflow: 'hidden' }}>
      <button onClick={() => setOpen(v => !v)} style={{
        width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '10px 16px', background: 'none', border: 'none', cursor: 'pointer',
      }}>
        <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>
          {title}
        </span>
        {open ? <ChevronUp size={13} style={{ color: 'var(--text-muted)' }} />
               : <ChevronRight size={13} style={{ color: 'var(--text-muted)' }} />}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div variants={expandDown} initial="initial" animate="animate" exit="exit">
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ── Starter Python Code ─────────────────────────────────────────────────── */
const STARTER_CODE = `# Custom indicator
# 'prices' is available as a list of close prices
# 'dates' is the corresponding date list
# Return a list of values to plot on chart

def calculate(prices, dates):
    # Example: 20-period SMA
    period = 20
    sma = []
    for i in range(len(prices)):
        if i < period:
            sma.append(None)
        else:
            sma.append(sum(prices[i-period:i]) / period)
    return sma`;

/* ── Simulate Python execution in JS ─────────────────────────────────────── */
function simulatePythonIndicator(code, prices) {
  try {
    const periodMatch = code.match(/period\s*=\s*(\d+)/);
    const period = periodMatch ? parseInt(periodMatch[1]) : 20;

    if (code.includes('sma') || code.includes('SMA')) {
      return {
        success: true,
        values: prices.map((_, i) =>
          i < period - 1 ? null : prices.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0) / period
        ),
        label: `SMA(${period})`,
      };
    }
    if (code.includes('ema') || code.includes('EMA')) {
      return { success: true, values: calcEMA(prices, period), label: `EMA(${period})` };
    }
    if (code.includes('rsi') || code.includes('RSI')) {
      return { success: true, values: calcRSI(prices, period), label: `RSI(${period})` };
    }
    if (code.includes('std') || code.includes('std_dev') || code.includes('rolling')) {
      const std = prices.map((_, i) => {
        if (i < period - 1) return null;
        const sl = prices.slice(i - period + 1, i + 1);
        const mean = sl.reduce((a, b) => a + b, 0) / period;
        return Math.sqrt(sl.reduce((a, v) => a + (v - mean) ** 2, 0) / period);
      });
      return { success: true, values: std, label: `StdDev(${period})` };
    }
    return { success: true, values: calcSMA(prices, period), label: `Custom(${period})` };
  } catch {
    return { success: false, error: 'Failed to execute indicator. Check your code.' };
  }
}

/* ── Settings Panel ──────────────────────────────────────────────────────── */
function IndicatorSettings({ settings, onUpdate }) {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-md)', overflow: 'hidden' }}>
      <button onClick={() => setOpen(v => !v)} style={{
        width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '10px 12px', background: 'var(--bg-elevated)', border: 'none', cursor: 'pointer',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <Settings size={12} style={{ color: 'var(--text-muted)' }} />
          <span style={{ fontSize: 12, color: 'var(--text-secondary)', fontFamily: 'var(--font-body)' }}>
            Indicator Settings
          </span>
        </div>
        {open ? <ChevronUp size={12} style={{ color: 'var(--text-muted)' }} />
               : <ChevronRight size={12} style={{ color: 'var(--text-muted)' }} />}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div variants={expandDown} initial="initial" animate="animate" exit="exit"
            style={{ padding: '12px', display: 'flex', flexDirection: 'column', gap: 8, background: 'var(--bg-surface)' }}>
            {[
              { key: 'smaPeriod', label: 'SMA Period' },
              { key: 'emaPeriod', label: 'EMA Period' },
              { key: 'rsiPeriod', label: 'RSI Period' },
            ].map(({ key, label }) => (
              <div key={key} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <label style={{ fontSize: 12, color: 'var(--text-secondary)', fontFamily: 'var(--font-body)' }}>
                  {label}
                </label>
                <input
                  type="number" min={2} max={200} value={settings[key]}
                  onChange={e => onUpdate(key, parseInt(e.target.value) || 2)}
                  style={{
                    width: 60, padding: '4px 8px', background: 'var(--bg-elevated)',
                    border: '1px solid var(--border-base)', borderRadius: 'var(--radius-sm)',
                    color: 'var(--text-primary)', fontFamily: 'var(--font-mono)', fontSize: 12,
                    textAlign: 'right', outline: 'none',
                  }}
                />
              </div>
            ))}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <label style={{ fontSize: 12, color: 'var(--text-secondary)', fontFamily: 'var(--font-body)' }}>BB Period / StdDev</label>
              <div style={{ display: 'flex', gap: 4 }}>
                <input type="number" min={2} max={200} value={settings.bbPeriod}
                  onChange={e => onUpdate('bbPeriod', parseInt(e.target.value) || 2)}
                  style={{
                    width: 50, padding: '4px 6px', background: 'var(--bg-elevated)',
                    border: '1px solid var(--border-base)', borderRadius: 'var(--radius-sm)',
                    color: 'var(--text-primary)', fontFamily: 'var(--font-mono)', fontSize: 12,
                    textAlign: 'right', outline: 'none',
                  }} />
                <input type="number" min={1} max={4} step={0.5} value={settings.bbStd}
                  onChange={e => onUpdate('bbStd', parseFloat(e.target.value) || 2)}
                  style={{
                    width: 40, padding: '4px 6px', background: 'var(--bg-elevated)',
                    border: '1px solid var(--border-base)', borderRadius: 'var(--radius-sm)',
                    color: 'var(--text-primary)', fontFamily: 'var(--font-mono)', fontSize: 12,
                    textAlign: 'right', outline: 'none',
                  }} />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ── Main Page ───────────────────────────────────────────────────────────── */
export default function TechnicalPage() {
  const [coin, setCoin] = useState('BTC');
  const [timeframe, setTimeframe] = useState('1D');
  const [activeIndicators, setActiveIndicators] = useState(['SMA', 'Volume']);
  const [code, setCode] = useState(STARTER_CODE);
  const [customResult, setCustomResult] = useState(null);
  const [runStatus, setRunStatus] = useState(null);
  const [indicatorSettings, setIndicatorSettings] = useState({
    smaPeriod: 20, emaPeriod: 12, rsiPeriod: 14, bbPeriod: 20, bbStd: 2,
  });
  const chartRef = useRef(null);

  const candles = useMemo(() => generateOHLCV(coin, timeframe), [coin, timeframe]);
  const prices = useMemo(() => candles.map(c => c.close), [candles]);

  const indicators = useMemo(() => ({
    sma: calcSMA(prices, indicatorSettings.smaPeriod),
    ema: calcEMA(prices, indicatorSettings.emaPeriod),
    bb: calcBB(prices, indicatorSettings.bbPeriod, indicatorSettings.bbStd),
    rsi: calcRSI(prices, indicatorSettings.rsiPeriod),
    macd: calcMACD(prices),
    vwap: calcVWAP(candles),
  }), [prices, candles, indicatorSettings]);

  const chartData = useMemo(() => candles.map((c, i) => ({
    ...c,
    sma: indicators.sma[i],
    ema: indicators.ema[i],
    bbUpper: indicators.bb[i]?.upper,
    bbMiddle: indicators.bb[i]?.middle,
    bbLower: indicators.bb[i]?.lower,
    rsi: indicators.rsi[i],
    macd: indicators.macd.macdLine[i],
    macdSignal: indicators.macd.signalLine[i],
    macdHist: indicators.macd.histogram[i],
    vwap: indicators.vwap[i],
    custom: customResult?.values?.[i] ?? null,
    label: c.ts.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
  })), [candles, indicators, customResult]);

  const rand = prng(coin.charCodeAt(0) * 7 + timeframe.charCodeAt(0));
  const signalCandles = useMemo(() => {
    const r = prng(coin.charCodeAt(0) * 7 + timeframe.charCodeAt(0) * 13);
    return chartData.map((d, i) => ({
      ...d,
      anomalySignal: r() < 0.06,
      sentimentSignal: r() < 0.08 ? (r() > 0.5 ? 'positive' : 'negative') : null,
    }));
  }, [chartData, coin, timeframe]);

  const toggleIndicator = (ind) => {
    setActiveIndicators(prev =>
      prev.includes(ind) ? prev.filter(i => i !== ind) : [...prev, ind]
    );
  };

  const handleRun = () => {
    const result = simulatePythonIndicator(code, prices);
    setCustomResult(result.success ? result : null);
    setRunStatus(result);
    setTimeout(() => setRunStatus(null), 4000);
  };

  const handleReset = () => {
    setCustomResult(null);
    setRunStatus(null);
    setCode(STARTER_CODE);
  };

  const handleDownloadChart = () => {
    const svg = chartRef.current?.querySelector('svg');
    if (!svg) return;
    const data = new XMLSerializer().serializeToString(svg);
    const blob = new Blob([data], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${coin}_${timeframe}_chart.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const indicatorsList = ['SMA', 'EMA', 'BB', 'RSI', 'MACD', 'VWAP', 'Volume'];
  const timeframes = ['1H', '4H', '1D', '1W', '1M'];

  const priceRange = useMemo(() => {
    const vals = candles.flatMap(c => [c.high, c.low]);
    return { min: Math.min(...vals) * 0.998, max: Math.max(...vals) * 1.002 };
  }, [candles]);

  const formatPrice = (v) => {
    if (!v) return '';
    const coinData = mockPrices.find(c => c.symbol === coin);
    if (!coinData) return `$${Math.round(v).toLocaleString()}`;
    if (coinData.price < 1) return `$${v.toFixed(3)}`;
    if (coinData.price < 100) return `$${v.toFixed(1)}`;
    return `$${(v / 1000).toFixed(1)}k`;
  };

  const xTickInterval = Math.floor(chartData.length / 8);

  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      style={{ padding: '24px 28px', display: 'flex', flexDirection: 'column', gap: 16 }}
    >
      {/* Header */}
      <div>
        <h1 style={{
          fontSize: 22, fontWeight: 800, color: 'var(--text-primary)',
          fontFamily: 'var(--font-display)', margin: 0,
        }}>Technical Analysis</h1>
        <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: '4px 0 0', fontFamily: 'var(--font-mono)' }}>
          Advanced charting with AI signal overlay
        </p>
      </div>

      {/* Controls Row */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        {/* Coin Selector */}
        <Select.Root value={coin} onValueChange={setCoin}>
          <Select.Trigger style={{
            display: 'flex', alignItems: 'center', gap: 6,
            padding: '7px 12px', background: 'var(--bg-elevated)',
            border: '1px solid var(--border-base)', borderRadius: 'var(--radius-md)',
            cursor: 'pointer', outline: 'none',
            fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text-primary)', minWidth: 110,
          }}>
            <Select.Value />
            <Select.Icon><ChevronDown size={12} style={{ color: 'var(--text-secondary)' }} /></Select.Icon>
          </Select.Trigger>
          <Select.Portal>
            <Select.Content style={{
              background: 'var(--bg-surface)', border: '1px solid var(--border-base)',
              borderRadius: 'var(--radius-md)', boxShadow: '0 8px 32px rgba(0,0,0,0.12)',
              zIndex: 999, overflow: 'hidden',
            }}>
              <Select.Viewport style={{ padding: 4 }}>
                {mockPrices.map(c => (
                  <Select.Item key={c.symbol} value={c.symbol} style={{
                    padding: '7px 12px', fontFamily: "'DM Sans', sans-serif", fontSize: 13,
                    color: 'var(--text-primary)', borderRadius: 'var(--radius-md)', cursor: 'pointer', outline: 'none',
                  }}
                    onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-elevated)'}
                    onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                  >
                    <Select.ItemText>{c.symbol} — {c.name}</Select.ItemText>
                  </Select.Item>
                ))}
              </Select.Viewport>
            </Select.Content>
          </Select.Portal>
        </Select.Root>

        {/* Timeframe pills */}
        <div style={{ display: 'flex', gap: 2 }}>
          {timeframes.map(tf => {
            const active = timeframe === tf;
            return (
              <button key={tf} onClick={() => setTimeframe(tf)} style={{
                padding: '6px 11px', borderRadius: 'var(--radius-md)', border: 'none',
                background: active ? 'var(--accent)' : 'var(--bg-elevated)',
                color: active ? '#fff' : 'var(--text-secondary)',
                fontFamily: "'DM Sans', sans-serif", fontSize: 12, fontWeight: active ? 600 : 400,
                cursor: 'pointer', transition: 'all 0.15s',
              }}>{tf}</button>
            );
          })}
        </div>

        {/* Indicator toggles */}
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
          {indicatorsList.map(ind => {
            const active = activeIndicators.includes(ind);
            return (
              <button key={ind} onClick={() => toggleIndicator(ind)} style={{
                padding: '5px 10px', borderRadius: 'var(--radius-md)', cursor: 'pointer', transition: 'all 0.15s',
                border: `1px solid ${active ? 'var(--accent-border)' : 'var(--border-base)'}`,
                background: active ? 'var(--accent-dim)' : 'var(--bg-elevated)',
                color: active ? 'var(--accent)' : 'var(--text-secondary)',
                fontFamily: "'DM Sans', sans-serif", fontSize: 11, fontWeight: active ? 600 : 400,
              }}>{ind}</button>
            );
          })}
        </div>
      </div>

      {/* Main Layout: Chart + Right Panel */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 300px', gap: 16, alignItems: 'start' }}>
        {/* Left: Charts */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }} ref={chartRef}>
          {/* Main Candlestick Chart */}
          <div style={{ ...panel, padding: '12px 8px 4px' }}>
            <div style={{ padding: '0 12px 8px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', fontFamily: 'var(--font-body)' }}>
                {coin} / USD · {timeframe}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 11, fontFamily: 'var(--font-mono)' }}>
                {activeIndicators.includes('SMA') && (
                  <span style={{ color: 'var(--accent)' }}>SMA({indicatorSettings.smaPeriod})</span>
                )}
                {activeIndicators.includes('EMA') && (
                  <span style={{ color: 'rgba(251,146,60,0.9)' }}>EMA({indicatorSettings.emaPeriod})</span>
                )}
                {activeIndicators.includes('BB') && (
                  <span style={{ color: 'rgba(59,130,246,0.7)' }}>BB({indicatorSettings.bbPeriod})</span>
                )}
                {activeIndicators.includes('VWAP') && (
                  <span style={{ color: 'rgba(200,200,200,0.6)' }}>VWAP</span>
                )}
                {customResult?.success && (
                  <span style={{ color: 'rgba(168,85,247,0.9)' }}>{customResult.label}</span>
                )}
              </div>
            </div>

            <ResponsiveContainer width="100%" height={400} minWidth={0}>
              <ComposedChart data={signalCandles} margin={{ top: 10, right: 20, left: 10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="4 2" stroke="rgba(0,0,0,0.05)" vertical={false} />
                <XAxis
                  dataKey="label"
                  interval={xTickInterval}
                  tick={{ fontFamily: 'JetBrains Mono', fontSize: 10, fill: 'var(--text-secondary)' }}
                  axisLine={{ stroke: 'rgba(0,0,0,0.08)' }}
                  tickLine={false}
                />
                <YAxis
                  domain={[priceRange.min, priceRange.max]}
                  tickFormatter={formatPrice}
                  tick={{ fontFamily: 'JetBrains Mono', fontSize: 10, fill: 'var(--text-secondary)' }}
                  axisLine={false}
                  tickLine={false}
                  width={55}
                />
                <Tooltip
                  content={<OHLCVTooltip activeIndicators={activeIndicators} />}
                  cursor={{ stroke: 'rgba(0,0,0,0.1)', strokeWidth: 1 }}
                />

                {/* Candlestick bodies */}
                <Bar dataKey="close" shape={<CandlestickBar />} isAnimationActive={false}>
                  {signalCandles.map((_, i) => (
                    <Cell key={i} fill={signalCandles[i]?.isBull ? '#22C55E' : '#EF4444'} />
                  ))}
                </Bar>

                {/* BB Band */}
                {activeIndicators.includes('BB') && (
                  <>
                    <Area
                      dataKey="bbUpper" stroke="rgba(59,130,246,0.3)" strokeWidth={1}
                      fill="rgba(59,130,246,0.05)" fillOpacity={1}
                      dot={false} isAnimationActive={false}
                    />
                    <Area
                      dataKey="bbLower" stroke="rgba(59,130,246,0.3)" strokeWidth={1}
                      fill="rgba(59,130,246,0.05)" fillOpacity={1}
                      dot={false} isAnimationActive={false}
                    />
                    <Line
                      dataKey="bbMiddle" stroke="rgba(59,130,246,0.4)" strokeWidth={1}
                      dot={false} isAnimationActive={false}
                    />
                  </>
                )}

                {/* SMA */}
                {activeIndicators.includes('SMA') && (
                  <Line
                    dataKey="sma" stroke="var(--accent)" strokeWidth={1.5}
                    dot={false} isAnimationActive={false}
                  />
                )}

                {/* EMA */}
                {activeIndicators.includes('EMA') && (
                  <Line
                    dataKey="ema" stroke="rgba(251,146,60,0.8)" strokeWidth={1.5}
                    dot={false} isAnimationActive={false}
                  />
                )}

                {/* VWAP */}
                {activeIndicators.includes('VWAP') && (
                  <Line
                    dataKey="vwap" stroke="rgba(200,200,200,0.4)" strokeWidth={1.5}
                    strokeDasharray="5 3" dot={false} isAnimationActive={false}
                  />
                )}

                {/* Custom Indicator */}
                {customResult?.success && (
                  <Line
                    dataKey="custom" stroke="rgba(168,85,247,0.8)" strokeWidth={2}
                    dot={false} isAnimationActive={false}
                    name={customResult.label}
                  />
                )}
              </ComposedChart>
            </ResponsiveContainer>

            {/* Volume Bars */}
            {activeIndicators.includes('Volume') && (
              <ResponsiveContainer width="100%" height={70} minWidth={0}>
                <BarChart data={signalCandles} margin={{ top: 0, right: 20, left: 10, bottom: 0 }}>
                  <XAxis dataKey="label" hide />
                  <YAxis hide />
                  <Tooltip
                    formatter={(v) => [`${(v / 1e6).toFixed(2)}M`, 'Volume']}
                    contentStyle={{
                      background: 'var(--bg-elevated)', border: '1px solid var(--border-base)',
                      borderRadius: 'var(--radius-md)', fontFamily: 'JetBrains Mono', fontSize: 11,
                    }}
                  />
                  <Bar dataKey="volume" isAnimationActive={false}>
                    {signalCandles.map((d, i) => (
                      <Cell
                        key={i}
                        fill={d.isBull ? 'rgba(34,197,94,0.4)' : 'rgba(239,68,68,0.4)'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* RSI Sub-chart */}
          {activeIndicators.includes('RSI') && (
            <SubChartPanel title="RSI (14)">
              <div style={{ padding: '0 8px 8px' }}>
                <ResponsiveContainer width="100%" height={100} minWidth={0}>
                  <ComposedChart data={chartData} margin={{ top: 4, right: 20, left: 10, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="4 2" stroke="rgba(0,0,0,0.05)" vertical={false} />
                    <XAxis dataKey="label" interval={xTickInterval} hide />
                    <YAxis domain={[0, 100]} ticks={[30, 50, 70]}
                      tick={{ fontFamily: 'JetBrains Mono', fontSize: 9, fill: 'var(--text-muted)' }}
                      axisLine={false} tickLine={false} width={28} />
                    <Tooltip
                      formatter={(v) => [v?.toFixed(2), 'RSI']}
                      contentStyle={{
                        background: 'var(--bg-elevated)', border: '1px solid var(--border-base)',
                        borderRadius: 'var(--radius-md)', fontFamily: 'JetBrains Mono', fontSize: 11,
                      }}
                    />
                    <ReferenceLine y={70} stroke="rgba(239,68,68,0.5)" strokeDasharray="4 2" />
                    <ReferenceLine y={30} stroke="rgba(34,197,94,0.5)" strokeDasharray="4 2" />
                    <Area dataKey="rsi" stroke="var(--accent)" strokeWidth={1.5}
                      fill="rgba(10,10,10,0.04)" fillOpacity={1}
                      dot={false} isAnimationActive={false} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </SubChartPanel>
          )}

          {/* MACD Sub-chart */}
          {activeIndicators.includes('MACD') && (
            <SubChartPanel title="MACD (12, 26, 9)">
              <div style={{ padding: '0 8px 8px' }}>
                <ResponsiveContainer width="100%" height={120} minWidth={0}>
                  <ComposedChart data={chartData} margin={{ top: 4, right: 20, left: 10, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="4 2" stroke="rgba(0,0,0,0.05)" vertical={false} />
                    <XAxis dataKey="label" interval={xTickInterval} hide />
                    <YAxis
                      tick={{ fontFamily: 'JetBrains Mono', fontSize: 9, fill: 'var(--text-muted)' }}
                      axisLine={false} tickLine={false} width={40}
                      tickFormatter={v => v?.toFixed(0)}
                    />
                    <Tooltip
                      contentStyle={{
                        background: 'var(--bg-elevated)', border: '1px solid var(--border-base)',
                        borderRadius: 'var(--radius-md)', fontFamily: 'JetBrains Mono', fontSize: 11,
                      }}
                    />
                    <ReferenceLine y={0} stroke="rgba(255,255,255,0.15)" />
                    <Bar dataKey="macdHist" isAnimationActive={false}>
                      {chartData.map((d, i) => (
                        <Cell key={i} fill={(d.macdHist ?? 0) >= 0 ? 'rgba(34,197,94,0.6)' : 'rgba(239,68,68,0.6)'} />
                      ))}
                    </Bar>
                    <Line dataKey="macd" stroke="var(--accent)" strokeWidth={1.5} dot={false} isAnimationActive={false} />
                    <Line dataKey="macdSignal" stroke="rgba(251,146,60,0.8)" strokeWidth={1.5} dot={false} isAnimationActive={false} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </SubChartPanel>
          )}
        </div>

        {/* Right Panel: Python Editor */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={panel}>
            <div style={{ padding: '14px 16px 10px', borderBottom: '1px solid var(--border-subtle)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 2 }}>
                <Code size={14} style={{ color: 'var(--text-secondary)' }} />
                <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', fontFamily: 'var(--font-body)' }}>
                  Custom Indicator
                </span>
              </div>
              <p style={{ fontSize: 11, color: 'var(--text-muted)', margin: 0, fontFamily: 'var(--font-body)' }}>
                Write Python, see it on the chart
              </p>
            </div>

            <div style={{ padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 10 }}>
              {/* Code Editor */}
              <div style={{ position: 'relative' }}>
                <textarea
                  value={code}
                  onChange={e => setCode(e.target.value)}
                  spellCheck={false}
                  style={{
                    width: '100%', minHeight: 280, padding: '12px',
                    background: '#0A0F1A', border: '1px solid var(--border-base)',
                    borderRadius: 'var(--radius-md)',
                    color: '#E2E8F0', fontFamily: "'JetBrains Mono', monospace",
                    fontSize: 11, lineHeight: 1.7, resize: 'vertical',
                    outline: 'none', boxSizing: 'border-box',
                    caretColor: '#60A5FA',
                  }}
                />
              </div>

              {/* Run Button */}
              <button onClick={handleRun} style={{
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                padding: '9px 14px', background: 'var(--accent)', color: '#fff',
                border: 'none', borderRadius: 'var(--radius-md)', cursor: 'pointer',
                fontFamily: "'DM Sans', sans-serif", fontSize: 13, fontWeight: 600,
                transition: 'opacity 0.15s',
              }}>
                <Play size={13} />
                Run Indicator
              </button>

              {/* Run Status */}
              <AnimatePresence>
                {runStatus && (
                  <motion.div
                    initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                    style={{
                      padding: '8px 12px', borderRadius: 'var(--radius-md)',
                      background: runStatus.success ? 'var(--positive-bg)' : 'var(--negative-bg)',
                      border: `1px solid ${runStatus.success ? 'var(--positive-border)' : 'var(--negative-border)'}`,
                      display: 'flex', alignItems: 'center', gap: 8,
                      fontSize: 12, fontFamily: 'var(--font-body)',
                    }}
                  >
                    {runStatus.success
                      ? <><CheckCircle2 size={13} style={{ color: 'var(--positive)', flexShrink: 0 }} />
                          <span style={{ color: 'var(--positive)' }}>Indicator applied: {runStatus.label}</span></>
                      : <><AlertCircle size={13} style={{ color: 'var(--negative)', flexShrink: 0 }} />
                          <span style={{ color: 'var(--negative)' }}>{runStatus.error}</span></>
                    }
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Indicator Settings */}
              <IndicatorSettings
                settings={indicatorSettings}
                onUpdate={(key, val) => setIndicatorSettings(prev => ({ ...prev, [key]: val }))}
              />

              {/* Bottom Buttons */}
              <div style={{ display: 'flex', gap: 8 }}>
                <button onClick={handleDownloadChart} style={{
                  flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5,
                  padding: '8px', background: 'var(--bg-elevated)',
                  border: '1px solid var(--border-base)', borderRadius: 'var(--radius-md)',
                  cursor: 'pointer', fontSize: 11, color: 'var(--text-secondary)',
                  fontFamily: "'DM Sans', sans-serif",
                }}>
                  <Download size={11} /> Chart
                </button>
                <button onClick={handleReset} style={{
                  flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5,
                  padding: '8px', background: 'var(--bg-elevated)',
                  border: '1px solid var(--border-base)', borderRadius: 'var(--radius-md)',
                  cursor: 'pointer', fontSize: 11, color: 'var(--text-secondary)',
                  fontFamily: "'DM Sans', sans-serif",
                }}>
                  <RotateCcw size={11} /> Reset
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
