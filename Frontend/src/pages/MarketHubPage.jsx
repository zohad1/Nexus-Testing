import { useState, useMemo, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ChevronUp, ChevronDown, X, Download, RefreshCw, Search,
  Star, Zap, TrendingUp, TrendingDown,
} from 'lucide-react';
import { pricesAPI, anomalyAPI, sentimentAPI } from '../lib/api';
import { pageVariants, staggerContainer, staggerItem } from '../lib/animations';
import LightweightChart from '../components/charts/LightweightChart';
import useCurrencyStore from '../store/useCurrencyStore';

/* ── Helpers ───────────────────────────────────────────────────────────── */
function fmt(n, decimals = 2) {
  if (n == null) return '—';
  return n.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}
function fmtVol(n) {
  if (n == null) return '—';
  if (n >= 1e9) return `${(n / 1e9).toFixed(1)}B`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(0)}K`;
  return String(n);
}
const peColor   = pe => pe > 60 ? 'var(--warning)' : pe < 20 ? 'var(--positive)' : 'var(--text-secondary)';
const sentColor = s  => s >= 0.6 ? 'var(--positive)' : s >= 0.4 ? 'var(--warning)' : 'var(--negative)';
const anomColor = s  => s >= 0.7 ? 'var(--negative)' : s >= 0.4 ? 'var(--warning)' : 'rgba(0,0,0,0.2)';

const panel = { background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-lg)' };


/* ── Sector heatmap colors ──────────────────────────────────────────────── */
function sectorHeatStyle(ret) {
  if (ret > 3)  return { bg: 'rgba(34,197,94,0.2)',  border: 'rgba(34,197,94,0.3)',  text: 'var(--positive)' };
  if (ret > 1)  return { bg: 'rgba(34,197,94,0.1)',  border: 'rgba(34,197,94,0.15)', text: 'var(--positive)' };
  if (ret > 0)  return { bg: 'var(--bg-elevated)',    border: 'var(--border-subtle)', text: 'var(--positive)' };
  if (ret > -1) return { bg: 'var(--bg-elevated)',    border: 'var(--border-subtle)', text: 'var(--warning)'  };
  if (ret > -3) return { bg: 'rgba(239,68,68,0.12)', border: 'rgba(239,68,68,0.2)',  text: 'var(--negative)' };
  return               { bg: 'rgba(239,68,68,0.22)', border: 'rgba(239,68,68,0.3)',  text: 'var(--negative)' };
}

export default function MarketHubPage() {
  const navigate = useNavigate();
  const { fmt: fmtCurrency, fmtK } = useCurrencyStore();

  const [prices,         setPrices]         = useState([]);
  const [sentiment,      setSentiment]      = useState([]);
  const [alerts,         setAlerts]         = useState([]);
  const [loading,        setLoading]        = useState(true);
  const [searchQuery,    setSearchQuery]    = useState('');
  const [sortBy,         setSortBy]         = useState('market_cap');
  const [sortDir,        setSortDir]        = useState('desc');
  const [selectedTicker, setSelectedTicker] = useState(null);
  const [moversTab,      setMoversTab]      = useState('Gainers');
  const [flashingRows,   setFlashingRows]   = useState({});
  const [isRefreshing,   setIsRefreshing]   = useState(false);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const [priceRes, sentRes, alertRes] = await Promise.all([
          pricesAPI.getLatest(),
          sentimentAPI.getScores().catch(() => ({ data: [] })),
          anomalyAPI.getAlerts().catch(() => ({ data: [] })),
        ]);
        setPrices(priceRes.data || []);
        setSentiment(sentRes.data || []);
        setAlerts(alertRes.data?.alerts ?? alertRes.data ?? []);
      } catch (err) {
        console.error('MarketHub load error:', err);
      } finally {
        setLoading(false);
      }
    };
    load();
    const iv = setInterval(load, 60 * 1000);
    return () => clearInterval(iv);
  }, []);

  const assets = useMemo(() => prices.map(p => {
    const sent = sentiment.find(s => s.coin === p.symbol);
    const alert = alerts.find(a => a.coin === p.symbol && !a.acknowledged);
    return {
      ...p,
      ticker: p.symbol,
      changePct: p.price_change_24h ?? 0,
      volume: p.volume_24h ?? 0,
      marketCap: p.market_cap ?? 0,
      sentiment: sent ? sent.score ?? 0 : null,
      anomalyScore: alert ? (alert.anomaly_score ?? alert.score ?? 0) : 0,
    };
  }), [prices, sentiment, alerts]);

  const filteredAssets = useMemo(() => {
    let r = [...assets];
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      r = r.filter(a => a.ticker.toLowerCase().includes(q) || (a.name ?? '').toLowerCase().includes(q));
    }
    r.sort((a, b) => ((a[sortBy] ?? 0) - (b[sortBy] ?? 0)) * (sortDir === 'desc' ? -1 : 1));
    return r;
  }, [assets, searchQuery, sortBy, sortDir]);

  const selectedAsset = useMemo(() => assets.find(a => a.ticker === selectedTicker) ?? null, [assets, selectedTicker]);

  useEffect(() => {
    const iv = setInterval(() => {
      if (filteredAssets.length < 2) return;
      const idx1 = Math.floor(Math.random() * filteredAssets.length);
      let idx2 = Math.floor(Math.random() * filteredAssets.length);
      while (idx2 === idx1) idx2 = Math.floor(Math.random() * filteredAssets.length);
      const t1 = filteredAssets[idx1].ticker, t2 = filteredAssets[idx2].ticker;
      setFlashingRows(p => ({ ...p, [t1]: Math.random() > .5 ? 'pos' : 'neg', [t2]: Math.random() > .5 ? 'pos' : 'neg' }));
      setTimeout(() => setFlashingRows(p => { const n = { ...p }; delete n[t1]; delete n[t2]; return n; }), 600);
    }, 2800);
    return () => clearInterval(iv);
  }, [filteredAssets]);

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const [priceRes, sentRes, alertRes] = await Promise.all([
        pricesAPI.getLatest(),
        sentimentAPI.getScores().catch(() => ({ data: [] })),
        anomalyAPI.getAlerts().catch(() => ({ data: [] })),
      ]);
      setPrices(priceRes.data || []);
      setSentiment(sentRes.data || []);
      setAlerts(alertRes.data?.alerts ?? alertRes.data ?? []);
    } catch { /* ignore */ }
    setIsRefreshing(false);
  }, []);

  const handleDownloadCSV = useCallback(() => {
    const header = 'Ticker,Name,Price,Change%,Volume,MarketCap,Sentiment,Anomaly';
    const rows = filteredAssets.map(a =>
      `${a.ticker},${a.name ?? ''},${a.price ?? ''},${a.changePct ?? ''},${a.volume ?? ''},${a.marketCap ?? ''},${a.sentiment ?? ''},${a.anomalyScore ?? ''}`
    );
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a'); link.href = url; link.download = 'nexus-market-hub.csv'; link.click();
    URL.revokeObjectURL(url);
  }, [filteredAssets]);

  const handleSort = useCallback(col => {
    setSortBy(prev => { if (prev === col) { setSortDir(d => d === 'desc' ? 'asc' : 'desc'); return col; } setSortDir('desc'); return col; });
  }, []);

  const topGainers = useMemo(() => [...assets].sort((a, b) => b.changePct - a.changePct).slice(0, 5), [assets]);
  const topLosers  = useMemo(() => [...assets].sort((a, b) => a.changePct - b.changePct).slice(0, 5), [assets]);
  const movers     = moversTab === 'Gainers' ? topGainers : topLosers;

  const sectorPerformance = useMemo(() => [
    { sector: 'Layer 1',    assets_list: ['BTC','ETH','SOL','ADA','AVAX'] },
    { sector: 'DeFi',       assets_list: ['LINK','XRP','UNI'] },
    { sector: 'Exchange',   assets_list: ['BNB'] },
    { sector: 'Meme',       assets_list: ['DOGE'] },
  ].map(s => {
    const coins = assets.filter(a => s.assets_list.includes(a.ticker));
    const avg = coins.length ? coins.reduce((acc, c) => acc + c.changePct, 0) / coins.length : 0;
    return { sector: s.sector, return: parseFloat(avg.toFixed(1)), assets: coins.length };
  }), [assets]);

  const sortOptions = [
    { key: 'market_cap', label: 'Market Cap'  },
    { key: 'changePct',  label: 'Price Change' },
    { key: 'volume',     label: 'Volume'       },
    { key: 'sentiment',  label: 'Sentiment'    },
    { key: 'anomalyScore', label: 'Anomaly'    },
  ];
  const COLS = [
    { key: 'ticker',       label: 'Ticker',    sortable: false },
    { key: 'name',         label: 'Name',      sortable: false },
    { key: 'price',        label: 'Price',     sortable: true  },
    { key: 'changePct',    label: 'Chg%',      sortable: true  },
    { key: 'volume',       label: 'Volume',    sortable: true  },
    { key: 'market_cap',   label: 'Mkt Cap',   sortable: true  },
    { key: 'sentiment',    label: 'Sentiment', sortable: true  },
    { key: 'anomalyScore', label: 'Anomaly',   sortable: true  },
  ];

  return (
    <motion.div variants={pageVariants} initial="initial" animate="animate" exit="exit"
      style={{ display: 'flex', flexDirection: 'column', gap: 20, minHeight: '100%' }}
    >
      {/* ── ZONE 1: Header ──────────────────────────────────────────────── */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 26, fontWeight: 800, color: 'var(--text-primary)', margin: 0, letterSpacing: '-0.4px' }}>
              Market Intelligence Hub
            </h1>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 5 }}>
              <p style={{ fontFamily: 'var(--font-body)', fontSize: 13, color: 'var(--text-secondary)', margin: 0 }}>
                Live market data · {prices.length} assets tracked
              </p>
              <span style={{
                fontFamily: 'var(--font-mono)', fontSize: 10, fontWeight: 700,
                color: 'var(--warning)', background: 'var(--warning-bg)',
                border: '1px solid var(--warning-border)', borderRadius: 20,
                padding: '2px 10px', letterSpacing: '0.05em',
              }}>DELAYED 15 MIN</span>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <motion.button onClick={handleDownloadCSV} whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }} style={{
              display: 'flex', alignItems: 'center', gap: 6,
              background: 'var(--bg-elevated)', border: '1px solid var(--border-base)',
              color: 'var(--text-secondary)', borderRadius: 'var(--radius-md)', padding: '8px 14px',
              fontFamily: 'var(--font-body)', fontSize: 13, cursor: 'pointer',
            }}>
              <Download size={14} /> Download CSV
            </motion.button>
            <motion.button onClick={handleRefresh} whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }} style={{
              display: 'flex', alignItems: 'center', gap: 6,
              background: 'var(--accent-dim)', border: '1px solid var(--accent-border)',
              color: 'var(--accent)', borderRadius: 'var(--radius-md)', padding: '8px 14px',
              fontFamily: 'var(--font-body)', fontSize: 13, cursor: 'pointer',
            }}>
              <RefreshCw size={14} style={{ animation: isRefreshing ? 'spinRefresh 1s linear infinite' : 'none' }} />
              {isRefreshing ? 'Refreshing…' : 'Refresh'}
            </motion.button>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', flex: '0 0 230px' }}>
            <Search size={13} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
            <input
              placeholder="Search ticker or name…"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              style={{
                width: '100%', boxSizing: 'border-box',
                background: 'var(--bg-elevated)', border: '1px solid var(--border-base)',
                borderRadius: 'var(--radius-md)', padding: '7px 10px 7px 30px',
                color: 'var(--text-primary)', fontFamily: 'var(--font-body)', fontSize: 13, outline: 'none',
              }}
              onFocus={e => (e.target.style.borderColor = 'var(--border-focus)')}
              onBlur={e  => (e.target.style.borderColor = 'var(--border-base)')}
            />
          </div>
          <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontFamily: 'var(--font-body)', fontSize: 12, color: 'var(--text-secondary)' }}>Sort by</span>
            <select value={sortBy} onChange={e => { setSortBy(e.target.value); setSortDir('desc'); }} style={{
              background: 'var(--bg-elevated)', border: '1px solid var(--border-base)',
              borderRadius: 'var(--radius-md)', padding: '6px 10px',
              color: 'var(--text-primary)', fontFamily: 'var(--font-body)', fontSize: 13,
              cursor: 'pointer', outline: 'none',
            }}>
              {sortOptions.map(o => <option key={o.key} value={o.key}>{o.label}</option>)}
            </select>
            <motion.button onClick={() => setSortDir(d => d === 'desc' ? 'asc' : 'desc')} whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }} style={{
              background: 'var(--bg-elevated)', border: '1px solid var(--border-base)',
              borderRadius: 'var(--radius-md)', padding: '6px 8px', cursor: 'pointer',
              color: 'var(--text-secondary)', display: 'flex', alignItems: 'center',
            }}>
              {sortDir === 'desc' ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
            </motion.button>
          </div>
        </div>
      </div>

      {/* ── ZONE 2: Asset Table ─────────────────────────────────────────── */}
      <div style={{ ...panel, overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'auto' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                {COLS.map(col => (
                  <th key={col.key} onClick={col.sortable ? () => handleSort(col.key) : undefined} style={{
                    padding: '10px 14px', textAlign: 'left',
                    fontFamily: 'var(--font-mono)', fontSize: 10, fontWeight: 700,
                    color: sortBy === col.key ? 'var(--accent)' : 'var(--text-muted)',
                    letterSpacing: '0.06em', textTransform: 'uppercase',
                    cursor: col.sortable ? 'pointer' : 'default',
                    whiteSpace: 'nowrap', userSelect: 'none',
                    background: 'var(--bg-elevated)',
                  }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                      {col.label}
                      {col.sortable && sortBy === col.key && (sortDir === 'desc' ? <ChevronDown size={10} /> : <ChevronUp size={10} />)}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <motion.tbody variants={staggerContainer} initial="initial" animate="animate">
              {loading ? (
                Array.from({ length: 8 }).map((_, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    {[80, 120, 80, 70, 90, 90, 60, 60].map((w, j) => (
                      <td key={j} style={{ padding: '9px 14px' }}>
                        <div style={{ height: 14, width: w, background: 'var(--bg-elevated)', borderRadius: 4 }} />
                      </td>
                    ))}
                  </tr>
                ))
              ) : filteredAssets.length === 0 ? (
                <tr><td colSpan={8} style={{ textAlign: 'center', padding: '40px', color: 'var(--text-secondary)', fontFamily: 'var(--font-body)', fontSize: 14 }}>
                  {prices.length === 0 ? 'No price data. Make sure backend is running.' : 'No assets match your search'}
                </td></tr>
              ) : filteredAssets.map(a => {
                const isSelected = selectedTicker === a.ticker;
                const flash = flashingRows[a.ticker];
                const pos = a.changePct >= 0;
                return (
                  <motion.tr
                    key={a.ticker}
                    variants={staggerItem}
                    onClick={() => setSelectedTicker(prev => prev === a.ticker ? null : a.ticker)}
                    style={{
                      cursor: 'pointer',
                      borderBottom: '1px solid var(--border-subtle)',
                      borderLeft: isSelected ? '2px solid var(--accent)' : '2px solid transparent',
                      backgroundColor: isSelected ? 'rgba(0,0,0,0.05)' : flash === 'pos' ? 'rgba(34,197,94,0.05)' : flash === 'neg' ? 'rgba(239,68,68,0.05)' : 'transparent',
                      transition: 'background-color 500ms ease',
                    }}
                  >
                    <td style={{ padding: '9px 14px', whiteSpace: 'nowrap' }}>
                      <span style={{
                        fontFamily: 'var(--font-mono)', fontSize: 11, fontWeight: 700,
                        color: 'var(--text-primary)',
                        background: 'var(--bg-elevated)', border: '1px solid var(--border-base)',
                        borderRadius: 'var(--radius-sm)', padding: '2px 7px',
                      }}>{a.ticker}</span>
                    </td>
                    <td style={{ padding: '9px 14px', fontFamily: 'var(--font-body)', fontSize: 13, color: 'var(--text-secondary)', whiteSpace: 'nowrap', maxWidth: 150, overflow: 'hidden', textOverflow: 'ellipsis' }}>{a.name}</td>
                    <td style={{ padding: '9px 14px', fontFamily: 'var(--font-mono)', fontSize: 13, color: 'var(--text-primary)', whiteSpace: 'nowrap' }}>{fmtCurrency(a.price)}</td>
                    <td style={{ padding: '9px 14px', whiteSpace: 'nowrap' }}>
                      <span style={{
                        fontFamily: 'var(--font-mono)', fontSize: 12, fontWeight: 600,
                        color: pos ? 'var(--positive)' : 'var(--negative)',
                        background: pos ? 'var(--positive-bg)' : 'var(--negative-bg)',
                        padding: '2px 6px', borderRadius: 'var(--radius-sm)',
                        display: 'inline-flex', alignItems: 'center', gap: 3,
                      }}>
                        {pos ? <TrendingUp size={10} /> : <TrendingDown size={10} />}
                        {pos ? '+' : ''}{fmt(a.changePct)}%
                      </span>
                    </td>
                    <td style={{ padding: '9px 14px', fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>{fmtVol(a.volume)}</td>
                    <td style={{ padding: '9px 14px', fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>{fmtK(a.marketCap)}</td>
                    <td style={{ padding: '9px 14px', whiteSpace: 'nowrap' }}>
                      {a.sentiment != null ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                          <div style={{ width: 48, height: 4, borderRadius: 2, background: 'var(--bg-elevated)', overflow: 'hidden' }}>
                            <div style={{ height: '100%', width: `${Math.max(0, (a.sentiment + 1) / 2 * 100)}%`, background: sentColor(a.sentiment), borderRadius: 2 }} />
                          </div>
                          <span style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: sentColor(a.sentiment) }}>
                            {a.sentiment >= 0 ? '+' : ''}{a.sentiment.toFixed(2)}
                          </span>
                        </div>
                      ) : <span style={{ color: 'var(--text-muted)', fontSize: 11 }}>—</span>}
                    </td>
                    <td style={{ padding: '9px 14px', whiteSpace: 'nowrap' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                        <div style={{ width: 48, height: 4, borderRadius: 2, background: 'var(--bg-elevated)', overflow: 'hidden' }}>
                          <div style={{ height: '100%', width: `${a.anomalyScore * 100}%`, background: anomColor(a.anomalyScore), borderRadius: 2 }} />
                        </div>
                        <span style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: anomColor(a.anomalyScore) }}>{(a.anomalyScore * 100).toFixed(0)}%</span>
                      </div>
                    </td>
                  </motion.tr>
                );
              })}
            </motion.tbody>
          </table>
        </div>
      </div>

      {/* ── ZONE 3: Asset Detail Panel ──────────────────────────────────── */}
      <AnimatePresence>
        {selectedAsset && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            style={{ ...panel, border: '1px solid var(--border-focus)', overflow: 'hidden' }}
          >
            <div style={{ background: 'var(--bg-elevated)', borderBottom: '1px solid var(--border-subtle)', padding: '14px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 20, fontWeight: 800, color: 'var(--text-primary)' }}>{selectedAsset.ticker}</span>
                <span style={{ fontFamily: 'var(--font-body)', fontSize: 14, color: 'var(--text-secondary)' }}>{selectedAsset.name}</span>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 20, fontWeight: 700, color: 'var(--text-primary)' }}>{fmtCurrency(selectedAsset.price)}</span>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 13, fontWeight: 600, color: selectedAsset.changePct >= 0 ? 'var(--positive)' : 'var(--negative)' }}>
                  {selectedAsset.changePct >= 0 ? '+' : ''}{fmt(selectedAsset.changePct)}%
                </span>
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <motion.button onClick={() => navigate('/app/sentiment')} whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }} style={{ display: 'flex', alignItems: 'center', gap: 5, background: 'var(--bg-active)', border: '1px solid var(--border-base)', color: 'var(--text-secondary)', borderRadius: 'var(--radius-md)', padding: '7px 12px', fontFamily: 'var(--font-body)', fontSize: 12, cursor: 'pointer' }}>
                  View Sentiment
                </motion.button>
                <motion.button onClick={() => setSelectedTicker(null)} whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }} style={{ background: 'var(--bg-active)', border: '1px solid var(--border-base)', color: 'var(--text-secondary)', borderRadius: 'var(--radius-md)', padding: 7, cursor: 'pointer', display: 'flex' }}>
                  <X size={14} />
                </motion.button>
              </div>
            </div>

            <div style={{ padding: '20px 24px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 12 }}>
              {[
                { label: 'Price',      value: fmtCurrency(selectedAsset.price),      color: 'var(--text-primary)'  },
                { label: '24h Change', value: `${selectedAsset.changePct >= 0 ? '+' : ''}${fmt(selectedAsset.changePct)}%`, color: selectedAsset.changePct >= 0 ? 'var(--positive)' : 'var(--negative)' },
                { label: 'Volume 24h', value: fmtK(selectedAsset.volume),           color: 'var(--text-secondary)' },
                { label: 'Mkt Cap',    value: fmtK(selectedAsset.marketCap),        color: 'var(--accent)'         },
                { label: 'Sentiment',  value: selectedAsset.sentiment != null ? `${selectedAsset.sentiment >= 0 ? '+' : ''}${selectedAsset.sentiment.toFixed(2)}` : '—', color: selectedAsset.sentiment != null ? sentColor(selectedAsset.sentiment) : 'var(--text-muted)' },
                { label: 'Anomaly',    value: `${(selectedAsset.anomalyScore * 100).toFixed(0)}%`, color: anomColor(selectedAsset.anomalyScore) },
              ].map(m => (
                <div key={m.label} style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-md)', padding: '12px 14px' }}>
                  <div style={{ fontFamily: 'var(--font-body)', fontSize: 10, color: 'var(--text-secondary)', marginBottom: 4 }}>{m.label}</div>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: 15, fontWeight: 700, color: m.color }}>{m.value}</div>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── ZONE 4: Bottom Row ──────────────────────────────────────────── */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
        {/* Sector Heatmap */}
        <div style={{ ...panel, padding: 20 }}>
          <p style={{ fontFamily: 'var(--font-mono)', fontSize: 10, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', margin: '0 0 14px' }}>Sector Heatmap</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
            {sectorPerformance.map(sp => {
              const hs = sectorHeatStyle(sp.return);
              return (
                <motion.div key={sp.sector}
                  whileHover={{ y: -2 }} transition={{ duration: 0.15 }}
                  style={{ background: hs.bg, border: `1px solid ${hs.border}`, borderRadius: 'var(--radius-md)', padding: '12px 10px', cursor: 'default' }}
                >
                  <div style={{ fontFamily: 'var(--font-body)', fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 5 }}>{sp.sector}</div>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: 17, fontWeight: 800, color: hs.text }}>{sp.return >= 0 ? '+' : ''}{sp.return.toFixed(1)}%</div>
                  <div style={{ fontFamily: 'var(--font-body)', fontSize: 10, color: 'var(--text-secondary)', marginTop: 2 }}>{sp.assets} assets</div>
                </motion.div>
              );
            })}
          </div>
        </div>

        {/* Top Movers */}
        <div style={{ ...panel, padding: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
            <p style={{ fontFamily: 'var(--font-mono)', fontSize: 10, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', margin: 0 }}>Top Movers</p>
            <div style={{ display: 'flex', background: 'var(--bg-elevated)', border: '1px solid var(--border-base)', borderRadius: 'var(--radius-md)', padding: 3, gap: 2 }}>
              {['Gainers', 'Losers'].map(tab => {
                const active = moversTab === tab;
                const color  = tab === 'Gainers' ? 'var(--positive)' : 'var(--negative)';
                const bg     = tab === 'Gainers' ? 'var(--positive-bg)' : 'var(--negative-bg)';
                const border = tab === 'Gainers' ? 'var(--positive-border)' : 'var(--negative-border)';
                return (
                  <motion.button key={tab} onClick={() => setMoversTab(tab)} whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }} style={{
                    fontFamily: 'var(--font-body)', fontSize: 12, fontWeight: active ? 600 : 400,
                    padding: '4px 10px', borderRadius: 'var(--radius-sm)', cursor: 'pointer',
                    background: active ? bg : 'transparent',
                    border: active ? `1px solid ${border}` : '1px solid transparent',
                    color: active ? color : 'var(--text-secondary)',
                    transition: 'all 150ms',
                    display: 'inline-flex', alignItems: 'center', gap: 4,
                  }}>
                    {tab === 'Gainers' ? <TrendingUp size={11} /> : <TrendingDown size={11} />}{tab}
                  </motion.button>
                );
              })}
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {movers.map((a, i) => {
              const color = moversTab === 'Gainers' ? 'var(--positive)' : 'var(--negative)';
              const maxPct = Math.abs(movers[0]?.changePct || 1);
              const barW   = Math.abs(a.changePct / maxPct) * 100;
              return (
                <motion.div key={a.ticker} onClick={() => setSelectedTicker(p => p === a.ticker ? null : a.ticker)}
                  whileHover={{ background: 'var(--bg-hover)' }}
                  style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', borderRadius: 'var(--radius-md)', background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', cursor: 'pointer', position: 'relative', overflow: 'hidden' }}
                >
                  <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${barW}%`, background: moversTab === 'Gainers' ? 'rgba(34,197,94,0.06)' : 'rgba(239,68,68,0.06)', borderRadius: 'var(--radius-md)', transition: 'width 0.7s ease' }} />
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--text-muted)', minWidth: 14, textAlign: 'right', position: 'relative' }}>#{i + 1}</span>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, fontWeight: 700, color: 'var(--text-primary)', minWidth: 48, position: 'relative' }}>{a.ticker}</span>
                  <span style={{ fontFamily: 'var(--font-body)', fontSize: 12, color: 'var(--text-secondary)', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', position: 'relative' }}>{a.name}</span>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: 13, fontWeight: 700, color, position: 'relative' }}>{a.changePct >= 0 ? '+' : ''}{fmt(a.changePct)}%</span>
                </motion.div>
              );
            })}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
