import { useState, useEffect, useCallback } from 'react';
import { ChevronDown, Plus, X, Zap, Bell, Shield, AlertTriangle, CheckCircle, RefreshCw } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import * as Select from '@radix-ui/react-select';

const monoSm = { fontFamily: "'JetBrains Mono', monospace", fontSize: 11 };

const panel = {
  background: 'var(--bg-surface)',
  border: '1px solid var(--border-color)',
  borderRadius: 8,
};

const COINS     = ['BTC', 'ETH', 'SOL', 'BNB', 'ADA', 'XRP', 'DOGE', 'AVAX', 'MATIC', 'LINK'];
const METRICS   = ['RSI', 'Sentiment Score', 'Anomaly Score', 'Price Change%', 'Volume Change%'];
const OPERATORS = ['>', '<', '>=', '<=', '='];
const SEVERITIES = ['low', 'medium', 'high', 'critical'];

const SEV_COLOR = {
  low:      { bg: 'var(--bg-hover)', color: 'var(--text-secondary)' },
  medium:   { bg: '#FEF3C7',         color: '#92400E' },
  high:     { bg: '#FEE2E2',         color: '#991B1B' },
  critical: { bg: '#450A0A',         color: '#FCA5A5' },
};

function Toggle({ on, onToggle, small }) {
  const w = small ? 34 : 40, h = small ? 18 : 22, knob = h - 6;
  return (
    <button
      onClick={onToggle}
      style={{
        width: w, height: h, borderRadius: h / 2, border: 'none', cursor: 'pointer', padding: 0,
        position: 'relative', flexShrink: 0,
        background: on ? 'var(--accent)' : 'var(--border-color)', transition: 'background 0.2s',
      }}
    >
      <span style={{
        position: 'absolute', top: 3, left: on ? w - knob - 3 : 3,
        width: knob, height: knob, borderRadius: '50%', background: '#FFFFFF',
        boxShadow: '0 1px 3px rgba(0,0,0,0.3)', transition: 'left 0.2s',
      }} />
    </button>
  );
}

function NxSelect({ value, onValueChange, options, width = 180, placeholder }) {
  return (
    <Select.Root value={value} onValueChange={onValueChange}>
      <Select.Trigger style={{
        width, display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '8px 12px', background: 'var(--input-bg)', border: '1px solid var(--border-color)',
        borderRadius: 6, fontSize: 13, color: 'var(--text-primary)', cursor: 'pointer',
        outline: 'none', fontFamily: 'inherit',
      }}>
        <Select.Value placeholder={placeholder || 'Select…'} />
        <Select.Icon><ChevronDown size={13} color="var(--text-secondary)" /></Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content position="popper" sideOffset={4} style={{
          background: 'var(--bg-surface)', border: '1px solid var(--border-color)', borderRadius: 8,
          padding: 4, boxShadow: 'var(--shadow)', zIndex: 500, minWidth: width,
        }}>
          <Select.Viewport>
            {options.map(o => (
              <Select.Item
                key={o} value={o}
                style={{ padding: '8px 12px', cursor: 'pointer', borderRadius: 4, fontSize: 13, color: 'var(--text-primary)', outline: 'none' }}
                onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-hover)'}
                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
              >
                <Select.ItemText>{o}</Select.ItemText>
              </Select.Item>
            ))}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}

function SaveStatus({ status }) {
  if (!status) return null;
  return (
    <AnimatePresence>
      <motion.div
        key={status}
        initial={{ opacity: 0, y: -4 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0 }}
        style={{
          display: 'flex', alignItems: 'center', gap: 6,
          fontSize: 13, padding: '8px 14px', borderRadius: 6,
          background: status === 'saved' ? '#DCFCE7' : status === 'error' ? '#FEE2E2' : 'var(--bg-hover)',
          color: status === 'saved' ? '#166534' : status === 'error' ? '#991B1B' : 'var(--text-primary)',
          border: `1px solid ${status === 'saved' ? '#BBF7D0' : status === 'error' ? '#FECACA' : 'var(--border-color)'}`,
        }}
      >
        {status === 'saving' && <RefreshCw size={13} style={{ animation: 'spin 1s linear infinite' }} />}
        {status === 'saved'  && <CheckCircle size={13} />}
        {status === 'error'  && <AlertTriangle size={13} />}
        {status === 'saving' ? 'Saving…' : status === 'saved' ? 'Configuration saved' : 'Failed to save'}
      </motion.div>
    </AnimatePresence>
  );
}

const DEFAULT_COIN = { enabled: true, min_score: 0.5, severity: 'medium' };

