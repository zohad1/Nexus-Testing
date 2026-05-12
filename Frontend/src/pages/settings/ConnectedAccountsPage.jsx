import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  RefreshCw, ExternalLink, Unlink,
  Eye, EyeOff, Check, AlertCircle,
  TrendingUp, ArrowRight, Loader,
} from 'lucide-react';
import usePlanStore from '../../store/usePlanStore';
import { exchangeAPI } from '../../lib/api';
import { useToast } from '../../hooks/useToast';

// Official Binance SVG logo
function BinanceLogo({ size = 32 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 126.61 126.61"
      xmlns="http://www.w3.org/2000/svg"
    >
      <g fill="#F3BA2F">
        <path d="m38.73 53.2 24.59-24.58 24.6 24.6 14.31-14.31L63.32 0 24.42 38.9z"/>
        <path d="M0 63.31l14.31-14.31 14.31 14.31-14.31 14.31z"/>
        <path d="m38.73 73.41 24.59 24.59 24.6-24.6 14.32 14.3-38.92 38.91-38.9-38.88z"/>
        <path d="M98 63.31l14.31-14.31 14.31 14.31-14.31 14.31z"/>
        <path d="m77.83 63.3-14.51-14.52-10.73 10.73-1.24 1.23-2.54 2.54 14.51 14.5 14.51-14.48z"/>
      </g>
    </svg>
  );
}

const sectionTitle = { fontSize: 22, fontWeight: 700, color: '#0A0A0A', fontFamily: "'Syne', sans-serif", margin: 0 };
const sectionSub   = { fontSize: 14, color: '#4B5563', marginTop: 4, marginBottom: 0 };
const divider      = { height: 1, background: 'rgba(0,0,0,0.08)', margin: '20px 0' };
const panel        = { background: '#FFFFFF', border: '1px solid rgba(0,0,0,0.08)', borderRadius: 10 };
const monoInput    = {
  width: '100%', padding: '10px 14px', background: '#FFFFFF',
  border: '1px solid rgba(0,0,0,0.15)', borderRadius: 6,
  fontSize: 13, color: '#0A0A0A', outline: 'none', boxSizing: 'border-box',
  fontFamily: "'JetBrains Mono', monospace",
};

