import { useState, useRef, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useSpring, animated } from 'react-spring';
import {
  LayoutDashboard, BarChart2, Zap, MessageSquare, AlertTriangle, Target,
  TrendingUp, CandlestickChart, Briefcase, PieChart, LineChart,
  FileText, Bell, Shield, Settings, ExternalLink, Lock,
} from 'lucide-react';
import usePlanStore from '../../store/usePlanStore';

/* ── Role levels ────────────────────────────────────────────────────────────── */
const ROLE_LEVEL = { analyst: 1, trader: 2, portfolio_manager: 3, admin: 4 };
const ROLE_LABELS = { analyst: 'Analyst', trader: 'Trader', portfolio_manager: 'Portfolio Manager', admin: 'Admin' };

/* ── Nav structure — feature key drives lock display ────────────────────────── */
const NAV_GROUPS = [
  {
    label: 'OVERVIEW',
    items: [
      { icon: LayoutDashboard, label: 'Dashboard',  path: '/app/dashboard' },
      { icon: BarChart2,       label: 'Market Hub', path: '/app/market' },
    ],
  },
  {
    label: 'INTELLIGENCE',
    items: [
      { icon: Zap,           label: 'AI Signals',     path: '/app/signals',   signalBadge: true, feature: 'ai_signals' },
      { icon: MessageSquare, label: 'Sentiment',       path: '/app/sentiment' },
      { icon: AlertTriangle, label: 'Anomaly Monitor', path: '/app/anomaly' },
      { icon: Target,        label: 'Decision Engine', path: '/app/decision',  feature: 'decision_engine' },
    ],
  },
  {
    label: 'ANALYTICS',
    items: [
      { icon: TrendingUp,       label: 'Forecast',     path: '/app/forecast',       feature: 'forecast' },
      { icon: CandlestickChart, label: 'Technical',    path: '/technical-analysis', openInNew: true },
      { icon: LineChart,        label: 'Trading',      path: '/app/trading',        feature: 'trading_terminal' },
      { icon: Briefcase,        label: 'Portfolio',    path: '/app/portfolio' },
      { icon: PieChart,         label: 'Optimization', path: '/app/optimization',   feature: 'portfolio_optimize' },
    ],
  },
  {
    label: 'MANAGEMENT',
    items: [
      { icon: FileText, label: 'Reports', path: '/app/reports', feature: 'reports' },
      { icon: Bell,     label: 'Alerts',  path: '/app/alerts',  alertBadge: true },
    ],
  },
];

/* ── Section label ──────────────────────────────────────────────────────────── */
function SectionLabel({ label, isExpanded }) {
  return (
    <div style={{
      height: isExpanded ? 28 : 0,
      overflow: 'hidden',
      transition: 'height 200ms ease',
      display: 'flex',
      alignItems: 'flex-end',
      paddingLeft: 12,
      paddingBottom: 4,
      marginTop: isExpanded ? 16 : 0,
    }}>
      <span style={{
        fontFamily: "'JetBrains Mono', 'Fira Mono', monospace",
        fontSize: 10,
        fontWeight: 600,
        letterSpacing: '0.12em',
        color: '#9CA3AF',
        textTransform: 'uppercase',
        whiteSpace: 'nowrap',
        opacity: isExpanded ? 1 : 0,
        transition: 'opacity 150ms ease',
        transitionDelay: isExpanded ? '60ms' : '0ms',
        userSelect: 'none',
      }}>
        {label}
      </span>
    </div>
  );
}

/* ── Badge ──────────────────────────────────────────────────────────────────── */
function Badge({ type, count = 3 }) {
  const isAlert = type === 'alert';
  return (
    <span style={{
      minWidth: 18,
      height: 18,
      borderRadius: 9,
      background: isAlert ? '#DC2626' : '#0A0A0A',
      color: '#FFFFFF',
      fontFamily: "'JetBrains Mono', monospace",
      fontSize: 10,
      fontWeight: 700,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '0 5px',
      flexShrink: 0,
      border: isAlert ? 'none' : '1px solid #374151',
    }}>
      {count}
    </span>
  );
}

