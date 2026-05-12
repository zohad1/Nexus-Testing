import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Camera, Check, AlertCircle,
  Eye, EyeOff, ArrowLeft, Shield,
} from 'lucide-react';
import { getToken } from '../lib/api';

const API = 'http://localhost:8000';

const TIMEZONES = [
  { value: 'UTC', label: 'UTC (UTC+0)'    },
  { value: 'PKT', label: 'PKT (UTC+5)'    },
  { value: 'IST', label: 'IST (UTC+5:30)' },
  { value: 'EST', label: 'EST (UTC-5)'    },
  { value: 'PST', label: 'PST (UTC-8)'    },
  { value: 'GMT', label: 'GMT (UTC+0)'    },
  { value: 'CET', label: 'CET (UTC+1)'    },
  { value: 'GST', label: 'GST (UTC+4)'    },
  { value: 'MSK', label: 'MSK (UTC+3)'    },
  { value: 'JST', label: 'JST (UTC+9)'    },
];

const PASSWORD_RULES = [
  { key: 'len',   label: 'At least 8 characters',  test: p => p.length >= 8          },
  { key: 'upper', label: 'One uppercase letter',    test: p => /[A-Z]/.test(p)        },
  { key: 'lower', label: 'One lowercase letter',    test: p => /[a-z]/.test(p)        },
  { key: 'num',   label: 'One number',              test: p => /[0-9]/.test(p)        },
  { key: 'spec',  label: 'One special character',   test: p => /[!@#$%^&*]/.test(p)  },
];

export default function AdminProfilePage() {
  const navigate = useNavigate();
  const fileRef  = useRef(null);

  const [user,    setUser]    = useState(null);
  const [loading, setLoading] = useState(true);

  const [form, setForm] = useState({
    full_name:    '',
    display_name: '',
    phone_number: '',
    job_title:    '',
    company:      '',
    bio:          '',
    location:     '',
    timezone:     'PKT',
  });

  const [avatarPreview, setAvatarPreview] = useState('');
  const [avatarB64,     setAvatarB64]     = useState('');
  const [avatarError,   setAvatarError]   = useState('');

  const [saving,    setSaving]    = useState(false);
  const [saved,     setSaved]     = useState(false);
  const [saveError, setSaveError] = useState('');

  const [pwStep,    setPwStep]    = useState(1);
  const [otpCode,   setOtpCode]   = useState('');
  const [newPw,     setNewPw]     = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [showPw,    setShowPw]    = useState(false);
  const [pwLoading, setPwLoading] = useState(false);
  const [pwSuccess, setPwSuccess] = useState('');
  const [pwError,   setPwError]   = useState('');

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch(`${API}/auth/me`, {
          headers: { Authorization: `Bearer ${getToken()}` },
        });
        if (res.ok) {
          const data = await res.json();
          setUser(data);
          setForm({
            full_name:    data.full_name    || '',
            display_name: data.display_name || '',
            phone_number: data.phone        || '',
            job_title:    data.job_title    || '',
            company:      data.company      || '',
            bio:          data.bio          || '',
            location:     data.location     || '',
            timezone:     data.timezone     || 'PKT',
          });
          if (data.avatar_url) setAvatarPreview(data.avatar_url);
        }
      } catch {}
      finally { setLoading(false); }
    };
    load();
  }, []);

  const handleAvatarChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarError('');
    if (!file.type.startsWith('image/')) {
      setAvatarError('Please select a JPG, PNG, or GIF');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setAvatarError('Image must be under 2MB');
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      setAvatarPreview(ev.target.result);
      setAvatarB64(ev.target.result);
    };
    reader.readAsDataURL(file);
  };

  const getInitials = (name) => {
    if (!name) return 'AD';
    return name.split(' ').map(w => w[0]).filter(Boolean).join('').toUpperCase().slice(0, 2);
  };

  const handleSave = async () => {
    if (!form.full_name.trim()) {
      setSaveError('Full name is required');
      return;
    }
    setSaving(true);
    setSaveError('');
    setSaved(false);
    try {
      const payload = {
        full_name:    form.full_name    || undefined,
        display_name: form.display_name || undefined,
        job_title:    form.job_title    || undefined,
        company:      form.company      || undefined,
        bio:          form.bio          || undefined,
        location:     form.location     || undefined,
        timezone:     form.timezone     || undefined,
      };
      if (avatarB64) payload.avatar_url = avatarB64;

      const res = await fetch(`${API}/users/update-profile`, {
        method:  'PATCH',
        headers: {
          'Content-Type':  'application/json',
          'Authorization': `Bearer ${getToken()}`,
        },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        setSaved(true);
        setAvatarB64('');
        // Update stored admin user name so avatar/name refreshes in topbar
        const stored = localStorage.getItem('nexus_admin_user');
        if (stored) {
          try {
            const u = JSON.parse(stored);
            u.full_name = form.full_name;
            if (avatarPreview) u.avatar_url = avatarPreview;
            localStorage.setItem('nexus_admin_user', JSON.stringify(u));
          } catch {}
        }
        setTimeout(() => setSaved(false), 3000);
      } else {
        const err = await res.json().catch(() => ({}));
        setSaveError(err.detail || 'Save failed');
      }
    } catch {
      setSaveError('Connection error');
    } finally {
      setSaving(false);
    }
  };

  const requestOTP = async () => {
    setPwLoading(true);
    setPwError('');
    try {
      const res = await fetch(`${API}/security/password/request-otp`, {
        method:  'POST',
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setPwStep(2);
        setPwSuccess(data.message || 'Verification code sent to your email');
        setTimeout(() => setPwSuccess(''), 5000);
      } else {
        setPwError(data.detail || 'Failed to send code');
      }
    } catch {
      setPwError('Connection error');
    } finally {
      setPwLoading(false);
    }
  };

  const changePassword = async () => {
    if (newPw !== confirmPw) { setPwError('Passwords do not match'); return; }
    if (!allRulesPassed)     { setPwError('Password does not meet all requirements'); return; }
    setPwLoading(true);
    setPwError('');
    try {
      const res = await fetch(`${API}/security/password/change`, {
        method:  'POST',
        headers: {
          'Content-Type':  'application/json',
          'Authorization': `Bearer ${getToken()}`,
        },
        body: JSON.stringify({
          otp_code:         otpCode,
          new_password:     newPw,
          confirm_password: confirmPw,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setPwSuccess('Password changed successfully');
        setPwStep(1);
        setOtpCode('');
        setNewPw('');
        setConfirmPw('');
      } else {
        setPwError(data.detail || 'Change failed');
      }
    } catch {
      setPwError('Connection error');
    } finally {
      setPwLoading(false);
    }
  };

  const allRulesPassed = PASSWORD_RULES.every(r => r.test(newPw));
  const pwsMatch       = confirmPw.length > 0 && newPw === confirmPw;
  const pwsMismatch    = confirmPw.length > 0 && newPw !== confirmPw;

  // ── shared styles ────────────────────────────────────────────────────────
  const S = {
    section: {
      background:   'var(--card-bg, #fff)',
      border:       '1px solid var(--border-color, #e5e7eb)',
      borderRadius: 10,
      padding:      28,
      marginBottom: 20,
    },
    sectionTitle: {
      fontSize:      12,
      fontWeight:    700,
      color:         'var(--text-muted, #6b7280)',
      textTransform: 'uppercase',
      letterSpacing: '0.10em',
      fontFamily:    'var(--font-mono, monospace)',
      marginBottom:  20,
      paddingBottom: 12,
      borderBottom:  '1px solid var(--border-color, #e5e7eb)',
    },
    input: {
      width:        '100%',
      padding:      '10px 14px',
      border:       '1px solid var(--border-color, #e5e7eb)',
      borderRadius: 8,
      fontSize:     13,
      color:        'var(--text-primary, #111)',
      background:   'var(--input-bg, #f9fafb)',
      outline:      'none',
      boxSizing:    'border-box',
      fontFamily:   'inherit',
    },
    label: {
      fontSize:     12,
      fontWeight:   700,
      color:        'var(--text-primary, #111)',
      display:      'block',
      marginBottom: 6,
    },
    row: {
      display:             'grid',
      gridTemplateColumns: '1fr 1fr',
      gap:                 16,
      marginBottom:        16,
    },
  };

  if (loading) {
    return (
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        minHeight: '60vh', color: 'var(--text-muted)', fontSize: 14,
      }}>
        Loading profile...
      </div>
    );
  }

  return (
    <div style={{ padding: '24px 24px 0', maxWidth: 700, margin: '0 auto' }}>

      {/* ── Header ─────────────────────────────────────────────────────── */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 24 }}>
        <button
          onClick={() => navigate(-1)}
          style={{
            display: 'flex', alignItems: 'center', gap: 6,
            background: 'none', border: '1px solid var(--border-color, #e5e7eb)',
            borderRadius: 8, padding: '7px 12px', fontSize: 13,
            color: 'var(--text-secondary)', cursor: 'pointer',
          }}
        >
          <ArrowLeft size={14} /> Back
        </button>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 2px' }}>
            Admin Profile
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: 0 }}>
            Manage your administrator account details
          </p>
        </div>
      </div>

      {/* Admin badge */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 10,
        background: 'rgba(220,38,38,0.06)', border: '1px solid rgba(220,38,38,0.15)',
        borderRadius: 8, padding: '10px 16px', marginBottom: 20,
        fontSize: 13, color: '#DC2626', fontWeight: 600,
      }}>
        <Shield size={14} />
        You have administrator access to NEXUS. Changes to your profile are reflected across the admin panel.
      </div>

      {/* Save feedback */}
      {saved && (
        <div style={{
          display: 'flex', alignItems: 'center', gap: 8,
          background: 'rgba(22,163,74,0.08)', border: '1px solid rgba(22,163,74,0.2)',
          borderRadius: 8, padding: '11px 16px', marginBottom: 16,
          fontSize: 13, color: '#16A34A', fontWeight: 600,
        }}>
          <Check size={14} /> Profile saved successfully
        </div>
      )}
      {saveError && (
        <div style={{
          display: 'flex', alignItems: 'center', gap: 8,
          background: 'rgba(220,38,38,0.06)', border: '1px solid rgba(220,38,38,0.2)',
          borderRadius: 8, padding: '11px 16px', marginBottom: 16,
          fontSize: 13, color: '#DC2626',
        }}>
          <AlertCircle size={14} /> {saveError}
        </div>
      )}

      {/* ── Avatar ──────────────────────────────────────────────────────── */}
      <div style={S.section}>
        <div style={S.sectionTitle}>Profile Photo</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
          <div style={{ position: 'relative', flexShrink: 0 }}>
            {avatarPreview ? (
              <img src={avatarPreview} alt="avatar" style={{
                width: 88, height: 88, borderRadius: '50%',
                objectFit: 'cover', border: '3px solid var(--border-color, #e5e7eb)',
              }} />
            ) : (
              <div style={{
                width: 88, height: 88, borderRadius: '50%',
                background: '#0A0A0A', color: '#FFFFFF',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 28, fontWeight: 800, fontFamily: 'var(--font-mono)',
              }}>
                {getInitials(form.full_name || user?.full_name)}
              </div>
            )}
            <button
              onClick={() => fileRef.current?.click()}
              style={{
                position: 'absolute', bottom: 0, right: 0,
                width: 28, height: 28, borderRadius: '50%',
                background: '#0A0A0A', border: '2px solid var(--card-bg, #fff)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                cursor: 'pointer', color: '#FFFFFF',
              }}
            >
              <Camera size={12} />
            </button>
          </div>

          <div>
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 4 }}>
              {form.full_name || user?.full_name || 'Administrator'}
            </div>
            <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 12 }}>
              {user?.email}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                onClick={() => fileRef.current?.click()}
                style={{
                  padding: '7px 14px', background: '#0A0A0A', color: '#FFFFFF',
                  border: 'none', borderRadius: 8, fontSize: 12, fontWeight: 700, cursor: 'pointer',
                }}
              >
                Upload Photo
              </button>
              {avatarPreview && (
                <button
                  onClick={() => { setAvatarPreview(''); setAvatarB64(''); }}
                  style={{
                    padding: '7px 14px', background: 'transparent',
                    color: '#DC2626', border: '1px solid rgba(220,38,38,0.25)',
                    borderRadius: 8, fontSize: 12, cursor: 'pointer',
                  }}
                >
                  Remove
                </button>
              )}
            </div>
            {avatarError && (
              <div style={{ fontSize: 11, color: '#DC2626', marginTop: 6 }}>{avatarError}</div>
            )}
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 6 }}>
              JPG, PNG or GIF · Max 2MB
            </div>
          </div>

          <input ref={fileRef} type="file" accept="image/*" onChange={handleAvatarChange} style={{ display: 'none' }} />
        </div>
      </div>

      {/* ── Personal Info ────────────────────────────────────────────────── */}
      <div style={S.section}>
        <div style={S.sectionTitle}>Personal Information</div>

        <div style={S.row}>
          <div>
            <label style={S.label}>Full Name *</label>
            <input style={S.input} value={form.full_name}
              onChange={e => setForm({ ...form, full_name: e.target.value })}
              placeholder="Your full name" />
          </div>
          <div>
            <label style={S.label}>Display Name</label>
            <input style={S.input} value={form.display_name}
              onChange={e => setForm({ ...form, display_name: e.target.value })}
              placeholder="Shown in admin panel" />
          </div>
        </div>

        <div style={S.row}>
          <div>
            <label style={S.label}>Email Address</label>
            <input
              style={{ ...S.input, background: 'var(--bg-surface, #f3f4f6)', color: 'var(--text-muted)', cursor: 'default' }}
              value={user?.email || ''} readOnly />
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 5 }}>
              Email cannot be changed
            </div>
          </div>
          <div>
            <label style={S.label}>Job Title</label>
            <input style={S.input} value={form.job_title}
              onChange={e => setForm({ ...form, job_title: e.target.value })}
              placeholder="e.g. Platform Administrator" />
          </div>
        </div>

        <div style={S.row}>
          <div>
            <label style={S.label}>Company</label>
            <input style={S.input} value={form.company}
              onChange={e => setForm({ ...form, company: e.target.value })}
              placeholder="e.g. Nexus Corp" />
          </div>
          <div>
            <label style={S.label}>Location</label>
            <input style={S.input} value={form.location}
              onChange={e => setForm({ ...form, location: e.target.value })}
              placeholder="e.g. Islamabad, Pakistan" />
          </div>
        </div>

        <div style={{ marginBottom: 16 }}>
          <label style={S.label}>
            Bio
            <span style={{ fontSize: 10, color: 'var(--text-muted)', marginLeft: 8, fontWeight: 400 }}>
              {form.bio.length}/300
            </span>
          </label>
          <textarea
            value={form.bio}
            onChange={e => { if (e.target.value.length <= 300) setForm({ ...form, bio: e.target.value }); }}
            placeholder="Brief description of your role..."
            rows={3}
            style={{ ...S.input, resize: 'vertical', lineHeight: 1.6, minHeight: 80 }}
          />
        </div>

        <div style={{ maxWidth: '50%' }}>
          <label style={S.label}>Timezone</label>
          <select
            value={form.timezone}
            onChange={e => setForm({ ...form, timezone: e.target.value })}
            style={{ ...S.input, cursor: 'pointer' }}
          >
            {TIMEZONES.map(tz => (
              <option key={tz.value} value={tz.value}>{tz.label}</option>
            ))}
          </select>
        </div>
      </div>

      {/* ── Account Info ─────────────────────────────────────────────────── */}
      <div style={S.section}>
        <div style={S.sectionTitle}>Account Information</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
          {[
            { label: 'Account Type',   value: 'Administrator',                         color: '#DC2626' },
            { label: 'Account Status', value: user?.is_verified ? 'Verified' : 'Unverified', color: user?.is_verified ? '#16A34A' : '#D97706' },
            {
              label: 'Member Since',
              value: user?.created_at
                ? new Date(user.created_at).toLocaleDateString('en-US', { year: 'numeric', month: 'short' })
                : '—',
              color: 'var(--text-primary)',
            },
          ].map(info => (
            <div key={info.label} style={{
              background: 'var(--bg-surface, #f9fafb)', borderRadius: 8,
              padding: '14px 16px', border: '1px solid var(--border-color, #e5e7eb)',
            }}>
              <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 6 }}>
                {info.label}
              </div>
              <div style={{ fontSize: 14, fontWeight: 700, color: info.color }}>
                {info.value}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ── Change Password ───────────────────────────────────────────────── */}
      <div style={S.section}>
        <div style={S.sectionTitle}>Change Password</div>

        {pwSuccess && (
          <div style={{
            display: 'flex', alignItems: 'center', gap: 8,
            background: 'rgba(22,163,74,0.08)', border: '1px solid rgba(22,163,74,0.2)',
            borderRadius: 8, padding: '10px 14px', fontSize: 13, color: '#16A34A',
            fontWeight: 600, marginBottom: 16,
          }}>
            <Check size={14} /> {pwSuccess}
          </div>
        )}
        {pwError && (
          <div style={{
            display: 'flex', alignItems: 'center', gap: 8,
            background: 'rgba(220,38,38,0.06)', border: '1px solid rgba(220,38,38,0.2)',
            borderRadius: 8, padding: '10px 14px', fontSize: 13, color: '#DC2626', marginBottom: 16,
          }}>
            <AlertCircle size={14} /> {pwError}
          </div>
        )}

        {pwStep === 1 ? (
          <div>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.7, marginBottom: 16 }}>
              A 6-digit verification code will be sent to your email address.
              Enter it along with your new password to complete the change.
            </p>
            <button
              onClick={requestOTP}
              disabled={pwLoading}
              style={{
                display: 'flex', alignItems: 'center', gap: 8,
                padding: '10px 20px',
                background: pwLoading ? 'var(--bg-surface)' : '#0A0A0A',
                color: pwLoading ? 'var(--text-muted)' : '#FFFFFF',
                border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 700,
                cursor: pwLoading ? 'not-allowed' : 'pointer',
              }}
            >
              {pwLoading ? 'Sending...' : 'Send Verification Code'}
            </button>
          </div>
        ) : (
          <div>
            {/* OTP input */}
            <div style={{ marginBottom: 16 }}>
              <label style={{
                ...S.label, display: 'flex', justifyContent: 'space-between',
              }}>
                <span>Verification Code *</span>
                <button
                  onClick={() => { setPwStep(1); setOtpCode(''); setNewPw(''); setConfirmPw(''); setPwError(''); }}
                  style={{ background: 'none', border: 'none', color: '#2563EB', fontSize: 11, cursor: 'pointer', fontWeight: 600 }}
                >
                  Start over
                </button>
              </label>
              <input
                type="text"
                value={otpCode}
                onChange={e => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="Enter 6-digit code"
                maxLength={6}
                style={{ ...S.input, fontSize: 20, fontFamily: 'var(--font-mono)', letterSpacing: 8, textAlign: 'center' }}
                autoComplete="one-time-code"
              />
            </div>

            {/* New password */}
            <div style={{ marginBottom: 14 }}>
              <label style={S.label}>New Password *</label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showPw ? 'text' : 'password'}
                  value={newPw}
                  onChange={e => setNewPw(e.target.value)}
                  placeholder="Enter new password"
                  style={{ ...S.input, paddingRight: 44 }}
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPw(!showPw)}
                  style={{
                    position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)',
                    background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)',
                    display: 'flex',
                  }}
                >
                  {showPw ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>

              {newPw.length > 0 && (
                <div style={{
                  background: 'var(--bg-surface, #f9fafb)', borderRadius: 8,
                  padding: '10px 12px', marginTop: 8,
                }}>
                  {PASSWORD_RULES.map(rule => (
                    <div key={rule.key} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                      <div style={{
                        width: 15, height: 15, borderRadius: '50%',
                        background: rule.test(newPw) ? '#16A34A' : 'transparent',
                        border: `1px solid ${rule.test(newPw) ? '#16A34A' : 'var(--border-color, #d1d5db)'}`,
                        display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                      }}>
                        {rule.test(newPw) && <Check size={8} color="#FFFFFF" strokeWidth={3} />}
                      </div>
                      <span style={{ fontSize: 11, color: rule.test(newPw) ? '#16A34A' : 'var(--text-muted)' }}>
                        {rule.label}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Confirm password */}
            <div style={{ marginBottom: 20 }}>
              <label style={S.label}>Confirm New Password *</label>
              <input
                type={showPw ? 'text' : 'password'}
                value={confirmPw}
                onChange={e => setConfirmPw(e.target.value)}
                placeholder="Re-enter new password"
                style={{
                  ...S.input,
                  borderColor: pwsMismatch ? '#DC2626' : pwsMatch ? '#16A34A' : 'var(--border-color, #e5e7eb)',
                }}
                autoComplete="new-password"
              />
              {pwsMismatch && <div style={{ fontSize: 11, color: '#DC2626', marginTop: 4 }}>Passwords do not match</div>}
              {pwsMatch    && <div style={{ fontSize: 11, color: '#16A34A', marginTop: 4 }}>Passwords match</div>}
            </div>

            <button
              onClick={changePassword}
              disabled={pwLoading || !allRulesPassed || !pwsMatch || otpCode.length < 6}
              style={{
                padding: '10px 24px',
                background: (pwLoading || !allRulesPassed || !pwsMatch || otpCode.length < 6)
                  ? 'var(--bg-surface)' : '#0A0A0A',
                color: (pwLoading || !allRulesPassed || !pwsMatch || otpCode.length < 6)
                  ? 'var(--text-muted)' : '#FFFFFF',
                border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 700,
                cursor: (pwLoading || !allRulesPassed || !pwsMatch || otpCode.length < 6)
                  ? 'not-allowed' : 'pointer',
              }}
            >
              {pwLoading ? 'Changing...' : 'Change Password'}
            </button>
          </div>
        )}
      </div>

      {/* ── Save / Cancel ─────────────────────────────────────────────────── */}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, paddingBottom: 40 }}>
        <button
          onClick={() => navigate(-1)}
          style={{
            padding: '11px 20px', background: 'transparent',
            color: 'var(--text-secondary)', border: '1px solid var(--border-color, #e5e7eb)',
            borderRadius: 8, fontSize: 13, cursor: 'pointer',
          }}
        >
          Cancel
        </button>
        <button
          onClick={handleSave}
          disabled={saving}
          style={{
            padding: '11px 32px',
            background: saving ? 'var(--bg-surface)' : '#0A0A0A',
            color:      saving ? 'var(--text-muted)'  : '#FFFFFF',
            border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 700,
            cursor: saving ? 'not-allowed' : 'pointer', minWidth: 140,
          }}
        >
          {saving ? 'Saving...' : saved ? 'Saved!' : 'Save Changes'}
        </button>
      </div>
    </div>
  );
}
