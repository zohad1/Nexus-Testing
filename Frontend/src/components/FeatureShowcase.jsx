import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  BarChart3, Brain, AlertTriangle, Zap, TrendingUp, Activity,
} from 'lucide-react';
import {
  ResponsiveContainer, ScatterChart, Scatter, XAxis, YAxis,
  CartesianGrid, ComposedChart, Area, Line, ReferenceLine,
} from 'recharts';
import { useIntersectionObserver } from '../hooks/useIntersectionObserver';

/* ─── Module definitions ─────────────────────────────────────────────────── */
const MODULES = [
  { number: '01', accent: '#0A0A0A', icon: BarChart3,    title: 'Unified Market Hub',      description: 'Real-time aggregation across equities, ETFs, and macro indicators. Every signal ranked by priority.' },
  { number: '02', accent: '#0E7490', icon: Brain,        title: 'Sentiment Engine',         description: 'FinBERT NLP processes thousands of news sources per minute. Sentiment shifts detected before price reacts.' },
  { number: '03', accent: '#DC2626', icon: AlertTriangle,title: 'Anomaly Detection',        description: 'Isolation Forest models monitor your entire portfolio 24/7. Volume spikes and outliers surfaced instantly.' },
  { number: '04', accent: '#D97706', icon: Zap,          title: 'Decision Challenge',       description: 'Every trade proposal stress-tested by AI. Historical analogues and outcomes surfaced before you commit.' },
  { number: '05', accent: '#16A34A', icon: TrendingUp,   title: 'Portfolio Optimization',   description: 'Modern Portfolio Theory meets ML. Continuous rebalancing suggestions with quantified Sharpe improvement.' },
  { number: '06', accent: '#7C3AED', icon: Activity,     title: 'Predictive Analytics',     description: 'LSTM and Prophet forecasting with calibrated confidence intervals. Probabilistic lens, honestly presented.' },
];

/* ─── Data constants ─────────────────────────────────────────────────────── */

const V1_ASSETS = [
  { ticker: 'AAPL', price: 189.34, chg: +1.24, pct: +0.66, spark: [185,186,184,187,188,187,189,188,190,189] },
  { ticker: 'NVDA', price: 875.20, chg: +36.1, pct: +4.13, spark: [820,835,828,845,850,842,860,858,872,875] },
  { ticker: 'MSFT', price: 412.08, chg: +2.45, pct: +0.60, spark: [406,408,407,409,410,411,410,412,411,412] },
  { ticker: 'TSLA', price: 248.17, chg: -8.34, pct: -3.25, spark: [265,262,258,255,252,250,248,249,247,248] },
  { ticker: 'GOOGL', price: 172.55, chg: +0.89, pct: +0.52, spark: [170,171,170,172,171,172,173,172,173,173] },
  { ticker: 'JPM',  price: 198.44, chg: +1.12, pct: +0.57, spark: [195,196,196,197,196,197,198,198,199,198] },
];

const CORR_MATRIX = {
  tickers: ['AAPL','NVDA','MSFT','TSLA'],
  data: [
    [1.00, 0.72, 0.81, 0.34],
    [0.72, 1.00, 0.68, 0.41],
    [0.81, 0.68, 1.00, 0.28],
    [0.34, 0.41, 0.28, 1.00],
  ],
};

const V2_SENTIMENTS = [
  { ticker: 'NVDA', score: 0.89,  label: 'BULLISH',  color: '#16A34A' },
  { ticker: 'AAPL', score: 0.62,  label: 'POSITIVE', color: '#0E7490' },
  { ticker: 'MSFT', score: 0.41,  label: 'NEUTRAL',  color: '#6B7280' },
  { ticker: 'GOOGL', score: -0.38, label: 'CAUTIOUS', color: '#D97706' },
  { ticker: 'TSLA', score: -0.74, label: 'BEARISH',  color: '#DC2626' },
];

const RADAR_LABELS = ['Volume','Volatility','Corr.','Spread','Flow','Depth','Momentum','IV'];
const RADAR_NORMAL = [0.35, 0.25, 0.40, 0.30, 0.45, 0.35, 0.30, 0.28];
const RADAR_ANOMALY= [0.92, 0.78, 0.65, 0.55, 0.88, 0.42, 0.70, 0.61];

const V4_STATS = [
  { label: 'Historical Win Rate', value: 67,   suffix: '%',  color: '#16A34A' },
  { label: 'Avg Return',          value: 4.2,  suffix: '%',  color: '#0E7490' },
  { label: 'Max Drawdown',        value: -2.1, suffix: '%',  color: '#DC2626' },
  { label: 'Risk Score',          value: 4.1,  suffix: '/10',color: '#D97706' },
];

