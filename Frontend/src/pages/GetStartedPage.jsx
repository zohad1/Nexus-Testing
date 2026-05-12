import { useState, useRef, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { authAPI } from '../lib/api';

/* ─── Google SVG logo ───────────────────────────────────────── */
function GoogleLogo({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg">
      <path d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844a4.14 4.14 0 0 1-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.875 2.684-6.615z" fill="#4285F4"/>
      <path d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z" fill="#34A853"/>
      <path d="M3.964 10.71A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.042l3.007-2.332z" fill="#FBBC05"/>
      <path d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58z" fill="#EA4335"/>
    </svg>
  );
}

/* ─── Plan definitions ──────────────────────────────────────── */
const PLANS = {
  analyst: {
    key:        'analyst',
    label:      'Analyst',
    price:      'Free',
    priceNote:  'Forever',
    color:      '#6B7280',
    accent:     '#F1F3F5',
    dark:       false,
    features:   ['Dashboard with 10 coins', 'Sentiment analysis (view)', 'Anomaly alerts (view)', 'Basic portfolio tracking', 'Technical Analysis (1D, 1W)'],
    cta:        'Start Free',
  },
  trader: {
    key:        'trader',
    label:      'Trader',
    price:      '$29',
    priceNote:  'per month',
    color:      '#0A0A0A',
    accent:     '#0A0A0A',
    dark:       true,
    features:   ['Everything in Analyst', 'AI signals + trade execution', 'Binance integration', 'Decision engine', 'Price forecasting (14-day)', 'Portfolio optimization'],
    cta:        'Start Free Trial',
  },
  enterprise: {
    key:        'enterprise',
    label:      'Enterprise',
    price:      'Custom',
    priceNote:  'contact us',
    color:      '#D97706',
    accent:     '#FFFBEB',
    dark:       false,
    features:   ['Everything in Trader', 'Audit trail & compliance', 'Priority support', 'Dedicated account manager', 'SLA guarantee'],
    cta:        'Contact Sales',
  },
};

// Backend always creates analyst — upgrade requests handled separately after signup
const ROLE_MAP = {
  analyst:    'analyst',
  trader:     'analyst',
  enterprise: 'analyst',
};

/* ─── Password rules ────────────────────────────────────────── */
function checkPasswordRules(pw) {
  return {
    minLength:  pw.length >= 8,
    hasUpper:   /[A-Z]/.test(pw),
    hasLower:   /[a-z]/.test(pw),
    hasNumber:  /[0-9]/.test(pw),
    hasSpecial: /[^A-Za-z0-9]/.test(pw),
  };
}

const RULE_LABELS = {
  minLength:  'At least 8 characters',
  hasUpper:   'One uppercase letter (A–Z)',
  hasLower:   'One lowercase letter (a–z)',
  hasNumber:  'One number (0–9)',
  hasSpecial: 'One special character (!@#$…)',
};

function PasswordRules({ password }) {
  if (!password) return null;
  const rules = checkPasswordRules(password);
  return (
    <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 4 }}>
      {Object.entries(RULE_LABELS).map(([key, label]) => (
        <div key={key} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ fontSize: 12, color: rules[key] ? '#16A34A' : '#EF4444', fontWeight: 700, lineHeight: 1 }}>
            {rules[key] ? '✓' : '✗'}
          </span>
          <span style={{ fontSize: 12, color: rules[key] ? '#16A34A' : '#6B7280' }}>{label}</span>
        </div>
      ))}
    </div>
  );
}

