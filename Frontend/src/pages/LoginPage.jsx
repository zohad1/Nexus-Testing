import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Shield, EyeOff, Eye, Activity, Mail, Lock,
  ArrowRight, AlertCircle, Building2,
} from 'lucide-react';
import { pageVariants } from '../lib/animations';
import { authAPI, setAuthToken, setStoredUser } from '../lib/api';
import usePlanStore from '../store/usePlanStore';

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

export default function LoginPage() {
  const navigate = useNavigate();

  /* ── State ─────────────────────────────────────────────────────────────── */
  const [scanComplete, setScanComplete]   = useState(false);
  const [pageReady,    setPageReady]      = useState(false);
  const [identifier,   setIdentifier]     = useState('');
  const [password,     setPassword]       = useState('');
  const [showPassword, setShowPassword]   = useState(false);
  const [rememberMe,   setRememberMe]     = useState(false);
  const [isLoading,    setIsLoading]      = useState(false);
  const [emailError,   setEmailError]     = useState('');
  const [passError,    setPassError]      = useState('');
  const [error,        setError]          = useState('');
  const [emailFocused, setEmailFocused]   = useState(false);
  const [passFocused,  setPassFocused]    = useState(false);

  /* ── Mount: page fade-in then scan ─────────────────────────────────────── */
  useEffect(() => {
    const t1 = setTimeout(() => setPageReady(true), 50);
    const t2 = setTimeout(() => setScanComplete(true), 1400);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, []);

  /* ── Google SSO ─────────────────────────────────────────────────────────── */
  const handleGoogleLogin = async () => {
    try {
      const apiBase = import.meta.env.VITE_API_URL || 'http://localhost:8000';
      const res  = await fetch(`${apiBase}/auth/google/login`);
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
      } else {
        setError('Google Sign-In is not configured. Please contact support.');
      }
    } catch {
      setError('Failed to start Google Sign-In. Please try again.');
    }
  };

  /* ── Submit ─────────────────────────────────────────────────────────────── */
  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    let valid = true;
    if (!identifier.trim()) { setEmailError('Email or phone number is required.'); valid = false; }
    else setEmailError('');
    if (!password.trim()) { setPassError('Password is required.'); valid = false; }
    else setPassError('');
    if (!valid) return;

    setError('');
    setIsLoading(true);

    try {
      const response = await authAPI.login(identifier, password);
      const data     = response.data;

      setAuthToken(data.access_token);
      setStoredUser({
        id:          data.user_id,
        email:       data.email,
        phone:       data.phone,
        full_name:   data.full_name,
        role:        data.role,
        is_verified: data.is_verified,
      });

      // Clear stale plan data then load fresh from server
      const { clearPlan, loadPlan } = usePlanStore.getState();
      clearPlan();
      await loadPlan();

      navigate('/app/dashboard');

    } catch (err) {
      const detail = err?.response?.data?.detail;
      if (err?.response?.status === 401) {
        setError('Invalid email or password. Please try again.');
      } else if (err?.response?.status === 403) {
        setError(detail || 'Account disabled or not verified.');
      } else if (err?.response?.status === 429) {
        setError('Too many attempts. Please wait a minute.');
      } else {
        setError(detail || 'Login failed. Please try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  /* ── Derived styles ─────────────────────────────────────────────────────── */
  const inputStyle = (focused, hasError) => ({
    width: '100%',
    height: 48,
    background: hasError ? 'rgba(239,68,68,0.04)' : 'var(--bg-elevated)',
    border: `1px solid ${hasError ? 'var(--negative)' : focused ? 'var(--border-focus)' : 'var(--border-base)'}`,
    borderRadius: 'var(--radius-md)',
    padding: '0 16px 0 44px',
    fontFamily: "'DM Sans', sans-serif",
    fontSize: 14,
    color: 'var(--text-primary)',
    outline: 'none',
    boxSizing: 'border-box',
    transition: 'border-color 250ms, background 250ms',
  });

  return (
    <motion.div variants={pageVariants} initial="initial" animate="animate" exit="exit">
    <div className={`login-page${pageReady ? ' login-page-ready' : ''}`}>

      {/* ── LEFT PANEL ─────────────────────────────────────────────────────── */}
      <div className="login-left">

        {/* Decorative NX monogram */}
        <div className="login-monogram" aria-hidden="true">NX</div>

        {/* Top: wordmark + back link */}
        <div className="login-left-top">
          <div className="login-wordmark">
            NEXUS<sup className="login-beta">v1.0</sup>
          </div>
          <motion.button
            className="login-back-link"
            onClick={() => navigate('/')}
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.99 }}
          >
            ← Back to site
          </motion.button>
        </div>

        {/* Middle: pitch content */}
        <div className="login-left-content">
          <span className="login-overline">INSTITUTIONAL ACCESS</span>
          <h2 className="login-left-heading">
            Intelligence-grade security for institutional capital.
          </h2>
          <p className="login-left-body">
            NEXUS operates on a zero-trust architecture. Every session is
            authenticated, encrypted, and audited.
          </p>

          {/* Security badges */}
          <div className="login-badges">
            {[
              {
                Icon: Shield,
                title: '256-bit AES Encryption',
                sub: 'All data encrypted in transit and at rest',
              },
              {
                Icon: EyeOff,
                title: 'Zero-Knowledge Sessions',
                sub: 'No session data retained after logout',
              },
              {
                Icon: Activity,
                title: 'Full Audit Trail',
                sub: 'Every action logged and timestamped',
              },
            ].map(({ Icon, title, sub }) => (
              <div key={title} className="login-badge-row">
                <div className="login-badge-icon">
                  <Icon size={18} color="#0A0A0A" />
                </div>
                <div>
                  <div className="login-badge-title">{title}</div>
                  <div className="login-badge-sub">{sub}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom: compliance line */}
        <div className="login-compliance">
          SEC-compliant · SOC&nbsp;2 Type&nbsp;II · ISO&nbsp;27001
        </div>
      </div>

      {/* ── VERTICAL DIVIDER ───────────────────────────────────────────────── */}
      <div className="login-divider-v" />

      {/* ── RIGHT PANEL ────────────────────────────────────────────────────── */}
      <div className="login-right">

        {/* Scan line (animates once on mount) */}
        {!scanComplete && <div className="login-scan-line" />}

        {/* Mobile logo (shown only when left panel is hidden) */}
        <div className="login-mobile-logo">
          NEXUS<sup className="login-beta">v1.0</sup>
        </div>

        {/* Form wrapper — fades in after scan */}
        <div className={`login-form-wrap${scanComplete ? ' form-revealed' : ''}`}>

          {/* Status indicator */}
          <div className="login-status-row login-form-item">
            <span className="pulse-dot login-green-dot" />
            <span className="login-status-text">Secure connection established</span>
          </div>

          {/* Heading */}
          <h1 className="login-heading login-form-item">Access NEXUS</h1>
          <p className="login-subheading login-form-item">
            Enter your institutional credentials to continue.
          </p>

          {/* Form */}
          <form
            className="login-fields login-form-item"
            onSubmit={handleSubmit}
            noValidate
          >
            {/* Email or Phone */}
            <div className="login-field-group login-form-item">
              <label className="login-label" htmlFor="login-email">
                Email or Phone Number
              </label>
              <div className="login-input-wrap">
                <Mail
                  size={16}
                  className="login-input-icon"
                  style={{ color: emailError ? 'var(--negative)' : emailFocused ? 'var(--accent)' : 'var(--text-muted)' }}
                />
                <input
                  id="login-email"
                  type="text"
                  placeholder="email@example.com or 03001234567"
                  value={identifier}
                  onChange={e => { setIdentifier(e.target.value); if (emailError) setEmailError(''); }}
                  onFocus={() => setEmailFocused(true)}
                  onBlur={() => setEmailFocused(false)}
                  style={inputStyle(emailFocused, !!emailError)}
                  autoComplete="username"
                />
              </div>
              {emailError && (
                <div className="login-field-error">
                  <AlertCircle size={12} />
                  {emailError}
                </div>
              )}
            </div>

            {/* Password */}
            <div className="login-field-group login-form-item">
              <label className="login-label" htmlFor="login-password">
                Password
              </label>
              <div className="login-input-wrap">
                <Lock
                  size={16}
                  className="login-input-icon"
                  style={{ color: passError ? 'var(--negative)' : passFocused ? 'var(--accent)' : 'var(--text-muted)' }}
                />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="••••••••••••"
                  value={password}
                  onChange={e => { setPassword(e.target.value); if (passError) setPassError(''); }}
                  onFocus={() => setPassFocused(true)}
                  onBlur={() => setPassFocused(false)}
                  style={{ ...inputStyle(passFocused, !!passError), paddingRight: 44 }}
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  className="login-eye-btn"
                  onClick={() => setShowPassword(v => !v)}
                  tabIndex={-1}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword
                    ? <Eye size={16} />
                    : <EyeOff size={16} />}
                </button>
              </div>
              {passError && (
                <div className="login-field-error">
                  <AlertCircle size={12} />
                  {passError}
                </div>
              )}
            </div>

            {/* API error message */}
            {error && (
              <p style={{
                color: '#DC2626',
                fontSize: '13px',
                marginTop: '8px',
                padding: '8px 12px',
                background: 'rgba(220,38,38,0.06)',
                borderRadius: '6px',
                border: '1px solid rgba(220,38,38,0.2)',
                margin: '0 0 4px 0',
              }}>
                {error}
              </p>
            )}

            {/* Remember me + Forgot */}
            <div className="login-meta login-form-item">
              <label className="login-remember">
                <span
                  className={`login-checkbox${rememberMe ? ' checked' : ''}`}
                  onClick={() => setRememberMe(v => !v)}
                  role="checkbox"
                  aria-checked={rememberMe}
                  tabIndex={0}
                  onKeyDown={e => e.key === ' ' && setRememberMe(v => !v)}
                >
                  {rememberMe && (
                    <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                      <path d="M2 5l2.5 2.5L8 3" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                </span>
                <span className="login-remember-label">Remember this device</span>
              </label>
              <motion.button
                type="button"
                className="login-forgot"
                onClick={() => navigate('/forgot-password')}
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.99 }}
              >
                Forgot password?
              </motion.button>
            </div>

            {/* Submit */}
            <motion.button
              type="submit"
              className={`login-submit-btn${isLoading ? ' loading' : ''}`}
              disabled={isLoading}
              whileHover={isLoading ? {} : { scale: 1.01 }}
              whileTap={isLoading ? {} : { scale: 0.99 }}
            >
              {isLoading ? (
                <span className="login-spinner" />
              ) : (
                <>
                  Sign In
                  <ArrowRight size={16} className="login-btn-arrow" />
                </>
              )}
            </motion.button>

          </form>

          {/* Divider */}
          <div className="login-or login-form-item">
            <span className="login-or-line" />
            <span className="login-or-text">or continue with</span>
            <span className="login-or-line" />
          </div>

          {/* SSO Buttons */}
          <div className="login-sso-row login-form-item">
            <motion.button
              type="button"
              className="login-sso-btn"
              onClick={handleGoogleLogin}
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.99 }}
            >
              <GoogleLogo size={16} />
              Sign in with Google
            </motion.button>
            <motion.button
              type="button"
              className="login-sso-btn"
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.99 }}
            >
              <Building2 size={16} style={{ color: 'var(--text-secondary)' }} />
              Enterprise SSO
            </motion.button>
          </div>

          {/* Get Started */}
          <p className="login-request login-form-item">
            Don't have an account?{' '}
            <motion.button
              type="button"
              className="login-request-link"
              onClick={() => navigate('/get-started')}
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.99 }}
            >
              Get Started →
            </motion.button>
          </p>

        </div>{/* end form-wrap */}

        {/* Security footer */}
        <div className="login-security-footer">
          NEXUS INTELLIGENCE · ENCRYPTED SESSION · v1.0.0
        </div>

      </div>{/* end right panel */}
    </div>
    </motion.div>
  );
}
