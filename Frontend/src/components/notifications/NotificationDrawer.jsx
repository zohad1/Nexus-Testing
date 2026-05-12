import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { X, Bell, Trash2 } from 'lucide-react';
import { useNotificationStore } from '../../store/notificationStore';

const API = 'http://localhost:8000';
const TABS = ['All', 'Unread', 'Alerts', 'System'];

const TYPE_STYLE = {
  anomaly:   { bg: '#FEF2F2', emoji: '⚠️' },
  signal:    { bg: '#F0FDF4', emoji: '⚡' },
  sentiment: { bg: '#EFF6FF', emoji: '📊' },
  forecast:  { bg: '#F8F9FA', emoji: '📈' },
  portfolio: { bg: '#FFF7ED', emoji: '💼' },
  login:     { bg: '#F0FDF4', emoji: '✅' },
  payment:   { bg: '#FAF5FF', emoji: '💳' },
  system:    { bg: '#F8F9FA', emoji: '🔔' },
  info:      { bg: '#F8F9FA', emoji: '🔔' },
};

function getTypeStyle(type, severity) {
  if (severity === 'critical') return { bg: '#FEF2F2', emoji: '🚨' };
  return TYPE_STYLE[type] || TYPE_STYLE.system;
}

function tabFilter(tab, n) {
  if (tab === 'All')    return true;
  if (tab === 'Unread') return !n.is_read;
  if (tab === 'Alerts') return ['anomaly', 'signal'].includes(n.type);
  if (tab === 'System') return ['system', 'login', 'payment', 'info'].includes(n.type);
  return true;
}

