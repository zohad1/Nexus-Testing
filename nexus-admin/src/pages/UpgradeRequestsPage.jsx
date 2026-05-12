import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { upgradeAPI } from '../lib/api';

const PLAN_COLORS = {
  analyst:  { bg: '#F1F3F5', text: '#4B5563',  border: 'rgba(0,0,0,0.1)' },
  trader:   { bg: '#0A0A0A', text: '#FFFFFF',  border: '#0A0A0A'          },
  admin:    { bg: '#F8F9FA', text: '#0A0A0A',  border: 'rgba(0,0,0,0.1)' },
};

export default function UpgradeRequestsPage() {
  const [requests,   setRequests]   = useState([]);
  const [filter,     setFilter]     = useState('pending');
  const [loading,    setLoading]    = useState(true);
  const [reviewing,  setReviewing]  = useState(null);
  const [modal,      setModal]      = useState(null);
  const [adminNote,  setAdminNote]  = useState('');
  const [actionDone, setActionDone] = useState('');

  useEffect(() => { loadRequests(); }, [filter]);

  const loadRequests = async () => {
    setLoading(true);
    try {
      const res = await upgradeAPI.getAll(filter);
      setRequests(res.data.requests || []);
    } catch (err) {
      console.error('[Upgrades] Load failed:', err?.response?.status, err?.response?.data || err?.message);
    } finally {
      setLoading(false);
    }
  };

  const handleReview = async (requestId, status) => {
    setReviewing(requestId);
    try {
      await upgradeAPI.review(requestId, status, adminNote || null);
      setActionDone(`Request ${status} successfully. User notified via email.`);
      setModal(null);
      setAdminNote('');
      await loadRequests();
    } catch (err) {
      alert(err?.response?.data?.detail || 'Action failed');
    } finally {
      setReviewing(null);
    }
  };

  const pendingCount = requests.filter(r => r.status === 'pending').length;

  return (
    <div style={{ padding: 24 }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 28 }}>
        <div>
          <h1 style={{ fontSize: 26, fontWeight: 700, color: '#0A0A0A', margin: '0 0 6px', fontFamily: 'var(--font-display, Syne, sans-serif)' }}>
            Upgrade Requests
          </h1>
          <p style={{ fontSize: 14, color: '#4B5563', margin: 0 }}>
            Review and approve user plan upgrade requests
          </p>
        </div>
        {pendingCount > 0 && (
          <div style={{
            background:   'rgba(220,38,38,0.08)',
            border:       '1px solid rgba(220,38,38,0.2)',
            borderRadius: 8,
            padding:      '8px 16px',
            fontSize:     13,
            fontWeight:   700,
            color:        '#DC2626',
          }}>
            {pendingCount} pending review
          </div>
        )}
      </div>

      {/* Success banner */}
      {actionDone && (
        <div style={{
          background:   'rgba(22,163,74,0.06)',
          border:       '1px solid rgba(22,163,74,0.2)',
          borderRadius: 8,
          padding:      '12px 16px',
          marginBottom: 20,
          fontSize:     13,
          color:        '#16A34A',
          fontWeight:   600,
        }}>
          ✓ {actionDone}
        </div>
      )}

      {/* Filter tabs */}
      <div style={{ display: 'flex', gap: 0, borderBottom: '1px solid rgba(0,0,0,0.08)', marginBottom: 24 }}>
        {['pending', 'approved', 'rejected', 'all'].map(f => (
          <button
            key={f}
            onClick={() => { setFilter(f); setActionDone(''); }}
            style={{
              padding:       '10px 20px',
              border:        'none',
              background:    'transparent',
              cursor:        'pointer',
              fontSize:      13,
              fontWeight:    filter === f ? 700 : 400,
              color:         filter === f ? '#0A0A0A' : '#4B5563',
              borderBottom:  filter === f ? '2px solid #0A0A0A' : '2px solid transparent',
              marginBottom:  -1,
              textTransform: 'capitalize',
            }}
          >
            {f}
          </button>
        ))}
      </div>

      {/* Loading */}
      {loading && (
        <div style={{ textAlign: 'center', padding: 60, color: '#9CA3AF' }}>
          Loading requests...
        </div>
      )}

      {/* Empty state */}
      {!loading && requests.length === 0 && (
        <div style={{
          textAlign:    'center',
          padding:      60,
          background:   '#F8F9FA',
          borderRadius: 8,
          border:       '1px solid rgba(0,0,0,0.06)',
        }}>
          <div style={{ fontSize: 40, marginBottom: 12 }}>📋</div>
          <div style={{ fontSize: 16, fontWeight: 700, color: '#0A0A0A', marginBottom: 8 }}>
            No {filter} requests
          </div>
          <div style={{ fontSize: 13, color: '#4B5563' }}>
            {filter === 'pending'
              ? 'No users have requested plan upgrades yet.'
              : `No ${filter} requests found.`}
          </div>
        </div>
      )}

      {/* Request cards */}
      {!loading && requests.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {requests.map(req => (
            <motion.div
              key={req.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              style={{
                background:   '#FFFFFF',
                border:       `1px solid ${req.status === 'pending' ? 'rgba(0,0,0,0.1)' : 'rgba(0,0,0,0.06)'}`,
                borderLeft:   `4px solid ${req.status === 'pending' ? '#D97706' : req.status === 'approved' ? '#16A34A' : '#DC2626'}`,
                borderRadius: 8,
                padding:      20,
                display:      'flex',
                alignItems:   'center',
                gap:          20,
              }}
            >
              {/* User info */}
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
                  <div style={{
                    width:          36,
                    height:         36,
                    borderRadius:   '50%',
                    background:     '#0A0A0A',
                    color:          '#FFFFFF',
                    display:        'flex',
                    alignItems:     'center',
                    justifyContent: 'center',
                    fontSize:       13,
                    fontWeight:     700,
                    flexShrink:     0,
                  }}>
                    {req.user_name.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 700, color: '#0A0A0A' }}>
                      {req.user_name}
                    </div>
                    <div style={{ fontSize: 12, color: '#4B5563', fontFamily: 'var(--font-mono, JetBrains Mono, monospace)' }}>
                      {req.user_email}
                    </div>
                  </div>
                </div>

                {/* Plan change arrow */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{
                    background:   PLAN_COLORS[req.current_role]?.bg   || '#F1F3F5',
                    color:        PLAN_COLORS[req.current_role]?.text  || '#4B5563',
                    border:       `1px solid ${PLAN_COLORS[req.current_role]?.border || 'rgba(0,0,0,0.1)'}`,
                    borderRadius: 4,
                    padding:      '2px 10px',
                    fontSize:     11,
                    fontWeight:   700,
                    fontFamily:   'var(--font-mono, monospace)',
                  }}>
                    {req.current_plan}
                  </span>
                  <span style={{ fontSize: 14, color: '#9CA3AF' }}>→</span>
                  <span style={{
                    background:   PLAN_COLORS[req.requested_role]?.bg   || '#0A0A0A',
                    color:        PLAN_COLORS[req.requested_role]?.text  || '#FFFFFF',
                    border:       `1px solid ${PLAN_COLORS[req.requested_role]?.border || '#0A0A0A'}`,
                    borderRadius: 4,
                    padding:      '2px 10px',
                    fontSize:     11,
                    fontWeight:   700,
                    fontFamily:   'var(--font-mono, monospace)',
                  }}>
                    {req.requested_plan}
                  </span>
                </div>
              </div>

              {/* Request date */}
              <div style={{ textAlign: 'right', flexShrink: 0 }}>
                <div style={{ fontSize: 11, color: '#9CA3AF', fontFamily: 'var(--font-mono, monospace)', marginBottom: 4 }}>
                  Requested
                </div>
                <div style={{ fontSize: 12, color: '#4B5563', fontFamily: 'var(--font-mono, monospace)' }}>
                  {new Date(req.created_at).toLocaleDateString()}
                </div>
                <div style={{ fontSize: 11, color: '#9CA3AF', marginTop: 2 }}>
                  {new Date(req.created_at).toLocaleTimeString()}
                </div>
              </div>

              {/* Status / Actions */}
              <div style={{ flexShrink: 0 }}>
                {req.status === 'pending' ? (
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      onClick={() => setModal({ req, action: 'approve' })}
                      style={{
                        background:   '#16A34A',
                        color:        '#FFFFFF',
                        border:       'none',
                        borderRadius: 6,
                        padding:      '8px 16px',
                        fontSize:     13,
                        fontWeight:   700,
                        cursor:       'pointer',
                      }}
                    >
                      Approve
                    </button>
                    <button
                      onClick={() => setModal({ req, action: 'reject' })}
                      style={{
                        background:   'rgba(220,38,38,0.08)',
                        color:        '#DC2626',
                        border:       '1px solid rgba(220,38,38,0.2)',
                        borderRadius: 6,
                        padding:      '8px 16px',
                        fontSize:     13,
                        fontWeight:   700,
                        cursor:       'pointer',
                      }}
                    >
                      Reject
                    </button>
                  </div>
                ) : (
                  <span style={{
                    background:    req.status === 'approved' ? 'rgba(22,163,74,0.08)' : 'rgba(220,38,38,0.08)',
                    color:         req.status === 'approved' ? '#16A34A' : '#DC2626',
                    border:        `1px solid ${req.status === 'approved' ? 'rgba(22,163,74,0.2)' : 'rgba(220,38,38,0.2)'}`,
                    borderRadius:  20,
                    padding:       '4px 14px',
                    fontSize:      11,
                    fontWeight:    700,
                    textTransform: 'uppercase',
                    fontFamily:    'var(--font-mono, monospace)',
                  }}>
                    {req.status}
                  </span>
                )}
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* Confirm Modal */}
      {modal && (
        <div
          style={{
            position:       'fixed',
            inset:          0,
            background:     'rgba(0,0,0,0.5)',
            display:        'flex',
            alignItems:     'center',
            justifyContent: 'center',
            zIndex:         1000,
          }}
          onClick={e => { if (e.target === e.currentTarget) { setModal(null); setAdminNote(''); } }}
        >
          <div style={{
            background:   '#FFFFFF',
            borderRadius: 12,
            padding:      32,
            width:        440,
            boxShadow:    '0 8px 40px rgba(0,0,0,0.15)',
          }}>
            <h3 style={{ fontSize: 18, fontWeight: 700, color: '#0A0A0A', margin: '0 0 8px' }}>
              {modal.action === 'approve' ? 'Approve Upgrade' : 'Reject Request'}
            </h3>
            <p style={{ fontSize: 13, color: '#4B5563', margin: '0 0 20px', lineHeight: 1.6 }}>
              {modal.action === 'approve'
                ? `This will immediately upgrade ${modal.req.user_name} to ${modal.req.requested_plan}. They will receive an email notification.`
                : `The user will be notified their request was not approved.`}
            </p>

            <div style={{ marginBottom: 20 }}>
              <label style={{
                display:       'block',
                fontSize:      11,
                fontWeight:    700,
                color:         '#4B5563',
                marginBottom:  6,
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
              }}>
                Note to user (optional)
              </label>
              <textarea
                value={adminNote}
                onChange={e => setAdminNote(e.target.value)}
                placeholder={modal.action === 'approve'
                  ? 'e.g. Welcome to Trader plan!'
                  : 'e.g. Please contact us for billing information'}
                rows={3}
                style={{
                  width:       '100%',
                  padding:     '10px 12px',
                  border:      '1px solid rgba(0,0,0,0.12)',
                  borderRadius: 6,
                  fontSize:    13,
                  resize:      'none',
                  outline:     'none',
                  boxSizing:   'border-box',
                  fontFamily:  'Inter, sans-serif',
                  lineHeight:  1.5,
                }}
              />
            </div>

            <div style={{ display: 'flex', gap: 10 }}>
              <button
                onClick={() => handleReview(modal.req.id, modal.action === 'approve' ? 'approved' : 'rejected')}
                disabled={reviewing === modal.req.id}
                style={{
                  flex:         1,
                  padding:      12,
                  borderRadius: 6,
                  border:       'none',
                  background:   modal.action === 'approve' ? '#16A34A' : '#DC2626',
                  color:        '#FFFFFF',
                  fontWeight:   700,
                  fontSize:     14,
                  cursor:       reviewing === modal.req.id ? 'not-allowed' : 'pointer',
                  opacity:      reviewing === modal.req.id ? 0.7 : 1,
                  display:      'flex',
                  alignItems:   'center',
                  justifyContent: 'center',
                  gap:          8,
                }}
              >
                {reviewing === modal.req.id && (
                  <span style={{
                    width: 13, height: 13,
                    border: '2px solid rgba(255,255,255,0.3)',
                    borderTopColor: '#fff',
                    borderRadius: '50%',
                    display: 'inline-block',
                    animation: 'ur-spin 0.7s linear infinite',
                  }} />
                )}
                {reviewing === modal.req.id ? 'Processing...'
                  : modal.action === 'approve' ? 'Confirm Approval'
                  : 'Confirm Rejection'}
              </button>
              <button
                onClick={() => { setModal(null); setAdminNote(''); }}
                style={{
                  padding:      '12px 20px',
                  borderRadius: 6,
                  border:       '1px solid rgba(0,0,0,0.12)',
                  background:   '#FFFFFF',
                  color:        '#4B5563',
                  fontSize:     14,
                  cursor:       'pointer',
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      <style>{`@keyframes ur-spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
