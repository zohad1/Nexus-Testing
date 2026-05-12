import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Shield, Lock, Smartphone, Mail,
  Check, AlertCircle, Eye, EyeOff, RefreshCw,
} from 'lucide-react';

const BACKEND = import.meta.env.VITE_API_URL || 'http://localhost:8000';

const PASSWORD_RULES = [
  { key: 'minLength',  label: 'At least 8 characters',         test: p => p.length >= 8 },
  { key: 'hasUpper',   label: 'One uppercase letter (A–Z)',    test: p => /[A-Z]/.test(p) },
  { key: 'hasLower',   label: 'One lowercase letter (a–z)',    test: p => /[a-z]/.test(p) },
  { key: 'hasNumber',  label: 'One number (0–9)',              test: p => /[0-9]/.test(p) },
  { key: 'hasSpecial', label: 'One special character (!@#$…)', test: p => /[!@#$%^&*(),.?":{}|<>]/.test(p) },
];

const section = {
  background: '#FFFFFF',
  border: '1px solid rgba(0,0,0,0.08)',
  borderRadius: 10,
  padding: 28,
  marginBottom: 20,
};

const sectionHead = {
  fontSize: 12,
  fontWeight: 700,
  color: '#9CA3AF',
  textTransform: 'uppercase',
  letterSpacing: '0.10em',
  fontFamily: "'JetBrains Mono', monospace",
  marginBottom: 20,
  paddingBottom: 12,
  borderBottom: '1px solid rgba(0,0,0,0.06)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
};

const inputStyle = {
  width: '100%',
  padding: '10px 14px',
  border: '1px solid rgba(0,0,0,0.12)',
  borderRadius: 8,
  fontSize: 14,
  color: '#0A0A0A',
  outline: 'none',
  boxSizing: 'border-box',
  background: '#FFFFFF',
  fontFamily: 'inherit',
};

const btnPrimary = {
  padding: '10px 22px',
  background: '#0A0A0A',
  color: '#FFFFFF',
  border: 'none',
  borderRadius: 8,
  fontSize: 14,
  fontWeight: 700,
  cursor: 'pointer',
  display: 'flex',
  alignItems: 'center',
  gap: 8,
};

const btnSecondary = {
  padding: '10px 18px',
  background: '#FFFFFF',
  color: '#4B5563',
  border: '1px solid rgba(0,0,0,0.12)',
  borderRadius: 8,
  fontSize: 13,
  fontWeight: 600,
  cursor: 'pointer',
  display: 'flex',
  alignItems: 'center',
  gap: 6,
};

function Alert({ type, children }) {
  const styles = {
    success: { bg: 'rgba(22,163,74,0.08)',  border: 'rgba(22,163,74,0.2)',  color: '#16A34A' },
    error:   { bg: 'rgba(220,38,38,0.06)', border: 'rgba(220,38,38,0.2)', color: '#DC2626' },
  };
  const s = styles[type];
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 8,
      background: s.bg, border: `1px solid ${s.border}`,
      borderRadius: 8, padding: '10px 14px',
      fontSize: 13, color: s.color, fontWeight: 600,
      marginBottom: 16,
    }}>
      {type === 'success' ? <Check size={14} /> : <AlertCircle size={14} />}
      {children}
    </div>
  );
}

