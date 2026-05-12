import { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import usePlanStore from '../../store/usePlanStore';
import { upgradeAPI } from '../../lib/api';

const PLANS = [
  {
    role:     'analyst',
    name:     'Analyst',
    price:    'Free',
    period:   'forever',
    desc:     'Perfect for individual investors learning AI-powered trading.',
    features: [
      'Dashboard with 10 coins',
      'Live price ticker',
      'Sentiment analysis (view)',
      'Anomaly alerts (view)',
      'Basic portfolio tracking',
      'Technical Analysis (1D, 1W)',
    ],
  },
  {
    role:     'trader',
    name:     'Trader',
    price:    '$29',
    period:   'per month',
    desc:     'For active traders who want AI signals and trade execution.',
    popular:  true,
    features: [
      'Everything in Analyst',
      'AI Signals with execution',
      'Binance integration',
      'Decision Challenge Engine',
      'Custom Python indicators',
      'All 8 chart timeframes',
      'Price forecasting (14-day)',
      'Portfolio optimization',
      'Email + SMS alerts',
    ],
  },
  {
    role:     'admin',
    name:     'Enterprise',
    price:    'Custom',
    period:   'contact us',
    desc:     'For funds and institutions managing multiple portfolios.',
    features: [
      'Everything in Trader',
      'Unlimited team members',
      'Role-based access control',
      'Complete audit trail',
      'Custom AI model integration',
      'Dedicated support',
      'SLA guarantee',
      'White-label options',
    ],
  },
];

const PLAN_LEVELS = { analyst: 1, trader: 2, portfolio_manager: 3, admin: 4 };

const FEATURE_NAMES = {
  ai_signals:      'AI Signals',
  decision_engine: 'Decision Engine',
  forecast:        'Price Forecasting',
  optimization:    'Portfolio Optimization',
  trading_terminal:'Trading Terminal',
};

export default function PlanSettings() {
  const role        = usePlanStore(s => s.role);
  const planName    = usePlanStore(s => s.planName);
  const planPrice   = usePlanStore(s => s.planPrice);
  const refreshPlan = usePlanStore(s => s.refreshPlan);
  const navigate    = useNavigate();
  const location    = useLocation();

  const [request,       setRequest]       = useState(null);
  const [upgrading,     setUpgrading]     = useState(null);
  const [success,       setSuccess]       = useState('');
  const [error,         setError]         = useState('');
  const [lockedMessage, setLockedMessage] = useState('');

  useEffect(() => {
    refreshPlan();
    loadMyRequest();

    // Cancelled Stripe payment
    const sp = new URLSearchParams(window.location.search);
    if (sp.get('cancelled') === 'true') {
      setError('Payment was cancelled. You can try again anytime.');
      window.history.replaceState({}, '', window.location.pathname + '?tab=plan');
    }
  }, []);

  // Show banner when redirected from a locked feature
  useEffect(() => {
    if (location.state?.lockedFeature) {
      const name = FEATURE_NAMES[location.state.lockedFeature] || 'This feature';
      setLockedMessage(`${name} requires the Trader plan. Upgrade below to unlock it.`);
    }
  }, [location.state]);

  const loadMyRequest = async () => {
    try {
      const res = await upgradeAPI.getMyRequest();
      setRequest(res.data);
    } catch {}
  };

  const handleUpgrade = async (targetRole) => {
    if (targetRole === 'admin') {
      navigate('/enterprise');
      return;
    }

    setUpgrading(targetRole);
    setError('');
    setSuccess('');

    try {
      const token = sessionStorage.getItem('nexus_token');
      const res   = await fetch(
        `http://localhost:8000/payments/create-checkout-session?plan=${targetRole}`,
        { method: 'POST', headers: { Authorization: `Bearer ${token}` } }
      );
      const data = await res.json();

      if (!res.ok) {
        setError(data.detail || 'Could not start payment process');
        setUpgrading(null);
        return;
      }

      if (data.checkout_url) {
        window.location.href = data.checkout_url;
      } else {
        setError('No checkout URL returned');
        setUpgrading(null);
      }
    } catch {
      setError('Connection error. Please try again.');
      setUpgrading(null);
    }
  };

  const currentLevel = PLAN_LEVELS[role] || 1;

  return (
    <div>
      {/* Locked-feature redirect banner */}
      {lockedMessage && (
        <div style={{
          background: 'rgba(37,99,235,0.06)', border: '1px solid rgba(37,99,235,0.2)',
          borderRadius: 8, padding: '14px 18px', marginBottom: 24,
          fontSize: 14, color: '#2563EB', display: 'flex', alignItems: 'center', gap: 10,
        }}>
          🔒 {lockedMessage}
        </div>
      )}

      {/* Section header */}
      <div style={{ marginBottom: 32 }}>
        <h2 style={{ fontSize: 22, fontWeight: 700, color: '#0A0A0A', margin: '0 0 6px', fontFamily: 'Syne, sans-serif' }}>
          Plan & Billing
        </h2>
        <p style={{ fontSize: 14, color: '#4B5563', margin: 0 }}>
          Manage your subscription and plan features
        </p>
      </div>

      {/* Current plan card */}
      <div style={{
        background:      '#0A0A0A',
        borderRadius:    12,
        padding:         28,
        marginBottom:    32,
        display:         'flex',
        justifyContent:  'space-between',
        alignItems:      'center',
      }}>
        <div>
          <div style={{
            fontSize: 11, color: 'rgba(255,255,255,0.4)',
            fontFamily: 'JetBrains Mono, monospace',
            textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 8,
          }}>
            Current Plan
          </div>
          <div style={{ fontSize: 28, fontWeight: 800, color: '#FFFFFF', fontFamily: 'Syne, sans-serif', marginBottom: 4 }}>
            {planName || 'Analyst'}
          </div>
          <div style={{ fontSize: 14, color: 'rgba(255,255,255,0.5)' }}>
            {planPrice || 'Free'} · Active
          </div>
        </div>
        <div style={{
          background:   'rgba(255,255,255,0.08)',
          border:       '1px solid rgba(255,255,255,0.12)',
          borderRadius: 8,
          padding:      '8px 16px',
          fontSize:     12,
          color:        'rgba(255,255,255,0.6)',
          fontFamily:   'JetBrains Mono, monospace',
        }}>
          ✓ ACTIVE
        </div>
      </div>

      {/* Pending request banner */}
      {request?.has_request && request?.status === 'pending' && (
        <div style={{
          background:   'rgba(217,119,6,0.06)',
          border:       '1px solid rgba(217,119,6,0.2)',
          borderRadius: 8,
          padding:      '14px 18px',
          marginBottom: 24,
          display:      'flex',
          alignItems:   'center',
          gap:          12,
        }}>
          <span style={{ fontSize: 16 }}>⏳</span>
          <div>
            <div style={{ fontSize: 13, fontWeight: 600, color: '#0A0A0A' }}>
              Upgrade request pending
            </div>
            <div style={{ fontSize: 12, color: '#4B5563' }}>
              Your request to upgrade to {request.requested_plan} is being reviewed.
              You will receive an email once activated.
            </div>
          </div>
        </div>
      )}

      {request?.has_request && request?.status === 'approved' && (
        <div style={{
          background:   'rgba(22,163,74,0.06)',
          border:       '1px solid rgba(22,163,74,0.2)',
          borderRadius: 8,
          padding:      '14px 18px',
          marginBottom: 24,
        }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: '#16A34A' }}>
            ✓ Upgrade approved — {request.requested_plan} is now active
          </div>
          {request.admin_note && (
            <div style={{ fontSize: 12, color: '#4B5563', marginTop: 4 }}>
              Note: {request.admin_note}
            </div>
          )}
        </div>
      )}

      {/* Success message */}
      {success && (
        <div style={{
          background:   'rgba(22,163,74,0.06)',
          border:       '1px solid rgba(22,163,74,0.2)',
          borderRadius: 8,
          padding:      '14px 18px',
          marginBottom: 24,
          fontSize:     13,
          color:        '#16A34A',
        }}>
          ✓ {success}
        </div>
      )}

      {/* Error message */}
      {error && (
        <div style={{
          background:   'rgba(220,38,38,0.06)',
          border:       '1px solid rgba(220,38,38,0.2)',
          borderRadius: 8,
          padding:      '14px 18px',
          marginBottom: 24,
          fontSize:     13,
          color:        '#DC2626',
        }}>
          {error}
        </div>
      )}

      {/* Plan comparison cards */}
      <div style={{
        display:             'grid',
        gridTemplateColumns: 'repeat(3, 1fr)',
        gap:                 16,
        marginBottom:        32,
      }}>
        {PLANS.map(plan => {
          const planLevel   = PLAN_LEVELS[plan.role] || 1;
          const isCurrent   = plan.role === role ||
            (plan.role === 'admin' && currentLevel >= 4);
          const isUpgrade   = planLevel > currentLevel;
          const isPending   = request?.has_request &&
            request?.status === 'pending' &&
            request?.requested_role === plan.role;

          return (
            <motion.div
              key={plan.role}
              whileHover={{ translateY: isCurrent ? 0 : -2 }}
              style={{
                background:   isCurrent ? '#0A0A0A' : '#FFFFFF',
                border:       `1px solid ${isCurrent ? '#0A0A0A' : 'rgba(0,0,0,0.08)'}`,
                borderRadius: 12,
                padding:      24,
                position:     'relative',
              }}
            >
              {plan.popular && !isCurrent && (
                <div style={{
                  position:      'absolute',
                  top:           -10,
                  left:          '50%',
                  transform:     'translateX(-50%)',
                  background:    '#0A0A0A',
                  color:         '#FFFFFF',
                  fontSize:      9,
                  fontWeight:    800,
                  padding:       '3px 12px',
                  borderRadius:  20,
                  letterSpacing: '0.1em',
                  textTransform: 'uppercase',
                  fontFamily:    'JetBrains Mono, monospace',
                  whiteSpace:    'nowrap',
                }}>
                  Most Popular
                </div>
              )}

              {isCurrent && (
                <div style={{
                  position:      'absolute',
                  top:           -10,
                  left:          '50%',
                  transform:     'translateX(-50%)',
                  background:    '#16A34A',
                  color:         '#FFFFFF',
                  fontSize:      9,
                  fontWeight:    800,
                  padding:       '3px 12px',
                  borderRadius:  20,
                  letterSpacing: '0.1em',
                  textTransform: 'uppercase',
                  fontFamily:    'JetBrains Mono, monospace',
                  whiteSpace:    'nowrap',
                }}>
                  Current Plan
                </div>
              )}

              <div style={{
                fontSize:     13,
                fontWeight:   700,
                color:        isCurrent ? 'rgba(255,255,255,0.5)' : '#4B5563',
                marginBottom: 6,
              }}>
                {plan.name}
              </div>

              <div style={{ display: 'flex', alignItems: 'baseline', gap: 4, marginBottom: 6 }}>
                <span style={{
                  fontSize:   32,
                  fontWeight: 800,
                  color:      isCurrent ? '#FFFFFF' : '#0A0A0A',
                  fontFamily: 'Syne, sans-serif',
                  lineHeight: 1,
                }}>
                  {plan.price}
                </span>
                <span style={{ fontSize: 12, color: isCurrent ? 'rgba(255,255,255,0.4)' : '#9CA3AF' }}>
                  {plan.period}
                </span>
              </div>

              <p style={{
                fontSize:     12,
                color:        isCurrent ? 'rgba(255,255,255,0.5)' : '#4B5563',
                lineHeight:   1.6,
                marginBottom: 16,
              }}>
                {plan.desc}
              </p>

              {/* CTA Button */}
              {isCurrent ? (
                <div style={{
                  background:   'rgba(255,255,255,0.1)',
                  borderRadius: 6,
                  padding:      '10px',
                  textAlign:    'center',
                  fontSize:     12,
                  color:        'rgba(255,255,255,0.5)',
                  fontWeight:   600,
                  marginBottom: 16,
                }}>
                  ✓ Your current plan
                </div>
              ) : isUpgrade ? (
                <button
                  onClick={() => handleUpgrade(plan.role)}
                  disabled={
                    upgrading === plan.role || isPending ||
                    (request?.has_request && request?.status === 'pending')
                  }
                  style={{
                    width:        '100%',
                    padding:      10,
                    borderRadius: 6,
                    border:       'none',
                    background:   upgrading === plan.role || isPending ? '#E5E7EB' : '#0A0A0A',
                    color:        upgrading === plan.role || isPending ? '#9CA3AF' : '#FFFFFF',
                    fontWeight:   700,
                    fontSize:     13,
                    cursor:       upgrading === plan.role || isPending ? 'not-allowed' : 'pointer',
                    marginBottom: 16,
                  }}
                >
                  {upgrading === plan.role  ? 'Redirecting to Stripe…'
                    : isPending             ? 'Request Pending'
                    : plan.role === 'admin' ? 'Contact Sales'
                    : `Upgrade to ${plan.name} — $29/mo →`}
                </button>
              ) : (
                <div style={{
                  background:   '#F1F3F5',
                  borderRadius: 6,
                  padding:      '10px',
                  textAlign:    'center',
                  fontSize:     12,
                  color:        '#9CA3AF',
                  marginBottom: 16,
                }}>
                  Lower tier
                </div>
              )}

              {/* Feature list */}
              <div style={{
                borderTop:  `1px solid ${isCurrent ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.06)'}`,
                paddingTop: 16,
              }}>
                {plan.features.map((f, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                    <span style={{
                      color:      isCurrent ? 'rgba(255,255,255,0.6)' : '#16A34A',
                      fontSize:   11,
                      flexShrink: 0,
                      fontWeight: 700,
                    }}>
                      ✓
                    </span>
                    <span style={{ fontSize: 12, color: isCurrent ? 'rgba(255,255,255,0.6)' : '#4B5563' }}>
                      {f}
                    </span>
                  </div>
                ))}
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* How it works */}
      <div style={{
        background:   '#F8F9FA',
        border:       '1px solid rgba(0,0,0,0.08)',
        borderRadius: 10,
        padding:      20,
      }}>
        <div style={{ fontSize: 12, fontWeight: 700, color: '#0A0A0A', marginBottom: 12 }}>
          How plan upgrades work
        </div>
        {[
          'Click "Upgrade to Trader" on the plan card',
          'You are redirected to Stripe\'s secure checkout page',
          'Pay with any card — use 4242 4242 4242 4242 for test',
          'Features unlock instantly after payment completes',
        ].map((step, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
            <div style={{
              width:          20,
              height:         20,
              borderRadius:   '50%',
              background:     '#0A0A0A',
              color:          '#FFFFFF',
              display:        'flex',
              alignItems:     'center',
              justifyContent: 'center',
              fontSize:       10,
              fontWeight:     800,
              flexShrink:     0,
              fontFamily:     'JetBrains Mono, monospace',
            }}>
              {i + 1}
            </div>
            <span style={{ fontSize: 13, color: '#4B5563' }}>{step}</span>
          </div>
        ))}
        <p style={{ fontSize: 11, color: '#9CA3AF', margin: '12px 0 0' }}>
          Payments processed securely via Stripe. Cancel anytime from your billing portal.
        </p>
      </div>
    </div>
  );
}
