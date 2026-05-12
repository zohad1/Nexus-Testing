import { useState, useEffect, useRef, useCallback } from 'react';

/* ── Deterministic pseudo-random ─────────────────────────────────────────── */
function makeRand(seed = 42) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) & 0xffffffff;
    return (s >>> 0) / 0xffffffff;
  };
}

/* ── Generate BTC-like candle data (72k → dip → 80k+) ───────────────────── */
function generateCandles() {
  const rand = makeRand(77);
  const candles = [];
  let price = 72000;

  // Phase 1: slight rise 0–12
  // Phase 2: dip 13–24
  // Phase 3: recovery+rally 25–39

  const trend = (i) => {
    if (i < 13)  return 120;
    if (i < 25)  return -280;
    return 360;
  };

  for (let i = 0; i < 40; i++) {
    const drift = trend(i);
    const open  = price;
    const move  = drift + (rand() * 900 - 400);
    const close = open + move;
    const high  = Math.max(open, close) + rand() * 600 + 80;
    const low   = Math.min(open, close) - rand() * 600 - 80;
    price = close;
    candles.push({
      i,
      open:  Math.round(open),
      close: Math.round(close),
      high:  Math.round(high),
      low:   Math.round(low),
      vol:   Math.floor(800 + rand() * 1200),
      anomaly: [8, 22, 33].includes(i),
    });
  }

  // Normalise final close to ~80 200
  const last  = candles[39].close;
  const drift = (80200 - last) / 40;
  candles.forEach((c, i) => {
    const adj = Math.round(drift * (i + 1));
    c.open  += adj;
    c.close += adj;
    c.high  += adj;
    c.low   += adj;
  });

  // 14-period SMA
  return candles.map((c, i) => {
    const slice = candles.slice(Math.max(0, i - 13), i + 1);
    c.sma = Math.round(slice.reduce((a, x) => a + x.close, 0) / slice.length);
    c.bull = c.close >= c.open;
    return c;
  });
}

const CANDLES = generateCandles();

/* ── SVG helpers ─────────────────────────────────────────────────────────── */
const CHART_W   = 420;
const CHART_H   = 200;
const PAD_L     = 0;
const PAD_R     = 8;
const PAD_T     = 12;
const PAD_B     = 28;
const PLOT_W    = CHART_W - PAD_L - PAD_R;
const PLOT_H    = CHART_H - PAD_T - PAD_B;

function mapY(price, minP, maxP) {
  return PAD_T + PLOT_H - ((price - minP) / (maxP - minP)) * PLOT_H;
}

