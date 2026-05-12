import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';

const API = 'http://localhost:8000';

const SEVERITY_COLORS = {
  critical: '#DC2626',
  high:     '#EA580C',
  medium:   '#D97706',
  low:      '#16A34A',
};

function AlertCard({ alert, onAcknowledge }) {
  const [hovered, setHovered] = useState(false);
  const color  = SEVERITY_COLORS[alert.severity] ?? SEVERITY_COLORS.medium;
  const score  = typeof alert.score === 'number' ? alert.score : parseFloat(alert.score ?? 0);

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        background:   hovered ? '#F8F9FA' : '#FFFFFF',
        border:       '1px solid rgba(0,0,0,0.07)',
        borderLeft:   `2px solid ${color}`,
        borderRadius: 8,
        padding:      12,
        marginBottom: 8,
        cursor:       'pointer',
        transition:   'background 150ms',
      }}
    >
      {/* Top row */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <span style={{
          fontFamily:   "'JetBrains Mono', monospace",
          fontSize:     11, fontWeight: 700,
          color:        '#0A0A0A',
          background:   'rgba(0,0,0,0.06)',
          border:       '1px solid rgba(0,0,0,0.10)',
          padding:      '2px 7px',
          borderRadius: 4, flexShrink: 0,
        }}>
          {alert.symbol || alert.coin}
        </span>
        <span style={{
          fontFamily:   "'JetBrains Mono', monospace",
          fontSize:     9, color, flex: 1,
          letterSpacing: '0.06em',
          overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
        }}>
          {alert.alert_type}
        </span>
        <span style={{
          fontSize: 10, color: '#9CA3AF',
          flexShrink: 0, marginLeft: 4,
          fontFamily: "'JetBrains Mono', monospace",
        }}>
          {alert.time_ago}
        </span>
        <button
          onClick={(e) => { e.stopPropagation(); onAcknowledge(alert.id); }}
          style={{
            background: 'none', border: 'none', cursor: 'pointer',
            padding: '0 0 0 4px', display: 'flex', color: '#9CA3AF',
          }}
          onMouseEnter={e => e.currentTarget.style.color = '#DC2626'}
          onMouseLeave={e => e.currentTarget.style.color = '#9CA3AF'}
        >
          <X size={11} />
        </button>
      </div>

      {/* Description */}
      <div style={{
        fontSize: 12, color: '#4B5563',
        lineHeight: 1.4, marginTop: 6,
        overflow: 'hidden', textOverflow: 'ellipsis',
        display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical',
      }}>
        {alert.description
          ? alert.description.slice(0, 120) + (alert.description.length > 120 ? '...' : '')
          : `${alert.symbol || alert.coin} anomaly detected. Score ${typeof alert.score === 'number' ? alert.score.toFixed(2) : alert.score} (${(alert.severity || 'low').toUpperCase()}). Click to view details.`
        }
      </div>

      {/* Score bar */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 6 }}>
        <span style={{ fontSize: 10, color: '#9CA3AF', flexShrink: 0 }}>Score:</span>
        <span style={{
          fontFamily: "'JetBrains Mono', monospace",
          fontSize: 11, color, flexShrink: 0,
        }}>
          {score.toFixed(2)}
        </span>
        <div style={{ flex: 1, height: 3, background: '#F1F3F5', borderRadius: 2, overflow: 'hidden' }}>
          <div style={{
            width: `${Math.min(score * 100, 100)}%`,
            height: '100%', background: color, opacity: 0.8, borderRadius: 2,
          }} />
        </div>
      </div>
    </div>
  );
}

