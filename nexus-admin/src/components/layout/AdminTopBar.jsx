import { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Menu, RefreshCw, Bell, ChevronDown, User, Settings, LogOut, Shield } from 'lucide-react';
import { dashboardAPI, notificationsAPI, getToken } from '../../lib/api';
import AdminSearch from '../admin/AdminSearch';

const ROUTE_TITLES = {
  '/dashboard':     'Dashboard',
  '/users':         'Users',
  '/data':          'Data Monitor',
  '/ai-models':     'AI Models',
  '/alerts':        'Alerts',
  '/audit':         'Audit Trail',
  '/reports':       'Reports',
  '/notifications': 'Notifications',
  '/system':        'System',
  '/upgrades':      'Upgrade Requests',
  '/portfolio':     'Portfolio Overview',
};

/* ── Admin Profile Dropdown ─────────────────────────────────────────────── */
function AdminProfileDropdown({ user, onSignOut, navigate }) {
  const [open,      setOpen]      = useState(false);
  const [liveUser,  setLiveUser]  = useState(null);
  const dropdownRef               = useRef(null);

  // Fetch fresh user data from /auth/me on mount
  useEffect(() => {
    const load = async () => {
      try {
        const token = getToken();
        if (!token) return;
        const res = await fetch('http://localhost:8000/auth/me', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) setLiveUser(await res.json());
      } catch {}
    };
    load();
  }, []);

  // Prefer live data, fall back to stored admin user prop
  const displayUser = liveUser ?? user;

  // Close on outside click
  useEffect(() => {
    const handler = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const getInitials = (name) => {
    if (!name) return 'AD';
    return name.split(' ').map(w => w[0]).filter(Boolean).join('').toUpperCase().slice(0, 2);
  };

  const MENU_ITEMS = [
    {
      icon:    User,
      label:   'My Profile',
      desc:    'View and edit account',
      onClick: () => { navigate('/profile'); setOpen(false); },
      danger:  false,
    },
    {
      icon:    Shield,
      label:   'Admin Dashboard',
      desc:    'Back to overview',
      onClick: () => { navigate('/dashboard'); setOpen(false); },
      danger:  false,
    },
    {
      icon:    Settings,
      label:   'System Settings',
      desc:    'Platform configuration',
      onClick: () => { navigate('/system'); setOpen(false); },
      danger:  false,
    },
    {
      icon:    LogOut,
      label:   'Sign Out',
      desc:    'End admin session',
      onClick: () => { setOpen(false); onSignOut?.(); },
      danger:  true,
    },
  ];

  return (
    <div ref={dropdownRef} style={{ position: 'relative' }}>

      {/* Avatar trigger */}
      <button
        onClick={() => setOpen(p => !p)}
        style={{
          display:      'flex',
          alignItems:   'center',
          gap:          8,
          background:   open ? 'var(--bg-hover)' : 'none',
          border:       '1px solid var(--border-base)',
          borderRadius: 10,
          padding:      '4px 10px 4px 4px',
          cursor:       'pointer',
          transition:   'background 0.15s',
        }}
        onMouseEnter={e => { if (!open) e.currentTarget.style.background = 'var(--bg-hover)'; }}
        onMouseLeave={e => { if (!open) e.currentTarget.style.background = 'none'; }}
      >
        {/* Avatar circle */}
        {displayUser?.avatar_url ? (
          <img
            src={displayUser.avatar_url}
            alt="avatar"
            style={{
              width:        28,
              height:       28,
              borderRadius: '50%',
              objectFit:    'cover',
              border:       '2px solid var(--border-base)',
              flexShrink:   0,
            }}
          />
        ) : (
          <div style={{
            width:          28,
            height:         28,
            borderRadius:   '50%',
            background:     '#0A0A0A',
            color:          '#FFFFFF',
            display:        'flex',
            alignItems:     'center',
            justifyContent: 'center',
            fontSize:       11,
            fontWeight:     700,
            fontFamily:     'var(--font-mono)',
            flexShrink:     0,
          }}>
            {getInitials(displayUser?.full_name || displayUser?.username)}
          </div>
        )}

        {/* Name */}
        <div style={{ textAlign: 'left' }}>
          <div style={{
            fontSize:   12,
            fontWeight: 700,
            color:      'var(--text-primary)',
            lineHeight: 1.2,
            maxWidth:   80,
            overflow:   'hidden',
            whiteSpace: 'nowrap',
            textOverflow: 'ellipsis',
          }}>
            {displayUser?.full_name || displayUser?.username || 'Admin'}
          </div>
          <div style={{
            fontSize:      9,
            color:         '#DC2626',
            fontFamily:    'var(--font-mono)',
            textTransform: 'uppercase',
            letterSpacing: '0.06em',
            fontWeight:    700,
          }}>
            Administrator
          </div>
        </div>

        <ChevronDown
          size={12}
          color="var(--text-muted)"
          style={{ transform: open ? 'rotate(180deg)' : 'rotate(0)', transition: 'transform 0.15s', flexShrink: 0 }}
        />
      </button>

      {/* Dropdown menu */}
      {open && (
        <div style={{
          position:     'absolute',
          top:          'calc(100% + 8px)',
          right:        0,
          background:   '#FFFFFF',
          border:       '1px solid var(--border-base)',
          borderRadius: 12,
          minWidth:     230,
          boxShadow:    '0 8px 32px rgba(0,0,0,0.12)',
          zIndex:       200,
          overflow:     'hidden',
        }}>
          {/* User info header */}
          <div style={{
            padding:      '14px 16px',
            borderBottom: '1px solid var(--border-base)',
            background:   'var(--bg-surface)',
          }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 2 }}>
              {displayUser?.full_name || displayUser?.username || 'Administrator'}
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
              {displayUser?.email || ''}
            </div>
            <div style={{
              display:       'inline-flex',
              marginTop:     6,
              background:    'rgba(220,38,38,0.1)',
              color:         '#DC2626',
              borderRadius:  20,
              padding:       '2px 10px',
              fontSize:      9,
              fontWeight:    800,
              fontFamily:    'var(--font-mono)',
              textTransform: 'uppercase',
              letterSpacing: '0.08em',
            }}>
              Admin Access
            </div>
          </div>

          {/* Menu items */}
          <div style={{ padding: '6px 0' }}>
            {MENU_ITEMS.map((item, i) => (
              <button
                key={i}
                onClick={item.onClick}
                style={{
                  display:    'flex',
                  alignItems: 'center',
                  gap:        12,
                  width:      '100%',
                  padding:    '9px 14px',
                  background: 'none',
                  border:     'none',
                  cursor:     'pointer',
                  textAlign:  'left',
                  transition: 'background 0.1s',
                }}
                onMouseEnter={e => {
                  e.currentTarget.style.background = item.danger ? 'rgba(220,38,38,0.06)' : 'var(--bg-hover)';
                }}
                onMouseLeave={e => {
                  e.currentTarget.style.background = 'none';
                }}
              >
                <div style={{
                  width:          30,
                  height:         30,
                  borderRadius:   7,
                  background:     item.danger ? 'rgba(220,38,38,0.08)' : 'var(--bg-surface)',
                  border:         '1px solid var(--border-base)',
                  display:        'flex',
                  alignItems:     'center',
                  justifyContent: 'center',
                  flexShrink:     0,
                }}>
                  <item.icon size={14} color={item.danger ? '#DC2626' : 'var(--text-secondary)'} />
                </div>
                <div>
                  <div style={{
                    fontSize:   13,
                    fontWeight: 600,
                    color:      item.danger ? '#DC2626' : 'var(--text-primary)',
                    lineHeight: 1.2,
                  }}>
                    {item.label}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 1 }}>
                    {item.desc}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function AdminTopBar({ onMenuToggle, user, onSignOut }) {
  const location = useLocation();
  const navigate  = useNavigate();
  const pageTitle = ROUTE_TITLES[location.pathname] ?? 'Admin';

  const [spinning,   setSpinning]   = useState(false);
  const [notifCount, setNotifCount] = useState(0);
  const [systemOk,   setSystemOk]   = useState(true);

  useEffect(() => {
    fetchNotifCount();
    fetchSystemHealth();
    const iv = setInterval(() => { fetchNotifCount(); fetchSystemHealth(); }, 30000);
    return () => clearInterval(iv);
  }, []);

  // Refetch badge count whenever the user navigates back from the notifications page
  useEffect(() => {
    fetchNotifCount();
  }, [location.pathname]);

  async function fetchNotifCount() {
    try {
      const res = await notificationsAPI.getCount();
      setNotifCount(res.data.total ?? 0);
    } catch {
      // silently skip — badge just won't show
    }
  }

  async function fetchSystemHealth() {
    try {
      const res = await dashboardAPI.getSystemHealth();
      const h = res.data;
      const dbOk  = h.database && !h.database.error;
      const sched = h.scheduler?.running !== false;
      setSystemOk(dbOk && sched);
    } catch {
      setSystemOk(false);
    }
  }

  function handleRefresh() {
    setSpinning(true);
    fetchNotifCount();
    fetchSystemHealth();
    window.dispatchEvent(new CustomEvent('nexus:refresh'));
    setTimeout(() => setSpinning(false), 1200);
  }

  return (
    <header style={{
      height: 56, position: 'fixed', top: 0, right: 0, left: 0, zIndex: 50,
      background: 'rgba(255,255,255,0.96)', backdropFilter: 'blur(12px)',
      WebkitBackdropFilter: 'blur(12px)',
      borderBottom: '1px solid rgba(0,0,0,0.12)',
      boxShadow: '0 1px 0 rgba(0,0,0,0.06)',
      display: 'flex', alignItems: 'center',
      justifyContent: 'space-between', padding: '0 20px', gap: 16,
    }}>
      {/* Left */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexShrink: 0 }}>
        <button onClick={onMenuToggle} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)', padding: 6, borderRadius: 6, lineHeight: 1 }}
          onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-hover)'}
          onMouseLeave={e => e.currentTarget.style.background = 'none'}>
          <Menu size={18} />
        </button>
        <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
          Admin
          <span style={{ margin: '0 6px' }}>/</span>
          <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{pageTitle}</span>
        </div>
      </div>

      {/* Center: search */}
      <AdminSearch />

      {/* Right */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
        {/* System status */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '5px 12px', background: 'var(--bg-surface)', border: '1px solid var(--border-base)', borderRadius: 20, marginRight: 4 }}>
          <span style={{ width: 6, height: 6, borderRadius: '50%', background: systemOk ? 'var(--positive)' : 'var(--negative)', display: 'inline-block', flexShrink: 0 }} />
          <span style={{ fontSize: 11, color: systemOk ? 'var(--positive)' : 'var(--negative)', fontFamily: 'var(--font-mono)', whiteSpace: 'nowrap' }}>
            {systemOk ? 'All Systems Running' : 'Issues Detected'}
          </span>
        </div>

        {/* Refresh */}
        <button onClick={handleRefresh} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)', padding: 7, borderRadius: 6, lineHeight: 1 }}
          onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-hover)'}
          onMouseLeave={e => e.currentTarget.style.background = 'none'}>
          <RefreshCw size={15} style={{ animation: spinning ? 'spin 1s linear infinite' : 'none', color: spinning ? 'var(--accent)' : 'var(--text-secondary)', transition: 'color 0.2s' }} />
        </button>

        {/* Bell */}
        <div onClick={() => navigate('/notifications')} style={{ position: 'relative', cursor: 'pointer', padding: 7, borderRadius: 6, lineHeight: 1 }}
          onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-hover)'}
          onMouseLeave={e => e.currentTarget.style.background = 'none'}>
          <Bell size={17} color="var(--text-secondary)" />
          {notifCount > 0 && (
            <span style={{ position: 'absolute', top: 2, right: 2, minWidth: 16, height: 16, background: 'var(--negative)', color: '#fff', borderRadius: 8, fontSize: 9, fontFamily: 'var(--font-mono)', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 3px' }}>
              {notifCount}
            </span>
          )}
        </div>

        {/* Profile dropdown */}
        <AdminProfileDropdown user={user} onSignOut={onSignOut} navigate={navigate} />
      </div>
    </header>
  );
}
