import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

export default function ProfilePage() {
  const navigate = useNavigate();

  return (
    <div style={{
      minHeight: '100%',
      background: '#FFFFFF',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 12,
      padding: '32px 20px',
      textAlign: 'center',
    }}>
      <button
        onClick={() => navigate(-1)}
        style={{
          position: 'absolute',
          top: 24,
          left: 28,
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          background: 'none',
          border: 'none',
          color: 'var(--text-secondary)',
          cursor: 'pointer',
          fontFamily: 'var(--font-body)',
          fontSize: 13,
        }}
      >
        <ArrowLeft size={14} />
        Back
      </button>
      <h1 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 28, fontWeight: 800, color: 'var(--text-primary)' }}>
        My Profile
      </h1>
      <p style={{ margin: 0, fontFamily: 'var(--font-body)', fontSize: 14, color: 'var(--text-secondary)' }}>
        Profile management coming soon
      </p>
    </div>
  );
}
