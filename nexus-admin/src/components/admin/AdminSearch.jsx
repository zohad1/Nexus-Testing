import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search, X, LayoutDashboard, Brain,
  AlertTriangle, Database, FileText,
  Bell, Users, Shield, User, Loader, Settings, BarChart2,
} from 'lucide-react';
import { getToken } from '../../lib/api';

const API_BASE = 'http://localhost:8000/admin';

const ICON_MAP = {
  grid:     LayoutDashboard,
  brain:    Brain,
  alert:    AlertTriangle,
  database: Database,
  file:     FileText,
  bell:     Bell,
  users:    Users,
  shield:   Shield,
  user:     User,
  settings: Settings,
  chart:    BarChart2,
};

const TYPE_LABELS = {
  page:   'Pages',
  user:   'Users',
  alert:  'Alerts',
  report: 'Reports',
};

const TYPE_COLORS = {
  page:   { bg: 'rgba(37,99,235,0.08)',  text: '#2563EB' },
  user:   { bg: 'rgba(22,163,74,0.08)',  text: '#16A34A' },
  alert:  { bg: 'rgba(220,38,38,0.08)', text: '#DC2626' },
  report: { bg: 'rgba(217,119,6,0.08)', text: '#D97706' },
};

const QUICK_NAV = [
  { title: 'Dashboard',   path: '/dashboard',     icon: 'grid'     },
  { title: 'Users',       path: '/users',          icon: 'users'    },
  { title: 'Alerts',      path: '/alerts',         icon: 'alert'    },
  { title: 'AI Models',   path: '/ai-models',      icon: 'brain'    },
  { title: 'Audit Trail', path: '/audit',          icon: 'shield'   },
];

