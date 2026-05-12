import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import NumberFlow from '@number-flow/react';
import {
  ArrowRight, Play, Github, Twitter, Linkedin,
} from 'lucide-react';
import { useIntersectionObserver } from '../hooks/useIntersectionObserver';
import { pageVariants } from '../lib/animations';
import FeatureShowcase from '../components/FeatureShowcase';
import HeroChart from '../components/HeroChart';
import Footer from '../components/landing/Footer';

/* ─── Stat Item ─────────────────────────────────────────────────────────── */
function StatItem({ value, suffix = '', label, isVisible }) {
  const parsed = parseFloat(value);
  return (
    <div className="stat-item">
      <span className="stat-number">
        {isVisible ? (
          <NumberFlow
            value={parsed}
            format={{ maximumFractionDigits: Number.isInteger(parsed) ? 0 : 1 }}
          />
        ) : '0'}
        {suffix}
      </span>
      <span className="stat-label">{label}</span>
    </div>
  );
}

/* ─── Terminal (dark) ───────────────────────────────────────────────────── */
const TERM_LINES = [
  { text: '$ nexus-intelligence --connect --stream',                        color: 'rgba(255,255,255,0.3)' },
  { text: '✓ Connected to market data feed [Binance, CoinGecko, NewsAPI]', color: '#16A34A' },
  { text: '$ Loading LSTM sentiment engine [v2.1]...',                      color: 'rgba(255,255,255,0.3)' },
  { text: '✓ Sentiment engine active — processing 2,847 articles/min',     color: '#16A34A' },
  { text: '$ Scanning portfolio anomalies...',                              color: 'rgba(255,255,255,0.3)' },
  { text: '⚠ ANOMALY DETECTED — BTC volume spike +847% vs 20D avg',        color: '#F59E0B' },
  { text: '→ Anomaly score: 0.89 | Severity: HIGH | Alert dispatched',     color: '#22D3EE' },
  { text: '$ Optimization engine cycle...',                                 color: 'rgba(255,255,255,0.3)' },
  { text: '✓ Portfolio Sharpe: 0.94 → Suggested: 1.42 (+51.1%)',           color: '#16A34A' },
  { text: '$ Decision challenge — BTC LONG 0.5 coins queued',              color: 'rgba(255,255,255,0.6)' },
  { text: '→ Analyzing 23 historical analogues...',                        color: 'rgba(255,255,255,0.3)' },
  { text: '✓ Win rate: 67% | Avg return: +4.2% | Risk score: 4.1/10',     color: '#16A34A' },
];

function DarkTerminal() {
  const [visibleLines, setVisibleLines] = useState(0);
  const [ref, isVisible] = useIntersectionObserver({ threshold: 0.15 });
  const started = useRef(false);

  useEffect(() => {
    if (!isVisible || started.current) return;
    started.current = true;
    let i = 0;
    const interval = setInterval(() => {
      i++;
      setVisibleLines(i);
      if (i >= TERM_LINES.length) clearInterval(interval);
    }, 420);
    return () => clearInterval(interval);
  }, [isVisible]);

  return (
    <div ref={ref} style={{
      background:   '#0F0F0F',
      border:       '1px solid rgba(255,255,255,0.08)',
      borderRadius: 14,
      boxShadow:    '0 32px 80px rgba(0,0,0,0.6)',
      overflow:     'hidden',
    }}>
      {/* Title bar */}
      <div style={{
        background:   '#161616',
        borderBottom: '1px solid rgba(255,255,255,0.06)',
        padding:      '14px 20px',
        display:      'flex',
        alignItems:   'center',
        gap:          12,
      }}>
        <div style={{ display: 'flex', gap: 8 }}>
          {['#FF5F57','#FFBD2E','#28C840'].map(c => (
            <div key={c} style={{ width: 12, height: 12, borderRadius: '50%', background: c }} />
          ))}
        </div>
        <span style={{
          fontFamily: "'JetBrains Mono', monospace",
          fontSize:   13,
          color:      'rgba(255,255,255,0.3)',
          position:   'absolute',
          left:       '50%',
          transform:  'translateX(-50%)',
        }}>
          nexus-terminal — live
        </span>
      </div>

      {/* Body */}
      <div style={{ padding: '28px 32px', minHeight: 380 }}>
        {TERM_LINES.map((line, i) => (
          <div
            key={i}
            style={{
              fontFamily:  "'JetBrains Mono', monospace",
              fontSize:    13,
              lineHeight:  2.0,
              color:       line.color,
              opacity:     i < visibleLines ? 1 : 0,
              transform:   i < visibleLines ? 'translateY(0)' : 'translateY(4px)',
              transition:  'opacity 300ms ease, transform 300ms ease',
              whiteSpace:  'pre',
            }}
          >
            {line.text}
          </div>
        ))}
        {visibleLines >= TERM_LINES.length && (
          <div style={{
            display:     'inline-block',
            width:       10,
            height:      18,
            background:  '#16A34A',
            marginTop:   4,
            animation:   'term-blink 0.8s step-end infinite',
          }} />
        )}
      </div>
    </div>
  );
}

