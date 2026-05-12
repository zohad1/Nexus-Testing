import { useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import * as Select from '@radix-ui/react-select';
import FeatureLock from '../components/ui/FeatureLock';
import { ChevronDown, ChevronUp, CheckCircle, XCircle, AlertCircle, Clock } from 'lucide-react';
import { mockPrices } from '../lib/mockData';
import { decisionAPI } from '../lib/api';
import useCurrencyStore from '../store/useCurrencyStore';
import {
  pageVariants, staggerContainer, staggerItem,
  slideInRight, fadeIn, expandDown,
} from '../lib/animations';

const panel = {
  background:   'var(--bg-surface)',
  border:       '1px solid var(--border-subtle)',
  borderRadius: 'var(--radius-lg)',
};

/* ── Radix Select helpers ────────────────────────────────────────────────── */
function NxSelect({ value, onValueChange, placeholder, children }) {
  return (
    <Select.Root value={value} onValueChange={onValueChange}>
      <Select.Trigger style={{
        width: '100%', height: 44,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '0 14px',
        background: 'var(--bg-elevated)', border: '1px solid var(--border-base)',
        borderRadius: 'var(--radius-md)',
        fontFamily: "'DM Sans', sans-serif", fontSize: 14,
        color: value ? 'var(--text-primary)' : 'var(--text-muted)',
        cursor: 'pointer', outline: 'none',
      }}>
        <Select.Value placeholder={placeholder} />
        <Select.Icon><ChevronDown size={14} style={{ color: 'var(--text-muted)' }} /></Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content style={{
          background: 'var(--bg-surface)', border: '1px solid var(--border-base)',
          borderRadius: 'var(--radius-md)', boxShadow: '0 8px 32px rgba(0,0,0,0.12)',
          zIndex: 999, overflow: 'hidden',
        }}>
          <Select.Viewport style={{ padding: 4 }}>{children}</Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}

function NxOption({ value, children }) {
  return (
    <Select.Item value={value} style={{
      padding: '8px 12px', fontFamily: "'DM Sans', sans-serif", fontSize: 14,
      color: 'var(--text-primary)', borderRadius: 'var(--radius-md)',
      cursor: 'pointer', outline: 'none', userSelect: 'none',
    }}
      onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-elevated)'}
      onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
    >
      <Select.ItemText>{children}</Select.ItemText>
    </Select.Item>
  );
}

/* ── Score dial ──────────────────────────────────────────────────────────── */
function ScoreDial({ score }) {
  const r     = 48;
  const circ  = 2 * Math.PI * r;
  const dash  = (score / 10) * circ;  // score is 1-10, map to 0-100%
  const color = score <= 3 ? '#16A34A' : score <= 6 ? '#D97706' : score <= 8 ? '#DC2626' : '#991B1B';
  const label = score <= 3 ? 'LOW RISK' : score <= 6 ? 'MEDIUM RISK' : score <= 8 ? 'HIGH RISK' : 'CRITICAL';
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
      <svg width={120} height={120} viewBox="0 0 120 120">
        <circle cx={60} cy={60} r={r} fill="none" stroke="var(--bg-elevated)" strokeWidth={8} />
        <circle cx={60} cy={60} r={r} fill="none" stroke={color} strokeWidth={8}
          strokeDasharray={`${dash} ${circ - dash}`} strokeLinecap="round"
          transform="rotate(-90 60 60)"
          style={{ transition: 'stroke-dasharray 0.8s cubic-bezier(0.16,1,0.3,1)' }}
        />
        <text x={60} y={60} textAnchor="middle" dominantBaseline="central" fill={color}
          style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 26, fontWeight: 700 }}>
          {score}
        </text>
      </svg>
      <span style={{
        fontFamily: "'DM Sans', sans-serif", fontSize: 11,
        fontWeight: 600, letterSpacing: '0.1em', color,
      }}>
        {label}
      </span>
    </div>
  );
}

