import { useState } from 'react';
import { motion } from 'framer-motion';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { staggerItem } from '../../lib/animations';

export default function StatCard({
  title, value, change, changeType = 'neutral',
  icon: Icon, iconBg = '#0A0A0A',
  suffix, prefix, description,
}) {
  const [hovered, setHovered] = useState(false);

  const changeColor =
    changeType === 'up'   ? 'var(--positive)' :
    changeType === 'down' ? 'var(--negative)'  : 'var(--text-muted)';

  const ChangeIcon =
    changeType === 'up'   ? TrendingUp  :
    changeType === 'down' ? TrendingDown : Minus;

  return (
    <motion.div
      variants={staggerItem}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        background: '#FFFFFF',
        border: hovered ? '1px solid rgba(0,0,0,0.18)' : '1px solid rgba(0,0,0,0.12)',
        borderRadius: 'var(--radius-lg)',
        padding: 24,
        boxShadow: hovered
          ? '0 4px 16px rgba(0,0,0,0.10), 0 1px 4px rgba(0,0,0,0.06)'
          : '0 1px 3px rgba(0,0,0,0.06), 0 1px 2px rgba(0,0,0,0.04)',
        transition: 'border 0.15s, box-shadow 0.15s',
        display: 'flex', flexDirection: 'column', gap: 12,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
        <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
          {title}
        </div>
        {Icon && (
          <div style={{ width: 44, height: 44, borderRadius: 'var(--radius-md)', background: iconBg, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Icon size={22} color="#FFFFFF" />
          </div>
        )}
      </div>

      <div style={{ fontSize: 28, fontWeight: 700, color: 'var(--text-primary)', fontFamily: 'var(--font-mono)', lineHeight: 1 }}>
        {prefix}{value}{suffix}
      </div>

      {(change !== undefined || description) && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {change !== undefined && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 4, color: changeColor, fontSize: 12, fontWeight: 500 }}>
              <ChangeIcon size={13} />
              <span>{change}</span>
            </div>
          )}
          {description && <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{description}</div>}
        </div>
      )}
    </motion.div>
  );
}
