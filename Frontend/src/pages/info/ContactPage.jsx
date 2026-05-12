import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import InfoPageLayout from '../../components/landing/InfoPageLayout';

const inputStyle = {
  width: '100%', padding: '10px 14px',
  border: '1px solid rgba(0,0,0,0.12)', borderRadius: 8,
  fontSize: 14, color: '#0A0A0A', background: '#FFFFFF',
  marginBottom: 16, boxSizing: 'border-box',
  outline: 'none', fontFamily: 'inherit',
};

const labelStyle = {
  fontSize: 12, fontWeight: 700, color: '#374151',
  display: 'block', marginBottom: 6,
};

export default function ContactPage() {
  const navigate = useNavigate();
  const [form,    setForm]    = useState({ name: '', email: '', subject: '', message: '' });
  const [status,  setStatus]  = useState('');
  const [loading, setLoading] = useState(false);

  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }));

  const handleSubmit = async () => {
    if (!form.name || !form.email || !form.message) {
      setStatus('error:Please fill in all required fields.');
      return;
    }
    if (!form.email.includes('@')) {
      setStatus('error:Please enter a valid email address.');
      return;
    }
    setLoading(true);
    setStatus('');
    await new Promise(r => setTimeout(r, 1200));
    setStatus('success');
    setLoading(false);
  };

  const contactItems = [
    {
      icon: '📧',
      label: 'Email',
      value: 'nexusaiofficial0@gmail.com',
      href:  'mailto:nexusaiofficial0@gmail.com',
    },
    {
      icon: '🏢',
      label: 'Enterprise Inquiries',
      value: 'Fill out our Enterprise form',
      action: () => navigate('/enterprise'),
    },
    {
      icon: '⚡',
      label: 'Response Time',
      value: 'Within 1 business day',
    },
  ];

  return (
    <InfoPageLayout
      title="Contact Us"
      subtitle="Have a question? We would love to hear from you."
    >
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 48 }}
        className="contact-grid-responsive"
      >
        {/* Left — contact info */}
        <div>
          {contactItems.map(item => (
            <div key={item.label} style={{ display: 'flex', gap: 16, marginBottom: 28 }}>
              <div style={{ fontSize: 24, flexShrink: 0 }}>{item.icon}</div>
              <div>
                <div style={{
                  fontSize: 11, fontWeight: 700, color: '#9CA3AF',
                  textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 4,
                }}>
                  {item.label}
                </div>
                {item.href ? (
                  <a href={item.href} style={{ fontSize: 14, color: '#0A0A0A', fontWeight: 600 }}>
                    {item.value}
                  </a>
                ) : item.action ? (
                  <span
                    onClick={item.action}
                    style={{ fontSize: 14, color: '#0A0A0A', fontWeight: 600, cursor: 'pointer', textDecoration: 'underline' }}
                  >
                    {item.value}
                  </span>
                ) : (
                  <div style={{ fontSize: 14, color: '#4B5563' }}>{item.value}</div>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Right — form */}
        <div>
          {status === 'success' ? (
            <div style={{
              background: 'rgba(22,163,74,0.06)', border: '1px solid rgba(22,163,74,0.2)',
              borderRadius: 12, padding: 32, textAlign: 'center',
            }}>
              <div style={{ fontSize: 40, marginBottom: 16 }}>✓</div>
              <div style={{ fontSize: 18, fontWeight: 700, color: '#0A0A0A', marginBottom: 8 }}>
                Message Sent!
              </div>
              <div style={{ fontSize: 14, color: '#4B5563' }}>
                We will get back to you at <strong>{form.email}</strong> within 1 business day.
              </div>
            </div>
          ) : (
            <div>
              {status.startsWith('error:') && (
                <div style={{
                  background: 'rgba(220,38,38,0.06)', border: '1px solid rgba(220,38,38,0.2)',
                  borderRadius: 8, padding: '12px 16px', marginBottom: 16,
                  fontSize: 13, color: '#DC2626',
                }}>
                  {status.replace('error:', '')}
                </div>
              )}

              <label style={labelStyle}>Full Name *</label>
              <input style={inputStyle} placeholder="Your name" value={form.name} onChange={set('name')} />

              <label style={labelStyle}>Email Address *</label>
              <input style={inputStyle} type="email" placeholder="you@example.com" value={form.email} onChange={set('email')} />

              <label style={labelStyle}>Subject</label>
              <input style={inputStyle} placeholder="What is this about?" value={form.subject} onChange={set('subject')} />

              <label style={labelStyle}>Message *</label>
              <textarea
                style={{ ...inputStyle, height: 120, resize: 'vertical' }}
                placeholder="Your message..."
                value={form.message}
                onChange={set('message')}
              />

              <button
                onClick={handleSubmit}
                disabled={loading}
                style={{
                  width: '100%', padding: 12, background: loading ? '#E5E7EB' : '#0A0A0A',
                  color: loading ? '#9CA3AF' : '#FFFFFF', border: 'none', borderRadius: 8,
                  fontSize: 14, fontWeight: 700, cursor: loading ? 'not-allowed' : 'pointer',
                  fontFamily: 'inherit',
                }}
              >
                {loading ? 'Sending…' : 'Send Message →'}
              </button>
            </div>
          )}
        </div>
      </div>

      <style>{`
        @media (max-width: 640px) {
          .contact-grid-responsive {
            grid-template-columns: 1fr !important;
          }
        }
      `}</style>
    </InfoPageLayout>
  );
}