export default function AlertConfigPage() {
  const [loading,     setLoading]     = useState(true);
  const [saveStatus,  setSaveStatus]  = useState(null);
  const [testStatus,  setTestStatus]  = useState({});   // { BTC: 'sending' | 'sent' | 'error' }
  const [sens,        setSens]        = useState(7);
  const [coinCfg,     setCoinCfg]     = useState(Object.fromEntries(COINS.map(c => [c, { ...DEFAULT_COIN }])));
  const [conditions,  setConditions]  = useState([]);

  const sensLabel = sens <= 2 ? 'Low' : sens <= 5 ? 'Medium' : sens <= 8 ? 'High' : 'Max';
  const sensColor = sens <= 2 ? '#3B82F6' : sens <= 5 ? '#F59E0B' : sens <= 8 ? '#EF4444' : '#7C3AED';

  const token = () => sessionStorage.getItem('nexus_token');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('http://localhost:8000/alert-config/config', {
        headers: { Authorization: `Bearer ${token()}` },
      });
      if (!res.ok) throw new Error();
      const data = await res.json();

      setSens(Math.round(data.sensitivity || 7));

      const merged = {};
      COINS.forEach(c => {
        const remote = data.coin_configs?.[c] || {};
        merged[c] = {
          enabled:   remote.enabled   ?? true,
          min_score: remote.min_score ?? 0.5,
          severity:  remote.severity  ?? 'medium',
        };
      });
      setCoinCfg(merged);

      const sigs = (data.custom_signals || []).map((s, i) => ({ ...s, id: i + 1 }));
      setConditions(sigs.length ? sigs : []);
    } catch {
      // keep defaults
    }
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function save() {
    setSaveStatus('saving');
    try {
      const coin_configs = {};
      COINS.forEach(c => {
        coin_configs[c] = {
          enabled:   coinCfg[c].enabled,
          min_score: parseFloat(coinCfg[c].min_score),
          severity:  coinCfg[c].severity,
        };
      });
      const custom_signals = conditions
        .filter(c => c.value !== '' && c.value !== undefined)
        .map(({ indicator, operator, value }) => ({ indicator, operator, value: parseFloat(value) }));

      const res = await fetch('http://localhost:8000/alert-config/config', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token()}` },
        body: JSON.stringify({ sensitivity: sens, coin_configs, custom_signals }),
      });
      if (!res.ok) throw new Error();
      setSaveStatus('saved');
      setTimeout(() => setSaveStatus(null), 3000);
    } catch {
      setSaveStatus('error');
      setTimeout(() => setSaveStatus(null), 4000);
    }
  }

  async function testAlert(coin) {
    setTestStatus(p => ({ ...p, [coin]: 'sending' }));
    try {
      const res = await fetch('http://localhost:8000/alert-config/test-alert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token()}` },
        body: JSON.stringify({ coin, severity: coinCfg[coin].severity, score: 0.85 }),
      });
      if (!res.ok) throw new Error();
      setTestStatus(p => ({ ...p, [coin]: 'sent' }));
      setTimeout(() => setTestStatus(p => ({ ...p, [coin]: null })), 3000);
    } catch {
      setTestStatus(p => ({ ...p, [coin]: 'error' }));
      setTimeout(() => setTestStatus(p => ({ ...p, [coin]: null })), 3000);
    }
  }

  function enableAll()  { setCoinCfg(p => Object.fromEntries(COINS.map(c => [c, { ...p[c], enabled: true }]))); }
  function disableAll() { setCoinCfg(p => Object.fromEntries(COINS.map(c => [c, { ...p[c], enabled: false }]))); }
  function resetAll()   { setCoinCfg(Object.fromEntries(COINS.map(c => [c, { ...DEFAULT_COIN }]))); setSens(7); }

  function addCond()          { setConditions(p => [...p, { id: Date.now(), indicator: 'RSI', operator: '>', value: '' }]); }
  function removeCond(id)     { setConditions(p => p.filter(c => c.id !== id)); }
  function setCond(id, k, v)  { setConditions(p => p.map(c => c.id === id ? { ...c, [k]: v } : c)); }

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: 32, color: 'var(--text-secondary)' }}>
        <RefreshCw size={16} style={{ animation: 'spin 1s linear infinite' }} />
        Loading alert configuration…
      </div>
    );
  }

  return (
    <div>
      {/* Header */}
      <h2 style={{ fontSize: 22, fontWeight: 700, color: 'var(--text-primary)', fontFamily: "'Syne', sans-serif", margin: 0 }}>
        Alert Configuration
      </h2>
      <p style={{ fontSize: 14, color: 'var(--text-secondary)', marginTop: 4, marginBottom: 0 }}>
        Tune sensitivity, per-coin rules, and custom signal conditions
      </p>
      <div style={{ height: 1, background: 'var(--border-color)', margin: '20px 0' }} />

      {/* Stats row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginBottom: 20 }}>
        {[
          { icon: Zap,          label: 'Sensitivity',     value: `${sens}/10 — ${sensLabel}`, color: sensColor },
          { icon: Bell,         label: 'Active Coins',    value: `${COINS.filter(c => coinCfg[c].enabled).length}/${COINS.length}` },
          { icon: Shield,       label: 'Custom Signals',  value: conditions.length },
        ].map(({ icon: Icon, label, value, color }) => (
          <div key={label} style={{ ...panel, padding: '16px 18px', display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ width: 36, height: 36, borderRadius: 8, background: 'var(--bg-hover)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <Icon size={16} color={color || 'var(--text-secondary)'} />
            </div>
            <div>
              <div style={{ ...monoSm, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>{label}</div>
              <div style={{ fontSize: 15, fontWeight: 700, color: color || 'var(--text-primary)', marginTop: 2 }}>{value}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Sensitivity */}
      <div style={{ ...panel, padding: 24, marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
          <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)' }}>Anomaly Sensitivity</div>
          <div style={{ ...monoSm, background: 'var(--bg-hover)', border: '1px solid var(--border-color)', borderRadius: 20, padding: '4px 12px', color: sensColor, fontWeight: 700, fontSize: 12 }}>
            {sens} — {sensLabel}
          </div>
        </div>
        <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 14 }}>
          Controls how sensitive anomaly detection is. High values trigger more alerts; low values only flag severe events.
        </div>
        <input
          type="range" min={1} max={10} value={sens}
          onChange={e => setSens(+e.target.value)}
          style={{ width: '100%', accentColor: sensColor, cursor: 'pointer', height: 4 }}
        />
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8 }}>
          {[1,2,3,4,5,6,7,8,9,10].map(n => (
            <span key={n} style={{ ...monoSm, color: n === sens ? sensColor : 'var(--text-muted)', fontWeight: n === sens ? 700 : 400 }}>{n}</span>
          ))}
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
          <span style={{ ...monoSm, color: 'var(--text-muted)' }}>Fewer alerts</span>
          <span style={{ ...monoSm, color: 'var(--text-muted)' }}>More alerts</span>
        </div>
      </div>

      {/* Per-coin table */}
      <div style={{ ...panel, marginBottom: 20, overflow: 'hidden' }}>
        <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)' }}>Per-Coin Configuration</div>
          <div style={{ display: 'flex', gap: 8 }}>
            {[['Enable All', enableAll], ['Disable All', disableAll], ['Reset', resetAll]].map(([label, fn]) => (
              <button key={label} onClick={fn} style={{
                padding: '6px 12px', borderRadius: 6, border: '1px solid var(--border-color)',
                background: 'transparent', fontSize: 12, cursor: 'pointer', color: 'var(--text-secondary)',
                fontFamily: 'inherit',
              }}>{label}</button>
            ))}
          </div>
        </div>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ background: 'var(--bg-hover)', borderBottom: '1px solid var(--border-color)' }}>
              {['COIN', 'ENABLE', 'MIN SCORE', 'MIN SEVERITY', 'TEST'].map(h => (
                <th key={h} style={{ ...monoSm, padding: '9px 16px', textAlign: 'left', color: 'var(--text-muted)', fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.04em' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {COINS.map(c => {
              const cfg = coinCfg[c];
              const ts  = testStatus[c];
              return (
                <tr key={c} style={{ borderBottom: '1px solid var(--border-color)', opacity: cfg.enabled ? 1 : 0.5, transition: 'opacity 0.2s' }}>
                  <td style={{ padding: '10px 16px' }}>
                    <span style={{ ...monoSm, fontWeight: 700, fontSize: 12, background: 'var(--bg-hover)', padding: '3px 8px', borderRadius: 4, color: 'var(--text-primary)' }}>{c}</span>
                  </td>
                  <td style={{ padding: '10px 16px' }}>
                    <Toggle on={cfg.enabled} onToggle={() => setCoinCfg(p => ({ ...p, [c]: { ...p[c], enabled: !p[c].enabled } }))} small />
                  </td>
                  <td style={{ padding: '10px 16px' }}>
                    <input
                      type="number" min={0} max={1} step={0.05} value={cfg.min_score}
                      onChange={e => setCoinCfg(p => ({ ...p, [c]: { ...p[c], min_score: e.target.value } }))}
                      style={{
                        width: 76, padding: '6px 10px', fontSize: 13, borderRadius: 6,
                        border: '1px solid var(--border-color)', background: 'var(--input-bg)',
                        color: 'var(--text-primary)', fontFamily: 'inherit', outline: 'none',
                      }}
                    />
                  </td>
                  <td style={{ padding: '10px 16px' }}>
                    <NxSelect
                      value={cfg.severity}
                      onValueChange={v => setCoinCfg(p => ({ ...p, [c]: { ...p[c], severity: v } }))}
                      options={SEVERITIES}
                      width={115}
                    />
                  </td>
                  <td style={{ padding: '10px 16px' }}>
                    <button
                      onClick={() => testAlert(c)}
                      disabled={ts === 'sending'}
                      style={{
                        padding: '5px 10px', borderRadius: 6, fontSize: 12,
                        border: '1px solid var(--border-color)', cursor: ts === 'sending' ? 'wait' : 'pointer',
                        background: ts === 'sent' ? '#DCFCE7' : ts === 'error' ? '#FEE2E2' : 'transparent',
                        color: ts === 'sent' ? '#166534' : ts === 'error' ? '#991B1B' : 'var(--text-secondary)',
                        fontFamily: 'inherit', transition: 'all 0.2s',
                      }}
                    >
                      {ts === 'sending' ? '…' : ts === 'sent' ? 'Sent!' : ts === 'error' ? 'Error' : 'Test'}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Custom signal conditions */}
      <div style={{ ...panel, padding: 24, marginBottom: 24 }}>
        <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 4 }}>Custom Signal Conditions</div>
        <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 16 }}>
          Trigger an alert when <strong>all</strong> of these conditions are simultaneously true.
        </div>

        {conditions.length === 0 && (
          <div style={{ textAlign: 'center', padding: '20px 0', color: 'var(--text-muted)', fontSize: 13, border: '1px dashed var(--border-color)', borderRadius: 6, marginBottom: 12 }}>
            No custom conditions. Add one below.
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 12 }}>
          {conditions.map((cond, i) => (
            <motion.div
              key={cond.id}
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 12px', border: '1px solid var(--border-color)', borderRadius: 6, background: 'var(--bg-hover)' }}
            >
              <span style={{ ...monoSm, color: 'var(--text-muted)', minWidth: 20 }}>#{i + 1}</span>
              <NxSelect value={cond.indicator} onValueChange={v => setCond(cond.id, 'indicator', v)} options={METRICS} width={165} />
              <NxSelect value={cond.operator}  onValueChange={v => setCond(cond.id, 'operator',  v)} options={OPERATORS} width={72} />
              <input
                type="number" placeholder="Value"
                value={cond.value}
                onChange={e => setCond(cond.id, 'value', e.target.value)}
                style={{
                  width: 90, padding: '8px 10px', fontSize: 13, borderRadius: 6,
                  border: '1px solid var(--border-color)', background: 'var(--input-bg)',
                  color: 'var(--text-primary)', fontFamily: 'inherit', outline: 'none',
                }}
              />
              <button
                onClick={() => removeCond(cond.id)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: 4, lineHeight: 1, marginLeft: 'auto' }}
              >
                <X size={14} />
              </button>
            </motion.div>
          ))}
        </div>

        <button
          onClick={addCond}
          style={{
            display: 'flex', alignItems: 'center', gap: 6,
            padding: '8px 14px', background: 'transparent', border: '1px solid var(--border-color)',
            borderRadius: 6, fontSize: 13, cursor: 'pointer', color: 'var(--text-primary)',
            fontFamily: 'inherit',
          }}
        >
          <Plus size={14} /> Add Condition
        </button>
      </div>

      {/* Save row */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 32 }}>
        <SaveStatus status={saveStatus} />
        <div style={{ marginLeft: 'auto' }}>
          <button
            onClick={save}
            disabled={saveStatus === 'saving'}
            style={{
              padding: '10px 24px', background: 'var(--accent)', color: 'var(--btn-primary-fg)',
              border: 'none', borderRadius: 8, fontSize: 14, fontWeight: 600,
              cursor: saveStatus === 'saving' ? 'wait' : 'pointer', fontFamily: 'inherit',
              opacity: saveStatus === 'saving' ? 0.7 : 1, transition: 'opacity 0.2s',
            }}
          >
            {saveStatus === 'saving' ? 'Saving…' : 'Save Configuration'}
          </button>
        </div>
      </div>

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