function CandlestickChart({ visible }) {
  const shown   = CANDLES.slice(0, Math.max(visible, 1));
  const allHigh = shown.map(c => c.high);
  const allLow  = shown.map(c => c.low);
  const minP    = Math.min(...allLow)  - 400;
  const maxP    = Math.max(...allHigh) + 400;

  const n       = CANDLES.length;
  const candleW = PLOT_W / n;
  const bodyPad = candleW * 0.18;

  // SMA polyline
  const smaPoints = CANDLES.slice(0, visible)
    .map((c, i) => {
      const cx = PAD_L + (i + 0.5) * candleW;
      return `${cx},${mapY(c.sma, minP, maxP)}`;
    })
    .join(' ');

  // Grid Y lines (4 evenly spaced price labels)
  const gridPrices = Array.from({ length: 4 }, (_, i) =>
    minP + ((maxP - minP) * (i + 1)) / 5
  );

  return (
    <svg width="100%" viewBox={`0 0 ${CHART_W} ${CHART_H}`} style={{ overflow: 'visible' }}>
      <defs>
        <linearGradient id="hc-sma-grad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%"   stopColor="#6366f1" />
          <stop offset="100%" stopColor="#8b5cf6" />
        </linearGradient>
        <filter id="hc-glow">
          <feGaussianBlur stdDeviation="2" result="blur" />
          <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
      </defs>

      {/* Grid lines */}
      {gridPrices.map((p, idx) => {
        const y = mapY(p, minP, maxP);
        return (
          <g key={idx}>
            <line
              x1={PAD_L} y1={y} x2={CHART_W - PAD_R} y2={y}
              stroke="rgba(0,0,0,0.06)" strokeWidth={1}
            />
            <text
              x={CHART_W - PAD_R + 2} y={y + 3.5}
              fontSize={7} fill="rgba(0,0,0,0.3)"
              fontFamily="'JetBrains Mono',monospace"
            >
              {(p / 1000).toFixed(0)}k
            </text>
          </g>
        );
      })}

      {/* Volume bars */}
      {CANDLES.slice(0, visible).map((c, i) => {
        const cx  = PAD_L + (i + 0.5) * candleW;
        const bw  = candleW * 0.6;
        const bh  = (c.vol / 2000) * 18;
        const by  = CHART_H - PAD_B - bh + 2;
        return (
          <rect
            key={`vol-${i}`}
            x={cx - bw / 2} y={by}
            width={bw} height={bh}
            fill={c.bull ? 'rgba(22,163,74,0.15)' : 'rgba(220,38,38,0.15)'}
            rx={1}
          />
        );
      })}

      {/* Candle bodies + wicks */}
      {CANDLES.slice(0, visible).map((c, i) => {
        const cx     = PAD_L + (i + 0.5) * candleW;
        const bLeft  = cx - candleW / 2 + bodyPad;
        const bRight = cx + candleW / 2 - bodyPad;
        const bW     = bRight - bLeft;
        const openY  = mapY(c.open,  minP, maxP);
        const closeY = mapY(c.close, minP, maxP);
        const highY  = mapY(c.high,  minP, maxP);
        const lowY   = mapY(c.low,   minP, maxP);
        const bodyTop = Math.min(openY, closeY);
        const bodyH   = Math.max(Math.abs(closeY - openY), 1.5);
        const color   = c.bull ? '#16A34A' : '#DC2626';

        return (
          <g key={`c-${i}`}>
            {/* Wick */}
            <line x1={cx} y1={highY} x2={cx} y2={lowY}
              stroke={color} strokeWidth={1} opacity={0.7} />
            {/* Body */}
            <rect
              x={bLeft} y={bodyTop} width={bW} height={bodyH}
              fill={color} opacity={0.85} rx={0.5}
            />
            {/* Anomaly dot */}
            {c.anomaly && (
              <g>
                <circle cx={cx} cy={highY - 8} r={3}
                  fill="#F59E0B" filter="url(#hc-glow)" />
                <circle cx={cx} cy={highY - 8} r={6}
                  fill="none" stroke="#F59E0B" strokeWidth={1} opacity={0.4} />
              </g>
            )}
          </g>
        );
      })}

      {/* SMA line */}
      {visible > 1 && (
        <>
          <polyline
            points={smaPoints}
            fill="none"
            stroke="#c4b5fd"
            strokeWidth={3}
            opacity={0.3}
          />
          <polyline
            points={smaPoints}
            fill="none"
            stroke="url(#hc-sma-grad)"
            strokeWidth={1.5}
            opacity={0.9}
          />
        </>
      )}

      {/* X-axis labels */}
      {[0, 9, 19, 29, 39].map(idx => {
        if (idx >= visible) return null;
        const c  = CANDLES[idx];
        const cx = PAD_L + (idx + 0.5) * candleW;
        const labels = ['72k', '73k', '75k', '78k', '80k'];
        return (
          <text
            key={`xl-${idx}`}
            x={cx} y={CHART_H - 4}
            fontSize={7} fill="rgba(0,0,0,0.3)"
            textAnchor="middle"
            fontFamily="'JetBrains Mono',monospace"
          >
            {labels[[0, 9, 19, 29, 39].indexOf(idx)]}
          </text>
        );
      })}
    </svg>
  );
}

