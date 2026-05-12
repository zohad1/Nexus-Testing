import { useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { User, Settings, BarChart2, FileText, LogOut } from 'lucide-react';
import { useCurrentUser } from '../../hooks/useCurrentUser';
import usePlanStore from '../../store/usePlanStore';

const MENU_ITEMS = [
  { icon: User,      label: 'My Profile',   route: '/app/profile'          },
  { icon: Settings,  label: 'Settings',     route: '/app/settings/profile' },
  { icon: BarChart2, label: 'My Portfolio', route: '/app/portfolio'        },
  { icon: FileText,  label: 'Reports',      route: '/app/reports'          },
];

const ROLE_BADGE = {
  analyst:           { label: 'Analyst',           bg: '#F3F4F6', color: '#374151' },
  trader:            { label: 'Trader',             bg: '#ECFDF5', color: '#059669' },
  portfolio_manager: { label: 'Portfolio Manager',  bg: '#EFF6FF', color: '#2563EB' },
  admin:             { label: 'Administrator',      bg: '#FFF7ED', color: '#C2410C' },
};

function MenuItem({ icon: Icon, label, color = '#0A0A0A', iconColor = '#4B5563', hoverBg = '#F1F3F5', onClick }) {
  return (
    <div
      onClick={onClick}
      style={{
        display: 'flex', alignItems: 'center', gap: 10,
        padding: '10px 12px', borderRadius: 6, cursor: 'pointer',
        transition: 'background 0.1s',
      }}
      onMouseEnter={e => { e.currentTarget.style.background = hoverBg; }}
      onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; }}
    >
      <Icon size={16} color={iconColor} />
      <span style={{ fontSize: 13, color, lineHeight: 1 }}>{label}</span>
    </div>
  );
}

export default function ProfileDropdown({ open, onClose, anchorRef }) {
  const navigate   = useNavigate();
  const ref        = useRef(null);
  const { fullName, email, role, initials, roleDisplay, avatarUrl } = useCurrentUser();
  const clearPlan  = usePlanStore((s) => s.clearPlan);

  const badge = ROLE_BADGE[role] || ROLE_BADGE.analyst;

  useEffect(() => {
    if (!open) return;
    function handle(e) {
      const insidePanel  = ref.current && ref.current.contains(e.target);
      const insideAnchor = anchorRef?.current && anchorRef.current.contains(e.target);
      if (!insidePanel && !insideAnchor) onClose();
    }
    document.addEventListener('mousedown', handle);
    return () => document.removeEventListener('mousedown', handle);
  }, [open, onClose, anchorRef]);

  function go(route) {
    onClose();
    if (route) navigate(route);
  }

  function handleSignOut() {
    onClose();
    sessionStorage.removeItem('nexus_token');
    sessionStorage.removeItem('nexus_user');
    sessionStorage.removeItem('nexus_user_data');
    clearPlan();
    navigate('/login');
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          ref={ref}
          initial={{ opacity: 0, y: -8, scale: 0.96 }}
          animate={{ opacity: 1, y: 0,  scale: 1    }}
          exit={{    opacity: 0, y: -8, scale: 0.96 }}
          transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
          style={{
            position: 'absolute',
            top: 'calc(100% + 8px)',
            right: 0,
            width: 248,
            background: '#FFFFFF',
            border: '1px solid rgba(0,0,0,0.1)',
            borderRadius: 10,
            boxShadow: '0 8px 32px rgba(0,0,0,0.12)',
            padding: 8,
            zIndex: 200,
            transformOrigin: 'top right',
          }}
        >
          {/* ── User info ─────────────────────────────────────────── */}
          <div style={{
            display: 'flex', alignItems: 'center', gap: 12,
            padding: 12,
            borderBottom: '1px solid rgba(0,0,0,0.08)',
            marginBottom: 8,
          }}>
            {/* Avatar: photo if available, else initials */}
            <div style={{
              width: 40, height: 40, borderRadius: '50%',
              background: '#0A0A0A', flexShrink: 0,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              overflow: 'hidden',
            }}>
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={fullName}
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              ) : (
                <span style={{
                  fontFamily: "'JetBrains Mono', monospace",
                  fontSize: 14, fontWeight: 700, color: '#FFFFFF',
                }}>
                  {initials}
                </span>
              )}
            </div>

            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontSize: 14, fontWeight: 600, color: '#0A0A0A', lineHeight: 1.3 }}>
                {fullName || 'User'}
              </div>
              {/* Role badge */}
              <div style={{ marginTop: 3 }}>
                <span style={{
                  display: 'inline-block',
                  background: badge.bg,
                  color: badge.color,
                  fontSize: 11,
                  fontWeight: 600,
                  padding: '2px 7px',
                  borderRadius: 10,
                  lineHeight: 1.6,
                }}>
                  {badge.label}
                </span>
              </div>
              <div style={{
                fontSize: 11, color: '#9CA3AF', marginTop: 3,
                overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
              }}>
                {email}
              </div>
            </div>
          </div>

          {/* ── Menu items ────────────────────────────────────────── */}
          {MENU_ITEMS.map((item) => (
            <MenuItem
              key={item.label}
              icon={item.icon}
              label={item.label}
              onClick={() => go(item.route)}
            />
          ))}

          {/* ── Divider + sign out ────────────────────────────────── */}
          <div style={{ height: 1, background: 'rgba(0,0,0,0.08)', margin: '8px 0' }} />
          <MenuItem
            icon={LogOut}
            label="Sign Out"
            color="#DC2626"
            iconColor="#DC2626"
            hoverBg="rgba(220,38,38,0.06)"
            onClick={handleSignOut}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