/* ─── Dark Metric Cards ──────────────────────────────────────────────────── */
function DarkMetricCards() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {/* BTC */}
      <motion.div
        initial={{ opacity: 0, x: 16 }}
        whileInView={{ opacity: 1, x: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.5, delay: 0.3, ease: [0.16, 1, 0.3, 1] }}
        style={{
          background:   'rgba(255,255,255,0.04)',
          border:       '1px solid rgba(255,255,255,0.08)',
          borderRadius: 10,
          padding:      '16px 20px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <span style={{ fontFamily: "'Inter', sans-serif", fontSize: 14, fontWeight: 700, color: '#FFFFFF' }}>BTC</span>
          <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 13, fontWeight: 700, color: '#16A34A' }}>+2.5%</span>
        </div>
        <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 11, color: 'rgba(255,255,255,0.35)' }}>
          Sentiment: BULLISH 0.89
        </div>
      </motion.div>

      {/* ETH — anomaly */}
      <motion.div
        initial={{ opacity: 0, x: 16 }}
        whileInView={{ opacity: 1, x: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.5, delay: 0.42, ease: [0.16, 1, 0.3, 1] }}
        style={{
          background:   'rgba(255,255,255,0.04)',
          border:       '1px solid rgba(220,38,38,0.25)',
          borderRadius: 10,
          padding:      '16px 20px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <span style={{ fontFamily: "'Inter', sans-serif", fontSize: 14, fontWeight: 700, color: '#FFFFFF' }}>ETH</span>
          <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 13, fontWeight: 700, color: '#DC2626' }}>−1.8%</span>
        </div>
        <div style={{
          display:      'inline-flex',
          alignItems:   'center',
          gap:          6,
          background:   'rgba(220,38,38,0.15)',
          border:       '1px solid rgba(220,38,38,0.3)',
          borderRadius: 4,
          padding:      '2px 8px',
        }}>
          <span style={{ width: 5, height: 5, borderRadius: '50%', background: '#DC2626', flexShrink: 0 }} />
          <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 10, fontWeight: 700, color: '#DC2626' }}>
            ANOMALY DETECTED
          </span>
        </div>
      </motion.div>

      {/* SOL */}
      <motion.div
        initial={{ opacity: 0, x: 16 }}
        whileInView={{ opacity: 1, x: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.5, delay: 0.54, ease: [0.16, 1, 0.3, 1] }}
        style={{
          background:   'rgba(255,255,255,0.04)',
          border:       '1px solid rgba(255,255,255,0.08)',
          borderRadius: 10,
          padding:      '16px 20px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <span style={{ fontFamily: "'Inter', sans-serif", fontSize: 14, fontWeight: 700, color: '#FFFFFF' }}>SOL</span>
          <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 13, fontWeight: 700, color: '#16A34A' }}>+4.2%</span>
        </div>
        <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 11, color: 'rgba(255,255,255,0.35)' }}>
          Sentiment: POSITIVE 0.76
        </div>
      </motion.div>
    </div>
  );
}

/* ─── Navbar ─────────────────────────────────────────────────────────────── */
const NAV_LINKS = [
  { label: 'Platform',     target: 'platform' },
  { label: 'Features',     target: 'features' },
  { label: 'Intelligence', target: 'intelligence' },
  { label: 'Enterprise',   target: 'enterprise' },
  { label: 'Pricing',      target: 'pricing' },
];

const scrollTo = (id) => {
  const el = document.getElementById(id);
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
};

function Navbar({ navigate }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <>
      <nav className="navbar">
        <div className="navbar-inner">
          <div className="nav-logo">
            NEXUS<sup>v1.0</sup>
          </div>
          <div className="nav-links">
            {NAV_LINKS.map(link => (
              <motion.button
                key={link.label}
                className="nav-link"
                onClick={() => scrollTo(link.target)}
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.99 }}
              >
                {link.label}
              </motion.button>
            ))}
          </div>
          <div className="nav-actions">
            <motion.button
              className="btn-ghost"
              onClick={() => navigate('/login')}
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.99 }}
            >
              Sign In
            </motion.button>
            <motion.button
              className="btn-primary"
              onClick={() => navigate('/get-started?plan=analyst')}
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.99 }}
            >
              Get Started
            </motion.button>
          </div>
          <button className="hamburger" onClick={() => setMobileOpen(o => !o)} aria-label="Menu">
            <span /><span /><span />
          </button>
        </div>
      </nav>
      <div className={`mobile-nav ${mobileOpen ? 'open' : ''}`}>
        {NAV_LINKS.map(link => (
          <button
            key={link.label}
            className="mobile-nav-link"
            onClick={() => { scrollTo(link.target); setMobileOpen(false); }}
          >
            {link.label}
          </button>
        ))}
        <div className="mobile-nav-actions">
          <motion.button
            className="btn-ghost"
            style={{ flex: 1 }}
            onClick={() => navigate('/login')}
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.99 }}
          >
            Sign In
          </motion.button>
          <motion.button
            className="btn-primary"
            style={{ flex: 2 }}
            onClick={() => navigate('/get-started')}
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.99 }}
          >
            Get Started
          </motion.button>
        </div>
      </div>
    </>
  );
}

