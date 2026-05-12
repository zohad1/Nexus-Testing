import { useState, useEffect, useRef } from 'react';
import {
  AreaChart, Area, LineChart, Line, ResponsiveContainer,
} from 'recharts';
import { AlertTriangle } from 'lucide-react';

/* ─── Data ───────────────────────────────────────────────────────────────── */
const CHART_DATA = [
  { v: 4100000 }, { v: 4082000 }, { v: 4115000 }, { v: 4098000 }, { v: 4143000 },
  { v: 4131000 }, { v: 4157000 }, { v: 4142000 }, { v: 4168000 }, { v: 4185000 },
  { v: 4172000 }, { v: 4198000 }, { v: 4210000 }, { v: 4195000 }, { v: 4221000 },
  { v: 4238000 }, { v: 4225000 }, { v: 4252000 }, { v: 4268000 }, { v: 4285320 },
];

const ASSETS = [
  { ticker: 'AAPL', name: 'Apple Inc.',   price: '$189.34', change: '+1.2%', positive: true,
    spark: [{ v:10 },{ v:11 },{ v:10 },{ v:12 },{ v:13 },{ v:12 },{ v:14 },{ v:15 },{ v:14 },{ v:16 }] },
  { ticker: 'NVDA', name: 'NVIDIA Corp.', price: '$875.40', change: '+4.1%', positive: true,
    spark: [{ v:10 },{ v:11 },{ v:12 },{ v:14 },{ v:13 },{ v:15 },{ v:17 },{ v:18 },{ v:20 },{ v:22 }] },
  { ticker: 'MSFT', name: 'Microsoft',    price: '$415.20', change: '−0.8%', positive: false,
    spark: [{ v:14 },{ v:13 },{ v:14 },{ v:13 },{ v:12 },{ v:13 },{ v:12 },{ v:11 },{ v:12 },{ v:11 }] },
  { ticker: 'TSLA', name: 'Tesla Inc.',   price: '$245.80', change: '−3.2%', positive: false,
    spark: [{ v:17 },{ v:16 },{ v:15 },{ v:16 },{ v:14 },{ v:13 },{ v:12 },{ v:10 },{ v:9  },{ v:8  }] },
  { ticker: 'GOOGL', name: 'Alphabet',    price: '$175.50', change: '+2.1%', positive: true,
    spark: [{ v:11 },{ v:12 },{ v:11 },{ v:13 },{ v:12 },{ v:14 },{ v:13 },{ v:15 },{ v:14 },{ v:16 }] },
];

const SENTIMENT = [
  { ticker: 'AAPL',  score: '+0.72', positive: true  },
  { ticker: 'NVDA',  score: '+0.89', positive: true  },
  { ticker: 'MSFT',  score: '+0.61', positive: true  },
  { ticker: 'TSLA',  score: '−0.42', positive: false },
  { ticker: 'GOOGL', score: '+0.45', positive: true  },
];

/* ─── MiniSparkline ──────────────────────────────────────────────────────── */
function Spark({ data, color }) {
  return (
    <LineChart width={40} height={24} data={data} margin={{ top: 2, right: 0, bottom: 2, left: 0 }}>
      <Line
        type="monotone"
        dataKey="v"
        stroke={color}
        strokeWidth={1.5}
        dot={false}
        isAnimationActive={false}
      />
    </LineChart>
  );
}

