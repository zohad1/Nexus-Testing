import { NavLink, Outlet } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  User, Shield, Bell, Link, Palette, AlertTriangle,
  Database, CreditCard,
} from 'lucide-react';
import { pageVariants } from '../../lib/animations';

const monoSm = { fontFamily: "'JetBrains Mono', monospace", fontSize: 11 };

const NAV = [
  { section: 'ACCOUNT', items: [
    { path: 'profile',    icon: User,          label: 'Profile'            },
    { path: 'security',   icon: Shield,        label: 'Security'           },
    { path: 'notifs',     icon: Bell,          label: 'Notifications'      },
    { path: 'accounts',   icon: Link,          label: 'Connected Accounts' },
  ]},
  { section: 'PREFERENCES', items: [
    { path: 'appearance', icon: Palette,       label: 'Appearance'          },
    { path: 'alerts',     icon: AlertTriangle, label: 'Alert Configuration' },
    { path: 'data',       icon: Database,      label: 'Data & Privacy'      },
  ]},
  { section: 'BILLING', items: [
    { path: 'plan',       icon: CreditCard,    label: 'Plan & Billing'      },
  ]},
];

function NavItem({ item }) {
  const Icon = item.icon;
  return (
    <NavLink
      to={item.path}
      style={({ isActive }) => ({
        display: 'flex', alignItems: 'center', gap: 10,
        padding: '10px 12px', borderRadius: 6, cursor: 'pointer',
        background: isActive ? 'var(--sidebar-active)' : 'transparent',
        color: isActive ? 'var(--btn-primary-fg)' : 'var(--text-secondary)',
        fontSize: 13, marginBottom: 2,
        transition: 'background 0.12s, color 0.12s',
        textDecoration: 'none',
      })}
    >
      {({ isActive }) => (
        <>
          <Icon size={16} color={isActive ? 'var(--btn-primary-fg)' : 'var(--text-secondary)'} />
          {item.label}
        </>
      )}
    </NavLink>
  );
}

export default function SettingsLayout() {
  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      style={{ display: 'flex', height: '100%', background: 'var(--bg-primary)', minHeight: '100vh' }}
    >
      {/* Left nav */}
      <div style={{
        width: 220, flexShrink: 0, background: 'var(--bg-primary)',
        borderRight: '1px solid var(--border-color)',
        display: 'flex', flexDirection: 'column',
        padding: '24px 12px',
      }}>
        <div style={{
          fontSize: 20, fontWeight: 700, color: 'var(--text-primary)',
          fontFamily: "'Syne', sans-serif", padding: '0 12px', marginBottom: 16,
        }}>
          Settings
        </div>

        {NAV.map(group => (
          <div key={group.section}>
            <div style={{
              ...monoSm, color: 'var(--text-muted)', textTransform: 'uppercase',
              letterSpacing: '0.1em', padding: '0 12px', margin: '12px 0 4px',
            }}>
              {group.section}
            </div>
            {group.items.map(item => <NavItem key={item.path} item={item} />)}
          </div>
        ))}

        <div style={{ marginTop: 'auto' }}>
          <div style={{ height: 1, background: 'var(--border-color)', margin: '12px 0' }} />
          <div style={{ ...monoSm, color: 'var(--text-muted)', padding: '0 12px' }}>NEXUS v1.0.0</div>
        </div>
      </div>

      {/* Right content */}
      <div style={{ flex: 1, overflowY: 'auto', padding: 32 }}>
        <div style={{ maxWidth: 680 }}>
          <Outlet />
        </div>
      </div>

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </motion.div>
  );
}