/* ─── OTP 6-box input ───────────────────────────────────────── */
function OtpInput({ value, onChange, disabled }) {
  const refs = useRef([]);
  const digits = value.split('').concat(Array(6).fill('')).slice(0, 6);

  function handleKey(i, e) {
    if (e.key === 'Backspace') {
      const next = value.slice(0, i) + value.slice(i + 1);
      onChange(next);
      if (i > 0) refs.current[i - 1]?.focus();
    }
  }
  function handleInput(i, e) {
    const ch = e.target.value.replace(/\D/g, '').slice(-1);
    if (!ch) return;
    const arr = digits.slice();
    arr[i] = ch;
    onChange(arr.join('').slice(0, 6));
    if (i < 5) refs.current[i + 1]?.focus();
  }
  function handlePaste(e) {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (pasted) { onChange(pasted); refs.current[Math.min(pasted.length, 5)]?.focus(); }
    e.preventDefault();
  }

  return (
    <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
      {digits.map((d, i) => (
        <input
          key={i}
          ref={el => refs.current[i] = el}
          type="text" inputMode="numeric" maxLength={1} value={d}
          disabled={disabled}
          onKeyDown={e => handleKey(i, e)}
          onChange={e => handleInput(i, e)}
          onPaste={handlePaste}
          style={{
            width: 48, height: 56, textAlign: 'center',
            fontSize: 24, fontWeight: 700,
            border: `2px solid ${d ? '#0A0A0A' : '#D1D5DB'}`,
            borderRadius: 10, outline: 'none',
            background: disabled ? '#F9FAFB' : '#FFFFFF',
            color: '#0A0A0A', fontFamily: 'monospace',
            transition: 'border-color 0.15s',
          }}
        />
      ))}
    </div>
  );
}

/* ─── Step dots indicator ───────────────────────────────────── */
function StepDots({ step, total }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginBottom: 28 }}>
      {Array.from({ length: total }, (_, i) => (
        <div key={i} style={{
          width: i === step ? 20 : 8, height: 8, borderRadius: 4,
          background: i === step ? '#0A0A0A' : i < step ? '#9CA3AF' : '#E5E7EB',
          transition: 'all 0.3s',
        }}/>
      ))}
    </div>
  );
}

/* ─── Plan sidebar card ─────────────────────────────────────── */
function PlanCard({ plan }) {
  if (!plan) return null;
  const p = PLANS[plan];
  if (!p) return null;
  return (
    <div style={{
      background: p.dark ? '#0A0A0A' : '#F8F9FA',
      border: `1px solid ${p.dark ? '#222' : 'rgba(0,0,0,0.08)'}`,
      borderRadius: 16,
      padding: 24,
      color: p.dark ? '#FFFFFF' : '#0A0A0A',
      position: 'sticky',
      top: 40,
    }}>
      <div style={{ marginBottom: 16 }}>
        <span style={{
          fontSize: 10, fontWeight: 700, letterSpacing: '0.1em',
          textTransform: 'uppercase', fontFamily: 'monospace',
          color: p.dark ? '#9CA3AF' : '#6B7280',
        }}>SELECTED PLAN</span>
        <div style={{ fontSize: 22, fontWeight: 800, marginTop: 4 }}>{p.label}</div>
        <div style={{ marginTop: 8 }}>
          <span style={{ fontSize: 28, fontWeight: 800 }}>{p.price}</span>
          <span style={{ fontSize: 13, color: p.dark ? '#9CA3AF' : '#6B7280', marginLeft: 4 }}>{p.priceNote}</span>
        </div>
      </div>
      <div style={{ borderTop: `1px solid ${p.dark ? '#333' : 'rgba(0,0,0,0.08)'}`, paddingTop: 16, display: 'flex', flexDirection: 'column', gap: 8 }}>
        {p.features.map(f => (
          <div key={f} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
            <span style={{ color: p.dark ? '#4ADE80' : '#16A34A', fontWeight: 700 }}>✓</span>
            <span style={{ color: p.dark ? '#D1D5DB' : '#374151' }}>{f}</span>
          </div>
        ))}
      </div>
      {plan !== 'analyst' && (
        <div style={{
          marginTop: 16, padding: '10px 14px',
          background: p.dark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)',
          borderRadius: 8, fontSize: 12,
          color: p.dark ? '#9CA3AF' : '#6B7280',
          lineHeight: 1.5,
        }}>
          {plan === 'trader'
            ? "✦ After signup you'll be redirected to Stripe to complete your $29/mo subscription."
            : '✦ Our team will reach out within 1 business day to set up your enterprise account.'}
        </div>
      )}
    </div>
  );
}