/* ── AI Signal sidebar cards ─────────────────────────────────────────────── */
const SIGNAL_CARDS = [
  {
    symbol: 'BTC',
    name:   'Bitcoin',
    price:  '$80,214',
    change: '+3.2%',
    bull:   true,
    signal: 'STRONG BUY',
    sigColor: '#16A34A',
    dots:   [1, 1, 1, 1, 0],
    bar:    82,
  },
  {
    symbol: 'ETH',
    name:   'Ethereum',
    price:  '$3,841',
    change: '+1.8%',
    bull:   true,
    signal: 'BUY',
    sigColor: '#16A34A',
    dots:   [1, 1, 1, 0, 0],
    bar:    61,
  },
  {
    symbol: 'SOL',
    name:   'Solana',
    price:  '$182.40',
    change: '-0.6%',
    bull:   false,
    signal: 'NEUTRAL',
    sigColor: '#D97706',
    dots:   [1, 1, 0, 0, 0],
    bar:    44,
  },
];

const TICKER_ITEMS = [
  { sym: 'BTC/USDT', val: '$80,214', chg: '+3.2%',  up: true  },
  { sym: 'ETH/USDT', val: '$3,841',  chg: '+1.8%',  up: true  },
  { sym: 'SOL/USDT', val: '$182.40', chg: '-0.6%',  up: false },
  { sym: 'BNB/USDT', val: '$612.50', chg: '+0.9%',  up: true  },
  { sym: 'XRP/USDT', val: '$0.5820', chg: '+2.1%',  up: true  },
  { sym: 'ADA/USDT', val: '$0.4430', chg: '-1.2%',  up: false },
  { sym: 'DOGE/USD', val: '$0.1620', chg: '+4.5%',  up: true  },
  { sym: 'AVAX/USD', val: '$35.60',  chg: '+2.7%',  up: true  },
];

