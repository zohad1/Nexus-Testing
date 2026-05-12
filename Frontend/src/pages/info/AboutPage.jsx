import InfoPageLayout from '../../components/landing/InfoPageLayout';

const h2      = { fontSize: 22, fontWeight: 700, color: '#0A0A0A', margin: '40px 0 12px', fontFamily: "'Syne', sans-serif" };
const p       = { fontSize: 15, color: '#4B5563', lineHeight: 1.8, margin: '0 0 16px' };
const divider = { height: 1, background: 'rgba(0,0,0,0.06)', margin: '40px 0' };

const MODELS = [
  { name: 'Isolation Forest',      desc: 'Detects statistically abnormal price and volume events using 15 engineered features. Alerts fire before anomalies show on charts.' },
  { name: 'Prophet Forecasting',   desc: 'Facebook Prophet generates 14-day price predictions with confidence bands for all tracked cryptocurrencies.' },
  { name: 'PyPortfolioOpt',        desc: 'Markowitz Modern Portfolio Theory calculates optimal allocation weights to maximize Sharpe ratio.' },
  { name: 'Historical Analogues',  desc: 'Searches 90 days of price history for similar market fingerprints and shows what happened after each.' },
  { name: 'AI Signals Fusion',     desc: 'Combines all four models into unified STRONG/MODERATE/WEAK trading signals with confidence scoring.' },
  { name: 'FinBERT + LSTM',        desc: 'Ensemble sentiment analysis reads every crypto news headline and scores market sentiment per coin.' },
];

export default function AboutPage() {
  return (
    <InfoPageLayout
      title="About NEXUS"
      subtitle="AI-powered cryptocurrency investment intelligence for serious traders."
    >
      <p style={p}>
        NEXUS is an AI-powered cryptocurrency investment intelligence platform
        built for traders, analysts, and institutions who demand precision.
        We combine six AI models into a unified platform that monitors markets
        24/7, detects anomalies before they become visible on charts, and
        provides institutional-grade portfolio analysis.
      </p>

      <div style={divider} />

      <h2 style={h2}>Our Mission</h2>
      <p style={p}>
        We believe every investor deserves access to the same AI tools used
        by institutional trading desks. NEXUS democratizes institutional-grade
        market intelligence by making it accessible, understandable, and
        actionable for traders at every level.
      </p>

      <div style={divider} />

      <h2 style={h2}>The Technology</h2>
      <p style={p}>NEXUS is built on six core AI models that run continuously:</p>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 16 }}>
        {MODELS.map(model => (
          <div key={model.name} style={{
            background: '#F8F9FA', borderRadius: 8,
            padding: '16px 20px', borderLeft: '3px solid #0A0A0A',
          }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: '#0A0A0A', marginBottom: 4 }}>
              {model.name}
            </div>
            <div style={{ fontSize: 13, color: '#4B5563', lineHeight: 1.6 }}>
              {model.desc}
            </div>
          </div>
        ))}
      </div>

      <div style={divider} />

      <h2 style={h2}>Built as a University Project</h2>
      <p style={p}>
        NEXUS was developed as a final-year Software Engineering project at
        Bahria University Islamabad, combining four subjects: Web Engineering,
        Artificial Intelligence, Human-Computer Interaction, and Cloud Computing.
        The platform demonstrates real-world application of machine learning
        in financial technology.
      </p>

      <div style={divider} />

      <h2 style={h2}>Contact Us</h2>
      <p style={p}>
        For enterprise inquiries, partnerships, or general questions,
        reach us at{' '}
        <a href="mailto:nexusaiofficial0@gmail.com" style={{ color: '#0A0A0A', fontWeight: 600 }}>
          nexusaiofficial0@gmail.com
        </a>
      </p>
    </InfoPageLayout>
  );
}
