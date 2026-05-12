import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import axios from 'axios';
import useCurrencyStore from '../store/useCurrencyStore';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';
const getHeaders = () => ({
  Authorization: `Bearer ${sessionStorage.getItem('nexus_token')}`
});

const STRENGTH_STYLES = {
  STRONG:   { bg: '#0A0A0A', color: '#FFFFFF', border: '#0A0A0A' },
  MODERATE: { bg: 'rgba(37,99,235,0.08)', color: '#2563EB', border: 'rgba(37,99,235,0.3)' },
  WEAK:     { bg: 'rgba(217,119,6,0.08)', color: '#D97706', border: 'rgba(217,119,6,0.3)' },
  NONE:     { bg: '#F8F9FA', color: '#9CA3AF', border: 'rgba(0,0,0,0.08)' },
};

const DIR_COLOR = {
  BULLISH: '#16A34A',
  BEARISH: '#DC2626',
  NEUTRAL: '#4B5563',
};

const card = {
  background:   '#FFFFFF',
  border:       '1px solid rgba(0,0,0,0.08)',
  borderRadius: 10,
  padding:      20,
};

export default function AISignalsPage() {
  const { fmt: fmtCurrency } = useCurrencyStore();
  const [signals,    setSignals]    = useState([]);
  const [summary,    setSummary]    = useState(null);
  const [selected,   setSelected]   = useState(null);
  const [breakdown,  setBreakdown]  = useState(null);
  const [loading,    setLoading]    = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error,      setError]      = useState('');
  const [lastUpdate, setLastUpdate] = useState(null);
  const [filter,     setFilter]     = useState('ALL');

  const loadSignals = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError('');

    try {
      const res = await axios.get(
        `${API_URL}/signals/latest`,
        { headers: getHeaders() }
      );
      setSignals(res.data.signals || []);
      setSummary(res.data.summary || null);
      setLastUpdate(new Date());
    } catch (err) {
      setError(
        err?.response?.status === 403
          ? 'AI Signals requires Trader plan. Upgrade in Settings.'
          : 'Failed to load signals. Check backend connection.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const loadBreakdown = async (symbol) => {
    try {
      const res = await axios.get(
        `${API_URL}/signals/${symbol}/breakdown`,
        { headers: getHeaders() }
      );
      setBreakdown(res.data);
    } catch {
      setBreakdown(null);
    }
  };

  useEffect(() => {
    loadSignals();
    const interval = setInterval(() => loadSignals(true), 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, [loadSignals]);

  const handleSelect = (signal) => {
    setSelected(signal);
    loadBreakdown(signal.symbol);
  };

  const filteredSignals = signals.filter(s => {
    if (filter === 'ALL')     return true;
    if (filter === 'STRONG')  return s.strength === 'STRONG';
    if (filter === 'BULLISH') return s.direction === 'BULLISH';
    if (filter === 'BEARISH') return s.direction === 'BEARISH';
    return true;
  });

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '60vh', flexDirection: 'column', gap: 16 }}>
        <div style={{ width: 36, height: 36, border: '3px solid #E5E7EB', borderTopColor: '#0A0A0A', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
        <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
        <div style={{ fontSize: 14, color: '#4B5563' }}>Generating AI signals...</div>
        <div style={{ fontSize: 12, color: '#9CA3AF' }}>Combining 4 AI models for each coin</div>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0, transition: { duration: 0.2 } }}
      style={{ padding: 24 }}
    >
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 }}>
        <div>
          <h1 style={{ fontSize: 28, fontWeight: 700, color: '#0A0A0A', margin: '0 0 6px', fontFamily: 'Syne, sans-serif' }}>
            AI Signals
          </h1>
          <p style={{ fontSize: 14, color: '#4B5563', margin: 0 }}>
            Isolation Forest · Prophet · Historical Analogues · Technical Indicators
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {lastUpdate && (
            <div style={{ fontSize: 11, color: '#9CA3AF', fontFamily: 'JetBrains Mono, monospace' }}>
              Updated {lastUpdate.toLocaleTimeString()}
            </div>
          )}
          <button
            onClick={() => loadSignals(true)}
            disabled={refreshing}
            style={{
              display: 'flex', alignItems: 'center', gap: 6,
              padding: '8px 14px', borderRadius: 20,
              border: '1px solid rgba(0,0,0,0.12)',
              background: '#FFFFFF', cursor: refreshing ? 'not-allowed' : 'pointer',
              fontSize: 12, color: '#4B5563', fontFamily: 'JetBrains Mono, monospace',
            }}
          >
            {refreshing ? '⟳ Refreshing...' : '⟳ Refresh'}
          </button>
        </div>
      </div>

      {error && (
        <div style={{ background: 'rgba(220,38,38,0.06)', border: '1px solid rgba(220,38,38,0.2)', borderRadius: 8, padding: '16px 20px', marginBottom: 20, fontSize: 14, color: '#DC2626' }}>
          {error}
        </div>
      )}

      {/* Summary strip */}
      {summary && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 10, marginBottom: 20 }}>
          {[
            { label: 'STRONG Signals',   value: summary.strong_count,   color: '#0A0A0A' },
            { label: 'MODERATE Signals', value: summary.moderate_count, color: '#2563EB' },
            { label: 'BULLISH Coins',    value: summary.bullish_count,  color: '#16A34A' },
            { label: 'BEARISH Coins',    value: summary.bearish_count,  color: '#DC2626' },
            { label: 'WEAK / No Signal', value: (summary.weak_count || 0) + (summary.none_count || 0), color: '#9CA3AF' },
          ].map(m => (
            <div key={m.label} style={card}>
              <div style={{ fontSize: 9, color: '#9CA3AF', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8, fontFamily: 'JetBrains Mono, monospace' }}>
                {m.label}
              </div>
              <div style={{ fontSize: 28, fontWeight: 800, color: m.color, fontFamily: 'JetBrains Mono, monospace' }}>
                {m.value}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Filters */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        {['ALL', 'STRONG', 'BULLISH', 'BEARISH'].map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            style={{
              padding: '6px 14px', borderRadius: 20,
              border: `1px solid ${filter === f ? '#0A0A0A' : 'rgba(0,0,0,0.10)'}`,
              background: filter === f ? '#0A0A0A' : '#FFFFFF',
              color:  filter === f ? '#FFFFFF' : '#4B5563',
              fontSize: 12, fontWeight: filter === f ? 700 : 400,
              cursor: 'pointer',
              fontFamily: 'JetBrains Mono, monospace',
            }}
          >
            {f}
          </button>
        ))}
        <div style={{ fontSize: 12, color: '#9CA3AF', marginLeft: 'auto', display: 'flex', alignItems: 'center' }}>
          {filteredSignals.length} coins shown
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: selected ? '1fr 400px' : '1fr', gap: 20 }}>

        {/* Signals grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 12, alignContent: 'start' }}>
          {filteredSignals.map(signal => {
            const strength   = signal.strength || 'NONE';
            const style      = STRENGTH_STYLES[strength] || STRENGTH_STYLES.NONE;
            const isSelected = selected?.symbol === signal.symbol;
            const score      = signal.combined_score || 50;
            const deviation  = Math.abs(score - 50);

            return (
              <motion.div
                key={signal.symbol}
                whileHover={{ translateY: -2 }}
                onClick={() => handleSelect(signal)}
                style={{
                  background:   isSelected ? '#0A0A0A' : '#FFFFFF',
                  border:       `1px solid ${isSelected ? '#0A0A0A' : 'rgba(0,0,0,0.08)'}`,
                  borderRadius: 10,
                  padding:      18,
                  cursor:       'pointer',
                  transition:   'all 0.15s',
                }}
              >
                {/* Top row */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
                  <div>
                    <div style={{ fontSize: 16, fontWeight: 800, color: isSelected ? '#FFFFFF' : '#0A0A0A', fontFamily: 'JetBrains Mono, monospace' }}>
                      {signal.symbol}
                    </div>
                    {signal.current_price > 0 && (
                      <div style={{ fontSize: 11, color: isSelected ? 'rgba(255,255,255,0.4)' : '#9CA3AF', fontFamily: 'JetBrains Mono, monospace', marginTop: 2 }}>
                        {fmtCurrency(signal.current_price)}
                      </div>
                    )}
                  </div>

                  <div style={{
                    padding: '4px 10px',
                    borderRadius: 20,
                    background: isSelected ? 'rgba(255,255,255,0.15)' : style.bg,
                    border: `1px solid ${isSelected ? 'rgba(255,255,255,0.2)' : style.border}`,
                    fontSize: 10, fontWeight: 800,
                    color: isSelected ? '#FFFFFF' : style.color,
                    fontFamily: 'JetBrains Mono, monospace',
                    letterSpacing: '0.06em',
                  }}>
                    {strength}
                  </div>
                </div>

                {/* Direction */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                  <span style={{ fontSize: 22 }}>
                    {signal.direction === 'BULLISH' ? '↑' : signal.direction === 'BEARISH' ? '↓' : '→'}
                  </span>
                  <div>
                    <div style={{
                      fontSize: 15, fontWeight: 800,
                      color: isSelected ? '#FFFFFF' : DIR_COLOR[signal.direction] || '#4B5563',
                    }}>
                      {signal.direction}
                    </div>
                    <div style={{ fontSize: 11, color: isSelected ? 'rgba(255,255,255,0.5)' : '#9CA3AF' }}>
                      {signal.confidence}% confidence · {signal.models_available}/4 models
                    </div>
                  </div>
                </div>

                {/* Score bar */}
                <div style={{ marginBottom: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                    <span style={{ fontSize: 10, color: isSelected ? 'rgba(255,255,255,0.4)' : '#9CA3AF', fontFamily: 'JetBrains Mono, monospace' }}>
                      BEARISH
                    </span>
                    <span style={{ fontSize: 11, fontWeight: 700, fontFamily: 'JetBrains Mono, monospace', color: isSelected ? '#FFFFFF' : '#0A0A0A' }}>
                      {score.toFixed(1)}
                    </span>
                    <span style={{ fontSize: 10, color: isSelected ? 'rgba(255,255,255,0.4)' : '#9CA3AF', fontFamily: 'JetBrains Mono, monospace' }}>
                      BULLISH
                    </span>
                  </div>
                  <div style={{ height: 4, background: isSelected ? 'rgba(255,255,255,0.15)' : '#F1F3F5', borderRadius: 2, position: 'relative' }}>
                    <div style={{
                      position: 'absolute', left: '50%', top: 0,
                      height: '100%', borderRadius: 2,
                      width: `${deviation}%`,
                      background: isSelected ? '#FFFFFF' : (signal.direction === 'BULLISH' ? '#16A34A' : signal.direction === 'BEARISH' ? '#DC2626' : '#9CA3AF'),
                      transform: signal.direction === 'BULLISH' ? 'none' : 'translateX(-100%)',
                    }} />
                    {/* Center marker */}
                    <div style={{ position: 'absolute', left: '50%', top: -1, width: 2, height: 6, background: isSelected ? 'rgba(255,255,255,0.3)' : 'rgba(0,0,0,0.15)', transform: 'translateX(-50%)' }} />
                  </div>
                </div>

                {/* Summary text */}
                {signal.summary && (
                  <div style={{ fontSize: 11, color: isSelected ? 'rgba(255,255,255,0.5)' : '#9CA3AF', lineHeight: 1.5 }}>
                    {signal.summary.split(' · ')[0]}
                  </div>
                )}
              </motion.div>
            );
          })}
        </div>

        {/* Detail panel */}
        {selected && (
          <div style={{ position: 'sticky', top: 20, alignSelf: 'start' }}>
            <div style={card}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 }}>
                <div>
                  <div style={{ fontSize: 22, fontWeight: 800, color: '#0A0A0A', fontFamily: 'Syne, sans-serif' }}>
                    {selected.symbol} Signal Breakdown
                  </div>
                  <div style={{ fontSize: 12, color: '#9CA3AF', fontFamily: 'JetBrains Mono, monospace', marginTop: 2 }}>
                    How 4 AI models voted
                  </div>
                </div>
                <button
                  onClick={() => { setSelected(null); setBreakdown(null); }}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 18, color: '#9CA3AF' }}
                >
                  ×
                </button>
              </div>

              {/* Overall signal */}
              <div style={{
                background: '#F8F9FA', borderRadius: 8,
                padding: '14px 16px', marginBottom: 20,
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontSize: 11, color: '#9CA3AF', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', fontFamily: 'JetBrains Mono, monospace', marginBottom: 4 }}>
                      Combined Signal
                    </div>
                    <div style={{ fontSize: 24, fontWeight: 800, color: DIR_COLOR[selected.direction] || '#0A0A0A' }}>
                      {selected.direction === 'BULLISH' ? '↑' : selected.direction === 'BEARISH' ? '↓' : '→'} {selected.direction}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: 32, fontWeight: 900, color: '#0A0A0A', fontFamily: 'JetBrains Mono, monospace' }}>
                      {selected.combined_score?.toFixed(1)}
                    </div>
                    <div style={{ fontSize: 10, color: '#9CA3AF', fontFamily: 'JetBrains Mono, monospace' }}>/ 100</div>
                  </div>
                </div>
              </div>

              {/* Model breakdown */}
              {breakdown?.models && (
                <div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.08em', fontFamily: 'JetBrains Mono, monospace', marginBottom: 14 }}>
                    Model Contributions
                  </div>

                  {Object.entries(breakdown.models).map(([key, model]) => {
                    const score    = model.score || 50;
                    const dir      = model.direction || 'NEUTRAL';
                    const avail    = model.available !== false;
                    const weight   = model.weight_pct || 0;
                    const deviation= Math.abs(score - 50);

                    return (
                      <div key={key} style={{ marginBottom: 16 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                          <div>
                            <span style={{ fontSize: 13, fontWeight: 700, color: '#0A0A0A' }}>
                              {model.name}
                            </span>
                            <span style={{ fontSize: 10, color: '#9CA3AF', marginLeft: 8, fontFamily: 'JetBrains Mono, monospace' }}>
                              {weight.toFixed(0)}% weight
                            </span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            {!avail && (
                              <span style={{ fontSize: 9, color: '#D97706', background: 'rgba(217,119,6,0.1)', padding: '2px 6px', borderRadius: 4, fontFamily: 'JetBrains Mono, monospace' }}>
                                FALLBACK
                              </span>
                            )}
                            <span style={{
                              fontSize: 11, fontWeight: 700,
                              color: DIR_COLOR[dir] || '#4B5563',
                              fontFamily: 'JetBrains Mono, monospace',
                            }}>
                              {dir}
                            </span>
                            <span style={{ fontSize: 13, fontWeight: 800, color: '#0A0A0A', fontFamily: 'JetBrains Mono, monospace' }}>
                              {score.toFixed(0)}
                            </span>
                          </div>
                        </div>

                        {/* Score bar */}
                        <div style={{ height: 6, background: '#F1F3F5', borderRadius: 3, position: 'relative' }}>
                          <div style={{
                            position: 'absolute',
                            left: '50%',
                            width: `${deviation * 0.5}%`,
                            height: '100%',
                            borderRadius: 3,
                            background: DIR_COLOR[dir] || '#9CA3AF',
                            transform: dir === 'BULLISH' ? 'none' : 'translateX(-100%)',
                          }} />
                          <div style={{ position: 'absolute', left: '50%', top: -1, width: 2, height: 8, background: 'rgba(0,0,0,0.1)', transform: 'translateX(-50%)' }} />
                        </div>

                        {/* Model-specific details */}
                        <div style={{ fontSize: 11, color: '#9CA3AF', marginTop: 4, fontFamily: 'JetBrains Mono, monospace' }}>
                          {key === 'anomaly'   && model.severity   != null && `Severity: ${model.severity}`}
                          {key === 'forecast'  && model.change_pct != null && `14d forecast: ${model.change_pct >= 0 ? '+' : ''}${model.change_pct?.toFixed(1)}%`}
                          {key === 'analogues' && model.win_rate   != null && `Win rate: ${model.win_rate?.toFixed(1)}% | Avg: ${model.avg_return >= 0 ? '+' : ''}${model.avg_return?.toFixed(1)}%`}
                          {key === 'technical' && model.rsi        != null && `RSI: ${model.rsi?.toFixed(1)} | Votes: ${model.votes > 0 ? '+' : ''}${model.votes}`}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Technical signals detail */}
              {breakdown?.models?.technical?.signals && (
                <div style={{ marginTop: 16 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.08em', fontFamily: 'JetBrains Mono, monospace', marginBottom: 10 }}>
                    Technical Signals
                  </div>
                  {Object.entries(breakdown.models.technical.signals).map(([ind, val]) => (
                    <div key={ind} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid rgba(0,0,0,0.04)' }}>
                      <span style={{ fontSize: 12, color: '#4B5563', textTransform: 'uppercase', fontFamily: 'JetBrains Mono, monospace' }}>
                        {ind}
                      </span>
                      <span style={{
                        fontSize: 12, fontWeight: 700,
                        color: val.includes('BULLISH') ? '#16A34A' : val.includes('BEARISH') ? '#DC2626' : '#9CA3AF',
                        fontFamily: 'JetBrains Mono, monospace',
                      }}>
                        {val}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Disclaimer */}
              <div style={{ marginTop: 20, padding: 12, background: '#F8F9FA', borderRadius: 6 }}>
                <p style={{ fontSize: 10, color: '#9CA3AF', margin: 0, lineHeight: 1.6 }}>
                  AI signals are algorithmic outputs for research only.
                  Not financial advice. Past patterns do not guarantee future results.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}
