export default function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '48px 24px', textAlign: 'center', gap: 12 }}>
      {Icon && <Icon size={48} color="var(--text-muted)" strokeWidth={1.5} />}
      {title && <div style={{ fontSize: 16, fontWeight: 600, color: 'var(--text-primary)', marginTop: 4 }}>{title}</div>}
      {description && <div style={{ fontSize: 13, color: 'var(--text-secondary)', maxWidth: 320, lineHeight: 1.6 }}>{description}</div>}
      {action && (
        <button onClick={action.onClick} style={{ marginTop: 8, padding: '9px 18px', background: '#0A0A0A', color: '#FFFFFF', border: 'none', borderRadius: 'var(--radius-md)', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
          {action.label}
        </button>
      )}
    </div>
  );
}