const HISTORY_COLS = ['Date', 'Coin', 'Action', 'Qty', 'Risk Score', 'Decision', 'Outcome'];

/* ── Main component ──────────────────────────────────────────────────────── */
export default function DecisionPage() {
  const { fmt: fmtCurrency } = useCurrencyStore();
  const [activeTab,      setActiveTab]      = useState('challenge');
  const [coin,           setCoin]           = useState('');
  const [action,         setAction]         = useState('');
  const [quantity,       setQuantity]       = useState('');
  const [entryPrice,     setEntryPrice]     = useState('');
  const [showAdvanced,   setShowAdvanced]   = useState(false);
  const [quantityError,  setQuantityError]  = useState('');
  const [isAssessing,    setIsAssessing]    = useState(false);
  const [result,         setResult]         = useState(null);
  const [apiError,       setApiError]       = useState('');
  const [showAnalogues,  setShowAnalogues]  = useState(false);
  const [history,        setHistory]        = useState([]);

  const selectedCoin = mockPrices.find(c => c.symbol === coin);
  const canAssess    = coin && action && quantity.trim();

  const handleCoinChange = useCallback((val) => {
    setCoin(val);
    const c = mockPrices.find(p => p.symbol === val);
    if (c) setEntryPrice(String(c.price));
  }, []);

  async function handleAssess() {
    if (!quantity.trim() || isNaN(Number(quantity)) || Number(quantity) <= 0) {
      setQuantityError('Enter a valid quantity.');
      return;
    }
    setQuantityError('');
    setApiError('');
    setIsAssessing(true);
    setResult(null);

    try {
      const res = await decisionAPI.analyzeTrade({
        symbol:      coin,
        side:        action === 'HOLD' ? 'BUY' : action,  // HOLD → BUY for API, we adjust display
        quantity:    parseFloat(quantity),
        entry_price: entryPrice ? parseFloat(entryPrice) : null,
      });
      setResult({ ...res.data, _requestedAction: action });
    } catch (err) {
      const detail = err?.response?.data?.detail;
      setApiError(detail || 'Analysis failed. Make sure backend is running.');
    } finally {
      setIsAssessing(false);
    }
  }

  function handleAccept() {
    if (!result) return;
    setHistory(h => [{
      date:     new Date().toLocaleDateString(),
      coin,
      action,
      quantity,
      score:    result.outcome_stats?.risk_score ?? '—',
      decision: 'ACCEPTED',
      outcome:  '—',
    }, ...h]);
    resetForm();
  }

  function resetForm() {
    setResult(null);
    setCoin(''); setAction(''); setQuantity(''); setEntryPrice('');
    setApiError('');
  }

  // Derive display values from API result
  const stats     = result?.outcome_stats   || {};
  const analogues = result?.analogues       || {};
  const context   = result?.market_context  || {};
  const rec       = stats.recommendation    || 'WAIT';
  const recColor  = rec === 'EXECUTE' ? '#16A34A' : rec === 'AVOID' ? '#DC2626' : '#D97706';
  const recLabel  = rec === 'EXECUTE' ? 'EXECUTE' : rec === 'AVOID' ? 'AVOID' : 'WAIT';

  const inputBase = (hasError = false) => ({
    width: '100%', height: 44,
    background: 'var(--bg-elevated)',
    border: `1px solid ${hasError ? 'var(--negative)' : 'var(--border-base)'}`,
    borderRadius: 'var(--radius-md)',
    padding: '0 14px',
    fontFamily: "'DM Sans', sans-serif", fontSize: 14,
    color: 'var(--text-primary)', outline: 'none',
  });

  return (
    <FeatureLock
      feature="decision_engine"
      requiredPlan="trader"
      title="Decision Engine requires Trader plan"
      description="AI assesses your trade against historical analogues before you execute."
    >
      <motion.div variants={pageVariants} initial="initial" animate="animate" exit="exit">
        <div style={{ padding: '28px 28px 48px' }}>

          {/* Header + tab toggle */}
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 28 }}>
            <div>
              <h1 style={{ fontFamily: "'Syne', sans-serif", fontSize: 26, fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.02em' }}>
                Decision Engine
              </h1>
              <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 14, color: 'var(--text-secondary)', marginTop: 4 }}>
                Historical Analogues · Find similar past market conditions · See what happened next
              </p>
            </div>
            <div style={{
              display: 'flex', background: 'var(--bg-elevated)',
              border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-md)',
              padding: 3, gap: 2,
            }}>
              {['challenge', 'history'].map(tab => (
                <button key={tab} onClick={() => setActiveTab(tab)} style={{
                  padding: '6px 18px', borderRadius: 'var(--radius-md)', border: 'none',
                  background: activeTab === tab ? '#0A0A0A' : 'transparent',
                  color: activeTab === tab ? '#FFFFFF' : 'var(--text-secondary)',
                  fontFamily: "'DM Sans', sans-serif", fontSize: 13, fontWeight: 500,
                  cursor: 'pointer', transition: 'all 200ms', textTransform: 'capitalize',
                }}>
                  {tab === 'challenge' ? 'Challenge' : 'History'}
                </button>
              ))}
            </div>
          </div>

          <AnimatePresence mode="wait">
            {/* ── CHALLENGE TAB ─────────────────────────────────────────── */}
            {activeTab === 'challenge' && (
              <motion.div key="challenge" variants={fadeIn} initial="initial" animate="animate" exit="exit"
                style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24, alignItems: 'start' }}>

                {/* LEFT — Trade Form */}
                <div style={{ ...panel, padding: '28px 28px 32px' }}>
                  <h2 style={{ fontFamily: "'Syne', sans-serif", fontSize: 20, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 6 }}>
                    Challenge a Trade
                  </h2>
                  <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 13, color: 'var(--text-secondary)', marginBottom: 24, lineHeight: 1.5 }}>
                    AI finds similar historical market situations and shows what happened next
                  </p>

                  {/* Coin */}
                  <div style={{ marginBottom: 18 }}>
                    <label style={{ display: 'block', fontFamily: "'DM Sans', sans-serif", fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 7, letterSpacing: '0.04em', textTransform: 'uppercase' }}>
                      Coin
                    </label>
                    <NxSelect value={coin} onValueChange={handleCoinChange} placeholder="Select a coin…">
                      {mockPrices.map(c => (
                        <NxOption key={c.symbol} value={c.symbol}>{c.symbol} — {c.name}</NxOption>
                      ))}
                    </NxSelect>
                  </div>

                  {/* Action */}
                  <div style={{ marginBottom: 18 }}>
                    <label style={{ display: 'block', fontFamily: "'DM Sans', sans-serif", fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 7, letterSpacing: '0.04em', textTransform: 'uppercase' }}>
                      Action
                    </label>
                    <div style={{ display: 'flex', gap: 8 }}>
                      {['BUY', 'SELL', 'HOLD'].map(a => (
                        <button key={a} onClick={() => setAction(a)} style={{
                          flex: 1, height: 44, borderRadius: 'var(--radius-md)',
                          border: `1px solid ${action === a ? 'transparent' : 'var(--border-base)'}`,
                          background: action === a ? '#0A0A0A' : 'var(--bg-elevated)',
                          color: action === a ? '#FFFFFF' : 'var(--text-secondary)',
                          fontFamily: "'DM Sans', sans-serif", fontSize: 13, fontWeight: 600,
                          letterSpacing: '0.05em', cursor: 'pointer', transition: 'all 200ms',
                        }}>
                          {a}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Quantity */}
                  <div style={{ marginBottom: 18 }}>
                    <label style={{ display: 'block', fontFamily: "'DM Sans', sans-serif", fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 7, letterSpacing: '0.04em', textTransform: 'uppercase' }}>
                      Quantity {coin ? `(${coin})` : ''}
                    </label>
                    <input type="number" placeholder="e.g. 0.1" value={quantity}
                      onChange={e => { setQuantity(e.target.value); if (quantityError) setQuantityError(''); }}
                      style={inputBase(!!quantityError)} step="any" min="0"
                    />
                    {quantityError && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 5, fontFamily: "'DM Sans', sans-serif", fontSize: 12, color: 'var(--negative)' }}>
                        <AlertCircle size={12} />{quantityError}
                      </div>
                    )}
                  </div>

                  {/* Entry Price */}
                  <div style={{ marginBottom: 18 }}>
                    <label style={{ display: 'block', fontFamily: "'DM Sans', sans-serif", fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 7, letterSpacing: '0.04em', textTransform: 'uppercase' }}>
                      Entry Price (USD) — optional
                    </label>
                    <div style={{ position: 'relative' }}>
                      <span style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', fontFamily: "'JetBrains Mono', monospace", fontSize: 14, color: 'var(--text-muted)' }}>$</span>
                      <input type="number" placeholder={selectedCoin ? String(selectedCoin.price) : 'Current price'}
                        value={entryPrice} onChange={e => setEntryPrice(e.target.value)}
                        style={{ ...inputBase(), paddingLeft: 28 }} step="any" min="0"
                      />
                    </div>
                  </div>

                  {/* How it works toggle */}
                  <button onClick={() => setShowAdvanced(v => !v)} style={{
                    display: 'flex', alignItems: 'center', gap: 6,
                    background: 'none', border: 'none',
                    fontFamily: "'DM Sans', sans-serif", fontSize: 13,
                    color: 'var(--text-secondary)', cursor: 'pointer', padding: 0,
                    marginBottom: showAdvanced ? 16 : 24,
                  }}>
                    {showAdvanced ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    How It Works
                  </button>

                  <AnimatePresence>
                    {showAdvanced && (
                      <motion.div variants={expandDown} initial="initial" animate="animate" exit="exit"
                        style={{ marginBottom: 24, background: 'var(--bg-elevated)', borderRadius: 'var(--radius-md)', padding: '14px 16px' }}>
                        {[
                          '1. Extracts 18-feature market fingerprint',
                          '2. Searches 90 days of price history',
                          '3. Finds 25 most similar situations',
                          '4. Analyzes outcomes 7 & 14 days later',
                          '5. Returns win rate and recommendation',
                        ].map((step, i) => (
                          <div key={i} style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 12, color: 'var(--text-secondary)', marginBottom: 6, lineHeight: 1.5 }}>
                            {step}
                          </div>
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {apiError && (
                    <div style={{
                      background: 'rgba(220,38,38,0.06)', border: '1px solid rgba(220,38,38,0.2)',
                      borderRadius: 'var(--radius-md)', padding: '10px 14px',
                      fontFamily: "'DM Sans', sans-serif", fontSize: 13, color: '#DC2626', marginBottom: 16,
                    }}>
                      {apiError}
                    </div>
                  )}

                  <motion.button onClick={handleAssess} disabled={!canAssess || isAssessing}
                    whileHover={canAssess && !isAssessing ? { scale: 1.01 } : {}}
                    whileTap={canAssess && !isAssessing ? { scale: 0.99 } : {}}
                    style={{
                      width: '100%', height: 48,
                      background: canAssess && !isAssessing ? '#0A0A0A' : 'var(--bg-elevated)',
                      color: canAssess && !isAssessing ? '#FFFFFF' : 'var(--text-muted)',
                      border: 'none', borderRadius: 'var(--radius-md)',
                      fontFamily: "'DM Sans', sans-serif", fontSize: 14, fontWeight: 600,
                      cursor: canAssess && !isAssessing ? 'pointer' : 'not-allowed',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                      transition: 'background 200ms, color 200ms',
                    }}>
                    {isAssessing ? (
                      <>
                        <span style={{
                          width: 14, height: 14, border: '2px solid rgba(255,255,255,0.3)',
                          borderTop: '2px solid #FFFFFF', borderRadius: '50%',
                          animation: 'spin 0.7s linear infinite', flexShrink: 0,
                        }} />
                        Searching history…
                      </>
                    ) : '🔍 Analyze with Historical Analogues'}
                  </motion.button>
                </div>

                {/* RIGHT — Result */}
                <AnimatePresence mode="wait">
                  {!result && !isAssessing && (
                    <motion.div key="empty" variants={fadeIn} initial="initial" animate="animate" exit="exit"
                      style={{ ...panel, padding: '48px 28px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: 420, textAlign: 'center', gap: 12 }}>
                      <div style={{ width: 48, height: 48, borderRadius: '50%', background: 'var(--bg-elevated)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Clock size={22} color="var(--text-muted)" />
                      </div>
                      <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 14, color: 'var(--text-muted)', maxWidth: 240, lineHeight: 1.6 }}>
                        Fill in the trade form and click Analyze to see what history says about similar situations.
                      </p>
                    </motion.div>
                  )}

                  {isAssessing && (
                    <motion.div key="loading" variants={fadeIn} initial="initial" animate="animate" exit="exit"
                      style={{ ...panel, padding: '48px 28px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: 420, gap: 16 }}>
                      <div style={{ width: 40, height: 40, border: '3px solid var(--bg-elevated)', borderTop: '3px solid #0A0A0A', borderRadius: '50%', animation: 'spin 0.7s linear infinite' }} />
                      <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 14, color: 'var(--text-secondary)' }}>
                        Searching {coin} price history…
                      </p>
                      <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 12, color: 'var(--text-muted)' }}>
                        Comparing market fingerprints
                      </p>
                    </motion.div>
                  )}

                  {result && !isAssessing && (
                    <motion.div key="result" variants={slideInRight} initial="initial" animate="animate" exit="exit"
                      style={{ ...panel, padding: '28px 28px 32px' }}>

                      {/* Score dial */}
                      <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 24 }}>
                        <ScoreDial score={stats.risk_score ?? 5} />
                      </div>

                      {/* Metrics row */}
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 12, marginBottom: 20 }}>
                        {[
                          { label: 'Win Rate',    value: `${stats.win_rate_14d?.toFixed(1) ?? '—'}%`, sub: '14-day historical', color: stats.win_rate_14d > 50 ? '#16A34A' : '#DC2626' },
                          { label: 'Avg Return',  value: `${stats.avg_return_14d >= 0 ? '+' : ''}${stats.avg_return_14d?.toFixed(1) ?? '—'}%`, sub: 'per match', color: stats.avg_return_14d >= 0 ? '#16A34A' : '#DC2626' },
                          { label: 'Analogues',   value: String(analogues.matches_found ?? 0), sub: 'found' },
                        ].map(m => (
                          <div key={m.label} style={{ background: 'var(--bg-elevated)', borderRadius: 'var(--radius-md)', padding: '14px 16px', textAlign: 'center' }}>
                            <div style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 6 }}>{m.label}</div>
                            <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 20, fontWeight: 700, color: m.color || 'var(--text-primary)' }}>{m.value}</div>
                            <div style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 11, color: 'var(--text-muted)', marginTop: 3 }}>
                              {m.label === 'Win Rate' && result.reliability ? (
                                <span style={{
                                  color: result.reliability === 'HIGH'   ? '#16A34A'
                                       : result.reliability === 'MEDIUM' ? '#D97706'
                                       : '#DC2626',
                                  fontWeight: 700,
                                }}>
                                  {result.reliability} RELIABILITY
                                </span>
                              ) : m.sub}
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Sample size warning */}
                      {result.sample_size_warning && (
                        <div style={{
                          background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.2)',
                          borderRadius: 8, padding: '10px 14px', marginBottom: 16,
                          fontSize: 12, color: '#D97706',
                          display: 'flex', alignItems: 'flex-start', gap: 8,
                        }}>
                          <span style={{ flexShrink: 0, marginTop: 1 }}>⚠️</span>
                          <span>{result.reliability_note} Win rate based on small sample — collect more price history for reliable signals.</span>
                        </div>
                      )}

                      {/* Recommendation */}
                      <div style={{
                        background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)',
                        borderLeft: `3px solid ${recColor}`, borderRadius: 'var(--radius-md)',
                        padding: '16px 18px', marginBottom: 20,
                      }}>
                        <div style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 10, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.12em', marginBottom: 8 }}>
                          AI RECOMMENDATION — {result._requestedAction} {coin}
                        </div>
                        <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 22, fontWeight: 700, color: recColor, marginBottom: 10 }}>
                          {recLabel}
                        </div>
                        <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.65 }}>
                          {stats.rec_reason}
                        </p>
                        {result.outcomes_usd && (
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 8, marginTop: 14, paddingTop: 14, borderTop: '1px solid var(--border-subtle)' }}>
                            {[
                              { label: 'Best Case',  value: fmtCurrency(result.outcomes_usd.best_case),  color: '#16A34A' },
                              { label: 'Expected',   value: fmtCurrency(result.outcomes_usd.expected),   color: 'var(--text-primary)' },
                              { label: 'Worst Case', value: fmtCurrency(result.outcomes_usd.worst_case), color: '#DC2626' },
                            ].map(o => (
                              <div key={o.label} style={{ textAlign: 'center' }}>
                                <div style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 10, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 4 }}>{o.label}</div>
                                <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 13, fontWeight: 700, color: o.color }}>{o.value}</div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Historical Analogues toggle */}
                      {analogues.matches?.length > 0 && (
                        <div style={{ marginBottom: 20 }}>
                          <button onClick={() => setShowAnalogues(v => !v)} style={{
                            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                            width: '100%', background: 'none', border: 'none', padding: '0 0 12px',
                            cursor: 'pointer', fontFamily: "'DM Sans', sans-serif",
                            fontSize: 13, fontWeight: 600, color: 'var(--text-primary)',
                          }}>
                            <span>Historical Matches ({analogues.matches_found})</span>
                            {showAnalogues ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                          </button>

                          <AnimatePresence>
                            {showAnalogues && (
                              <motion.div variants={expandDown} initial="initial" animate="animate" exit="exit">
                                <motion.div variants={staggerContainer} initial="initial" animate="animate">
                                  {analogues.matches.slice(0, 8).map((m, i) => (
                                    <motion.div key={i} variants={staggerItem} style={{
                                      display: 'grid', gridTemplateColumns: '90px 80px 1fr 60px 60px',
                                      gap: 8, alignItems: 'center', padding: '9px 0',
                                      borderBottom: i < Math.min(analogues.matches.length, 8) - 1 ? '1px solid var(--border-subtle)' : 'none',
                                    }}>
                                      <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 11, color: 'var(--text-muted)' }}>{m.date}</span>
                                      <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 11, color: 'var(--text-secondary)' }}>{fmtCurrency(m.price)}</span>
                                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                        <div style={{ width: 40, height: 3, background: 'var(--bg-elevated)', borderRadius: 2 }}>
                                          <div style={{ width: `${m.similarity * 100}%`, height: '100%', background: '#0A0A0A', borderRadius: 2 }} />
                                        </div>
                                        <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 10, color: 'var(--text-muted)' }}>{(m.similarity * 100).toFixed(0)}%</span>
                                      </div>
                                      <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontFamily: "'DM Sans', sans-serif", fontSize: 11, color: m.return_7d >= 0 ? '#16A34A' : '#DC2626' }}>
                                        {m.return_7d >= 0 ? <CheckCircle size={11} /> : <XCircle size={11} />}
                                        {m.return_7d >= 0 ? '+' : ''}{m.return_7d?.toFixed(1)}%
                                      </span>
                                      <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 11, fontWeight: 700, color: m.return_14d >= 0 ? '#16A34A' : '#DC2626', textAlign: 'right' }}>
                                        {m.return_14d >= 0 ? '+' : ''}{m.return_14d?.toFixed(1)}%
                                      </span>
                                    </motion.div>
                                  ))}
                                </motion.div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      )}

                      {/* Action buttons */}
                      <div style={{ display: 'flex', gap: 10 }}>
                        <motion.button onClick={handleAccept} whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }}
                          style={{ flex: 1, height: 42, background: '#0A0A0A', color: '#FFFFFF', border: 'none', borderRadius: 'var(--radius-md)', fontFamily: "'DM Sans', sans-serif", fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
                          Accept Trade
                        </motion.button>
                        <motion.button onClick={() => setResult(null)} whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }}
                          style={{ flex: 1, height: 42, background: 'transparent', color: 'var(--text-secondary)', border: '1px solid var(--border-base)', borderRadius: 'var(--radius-md)', fontFamily: "'DM Sans', sans-serif", fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
                          Modify
                        </motion.button>
                        <motion.button onClick={resetForm} whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }}
                          style={{ flex: 1, height: 42, background: 'transparent', color: 'var(--text-secondary)', border: '1px solid var(--border-base)', borderRadius: 'var(--radius-md)', fontFamily: "'DM Sans', sans-serif", fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
                          Reject
                        </motion.button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            )}

            {/* ── HISTORY TAB ───────────────────────────────────────────── */}
            {activeTab === 'history' && (
              <motion.div key="history" variants={fadeIn} initial="initial" animate="animate" exit="exit">
                <div style={{ ...panel, overflow: 'hidden' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '100px 70px 70px 100px 90px 100px 80px', padding: '12px 20px', borderBottom: '1px solid var(--border-subtle)', background: 'var(--bg-elevated)' }}>
                    {HISTORY_COLS.map(col => (
                      <span key={col} style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.07em' }}>{col}</span>
                    ))}
                  </div>
                  {history.length === 0 ? (
                    <div style={{ padding: '48px 20px', textAlign: 'center' }}>
                      <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 14, color: 'var(--text-muted)' }}>
                        No trade assessments yet. Go to Challenge to evaluate a trade.
                      </p>
                    </div>
                  ) : (
                    <motion.div variants={staggerContainer} initial="initial" animate="animate">
                      {history.map((row, i) => (
                        <motion.div key={i} variants={staggerItem} style={{ display: 'grid', gridTemplateColumns: '100px 70px 70px 100px 90px 100px 80px', padding: '13px 20px', borderBottom: i < history.length - 1 ? '1px solid var(--border-subtle)' : 'none', alignItems: 'center' }}>
                          <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12, color: 'var(--text-muted)' }}>{row.date}</span>
                          <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>{row.coin}</span>
                          <span style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 12, color: row.action === 'BUY' ? '#16A34A' : row.action === 'SELL' ? '#DC2626' : 'var(--text-secondary)' }}>{row.action}</span>
                          <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12, color: 'var(--text-primary)' }}>{row.quantity} {row.coin}</span>
                          <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12, color: row.score > 6 ? '#DC2626' : row.score > 3 ? '#D97706' : '#16A34A' }}>{row.score}/10</span>
                          <span style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 12, color: 'var(--text-secondary)' }}>{row.decision}</span>
                          <span style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 12, color: 'var(--text-muted)' }}>{row.outcome}</span>
                        </motion.div>
                      ))}
                    </motion.div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </motion.div>
    </FeatureLock>
  );
}