/* ─── HeroDashboard ──────────────────────────────────────────────────────── */
export default function HeroDashboard() {
  const [visible, setVisible]   = useState(false);
  const [hovering, setHovering] = useState(false);
  const [flash, setFlash]       = useState({ idx: -1, type: null });
  const [isMobile, setIsMobile] = useState(false);

  /* Entrance animation */
  useEffect(() => {
    const t = setTimeout(() => setVisible(true), 120);
    return () => clearTimeout(t);
  }, []);

  /* Mobile detection */
  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 1024);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  /* Price flash */
  useEffect(() => {
    const id = setInterval(() => {
      const idx  = Math.floor(Math.random() * ASSETS.length);
      const type = ASSETS[idx].positive ? 'green' : 'red';
      setFlash({ idx, type });
      setTimeout(() => setFlash({ idx: -1, type: null }), 800);
    }, 3000);
    return () => clearInterval(id);
  }, []);

  /* ── Tilt transform ─────────────────────────────────────────────────────── */
  const tiltTransform = isMobile
    ? 'none'
    : visible
      ? hovering
        ? 'perspective(1000px) rotateY(-4deg) rotateX(1deg)'
        : 'perspective(1000px) rotateY(-6deg) rotateX(2deg)'
      : 'perspective(1000px) rotateY(-20deg) translateX(60px)';

  const s = {                                            /* shorthands */
    mono: { fontFamily: "'JetBrains Mono', monospace" },
    dm:   { fontFamily: "'DM Sans', sans-serif" },
  };

  return (
    <div
      style={{ position: 'relative', overflow: 'visible' }}
      onMouseEnter={() => setHovering(true)}
      onMouseLeave={() => setHovering(false)}
    >
      {/* Tilt wrapper */}
      <div style={{
        opacity: visible ? 1 : 0,
        transform: tiltTransform,
        transition: 'opacity 1s cubic-bezier(0.16,1,0.3,1), transform 600ms cubic-bezier(0.16,1,0.3,1)',
        position: 'relative',
      }}>

        {/* ── Glow ────────────────────────────────────────────────────── */}
        <div aria-hidden="true" style={{
          position: 'absolute',
          top: '-5%', left: '-5%',
          width: '110%', height: '110%',
          background: 'radial-gradient(ellipse at center, rgba(0,0,0,0.06) 0%, rgba(0,0,0,0.02) 40%, transparent 70%)',
          filter: 'blur(40px)',
          zIndex: 0,
          borderRadius: '50%',
          animation: 'glow-pulse 4s ease-in-out infinite',
        }} />

        {/* ── Main card ───────────────────────────────────────────────── */}
        <div style={{
          position: 'relative',
          zIndex: 1,
          background: '#FFFFFF',
          border: '1px solid rgba(0,0,0,0.12)',
          borderRadius: 24,
          overflow: 'hidden',
          boxShadow: '0 40px 80px rgba(0,0,0,0.1), 0 0 0 1px rgba(0,0,0,0.05)',
          width: '100%',
        }}>

          {/* Top bar */}
          <div style={{
            height: 44,
            background: 'rgba(0,0,0,0.02)',
            borderBottom: '1px solid rgba(0,0,0,0.08)',
            padding: '0 16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}>
            <div style={{ display: 'flex', gap: 6 }}>
              {['#DC2626', '#D97706', '#16A34A'].map(c => (
                <div key={c} style={{ width: 10, height: 10, borderRadius: '50%', background: c }} />
              ))}
            </div>
            <span style={{ ...s.mono, fontSize: 11, color: '#9CA3AF' }}>
              NEXUS Portfolio Manager
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#16A34A', animation: 'pulse-ring 2s ease infinite' }} />
              <span style={{ ...s.mono, fontSize: 10, color: '#16A34A' }}>LIVE</span>
            </div>
          </div>

          {/* Card body */}
          <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 6 }}>

            {/* ── KPI row ─────────────────────────────────────────────── */}
            <div style={{ display: 'flex', gap: 8 }}>
              {[
                { label: 'Portfolio',   value: '$4.28M',   sub: '+2.4% today', subColor: '#16A34A' },
                { label: 'P&L Today',   value: '+$43.2K',  sub: '↑ 1.02%',     subColor: '#16A34A', valueColor: '#16A34A' },
                { label: 'Risk Score',  value: '6.2',      sub: 'MODERATE',     subColor: '#D97706', valueColor: '#D97706', subMono: true },
                { label: 'Alerts',      value: '3',        sub: null,           subColor: '#DC2626', valueColor: '#DC2626', pulse: true },
              ].map(kpi => (
                <div key={kpi.label} style={{
                  flex: 1,
                  background: 'rgba(0,0,0,0.02)',
                  border: '1px solid rgba(0,0,0,0.07)',
                  borderRadius: 14,
                  padding: '7px 10px',
                }}>
                  <div style={{ ...s.dm, fontSize: 10, color: '#9CA3AF', marginBottom: 3 }}>{kpi.label}</div>
                  <div style={{ ...s.mono, fontSize: 13, fontWeight: 700, color: kpi.valueColor || '#0A0A0A' }}>{kpi.value}</div>
                  <div style={{ marginTop: 3 }}>
                    {kpi.pulse ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        <div style={{ width: 5, height: 5, borderRadius: '50%', background: '#DC2626', animation: 'pulse-ring 2s ease infinite' }} />
                        <span style={{ ...s.dm, fontSize: 10, color: '#DC2626' }}>Active</span>
                      </div>
                    ) : (
                      <span style={{ ...s.dm, fontSize: kpi.subMono ? 9 : 10, color: kpi.subColor, letterSpacing: kpi.subMono ? '0.05em' : 0, ...(kpi.subMono ? s.mono : {}) }}>
                        {kpi.sub}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* ── Mini area chart ──────────────────────────────────────── */}
            <div style={{ borderRadius: 14, overflow: 'hidden' }}>
              <ResponsiveContainer width="100%" height={60}>
                <AreaChart data={CHART_DATA} margin={{ top: 4, right: 0, bottom: 0, left: 0 }}>
                  <defs>
                    <linearGradient id="heroAreaGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%"   stopColor="#0A0A0A" stopOpacity={0.15} />
                      <stop offset="100%" stopColor="#0A0A0A" stopOpacity={0}    />
                    </linearGradient>
                  </defs>
                  <Area
                    type="monotone"
                    dataKey="v"
                    stroke="#0A0A0A"
                    strokeWidth={2}
                    fill="url(#heroAreaGrad)"
                    dot={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4, padding: '0 2px' }}>
                <span style={{ ...s.mono, fontSize: 10, color: '#9CA3AF' }}>30D Performance</span>
                <span style={{ ...s.mono, fontSize: 10, color: '#16A34A' }}>+4.28%</span>
              </div>
            </div>

            {/* ── Watchlist ────────────────────────────────────────────── */}
            <div>
              <div style={{ ...s.mono, fontSize: 10, color: '#9CA3AF', letterSpacing: '0.1em', marginBottom: 8 }}>
                WATCHLIST
              </div>
              {ASSETS.slice(0, 4).map((asset, idx) => (
                <div key={asset.ticker} style={{
                  display: 'flex',
                  alignItems: 'center',
                  padding: '5px 8px',
                  borderRadius: 18,
                  borderBottom: idx < ASSETS.length - 1 ? '1px solid rgba(0,0,0,0.06)' : 'none',
                  background: flash.idx === idx
                    ? (flash.type === 'green' ? 'rgba(22,163,74,0.08)' : 'rgba(220,38,38,0.08)')
                    : 'transparent',
                  transition: 'background-color 600ms ease',
                }}>
                  {/* Ticker */}
                  <span style={{ ...s.mono, fontSize: 12, fontWeight: 600, color: '#0A0A0A', width: 44, flexShrink: 0 }}>
                    {asset.ticker}
                  </span>
                  {/* Name */}
                  <span style={{ ...s.dm, fontSize: 11, color: '#9CA3AF', flex: 1, marginLeft: 8 }}>
                    {asset.name}
                  </span>
                  {/* Sparkline */}
                  <div style={{ flexShrink: 0, marginRight: 12 }}>
                    <Spark data={asset.spark} color={asset.positive ? '#16A34A' : '#DC2626'} />
                  </div>
                  {/* Price + change */}
                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    <div style={{ ...s.mono, fontSize: 12, color: '#0A0A0A' }}>{asset.price}</div>
                    <div style={{ ...s.dm, fontSize: 11, color: asset.positive ? '#16A34A' : '#DC2626' }}>{asset.change}</div>
                  </div>
                </div>
              ))}
            </div>

            {/* ── Anomaly alert ────────────────────────────────────────── */}
            <div style={{
              background: 'rgba(220,38,38,0.06)',
              border: '1px solid rgba(220,38,38,0.2)',
              borderRadius: 14,
              padding: '7px 12px',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
            }}>
              <AlertTriangle
                size={14}
                color="#DC2626"
                style={{ flexShrink: 0, animation: 'alert-icon-pulse 2s ease-in-out infinite' }}
              />
              <div style={{ flex: 1 }}>
                <div style={{ ...s.mono, fontSize: 10, color: '#DC2626', letterSpacing: '0.08em' }}>
                  ANOMALY DETECTED
                </div>
                <div style={{ ...s.dm, fontSize: 11, color: '#4B5563', marginTop: 2 }}>
                  TSLA — Volume spike +847% vs 20D avg
                </div>
              </div>
              <div style={{
                background: 'rgba(220,38,38,0.1)',
                border: '1px solid rgba(220,38,38,0.25)',
                borderRadius: 8,
                padding: '3px 8px',
                ...s.mono,
                fontSize: 9,
                color: '#DC2626',
                flexShrink: 0,
              }}>
                HIGH
              </div>
            </div>

          </div>{/* end card body */}
        </div>{/* end main card */}

        {/* ── Floating badge 1 — Decision Challenge Ready ──────────────── */}
        <div style={{
          position: 'absolute',
          top: -12,
          right: 24,
          zIndex: 10,
          background: '#FFFFFF',
          border: '1px solid rgba(0,0,0,0.12)',
          borderRadius: 100,
          padding: '6px 14px',
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          animation: 'float-badge-a 3s ease-in-out infinite',
          whiteSpace: 'nowrap',
          boxShadow: '0 4px 20px rgba(0,0,0,0.08)',
        }}>
          <div style={{ width: 7, height: 7, borderRadius: '50%', background: '#0A0A0A', animation: 'pulse-ring 2s ease infinite', flexShrink: 0 }} />
          <span style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 12, color: '#0A0A0A' }}>
            Decision Challenge Ready
          </span>
        </div>

        {/* ── Floating badge 2 — Optimization Ready ───────────────────── */}
        <div style={{
          position: 'absolute',
          bottom: -16,
          left: 16,
          zIndex: 10,
          background: '#FFFFFF',
          border: '1px solid rgba(0,0,0,0.12)',
          borderRadius: 18,
          padding: '10px 16px',
          animation: 'float-badge-b 3.5s ease-in-out infinite',
          animationDelay: '1.5s',
          boxShadow: '0 4px 20px rgba(0,0,0,0.08)',
        }}>
          <div style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 11, color: '#9CA3AF', marginBottom: 3 }}>
            Optimization Ready
          </div>
          <div style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 13, fontWeight: 600, color: '#16A34A' }}>
            +0.48 Sharpe Improvement
          </div>
        </div>

      </div>{/* end tilt wrapper */}
    </div>
  );
}