const FRONTIER_DATA = (() => {
  const pts = [];
  for (let i = 0; i < 30; i++) {
    const risk = 8 + i * 0.9 + (Math.random() - 0.5) * 2;
    const ret  = 4 + risk * 0.55 + (Math.random() - 0.5) * 3;
    pts.push({ risk: +risk.toFixed(2), ret: +ret.toFixed(2) });
  }
  return pts;
})();
const FRONTIER_CURRENT  = { risk: 14.2, ret: 9.4 };
const FRONTIER_OPTIMAL  = { risk: 16.8, ret: 13.2 };
const FRONTIER_TANGENCY = { risk: 12.1, ret: 11.0 };

const V5_REBAL = [
  { asset: 'AAPL',  from: '18%', to: '14%', delta: '-4%',  dir: 'sell' },
  { asset: 'NVDA',  from: '12%', to: '19%', delta: '+7%',  dir: 'buy' },
  { asset: 'BONDS', from: '30%', to: '24%', delta: '-6%',  dir: 'sell' },
  { asset: 'GOOGL', from: '8%',  to: '12%', delta: '+4%',  dir: 'buy' },
];

const HIST_PRICES = [
  188.2,186.5,187.8,185.4,184.9,183.2,185.6,186.9,188.1,187.4,
  186.8,185.2,184.6,183.8,185.0,186.4,187.7,188.9,190.2,191.5,
  190.8,189.4,188.7,189.1,190.5,191.8,192.4,190.9,189.6,189.34,
];
const FORECAST_RAW = [
  { p: 190.2, l80: 188.5, u80: 191.9, l95: 187.1, u95: 193.3 },
  { p: 191.5, l80: 189.0, u80: 194.0, l95: 187.3, u95: 195.7 },
  { p: 192.8, l80: 189.4, u80: 196.2, l95: 187.2, u95: 198.4 },
  { p: 193.1, l80: 188.8, u80: 197.4, l95: 186.5, u95: 199.7 },
  { p: 194.5, l80: 189.5, u80: 199.5, l95: 187.1, u95: 201.9 },
  { p: 195.2, l80: 189.8, u80: 200.6, l95: 186.8, u95: 203.6 },
  { p: 196.8, l80: 190.5, u80: 203.1, l95: 187.5, u95: 206.1 },
  { p: 197.4, l80: 190.3, u80: 204.5, l95: 186.8, u95: 208.0 },
  { p: 198.1, l80: 190.8, u80: 205.4, l95: 187.3, u95: 208.9 },
  { p: 199.5, l80: 191.2, u80: 207.8, l95: 187.1, u95: 211.9 },
  { p: 200.2, l80: 191.5, u80: 208.9, l95: 187.4, u95: 213.0 },
  { p: 201.8, l80: 192.0, u80: 211.6, l95: 187.7, u95: 215.9 },
  { p: 202.5, l80: 192.3, u80: 212.7, l95: 187.6, u95: 217.4 },
  { p: 203.1, l80: 192.1, u80: 214.1, l95: 187.2, u95: 219.0 },
];
const CHART_DATA_V6 = [
  ...HIST_PRICES.map((price, i) => ({ x: i, hist: price })),
  ...FORECAST_RAW.map((f, i) => ({
    x: HIST_PRICES.length + i,
    forecast: f.p,
    lower80:  f.l80,
    band80:   +(f.u80 - f.l80).toFixed(2),
    lower95:  f.l95,
    band95:   +(f.u95 - f.l95).toFixed(2),
  })),
];

/* ─── Tiny sparkline ─────────────────────────────────────────────────────── */
function Spark({ data, color }) {
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const W = 52, H = 20;
  const pts = data.map((v, i) => {
    const x = (i / (data.length - 1)) * W;
    const y = H - ((v - min) / range) * H;
    return `${x},${y}`;
  }).join(' ');
  return (
    <svg width={W} height={H} style={{ display: 'block', overflow: 'visible' }}>
      <polyline points={pts} fill="none" stroke={color} strokeWidth={1.5} strokeLinejoin="round" />
    </svg>
  );
}

