import InfoPageLayout from '../../components/landing/InfoPageLayout';

const h2 = { fontSize: 20, fontWeight: 700, color: '#0A0A0A', margin: '36px 0 10px', fontFamily: "'Syne', sans-serif" };
const p  = { fontSize: 14, color: '#4B5563', lineHeight: 1.8, margin: '0 0 14px' };

export default function PrivacyPage() {
  return (
    <InfoPageLayout
      title="Privacy Policy"
      subtitle="Last updated: May 2026"
    >
      <p style={p}>
        NEXUS Intelligence ("we", "our", "us") is committed to protecting
        your privacy. This policy explains how we collect, use, and safeguard
        your information when you use the NEXUS platform.
      </p>

      <h2 style={h2}>1. Information We Collect</h2>
      <p style={p}>
        We collect information you provide directly: name, email address,
        phone number (optional), and account credentials. We also collect
        usage data including pages visited, features used, and interaction
        patterns to improve the platform.
      </p>

      <h2 style={h2}>2. How We Use Your Information</h2>
      <p style={p}>
        Your information is used to provide and improve our services,
        send verification codes and account notifications, process upgrade
        requests, and respond to support inquiries. We do not sell your
        personal data to third parties.
      </p>

      <h2 style={h2}>3. Data Security</h2>
      <p style={p}>
        All passwords are hashed using bcrypt. API keys for connected
        exchanges are encrypted using Fernet symmetric encryption.
        Communications are protected using TLS. JWT tokens expire after
        24 hours and refresh tokens after 7 days.
      </p>

      <h2 style={h2}>4. Binance API Keys</h2>
      <p style={p}>
        If you connect a Binance account, your API key and secret are
        encrypted before storage. We only request the minimum permissions
        needed (TRADE, USER_DATA). We strongly recommend using Testnet
        keys for safety.
      </p>

      <h2 style={h2}>5. Cookies and Sessions</h2>
      <p style={p}>
        We use session storage for authentication tokens. We do not use
        tracking cookies or third-party advertising cookies.
      </p>

      <h2 style={h2}>6. Data Retention</h2>
      <p style={p}>
        Account data is retained while your account is active. You may
        request deletion of your account and data by emailing{' '}
        <a href="mailto:nexusaiofficial0@gmail.com" style={{ color: '#0A0A0A', fontWeight: 600 }}>
          nexusaiofficial0@gmail.com
        </a>.
        Price and market data is anonymized and may be retained for model
        training purposes.
      </p>

      <h2 style={h2}>7. Contact</h2>
      <p style={p}>
        For privacy-related questions contact us at{' '}
        <a href="mailto:nexusaiofficial0@gmail.com" style={{ color: '#0A0A0A', fontWeight: 600 }}>
          nexusaiofficial0@gmail.com
        </a>.
      </p>
    </InfoPageLayout>
  );
}
