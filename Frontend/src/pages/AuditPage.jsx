import { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import * as Select from '@radix-ui/react-select';
import * as Tooltip from '@radix-ui/react-tooltip';
import { VictoryBar, VictoryChart, VictoryAxis } from 'victory';
import {
  Info, ChevronDown, Search, Download, ChevronLeft,
  ChevronRight, ChevronUp,
} from 'lucide-react';
import { pageVariants, staggerContainer, staggerItem, expandDown } from '../lib/animations';
import { nexusTheme } from '../lib/victoryTheme';

/* ── Constants ─────────────────────────────────────────────────────────────── */
const DATE_PRESETS = ['Today', '7D', '30D', '90D', 'Custom'];
const STATUS_OPTS  = ['All', 'Success', 'Failed'];

const ACTION_TYPES = [
  'All Actions', 'Login', 'Alert Acknowledged', 'Trade Proposed',
  'Settings Changed', 'Portfolio Updated', 'Report Generated', 'System Event',
];

const ACTION_STYLE = {
  LOGIN:            { bg: '#F1F3F5',               color: '#0A0A0A' },
  ALERT_ACK:        { bg: 'rgba(22,163,74,0.08)',   color: '#16A34A' },
  TRADE_PROPOSED:   { bg: 'rgba(0,0,0,0.06)',       color: '#0A0A0A' },
  SETTINGS_CHANGED: { bg: 'rgba(217,119,6,0.08)',   color: '#D97706' },
  PRICE_FETCH:      { bg: '#F1F3F5',               color: '#4B5563' },
  FINBERT_RUN:      { bg: 'rgba(0,0,0,0.06)',       color: '#0A0A0A' },
  ANOMALY_SCAN:     { bg: 'rgba(220,38,38,0.06)',   color: '#DC2626' },
  PORTFOLIO_UPDATE: { bg: 'rgba(0,0,0,0.06)',       color: '#0A0A0A' },
  REPORT_GENERATED: { bg: '#F1F3F5',               color: '#0A0A0A' },
  SYSTEM:           { bg: '#F1F3F5',               color: '#9CA3AF' },
};

const MOCK_ENTRIES = [
  { id: 1,  ts: '2026-01-15 14:23:01', user: 'Zohad Ahmed', action: 'LOGIN',            details: 'Successful login from Chrome/Windows 11',   ip: '192.168.1.1',   status: 'Success', sessionId: 'sess_a1b2c3', requestId: 'req_001' },
  { id: 2,  ts: '2026-01-15 14:22:45', user: 'System',      action: 'PRICE_FETCH',      details: 'CoinGecko: 10 coins updated successfully',   ip: 'internal',      status: 'Success', sessionId: 'sys_auto',   requestId: 'req_002' },
  { id: 3,  ts: '2026-01-15 14:10:22', user: 'Zohad Ahmed', action: 'ALERT_ACK',        details: 'BTC Volume Spike alert acknowledged',         ip: '192.168.1.1',   status: 'Success', sessionId: 'sess_a1b2c3', requestId: 'req_003' },
  { id: 4,  ts: '2026-01-15 13:58:14', user: 'Zohad Ahmed', action: 'TRADE_PROPOSED',   details: 'BTC BUY $5000 — Risk Score: 42',             ip: '192.168.1.1',   status: 'Success', sessionId: 'sess_a1b2c3', requestId: 'req_004' },
  { id: 5,  ts: '2026-01-15 13:45:00', user: 'System',      action: 'FINBERT_RUN',      details: '50 articles processed, 3 high-confidence',   ip: 'internal',      status: 'Success', sessionId: 'sys_auto',   requestId: 'req_005' },
  { id: 6,  ts: '2026-01-15 13:30:00', user: 'System',      action: 'ANOMALY_SCAN',     details: '10 coins scanned, 2 alerts generated',       ip: 'internal',      status: 'Success', sessionId: 'sys_auto',   requestId: 'req_006' },
  { id: 7,  ts: '2026-01-15 13:15:44', user: 'Zohad Ahmed', action: 'PORTFOLIO_UPDATE', details: 'Added 0.5 BTC position at $67,240',          ip: '192.168.1.1',   status: 'Success', sessionId: 'sess_a1b2c3', requestId: 'req_007' },
  { id: 8,  ts: '2026-01-15 13:00:00', user: 'System',      action: 'PRICE_FETCH',      details: 'CoinGecko: 10 coins updated successfully',   ip: 'internal',      status: 'Success', sessionId: 'sys_auto',   requestId: 'req_008' },
  { id: 9,  ts: '2026-01-15 12:47:33', user: 'Zohad Ahmed', action: 'SETTINGS_CHANGED', details: 'Alert threshold BTC changed from 5% to 3%',  ip: '192.168.1.1',   status: 'Success', sessionId: 'sess_a1b2c3', requestId: 'req_009' },
  { id: 10, ts: '2026-01-15 12:30:00', user: 'System',      action: 'ANOMALY_SCAN',     details: '10 coins scanned, 0 alerts generated',       ip: 'internal',      status: 'Success', sessionId: 'sys_auto',   requestId: 'req_010' },
  { id: 11, ts: '2026-01-15 12:15:09', user: 'Zohad Ahmed', action: 'REPORT_GENERATED', details: 'Portfolio Summary PDF — Jan 2026 exported',  ip: '192.168.1.1',   status: 'Success', sessionId: 'sess_a1b2c3', requestId: 'req_011' },
  { id: 12, ts: '2026-01-15 12:00:00', user: 'System',      action: 'PRICE_FETCH',      details: 'CoinGecko: partial failure, 7/10 updated',   ip: 'internal',      status: 'Failed',  sessionId: 'sys_auto',   requestId: 'req_012' },
  { id: 13, ts: '2026-01-15 11:55:28', user: 'Zohad Ahmed', action: 'ALERT_ACK',        details: 'ETH Sentiment Drop alert acknowledged',       ip: '192.168.1.1',   status: 'Success', sessionId: 'sess_a1b2c3', requestId: 'req_013' },
  { id: 14, ts: '2026-01-15 11:45:00', user: 'System',      action: 'FINBERT_RUN',      details: '50 articles processed, 1 high-confidence',   ip: 'internal',      status: 'Success', sessionId: 'sys_auto',   requestId: 'req_014' },
  { id: 15, ts: '2026-01-15 11:30:00', user: 'System',      action: 'PRICE_FETCH',      details: 'CoinGecko: 10 coins updated successfully',   ip: 'internal',      status: 'Success', sessionId: 'sys_auto',   requestId: 'req_015' },
  { id: 16, ts: '2026-01-15 11:12:55', user: 'Zohad Ahmed', action: 'TRADE_PROPOSED',   details: 'ETH SELL $2000 — Risk Score: 61 (rejected)', ip: '192.168.1.1',   status: 'Failed',  sessionId: 'sess_a1b2c3', requestId: 'req_016' },
  { id: 17, ts: '2026-01-15 11:00:00', user: 'System',      action: 'ANOMALY_SCAN',     details: '10 coins scanned, 1 alert generated',        ip: 'internal',      status: 'Success', sessionId: 'sys_auto',   requestId: 'req_017' },
  { id: 18, ts: '2026-01-15 10:45:00', user: 'System',      action: 'PRICE_FETCH',      details: 'CoinGecko: 10 coins updated successfully',   ip: 'internal',      status: 'Success', sessionId: 'sys_auto',   requestId: 'req_018' },
  { id: 19, ts: '2026-01-15 10:22:17', user: 'Zohad Ahmed', action: 'LOGIN',            details: 'Successful login from Chrome/Windows 11',   ip: '192.168.1.105', status: 'Success', sessionId: 'sess_x9y8z7', requestId: 'req_019' },
  { id: 20, ts: '2026-01-15 10:15:00', user: 'System',      action: 'FINBERT_RUN',      details: '50 articles processed, 0 high-confidence',  ip: 'internal',      status: 'Success', sessionId: 'sys_auto',   requestId: 'req_020' },
];

const HOURLY_DATA = [
  { x: 10, y: 3 }, { x: 11, y: 5 }, { x: 12, y: 7 }, { x: 13, y: 9 },
  { x: 14, y: 12 }, { x: 15, y: 6 }, { x: 16, y: 3 }, { x: 17, y: 2 },
];

const TOP_ACTIONS = [
  { action: 'PRICE_FETCH',  count: 24 },
  { action: 'LOGIN',        count: 8  },
  { action: 'ANOMALY_SCAN', count: 6  },
  { action: 'FINBERT_RUN',  count: 4  },
  { action: 'ALERT_ACK',    count: 3  },
];

/* ── Helpers ───────────────────────────────────────────────────────────────── */
const panel = {
  background: '#FFFFFF',
  border: '1px solid rgba(0,0,0,0.08)',
  borderRadius: 8,
};

const monoSm = {
  fontFamily: "'JetBrains Mono', monospace",
  fontSize: 11,
};

function truncate(str, n) {
  return str.length > n ? str.slice(0, n) + '…' : str;
}

/* ── ActionBadge ────────────────────────────────────────────────────────────── */
function ActionBadge({ action }) {
  const s = ACTION_STYLE[action] || ACTION_STYLE.SYSTEM;
  return (
    <span style={{
      ...monoSm, fontWeight: 600, padding: '3px 7px',
      borderRadius: 4, background: s.bg, color: s.color,
      whiteSpace: 'nowrap',
    }}>
      {action}
    </span>
  );
}

/* ── StatusDot ──────────────────────────────────────────────────────────────── */
function StatusDot({ status }) {
  const ok = status === 'Success';
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
      <span style={{
        width: 6, height: 6, borderRadius: '50%',
        background: ok ? '#16A34A' : '#DC2626',
        flexShrink: 0,
      }} />
      <span style={{ fontSize: 12, color: ok ? '#16A34A' : '#DC2626', fontWeight: 500 }}>{status}</span>
    </div>
  );
}

