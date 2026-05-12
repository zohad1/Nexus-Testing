import { useState } from 'react';
import { Download } from 'lucide-react';
import * as Dialog from '@radix-ui/react-dialog';
import { useToast } from '../../hooks/useToast';

const inputStyle = {
  width: '100%', padding: '10px 14px', background: '#FFFFFF',
  border: '1px solid rgba(0,0,0,0.15)', borderRadius: 6,
  fontSize: 14, color: '#0A0A0A', outline: 'none', boxSizing: 'border-box', fontFamily: 'inherit',
};
const panel        = { background: '#FFFFFF', border: '1px solid rgba(0,0,0,0.08)', borderRadius: 8 };
const sectionTitle = { fontSize: 22, fontWeight: 700, color: '#0A0A0A', fontFamily: "'Syne', sans-serif", margin: 0 };
const sectionSub   = { fontSize: 14, color: '#4B5563', marginTop: 4, marginBottom: 0 };
const divider      = { height: 1, background: 'rgba(0,0,0,0.08)', margin: '20px 0' };

function Toggle({ on, onToggle }) {
  const w = 40, h = 22, knob = 16;
  return (
    <button onClick={onToggle} style={{
      width: w, height: h, borderRadius: h / 2, border: 'none', cursor: 'pointer', padding: 0,
      position: 'relative', flexShrink: 0,
      background: on ? '#0A0A0A' : 'rgba(0,0,0,0.12)', transition: 'background 0.2s',
    }}>
      <span style={{
        position: 'absolute', top: 3, left: on ? w - knob - 3 : 3,
        width: knob, height: knob, borderRadius: '50%', background: '#FFFFFF',
        boxShadow: '0 1px 3px rgba(0,0,0,0.2)', transition: 'left 0.2s',
      }} />
    </button>
  );
}

function PillGroup({ options, active, onSelect }) {
  return (
    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
      {options.map(o => (
        <button key={o} onClick={() => onSelect(o)} style={{
          padding: '6px 14px', borderRadius: 20,
          border: active === o ? 'none' : '1px solid rgba(0,0,0,0.12)',
          background: active === o ? '#0A0A0A' : '#F1F3F5',
          color: active === o ? '#FFFFFF' : '#4B5563',
          fontSize: 13, cursor: 'pointer', fontWeight: active === o ? 600 : 400, transition: 'all 0.12s',
        }}>{o}</button>
      ))}
    </div>
  );
}

export default function DataPage() {
  const { toast }                              = useToast();
  const [analytics,    setAnalytics]           = useState(true);
  const [cookies,      setCookies]             = useState('Functional');
  const [deleteOpen,   setDeleteOpen]          = useState(false);
  const [deleteInput,  setDeleteInput]         = useState('');

  return (
    <div>
      <h2 style={sectionTitle}>Data & Privacy</h2>
      <p style={sectionSub}>Control your data, analytics, and account deletion</p>
      <div style={divider} />

      {/* Export */}
      <div style={{ ...panel, padding: 24, marginBottom: 20 }}>
        <div style={{ fontSize: 15, fontWeight: 600, color: '#0A0A0A', marginBottom: 4 }}>Export Your Data</div>
        <div style={{ fontSize: 13, color: '#4B5563', marginBottom: 16 }}>
          Download all your data including portfolio, alerts, settings, and activity
        </div>
        <button
          onClick={() => toast.success('Export started', 'Your data export is being prepared.')}
          style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '9px 16px', background: 'none', border: '1px solid rgba(0,0,0,0.15)', borderRadius: 6, fontSize: 13, cursor: 'pointer', color: '#0A0A0A' }}
        >
          <Download size={14} /> Download My Data
        </button>
      </div>

      {/* Analytics */}
      <div style={{ ...panel, padding: 20, marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: 14, fontWeight: 500, color: '#0A0A0A' }}>Anonymous usage analytics</div>
            <div style={{ fontSize: 12, color: '#4B5563', marginTop: 2 }}>Help us improve NEXUS by sharing anonymous usage data</div>
          </div>
          <Toggle on={analytics} onToggle={() => setAnalytics(p => !p)} />
        </div>
      </div>

      {/* Cookie Preferences */}
      <div style={{ ...panel, padding: 20, marginBottom: 20 }}>
        <div style={{ fontSize: 14, fontWeight: 600, color: '#0A0A0A', marginBottom: 12 }}>Cookie Preferences</div>
        <PillGroup options={['Necessary Only', 'Functional', 'All']} active={cookies} onSelect={setCookies} />
      </div>

      {/* Danger Zone */}
      <div style={{ border: '1px solid rgba(220,38,38,0.2)', background: 'rgba(220,38,38,0.02)', borderRadius: 8, padding: 24 }}>
        <div style={{ fontSize: 16, fontWeight: 700, color: '#DC2626', marginBottom: 8 }}>Danger Zone</div>
        <div style={{ fontSize: 13, color: '#4B5563', marginBottom: 16 }}>
          Once you delete your account, there is no going back. Please be certain.
        </div>
        <button
          onClick={() => setDeleteOpen(true)}
          style={{ padding: '9px 18px', background: 'transparent', border: '1px solid #DC2626', borderRadius: 6, color: '#DC2626', fontSize: 13, cursor: 'pointer', fontWeight: 500 }}
          onMouseEnter={e => e.currentTarget.style.background = 'rgba(220,38,38,0.06)'}
          onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
        >
          Delete Account
        </button>
      </div>

      <Dialog.Root open={deleteOpen} onOpenChange={setDeleteOpen}>
        <Dialog.Portal>
          <Dialog.Overlay style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.3)', zIndex: 1000 }} />
          <Dialog.Content style={{
            position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%,-50%)',
            background: '#FFFFFF', borderRadius: 12, boxShadow: '0 8px 40px rgba(0,0,0,0.14)',
            padding: 28, width: 420, zIndex: 1001,
          }}>
            <Dialog.Title style={{ margin: '0 0 8px', fontSize: 18, fontWeight: 700, color: '#0A0A0A', fontFamily: "'Syne',sans-serif" }}>
              Delete Account
            </Dialog.Title>
            <Dialog.Description style={{ margin: '0 0 16px', fontSize: 13, color: '#4B5563', lineHeight: 1.6 }}>
              This action cannot be undone. All your data will be permanently deleted. Type <strong>DELETE</strong> to confirm.
            </Dialog.Description>
            <input
              value={deleteInput} onChange={e => setDeleteInput(e.target.value)} placeholder="Type DELETE"
              style={{ ...inputStyle, marginBottom: 20, borderColor: deleteInput && deleteInput !== 'DELETE' ? '#DC2626' : 'rgba(0,0,0,0.15)' }}
            />
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <Dialog.Close asChild>
                <button style={{ padding: '10px 18px', background: 'none', border: '1px solid rgba(0,0,0,0.15)', borderRadius: 6, fontSize: 13, cursor: 'pointer', color: '#0A0A0A' }}>Cancel</button>
              </Dialog.Close>
              <button
                disabled={deleteInput !== 'DELETE'}
                style={{
                  padding: '10px 18px', background: '#DC2626', color: '#FFFFFF', border: 'none', borderRadius: 6,
                  fontSize: 13, fontWeight: 600, cursor: deleteInput === 'DELETE' ? 'pointer' : 'default',
                  opacity: deleteInput === 'DELETE' ? 1 : 0.4,
                }}
              >
                Delete My Account
              </button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
