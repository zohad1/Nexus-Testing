import InfoPageLayout from '../../components/landing/InfoPageLayout';

const h2 = { fontSize: 20, fontWeight: 700, color: '#0A0A0A', margin: '36px 0 10px', fontFamily: "'Syne', sans-serif" };
const p  = { fontSize: 14, color: '#4B5563', lineHeight: 1.8, margin: '0 0 14px' };

export default function TermsPage() {
  return (
    <InfoPageLayout
      title="Terms of Service"
      subtitle="Last updated: May 2026. Please read carefully before using NEXUS."
    >
      <p style={p}>
        By accessing or using NEXUS, you agree to these Terms of Service.
        If you do not agree, please do not use the platform.
      </p>

      <h2 style={h2}>1. Description of Service</h2>
      <p style={p}>
        NEXUS provides AI-powered cryptocurrency market analysis, price
        forecasting, portfolio optimization, and trading signal tools.
        The platform is for informational and research purposes only.
      </p>

      <h2 style={h2}>2. Not Financial Advice</h2>
      <p style={p}>
        ALL content, signals, forecasts, and analysis provided by NEXUS
        are for informational purposes only. Nothing on NEXUS constitutes
        financial, investment, or trading advice. You are solely responsible
        for your own investment decisions. Past performance of any AI signal
        does not guarantee future results.
      </p>

      <h2 style={h2}>3. Account Responsibilities</h2>
      <p style={p}>
        You are responsible for maintaining the security of your account
        credentials. You must not share your account with others. You must
        be at least 18 years old to create an account.
      </p>

      <h2 style={h2}>4. Binance Testnet Usage</h2>
      <p style={p}>
        NEXUS integrates with Binance Testnet for simulated trading.
        Testnet transactions involve no real money. NEXUS is not responsible
        for any losses arising from misuse of Binance API keys or trading
        on live exchanges using information from this platform.
      </p>

      <h2 style={h2}>5. Acceptable Use</h2>
      <p style={p}>
        You may not use NEXUS to engage in market manipulation, fraud,
        or any illegal activity. You may not attempt to reverse engineer,
        copy, or redistribute the NEXUS platform or its AI models.
      </p>

      <h2 style={h2}>6. Service Availability</h2>
      <p style={p}>
        We strive for high availability but do not guarantee uninterrupted
        service. AI models may be temporarily unavailable during retraining.
        Price data depends on third-party APIs (CoinGecko, Binance).
      </p>

      <h2 style={h2}>7. Limitation of Liability</h2>
      <p style={p}>
        NEXUS and its developers are not liable for any trading losses,
        data inaccuracies, or service interruptions. The platform is provided
        as-is without warranty of any kind.
      </p>

      <h2 style={h2}>8. Changes to Terms</h2>
      <p style={p}>
        We may update these terms at any time. Continued use of NEXUS
        after changes constitutes acceptance of the new terms.
      </p>

      <h2 style={h2}>9. Contact</h2>
      <p style={p}>
        Questions about these terms:{' '}
        <a href="mailto:nexusaiofficial0@gmail.com" style={{ color: '#0A0A0A', fontWeight: 600 }}>
          nexusaiofficial0@gmail.com
        </a>
      </p>
    </InfoPageLayout>
  );
}
