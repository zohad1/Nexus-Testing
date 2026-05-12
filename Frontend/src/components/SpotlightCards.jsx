import { useState, useRef, useCallback } from 'react';
import { BarChart3, Brain, AlertTriangle, Zap, TrendingUp, Activity, ArrowRight } from 'lucide-react';
import { useIntersectionObserver } from '../hooks/useIntersectionObserver';

const CARDS = [
  {
    number: '01',
    accent: '#0A0A0A',
    icon: BarChart3,
    title: 'Unified Market Hub',
    description: 'Real-time aggregation across equities, ETFs, and macro indicators. Every signal ranked by priority. No more tab-switching between fragmented tools.',
  },
  {
    number: '02',
    accent: '#0E7490',
    icon: Brain,
    title: 'Sentiment Engine',
    description: 'FinBERT NLP processes thousands of news sources per minute. Sentiment shifts are detected before price reacts — giving you a measurable edge.',
  },
  {
    number: '03',
    accent: '#DC2626',
    icon: AlertTriangle,
    title: 'Anomaly Detection',
    description: 'Isolation Forest models monitor your entire portfolio 24/7. Volume spikes, correlation breakdowns, statistical outliers — surfaced before they escalate.',
  },
  {
    number: '04',
    accent: '#D97706',
    icon: Zap,
    title: 'Decision Challenge',
    description: 'Every trade proposal is stress-tested by AI. Historical analogues, back-test outcomes, and alternatives are surfaced before you commit a single dollar.',
  },
  {
    number: '05',
    accent: '#16A34A',
    icon: TrendingUp,
    title: 'Portfolio Optimization',
    description: 'Modern Portfolio Theory meets ML. Continuous rebalancing suggestions with quantified Sharpe improvement and VaR reduction — computed in seconds.',
  },
  {
    number: '06',
    accent: '#7C3AED',
    icon: Activity,
    title: 'Predictive Analytics',
    description: 'LSTM and Prophet forecasting with calibrated confidence intervals. Not a prediction — a probabilistic lens, honestly presented with tracked accuracy.',
  },
];