/* ─── Radar polygon ──────────────────────────────────────────────────────── */
function RadarPolygon({ values, color, cx = 100, cy = 100, r = 80, animate = false }) {
  const n = values.length;
  const pts = values.map((v, i) => {
    const angle = (i / n) * 2 * Math.PI - Math.PI / 2;
    return [cx + v * r * Math.cos(angle), cy + v * r * Math.sin(angle)];
  });
  const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ') + 'Z';
  return (
    <path
      d={d}
      fill={color + '22'}
      stroke={color}
      strokeWidth={1.5}
      style={{
        transformOrigin: `${cx}px ${cy}px`,
        animation: animate ? 'radar-scale-in 600ms cubic-bezier(0.16,1,0.3,1) forwards' : 'none',
      }}
    />
  );
}

/* ─── Count-up for V4 ───────────────────────────────────────────────────── */
function CountUpStat({ stat, isActive }) {
  const [val, setVal] = useState(0);
  const rafRef = useRef(null);
  const { label, value, suffix, color } = stat;

  useEffect(() => {
    cancelAnimationFrame(rafRef.current);
    if (!isActive) { setVal(0); return; }
    const start = Date.now();
    const dur = 1200;
    const tick = () => {
      const p = Math.min((Date.now() - start) / dur, 1);
      const ease = 1 - Math.pow(1 - p, 3);
      const cur = value * ease;
      setVal(Math.abs(value) < 5 ? parseFloat(cur.toFixed(1)) : Math.round(cur));
      if (p < 1) rafRef.current = requestAnimationFrame(tick);
      else setVal(value);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [isActive, value]);

  const display = typeof val === 'number' && !Number.isInteger(val) ? val.toFixed(1) : val;
  return (
    <div style={{
      background: '#F1F3F5',
      border: `1px solid ${color}30`,
      borderRadius: 16,
      padding: '14px 16px',
      flex: 1,
      minWidth: 120,
    }}>
      <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 26, fontWeight: 700, color }}>
        {display}{suffix}
      </div>
      <div style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 11, color: '#6B7280', marginTop: 4 }}>{label}</div>
    </div>
  );
}