/* ── NavItem ──────────────────────────────────────────────────────────────── */
function NavItem({ item, isExpanded, alertCount = 0 }) {
  const location   = useLocation();
  const navigate   = useNavigate();
  const hasFeature = usePlanStore(s => s.hasFeature);
  const [hovered, setHovered]     = useState(false);
  const [tooltipPos, setTooltipPos] = useState({ top: 0 });
  const itemRef = useRef(null);

  const isActive = !item.openInNew && location.pathname === item.path;
  const isLocked = !!item.feature && !hasFeature(item.feature);

  const handleMouseEnter = () => {
    setHovered(true);
    if (itemRef.current) {
      const r = itemRef.current.getBoundingClientRect();
      setTooltipPos({ top: r.top + r.height / 2 });
    }
  };

  const handleClick = () => {
    if (isLocked) {
      navigate('/app/settings/plan', { state: { lockedFeature: item.feature } });
      return;
    }
    if (item.openInNew) {
      const token = sessionStorage.getItem('nexus_token');
      const url   = token ? `${item.path}?token=${encodeURIComponent(token)}` : item.path;
      window.open(url, '_blank', 'noopener,noreferrer');
    } else {
      navigate(item.path);
    }
  };

  const Icon = item.icon;

  const bg         = isActive ? 'var(--sidebar-active)' : hovered ? (isLocked ? 'var(--bg-hover)' : 'var(--sidebar-hover)') : 'transparent';
  const iconColor  = isActive ? 'var(--btn-primary-fg)' : isLocked ? '#C4C9D4' : hovered ? 'var(--text-primary)' : 'var(--text-secondary)';
  const labelColor = isActive ? 'var(--btn-primary-fg)' : isLocked ? '#C4C9D4' : hovered ? 'var(--text-primary)' : 'var(--text-secondary)';

  return (
    <div style={{ position: 'relative' }}>
      <div
        ref={itemRef}
        onClick={handleClick}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={() => setHovered(false)}
        style={{
          display: 'flex',
          alignItems: 'center',
          height: 36,
          borderRadius: 6,
          marginBottom: 1,
          cursor: 'pointer',
          padding: '0 12px',
          gap: 10,
          background: bg,
          transition: 'background 120ms ease, color 120ms ease',
          overflow: 'hidden',
          whiteSpace: 'nowrap',
        }}
      >
        {/* Icon */}
        <div style={{ flexShrink: 0, display: 'flex', alignItems: 'center', position: 'relative' }}>
          <Icon size={16} color={iconColor} style={{ transition: 'color 120ms ease', display: 'block' }} />
          {/* Collapsed badge dot — only for unlocked items with count > 0 */}
          {!isExpanded && !isLocked && item.alertBadge && alertCount > 0 && (
            <span style={{
              position: 'absolute', top: -3, right: -3,
              width: 6, height: 6, borderRadius: '50%',
              background: '#DC2626',
              border: '1.5px solid #F9FAFB',
            }} />
          )}
          {!isExpanded && !isLocked && item.signalBadge && (
            <span style={{
              position: 'absolute', top: -3, right: -3,
              width: 6, height: 6, borderRadius: '50%',
              background: '#0A0A0A',
              border: '1.5px solid #F9FAFB',
            }} />
          )}
          {/* Collapsed lock dot */}
          {!isExpanded && isLocked && (
            <span style={{
              position: 'absolute', top: -3, right: -4,
              width: 8, height: 8, borderRadius: '50%',
              background: '#E5E7EB', border: '1.5px solid #F9FAFB',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <svg width="5" height="5" viewBox="0 0 10 10" fill="none">
                <rect x="1" y="4" width="8" height="6" rx="1" fill="#9CA3AF"/>
                <path d="M3 4V3a2 2 0 014 0v1" stroke="#9CA3AF" strokeWidth="1.5"/>
              </svg>
            </span>
          )}
        </div>

        {/* Label */}
        <span style={{
          fontFamily: "'Inter', sans-serif",
          fontSize: 13,
          fontWeight: isActive ? 600 : 400,
          color: labelColor,
          flex: 1,
          opacity: isExpanded ? 1 : 0,
          transform: isExpanded ? 'translateX(0)' : 'translateX(-6px)',
          transition: 'opacity 180ms ease, transform 180ms ease, color 120ms ease',
          transitionDelay: isExpanded ? '40ms' : '0ms',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
        }}>
          {item.label}
        </span>

        {/* Right-side elements — only visible when expanded */}
        {isExpanded && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
            {isLocked && <Lock size={11} color="#C4C9D4" />}
            {!isLocked && item.alertBadge && alertCount > 0 && (
              <Badge type="alert" count={alertCount > 99 ? '99+' : alertCount} />
            )}
            {!isLocked && item.signalBadge && <Badge type="signal" count={7} />}
            {item.openInNew && !isLocked && (
              <ExternalLink size={12} color="#9CA3AF" style={{ flexShrink: 0 }} />
            )}
          </div>
        )}
      </div>

      {/* Tooltip — collapsed only */}
      {!isExpanded && hovered && (
        <div style={{
          position: 'fixed', left: 72, top: tooltipPos.top,
          transform: 'translateY(-50%)',
          background: '#1F2937', border: '1px solid #374151',
          borderRadius: 6, padding: '5px 10px',
          fontFamily: "'Inter', sans-serif", fontSize: 12, color: '#F9FAFB',
          boxShadow: '0 4px 16px rgba(0,0,0,0.3)',
          whiteSpace: 'nowrap', zIndex: 1000, pointerEvents: 'none',
          display: 'flex', alignItems: 'center', gap: 6,
        }}>
          {item.label}
          {isLocked     && <Lock size={10} color="#9CA3AF" />}
          {item.openInNew && !isLocked && <ExternalLink size={10} color="#9CA3AF" />}
        </div>
      )}
    </div>
  );
}

/* ── Searchable pages ────────────────────────────────────────────────────── */
const ALL_PAGES = [
  { label: 'Dashboard',         path: '/app/dashboard',          section: 'Overview',     feature: 'dashboard',          keywords: ['home', 'overview', 'prices'] },
  { label: 'Market Hub',        path: '/app/market',             section: 'Overview',     feature: 'market_hub',         keywords: ['market', 'prices', 'coins', 'crypto'] },
  { label: 'AI Signals',        path: '/app/signals',            section: 'Intelligence', feature: 'ai_signals',         keywords: ['signals', 'ai', 'bullish', 'bearish', 'strong'] },
  { label: 'Sentiment',         path: '/app/sentiment',          section: 'Intelligence', feature: 'sentiment_view',     keywords: ['sentiment', 'news', 'finbert', 'positive', 'negative'] },
  { label: 'Anomaly Monitor',   path: '/app/anomaly',            section: 'Intelligence', feature: 'anomaly_view',       keywords: ['anomaly', 'alert', 'isolation', 'risk'] },
  { label: 'Decision Engine',   path: '/app/decision',           section: 'Intelligence', feature: 'decision_engine',    keywords: ['decision', 'trade', 'historical', 'analogues'] },
  { label: 'Forecast',          path: '/app/forecast',           section: 'Analytics',    feature: 'forecast',           keywords: ['forecast', 'predict', 'prophet', '14 day', 'future'] },
  { label: 'Technical',         path: '/technical-analysis',     section: 'Analytics',    feature: 'technical_basic',    keywords: ['technical', 'chart', 'rsi', 'macd', 'bollinger'] },
  { label: 'Trading',           path: '/app/trading',            section: 'Analytics',    feature: 'trading_terminal',   keywords: ['trade', 'binance', 'buy', 'sell', 'order'] },
  { label: 'Portfolio',         path: '/app/portfolio',          section: 'Analytics',    feature: 'portfolio_view',     keywords: ['portfolio', 'holdings', 'balance', 'assets'] },
  { label: 'Optimization',      path: '/app/optimization',       section: 'Analytics',    feature: 'portfolio_optimize', keywords: ['optimize', 'sharpe', 'markowitz', 'rebalance'] },
  { label: 'Reports',           path: '/app/reports',            section: 'Management',   feature: 'reports',            keywords: ['reports', 'pdf', 'download', 'monthly'] },
  { label: 'Alerts',            path: '/app/alerts',             section: 'Management',   feature: 'dashboard',          keywords: ['alerts', 'notifications', 'anomaly'] },
  { label: 'Profile Settings',  path: '/app/settings/profile',   section: 'Settings',     feature: 'dashboard',          keywords: ['profile', 'name', 'avatar', 'account'] },
  { label: 'Plan & Billing',    path: '/app/settings/plan',      section: 'Settings',     feature: 'dashboard',          keywords: ['plan', 'billing', 'upgrade', 'trader', 'subscription', 'stripe'] },
  { label: 'Connected Accounts',path: '/app/settings/accounts',  section: 'Settings',     feature: 'dashboard',          keywords: ['binance', 'api', 'connect', 'exchange'] },
  { label: 'Notifications',     path: '/app/settings/alerts',    section: 'Settings',     feature: 'dashboard',          keywords: ['notifications', 'email', 'sms'] },
  { label: 'Security',          path: '/app/settings/security',  section: 'Settings',     feature: 'dashboard',          keywords: ['security', 'password', 'change'] },
];

/* ── Search bar ──────────────────────────────────────────────────────────── */
function SearchBar({ isExpanded, onFocusChange }) {
  const navigate   = useNavigate();
  const hasFeature = usePlanStore(s => s.hasFeature);
  const inputRef   = useRef(null);

  const [query,    setQuery]    = useState('');
  const [focused,  setFocused]  = useState(false);
  const [selected, setSelected] = useState(0);

  // ⌘K / Ctrl+K global shortcut
  useEffect(() => {
    const handle = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      }
      if (e.key === 'Escape' && focused) {
        setQuery('');
        setFocused(false);
        inputRef.current?.blur();
      }
    };
    window.addEventListener('keydown', handle);
    return () => window.removeEventListener('keydown', handle);
  }, [focused]);

  const results = query.trim().length === 0 ? [] : ALL_PAGES.filter(page => {
    const q = query.toLowerCase();
    return (
      page.label.toLowerCase().includes(q) ||
      page.section.toLowerCase().includes(q) ||
      page.keywords.some(k => k.includes(q))
    );
  });

  useEffect(() => { setSelected(0); }, [results.length]);

  const handleKeyDown = (e) => {
    if (!results.length) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setSelected(p => Math.min(p + 1, results.length - 1)); }
    if (e.key === 'ArrowUp')   { e.preventDefault(); setSelected(p => Math.max(p - 1, 0)); }
    if (e.key === 'Enter')     { e.preventDefault(); handleSelect(results[selected]); }
  };

  const handleSelect = (page) => {
    if (!page) return;
    setQuery('');
    setFocused(false);
    inputRef.current?.blur();
    if (!hasFeature(page.feature)) {
      navigate('/app/settings/plan');
    } else {
      navigate(page.path);
    }
  };

  const handleFocus = () => {
    setFocused(true);
    onFocusChange?.(true);
  };

  const handleBlur = () => {
    // Delay so click on result fires before blur hides dropdown
    setTimeout(() => {
      setFocused(false);
      onFocusChange?.(false);
    }, 160);
  };

  const showDropdown = focused && query.trim().length > 0;

  return (
    <div style={{ margin: '8px 8px 4px', position: 'relative', flexShrink: 0 }}>
      {/* Input row */}
      <div style={{
        height:       32,
        borderRadius: 6,
        border:       `1px solid ${focused ? 'var(--border-strong)' : 'var(--border-base)'}`,
        background:   focused ? 'var(--bg-surface)' : 'var(--bg-hover)',
        display:      'flex',
        alignItems:   'center',
        padding:      '0 10px',
        gap:          8,
        overflow:     'hidden',
        transition:   'border-color 150ms ease, background 150ms ease',
      }}>
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none"
          stroke="#9CA3AF" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
          style={{ flexShrink: 0 }}>
          <circle cx="11" cy="11" r="8"/>
          <line x1="21" y1="21" x2="16.65" y2="16.65"/>
        </svg>

        <input
          ref={inputRef}
          value={query}
          onChange={e => setQuery(e.target.value)}
          onFocus={handleFocus}
          onBlur={handleBlur}
          onKeyDown={handleKeyDown}
          placeholder="Search..."
          style={{
            flex:       1,
            background: 'none',
            border:     'none',
            outline:    'none',
            fontFamily: "'Inter', sans-serif",
            fontSize:   12,
            color:      'var(--text-primary)',
            minWidth:   0,
            opacity:    isExpanded ? 1 : 0,
            transition: 'opacity 150ms ease',
            transitionDelay: isExpanded ? '40ms' : '0ms',
          }}
        />

        {/* ⌘K hint — only when not typing */}
        {!query && (
          <span style={{
            fontFamily: "'JetBrains Mono', monospace",
            fontSize:   10,
            color:      '#D1D5DB',
            background: '#FFFFFF',
            border:     '1px solid #E5E7EB',
            borderRadius: 4,
            padding:    '1px 5px',
            flexShrink: 0,
            opacity:    isExpanded ? 1 : 0,
            transition: 'opacity 150ms ease',
            transitionDelay: isExpanded ? '50ms' : '0ms',
          }}>
            ⌘K
          </span>
        )}

        {/* Clear button */}
        {query && (
          <button
            onMouseDown={e => { e.preventDefault(); setQuery(''); inputRef.current?.focus(); }}
            style={{
              background: 'none', border: 'none', cursor: 'pointer',
              padding: 0, display: 'flex', color: '#9CA3AF', flexShrink: 0,
            }}
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none">
              <path d="M18 6 6 18M6 6l12 12" stroke="currentColor"
                strokeWidth="2" strokeLinecap="round"/>
            </svg>
          </button>
        )}
      </div>

      {/* Results dropdown */}
      {showDropdown && (
        <div style={{
          position:     'fixed',
          top:          (() => { const el = inputRef.current; if (!el) return 80; const r = el.getBoundingClientRect(); return r.bottom + 4; })(),
          left:         (() => { const el = inputRef.current; if (!el) return 8; const r = el.getBoundingClientRect(); return r.left - 10; })(),
          width:        240,
          background:   'var(--bg-surface)',
          border:       '1px solid var(--border-color)',
          borderRadius: 10,
          boxShadow:    'var(--shadow)',
          zIndex:       1000,
          maxHeight:    320,
          overflowY:    'auto',
        }}>
          {results.length === 0 ? (
            <div style={{
              padding: '20px 16px', textAlign: 'center',
              fontSize: 13, color: '#9CA3AF',
            }}>
              No pages found for "{query}"
            </div>
          ) : (
            <>
              <div style={{
                padding:       '8px 12px 4px',
                fontSize:      10, fontWeight: 700,
                color:         '#9CA3AF', textTransform: 'uppercase',
                letterSpacing: '0.08em',
                fontFamily:    "'JetBrains Mono', monospace",
              }}>
                {results.length} result{results.length !== 1 ? 's' : ''}
              </div>

              {results.map((page, i) => {
                const isLocked   = !hasFeature(page.feature);
                const isSelected = i === selected;
                return (
                  <div
                    key={page.path + page.label}
                    onMouseDown={() => handleSelect(page)}
                    onMouseEnter={() => setSelected(i)}
                    style={{
                      display:    'flex',
                      alignItems: 'center',
                      gap:        10,
                      padding:    '9px 12px',
                      cursor:     'pointer',
                      background: isSelected ? 'var(--bg-hover)' : 'transparent',
                      borderLeft: isSelected ? '2px solid var(--text-primary)' : '2px solid transparent',
                      transition: 'background 0.1s',
                    }}
                  >
                    <div style={{
                      background:    '#F1F3F5',
                      borderRadius:  4,
                      padding:       '2px 6px',
                      fontSize:      9, fontWeight: 700,
                      color:         '#6B7280',
                      textTransform: 'uppercase',
                      letterSpacing: '0.06em',
                      flexShrink:    0, whiteSpace: 'nowrap',
                    }}>
                      {page.section}
                    </div>

                    <span style={{
                      fontSize:   13,
                      fontWeight: isSelected ? 600 : 400,
                      color:      isLocked ? 'var(--text-muted)' : 'var(--text-primary)',
                      flex:       1,
                    }}>
                      {page.label}
                    </span>

                    {isLocked ? (
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
                        <rect x="3" y="11" width="18" height="11" rx="2"
                          stroke="#9CA3AF" strokeWidth="2"/>
                        <path d="M7 11V7a5 5 0 0 1 10 0v4"
                          stroke="#9CA3AF" strokeWidth="2"/>
                      </svg>
                    ) : (
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
                        <path d="m9 18 6-6-6-6" stroke="#9CA3AF"
                          strokeWidth="2" strokeLinecap="round"/>
                      </svg>
                    )}
                  </div>
                );
              })}
            </>
          )}
        </div>
      )}
    </div>
  );
}

