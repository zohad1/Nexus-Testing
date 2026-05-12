import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import NumberFlow from '@number-flow/react';
import LightweightChart from '../components/charts/LightweightChart';
import {
  Briefcase, TrendingUp, TrendingDown, Activity, AlertTriangle,
  Bell, Search, Filter, Info, RefreshCw, Download, Minus, Zap,
} from 'lucide-react';
import { pricesAPI, anomalyAPI, exchangeAPI } from '../lib/api';
import { pageVariants, staggerContainer, staggerItem } from '../lib/animations';
import useCurrencyStore from '../store/useCurrencyStore';

/* ── Color helpers ──────────────────────────────────────────────────────── */
function lerp(a, b, t) { return a + (b - a) * t; }
function lerpRgb(c1, c2, t) {
  const parse = h => [parseInt(h.slice(1,3),16), parseInt(h.slice(3,5),16), parseInt(h.slice(5,7),16)];
  const [r1,g1,b1] = parse(c1);
  const [r2,g2,b2] = parse(c2);
  return `rgb(${Math.round(lerp(r1,r2,t))},${Math.round(lerp(g1,g2,t))},${Math.round(lerp(b1,b2,t))})`;
}
function getCorrColor(v) {
  if (v >= 0.6)  return lerpRgb('#D1D5DB', '#0A0A0A',  (v - 0.6) / 0.4);
  if (v >= 0.2)  return lerpRgb('#E9ECEF', '#D1D5DB',  (v - 0.2) / 0.4);
  if (v >= -0.2) return '#F1F3F5';
  if (v >= -0.6) return lerpRgb('#FEE2E2', '#FECACA',  (-v - 0.2) / 0.4);
  return lerpRgb('#FECACA', '#FCA5A5', (-v - 0.6) / 0.4);
}

const SEV_COLOR = { critical: 'var(--negative)', high: 'var(--warning)', medium: 'var(--accent)', low: 'var(--positive)' };
const getSevColor = s => SEV_COLOR[s] || 'var(--text-secondary)';
const fmtVol = v => (v / 1_000_000).toFixed(1) + 'M';

const panel = {
  background: 'var(--bg-surface)',
  border: '1px solid var(--border-subtle)',
  borderRadius: 'var(--radius-lg)',
};

