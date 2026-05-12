import InfoPageLayout from '../../components/landing/InfoPageLayout';

const h2 = { fontSize: 20, fontWeight: 700, color: '#0A0A0A', margin: '36px 0 10px', fontFamily: "'Syne', sans-serif" };
const p  = { fontSize: 14, color: '#4B5563', lineHeight: 1.8, margin: '0 0 14px' };

export default function CompliancePage() {
  return (
    <InfoPageLayout
      title="Compliance"
      subtitle="Our approach to regulatory compliance and responsible AI use."
    >
      <p style={p}>
        NEXUS is committed to responsible operation and compliance with
        applicable regulations. This page outlines our compliance stance.
      </p>

      <h2 style={h2}>Not a Licensed Financial Service</h2>
      <p style={p}>
        NEXUS is an AI research and analysis tool, not a licensed financial
        advisor, broker, or investment service. We do not manage funds,
        execute real trades on your behalf, or provide personalized
        investment advice. All signals and forecasts are for research only.
      </p>

      <h2 style={h2}>Data Protection</h2>
      <p style={p}>
        We handle user data in accordance with our Privacy Policy. User
        data is stored securely, not sold to third parties, and retained
        only as long as necessary for service provision.
      </p>

      <h2 style={h2}>AI Model Transparency</h2>
      <p style={p}>
        NEXUS uses six AI models for analysis. We are transparent about
        what each model does and its limitations. Model accuracy metrics
        are displayed alongside predictions (MAPE scores for forecasts,
        win rates for historical analogues). AI outputs are probabilistic
        and should not be treated as certainties.
      </p>

      <h2 style={h2}>Cryptocurrency Regulations</h2>
      <p style={p}>
        Cryptocurrency regulations vary by jurisdiction. Users are
        responsible for understanding and complying with laws applicable
        to their cryptocurrency activities in their region. NEXUS does
        not facilitate illegal trading activities.
      </p>

      <h2 style={h2}>Third-Party Services</h2>
      <p style={p}>
        NEXUS integrates with CoinGecko (price data), NewsAPI (news),
        Binance Testnet (simulated trading), and GROQ (AI inference).
        Users of these integrations are also subject to the terms of
        those respective services.
      </p>

      <h2 style={h2}>Academic Research</h2>
      <p style={p}>
        NEXUS was developed as an academic project at Bahria University
        Islamabad. The platform is intended for educational and research
        demonstration purposes.
      </p>

      <h2 style={h2}>Contact for Compliance Questions</h2>
      <p style={p}>
        For compliance-related questions:{' '}
        <a href="mailto:nexusaiofficial0@gmail.com" style={{ color: '#0A0A0A', fontWeight: 600 }}>
          nexusaiofficial0@gmail.com
        </a>
      </p>
    </InfoPageLayout>
  );
}
