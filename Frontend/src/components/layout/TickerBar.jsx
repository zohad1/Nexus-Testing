import { useState, useEffect } from 'react';
import { pricesAPI } from '../../lib/api';

function fmtPrice(price) {
  if (price >= 1000) return price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (price >= 1)    return price.toFixed(2);
  return price.toFixed(4);
}

function TickerItem({ coin }) {
  const pos = (coin.price_change_24h ?? 0) >= 0;
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', marginRight: 8 }}>
      <span style={{ color: 'rgba(255,255,255,0.2)', marginRight: 24, fontSize: 14, lineHeight: 1 }}>·</span>
      <span style={{ color: 'rgba(255,255,255,0.6)', fontWeight: 700, marginRight: 8, letterSpacing: '0.02em' }}>
        {coin.symbol}
      </span>
      <span style={{ color: '#FFFFFF', fontWeight: 500, marginRight: 6 }}>
        {fmtPrice(coin.price)}
      </span>
      <span style={{ color: pos ? '#22C55E' : '#EF4444', marginRight: 24 }}>
        {pos ? '+' : ''}{(coin.price_change_24h ?? 0).toFixed(2)}%
      </span>
    </span>
  );
}

export default function TickerBar() {
  const [tickers, setTickers] = useState([]);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await pricesAPI.getLatest();
        setTickers(res.data || []);
      } catch {
        // Keep empty — ticker bar shows nothing if API unavailable
      }
    };
    load();
    const interval = setInterval(load, 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  if (!tickers.length) return (
    <div style={{
      height: 32,
      background: '#0A0A0A',
      borderBottom: '1px solid rgba(255,255,255,0.08)',
      gridColumn: '1 / -1',
    }} />
  );

  return (
    <div style={{
      height: 32,
      background: '#0A0A0A',
      borderBottom: '1px solid rgba(255,255,255,0.08)',
      display: 'flex',
      alignItems: 'center',
      overflow: 'hidden',
      position: 'relative',
      gridColumn: '1 / -1',
    }}>
      {/* Fixed left label */}
      <div style={{
        flexShrink: 0,
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        padding: '0 16px',
        borderRight: '1px solid rgba(255,255,255,0.1)',
        background: '#0A0A0A',
        position: 'relative',
        zIndex: 2,
        whiteSpace: 'nowrap',
      }}>
        <span style={{
          fontFamily: "'JetBrains Mono', monospace",
          fontSize: 11,
          color: 'rgba(255,255,255,0.5)',
          letterSpacing: '0.08em',
        }}>
          • GLOBAL · 24H
        </span>
      </div>

      {/* Scrolling track */}
      <div style={{ flex: 1, overflow: 'hidden', height: '100%', display: 'flex', alignItems: 'center' }}>
        <div className="ticker-inner" style={{
          fontFamily: "'JetBrains Mono', monospace",
          fontSize: 12,
          display: 'flex',
          width: 'max-content',
          alignItems: 'center',
          whiteSpace: 'nowrap',
        }}>
          {tickers.map(c => <TickerItem key={`a-${c.symbol}`} coin={c} />)}
          {tickers.map(c => <TickerItem key={`b-${c.symbol}`} coin={c} />)}
        </div>
      </div>
    </div>
  );
}
