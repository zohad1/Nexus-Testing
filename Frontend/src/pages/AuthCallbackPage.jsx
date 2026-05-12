import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { setAuthToken, setStoredUser, usersAPI } from '../lib/api';
import usePlanStore from '../store/usePlanStore';

/* ─── Phases ────────────────────────────────────────────────────
   processing      — spinning while we read URL params
   complete_profile — new Google user; collect full name
   redirecting     — success; going to dashboard
   error           — something went wrong
────────────────────────────────────────────────────────────────── */

export default function AuthCallbackPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [phase,    setPhase]    = useState('processing');
  const [userData, setUserData] = useState(null);
  const [nameVal,  setNameVal]  = useState('');
  const [nameErr,  setNameErr]  = useState('');
  const [saving,   setSaving]   = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  /* ── Read URL params on mount ── */
  useEffect(() => {
    const token    = searchParams.get('token');
    const error    = searchParams.get('error');
    const name     = searchParams.get('name') || '';
    const role     = searchParams.get('role') || 'analyst';
    const isNew    = searchParams.get('new') === 'true';

    if (error) {
      setErrorMsg(decodeURIComponent(error));
      setPhase('error');
      return;
    }

    if (!token) {
      setErrorMsg('No authentication token received. Please try again.');
      setPhase('error');
      return;
    }

    // Store token so API interceptor picks it up
    setAuthToken(token);

    const user = { role, full_name: decodeURIComponent(name) };
    setUserData({ token, role, name: user.full_name, isNew });
    setNameVal(user.full_name);

    if (isNew) {
      setPhase('complete_profile');
    } else {
      // Existing user — fetch profile and redirect
      finalizeLogin(token, role);
    }
  }, []);

  async function finalizeLogin(token, role) {
    try {
      // Fetch full profile from /users/me
      const { data } = await usersAPI.getMe();
      setStoredUser({
        id:          data.id,
        email:       data.email,
        phone:       data.phone,
        full_name:   data.full_name,
        role:        data.role || role,
        is_verified: data.is_verified,
      });
      const { clearPlan, loadPlan } = usePlanStore.getState();
      clearPlan();
      await loadPlan();

      // Check if user came from get-started with trader plan selected
      const pendingPlan = localStorage.getItem('nexus_pending_plan');
      const signupMode  = localStorage.getItem('nexus_signup_mode');
      localStorage.removeItem('nexus_pending_plan');
      localStorage.removeItem('nexus_signup_mode');

      const actualRole = data.role || role;
      if (
        pendingPlan === 'trader' &&
        signupMode  === 'google' &&
        actualRole !== 'trader' &&
        actualRole !== 'admin' &&
        actualRole !== 'portfolio_manager'
      ) {
        setPhase('redirecting_payment');
        try {
          const apiBase = import.meta.env.VITE_API_URL || 'http://localhost:8000';
          const stripeRes = await fetch(
            `${apiBase}/payments/create-checkout-session?plan=trader`,
            { method: 'POST', headers: { Authorization: `Bearer ${token}` } }
          );
          if (stripeRes.ok) {
            const stripeData = await stripeRes.json();
            const checkoutUrl = stripeData.checkout_url || stripeData.url;
            if (checkoutUrl) {
              // Stripe redirect clears sessionStorage (cross-origin).
              // Persist token to localStorage so PaymentSuccessPage can restore it.
              localStorage.setItem('nexus_oauth_token', token);
              window.location.href = checkoutUrl;
              return;
            }
          }
        } catch (err) {
          console.error('Stripe redirect failed:', err);
        }
        // Stripe failed — fall through to dashboard
      }

      setPhase('redirecting');
      setTimeout(() => navigate('/app/dashboard', { replace: true }), 800);
    } catch {
      setErrorMsg('Failed to load your profile. Please sign in again.');
      setPhase('error');
    }
  }

  async function handleSaveName() {
    if (nameVal.trim().length < 2) {
      setNameErr('Name must be at least 2 characters');
      return;
    }
    setNameErr('');
    setSaving(true);
    try {
      // Update name via PUT /users/me
      await usersAPI.updateMe(nameVal.trim());
      await finalizeLogin(userData.token, userData.role);
    } catch {
      setNameErr('Failed to save name. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  /* ── UI ── */
  return (
    <div style={{
      minHeight: '100vh', background: '#FFFFFF',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontFamily: 'Inter, sans-serif', padding: 24,
    }}>
      <AnimatePresence mode="wait">

        {/* Processing */}
        {phase === 'processing' && (
          <motion.div key="processing"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            style={{ textAlign: 'center' }}
          >
            <div style={{
              width: 56, height: 56, borderRadius: '50%',
              border: '3px solid #E5E7EB', borderTopColor: '#0A0A0A',
              margin: '0 auto 20px', animation: 'spin 0.8s linear infinite',
            }} />
            <div style={{ fontSize: 16, fontWeight: 600, color: '#0A0A0A' }}>Signing you in…</div>
            <div style={{ fontSize: 13, color: '#9CA3AF', marginTop: 6 }}>Please wait</div>
            <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
          </motion.div>
        )}

        {/* Complete profile — new Google user */}
        {phase === 'complete_profile' && (
          <motion.div key="complete_profile"
            initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }}
            style={{ width: '100%', maxWidth: 420 }}
          >
            {/* Logo */}
            <div style={{ textAlign: 'center', marginBottom: 32 }}>
              <div style={{
                display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                width: 44, height: 44, borderRadius: 10,
                background: '#0A0A0A', color: '#FFFFFF',
                fontSize: 20, fontWeight: 800, marginBottom: 10,
              }}>N</div>
              <div style={{ fontSize: 12, color: '#9CA3AF', fontFamily: 'monospace' }}>NEXUS PLATFORM</div>
            </div>

            {/* Google icon */}
            <div style={{ textAlign: 'center', marginBottom: 8 }}>
              <div style={{
                display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                width: 52, height: 52, borderRadius: '50%',
                background: '#F8F9FA', border: '1px solid rgba(0,0,0,0.08)',
              }}>
                <GoogleColorIcon size={28} />
              </div>
            </div>

            <div style={{ textAlign: 'center', marginBottom: 28 }}>
              <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800, color: '#0A0A0A' }}>
                Welcome to NEXUS
              </h1>
              <p style={{ margin: '8px 0 0', fontSize: 14, color: '#6B7280', lineHeight: 1.6 }}>
                One last step — confirm your name to complete your profile.
              </p>
            </div>

            {/* Plan info */}
            {localStorage.getItem('nexus_pending_plan') === 'trader' ? (
              <div style={{
                background: '#0A0A0A', border: '1px solid #222',
                borderRadius: 10, padding: '12px 16px',
                display: 'flex', alignItems: 'center', gap: 10,
                marginBottom: 20, fontSize: 13,
              }}>
                <span style={{ fontSize: 18 }}>💳</span>
                <div>
                  <div style={{ fontWeight: 600, color: '#FFFFFF' }}>Trader Plan — $29/month</div>
                  <div style={{ color: '#9CA3AF', marginTop: 2 }}>You will be redirected to payment after this step</div>
                </div>
              </div>
            ) : (
              <div style={{
                background: '#F8F9FA', border: '1px solid rgba(0,0,0,0.08)',
                borderRadius: 10, padding: '12px 16px',
                display: 'flex', alignItems: 'center', gap: 10,
                marginBottom: 20, fontSize: 13,
              }}>
                <span style={{ fontSize: 18 }}>✦</span>
                <div>
                  <div style={{ fontWeight: 600, color: '#0A0A0A' }}>Analyst Plan — Free</div>
                  <div style={{ color: '#6B7280', marginTop: 2 }}>You can upgrade anytime from Settings → Plan</div>
                </div>
              </div>
            )}

            {/* Name field */}
            <div style={{ marginBottom: 16 }}>
              <label style={{ fontSize: 13, fontWeight: 600, color: '#374151', marginBottom: 6, display: 'block' }}>
                Full Name
              </label>
              <input
                type="text"
                value={nameVal}
                onChange={e => { setNameVal(e.target.value); if (nameErr) setNameErr(''); }}
                placeholder="Your full name"
                autoComplete="off"
                onKeyDown={e => e.key === 'Enter' && handleSaveName()}
                style={{
                  width: '100%', height: 46, padding: '0 14px',
                  border: `1.5px solid ${nameErr ? '#EF4444' : '#D1D5DB'}`,
                  borderRadius: 8, fontSize: 14, color: '#0A0A0A',
                  outline: 'none', fontFamily: 'Inter, sans-serif',
                  boxSizing: 'border-box', background: '#FFFFFF',
                }}
              />
              {nameErr && (
                <div style={{ fontSize: 12, color: '#EF4444', marginTop: 4 }}>{nameErr}</div>
              )}
            </div>

            <button
              onClick={handleSaveName}
              disabled={saving || nameVal.trim().length < 2}
              style={{
                width: '100%', height: 48,
                background: nameVal.trim().length >= 2 && !saving ? '#0A0A0A' : '#D1D5DB',
                color: '#FFFFFF', border: 'none', borderRadius: 8,
                fontWeight: 700, fontSize: 15, cursor: nameVal.trim().length >= 2 && !saving ? 'pointer' : 'not-allowed',
                fontFamily: 'Inter, sans-serif', transition: 'background 0.15s',
              }}
            >
              {saving
                ? 'Saving…'
                : localStorage.getItem('nexus_pending_plan') === 'trader'
                  ? 'Continue to Payment →'
                  : 'Go to Dashboard →'}
            </button>
          </motion.div>
        )}

        {/* Redirecting to Stripe payment */}
        {phase === 'redirecting_payment' && (
          <motion.div key="redirecting_payment"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            style={{ textAlign: 'center' }}
          >
            <div style={{
              width: 56, height: 56, borderRadius: '50%',
              border: '3px solid #E5E7EB', borderTopColor: '#0A0A0A',
              margin: '0 auto 20px', animation: 'spin 0.8s linear infinite',
            }} />
            <div style={{ fontSize: 16, fontWeight: 600, color: '#0A0A0A' }}>Redirecting to payment…</div>
            <div style={{ fontSize: 13, color: '#9CA3AF', marginTop: 6 }}>Complete payment to activate your Trader plan</div>
          </motion.div>
        )}

        {/* Redirecting */}
        {phase === 'redirecting' && (
          <motion.div key="redirecting"
            initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}
            style={{ textAlign: 'center' }}
          >
            <motion.div
              initial={{ scale: 0 }} animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 300, delay: 0.1 }}
              style={{
                width: 72, height: 72, borderRadius: '50%',
                background: '#F0FDF4', border: '2px solid #16A34A',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 32, margin: '0 auto 20px',
              }}
            >✓</motion.div>
            <div style={{ fontSize: 20, fontWeight: 800, color: '#0A0A0A' }}>Signed in successfully</div>
            <div style={{ fontSize: 13, color: '#9CA3AF', marginTop: 8 }}>Redirecting to dashboard…</div>
          </motion.div>
        )}

        {/* Error */}
        {phase === 'error' && (
          <motion.div key="error"
            initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
            style={{ textAlign: 'center', maxWidth: 380 }}
          >
            <div style={{
              width: 64, height: 64, borderRadius: '50%',
              background: '#FEF2F2', border: '2px solid #EF4444',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 28, margin: '0 auto 20px',
            }}>✕</div>
            <div style={{ fontSize: 20, fontWeight: 800, color: '#0A0A0A', marginBottom: 8 }}>
              Authentication failed
            </div>
            <div style={{ fontSize: 14, color: '#6B7280', lineHeight: 1.6, marginBottom: 24 }}>
              {errorMsg}
            </div>
            <button
              onClick={() => navigate('/login')}
              style={{
                height: 46, padding: '0 28px',
                background: '#0A0A0A', color: '#FFFFFF',
                border: 'none', borderRadius: 8,
                fontWeight: 600, fontSize: 14, cursor: 'pointer',
                fontFamily: 'Inter, sans-serif',
              }}
            >
              Back to Sign In
            </button>
          </motion.div>
        )}

      </AnimatePresence>
    </div>
  );
}

function GoogleColorIcon({ size = 24 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg">
      <path d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844a4.14 4.14 0 0 1-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.875 2.684-6.615z" fill="#4285F4"/>
      <path d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z" fill="#34A853"/>
      <path d="M3.964 10.71A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.042l3.007-2.332z" fill="#FBBC05"/>
      <path d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58z" fill="#EA4335"/>
    </svg>
  );
}