/* ─── Visualization 1: Market Hub ──────────────────────────────────────────── */
function Vis1({ isActive }) {
  const [flash, setFlash] = useState(-1);
  useEffect(() => {
    if (!isActive) return;
    const id = setInterval(() => setFlash(Math.floor(Math.random() * V1_ASSETS.length)), 2500);
    return () => clearInterval(id);
  }, [isActive]);

  const corrColor = (v) => `rgba(29,78,216,${(v * 0.7).toFixed(2)})`;

  return (
    <div style={{ display: 'flex', gap: 16, height: '100%' }}>
      {/* Asset table */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 4 }}>
        <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 10, color: '#6B7280', letterSpacing: '0.08em', paddingBottom: 6, borderBottom: '1px solid rgba(0,0,0,0.1)', display: 'grid', gridTemplateColumns: '56px 1fr auto 60px' }}>
          <span>TICKER</span><span>SPARK</span><span style={{ textAlign: 'right' }}>PRICE</span><span style={{ textAlign: 'right' }}>CHG</span>
        </div>
        {V1_ASSETS.map((a, i) => (
          <div key={a.ticker} style={{
            display: 'grid', gridTemplateColumns: '56px 1fr auto 60px',
            alignItems: 'center', padding: '5px 0',
            background: flash === i ? 'rgba(0,0,0,0.04)' : 'transparent',
            borderRadius: 8, transition: 'background 400ms ease',
          }}>
            <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12, fontWeight: 600, color: '#0A0A0A' }}>{a.ticker}</span>
            <Spark data={a.spark} color={a.pct >= 0 ? '#16A34A' : '#DC2626'} />
            <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12, color: '#374151', textAlign: 'right' }}>${a.price.toFixed(2)}</span>
            <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 11, color: a.pct >= 0 ? '#16A34A' : '#DC2626', textAlign: 'right' }}>
              {a.pct >= 0 ? '+' : ''}{a.pct.toFixed(2)}%
            </span>
          </div>
        ))}
      </div>

      {/* Correlation heatmap */}
      <div style={{ flexShrink: 0 }}>
        <div style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 11, color: '#6B7280', marginBottom: 8 }}>Correlation Matrix</div>
        <div style={{ display: 'grid', gridTemplateColumns: `20px repeat(4, 38px)`, gap: 2 }}>
          <div />
          {CORR_MATRIX.tickers.map(t => (
            <div key={t} style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 9, color: '#9CA3AF', textAlign: 'center' }}>{t}</div>
          ))}
          {CORR_MATRIX.data.map((row, r) => (
            <React.Fragment key={`row-${r}`}>
              <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 9, color: '#9CA3AF', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {CORR_MATRIX.tickers[r].slice(0, 2)}
              </div>
              {row.map((v, c) => (
                <div key={`${r}-${c}`} style={{
                  width: 38, height: 32, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center',
                  background: corrColor(v),
                }}>
                  <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 9, color: 'rgba(0,0,0,0.75)' }}>{v.toFixed(2)}</span>
                </div>
              ))}
            </React.Fragment>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ─── Visualization 2: Sentiment Engine ────────────────────────────────────── */
function Vis2({ isActive }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    if (!isActive) { setMounted(false); return; }
    const t = setTimeout(() => setMounted(true), 80);
    return () => clearTimeout(t);
  }, [isActive]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, height: '100%' }}>
      <div style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 11, color: '#6B7280', textTransform: 'uppercase', letterSpacing: '0.1em' }}>
        Sentiment Score — Live NLP Feed
      </div>
      {V2_SENTIMENTS.map((s) => (
        <div key={s.ticker} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12, fontWeight: 600, color: '#0A0A0A', width: 44 }}>{s.ticker}</span>
          <div style={{ flex: 1, height: 6, background: '#E9ECEF', borderRadius: 3, overflow: 'hidden', position: 'relative' }}>
            <div style={{
              position: 'absolute', left: '50%', top: 0, height: '100%',
              width: mounted ? `${Math.abs(s.score) * 50}%` : '0%',
              background: s.color,
              transform: s.score < 0 ? 'translateX(-100%)' : 'none',
              borderRadius: 3,
              transition: 'width 800ms cubic-bezier(0.16,1,0.3,1)',
            }} />
            <div style={{ position: 'absolute', left: '50%', top: 0, width: 1, height: '100%', background: 'rgba(0,0,0,0.15)' }} />
          </div>
          <span style={{
            fontFamily: "'JetBrains Mono', monospace", fontSize: 10, fontWeight: 600,
            color: s.color, width: 68, textAlign: 'right',
          }}>
            {s.label}
          </span>
          <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 10, color: '#9CA3AF', width: 36, textAlign: 'right' }}>
            {s.score > 0 ? '+' : ''}{s.score.toFixed(2)}
          </span>
        </div>
      ))}
      {/* News card */}
      <div style={{
        marginTop: 'auto', background: '#F1F3F5', border: '1px solid rgba(0,0,0,0.1)',
        borderRadius: 16, padding: '12px 14px',
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
          <span style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 10, color: '#0E7490', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Latest Signal</span>
          <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 10, color: '#9CA3AF' }}>2m ago</span>
        </div>
        <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 13, color: '#0A0A0A', lineHeight: 1.5, margin: 0 }}>
          "NVIDIA guidance beats estimates for 6th consecutive quarter — AI data center revenue surges 220% YoY"
        </p>
        <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
          <span style={{ background: 'rgba(22,163,74,0.1)', color: '#16A34A', fontSize: 10, fontFamily: "'DM Sans', sans-serif", padding: '2px 8px', borderRadius: 100 }}>BULLISH 0.89</span>
          <span style={{ background: 'rgba(0,0,0,0.06)', color: '#4B5563', fontSize: 10, fontFamily: "'DM Sans', sans-serif", padding: '2px 8px', borderRadius: 100 }}>Reuters</span>
        </div>
      </div>
    </div>
  );
}