/* ─── Platform card SVG icons ───────────────────────────────────────────── */
function IconAnomaly({ color }) {
  return (
    <svg width="32" height="32" viewBox="0 0 34 34" fill="none">
      <polyline points="1,20 7,20 10,12 13,24 17,6 20,28 23,18 27,18 33,18"
        stroke={color} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
function IconSentiment({ color }) {
  return (
    <svg width="32" height="32" viewBox="0 0 34 34" fill="none">
      <rect x="2"  y="20" width="5" height="12" rx="1" stroke={color} strokeWidth="1.6" />
      <rect x="10" y="13" width="5" height="19" rx="1" stroke={color} strokeWidth="1.6" />
      <rect x="18" y="8"  width="5" height="24" rx="1" stroke={color} strokeWidth="1.6" />
      <rect x="26" y="3"  width="5" height="29" rx="1" stroke={color} strokeWidth="1.6" />
      <polyline points="4.5,19 12.5,12 20.5,7 28.5,2" stroke={color} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="28.5" cy="2" r="2" fill={color} />
    </svg>
  );
}
function IconForecast({ color }) {
  return (
    <svg width="32" height="32" viewBox="0 0 34 34" fill="none">
      <polyline points="2,28 8,22 13,25 20,14 26,16 32,6" stroke={color} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="8"  cy="22" r="2" fill={color} />
      <circle cx="13" cy="25" r="2" fill={color} />
      <circle cx="20" cy="14" r="2" fill={color} />
      <circle cx="26" cy="16" r="2" fill={color} />
      <circle cx="32" cy="6"  r="2" fill={color} />
    </svg>
  );
}
function IconSignal({ color }) {
  return (
    <svg width="32" height="32" viewBox="0 0 34 34" fill="none">
      <path d="M17 28 L17 8" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
      <path d="M17 8 L12 14 M17 8 L22 14" stroke={color} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="10" cy="20" r="3" stroke={color} strokeWidth="1.6" />
      <circle cx="24" cy="20" r="3" stroke={color} strokeWidth="1.6" />
      <circle cx="17" cy="28" r="3" stroke={color} strokeWidth="1.6" />
      <line x1="13"   y1="20"   x2="10"   y2="20"   stroke={color} strokeWidth="1.2" />
      <line x1="24"   y1="23"   x2="19"   y2="26.5" stroke={color} strokeWidth="1.2" />
      <line x1="11"   y1="23"   x2="15.2" y2="26.5" stroke={color} strokeWidth="1.2" />
    </svg>
  );
}
function IconCandles({ color }) {
  return (
    <svg width="32" height="32" viewBox="0 0 34 34" fill="none">
      <line x1="6"  y1="4"  x2="6"  y2="8"  stroke={color} strokeWidth="1.4" strokeLinecap="round" />
      <rect x="3"  y="8"   width="6" height="12" rx="1" stroke={color} strokeWidth="1.4" />
      <line x1="6"  y1="20" x2="6"  y2="26" stroke={color} strokeWidth="1.4" strokeLinecap="round" />
      <line x1="17" y1="6"  x2="17" y2="11" stroke={color} strokeWidth="1.4" strokeLinecap="round" />
      <rect x="14" y="11"  width="6" height="10" rx="1" stroke={color} strokeWidth="1.4" />
      <line x1="17" y1="21" x2="17" y2="27" stroke={color} strokeWidth="1.4" strokeLinecap="round" />
      <line x1="28" y1="3"  x2="28" y2="9"  stroke={color} strokeWidth="1.4" strokeLinecap="round" />
      <rect x="25" y="9"   width="6" height="14" rx="1" stroke={color} strokeWidth="1.4" />
      <line x1="28" y1="23" x2="28" y2="30" stroke={color} strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}
function IconPortfolio({ color }) {
  return (
    <svg width="32" height="32" viewBox="0 0 34 34" fill="none">
      <circle cx="17" cy="17" r="14" stroke={color} strokeWidth="1.6" />
      <path d="M17 3 A14 14 0 0 1 31 17 L17 17 Z" stroke={color} strokeWidth="1.4" />
      <path d="M17 17 L31 17 A14 14 0 0 1 8.8 28.2 Z" stroke={color} strokeWidth="1.4" />
      <circle cx="17" cy="17" r="4" stroke={color} strokeWidth="1.4" />
    </svg>
  );
}

const PLATFORM_CARDS = [
  {
    num: '01', tag: 'MACHINE LEARNING', Icon: IconAnomaly,
    title: 'Anomaly Detection', subtitle: 'Isolation Forest · unsupervised',
    desc: 'Surfaces statistically improbable price and volume events the moment they emerge — before they show up on a chart.',
    statNum: '15', statUnit: 'min', statDesc: 'MEDIAN LEAD TIME VS. BREAKOUT',
  },
  {
    num: '02', tag: 'DEEP LEARNING', Icon: IconSentiment,
    title: 'Sentiment Intelligence', subtitle: 'LSTM neural network',
    desc: 'Reads crypto news and social streams in real time, scoring directional bias per asset on a continuous −1 to +1 axis.',
    statNum: '2,847', statUnit: 'articles', statDesc: 'INGESTED EVERY 24 HOURS',
  },
  {
    num: '03', tag: 'TIME SERIES', Icon: IconForecast,
    title: 'Price Forecasting', subtitle: 'Prophet · additive regression',
    desc: 'Decomposes trend, seasonality and event shocks to project forward distributions with calibrated confidence bands.',
    statNum: '14', statUnit: 'day', statDesc: 'FORWARD HORIZON, HOURLY RESOLUTION',
  },
  {
    num: '04', tag: 'SIGNAL GENERATION', Icon: IconSignal,
    title: 'AI Signal Engine', subtitle: 'Multi-model consensus',
    desc: 'STRONG signals require all three models to agree on direction simultaneously — eliminating false positives and noise.',
    statNum: '3', statUnit: 'models', statDesc: 'REQUIRED FOR STRONG SIGNAL',
  },
  {
    num: '05', tag: 'CHARTING', Icon: IconCandles,
    title: 'Technical Analysis', subtitle: 'Binance real-time data',
    desc: 'Professional candlestick charts across 8 timeframes. Write custom Python indicators and apply them to live charts instantly.',
    statNum: '1,000', statUnit: 'candles', statDesc: 'PER CHART VIEW',
  },
  {
    num: '06', tag: 'OPTIMIZATION', Icon: IconPortfolio,
    title: 'Portfolio Optimizer', subtitle: 'Markowitz efficient frontier',
    desc: 'Calculates the mathematically optimal allocation across your holdings to maximize Sharpe ratio given current market data.',
    statNum: 'Max', statUnit: 'Sharpe', statDesc: 'RISK-ADJUSTED RETURNS',
  },
];

function PlatformCard({ card, index, hoveredIndex, onHover, onLeave }) {
  const isHovered = hoveredIndex === index;
  const isDimmed  = hoveredIndex !== null && !isHovered;
  const iconColor = isHovered ? '#FFFFFF' : '#0A0A0A';
  const { Icon }  = card;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.45, delay: index * 0.06, ease: [0.16, 1, 0.3, 1] }}
      onMouseEnter={() => onHover(index)}
      onMouseLeave={onLeave}
      style={{
        display:       'flex',
        flexDirection: 'column',
        padding:       '28px 32px',
        minHeight:     320,
        background:    isHovered ? '#0A0A0A' : '#FFFFFF',
        opacity:       isDimmed ? 0.55 : 1,
        transition:    'background 350ms ease, opacity 350ms ease',
        cursor:        'default',
      }}
    >
      {/* Top: number + tag */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, flexShrink: 0 }}>
        <span style={{
          fontFamily: "'JetBrains Mono', monospace", fontSize: 12,
          color: isHovered ? 'rgba(255,255,255,0.3)' : 'rgba(0,0,0,0.2)',
          transition: 'color 350ms ease',
        }}>
          {card.num}
        </span>
        <span style={{
          fontFamily: "'JetBrains Mono', monospace", fontSize: 9, fontWeight: 700,
          letterSpacing: '0.12em', textTransform: 'uppercase',
          color:      isHovered ? 'rgba(255,255,255,0.7)' : '#4B5563',
          background: isHovered ? 'rgba(255,255,255,0.1)' : '#F1F3F5',
          border:     `1px solid ${isHovered ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.08)'}`,
          borderRadius: 20, padding: '4px 10px',
          transition: 'all 350ms ease',
        }}>
          {card.tag}
        </span>
      </div>

      {/* Icon */}
      <div style={{ marginBottom: 20, flexShrink: 0 }}>
        <Icon color={iconColor} />
      </div>

      {/* Title + subtitle */}
      <div style={{ marginBottom: 16, flexShrink: 0 }}>
        <h3 style={{
          fontFamily: "'Syne', sans-serif", fontSize: 22, fontWeight: 700, lineHeight: 1.2,
          color: isHovered ? '#FFFFFF' : '#0A0A0A', margin: '0 0 6px',
          transition: 'color 350ms ease',
        }}>
          {card.title}
        </h3>
        <p style={{
          fontFamily: "'JetBrains Mono', monospace", fontSize: 12, margin: 0,
          color: isHovered ? 'rgba(255,255,255,0.5)' : '#4B5563',
          transition: 'color 350ms ease',
        }}>
          {card.subtitle}
        </p>
      </div>

      {/* Divider */}
      <div style={{
        height: 1, marginBottom: 16, flexShrink: 0,
        background: isHovered ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.06)',
        transition: 'background 350ms ease',
      }} />

      {/* Description */}
      <p style={{
        fontFamily: "'Inter', sans-serif", fontSize: 13, lineHeight: 1.75, margin: 0, flex: 1,
        color: isHovered ? 'rgba(255,255,255,0.7)' : '#4B5563',
        transition: 'color 350ms ease',
      }}>
        {card.desc}
      </p>

      {/* Bottom stat row */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        borderTop: `1px solid ${isHovered ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.06)'}`,
        paddingTop: 16, marginTop: 20, flexShrink: 0,
        transition: 'border-color 350ms ease',
      }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 5 }}>
          <span style={{
            fontFamily: "'JetBrains Mono', monospace", fontSize: 32, fontWeight: 700, lineHeight: 1,
            color: isHovered ? '#FFFFFF' : '#0A0A0A',
            transition: 'color 350ms ease',
          }}>
            {card.statNum}
          </span>
          <span style={{
            fontFamily: "'JetBrains Mono', monospace", fontSize: 13,
            color: isHovered ? 'rgba(255,255,255,0.4)' : '#9CA3AF',
            transition: 'color 350ms ease',
          }}>
            {card.statUnit}
          </span>
        </div>
        <span style={{
          fontFamily: "'JetBrains Mono', monospace", fontSize: 9, fontWeight: 600,
          letterSpacing: '0.1em', textTransform: 'uppercase',
          color: isHovered ? 'rgba(255,255,255,0.35)' : '#9CA3AF',
          textAlign: 'right', maxWidth: 120, lineHeight: 1.5,
          transition: 'color 350ms ease',
        }}>
          {card.statDesc}
        </span>
      </div>
    </motion.div>
  );
}

