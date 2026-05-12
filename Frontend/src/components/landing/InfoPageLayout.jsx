import { useNavigate } from 'react-router-dom';
import Footer from './Footer';

export default function InfoPageLayout({ title, subtitle, children }) {
  const navigate = useNavigate();

  return (
    <div style={{ minHeight: '100vh', background: '#FFFFFF', fontFamily: "'Inter', sans-serif" }}>

      {/* ── Top nav ───────────────────────────────────────────── */}
      <nav style={{
        position: 'sticky', top: 0,
        background: '#FFFFFF', borderBottom: '1px solid rgba(0,0,0,0.08)',
        padding: '0 32px', height: 64,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        zIndex: 100,
      }}>
        <div
          onClick={() => navigate('/')}
          style={{
            fontSize: 20, fontWeight: 800, color: '#0A0A0A',
            cursor: 'pointer', fontFamily: "'Syne', sans-serif",
            letterSpacing: '-0.3px',
          }}
        >
          NEXUS
        </div>
        <div style={{ display: 'flex', gap: 24, alignItems: 'center' }}>
          <span
            onClick={() => navigate('/')}
            style={{ fontSize: 14, color: '#4B5563', cursor: 'pointer', transition: 'color 0.15s' }}
            onMouseEnter={e => e.currentTarget.style.color = '#0A0A0A'}
            onMouseLeave={e => e.currentTarget.style.color = '#4B5563'}
          >
            Home
          </span>
          <button
            onClick={() => navigate('/login')}
            style={{
              padding: '8px 18px', background: '#0A0A0A',
              color: '#FFFFFF', border: 'none', borderRadius: 8,
              fontSize: 14, fontWeight: 600, cursor: 'pointer',
              fontFamily: "'Inter', sans-serif",
            }}
          >
            Sign In
          </button>
        </div>
      </nav>

      {/* ── Page hero ─────────────────────────────────────────── */}
      <div style={{
        borderBottom: '1px solid rgba(0,0,0,0.06)',
        padding: '64px 32px 48px',
        maxWidth: 800, margin: '0 auto',
      }}>
        <h1 style={{
          fontSize: 40, fontWeight: 800, color: '#0A0A0A',
          margin: '0 0 12px', fontFamily: "'Syne', sans-serif",
          letterSpacing: '-0.5px',
        }}>
          {title}
        </h1>
        {subtitle && (
          <p style={{ fontSize: 16, color: '#4B5563', margin: 0, lineHeight: 1.6 }}>
            {subtitle}
          </p>
        )}
      </div>

      {/* ── Content ───────────────────────────────────────────── */}
      <div style={{ maxWidth: 800, margin: '0 auto', padding: '48px 32px 80px' }}>
        {children}
      </div>

      <Footer />
    </div>
  );
}