/* ─── Visualization 3: Anomaly Detection ───────────────────────────────────── */
function Vis3({ isActive }) {
  const ALERTS = [
    { ticker: 'TSLA', msg: 'Volume spike +847% vs 20D avg', score: 0.89, critical: true },
    { ticker: 'GME',  msg: 'Correlation breakdown with sector ETF', score: 0.74, critical: false },
    { ticker: 'RIVN', msg: 'IV percentile spike — 94th %ile', score: 0.61, critical: false },
  ];
  const cx = 90, cy = 90, r = 72;
  const gridRadii = [0.25, 0.5, 0.75, 1.0];
  const n = RADAR_LABELS.length;

  const axisLines = RADAR_LABELS.map((_, i) => {
    const angle = (i / n) * 2 * Math.PI - Math.PI / 2;
    return { x2: cx + r * Math.cos(angle), y2: cy + r * Math.sin(angle) };
  });
  const labelPos = RADAR_LABELS.map((label, i) => {
    const angle = (i / n) * 2 * Math.PI - Math.PI / 2;
    return { label, x: cx + (r + 14) * Math.cos(angle), y: cy + (r + 14) * Math.sin(angle) };
  });

  return (
    <div style={{ display: 'flex', gap: 20, height: '100%' }}>
      {/* Radar */}
      <div style={{ flexShrink: 0 }}>
        <svg width={180} height={180} viewBox="0 0 180 180">
          {gridRadii.map((rv) => (
            <circle key={rv} cx={cx} cy={cy} r={rv * r} fill="none" stroke="rgba(0,0,0,0.1)" strokeWidth={1} />
          ))}
          {axisLines.map((l, i) => (
            <line key={i} x1={cx} y1={cy} x2={l.x2} y2={l.y2} stroke="rgba(0,0,0,0.1)" strokeWidth={1} />
          ))}
          <RadarPolygon values={RADAR_NORMAL} color="#4B5563" cx={cx} cy={cy} r={r} />
          {isActive && <RadarPolygon values={RADAR_ANOMALY} color="#DC2626" cx={cx} cy={cy} r={r} animate />}
          {labelPos.map(({ label, x, y }) => (
            <text key={label} x={x} y={y} textAnchor="middle" dominantBaseline="middle"
              style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 7, fill: '#9CA3AF' }}>
              {label}
            </text>
          ))}
        </svg>
        <div style={{ display: 'flex', gap: 12, marginTop: 4, justifyContent: 'center' }}>
          <span style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 10, color: '#4B5563', display: 'flex', alignItems: 'center', gap: 4 }}>
            <span style={{ width: 8, height: 2, background: '#4B5563', display: 'inline-block' }} /> Normal
          </span>
          <span style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 10, color: '#DC2626', display: 'flex', alignItems: 'center', gap: 4 }}>
            <span style={{ width: 8, height: 2, background: '#DC2626', display: 'inline-block' }} /> Anomaly
          </span>
        </div>
      </div>

      {/* Alert list */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 11, color: '#6B7280', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 2 }}>
          Active Alerts
        </div>
        {ALERTS.map((a) => (
          <div key={a.ticker} style={{
            background: '#F1F3F5',
            borderLeft: `3px solid ${a.critical ? '#DC2626' : '#D97706'}`,
            borderRadius: '0 8px 8px 0',
            padding: '10px 12px',
            animation: a.critical ? 'alert-border-pulse 2s ease infinite' : 'none',
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
              <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12, fontWeight: 700, color: '#0A0A0A' }}>{a.ticker}</span>
              <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 10, color: a.critical ? '#DC2626' : '#D97706' }}>
                {a.critical ? '⚠ CRITICAL' : '◆ MEDIUM'} {a.score}
              </span>
            </div>
            <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 12, color: '#6B7280', margin: 0, lineHeight: 1.4 }}>{a.msg}</p>
          </div>
        ))}
        <div style={{
          marginTop: 'auto', background: '#F1F3F5', border: '1px solid rgba(0,0,0,0.1)', borderRadius: 16,
          padding: '10px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        }}>
          <span style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 11, color: '#6B7280' }}>Portfolio scan</span>
          <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 11, color: '#16A34A' }}>247 assets · 3 flags</span>
        </div>
      </div>
    </div>
  );
}

/* ─── Visualization 4: Decision Challenge ──────────────────────────────────── */
function Vis4({ isActive }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, height: '100%' }}>
      <div style={{ background: '#F1F3F5', border: '1px solid rgba(0,0,0,0.1)', borderRadius: 16, padding: '14px 16px' }}>
        <div style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 10, color: '#D97706', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 8 }}>
          Trade Proposal
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <div>
            <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 22, fontWeight: 700, color: '#0A0A0A' }}>NVDA LONG</div>
            <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 13, color: '#6B7280', marginTop: 2 }}>500 shares @ $875.20</div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 13, color: '#9CA3AF' }}>Total Exposure</div>
            <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 18, fontWeight: 700, color: '#D97706' }}>$437,600</div>
          </div>
        </div>
      </div>

      <div style={{ textAlign: 'center' }}>
        <div style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 11, color: '#6B7280', marginBottom: 6 }}>AI Risk Score</div>
        <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 52, fontWeight: 700, color: '#D97706', lineHeight: 1 }}>4.1</div>
        <div style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 12, color: '#9CA3AF' }}>/ 10 — MODERATE</div>
        <div style={{ height: 6, background: '#E9ECEF', borderRadius: 3, marginTop: 10, overflow: 'hidden' }}>
          <div style={{
            height: '100%', width: '41%', borderRadius: 3,
            background: 'linear-gradient(90deg, #16A34A, #D97706)',
            transition: 'width 1s ease',
          }} />
        </div>
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {V4_STATS.map((s) => <CountUpStat key={s.label} stat={s} isActive={isActive} />)}
      </div>

      <div style={{ background: '#F1F3F5', border: '1px solid rgba(0,0,0,0.1)', borderRadius: 16, padding: '10px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 12, color: '#6B7280' }}>Analyzing historical analogues</span>
        <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12, color: '#D97706' }}>23 matches found</span>
      </div>
    </div>
  );
}

