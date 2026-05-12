import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import usePlanStore from '../store/usePlanStore';

export default function PaymentSuccessPage() {
  const navigate             = useNavigate();
  const [params]             = useSearchParams();
  const { loadPlan, clearPlan } = usePlanStore();

  const [phase,   setPhase]   = useState('verifying');
  const [message, setMessage] = useState('');
  const [newRole, setNewRole] = useState('');

  useEffect(() => {
    const sessionId = params.get('session_id');
    const plan      = params.get('plan');

    if (!sessionId || !plan) {
      setPhase('error');
      setMessage('Invalid payment session. Please contact support.');
      return;
    }

    const verify = async () => {
      try {
        // Restore token for Google OAuth users — Stripe's cross-origin redirect
        // clears sessionStorage, so the token was saved to localStorage before redirect.
        let token = sessionStorage.getItem('nexus_token');
        if (!token) {
          const oauthToken = localStorage.getItem('nexus_oauth_token');
          if (oauthToken) {
            sessionStorage.setItem('nexus_token', oauthToken);
            localStorage.removeItem('nexus_oauth_token');
            token = oauthToken;
          }
        }
        if (!token) {
          setPhase('error');
          setMessage('Session expired. Please sign in again and your plan will be activated.');
          return;
        }
        const res   = await fetch(
          `http://localhost:8000/payments/verify-payment?session_id=${sessionId}&plan=${plan}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        const data = await res.json();

        if (!res.ok) {
          setPhase('error');
          setMessage(data.detail || 'Payment verification failed');
          return;
        }

        if (data.status === 'success') {
          setNewRole(data.new_role);
          setPhase('success');
          clearPlan();
          await loadPlan();
          setTimeout(() => navigate('/app/dashboard'), 3000);
        } else {
          setPhase('error');
          setMessage('Payment not confirmed yet. Please wait and try again.');
        }
      } catch {
        setPhase('error');
        setMessage('Connection error. Please refresh the page.');
      }
    };

    verify();
  }, []);

  const wrap = {
    minHeight: '100vh', background: '#F8F9FA',
    display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24,
  };
  const card = {
    background: '#FFFFFF', borderRadius: 16, padding: 48,
    maxWidth: 480, width: '100%', textAlign: 'center',
    boxShadow: '0 4px 24px rgba(0,0,0,0.08)',
  };

  if (phase === 'verifying') {
    return (
      <div style={wrap}>
        <div style={card}>
          <div style={{ fontSize: 22, fontWeight: 800, color: '#0A0A0A', fontFamily: 'Syne, sans-serif', marginBottom: 32 }}>
            NEXUS
          </div>
          <div style={{
            width: 48, height: 48,
            border: '3px solid #E5E7EB', borderTopColor: '#0A0A0A',
            borderRadius: '50%', animation: 'spin 0.8s linear infinite',
            margin: '0 auto 24px',
          }} />
          <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
          <div style={{ fontSize: 18, fontWeight: 700, color: '#0A0A0A', marginBottom: 8 }}>
            Verifying Payment
          </div>
          <div style={{ fontSize: 14, color: '#4B5563' }}>
            Please wait while we confirm your payment…
          </div>
        </div>
      </div>
    );
  }

  if (phase === 'success') {
    return (
      <div style={wrap}>
        <div style={card}>
          <div style={{ fontSize: 22, fontWeight: 800, color: '#0A0A0A', fontFamily: 'Syne, sans-serif', marginBottom: 24 }}>
            NEXUS
          </div>

          <div style={{
            width: 72, height: 72, borderRadius: '50%',
            background: 'rgba(22,163,74,0.1)', border: '2px solid rgba(22,163,74,0.3)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            margin: '0 auto 24px',
          }}>
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none">
              <path d="M5 13l4 4L19 7" stroke="#16A34A" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>

          <div style={{ fontSize: 24, fontWeight: 800, color: '#0A0A0A', marginBottom: 8 }}>
            Payment Successful!
          </div>

          <div style={{
            display: 'inline-block', background: '#0A0A0A', color: '#FFFFFF',
            borderRadius: 20, padding: '4px 16px', fontSize: 13, fontWeight: 700,
            margin: '12px 0 20px',
          }}>
            {newRole?.toUpperCase()} PLAN ACTIVE
          </div>

          <p style={{ fontSize: 14, color: '#4B5563', lineHeight: 1.7, marginBottom: 28 }}>
            Your account has been upgraded. All Trader features are now unlocked and ready to use.
          </p>

          {[
            'AI Signals with trade execution',
            'Binance Testnet integration',
            'Price forecasting (14-day)',
            'Portfolio optimization',
            'Decision Challenge Engine',
          ].map((f, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, textAlign: 'left' }}>
              <span style={{ color: '#16A34A', fontSize: 14 }}>✓</span>
              <span style={{ fontSize: 13, color: '#4B5563' }}>{f}</span>
            </div>
          ))}

          <div style={{ marginTop: 28, fontSize: 13, color: '#9CA3AF' }}>
            Redirecting to dashboard in 3 seconds…
          </div>

          <button
            onClick={() => navigate('/app/dashboard')}
            style={{
              marginTop: 16, width: '100%', padding: 12,
              background: '#0A0A0A', color: '#FFFFFF',
              border: 'none', borderRadius: 8,
              fontSize: 14, fontWeight: 700, cursor: 'pointer',
            }}
          >
            Go to Dashboard →
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={wrap}>
      <div style={card}>
        <div style={{ fontSize: 48, marginBottom: 20 }}>⚠️</div>
        <div style={{ fontSize: 20, fontWeight: 700, color: '#0A0A0A', marginBottom: 12 }}>
          Payment Verification Failed
        </div>
        <div style={{ fontSize: 14, color: '#4B5563', marginBottom: 28 }}>
          {message}
        </div>
        <div style={{ display: 'flex', gap: 12 }}>
          <button
            onClick={() => navigate(sessionStorage.getItem('nexus_token') ? '/app/settings/plan' : '/login')}
            style={{
              flex: 1, padding: 11, background: '#0A0A0A', color: '#FFFFFF',
              border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 700, cursor: 'pointer',
            }}
          >
            {sessionStorage.getItem('nexus_token') ? 'Back to Plans' : 'Sign In'}
          </button>
          <button
            onClick={() => window.location.reload()}
            style={{
              flex: 1, padding: 11, background: '#FFFFFF', color: '#0A0A0A',
              border: '1px solid rgba(0,0,0,0.12)', borderRadius: 8,
              fontSize: 13, fontWeight: 600, cursor: 'pointer',
            }}
          >
            Try Again
          </button>
        </div>
        <div style={{ marginTop: 16, fontSize: 12, color: '#9CA3AF' }}>
          If payment was charged contact nexusaiofficial0@gmail.com
        </div>
      </div>
    </div>
  );
}
