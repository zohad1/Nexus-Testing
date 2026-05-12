import { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { RefreshCw, Bell, PanelRight } from 'lucide-react';
import { useNotificationStore } from '../../store/notificationStore';
import { useCurrentUser } from '../../hooks/useCurrentUser';
import ProfileDropdown from './ProfileDropdown';

const ROLE_PILL_LABEL = {
  analyst:           'Analyst',
  trader:            'Trader',
  portfolio_manager: 'Portfolio Manager',
  admin:             'Administrator',
};

const ROUTE_TITLES = {
  '/dashboard':      'Portfolio Overview',
  '/market-hub':     'Market Intelligence Hub',
  '/sentiment':      'Sentiment Intelligence',
  '/risk-anomaly':   'Risk & Anomaly Monitor',
  '/decision':       'Decision Challenge Engine',
  '/optimization':   'Portfolio Optimization',
  '/forecast':       'Predictive Analytics',
  '/technical':      'Technical Analysis',
  '/app/portfolio':  'Portfolio Management',
  '/app/reports':    'Reports',
  '/app/alerts':     'Alerts & Notifications',
  '/app/audit':      'Audit Trail',
  '/app/settings':   'Settings',
  '/settings':       'Settings',
};

export default function TopBar({ alertsPanelOpen, onToggleAlerts }) {
  const location = useLocation();
  const title    = ROUTE_TITLES[location.pathname] || 'NEXUS';

  const { toggleDrawer, drawerOpen, unreadCount, notifications, setUnreadCount } = useNotificationStore();
  const hasCritical = notifications.some((n) => !n.is_read && n.severity === 'critical');
  const badgeLabel  = unreadCount > 9 ? '9+' : String(unreadCount);

  // Poll unread count every 30s so badge stays live without opening the drawer
  useEffect(() => {
    const fetchCount = async () => {
      const token = sessionStorage.getItem('nexus_token');
      if (!token) return;
      try {
        const res = await fetch('http://localhost:8000/notifications/count', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = await res.json();
          setUnreadCount(data.unread_count || 0);
        }
      } catch {}
    };
    fetchCount();
    const iv = setInterval(fetchCount, 30000);
    return () => clearInterval(iv);
  }, [setUnreadCount]);

  const [isRefreshing, setIsRefreshing] = useState(false);
  useEffect(() => {
    const iv = setInterval(() => {
      setIsRefreshing(true);
      setTimeout(() => setIsRefreshing(false), 1500);
    }, 30000);
    return () => clearInterval(iv);
  }, []);

  const { fullName, initials, role, avatarUrl } = useCurrentUser();

  const [bellHovered,    setBellHovered]   = useState(false);
  const [toggleHovered,  setToggleHovered] = useState(false);
  const [profileOpen,    setProfileOpen]   = useState(false);
  const profileAnchorRef = useRef(null);

  return (
    <header style={{
      height: 64,
      background: 'var(--nav-bg)',
      borderBottom: '1px solid var(--border-color)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '0 24px',
      zIndex: 50,
    }}>

      {/* Left: page title */}
      <div style={{ flexShrink: 0 }}>
        <div style={{
          fontFamily: 'var(--font-display)',
          fontSize: 17,
          fontWeight: 700,
          color: 'var(--text-primary)',
          lineHeight: 1.2,
        }}>
          {title}
        </div>
        <div style={{
          fontFamily: 'var(--font-body)',
          fontSize: 11,
          color: 'var(--text-secondary)',
          marginTop: 1,
        }}>
          NEXUS / {title}
        </div>
      </div>

      {/* Right: controls */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>

        <div style={{ padding: 6 }}>
          <RefreshCw
            size={15}
            style={{
              color: isRefreshing ? 'var(--accent)' : 'var(--text-secondary)',
              animation: isRefreshing ? 'spinRefresh 1s linear infinite' : 'none',
              transition: 'color 300ms',
            }}
          />
        </div>

        {/* Bell with smart badge */}
        <div
          onClick={toggleDrawer}
          onMouseEnter={() => setBellHovered(true)}
          onMouseLeave={() => setBellHovered(false)}
          style={{ position: 'relative', cursor: 'pointer', padding: 6, borderRadius: 6 }}
        >
          <Bell
            size={17}
            style={{
              color: drawerOpen
                ? 'var(--text-primary)'
                : bellHovered
                  ? 'var(--text-primary)'
                  : 'var(--text-secondary)',
              transition: 'color 150ms',
            }}
          />
          {unreadCount > 0 && (
            <div style={{
              position: 'absolute',
              top: 0, right: 0,
              minWidth: 18, height: 18,
              borderRadius: 9,
              background: '#DC2626',
              color: '#FFFFFF',
              fontFamily: "'JetBrains Mono', monospace",
              fontSize: 10,
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '0 3px',
              lineHeight: 1,
              animation: hasCritical ? 'bellBadgePulse 2s ease-in-out infinite' : 'none',
              pointerEvents: 'none',
            }}>
              {badgeLabel}
            </div>
          )}
        </div>

        <button
          onMouseEnter={() => setToggleHovered(true)}
          onMouseLeave={() => setToggleHovered(false)}
          onClick={onToggleAlerts}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 6,
            borderRadius: 'var(--radius-md)',
            border: 'none',
            cursor: 'pointer',
            background: toggleHovered ? 'var(--bg-hover)' : 'transparent',
            transition: 'background 150ms',
          }}
        >
          <PanelRight
            size={16}
            style={{
              color: toggleHovered ? 'var(--text-primary)' : 'var(--text-secondary)',
              transition: 'color 150ms',
            }}
          />
        </button>

        {/* Profile trigger group — pill + avatar share one anchor ref */}
        <div
          ref={profileAnchorRef}
          style={{ display: 'flex', alignItems: 'center', gap: 6, position: 'relative', flexShrink: 0 }}
        >
          {/* Role pill */}
          <div
            onClick={() => setProfileOpen((o) => !o)}
            style={{
              background: '#F1F3F5',
              border: '1px solid rgba(0,0,0,0.08)',
              borderRadius: 20,
              padding: '4px 12px',
              fontFamily: 'var(--font-body)',
              fontSize: 12,
              color: '#0A0A0A',
              fontWeight: 500,
              whiteSpace: 'nowrap',
              cursor: 'pointer',
              userSelect: 'none',
            }}
          >
            {ROLE_PILL_LABEL[role] || 'User'}
          </div>

          {/* Avatar */}
          <div
            onClick={() => setProfileOpen((o) => !o)}
            style={{
              width: 32, height: 32, borderRadius: '50%',
              background: '#0A0A0A',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              cursor: 'pointer', flexShrink: 0,
              overflow: 'hidden',
            }}
          >
            {avatarUrl ? (
              <img src={avatarUrl} alt={fullName} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            ) : (
              <span style={{
                fontFamily: "'JetBrains Mono', monospace",
                fontSize: 13, fontWeight: 700, color: '#FFFFFF',
              }}>{initials}</span>
            )}
          </div>

          <ProfileDropdown
            open={profileOpen}
            onClose={() => setProfileOpen(false)}
            anchorRef={profileAnchorRef}
          />
        </div>

      </div>
    </header>
  );
}