/* ── PageHeader ─────────────────────────────────────────────────────────── */
function PageHeader({ prices }) {
  const [userName, setUserName] = useState('');

  useEffect(() => {
    const load = async () => {
      try {
        const token = sessionStorage.getItem('nexus_token');
        if (!token) return;

        // Quick load from cached user object
        const cached = sessionStorage.getItem('nexus_user');
        if (cached) {
          try {
            const u = JSON.parse(cached);
            if (u?.full_name) setUserName(u.full_name);
          } catch {}
        }

        // Fresh from API
        const res = await fetch('http://localhost:8000/users/me', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = await res.json();
          const name = data.full_name || data.email?.split('@')[0] || '';
          if (name) {
            setUserName(name);
            // Keep cached user in sync
            const existing = sessionStorage.getItem('nexus_user');
            if (existing) {
              try {
                const u = JSON.parse(existing);
                sessionStorage.setItem('nexus_user', JSON.stringify({ ...u, full_name: name }));
              } catch {}
            }
          }
        }
      } catch {}
    };
    load();
  }, []);

  const handleExport = async () => {
    try {
      const token     = sessionStorage.getItem('nexus_token');
      const timestamp = new Date().toISOString().split('T')[0];
      const filename  = `nexus-portfolio-${timestamp}.csv`;
      let csvContent  = '';

      const priceRes = await fetch('http://localhost:8000/prices/latest', {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (priceRes.ok) {
        const priceData = await priceRes.json();
        const rows = (Array.isArray(priceData) ? priceData : []);
        const headers = ['Symbol', 'Name', 'Price (USD)', 'Change 24H %', 'Volume 24H', 'Market Cap'];
        csvContent = [
          `# NEXUS Market Data Export`,
          `# Generated: ${new Date().toLocaleString()}`,
          `# User: ${userName || 'Unknown'}`,
          '',
          headers.join(','),
          ...rows.map(p => [
            p.symbol       || '',
            `"${p.name || ''}"`,
            p.price        || 0,
            p.price_change_24h || 0,
            p.volume_24h   || 0,
            p.market_cap   || 0,
          ].join(',')),
        ].join('\n');
      } else {
        csvContent = '# NEXUS Export\n# No data available\n';
      }

      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url  = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href     = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Export failed:', err);
    }
  };

  return (
    <div className="dash-header">
      <div>
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 22, fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
          Portfolio Overview
        </h1>
        <p style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-secondary)', margin: '3px 0 0' }}>
          {userName ? `${userName} · Institutional Crypto Portfolio` : 'Institutional Crypto Portfolio'}
        </p>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <motion.button
          onClick={handleExport}
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.97 }}
          style={{ background: 'none', border: '1px solid var(--border-base)', borderRadius: 'var(--radius-md)', padding: '6px 12px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 5, fontFamily: 'var(--font-body)', fontSize: 12, color: 'var(--text-secondary)' }}
        >
          <Download size={12} /> Export
        </motion.button>
      </div>
    </div>
  );
}

/* ── KPI Strip ──────────────────────────────────────────────────────────── */
function KPIStrip({ prices, alerts, balances, loading }) {
  const { fmt: fmtCurrency } = useCurrencyStore();
  const totalValue  = balances?.total_usdt ?? 0;
  const activeCount = alerts.filter(a => !a.acknowledged).length;
  const todayAlerts = alerts.filter(a => {
    const today = new Date().toDateString();
    return new Date(a.created_at).toDateString() === today;
  }).length;

  const kpis = [
    {
      label: 'Portfolio Value',
      icon: Briefcase,
      value: totalValue > 0 ? fmtCurrency(totalValue) : 'Connect Binance',
      valueColor: 'var(--text-primary)',
      sub: balances ? 'Binance Testnet balance' : 'Go to Settings to connect',
      subColor: 'var(--text-secondary)',
      subIcon: Briefcase,
    },
    {
      label: 'Coins Tracked',
      icon: Activity,
      value: String(prices.length),
      valueColor: 'var(--text-primary)',
      sub: 'Live from CoinGecko',
      subColor: 'var(--positive)',
      subIcon: TrendingUp,
    },
    {
      label: 'Active Alerts',
      icon: Bell,
      value: String(activeCount),
      valueColor: activeCount > 0 ? 'var(--negative)' : 'var(--positive)',
      sub: `${alerts.filter(a => a.severity === 'critical').length} critical · ${alerts.filter(a => a.severity === 'high').length} high`,
      subColor: 'var(--negative)',
      subIcon: Zap,
    },
    {
      label: 'AI Signals Today',
      icon: Zap,
      value: String(todayAlerts),
      valueColor: 'var(--text-primary)',
      sub: 'Anomalies detected today',
      subColor: 'var(--warning)',
      subIcon: AlertTriangle,
    },
  ];

  return (
    <div className="dash-kpi-strip">
      {kpis.map((k, i) => {
        const Icon    = k.icon;
        const SubIcon = k.subIcon;
        return (
          <motion.div
            key={k.label}
            className={`dash-kpi-card dash-kpi-card-${i}`}
            style={{ ...panel, padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: 10, flex: '1 1 0', minWidth: 0 }}
            whileHover={{ y: -2, boxShadow: '0 6px 24px rgba(0,0,0,0.08)' }}
            transition={{ type: 'spring', stiffness: 400, damping: 30 }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{
                width: 32, height: 32, borderRadius: 'var(--radius-md)',
                background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
              }}>
                <Icon size={15} style={{ color: 'var(--text-secondary)' }} />
              </div>
            </div>
            <div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: 9, color: 'var(--text-muted)', letterSpacing: '0.09em', textTransform: 'uppercase', marginBottom: 6 }}>
                {k.label}
              </div>
              {loading ? (
                <div style={{ height: 24, width: 80, background: 'var(--bg-elevated)', borderRadius: 4 }} />
              ) : (
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: 20, fontWeight: 700, color: k.valueColor, lineHeight: 1.1 }}>
                  {k.value}
                </div>
              )}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <SubIcon size={11} style={{ color: k.subColor, flexShrink: 0 }} />
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: k.subColor, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {k.sub}
              </span>
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}

/* ── WatchlistPanel ─────────────────────────────────────────────────────── */
function WatchlistPanel({ prices, loading }) {
  const { fmt: fmtCurrency, fmtK } = useCurrencyStore();
  const [search, setSearch] = useState('');
  const filtered = prices
    .filter(a => (a.symbol ?? '').toLowerCase().includes(search.toLowerCase()) || (a.name ?? '').toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => (b.market_cap ?? 0) - (a.market_cap ?? 0));

  return (
    <div style={{ ...panel, display: 'flex', flexDirection: 'column', overflow: 'hidden', flex: 2 }}>
      <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border-subtle)', display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
        <span style={{ fontFamily: 'var(--font-display)', fontSize: 13, fontWeight: 700, color: 'var(--text-primary)', flex: 1 }}>Market Watch</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'var(--bg-elevated)', border: '1px solid var(--border-base)', borderRadius: 'var(--radius-md)', padding: '5px 10px' }}>
          <Search size={11} style={{ color: 'var(--text-muted)' }} />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search…"
            style={{ border: 'none', background: 'none', outline: 'none', fontFamily: 'var(--font-body)', fontSize: 12, color: 'var(--text-primary)', width: 100 }} />
        </div>
      </div>
      <div style={{ overflowY: 'auto', flex: 1 }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
              {['Asset', 'Price', '24h', 'Volume', 'Mkt Cap'].map(col => (
                <th key={col} style={{ padding: '8px 14px', fontFamily: 'var(--font-mono)', fontSize: 9, color: 'var(--text-muted)', fontWeight: 500, textAlign: col === 'Asset' ? 'left' : 'right', letterSpacing: '0.07em', textTransform: 'uppercase' }}>{col}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: 8 }).map((_, i) => (
                <tr key={i} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                  {[140, 80, 60, 80, 90].map((w, j) => (
                    <td key={j} style={{ padding: '10px 14px', textAlign: j === 0 ? 'left' : 'right' }}>
                      <div style={{ height: 14, width: w, background: 'var(--bg-elevated)', borderRadius: 4 }} />
                    </td>
                  ))}
                </tr>
              ))
            ) : filtered.length === 0 ? (
              <tr><td colSpan={5} style={{ padding: '32px 14px', textAlign: 'center', color: 'var(--text-secondary)', fontFamily: 'var(--font-body)', fontSize: 13 }}>
                No price data. Make sure backend is running and scheduler has fetched prices.
              </td></tr>
            ) : (
              <AnimatePresence>
                {filtered.map(a => {
                  const pos = (a.price_change_24h ?? 0) >= 0;
                  return (
                    <motion.tr key={a.symbol} variants={staggerItem} initial="initial" animate="animate"
                      whileHover={{ background: 'var(--bg-hover)' }}
                      style={{ borderBottom: '1px solid var(--border-subtle)', cursor: 'pointer', transition: 'background 120ms' }}>
                      <td style={{ padding: '10px 14px' }}>
                        <div style={{ fontFamily: 'var(--font-mono)', fontSize: 12, fontWeight: 700, color: 'var(--text-primary)' }}>{a.symbol}</div>
                        <div style={{ fontFamily: 'var(--font-body)', fontSize: 11, color: 'var(--text-secondary)' }}>{a.name}</div>
                      </td>
                      <td style={{ padding: '10px 14px', textAlign: 'right', fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text-primary)', fontWeight: 600 }}>
                        {a.price == null ? '—' : fmtCurrency(a.price)}
                      </td>
                      <td style={{ padding: '10px 14px', textAlign: 'right', fontFamily: 'var(--font-mono)', fontSize: 12, fontWeight: 600, color: pos ? 'var(--positive)' : 'var(--negative)' }}>
                        {pos ? '+' : ''}{(a.price_change_24h ?? 0).toFixed(2)}%
                      </td>
                      <td style={{ padding: '10px 14px', textAlign: 'right', fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text-secondary)' }}>
                        {a.volume_24h == null ? '—' : fmtK(a.volume_24h)}
                      </td>
                      <td style={{ padding: '10px 14px', textAlign: 'right', fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text-secondary)' }}>
                        {a.market_cap == null ? '—' : fmtK(a.market_cap)}
                      </td>
                    </motion.tr>
                  );
                })}
              </AnimatePresence>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ── CorrelationHeatmap ─────────────────────────────────────────────────── */
function CorrelationHeatmap({ prices }) {
  const tickers = prices.slice(0, 6).map(a => a.symbol);
  const matrix  = [];
  return (
    <div style={{ ...panel, padding: '18px 20px', flex: 1, minWidth: 240 }}>
      <div style={{ fontFamily: 'var(--font-display)', fontSize: 13, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 14 }}>Correlation Matrix</div>
      <div style={{ overflowX: 'auto' }}>
        <table style={{ borderCollapse: 'collapse', fontSize: 10, fontFamily: 'var(--font-mono)' }}>
          <thead>
            <tr>
              <th style={{ width: 36 }} />
              {tickers.map(t => <th key={t} style={{ padding: '3px 4px', color: 'var(--text-muted)', fontWeight: 500, textAlign: 'center' }}>{t}</th>)}
            </tr>
          </thead>
          <tbody>
            {matrix.map((row, ri) => (
              <tr key={tickers[ri]}>
                <td style={{ padding: '3px 6px 3px 0', color: 'var(--text-muted)', fontWeight: 500 }}>{tickers[ri]}</td>
                {row.map((v, ci) => (
                  <td key={ci} title={v.toFixed(2)} style={{
                    width: 32, height: 22, textAlign: 'center',
                    background: getCorrColor(v),
                    borderRadius: 'var(--radius-sm)', padding: '1px 2px',
                    color: Math.abs(v) > 0.5 ? '#fff' : 'var(--text-secondary)',
                    fontWeight: ri === ci ? 700 : 400,
                  }}>
                    {v.toFixed(2)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ── PortfolioChart ─────────────────────────────────────────────────────── */
function PortfolioChart() {
  const chartData = [];

  return (
    <div style={{ ...panel, padding: '18px 20px 14px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
        <div style={{ fontFamily: 'var(--font-display)', fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>Portfolio Value (90D)</div>
        <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-muted)' }}>AUM in USD</span>
      </div>
      <div style={{ height: 200 }}>
        <LightweightChart
          type="area"
          data={chartData}
          height={200}
          options={{
            rightPriceScale: { visible: true, borderVisible: false },
            timeScale: { borderVisible: false, timeVisible: true },
            grid: {
              vertLines: { visible: false },
              horzLines: { color: 'rgba(0,0,0,0.06)', style: 1 },
            },
          }}
          seriesOptions={{
            lineColor: 'var(--accent)',
            topColor: 'rgba(10,10,10,0.08)',
            bottomColor: 'rgba(10,10,10,0.0)',
            lineWidth: 2,
            priceLineVisible: false,
          }}
        />
      </div>
      <div style={{ borderTop: '1px solid var(--border-subtle)', marginTop: 12, paddingTop: 14, display: 'flex', gap: 28, flexWrap: 'wrap' }}>
        {[
          { label: '90D Return',   value: '+18.4%', color: 'var(--positive)' },
          { label: 'vs BTC',       value: '+4.2%',  color: 'var(--positive)' },
          { label: 'Max Drawdown', value: '-12.3%', color: 'var(--negative)' },
          { label: 'Volatility',   value: '42.7%',  color: 'var(--warning)'  },
        ].map(({ label, value, color }) => (
          <div key={label}>
            <div style={{ fontFamily: 'var(--font-body)', fontSize: 11, color: 'var(--text-secondary)', marginBottom: 2 }}>{label}</div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 15, fontWeight: 700, color }}>{value}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── SectorPerformancePanel ─────────────────────────────────────────────── */
function SectorPerformancePanel({ prices }) {
  const sectors = [
    { sector: 'Layer 1',    coins: ['BTC','ETH','SOL','ADA','AVAX'] },
    { sector: 'DeFi',       coins: ['LINK','XRP'] },
    { sector: 'Exchange',   coins: ['BNB'] },
    { sector: 'Meme',       coins: ['DOGE'] },
  ].map(s => {
    const sectorCoins = prices.filter(p => s.coins.includes(p.symbol));
    const avgChange   = sectorCoins.length
      ? sectorCoins.reduce((acc, c) => acc + (c.price_change_24h ?? 0), 0) / sectorCoins.length
      : 0;
    const weight = sectorCoins.length ? Math.round((sectorCoins.length / prices.length) * 100) : 0;
    return { sector: s.sector, return: parseFloat(avgChange.toFixed(1)), weight };
  });

  const [ready, setReady] = useState(false);
  useEffect(() => { const t = setTimeout(() => setReady(true), 300); return () => clearTimeout(t); }, []);

  return (
    <div style={{ ...panel, padding: '20px 24px' }}>
      <div style={{ fontFamily: 'var(--font-display)', fontSize: 14, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 20 }}>
        Sector Allocation &amp; Performance
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {sectors.map((s, i) => {
          const color = s.return >= 0 ? 'var(--positive)' : 'var(--negative)';
          const fill  = s.return >= 0 ? 'rgba(34,197,94,0.5)' : 'rgba(239,68,68,0.5)';
          return (
            <div key={s.sector} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span style={{ fontFamily: 'var(--font-body)', fontSize: 13, color: 'var(--text-secondary)', width: 110, flexShrink: 0 }}>{s.sector}</span>
              <div style={{ flex: 1, height: 6, background: 'var(--bg-elevated)', borderRadius: 3, overflow: 'hidden' }}>
                <div style={{ height: '100%', borderRadius: 3, width: ready ? s.weight + '%' : '0%', background: fill, transition: 'width 700ms ease-out ' + (i * 80) + 'ms' }} />
              </div>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text-secondary)', width: 36, textAlign: 'right', flexShrink: 0 }}>{s.weight}%</span>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: 13, fontWeight: 700, width: 52, textAlign: 'right', flexShrink: 0, color }}>{s.return >= 0 ? '+' : ''}{s.return}%</span>
            </div>
          );
        })}
      </div>
      <div style={{ fontFamily: 'var(--font-body)', fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5, marginTop: 16, paddingTop: 16, borderTop: '1px solid var(--border-subtle)' }}>
        24h sector performance based on live price data from backend.
      </div>
    </div>
  );
}

/* ── RecentAlertsPanel ──────────────────────────────────────────────────── */
function RecentAlertsPanel({ alerts, loading }) {
  const active   = alerts.filter(a => !a.acknowledged).length;
  const critical = alerts.filter(a => a.severity === 'critical').length;

  return (
    <div style={{ ...panel, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
      <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexShrink: 0 }}>
        <span style={{ fontFamily: 'var(--font-display)', fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>Recent Alerts</span>
        <motion.button whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }} style={{ background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'var(--font-body)', fontSize: 12, color: 'var(--accent)', padding: 0 }}>
          View all →
        </motion.button>
      </div>
      <motion.div variants={staggerContainer} initial="initial" animate="animate" style={{ flex: 1 }}>
        {loading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <div key={i} style={{ padding: '12px 20px', borderBottom: '1px solid var(--border-subtle)', display: 'flex', gap: 12 }}>
              <div style={{ width: 2, height: 42, background: 'var(--bg-elevated)', borderRadius: 2 }} />
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ height: 12, width: 120, background: 'var(--bg-elevated)', borderRadius: 4 }} />
                <div style={{ height: 10, width: 200, background: 'var(--bg-elevated)', borderRadius: 4 }} />
              </div>
            </div>
          ))
        ) : alerts.length === 0 ? (
          <div style={{ padding: '32px 20px', textAlign: 'center', fontFamily: 'var(--font-body)', fontSize: 13, color: 'var(--text-secondary)' }}>
            No active anomalies detected. AI models run every 15 minutes.
          </div>
        ) : (
          alerts.slice(0, 5).map(alert => {
            const color = getSevColor(alert.severity);
            const ticker = alert.coin ?? alert.symbol ?? '—';
            const timeStr = alert.created_at
              ? (() => { const s = Math.floor((Date.now() - new Date(alert.created_at)) / 1000); return s < 3600 ? `${Math.floor(s/60)}m ago` : `${Math.floor(s/3600)}h ago`; })()
              : '';
            return (
              <motion.div key={alert.id} variants={staggerItem}
                style={{ padding: '12px 20px', borderBottom: '1px solid var(--border-subtle)', display: 'flex', alignItems: 'flex-start', gap: 12, cursor: 'pointer' }}
                whileHover={{ background: 'var(--bg-hover)' }}>
                <div style={{ width: 2, alignSelf: 'stretch', borderRadius: 2, backgroundColor: color, flexShrink: 0, minHeight: 42 }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, fontWeight: 700, color: 'var(--text-primary)', background: 'var(--bg-elevated)', border: '1px solid var(--border-base)', padding: '2px 7px', borderRadius: 'var(--radius-sm)', flexShrink: 0 }}>{ticker}</span>
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color, letterSpacing: '0.06em' }}>{alert.alert_type ?? 'ANOMALY'}</span>
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: 9, color, padding: '1px 6px', borderRadius: 'var(--radius-sm)', textTransform: 'uppercase', background: alert.severity === 'critical' ? 'var(--negative-bg)' : alert.severity === 'high' ? 'var(--warning-bg)' : 'var(--accent-dim)', border: '1px solid ' + color + '30' }}>{alert.severity}</span>
                  </div>
                  <div style={{ fontFamily: 'var(--font-body)', fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.4, marginTop: 4 }}>{alert.description}</div>
                </div>
                <span style={{ fontFamily: 'var(--font-body)', fontSize: 10, color: 'var(--text-secondary)', flexShrink: 0, paddingTop: 2 }}>{timeStr}</span>
              </motion.div>
            );
          })
        )}
      </motion.div>
      <div style={{ padding: '12px 20px', background: 'rgba(0,0,0,0.02)', borderTop: '1px solid var(--border-subtle)', display: 'flex', gap: 16, flexShrink: 0, flexWrap: 'wrap' }}>
        {[
          { color: 'var(--negative)', text: `${active} Active` },
          { color: 'var(--warning)',  text: `${critical} Critical` },
        ].map(({ color, text }) => (
          <div key={text} style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <div style={{ width: 5, height: 5, borderRadius: '50%', background: color, flexShrink: 0 }} />
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color }}>{text}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── PortfolioManagerDashboard ──────────────────────────────────────────── */
export default function PortfolioManagerDashboard() {
  const { fmt: fmtCurrency, fmtK } = useCurrencyStore();
  const [prices,   setPrices]   = useState([]);
  const [alerts,   setAlerts]   = useState([]);
  const [balances, setBalances] = useState(null);
  const [loading,  setLoading]  = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const [priceRes, alertRes] = await Promise.all([
          pricesAPI.getLatest(),
          anomalyAPI.getAlerts(),
        ]);
        setPrices(priceRes.data || []);
        setAlerts(alertRes.data?.alerts ?? alertRes.data ?? []);
        try {
          const balRes = await exchangeAPI.getBalances();
          setBalances(balRes.data);
        } catch { /* Not connected — skip */ }
      } catch (err) {
        console.error('Dashboard load error:', err);
      } finally {
        setLoading(false);
      }
    };
    load();
    const interval = setInterval(load, 15 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  return (
    <motion.div
      className="dash-root"
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
    >
      <PageHeader prices={prices} />
      <div className="dash-zone dash-zone-1">
        <KPIStrip prices={prices} alerts={alerts} balances={balances} loading={loading} />
      </div>
      <div className="dash-zone dash-zone-2 dash-watchlist-row-container">
        <WatchlistPanel prices={prices} loading={loading} />
        <CorrelationHeatmap prices={prices} />
      </div>
      <div className="dash-zone dash-zone-3"><PortfolioChart /></div>
      <div className="dash-zone dash-zone-4 dash-bottom-row">
        <SectorPerformancePanel prices={prices} />
        <RecentAlertsPanel alerts={alerts} loading={loading} />
      </div>
    </motion.div>
  );
}
