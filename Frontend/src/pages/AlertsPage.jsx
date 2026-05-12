import { useState, useEffect } from 'react';

const API = 'http://localhost:8000';

const SEVERITY_ORDER = { critical: 0, high: 1, medium: 2, low: 3 };

const SEVERITY_STYLES = {
  critical: { bg: '#FEF2F2', text: '#DC2626', border: '#DC2626', label: 'CRITICAL' },
  high:     { bg: '#FFF7ED', text: '#EA580C', border: '#EA580C', label: 'HIGH'     },
  medium:   { bg: '#FFFBEB', text: '#D97706', border: '#D97706', label: 'MEDIUM'   },
  low:      { bg: '#F0FDF4', text: '#16A34A', border: '#16A34A', label: 'LOW'      },
};

export default function AlertsPage() {
  const [alerts,     setAlerts]     = useState([]);
  const [loading,    setLoading]    = useState(true);
  const [filter,     setFilter]     = useState('all');
  const [coinFilter, setCoinFilter] = useState('all');
  const [stats,      setStats]      = useState(null);

  const token = () => sessionStorage.getItem('nexus_token');

  useEffect(() => {
    fetchAlerts();
    fetchStats();
  }, []);

  const fetchAlerts = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API}/anomaly/alerts?limit=100`, {
        headers: { Authorization: `Bearer ${token()}` },
      });
      if (res.ok) {
        const data = await res.json();
        setAlerts(Array.isArray(data) ? data : data.alerts || []);
      }
    } catch {}
    finally { setLoading(false); }
  };

  const fetchStats = async () => {
    try {
      const res = await fetch(`${API}/anomaly/status`, {
        headers: { Authorization: `Bearer ${token()}` },
      });
      if (res.ok) setStats(await res.json());
    } catch {}
  };

  const acknowledge = async (id) => {
    try {
      await fetch(`${API}/anomaly/alerts/${id}/acknowledge`, {
        method: 'POST', headers: { Authorization: `Bearer ${token()}` },
      });
      setAlerts(prev => prev.map(a => a.id === id ? { ...a, acknowledged: true } : a));
    } catch {}
  };

  const acknowledgeAll = async () => {
    try {
      await fetch(`${API}/anomaly/alerts/acknowledge-all`, {
        method: 'POST', headers: { Authorization: `Bearer ${token()}` },
      });
      setAlerts(prev => prev.map(a => ({ ...a, acknowledged: true })));
    } catch {}
  };

  const filtered = alerts
    .filter(a => {
      if (filter === 'active')       return !a.acknowledged;
      if (filter === 'acknowledged') return  a.acknowledged;
      if (filter === 'critical')     return  a.severity === 'critical';
      if (filter === 'high')         return  a.severity === 'high';
      return true;
    })
    .filter(a => coinFilter === 'all' || (a.symbol || a.coin) === coinFilter)
    .sort((a, b) => (SEVERITY_ORDER[a.severity] ?? 4) - (SEVERITY_ORDER[b.severity] ?? 4));

  const coins       = [...new Set(alerts.map(a => a.symbol || a.coin))].sort();
  const activeTotal = alerts.filter(a => !a.acknowledged).length;
  const activeCrit  = alerts.filter(a => !a.acknowledged && a.severity === 'critical').length;
  const activeHigh  = alerts.filter(a => !a.acknowledged && a.severity === 'high').length;

  const card = {
    background: '#FFFFFF', border: '1px solid rgba(0,0,0,0.08)',
    borderRadius: 10, padding: '16px 20px',
  };

  return (
    <div style={{ padding: 32, maxWidth: 1100, margin: '0 auto' }}>

      {/* Header */}
      <div style={{
        display: 'flex', justifyContent: 'space-between',
        alignItems: 'flex-start', marginBottom: 28,
      }}>
        <div>
          <h1 style={{
            fontSize: 26, fontWeight: 800, color: '#0A0A0A',
            margin: '0 0 4px', fontFamily: "'Syne', sans-serif",
          }}>
            Alerts & Notifications
          </h1>
          <p style={{ fontSize: 14, color: '#4B5563', margin: 0 }}>
            Real-time anomaly alerts from Isolation Forest AI model
          </p>
        </div>
        {activeTotal > 0 && (
          <button
            onClick={acknowledgeAll}
            style={{
              padding: '10px 20px', background: '#FFFFFF', color: '#4B5563',
              border: '1px solid rgba(0,0,0,0.12)', borderRadius: 8,
              fontSize: 13, fontWeight: 600, cursor: 'pointer',
            }}
          >
            Acknowledge All ({activeTotal})
          </button>
        )}
      </div>

      {/* Stats */}
      <div style={{
        display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)',
        gap: 16, marginBottom: 24,
      }}>
        {[
          { label: 'Total Alerts', value: alerts.length, bg: '#F8F9FA', color: '#0A0A0A' },
          { label: 'Active', value: activeTotal, bg: activeTotal > 0 ? '#FEF2F2' : '#F0FDF4', color: activeTotal > 0 ? '#DC2626' : '#16A34A' },
          { label: 'Critical', value: activeCrit,  bg: activeCrit > 0 ? '#FEF2F2' : '#F8F9FA', color: activeCrit > 0 ? '#DC2626' : '#9CA3AF' },
          { label: 'High',     value: activeHigh,  bg: activeHigh > 0 ? '#FFF7ED' : '#F8F9FA', color: activeHigh > 0 ? '#EA580C' : '#9CA3AF' },
        ].map(s => (
          <div key={s.label} style={{ ...card, background: s.bg, textAlign: 'center' }}>
            <div style={{
              fontSize: 28, fontWeight: 800, color: s.color,
              fontFamily: "'JetBrains Mono', monospace",
            }}>
              {s.value}
            </div>
            <div style={{ fontSize: 12, color: '#4B5563', marginTop: 4 }}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div style={{
        display: 'flex', gap: 8, marginBottom: 20,
        flexWrap: 'wrap', alignItems: 'center',
      }}>
        {['all', 'active', 'critical', 'high', 'acknowledged'].map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            style={{
              padding: '6px 14px', borderRadius: 20,
              border: '1px solid rgba(0,0,0,0.10)',
              background: filter === f ? '#0A0A0A' : '#FFFFFF',
              color:      filter === f ? '#FFFFFF'  : '#4B5563',
              fontSize: 12, fontWeight: filter === f ? 700 : 500,
              cursor: 'pointer', textTransform: 'capitalize',
            }}
          >
            {f}
          </button>
        ))}
        {coins.length > 0 && (
          <select
            value={coinFilter}
            onChange={e => setCoinFilter(e.target.value)}
            style={{
              padding: '6px 12px', borderRadius: 20,
              border: '1px solid rgba(0,0,0,0.10)',
              background: '#FFFFFF', fontSize: 12, color: '#4B5563',
              cursor: 'pointer', outline: 'none',
            }}
          >
            <option value="all">All Coins</option>
            {coins.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        )}
        <div style={{ marginLeft: 'auto', fontSize: 12, color: '#9CA3AF' }}>
          {filtered.length} alert{filtered.length !== 1 ? 's' : ''}
        </div>
      </div>

      {/* List */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: 60, color: '#9CA3AF', fontSize: 14 }}>
          Loading alerts from Isolation Forest model...
        </div>
      ) : filtered.length === 0 ? (
        <div style={{ ...card, textAlign: 'center', padding: 60 }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>✅</div>
          <div style={{ fontSize: 18, fontWeight: 700, color: '#0A0A0A', marginBottom: 8 }}>
            No alerts found
          </div>
          <div style={{ fontSize: 14, color: '#4B5563' }}>
            {filter !== 'all' ? 'Try changing the filter above' : 'Isolation Forest is monitoring all coins'}
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {filtered.map(alert => {
            const sty   = SEVERITY_STYLES[alert.severity] || SEVERITY_STYLES.low;
            const score = typeof alert.score === 'number' ? alert.score : parseFloat(alert.score ?? 0);

            return (
              <div key={alert.id} style={{
                ...card,
                borderLeft: `4px solid ${sty.border}`,
                opacity:    alert.acknowledged ? 0.6 : 1,
                transition: 'opacity 0.2s',
              }}>
                <div style={{
                  display: 'flex', justifyContent: 'space-between',
                  alignItems: 'flex-start', gap: 16,
                }}>
                  {/* Left */}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{
                      display: 'flex', alignItems: 'center',
                      gap: 10, marginBottom: 8, flexWrap: 'wrap',
                    }}>
                      <div style={{
                        background: '#0A0A0A', color: '#FFFFFF',
                        borderRadius: 6, padding: '3px 10px',
                        fontSize: 13, fontWeight: 800,
                        fontFamily: "'JetBrains Mono', monospace",
                      }}>
                        {alert.symbol || alert.coin}
                      </div>
                      <div style={{
                        background: sty.bg, color: sty.text,
                        borderRadius: 6, padding: '3px 10px',
                        fontSize: 11, fontWeight: 700,
                        fontFamily: "'JetBrains Mono', monospace",
                      }}>
                        {sty.label}
                      </div>
                      <div style={{
                        fontSize: 11, color: '#9CA3AF',
                        fontFamily: "'JetBrains Mono', monospace",
                      }}>
                        {alert.alert_type}
                      </div>
                      {alert.acknowledged && (
                        <div style={{
                          background: '#F0FDF4', color: '#16A34A',
                          borderRadius: 6, padding: '3px 10px',
                          fontSize: 11, fontWeight: 700,
                        }}>
                          ✓ Acknowledged
                        </div>
                      )}
                    </div>

                    <div style={{
                      fontSize: 14, color: '#374151',
                      lineHeight: 1.6, marginBottom: 12,
                    }}>
                      {alert.description}
                    </div>

                    {/* Score bar */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span style={{
                        fontSize: 11, color: '#9CA3AF',
                        fontFamily: "'JetBrains Mono', monospace", whiteSpace: 'nowrap',
                      }}>
                        Anomaly Score:
                      </span>
                      <span style={{
                        fontSize: 12, fontWeight: 700, color: sty.text,
                        fontFamily: "'JetBrains Mono', monospace", minWidth: 36,
                      }}>
                        {score.toFixed(2)}
                      </span>
                      <div style={{
                        flex: 1, maxWidth: 200, height: 6,
                        background: '#F1F3F5', borderRadius: 3, overflow: 'hidden',
                      }}>
                        <div style={{
                          width: `${Math.min(score * 100, 100)}%`,
                          height: '100%', background: sty.border, borderRadius: 3,
                        }} />
                      </div>
                      <span style={{ fontSize: 11, color: '#9CA3AF' }}>
                        {alert.time_ago}
                      </span>
                    </div>
                  </div>

                  {/* Acknowledge button */}
                  {!alert.acknowledged && (
                    <button
                      onClick={() => acknowledge(alert.id)}
                      style={{
                        padding: '8px 16px', background: '#FFFFFF', color: '#4B5563',
                        border: '1px solid rgba(0,0,0,0.12)', borderRadius: 8,
                        fontSize: 12, fontWeight: 600, cursor: 'pointer',
                        flexShrink: 0, whiteSpace: 'nowrap', transition: 'all 0.15s',
                      }}
                      onMouseEnter={e => {
                        e.currentTarget.style.background  = '#F0FDF4';
                        e.currentTarget.style.color       = '#16A34A';
                        e.currentTarget.style.borderColor = 'rgba(22,163,74,0.3)';
                      }}
                      onMouseLeave={e => {
                        e.currentTarget.style.background  = '#FFFFFF';
                        e.currentTarget.style.color       = '#4B5563';
                        e.currentTarget.style.borderColor = 'rgba(0,0,0,0.12)';
                      }}
                    >
                      ✓ Acknowledge
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Model info footer */}
      {stats && (
        <div style={{
          marginTop: 24, padding: '14px 20px', background: '#F8F9FA',
          borderRadius: 8, display: 'flex', gap: 24,
          fontSize: 12, color: '#4B5563', flexWrap: 'wrap',
        }}>
          <span>Model: <strong>Isolation Forest</strong></span>
          <span>Features: <strong>{stats.features}</strong></span>
          <span>Check interval: <strong>{stats.check_interval}</strong></span>
          <span>Total detected: <strong>{stats.total_alerts}</strong></span>
        </div>
      )}
    </div>
  );
}
