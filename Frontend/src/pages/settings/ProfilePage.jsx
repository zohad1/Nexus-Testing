import { useState, useEffect, useRef } from 'react';
import { Camera, Check, AlertCircle, Phone, X } from 'lucide-react';
import useCurrencyStore from '../../store/useCurrencyStore';

const BACKEND = import.meta.env.VITE_API_URL || 'http://localhost:8000';

const TIMEZONES = [
  { value: 'UTC',    label: 'UTC (UTC+0)'      }, { value: 'PKT',    label: 'PKT (UTC+5)'       },
  { value: 'IST',    label: 'IST (UTC+5:30)'   }, { value: 'GST',    label: 'GST (UTC+4)'       },
  { value: 'EST',    label: 'EST (UTC-5)'       }, { value: 'CST',    label: 'CST (UTC-6)'       },
  { value: 'MST',    label: 'MST (UTC-7)'       }, { value: 'PST',    label: 'PST (UTC-8)'       },
  { value: 'GMT',    label: 'GMT (UTC+0)'       }, { value: 'CET',    label: 'CET (UTC+1)'       },
  { value: 'EET',    label: 'EET (UTC+2)'       }, { value: 'MSK',    label: 'MSK (UTC+3)'       },
  { value: 'CST_CN', label: 'CST China (UTC+8)' }, { value: 'JST',    label: 'JST (UTC+9)'       },
  { value: 'AEST',   label: 'AEST (UTC+10)'     }, { value: 'NZST',   label: 'NZST (UTC+12)'     },
  { value: 'BRT',    label: 'BRT (UTC-3)'       }, { value: 'ART',    label: 'ART (UTC-3)'       },
  { value: 'CAT',    label: 'CAT (UTC+2)'       }, { value: 'EAT',    label: 'EAT (UTC+3)'       },
];

const CURRENCIES = [
  { value: 'USD', label: 'USD — US Dollar ($)'          }, { value: 'EUR', label: 'EUR — Euro (€)'               },
  { value: 'GBP', label: 'GBP — British Pound (£)'      }, { value: 'PKR', label: 'PKR — Pakistani Rupee (₨)'    },
  { value: 'INR', label: 'INR — Indian Rupee (₹)'       }, { value: 'AED', label: 'AED — UAE Dirham (د.إ)'       },
  { value: 'JPY', label: 'JPY — Japanese Yen (¥)'       }, { value: 'CNY', label: 'CNY — Chinese Yuan (¥)'       },
  { value: 'CAD', label: 'CAD — Canadian Dollar (CA$)'  }, { value: 'AUD', label: 'AUD — Australian Dollar (A$)' },
  { value: 'CHF', label: 'CHF — Swiss Franc (Fr)'       }, { value: 'SAR', label: 'SAR — Saudi Riyal (﷼)'        },
  { value: 'BTC', label: 'BTC — Bitcoin (₿)'            }, { value: 'ETH', label: 'ETH — Ethereum (Ξ)'           },
];

const DATE_FORMATS = [
  { value: 'MM/DD/YYYY',  label: 'MM/DD/YYYY  (05/11/2026)'  },
  { value: 'DD/MM/YYYY',  label: 'DD/MM/YYYY  (11/05/2026)'  },
  { value: 'YYYY-MM-DD',  label: 'YYYY-MM-DD  (2026-05-11)'  },
  { value: 'DD MMM YYYY', label: 'DD MMM YYYY (11 May 2026)' },
  { value: 'MMM DD YYYY', label: 'MMM DD YYYY (May 11 2026)' },
];