export default function RightAlertsPanel({ isOpen, onToggle }) {
  const [alerts, setAlerts] = useState([]);
  const [count,  setCount]  = useState(0);
  const navigate  = useNavigate();
  const location  = useLocation();

  const token = () => sessionStorage.getItem('nexus_token');

  const loadAlerts = useCallback(async () => {
    try {
      const res = await fetch(`${API}/anomaly/alerts/live?limit=20`, {
        headers: { Authorization: `Bearer ${token()}` },
      });
      if (res.ok) {
        const data = await res.json();
        setAlerts(data.alerts || []);
        setCount(data.count   || 0);
      }
    } catch {}
  }, []);

  // Load on open and poll every 2 minutes while open
  useEffect(() => {
    if (!isOpen) return;
    loadAlerts();
    const iv = setInterval(loadAlerts, 120000);
    return () => clearInterval(iv);
  }, [isOpen, loadAlerts]);

  // Auto-close when navigating to anomaly / alerts page
  useEffect(() => {
    if (
      location.pathname === '/app/anomaly' ||
      location.pathname === '/app/alerts'
    ) {
      if (isOpen && onToggle) onToggle();
    }
  }, [location.pathname]);

  const handleAcknowledge = async (id) => {
    try {
      await fetch(`${API}/anomaly/alerts/${id}/acknowledge`, {
        method:  'POST',
        headers: { Authorization: `Bearer ${token()}` },
      });
    } catch {}
    setAlerts(prev => prev.filter(a => a.id !== id));
    setCount(prev => Math.max(0, prev - 1));
  };

  const handleAcknowledgeAll = async () => {
    try {
      await fetch(`${API}/anomaly/alerts/acknowledge-all`, {
        method:  'POST',
        headers: { Authorization: `Bearer ${token()}` },
      });
    } catch {}
    setAlerts([]);
    setCount(0);
  };

  const handleViewAll = () => {
    navigate('/app/anomaly');
    if (onToggle) onToggle();
  };

  return (
    <aside style={{
      width:          isOpen ? 280 : 0,
      height:         '100%',
      background:     'var(--bg-surface)',
      borderLeft:     '1px solid var(--border-subtle)',
      display:        'flex',
      flexDirection:  'column',
      flexShrink:     0,
      overflow:       'hidden',
      transition:     'width 300ms cubic-bezier(0.16,1,0.3,1)',
    }}>
      {/* Header */}
      <div style={{
        height:         64,
        borderBottom:   '1px solid var(--border-subtle)',
        display:        'flex',
        alignItems:     'center',
        justifyContent: 'space-between',
        padding:        '0 16px',
        whiteSpace:     'nowrap',
        flexShrink:     0,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className="alerts-pulse-dot" />
          <span style={{
            fontFamily: 'var(--font-display)', fontSize: 13,
            fontWeight: 700, color: 'var(--text-primary)',
          }}>
            Live Alerts
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{
            background:   'var(--negative-bg)',
            border:       '1px solid var(--negative-border)',
            fontFamily:   'var(--font-mono)',
            fontSize:     10, color: 'var(--negative)',
            padding:      '2px 8px', borderRadius: 100,
          }}>
            {count}
          </span>
          <button
            onClick={onToggle}
            style={{
              background: 'none', border: 'none', cursor: 'pointer',
              padding: 4, display: 'flex',
            }}
          >
            <X size={14} style={{ color: 'var(--text-secondary)' }} />
          </button>
        </div>
      </div>

      {/* Alert list */}
      <div style={{
        flex: 1, overflowY: 'auto', overflowX: 'hidden', padding: 12,
        scrollbarWidth: 'thin', scrollbarColor: 'rgba(0,0,0,0.12) transparent',
      }}>
        <AnimatePresence mode="popLayout">
          {alerts.length === 0 ? (
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }}
              style={{
                padding: '32px 12px', textAlign: 'center',
                fontFamily: 'var(--font-body)', fontSize: 12,
                color: 'var(--text-secondary)',
              }}
            >
              <div style={{ fontSize: 32, marginBottom: 8 }}>✅</div>
              <div style={{ fontWeight: 600, marginBottom: 4 }}>No Active Alerts</div>
              <div>All systems normal</div>
            </motion.div>
          ) : (
            alerts.map((alert) => (
              <motion.div
                key={alert.id}
                layout
                exit={{ opacity: 0, x: 24, height: 0, marginBottom: 0, transition: { duration: 0.2 } }}
                onClick={() => handleViewAll()}
              >
                <AlertCard alert={alert} onAcknowledge={handleAcknowledge} />
              </motion.div>
            ))
          )}
        </AnimatePresence>
      </div>

      {/* Footer */}
      <div style={{
        borderTop: '1px solid var(--border-subtle)',
        padding:   '12px 16px',
        display:   'flex',
        justifyContent: 'space-between',
        alignItems:     'center',
        whiteSpace:     'nowrap',
        flexShrink:     0,
        gap: 8,
      }}>
        <button
          onClick={handleViewAll}
          style={{
            background: 'none', border: 'none',
            fontFamily: 'var(--font-body)', fontSize: 12,
            color: 'var(--accent)', cursor: 'pointer', padding: 0,
          }}
        >
          View all alerts →
        </button>
        {alerts.length > 0 && (
          <button
            onClick={handleAcknowledgeAll}
            style={{
              background: 'none', border: 'none',
              fontFamily: 'var(--font-body)', fontSize: 11,
              color: 'var(--text-secondary)', cursor: 'pointer', padding: 0,
            }}
          >
            Acknowledge all
          </button>
        )}
      </div>
    </aside>
  );
}
