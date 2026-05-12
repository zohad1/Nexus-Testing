import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import api from '../lib/api';

const FEATURES = [
  'Everything in Trader plan',
  'Unlimited team members',
  'Role-based access control',
  'Custom AI model integration',
  'Complete audit trail',
  'Dedicated support channel',
  'SLA guarantee',
  'White-label options available',
];

const TEAM_SIZES = ['Just me', '2–5 people', '6–20 people', '21–100 people', '100+ people'];
const VOLUMES    = ['Prefer not to say', 'Under $10,000', '$10,000 – $100,000', '$100,000 – $1M', 'Over $1M'];
const REFERRALS  = ['Search engine', 'Social media', 'Referral from colleague', 'LinkedIn', 'GitHub', 'Other'];

const inp = (err) => ({
  width: '100%', padding: '11px 14px', boxSizing: 'border-box',
  border: `1.5px solid ${err ? '#EF4444' : '#E5E7EB'}`,
  borderRadius: 8, fontSize: 14, color: '#0A0A0A', outline: 'none',
  fontFamily: 'Inter, sans-serif', background: '#FFFFFF',
  transition: 'border-color 150ms',
});

const sel = (err) => ({
  ...inp(err),
  appearance: 'none', WebkitAppearance: 'none', cursor: 'pointer',
  backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%239CA3AF' stroke-width='2.5'%3E%3Cpolyline points='6 9 12 15 18 9'/%3E%3C/svg%3E")`,
  backgroundRepeat: 'no-repeat',
  backgroundPosition: 'right 12px center',
  paddingRight: 36,
});

function Field({ label, optional, error, children }) {
  return (
    <div>
      <div style={{ display: 'flex', gap: 6, alignItems: 'baseline', marginBottom: 6 }}>
        <label style={{ fontSize: 13, fontWeight: 600, color: '#374151' }}>{label}</label>
        {optional && <span style={{ fontSize: 11, color: '#9CA3AF' }}>(optional)</span>}
      </div>
      {children}
      {error && <div style={{ fontSize: 12, color: '#EF4444', marginTop: 4 }}>{error}</div>}
    </div>
  );
}

