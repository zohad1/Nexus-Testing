export default function DashboardPlaceholder() {
  return (
    <div style={{ color: 'var(--text-primary)', fontFamily: 'Syne, sans-serif' }}>
      <h1 style={{ fontSize: 32, fontWeight: 700, marginBottom: 16 }}>
        Portfolio Overview
      </h1>
      <p style={{ color: '#9CA3AF', fontFamily: "'DM Sans', sans-serif", fontSize: 15 }}>
        Dashboard content coming soon. Layout shell is working correctly.
      </p>

      <div style={{
        marginTop: 32,
        display: 'grid',
        gridTemplateColumns: 'repeat(4, 1fr)',
        gap: 16,
      }}>
        {['Portfolio Value', 'P&L Today', 'Risk Score', 'Active Alerts'].map(t => (
          <div key={t} style={{
            background: '#F1F3F5',
            border: '1px solid rgba(0,0,0,0.08)',
            borderRadius: 8,
            padding: '20px 24px',
            fontFamily: "'DM Sans', sans-serif",
            color: '#9CA3AF',
            fontSize: 13,
          }}>
            {t}
            <div style={{
              fontFamily: "'JetBrains Mono', monospace",
              fontSize: 24,
              color: '#0A0A0A',
              marginTop: 8,
            }}>
              —
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