/* ─── Visualization 5: Portfolio Optimization ──────────────────────────────── */
function Vis5() {
  const CustomDot = ({ cx, cy, payload }) => {
    if (payload.label === 'current')  return <circle cx={cx} cy={cy} r={6} fill="#0A0A0A" stroke="#fff" strokeWidth={1.5} />;
    if (payload.label === 'optimal')  return <circle cx={cx} cy={cy} r={6} fill="#16A34A" stroke="#fff" strokeWidth={1.5} />;
    if (payload.label === 'tangency') return <circle cx={cx} cy={cy} r={5} fill="#D97706" stroke="#fff" strokeWidth={1.5} />;
    return <circle cx={cx} cy={cy} r={2.5} fill="rgba(0,0,0,0.2)" />;
  };

  const allData = [
    ...FRONTIER_DATA.map(p => ({ ...p, label: 'frontier' })),
    { ...FRONTIER_CURRENT, label: 'current' },
    { ...FRONTIER_OPTIMAL, label: 'optimal' },
    { ...FRONTIER_TANGENCY, label: 'tangency' },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14, height: '100%' }}>
      <div style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 11, color: '#6B7280', textTransform: 'uppercase', letterSpacing: '0.1em' }}>
        Efficient Frontier
      </div>
      <div style={{ flex: 1, minHeight: 0 }}>
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <ScatterChart margin={{ top: 4, right: 8, bottom: 4, left: -20 }}>
            <CartesianGrid stroke="rgba(0,0,0,0.08)" strokeDasharray="3 3" />
            <XAxis dataKey="risk" type="number" name="Risk %" tick={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 9, fill: '#9CA3AF' }} tickLine={false} axisLine={false} unit="%" domain={[6, 30]} />
            <YAxis dataKey="ret" type="number" name="Return %" tick={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 9, fill: '#9CA3AF' }} tickLine={false} axisLine={false} unit="%" domain={[2, 20]} />
            <Scatter data={allData} shape={<CustomDot />} />
          </ScatterChart>
        </ResponsiveContainer>
      </div>
      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
        {[
          { color: '#0A0A0A', label: 'Current Portfolio' },
          { color: '#16A34A', label: 'Optimal Target' },
          { color: '#D97706', label: 'Max Sharpe' },
        ].map(({ color, label }) => (
          <span key={label} style={{ display: 'flex', alignItems: 'center', gap: 6, fontFamily: "'DM Sans', sans-serif", fontSize: 11, color: '#6B7280' }}>
            <span style={{ width: 8, height: 8, borderRadius: '50%', background: color, display: 'inline-block' }} />
            {label}
          </span>
        ))}
      </div>
      <div style={{ background: '#F1F3F5', border: '1px solid rgba(0,0,0,0.1)', borderRadius: 16, padding: '10px 12px' }}>
        <div style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 10, color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8 }}>Suggested Rebalancing</div>
        {V5_REBAL.map((r) => (
          <div key={r.asset} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '4px 0', borderBottom: '1px solid rgba(0,0,0,0.07)' }}>
            <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 11, color: '#0A0A0A' }}>{r.asset}</span>
            <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 11, color: '#6B7280' }}>{r.from} → {r.to}</span>
            <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 11, color: r.dir === 'buy' ? '#16A34A' : '#DC2626' }}>
              {r.delta} {r.dir.toUpperCase()}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ─── Visualization 6: Predictive Analytics ────────────────────────────────── */
