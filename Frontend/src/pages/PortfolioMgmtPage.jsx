import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import * as Dialog from '@radix-ui/react-dialog';
import * as Select from '@radix-ui/react-select';
import NumberFlow from '@number-flow/react';
import { Plus, Settings2, X, ChevronDown, Edit2, Trash2, CheckCircle, RefreshCw } from 'lucide-react';
import { pageVariants, staggerContainer, staggerItem, slideInRight } from '../lib/animations';
import { portfolioAPI } from '../lib/api';
import useCurrencyStore from '../store/useCurrencyStore';

/* ── Constants ─────────────────────────────────────────────────────────────── */
const COINS = [
  { ticker: 'BTC',  name: 'Bitcoin'   },
  { ticker: 'ETH',  name: 'Ethereum'  },
  { ticker: 'SOL',  name: 'Solana'    },
  { ticker: 'BNB',  name: 'BNB'       },
  { ticker: 'ADA',  name: 'Cardano'   },
  { ticker: 'XRP',  name: 'XRP'       },
  { ticker: 'DOGE', name: 'Dogecoin'  },
  { ticker: 'MATIC',name: 'Polygon'   },
  { ticker: 'AVAX', name: 'Avalanche' },
  { ticker: 'LINK', name: 'Chainlink' },
];

const STRATEGIES = [
  { id: 'max_sharpe',       label: 'Max Sharpe Ratio'  },
  { id: 'min_volatility',   label: 'Min Volatility'    },
  { id: 'efficient_return', label: 'Efficient Return'  },
  { id: 'equal_weight',     label: 'Equal Weight'      },
];

/* ── Styles ─────────────────────────────────────────────────────────────────── */
const panel = {
  background: '#FFFFFF',
  border: '1px solid rgba(0,0,0,0.08)',
  borderRadius: 8,
};

const monoSm = {
  fontFamily: "'JetBrains Mono', monospace",
  fontSize: 11,
};

const inputStyle = {
  width: '100%',
  background: '#FFFFFF',
  border: '1px solid rgba(0,0,0,0.15)',
  borderRadius: 6,
  padding: '10px 14px',
  color: '#0A0A0A',
  fontSize: 14,
  outline: 'none',
  boxSizing: 'border-box',
  fontFamily: 'inherit',
};

/* ── Helpers ────────────────────────────────────────────────────────────────── */
function fmt(n, decimals = 2) {
  return Number(n ?? 0).toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}
function fmtPrice(n) {
  if (!n) return '$0.00';
  return n < 1 ? `$${Number(n).toFixed(6)}` : `$${fmt(n, 2)}`;
}

/* ── Toast ──────────────────────────────────────────────────────────────────── */
function Toast({ message, type = 'success', onDone }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 24 }}
      onAnimationComplete={() => setTimeout(onDone, 2400)}
      style={{
        position: 'fixed', bottom: 32, left: '50%', transform: 'translateX(-50%)',
        background: '#0A0A0A', color: '#FFFFFF',
        padding: '12px 20px', borderRadius: 8,
        display: 'flex', alignItems: 'center', gap: 8,
        fontFamily: "'JetBrains Mono', monospace", fontSize: 13,
        zIndex: 9999, boxShadow: '0 4px 20px rgba(0,0,0,0.2)',
      }}
    >
      <CheckCircle size={15} color={type === 'error' ? '#DC2626' : '#16A34A'} />
      {message}
    </motion.div>
  );
}