export default function SecurityPage() {
  const navigate = useNavigate();
  const token    = () => sessionStorage.getItem('nexus_token');

  // Security status
  const [status,        setStatus]        = useState(null);
  const [loadingStatus, setLoadingStatus] = useState(true);

  // Password change
  const [pwStep,      setPwStep]      = useState(1);
  const [otpCode,     setOtpCode]     = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPw,   setConfirmPw]   = useState('');
  const [showNew,     setShowNew]     = useState(false);
  const [showConf,    setShowConf]    = useState(false);
  const [pwLoading,   setPwLoading]   = useState(false);
  const [pwSuccess,   setPwSuccess]   = useState('');
  const [pwError,     setPwError]     = useState('');

  // 2FA
  const [twoFaStep,    setTwoFaStep]    = useState('idle');
  const [qrCode,       setQrCode]       = useState('');
  const [totpSecret,   setTotpSecret]   = useState('');
  const [totpCode,     setTotpCode]     = useState('');
  const [showSecret,   setShowSecret]   = useState(false);
  const [twoFaLoading, setTwoFaLoading] = useState(false);
  const [twoFaError,   setTwoFaError]   = useState('');
  const [twoFaSuccess, setTwoFaSuccess] = useState('');

  useEffect(() => { fetchStatus(); }, []);

  async function fetchStatus() {
    setLoadingStatus(true);
    try {
      const res = await fetch(`${BACKEND}/security/status`, {
        headers: { Authorization: `Bearer ${token()}` },
      });
      if (res.ok) setStatus(await res.json());
    } catch {}
    finally { setLoadingStatus(false); }
  }

  // ── Password handlers ──────────────────────────────────────

  async function requestOTP() {
    setPwLoading(true);
    setPwError('');
    try {
      const res  = await fetch(`${BACKEND}/security/password/request-otp`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token()}` },
      });
      const data = await res.json();
      if (res.ok) {
        setPwStep(2);
        setPwSuccess(data.message);
        setTimeout(() => setPwSuccess(''), 5000);
      } else {
        setPwError(data.detail || 'Failed to send verification code');
      }
    } catch {
      setPwError('Connection error. Check backend is running.');
    } finally {
      setPwLoading(false);
    }
  }

  async function changePassword() {
    if (otpCode.length < 6) { setPwError('Enter the 6-digit code from your email'); return; }
    if (!allRulesPassed)    { setPwError('Password does not meet all requirements'); return; }
    if (newPassword !== confirmPw) { setPwError('Passwords do not match'); return; }

    setPwLoading(true);
    setPwError('');
    try {
      const res  = await fetch(`${BACKEND}/security/password/change`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token()}` },
        body: JSON.stringify({ otp_code: otpCode, new_password: newPassword, confirm_password: confirmPw }),
      });
      const data = await res.json();
      if (res.ok) {
        setPwSuccess('Password changed successfully!');
        setPwStep(1);
        setOtpCode(''); setNewPassword(''); setConfirmPw('');
        fetchStatus();
      } else {
        setPwError(data.detail || 'Password change failed');
      }
    } catch {
      setPwError('Connection error');
    } finally {
      setPwLoading(false);
    }
  }

  function resetPwFlow() {
    setPwStep(1); setOtpCode(''); setNewPassword('');
    setConfirmPw(''); setPwError(''); setPwSuccess('');
  }

  const allRulesPassed = PASSWORD_RULES.every(r => r.test(newPassword));
  const pwsMatch       = confirmPw.length > 0 && newPassword === confirmPw;
  const pwsMismatch    = confirmPw.length > 0 && newPassword !== confirmPw;

  // ── 2FA handlers ──────────────────────────────────────────

  async function setup2FA() {
    setTwoFaLoading(true);
    setTwoFaError('');
    try {
      const res  = await fetch(`${BACKEND}/security/2fa/setup`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token()}` },
      });
      const data = await res.json();
      if (res.ok) {
        setQrCode(data.qr_code);
        setTotpSecret(data.secret);
        setTwoFaStep('setup');
      } else {
        setTwoFaError(data.detail || 'Setup failed');
      }
    } catch {
      setTwoFaError('Connection error');
    } finally {
      setTwoFaLoading(false);
    }
  }

  async function verifyAndEnable() {
    if (totpCode.length !== 6) { setTwoFaError('Enter the 6-digit code from your authenticator app'); return; }
    setTwoFaLoading(true);
    setTwoFaError('');
    try {
      const res  = await fetch(`${BACKEND}/security/2fa/verify-and-enable`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token()}` },
        body: JSON.stringify({ code: totpCode }),
      });
      const data = await res.json();
      if (res.ok) {
        setTwoFaSuccess('Two-factor authentication is now active.');
        setTwoFaStep('idle');
        setTotpCode('');
        fetchStatus();
        setTimeout(() => setTwoFaSuccess(''), 4000);
      } else {
        setTwoFaError(data.detail || 'Invalid code');
      }
    } catch {
      setTwoFaError('Connection error');
    } finally {
      setTwoFaLoading(false);
    }
  }

  async function disable2FA() {
    if (totpCode.length !== 6) { setTwoFaError('Enter your current authenticator code to disable 2FA'); return; }
    setTwoFaLoading(true);
    setTwoFaError('');
    try {
      const res  = await fetch(`${BACKEND}/security/2fa/disable`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token()}` },
        body: JSON.stringify({ code: totpCode }),
      });
      const data = await res.json();
      if (res.ok) {
        setTwoFaStep('idle');
        setTotpCode('');
        setTwoFaSuccess('2FA has been disabled.');
        fetchStatus();
        setTimeout(() => setTwoFaSuccess(''), 4000);
      } else {
        setTwoFaError(data.detail || 'Invalid code');
      }
    } catch {
      setTwoFaError('Connection error');
    } finally {
      setTwoFaLoading(false);
    }
  }

  const isGoogle = status?.is_google_account;

  return (
    <div style={{ maxWidth: 620 }}>

      {/* Header */}
      <div style={{ marginBottom: 28 }}>
        <h1 style={{ fontSize: 22, fontWeight: 800, color: '#0A0A0A', margin: '0 0 4px', fontFamily: "'Syne', sans-serif" }}>
          Security
        </h1>
        <p style={{ fontSize: 14, color: '#4B5563', margin: 0 }}>
          Manage your password and two-factor authentication
        </p>
      </div>

      {/* Security overview card */}
      {!loadingStatus && status && (
        <div style={{
          background: '#0A0A0A', borderRadius: 10, padding: '20px 24px',
          display: 'flex', alignItems: 'center', gap: 18, marginBottom: 20,
        }}>
          <div style={{
            width: 52, height: 52, borderRadius: '50%', flexShrink: 0,
            background: status.two_fa_enabled ? 'rgba(22,163,74,0.2)' : 'rgba(220,38,38,0.2)',
            border: `2px solid ${status.two_fa_enabled ? '#16A34A' : '#DC2626'}`,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <Shield size={22} color={status.two_fa_enabled ? '#16A34A' : '#DC2626'} />
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 15, fontWeight: 800, color: '#FFFFFF', marginBottom: 2 }}>
              {status.two_fa_enabled ? 'Your account is well protected' : 'Improve your account security'}
            </div>
            <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.45)' }}>
              {status.two_fa_enabled
                ? '2FA active · Email verified · Account secured'
                : 'Enable 2FA to add an extra layer of protection'}
            </div>
          </div>
          <div style={{
            background: status.two_fa_enabled ? 'rgba(22,163,74,0.2)' : 'rgba(220,38,38,0.2)',
            color: status.two_fa_enabled ? '#16A34A' : '#DC2626',
            borderRadius: 20, padding: '4px 14px',
            fontSize: 11, fontWeight: 800,
            fontFamily: "'JetBrains Mono', monospace",
            whiteSpace: 'nowrap',
          }}>
            {status.two_fa_enabled ? 'HIGH SECURITY' : 'MEDIUM SECURITY'}
          </div>
        </div>
      )}

      {/* ── Password Change ──────────────────────────────── */}
      <div style={section}>
        <div style={sectionHead}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Lock size={13} color="#9CA3AF" /> Change Password
          </div>
          {status?.last_password_change && (
            <span style={{ fontSize: 11, fontWeight: 400, color: '#9CA3AF' }}>
              Last changed: {new Date(status.last_password_change).toLocaleDateString()}
            </span>
          )}
        </div>

        {isGoogle ? (
          <div style={{
            background: '#F8F9FA', borderRadius: 8, padding: '16px 20px',
            display: 'flex', alignItems: 'center', gap: 14,
          }}>
            <div style={{ fontSize: 28 }}>🔵</div>
            <div>
              <div style={{ fontSize: 14, fontWeight: 700, color: '#0A0A0A', marginBottom: 2 }}>Google Account</div>
              <div style={{ fontSize: 13, color: '#4B5563' }}>
                Your account uses Google Sign-In. Password is managed by Google.
              </div>
            </div>
          </div>
        ) : (
          <>
            {pwSuccess && <Alert type="success">{pwSuccess}</Alert>}
            {pwError   && <Alert type="error">{pwError}</Alert>}

            {pwStep === 1 && (
              <div>
                <div style={{
                  background: '#F8F9FA', borderRadius: 8, padding: '16px 20px',
                  marginBottom: 20, fontSize: 13, color: '#4B5563', lineHeight: 1.7,
                }}>
                  <div style={{ fontWeight: 700, color: '#0A0A0A', marginBottom: 6 }}>How it works:</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    {['Click Send Verification Code below', 'Check your email for a 6-digit code', 'Enter the code together with your new password'].map((step, i) => (
                      <div key={i} style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                        <div style={{
                          width: 18, height: 18, borderRadius: '50%', background: '#0A0A0A',
                          color: '#FFF', fontSize: 10, fontWeight: 800, flexShrink: 0,
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                        }}>{i + 1}</div>
                        <span>{step}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <button onClick={requestOTP} disabled={pwLoading} style={{ ...btnPrimary, opacity: pwLoading ? 0.6 : 1, cursor: pwLoading ? 'not-allowed' : 'pointer' }}>
                  <Mail size={15} /> {pwLoading ? 'Sending…' : 'Send Verification Code'}
                </button>
              </div>
            )}

            {pwStep === 2 && (
              <div>
                {/* OTP input */}
                <div style={{ marginBottom: 20 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <label style={{ fontSize: 12, fontWeight: 700, color: '#374151' }}>Verification Code *</label>
                    <button onClick={resetPwFlow} style={{ background: 'none', border: 'none', color: '#2563EB', fontSize: 11, cursor: 'pointer', fontWeight: 600 }}>
                      ← Start over
                    </button>
                  </div>
                  <input
                    type="text"
                    value={otpCode}
                    onChange={e => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="Enter 6-digit code from email"
                    maxLength={6}
                    autoComplete="one-time-code"
                    style={{ ...inputStyle, fontSize: 22, fontFamily: "'JetBrains Mono', monospace", letterSpacing: 10, textAlign: 'center' }}
                  />
                  <div style={{ fontSize: 11, color: '#9CA3AF', marginTop: 5 }}>Code sent to your email · Valid for 10 minutes</div>
                </div>

                {/* New password */}
                <div style={{ marginBottom: 14 }}>
                  <label style={{ fontSize: 12, fontWeight: 700, color: '#374151', display: 'block', marginBottom: 6 }}>New Password *</label>
                  <div style={{ position: 'relative' }}>
                    <input
                      type={showNew ? 'text' : 'password'}
                      value={newPassword}
                      onChange={e => setNewPassword(e.target.value)}
                      placeholder="Enter new password"
                      autoComplete="new-password"
                      style={{ ...inputStyle, paddingRight: 44 }}
                    />
                    <button type="button" onClick={() => setShowNew(v => !v)} style={{
                      position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)',
                      background: 'none', border: 'none', cursor: 'pointer', color: '#9CA3AF', display: 'flex',
                    }}>
                      {showNew ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                  {newPassword.length > 0 && (
                    <div style={{ background: '#F8F9FA', borderRadius: 8, padding: '10px 14px', marginTop: 8 }}>
                      {PASSWORD_RULES.map(rule => (
                        <div key={rule.key} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 5 }}>
                          <div style={{
                            width: 16, height: 16, borderRadius: '50%', flexShrink: 0,
                            background: rule.test(newPassword) ? '#16A34A' : 'rgba(0,0,0,0.08)',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            transition: 'background 0.2s',
                          }}>
                            {rule.test(newPassword) && <Check size={9} color="#FFF" strokeWidth={3} />}
                          </div>
                          <span style={{ fontSize: 12, color: rule.test(newPassword) ? '#16A34A' : '#6B7280' }}>{rule.label}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Confirm password */}
                <div style={{ marginBottom: 20 }}>
                  <label style={{ fontSize: 12, fontWeight: 700, color: '#374151', display: 'block', marginBottom: 6 }}>Confirm New Password *</label>
                  <div style={{ position: 'relative' }}>
                    <input
                      type={showConf ? 'text' : 'password'}
                      value={confirmPw}
                      onChange={e => setConfirmPw(e.target.value)}
                      placeholder="Re-enter new password"
                      autoComplete="new-password"
                      style={{ ...inputStyle, paddingRight: 44, borderColor: pwsMismatch ? '#DC2626' : pwsMatch ? '#16A34A' : 'rgba(0,0,0,0.12)' }}
                    />
                    <button type="button" onClick={() => setShowConf(v => !v)} style={{
                      position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)',
                      background: 'none', border: 'none', cursor: 'pointer', color: '#9CA3AF', display: 'flex',
                    }}>
                      {showConf ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                  {pwsMismatch && <div style={{ fontSize: 12, color: '#DC2626', marginTop: 5 }}>✗ Passwords do not match</div>}
                  {pwsMatch    && <div style={{ fontSize: 12, color: '#16A34A', marginTop: 5 }}>✓ Passwords match</div>}
                </div>

                <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                  <button
                    onClick={changePassword}
                    disabled={pwLoading || !allRulesPassed || !pwsMatch || otpCode.length < 6}
                    style={{
                      ...btnPrimary,
                      opacity: (pwLoading || !allRulesPassed || !pwsMatch || otpCode.length < 6) ? 0.5 : 1,
                      cursor:  (pwLoading || !allRulesPassed || !pwsMatch || otpCode.length < 6) ? 'not-allowed' : 'pointer',
                    }}
                  >
                    {pwLoading ? 'Changing…' : 'Change Password'}
                  </button>
                  <button onClick={requestOTP} disabled={pwLoading} style={btnSecondary}>
                    <RefreshCw size={13} /> Resend Code
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* ── Two-Factor Authentication ───────────────────── */}
      <div style={section}>
        <div style={sectionHead}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Smartphone size={13} color="#9CA3AF" /> Two-Factor Authentication
          </div>
          {!loadingStatus && (
            <div style={{
              background: status?.two_fa_enabled ? 'rgba(22,163,74,0.1)' : 'rgba(0,0,0,0.06)',
              color: status?.two_fa_enabled ? '#16A34A' : '#4B5563',
              borderRadius: 20, padding: '2px 10px',
              fontSize: 10, fontWeight: 800,
              fontFamily: "'JetBrains Mono', monospace",
            }}>
              {status?.two_fa_enabled ? '● ENABLED' : '○ DISABLED'}
            </div>
          )}
        </div>

        {twoFaSuccess && <Alert type="success">{twoFaSuccess}</Alert>}
        {twoFaError   && <Alert type="error">{twoFaError}</Alert>}

        {/* Idle state */}
        {twoFaStep === 'idle' && (
          <div>
            <p style={{ fontSize: 14, color: '#4B5563', lineHeight: 1.7, marginBottom: 20 }}>
              {status?.two_fa_enabled
                ? 'Two-factor authentication is active. Your account requires a code from your authenticator app when signing in.'
                : 'Add an extra layer of security. After entering your password you will also need a code from your authenticator app.'}
            </p>

            {!status?.two_fa_enabled ? (
              <>
                <div style={{ background: '#F8F9FA', borderRadius: 8, padding: '16px 20px', marginBottom: 20 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: '#0A0A0A', marginBottom: 10 }}>How to set up:</div>
                  {[
                    'Download Google Authenticator or Authy on your phone',
                    'Click Enable 2FA and scan the QR code shown',
                    'Enter the 6-digit code from the app to confirm',
                    '2FA is now active on your account',
                  ].map((step, i) => (
                    <div key={i} style={{ display: 'flex', gap: 10, marginBottom: i < 3 ? 8 : 0, alignItems: 'flex-start' }}>
                      <div style={{
                        width: 20, height: 20, borderRadius: '50%', background: '#0A0A0A',
                        color: '#FFF', fontSize: 10, fontWeight: 800, flexShrink: 0, marginTop: 1,
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                      }}>{i + 1}</div>
                      <span style={{ fontSize: 13, color: '#4B5563' }}>{step}</span>
                    </div>
                  ))}
                </div>
                <button onClick={setup2FA} disabled={twoFaLoading} style={{ ...btnPrimary, opacity: twoFaLoading ? 0.6 : 1, cursor: twoFaLoading ? 'not-allowed' : 'pointer' }}>
                  <Smartphone size={15} /> {twoFaLoading ? 'Setting up…' : 'Enable 2FA'}
                </button>
              </>
            ) : (
              <button
                onClick={() => { setTwoFaStep('disable_confirm'); setTotpCode(''); setTwoFaError(''); }}
                style={{ ...btnSecondary, color: '#DC2626', border: '1px solid rgba(220,38,38,0.2)' }}
              >
                Disable 2FA
              </button>
            )}
          </div>
        )}

        {/* Setup — QR code scan */}
        {twoFaStep === 'setup' && (
          <div>
            <div style={{ fontSize: 14, fontWeight: 700, color: '#0A0A0A', marginBottom: 16 }}>
              Scan with your authenticator app
            </div>
            <div style={{ display: 'flex', gap: 24, marginBottom: 20, alignItems: 'flex-start', flexWrap: 'wrap' }}>
              {qrCode ? (
                <div style={{ border: '3px solid #0A0A0A', borderRadius: 10, padding: 8, flexShrink: 0 }}>
                  <img src={qrCode} alt="2FA QR Code" style={{ width: 160, height: 160, display: 'block' }} />
                </div>
              ) : (
                <div style={{
                  width: 160, height: 160, background: '#F1F3F5', borderRadius: 10, flexShrink: 0,
                  display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#9CA3AF', fontSize: 12,
                }}>
                  QR unavailable
                </div>
              )}
              <div style={{ flex: 1, minWidth: 200 }}>
                <p style={{ fontSize: 13, color: '#4B5563', lineHeight: 1.6, marginBottom: 14 }}>
                  Open <strong>Google Authenticator</strong> or <strong>Authy</strong>, tap the + button, then scan this QR code.
                </p>
                <div style={{ fontSize: 11, fontWeight: 700, color: '#9CA3AF', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                  Or enter manually:
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <code style={{
                    background: '#F8F9FA', borderRadius: 6, padding: '6px 10px',
                    fontSize: 11, fontFamily: "'JetBrains Mono', monospace",
                    color: '#0A0A0A', letterSpacing: 2, flex: 1, wordBreak: 'break-all',
                  }}>
                    {showSecret ? totpSecret : '•'.repeat(totpSecret.length)}
                  </code>
                  <button onClick={() => setShowSecret(v => !v)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#9CA3AF', display: 'flex' }}>
                    {showSecret ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                  <button onClick={() => navigator.clipboard.writeText(totpSecret)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 11, color: '#2563EB', fontWeight: 600 }}>
                    Copy
                  </button>
                </div>
              </div>
            </div>

            <div style={{ marginBottom: 16 }}>
              <label style={{ fontSize: 12, fontWeight: 700, color: '#374151', display: 'block', marginBottom: 8 }}>
                Enter the 6-digit code from your app to confirm:
              </label>
              <input
                type="text"
                value={totpCode}
                onChange={e => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
                maxLength={6}
                style={{ ...inputStyle, fontSize: 24, fontFamily: "'JetBrains Mono', monospace", letterSpacing: 10, textAlign: 'center', maxWidth: 200 }}
              />
            </div>

            <div style={{ display: 'flex', gap: 12 }}>
              <button
                onClick={verifyAndEnable}
                disabled={twoFaLoading || totpCode.length !== 6}
                style={{ ...btnPrimary, opacity: (twoFaLoading || totpCode.length !== 6) ? 0.5 : 1, cursor: (twoFaLoading || totpCode.length !== 6) ? 'not-allowed' : 'pointer' }}
              >
                {twoFaLoading ? 'Verifying…' : 'Activate 2FA'}
              </button>
              <button onClick={() => { setTwoFaStep('idle'); setTotpCode(''); setTwoFaError(''); }} style={btnSecondary}>
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Disable confirm */}
        {twoFaStep === 'disable_confirm' && (
          <div>
            <div style={{
              background: 'rgba(220,38,38,0.06)', border: '1px solid rgba(220,38,38,0.15)',
              borderRadius: 8, padding: '14px 18px', marginBottom: 20,
              fontSize: 13, color: '#DC2626', lineHeight: 1.6,
            }}>
              <strong>This will remove 2FA protection from your account.</strong>
              <br />Enter your current authenticator code to confirm.
            </div>

            <div style={{ marginBottom: 16 }}>
              <label style={{ fontSize: 12, fontWeight: 700, color: '#374151', display: 'block', marginBottom: 8 }}>
                Current authenticator code:
              </label>
              <input
                type="text"
                value={totpCode}
                onChange={e => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
                maxLength={6}
                style={{ ...inputStyle, fontSize: 24, fontFamily: "'JetBrains Mono', monospace", letterSpacing: 10, textAlign: 'center', maxWidth: 200 }}
              />
            </div>

            <div style={{ display: 'flex', gap: 12 }}>
              <button
                onClick={disable2FA}
                disabled={twoFaLoading || totpCode.length !== 6}
                style={{
                  ...btnPrimary, background: '#DC2626',
                  opacity: (twoFaLoading || totpCode.length !== 6) ? 0.5 : 1,
                  cursor: (twoFaLoading || totpCode.length !== 6) ? 'not-allowed' : 'pointer',
                }}
              >
                {twoFaLoading ? 'Disabling…' : 'Confirm Disable 2FA'}
              </button>
              <button onClick={() => { setTwoFaStep('idle'); setTotpCode(''); setTwoFaError(''); }} style={btnSecondary}>
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ── Security info ────────────────────────────────── */}
      <div style={section}>
        <div style={sectionHead}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Shield size={13} color="#9CA3AF" /> Account Information
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
          {[
            { label: 'Sign-in Method', value: status?.is_google_account ? 'Google OAuth' : 'Email & Password' },
            { label: 'Email Verified',  value: status?.email_verified ? 'Yes' : 'No', color: status?.email_verified ? '#16A34A' : '#DC2626' },
            { label: 'Account Age',     value: status ? `${status.account_age_days} days` : '—' },
            { label: '2FA Status',      value: status?.two_fa_enabled ? 'Active' : 'Not enabled', color: status?.two_fa_enabled ? '#16A34A' : '#9CA3AF' },
          ].map(item => (
            <div key={item.label} style={{ background: '#F8F9FA', borderRadius: 8, padding: '14px 16px' }}>
              <div style={{ fontSize: 11, color: '#9CA3AF', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 4 }}>
                {item.label}
              </div>
              <div style={{ fontSize: 14, fontWeight: 700, color: item.color || '#0A0A0A' }}>
                {item.value || '—'}
              </div>
            </div>
          ))}
        </div>
      </div>

    </div>
  );
}