/* ── NxSelect ───────────────────────────────────────────────────────────────── */
function NxSelect({ value, onValueChange, options, placeholder }) {
  return (
    <Select.Root value={value} onValueChange={onValueChange}>
      <Select.Trigger style={{
        display: 'flex', alignItems: 'center', gap: 6,
        padding: '7px 12px', background: '#FFFFFF',
        border: '1px solid rgba(0,0,0,0.12)', borderRadius: 6,
        cursor: 'pointer', outline: 'none', whiteSpace: 'nowrap',
        fontFamily: 'inherit', fontSize: 13, color: '#0A0A0A',
        minWidth: 160,
      }}>
        <Select.Value placeholder={placeholder} />
        <Select.Icon style={{ marginLeft: 'auto' }}>
          <ChevronDown size={12} color="#4B5563" />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content position="popper" sideOffset={4} style={{
          background: '#FFFFFF', border: '1px solid rgba(0,0,0,0.1)',
          borderRadius: 8, padding: 4, minWidth: 180,
          boxShadow: '0 4px 20px rgba(0,0,0,0.1)', zIndex: 200,
        }}>
          <Select.Viewport>
            {options.map(o => (
              <Select.Item key={o} value={o} style={{
                padding: '8px 12px', cursor: 'pointer', borderRadius: 4,
                fontSize: 13, color: '#0A0A0A', outline: 'none',
                listStyle: 'none',
              }}
                onMouseEnter={e => e.currentTarget.style.background = '#F8F9FA'}
                onMouseLeave={e => e.currentTarget.style.background = 'none'}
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

/* ── PillGroup ──────────────────────────────────────────────────────────────── */
function PillGroup({ options, active, onSelect }) {
  return (
    <div style={{ display: 'flex', gap: 5 }}>
      {options.map(o => (
        <button
          key={o}
          onClick={() => onSelect(o)}
          style={{
            padding: '5px 11px',
            background: active === o ? '#0A0A0A' : '#F1F3F5',
            color: active === o ? '#FFFFFF' : '#4B5563',
            border: active === o ? 'none' : '1px solid rgba(0,0,0,0.08)',
            borderRadius: 20, fontSize: 12,
            fontFamily: "'JetBrains Mono', monospace",
            cursor: 'pointer', fontWeight: active === o ? 600 : 400,
            transition: 'all 0.12s',
          }}
        >
          {o}
        </button>
      ))}
    </div>
  );
}

/* ── ExpandedRow ────────────────────────────────────────────────────────────── */
function ExpandedRow({ entry, colSpan }) {
  const fields = [
    { label: 'Timestamp',   value: entry.ts },
    { label: 'User',        value: entry.user },
    { label: 'Action',      value: entry.action },
    { label: 'Details',     value: entry.details },
    { label: 'IP Address',  value: entry.ip },
    { label: 'Status',      value: entry.status },
    { label: 'Session ID',  value: entry.sessionId },
    { label: 'Request ID',  value: entry.requestId },
  ];
  return (
    <motion.tr
      key="expanded"
      variants={expandDown}
      initial="initial"
      animate="animate"
      exit="exit"
    >
      <td colSpan={colSpan} style={{ padding: 0 }}>
        <div style={{
          background: '#F8F9FA',
          borderBottom: '1px solid rgba(0,0,0,0.08)',
          padding: '14px 20px',
        }}>
          <div style={{
            display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '10px 20px',
          }}>
            {fields.map(f => (
              <div key={f.label}>
                <div style={{ fontSize: 10, color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 3, fontFamily: "'JetBrains Mono', monospace" }}>
                  {f.label}
                </div>
                <div style={{
                  fontFamily: "'JetBrains Mono', monospace", fontSize: 12,
                  color: '#0A0A0A', wordBreak: 'break-all',
                }}>
                  {f.value}
                </div>
              </div>
            ))}
          </div>
        </div>
      </td>
    </motion.tr>
  );
}

/* ── Main Page ─────────────────────────────────────────────────────────────── */
export default function AuditPage() {
  const [dateRange, setDateRange]   = useState('Today');
  const [actionType, setActionType] = useState('All Actions');
  const [statusFilter, setStatus]   = useState('All');
  const [search, setSearch]         = useState('');
  const [expandedId, setExpandedId] = useState(null);
  const [hoveredRow, setHoveredRow] = useState(null);
  const [page, setPage]             = useState(1);
  const PER_PAGE = 20;
  const TOTAL    = 341;

  const filtered = useMemo(() => {
    return MOCK_ENTRIES.filter(e => {
      if (statusFilter !== 'All' && e.status !== statusFilter) return false;
      if (actionType !== 'All Actions') {
        const map = {
          'Login': 'LOGIN', 'Alert Acknowledged': 'ALERT_ACK',
          'Trade Proposed': 'TRADE_PROPOSED', 'Settings Changed': 'SETTINGS_CHANGED',
          'Portfolio Updated': 'PORTFOLIO_UPDATE', 'Report Generated': 'REPORT_GENERATED',
          'System Event': 'SYSTEM',
        };
        if (map[actionType] && e.action !== map[actionType]) return false;
      }
      if (search) {
        const q = search.toLowerCase();
        return (
          e.user.toLowerCase().includes(q) ||
          e.action.toLowerCase().includes(q) ||
          e.details.toLowerCase().includes(q) ||
          e.ip.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [statusFilter, actionType, search]);

  function toggleRow(id) {
    setExpandedId(prev => prev === id ? null : id);
  }

  const startEntry = (page - 1) * PER_PAGE + 1;
  const endEntry   = Math.min(page * PER_PAGE, TOTAL);

  return (
    <Tooltip.Provider delayDuration={300}>
      <motion.div
        variants={pageVariants}
        initial="initial"
        animate="animate"
        exit="exit"
        style={{ padding: '28px 32px', minHeight: '100vh', background: '#F8F9FA' }}
      >
        {/* ── Header ───────────────────────────────────────────────────────── */}
        <div style={{ marginBottom: 20 }}>
          <h1 style={{
            margin: 0, fontSize: 28, fontWeight: 700, color: '#0A0A0A',
            fontFamily: "'Syne', sans-serif", lineHeight: 1.1,
          }}>
            Audit Trail
          </h1>
          <p style={{ margin: '6px 0 16px', fontSize: 13, color: '#4B5563' }}>
            Immutable log of all system and user actions
          </p>

          {/* Info banner */}
          <div style={{
            display: 'flex', alignItems: 'center', gap: 10,
            background: 'rgba(0,0,0,0.04)',
            border: '1px solid rgba(0,0,0,0.10)',
            borderLeft: '3px solid #0A0A0A',
            borderRadius: 6, padding: '12px 16px',
          }}>
            <Info size={16} color="#0A0A0A" style={{ flexShrink: 0 }} />
            <span style={{ fontSize: 13, color: '#4B5563' }}>
              Audit logs are immutable and cannot be edited or deleted.
            </span>
          </div>
        </div>

        {/* ── Filter Row ───────────────────────────────────────────────────── */}
        <div style={{
          display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20,
          flexWrap: 'wrap',
        }}>
          <PillGroup options={DATE_PRESETS} active={dateRange} onSelect={setDateRange} />

          <NxSelect
            value={actionType}
            onValueChange={setActionType}
            options={ACTION_TYPES}
            placeholder="All Actions"
          />

          <PillGroup options={STATUS_OPTS} active={statusFilter} onSelect={setStatus} />

          {/* Search */}
          <div style={{ position: 'relative', flex: 1, minWidth: 200 }}>
            <Search size={13} color="#9CA3AF" style={{
              position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)',
            }} />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search by user, action, or IP..."
              style={{
                width: '100%', padding: '7px 12px 7px 32px',
                border: '1px solid rgba(0,0,0,0.12)', borderRadius: 6,
                background: '#FFFFFF', fontSize: 13, color: '#0A0A0A',
                outline: 'none', boxSizing: 'border-box', fontFamily: 'inherit',
              }}
            />
          </div>

          <button style={{
            display: 'flex', alignItems: 'center', gap: 6,
            padding: '7px 14px', background: 'none',
            border: '1px solid #0A0A0A', borderRadius: 6,
            cursor: 'pointer', fontSize: 13, color: '#0A0A0A', fontWeight: 500,
            whiteSpace: 'nowrap',
          }}>
            <Download size={13} /> Export CSV
          </button>
        </div>

        {/* ── Two-column layout ────────────────────────────────────────────── */}
        <div style={{ display: 'flex', gap: 20, alignItems: 'flex-start' }}>

          {/* ── LEFT — Audit Table ─────────────────────────────────────────── */}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ ...panel, overflow: 'hidden' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ background: '#F8F9FA', borderBottom: '1px solid rgba(0,0,0,0.08)' }}>
                    {['TIMESTAMP', 'USER', 'ACTION', 'DETAILS', 'IP ADDRESS', 'STATUS', ''].map((h, i) => (
                      <th key={i} style={{
                        ...monoSm, padding: '10px 14px', textAlign: 'left',
                        color: '#4B5563', fontWeight: 500,
                        textTransform: 'uppercase', letterSpacing: '0.04em',
                        whiteSpace: 'nowrap',
                      }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <motion.tbody variants={staggerContainer} initial="initial" animate="animate">
                  {filtered.map((entry) => (
                    <>
                      <motion.tr
                        key={entry.id}
                        variants={staggerItem}
                        onClick={() => toggleRow(entry.id)}
                        onMouseEnter={() => setHoveredRow(entry.id)}
                        onMouseLeave={() => setHoveredRow(null)}
                        style={{
                          borderBottom: expandedId === entry.id
                            ? 'none'
                            : '1px solid rgba(0,0,0,0.06)',
                          background: hoveredRow === entry.id && expandedId !== entry.id
                            ? '#F8F9FA' : '#FFFFFF',
                          height: 48, cursor: 'pointer',
                          transition: 'background 0.12s',
                        }}
                      >
                        {/* Timestamp */}
                        <td style={{
                          ...monoSm, fontSize: 12, padding: '0 14px',
                          color: '#4B5563', whiteSpace: 'nowrap',
                        }}>
                          {entry.ts}
                        </td>

                        {/* User */}
                        <td style={{ padding: '0 14px', whiteSpace: 'nowrap' }}>
                          {entry.user === 'System' ? (
                            <span style={{ fontSize: 13, color: '#9CA3AF', fontStyle: 'italic' }}>System</span>
                          ) : (
                            <span style={{ fontSize: 13, color: '#0A0A0A' }}>{entry.user}</span>
                          )}
                        </td>

                        {/* Action badge */}
                        <td style={{ padding: '0 14px' }}>
                          <ActionBadge action={entry.action} />
                        </td>

                        {/* Details (truncated + tooltip) */}
                        <td style={{ padding: '0 14px', maxWidth: 220 }}>
                          <Tooltip.Root>
                            <Tooltip.Trigger asChild>
                              <span style={{
                                fontSize: 13, color: '#4B5563',
                                whiteSpace: 'nowrap', overflow: 'hidden',
                                textOverflow: 'ellipsis', display: 'block',
                                maxWidth: 200,
                              }}>
                                {truncate(entry.details, 40)}
                              </span>
                            </Tooltip.Trigger>
                            <Tooltip.Portal>
                              <Tooltip.Content
                                side="top"
                                sideOffset={6}
                                style={{
                                  background: '#0A0A0A', color: '#FFFFFF',
                                  padding: '8px 12px', borderRadius: 6,
                                  fontSize: 12, maxWidth: 280, lineHeight: 1.5,
                                  fontFamily: "'JetBrains Mono', monospace",
                                  zIndex: 500,
                                }}
                              >
                                {entry.details}
                                <Tooltip.Arrow style={{ fill: '#0A0A0A' }} />
                              </Tooltip.Content>
                            </Tooltip.Portal>
                          </Tooltip.Root>
                        </td>

                        {/* IP */}
                        <td style={{
                          ...monoSm, fontSize: 12, padding: '0 14px',
                          color: '#9CA3AF', whiteSpace: 'nowrap',
                        }}>
                          {entry.ip}
                        </td>

                        {/* Status */}
                        <td style={{ padding: '0 14px' }}>
                          <StatusDot status={entry.status} />
                        </td>

                        {/* Chevron */}
                        <td style={{ padding: '0 10px', width: 28 }}>
                          {expandedId === entry.id
                            ? <ChevronUp size={14} color="#9CA3AF" />
                            : <ChevronDown size={14} color="#9CA3AF" />
                          }
                        </td>
                      </motion.tr>

                      {/* Expanded detail row */}
                      <AnimatePresence>
                        {expandedId === entry.id && (
                          <ExpandedRow key={`exp-${entry.id}`} entry={entry} colSpan={7} />
                        )}
                      </AnimatePresence>
                    </>
                  ))}
                </motion.tbody>
              </table>
            </div>

            {/* ── Pagination ──────────────────────────────────────────────── */}
            <div style={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              marginTop: 16,
            }}>
              <span style={{ ...monoSm, color: '#4B5563', fontSize: 12 }}>
                Showing {startEntry}–{endEntry} of {TOTAL} entries
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <button
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  disabled={page === 1}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 4,
                    padding: '6px 12px', background: 'none',
                    border: '1px solid rgba(0,0,0,0.12)', borderRadius: 6,
                    cursor: page === 1 ? 'default' : 'pointer',
                    fontSize: 13, color: page === 1 ? '#9CA3AF' : '#0A0A0A',
                    opacity: page === 1 ? 0.5 : 1,
                  }}
                >
                  <ChevronLeft size={14} /> Previous
                </button>

                {[1, 2, 3, '…', 17, 18].map((p, i) => (
                  <button
                    key={i}
                    onClick={() => typeof p === 'number' && setPage(p)}
                    style={{
                      width: 32, height: 32,
                      background: page === p ? '#0A0A0A' : 'none',
                      color: page === p ? '#FFFFFF' : p === '…' ? '#9CA3AF' : '#4B5563',
                      border: page === p ? 'none' : '1px solid rgba(0,0,0,0.10)',
                      borderRadius: 6, cursor: p === '…' ? 'default' : 'pointer',
                      fontSize: 13, fontFamily: "'JetBrains Mono', monospace",
                      fontWeight: page === p ? 600 : 400,
                    }}
                  >
                    {p}
                  </button>
                ))}

                <button
                  onClick={() => setPage(p => Math.min(18, p + 1))}
                  disabled={page === 18}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 4,
                    padding: '6px 12px', background: 'none',
                    border: '1px solid rgba(0,0,0,0.12)', borderRadius: 6,
                    cursor: page === 18 ? 'default' : 'pointer',
                    fontSize: 13, color: page === 18 ? '#9CA3AF' : '#0A0A0A',
                    opacity: page === 18 ? 0.5 : 1,
                  }}
                >
                  Next <ChevronRight size={14} />
                </button>
              </div>
            </div>
          </div>

          {/* ── RIGHT — Sidebar ────────────────────────────────────────────── */}
          <div style={{ width: 240, flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ ...panel, padding: '20px' }}>

              {/* Summary stats */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginBottom: 16 }}>
                {[
                  { label: "Today's Actions", value: '47',          color: '#0A0A0A' },
                  { label: 'Failed Actions',  value: '2',           color: '#DC2626' },
                  { label: 'Active Sessions', value: '1',           color: '#0A0A0A' },
                  { label: 'Last Login',      value: '14:23:01',    color: '#0A0A0A' },
                ].map(s => (
                  <div key={s.label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 12, color: '#4B5563' }}>{s.label}</span>
                    <span style={{
                      fontFamily: "'JetBrains Mono', monospace",
                      fontSize: 14, fontWeight: 700, color: s.color,
                    }}>{s.value}</span>
                  </div>
                ))}
              </div>

              <div style={{ height: 1, background: 'rgba(0,0,0,0.08)', margin: '4px 0 16px' }} />

              {/* Mini bar chart */}
              <div style={{ marginBottom: 4 }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: '#0A0A0A', marginBottom: 8 }}>
                  Actions Today
                </div>
                <VictoryChart
                  theme={nexusTheme}
                  width={200} height={100}
                  padding={{ top: 8, right: 8, bottom: 24, left: 28 }}
                  style={{ parent: { overflow: 'visible' } }}
                >
                  <VictoryAxis
                    tickFormat={v => `${v}h`}
                    style={{
                      axis: { stroke: 'rgba(0,0,0,0.08)' },
                      tickLabels: { fontFamily: "'JetBrains Mono', monospace", fontSize: 8, fill: '#9CA3AF' },
                      grid: { stroke: 'none' },
                    }}
                  />
                  <VictoryAxis
                    dependentAxis
                    tickCount={3}
                    style={{
                      axis: { stroke: 'none' },
                      tickLabels: { fontFamily: "'JetBrains Mono', monospace", fontSize: 8, fill: '#9CA3AF' },
                      grid: { stroke: 'rgba(0,0,0,0.06)', strokeDasharray: '3 2' },
                    }}
                  />
                  <VictoryBar
                    data={HOURLY_DATA}
                    style={{ data: { fill: '#0A0A0A', width: 12 } }}
                    events={[{
                      target: 'data',
                      eventHandlers: {
                        onMouseEnter: () => [{ target: 'data', mutation: () => ({ style: { fill: 'rgba(0,0,0,0.5)', width: 12 } }) }],
                        onMouseLeave: () => [{ target: 'data', mutation: () => null }],
                      },
                    }]}
                  />
                </VictoryChart>
              </div>

              <div style={{ height: 1, background: 'rgba(0,0,0,0.08)', margin: '4px 0 16px' }} />

              {/* Top action types */}
              <div>
                <div style={{ fontSize: 12, fontWeight: 600, color: '#0A0A0A', marginBottom: 10 }}>
                  Top Action Types
                </div>
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  {TOP_ACTIONS.map((a, i) => (
                    <div key={a.action} style={{
                      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                      padding: '8px 0',
                      borderBottom: i < TOP_ACTIONS.length - 1 ? '1px solid rgba(0,0,0,0.06)' : 'none',
                    }}>
                      <ActionBadge action={a.action} />
                      <span style={{
                        fontFamily: "'JetBrains Mono', monospace",
                        fontSize: 12, fontWeight: 700, color: '#0A0A0A',
                      }}>{a.count}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </Tooltip.Provider>
  );
}
