import { useState, useRef, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useSpring, animated } from 'react-spring';
import { LayoutDashboard, Users, Database, Brain, AlertTriangle, Shield, FileText, Bell, Settings, LogOut, ChevronLeft, ChevronRight, ArrowUpCircle } from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore';
import { upgradeAPI } from '../../lib/api';

const SECTIONS = [
  { label: 'OVERVIEW', items: [
    { icon: LayoutDashboard, label: 'Dashboard', path: '/dashboard' },
    { icon: Users,           label: 'Users',      path: '/users'     },
  ]},
  { label: 'MANAGEMENT', items: [
    { icon: Database,        label: 'Data Monitor',       path: '/data'      },
    { icon: Brain,           label: 'AI Models',          path: '/ai-models' },
    { icon: AlertTriangle,   label: 'Alerts',             path: '/alerts'    },
    { icon: Shield,          label: 'Audit Trail',        path: '/audit'     },
    { icon: ArrowUpCircle,   label: 'Upgrade Requests',   path: '/upgrades', badge: true },
  ]},
  { label: 'SYSTEM', items: [
    { icon: FileText, label: 'Reports',       path: '/reports'       },
    { icon: Bell,     label: 'Notifications', path: '/notifications' },
    { icon: Settings, label: 'System',        path: '/system'        },
  ]},
];

