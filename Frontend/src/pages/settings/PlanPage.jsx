import { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import usePlanStore from '../../store/usePlanStore';
import { upgradeAPI } from '../../lib/api';

const API_URL = 'http://localhost:8000';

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
      'Audit Trail',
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
  ai_signals:       'AI Signals',
  decision_engine:  'Decision Engine',
  forecast:         'Price Forecasting',
  optimization:     'Portfolio Optimization',
  trading_terminal: 'Trading Terminal',
  reports:          'Reports',
  audit_trail:      'Audit Trail',
};

export default function PlanPage() {
  const navigate = useNavigate();
  const location = useLocation();

  const [planData,        setPlanData]        = useState(null);
  const [planLoading,     setPlanLoading]     = useState(true);
  const [request,         setRequest]         = useState(null);
  const [upgrading,       setUpgrading]       = useState(null);
  const [success,         setSuccess]         = useState('');
  const [error,           setError]           = useState('');
  const [lockedMessage,   setLockedMessage]   = useState('');
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelling,      setCancelling]      = useState(false);
  const [cancelError,     setCancelError]     = useState('');
  const [cancelSuccess,   setCancelSuccess]   = useState(false);

  useEffect(() => {
    loadFreshPlan();
    loadMyRequest();

    const sp = new URLSearchParams(window.location.search);
    if (sp.get('cancelled') === 'true') {
      setError('Payment was cancelled. You can try again anytime.');
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  useEffect(() => {
    if (location.state?.lockedFeature) {
      const name = FEATURE_NAMES[location.state.lockedFeature] || 'This feature';
      setLockedMessage(`${name} requires the Trader plan. Upgrade below to unlock it.`);
    }
  }, [location.state]);

  async function loadFreshPlan() {
    setPlanLoading(true);
    try {
      const token = sessionStorage.getItem('nexus_token');
      if (!token) { navigate('/login'); return; }
      const res = await fetch(`${API_URL}/users/my-plan`, {
        headers: { Authorization: `Bearer ${token}` },
        cache:   'no-store',
      });
      if (res.ok) {
        const data = await res.json();
        setPlanData(data);
        const { refreshPlan } = usePlanStore.getState();
        refreshPlan();
      } else if (res.status === 401) {
        navigate('/login');
      } else if (res.status === 403) {
        setError('Access denied. Please sign in again.');
        navigate('/login');
      } else {
        setError('Failed to load plan data. Please refresh the page.');
      }
    } catch {
      setError('Connection error — make sure the server is running.');
    } finally {
      setPlanLoading(false);
    }
  }

  async function loadMyRequest() {
    try {
      const res = await upgradeAPI.getMyRequest();
      setRequest(res.data);
    } catch {}
  }

  async function handleUpgrade(targetRole) {
    if (targetRole === 'admin') { navigate('/enterprise'); return; }

    setUpgrading(targetRole);
    setError('');
    setSuccess('');

    try {
      const token = sessionStorage.getItem('nexus_token');
      const res   = await fetch(
        `${API_URL}/payments/create-checkout-session?plan=${targetRole}`,
        { method: 'POST', headers: { Authorization: `Bearer ${token}` } }
      );
      const data = await res.json();

      if (!res.ok) { setError(data.detail || 'Could not start payment process'); setUpgrading(null); return; }
      if (data.checkout_url) { window.location.href = data.checkout_url; }
      else { setError('No checkout URL returned'); setUpgrading(null); }
    } catch {
      setError('Connection error. Please try again.');
      setUpgrading(null);
    }
  }

  async function handleCancelSubscription() {
    setCancelling(true);
    setCancelError('');
    try {
      const token = sessionStorage.getItem('nexus_token');
      const res   = await fetch(`${API_URL}/payments/cancel-subscription`, {
        method:  'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();

      if (res.ok) {
        setShowCancelModal(false);
        setCancelSuccess(true);
        const { refreshPlan } = usePlanStore.getState();
        await refreshPlan();
        await loadFreshPlan();
      } else {
        setCancelError(data.detail || 'Cancellation failed. Try again.');
      }
    } catch {
      setCancelError('Connection error. Please try again.');
    } finally {
      setCancelling(false);
    }
  }

  const currentRole  = planData?.role     || '';
  const currentLevel = PLAN_LEVELS[currentRole] || 1;
  const displayName  = planData?.plan_name || 'Loading…';
  const displayPrice = planData?.plan_price || '';

  return (
    <div>
      <h2 style={{ fontSize: 22, fontWeight: 700, color: '#0A0A0A', margin: '0 0 6px', fontFamily: "'Syne', sans-serif" }}>
        Plan & Billing
      </h2>
      <p style={{ fontSize: 14, color: '#4B5563', margin: '0 0 20px' }}>
        Manage your subscription and plan features
      </p>
      <div style={{ height: 1, background: 'rgba(0,0,0,0.08)', marginBottom: 32 }} />

      {/* Locked-feature banner */}
      {lockedMessage && (
        <div style={{
          background: 'rgba(37,99,235,0.06)', border: '1px solid rgba(37,99,235,0.2)',
          borderRadius: 8, padding: '14px 18px', marginBottom: 24,
          fontSize: 14, color: '#2563EB', display: 'flex', alignItems: 'center', gap: 10,
        }}>
          🔒 {lockedMessage}
        </div>
      )}

      {/* Current plan card */}
      <div style={{
        background: '#0A0A0A', borderRadius: 12, padding: 28, marginBottom: 32,
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      }}>
        <div>
          <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.4)', fontFamily: "'JetBrains Mono', monospace", textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 8 }}>
            Current Plan
          </div>
          <div style={{ fontSize: 28, fontWeight: 800, color: '#FFFFFF', fontFamily: "'Syne', sans-serif", marginBottom: 4 }}>
            {planLoading ? '…' : displayName}
          </div>
          <div style={{ fontSize: 14, color: 'rgba(255,255,255,0.5)' }}>
            {planLoading ? '' : `${displayPrice} · Active`}
          </div>
        </div>
        <div style={{
          background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.12)',
          borderRadius: 8, padding: '8px 16px', fontSize: 12, color: 'rgba(255,255,255,0.6)',
          fontFamily: "'JetBrains Mono', monospace",
        }}>
          ✓ ACTIVE
        </div>
      </div>

      {/* Pending request banner */}
      {request?.has_request && request?.status === 'pending' && (
        <div style={{
          background: 'rgba(217,119,6,0.06)', border: '1px solid rgba(217,119,6,0.2)',
          borderRadius: 8, padding: '14px 18px', marginBottom: 24, display: 'flex', alignItems: 'center', gap: 12,
        }}>
          <span style={{ fontSize: 16 }}>⏳</span>
          <div>
            <div style={{ fontSize: 13, fontWeight: 600, color: '#0A0A0A' }}>Upgrade request pending</div>
            <div style={{ fontSize: 12, color: '#4B5563' }}>
              Your request to upgrade to {request.requested_plan} is being reviewed.
            </div>
          </div>
        </div>
      )}

      {request?.has_request && request?.status === 'approved' && (
        <div style={{ background: 'rgba(22,163,74,0.06)', border: '1px solid rgba(22,163,74,0.2)', borderRadius: 8, padding: '14px 18px', marginBottom: 24 }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: '#16A34A' }}>
            ✓ Upgrade approved — {request.requested_plan} is now active
          </div>
          {request.admin_note && <div style={{ fontSize: 12, color: '#4B5563', marginTop: 4 }}>Note: {request.admin_note}</div>}
        </div>
      )}

      {success && (
        <div style={{ background: 'rgba(22,163,74,0.06)', border: '1px solid rgba(22,163,74,0.2)', borderRadius: 8, padding: '14px 18px', marginBottom: 24, fontSize: 13, color: '#16A34A' }}>
          ✓ {success}
        </div>
      )}

      {error && (
        <div style={{ background: 'rgba(220,38,38,0.06)', border: '1px solid rgba(220,38,38,0.2)', borderRadius: 8, padding: '14px 18px', marginBottom: 24, fontSize: 13, color: '#DC2626' }}>
          {error}
        </div>
      )}

      {/* Plan comparison cards */}
      {!planLoading && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16, marginBottom: 32 }}>
          {PLANS.map(plan => {
            const planLevel = PLAN_LEVELS[plan.role] || 1;
            const isCurrent = plan.role === currentRole || (plan.role === 'admin' && currentLevel >= 4);
            const isUpgrade = planLevel > currentLevel;
            const isPending = request?.has_request && request?.status === 'pending' && request?.requested_role === plan.role;

            return (
              <motion.div
                key={plan.role}
                whileHover={{ translateY: isCurrent ? 0 : -2 }}
                style={{
                  background:   isCurrent ? '#0A0A0A' : '#FFFFFF',
                  border:       `1px solid ${isCurrent ? '#0A0A0A' : 'rgba(0,0,0,0.08)'}`,
                  borderRadius: 12, padding: 24, position: 'relative',
                }}
              >
                {plan.popular && !isCurrent && (
                  <div style={{
                    position: 'absolute', top: -10, left: '50%', transform: 'translateX(-50%)',
                    background: '#0A0A0A', color: '#FFFFFF', fontSize: 9, fontWeight: 800,
                    padding: '3px 12px', borderRadius: 20, letterSpacing: '0.1em',
                    textTransform: 'uppercase', fontFamily: "'JetBrains Mono', monospace", whiteSpace: 'nowrap',
                  }}>
                    Most Popular
                  </div>
                )}
                {isCurrent && (
                  <div style={{
                    position: 'absolute', top: -10, left: '50%', transform: 'translateX(-50%)',
                    background: '#16A34A', color: '#FFFFFF', fontSize: 9, fontWeight: 800,
                    padding: '3px 12px', borderRadius: 20, letterSpacing: '0.1em',
                    textTransform: 'uppercase', fontFamily: "'JetBrains Mono', monospace", whiteSpace: 'nowrap',
                  }}>
                    Current Plan
                  </div>
                )}

                <div style={{ fontSize: 13, fontWeight: 700, color: isCurrent ? 'rgba(255,255,255,0.5)' : '#4B5563', marginBottom: 6 }}>{plan.name}</div>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 4, marginBottom: 6 }}>
                  <span style={{ fontSize: 32, fontWeight: 800, color: isCurrent ? '#FFFFFF' : '#0A0A0A', fontFamily: "'Syne', sans-serif", lineHeight: 1 }}>{plan.price}</span>
                  <span style={{ fontSize: 12, color: isCurrent ? 'rgba(255,255,255,0.4)' : '#9CA3AF' }}>{plan.period}</span>
                </div>
                <p style={{ fontSize: 12, color: isCurrent ? 'rgba(255,255,255,0.5)' : '#4B5563', lineHeight: 1.6, marginBottom: 16 }}>{plan.desc}</p>

                {isCurrent ? (
                  <div style={{ background: 'rgba(255,255,255,0.1)', borderRadius: 6, padding: 10, textAlign: 'center', fontSize: 12, color: 'rgba(255,255,255,0.5)', fontWeight: 600, marginBottom: 16 }}>
                    ✓ Your current plan
                  </div>
                ) : isUpgrade ? (
                  <button
                    onClick={() => handleUpgrade(plan.role)}
                    disabled={upgrading === plan.role || isPending || (request?.has_request && request?.status === 'pending')}
                    style={{
                      width: '100%', padding: 10, borderRadius: 6, border: 'none',
                      background:   upgrading === plan.role || isPending ? '#E5E7EB' : '#0A0A0A',
                      color:        upgrading === plan.role || isPending ? '#9CA3AF' : '#FFFFFF',
                      fontWeight: 700, fontSize: 13,
                      cursor:       upgrading === plan.role || isPending ? 'not-allowed' : 'pointer',
                      marginBottom: 16,
                    }}
                  >
                    {upgrading === plan.role  ? 'Redirecting to Stripe…'
                      : isPending            ? 'Request Pending'
                      : plan.role === 'admin' ? 'Contact Sales'
                      : `Upgrade to ${plan.name} — $29/mo →`}
                  </button>
                ) : (
                  <div style={{ background: '#F1F3F5', borderRadius: 6, padding: 10, textAlign: 'center', fontSize: 12, color: '#9CA3AF', marginBottom: 16 }}>
                    Lower tier
                  </div>
                )}

                <div style={{ borderTop: `1px solid ${isCurrent ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.06)'}`, paddingTop: 16 }}>
                  {plan.features.map((f, i) => (
                    <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                      <span style={{ color: isCurrent ? 'rgba(255,255,255,0.6)' : '#16A34A', fontSize: 11, flexShrink: 0, fontWeight: 700 }}>✓</span>
                      <span style={{ fontSize: 12, color: isCurrent ? 'rgba(255,255,255,0.6)' : '#4B5563' }}>{f}</span>
                    </div>
                  ))}
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* How it works */}
      <div style={{ background: '#F8F9FA', border: '1px solid rgba(0,0,0,0.08)', borderRadius: 10, padding: 20, marginBottom: 20 }}>
        <div style={{ fontSize: 12, fontWeight: 700, color: '#0A0A0A', marginBottom: 12 }}>How plan upgrades work</div>
        {[
          'Click "Upgrade to Trader" on the plan card',
          "You are redirected to Stripe's secure checkout page",
          'Pay with any card — use 4242 4242 4242 4242 for test',
          'Features unlock instantly after payment completes',
        ].map((step, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
            <div style={{
              width: 20, height: 20, borderRadius: '50%', background: '#0A0A0A', color: '#FFFFFF',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 10, fontWeight: 800, flexShrink: 0, fontFamily: "'JetBrains Mono', monospace",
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

      {/* Cancel subscription section — trader only */}
      {!planLoading && currentRole === 'trader' && !cancelSuccess && (
        <div style={{
          background: '#FFFFFF', border: '1px solid rgba(220,38,38,0.15)',
          borderRadius: 10, padding: 24, marginTop: 4,
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: 15, fontWeight: 700, color: '#0A0A0A', marginBottom: 4 }}>
                Cancel Subscription
              </div>
              <div style={{ fontSize: 13, color: '#4B5563' }}>
                Downgrade to free Analyst plan. Your data is preserved and you can resubscribe anytime.
              </div>
            </div>
            <button
              onClick={() => setShowCancelModal(true)}
              style={{
                padding: '9px 18px', background: '#FFFFFF', color: '#DC2626',
                border: '1px solid rgba(220,38,38,0.25)', borderRadius: 8,
                fontSize: 13, fontWeight: 600, cursor: 'pointer',
                flexShrink: 0, marginLeft: 20, whiteSpace: 'nowrap', transition: 'all 0.15s',
              }}
              onMouseEnter={e => { e.currentTarget.style.background = 'rgba(220,38,38,0.06)'; e.currentTarget.style.borderColor = 'rgba(220,38,38,0.4)'; }}
              onMouseLeave={e => { e.currentTarget.style.background = '#FFFFFF'; e.currentTarget.style.borderColor = 'rgba(220,38,38,0.25)'; }}
            >
              Cancel Subscription
            </button>
          </div>
        </div>
      )}

      {/* Cancellation success banner */}
      {cancelSuccess && (
        <div style={{
          background: 'rgba(22,163,74,0.06)', border: '1px solid rgba(22,163,74,0.2)',
          borderRadius: 10, padding: 20, marginTop: 4,
          display: 'flex', alignItems: 'center', gap: 16,
        }}>
          <div style={{ fontSize: 32, color: '#16A34A' }}>✓</div>
          <div>
            <div style={{ fontSize: 15, fontWeight: 700, color: '#16A34A', marginBottom: 4 }}>
              Subscription Cancelled
            </div>
            <div style={{ fontSize: 13, color: '#4B5563' }}>
              Your account is now on the free Analyst plan. A confirmation email has been sent to you.
              You can resubscribe anytime by clicking Upgrade to Trader above.
            </div>
          </div>
        </div>
      )}

      {/* Cancel confirmation modal */}
      {showCancelModal && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(0,0,0,0.5)', display: 'flex',
          alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 24,
        }}>
          <div style={{
            background: '#FFFFFF', borderRadius: 16, padding: 32,
            maxWidth: 460, width: '100%', boxShadow: '0 20px 60px rgba(0,0,0,0.2)',
          }}>
            <div style={{
              width: 52, height: 52, borderRadius: '50%',
              background: 'rgba(220,38,38,0.08)', border: '1px solid rgba(220,38,38,0.2)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              marginBottom: 20, fontSize: 22,
            }}>
              ⚠️
            </div>

            <h2 style={{ fontSize: 20, fontWeight: 800, color: '#0A0A0A', margin: '0 0 8px', fontFamily: 'Syne, sans-serif' }}>
              Cancel Trader Subscription?
            </h2>

            <p style={{ fontSize: 14, color: '#4B5563', lineHeight: 1.7, margin: '0 0 20px' }}>
              Are you sure you want to cancel? Your account will immediately downgrade to
              the free Analyst plan and you will lose access to:
            </p>

            <div style={{ background: '#F8F9FA', borderRadius: 8, padding: 16, marginBottom: 20 }}>
              {[
                'AI Signals with trade execution',
                'Binance Testnet integration',
                'Price Forecasting (14-day)',
                'Portfolio Optimization',
                'Decision Challenge Engine',
                'Email and SMS alerts',
              ].map((f, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: i < 5 ? 8 : 0 }}>
                  <span style={{ color: '#DC2626', fontSize: 14 }}>✗</span>
                  <span style={{ fontSize: 13, color: '#4B5563' }}>{f}</span>
                </div>
              ))}
            </div>

            <div style={{
              background: 'rgba(37,99,235,0.06)', border: '1px solid rgba(37,99,235,0.15)',
              borderRadius: 8, padding: '12px 14px', marginBottom: 24,
              fontSize: 13, color: '#2563EB',
            }}>
              ℹ️ Your portfolio data and settings will be preserved.
              You can resubscribe anytime to restore full access.
            </div>

            {cancelError && (
              <div style={{
                background: 'rgba(220,38,38,0.06)', border: '1px solid rgba(220,38,38,0.2)',
                borderRadius: 8, padding: '10px 14px', fontSize: 13, color: '#DC2626', marginBottom: 16,
              }}>
                {cancelError}
              </div>
            )}

            <div style={{ display: 'flex', gap: 12 }}>
              <button
                onClick={() => { setShowCancelModal(false); setCancelError(''); }}
                disabled={cancelling}
                style={{
                  flex: 1, padding: 12, background: '#0A0A0A', color: '#FFFFFF',
                  border: 'none', borderRadius: 8, fontSize: 14, fontWeight: 700,
                  cursor: cancelling ? 'not-allowed' : 'pointer',
                }}
              >
                Keep Trader Plan
              </button>
              <button
                onClick={handleCancelSubscription}
                disabled={cancelling}
                style={{
                  flex: 1, padding: 12,
                  background: cancelling ? '#F8F9FA' : '#FFFFFF',
                  color: cancelling ? '#9CA3AF' : '#DC2626',
                  border: '1px solid rgba(220,38,38,0.3)', borderRadius: 8,
                  fontSize: 14, fontWeight: 600,
                  cursor: cancelling ? 'not-allowed' : 'pointer',
                }}
              >
                {cancelling ? 'Cancelling…' : 'Yes, Cancel Subscription'}
              </button>
            </div>

            <div style={{ textAlign: 'center', fontSize: 11, color: '#9CA3AF', marginTop: 14 }}>
              This takes effect immediately
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
