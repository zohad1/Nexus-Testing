import { useEffect } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import usePlanStore from '../../store/usePlanStore';

const PLAN_INFO = {
  trader: {
    name:     'Trader',
    price:    '$29/month',
    features: [
      'AI Signals with trade execution',
      'Binance exchange integration',
      'All 8 chart timeframes',
      'Portfolio optimization',
      'Decision Challenge Engine',
      'Price forecasting (14-day)',
      'Email and SMS alerts',
    ],
  },
  portfolio_manager: {
    name:     'Portfolio Manager',
    price:    '$99/month',
    features: [
      'Everything in Trader',
      'Advanced audit trail',
      'Multi-portfolio management',
      'Priority support',
    ],
  },
  admin: {
    name:     'Enterprise',
    price:    'Custom',
    features: [
      'Everything in Trader',
      'Unlimited team members',
      'Complete audit trail',
      'Custom AI model integration',
      'Dedicated support & SLA',
    ],
  },
};

export default function FeatureLock({
  feature,
  requiredPlan = 'trader',
  title,
  description,
  children,
}) {
  const navigate   = useNavigate();
  const hasFeature = usePlanStore(s => s.hasFeature);
  const planName   = usePlanStore(s => s.planName);
  const loaded     = usePlanStore(s => s.loaded);
  const loadPlan   = usePlanStore(s => s.loadPlan);

  useEffect(() => {
    if (!loaded) loadPlan();
  }, [loaded, loadPlan]);

  // Spinner while plan is loading — prevents flash of lock screen
  if (!loaded) {
    return (
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        minHeight: '60vh',
      }}>
        <div style={{
          width: 32, height: 32, borderRadius: '50%',
          border: '3px solid #E5E7EB', borderTopColor: '#0A0A0A',
          animation: 'fl-spin 0.8s linear infinite',
        }} />
        <style>{`@keyframes fl-spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  // User has the feature — render children normally
  if (hasFeature(feature)) {
    return children;
  }

  const plan = PLAN_INFO[requiredPlan] || PLAN_INFO.trader;

  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      minHeight: '60vh', padding: 32,
    }}>
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        style={{
          maxWidth: 480, width: '100%',
          background: '#FFFFFF',
          border: '1px solid rgba(0,0,0,0.08)',
          borderRadius: 16, overflow: 'hidden',
        }}
      >
        {/* Top accent bar */}
        <div style={{ height: 4, background: '#0A0A0A' }} />

        <div style={{ padding: 40 }}>
          {/* Lock icon */}
          <div style={{
            width: 48, height: 48, borderRadius: 12,
            background: '#F1F3F5', border: '1px solid rgba(0,0,0,0.08)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 22, marginBottom: 24,
          }}>
            🔒
          </div>

          {/* Current plan badge */}
          <div style={{
            display: 'inline-flex', alignItems: 'center', gap: 6,
            background: '#F1F3F5', border: '1px solid rgba(0,0,0,0.08)',
            borderRadius: 20, padding: '3px 12px', marginBottom: 16,
          }}>
            <span style={{ fontSize: 11, color: '#9CA3AF', fontFamily: 'JetBrains Mono, monospace' }}>
              Current plan:
            </span>
            <span style={{ fontSize: 11, fontWeight: 700, color: '#0A0A0A', fontFamily: 'JetBrains Mono, monospace' }}>
              {planName || 'Analyst (Free)'}
            </span>
          </div>

          {/* Title + description */}
          <h2 style={{
            fontSize: 22, fontWeight: 700, color: '#0A0A0A',
            margin: '0 0 8px', fontFamily: 'Syne, sans-serif',
          }}>
            {title || 'Upgrade Required'}
          </h2>
          <p style={{ fontSize: 14, color: '#4B5563', lineHeight: 1.7, margin: '0 0 24px' }}>
            {description || `This feature is available on the ${plan.name} plan and above.`}
          </p>

          <div style={{ height: 1, background: 'rgba(0,0,0,0.06)', marginBottom: 20 }} />

          {/* Feature list */}
          <div style={{ marginBottom: 28 }}>
            <div style={{
              fontSize: 11, fontWeight: 700, color: '#9CA3AF',
              textTransform: 'uppercase', letterSpacing: '0.1em',
              fontFamily: 'JetBrains Mono, monospace', marginBottom: 12,
            }}>
              {plan.name} includes
            </div>
            {plan.features.map((f, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                <span style={{
                  width: 18, height: 18, borderRadius: '50%',
                  background: '#0A0A0A', color: '#FFFFFF',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 10, fontWeight: 700, flexShrink: 0,
                }}>✓</span>
                <span style={{ fontSize: 13, color: '#4B5563' }}>{f}</span>
              </div>
            ))}
          </div>

          {/* CTA */}
          <button
            onClick={() => navigate('/app/settings?tab=plan')}
            style={{
              width: '100%', padding: 13, borderRadius: 8, border: 'none',
              background: '#0A0A0A', color: '#FFFFFF',
              fontWeight: 700, fontSize: 15, cursor: 'pointer', marginBottom: 10,
            }}
          >
            Upgrade to {plan.name} — {plan.price}
          </button>
          <button
            onClick={() => navigate('/app/settings?tab=plan')}
            style={{
              width: '100%', padding: 11, borderRadius: 8,
              border: '1px solid rgba(0,0,0,0.12)',
              background: '#FFFFFF', color: '#4B5563',
              fontSize: 13, cursor: 'pointer',
            }}
          >
            See all plans →
          </button>

          <p style={{ fontSize: 11, color: '#9CA3AF', textAlign: 'center', marginTop: 14 }}>
            Manual activation within 24 hours after request
          </p>
        </div>
      </motion.div>
    </div>
  );
}
