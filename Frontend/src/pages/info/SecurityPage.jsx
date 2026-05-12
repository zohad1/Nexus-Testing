import InfoPageLayout from '../../components/landing/InfoPageLayout';

const h2 = { fontSize: 20, fontWeight: 700, color: '#0A0A0A', margin: '36px 0 10px', fontFamily: "'Syne', sans-serif" };
const p  = { fontSize: 14, color: '#4B5563', lineHeight: 1.8, margin: '0 0 14px' };

const PRACTICES = [
  { icon: '🔐', title: 'Password Hashing',   desc: 'All passwords hashed with bcrypt (cost factor 12). Plain text passwords are never stored.' },
  { icon: '🔑', title: 'JWT Authentication', desc: 'Access tokens expire in 24 hours. Refresh tokens expire in 7 days. Tokens are signed with HS256.' },
  { icon: '🛡️', title: 'API Key Encryption', desc: 'Binance API keys encrypted with Fernet symmetric encryption before database storage.' },
  { icon: '🚦', title: 'Rate Limiting',       desc: 'Login attempts limited to 5 per minute. Registration limited to 3 per minute per IP.' },
  { icon: '📋', title: 'Audit Trail',         desc: 'All sensitive actions logged with user ID, timestamp, IP address, and action type.' },
  { icon: '🔒', title: 'Security Headers',    desc: 'HSTS, X-Frame-Options, X-Content-Type-Options, Referrer-Policy headers applied to all responses.' },
  { icon: '✉️', title: 'Email Verification',  desc: '6-digit codes with 10-minute expiry and 5-attempt limit for account verification.' },
  { icon: '🌐', title: 'HTTPS Only',          desc: 'All production traffic encrypted with TLS. HTTP connections redirected to HTTPS.' },
];

const RECOMMENDATIONS = [
  'Use a strong unique password for your NEXUS account',
  'Never share your API keys with anyone',
  'Use Binance Testnet keys instead of live API keys',
  'Log out of shared computers after use',
  'Enable 2FA on your connected Binance account',
];

export default function SecurityPage() {
  return (
    <InfoPageLayout
      title="Security"
      subtitle="How we protect your account and data."
    >
      <p style={p}>
        Security is a core part of the NEXUS platform. Here is an overview
        of the technical measures we have implemented to protect your data.
      </p>

      <div style={{
        display: 'grid', gridTemplateColumns: '1fr 1fr',
        gap: 16, margin: '32px 0',
      }}
        className="security-grid-responsive"
      >
        {PRACTICES.map(item => (
          <div key={item.title} style={{
            background: '#F8F9FA', border: '1px solid rgba(0,0,0,0.06)',
            borderRadius: 10, padding: 20,
          }}>
            <div style={{ fontSize: 24, marginBottom: 10 }}>{item.icon}</div>
            <div style={{ fontSize: 14, fontWeight: 700, color: '#0A0A0A', marginBottom: 6 }}>
              {item.title}
            </div>
            <div style={{ fontSize: 13, color: '#4B5563', lineHeight: 1.6 }}>
              {item.desc}
            </div>
          </div>
        ))}
      </div>

      <h2 style={h2}>Responsible Disclosure</h2>
      <p style={p}>
        If you discover a security vulnerability in NEXUS, please report
        it responsibly to{' '}
        <a href="mailto:nexusaiofficial0@gmail.com" style={{ color: '#0A0A0A', fontWeight: 600 }}>
          nexusaiofficial0@gmail.com
        </a>.
        Do not publicly disclose vulnerabilities before we have had a chance
        to address them. We appreciate responsible security research.
      </p>

      <h2 style={h2}>Recommendations for Users</h2>
      <div>
        {RECOMMENDATIONS.map((rec, i) => (
          <div key={i} style={{ display: 'flex', gap: 10, marginBottom: 10, alignItems: 'flex-start' }}>
            <span style={{ color: '#16A34A', flexShrink: 0, marginTop: 1, fontWeight: 700 }}>✓</span>
            <span style={{ fontSize: 14, color: '#4B5563' }}>{rec}</span>
          </div>
        ))}
      </div>

      <style>{`
        @media (max-width: 540px) {
          .security-grid-responsive {
            grid-template-columns: 1fr !important;
          }
        }
      `}</style>
    </InfoPageLayout>
  );
}