/* ── Sidebar ──────────────────────────────────────────────────────────────── */
export default function Sidebar() {
  const [isExpanded, setIsExpanded] = useState(false);
  const [userHovered, setUserHovered] = useState(false);
  const [alertCount, setAlertCount] = useState(0);

  useEffect(() => {
    const BACKEND = import.meta.env.VITE_API_URL || 'http://localhost:8000';
    const fetchAlertCount = async () => {
      try {
        const token = sessionStorage.getItem('nexus_token');
        if (!token) return;
        const res = await fetch(`${BACKEND}/anomaly/alerts/live?limit=50`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = await res.json();
          const unacked = (data.alerts || []).filter(a => !a.acknowledged).length;
          setAlertCount(unacked);
        }
      } catch {}
    };
    fetchAlertCount();
    const interval = setInterval(fetchAlertCount, 60000);
    return () => clearInterval(interval);
  }, []);

  const springStyle = useSpring({
    width: isExpanded ? 224 : 64,
    config: { tension: 320, friction: 32 },
  });

  // Read user from sessionStorage
  const [user, setUser] = useState({ name: 'User', initials: 'U', role: 'analyst', roleLabel: 'Analyst' });
  useEffect(() => {
    try {
      const stored = sessionStorage.getItem('nexus_user');
      if (stored) {
        const u = JSON.parse(stored);
        const name = u.full_name || u.email || 'User';
        const parts = name.split(' ');
        const initials = parts.length >= 2
          ? (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
          : name.slice(0, 2).toUpperCase();
        const role = u.role || 'analyst';
        setUser({ name, initials, role, roleLabel: ROLE_LABELS[role] || role });
      }
    } catch {}
  }, []);

  const userLevel = ROLE_LEVEL[user.role] || 1;

  return (
    <animated.nav
      onMouseEnter={() => setIsExpanded(true)}
      onMouseLeave={() => setIsExpanded(false)}
      style={{
        ...springStyle,
        height: '100%',
        background: 'var(--sidebar-bg)',
        borderRight: '1px solid var(--sidebar-border)',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        position: 'relative',
        zIndex: 100,
        flexShrink: 0,
      }}
    >
      {/* ── Logo ─────────────────────────────────────────────────────────── */}
      <div style={{
        height: 60,
        borderBottom: '1px solid var(--sidebar-border)',
        display: 'flex',
        alignItems: 'center',
        padding: '0 16px',
        gap: 10,
        overflow: 'hidden',
        flexShrink: 0,
        whiteSpace: 'nowrap',
      }}>
        {/* N box */}
        <div style={{
          width: 28,
          height: 28,
          background: '#0A0A0A',
          borderRadius: 6,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}>
          <span style={{ fontFamily: "'Inter', sans-serif", fontSize: 14, fontWeight: 800, color: '#FFFFFF' }}>N</span>
        </div>

        <span style={{
          fontFamily: "'Inter', sans-serif",
          fontSize: 15,
          fontWeight: 800,
          color: 'var(--text-primary)',
          letterSpacing: '-0.02em',
          opacity: isExpanded ? 1 : 0,
          transform: isExpanded ? 'translateX(0)' : 'translateX(-6px)',
          transition: 'opacity 180ms ease, transform 180ms ease',
          transitionDelay: isExpanded ? '40ms' : '0ms',
        }}>
          NEXUS
        </span>

        <span style={{
          fontFamily: "'JetBrains Mono', monospace",
          fontSize: 9,
          fontWeight: 600,
          color: '#FFFFFF',
          background: '#0A0A0A',
          borderRadius: 4,
          padding: '2px 5px',
          letterSpacing: '0.04em',
          opacity: isExpanded ? 1 : 0,
          transition: 'opacity 180ms ease',
          transitionDelay: isExpanded ? '60ms' : '0ms',
          flexShrink: 0,
        }}>
          v1.0
        </span>
      </div>

      {/* ── Search ───────────────────────────────────────────────────────── */}
      <SearchBar isExpanded={isExpanded} />

      {/* ── Nav groups ───────────────────────────────────────────────────── */}
      <div style={{
        flex: 1,
        padding: '4px 8px 8px',
        overflowY: 'auto',
        overflowX: 'hidden',
        scrollbarWidth: 'none',
      }}>
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <SectionLabel label={group.label} isExpanded={isExpanded} />
            {group.items.map(item => (
              <NavItem key={item.path + item.label} item={item} isExpanded={isExpanded} alertCount={alertCount} />
            ))}
          </div>
        ))}
      </div>

      {/* ── Bottom ───────────────────────────────────────────────────────── */}
      <div style={{
        padding: '8px 8px',
        borderTop: '1px solid var(--sidebar-border)',
        flexShrink: 0,
      }}>
        {/* Settings */}
        <NavItem
          item={{ icon: Settings, label: 'Settings', path: '/app/settings' }}
          isExpanded={isExpanded}
        />

        {/* User row */}
        <div
          onMouseEnter={() => setUserHovered(true)}
          onMouseLeave={() => setUserHovered(false)}
          style={{
            height: 44,
            display: 'flex',
            alignItems: 'center',
            padding: '0 10px',
            marginTop: 2,
            borderRadius: 6,
            cursor: 'pointer',
            transition: 'background 120ms ease',
            background: userHovered ? 'var(--sidebar-hover)' : 'transparent',
            overflow: 'hidden',
            gap: 10,
            whiteSpace: 'nowrap',
          }}
        >
          {/* Avatar */}
          <div style={{
            width: 28,
            height: 28,
            borderRadius: '50%',
            background: '#0A0A0A',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}>
            <span style={{
              fontFamily: "'Inter', sans-serif",
              fontSize: 11,
              fontWeight: 700,
              color: '#FFFFFF',
            }}>{user.initials}</span>
          </div>

          <div style={{
            flex: 1,
            minWidth: 0,
            opacity: isExpanded ? 1 : 0,
            transform: isExpanded ? 'translateX(0)' : 'translateX(-6px)',
            transition: 'opacity 180ms ease, transform 180ms ease',
            transitionDelay: isExpanded ? '40ms' : '0ms',
          }}>
            <div style={{
              fontFamily: "'Inter', sans-serif",
              fontSize: 12,
              fontWeight: 600,
              color: 'var(--text-primary)',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}>{user.name}</div>
            <div style={{
              fontFamily: "'Inter', sans-serif",
              fontSize: 11,
              color: 'var(--text-tertiary)',
            }}>{user.roleLabel}</div>
          </div>
        </div>
      </div>
    </animated.nav>
  );
}
