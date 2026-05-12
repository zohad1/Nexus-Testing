import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle } from 'lucide-react';
import { optimizationAPI } from '../lib/api';
import { pageVariants, fadeIn } from '../lib/animations';
import FeatureLock from '../components/ui/FeatureLock';
import useCurrencyStore from '../store/useCurrencyStore';

const BACKEND = import.meta.env.VITE_API_URL || 'http://localhost:8000';

const panel = {
  background:   'var(--bg-surface)',
  border:       '1px solid var(--border-subtle)',
  borderRadius: 'var(--radius-lg)',
};

const STRATEGIES = [
  { id: 'max_sharpe',       name: 'Max Sharpe Ratio',  desc: 'Best risk-adjusted return',   recommended: true },
  { id: 'min_volatility',   name: 'Min Volatility',    desc: 'Safest allocation'                               },
  { id: 'efficient_return', name: 'Efficient Return',  desc: 'Target a specific return'                        },
  { id: 'equal_weight',     name: 'Equal Weight',      desc: 'Simple 1/N baseline'                             },
];

function Toast({ show }) {
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          variants={fadeIn} initial="initial" animate="animate" exit="exit"
          style={{
            position: 'fixed', bottom: 28, right: 28,
            background: '#0A0A0A', color: '#FFFFFF',
            borderRadius: 'var(--radius-md)', padding: '12px 20px',
            display: 'flex', alignItems: 'center', gap: 10,
            fontFamily: "'DM Sans', sans-serif", fontSize: 13, fontWeight: 500,
            boxShadow: '0 8px 24px rgba(0,0,0,0.18)', zIndex: 9999,
          }}
        >
          <CheckCircle size={16} color="#16A34A" />
          Optimization complete
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default function OptimizationPage() {
  const { fmt: fmtCurrency } = useCurrencyStore();
  const [strategy,   setStrategy]   = useState('max_sharpe');
  const [result,     setResult]     = useState(null);
  const [frontier,   setFrontier]   = useState([]);
  const [loading,    setLoading]    = useState(false);
  const [error,      setError]      = useState('');
  const [activeTab,  setActiveTab]  = useState('weights');
  const [showToast,  setShowToast]  = useState(false);

  async function runOptimization() {
    setLoading(true);
    setError('');
    setResult(null);
    setFrontier([]);

    const token = sessionStorage.getItem('nexus_token');

    try {
      // Run optimization
      const res = await fetch(`${BACKEND}/optimization/optimize`, {
        method:  'POST',
        headers: {
          'Content-Type':  'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ strategy }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.detail || 'Optimization failed. Make sure you have portfolio holdings.');
        return;
      }

      setResult(data);
      setActiveTab('weights');
      setShowToast(true);
      setTimeout(() => setShowToast(false), 3000);

      // Load frontier separately
      try {
        const fr = await fetch(`${BACKEND}/optimization/frontier`, {
          headers: { 'Authorization': `Bearer ${token}` },
        });
        if (fr.ok) {
          const frData = await fr.json();
          // Convert decimal→% for chart display
          const pts = (frData.points || []).map(p => ({
            return:     p.return     * 100,
            volatility: p.volatility * 100,
            sharpe:     p.sharpe,
          }));
          setFrontier(pts);
        }
      } catch { /* frontier is optional */ }

    } catch (err) {
      setError(`Connection failed: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }

  // Derived values — backend returns expected_annual_return already in % after route enrichment
  const expReturn  = result?.expected_annual_return;   // e.g. 56.97 (already %)
  const volatility = result?.annual_volatility;         // e.g. 38.99 (already %)
  const sharpe     = result?.sharpe_ratio;
  const rm         = result?.risk_metrics ?? {};

  return (
    <FeatureLock
      feature="portfolio_optimize"
      requiredPlan="trader"
      title="Portfolio Optimization requires Trader plan"
      description="PyPortfolioOpt calculates the mathematically optimal allocation to maximize your Sharpe ratio."
    >
      <motion.div variants={pageVariants} initial="initial" animate="animate" exit="exit">
        <Toast show={showToast} />
        <div style={{ padding: '28px 28px 60px' }}>

          {/* Header */}
          <div style={{ marginBottom: 28 }}>
            <h1 style={{
              fontFamily: "'Syne', sans-serif", fontSize: 26, fontWeight: 700,
              color: 'var(--text-primary)', letterSpacing: '-0.02em',
            }}>
              Portfolio Optimization
            </h1>
            <p style={{
              fontFamily: "'DM Sans', sans-serif", fontSize: 14,
              color: 'var(--text-secondary)', marginTop: 4,
            }}>
              Markowitz Efficient Frontier · PyPortfolioOpt · Modern Portfolio Theory
            </p>
          </div>

          {/* Strategy selector */}
          <div style={{ ...panel, padding: '24px', marginBottom: 20 }}>
            <div style={{
              fontFamily: "'JetBrains Mono', monospace", fontSize: 11, fontWeight: 700,
              color: 'var(--text-muted)', textTransform: 'uppercase',
              letterSpacing: '0.08em', marginBottom: 14,
            }}>
              Optimization Strategy
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 10, marginBottom: 20 }}>
              {STRATEGIES.map(s => (
                <div
                  key={s.id}
                  onClick={() => setStrategy(s.id)}
                  style={{
                    background:   strategy === s.id ? '#0A0A0A' : 'var(--bg-elevated)',
                    border:       `1px solid ${strategy === s.id ? '#0A0A0A' : 'var(--border-base)'}`,
                    borderRadius: 'var(--radius-md)',
                    padding:      '14px 16px',
                    cursor:       'pointer',
                    position:     'relative',
                    transition:   'all 0.15s',
                  }}
                >
                  {s.recommended && (
                    <div style={{
                      position: 'absolute', top: -8, right: 8,
                      background: '#16A34A', color: '#FFFFFF',
                      fontSize: 8, fontWeight: 800, padding: '2px 6px',
                      borderRadius: 10,
                      fontFamily: "'JetBrains Mono', monospace", letterSpacing: '0.06em',
                    }}>
                      RECOMMENDED
                    </div>
                  )}
                  <div style={{
                    fontFamily: "'DM Sans', sans-serif", fontSize: 13, fontWeight: 700,
                    color: strategy === s.id ? '#FFFFFF' : 'var(--text-primary)', marginBottom: 4,
                  }}>
                    {s.name}
                  </div>
                  <div style={{
                    fontFamily: "'DM Sans', sans-serif", fontSize: 11,
                    color: strategy === s.id ? 'rgba(255,255,255,0.5)' : 'var(--text-muted)',
                  }}>
                    {s.desc}
                  </div>
                </div>
              ))}
            </div>

            {error && (
              <div style={{
                background: 'rgba(220,38,38,0.06)', border: '1px solid rgba(220,38,38,0.2)',
                borderRadius: 'var(--radius-md)', padding: '12px 16px',
                fontFamily: "'DM Sans', sans-serif", fontSize: 13, color: '#DC2626', marginBottom: 16,
              }}>
                {error}
              </div>
            )}

            <motion.button
              onClick={runOptimization}
              disabled={loading}
              whileHover={loading ? {} : { scale: 1.01 }}
              whileTap={loading  ? {} : { scale: 0.99 }}
              style={{
                background:   loading ? 'var(--bg-elevated)' : '#0A0A0A',
                color:        loading ? 'var(--text-muted)'  : '#FFFFFF',
                border:       'none', borderRadius: 'var(--radius-md)',
                padding:      '12px 28px', fontSize: 14, fontWeight: 600,
                fontFamily:   "'DM Sans', sans-serif",
                cursor:       loading ? 'not-allowed' : 'pointer',
              }}
            >
              {loading ? 'Optimizing…' : '⚡ Run Optimization'}
            </motion.button>
          </div>

          {/* Results */}
          {result && (
            <div>
              {/* KPI row */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 12, marginBottom: 20 }}>
                {[
                  {
                    label: 'Expected Return',
                    value: expReturn != null
                      ? `${expReturn >= 0 ? '+' : ''}${expReturn.toFixed(2)}%`
                      : '—',
                    color: expReturn >= 0 ? '#16A34A' : '#DC2626',
                  },
                  {
                    label: 'Annual Volatility',
                    value: volatility != null
                      ? `${volatility.toFixed(2)}%`
                      : '—',
                    color: '#D97706',
                  },
                  {
                    label: 'Sharpe Ratio',
                    value: sharpe != null
                      ? sharpe.toFixed(4)
                      : '—',
                    color: sharpe > 1 ? '#16A34A' : 'var(--text-primary)',
                  },
                  {
                    label: 'Coins Optimized',
                    value: result.coins_optimized ?? result.coin_detail?.length ?? '—',
                    color: 'var(--text-primary)',
                  },
                ].map(m => (
                  <div key={m.label} style={{ ...panel, padding: 20 }}>
                    <div style={{
                      fontFamily: "'JetBrains Mono', monospace", fontSize: 10, fontWeight: 700,
                      color: 'var(--text-muted)', textTransform: 'uppercase',
                      letterSpacing: '0.06em', marginBottom: 8,
                    }}>
                      {m.label}
                    </div>
                    <div style={{
                      fontFamily: "'JetBrains Mono', monospace", fontSize: 26,
                      fontWeight: 800, color: m.color,
                    }}>
                      {m.value}
                    </div>
                  </div>
                ))}
              </div>

              {/* Tabs */}
              <div style={{
                display: 'flex', gap: 0,
                borderBottom: '1px solid var(--border-subtle)', marginBottom: 20,
              }}>
                {[
                  { key: 'weights',     label: 'Optimal Weights' },
                  { key: 'rebalancing', label: `Rebalancing (${result.rebalancing_actions?.length ?? 0})` },
                  { key: 'risk',        label: 'Risk Metrics' },
                  { key: 'frontier',    label: 'Efficient Frontier' },
                ].map(t => (
                  <button
                    key={t.key}
                    onClick={() => setActiveTab(t.key)}
                    style={{
                      padding: '10px 20px', border: 'none', background: 'transparent',
                      cursor: 'pointer', fontSize: 13,
                      fontFamily: "'DM Sans', sans-serif",
                      fontWeight: activeTab === t.key ? 700 : 400,
                      color: activeTab === t.key ? 'var(--text-primary)' : 'var(--text-secondary)',
                      borderBottom: activeTab === t.key
                        ? '2px solid var(--text-primary)'
                        : '2px solid transparent',
                      marginBottom: -1,
                    }}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {/* ── Weights tab ────────────────────────────────────────────────── */}
              {activeTab === 'weights' && (
                <div style={{ ...panel, padding: 24 }}>
                  <h3 style={{
                    fontFamily: "'Syne', sans-serif", fontSize: 16, fontWeight: 700,
                    color: 'var(--text-primary)', margin: '0 0 20px',
                  }}>
                    Optimal Allocation — {STRATEGIES.find(s => s.id === strategy)?.name}
                  </h3>

                  {result.coin_detail?.length > 0 ? result.coin_detail.map(coin => (
                    <div key={coin.symbol} style={{
                      display: 'flex', alignItems: 'center', gap: 16, marginBottom: 14,
                    }}>
                      <div style={{
                        width: 44, height: 44, borderRadius: 'var(--radius-md)',
                        background: '#0A0A0A', color: '#FFFFFF',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontSize: 10, fontWeight: 800,
                        fontFamily: "'JetBrains Mono', monospace", flexShrink: 0,
                      }}>
                        {coin.symbol}
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                          <span style={{
                            fontFamily: "'DM Sans', sans-serif", fontSize: 13,
                            fontWeight: 600, color: 'var(--text-primary)',
                          }}>
                            {coin.symbol}
                          </span>
                          <span style={{
                            fontFamily: "'JetBrains Mono', monospace", fontSize: 14,
                            fontWeight: 800, color: 'var(--text-primary)',
                          }}>
                            {coin.weight_pct.toFixed(1)}%
                          </span>
                        </div>
                        <div style={{
                          height: 6, background: 'var(--bg-elevated)',
                          borderRadius: 3, overflow: 'hidden',
                        }}>
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${coin.weight_pct}%` }}
                            transition={{ duration: 0.5, ease: 'easeOut' }}
                            style={{ height: '100%', background: '#0A0A0A', borderRadius: 3 }}
                          />
                        </div>
                        {coin.current_price > 0 && (
                          <div style={{
                            fontFamily: "'JetBrains Mono', monospace", fontSize: 11,
                            color: 'var(--text-muted)', marginTop: 3,
                          }}>
                            {fmtCurrency(coin.current_price)}
                          </div>
                        )}
                      </div>
                    </div>
                  )) : (
                    <p style={{
                      color: 'var(--text-muted)', fontSize: 13,
                      fontFamily: "'DM Sans', sans-serif",
                    }}>
                      No weight data available. Add holdings to your portfolio first.
                    </p>
                  )}

                  {result.fallback_reason && (
                    <div style={{
                      marginTop: 16, padding: '10px 14px',
                      background: 'rgba(217,119,6,0.08)', border: '1px solid rgba(217,119,6,0.2)',
                      borderRadius: 'var(--radius-md)',
                      fontFamily: "'DM Sans', sans-serif", fontSize: 12, color: '#D97706',
                    }}>
                      ⚠ {result.fallback_reason}
                    </div>
                  )}
                </div>
              )}

              {/* ── Rebalancing tab ────────────────────────────────────────────── */}
              {activeTab === 'rebalancing' && (
                <div style={{ ...panel, padding: 24 }}>
                  <h3 style={{
                    fontFamily: "'Syne', sans-serif", fontSize: 16, fontWeight: 700,
                    color: 'var(--text-primary)', margin: '0 0 6px',
                  }}>
                    Rebalancing Actions
                  </h3>
                  <p style={{
                    fontFamily: "'DM Sans', sans-serif", fontSize: 13,
                    color: 'var(--text-secondary)', margin: '0 0 20px',
                  }}>
                    Trades needed to reach the optimal allocation from your current holdings
                  </p>

                  {!result.rebalancing_actions || result.rebalancing_actions.length === 0 ? (
                    <div style={{
                      textAlign: 'center', padding: 40,
                      fontFamily: "'DM Sans', sans-serif", color: 'var(--text-muted)',
                    }}>
                      Portfolio is already optimally allocated — no rebalancing needed.
                    </div>
                  ) : (
                    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                      <thead>
                        <tr style={{
                          background: 'var(--bg-elevated)',
                          borderBottom: '1px solid var(--border-subtle)',
                        }}>
                          {['ACTION', 'ASSET', 'CURRENT %', 'TARGET %', 'TRADE VALUE'].map(col => (
                            <th key={col} style={{
                              padding: '10px 16px', textAlign: 'left',
                              fontFamily: "'JetBrains Mono', monospace",
                              fontSize: 10, fontWeight: 700,
                              color: 'var(--text-muted)', textTransform: 'uppercase',
                              letterSpacing: '0.06em',
                            }}>
                              {col}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {result.rebalancing_actions.map(action => (
                          <tr key={action.symbol} style={{
                            borderBottom: '1px solid var(--border-subtle)',
                          }}>
                            <td style={{ padding: '14px 16px' }}>
                              <span style={{
                                background: action.action === 'BUY'
                                  ? 'rgba(22,163,74,0.1)' : 'rgba(220,38,38,0.1)',
                                color: action.action === 'BUY' ? '#16A34A' : '#DC2626',
                                border: `1px solid ${action.action === 'BUY' ? 'rgba(22,163,74,0.2)' : 'rgba(220,38,38,0.2)'}`,
                                borderRadius: 'var(--radius-md)', padding: '4px 10px',
                                fontFamily: "'JetBrains Mono', monospace",
                                fontSize: 11, fontWeight: 800,
                              }}>
                                {action.action}
                              </span>
                            </td>
                            <td style={{
                              padding: '14px 16px',
                              fontFamily: "'DM Sans', sans-serif",
                              fontSize: 14, fontWeight: 700, color: 'var(--text-primary)',
                            }}>
                              {action.symbol}
                            </td>
                            <td style={{
                              padding: '14px 16px',
                              fontFamily: "'JetBrains Mono', monospace",
                              fontSize: 13, color: 'var(--text-secondary)',
                            }}>
                              {(action.current_weight_pct ?? 0).toFixed(1)}%
                            </td>
                            <td style={{
                              padding: '14px 16px',
                              fontFamily: "'JetBrains Mono', monospace",
                              fontSize: 13, fontWeight: 700, color: 'var(--text-primary)',
                            }}>
                              {(action.target_weight_pct ?? 0).toFixed(1)}%
                            </td>
                            <td style={{
                              padding: '14px 16px',
                              fontFamily: "'JetBrains Mono', monospace",
                              fontSize: 15, fontWeight: 800,
                              color: action.action === 'BUY' ? '#16A34A' : '#DC2626',
                            }}>
                              {action.action === 'BUY' ? '+' : '-'}
                              {fmtCurrency(Math.abs(action.difference_usd ?? 0), 0)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )}

              {/* ── Risk tab ───────────────────────────────────────────────────── */}
              {activeTab === 'risk' && (
                <div style={{ ...panel, padding: 24 }}>
                  <h3 style={{
                    fontFamily: "'Syne', sans-serif", fontSize: 16, fontWeight: 700,
                    color: 'var(--text-primary)', margin: '0 0 20px',
                  }}>
                    Risk Analysis
                  </h3>

                  {Object.keys(rm).length > 0 ? (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                      {[
                        {
                          label: 'Value at Risk (95%)',
                          value: rm.var_95 != null
                            ? `${Math.abs(rm.var_95).toFixed(2)}% daily`
                            : '—',
                          desc:  rm.interpretation?.var_95 ||
                                 `On the worst 5% of days, loss exceeds ${Math.abs(rm.var_95 ?? 0).toFixed(2)}%`,
                          color: '#DC2626',
                        },
                        {
                          label: 'Conditional VaR (95%)',
                          value: rm.cvar_95 != null
                            ? `${Math.abs(rm.cvar_95).toFixed(2)}% daily`
                            : '—',
                          desc:  rm.interpretation?.cvar_95 ||
                                 `Average loss on those worst days: ${Math.abs(rm.cvar_95 ?? 0).toFixed(2)}%`,
                          color: '#D97706',
                        },
                        {
                          label: 'Max Drawdown',
                          value: rm.max_drawdown != null
                            ? `-${Math.abs(rm.max_drawdown).toFixed(2)}%`
                            : '—',
                          desc:  rm.interpretation?.max_dd ||
                                 `Worst historical drawdown: ${Math.abs(rm.max_drawdown ?? 0).toFixed(2)}%`,
                          color: '#DC2626',
                        },
                        {
                          label: 'Diversification Ratio',
                          value: rm.diversification_ratio != null
                            ? rm.diversification_ratio.toFixed(3)
                            : '—',
                          desc:  rm.interpretation?.div_ratio || (
                            rm.diversification_ratio > 1.1 ? 'Good diversification benefit' :
                            rm.diversification_ratio > 1.0 ? 'Moderate diversification' :
                            'Low diversification benefit'
                          ),
                          color: '#16A34A',
                        },
                        {
                          label: 'Annual Volatility',
                          value: rm.annualised_volatility != null
                            ? `${Math.abs(rm.annualised_volatility).toFixed(2)}%`
                            : volatility != null ? `${volatility.toFixed(2)}%` : '—',
                          desc:  'Standard deviation of annual returns',
                          color: '#4B5563',
                        },
                      ].map(m => (
                        <div key={m.label} style={{
                          background: 'var(--bg-elevated)',
                          border: '1px solid var(--border-subtle)',
                          borderRadius: 'var(--radius-md)', padding: 16,
                        }}>
                          <div style={{
                            fontFamily: "'JetBrains Mono', monospace", fontSize: 10, fontWeight: 700,
                            color: 'var(--text-muted)', textTransform: 'uppercase',
                            letterSpacing: '0.06em', marginBottom: 8,
                          }}>
                            {m.label}
                          </div>
                          <div style={{
                            fontFamily: "'JetBrains Mono', monospace", fontSize: 22,
                            fontWeight: 800, color: m.color, marginBottom: 6,
                          }}>
                            {m.value}
                          </div>
                          <div style={{
                            fontFamily: "'DM Sans', sans-serif",
                            fontSize: 12, color: 'var(--text-secondary)',
                          }}>
                            {m.desc}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p style={{
                      fontFamily: "'DM Sans', sans-serif", fontSize: 13,
                      color: 'var(--text-muted)',
                    }}>
                      Risk metrics require portfolio holdings with price history.
                    </p>
                  )}
                </div>
              )}

              {/* ── Frontier tab ───────────────────────────────────────────────── */}
              {activeTab === 'frontier' && (
                <div style={{ ...panel, padding: 24 }}>
                  <h3 style={{
                    fontFamily: "'Syne', sans-serif", fontSize: 16, fontWeight: 700,
                    color: 'var(--text-primary)', margin: '0 0 6px',
                  }}>
                    Efficient Frontier
                  </h3>
                  <p style={{
                    fontFamily: "'DM Sans', sans-serif", fontSize: 13,
                    color: 'var(--text-secondary)', margin: '0 0 20px',
                  }}>
                    Each point represents an optimal portfolio.
                    The curve shows the trade-off between risk and return.
                  </p>

                  {frontier.length > 0 ? (
                    <EfficientFrontierChart
                      points={frontier}
                      currentPoint={
                        expReturn != null && volatility != null
                          ? { return: expReturn, volatility: volatility }
                          : null
                      }
                    />
                  ) : (
                    <div style={{
                      textAlign: 'center', padding: 40,
                      fontFamily: "'DM Sans', sans-serif", color: 'var(--text-muted)',
                    }}>
                      Frontier data not available for current portfolio.
                      Add more holdings with diverse price histories.
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Empty state */}
          {!result && !loading && (
            <div style={{ ...panel, textAlign: 'center', padding: 60 }}>
              <div style={{ fontSize: 48, marginBottom: 16 }}>⚡</div>
              <h3 style={{
                fontFamily: "'Syne', sans-serif", fontSize: 20, fontWeight: 700,
                color: 'var(--text-primary)', marginBottom: 8,
              }}>
                Run Markowitz Optimization
              </h3>
              <p style={{
                fontFamily: "'DM Sans', sans-serif", fontSize: 14,
                color: 'var(--text-secondary)', maxWidth: 440, margin: '0 auto 24px',
                lineHeight: 1.6,
              }}>
                Select a strategy above and click Run Optimization to calculate
                the mathematically optimal allocation for your current portfolio holdings.
              </p>
              <p style={{
                fontFamily: "'JetBrains Mono', monospace", fontSize: 11,
                color: 'var(--text-muted)',
              }}>
                Requires at least 2 coins in your Portfolio Management page
              </p>
            </div>
          )}

          {/* Loading state */}
          {loading && (
            <div style={{ ...panel, textAlign: 'center', padding: 60 }}>
              <div style={{
                width: 40, height: 40, border: '3px solid var(--border-base)',
                borderTopColor: '#0A0A0A', borderRadius: '50%',
                animation: 'spin 0.7s linear infinite',
                margin: '0 auto 20px',
              }} />
              <p style={{
                fontFamily: "'DM Sans', sans-serif", fontSize: 14,
                color: 'var(--text-secondary)',
              }}>
                Computing efficient frontier…
              </p>
            </div>
          )}

        </div>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </motion.div>
    </FeatureLock>
  );
}

/* ── SVG Efficient Frontier Chart ─────────────────────────────────────────── */
function EfficientFrontierChart({ points, currentPoint }) {
  if (!points || points.length === 0) return null;

  const W   = 580;
  const H   = 300;
  const PAD = { top: 20, right: 20, bottom: 44, left: 64 };
  const CW  = W - PAD.left - PAD.right;
  const CH  = H - PAD.top  - PAD.bottom;

  // Points are already in % (converted when loaded)
  const allVols = points.map(p => p.volatility);
  const allRets = points.map(p => p.return);

  // Include current point in range calculation
  if (currentPoint) {
    allVols.push(currentPoint.volatility);
    allRets.push(currentPoint.return);
  }

  const minVol = Math.min(...allVols);
  const maxVol = Math.max(...allVols);
  const minRet = Math.min(...allRets);
  const maxRet = Math.max(...allRets);

  const rangeVol = maxVol - minVol || 1;
  const rangeRet = maxRet - minRet || 1;

  const toX = v => PAD.left + ((v - minVol) / rangeVol) * CW;
  const toY = r => PAD.top  + CH - ((r - minRet) / rangeRet) * CH;

  // Sort points by volatility for a clean curve
  const sorted = [...points].sort((a, b) => a.volatility - b.volatility);

  const pathD = sorted
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${toX(p.volatility).toFixed(1)},${toY(p.return).toFixed(1)}`)
    .join(' ');

  return (
    <svg width="100%" viewBox={`0 0 ${W} ${H}`} style={{ overflow: 'visible' }}>
      {/* Y gridlines + labels */}
      {[0, 0.25, 0.5, 0.75, 1].map((pct, i) => {
        const y   = PAD.top + CH * (1 - pct);
        const val = (minRet + rangeRet * pct).toFixed(1);
        return (
          <g key={i}>
            <line x1={PAD.left} y1={y} x2={W - PAD.right} y2={y}
              stroke="rgba(0,0,0,0.06)" strokeWidth={1} />
            <text x={PAD.left - 6} y={y + 4} textAnchor="end"
              fill="#9CA3AF" fontSize={9} fontFamily="JetBrains Mono, monospace">
              {val}%
            </text>
          </g>
        );
      })}

      {/* X labels */}
      {[0, 0.5, 1].map((pct, i) => {
        const x   = PAD.left + CW * pct;
        const val = (minVol + rangeVol * pct).toFixed(1);
        return (
          <text key={i} x={x} y={H - PAD.bottom + 16} textAnchor="middle"
            fill="#9CA3AF" fontSize={9} fontFamily="JetBrains Mono, monospace">
            {val}%
          </text>
        );
      })}

      {/* Axis labels */}
      <text x={W / 2} y={H - 4} textAnchor="middle"
        fill="#6B7280" fontSize={9} fontFamily="JetBrains Mono, monospace">
        ANNUAL VOLATILITY (RISK)
      </text>
      <text x={12} y={H / 2} textAnchor="middle"
        fill="#6B7280" fontSize={9} fontFamily="JetBrains Mono, monospace"
        transform={`rotate(-90, 12, ${H / 2})`}>
        ANNUAL RETURN
      </text>

      {/* Frontier curve */}
      <path d={pathD} fill="none" stroke="#0A0A0A" strokeWidth={2.5}
        strokeLinecap="round" strokeLinejoin="round" />

      {/* Frontier dots */}
      {sorted.map((p, i) => (
        <circle key={i}
          cx={toX(p.volatility)} cy={toY(p.return)}
          r={3} fill="#0A0A0A" opacity={0.35} />
      ))}

      {/* Current optimal point */}
      {currentPoint && (
        <g>
          <circle
            cx={toX(currentPoint.volatility)}
            cy={toY(currentPoint.return)}
            r={8} fill="#16A34A" stroke="white" strokeWidth={2}
          />
          <text
            x={toX(currentPoint.volatility) + 12}
            y={toY(currentPoint.return) + 4}
            fill="#16A34A" fontSize={10} fontWeight="bold"
            fontFamily="JetBrains Mono, monospace"
          >
            OPTIMAL
          </text>
        </g>
      )}
    </svg>
  );
}