export default function AdminSearch() {
  const navigate    = useNavigate();
  const inputRef    = useRef(null);
  const wrapperRef  = useRef(null);
  const debounceRef = useRef(null);

  const [query,       setQuery]       = useState('');
  const [results,     setResults]     = useState([]);
  const [loading,     setLoading]     = useState(false);
  const [open,        setOpen]        = useState(false);
  const [activeIdx,   setActiveIdx]   = useState(-1);
  const [hasSearched, setHasSearched] = useState(false);

  /* ── Keyboard shortcuts ─────────────────────────────────────────────── */
  useEffect(() => {
    const handler = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      }
      if (e.key === 'Escape') {
        setOpen(false);
        setQuery('');
        inputRef.current?.blur();
      }
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, []);

  /* ── Close on outside click ─────────────────────────────────────────── */
  useEffect(() => {
    const handler = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  /* ── Debounced search ───────────────────────────────────────────────── */
  const doSearch = useCallback(async (q) => {
    if (!q || !q.trim()) {
      setResults([]);
      setHasSearched(false);
      return;
    }
    setLoading(true);
    setHasSearched(true);
    try {
      const res = await fetch(
        `${API_BASE}/search?q=${encodeURIComponent(q.trim())}&limit=12`,
        { headers: { Authorization: `Bearer ${getToken()}` } }
      );
      if (res.ok) {
        const data = await res.json();
        setResults(data.results || []);
        setActiveIdx(-1);
      }
    } catch {}
    finally { setLoading(false); }
  }, []);

  const handleChange = (e) => {
    const val = e.target.value;
    setQuery(val);
    setOpen(true);
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => doSearch(val), 220);
  };

  const handleSelect = (result) => {
    navigate(result.path);
    setOpen(false);
    setQuery('');
    setResults([]);
    setHasSearched(false);
    inputRef.current?.blur();
  };

  /* ── Arrow key / Enter navigation ──────────────────────────────────── */
  const handleKeyDown = (e) => {
    if (!open) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx(i => Math.min(i + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx(i => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      if (activeIdx >= 0 && results[activeIdx]) {
        e.preventDefault();
        handleSelect(results[activeIdx]);
      } else if (query.trim()) {
        // fallback: navigate to users search
        navigate(`/users?search=${encodeURIComponent(query.trim())}`);
        setOpen(false);
        setQuery('');
      }
    }
  };

  const clear = () => {
    setQuery('');
    setResults([]);
    setOpen(false);
    setHasSearched(false);
    clearTimeout(debounceRef.current);
    inputRef.current?.focus();
  };

  /* ── Group results by type ──────────────────────────────────────────── */
  const grouped    = {};
  for (const r of results) {
    if (!grouped[r.type]) grouped[r.type] = [];
    grouped[r.type].push(r);
  }
  const GROUP_ORDER = ['page', 'user', 'alert', 'report'];

  const showDropdown = open;
  const showEmpty    = showDropdown && hasSearched && !loading && results.length === 0;
  const showResults  = showDropdown && results.length > 0;
  const showQuick    = showDropdown && !query.trim() && !hasSearched;

  return (
    <div ref={wrapperRef} style={{ position: 'relative', width: 280 }}>

      {/* ── Input ─────────────────────────────────────────────────────── */}
      <div
        onClick={() => { inputRef.current?.focus(); setOpen(true); }}
        style={{
          display:      'flex',
          alignItems:   'center',
          gap:          8,
          padding:      '7px 10px',
          background:   'var(--bg-surface)',
          border:       `1px solid ${open ? '#0A0A0A' : 'var(--border-base)'}`,
          borderRadius: 'var(--radius-md)',
          cursor:       'text',
          transition:   'border-color 0.15s',
          boxSizing:    'border-box',
        }}
      >
        {loading ? (
          <Loader size={13} color="var(--text-muted)"
            style={{ animation: 'adminSearchSpin 0.8s linear infinite', flexShrink: 0 }} />
        ) : (
          <Search size={13} color="var(--text-muted)" style={{ flexShrink: 0 }} />
        )}

        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          onFocus={() => { setOpen(true); }}
          placeholder="Search admin..."
          autoComplete="off"
          spellCheck="false"
          style={{
            flex:       1,
            background: 'none',
            border:     'none',
            outline:    'none',
            fontSize:   13,
            color:      'var(--text-primary)',
            fontFamily: 'inherit',
            minWidth:   0,
          }}
        />

        {query ? (
          <button
            onMouseDown={e => { e.preventDefault(); clear(); }}
            style={{
              background: 'none', border: 'none', cursor: 'pointer',
              display: 'flex', color: 'var(--text-muted)', padding: 0, flexShrink: 0,
            }}
          >
            <X size={13} />
          </button>
        ) : (
          <span style={{
            fontFamily:   'var(--font-mono)',
            fontSize:     10,
            color:        'var(--text-muted)',
            background:   'var(--bg-elevated)',
            border:       '1px solid var(--border-base)',
            borderRadius: 4,
            padding:      '1px 5px',
            flexShrink:   0,
            whiteSpace:   'nowrap',
          }}>
            ⌘K
          </span>
        )}
      </div>

      {/* ── Dropdown ──────────────────────────────────────────────────── */}
      {showDropdown && (
        <div style={{
          position:   'absolute',
          top:        'calc(100% + 6px)',
          left:       '50%',
          transform:  'translateX(-50%)',
          width:      340,
          background: '#FFFFFF',
          border:     '1px solid var(--border-base)',
          borderRadius: 10,
          boxShadow:  '0 8px 32px rgba(0,0,0,0.12)',
          zIndex:     500,
          overflow:   'hidden',
          maxHeight:  480,
          overflowY:  'auto',
        }}>

          {/* Quick navigation (no query) */}
          {showQuick && (
            <div style={{ padding: '10px 8px 6px' }}>
              <div style={{
                padding:       '0 8px 8px',
                fontSize:      10,
                fontWeight:    700,
                color:         'var(--text-muted)',
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
                fontFamily:    'var(--font-mono)',
              }}>
                Quick navigation
              </div>
              {QUICK_NAV.map((item, i) => {
                const Icon = ICON_MAP[item.icon] || Search;
                return (
                  <button
                    key={i}
                    onMouseDown={e => { e.preventDefault(); handleSelect(item); }}
                    style={{
                      display:      'flex',
                      alignItems:   'center',
                      gap:          10,
                      width:        '100%',
                      padding:      '8px 10px',
                      background:   'none',
                      border:       'none',
                      borderRadius: 6,
                      cursor:       'pointer',
                      textAlign:    'left',
                    }}
                    onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-hover)'}
                    onMouseLeave={e => e.currentTarget.style.background = 'none'}
                  >
                    <div style={{
                      width:          28,
                      height:         28,
                      borderRadius:   7,
                      background:     'var(--bg-surface)',
                      border:         '1px solid var(--border-base)',
                      display:        'flex',
                      alignItems:     'center',
                      justifyContent: 'center',
                      flexShrink:     0,
                    }}>
                      <Icon size={13} color="var(--text-secondary)" />
                    </div>
                    <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-primary)' }}>
                      {item.title}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* No results */}
          {showEmpty && (
            <div style={{
              padding:   '32px 16px',
              textAlign: 'center',
              color:     'var(--text-muted)',
              fontSize:  13,
            }}>
              <div style={{ fontSize: 28, marginBottom: 8 }}>🔍</div>
              No results for "<strong style={{ color: 'var(--text-primary)' }}>{query}</strong>"
            </div>
          )}

          {/* Grouped results */}
          {showResults && GROUP_ORDER.map(type => {
            const group = grouped[type];
            if (!group || group.length === 0) return null;
            const typeColors = TYPE_COLORS[type] || TYPE_COLORS.page;

            return (
              <div key={type} style={{ paddingBottom: 4 }}>
                <div style={{
                  padding:       '8px 16px 4px',
                  fontSize:      10,
                  fontWeight:    700,
                  color:         'var(--text-muted)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.08em',
                  fontFamily:    'var(--font-mono)',
                }}>
                  {TYPE_LABELS[type]}
                </div>

                {group.map((result) => {
                  const globalIdx = results.indexOf(result);
                  const isActive  = globalIdx === activeIdx;
                  const Icon      = ICON_MAP[result.icon] || Search;

                  return (
                    <button
                      key={result.title + globalIdx}
                      onMouseDown={e => { e.preventDefault(); handleSelect(result); }}
                      onMouseEnter={() => setActiveIdx(globalIdx)}
                      onMouseLeave={() => setActiveIdx(-1)}
                      style={{
                        display:    'flex',
                        alignItems: 'center',
                        gap:        12,
                        width:      '100%',
                        padding:    '8px 16px',
                        background: isActive ? 'var(--bg-hover)' : 'none',
                        border:     'none',
                        cursor:     'pointer',
                        textAlign:  'left',
                        transition: 'background 0.1s',
                      }}
                    >
                      <div style={{
                        width:          32,
                        height:         32,
                        borderRadius:   8,
                        background:     typeColors.bg,
                        display:        'flex',
                        alignItems:     'center',
                        justifyContent: 'center',
                        flexShrink:     0,
                      }}>
                        <Icon size={15} color={typeColors.text} />
                      </div>

                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{
                          fontSize:     13,
                          fontWeight:   600,
                          color:        'var(--text-primary)',
                          overflow:     'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace:   'nowrap',
                          marginBottom: 1,
                        }}>
                          {result.title}
                        </div>
                        <div style={{
                          fontSize:     11,
                          color:        'var(--text-muted)',
                          overflow:     'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace:   'nowrap',
                        }}>
                          {result.desc}
                        </div>
                      </div>

                      <span style={{
                        background:    typeColors.bg,
                        color:         typeColors.text,
                        borderRadius:  20,
                        padding:       '2px 7px',
                        fontSize:      9,
                        fontWeight:    800,
                        fontFamily:    'var(--font-mono)',
                        textTransform: 'uppercase',
                        letterSpacing: '0.06em',
                        flexShrink:    0,
                      }}>
                        {result.type}
                      </span>
                    </button>
                  );
                })}
              </div>
            );
          })}

          {/* Footer hints */}
          <div style={{
            padding:        '7px 14px',
            borderTop:      '1px solid var(--border-base)',
            background:     'var(--bg-surface)',
            display:        'flex',
            justifyContent: 'space-between',
            alignItems:     'center',
          }}>
            <div style={{ display: 'flex', gap: 10 }}>
              {[
                { key: '↑↓', label: 'navigate' },
                { key: '↵',  label: 'select'   },
                { key: 'esc', label: 'close'    },
              ].map(hint => (
                <span key={hint.key} style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 10, color: 'var(--text-muted)' }}>
                  <kbd style={{
                    background:   'var(--bg-elevated)',
                    border:       '1px solid var(--border-base)',
                    borderRadius: 3,
                    padding:      '1px 5px',
                    fontFamily:   'var(--font-mono)',
                    fontSize:     10,
                  }}>
                    {hint.key}
                  </kbd>
                  {hint.label}
                </span>
              ))}
            </div>
            {results.length > 0 && (
              <span style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                {results.length} result{results.length !== 1 ? 's' : ''}
              </span>
            )}
          </div>
        </div>
      )}

      <style>{`
        @keyframes adminSearchSpin {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}