// Country codes for the phone selector
const COUNTRY_CODES = [
  { code: '+1',   flag: '🇺🇸', label: 'US/CA' },
  { code: '+92',  flag: '🇵🇰', label: 'PK'    },
  { code: '+91',  flag: '🇮🇳', label: 'IN'    },
  { code: '+971', flag: '🇦🇪', label: 'AE'    },
  { code: '+44',  flag: '🇬🇧', label: 'GB'    },
  { code: '+49',  flag: '🇩🇪', label: 'DE'    },
  { code: '+33',  flag: '🇫🇷', label: 'FR'    },
  { code: '+81',  flag: '🇯🇵', label: 'JP'    },
  { code: '+86',  flag: '🇨🇳', label: 'CN'    },
  { code: '+61',  flag: '🇦🇺', label: 'AU'    },
  { code: '+55',  flag: '🇧🇷', label: 'BR'    },
  { code: '+7',   flag: '🇷🇺', label: 'RU'    },
  { code: '+27',  flag: '🇿🇦', label: 'ZA'    },
  { code: '+966', flag: '🇸🇦', label: 'SA'    },
  { code: '+20',  flag: '🇪🇬', label: 'EG'    },
];

/* ── Styles ────────────────────────────────────────────────────────────────── */
const section    = { background: '#FFFFFF', border: '1px solid rgba(0,0,0,0.08)', borderRadius: 10, padding: 28, marginBottom: 20 };
const secTitle   = { fontSize: 11, fontWeight: 700, color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.10em', fontFamily: 'JetBrains Mono, monospace', marginBottom: 20, paddingBottom: 12, borderBottom: '1px solid rgba(0,0,0,0.06)' };
const row2       = { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 };
const lbl        = { fontSize: 12, fontWeight: 700, color: '#374151', display: 'block', marginBottom: 6 };
const inp        = { width: '100%', padding: '10px 14px', border: '1px solid rgba(0,0,0,0.12)', borderRadius: 8, fontSize: 14, color: '#0A0A0A', outline: 'none', boxSizing: 'border-box', background: '#FFFFFF', fontFamily: 'inherit' };
const sel        = { ...inp, cursor: 'pointer', appearance: 'none', backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%239CA3AF' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E")`, backgroundRepeat: 'no-repeat', backgroundPosition: 'right 12px center', paddingRight: 36 };
const roStyle    = { ...inp, background: '#F8F9FA', color: '#6B7280', cursor: 'default' };

function getInitials(name) {
  if (!name) return 'U';
  const p = name.trim().split(/\s+/);
  return (p.length >= 2 ? p[0][0] + p[p.length - 1][0] : name.slice(0, 2)).toUpperCase();
}

/* ── Phone OTP Modal ───────────────────────────────────────────────────────── */
function PhoneOtpModal({ onClose, onVerified, currentPhone }) {
  const token        = () => sessionStorage.getItem('nexus_token');
  const [step,       setStep]       = useState('input'); // input | sent | verified | exhausted
  const [countryCode,setCountryCode]= useState('+92');
  const [phone,      setPhone]      = useState('');
  const [otp,        setOtp]        = useState(['', '', '', '', '', '']);
  const [sending,    setSending]    = useState(false);
  const [verifying,  setVerifying]  = useState(false);
  const [error,      setError]      = useState('');
  const [countdown,  setCountdown]  = useState(0);
  const [devCode,    setDevCode]    = useState('');
  const inputRefs = useRef([]);

  // Countdown timer for resend
  useEffect(() => {
    if (countdown <= 0) return;
    const t = setTimeout(() => setCountdown(c => c - 1), 1000);
    return () => clearTimeout(t);
  }, [countdown]);

  // Auto-close after verified
  useEffect(() => {
    if (step === 'verified') {
      const t = setTimeout(onClose, 3000);
      return () => clearTimeout(t);
    }
  }, [step, onClose]);

  async function handleSend() {
    if (!phone.trim()) { setError('Enter your phone number'); return; }
    setSending(true);
    setError('');
    try {
      const res = await fetch(`${BACKEND}/users/send-phone-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token()}` },
        body: JSON.stringify({ phone: phone.trim(), country_code: countryCode }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.detail || 'Failed to send OTP'); return; }
      setStep('sent');
      setCountdown(60);
      if (data.dev_code) setDevCode(data.dev_code);
    } catch (e) {
      setError('Connection error');
    } finally {
      setSending(false);
    }
  }

  async function handleVerify() {
    const code = otp.join('');
    if (code.length < 6) { setError('Enter all 6 digits'); return; }
    setVerifying(true);
    setError('');
    try {
      const fullPhone = phone.startsWith('+') ? phone : `${countryCode}${phone.replace(/^0/, '')}`;
      const res = await fetch(`${BACKEND}/users/verify-phone-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token()}` },
        body: JSON.stringify({ phone: fullPhone, code }),
      });
      const data = await res.json();
      if (!res.ok) {
        const detail = data.detail;
        if (typeof detail === 'object' && detail.exhausted) {
          setStep('exhausted');
        } else {
          setError(typeof detail === 'object' ? detail.message : detail || 'Invalid code');
        }
        return;
      }
      setStep('verified');
      onVerified(data.phone);
    } catch (e) {
      setError('Connection error');
    } finally {
      setVerifying(false);
    }
  }

  function handleOtpKey(i, e) {
    const val = e.target.value.replace(/\D/g, '');
    if (!val) {
      const next = [...otp]; next[i] = '';
      setOtp(next);
      if (i > 0) inputRefs.current[i - 1]?.focus();
      return;
    }
    const next = [...otp]; next[i] = val.slice(-1);
    setOtp(next);
    if (i < 5) inputRefs.current[i + 1]?.focus();
  }

  function handleOtpPaste(e) {
    const text = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (text.length === 6) {
      setOtp(text.split(''));
      inputRefs.current[5]?.focus();
    }
  }

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', zIndex: 2000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ background: '#FFFFFF', borderRadius: 14, padding: 32, width: 420, boxShadow: '0 20px 60px rgba(0,0,0,0.2)', position: 'relative' }}>

        <button onClick={onClose} style={{ position: 'absolute', top: 16, right: 16, background: 'none', border: 'none', cursor: 'pointer', color: '#9CA3AF', padding: 4 }}>
          <X size={18} />
        </button>

        {/* STEP: input */}
        {step === 'input' && (
          <>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
              <div style={{ width: 36, height: 36, background: '#0A0A0A', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Phone size={16} color="#FFFFFF" />
              </div>
              <div>
                <div style={{ fontSize: 16, fontWeight: 700, color: '#0A0A0A' }}>Add Phone Number</div>
                <div style={{ fontSize: 12, color: '#9CA3AF' }}>We'll send a 6-digit OTP via SMS</div>
              </div>
            </div>

            <div style={{ marginTop: 24 }}>
              <label style={lbl}>Country Code</label>
              <select style={{ ...sel, marginBottom: 12 }} value={countryCode} onChange={e => setCountryCode(e.target.value)}>
                {COUNTRY_CODES.map(c => (
                  <option key={c.code} value={c.code}>{c.flag} {c.label} ({c.code})</option>
                ))}
              </select>

              <label style={lbl}>Phone Number</label>
              <input
                style={inp}
                type="tel"
                value={phone}
                onChange={e => setPhone(e.target.value)}
                placeholder="3001234567"
                onKeyDown={e => e.key === 'Enter' && handleSend()}
                autoFocus
              />
              <div style={{ fontSize: 11, color: '#9CA3AF', marginTop: 5 }}>
                Enter without country code — e.g. 3001234567
              </div>
            </div>

            {error && <div style={{ marginTop: 12, fontSize: 13, color: '#DC2626', display: 'flex', alignItems: 'center', gap: 6 }}><AlertCircle size={13} />{error}</div>}

            <button
              onClick={handleSend}
              disabled={sending}
              style={{ width: '100%', marginTop: 20, padding: '11px 0', background: sending ? '#E5E7EB' : '#0A0A0A', color: sending ? '#9CA3AF' : '#FFFFFF', border: 'none', borderRadius: 8, fontSize: 14, fontWeight: 700, cursor: sending ? 'default' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}
            >
              {sending ? <><span style={{ width: 13, height: 13, border: '2px solid rgba(255,255,255,0.3)', borderTopColor: '#fff', borderRadius: '50%', display: 'inline-block', animation: 'spin 0.7s linear infinite' }} />Sending...</> : 'Send OTP'}
            </button>
          </>
        )}

        {/* STEP: sent — enter OTP */}
        {step === 'sent' && (
          <>
            <div style={{ textAlign: 'center', marginBottom: 24 }}>
              <div style={{ fontSize: 32, marginBottom: 8 }}>📱</div>
              <div style={{ fontSize: 16, fontWeight: 700, color: '#0A0A0A', marginBottom: 4 }}>Enter verification code</div>
              <div style={{ fontSize: 13, color: '#4B5563' }}>Sent to {countryCode}{phone}</div>
              {devCode && (
                <div style={{ marginTop: 8, padding: '6px 12px', background: 'rgba(234,179,8,0.1)', border: '1px solid rgba(234,179,8,0.3)', borderRadius: 6, fontSize: 12, color: '#92400E', fontFamily: 'JetBrains Mono, monospace' }}>
                  DEV MODE — Code: {devCode}
                </div>
              )}
            </div>

            {/* 6-box OTP input */}
            <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginBottom: 20 }} onPaste={handleOtpPaste}>
              {otp.map((d, i) => (
                <input
                  key={i}
                  ref={el => inputRefs.current[i] = el}
                  value={d}
                  onChange={e => handleOtpKey(i, e)}
                  onKeyDown={e => { if (e.key === 'Backspace' && !otp[i] && i > 0) { inputRefs.current[i - 1]?.focus(); } }}
                  maxLength={1}
                  style={{ width: 44, height: 52, textAlign: 'center', fontSize: 22, fontWeight: 700, fontFamily: 'JetBrains Mono, monospace', border: `2px solid ${d ? '#0A0A0A' : 'rgba(0,0,0,0.15)'}`, borderRadius: 10, outline: 'none', background: '#FAFAFA', color: '#0A0A0A', transition: 'border-color 0.15s' }}
                />
              ))}
            </div>

            {error && <div style={{ marginBottom: 12, fontSize: 13, color: '#DC2626', textAlign: 'center', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}><AlertCircle size={13} />{error}</div>}

            <button
              onClick={handleVerify}
              disabled={verifying || otp.join('').length < 6}
              style={{ width: '100%', padding: '11px 0', background: otp.join('').length < 6 ? '#F1F3F5' : '#0A0A0A', color: otp.join('').length < 6 ? '#9CA3AF' : '#FFFFFF', border: 'none', borderRadius: 8, fontSize: 14, fontWeight: 700, cursor: otp.join('').length < 6 ? 'default' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}
            >
              {verifying ? <><span style={{ width: 13, height: 13, border: '2px solid rgba(255,255,255,0.3)', borderTopColor: '#fff', borderRadius: '50%', display: 'inline-block', animation: 'spin 0.7s linear infinite' }} />Verifying...</> : 'Verify'}
            </button>

            <div style={{ textAlign: 'center', marginTop: 14 }}>
              {countdown > 0 ? (
                <span style={{ fontSize: 12, color: '#9CA3AF' }}>Resend in {countdown}s</span>
              ) : (
                <button onClick={() => { setStep('input'); setOtp(['', '', '', '', '', '']); setError(''); }} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 12, color: '#4B5563', textDecoration: 'underline' }}>
                  Change number or resend
                </button>
              )}
            </div>
          </>
        )}

        {/* STEP: verified */}
        {step === 'verified' && (
          <div style={{ textAlign: 'center', padding: '20px 0' }}>
            <div style={{ width: 56, height: 56, background: 'rgba(22,163,74,0.1)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
              <Check size={28} color="#16A34A" />
            </div>
            <div style={{ fontSize: 17, fontWeight: 700, color: '#0A0A0A', marginBottom: 6 }}>Phone Verified!</div>
            <div style={{ fontSize: 13, color: '#4B5563' }}>Your number has been saved. Redirecting in 3s...</div>
          </div>
        )}

        {/* STEP: exhausted */}
        {step === 'exhausted' && (
          <div style={{ textAlign: 'center', padding: '20px 0' }}>
            <div style={{ fontSize: 36, marginBottom: 12 }}>🔒</div>
            <div style={{ fontSize: 16, fontWeight: 700, color: '#0A0A0A', marginBottom: 8 }}>Too Many Attempts</div>
            <div style={{ fontSize: 13, color: '#4B5563', marginBottom: 20, lineHeight: 1.6 }}>
              You've used all verification attempts. Request a new code after a few minutes.
            </div>
            <button
              onClick={onClose}
              style={{ padding: '10px 28px', background: '#0A0A0A', color: '#FFFFFF', border: 'none', borderRadius: 8, fontSize: 14, fontWeight: 700, cursor: 'pointer' }}
            >
              Back to Profile
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/* ── Main ProfilePage ──────────────────────────────────────────────────────── */
export default function ProfilePage() {
  const fileRef       = useRef(null);
  const token         = () => sessionStorage.getItem('nexus_token');
  const setCurrency   = useCurrencyStore(s => s.setCurrency);

  const [user,          setUser]          = useState(null);
  const [loading,       setLoading]       = useState(true);
  const [saving,        setSaving]        = useState(false);
  const [saved,         setSaved]         = useState(false);
  const [error,         setError]         = useState('');
  const [avatarPreview, setAvatarPreview] = useState('');
  const [avatarB64,     setAvatarB64]     = useState('');
  const [avatarError,   setAvatarError]   = useState('');
  const [showPhoneModal,setShowPhoneModal] = useState(false);

  const [form, setForm] = useState({
    full_name: '', display_name: '', job_title: '', company: '',
    bio: '', location: '', timezone: 'PKT', currency: 'USD',
    date_format: 'MM/DD/YYYY', linkedin_url: '', twitter_url: '',
    github_url: '', website_url: '',
  });

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`${BACKEND}/auth/me`, {
          headers: { Authorization: `Bearer ${token()}` }, cache: 'no-store',
        });
        if (res.ok) {
          const d = await res.json();
          setUser(d);
          setForm({
            full_name:    d.full_name    || '',
            display_name: d.display_name || '',
            job_title:    d.job_title    || '',
            company:      d.company      || '',
            bio:          d.bio          || '',
            location:     d.location     || '',
            timezone:     d.timezone     || 'PKT',
            currency:     d.currency     || 'USD',
            date_format:  d.date_format  || 'MM/DD/YYYY',
            linkedin_url: d.linkedin_url || '',
            twitter_url:  d.twitter_url  || '',
            github_url:   d.github_url   || '',
            website_url:  d.website_url  || '',
          });
          if (d.avatar_url) setAvatarPreview(d.avatar_url);
        }
      } catch {}
      finally { setLoading(false); }
    })();
  }, []);

  const set = field => e => setForm(f => ({ ...f, [field]: e.target.value }));

  function handleAvatarChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarError('');
    if (!file.type.startsWith('image/')) { setAvatarError('Please select an image file'); return; }
    if (file.size > 2 * 1024 * 1024)    { setAvatarError('Image must be under 2MB'); return; }
    const reader = new FileReader();
    reader.onload = ev => { setAvatarPreview(ev.target.result); setAvatarB64(ev.target.result); };
    reader.readAsDataURL(file);
  }

  function handlePhoneVerified(verifiedPhone) {
    setUser(u => ({ ...u, phone: verifiedPhone }));
    setShowPhoneModal(false);
  }

  async function handleSave() {
    if (form.full_name.trim().length < 2) { setError('Full name must be at least 2 characters'); return; }
    setSaving(true); setError(''); setSaved(false);
    try {
      const payload = { ...form };
      if (avatarB64) payload.avatar_url = avatarB64;

      const res = await fetch(`${BACKEND}/users/update-profile`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token()}` },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.detail || 'Save failed'); return; }

      // Propagate currency change immediately to all pages via zustand store
      setCurrency(form.currency);

      try {
        const cached = JSON.parse(sessionStorage.getItem('nexus_user') || '{}');
        sessionStorage.setItem('nexus_user', JSON.stringify({
          ...cached, full_name: form.full_name,
          avatar_url: avatarPreview || cached.avatar_url,
        }));
      } catch {}

      localStorage.setItem('nexus_timezone',    form.timezone);
      localStorage.setItem('nexus_date_format', form.date_format);

      setAvatarB64('');
      setSaved(true);
      setTimeout(() => setSaved(false), 3500);
    } catch (e) {
      setError(`Connection error: ${e.message}`);
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '60vh', color: '#9CA3AF', fontSize: 14 }}>Loading profile...</div>;
  }

  const planLabel = { analyst: 'Analyst (Free)', trader: 'Trader', portfolio_manager: 'Portfolio Manager', admin: 'Administrator' };

  return (
    <div style={{ maxWidth: 680 }}>
      {showPhoneModal && (
        <PhoneOtpModal
          onClose={() => setShowPhoneModal(false)}
          onVerified={handlePhoneVerified}
          currentPhone={user?.phone}
        />
      )}

      <div style={{ marginBottom: 28 }}>
        <h1 style={{ fontSize: 22, fontWeight: 800, color: '#0A0A0A', margin: '0 0 4px', fontFamily: 'Syne, sans-serif' }}>Profile</h1>
        <p style={{ fontSize: 14, color: '#4B5563', margin: 0 }}>Manage your personal information and preferences</p>
      </div>

      {saved && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, background: 'rgba(22,163,74,0.08)', border: '1px solid rgba(22,163,74,0.2)', borderRadius: 8, padding: '12px 16px', marginBottom: 20, fontSize: 14, color: '#16A34A', fontWeight: 600 }}>
          <Check size={16} /> Profile saved successfully
        </div>
      )}
      {error && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, background: 'rgba(220,38,38,0.06)', border: '1px solid rgba(220,38,38,0.2)', borderRadius: 8, padding: '12px 16px', marginBottom: 20, fontSize: 14, color: '#DC2626' }}>
          <AlertCircle size={16} /> {error}
        </div>
      )}

      {/* ── Avatar ── */}
      <div style={section}>
        <div style={secTitle}>Profile Photo</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
          <div style={{ position: 'relative', flexShrink: 0 }}>
            {avatarPreview
              ? <img src={avatarPreview} alt="Avatar" style={{ width: 88, height: 88, borderRadius: '50%', objectFit: 'cover', border: '3px solid rgba(0,0,0,0.08)' }} />
              : <div style={{ width: 88, height: 88, borderRadius: '50%', background: '#0A0A0A', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 28, fontWeight: 800, color: '#FFFFFF', fontFamily: 'JetBrains Mono, monospace' }}>{getInitials(form.full_name || user?.full_name)}</div>
            }
            <button onClick={() => fileRef.current?.click()} style={{ position: 'absolute', bottom: 0, right: 0, width: 28, height: 28, borderRadius: '50%', background: '#0A0A0A', border: '2px solid #FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#FFFFFF' }}>
              <Camera size={13} />
            </button>
          </div>
          <div>
            <div style={{ fontSize: 14, fontWeight: 700, color: '#0A0A0A', marginBottom: 4 }}>{form.full_name || user?.full_name || 'Your Name'}</div>
            <div style={{ fontSize: 13, color: '#4B5563', marginBottom: 12 }}>{user?.email}</div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button onClick={() => fileRef.current?.click()} style={{ padding: '7px 16px', background: '#0A0A0A', color: '#FFFFFF', border: 'none', borderRadius: 8, fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>Upload Photo</button>
              {avatarPreview && <button onClick={() => { setAvatarPreview(''); setAvatarB64(''); }} style={{ padding: '7px 16px', background: '#FFFFFF', color: '#DC2626', border: '1px solid rgba(220,38,38,0.2)', borderRadius: 8, fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>Remove</button>}
            </div>
            <div style={{ fontSize: 11, color: '#9CA3AF', marginTop: 8 }}>JPG, PNG or GIF · Max 2MB</div>
            {avatarError && <div style={{ fontSize: 12, color: '#DC2626', marginTop: 6 }}>{avatarError}</div>}
          </div>
          <input ref={fileRef} type="file" accept="image/*" onChange={handleAvatarChange} style={{ display: 'none' }} />
        </div>
      </div>

      {/* ── Personal Information ── */}
      <div style={section}>
        <div style={secTitle}>Personal Information</div>
        <div style={row2}>
          <div>
            <label style={lbl}>Full Name *</label>
            <input style={inp} type="text" value={form.full_name} onChange={set('full_name')} placeholder="Your full name" />
          </div>
          <div>
            <label style={lbl}>Display Name <span style={{ fontSize: 10, color: '#9CA3AF', fontWeight: 400 }}>shown in app</span></label>
            <input style={inp} type="text" value={form.display_name} onChange={set('display_name')} placeholder="Nickname (optional)" />
          </div>
        </div>
        <div style={row2}>
          <div>
            <label style={lbl}>Email Address</label>
            <input style={roStyle} type="email" value={user?.email || ''} readOnly />
            <div style={{ fontSize: 11, color: '#9CA3AF', marginTop: 5 }}>Email cannot be changed</div>
          </div>
          <div>
            <label style={lbl}>Phone Number</label>
            {user?.phone ? (
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <div style={{ ...roStyle, flex: 1 }}>{user.phone}</div>
                <button onClick={() => setShowPhoneModal(true)} style={{ padding: '10px 12px', background: '#F1F3F5', border: '1px solid rgba(0,0,0,0.12)', borderRadius: 8, fontSize: 12, fontWeight: 600, cursor: 'pointer', color: '#374151', whiteSpace: 'nowrap' }}>Change</button>
              </div>
            ) : (
              <button
                onClick={() => setShowPhoneModal(true)}
                style={{ width: '100%', padding: '10px 14px', background: '#FAFAFA', border: '1.5px dashed rgba(0,0,0,0.15)', borderRadius: 8, fontSize: 13, color: '#4B5563', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'center' }}
              >
                <Phone size={14} /> Add Phone Number
              </button>
            )}
            <div style={{ fontSize: 11, color: '#9CA3AF', marginTop: 5 }}>Verified via SMS OTP</div>
          </div>
        </div>
        <div style={row2}>
          <div>
            <label style={lbl}>Location</label>
            <input style={inp} type="text" value={form.location} onChange={set('location')} placeholder="Islamabad, Pakistan" />
          </div>
          <div>
            <label style={lbl}>Sign-in Method</label>
            <div style={{ ...roStyle, display: 'flex', alignItems: 'center', gap: 8 }}>
              {user?.verify_method === 'google' ? '🔵 Google Account' : '✉️ Email + Password'}
            </div>
          </div>
        </div>
      </div>

      {/* ── Professional ── */}
      <div style={section}>
        <div style={secTitle}>Professional Information</div>
        <div style={row2}>
          <div>
            <label style={lbl}>Job Title</label>
            <input style={inp} type="text" value={form.job_title} onChange={set('job_title')} placeholder="e.g. Crypto Trader" />
          </div>
          <div>
            <label style={lbl}>Company / Organization</label>
            <input style={inp} type="text" value={form.company} onChange={set('company')} placeholder="e.g. Alpha Capital" />
          </div>
        </div>
        <div>
          <label style={lbl}>Bio <span style={{ fontSize: 11, color: '#9CA3AF', fontWeight: 400 }}>{form.bio.length} / 500</span></label>
          <textarea value={form.bio} onChange={e => { if (e.target.value.length <= 500) setForm(f => ({ ...f, bio: e.target.value })); }} placeholder="Tell us about your trading style, experience, and interests..." rows={4} style={{ ...inp, resize: 'vertical', lineHeight: 1.6, minHeight: 100 }} />
        </div>
      </div>

      {/* ── Preferences ── */}
      <div style={section}>
        <div style={secTitle}>Preferences</div>
        <div style={row2}>
          <div>
            <label style={lbl}>Timezone</label>
            <select style={sel} value={form.timezone} onChange={set('timezone')}>
              {TIMEZONES.map(tz => <option key={tz.value} value={tz.value}>{tz.label}</option>)}
            </select>
            <div style={{ fontSize: 11, color: '#9CA3AF', marginTop: 5 }}>Affects chart timestamps and report times</div>
          </div>
          <div>
            <label style={lbl}>Currency Display</label>
            <select style={sel} value={form.currency} onChange={set('currency')}>
              {CURRENCIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
            </select>
            <div style={{ fontSize: 11, color: '#9CA3AF', marginTop: 5 }}>
              Applies to all price displays across the app — takes effect on Save
            </div>
          </div>
        </div>
        <div style={{ maxWidth: 'calc(50% - 8px)' }}>
          <label style={lbl}>Date Format</label>
          <select style={sel} value={form.date_format} onChange={set('date_format')}>
            {DATE_FORMATS.map(d => <option key={d.value} value={d.value}>{d.label}</option>)}
          </select>
        </div>
      </div>

      {/* ── Social ── */}
      <div style={section}>
        <div style={secTitle}>Social & Web Presence</div>
        {[
          { field: 'linkedin_url', label: 'LinkedIn',           icon: '🔗', placeholder: 'https://linkedin.com/in/yourprofile' },
          { field: 'twitter_url',  label: 'Twitter / X',        icon: '𝕏',  placeholder: 'https://twitter.com/yourhandle'     },
          { field: 'github_url',   label: 'GitHub',             icon: '⌨',  placeholder: 'https://github.com/yourusername'    },
          { field: 'website_url',  label: 'Website / Portfolio', icon: '🌐', placeholder: 'https://yourwebsite.com'            },
        ].map(s => (
          <div key={s.field} style={{ marginBottom: 14 }}>
            <label style={lbl}>{s.label}</label>
            <div style={{ position: 'relative' }}>
              <span style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', fontSize: 14, color: '#9CA3AF', pointerEvents: 'none' }}>{s.icon}</span>
              <input style={{ ...inp, paddingLeft: 36 }} type="url" value={form[s.field]} onChange={set(s.field)} placeholder={s.placeholder} />
            </div>
          </div>
        ))}
      </div>

      {/* ── Account Info ── */}
      <div style={section}>
        <div style={secTitle}>Account Information</div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
          {[
            { label: 'Account Type',   value: planLabel[user?.role] || 'Analyst (Free)' },
            { label: 'Account Status', value: user?.is_verified ? '✓ Verified' : '⚠ Unverified', color: user?.is_verified ? '#16A34A' : '#D97706' },
            { label: 'Member Since',   value: user?.created_at ? new Date(user.created_at).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) : 'Unknown' },
            { label: 'User ID',        value: `#${user?.id || '—'}`, mono: true },
          ].map(info => (
            <div key={info.label} style={{ background: '#F8F9FA', borderRadius: 8, padding: '14px 16px' }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 6 }}>{info.label}</div>
              <div style={{ fontSize: 14, fontWeight: 600, color: info.color || '#0A0A0A', fontFamily: info.mono ? 'JetBrains Mono, monospace' : 'inherit' }}>{info.value}</div>
            </div>
          ))}
        </div>
      </div>

      {/* ── Save ── */}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, paddingBottom: 40 }}>
        <button onClick={() => window.location.reload()} style={{ padding: '11px 24px', background: '#FFFFFF', color: '#4B5563', border: '1px solid rgba(0,0,0,0.12)', borderRadius: 8, fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>Cancel</button>
        <button
          onClick={handleSave}
          disabled={saving}
          style={{ padding: '11px 32px', background: saving ? '#E5E7EB' : '#0A0A0A', color: saving ? '#9CA3AF' : '#FFFFFF', border: 'none', borderRadius: 8, fontSize: 14, fontWeight: 700, cursor: saving ? 'not-allowed' : 'pointer', minWidth: 140, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}
        >
          {saving ? <><span style={{ width: 13, height: 13, border: '2px solid rgba(255,255,255,0.3)', borderTopColor: '#fff', borderRadius: '50%', display: 'inline-block', animation: 'spin 0.7s linear infinite' }} />Saving...</> : 'Save Changes'}
        </button>
      </div>

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