/* ─── Single spotlight card ─────────────────────────────────────────────── */
function SpotlightCard({ card, index, hoveredIndex, onMouseEnter, onMouseLeave, sectionVisible }) {
  const cardRef = useRef(null);
  const [mouse, setMouse] = useState({ x: -999, y: -999 });
  const [isHovered, setIsHovered] = useState(false);
  const { accent, icon: Icon, number, title, description } = card;

  const handleMouseMove = useCallback((e) => {
    const rect = cardRef.current?.getBoundingClientRect();
    if (!rect) return;
    setMouse({ x: e.clientX - rect.left, y: e.clientY - rect.top });
  }, []);

  const handleEnter = useCallback(() => {
    setIsHovered(true);
    onMouseEnter(index);
  }, [index, onMouseEnter]);

  const handleLeave = useCallback(() => {
    setIsHovered(false);
    setMouse({ x: -999, y: -999 });
    onMouseLeave();
  }, [onMouseLeave]);

  const isDimmed = hoveredIndex !== null && hoveredIndex !== index;
  const isActive = hoveredIndex === index;

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseEnter={handleEnter}
      onMouseLeave={handleLeave}
      style={{
        position: 'relative',
        overflow: 'hidden',
        background: '#FFFFFF',
        cursor: 'default',
        opacity: sectionVisible
          ? (isDimmed ? 0.35 : 1)
          : 0,
        transform: sectionVisible
          ? (isActive ? 'scale(1.01) translateY(-4px)' : 'scale(1) translateY(0)')
          : 'translateY(32px)',
        transition: sectionVisible
          ? `opacity 400ms ease, transform 400ms cubic-bezier(0.16,1,0.3,1), box-shadow 300ms ease`
          : `opacity 0.6s cubic-bezier(0.16,1,0.3,1) ${index * 0.08}s, transform 0.6s cubic-bezier(0.16,1,0.3,1) ${index * 0.08}s`,
        transitionDelay: sectionVisible && !isDimmed && !isActive
          ? `${index * 0.08}s`
          : undefined,
      }}
    >
      {/* Spotlight gradient layer */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          zIndex: 1,
          background: `radial-gradient(600px circle at ${mouse.x}px ${mouse.y}px, ${accent}18, transparent 70%)`,
          opacity: isHovered ? 1 : 0,
          transition: 'opacity 300ms ease',
        }}
      />

      {/* Border glow layer */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          zIndex: 2,
          boxShadow: isHovered ? `inset 0 0 0 1px ${accent}40` : 'inset 0 0 0 1px transparent',
          transition: 'box-shadow 300ms ease',
        }}
      />

      {/* Card content */}
      <div style={{ position: 'relative', zIndex: 3, padding: '40px 36px' }}>
        {/* Icon */}
        <div style={{
          width: 48,
          height: 48,
          borderRadius: 16,
          background: isHovered ? `${accent}25` : `${accent}15`,
          border: `1px solid ${isHovered ? `${accent}50` : `${accent}30`}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transition: 'background 300ms ease, border-color 300ms ease',
          flexShrink: 0,
        }}>
          <Icon size={22} color={accent} />
        </div>

        {/* Number */}
        <span style={{
          display: 'block',
          fontFamily: "'JetBrains Mono', monospace",
          fontSize: 11,
          color: accent,
          opacity: 0.7,
          letterSpacing: '0.1em',
          marginTop: 28,
        }}>
          {number}
        </span>

        {/* Title */}
        <div style={{
          fontFamily: "'Syne', sans-serif",
          fontSize: 21,
          fontWeight: 700,
          color: 'var(--text-primary)',
          lineHeight: 1.2,
          marginTop: 12,
        }}>
          {title}
        </div>

        {/* Description */}
        <p style={{
          fontFamily: "'DM Sans', sans-serif",
          fontSize: 14,
          color: 'var(--text-secondary)',
          lineHeight: 1.75,
          marginTop: 14,
          marginBottom: 0,
        }}>
          {description}
        </p>

        {/* Bottom accent line */}
        <div style={{
          height: 1,
          background: `linear-gradient(90deg, ${accent}40, transparent)`,
          marginTop: 28,
        }} />

        {/* Explore link */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          marginTop: 16,
          fontFamily: "'DM Sans', sans-serif",
          fontSize: 13,
          color: accent,
          opacity: isHovered ? 1 : 0.7,
          transition: 'opacity 300ms ease',
        }}>
          <span>Explore module</span>
          <ArrowRight
            size={14}
            style={{
              transform: isHovered ? 'translateX(6px)' : 'translateX(0)',
              transition: 'transform 300ms ease',
            }}
          />
        </div>
      </div>
    </div>
  );
}

/* ─── SpotlightCards section ─────────────────────────────────────────────── */
export default function SpotlightCards() {
  const [hoveredIndex, setHoveredIndex] = useState(null);
  const [sectionRef, sectionVisible] = useIntersectionObserver({ threshold: 0.1 });

  const handleMouseEnter = useCallback((index) => setHoveredIndex(index), []);
  const handleMouseLeave = useCallback(() => setHoveredIndex(null), []);

  return (
    <section style={{ padding: '120px 40px', background: 'transparent' }}>
      <div style={{ maxWidth: 1200, margin: '0 auto' }}>

        {/* Section header */}
        <div style={{ textAlign: 'center', marginBottom: 64 }}>
          <span style={{
            fontFamily: "'DM Sans', sans-serif",
            fontSize: 11,
            color: 'var(--accent-cyan)',
            letterSpacing: '0.15em',
            textTransform: 'uppercase',
            display: 'block',
          }}>
            Intelligence Modules
          </span>
          <h2 style={{
            fontFamily: "'Syne', sans-serif",
            fontSize: 'clamp(32px, 5vw, 52px)',
            fontWeight: 700,
            color: 'var(--text-primary)',
            letterSpacing: '-0.02em',
            lineHeight: 1.1,
            marginTop: 16,
          }}>
            Six AI engines. One platform.
          </h2>
          <p style={{
            fontFamily: "'DM Sans', sans-serif",
            fontSize: 16,
            color: 'var(--text-secondary)',
            marginTop: 12,
            lineHeight: 1.6,
          }}>
            Each module independently powerful. Together, unstoppable.
          </p>
        </div>

        {/* Grid */}
        <div
          ref={sectionRef}
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: '1.5px',
            background: 'rgba(0,0,0,0.08)',
          }}
        >
          {CARDS.map((card, i) => (
            <SpotlightCard
              key={card.number}
              card={card}
              index={i}
              hoveredIndex={hoveredIndex}
              onMouseEnter={handleMouseEnter}
              onMouseLeave={handleMouseLeave}
              sectionVisible={sectionVisible}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