/* ─── Shared styles ─────────────────────────────────────────── */
const inp = (extra = {}) => ({
  width: '100%', height: 46, padding: '0 14px',
  border: '1.5px solid #D1D5DB', borderRadius: 8,
  fontSize: 14, color: '#0A0A0A', outline: 'none',
  fontFamily: 'Inter, sans-serif', boxSizing: 'border-box',
  background: '#FFFFFF', ...extra,
});
const lbl = { fontSize: 13, fontWeight: 600, color: '#374151', marginBottom: 6, display: 'block' };
const err = { fontSize: 12, color: '#EF4444', marginTop: 4 };

/* ─── MAIN COMPONENT ────────────────────────────────────────── */
export default function GetStartedPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const planParam = searchParams.get('plan');

  // If URL says enterprise, redirect immediately
  const [selectedPlan, setSelectedPlan] = useState(
    planParam && planParam !== 'enterprise' ? planParam : null
  );
  // Step 0 = plan selection, 1 = details, 2 = verify, 3 = success
  const [step, setStep] = useState(
    planParam && planParam !== 'enterprise' ? 1 : 0
  );

  // Step 1 fields
  const [fullName,     setFullName]     = useState('');
  const [method,       setMethod]       = useState('email');
  const [identifier,   setIdentifier]   = useState('');
  const [password,     setPassword]     = useState('');
  const [confirmPw,    setConfirmPw]    = useState('');
  const [showPw,       setShowPw]       = useState(false);
  const [showConfirm,  setShowConfirm]  = useState(false);
  const [errors,       setErrors]       = useState({});
  const [loading,      setLoading]      = useState(false);
  const [apiError,     setApiError]     = useState('');

  // Step 2 fields
  const [otp,          setOtp]          = useState('');
  const [resendTimer,  setResendTimer]  = useState(60);
  const [canResend,    setCanResend]    = useState(false);

  // Step 3
  const [createdName,  setCreatedName]  = useState('');

  // Countdown for resend
  useEffect(() => {
    if (step !== 2) return;
    setResendTimer(60); setCanResend(false);
    const t = setInterval(() => {
      setResendTimer(s => {
        if (s <= 1) { clearInterval(t); setCanResend(true); return 0; }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [step]);

  // Auto-submit when 6 digits entered
  useEffect(() => {
    if (otp.length === 6 && step === 2) verifyAndRegister();
  }, [otp]);

  // Redirect enterprise URL param immediately
  useEffect(() => {
    if (planParam === 'enterprise') navigate('/enterprise', { replace: true });
  }, [planParam]);

  function choosePlan(key) {
    if (key === 'enterprise') { navigate('/enterprise'); return; }
    setSelectedPlan(key);
    setStep(1);
  }

  function validate() {
    const e = {};
    if (fullName.trim().length < 2)  e.fullName = 'Name must be at least 2 characters';
    if (!identifier.trim())          e.identifier = 'This field is required';
    else if (method === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier))
                                     e.identifier = 'Enter a valid email address';
    const rules = checkPasswordRules(password);
    if (!Object.values(rules).every(Boolean)) e.password = 'Password does not meet all requirements';
    if (confirmPw !== password)      e.confirmPw = 'Passwords do not match';
    return e;
  }

  async function sendCode() {
    const e = validate();
    if (Object.keys(e).length) { setErrors(e); return; }
    setErrors({}); setLoading(true); setApiError('');
    try {
      const params = new URLSearchParams({
        full_name: fullName.trim(),
        identifier: identifier.trim().toLowerCase(),
        method,
      });
      const res = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:8000'}/auth/send-code?${params}`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Failed to send code');
      setStep(2);
    } catch (ex) {
      setApiError(ex.message || 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  async function verifyAndRegister() {
    if (otp.length !== 6) return;
    setLoading(true); setApiError('');
    try {
      const role = ROLE_MAP[selectedPlan] || 'analyst';
      const res = await authAPI.register({
        full_name:   fullName.trim(),
        identifier:  identifier.trim().toLowerCase(),
        password,
        role,
        verify_code: otp,
      });
      const data = res.data;
      setCreatedName(data.full_name || fullName.trim());

      // Always store token immediately — needed for Stripe redirect
      if (data.access_token) {
        sessionStorage.setItem('nexus_token', data.access_token);
      }

      setStep(3);
    } catch (ex) {
      setApiError(ex.message || 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  async function handleStripePayment() {
    try {
      const token = sessionStorage.getItem('nexus_token');
      if (!token) { navigate('/login'); return; }

      const res = await fetch(
        'http://localhost:8000/payments/create-checkout-session?plan=trader',
        { method: 'POST', headers: { Authorization: `Bearer ${token}` } }
      );
      const data = await res.json();

      if (data.checkout_url) {
        window.location.href = data.checkout_url;
      } else {
        console.error('No checkout URL:', data);
        navigate('/login');
      }
    } catch (err) {
      console.error('Stripe redirect failed:', err);
      navigate('/login');
    }
  }

  async function resendCode() {
    if (!canResend) return;
    setApiError(''); setOtp('');
    try {
      const params = new URLSearchParams({
        full_name: fullName.trim(),
        identifier: identifier.trim().toLowerCase(),
        method,
      });
      await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:8000'}/auth/send-code?${params}`, { method: 'POST' });
      setStep(2); // re-triggers timer
    } catch {
      setApiError('Failed to resend. Please try again.');
    }
  }

  const pwRules = checkPasswordRules(password);
  const allRulesMet = Object.values(pwRules).every(Boolean);
  const isStep1Valid = (
    fullName.trim().length >= 2 &&
    identifier.trim().length > 0 &&
    allRulesMet &&
    confirmPw === password && confirmPw.length > 0
  );

  const showSidebar = step >= 1 && selectedPlan;
  // Steps shown in dot indicator (for steps 1-3)
  const totalDots = 3;
  const dotStep = step - 1; // 0=details, 1=verify, 2=done

  return (
    <div style={{
      minHeight: '100vh', background: '#FFFFFF',
      display: 'flex', fontFamily: 'Inter, sans-serif',
    }}>
      {/* Left panel */}
      <div style={{
        flex: 1, display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center',
        padding: '40px 24px', minHeight: '100vh',
        overflowY: 'auto',
      }}>
        <div style={{ width: '100%', maxWidth: 480 }}>

          {/* Logo */}
          <div style={{ textAlign: 'center', marginBottom: 32 }}>
            <div
              onClick={() => navigate('/')}
              style={{
                display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                width: 44, height: 44, borderRadius: 10,
                background: '#0A0A0A', color: '#FFFFFF',
                fontSize: 20, fontWeight: 800, marginBottom: 10, cursor: 'pointer',
              }}>N</div>
            <div style={{ fontSize: 12, color: '#9CA3AF', fontFamily: 'monospace' }}>NEXUS PLATFORM</div>
          </div>

          {/* ── STEP 0: Plan selection ── */}
          <AnimatePresence mode="wait">
            {step === 0 && (
              <motion.div key="step0"
                initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }}
                transition={{ duration: 0.22 }}
              >
                <div style={{ textAlign: 'center', marginBottom: 28 }}>
                  <h1 style={{ margin: 0, fontSize: 26, fontWeight: 800, color: '#0A0A0A' }}>Choose your plan</h1>
                  <p style={{ margin: '8px 0 0', fontSize: 14, color: '#6B7280' }}>Select a plan to continue — you can always upgrade later.</p>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {Object.values(PLANS).map(p => (
                    <button
                      key={p.key}
                      onClick={() => choosePlan(p.key)}
                      style={{
                        width: '100%', padding: '18px 20px', border: '1.5px solid',
                        borderColor: p.dark ? '#0A0A0A' : 'rgba(0,0,0,0.1)',
                        borderRadius: 12, cursor: 'pointer', textAlign: 'left',
                        background: p.dark ? '#0A0A0A' : '#FFFFFF',
                        color: p.dark ? '#FFFFFF' : '#0A0A0A',
                        fontFamily: 'Inter, sans-serif',
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                        transition: 'transform 0.12s, box-shadow 0.12s',
                      }}
                      onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-1px)'; e.currentTarget.style.boxShadow = '0 4px 20px rgba(0,0,0,0.12)'; }}
                      onMouseLeave={e => { e.currentTarget.style.transform = ''; e.currentTarget.style.boxShadow = ''; }}
                    >
                      <div>
                        <div style={{ fontWeight: 700, fontSize: 15 }}>{p.label}</div>
                        <div style={{ fontSize: 12, color: p.dark ? '#9CA3AF' : '#6B7280', marginTop: 2 }}>{p.features[0]}</div>
                      </div>
                      <div style={{ textAlign: 'right', flexShrink: 0, marginLeft: 16 }}>
                        <div style={{ fontWeight: 800, fontSize: 18 }}>{p.price}</div>
                        <div style={{ fontSize: 11, color: p.dark ? '#9CA3AF' : '#6B7280' }}>{p.priceNote}</div>
                      </div>
                    </button>
                  ))}
                </div>
                <p style={{ textAlign: 'center', fontSize: 13, color: '#6B7280', marginTop: 20 }}>
                  Already have an account?{' '}
                  <span onClick={() => navigate('/login')} style={{ color: '#0A0A0A', fontWeight: 600, cursor: 'pointer', textDecoration: 'underline' }}>Sign In</span>
                </p>
              </motion.div>
            )}

            {/* ── STEP 1: Details ── */}
            {step === 1 && (
              <motion.div key="step1"
                initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }}
                transition={{ duration: 0.22 }}
              >
                <StepDots step={dotStep} total={totalDots} />
                <div style={{ textAlign: 'center', marginBottom: 24 }}>
                  <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800, color: '#0A0A0A' }}>Create your account</h1>
                  <p style={{ margin: '6px 0 0', fontSize: 14, color: '#6B7280' }}>
                    {selectedPlan === 'analyst' ? 'Free forever. No credit card required.' : 'Start your free trial today.'}
                  </p>
                </div>
                {/* Hidden fake inputs prevent browser autofill from targeting the real ones */}
                <input type="text" style={{ display: 'none' }} autoComplete="username" aria-hidden="true" readOnly />
                <input type="password" style={{ display: 'none' }} autoComplete="new-password" aria-hidden="true" readOnly />

                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

                  {/* Full name */}
                  <div>
                    <label style={lbl}>Full Name</label>
                    <input style={inp(errors.fullName ? { borderColor: '#EF4444' } : {})}
                      placeholder="John Smith" value={fullName}
                      autoComplete="off"
                      onChange={e => setFullName(e.target.value)} />
                    {errors.fullName && <div style={err}>{errors.fullName}</div>}
                  </div>

                  {/* Contact method */}
                  <div>
                    <label style={lbl}>Contact Method</label>
                    <div style={{ display: 'flex', border: '1.5px solid #D1D5DB', borderRadius: 8, overflow: 'hidden', marginBottom: 8 }}>
                      {['email', 'sms'].map(m => (
                        <button key={m} onClick={() => { setMethod(m); setIdentifier(''); }}
                          style={{
                            flex: 1, height: 38, border: 'none', cursor: 'pointer',
                            background: method === m ? '#0A0A0A' : '#FFFFFF',
                            color: method === m ? '#FFFFFF' : '#6B7280',
                            fontWeight: 600, fontSize: 13, fontFamily: 'Inter, sans-serif',
                            transition: 'all 0.15s',
                          }}
                        >{m === 'email' ? 'Email' : 'Phone Number'}</button>
                      ))}
                    </div>
                    <input
                      style={inp(errors.identifier ? { borderColor: '#EF4444' } : {})}
                      type={method === 'email' ? 'email' : 'tel'}
                      placeholder={method === 'email' ? 'you@example.com' : '03001234567 or +923001234567'}
                      value={identifier}
                      autoComplete="off"
                      onChange={e => setIdentifier(e.target.value)}
                    />
                    {errors.identifier && <div style={err}>{errors.identifier}</div>}
                  </div>

                  {/* Password */}
                  <div>
                    <label style={lbl}>Password</label>
                    <div style={{ position: 'relative' }}>
                      <input
                        style={inp({ paddingRight: 44, ...(errors.password ? { borderColor: '#EF4444' } : {}) })}
                        type={showPw ? 'text' : 'password'}
                        placeholder="Create a strong password"
                        value={password}
                        autoComplete="new-password"
                        onChange={e => { setPassword(e.target.value); if (errors.password) setErrors(p => ({ ...p, password: '' })); }}
                      />
                      <button type="button" onClick={() => setShowPw(s => !s)}
                        style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: '#9CA3AF', fontSize: 12, padding: 0 }}>
                        {showPw ? 'Hide' : 'Show'}
                      </button>
                    </div>
                    <PasswordRules password={password} />
                    {errors.password && <div style={err}>{errors.password}</div>}
                  </div>

                  {/* Confirm password */}
                  <div>
                    <label style={lbl}>Confirm Password</label>
                    <div style={{ position: 'relative' }}>
                      <input
                        style={inp({
                          paddingRight: 44,
                          ...(confirmPw && password && confirmPw !== password ? { borderColor: '#EF4444' } : {}),
                          ...(confirmPw && password && confirmPw === password ? { borderColor: '#16A34A' } : {}),
                          ...(errors.confirmPw ? { borderColor: '#EF4444' } : {}),
                        })}
                        type={showConfirm ? 'text' : 'password'}
                        placeholder="Re-enter your password"
                        value={confirmPw}
                        autoComplete="new-password"
                        onChange={e => { setConfirmPw(e.target.value); if (errors.confirmPw) setErrors(p => ({ ...p, confirmPw: '' })); }}
                      />
                      <button type="button" onClick={() => setShowConfirm(s => !s)}
                        style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: '#9CA3AF', fontSize: 12, padding: 0 }}>
                        {showConfirm ? 'Hide' : 'Show'}
                      </button>
                    </div>
                    {confirmPw && password && confirmPw !== password && !errors.confirmPw && (
                      <div style={{ ...err, marginTop: 4 }}>Passwords do not match</div>
                    )}
                    {confirmPw && password && confirmPw === password && (
                      <div style={{ fontSize: 12, color: '#16A34A', marginTop: 4 }}>✓ Passwords match</div>
                    )}
                    {errors.confirmPw && <div style={err}>{errors.confirmPw}</div>}
                  </div>

                  {apiError && (
                    <div style={{ padding: '10px 14px', background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: 8, fontSize: 13, color: '#DC2626' }}>
                      {apiError}
                    </div>
                  )}

                  <button
                    onClick={sendCode}
                    disabled={!isStep1Valid || loading}
                    style={{
                      width: '100%', height: 48,
                      background: isStep1Valid && !loading ? '#0A0A0A' : '#D1D5DB',
                      color: '#FFFFFF', border: 'none', borderRadius: 8,
                      fontWeight: 700, fontSize: 15,
                      cursor: isStep1Valid && !loading ? 'pointer' : 'not-allowed',
                      fontFamily: 'Inter, sans-serif', transition: 'background 0.15s',
                    }}
                  >{loading ? 'Sending…' : 'Send Verification Code'}</button>

                  {/* OR divider */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div style={{ flex: 1, height: 1, background: '#E5E7EB' }} />
                    <span style={{ fontSize: 12, color: '#9CA3AF', fontWeight: 500 }}>or sign up with</span>
                    <div style={{ flex: 1, height: 1, background: '#E5E7EB' }} />
                  </div>

                  {/* Google Sign Up */}
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        // Store plan before leaving — callback page reads it after Google returns
                        localStorage.setItem('nexus_pending_plan', selectedPlan || 'analyst');
                        localStorage.setItem('nexus_signup_mode', 'google');

                        const apiBase = import.meta.env.VITE_API_URL || 'http://localhost:8000';
                        const res  = await fetch(`${apiBase}/auth/google/login`);
                        const data = await res.json();
                        if (data.url) {
                          window.location.href = data.url;
                        } else {
                          localStorage.removeItem('nexus_pending_plan');
                          localStorage.removeItem('nexus_signup_mode');
                          setApiError('Google Sign-Up is not configured. Please contact support.');
                        }
                      } catch {
                        localStorage.removeItem('nexus_pending_plan');
                        localStorage.removeItem('nexus_signup_mode');
                        setApiError('Failed to start Google Sign-Up. Please try again.');
                      }
                    }}
                    style={{
                      width: '100%', height: 46,
                      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
                      border: '1.5px solid #D1D5DB', borderRadius: 8,
                      background: '#FFFFFF', cursor: 'pointer',
                      fontFamily: 'Inter, sans-serif', fontSize: 14, fontWeight: 600,
                      color: '#374151', transition: 'border-color 0.15s, box-shadow 0.15s',
                    }}
                    onMouseEnter={e => { e.currentTarget.style.borderColor = '#9CA3AF'; e.currentTarget.style.boxShadow = '0 1px 4px rgba(0,0,0,0.08)'; }}
                    onMouseLeave={e => { e.currentTarget.style.borderColor = '#D1D5DB'; e.currentTarget.style.boxShadow = ''; }}
                  >
                    <GoogleLogo size={18} />
                    {selectedPlan === 'trader' ? 'Continue with Google — Trader Plan' : 'Sign up with Google'}
                  </button>

                  {selectedPlan === 'trader' && (
                    <div style={{
                      padding:      '10px 14px',
                      background:   'rgba(10,10,10,0.04)',
                      border:       '1px solid rgba(10,10,10,0.12)',
                      borderRadius: 8,
                      fontSize:     12,
                      color:        '#4B5563',
                      textAlign:    'center',
                      lineHeight:   1.6,
                    }}>
                      After Google sign in you will be redirected to complete payment ($29/month) to activate your Trader plan.
                    </div>
                  )}

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <button onClick={() => { setStep(0); setErrors({}); setApiError(''); }}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#6B7280', fontSize: 13, fontFamily: 'Inter, sans-serif' }}>
                      ← Change plan
                    </button>
                    <span style={{ fontSize: 13, color: '#6B7280' }}>
                      Already have an account?{' '}
                      <span onClick={() => navigate('/login')} style={{ color: '#0A0A0A', fontWeight: 600, cursor: 'pointer', textDecoration: 'underline' }}>Sign In</span>
                    </span>
                  </div>
                </div>
              </motion.div>
            )}

            {/* ── STEP 2: Verify ── */}
            {step === 2 && (
              <motion.div key="step2"
                initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }}
                transition={{ duration: 0.22 }}
              >
                <StepDots step={dotStep} total={totalDots} />
                <div style={{ textAlign: 'center', marginBottom: 28 }}>
                  <h2 style={{ margin: 0, fontSize: 22, fontWeight: 800, color: '#0A0A0A' }}>Check your {method === 'email' ? 'inbox' : 'phone'}</h2>
                  <p style={{ margin: '8px 0 0', fontSize: 14, color: '#6B7280' }}>
                    We sent a 6-digit code to <strong style={{ color: '#0A0A0A' }}>{identifier}</strong>
                  </p>
                </div>

                <OtpInput value={otp} onChange={setOtp} disabled={loading} />

                {apiError && (
                  <div style={{ width: '100%', padding: '10px 14px', background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: 8, fontSize: 13, color: '#DC2626', textAlign: 'center', marginTop: 16 }}>
                    {apiError}
                  </div>
                )}

                <button
                  onClick={verifyAndRegister}
                  disabled={otp.length !== 6 || loading}
                  style={{
                    width: '100%', height: 48, marginTop: 20,
                    background: otp.length === 6 && !loading ? '#0A0A0A' : '#D1D5DB',
                    color: '#FFFFFF', border: 'none', borderRadius: 8,
                    fontWeight: 700, fontSize: 15,
                    cursor: otp.length === 6 && !loading ? 'pointer' : 'not-allowed',
                    fontFamily: 'Inter, sans-serif',
                  }}
                >{loading ? 'Creating account…' : 'Verify & Create Account'}</button>

                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, marginTop: 16 }}>
                  <button onClick={resendCode} disabled={!canResend}
                    style={{
                      background: 'none', border: 'none',
                      cursor: canResend ? 'pointer' : 'default',
                      color: canResend ? '#0A0A0A' : '#9CA3AF',
                      fontSize: 13, fontWeight: 600, fontFamily: 'Inter, sans-serif',
                      textDecoration: canResend ? 'underline' : 'none',
                    }}
                  >{canResend ? 'Resend Code' : `Resend in ${resendTimer}s`}</button>
                  <button onClick={() => { setStep(1); setOtp(''); setApiError(''); }}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#6B7280', fontSize: 13, fontFamily: 'Inter, sans-serif' }}>
                    ← Change {method === 'email' ? 'email' : 'phone'}
                  </button>
                </div>
              </motion.div>
            )}

            {/* ── STEP 3: Success ── */}
            {step === 3 && (
              <motion.div key="step3"
                initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.3 }}
              >
                <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20 }}>
                  <motion.div
                    initial={{ scale: 0 }} animate={{ scale: 1 }}
                    transition={{ type: 'spring', stiffness: 300, delay: 0.1 }}
                    style={{
                      width: 80, height: 80, borderRadius: '50%',
                      background: '#F0FDF4', border: '2px solid #16A34A',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 36,
                    }}
                  >✓</motion.div>
                  <div>
                    <h2 style={{ margin: 0, fontSize: 26, fontWeight: 800, color: '#0A0A0A' }}>You're in!</h2>
                    <p style={{ margin: '8px 0 0', fontSize: 15, color: '#6B7280', lineHeight: 1.6 }}>
                      Welcome, <strong style={{ color: '#0A0A0A' }}>{createdName}</strong>!<br/>
                      Your NEXUS account is ready.
                    </p>
                  </div>

                  {selectedPlan === 'trader' ? (
                    <div style={{
                      width: '100%',
                      background:   'rgba(37,99,235,0.06)',
                      border:       '1px solid rgba(37,99,235,0.15)',
                      borderRadius: 10,
                      padding:      20,
                      textAlign:    'center',
                    }}>
                      <div style={{ fontSize: 20, marginBottom: 8 }}>💳</div>
                      <div style={{ fontSize: 15, fontWeight: 700, color: '#0A0A0A', marginBottom: 6 }}>
                        Complete Your Trader Subscription
                      </div>
                      <div style={{ fontSize: 13, color: '#4B5563', marginBottom: 16, lineHeight: 1.6 }}>
                        Your account is ready. Complete payment to unlock all Trader features
                        including AI Signals, Binance integration, and Price Forecasting.
                      </div>
                      <div style={{ fontSize: 12, color: '#9CA3AF', marginBottom: 16 }}>
                        $29/month · Cancel anytime · Instant activation
                      </div>
                      <button
                        onClick={handleStripePayment}
                        style={{
                          width:        '100%',
                          padding:      '12px',
                          background:   '#0A0A0A',
                          color:        '#FFFFFF',
                          border:       'none',
                          borderRadius: 8,
                          fontSize:     14,
                          fontWeight:   700,
                          cursor:       'pointer',
                          marginBottom: 8,
                          fontFamily:   'Inter, sans-serif',
                        }}
                      >
                        Pay $29/month with Stripe →
                      </button>
                      <div
                        onClick={() => navigate('/login')}
                        style={{ fontSize: 12, color: '#9CA3AF', cursor: 'pointer', textDecoration: 'underline' }}
                      >
                        Pay later — sign in with Analyst access
                      </div>
                    </div>
                  ) : (
                    <button
                      onClick={() => navigate('/login', { state: { registered: true } })}
                      style={{
                        width: '100%', height: 50,
                        background: '#0A0A0A', color: '#FFFFFF',
                        border: 'none', borderRadius: 8,
                        fontWeight: 700, fontSize: 15, cursor: 'pointer',
                        fontFamily: 'Inter, sans-serif',
                      }}
                    >Sign In to NEXUS →</button>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Right sidebar (plan card) — visible on step 1+ with plan selected */}
      {showSidebar && (
        <div style={{
          width: 320, flexShrink: 0,
          background: '#F8F9FA',
          borderLeft: '1px solid rgba(0,0,0,0.06)',
          padding: '60px 28px',
          display: 'none',
        }}
          className="gs-sidebar"
        >
          <PlanCard plan={selectedPlan} />
        </div>
      )}

      <style>{`
        @media (min-width: 900px) {
          .gs-sidebar { display: block !important; }
        }
      `}</style>
    </div>
  );
}
