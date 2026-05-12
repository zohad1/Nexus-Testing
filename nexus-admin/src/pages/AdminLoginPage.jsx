import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Mail, Lock, Eye, EyeOff, Shield, ArrowLeft } from 'lucide-react';
import { authAPI, setToken } from '../lib/api';
import { useAuthStore } from '../store/useAuthStore';
import { pageVariants } from '../lib/animations';
import Spinner from '../components/ui/Spinner';

/* ── shake animation for failed login ──────────────────────────────────── */
const shakeVariants = {
  idle:  { x: 0 },
  shake: {
    x: [0, -10, 10, -8, 8, -4, 4, 0],
    transition: { duration: 0.5, ease: 'easeInOut' },
  },
};

/* ── input focus style injected once ───────────────────────────────────── */
const FOCUS_CSS = `
  .admin-input:focus {
    outline: none;
    border-color: #0A0A0A !important;
    box-shadow: 0 0 0 3px rgba(0,0,0,0.08);
  }
  .admin-input::placeholder { color: #9CA3AF; }
`;

function Field({ label, children }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <label style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-primary)' }}>
        {label}
      </label>
      {children}
    </div>
  );
}

function InputWrapper({ children }) {
  return (
    <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
      {children}
    </div>
  );
}

export default function AdminLoginPage() {
  const navigate = useNavigate();
  const { login } = useAuthStore();

  const [email,        setEmail]        = useState('');
  const [password,     setPassword]     = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading,      setLoading]      = useState(false);
  const [error,        setError]        = useState('');
  const [shakeKey,     setShakeKey]     = useState(0);

  /* per-field blur validation */
  const [emailErr,    setEmailErr]    = useState('');
  const [passwordErr, setPasswordErr] = useState('');

  function validateEmail() {
    if (!email)                                    { setEmailErr('Email is required');          return false; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){ setEmailErr('Enter a valid email address'); return false; }
    setEmailErr('');
    return true;
  }

  function validatePassword() {
    if (!password)            { setPasswordErr('Password is required');      return false; }
    if (password.length < 6)  { setPasswordErr('Password is too short');     return false; }
    setPasswordErr('');
    return true;
  }

  const canSubmit = email.trim() && password.trim() && !loading;

  async function handleSubmit(e) {
    e.preventDefault();
    const okE = validateEmail();
    const okP = validatePassword();
    if (!okE || !okP) return;

    setLoading(true);
    setError('');

    try {
      const res = await authAPI.login(email.trim(), password);
      const { access_token, role, full_name, email: userEmail, user_id } = res.data;

      if (role !== 'admin') {
        throw new Error('Admin access required. This portal is restricted to administrators.');
      }

      const user = { id: user_id, name: full_name, email: userEmail, role };
      setToken(access_token);
      login(user, access_token);
      navigate('/dashboard');
    } catch (err) {
      const msg =
        err?.response?.data?.detail ||
        err?.message ||
        'Invalid admin credentials. Access denied.';
      setError(msg);
      setShakeKey(k => k + 1);
    } finally {
      setLoading(false);
    }
  }

  const inputBase = {
    width: '100%',
    height: 44,
    padding: '0 14px 0 40px',
    background: '#FFFFFF',
    border: '1px solid var(--border-base)',
    borderRadius: 'var(--radius-md)',
    fontSize: 14,
    color: 'var(--text-primary)',
    boxSizing: 'border-box',
    transition: 'border-color 0.15s, box-shadow 0.15s',
    fontFamily: 'inherit',
  };

  const iconStyle = {
    position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)',
    color: 'var(--text-muted)', pointerEvents: 'none', flexShrink: 0,
  };

  const errStyle = {
    fontSize: 11, color: 'var(--negative)', marginTop: 3,
  };

  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'var(--bg-surface)',
        padding: '40px 16px',
        gap: 28,
      }}
    >
      <style>{FOCUS_CSS}</style>

      {/* ── Logo ─────────────────────────────────────────────────────────── */}
      <div style={{ textAlign: 'center' }}>
        <div style={{
          width: 48, height: 48, background: '#0A0A0A', borderRadius: 12,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          margin: '0 auto 12px',
        }}>
          <span style={{ fontFamily: 'var(--font-display)', fontSize: 20, fontWeight: 800, color: '#FFFFFF' }}>N</span>
        </div>
        <div style={{ fontFamily: 'var(--font-display)', fontSize: 24, fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.01em' }}>
          NEXUS ADMIN
        </div>
        <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>
          Administrative Control Panel
        </div>
      </div>

      {/* ── Form card ─────────────────────────────────────────────────────── */}
      <motion.div
        key={shakeKey}
        variants={shakeVariants}
        initial="idle"
        animate={shakeKey > 0 ? 'shake' : 'idle'}
        style={{
          width: '100%', maxWidth: 420,
          background: '#FFFFFF',
          border: '1px solid var(--border-base)',
          borderRadius: 'var(--radius-lg)',
          padding: 40,
          boxShadow: '0 8px 32px rgba(0,0,0,0.08)',
        }}
      >
        <div style={{ marginBottom: 28 }}>
          <h1 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: 'var(--text-primary)', fontFamily: 'var(--font-display)' }}>
            Admin Sign In
          </h1>
          <p style={{ margin: '6px 0 0', fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
            Access restricted to authorized administrators
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          {/* Email */}
          <Field label="Admin Email">
            <InputWrapper>
              <Mail size={15} style={iconStyle} />
              <input
                className="admin-input"
                type="email"
                value={email}
                onChange={e => { setEmail(e.target.value); if (emailErr) setEmailErr(''); }}
                onBlur={validateEmail}
                placeholder="admin@nexus.app"
                autoComplete="email"
                style={inputBase}
              />
            </InputWrapper>
            {emailErr && <span style={errStyle}>{emailErr}</span>}
          </Field>

          {/* Password */}
          <Field label="Password">
            <InputWrapper>
              <Lock size={15} style={iconStyle} />
              <input
                className="admin-input"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={e => { setPassword(e.target.value); if (passwordErr) setPasswordErr(''); }}
                onBlur={validatePassword}
                placeholder="••••••••"
                autoComplete="current-password"
                style={{ ...inputBase, paddingRight: 44 }}
              />
              <button
                type="button"
                onClick={() => setShowPassword(p => !p)}
                style={{
                  position: 'absolute', right: 13, top: '50%', transform: 'translateY(-50%)',
                  background: 'none', border: 'none', cursor: 'pointer',
                  color: 'var(--text-muted)', padding: 0, lineHeight: 1,
                }}
                onMouseEnter={e => e.currentTarget.style.color = 'var(--text-primary)'}
                onMouseLeave={e => e.currentTarget.style.color = 'var(--text-muted)'}
              >
                {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </InputWrapper>
            {passwordErr && <span style={errStyle}>{passwordErr}</span>}
          </Field>

          {/* Submit */}
          <button
            type="submit"
            disabled={!canSubmit}
            style={{
              width: '100%', height: 44,
              background: canSubmit ? '#0A0A0A' : 'var(--bg-elevated)',
              color: canSubmit ? '#FFFFFF' : 'var(--text-muted)',
              border: 'none', borderRadius: 'var(--radius-md)',
              fontSize: 14, fontWeight: 600, cursor: canSubmit ? 'pointer' : 'not-allowed',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
              transition: 'background 0.15s, color 0.15s',
              fontFamily: 'inherit',
            }}
            onMouseEnter={e => { if (canSubmit) e.currentTarget.style.background = '#1A1A1A'; }}
            onMouseLeave={e => { if (canSubmit) e.currentTarget.style.background = '#0A0A0A'; }}
          >
            {loading ? (
              <><Spinner size="sm" color="#FFFFFF" /> Authenticating...</>
            ) : (
              'Sign In'
            )}
          </button>

          {/* Error message */}
          <AnimatePresence>
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                style={{
                  fontSize: 13, color: 'var(--negative)', textAlign: 'center',
                  padding: '10px 14px', background: 'var(--negative-bg)',
                  border: '1px solid var(--negative-border)', borderRadius: 'var(--radius-md)',
                }}
              >
                {error}
              </motion.div>
            )}
          </AnimatePresence>
        </form>

        {/* Demo hint */}
        <div style={{ marginTop: 20, padding: '10px 14px', background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-md)' }}>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
            Demo: uhad@nexus.app / Nexus@2026
          </div>
        </div>
      </motion.div>

      {/* ── Security notice ───────────────────────────────────────────────── */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, maxWidth: 360, textAlign: 'center' }}>
        <Shield size={13} color="var(--text-muted)" style={{ flexShrink: 0 }} />
        <span style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.5 }}>
          This portal is monitored. Unauthorized access attempts are logged.
        </span>
      </div>

      {/* ── Back link ─────────────────────────────────────────────────────── */}
      <a
        href="http://localhost:5173"
        style={{
          display: 'flex', alignItems: 'center', gap: 5,
          fontSize: 13, color: 'var(--text-secondary)', textDecoration: 'none',
        }}
        onMouseEnter={e => e.currentTarget.style.color = 'var(--text-primary)'}
        onMouseLeave={e => e.currentTarget.style.color = 'var(--text-secondary)'}
      >
        <ArrowLeft size={14} />
        Back to main app
      </a>
    </motion.div>
  );
}