/* ─── LANDING PAGE ───────────────────────────────────────────────────────── */
export default function LandingPage() {
  const navigate = useNavigate();
  const [statsRef, statsVisible] = useIntersectionObserver({ threshold: 0.3 });
  const [platformHovered, setPlatformHovered] = useState(null);

  return (
    <motion.div variants={pageVariants} initial="initial" animate="animate" exit="exit">
      {/* Background canvas */}
      <div className="page-bg" aria-hidden="true" />

      <div className="page-content">
        <Navbar navigate={navigate} />

        {/* ── HERO ─────────────────────────────────────────────────────── */}
        <section className="hero hero-split">
          <div className="hero-split-inner">

            {/* Left column — text content */}
            <div className="hero-left">
              <div className="live-pill">
                <span className="pulse-dot" />
                Live Market Intelligence
                <span className="version">v2.4.1</span>
              </div>

              <h1>
                <span className="hero-line hero-line-1">Institutional AI.</span>
                <span className="hero-line hero-line-2 text-accent">Zero Guesswork.</span>
                <span className="hero-line hero-line-3">For the serious investor.</span>
              </h1>

              <p className="hero-sub">
                NEXUS unifies market data, sentiment intelligence, and portfolio analytics
                into one AI-powered command center. Built for fund managers who can't afford to be wrong.
              </p>

              <div className="hero-ctas">
                <motion.button
                  className="btn-primary-lg"
                  onClick={() => navigate('/get-started?plan=analyst')}
                  whileHover={{ scale: 1.01 }}
                  whileTap={{ scale: 0.99 }}
                >
                  Get Started
                  <ArrowRight size={16} className="btn-arrow" />
                </motion.button>
                <motion.button
                  className="btn-secondary"
                  whileHover={{ scale: 1.01 }}
                  whileTap={{ scale: 0.99 }}
                >
                  <Play size={16} />
                  Watch Demo
                </motion.button>
              </div>

              <div className="social-proof">
                <div className="social-proof-line" />
                <span>Trusted by 40+ institutional fund managers managing $2.8B+ AUM</span>
                <div className="social-proof-line" />
              </div>
            </div>

            {/* Right column — floating dashboard preview */}
            <div className="hero-right">
              <HeroChart />
            </div>

          </div>
        </section>

        {/* ── STATS BAR ────────────────────────────────────────────────── */}
        <div className="stats-bar">
          <div
            ref={statsRef}
            className={`stats-inner reveal ${statsVisible ? 'visible' : ''}`}
          >
            <StatItem value={6}     suffix=""    label="AI Models Active"     isVisible={statsVisible} />
            <div className="stat-divider" />
            <StatItem value={15}    suffix="ms"  label="Avg Signal Latency"   isVisible={statsVisible} />
            <div className="stat-divider" />
            <StatItem value={2.8}   suffix="B+"  label="AUM Monitored"        isVisible={statsVisible} />
            <div className="stat-divider" />
            <StatItem value={99.2}  suffix="%"   label="Uptime SLA"           isVisible={statsVisible} />
          </div>
        </div>

        {/* ── PLATFORM OVERVIEW ────────────────────────────────────────── */}
        <section id="platform" style={{ padding: '100px 0', background: '#FFFFFF' }}>
          <div className="section-inner">
            {/* Section header */}
            <div style={{
              display: 'flex', justifyContent: 'space-between',
              alignItems: 'flex-start', marginBottom: 56, gap: 48,
            }}>
              <div style={{ flex: '0 0 auto', maxWidth: 480 }}>
                <div style={{
                  display: 'inline-flex', alignItems: 'center', gap: 7,
                  background: '#F1F3F5', border: '1px solid rgba(0,0,0,0.08)',
                  borderRadius: 20, padding: '5px 12px', marginBottom: 20,
                }}>
                  <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#0A0A0A', display: 'inline-block', flexShrink: 0 }} />
                  <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 10, fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#0A0A0A' }}>
                    Core Intelligence
                  </span>
                </div>
                <h2 style={{ fontFamily: "'Syne', sans-serif", fontSize: 48, lineHeight: 1.1, margin: 0 }}>
                  <span style={{ fontWeight: 800, color: '#0A0A0A', display: 'block' }}>Six AI models.</span>
                  <span style={{ fontWeight: 400, color: '#4B5563', display: 'block' }}>One platform.</span>
                </h2>
              </div>
              <p style={{
                fontFamily: "'Inter', sans-serif", fontSize: 15, color: '#6B7280',
                lineHeight: 1.75, margin: 0, maxWidth: 360, paddingTop: 8, flexShrink: 0,
              }}>
                Each model independently trained and continuously running.
                Together they surface signals no single model could detect —
                giving you an edge before the market moves.
              </p>
            </div>

            {/* Hover grid */}
            <div style={{
              display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)',
              border: '1px solid rgba(0,0,0,0.08)',
              borderRadius: 16, overflow: 'hidden',
            }}>
              {PLATFORM_CARDS.map((card, i) => (
                <div
                  key={card.num}
                  style={{
                    borderRight:  i % 3 !== 2 ? '1px solid rgba(0,0,0,0.08)' : 'none',
                    borderBottom: i < 3       ? '1px solid rgba(0,0,0,0.08)' : 'none',
                  }}
                >
                  <PlatformCard
                    card={card}
                    index={i}
                    hoveredIndex={platformHovered}
                    onHover={setPlatformHovered}
                    onLeave={() => setPlatformHovered(null)}
                  />
                </div>
              ))}
            </div>

            {/* Footer row */}
            <div style={{
              display: 'flex', justifyContent: 'space-between',
              alignItems: 'center', marginTop: 24, flexWrap: 'wrap', gap: 16,
            }}>
              <span style={{ fontFamily: "'Inter', sans-serif", fontSize: 13, color: '#9CA3AF' }}>
                All models run automatically. No configuration required.
              </span>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {['BTC','ETH','BNB','SOL','ADA','XRP','DOGE','AVAX','LINK'].map(coin => (
                  <span key={coin} style={{
                    fontFamily: "'JetBrains Mono', monospace", fontSize: 10, fontWeight: 700,
                    color: '#4B5563', background: '#F1F3F5',
                    border: '1px solid rgba(0,0,0,0.08)', borderRadius: 6, padding: '3px 9px',
                  }}>
                    {coin}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ── FEATURES ─────────────────────────────────────────────────── */}
        <div id="features">
          <FeatureShowcase />
        </div>

        {/* ── TERMINAL ─────────────────────────────────────────────────── */}
        <section id="intelligence" style={{
          padding:    '140px 0',
          background: '#080808',
          position:   'relative',
          overflow:   'hidden',
        }}>
          {/* Subtle radial glow behind terminal */}
          <div style={{
            position:   'absolute',
            top:        '30%',
            left:       '50%',
            transform:  'translate(-50%, -50%)',
            width:      800,
            height:     500,
            background: 'radial-gradient(ellipse, rgba(22,163,74,0.06) 0%, transparent 70%)',
            pointerEvents: 'none',
          }} />

          <div className="section-inner" style={{ position: 'relative' }}>
            {/* Header */}
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
              style={{ textAlign: 'center', marginBottom: 64 }}
            >
              <div style={{
                fontFamily:    "'JetBrains Mono', monospace",
                fontSize:      11,
                color:         '#16A34A',
                letterSpacing: '0.2em',
                textTransform: 'uppercase',
                marginBottom:  20,
              }}>
                Live Intelligence Feed
              </div>
              <h2 style={{
                fontFamily:  "'Syne', sans-serif",
                fontSize:    56,
                fontWeight:  800,
                color:       '#FFFFFF',
                lineHeight:  1.1,
                maxWidth:    900,
                margin:      '0 auto',
              }}>
                The market never sleeps.<br />Neither does NEXUS.
              </h2>
              <p style={{
                fontFamily:  "'Inter', sans-serif",
                fontSize:    16,
                color:       'rgba(255,255,255,0.45)',
                maxWidth:    640,
                margin:      '20px auto 0',
                lineHeight:  1.7,
              }}>
                Watch the intelligence engine operate in real time —
                anomaly detection, portfolio signals, and AI challenges firing continuously.
              </p>
            </motion.div>

            {/* Terminal + cards layout */}
            <div style={{ display: 'flex', gap: 24, alignItems: 'flex-start' }}>
              {/* Terminal — 72% */}
              <motion.div
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
                style={{ flex: '0 0 72%' }}
              >
                <DarkTerminal />
              </motion.div>

              {/* Metric cards — 28% */}
              <div style={{ flex: 1, paddingTop: 8 }}>
                <DarkMetricCards />
              </div>
            </div>
          </div>
        </section>

        {/* ── TRUST BAND ───────────────────────────────────────────────── */}
        <div className="trust-band">
          <p className="trust-label">Powering intelligence for</p>
          <div className="trust-names">
            {['Meridian Capital', 'Vantage Partners', 'Apex Asset Mgmt', 'Kestrel Funds', 'Orion Wealth'].map((name, i, arr) => (
              <React.Fragment key={name}>
                <span className="trust-name">{name}</span>
                {i < arr.length - 1 && <span className="trust-sep" />}
              </React.Fragment>
            ))}
          </div>
        </div>

        {/* ── ENTERPRISE ───────────────────────────────────────────────── */}
        <section id="enterprise" style={{
          padding: '100px 0',
          background: '#F8F9FA',
          borderTop: '1px solid rgba(0,0,0,0.06)',
          borderBottom: '1px solid rgba(0,0,0,0.06)',
        }}>
          <div className="section-inner">
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 80, alignItems: 'center' }}>
              {/* Left — text */}
              <div>
                <span className="section-label">Enterprise</span>
                <h2 style={{
                  fontSize: 40, fontWeight: 800,
                  color: '#0A0A0A', lineHeight: 1.2,
                  margin: '16px 0 20px',
                  fontFamily: 'Syne, sans-serif',
                }}>
                  Built for teams that move markets
                </h2>
                <p style={{ fontSize: 15, color: '#4B5563', lineHeight: 1.8, marginBottom: 32 }}>
                  NEXUS Enterprise gives your entire investment team
                  access to institutional-grade AI intelligence with
                  role-based access, audit trails, and custom integrations.
                </p>

                {[
                  { title: 'Role-Based Access Control', desc: 'Assign Analyst, Trader, and Portfolio Manager roles. Each sees exactly what they need.' },
                  { title: 'Complete Audit Trail', desc: 'Every action logged immutably. Full compliance trail for regulatory requirements.' },
                  { title: 'Custom AI Models', desc: 'Bring your own models or use our custom indicator editor to build proprietary signals.' },
                  { title: 'Exchange Integration', desc: 'Connect Binance testnet or live accounts. Execute trades directly from AI signals.' },
                ].map((item, i) => (
                  <div key={i} style={{ display: 'flex', gap: 14, marginBottom: 20, alignItems: 'flex-start' }}>
                    <div style={{
                      width: 24, height: 24, borderRadius: '50%',
                      background: '#0A0A0A', color: '#FFFFFF',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: 12, fontWeight: 700, flexShrink: 0, marginTop: 2,
                    }}>
                      ✓
                    </div>
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 700, color: '#0A0A0A', marginBottom: 2 }}>
                        {item.title}
                      </div>
                      <div style={{ fontSize: 13, color: '#4B5563', lineHeight: 1.6 }}>
                        {item.desc}
                      </div>
                    </div>
                  </div>
                ))}

                <motion.button
                  className="btn-primary-lg"
                  onClick={() => navigate('/get-started?plan=enterprise')}
                  whileHover={{ scale: 1.01 }}
                  whileTap={{ scale: 0.99 }}
                  style={{ marginTop: 8 }}
                >
                  Start Free Trial
                </motion.button>
              </div>

              {/* Right — stats grid */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                {[
                  { number: '10',   unit: 'Coins',      label: 'Tracked 24/7' },
                  { number: '6',    unit: 'AI Models',  label: 'Running live' },
                  { number: '15',   unit: 'min',        label: 'Scan interval' },
                  { number: '99.2', unit: '%',          label: 'Uptime SLA' },
                  { number: '90',   unit: 'days',       label: 'Price history' },
                  { number: '1000', unit: 'candles',    label: 'Per chart view' },
                  { number: '8',    unit: 'timeframes', label: 'Technical charts' },
                  { number: '3',    unit: 'roles',      label: 'Access levels' },
                ].map((s, i) => (
                  <div key={i} style={{
                    background: '#FFFFFF',
                    border: '1px solid rgba(0,0,0,0.08)',
                    borderRadius: 10,
                    padding: '20px 16px',
                    textAlign: 'center',
                  }}>
                    <div style={{
                      fontSize: 28, fontWeight: 800, color: '#0A0A0A',
                      fontFamily: 'JetBrains Mono, monospace',
                    }}>
                      {s.number}
                      <span style={{ fontSize: 14, fontWeight: 600, marginLeft: 3 }}>{s.unit}</span>
                    </div>
                    <div style={{ fontSize: 12, color: '#4B5563', marginTop: 4 }}>{s.label}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ── PRICING ──────────────────────────────────────────────────── */}
        <section id="pricing" style={{ padding: '100px 0', background: '#FFFFFF' }}>
          <div className="section-inner">
            <div className="section-header">
              <span className="section-label">Pricing</span>
              <h2 className="section-heading">Simple, transparent pricing</h2>
              <p className="section-sub">
                Start free. Upgrade when you need more.
                No hidden fees, no surprise bills.
              </p>
            </div>

            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: 24,
              maxWidth: 960,
              margin: '56px auto 0',
            }}>
              {[
                {
                  name:      'Analyst',
                  price:     'Free',
                  period:    'forever',
                  desc:      'Perfect for individual investors learning AI-powered trading.',
                  popular:   false,
                  cta:       'Get Started Free',
                  ctaPlan:   'analyst',
                  ctaBg:     '#FFFFFF',
                  ctaColor:  '#0A0A0A',
                  ctaBorder: '1px solid rgba(0,0,0,0.15)',
                  ctaNote:   'No credit card required',
                  ctaNoteColor: '#9CA3AF',
                  features: [
                    'Dashboard with 10 coins',
                    'Live price ticker',
                    'Sentiment analysis (read)',
                    'Anomaly alerts (view)',
                    'Basic portfolio tracking',
                    'Technical Analysis charts',
                  ],
                },
                {
                  name:      'Trader',
                  price:     '$29',
                  period:    'per month',
                  desc:      'For active traders who want AI signals and trade execution.',
                  popular:   true,
                  cta:       'Start Free Trial',
                  ctaPlan:   'trader',
                  ctaBg:     '#FFFFFF',
                  ctaColor:  '#0A0A0A',
                  ctaBorder: 'none',
                  ctaNote:   'Manual activation within 24 hours',
                  ctaNoteColor: 'rgba(255,255,255,0.4)',
                  features: [
                    'Everything in Analyst',
                    'AI Signals with trade execution',
                    'Binance integration',
                    'Decision Challenge Engine',
                    'Custom Python indicators',
                    'Price forecasting (14-day)',
                    'Portfolio optimization',
                    'Email + SMS alerts',
                  ],
                },
                {
                  name:      'Enterprise',
                  price:     'Custom',
                  period:    'contact us',
                  desc:      'For funds and institutions managing multiple portfolios.',
                  popular:   false,
                  cta:       'Contact Sales',
                  ctaPlan:   'enterprise',
                  ctaBg:     '#0A0A0A',
                  ctaColor:  '#FFFFFF',
                  ctaBorder: 'none',
                  ctaNote:   'We will contact you within 1 business day',
                  ctaNoteColor: '#9CA3AF',
                  features: [
                    'Everything in Trader',
                    'Unlimited team members',
                    'Role-based access control',
                    'Complete audit trail',
                    'Custom AI model integration',
                    'Dedicated support',
                    'SLA guarantee',
                    'White-label options',
                  ],
                },
              ].map((plan) => (
                <motion.div
                  key={plan.name}
                  whileHover={{ translateY: -4 }}
                  style={{
                    background:   plan.popular ? '#0A0A0A' : '#FFFFFF',
                    border:       plan.popular ? '1px solid #0A0A0A' : '1px solid rgba(0,0,0,0.08)',
                    borderRadius: 14,
                    padding:      32,
                    position:     'relative',
                    transition:   'transform 0.2s',
                  }}
                >
                  {plan.popular && (
                    <div style={{
                      position: 'absolute', top: -12, left: '50%',
                      transform: 'translateX(-50%)',
                      background: '#FFFFFF', color: '#0A0A0A',
                      fontSize: 10, fontWeight: 800,
                      padding: '4px 14px', borderRadius: 20,
                      letterSpacing: '0.08em', textTransform: 'uppercase',
                      border: '1px solid rgba(0,0,0,0.12)',
                    }}>
                      Most Popular
                    </div>
                  )}

                  <div style={{
                    fontSize: 14, fontWeight: 700, marginBottom: 8,
                    color: plan.popular ? 'rgba(255,255,255,0.6)' : '#4B5563',
                  }}>
                    {plan.name}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 4, marginBottom: 8 }}>
                    <span style={{
                      fontSize: 40, fontWeight: 800, fontFamily: 'Syne, sans-serif',
                      color: plan.popular ? '#FFFFFF' : '#0A0A0A',
                    }}>
                      {plan.price}
                    </span>
                    <span style={{
                      fontSize: 13,
                      color: plan.popular ? 'rgba(255,255,255,0.5)' : '#9CA3AF',
                    }}>
                      {plan.period}
                    </span>
                  </div>

                  <p style={{
                    fontSize: 13, lineHeight: 1.6, marginBottom: 24,
                    color: plan.popular ? 'rgba(255,255,255,0.6)' : '#4B5563',
                  }}>
                    {plan.desc}
                  </p>

                  <motion.button
                    onClick={() => plan.ctaPlan === 'enterprise'
                      ? navigate('/enterprise')
                      : navigate(`/get-started?plan=${plan.ctaPlan}`)
                    }
                    whileHover={{ scale: 1.01 }}
                    whileTap={{ scale: 0.99 }}
                    style={{
                      width: '100%', padding: '11px', borderRadius: 7,
                      border: plan.ctaBorder, background: plan.ctaBg,
                      color: plan.ctaColor, fontWeight: 700, fontSize: 14,
                      cursor: 'pointer', marginBottom: 0,
                    }}
                  >
                    {plan.cta}
                  </motion.button>
                  <p style={{
                    fontSize: 11, color: plan.ctaNoteColor,
                    textAlign: 'center', marginTop: 8, marginBottom: 24,
                  }}>
                    {plan.ctaNote}
                  </p>

                  <div style={{
                    borderTop: plan.popular ? '1px solid rgba(255,255,255,0.1)' : '1px solid rgba(0,0,0,0.06)',
                    paddingTop: 20,
                  }}>
                    {plan.features.map((f, fi) => (
                      <div key={fi} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                        <span style={{ color: plan.popular ? '#FFFFFF' : '#0A0A0A', fontSize: 12, flexShrink: 0 }}>✓</span>
                        <span style={{ fontSize: 13, color: plan.popular ? 'rgba(255,255,255,0.75)' : '#4B5563' }}>{f}</span>
                      </div>
                    ))}
                  </div>
                </motion.div>
              ))}
            </div>

            <p style={{ textAlign: 'center', marginTop: 32, fontSize: 12, color: '#9CA3AF' }}>
              All plans include Binance Testnet integration. No real money required to get started.
            </p>
          </div>
        </section>

        {/* ── CTA ──────────────────────────────────────────────────────── */}
        <section style={{
          position:   'relative',
          padding:    '160px 0',
          background: '#0A0A0A',
          overflow:   'hidden',
          textAlign:  'center',
        }}>
          {/* Grid overlay */}
          <div style={{
            position:        'absolute',
            inset:           0,
            backgroundImage: `
              linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px),
              linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px)
            `,
            backgroundSize:  '64px 64px',
            pointerEvents:   'none',
          }} />

          {/* Top fade edge */}
          <div style={{
            position:   'absolute',
            top:        0,
            left:       0,
            right:      0,
            height:     80,
            background: 'linear-gradient(to bottom, rgba(10,10,10,0.8), transparent)',
            pointerEvents: 'none',
          }} />

          <div className="section-inner" style={{ position: 'relative' }}>
            {/* Heading */}
            <motion.h2
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
              style={{
                fontFamily:  "'Syne', sans-serif",
                fontSize:    56,
                fontWeight:  800,
                color:       '#FFFFFF',
                lineHeight:  1.1,
                maxWidth:    800,
                margin:      '0 auto 20px',
              }}
            >
              Ready to see what the market knows?
            </motion.h2>

            {/* Sub */}
            <motion.p
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
              style={{
                fontFamily:   "'Inter', sans-serif",
                fontSize:     18,
                color:        'rgba(255,255,255,0.45)',
                marginBottom: 48,
                lineHeight:   1.6,
              }}
            >
              Join institutional investors who've moved beyond Excel and guesswork.
            </motion.p>

            {/* Buttons */}
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
              style={{ display: 'flex', justifyContent: 'center', gap: 12 }}
            >
              <motion.button
                onClick={() => navigate('/get-started?plan=analyst')}
                whileHover={{ background: 'rgba(255,255,255,0.9)' }}
                whileTap={{ scale: 0.98 }}
                style={{
                  display:      'flex',
                  alignItems:   'center',
                  gap:          8,
                  height:       50,
                  padding:      '0 28px',
                  background:   '#FFFFFF',
                  color:        '#0A0A0A',
                  border:       'none',
                  borderRadius: 8,
                  fontFamily:   "'Inter', sans-serif",
                  fontSize:     15,
                  fontWeight:   700,
                  cursor:       'pointer',
                  transition:   'background 200ms ease',
                }}
              >
                Get Started
                <ArrowRight size={16} />
              </motion.button>

              <motion.button
                whileHover={{ borderColor: 'rgba(255,255,255,0.3)', color: '#FFFFFF' }}
                whileTap={{ scale: 0.98 }}
                style={{
                  display:      'flex',
                  alignItems:   'center',
                  gap:          8,
                  height:       50,
                  padding:      '0 24px',
                  background:   'transparent',
                  color:        'rgba(255,255,255,0.7)',
                  border:       '1px solid rgba(255,255,255,0.15)',
                  borderRadius: 8,
                  fontFamily:   "'Inter', sans-serif",
                  fontSize:     15,
                  cursor:       'pointer',
                  transition:   'border-color 200ms ease, color 200ms ease',
                }}
              >
                <Play size={15} />
                Watch Demo
              </motion.button>
            </motion.div>

            {/* Fine print */}
            <motion.p
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
              style={{
                fontFamily: "'Inter', sans-serif",
                fontSize:   13,
                color:      'rgba(255,255,255,0.3)',
                marginTop:  24,
              }}
            >
              No credit card required. Setup in under 10 minutes. Enterprise plans available.
            </motion.p>
          </div>
        </section>

        {/* ── FOOTER ───────────────────────────────────────────────────── */}
        <Footer />
      </div>
    </motion.div>
  );
}