export default function NotificationDrawer() {
  const { drawerOpen, closeDrawer, setNotifications, setUnreadCount, markRead, markAllRead } =
    useNotificationStore();

  const [notifs,  setNotifs]  = useState([]);
  const [loading, setLoading] = useState(false);
  const [tab,     setTab]     = useState('All');
  const navigate = useNavigate();

  const token = () => sessionStorage.getItem('nexus_token');

  const fetchNotifications = useCallback(async () => {
    if (!token()) return;
    setLoading(true);
    try {
      const res  = await fetch(`${API}/notifications/?limit=30`, {
        headers: { Authorization: `Bearer ${token()}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      const list = data.notifications || [];
      setNotifs(list);
      setNotifications(list);   // sync store for TopBar badge
    } catch {}
    finally { setLoading(false); }
  }, [setNotifications]);

  // Fetch when drawer opens
  useEffect(() => {
    if (drawerOpen) {
      fetchNotifications();
    }
  }, [drawerOpen, fetchNotifications]);

  const handleMarkAllRead = async () => {
    try {
      await fetch(`${API}/notifications/mark-read`, {
        method:  'POST',
        headers: { Authorization: `Bearer ${token()}` },
      });
      setNotifs((prev) => prev.map((n) => ({ ...n, is_read: true })));
      markAllRead();
    } catch {}
  };

  const handleMarkRead = async (id) => {
    try {
      await fetch(`${API}/notifications/mark-read?notif_id=${id}`, {
        method:  'POST',
        headers: { Authorization: `Bearer ${token()}` },
      });
      setNotifs((prev) => prev.map((n) => n.id === id ? { ...n, is_read: true } : n));
      markRead(id);
    } catch {}
  };

  const handleDelete = async (id, e) => {
    e.stopPropagation();
    try {
      await fetch(`${API}/notifications/${id}`, {
        method:  'DELETE',
        headers: { Authorization: `Bearer ${token()}` },
      });
      setNotifs((prev) => prev.filter((n) => n.id !== id));
    } catch {}
  };

  const handleClick = (notif) => {
    if (!notif.is_read) handleMarkRead(notif.id);
    if (notif.action_url) {
      closeDrawer();
      navigate(notif.action_url);
    }
  };

  const filtered = notifs.filter((n) => tabFilter(tab, n));

  // Group into sections by time
  const groups = { Today: [], Yesterday: [], Earlier: [] };
  filtered.forEach((n) => {
    if (!n.created_at) { groups.Earlier.push(n); return; }
    const now   = new Date();
    const dt    = new Date(n.created_at);
    const diffH = (now - dt) / 3600000;
    if (diffH < 24) {
      groups.Today.push(n);
    } else if (diffH < 48) {
      groups.Yesterday.push(n);
    } else {
      groups.Earlier.push(n);
    }
  });
  const sections = ['Today', 'Yesterday', 'Earlier'].filter((s) => groups[s].length > 0);

  return (
    <AnimatePresence>
      {drawerOpen && (
        <>
          {/* Backdrop */}
          <div
            onClick={closeDrawer}
            style={{
              position: 'fixed', top: 96, left: 0, right: 0, bottom: 0,
              zIndex: 39, background: 'transparent', cursor: 'default',
            }}
          />

          {/* Drawer */}
          <motion.div
            initial={{ x: 380, opacity: 0 }}
            animate={{ x: 0,   opacity: 1 }}
            exit={{    x: 380, opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            style={{
              position: 'fixed',
              right: 0, top: 96,
              width: 380,
              height: 'calc(100vh - 96px)',
              background: '#FFFFFF',
              borderLeft: '1px solid rgba(0,0,0,0.08)',
              boxShadow: '-4px 0 24px rgba(0,0,0,0.08)',
              zIndex: 40,
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
            }}
          >
            {/* Header */}
            <div style={{
              padding: '18px 20px 14px',
              borderBottom: '1px solid rgba(0,0,0,0.08)',
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              flexShrink: 0,
            }}>
              <span style={{
                fontSize: 18, fontWeight: 700, color: '#0A0A0A',
                fontFamily: "'Syne', sans-serif",
              }}>
                Notifications
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <button
                  onClick={handleMarkAllRead}
                  style={{
                    background: 'none', border: 'none', cursor: 'pointer',
                    fontSize: 13, color: '#4B5563', padding: 0,
                  }}
                >
                  Mark all read
                </button>
                <button
                  onClick={closeDrawer}
                  style={{
                    background: 'none', border: 'none', cursor: 'pointer',
                    color: '#4B5563', padding: 2, lineHeight: 1, borderRadius: 4,
                  }}
                  onMouseEnter={e => e.currentTarget.style.color = '#0A0A0A'}
                  onMouseLeave={e => e.currentTarget.style.color = '#4B5563'}
                >
                  <X size={17} />
                </button>
              </div>
            </div>

            {/* Tabs */}
            <div style={{
              display: 'flex',
              borderBottom: '1px solid rgba(0,0,0,0.08)',
              padding: '0 20px',
              flexShrink: 0,
            }}>
              {TABS.map((t) => (
                <button
                  key={t}
                  onClick={() => setTab(t)}
                  style={{
                    padding: '10px 14px 9px',
                    background: 'none', border: 'none', cursor: 'pointer',
                    fontSize: 13,
                    color: tab === t ? '#0A0A0A' : '#4B5563',
                    fontWeight: tab === t ? 600 : 400,
                    borderBottom: tab === t ? '2px solid #0A0A0A' : '2px solid transparent',
                    marginBottom: -1,
                    transition: 'all 0.12s',
                  }}
                >
                  {t}
                </button>
              ))}
            </div>

            {/* Notification list */}
            <div style={{
              flex: 1, overflowY: 'auto',
              scrollbarWidth: 'thin',
              scrollbarColor: 'rgba(0,0,0,0.12) transparent',
            }}>
              {loading ? (
                <div style={{
                  padding: '48px 20px', textAlign: 'center',
                  display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8,
                }}>
                  <Bell size={32} color="#D1D5DB" strokeWidth={1.5} />
                  <span style={{ fontSize: 14, color: '#9CA3AF' }}>Loading notifications...</span>
                </div>
              ) : sections.length === 0 ? (
                <div style={{
                  padding: '48px 20px', textAlign: 'center',
                  display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8,
                }}>
                  <Bell size={32} color="#D1D5DB" strokeWidth={1.5} />
                  <span style={{ fontSize: 14, color: '#9CA3AF' }}>
                    {tab === 'Unread' ? 'You are all caught up!' : 'No notifications'}
                  </span>
                </div>
              ) : (
                sections.map((sec) => (
                  <div key={sec}>
                    {/* Section header */}
                    <div style={{
                      padding: '6px 20px',
                      background: '#F8F9FA',
                      borderBottom: '1px solid rgba(0,0,0,0.06)',
                      fontSize: 11, fontWeight: 600,
                      color: '#4B5563',
                      textTransform: 'uppercase',
                      letterSpacing: '0.05em',
                      fontFamily: "'JetBrains Mono', monospace",
                    }}>
                      {sec}
                    </div>

                    {groups[sec].map((n) => {
                      const ts = getTypeStyle(n.type, n.severity);
                      return (
                        <div
                          key={n.id}
                          onClick={() => handleClick(n)}
                          style={{
                            padding: '14px 20px',
                            borderBottom: '1px solid rgba(0,0,0,0.06)',
                            cursor: n.action_url ? 'pointer' : 'default',
                            background: n.is_read ? '#FFFFFF' : '#FAFAFA',
                            borderLeft: n.is_read ? '2px solid transparent' : '2px solid #0A0A0A',
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: 12,
                            transition: 'background 0.12s',
                          }}
                          onMouseEnter={e => e.currentTarget.style.background = '#F8F9FA'}
                          onMouseLeave={e => {
                            e.currentTarget.style.background = n.is_read ? '#FFFFFF' : '#FAFAFA';
                          }}
                        >
                          {/* Emoji icon */}
                          <div style={{
                            width: 32, height: 32, borderRadius: '50%',
                            background: ts.bg, flexShrink: 0,
                            display: 'flex', alignItems: 'center',
                            justifyContent: 'center', fontSize: 14,
                          }}>
                            {ts.emoji}
                          </div>

                          {/* Content */}
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{
                              fontSize: 13,
                              fontWeight: n.is_read ? 500 : 700,
                              color: '#0A0A0A',
                              marginBottom: 3, lineHeight: 1.3,
                            }}>
                              {n.title}
                            </div>
                            <div style={{
                              fontSize: 12, color: '#4B5563',
                              overflow: 'hidden', textOverflow: 'ellipsis',
                              display: '-webkit-box',
                              WebkitLineClamp: 2,
                              WebkitBoxOrient: 'vertical',
                            }}>
                              {n.message}
                            </div>
                            <div style={{
                              fontSize: 11, color: '#9CA3AF', marginTop: 3,
                              fontFamily: "'JetBrains Mono', monospace",
                            }}>
                              {n.time_ago}
                            </div>
                          </div>

                          {/* Right: unread dot + delete */}
                          <div style={{
                            display: 'flex', flexDirection: 'column',
                            alignItems: 'center', gap: 8, flexShrink: 0,
                          }}>
                            {!n.is_read && (
                              <span style={{
                                width: 6, height: 6, borderRadius: '50%',
                                background: '#0A0A0A', display: 'block', marginTop: 4,
                              }} />
                            )}
                            <button
                              onClick={(e) => handleDelete(n.id, e)}
                              style={{
                                background: 'none', border: 'none',
                                cursor: 'pointer', padding: 2,
                                opacity: 0.4, display: 'flex',
                              }}
                              onMouseEnter={e => e.currentTarget.style.opacity = '1'}
                              onMouseLeave={e => e.currentTarget.style.opacity = '0.4'}
                            >
                              <Trash2 size={12} color="#6B7280" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ))
              )}
            </div>

            {/* Footer */}
            <div style={{
              padding: '14px 20px',
              borderTop: '1px solid rgba(0,0,0,0.08)',
              flexShrink: 0,
            }}>
              <button
                onClick={() => { closeDrawer(); navigate('/app/alerts'); }}
                style={{
                  background: 'none', border: 'none', cursor: 'pointer',
                  fontSize: 13, fontWeight: 500, color: '#0A0A0A',
                  padding: 0, textDecoration: 'none',
                }}
                onMouseEnter={e => e.currentTarget.style.textDecoration = 'underline'}
                onMouseLeave={e => e.currentTarget.style.textDecoration = 'none'}
              >
                View All Alerts →
              </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