function Vis6() {
  const splitX = HIST_PRICES.length - 1;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, height: '100%' }}>
      <div style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 11, color: '#6B7280', textTransform: 'uppercase', letterSpacing: '0.1em' }}>
        AAPL — 14-Day Price Forecast
      </div>
      <div style={{ flex: 1, minHeight: 0 }}>
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <ComposedChart data={CHART_DATA_V6} margin={{ top: 4, right: 8, bottom: 4, left: -20 }}>
            <CartesianGrid stroke="rgba(0,0,0,0.08)" strokeDasharray="3 3" />
            <XAxis dataKey="x" hide />
            <YAxis domain={[182, 224]} tick={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 9, fill: '#9CA3AF' }} tickLine={false} axisLine={false} />
            <ReferenceLine x={splitX} stroke="rgba(0,0,0,0.2)" strokeDasharray="4 2" label={{ value: 'Today', position: 'top', fill: '#9CA3AF', fontFamily: "'JetBrains Mono', monospace", fontSize: 9 }} />
            <Area dataKey="lower95" stackId="ci95" fill="#F8F9FA" stroke="none" />
            <Area dataKey="band95" stackId="ci95" fill="rgba(124,58,237,0.08)" stroke="none" />
            <Area dataKey="lower80" stackId="ci80" fill="#F8F9FA" stroke="none" />
            <Area dataKey="band80" stackId="ci80" fill="rgba(124,58,237,0.15)" stroke="none" />
            <Line dataKey="hist" stroke="#7C3AED" strokeWidth={2} dot={false} connectNulls />
            <Line dataKey="forecast" stroke="#7C3AED" strokeWidth={2} strokeDasharray="5 3" dot={false} connectNulls />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <div style={{ display: 'flex', gap: 10 }}>
        {[
          { label: 'Base Target', value: '$203.10', color: '#7C3AED' },
          { label: '80% CI',      value: '$192–214', color: '#6B7280' },
          { label: '95% CI',      value: '$187–219', color: '#9CA3AF' },
          { label: 'Model',       value: 'LSTM+Prophet', color: '#9CA3AF' },
        ].map(({ label, value, color }) => (
          <div key={label} style={{ background: '#F1F3F5', border: '1px solid rgba(0,0,0,0.08)', borderRadius: 12, padding: '6px 10px', flex: 1 }}>
            <div style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 9, color: '#9CA3AF', marginBottom: 2 }}>{label}</div>
            <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 11, color, fontWeight: 600 }}>{value}</div>
          </div>
        ))}
      </div>
      <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 10, color: '#D1D5DB', margin: 0 }}>
        Not financial advice. Probabilistic forecast — accuracy metrics tracked continuously.
      </p>
    </div>
  );
}

/* ─── FeatureShowcase ─────────────────────────────────────────────────────── */
const VISUALIZATIONS = [Vis1, Vis2, Vis3, Vis4, Vis5, Vis6];

