import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

const API = 'http://localhost:8000';

/* ─── OTP Input ─────────────────────────────────────────────── */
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
    const next = arr.join('').slice(0, 6);
    onChange(next);
    if (i < 5) refs.current[i + 1]?.focus();
  }

  function handlePaste(e) {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (pasted) onChange(pasted);
    e.preventDefault();
  }

  return (
    <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
      {digits.map((d, i) => (
        <input
          key={i}
          ref={el => refs.current[i] = el}
          type="text"
          inputMode="numeric"
          maxLength={1}
          value={d}
          disabled={disabled}
          onKeyDown={e => handleKey(i, e)}
          onChange={e => handleInput(i, e)}
          onPaste={handlePaste}
          style={{
            width: 44, height: 52, textAlign: 'center',
            fontSize: 22, fontWeight: 700,
            border: `2px solid ${d ? '#0A0A0A' : '#D1D5DB'}`,
            borderRadius: 8, outline: 'none',
            background: disabled ? '#F9FAFB' : '#FFFFFF',
            color: '#0A0A0A', fontFamily: 'monospace',
            transition: 'border-color 0.15s',
          }}
        />
      ))}
    </div>
  );
}

/* ─── Step indicator ────────────────────────────────────────── */
function Steps({ current }) {
  const steps = ['Identify', 'New Password', 'Done'];
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 32 }}>
      {steps.map((label, i) => {
        const idx = i + 1;
        const done = current > idx;
        const active = current === idx;
        return (
          <div key={label} style={{ display: 'flex', alignItems: 'center' }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
              <div style={{
                width: 32, height: 32, borderRadius: '50%',
                background: done ? '#0A0A0A' : active ? '#0A0A0A' : '#E5E7EB',
                color: (done || active) ? '#FFFFFF' : '#9CA3AF',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 13, fontWeight: 700, transition: 'all 0.2s',
              }}>
                {done ? '✓' : idx}
              </div>
              <span style={{
                fontSize: 11, fontWeight: active ? 700 : 400,
                color: active ? '#0A0A0A' : '#9CA3AF',
              }}>{label}</span>
            </div>
            {i < steps.length - 1 && (
              <div style={{
                width: 60, height: 2, margin: '0 8px', marginBottom: 18,
                background: done ? '#0A0A0A' : '#E5E7EB', transition: 'background 0.3s',
              }} />
            )}
          </div>
        );
      })}
    </div>
  );
}

const inp = (extra = {}) => ({
  width: '100%', height: 46, padding: '0 14px',
  border: '1.5px solid #D1D5DB', borderRadius: 8,
  fontSize: 14, color: '#0A0A0A', outline: 'none',
  fontFamily: 'Inter, sans-serif', boxSizing: 'border-box',
  background: '#FFFFFF', ...extra,
});

const label = { fontSize: 13, fontWeight: 600, color: '#374151', marginBottom: 6, display: 'block' };
const errStyle = { fontSize: 12, color: '#EF4444', marginTop: 4 };

