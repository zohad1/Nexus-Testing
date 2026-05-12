const VARIANTS = {
  success: { background: 'var(--positive-bg)', border: '1px solid var(--positive-border)', color: 'var(--positive)' },
  danger:  { background: 'var(--negative-bg)', border: '1px solid var(--negative-border)', color: 'var(--negative)' },
  warning: { background: 'var(--warning-bg)',  border: '1px solid var(--warning-border)',  color: 'var(--warning)'  },
  info:    { background: 'rgba(0,0,0,0.06)',   border: '1px solid rgba(0,0,0,0.12)',       color: 'var(--text-secondary)' },
  default: { background: 'var(--bg-elevated)', border: '1px solid var(--border-base)',     color: 'var(--text-primary)'   },
};

export default function Badge({ children, variant = 'default' }) {
  const s = VARIANTS[variant] ?? VARIANTS.default;
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center',
      padding: '2px 8px', borderRadius: 9999,
      fontSize: 11, fontWeight: 600,
      fontFamily: 'var(--font-mono)', letterSpacing: '0.02em',
      whiteSpace: 'nowrap', ...s,
    }}>
      {children}
    </span>
  );
}
