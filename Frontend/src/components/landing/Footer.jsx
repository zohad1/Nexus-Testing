import { useNavigate } from 'react-router-dom';
import { Github, Twitter, Linkedin } from 'lucide-react';

export default function Footer() {
  const navigate = useNavigate();

  const isLoggedIn = () => !!sessionStorage.getItem('nexus_token');

  const handlePlatformLink = (path) => {
    navigate(isLoggedIn() ? path : '/login');
  };

  const platformLinks = [
    { label: 'Dashboard',        path: '/app/dashboard' },
    { label: 'Market Hub',       path: '/app/market'    },
    { label: 'Sentiment Engine', path: '/app/sentiment' },
    { label: 'Anomaly Monitor',  path: '/app/anomaly'   },
    { label: 'Decision Engine',  path: '/app/decision'  },
  ];

  const companyLinks = [
    { label: 'About',      path: '/about'     },
    { label: 'Contact',    path: '/contact'   },
    { label: 'Enterprise', path: '/enterprise'},
  ];

  const legalLinks = [
    { label: 'Privacy Policy',   path: '/privacy'    },
    { label: 'Terms of Service', path: '/terms'      },
    { label: 'Security',         path: '/security'   },
    { label: 'Compliance',       path: '/compliance' },
  ];

  const colTitle = {
    fontSize: 11, fontWeight: 700, color: '#9CA3AF',
    textTransform: 'uppercase', letterSpacing: '0.10em',
    marginBottom: 20,
    fontFamily: "'JetBrains Mono', monospace",
  };

  const linkBase = {
    fontSize: 14, color: '#6B7280', cursor: 'pointer',
    display: 'block', marginBottom: 12,
    textDecoration: 'none', transition: 'color 0.15s',
  };

  return (
    <footer style={{
      background:    '#F8F9FA',
      borderTop:     '1px solid rgba(0,0,0,0.08)',
      paddingTop:    60,
      paddingBottom: 0,
    }}>
      <div style={{ maxWidth: 1160, margin: '0 auto', padding: '0 32px' }}>

        {/* ── Main grid ─────────────────────────────────────────── */}
        <div style={{
          display:             'grid',
          gridTemplateColumns: '2fr 1fr 1fr 1fr',
          gap:                 48,
          paddingBottom:       60,
        }}
          className="footer-grid-responsive"
        >
          {/* Column 1 — Brand */}
          <div>
            <div style={{
              fontSize: 22, fontWeight: 800, color: '#0A0A0A',
              marginBottom: 12, fontFamily: "'Syne', sans-serif",
              letterSpacing: '-0.5px', cursor: 'pointer',
            }}
              onClick={() => navigate('/')}
            >
              NEXUS
            </div>
            <p style={{
              fontSize: 14, color: '#6B7280', lineHeight: 1.7,
              marginBottom: 20, maxWidth: 220,
            }}>
              One platform. Every signal.<br />
              Built for institutional clarity.
            </p>
            <div style={{ fontSize: 13, color: '#9CA3AF' }}>
              © 2026 NEXUS Intelligence, Inc.
            </div>
          </div>

          {/* Column 2 — Platform */}
          <div>
            <div style={colTitle}>Platform</div>
            {platformLinks.map(link => (
              <div
                key={link.label}
                onClick={() => handlePlatformLink(link.path)}
                style={linkBase}
                onMouseEnter={e => e.currentTarget.style.color = '#0A0A0A'}
                onMouseLeave={e => e.currentTarget.style.color = '#6B7280'}
              >
                {link.label}
              </div>
            ))}
          </div>

          {/* Column 3 — Company */}
          <div>
            <div style={colTitle}>Company</div>
            {companyLinks.map(link => (
              <div
                key={link.label}
                onClick={() => navigate(link.path)}
                style={linkBase}
                onMouseEnter={e => e.currentTarget.style.color = '#0A0A0A'}
                onMouseLeave={e => e.currentTarget.style.color = '#6B7280'}
              >
                {link.label}
              </div>
            ))}
          </div>

          {/* Column 4 — Legal */}
          <div>
            <div style={colTitle}>Legal</div>
            {legalLinks.map(link => (
              <div
                key={link.label}
                onClick={() => navigate(link.path)}
                style={linkBase}
                onMouseEnter={e => e.currentTarget.style.color = '#0A0A0A'}
                onMouseLeave={e => e.currentTarget.style.color = '#6B7280'}
              >
                {link.label}
              </div>
            ))}
          </div>
        </div>

        {/* ── Bottom bar ────────────────────────────────────────── */}
        <div style={{
          borderTop:      '1px solid rgba(0,0,0,0.08)',
          padding:        '20px 0',
          display:        'flex',
          justifyContent: 'space-between',
          alignItems:     'center',
          flexWrap:       'wrap',
          gap:            12,
        }}>
          <div style={{ fontSize: 12, color: '#9CA3AF', fontFamily: "'JetBrains Mono', monospace" }}>
            Created by{' '}
            <a
              href="https://www.novanex.com.pk/"
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: '#9CA3AF', fontWeight: 700, textDecoration: 'none', transition: 'color 0.15s' }}
              onMouseEnter={e => e.currentTarget.style.color = '#0A0A0A'}
              onMouseLeave={e => e.currentTarget.style.color = '#9CA3AF'}
            >
              NovaNex
            </a>
          </div>

          <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
            {[
              {
                label: 'GitHub',
                href:  'https://github.com/Armaghan195/Nexus',
                Icon:  Github,
              },
              {
                label: 'Twitter',
                href:  'https://twitter.com',
                Icon:  Twitter,
              },
              {
                label: 'LinkedIn',
                href:  'https://linkedin.com',
                Icon:  Linkedin,
              },
            ].map(({ label, href, Icon }) => (
              <a
                key={label}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={label}
                style={{ color: '#9CA3AF', display: 'flex', transition: 'color 0.15s' }}
                onMouseEnter={e => e.currentTarget.style.color = '#0A0A0A'}
                onMouseLeave={e => e.currentTarget.style.color = '#9CA3AF'}
              >
                <Icon size={18} />
              </a>
            ))}
          </div>
        </div>
      </div>

      <style>{`
        @media (max-width: 768px) {
          .footer-grid-responsive {
            grid-template-columns: 1fr 1fr !important;
          }
        }
        @media (max-width: 480px) {
          .footer-grid-responsive {
            grid-template-columns: 1fr !important;
          }
        }
      `}</style>
    </footer>
  );
}
