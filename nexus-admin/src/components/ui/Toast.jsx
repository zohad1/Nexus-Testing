import { motion } from 'framer-motion';
import { CheckCircle, XCircle, AlertTriangle, Info, X } from 'lucide-react';

const TYPE_CONFIG = {
  success: { color: 'var(--positive)', Icon: CheckCircle },
  error:   { color: 'var(--negative)', Icon: XCircle },
  warning: { color: 'var(--warning)',  Icon: AlertTriangle },
  info:    { color: '#0A0A0A',         Icon: Info },
};

export default function Toast({ id, message, type = 'info', onRemove }) {
  const cfg = TYPE_CONFIG[type] ?? TYPE_CONFIG.info;
  const Icon = cfg.Icon;
  return (
    <motion.div
      layout
      initial={{ x: 60, opacity: 0 }}
      animate={{ x: 0,  opacity: 1 }}
      exit={{    x: 60, opacity: 0 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      style={{ display: 'flex', alignItems: 'flex-start', gap: 10, background: '#FFFFFF', border: '1px solid var(--border-base)', borderLeft: `3px solid ${cfg.color}`, borderRadius: 'var(--radius-md)', boxShadow: '0 4px 16px rgba(0,0,0,0.08)', padding: '13px 14px', minWidth: 300, maxWidth: 380, pointerEvents: 'all' }}
    >
      <Icon size={16} color={cfg.color} style={{ flexShrink: 0, marginTop: 1 }} />
      <span style={{ flex: 1, fontSize: 13, color: 'var(--text-primary)', lineHeight: 1.5 }}>{message}</span>
      <button onClick={() => onRemove(id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: 0, lineHeight: 1, flexShrink: 0 }}
        onMouseEnter={e => e.currentTarget.style.color = 'var(--text-primary)'}
        onMouseLeave={e => e.currentTarget.style.color = 'var(--text-muted)'}>
        <X size={14} />
      </button>
    </motion.div>
  );
}
