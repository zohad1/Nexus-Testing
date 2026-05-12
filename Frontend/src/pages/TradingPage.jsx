import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { exchangeAPI } from '../lib/api';
import FeatureLock from '../components/ui/FeatureLock';
import useCurrencyStore from '../store/useCurrencyStore';

const pageVariants = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.2 } },
};

const COINS = ['BTC','ETH','BNB','SOL','ADA','XRP','DOGE','AVAX','LINK'];
const COIN_NAMES = {
  BTC:'Bitcoin', ETH:'Ethereum', BNB:'BNB',
  SOL:'Solana', ADA:'Cardano', XRP:'XRP',
  DOGE:'Dogecoin', AVAX:'Avalanche', LINK:'Chainlink',
};

// ── Styles ────────────────────────────────────────────────────
const card = {
  background:   '#FFFFFF',
  border:       '1px solid rgba(0,0,0,0.08)',
  borderRadius: 8,
  padding:      24,
};

const label = {
  display:      'block',
  fontSize:     11,
  fontWeight:   600,
  color:        '#4B5563',
  marginBottom: 6,
  textTransform:'uppercase',
  letterSpacing:'0.06em',
};

const input = {
  width:        '100%',
  padding:      '10px 12px',
  border:       '1px solid rgba(0,0,0,0.12)',
  borderRadius: 6,
  fontSize:     14,
  color:        '#0A0A0A',
  background:   '#FFFFFF',
  outline:      'none',
  fontFamily:   'JetBrains Mono, monospace',
  boxSizing:    'border-box',
};

const pill = (active) => ({
  padding:      '8px 16px',
  borderRadius: 6,
  border:       '1px solid rgba(0,0,0,0.12)',
  background:   active ? '#0A0A0A' : '#FFFFFF',
  color:        active ? '#FFFFFF' : '#0A0A0A',
  fontSize:     13,
  fontWeight:   600,
  cursor:       'pointer',
});

const badge = (color) => ({
  display:      'inline-block',
  padding:      '2px 8px',
  borderRadius: 4,
  fontSize:     11,
  fontWeight:   600,
  background:   color === 'green' ? 'rgba(22,163,74,0.08)' : color === 'red' ? 'rgba(220,38,38,0.08)' : 'rgba(0,0,0,0.06)',
  color:        color === 'green' ? '#16A34A' : color === 'red' ? '#DC2626' : '#4B5563',
  border:       `1px solid ${color === 'green' ? 'rgba(22,163,74,0.2)' : color === 'red' ? 'rgba(220,38,38,0.2)' : 'rgba(0,0,0,0.1)'}`,
});