/* ── AddPositionModal ───────────────────────────────────────────────────────── */
function AddPositionModal({ open, onOpenChange, onAdded, editHolding }) {
  const [coin,       setCoin]       = useState('');
  const [quantity,   setQuantity]   = useState('');
  const [entryPrice, setEntryPrice] = useState('');
  const [loading,    setLoading]    = useState(false);
  const [error,      setError]      = useState('');

  useEffect(() => {
    if (open) {
      if (editHolding) {
        setCoin(editHolding.ticker);
        setQuantity(String(editHolding.qty));
        setEntryPrice(String(editHolding.entry));
      } else {
        setCoin('');
        setQuantity('');
        setEntryPrice('');
      }
      setError('');
    }
  }, [open, editHolding]);

  async function handleSubmit() {
    if (!coin || !quantity || !entryPrice) {
      setError('All fields are required.');
      return;
    }
    const qty   = parseFloat(quantity);
    const price = parseFloat(entryPrice);
    if (isNaN(qty) || qty <= 0)   { setError('Quantity must be positive.'); return; }
    if (isNaN(price) || price <= 0) { setError('Entry price must be positive.'); return; }

    setLoading(true);
    setError('');
    try {
      if (editHolding) {
        await portfolioAPI.updateHolding(editHolding.id, { quantity: qty, entry_price: price });
      } else {
        await portfolioAPI.addHolding({ symbol: coin, quantity: qty, entry_price: price });
      }
      onAdded();
      onOpenChange(false);
    } catch (e) {
      setError(e?.response?.data?.detail || 'Failed to save holding.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay style={{
          position: 'fixed', inset: 0,
          background: 'rgba(0,0,0,0.3)', zIndex: 1000,
        }} />
        <Dialog.Content style={{
          position: 'fixed', top: '50%', left: '50%',
          transform: 'translate(-50%,-50%)',
          background: '#FFFFFF', borderRadius: 12,
          boxShadow: '0 8px 40px rgba(0,0,0,0.12)',
          padding: 28, width: 420, zIndex: 1001,
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
            <Dialog.Title style={{ margin: 0, fontSize: 18, fontWeight: 700, color: '#0A0A0A', fontFamily: "'Syne', sans-serif" }}>
              {editHolding ? 'Edit Position' : 'Add New Position'}
            </Dialog.Title>
            <Dialog.Close asChild>
              <button style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#4B5563', padding: 4 }}>
                <X size={18} />
              </button>
            </Dialog.Close>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* Coin select */}
            <div>
              <label style={{ display: 'block', fontSize: 12, color: '#4B5563', marginBottom: 6, fontWeight: 500 }}>Coin</label>
              <Select.Root value={coin} onValueChange={setCoin} disabled={!!editHolding}>
                <Select.Trigger style={{
                  ...inputStyle, display: 'flex', alignItems: 'center',
                  justifyContent: 'space-between', cursor: editHolding ? 'not-allowed' : 'pointer',
                  opacity: editHolding ? 0.6 : 1,
                }}>
                  <Select.Value placeholder="Select coin..." />
                  <Select.Icon><ChevronDown size={14} color="#4B5563" /></Select.Icon>
                </Select.Trigger>
                <Select.Portal>
                  <Select.Content position="popper" sideOffset={4} style={{
                    background: '#FFFFFF', border: '1px solid rgba(0,0,0,0.1)',
                    borderRadius: 8, padding: 4, minWidth: 372,
                    boxShadow: '0 4px 20px rgba(0,0,0,0.12)', zIndex: 1100,
                  }}>
                    <Select.Viewport>
                      {COINS.map(c => (
                        <Select.Item key={c.ticker} value={c.ticker} style={{
                          padding: '8px 12px', cursor: 'pointer', borderRadius: 4,
                          display: 'flex', alignItems: 'center', gap: 8,
                          fontSize: 13, color: '#0A0A0A', outline: 'none',
                        }}>
                          <Select.ItemText>
                            <span style={{ fontFamily: "'JetBrains Mono', monospace", fontWeight: 700 }}>{c.ticker}</span>
                            <span style={{ color: '#4B5563', marginLeft: 8, fontWeight: 400 }}>{c.name}</span>
                          </Select.ItemText>
                        </Select.Item>
                      ))}
                    </Select.Viewport>
                  </Select.Content>
                </Select.Portal>
              </Select.Root>
            </div>

            {/* Quantity */}
            <div>
              <label style={{ display: 'block', fontSize: 12, color: '#4B5563', marginBottom: 6, fontWeight: 500 }}>Quantity</label>
              <input
                type="number" step="any" placeholder="0.00"
                value={quantity} onChange={e => setQuantity(e.target.value)}
                style={inputStyle}
              />
            </div>

            {/* Entry Price */}
            <div>
              <label style={{ display: 'block', fontSize: 12, color: '#4B5563', marginBottom: 6, fontWeight: 500 }}>Entry Price (USD)</label>
              <div style={{ position: 'relative' }}>
                <span style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: '#4B5563', fontSize: 14 }}>$</span>
                <input
                  type="number" step="any" placeholder="0.00"
                  value={entryPrice} onChange={e => setEntryPrice(e.target.value)}
                  style={{ ...inputStyle, paddingLeft: 28 }}
                />
              </div>
            </div>

            {error && (
              <p style={{ margin: 0, fontSize: 12, color: '#DC2626', fontFamily: "'JetBrains Mono', monospace" }}>{error}</p>
            )}
          </div>

          <div style={{ display: 'flex', gap: 10, marginTop: 24, justifyContent: 'flex-end' }}>
            <Dialog.Close asChild>
              <button style={{
                padding: '10px 20px', background: 'none',
                border: '1px solid rgba(0,0,0,0.15)',
                borderRadius: 6, cursor: 'pointer', color: '#0A0A0A', fontSize: 14,
              }}>
                Cancel
              </button>
            </Dialog.Close>
            <button
              onClick={handleSubmit}
              disabled={loading}
              style={{
                padding: '10px 20px', background: '#0A0A0A', color: '#FFFFFF',
                border: 'none', borderRadius: 6, cursor: loading ? 'not-allowed' : 'pointer',
                fontSize: 14, fontWeight: 600, opacity: loading ? 0.7 : 1,
              }}
            >
              {loading ? 'Saving…' : editHolding ? 'Update Position' : 'Add Position'}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/* ── OptimizationPanel ──────────────────────────────────────────────────────── */
function OptimizationPanel({ data, onClose, onAccept, accepting }) {
  if (!data) return null;

  const rebalance = data.rebalancing_actions ?? [];
  const rm        = data.risk_metrics        ?? {};
  const weights   = data.coin_detail         ?? [];

  return (
    <motion.div
      variants={slideInRight}
      initial="initial"
      animate="animate"
      exit="exit"
      style={{
        position: 'fixed', top: 0, right: 0, bottom: 0,
        width: 440, background: '#FFFFFF',
        borderLeft: '1px solid rgba(0,0,0,0.1)',
        boxShadow: '-4px 0 24px rgba(0,0,0,0.08)',
        zIndex: 500, overflowY: 'auto',
        display: 'flex', flexDirection: 'column',
      }}
    >
      {/* Header */}
      <div style={{ padding: '24px 24px 20px', borderBottom: '1px solid rgba(0,0,0,0.08)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div>
            <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: '#0A0A0A', fontFamily: "'Syne', sans-serif" }}>
              AI Optimization Result
            </h3>
            <p style={{ margin: '4px 0 0', fontSize: 11, color: '#4B5563', fontFamily: "'JetBrains Mono', monospace" }}>
              PyPortfolioOpt — {data.strategy?.replace('_', ' ')?.toUpperCase()}
            </p>
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#4B5563', padding: 4 }}>
            <X size={18} />
          </button>
        </div>
      </div>

      <div style={{ padding: 24, flex: 1 }}>
        {/* Performance summary */}
        <div style={{ ...panel, padding: 16, display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 20 }}>
          <h4 style={{ margin: '0 0 4px', fontSize: 12, fontWeight: 600, color: '#0A0A0A' }}>Expected Performance</h4>
          {[
            { label: 'Expected Annual Return', value: data.expected_annual_return != null ? `${Number(data.expected_annual_return).toFixed(2)}%` : 'N/A' },
            { label: 'Annual Volatility',      value: data.annual_volatility      != null ? `${Number(data.annual_volatility).toFixed(2)}%`      : 'N/A' },
            { label: 'Sharpe Ratio',           value: data.sharpe_ratio           != null ? Number(data.sharpe_ratio).toFixed(3)                 : 'N/A' },
          ].map(s => (
            <div key={s.label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 12, color: '#4B5563' }}>{s.label}</span>
              <span style={{ ...monoSm, fontWeight: 700, color: '#0A0A0A' }}>{s.value}</span>
            </div>
          ))}
        </div>

        {/* Rebalancing actions table */}
        {rebalance.length > 0 && (
          <div style={{ marginBottom: 20 }}>
            <h4 style={{ margin: '0 0 10px', fontSize: 13, fontWeight: 600, color: '#0A0A0A' }}>
              Rebalancing Actions ({rebalance.length})
            </h4>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ background: '#F8F9FA', borderBottom: '1px solid rgba(0,0,0,0.08)' }}>
                  {['ASSET', 'ACTION', 'CURRENT', 'TARGET', 'DIFF'].map(h => (
                    <th key={h} style={{
                      ...monoSm, padding: '8px 8px', textAlign: 'left',
                      color: '#4B5563', fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.04em',
                    }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rebalance.map(row => (
                  <tr key={row.symbol} style={{ borderBottom: '1px solid rgba(0,0,0,0.06)' }}>
                    <td style={{ ...monoSm, padding: '8px 8px', fontWeight: 700, color: '#0A0A0A' }}>{row.symbol}</td>
                    <td style={{
                      ...monoSm, padding: '8px 8px', fontWeight: 600,
                      color: row.action === 'BUY' ? '#16A34A' : '#DC2626',
                    }}>{row.action}</td>
                    <td style={{ ...monoSm, padding: '8px 8px', color: '#4B5563' }}>{row.current_weight_pct?.toFixed(1)}%</td>
                    <td style={{ ...monoSm, padding: '8px 8px', color: '#0A0A0A', fontWeight: 600 }}>{row.target_weight_pct?.toFixed(1)}%</td>
                    <td style={{
                      ...monoSm, padding: '8px 8px', fontWeight: 600,
                      color: row.difference_usd > 0 ? '#16A34A' : '#DC2626',
                    }}>
                      {row.difference_usd > 0 ? '+' : ''}${Math.abs(row.difference_usd).toFixed(0)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Optimal weights */}
        {weights.length > 0 && (
          <div style={{ marginBottom: 20 }}>
            <h4 style={{ margin: '0 0 10px', fontSize: 13, fontWeight: 600, color: '#0A0A0A' }}>Optimal Weights</h4>
            {weights.map(w => (
              <div key={w.symbol} style={{ marginBottom: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                  <span style={{ ...monoSm, fontWeight: 700, color: '#0A0A0A' }}>{w.symbol}</span>
                  <span style={{ ...monoSm, color: '#4B5563' }}>{w.weight_pct?.toFixed(1)}%</span>
                </div>
                <div style={{ width: '100%', height: 5, background: 'rgba(0,0,0,0.08)', borderRadius: 3 }}>
                  <div style={{
                    width: `${Math.min(100, w.weight_pct ?? 0)}%`, height: '100%',
                    background: '#0A0A0A', borderRadius: 3,
                  }} />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Risk metrics */}
        {Object.keys(rm).length > 0 && (
          <div style={{ ...panel, padding: 16 }}>
            <h4 style={{ margin: '0 0 10px', fontSize: 12, fontWeight: 600, color: '#0A0A0A' }}>Risk Metrics</h4>
            {[
              { label: 'VaR 95%',       value: rm.var_95              != null ? `${Number(rm.var_95).toFixed(2)}%`              : 'N/A' },
              { label: 'CVaR 95%',      value: rm.cvar_95             != null ? `${Number(rm.cvar_95).toFixed(2)}%`             : 'N/A' },
              { label: 'Max Drawdown',  value: rm.max_drawdown        != null ? `${Number(rm.max_drawdown).toFixed(2)}%`        : 'N/A' },
              { label: 'Ann. Vol',      value: rm.annualised_volatility!= null ? `${Number(rm.annualised_volatility).toFixed(2)}%` : 'N/A' },
              { label: 'Diversif.',     value: rm.diversification_ratio!= null ? Number(rm.diversification_ratio).toFixed(3)    : 'N/A' },
            ].map(s => (
              <div key={s.label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <span style={{ fontSize: 12, color: '#4B5563' }}>{s.label}</span>
                <span style={{ ...monoSm, fontWeight: 700, color: '#0A0A0A' }}>{s.value}</span>
              </div>
            ))}
          </div>
        )}

        {data.fallback_reason && (
          <p style={{ ...monoSm, color: '#F59E0B', margin: '16px 0 0', padding: '8px 12px', background: 'rgba(245,158,11,0.08)', borderRadius: 6 }}>
            Note: {data.fallback_reason}
          </p>
        )}
      </div>

      {/* Buttons */}
      <div style={{ padding: '16px 24px 24px', borderTop: '1px solid rgba(0,0,0,0.08)', display: 'flex', flexDirection: 'column', gap: 8 }}>
        <button
          onClick={onAccept}
          disabled={accepting}
          style={{
            width: '100%', padding: '12px', background: '#0A0A0A', color: '#FFFFFF',
            border: 'none', borderRadius: 6, cursor: accepting ? 'not-allowed' : 'pointer',
            fontSize: 14, fontWeight: 600, opacity: accepting ? 0.7 : 1,
          }}
        >
          {accepting ? 'Applying…' : 'Accept Rebalancing'}
        </button>
        <button
          onClick={onClose}
          style={{
            width: '100%', padding: '12px', background: 'none',
            border: '1px solid rgba(0,0,0,0.15)', color: '#0A0A0A',
            borderRadius: 6, cursor: 'pointer', fontSize: 14,
          }}
        >
          Reject
        </button>
      </div>
    </motion.div>
  );
}

/* ── SkeletonRow ────────────────────────────────────────────────────────────── */
function SkeletonRow({ cols }) {
  return (
    <tr style={{ borderBottom: '1px solid rgba(0,0,0,0.06)', height: 52 }}>
      {cols.map((w, i) => (
        <td key={i} style={{ padding: '0 16px' }}>
          <div style={{ height: 13, width: w, background: 'rgba(0,0,0,0.08)', borderRadius: 4 }} />
        </td>
      ))}
      <td style={{ width: 64 }} />
    </tr>
  );
}

/* ── Main Page ──────────────────────────────────────────────────────────────── */
export default function PortfolioMgmtPage() {
  const { fmt: fmtCurrency } = useCurrencyStore();
  const fmtPrice = (n) => {
    if (!n) return fmtCurrency(0);
    return fmtCurrency(Number(n));
  };
  const [holdings,     setHoldings]     = useState([]);
  const [portfolio,    setPortfolio]    = useState(null);
  const [metrics,      setMetrics]      = useState(null);
  const [loadingH,     setLoadingH]     = useState(true);
  const [addOpen,      setAddOpen]      = useState(false);
  const [editHolding,  setEditHolding]  = useState(null);
  const [showOpt,      setShowOpt]      = useState(false);
  const [optData,      setOptData]      = useState(null);
  const [optLoading,   setOptLoading]   = useState(false);
  const [accepting,    setAccepting]    = useState(false);
  const [strategy,     setStrategy]     = useState('max_sharpe');
  const [hoveredRow,   setHoveredRow]   = useState(null);
  const [toast,        setToast]        = useState(null);

  const loadPortfolio = useCallback(async () => {
    setLoadingH(true);
    try {
      const res = await portfolioAPI.getPortfolio();
      const d   = res.data;
      setPortfolio(d);
      setHoldings((d.holdings ?? []).map(h => ({
        id:     h.id,
        ticker: h.symbol,
        name:   h.name ?? h.symbol,
        qty:    h.quantity,
        entry:  h.entry_price,
        current:h.current_price,
        value:  h.current_value,
        pnl:    h.pnl,
        pnlPct: h.pnl_pct,
        weight: h.weight_pct,
      })));
    } catch {
      // empty portfolio or auth error — show empty state
    } finally {
      setLoadingH(false);
    }
  }, []);

  const loadMetrics = useCallback(async () => {
    try {
      const res = await portfolioAPI.getMetrics();
      setMetrics(res.data);
    } catch {
      // metrics unavailable
    }
  }, []);

  useEffect(() => {
    loadPortfolio();
    loadMetrics();
  }, [loadPortfolio, loadMetrics]);

  async function handleOptimize() {
    setOptLoading(true);
    try {
      const res = await portfolioAPI.optimize(strategy);
      setOptData(res.data);
      setShowOpt(true);
    } catch (e) {
      const msg = e?.response?.data?.detail || 'Optimization failed.';
      setToast({ message: msg, type: 'error' });
    } finally {
      setOptLoading(false);
    }
  }

  async function handleAcceptRebalancing() {
    if (!optData?.rebalancing_actions?.length) {
      setShowOpt(false);
      setToast({ message: 'No rebalancing actions to apply.', type: 'error' });
      return;
    }

    setAccepting(true);
    try {
      // Apply each rebalancing action: update holdings to new target weights
      const totalValue = portfolio?.total_value ?? 0;
      for (const action of optData.rebalancing_actions) {
        const holding = holdings.find(h => h.ticker === action.symbol);
        if (holding && action.target_value > 0) {
          const newQty = action.target_value / (holding.current || holding.entry || 1);
          await portfolioAPI.updateHolding(holding.id, {
            quantity:    parseFloat(newQty.toFixed(8)),
            entry_price: holding.entry,
          });
        }
      }
      setShowOpt(false);
      setToast({ message: 'Portfolio rebalancing applied!', type: 'success' });
      await loadPortfolio();
      await loadMetrics();
    } catch (e) {
      setToast({ message: e?.response?.data?.detail || 'Rebalancing failed.', type: 'error' });
    } finally {
      setAccepting(false);
    }
  }

  async function handleDelete(holding) {
    try {
      await portfolioAPI.deleteHolding(holding.id);
      setToast({ message: `${holding.ticker} removed from portfolio.`, type: 'success' });
      await loadPortfolio();
      await loadMetrics();
    } catch (e) {
      setToast({ message: e?.response?.data?.detail || 'Delete failed.', type: 'error' });
    }
  }

  function handleEdit(holding) {
    setEditHolding(holding);
    setAddOpen(true);
  }

  async function handleModalDone() {
    setEditHolding(null);
    await loadPortfolio();
    await loadMetrics();
    setToast({ message: 'Portfolio updated.', type: 'success' });
  }

  const totalValue    = portfolio?.total_value    ?? 0;
  const totalInvested = portfolio?.total_invested ?? 0;
  const totalPnl      = portfolio?.total_pnl      ?? 0;
  const totalPnlPct   = portfolio?.total_pnl_pct  ?? 0;

  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      style={{ padding: '28px 32px', minHeight: '100vh', background: '#F8F9FA', position: 'relative' }}
    >
      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 28 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 28, fontWeight: 700, color: '#0A0A0A', fontFamily: "'Syne', sans-serif", lineHeight: 1.1 }}>
            Portfolio Management
          </h1>
          <p style={{ margin: '6px 0 0', fontSize: 13, color: '#4B5563' }}>
            Track holdings, performance, and AI optimization
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          {/* Strategy selector */}
          <select
            value={strategy}
            onChange={e => setStrategy(e.target.value)}
            style={{
              padding: '10px 14px', background: '#FFFFFF', color: '#0A0A0A',
              border: '1px solid rgba(0,0,0,0.15)', borderRadius: 6,
              fontSize: 13, cursor: 'pointer', fontFamily: 'inherit',
            }}
          >
            {STRATEGIES.map(s => (
              <option key={s.id} value={s.id}>{s.label}</option>
            ))}
          </select>
          <button
            onClick={() => { setAddOpen(true); setEditHolding(null); }}
            style={{
              display: 'flex', alignItems: 'center', gap: 6,
              padding: '10px 18px', background: '#0A0A0A', color: '#FFFFFF',
              border: 'none', borderRadius: 6, cursor: 'pointer', fontSize: 13, fontWeight: 600,
            }}
          >
            <Plus size={15} /> Add Position
          </button>
          <button
            onClick={handleOptimize}
            disabled={optLoading || holdings.length < 2}
            style={{
              display: 'flex', alignItems: 'center', gap: 6,
              padding: '10px 18px', background: '#FFFFFF', color: '#0A0A0A',
              border: '1px solid #0A0A0A', borderRadius: 6, cursor: optLoading || holdings.length < 2 ? 'not-allowed' : 'pointer',
              fontSize: 13, fontWeight: 600, opacity: holdings.length < 2 ? 0.5 : 1,
            }}
          >
            {optLoading
              ? <><RefreshCw size={14} style={{ animation: 'spin 1s linear infinite' }} /> Optimizing…</>
              : <><Settings2 size={15} /> Optimize Portfolio</>
            }
          </button>
        </div>
      </div>

      {/* ── Section 1: Stat Boxes ───────────────────────────────────────────── */}
      <motion.div
        variants={staggerContainer}
        initial="initial"
        animate="animate"
        style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 24 }}
      >
        {/* Total Value */}
        <motion.div variants={staggerItem} style={{ ...panel, padding: '20px 24px' }}>
          <div style={{ ...monoSm, color: '#4B5563', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 }}>
            Total Value
          </div>
          <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 26, fontWeight: 700, color: '#0A0A0A' }}>
            {loadingH
              ? <div style={{ height: 26, width: 120, background: 'rgba(0,0,0,0.08)', borderRadius: 4 }} />
              : <NumberFlow value={totalValue} format={{ style: 'currency', currency: 'USD', minimumFractionDigits: 2 }} />
            }
          </div>
          <div style={{ ...monoSm, color: '#4B5563', marginTop: 4 }}>
            {!loadingH && `${holdings.length} holding${holdings.length !== 1 ? 's' : ''}`}
          </div>
        </motion.div>

        {/* Total Invested */}
        <motion.div variants={staggerItem} style={{ ...panel, padding: '20px 24px' }}>
          <div style={{ ...monoSm, color: '#4B5563', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 }}>
            Total Invested
          </div>
          <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 26, fontWeight: 700, color: '#0A0A0A' }}>
            {loadingH
              ? <div style={{ height: 26, width: 110, background: 'rgba(0,0,0,0.08)', borderRadius: 4 }} />
              : <NumberFlow value={totalInvested} format={{ style: 'currency', currency: 'USD', minimumFractionDigits: 2 }} />
            }
          </div>
          <div style={{ ...monoSm, color: '#4B5563', marginTop: 4 }}>cost basis</div>
        </motion.div>

        {/* Total P&L */}
        <motion.div variants={staggerItem} style={{ ...panel, padding: '20px 24px' }}>
          <div style={{ ...monoSm, color: '#4B5563', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 }}>
            Total P&L
          </div>
          <div style={{
            fontFamily: "'JetBrains Mono', monospace", fontSize: 26, fontWeight: 700,
            color: totalPnl >= 0 ? '#16A34A' : '#DC2626',
          }}>
            {loadingH
              ? <div style={{ height: 26, width: 110, background: 'rgba(0,0,0,0.08)', borderRadius: 4 }} />
              : <>
                  {totalPnl >= 0 ? '+' : '-'}
                  <NumberFlow value={Math.abs(totalPnl)} format={{ style: 'currency', currency: 'USD', minimumFractionDigits: 2 }} />
                </>
            }
          </div>
          <div style={{ ...monoSm, color: totalPnl >= 0 ? '#16A34A' : '#DC2626', marginTop: 4 }}>
            {!loadingH && `${totalPnlPct >= 0 ? '+' : ''}${Number(totalPnlPct).toFixed(2)}% all time`}
          </div>
        </motion.div>

        {/* Sharpe Ratio */}
        <motion.div variants={staggerItem} style={{ ...panel, padding: '20px 24px' }}>
          <div style={{ ...monoSm, color: '#4B5563', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 }}>
            Sharpe Ratio
          </div>
          <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 26, fontWeight: 700, color: '#0A0A0A' }}>
            {loadingH
              ? <div style={{ height: 26, width: 80, background: 'rgba(0,0,0,0.08)', borderRadius: 4 }} />
              : metrics?.sharpe_ratio != null
                ? Number(metrics.sharpe_ratio).toFixed(3)
                : '—'
            }
          </div>
          <div style={{ ...monoSm, color: '#4B5563', marginTop: 4 }}>
            {metrics?.sharpe_ratio != null
              ? metrics.sharpe_ratio > 1 ? 'Good risk-adjusted return' : metrics.sharpe_ratio > 0 ? 'Moderate return' : 'Poor risk-adjusted return'
              : 'add 2+ holdings'
            }
          </div>
        </motion.div>
      </motion.div>

      {/* ── Section 2: Holdings Table ───────────────────────────────────────── */}
      <div style={{ ...panel, marginBottom: 24, overflow: 'hidden' }}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid rgba(0,0,0,0.08)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 15, fontWeight: 600, color: '#0A0A0A' }}>
            Holdings {!loadingH && holdings.length > 0 && `(${holdings.length})`}
          </span>
          <button
            onClick={() => { loadPortfolio(); loadMetrics(); }}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#4B5563', padding: 4, display: 'flex', alignItems: 'center', gap: 4, fontSize: 12 }}
          >
            <RefreshCw size={13} /> Refresh
          </button>
        </div>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ background: '#F8F9FA', borderBottom: '1px solid rgba(0,0,0,0.08)' }}>
              {['ASSET', 'QTY', 'ENTRY PRICE', 'CURRENT PRICE', 'CURRENT VALUE', 'P&L', 'P&L%', 'WEIGHT'].map(h => (
                <th key={h} style={{
                  ...monoSm, padding: '10px 16px', textAlign: 'left',
                  color: '#4B5563', fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.04em',
                  whiteSpace: 'nowrap',
                }}>{h}</th>
              ))}
              <th style={{ width: 72 }} />
            </tr>
          </thead>
          <motion.tbody variants={staggerContainer} initial="initial" animate="animate">
            {loadingH && Array.from({ length: 3 }).map((_, i) => (
              <SkeletonRow key={i} cols={[130, 50, 80, 90, 80, 70, 50, 60]} />
            ))}
            {!loadingH && holdings.length === 0 && (
              <tr>
                <td colSpan={9} style={{ padding: '40px 16px', textAlign: 'center', color: '#4B5563', fontSize: 13 }}>
                  No holdings yet. Click <strong>Add Position</strong> to get started.
                </td>
              </tr>
            )}
            {!loadingH && holdings.map((h, i) => (
              <motion.tr
                key={h.id}
                variants={staggerItem}
                onMouseEnter={() => setHoveredRow(i)}
                onMouseLeave={() => setHoveredRow(null)}
                style={{
                  borderBottom: '1px solid rgba(0,0,0,0.06)',
                  background: hoveredRow === i ? '#F8F9FA' : '#FFFFFF',
                  height: 52, transition: 'background 0.12s',
                }}
              >
                {/* Asset */}
                <td style={{ padding: '0 16px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{
                      background: '#F1F3F5', border: '1px solid rgba(0,0,0,0.08)',
                      borderRadius: 5, padding: '3px 8px',
                      fontFamily: "'JetBrains Mono', monospace", fontWeight: 700,
                      fontSize: 12, color: '#0A0A0A',
                    }}>{h.ticker}</span>
                    <span style={{ fontSize: 13, color: '#4B5563' }}>{h.name}</span>
                  </div>
                </td>
                <td style={{ ...monoSm, padding: '0 16px', color: '#0A0A0A' }}>
                  {Number(h.qty).toFixed(h.qty < 0.01 ? 6 : h.qty < 1 ? 4 : 2)}
                </td>
                <td style={{ ...monoSm, padding: '0 16px', color: '#0A0A0A' }}>{fmtPrice(h.entry)}</td>
                <td style={{ ...monoSm, padding: '0 16px', color: '#0A0A0A' }}>{fmtPrice(h.current)}</td>
                <td style={{ ...monoSm, padding: '0 16px', color: '#0A0A0A' }}>${fmt(h.value)}</td>
                <td style={{ ...monoSm, padding: '0 16px', color: h.pnl >= 0 ? '#16A34A' : '#DC2626', fontWeight: 600 }}>
                  {h.pnl >= 0 ? '+' : '-'}${fmt(Math.abs(h.pnl))}
                </td>
                <td style={{ ...monoSm, padding: '0 16px', color: h.pnlPct >= 0 ? '#16A34A' : '#DC2626', fontWeight: 600 }}>
                  {h.pnlPct >= 0 ? '+' : ''}{Number(h.pnlPct).toFixed(2)}%
                </td>
                <td style={{ padding: '0 16px' }}>
                  <div style={{ ...monoSm, color: '#0A0A0A', marginBottom: 4 }}>{Number(h.weight).toFixed(1)}%</div>
                  <div style={{ width: 60, height: 3, background: 'rgba(0,0,0,0.08)', borderRadius: 2 }}>
                    <div style={{
                      width: `${Math.min(100, (h.weight / 60) * 100)}%`, height: '100%',
                      background: '#0A0A0A', borderRadius: 2,
                    }} />
                  </div>
                </td>
                {/* Actions */}
                <td style={{ padding: '0 12px' }}>
                  <div style={{
                    display: 'flex', gap: 4,
                    opacity: hoveredRow === i ? 1 : 0,
                    transition: 'opacity 0.12s',
                  }}>
                    <button
                      onClick={() => handleEdit(h)}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#4B5563', padding: 6, borderRadius: 4 }}
                    >
                      <Edit2 size={14} />
                    </button>
                    <button
                      onClick={() => handleDelete(h)}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#DC2626', padding: 6, borderRadius: 4 }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </td>
              </motion.tr>
            ))}
          </motion.tbody>
        </table>
      </div>

      {/* ── Section 3: Allocation + Risk Metrics ────────────────────────────── */}
      <div style={{ display: 'grid', gridTemplateColumns: '60fr 40fr', gap: 20 }}>
        {/* LEFT — Allocation bars */}
        <div style={{ ...panel, padding: '20px 24px' }}>
          <div style={{ fontSize: 15, fontWeight: 600, color: '#0A0A0A', marginBottom: 20 }}>Allocation</div>
          {loadingH ? (
            Array.from({ length: 4 }).map((_, i) => (
              <div key={i} style={{ marginBottom: 16 }}>
                <div style={{ height: 12, width: 120, background: 'rgba(0,0,0,0.08)', borderRadius: 4, marginBottom: 8 }} />
                <div style={{ height: 8, width: '100%', background: 'rgba(0,0,0,0.06)', borderRadius: 4 }} />
              </div>
            ))
          ) : holdings.length === 0 ? (
            <div style={{ ...monoSm, color: '#4B5563' }}>Add holdings to see allocation</div>
          ) : (
            [...holdings].sort((a, b) => b.weight - a.weight).map(h => (
              <div key={h.id} style={{ marginBottom: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ ...monoSm, color: '#0A0A0A', fontWeight: 700 }}>{h.ticker}</span>
                    <span style={{ fontSize: 12, color: '#4B5563' }}>{h.name}</span>
                  </div>
                  <span style={{ ...monoSm, color: '#4B5563' }}>{Number(h.weight).toFixed(1)}%</span>
                </div>
                <div style={{ width: '100%', height: 7, background: 'rgba(0,0,0,0.08)', borderRadius: 4 }}>
                  <div style={{
                    width: `${Math.min(100, h.weight)}%`, height: '100%',
                    background: '#0A0A0A', borderRadius: 4, transition: 'width 0.4s ease',
                  }} />
                </div>
              </div>
            ))
          )}
        </div>

        {/* RIGHT — Risk Metrics */}
        <div style={{ ...panel, padding: '20px 24px' }}>
          <div style={{ fontSize: 15, fontWeight: 600, color: '#0A0A0A', marginBottom: 16 }}>Risk Metrics</div>
          {!metrics || Object.keys(metrics).length === 0 ? (
            <div style={{ ...monoSm, color: '#4B5563', lineHeight: 1.7 }}>
              {loadingH ? 'Loading…' : holdings.length < 2
                ? 'Add at least 2 holdings to see risk metrics.'
                : 'No price data available for risk calculation.'
              }
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px 20px' }}>
              {[
                { label: 'Sharpe Ratio',  value: metrics.sharpe_ratio   != null ? Number(metrics.sharpe_ratio).toFixed(3)   : '—' },
                { label: 'Avg Return',    value: metrics.avg_return_pct  != null ? `${Number(metrics.avg_return_pct).toFixed(2)}%`  : '—' },
                { label: 'Volatility',    value: metrics.volatility_pct  != null ? `${Number(metrics.volatility_pct).toFixed(2)}%`  : '—' },
                { label: 'Best Holding',  value: metrics.max_return_pct  != null ? `+${Number(metrics.max_return_pct).toFixed(2)}%` : '—' },
                { label: 'Worst Holding', value: metrics.min_return_pct  != null ? `${Number(metrics.min_return_pct).toFixed(2)}%`  : '—' },
              ].map(m => (
                <div key={m.label}>
                  <div style={{ fontSize: 12, color: '#4B5563', marginBottom: 3 }}>{m.label}</div>
                  <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 15, fontWeight: 700, color: '#0A0A0A' }}>
                    {m.value}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ── Modals / Panels ─────────────────────────────────────────────────── */}
      <AddPositionModal
        open={addOpen}
        onOpenChange={open => { setAddOpen(open); if (!open) setEditHolding(null); }}
        onAdded={handleModalDone}
        editHolding={editHolding}
      />

      <AnimatePresence>
        {showOpt && (
          <OptimizationPanel
            data={optData}
            onClose={() => setShowOpt(false)}
            onAccept={handleAcceptRebalancing}
            accepting={accepting}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {toast && (
          <Toast message={toast.message} type={toast.type} onDone={() => setToast(null)} />
        )}
      </AnimatePresence>

      <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
    </motion.div>
  );
}