export default function EnterprisePage() {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    full_name:       '',
    company:         '',
    email:           '',
    phone:           '',
    team_size:       '',
    trading_volume:  '',
    requirements:    '',
    referral_source: '',
  });
  const [errors,    setErrors]    = useState({});
  const [loading,   setLoading]   = useState(false);
  const [apiError,  setApiError]  = useState('');
  const [submitted, setSubmitted] = useState(false);

  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }));

  function validate() {
    const e = {};
    if (form.full_name.trim().length < 2)
      e.full_name = 'Name must be at least 2 characters';
    if (form.company.trim().length < 2)
      e.company = 'Company name is required';
    if (!form.email.includes('@') || !form.email.includes('.'))
      e.email = 'Enter a valid email address';
    if (!form.team_size)
      e.team_size = 'Please select your team size';
    if (form.requirements.trim().length < 20)
      e.requirements = 'Please describe your requirements (min 20 characters)';
    return e;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) { setErrors(errs); return; }
    setErrors({});
    setApiError('');
    setLoading(true);
    try {
      await api.post('/enterprise/contact', {
        full_name:       form.full_name.trim(),
        company:         form.company.trim(),
        email:           form.email.trim().toLowerCase(),
        phone:           form.phone.trim() || null,
        team_size:       form.team_size,
        trading_volume:  form.trading_volume || null,
        requirements:    form.requirements.trim(),
        referral_source: form.referral_source || null,
      });
      setSubmitted(true);
    } catch (err) {
      const detail = err?.response?.data?.detail;
      if (Array.isArray(detail)) {
        const fieldErrs = {};
        detail.forEach(d => {
          const field = d.loc?.[d.loc.length - 1];
          if (field) fieldErrs[field] = d.msg;
        });
        if (Object.keys(fieldErrs).length) { setErrors(fieldErrs); return; }
      }
      setApiError(
        typeof detail === 'string'
          ? detail
          : 'Failed to send inquiry. Please try again or email us directly at nexusaiofficial0@gmail.com'
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{
      minHeight: '100vh', display: 'flex',
      fontFamily: 'Inter, sans-serif',
      background: '#FFFFFF',
    }}>

      {/* ── LEFT PANEL ────────────────────────────────────────────── */}
      <div style={{
        width: 420, flexShrink: 0, background: '#0A0A0A',
        display: 'flex', flexDirection: 'column',
        padding: '48px 40px',
        position: 'sticky', top: 0, height: '100vh', overflowY: 'auto',
      }}
        className="ent-left"
      >
        {/* Logo */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 56 }}>
          <div
            onClick={() => navigate('/')}
            style={{
              width: 34, height: 34, borderRadius: 8, background: '#FFFFFF',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            <span style={{ fontFamily: 'Inter, sans-serif', fontSize: 16, fontWeight: 800, color: '#0A0A0A' }}>N</span>
          </div>
          <span style={{ fontFamily: 'Inter, sans-serif', fontSize: 15, fontWeight: 800, color: '#FFFFFF', letterSpacing: '-0.02em' }}>NEXUS</span>
          <span style={{
            fontSize: 10, fontWeight: 700, color: '#FFFFFF',
            background: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.15)',
            borderRadius: 20, padding: '2px 10px',
            fontFamily: 'JetBrains Mono, monospace', letterSpacing: '0.06em',
          }}>
            ENTERPRISE
          </span>
        </div>

        {/* Heading */}
        <h1 style={{
          fontFamily: 'Syne, sans-serif', fontSize: 36, fontWeight: 800,
          color: '#FFFFFF', margin: '0 0 12px', lineHeight: 1.15, letterSpacing: '-0.5px',
        }}>
          Built for institutions.
        </h1>
        <p style={{
          fontSize: 15, color: 'rgba(255,255,255,0.55)', lineHeight: 1.7,
          margin: '0 0 44px',
        }}>
          Custom AI infrastructure for funds,<br />
          trading desks and financial institutions.
        </p>

        {/* Feature list */}
        <div style={{ marginBottom: 'auto' }}>
          <div style={{
            fontSize: 10, fontWeight: 700, color: 'rgba(255,255,255,0.3)',
            letterSpacing: '0.12em', textTransform: 'uppercase',
            fontFamily: 'JetBrains Mono, monospace', marginBottom: 18,
          }}>
            What you get
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {FEATURES.map((f, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                <div style={{
                  width: 18, height: 18, borderRadius: '50%',
                  background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.15)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  flexShrink: 0, marginTop: 1,
                }}>
                  <span style={{ fontSize: 9, fontWeight: 700, color: '#FFFFFF' }}>✓</span>
                </div>
                <span style={{ fontSize: 14, color: 'rgba(255,255,255,0.75)', lineHeight: 1.5 }}>{f}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom quote */}
        <div style={{ marginTop: 44, paddingTop: 28, borderTop: '1px solid rgba(255,255,255,0.08)' }}>
          <p style={{ fontSize: 14, color: 'rgba(255,255,255,0.6)', margin: '0 0 6px', fontStyle: 'italic' }}>
            "We respond within 1 business day."
          </p>
          <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.3)', margin: 0, fontFamily: 'JetBrains Mono, monospace' }}>
            Trusted by trading desks worldwide
          </p>
        </div>
      </div>

      {/* ── RIGHT PANEL ───────────────────────────────────────────── */}
      <div style={{
        flex: 1, overflowY: 'auto', display: 'flex',
        alignItems: 'flex-start', justifyContent: 'center',
        padding: '48px 24px',
        background: '#FFFFFF',
      }}>
        <div style={{ width: '100%', maxWidth: 520 }}>

          <AnimatePresence mode="wait">
            {submitted ? (
              /* ── SUCCESS STATE ─────────────────────────── */
              <motion.div
                key="success"
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.3 }}
                style={{ textAlign: 'center', paddingTop: 60 }}
              >
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: 'spring', stiffness: 280, delay: 0.1 }}
                  style={{
                    width: 80, height: 80, borderRadius: '50%',
                    background: '#F0FDF4', border: '2px solid #16A34A',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    margin: '0 auto 28px', fontSize: 36,
                  }}
                >
                  ✓
                </motion.div>

                <h2 style={{
                  fontFamily: 'Syne, sans-serif', fontSize: 26, fontWeight: 800,
                  color: '#0A0A0A', margin: '0 0 12px',
                }}>
                  Inquiry Sent Successfully!
                </h2>
                <p style={{ fontSize: 15, color: '#4B5563', lineHeight: 1.7, margin: '0 0 32px' }}>
                  We have received your request and sent a confirmation to{' '}
                  <strong style={{ color: '#0A0A0A' }}>{form.email}</strong>.
                  Our team will contact you within 1 business day.
                </p>

                <div style={{
                  background: '#F8F9FA', border: '1px solid rgba(0,0,0,0.08)',
                  borderRadius: 10, padding: '16px 20px', marginBottom: 32,
                  textAlign: 'left',
                }}>
                  {[
                    { step: 'Today',            text: 'Inquiry received and queued for review' },
                    { step: 'Within 24 hours',  text: 'Our team reviews your requirements' },
                    { step: 'Response',         text: `We contact you at ${form.email}` },
                  ].map((s, i) => (
                    <div key={i} style={{ display: 'flex', gap: 14, marginBottom: i < 2 ? 14 : 0 }}>
                      <div style={{
                        width: 20, height: 20, borderRadius: '50%', background: '#0A0A0A',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        flexShrink: 0, marginTop: 1,
                      }}>
                        <span style={{ fontSize: 9, fontWeight: 800, color: '#FFFFFF' }}>{i + 1}</span>
                      </div>
                      <div>
                        <div style={{ fontSize: 11, fontWeight: 700, color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.08em' }}>{s.step}</div>
                        <div style={{ fontSize: 13, color: '#374151', marginTop: 1 }}>{s.text}</div>
                      </div>
                    </div>
                  ))}
                </div>

                <button
                  onClick={() => navigate('/')}
                  style={{
                    width: '100%', padding: 14, borderRadius: 8, border: 'none',
                    background: '#0A0A0A', color: '#FFFFFF',
                    fontWeight: 700, fontSize: 15, cursor: 'pointer',
                    fontFamily: 'Inter, sans-serif',
                  }}
                >
                  Back to Home →
                </button>
              </motion.div>
            ) : (
              /* ── FORM ──────────────────────────────────── */
              <motion.div
                key="form"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25 }}
              >
                <div style={{ marginBottom: 32 }}>
                  <h2 style={{
                    fontFamily: 'Syne, sans-serif', fontSize: 26, fontWeight: 800,
                    color: '#0A0A0A', margin: '0 0 8px',
                  }}>
                    Tell us about your needs
                  </h2>
                  <p style={{ fontSize: 14, color: '#6B7280', margin: 0, lineHeight: 1.6 }}>
                    Fill out the form and our team will get back to you within 24 hours.
                  </p>
                </div>

                <form onSubmit={handleSubmit} noValidate>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

                    {/* Full Name */}
                    <Field label="Full Name" error={errors.full_name}>
                      <input
                        style={inp(errors.full_name)}
                        type="text"
                        placeholder="e.g. Ahmad Hassan"
                        value={form.full_name}
                        onChange={set('full_name')}
                      />
                    </Field>

                    {/* Company */}
                    <Field label="Company / Organization" error={errors.company}>
                      <input
                        style={inp(errors.company)}
                        type="text"
                        placeholder="e.g. Alpha Capital Group"
                        value={form.company}
                        onChange={set('company')}
                      />
                    </Field>

                    {/* Email */}
                    <Field label="Your Email Address" error={errors.email}>
                      <input
                        style={inp(errors.email)}
                        type="email"
                        placeholder="you@company.com"
                        value={form.email}
                        onChange={set('email')}
                      />
                    </Field>

                    {/* Phone */}
                    <Field label="Phone Number" optional error={errors.phone}>
                      <input
                        style={inp(errors.phone)}
                        type="tel"
                        placeholder="+92 300 1234567"
                        value={form.phone}
                        onChange={set('phone')}
                      />
                    </Field>

                    {/* Team Size + Volume (2-col) */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                      <Field label="Team Size" error={errors.team_size}>
                        <select style={sel(errors.team_size)} value={form.team_size} onChange={set('team_size')}>
                          <option value="">Select…</option>
                          {TEAM_SIZES.map(s => <option key={s} value={s}>{s}</option>)}
                        </select>
                      </Field>

                      <Field label="Monthly Trading Volume" optional error={errors.trading_volume}>
                        <select style={sel(false)} value={form.trading_volume} onChange={set('trading_volume')}>
                          <option value="">Select…</option>
                          {VOLUMES.map(v => <option key={v} value={v}>{v}</option>)}
                        </select>
                      </Field>
                    </div>

                    {/* Requirements */}
                    <Field label="What are you looking for?" error={errors.requirements}>
                      <textarea
                        rows={5}
                        placeholder="Tell us about your use case, specific requirements, integrations needed, timeline, or any questions you have..."
                        value={form.requirements}
                        onChange={set('requirements')}
                        style={{
                          ...inp(errors.requirements),
                          resize: 'vertical', padding: '11px 14px',
                          height: 'auto', lineHeight: 1.6,
                        }}
                      />
                    </Field>

                    {/* Referral */}
                    <Field label="How did you hear about us?" optional>
                      <select style={sel(false)} value={form.referral_source} onChange={set('referral_source')}>
                        <option value="">Select…</option>
                        {REFERRALS.map(r => <option key={r} value={r}>{r}</option>)}
                      </select>
                    </Field>

                    {/* API error */}
                    {apiError && (
                      <div style={{
                        padding: '12px 16px',
                        background: 'rgba(220,38,38,0.06)', border: '1px solid rgba(220,38,38,0.2)',
                        borderRadius: 8, fontSize: 13, color: '#DC2626', lineHeight: 1.5,
                      }}>
                        {apiError}
                      </div>
                    )}

                    {/* Submit */}
                    <button
                      type="submit"
                      disabled={loading}
                      style={{
                        width: '100%', padding: 14, borderRadius: 8, border: 'none',
                        background: loading ? '#D1D5DB' : '#0A0A0A',
                        color: '#FFFFFF', fontWeight: 700, fontSize: 15,
                        cursor: loading ? 'not-allowed' : 'pointer',
                        fontFamily: 'Inter, sans-serif', transition: 'background 150ms',
                        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
                      }}
                    >
                      {loading ? (
                        <>
                          <span style={{
                            width: 16, height: 16, borderRadius: '50%',
                            border: '2px solid rgba(255,255,255,0.3)',
                            borderTopColor: '#FFFFFF',
                            animation: 'ent-spin 0.7s linear infinite',
                            flexShrink: 0,
                          }} />
                          Sending…
                        </>
                      ) : (
                        'Send Enterprise Inquiry →'
                      )}
                    </button>

                    <p style={{ fontSize: 12, color: '#9CA3AF', textAlign: 'center', margin: 0 }}>
                      No spam. We only contact you regarding your inquiry.
                    </p>
                  </div>
                </form>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Mobile responsive */}
      <style>{`
        @keyframes ent-spin { to { transform: rotate(360deg); } }
        @media (max-width: 768px) {
          .ent-left {
            display: none !important;
          }
        }
      `}</style>
    </div>
  );
}