export default function ConnectedAccountsPage() {
  const { toast }   = useToast();
  const navigate    = useNavigate();
  const hasFeature  = usePlanStore(s => s.hasFeature);
  const canTrade    = hasFeature('binance_connect') || hasFeature('trading_terminal') || hasFeature('trading');

  // Status
  const [status,      setStatus]      = useState(null);    // null = loading
  const [refreshing,  setRefreshing]  = useState(false);

  // Connect form
  const [showForm,     setShowForm]     = useState(false);
  const [apiKey,       setApiKey]       = useState('');
  const [secretKey,    setSecretKey]    = useState('');
  const [showSecret,   setShowSecret]   = useState(false);
  const [connecting,   setConnecting]   = useState(false);
  const [connectError, setConnectError] = useState('');

  // Disconnect
  const [disconnecting, setDisconnecting] = useState(false);
  const [showConfirm,   setShowConfirm]   = useState(false);

  // Balances table
  const [showBalances, setShowBalances] = useState(false);

  useEffect(() => {
    if (canTrade) fetchStatus();
    else          setStatus({});
  }, [canTrade]);

  async function fetchStatus(isRefresh = false) {
    if (isRefresh) setRefreshing(true);
    else           setStatus(null);
    try {
      const res = await exchangeAPI.getStatus();
      setStatus(res.data);
    } catch {
      setStatus({ connected: false });
    } finally {
      setRefreshing(false);
    }
  }

  async function handleConnect() {
    if (!apiKey.trim() || !secretKey.trim()) {
      setConnectError('Both API Key and Secret Key are required.');
      return;
    }
    if (apiKey.trim().length < 10) {
      setConnectError('API Key appears too short. Check your Binance Testnet keys.');
      return;
    }
    setConnecting(true);
    setConnectError('');
    try {
      const res = await exchangeAPI.connect(apiKey.trim(), secretKey.trim());
      if (res.data.success) {
        toast.success('Connected', res.data.message || 'Binance Testnet connected successfully.');
        setShowForm(false);
        setApiKey('');
        setSecretKey('');
        fetchStatus();
      } else {
        setConnectError(res.data.message || 'Connection failed. Verify your API keys.');
      }
    } catch (err) {
      setConnectError(
        err?.response?.data?.detail ||
        err?.response?.data?.message ||
        'Failed to connect. Check your API keys and try again.'
      );
    } finally {
      setConnecting(false);
    }
  }

  async function handleDisconnect() {
    setDisconnecting(true);
    try {
      await exchangeAPI.disconnect();
      setStatus({ connected: false });
      setShowConfirm(false);
      toast.success('Disconnected', 'Binance Testnet has been disconnected.');
    } catch {
      toast.error('Error', 'Failed to disconnect. Try again.');
    } finally {
      setDisconnecting(false);
    }
  }

  const connected = status?.connected;

  return (
    <div>
      <h2 style={sectionTitle}>Connected Accounts</h2>
      <p style={sectionSub}>Manage external exchange integrations</p>
      <div style={divider} />

      {/* ── Binance Testnet Card ─────────────────────────────── */}
      <div style={{ ...panel, padding: 28, marginBottom: 20 }}>

        {/* Card header — always visible */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          paddingBottom: 20, marginBottom: 20,
          borderBottom: '1px solid rgba(0,0,0,0.06)',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div style={{
              width: 52, height: 52, borderRadius: 12, background: '#0B0E11',
              display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
            }}>
              <BinanceLogo size={32} />
            </div>
            <div>
              <div style={{ fontSize: 16, fontWeight: 700, color: '#0A0A0A', marginBottom: 2 }}>
                Binance Testnet
              </div>
              <div style={{ fontSize: 13, color: '#4B5563' }}>
                Paper trading with simulated funds — no real money at risk
              </div>
            </div>
          </div>

          {/* Status badge */}
          {status !== null && connected && (
            <div style={{
              display: 'flex', alignItems: 'center', gap: 6,
              background: 'rgba(22,163,74,0.08)', border: '1px solid rgba(22,163,74,0.2)',
              borderRadius: 20, padding: '4px 12px', flexShrink: 0,
            }}>
              <div style={{ width: 7, height: 7, borderRadius: '50%', background: '#16A34A' }} />
              <span style={{
                fontSize: 11, fontWeight: 700, color: '#16A34A',
                fontFamily: "'JetBrains Mono', monospace",
              }}>
                CONNECTED
              </span>
            </div>
          )}
          {status !== null && !connected && !canTrade && (
            <div style={{
              background: 'rgba(0,0,0,0.04)', border: '1px solid rgba(0,0,0,0.1)',
              borderRadius: 20, padding: '4px 14px',
            }}>
              <span style={{ fontSize: 11, fontWeight: 700, color: '#9CA3AF', fontFamily: "'JetBrains Mono', monospace" }}>
                REQUIRES TRADER PLAN
              </span>
            </div>
          )}
        </div>

        {/* ── Not on Trader plan ─── */}
        {!canTrade && (
          <div style={{ textAlign: 'center', padding: '8px 0 4px' }}>
            <div style={{
              fontSize: 14, color: '#4B5563', lineHeight: 1.7, marginBottom: 20,
              maxWidth: 380, margin: '0 auto 20px',
            }}>
              Connect your Binance Testnet account to execute simulated trades
              directly from NEXUS AI signals. Requires the Trader plan.
            </div>
            <button
              onClick={() => navigate('/app/settings/plan')}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 8,
                padding: '10px 24px', background: '#0A0A0A', color: '#FFFFFF',
                border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 700, cursor: 'pointer',
              }}
            >
              Upgrade to Trader <ArrowRight size={14} />
            </button>
          </div>
        )}

        {/* ── Loading ─── */}
        {canTrade && status === null && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#9CA3AF', padding: '12px 0' }}>
            <Loader size={15} style={{ animation: 'spin 1s linear infinite' }} />
            <span style={{ fontSize: 14 }}>Checking connection…</span>
          </div>
        )}

        {/* ── Connected state ─── */}
        {canTrade && status !== null && connected && (
          <div>
            {/* Info grid */}
            <div style={{
              display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)',
              gap: 14, marginBottom: 20,
            }}>
              {[
                { label: 'API Key',      value: status.api_key_masked || '••••••',    mono: true },
                { label: 'Account Type', value: status.account_type   || 'SPOT',      mono: true },
                { label: 'Last Synced',  value: status.last_synced ? new Date(status.last_synced).toLocaleString() : 'Never', mono: false },
              ].map(info => (
                <div key={info.label} style={{ background: '#F8F9FA', borderRadius: 8, padding: '14px 16px' }}>
                  <div style={{
                    fontSize: 11, fontWeight: 700, color: '#9CA3AF',
                    textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 6,
                  }}>
                    {info.label}
                  </div>
                  <div style={{
                    fontSize: 13, fontWeight: 600, color: '#0A0A0A', wordBreak: 'break-all',
                    fontFamily: info.mono ? "'JetBrains Mono', monospace" : 'inherit',
                  }}>
                    {info.value}
                  </div>
                </div>
              ))}
            </div>

            {/* Balances toggle */}
            {status.balances && status.balances.length > 0 && (
              <div style={{ marginBottom: 20 }}>
                <button
                  onClick={() => setShowBalances(p => !p)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 8, background: 'none',
                    border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 600,
                    color: '#4B5563', padding: 0, marginBottom: showBalances ? 12 : 0,
                  }}
                >
                  <TrendingUp size={14} />
                  {showBalances ? 'Hide Balances' : 'View Balances'}
                  <span style={{
                    background: '#F1F3F5', borderRadius: 20, padding: '1px 8px',
                    fontSize: 11, fontWeight: 700, color: '#4B5563',
                  }}>
                    {status.balances.length} assets
                  </span>
                </button>

                {showBalances && (
                  <div style={{ background: '#F8F9FA', borderRadius: 8, overflow: 'hidden' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                      <thead>
                        <tr style={{ background: '#F0F1F3' }}>
                          {['Asset', 'Free', 'Locked', 'Total'].map(col => (
                            <th key={col} style={{
                              padding: '8px 16px', fontSize: 10, fontWeight: 700, color: '#9CA3AF',
                              textAlign: col === 'Asset' ? 'left' : 'right',
                              fontFamily: "'JetBrains Mono', monospace", letterSpacing: '0.06em',
                            }}>
                              {col}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {status.balances.map((b, i) => (
                          <tr key={b.asset} style={{ borderTop: i > 0 ? '1px solid rgba(0,0,0,0.04)' : 'none' }}>
                            <td style={{
                              padding: '10px 16px', fontSize: 13, fontWeight: 700,
                              color: '#0A0A0A', fontFamily: "'JetBrains Mono', monospace",
                            }}>
                              {b.asset}
                            </td>
                            {['free', 'locked', 'total'].map(key => (
                              <td key={key} style={{
                                padding: '10px 16px', fontSize: 12, textAlign: 'right',
                                color: key === 'total' ? '#0A0A0A' : '#4B5563',
                                fontWeight: key === 'total' ? 600 : 400,
                                fontFamily: "'JetBrains Mono', monospace",
                              }}>
                                {parseFloat(b[key]).toFixed(4)}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* Action buttons */}
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              <button
                onClick={() => fetchStatus(true)}
                disabled={refreshing}
                style={{
                  display: 'flex', alignItems: 'center', gap: 6,
                  padding: '9px 18px', background: '#0A0A0A', color: '#FFFFFF',
                  border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 600,
                  cursor: refreshing ? 'not-allowed' : 'pointer', opacity: refreshing ? 0.7 : 1,
                }}
              >
                {refreshing
                  ? <Loader size={13} style={{ animation: 'spin 1s linear infinite' }} />
                  : <RefreshCw size={13} />}
                {refreshing ? 'Syncing…' : 'Sync Balances'}
              </button>

              <button
                onClick={() => navigate('/app/trading')}
                style={{
                  display: 'flex', alignItems: 'center', gap: 6,
                  padding: '9px 18px', background: '#FFFFFF', color: '#0A0A0A',
                  border: '1px solid rgba(0,0,0,0.12)', borderRadius: 8, fontSize: 13,
                  fontWeight: 600, cursor: 'pointer',
                }}
              >
                <ExternalLink size={13} /> Place Trade
              </button>

              <button
                onClick={() => setShowConfirm(true)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 6,
                  padding: '9px 18px', background: '#FFFFFF', color: '#DC2626',
                  border: '1px solid rgba(220,38,38,0.2)', borderRadius: 8,
                  fontSize: 13, fontWeight: 600, cursor: 'pointer', marginLeft: 'auto',
                }}
              >
                <Unlink size={13} /> Disconnect
              </button>
            </div>

            {/* Disconnect confirmation */}
            {showConfirm && (
              <div style={{
                marginTop: 16, background: 'rgba(220,38,38,0.06)',
                border: '1px solid rgba(220,38,38,0.15)', borderRadius: 8, padding: 16,
              }}>
                <div style={{ fontSize: 14, fontWeight: 600, color: '#0A0A0A', marginBottom: 6 }}>
                  Disconnect Binance Testnet?
                </div>
                <div style={{ fontSize: 13, color: '#4B5563', lineHeight: 1.6, marginBottom: 14 }}>
                  Your API keys will be permanently removed from NEXUS.
                  You can reconnect at any time.
                </div>
                <div style={{ display: 'flex', gap: 10 }}>
                  <button
                    onClick={handleDisconnect}
                    disabled={disconnecting}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 6,
                      padding: '8px 18px', background: '#DC2626', color: '#FFFFFF',
                      border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 700,
                      cursor: disconnecting ? 'not-allowed' : 'pointer', opacity: disconnecting ? 0.7 : 1,
                    }}
                  >
                    {disconnecting && <Loader size={12} style={{ animation: 'spin 1s linear infinite' }} />}
                    {disconnecting ? 'Disconnecting…' : 'Yes, Disconnect'}
                  </button>
                  <button
                    onClick={() => setShowConfirm(false)}
                    style={{
                      padding: '8px 18px', background: '#FFFFFF', color: '#4B5563',
                      border: '1px solid rgba(0,0,0,0.12)', borderRadius: 8, fontSize: 13, cursor: 'pointer',
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── Not connected — instructions + connect button ─── */}
        {canTrade && status !== null && !connected && !showForm && (
          <div>
            <div style={{ fontSize: 14, color: '#4B5563', lineHeight: 1.7, marginBottom: 20 }}>
              Connect your Binance Testnet account to execute simulated trades
              directly from NEXUS AI signals. Testnet uses fake funds — no financial risk.
            </div>

            {/* How-to steps */}
            <div style={{
              background: '#F8F9FA', borderRadius: 8,
              padding: '16px 20px', marginBottom: 20,
            }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#0A0A0A', marginBottom: 12 }}>
                How to get Binance Testnet API keys:
              </div>
              {[
                { step: '1', text: 'Go to ', link: 'https://testnet.binance.vision', linkLabel: 'testnet.binance.vision ↗' },
                { step: '2', text: 'Log in with your GitHub account' },
                { step: '3', text: 'Click Generate HMAC_SHA256 Key' },
                { step: '4', text: 'Copy your API Key and Secret Key below' },
              ].map(item => (
                <div key={item.step} style={{
                  display: 'flex', gap: 10, marginBottom: 8, alignItems: 'flex-start',
                }}>
                  <div style={{
                    width: 20, height: 20, borderRadius: '50%',
                    background: '#F3BA2F', color: '#000',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 10, fontWeight: 800, flexShrink: 0, marginTop: 1,
                  }}>
                    {item.step}
                  </div>
                  <div style={{ fontSize: 13, color: '#4B5563' }}>
                    {item.text}
                    {item.link && (
                      <a
                        href={item.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          color: '#2563EB', fontWeight: 600,
                          fontFamily: "'JetBrains Mono', monospace", fontSize: 11,
                        }}
                      >
                        {item.linkLabel}
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <button
              onClick={() => setShowForm(true)}
              style={{
                display: 'flex', alignItems: 'center', gap: 10,
                padding: '11px 24px', background: '#0B0E11', color: '#F3BA2F',
                border: 'none', borderRadius: 8, fontSize: 14, fontWeight: 700, cursor: 'pointer',
              }}
            >
              <BinanceLogo size={18} />
              Connect Binance Testnet
            </button>
          </div>
        )}

        {/* ── Connect form ─── */}
        {canTrade && status !== null && !connected && showForm && (
          <div>
            {connectError && (
              <div style={{
                display: 'flex', alignItems: 'center', gap: 8,
                background: 'rgba(220,38,38,0.06)', border: '1px solid rgba(220,38,38,0.2)',
                borderRadius: 8, padding: '10px 14px', fontSize: 13, color: '#DC2626', marginBottom: 16,
              }}>
                <AlertCircle size={14} /> {connectError}
              </div>
            )}

            <div style={{ marginBottom: 16 }}>
              <label style={{
                fontSize: 12, fontWeight: 700, color: '#374151',
                display: 'block', marginBottom: 8,
                textTransform: 'uppercase', letterSpacing: '0.08em',
              }}>
                API Key
              </label>
              <input
                type="text"
                value={apiKey}
                onChange={e => { setApiKey(e.target.value); setConnectError(''); }}
                placeholder="Paste your Binance Testnet API Key"
                style={monoInput}
                autoComplete="off"
                spellCheck={false}
              />
            </div>

            <div style={{ marginBottom: 20 }}>
              <label style={{
                fontSize: 12, fontWeight: 700, color: '#374151',
                display: 'block', marginBottom: 8,
                textTransform: 'uppercase', letterSpacing: '0.08em',
              }}>
                Secret Key
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showSecret ? 'text' : 'password'}
                  value={secretKey}
                  onChange={e => { setSecretKey(e.target.value); setConnectError(''); }}
                  placeholder="Paste your Binance Testnet Secret Key"
                  style={{ ...monoInput, paddingRight: 48 }}
                  autoComplete="new-password"
                  spellCheck={false}
                />
                <button
                  type="button"
                  onClick={() => setShowSecret(p => !p)}
                  style={{
                    position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)',
                    background: 'none', border: 'none', cursor: 'pointer', color: '#9CA3AF',
                    display: 'flex', padding: 4,
                  }}
                >
                  {showSecret ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            <div style={{
              background: 'rgba(243,186,47,0.08)', border: '1px solid rgba(243,186,47,0.25)',
              borderRadius: 8, padding: '12px 14px', marginBottom: 20,
              fontSize: 12, color: '#92690A', lineHeight: 1.6,
            }}>
              These are Binance <strong>Testnet</strong> keys — not your real exchange API keys.
              Get them at testnet.binance.vision using your GitHub account.
              Required permissions: TRADE and USER_DATA.
            </div>

            <div style={{ display: 'flex', gap: 10 }}>
              <button
                onClick={handleConnect}
                disabled={connecting || !apiKey.trim() || !secretKey.trim()}
                style={{
                  display: 'flex', alignItems: 'center', gap: 8,
                  padding: '11px 24px',
                  background: connecting || !apiKey.trim() || !secretKey.trim() ? '#E5E7EB' : '#0B0E11',
                  color:      connecting || !apiKey.trim() || !secretKey.trim() ? '#9CA3AF' : '#F3BA2F',
                  border: 'none', borderRadius: 8, fontSize: 14, fontWeight: 700,
                  cursor: connecting || !apiKey.trim() || !secretKey.trim() ? 'not-allowed' : 'pointer',
                }}
              >
                {connecting
                  ? <Loader size={15} style={{ animation: 'spin 1s linear infinite' }} />
                  : <BinanceLogo size={16} />}
                {connecting ? 'Connecting…' : 'Connect Account'}
              </button>

              <button
                onClick={() => {
                  setShowForm(false);
                  setApiKey('');
                  setSecretKey('');
                  setConnectError('');
                }}
                style={{
                  padding: '11px 20px', background: '#FFFFFF', color: '#4B5563',
                  border: '1px solid rgba(0,0,0,0.12)', borderRadius: 8, fontSize: 13, cursor: 'pointer',
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ── About section ───────────────────────────────────── */}
      <div style={{
        background: '#F8F9FA', border: '1px solid rgba(0,0,0,0.06)',
        borderRadius: 10, padding: 20,
      }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: '#0A0A0A', marginBottom: 10 }}>
          About Binance Testnet
        </div>
        {[
          'Testnet is a simulation environment — no real funds are ever used.',
          'API keys from testnet.binance.vision are separate from your real Binance account.',
          'Your secret key is encrypted before storage and never shown again after setup.',
          'NEXUS only requests TRADE and USER_DATA permissions — never withdrawal access.',
        ].map((info, i) => (
          <div key={i} style={{
            display: 'flex', gap: 8, marginBottom: i < 3 ? 7 : 0, alignItems: 'flex-start',
          }}>
            <Check size={13} color="#16A34A" style={{ flexShrink: 0, marginTop: 2 }} />
            <span style={{ fontSize: 12, color: '#4B5563', lineHeight: 1.5 }}>{info}</span>
          </div>
        ))}
      </div>

      <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
