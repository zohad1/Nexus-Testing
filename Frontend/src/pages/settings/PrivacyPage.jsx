import { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Download, Trash2, Shield, Cookie,
  AlertCircle, Check, Eye, EyeOff,
  RefreshCw,
} from 'lucide-react';

const monoSm = { fontFamily: "'JetBrains Mono', monospace", fontSize: 11 };

const COOKIE_OPTIONS = [
  {
    value: 'necessary',
    label: 'Necessary Only',
    desc:  'Session authentication and security cookies only. Required for the app to function.',
    items: ['Auth token', 'CSRF protection', 'Session state'],
  },
  {
    value: 'functional',
    label: 'Functional',
    desc:  'Includes necessary cookies plus preferences like theme, language, and layout settings.',
    items: ['Necessary cookies', 'Theme preferences', 'Layout settings', 'Language'],
  },
  {
    value: 'all',
    label: 'All Cookies',
    desc:  'Includes all cookies. Performance cookies help us understand how NEXUS is used.',
    items: ['Necessary cookies', 'Functional cookies', 'Performance metrics'],
  },
];

const PRIVACY_INFO = [
  {
    title: 'Data Storage',
    desc: 'Your data is stored on secure servers. Portfolio holdings, alerts, and account details are stored in an encrypted database. API keys are stored encrypted and never logged.',
  },
  {
    title: 'Data Sharing',
    desc: 'NEXUS does not sell or share your personal data with third parties. Price data is fetched from CoinGecko and Binance APIs. News sentiment uses NewsAPI. No personal data is shared with these providers.',
  },
  {
    title: 'Email Communications',
    desc: 'We send transactional emails such as login alerts, OTP codes, and anomaly notifications based on your notification preferences. You can disable these in Settings → Notifications.',
  },
  {
    title: 'Right to Deletion',
    desc: 'You can permanently delete your account and all associated data at any time using the Delete Account option below. This action is irreversible.',
  },
];

function StatusBanner({ type, children }) {
  const colors = {
    success: { bg: 'rgba(22,163,74,0.08)', border: 'rgba(22,163,74,0.2)', color: '#16A34A' },
    error:   { bg: 'rgba(220,38,38,0.06)',  border: 'rgba(220,38,38,0.2)',  color: '#DC2626' },
    info:    { bg: 'var(--bg-hover)',        border: 'var(--border-color)',  color: 'var(--text-secondary)' },
  };
  const c = colors[type] || colors.info;
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 8,
      background: c.bg, border: `1px solid ${c.border}`, borderRadius: 8,
      padding: '10px 14px', fontSize: 13, color: c.color, fontWeight: 600,
      marginBottom: 16,
    }}>
      {type === 'success' && <Check size={14} />}
      {type === 'error'   && <AlertCircle size={14} />}
      {children}
    </div>
  );
}