/* ── Main component ──────────────────────────────────────────────────────── */
export default function HeroChart() {
  const wrapRef  = useRef(null);
  const raf      = useRef(null);
  const tilt     = useRef({ x: 0, y: 0 });
  const target   = useRef({ x: 0, y: 0 });

  const [visible,  setVisible]  = useState(0);
  const [cardIn,   setCardIn]   = useState(false);
  const [tiltCSS,  setTiltCSS]  = useState('perspective(1200px) rotateX(4deg) rotateY(-4deg)');
  const [liveTime, setLiveTime] = useState('');

  // Candle draw-in animation
  useEffect(() => {
    let n = 0;
    const iv = setInterval(() => {
      n++;
      setVisible(n);
      if (n >= CANDLES.length) {
        clearInterval(iv);
        setTimeout(() => setCardIn(true), 200);
      }
    }, 48);
    return () => clearInterval(iv);
  }, []);

  // Live clock
  useEffect(() => {
    const tick = () => {
      const d = new Date();
      setLiveTime(d.toLocaleTimeString('en-US', { hour12: false }));
    };
    tick();
    const iv = setInterval(tick, 1000);
    return () => clearInterval(iv);
  }, []);

  // Mouse-move 3D tilt
  const onMouseMove = useCallback((e) => {
    const rect = wrapRef.current?.getBoundingClientRect();
    if (!rect) return;
    const mx = (e.clientX - rect.left) / rect.width  - 0.5;
    const my = (e.clientY - rect.top)  / rect.height - 0.5;
    target.current = { x: -my * 3, y: mx * 5 };
  }, []);

  const onMouseLeave = useCallback(() => {
    target.current = { x: 4, y: -4 };
  }, []);

  useEffect(() => {
    const loop = () => {
      const dx = target.current.x - tilt.current.x;
      const dy = target.current.y - tilt.current.y;
      tilt.current.x += dx * 0.08;
      tilt.current.y += dy * 0.08;
      setTiltCSS(
        `perspective(1200px) rotateX(${tilt.current.x.toFixed(2)}deg) rotateY(${tilt.current.y.toFixed(2)}deg)`
      );
      raf.current = requestAnimationFrame(loop);
    };
    // initial target
    target.current = { x: 4, y: -4 };
    raf.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf.current);
  }, []);

  return (
    <div
      ref={wrapRef}
      onMouseMove={onMouseMove}
      onMouseLeave={onMouseLeave}
      style={{
        width:        '100%',
        maxWidth:     680,
        background:   '#FFFFFF',
        borderRadius: 16,
        boxShadow:    '0 32px 80px rgba(0,0,0,0.12)',
        transform:    tiltCSS,
        willChange:   'transform',
        overflow:     'hidden',
        userSelect:   'none',
        fontFamily:   "'Inter', system-ui, sans-serif",
      }}
    >
      {/* ── Top bar ───────────────────────────────────────────────────── */}
      <div style={{
        display:        'flex',
        alignItems:     'center',
        justifyContent: 'space-between',
        padding:        '10px 16px',
        borderBottom:   '1px solid rgba(0,0,0,0.07)',
        background:     '#FAFAFA',
      }}>
        {/* macOS dots */}
        <div style={{ display: 'flex', gap: 6 }}>
          {['#FF5F57','#FEBC2E','#28C840'].map((c, i) => (
            <div key={i} style={{ width: 10, height: 10, borderRadius: '50%', background: c }} />
          ))}
        </div>

        {/* Center: logo + pair */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 22, height: 22, borderRadius: 6,
            background: 'linear-gradient(135deg,#1a1a1a,#404040)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <span style={{ color: '#fff', fontSize: 10, fontWeight: 700 }}>N</span>
          </div>
          <span style={{ fontSize: 12, fontWeight: 600, color: '#0A0A0A', letterSpacing: 0.3 }}>
            NEXUS
          </span>
          <span style={{ fontSize: 11, color: '#9CA3AF', fontFamily: "'JetBrains Mono',monospace" }}>
            BTC/USDT
          </span>
        </div>

        {/* Right: price + LIVE pill */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 13, fontWeight: 700, color: '#0A0A0A', fontFamily: "'JetBrains Mono',monospace" }}>
            $80,214
          </span>
          <span style={{ color: '#16A34A', fontSize: 11, fontWeight: 600 }}>+3.2%</span>
          <div style={{
            display: 'flex', alignItems: 'center', gap: 4,
            background: 'rgba(220,38,38,0.08)', border: '1px solid rgba(220,38,38,0.2)',
            borderRadius: 20, padding: '2px 7px',
          }}>
            <div style={{
              width: 5, height: 5, borderRadius: '50%', background: '#DC2626',
              animation: 'hc-pulse 1.4s ease-in-out infinite',
            }} />
            <span style={{ fontSize: 9, fontWeight: 700, color: '#DC2626', letterSpacing: 0.8 }}>
              LIVE
            </span>
          </div>
        </div>
      </div>

      {/* ── Body: chart + sidebar ──────────────────────────────────────── */}
      <div style={{ display: 'flex' }}>

        {/* Chart column */}
        <div style={{ flex: 1, padding: '12px 8px 4px 14px', minWidth: 0 }}>

          {/* Timeframe tabs */}
          <div style={{ display: 'flex', gap: 2, marginBottom: 8 }}>
            {['15m','1H','4H','1D'].map(tf => (
              <button key={tf} style={{
                fontSize: 9, fontWeight: 600,
                padding: '3px 7px', borderRadius: 5, border: 'none', cursor: 'pointer',
                background: tf === '4H' ? '#0A0A0A' : 'transparent',
                color:      tf === '4H' ? '#fff'   : '#9CA3AF',
                fontFamily: "'JetBrains Mono',monospace",
                letterSpacing: 0.5,
              }}>
                {tf}
              </button>
            ))}
            <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 4 }}>
              <div style={{
                width: 5, height: 5, borderRadius: '50%', background: '#6366f1',
                animation: 'hc-pulse 2s ease-in-out infinite',
              }} />
              <span style={{ fontSize: 8, color: '#6366f1', fontFamily: "'JetBrains Mono',monospace", letterSpacing: 0.5 }}>
                AI ACTIVE
              </span>
            </div>
          </div>

          {/* SVG Chart */}
          <div style={{ position: 'relative' }}>
            <CandlestickChart visible={visible} />

            {/* Anomaly tooltip */}
            {visible > 22 && (
              <div style={{
                position: 'absolute',
                top: '18%', left: '52%',
                background: 'rgba(245,158,11,0.92)',
                borderRadius: 8,
                padding: '5px 8px',
                fontSize: 8,
                fontWeight: 700,
                color: '#fff',
                letterSpacing: 0.5,
                backdropFilter: 'blur(4px)',
                whiteSpace: 'nowrap',
                animation: 'hc-fadein 0.4s ease',
                pointerEvents: 'none',
              }}>
                ⚠ ANOMALY · Score 0.91
                <div style={{ width: 0, height: 0,
                  borderLeft: '5px solid transparent',
                  borderRight: '5px solid transparent',
                  borderTop: '5px solid rgba(245,158,11,0.92)',
                  position: 'absolute', bottom: -5, left: '50%', transform: 'translateX(-50%)',
                }} />
              </div>
            )}
          </div>

          {/* Legend */}
          <div style={{ display: 'flex', gap: 12, marginTop: 4, paddingLeft: 2 }}>
            {[
              { color: '#16A34A', label: 'Bullish' },
              { color: '#DC2626', label: 'Bearish' },
              { color: '#6366f1', label: 'SMA-14'  },
              { color: '#F59E0B', label: 'Anomaly' },
            ].map(l => (
              <div key={l.label} style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
                <div style={{ width: l.label === 'SMA-14' ? 12 : 6,
                              height: l.label === 'SMA-14' ? 2  : 6,
                              borderRadius: l.label === 'SMA-14' ? 1 : '50%',
                              background: l.color }} />
                <span style={{ fontSize: 8, color: '#9CA3AF' }}>{l.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Sidebar */}
        <div style={{
          width: 168, borderLeft: '1px solid rgba(0,0,0,0.07)',
          padding: '12px 10px', display: 'flex', flexDirection: 'column', gap: 6,
        }}>

          <div style={{ fontSize: 8, fontWeight: 700, color: '#9CA3AF', letterSpacing: 1, marginBottom: 2 }}>
            AI SIGNALS
          </div>

          {SIGNAL_CARDS.map((card, idx) => (
            <div
              key={card.symbol}
              style={{
                background:   '#FAFAFA',
                borderRadius: 10,
                padding:      '8px 9px',
                border:       '1px solid rgba(0,0,0,0.07)',
                transform:    cardIn ? 'translateX(0)' : 'translateX(20px)',
                opacity:      cardIn ? 1 : 0,
                transition:   `transform 0.4s cubic-bezier(.22,.97,.58,1) ${idx * 80}ms, opacity 0.4s ease ${idx * 80}ms`,
              }}
            >
              {/* Symbol row */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 }}>
                <div>
                  <div style={{ fontSize: 10, fontWeight: 700, color: '#0A0A0A' }}>{card.symbol}</div>
                  <div style={{ fontSize: 8, color: '#9CA3AF' }}>{card.name}</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: 9, fontWeight: 700, fontFamily: "'JetBrains Mono',monospace", color: '#0A0A0A' }}>
                    {card.price}
                  </div>
                  <div style={{ fontSize: 8, color: card.bull ? '#16A34A' : '#DC2626', fontWeight: 600 }}>
                    {card.change}
                  </div>
                </div>
              </div>

              {/* Model consensus dots */}
              <div style={{ display: 'flex', gap: 3, marginBottom: 5 }}>
                {card.dots.map((on, di) => (
                  <div key={di} style={{
                    width: 6, height: 6, borderRadius: '50%',
                    background: on ? card.sigColor : 'rgba(0,0,0,0.1)',
                  }} />
                ))}
              </div>

              {/* Signal label + bar */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 3 }}>
                <span style={{ fontSize: 8, fontWeight: 700, color: card.sigColor, letterSpacing: 0.4 }}>
                  {card.signal}
                </span>
                <span style={{ fontSize: 7, color: '#9CA3AF' }}>{card.bar}%</span>
              </div>
              <div style={{ height: 3, borderRadius: 2, background: 'rgba(0,0,0,0.07)', overflow: 'hidden' }}>
                <div style={{
                  height: '100%', width: cardIn ? `${card.bar}%` : '0%',
                  background: card.sigColor,
                  borderRadius: 2,
                  transition: `width 0.6s cubic-bezier(.22,.97,.58,1) ${0.3 + idx * 0.1}s`,
                }} />
              </div>
            </div>
          ))}

          {/* Portfolio mini */}
          <div style={{
            marginTop: 4,
            background:   'linear-gradient(135deg,#0A0A0A,#1a1a1a)',
            borderRadius: 10,
            padding:      '8px 9px',
            transform:    cardIn ? 'translateY(0)' : 'translateY(12px)',
            opacity:      cardIn ? 1 : 0,
            transition:   'transform 0.4s ease 0.36s, opacity 0.4s ease 0.36s',
          }}>
            <div style={{ fontSize: 8, fontWeight: 700, color: 'rgba(255,255,255,0.4)', letterSpacing: 0.8, marginBottom: 5 }}>
              PORTFOLIO
            </div>
            <div style={{ fontSize: 16, fontWeight: 800, color: '#fff', fontFamily: "'JetBrains Mono',monospace", marginBottom: 2 }}>
              $24,831
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <span style={{ fontSize: 9, color: '#4ade80', fontWeight: 700 }}>+$1,240</span>
              <span style={{ fontSize: 8, color: 'rgba(255,255,255,0.35)' }}>today</span>
            </div>
            {/* Mini sparkline */}
            <svg width="100%" height="24" style={{ marginTop: 6 }} viewBox="0 0 148 24">
              <polyline
                points="0,20 18,16 36,18 54,12 72,14 90,8 108,10 126,4 148,2"
                fill="none" stroke="#4ade80" strokeWidth={1.5} opacity={0.7}
              />
              <polyline
                points="0,24 0,20 18,16 36,18 54,12 72,14 90,8 108,10 126,4 148,2 148,24"
                fill="rgba(74,222,128,0.08)"
              />
            </svg>
          </div>

        </div>
      </div>

      {/* ── Ticker marquee ────────────────────────────────────────────── */}
      <div style={{
        borderTop: '1px solid rgba(0,0,0,0.07)',
        background: '#FAFAFA',
        overflow: 'hidden',
        height: 26,
        display: 'flex',
        alignItems: 'center',
      }}>
        <div style={{
          display: 'flex',
          gap: 0,
          animation: 'hc-marquee 22s linear infinite',
          whiteSpace: 'nowrap',
          willChange: 'transform',
        }}>
          {[...TICKER_ITEMS, ...TICKER_ITEMS].map((t, i) => (
            <div key={i} style={{
              display: 'inline-flex', alignItems: 'center', gap: 5,
              padding: '0 16px',
              borderRight: '1px solid rgba(0,0,0,0.06)',
            }}>
              <span style={{ fontSize: 9, fontWeight: 700, color: '#0A0A0A', fontFamily: "'JetBrains Mono',monospace" }}>
                {t.sym}
              </span>
              <span style={{ fontSize: 9, color: '#4B5563', fontFamily: "'JetBrains Mono',monospace" }}>
                {t.val}
              </span>
              <span style={{ fontSize: 9, fontWeight: 600, color: t.up ? '#16A34A' : '#DC2626' }}>
                {t.chg}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* ── CSS keyframes injected once ───────────────────────────────── */}
      <style>{`
        @keyframes hc-marquee {
          from { transform: translateX(0); }
          to   { transform: translateX(-50%); }
        }
        @keyframes hc-pulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50%       { opacity: 0.4; transform: scale(1.4); }
        }
        @keyframes hc-fadein {
          from { opacity: 0; transform: translateY(-4px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}