export default function FeatureShowcase() {
  const [active, setActive] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const [sectionRef, sectionVisible] = useIntersectionObserver({ threshold: 0.15 });
  const timerRef = useRef(null);

  useEffect(() => {
    if (isHovered) return;
    timerRef.current = setInterval(() => {
      setActive(a => (a + 1) % MODULES.length);
    }, 4000);
    return () => clearInterval(timerRef.current);
  }, [isHovered]);

  const handleSelect = useCallback((i) => {
    clearInterval(timerRef.current);
    setActive(i);
  }, []);

  const accent = MODULES[active].accent;

  return (
    <section style={{ padding: '120px 40px', background: 'transparent' }}>
      <div style={{ maxWidth: 1200, margin: '0 auto' }}>

        <div style={{ textAlign: 'center', marginBottom: 64 }}>
          <span style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 11, color: 'var(--text-secondary)', letterSpacing: '0.15em', textTransform: 'uppercase', display: 'block' }}>
            Intelligence Modules
          </span>
          <h2 style={{ fontFamily: "'Syne', sans-serif", fontSize: 'clamp(32px, 5vw, 52px)', fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.02em', lineHeight: 1.1, marginTop: 16 }}>
            Six AI engines. One platform.
          </h2>
          <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 16, color: 'var(--text-secondary)', marginTop: 12, lineHeight: 1.6 }}>
            Each module independently powerful. Together, unstoppable.
          </p>
        </div>

        <div
          ref={sectionRef}
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
          style={{
            display: 'grid',
            gridTemplateColumns: '380px 1fr',
            gap: 0,
            background: 'var(--border-subtle)',
            borderRadius: 24,
            overflow: 'hidden',
            minHeight: 520,
            border: '1px solid var(--border-base)',
            opacity: sectionVisible ? 1 : 0,
            transition: 'opacity 0.6s ease',
          }}
        >
          {/* ── LEFT PANEL ── */}
          <div style={{
            background: '#FFFFFF',
            borderRight: '1px solid var(--border-base)',
            display: 'flex',
            flexDirection: 'column',
            transform: sectionVisible ? 'translateX(0)' : 'translateX(-40px)',
            transition: 'transform 0.6s cubic-bezier(0.16,1,0.3,1) 0.1s',
          }}>
            {MODULES.map((mod, i) => {
              const Icon = mod.icon;
              const isActive = active === i;
              return (
                <button
                  key={mod.number}
                  onClick={() => handleSelect(i)}
                  style={{
                    all: 'unset',
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 14,
                    padding: '20px 24px',
                    cursor: 'pointer',
                    borderLeft: `3px solid ${isActive ? mod.accent : 'transparent'}`,
                    background: isActive ? `${mod.accent}0D` : 'transparent',
                    transition: 'background 300ms ease, border-color 300ms ease',
                    borderBottom: '1px solid rgba(0,0,0,0.07)',
                    position: 'relative',
                  }}
                >
                  <div style={{
                    width: 34, height: 34, borderRadius: 16,
                    background: isActive ? `${mod.accent}15` : '#F1F3F5',
                    border: `1px solid ${isActive ? `${mod.accent}30` : 'rgba(0,0,0,0.08)'}`,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    flexShrink: 0, transition: 'all 300ms ease',
                  }}>
                    <Icon size={16} color={isActive ? mod.accent : '#9CA3AF'} />
                  </div>

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 9, color: isActive ? mod.accent : '#9CA3AF', opacity: 0.8, letterSpacing: '0.08em' }}>{mod.number}</span>
                      <span style={{ fontFamily: "'Syne', sans-serif", fontSize: 14, fontWeight: 600, color: isActive ? '#0A0A0A' : '#6B7280', transition: 'color 300ms ease' }}>{mod.title}</span>
                    </div>
                    <div style={{
                      overflow: 'hidden',
                      maxHeight: isActive ? '80px' : '0',
                      opacity: isActive ? 1 : 0,
                      transition: 'max-height 400ms ease, opacity 300ms ease',
                    }}>
                      <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 12, color: '#6B7280', lineHeight: 1.5, marginTop: 6, marginBottom: 0 }}>
                        {mod.description}
                      </p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* ── RIGHT PANEL ── */}
          <div style={{
            background: '#F8F9FA',
            display: 'flex',
            flexDirection: 'column',
            transform: sectionVisible ? 'translateX(0)' : 'translateX(40px)',
            transition: 'transform 0.6s cubic-bezier(0.16,1,0.3,1) 0.1s',
          }}>
            <div style={{
              padding: '20px 28px 16px',
              borderBottom: '1px solid rgba(0,0,0,0.08)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexShrink: 0,
            }}>
              <div>
                <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 10, color: accent, opacity: 0.8, letterSpacing: '0.1em', marginBottom: 4 }}>
                  {MODULES[active].number} / 06
                </div>
                <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 18, fontWeight: 700, color: '#0A0A0A' }}>
                  {MODULES[active].title}
                </div>
                <div style={{ height: 2, marginTop: 8, overflow: 'hidden', width: '100%', maxWidth: 200 }}>
                  <div
                    key={active}
                    style={{
                      height: '100%',
                      background: `linear-gradient(90deg, ${accent}, transparent)`,
                      animation: 'line-grow 600ms ease forwards',
                    }}
                  />
                </div>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                {MODULES.map((m, i) => (
                  <button
                    key={m.number}
                    onClick={() => handleSelect(i)}
                    style={{
                      all: 'unset',
                      width: active === i ? 20 : 6,
                      height: 6,
                      borderRadius: 3,
                      background: active === i ? m.accent : 'rgba(0,0,0,0.15)',
                      cursor: 'pointer',
                      transition: 'all 300ms ease',
                    }}
                  />
                ))}
              </div>
            </div>

            <div style={{ flex: 1, position: 'relative', padding: '24px 28px', minHeight: 0, overflow: 'hidden' }}>
              {VISUALIZATIONS.map((Vis, i) => (
                <div
                  key={i}
                  style={{
                    position: 'absolute',
                    inset: '24px 28px',
                    opacity: active === i ? 1 : 0,
                    transform: active === i ? 'translateY(0) scale(1)' : 'translateY(12px) scale(0.98)',
                    transition: 'opacity 400ms ease, transform 400ms cubic-bezier(0.16,1,0.3,1)',
                    pointerEvents: active === i ? 'auto' : 'none',
                  }}
                >
                  <Vis isActive={active === i} />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