function NavItem({ item, isExpanded, badgeCount = 0 }) {
  const location = useLocation();
  const navigate = useNavigate();
  const isActive = location.pathname === item.path
    || (item.path !== '/dashboard' && location.pathname.startsWith(item.path));
  const [hovered, setHovered] = useState(false);
  const [tipY,    setTipY]    = useState(0);
  const ref  = useRef(null);
  const Icon = item.icon;
  const showBadge = item.badge && badgeCount > 0;

  return (
    <div style={{ position: 'relative', marginBottom: 2 }}>
      <div
        ref={ref}
        onClick={() => navigate(item.path)}
        onMouseEnter={() => { setHovered(true); if (ref.current) setTipY(ref.current.getBoundingClientRect().top + 20); }}
        onMouseLeave={() => setHovered(false)}
        style={{
          display: 'flex', alignItems: 'center', height: 40, borderRadius: 8,
          padding: '0 12px', gap: 10, cursor: 'pointer', overflow: 'hidden',
          background: isActive ? '#0A0A0A' : hovered ? 'var(--bg-hover)' : 'transparent',
          transition: 'background 0.12s',
        }}
      >
        {/* Icon with optional collapsed badge dot */}
        <div style={{ position: 'relative', flexShrink: 0 }}>
          <Icon size={18} color={isActive ? '#FFFFFF' : hovered ? 'var(--text-primary)' : 'var(--text-secondary)'} />
          {showBadge && !isExpanded && (
            <span style={{
              position: 'absolute', top: -4, right: -4,
              width: 8, height: 8, borderRadius: '50%',
              background: '#DC2626', border: '1.5px solid #FFFFFF',
            }} />
          )}
        </div>

        {/* Label */}
        <span style={{
          fontSize: 13, fontWeight: isActive ? 600 : 400,
          color: isActive ? '#FFFFFF' : hovered ? 'var(--text-primary)' : 'var(--text-secondary)',
          whiteSpace: 'nowrap', flex: 1,
          opacity: isExpanded ? 1 : 0,
          transform: isExpanded ? 'translateX(0)' : 'translateX(-6px)',
          transition: 'opacity 0.18s, transform 0.18s',
          transitionDelay: isExpanded ? '40ms' : '0ms',
        }}>
          {item.label}
        </span>

        {/* Expanded badge count */}
        {showBadge && isExpanded && (
          <span style={{
            background:   '#DC2626',
            color:        '#FFFFFF',
            borderRadius: 10,
            fontSize:     10,
            fontWeight:   700,
            padding:      '1px 6px',
            minWidth:     18,
            textAlign:    'center',
            fontFamily:   'var(--font-mono, monospace)',
            flexShrink:   0,
            opacity:      isExpanded ? 1 : 0,
            transition:   'opacity 0.18s',
          }}>
            {badgeCount}
          </span>
        )}
      </div>

      {/* Collapsed tooltip */}
      {!isExpanded && hovered && (
        <div style={{ position: 'fixed', left: 72, top: tipY, transform: 'translateY(-50%)', background: '#0A0A0A', color: '#FFFFFF', borderRadius: 6, padding: '6px 10px', fontSize: 12, whiteSpace: 'nowrap', zIndex: 999, pointerEvents: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.2)', display: 'flex', alignItems: 'center', gap: 6 }}>
          {item.label}
          {showBadge && (
            <span style={{ background: '#DC2626', color: '#FFFFFF', borderRadius: 8, fontSize: 10, fontWeight: 700, padding: '0px 5px' }}>
              {badgeCount}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

export default function AdminSidebar({ isExpanded, onToggle }) {
  const { admin, logout, token } = useAuthStore();
  const [userHovered,     setUserHovered]     = useState(false);
  const [pendingUpgrades, setPendingUpgrades] = useState(0);
  const spring   = useSpring({ width: isExpanded ? 240 : 64, config: { tension: 300, friction: 30 } });
  const initials = (admin?.name ?? 'Super Admin').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();

  useEffect(() => {
    const fetchPending = async () => {
      try {
        const res = await upgradeAPI.getAll('pending');
        setPendingUpgrades(res.data.count || 0);
      } catch {}
    };
    fetchPending();
    const iv = setInterval(fetchPending, 60000);
    return () => clearInterval(iv);
  }, [token]);

  return (
    <animated.nav style={{ ...spring, height: '100vh', position: 'fixed', left: 0, top: 0, zIndex: 100, background: '#FFFFFF', borderRight: '1px solid var(--sidebar-border)', boxShadow: '2px 0 8px rgba(0,0,0,0.04)', display: 'flex', flexDirection: 'column', overflow: 'hidden', flexShrink: 0 }}>
      <div style={{ height: 56, display: 'flex', alignItems: 'center', padding: '0 14px', borderBottom: '1px solid rgba(0,0,0,0.10)', flexShrink: 0, gap: 10, overflow: 'hidden' }}>
        <div style={{ width: 32, height: 32, background: '#0A0A0A', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          <span style={{ fontFamily: 'var(--font-display)', fontSize: 14, fontWeight: 800, color: '#FFFFFF' }}>N</span>
        </div>
        <span style={{ fontFamily: 'var(--font-display)', fontSize: 16, fontWeight: 800, color: '#0A0A0A', whiteSpace: 'nowrap', opacity: isExpanded ? 1 : 0, transition: 'opacity 0.18s', transitionDelay: isExpanded ? '40ms' : '0ms' }}>NEXUS</span>
        <span style={{ fontSize: 10, fontFamily: 'var(--font-mono)', background: 'var(--bg-elevated)', border: '1px solid var(--border-base)', borderRadius: 4, padding: '2px 6px', color: 'var(--text-secondary)', whiteSpace: 'nowrap', opacity: isExpanded ? 1 : 0, transition: 'opacity 0.18s' }}>ADMIN</span>
      </div>

      <div style={{ flex: 1, padding: 8, overflowY: 'auto', overflowX: 'hidden' }}>
        {SECTIONS.map(sec => (
          <div key={sec.label}>
            {isExpanded
              ? <div style={{ fontSize: 10, fontWeight: 700, color: '#9CA3AF', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.10em', padding: '14px 12px 5px' }}>{sec.label}</div>
              : <div style={{ height: 10 }} />}
            {sec.items.map(item => (
              <NavItem
                key={item.path}
                item={item}
                isExpanded={isExpanded}
                badgeCount={item.badge ? pendingUpgrades : 0}
              />
            ))}
          </div>
        ))}
      </div>

      <div style={{ padding: 8, borderTop: '1px solid rgba(0,0,0,0.10)', flexShrink: 0 }}>
        <div onClick={onToggle}
          style={{ display: 'flex', alignItems: 'center', justifyContent: isExpanded ? 'flex-end' : 'center', padding: '6px 8px', cursor: 'pointer', borderRadius: 6, marginBottom: 6, transition: 'background 0.12s' }}
          onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-hover)'}
          onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
        >
          {isExpanded ? <ChevronLeft size={16} color="var(--text-muted)" /> : <ChevronRight size={16} color="var(--text-muted)" />}
        </div>
        <div onMouseEnter={() => setUserHovered(true)} onMouseLeave={() => setUserHovered(false)}
          style={{ display: 'flex', alignItems: 'center', gap: 10, height: 44, padding: '0 10px', borderRadius: 8, background: userHovered ? 'var(--bg-hover)' : 'transparent', transition: 'background 0.12s', overflow: 'hidden' }}>
          <div style={{ width: 30, height: 30, borderRadius: '50%', background: '#0A0A0A', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, fontWeight: 700, color: '#FFFFFF' }}>{initials}</span>
          </div>
          <div style={{ opacity: isExpanded ? 1 : 0, transform: isExpanded ? 'translateX(0)' : 'translateX(-6px)', transition: 'opacity 0.18s, transform 0.18s', whiteSpace: 'nowrap', minWidth: 0 }}>
            <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-primary)' }}>{admin?.name ?? 'Super Admin'}</div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Super Admin</div>
          </div>
        </div>
        <div onClick={logout}
          style={{ display: 'flex', alignItems: 'center', gap: 10, height: 40, padding: '0 12px', borderRadius: 8, cursor: 'pointer', marginTop: 4, overflow: 'hidden', transition: 'background 0.12s' }}
          onMouseEnter={e => e.currentTarget.style.background = 'var(--negative-bg)'}
          onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
        >
          <LogOut size={17} color="var(--negative)" style={{ flexShrink: 0 }} />
          <span style={{ fontSize: 13, color: 'var(--negative)', opacity: isExpanded ? 1 : 0, transition: 'opacity 0.18s', whiteSpace: 'nowrap' }}>Logout</span>
        </div>
      </div>
    </animated.nav>
  );
}