export default function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [step, setStep]               = useState(1);
  const [method, setMethod]           = useState('email');
  const [identifier, setIdentifier]   = useState('');
  const [otp, setOtp]                 = useState('');
  const [newPw, setNewPw]             = useState('');
  const [confirmPw, setConfirmPw]     = useState('');
  const [showPw, setShowPw]           = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading]         = useState(false);
  const [apiError, setApiError]       = useState('');
  const [errors, setErrors]           = useState({});
  const [resendTimer, setResendTimer] = useState(60);
  const [canResend, setCanResend]     = useState(false);

  useEffect(() => {
    if (step !== 2) return;
    setResendTimer(60);
    setCanResend(false);
    const t = setInterval(() => {
      setResendTimer(s => {
        if (s <= 1) { clearInterval(t); setCanResend(true); return 0; }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [step]);

  /* ── Step 1: send reset code ── */
  async function handleSendCode() {
    if (!identifier.trim()) { setErrors({ identifier: 'This field is required' }); return; }
    setErrors({});
    setLoading(true);
    setApiError('');
    try {
      const res = await fetch(`${API}/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: identifier.trim().toLowerCase(), method }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Failed to send reset code');
      setStep(2);
    } catch (err) {
      setApiError(err.message || 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  /* ── Step 2: submit new password + code ── */
  async function handleResetPassword() {
    const e = {};
    if (otp.length !== 6) e.otp = 'Enter the 6-digit code';
    if (newPw.length < 8) e.newPw = 'Password must be at least 8 characters';
    else if (!/\d/.test(newPw)) e.newPw = 'Must contain at least one number';
    if (confirmPw !== newPw) e.confirmPw = 'Passwords do not match';
    if (Object.keys(e).length) { setErrors(e); return; }
    setErrors({});
    setLoading(true);
    setApiError('');
    try {
      const res = await fetch(`${API}/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier:   identifier.trim().toLowerCase(),
          code:         otp,
          new_password: newPw,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Reset failed');
      setStep(3);
    } catch (err) {
      setApiError(err.message || 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    if (!canResend) return;
    setOtp('');
    setApiError('');
    try {
      await fetch(`${API}/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: identifier.trim().toLowerCase(), method }),
      });
      setStep(2);
    } catch {
      setApiError('Failed to resend. Please try again.');
    }
  }

  return (
    <div style={{
      minHeight: '100vh', background: '#FFFFFF',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: '32px 20px', fontFamily: 'Inter, sans-serif',
    }}>
      <div style={{ width: '100%', maxWidth: 480 }}>

        {/* Logo */}
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <div style={{
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
            width: 44, height: 44, borderRadius: 10,
            background: '#0A0A0A', color: '#FFFFFF',
            fontSize: 20, fontWeight: 800, marginBottom: 12,
          }}>N</div>
          <div style={{ fontSize: 13, color: '#6B7280' }}>NEXUS v1.0</div>
        </div>

        <Steps current={step} />

        {/* ── STEP 1: Identify ── */}
        {step === 1 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ textAlign: 'center', marginBottom: 8 }}>
              <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800, color: '#0A0A0A' }}>
                Reset Password
              </h1>
              <p style={{ margin: '6px 0 0', fontSize: 14, color: '#6B7280' }}>
                Enter your email or phone to receive a reset code.
              </p>
            </div>

            <div>
              <label style={label}>Contact Method</label>
              <div style={{ display: 'flex', gap: 0, border: '1.5px solid #D1D5DB', borderRadius: 8, overflow: 'hidden', marginBottom: 8 }}>
                {['email', 'sms'].map(m => (
                  <button key={m} onClick={() => { setMethod(m); setIdentifier(''); }}
                    style={{
                      flex: 1, height: 38, border: 'none', cursor: 'pointer',
                      background: method === m ? '#0A0A0A' : '#FFFFFF',
                      color: method === m ? '#FFFFFF' : '#6B7280',
                      fontWeight: 600, fontSize: 13, fontFamily: 'Inter, sans-serif',
                      transition: 'all 0.15s',
                    }}
                  >
                    {m === 'email' ? 'Email' : 'Phone Number'}
                  </button>
                ))}
              </div>
              <input
                style={inp(errors.identifier ? { borderColor: '#EF4444' } : {})}
                type={method === 'email' ? 'email' : 'tel'}
                placeholder={method === 'email' ? 'you@example.com' : '03001234567 or +923001234567'}
                value={identifier}
                onChange={e => setIdentifier(e.target.value)}
              />
              {errors.identifier && <div style={errStyle}>{errors.identifier}</div>}
            </div>

            {apiError && (
              <div style={{
                padding: '10px 14px', background: '#FEF2F2',
                border: '1px solid #FECACA', borderRadius: 8, fontSize: 13, color: '#DC2626',
              }}>{apiError}</div>
            )}

            <button
              onClick={handleSendCode}
              disabled={!identifier.trim() || loading}
              style={{
                width: '100%', height: 48,
                background: identifier.trim() && !loading ? '#0A0A0A' : '#D1D5DB',
                color: '#FFFFFF', border: 'none', borderRadius: 8,
                fontWeight: 700, fontSize: 15,
                cursor: identifier.trim() && !loading ? 'pointer' : 'not-allowed',
                fontFamily: 'Inter, sans-serif',
              }}
            >
              {loading ? 'Sending…' : 'Send Reset Code'}
            </button>

            <p style={{ textAlign: 'center', fontSize: 13, color: '#6B7280', margin: 0 }}>
              <span
                onClick={() => navigate('/login')}
                style={{ color: '#0A0A0A', fontWeight: 600, cursor: 'pointer', textDecoration: 'underline' }}
              >← Back to Login</span>
            </p>
          </div>
        )}

        {/* ── STEP 2: Code + New Password ── */}
        {step === 2 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ textAlign: 'center', marginBottom: 8 }}>
              <h2 style={{ margin: 0, fontSize: 22, fontWeight: 800, color: '#0A0A0A' }}>
                Enter code & new password
              </h2>
              <p style={{ margin: '8px 0 0', fontSize: 14, color: '#6B7280' }}>
                Code sent to <strong style={{ color: '#0A0A0A' }}>{identifier}</strong>
              </p>
            </div>

            <div>
              <label style={{ ...label, textAlign: 'center', display: 'block' }}>Verification Code</label>
              <OtpInput value={otp} onChange={setOtp} disabled={loading} />
              {errors.otp && <div style={{ ...errStyle, textAlign: 'center' }}>{errors.otp}</div>}
            </div>

            <div>
              <label style={label}>New Password</label>
              <div style={{ position: 'relative' }}>
                <input
                  style={inp({ paddingRight: 44, ...(errors.newPw ? { borderColor: '#EF4444' } : {}) })}
                  type={showPw ? 'text' : 'password'}
                  placeholder="Min. 8 characters with a number"
                  value={newPw}
                  onChange={e => setNewPw(e.target.value)}
                />
                <button type="button" onClick={() => setShowPw(s => !s)} style={{
                  position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)',
                  background: 'none', border: 'none', cursor: 'pointer',
                  color: '#9CA3AF', fontSize: 12, padding: 0,
                }}>{showPw ? 'Hide' : 'Show'}</button>
              </div>
              {errors.newPw && <div style={errStyle}>{errors.newPw}</div>}
            </div>

            <div>
              <label style={label}>Confirm New Password</label>
              <div style={{ position: 'relative' }}>
                <input
                  style={inp({ paddingRight: 44, ...(errors.confirmPw ? { borderColor: '#EF4444' } : {}) })}
                  type={showConfirm ? 'text' : 'password'}
                  placeholder="Re-enter new password"
                  value={confirmPw}
                  onChange={e => setConfirmPw(e.target.value)}
                />
                <button type="button" onClick={() => setShowConfirm(s => !s)} style={{
                  position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)',
                  background: 'none', border: 'none', cursor: 'pointer',
                  color: '#9CA3AF', fontSize: 12, padding: 0,
                }}>{showConfirm ? 'Hide' : 'Show'}</button>
              </div>
              {errors.confirmPw && <div style={errStyle}>{errors.confirmPw}</div>}
            </div>

            {apiError && (
              <div style={{
                padding: '10px 14px', background: '#FEF2F2',
                border: '1px solid #FECACA', borderRadius: 8, fontSize: 13, color: '#DC2626',
              }}>{apiError}</div>
            )}

            <button
              onClick={handleResetPassword}
              disabled={loading}
              style={{
                width: '100%', height: 48,
                background: !loading ? '#0A0A0A' : '#D1D5DB',
                color: '#FFFFFF', border: 'none', borderRadius: 8,
                fontWeight: 700, fontSize: 15,
                cursor: !loading ? 'pointer' : 'not-allowed',
                fontFamily: 'Inter, sans-serif',
              }}
            >
              {loading ? 'Resetting…' : 'Reset Password'}
            </button>

            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
              <button onClick={handleResend} disabled={!canResend} style={{
                background: 'none', border: 'none', cursor: canResend ? 'pointer' : 'default',
                color: canResend ? '#0A0A0A' : '#9CA3AF',
                fontSize: 13, fontWeight: 600, fontFamily: 'Inter, sans-serif',
                textDecoration: canResend ? 'underline' : 'none',
              }}>
                {canResend ? 'Resend Code' : `Resend in ${resendTimer}s`}
              </button>
              <button onClick={() => { setStep(1); setOtp(''); setApiError(''); }} style={{
                background: 'none', border: 'none', cursor: 'pointer',
                color: '#6B7280', fontSize: 13, fontFamily: 'Inter, sans-serif',
              }}>
                ← Change {method === 'email' ? 'email' : 'phone'}
              </button>
            </div>
          </div>
        )}

        {/* ── STEP 3: Success ── */}
        {step === 3 && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20, textAlign: 'center' }}>
            <div style={{
              width: 72, height: 72, borderRadius: '50%',
              background: '#F0FDF4', border: '2px solid #16A34A',
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 32,
            }}>✓</div>
            <div>
              <h2 style={{ margin: 0, fontSize: 24, fontWeight: 800, color: '#0A0A0A' }}>
                Password Reset Successfully
              </h2>
              <p style={{ margin: '8px 0 0', fontSize: 15, color: '#6B7280' }}>
                You can now sign in with your new password.
              </p>
            </div>
            <button
              onClick={() => navigate('/login')}
              style={{
                width: '100%', height: 48,
                background: '#0A0A0A', color: '#FFFFFF',
                border: 'none', borderRadius: 8,
                fontWeight: 700, fontSize: 15, cursor: 'pointer',
                fontFamily: 'Inter, sans-serif',
              }}
            >
              Sign In →
            </button>
          </div>
        )}

      </div>
    </div>
  );
}
