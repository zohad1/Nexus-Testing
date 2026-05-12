import { useState, useEffect, useCallback } from 'react';
import { ChevronDown, Monitor, Mail as MailIcon, Smartphone, Send, CheckCircle, AlertCircle, Loader } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import * as Select from '@radix-ui/react-select';
import api from '../../lib/api';

const inputStyle = {
  width: '100%', padding: '10px 14px', background: '#FFFFFF',
  border: '1px solid rgba(0,0,0,0.15)', borderRadius: 6,
  fontSize: 14, color: '#0A0A0A', outline: 'none', boxSizing: 'border-box', fontFamily: 'inherit',
};
const panel        = { background: '#FFFFFF', border: '1px solid rgba(0,0,0,0.08)', borderRadius: 8 };
const sectionTitle = { fontSize: 22, fontWeight: 700, color: '#0A0A0A', fontFamily: "'Syne', sans-serif", margin: 0 };
const sectionSub   = { fontSize: 14, color: '#4B5563', marginTop: 4, marginBottom: 0 };
const divider      = { height: 1, background: 'rgba(0,0,0,0.08)', margin: '20px 0' };

function Label({ children }) {
  return <div style={{ fontSize: 12, color: '#4B5563', marginBottom: 6, fontWeight: 500 }}>{children}</div>;
}

function Toggle({ on, onToggle, small, disabled }) {
  const w = small ? 34 : 40, h = small ? 18 : 22, knob = h - 6;
  return (
    <button
      onClick={disabled ? undefined : onToggle}
      style={{
        width: w, height: h, borderRadius: h / 2, border: 'none', cursor: disabled ? 'not-allowed' : 'pointer',
        padding: 0, position: 'relative', flexShrink: 0, opacity: disabled ? 0.4 : 1,
        background: on ? '#0A0A0A' : 'rgba(0,0,0,0.12)', transition: 'background 0.2s',
      }}
    >
      <span style={{
        position: 'absolute', top: 3, left: on ? w - knob - 3 : 3,
        width: knob, height: knob, borderRadius: '50%', background: '#FFFFFF',
        boxShadow: '0 1px 3px rgba(0,0,0,0.2)', transition: 'left 0.2s',
      }} />
    </button>
  );
}