export default function TradingPage() {
  const { fmt: fmtCurrency } = useCurrencyStore();
  // ── State ─────────────────────────────────────────────────
  const [connected,    setConnected]    = useState(false);
  const [connStatus,   setConnStatus]   = useState(null);
  const [balances,     setBalances]     = useState(null);
  const [openOrders,   setOpenOrders]   = useState([]);
  const [nexusOrders,  setNexusOrders]  = useState([]);
  const [prices,       setPrices]       = useState({});
  const [loading,      setLoading]      = useState(true);
  const [balLoading,   setBalLoading]   = useState(false);
  const [activeTab,    setActiveTab]    = useState('trade');

  // Trade form state
  const [coin,         setCoin]         = useState('BTC');
  const [side,         setSide]         = useState('BUY');
  const [orderType,    setOrderType]    = useState('MARKET');
  const [quantity,     setQuantity]     = useState('');
  const [price,        setPrice]        = useState('');
  const [placing,      setPlacing]      = useState(false);
  const [tradeResult,  setTradeResult]  = useState(null);
  const [tradeError,   setTradeError]   = useState('');

  // ── Load connection status ────────────────────────────────
  useEffect(() => {
    loadStatus();
  }, []);

  const loadStatus = async () => {
    setLoading(true);
    try {
      const res = await exchangeAPI.getStatus();
      setConnStatus(res.data);
      setConnected(res.data.connected);
      if (res.data.connected) {
        await Promise.all([loadBalances(), loadOrders(), loadPrices()]);
      }
    } catch (err) {
      setConnected(false);
    } finally {
      setLoading(false);
    }
  };

  const loadBalances = async () => {
    setBalLoading(true);
    try {
      const res = await exchangeAPI.getBalances();
      setBalances(res.data);
    } catch {}
    finally { setBalLoading(false); }
  };

  const loadOrders = async () => {
    try {
      const [open, nexus] = await Promise.all([
        exchangeAPI.getOpenOrders(),
        exchangeAPI.getOrders(20),
      ]);
      setOpenOrders(open.data.orders || []);
      setNexusOrders(nexus.data.orders || []);
    } catch {}
  };

  const loadPrices = async () => {
    try {
      const res = await exchangeAPI.getPrices();
      setPrices(res.data.prices || {});
    } catch {}
  };

  // ── Place Order ───────────────────────────────────────────
  const placeOrder = async () => {
    if (!quantity || parseFloat(quantity) <= 0) {
      setTradeError('Please enter a valid quantity');
      return;
    }
    if (orderType === 'LIMIT' && (!price || parseFloat(price) <= 0)) {
      setTradeError('Please enter a price for LIMIT orders');
      return;
    }

    setPlacing(true);
    setTradeError('');
    setTradeResult(null);

    try {
      const res = await exchangeAPI.placeOrder({
        symbol:     coin,
        side:       side,
        order_type: orderType,
        quantity:   parseFloat(quantity),
        price:      price ? parseFloat(price) : undefined,
      });

      if (res.data.success) {
        setTradeResult(res.data);
        setQuantity('');
        setPrice('');
        await Promise.all([loadBalances(), loadOrders()]);
      } else {
        setTradeError(res.data.error || 'Order failed');
      }
    } catch (err) {
      setTradeError(err?.response?.data?.detail || 'Failed to place order');
    } finally {
      setPlacing(false);
    }
  };

  // ── Cancel Order ──────────────────────────────────────────
  const cancelOrder = async (orderId) => {
    try {
      await exchangeAPI.cancelOrder(orderId);
      await loadOrders();
    } catch (err) {
      alert('Failed to cancel order');
    }
  };

  // ── Current price for selected coin ──────────────────────
  const currentPrice = prices[coin]?.price;

  // ── Loading state ─────────────────────────────────────────
  if (loading) {
    return (
      <motion.div variants={pageVariants} initial="initial" animate="animate"
        style={{ padding: 32 }}>
        <div style={{ color: '#9CA3AF', fontSize: 14 }}>Loading trading terminal...</div>
      </motion.div>
    );
  }

  // ── Not connected state ───────────────────────────────────
  if (!connected) {
    return (
      <motion.div variants={pageVariants} initial="initial" animate="animate"
        style={{ padding: 32, maxWidth: 600 }}>
        <h1 style={{ fontSize: 28, fontWeight: 700, color: '#0A0A0A', marginBottom: 8 }}>
          Trading Terminal
        </h1>
        <p style={{ color: '#4B5563', marginBottom: 32 }}>
          Connect your Binance Testnet account to start trading.
        </p>
        <div style={{ ...card, textAlign: 'center', padding: 48 }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>🔗</div>
          <h2 style={{ fontSize: 20, fontWeight: 700, color: '#0A0A0A', marginBottom: 8 }}>
            No Exchange Connected
          </h2>
          <p style={{ color: '#4B5563', marginBottom: 24, fontSize: 14 }}>
            Go to Settings → Connected Accounts to add your
            Binance Testnet API keys.
          </p>
          <a href="/app/settings" style={{
            display:      'inline-block',
            background:   '#0A0A0A',
            color:        '#FFFFFF',
            padding:      '10px 24px',
            borderRadius: 6,
            textDecoration: 'none',
            fontWeight:   600,
            fontSize:     14,
          }}>
            Go to Settings →
          </a>
        </div>
      </motion.div>
    );
  }

  return (
    <FeatureLock
      feature="trading_terminal"
      requiredPlan="trader"
      title="Trading Terminal requires Trader plan"
      description="Execute real trades on Binance Testnet directly from NEXUS using AI-generated signals."
    >
    <motion.div variants={pageVariants} initial="initial" animate="animate"
      style={{ padding: 24 }}>

      {/* ── PAGE HEADER ─────────────────────────────────── */}
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:24 }}>
        <div>
          <h1 style={{ fontSize:28, fontWeight:700, color:'#0A0A0A', marginBottom:4 }}>
            Trading Terminal
          </h1>
          <div style={{ display:'flex', alignItems:'center', gap:10 }}>
            <span style={badge('green')}>● BINANCE TESTNET</span>
            {connStatus?.api_key_masked && (
              <span style={{ fontSize:12, color:'#9CA3AF', fontFamily:'JetBrains Mono,monospace' }}>
                {connStatus.api_key_masked}
              </span>
            )}
            {connStatus?.last_synced && (
              <span style={{ fontSize:12, color:'#9CA3AF' }}>
                Last synced: {new Date(connStatus.last_synced).toLocaleTimeString()}
              </span>
            )}
          </div>
        </div>
        <button
          onClick={() => { loadBalances(); loadOrders(); loadPrices(); }}
          style={{
            background:'#FFFFFF', border:'1px solid rgba(0,0,0,0.12)',
            borderRadius:6, padding:'8px 16px', cursor:'pointer',
            fontSize:13, color:'#0A0A0A',
          }}
        >
          ↻ Refresh
        </button>
      </div>

      {/* ── BALANCE CARDS ────────────────────────────────── */}
      {balances && (
        <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(160px,1fr))', gap:12, marginBottom:24 }}>
          {/* Total USDT card */}
          <div style={{ ...card, padding:'16px 20px' }}>
            <div style={{ fontSize:11, color:'#4B5563', textTransform:'uppercase', letterSpacing:'0.06em', marginBottom:4 }}>
              Total Value
            </div>
            <div style={{ fontSize:22, fontWeight:700, fontFamily:'JetBrains Mono,monospace', color:'#0A0A0A' }}>
              {fmtCurrency(balances.total_usdt)}
            </div>
            <div style={{ fontSize:11, color:'#9CA3AF', marginTop:2 }}>USDT equivalent</div>
          </div>

          {/* Per-coin balance cards */}
          {balances.balances?.slice(0, 5).map(b => (
            <div key={b.asset} style={{ ...card, padding:'16px 20px' }}>
              <div style={{ fontSize:11, color:'#4B5563', textTransform:'uppercase', letterSpacing:'0.06em', marginBottom:4 }}>
                {b.asset}
              </div>
              <div style={{ fontSize:18, fontWeight:700, fontFamily:'JetBrains Mono,monospace', color:'#0A0A0A' }}>
                {b.total.toLocaleString(undefined, { maximumSignificantDigits: 6 })}
              </div>
              <div style={{ fontSize:11, color:'#9CA3AF', marginTop:2 }}>
                ≈ {fmtCurrency(b.usdt_value)}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ── TABS ─────────────────────────────────────────── */}
      <div style={{ display:'flex', gap:0, borderBottom:'1px solid rgba(0,0,0,0.08)', marginBottom:24 }}>
        {[
          { key:'trade',   label:'Place Order' },
          { key:'open',    label:`Open Orders (${openOrders.length})` },
          { key:'history', label:`Order History (${nexusOrders.length})` },
          { key:'balances',label:'All Balances' },
        ].map(t => (
          <button
            key={t.key}
            onClick={() => setActiveTab(t.key)}
            style={{
              padding:      '10px 20px',
              border:       'none',
              background:   'transparent',
              cursor:       'pointer',
              fontSize:     13,
              fontWeight:   activeTab === t.key ? 700 : 400,
              color:        activeTab === t.key ? '#0A0A0A' : '#4B5563',
              borderBottom: activeTab === t.key ? '2px solid #0A0A0A' : '2px solid transparent',
              marginBottom: -1,
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* ── PLACE ORDER TAB ──────────────────────────────── */}
      {activeTab === 'trade' && (
        <div style={{ display:'grid', gridTemplateColumns:'380px 1fr', gap:24 }}>

          {/* Order Form */}
          <div style={card}>
            <h3 style={{ fontSize:16, fontWeight:700, color:'#0A0A0A', marginBottom:20 }}>
              New Order
            </h3>

            {/* Coin */}
            <div style={{ marginBottom:16 }}>
              <label style={label}>Coin</label>
              <select
                value={coin}
                onChange={e => { setCoin(e.target.value); setTradeResult(null); }}
                style={input}
              >
                {COINS.map(c => (
                  <option key={c} value={c}>{c} — {COIN_NAMES[c]}</option>
                ))}
              </select>
            </div>

            {/* Live Price */}
            {currentPrice && (
              <div style={{
                background:'#F8F9FA', borderRadius:6, padding:'10px 14px',
                marginBottom:16, display:'flex', justifyContent:'space-between',
              }}>
                <span style={{ fontSize:12, color:'#4B5563' }}>Current Price</span>
                <span style={{ fontSize:14, fontWeight:700, fontFamily:'JetBrains Mono,monospace', color:'#0A0A0A' }}>
                  {fmtCurrency(parseFloat(currentPrice))}
                </span>
              </div>
            )}

            {/* BUY / SELL */}
            <div style={{ marginBottom:16 }}>
              <label style={label}>Side</label>
              <div style={{ display:'flex', gap:8 }}>
                <button
                  onClick={() => setSide('BUY')}
                  style={{
                    flex:1, padding:'10px', borderRadius:6, cursor:'pointer',
                    border: side === 'BUY' ? '2px solid #16A34A' : '1px solid rgba(0,0,0,0.12)',
                    background: side === 'BUY' ? 'rgba(22,163,74,0.08)' : '#FFFFFF',
                    color: side === 'BUY' ? '#16A34A' : '#4B5563',
                    fontWeight: 700, fontSize:14,
                  }}
                >
                  BUY
                </button>
                <button
                  onClick={() => setSide('SELL')}
                  style={{
                    flex:1, padding:'10px', borderRadius:6, cursor:'pointer',
                    border: side === 'SELL' ? '2px solid #DC2626' : '1px solid rgba(0,0,0,0.12)',
                    background: side === 'SELL' ? 'rgba(220,38,38,0.08)' : '#FFFFFF',
                    color: side === 'SELL' ? '#DC2626' : '#4B5563',
                    fontWeight: 700, fontSize:14,
                  }}
                >
                  SELL
                </button>
              </div>
            </div>

            {/* Order Type */}
            <div style={{ marginBottom:16 }}>
              <label style={label}>Order Type</label>
              <div style={{ display:'flex', gap:8 }}>
                {['MARKET','LIMIT'].map(t => (
                  <button
                    key={t}
                    onClick={() => setOrderType(t)}
                    style={{
                      flex:1, padding:'8px', borderRadius:6, cursor:'pointer',
                      border: orderType === t ? '2px solid #0A0A0A' : '1px solid rgba(0,0,0,0.12)',
                      background: orderType === t ? '#0A0A0A' : '#FFFFFF',
                      color: orderType === t ? '#FFFFFF' : '#4B5563',
                      fontWeight: 600, fontSize:13,
                    }}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            {/* Quantity */}
            <div style={{ marginBottom:16 }}>
              <label style={label}>Quantity ({coin})</label>
              <input
                type="number"
                step="0.0001"
                min="0"
                value={quantity}
                onChange={e => setQuantity(e.target.value)}
                placeholder="e.g. 0.001"
                style={input}
              />
            </div>

            {/* Price (LIMIT only) */}
            {orderType === 'LIMIT' && (
              <div style={{ marginBottom:16 }}>
                <label style={label}>Limit Price (USDT)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={price}
                  onChange={e => setPrice(e.target.value)}
                  placeholder={currentPrice ? `Current: ${fmtCurrency(parseFloat(currentPrice))}` : 'Enter price'}
                  style={input}
                />
              </div>
            )}

            {/* Order Value Estimate */}
            {quantity && currentPrice && (
              <div style={{
                background:'#F8F9FA', borderRadius:6, padding:'10px 14px',
                marginBottom:16, display:'flex', justifyContent:'space-between',
              }}>
                <span style={{ fontSize:12, color:'#4B5563' }}>Estimated Value</span>
                <span style={{ fontSize:14, fontWeight:700, fontFamily:'JetBrains Mono,monospace', color:'#0A0A0A' }}>
                  {fmtCurrency(parseFloat(quantity) * parseFloat(price || currentPrice))}
                </span>
              </div>
            )}

            {/* Error */}
            {tradeError && (
              <div style={{
                background:'rgba(220,38,38,0.06)',
                border:'1px solid rgba(220,38,38,0.2)',
                borderRadius:6, padding:'10px 12px',
                fontSize:13, color:'#DC2626', marginBottom:16,
              }}>
                {tradeError}
              </div>
            )}

            {/* Success */}
            {tradeResult && (
              <div style={{
                background:'rgba(22,163,74,0.06)',
                border:'1px solid rgba(22,163,74,0.2)',
                borderRadius:6, padding:'10px 12px',
                fontSize:13, color:'#16A34A', marginBottom:16,
              }}>
                ✓ {tradeResult.message}
                <div style={{ fontFamily:'JetBrains Mono,monospace', fontSize:11, marginTop:4, color:'#4B5563' }}>
                  Order ID: #{tradeResult.order_id}
                </div>
              </div>
            )}

            {/* Submit Button */}
            <button
              onClick={placeOrder}
              disabled={placing || !quantity}
              style={{
                width:      '100%',
                padding:    '12px',
                borderRadius:6,
                border:     'none',
                background: placing || !quantity ? '#E5E7EB'
                  : side === 'BUY' ? '#16A34A' : '#DC2626',
                color:      placing || !quantity ? '#9CA3AF' : '#FFFFFF',
                fontWeight: 700,
                fontSize:   15,
                cursor:     placing || !quantity ? 'not-allowed' : 'pointer',
              }}
            >
              {placing ? 'Placing Order...' : `${side} ${coin} on Testnet`}
            </button>

            <p style={{ fontSize:11, color:'#9CA3AF', textAlign:'center', marginTop:12 }}>
              ⚠️ Binance Testnet — Fake money only. No real funds at risk.
            </p>
          </div>

          {/* Recent Orders Preview */}
          <div style={card}>
            <h3 style={{ fontSize:16, fontWeight:700, color:'#0A0A0A', marginBottom:16 }}>
              Recent Orders via NEXUS
            </h3>
            {nexusOrders.length === 0 ? (
              <div style={{ textAlign:'center', padding:40, color:'#9CA3AF' }}>
                No orders placed yet. Place your first trade!
              </div>
            ) : (
              <table style={{ width:'100%', borderCollapse:'collapse' }}>
                <thead>
                  <tr style={{ background:'#F8F9FA' }}>
                    {['#','Symbol','Side','Type','Qty','Price','Status','Time'].map(h => (
                      <th key={h} style={{ padding:'8px 12px', textAlign:'left', fontSize:11, color:'#4B5563', textTransform:'uppercase', letterSpacing:'0.06em', fontWeight:600, borderBottom:'1px solid rgba(0,0,0,0.08)' }}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {nexusOrders.map(o => (
                    <tr key={o.id} style={{ borderBottom:'1px solid rgba(0,0,0,0.05)' }}>
                      <td style={{ padding:'10px 12px', fontSize:12, fontFamily:'JetBrains Mono,monospace', color:'#9CA3AF' }}>#{o.id}</td>
                      <td style={{ padding:'10px 12px', fontSize:13, fontWeight:700, color:'#0A0A0A' }}>{o.symbol}</td>
                      <td style={{ padding:'10px 12px' }}>
                        <span style={badge(o.side === 'BUY' ? 'green' : 'red')}>{o.side}</span>
                      </td>
                      <td style={{ padding:'10px 12px', fontSize:12, color:'#4B5563' }}>{o.order_type}</td>
                      <td style={{ padding:'10px 12px', fontSize:12, fontFamily:'JetBrains Mono,monospace', color:'#0A0A0A' }}>{parseFloat(o.quantity).toFixed(6)}</td>
                      <td style={{ padding:'10px 12px', fontSize:12, fontFamily:'JetBrains Mono,monospace', color:'#0A0A0A' }}>{o.price ? fmtCurrency(parseFloat(o.price)) : 'MARKET'}</td>
                      <td style={{ padding:'10px 12px' }}>
                        <span style={badge(o.status === 'FILLED' ? 'green' : o.status === 'CANCELED' ? 'red' : 'default')}>
                          {o.status}
                        </span>
                      </td>
                      <td style={{ padding:'10px 12px', fontSize:11, color:'#9CA3AF' }}>
                        {new Date(o.created_at).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* ── OPEN ORDERS TAB ──────────────────────────────── */}
      {activeTab === 'open' && (
        <div style={card}>
          <h3 style={{ fontSize:16, fontWeight:700, color:'#0A0A0A', marginBottom:16 }}>
            Open Orders on Binance Testnet
          </h3>
          {openOrders.length === 0 ? (
            <div style={{ textAlign:'center', padding:40, color:'#9CA3AF' }}>
              No open orders. All orders have been filled or cancelled.
            </div>
          ) : (
            <table style={{ width:'100%', borderCollapse:'collapse' }}>
              <thead>
                <tr style={{ background:'#F8F9FA' }}>
                  {['Order ID','Symbol','Side','Type','Qty','Price','Status','Time','Action'].map(h => (
                    <th key={h} style={{ padding:'8px 12px', textAlign:'left', fontSize:11, color:'#4B5563', textTransform:'uppercase', letterSpacing:'0.06em', fontWeight:600, borderBottom:'1px solid rgba(0,0,0,0.08)' }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {openOrders.map(o => (
                  <tr key={o.order_id} style={{ borderBottom:'1px solid rgba(0,0,0,0.05)' }}>
                    <td style={{ padding:'10px 12px', fontSize:11, fontFamily:'JetBrains Mono,monospace', color:'#9CA3AF' }}>{o.order_id}</td>
                    <td style={{ padding:'10px 12px', fontSize:13, fontWeight:700, color:'#0A0A0A' }}>{o.symbol}</td>
                    <td style={{ padding:'10px 12px' }}>
                      <span style={badge(o.side === 'BUY' ? 'green' : 'red')}>{o.side}</span>
                    </td>
                    <td style={{ padding:'10px 12px', fontSize:12, color:'#4B5563' }}>{o.type}</td>
                    <td style={{ padding:'10px 12px', fontSize:12, fontFamily:'JetBrains Mono,monospace' }}>{parseFloat(o.quantity).toFixed(6)}</td>
                    <td style={{ padding:'10px 12px', fontSize:12, fontFamily:'JetBrains Mono,monospace' }}>{fmtCurrency(parseFloat(o.price))}</td>
                    <td style={{ padding:'10px 12px' }}>
                      <span style={badge('default')}>{o.status}</span>
                    </td>
                    <td style={{ padding:'10px 12px', fontSize:11, color:'#9CA3AF' }}>
                      {new Date(o.time).toLocaleString()}
                    </td>
                    <td style={{ padding:'10px 12px' }}>
                      <button
                        onClick={() => cancelOrder(o.order_id)}
                        style={{
                          background:'rgba(220,38,38,0.06)',
                          border:'1px solid rgba(220,38,38,0.2)',
                          borderRadius:4, padding:'4px 10px',
                          fontSize:11, color:'#DC2626',
                          cursor:'pointer', fontWeight:600,
                        }}
                      >
                        Cancel
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* ── ORDER HISTORY TAB ────────────────────────────── */}
      {activeTab === 'history' && (
        <div style={card}>
          <h3 style={{ fontSize:16, fontWeight:700, color:'#0A0A0A', marginBottom:16 }}>
            All Orders Placed via NEXUS
          </h3>
          {nexusOrders.length === 0 ? (
            <div style={{ textAlign:'center', padding:40, color:'#9CA3AF' }}>
              No orders yet. Place your first trade!
            </div>
          ) : (
            <table style={{ width:'100%', borderCollapse:'collapse' }}>
              <thead>
                <tr style={{ background:'#F8F9FA' }}>
                  {['#','Symbol','Side','Type','Quantity','Price','Filled Qty','Status','Placed At'].map(h => (
                    <th key={h} style={{ padding:'8px 12px', textAlign:'left', fontSize:11, color:'#4B5563', textTransform:'uppercase', letterSpacing:'0.06em', fontWeight:600, borderBottom:'1px solid rgba(0,0,0,0.08)' }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {nexusOrders.map(o => (
                  <tr key={o.id} style={{ borderBottom:'1px solid rgba(0,0,0,0.05)' }}>
                    <td style={{ padding:'10px 12px', fontSize:12, fontFamily:'JetBrains Mono,monospace', color:'#9CA3AF' }}>#{o.id}</td>
                    <td style={{ padding:'10px 12px', fontSize:13, fontWeight:700 }}>{o.symbol}</td>
                    <td style={{ padding:'10px 12px' }}>
                      <span style={badge(o.side === 'BUY' ? 'green' : 'red')}>{o.side}</span>
                    </td>
                    <td style={{ padding:'10px 12px', fontSize:12, color:'#4B5563' }}>{o.order_type}</td>
                    <td style={{ padding:'10px 12px', fontSize:12, fontFamily:'JetBrains Mono,monospace' }}>{parseFloat(o.quantity).toFixed(6)}</td>
                    <td style={{ padding:'10px 12px', fontSize:12, fontFamily:'JetBrains Mono,monospace' }}>{o.price ? fmtCurrency(parseFloat(o.price)) : 'MARKET'}</td>
                    <td style={{ padding:'10px 12px', fontSize:12, fontFamily:'JetBrains Mono,monospace' }}>{o.filled_quantity ? parseFloat(o.filled_quantity).toFixed(6) : '-'}</td>
                    <td style={{ padding:'10px 12px' }}>
                      <span style={badge(o.status === 'FILLED' ? 'green' : o.status === 'CANCELED' ? 'red' : 'default')}>
                        {o.status}
                      </span>
                    </td>
                    <td style={{ padding:'10px 12px', fontSize:11, color:'#9CA3AF' }}>
                      {new Date(o.created_at).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* ── ALL BALANCES TAB ─────────────────────────────── */}
      {activeTab === 'balances' && (
        <div style={card}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:16 }}>
            <h3 style={{ fontSize:16, fontWeight:700, color:'#0A0A0A' }}>
              Binance Testnet Balances
            </h3>
            {balances && (
              <span style={{ fontSize:13, color:'#4B5563' }}>
                Total: <strong style={{ color:'#0A0A0A' }}>{fmtCurrency(balances.total_usdt)} USDT</strong>
              </span>
            )}
          </div>
          {balLoading ? (
            <div style={{ textAlign:'center', padding:40, color:'#9CA3AF' }}>Loading balances...</div>
          ) : balances?.balances?.length === 0 ? (
            <div style={{ textAlign:'center', padding:40, color:'#9CA3AF' }}>No balances found</div>
          ) : (
            <table style={{ width:'100%', borderCollapse:'collapse' }}>
              <thead>
                <tr style={{ background:'#F8F9FA' }}>
                  {['Asset','Free','Locked','Total','USDT Value'].map(h => (
                    <th key={h} style={{ padding:'8px 12px', textAlign:'left', fontSize:11, color:'#4B5563', textTransform:'uppercase', letterSpacing:'0.06em', fontWeight:600, borderBottom:'1px solid rgba(0,0,0,0.08)' }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {balances?.balances?.map(b => (
                  <tr key={b.asset} style={{ borderBottom:'1px solid rgba(0,0,0,0.05)' }}>
                    <td style={{ padding:'12px', fontWeight:700, color:'#0A0A0A', fontSize:14 }}>{b.asset}</td>
                    <td style={{ padding:'12px', fontFamily:'JetBrains Mono,monospace', fontSize:13 }}>{b.free}</td>
                    <td style={{ padding:'12px', fontFamily:'JetBrains Mono,monospace', fontSize:13, color:'#9CA3AF' }}>{b.locked}</td>
                    <td style={{ padding:'12px', fontFamily:'JetBrains Mono,monospace', fontSize:13, fontWeight:600 }}>{b.total}</td>
                    <td style={{ padding:'12px', fontFamily:'JetBrains Mono,monospace', fontSize:13, fontWeight:700, color:'#0A0A0A' }}>
                      {fmtCurrency(b.usdt_value)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </motion.div>
    </FeatureLock>
  );
}