export default function PrivacyPage() {
  const navigate = useNavigate();
  const token    = () => sessionStorage.getItem('nexus_token');

  // Export
  const [exporting,     setExporting]     = useState(false);
  const [exportSuccess, setExportSuccess] = useState(false);
  const [exportError,   setExportError]   = useState('');

  // Cookie prefs
  const [cookiePref,  setCookiePref]  = useState(() => localStorage.getItem('nexus_cookie_pref') || 'functional');
  const [cookieSaved, setCookieSaved] = useState(false);

  // Delete flow: idle → confirm → done
  const [deleteStep,    setDeleteStep]    = useState('idle');
  const [deletePassword,setDeletePassword]= useState('');
  const [showPassword,  setShowPassword]  = useState(false);
  const [deleteInput,   setDeleteInput]   = useState('');
  const [deleteError,   setDeleteError]   = useState('');
  const [deleting,      setDeleting]      = useState(false);

  const handleExport = useCallback(async () => {
    setExporting(true);
    setExportSuccess(false);
    setExportError('');
    try {
      const res = await fetch('http://localhost:8000/users/export-data', {
        headers: { Authorization: `Bearer ${token()}` },
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Export failed');
      }
      const disposition = res.headers.get('Content-Disposition') || '';
      const match       = disposition.match(/filename=(.+)/);
      const filename    = match ? match[1].trim() : 'nexus_export.zip';
      const blob = await res.blob();
      const url  = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url; link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      setExportSuccess(true);
      setTimeout(() => setExportSuccess(false), 5000);
    } catch (err) {
      setExportError(err.message || 'Export failed');
      setTimeout(() => setExportError(''), 5000);
    } finally {
      setExporting(false);
    }
  }, []);

  const saveCookiePref = useCallback((pref) => {
    setCookiePref(pref);
    localStorage.setItem('nexus_cookie_pref', pref);
    setCookieSaved(true);
    setTimeout(() => setCookieSaved(false), 3000);
  }, []);

  const handleDeleteAccount = useCallback(async () => {
    if (deleteInput.trim().toUpperCase() !== 'DELETE') {
      setDeleteError('Type DELETE exactly to confirm');
      return;
    }
    setDeleting(true);
    setDeleteError('');
    try {
      const res = await fetch('http://localhost:8000/users/delete-account', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token()}` },
        body: JSON.stringify({ password: deletePassword, confirm_text: deleteInput }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setDeleteStep('done');
        sessionStorage.clear();
        localStorage.clear();
        setTimeout(() => navigate('/login'), 3000);
      } else {
        setDeleteError(data.detail || 'Deletion failed');
      }
    } catch {
      setDeleteError('Connection error. Try again.');
    } finally {
      setDeleting(false);
    }
  }, [deletePassword, deleteInput, navigate]);

  const resetDelete = useCallback(() => {
    setDeleteStep('idle');
    setDeletePassword('');
    setDeleteInput('');
    setDeleteError('');
    setShowPassword(false);
  }, []);

  // ── Styles ────────────────────────────────────────────────────────────
  const section = {
    background: 'var(--bg-surface)',
    border: '1px solid var(--border-color)',
    borderRadius: 10,
    padding: 28,
    marginBottom: 20,
  };

  const sectionTitle = {
    ...monoSm,
    fontWeight: 700,
    color: 'var(--text-muted)',
    textTransform: 'uppercase',
    letterSpacing: '0.10em',
    marginBottom: 20,
    paddingBottom: 12,
    borderBottom: '1px solid var(--border-color)',
    display: 'flex',
    alignItems: 'center',
    gap: 8,
  };

  const inputStyle = {
    width: '100%', padding: '10px 14px',
    border: '1px solid var(--border-color)', borderRadius: 8,
    fontSize: 14, color: 'var(--text-primary)', background: 'var(--input-bg)',
    outline: 'none', boxSizing: 'border-box', fontFamily: 'inherit',
  };

  const btnPrimary = {
    display: 'flex', alignItems: 'center', gap: 8,
    padding: '11px 24px', background: 'var(--accent)', color: 'var(--btn-primary-fg)',
    border: 'none', borderRadius: 8, fontSize: 14, fontWeight: 700,
    cursor: 'pointer', fontFamily: 'inherit',
  };

  if (deleteStep === 'done') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '60vh', textAlign: 'center', gap: 16 }}>
        <div style={{ width: 64, height: 64, borderRadius: '50%', background: 'rgba(22,163,74,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Check size={32} color="#16A34A" />
        </div>
        <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--text-primary)', fontFamily: "'Syne', sans-serif" }}>
          Account Deleted
        </div>
        <div style={{ fontSize: 14, color: 'var(--text-secondary)', maxWidth: 380, lineHeight: 1.7 }}>
          Your account and all associated data have been permanently deleted.
          A confirmation email has been sent. Redirecting to login…
        </div>
        <div style={{ ...monoSm, color: 'var(--text-muted)', marginTop: 8 }}>
          <RefreshCw size={12} style={{ display: 'inline', marginRight: 6, animation: 'spin 1.5s linear infinite' }} />
          Redirecting in 3 seconds…
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Header */}
      <h2 style={{ fontSize: 22, fontWeight: 700, color: 'var(--text-primary)', fontFamily: "'Syne', sans-serif", margin: '0 0 4px' }}>
        Data &amp; Privacy
      </h2>
      <p style={{ fontSize: 14, color: 'var(--text-secondary)', margin: '0 0 24px' }}>
        Control your data, privacy preferences, and account deletion
      </p>
      <div style={{ height: 1, background: 'var(--border-color)', marginBottom: 24 }} />

      {/* ── Data Export ─────────────────────────────────────────── */}
      <div style={section}>
        <div style={sectionTitle}>
          <Download size={13} /> Export Your Data
        </div>

        <p style={{ fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.7, marginTop: 0, marginBottom: 20 }}>
          Download a copy of all data NEXUS holds about your account. The export includes your profile,
          portfolio holdings, notification history, alert history, and account settings as a ZIP archive
          containing JSON and CSV files.
        </p>

        {/* What's included grid */}
        <div style={{
          background: 'var(--bg-hover)', borderRadius: 8, padding: '14px 16px', marginBottom: 20,
        }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 10 }}>
            What is included in the export:
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px 12px' }}>
            {[
              'Profile and account info',
              'Portfolio holdings (CSV)',
              'Notification history (200 recent)',
              'Anomaly alert history',
              'Report generation history',
              'Account preferences and settings',
            ].map((item) => (
              <div key={item} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--text-secondary)' }}>
                <Check size={11} color="#16A34A" strokeWidth={3} />
                {item}
              </div>
            ))}
          </div>
        </div>

        <AnimatePresence>
          {exportSuccess && (
            <motion.div key="success" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <StatusBanner type="success">Export downloaded successfully. Check your Downloads folder.</StatusBanner>
            </motion.div>
          )}
          {exportError && (
            <motion.div key="error" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <StatusBanner type="error">{exportError}</StatusBanner>
            </motion.div>
          )}
        </AnimatePresence>

        <button
          onClick={handleExport}
          disabled={exporting}
          style={{ ...btnPrimary, opacity: exporting ? 0.7 : 1, cursor: exporting ? 'wait' : 'pointer' }}
        >
          {exporting
            ? <><RefreshCw size={15} style={{ animation: 'spin 1s linear infinite' }} /> Preparing Export…</>
            : <><Download size={15} /> Download My Data</>
          }
        </button>
        <div style={{ ...monoSm, color: 'var(--text-muted)', marginTop: 10 }}>
          Export may take a few seconds. File includes all data up to the moment of export.
        </div>
      </div>

      {/* ── Cookie Preferences ──────────────────────────────────── */}
      <div style={section}>
        <div style={sectionTitle}>
          <Cookie size={13} /> Cookie Preferences
        </div>

        <p style={{ fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.7, marginTop: 0, marginBottom: 20 }}>
          Control which cookies NEXUS stores on your device. Necessary cookies are always active
          as they are required for authentication and security. Your preference is saved locally.
        </p>

        <AnimatePresence>
          {cookieSaved && (
            <motion.div key="cookie-saved" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <StatusBanner type="success">Cookie preferences saved</StatusBanner>
            </motion.div>
          )}
        </AnimatePresence>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {COOKIE_OPTIONS.map(opt => {
            const sel = cookiePref === opt.value;
            return (
              <button
                key={opt.value}
                onClick={() => saveCookiePref(opt.value)}
                style={{
                  display: 'flex', alignItems: 'flex-start', gap: 14,
                  padding: '16px 18px',
                  background: sel ? 'var(--bg-hover)' : 'var(--input-bg)',
                  border: `2px solid ${sel ? 'var(--accent)' : 'var(--border-color)'}`,
                  borderRadius: 10, cursor: 'pointer', textAlign: 'left', transition: 'all 0.15s',
                }}
              >
                {/* Radio dot */}
                <div style={{
                  width: 20, height: 20, borderRadius: '50%', flexShrink: 0, marginTop: 2,
                  border: `2px solid ${sel ? 'var(--accent)' : 'var(--border-color)'}`,
                  background: sel ? 'var(--accent)' : 'transparent',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                  {sel && <div style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--btn-primary-fg)' }} />}
                </div>

                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 14, fontWeight: 700, color: sel ? 'var(--text-primary)' : 'var(--text-secondary)', marginBottom: 4 }}>
                    {opt.label}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.5, marginBottom: 8 }}>
                    {opt.desc}
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {opt.items.map(item => (
                      <span key={item} style={{
                        background: 'var(--bg-hover)', border: '1px solid var(--border-color)',
                        borderRadius: 20, padding: '2px 10px',
                        ...monoSm, fontWeight: 600, color: 'var(--text-muted)',
                      }}>
                        {item}
                      </span>
                    ))}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── Privacy Information ──────────────────────────────────── */}
      <div style={section}>
        <div style={sectionTitle}>
          <Shield size={13} /> Privacy Information
        </div>
        {PRIVACY_INFO.map((item, i) => (
          <div key={item.title} style={{
            padding: '14px 0',
            borderBottom: i < PRIVACY_INFO.length - 1 ? '1px solid var(--border-color)' : 'none',
          }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 6 }}>
              {item.title}
            </div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.7 }}>
              {item.desc}
            </div>
          </div>
        ))}
      </div>

      {/* ── Danger Zone ──────────────────────────────────────────── */}
      <div style={{ ...section, border: '1px solid rgba(220,38,38,0.25)', marginBottom: 32 }}>
        <div style={{ ...sectionTitle, color: '#DC2626', borderColor: 'rgba(220,38,38,0.15)' }}>
          <AlertCircle size={13} color="#DC2626" /> Danger Zone
        </div>

        {deleteStep === 'idle' && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16 }}>
            <div>
              <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 4 }}>
                Delete My Account
              </div>
              <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                Permanently delete your account, portfolio, alerts, and all data. This cannot be undone.
              </div>
            </div>
            <button
              onClick={() => setDeleteStep('confirm')}
              style={{
                padding: '10px 18px', background: 'transparent', color: '#DC2626',
                border: '1px solid rgba(220,38,38,0.35)', borderRadius: 8,
                fontSize: 13, fontWeight: 700, cursor: 'pointer', flexShrink: 0, fontFamily: 'inherit',
              }}
            >
              Delete Account
            </button>
          </div>
        )}

        {deleteStep === 'confirm' && (
          <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
            <div style={{
              background: 'rgba(220,38,38,0.05)', border: '1px solid rgba(220,38,38,0.15)',
              borderRadius: 8, padding: '14px 16px', marginBottom: 20,
              fontSize: 13, color: '#DC2626', lineHeight: 1.7,
            }}>
              This will permanently delete your NEXUS account and erase: your profile, all portfolio
              holdings, all alerts, reports, and notification history. <strong>This action cannot be undone.</strong>
            </div>

            {/* Password */}
            <div style={{ marginBottom: 14 }}>
              <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)', display: 'block', marginBottom: 6 }}>
                Confirm Your Password
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={deletePassword}
                  onChange={e => setDeletePassword(e.target.value)}
                  placeholder="Enter your current password"
                  style={{ ...inputStyle, paddingRight: 44 }}
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(p => !p)}
                  style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', display: 'flex', padding: 0 }}
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            {/* Confirm text */}
            <div style={{ marginBottom: 20 }}>
              <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)', display: 'block', marginBottom: 6 }}>
                Type <span style={{ color: '#DC2626', fontFamily: 'monospace' }}>DELETE</span> to confirm
              </label>
              <input
                type="text"
                value={deleteInput}
                onChange={e => setDeleteInput(e.target.value)}
                placeholder="DELETE"
                style={{
                  ...inputStyle,
                  border: `1px solid ${deleteInput.toUpperCase() === 'DELETE' ? '#DC2626' : 'var(--border-color)'}`,
                  color: '#DC2626', fontFamily: "'JetBrains Mono', monospace",
                  fontSize: 15, fontWeight: 700, letterSpacing: 3,
                }}
              />
            </div>

            <AnimatePresence>
              {deleteError && (
                <motion.div key="del-err" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <StatusBanner type="error">{deleteError}</StatusBanner>
                </motion.div>
              )}
            </AnimatePresence>

            <div style={{ display: 'flex', gap: 12 }}>
              <button
                onClick={handleDeleteAccount}
                disabled={deleting || deleteInput.trim().toUpperCase() !== 'DELETE'}
                style={{
                  display: 'flex', alignItems: 'center', gap: 8,
                  padding: '11px 24px', borderRadius: 8, fontSize: 14, fontWeight: 700,
                  border: 'none', fontFamily: 'inherit',
                  background: (deleting || deleteInput.trim().toUpperCase() !== 'DELETE') ? 'var(--bg-hover)' : '#DC2626',
                  color:      (deleting || deleteInput.trim().toUpperCase() !== 'DELETE') ? 'var(--text-muted)' : '#FFFFFF',
                  cursor:     (deleting || deleteInput.trim().toUpperCase() !== 'DELETE') ? 'not-allowed' : 'pointer',
                  transition: 'all 0.2s',
                }}
              >
                {deleting
                  ? <><RefreshCw size={14} style={{ animation: 'spin 1s linear infinite' }} /> Deleting…</>
                  : <><Trash2 size={14} /> Permanently Delete Account</>
                }
              </button>
              <button
                onClick={resetDelete}
                style={{
                  padding: '11px 20px', background: 'transparent', color: 'var(--text-secondary)',
                  border: '1px solid var(--border-color)', borderRadius: 8, fontSize: 13,
                  cursor: 'pointer', fontFamily: 'inherit',
                }}
              >
                Cancel
              </button>
            </div>
          </motion.div>
        )}
      </div>

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