function NxSelect({ value, onValueChange, options, width = 180 }) {
  return (
    <Select.Root value={value} onValueChange={onValueChange}>
      <Select.Trigger style={{
        width, display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '9px 12px', background: '#FFFFFF', border: '1px solid rgba(0,0,0,0.15)',
        borderRadius: 6, fontSize: 13, color: '#0A0A0A', cursor: 'pointer', outline: 'none', fontFamily: 'inherit',
      }}>
        <Select.Value />
        <Select.Icon><ChevronDown size={13} color="#4B5563" /></Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content position="popper" sideOffset={4} style={{
          background: '#FFFFFF', border: '1px solid rgba(0,0,0,0.1)', borderRadius: 8, padding: 4,
          boxShadow: '0 4px 20px rgba(0,0,0,0.1)', zIndex: 500, minWidth: width,
        }}>
          <Select.Viewport>
            {options.map(o => (
              <Select.Item key={o.value} value={o.value} style={{
                padding: '8px 12px', cursor: 'pointer', borderRadius: 4, fontSize: 13, color: '#0A0A0A', outline: 'none',
              }}
                onMouseEnter={e => e.currentTarget.style.background = '#F8F9FA'}
                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
              >
                <Select.ItemText>{o.label}</Select.ItemText>
              </Select.Item>
            ))}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}

const ALERT_ROWS = [
  { key: 'critical',  label: 'Critical Anomaly' },
  { key: 'high',      label: 'High Anomaly' },
  { key: 'sentiment', label: 'Sentiment Alert' },
  { key: 'forecast',  label: 'Forecast Signal' },
  { key: 'portfolio', label: 'Portfolio Drop' },
  { key: 'weekly',    label: 'Weekly Digest' },
];

const CHANNELS = [
  { id: 'inapp', label: 'In-App',    Icon: Monitor    },
  { id: 'email', label: 'Email',     Icon: MailIcon   },
  { id: 'sms',   label: 'SMS',       Icon: Smartphone },
];

const SEV_OPTS = [
  { value: 'all',      label: 'All alerts' },
  { value: 'high',     label: 'High & Critical' },
  { value: 'critical', label: 'Critical only' },
];

const TZ_OPTS = [
  'UTC', 'America/New_York', 'America/Chicago', 'America/Los_Angeles',
  'Europe/London', 'Europe/Paris', 'Europe/Berlin', 'Asia/Dubai',
  'Asia/Karachi', 'Asia/Kolkata', 'Asia/Tokyo', 'Asia/Shanghai',
  'Australia/Sydney',
].map(v => ({ value: v, label: v }));

const DEFAULT_PREFS = {
  inapp:       { critical: true,  high: true,  sentiment: true,  forecast: true,  portfolio: true,  weekly: true  },
  email:       { critical: true,  high: true,  sentiment: false, forecast: false, portfolio: false, weekly: false },
  sms:         { critical: false, high: false, sentiment: false, forecast: false, portfolio: false, weekly: false },
  quiet_hours: { enabled: false, start: '22:00', end: '08:00', timezone: 'UTC' },
  min_severity:{ inapp: 'all', email: 'high', sms: 'critical' },
};

function flattenPrefs(prefs) {
  const flat = {};
  for (const ch of ['inapp', 'email', 'sms']) {
    for (const row of ALERT_ROWS) {
      flat[`notif_${ch}_${row.key}`] = prefs[ch][row.key];
    }
  }
  flat.quiet_hours_enabled  = prefs.quiet_hours.enabled;
  flat.quiet_hours_start    = prefs.quiet_hours.start;
  flat.quiet_hours_end      = prefs.quiet_hours.end;
  flat.quiet_hours_timezone = prefs.quiet_hours.timezone;
  flat.min_severity_inapp   = prefs.min_severity.inapp;
  flat.min_severity_email   = prefs.min_severity.email;
  flat.min_severity_sms     = prefs.min_severity.sms;
  return flat;
}

export default function NotifsPage() {
  const [prefs,    setPrefs]    = useState(DEFAULT_PREFS);
  const [loading,  setLoading]  = useState(true);
  const [saving,   setSaving]   = useState(false);
  const [saveMsg,  setSaveMsg]  = useState(null); // {type:'success'|'error', text}
  const [testState, setTestState] = useState('idle'); // idle | sending | sent | error

  useEffect(() => {
    api.get('/notification-prefs/preferences')
      .then(r => {
        const d = r.data;
        setPrefs({
          inapp:        d.inapp        || DEFAULT_PREFS.inapp,
          email:        d.email        || DEFAULT_PREFS.email,
          sms:          d.sms          || DEFAULT_PREFS.sms,
          quiet_hours:  d.quiet_hours  || DEFAULT_PREFS.quiet_hours,
          min_severity: d.min_severity || DEFAULT_PREFS.min_severity,
        });
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleSave = useCallback(async () => {
    setSaving(true);
    setSaveMsg(null);
    try {
      await api.patch('/notification-prefs/preferences', flattenPrefs(prefs));
      setSaveMsg({ type: 'success', text: 'Preferences saved.' });
    } catch {
      setSaveMsg({ type: 'error', text: 'Failed to save. Try again.' });
    } finally {
      setSaving(false);
      setTimeout(() => setSaveMsg(null), 3000);
    }
  }, [prefs]);

  const handleTestEmail = useCallback(async () => {
    setTestState('sending');
    try {
      await api.post('/notification-prefs/test-email');
      setTestState('sent');
    } catch {
      setTestState('error');
    } finally {
      setTimeout(() => setTestState('idle'), 4000);
    }
  }, []);

  function toggleRow(ch, key) {
    setPrefs(p => ({ ...p, [ch]: { ...p[ch], [key]: !p[ch][key] } }));
  }

  function setQH(field, value) {
    setPrefs(p => ({ ...p, quiet_hours: { ...p.quiet_hours, [field]: value } }));
  }

  function setMinSev(ch, value) {
    setPrefs(p => ({ ...p, min_severity: { ...p.min_severity, [ch]: value } }));
  }

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '40px 0', color: '#9CA3AF' }}>
        <Loader size={16} style={{ animation: 'spin 1s linear infinite' }} />
        <span style={{ fontSize: 14 }}>Loading preferences…</span>
      </div>
    );
  }

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
        <div>
          <h2 style={sectionTitle}>Notifications</h2>
          <p style={sectionSub}>Configure how and when you receive alerts</p>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          {/* Test Email button */}
          <button
            onClick={handleTestEmail}
            disabled={testState === 'sending'}
            style={{
              display: 'flex', alignItems: 'center', gap: 6,
              padding: '9px 16px', borderRadius: 6, border: '1px solid rgba(0,0,0,0.15)',
              background: '#FFFFFF', fontSize: 13, fontWeight: 600, cursor: 'pointer',
              color: testState === 'sent' ? '#16A34A' : testState === 'error' ? '#DC2626' : '#0A0A0A',
              fontFamily: 'inherit',
            }}
          >
            {testState === 'sending' ? <Loader size={13} style={{ animation: 'spin 1s linear infinite' }} /> :
             testState === 'sent'    ? <CheckCircle size={13} /> :
             testState === 'error'   ? <AlertCircle size={13} /> :
             <Send size={13} />}
            {testState === 'sending' ? 'Sending…' :
             testState === 'sent'    ? 'Email sent!' :
             testState === 'error'   ? 'Failed' :
             'Test Email'}
          </button>

          {/* Save button */}
          <button
            onClick={handleSave}
            disabled={saving}
            style={{
              display: 'flex', alignItems: 'center', gap: 6,
              padding: '9px 20px', borderRadius: 6, border: 'none',
              background: '#0A0A0A', color: '#FFFFFF', fontSize: 13,
              fontWeight: 700, cursor: saving ? 'not-allowed' : 'pointer',
              opacity: saving ? 0.7 : 1, fontFamily: 'inherit',
            }}
          >
            {saving ? <Loader size={13} style={{ animation: 'spin 1s linear infinite' }} /> : null}
            {saving ? 'Saving…' : 'Save Changes'}
          </button>
        </div>
      </div>

      {/* Save feedback */}
      <AnimatePresence>
        {saveMsg && (
          <motion.div
            initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
            style={{
              display: 'flex', alignItems: 'center', gap: 8, padding: '10px 14px',
              borderRadius: 6, marginTop: 12,
              background: saveMsg.type === 'success' ? 'rgba(22,163,74,0.06)' : 'rgba(220,38,38,0.06)',
              border: `1px solid ${saveMsg.type === 'success' ? 'rgba(22,163,74,0.2)' : 'rgba(220,38,38,0.2)'}`,
            }}
          >
            {saveMsg.type === 'success'
              ? <CheckCircle size={14} color="#16A34A" />
              : <AlertCircle size={14} color="#DC2626" />}
            <span style={{ fontSize: 13, color: saveMsg.type === 'success' ? '#16A34A' : '#DC2626' }}>
              {saveMsg.text}
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      <div style={divider} />

      {/* Channel toggle cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 16, marginBottom: 20 }}>
        {CHANNELS.map(ch => (
          <div key={ch.id} style={{ ...panel, padding: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <ch.Icon size={16} color="#4B5563" />
                <span style={{ fontSize: 14, fontWeight: 600, color: '#0A0A0A' }}>{ch.label}</span>
              </div>
            </div>
            <div style={{ height: 1, background: 'rgba(0,0,0,0.08)', marginBottom: 8 }} />
            {ALERT_ROWS.map((row, i) => (
              <div key={row.key} style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                padding: '9px 0', borderBottom: i < ALERT_ROWS.length - 1 ? '1px solid rgba(0,0,0,0.06)' : 'none',
              }}>
                <span style={{ fontSize: 12, color: '#0A0A0A' }}>{row.label}</span>
                <Toggle
                  on={prefs[ch.id][row.key]}
                  onToggle={() => toggleRow(ch.id, row.key)}
                  small
                />
              </div>
            ))}
          </div>
        ))}
      </div>

      {/* Quiet Hours */}
      <div style={{ ...panel, padding: 20, marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: prefs.quiet_hours.enabled ? 16 : 0 }}>
          <div>
            <div style={{ fontSize: 14, fontWeight: 600, color: '#0A0A0A' }}>Quiet Hours</div>
            <div style={{ fontSize: 12, color: '#4B5563', marginTop: 2 }}>Suppress non-critical alerts during this period</div>
          </div>
          <Toggle on={prefs.quiet_hours.enabled} onToggle={() => setQH('enabled', !prefs.quiet_hours.enabled)} small />
        </div>
        <AnimatePresence>
          {prefs.quiet_hours.enabled && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              style={{ overflow: 'hidden' }}
            >
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 16, alignItems: 'end' }}>
                <div>
                  <Label>From</Label>
                  <input
                    type="time" value={prefs.quiet_hours.start}
                    onChange={e => setQH('start', e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <Label>To</Label>
                  <input
                    type="time" value={prefs.quiet_hours.end}
                    onChange={e => setQH('end', e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <Label>Timezone</Label>
                  <NxSelect
                    value={prefs.quiet_hours.timezone}
                    onValueChange={v => setQH('timezone', v)}
                    options={TZ_OPTS}
                    width="100%"
                  />
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Minimum Severity */}
      <div style={{ ...panel, padding: 20 }}>
        <div style={{ fontSize: 14, fontWeight: 600, color: '#0A0A0A', marginBottom: 4 }}>Minimum Alert Severity</div>
        <div style={{ fontSize: 12, color: '#4B5563', marginBottom: 16 }}>Only send alerts at or above this severity per channel</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 16 }}>
          {CHANNELS.map(ch => (
            <div key={ch.id}>
              <Label>{ch.label} minimum</Label>
              <NxSelect
                value={prefs.min_severity[ch.id]}
                onValueChange={v => setMinSev(ch.id, v)}
                options={SEV_OPTS}
                width="100%"
              />
            </div>
          ))}
        </div>
      </div>

      <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
