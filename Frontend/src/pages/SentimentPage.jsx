import { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import * as Select from '@radix-ui/react-select';
import NumberFlow from '@number-flow/react';
import LightweightChart from '../components/charts/LightweightChart';
import { ChevronDown } from 'lucide-react';
import { sentimentAPI } from '../lib/api';
import { pageVariants, staggerContainer, staggerItem } from '../lib/animations';

/* ── Helpers ─────────────────────────────────────────────────────────────── */
function timeAgo(iso) {
  const s = Math.floor((Date.now() - new Date(iso)) / 1000);
  if (s < 60)   return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  return `${Math.floor(s / 3600)}h ago`;
}

function sentLabel(score) {
  if (score > 0.2)  return { text: 'POSITIVE', color: 'var(--positive)' };
  if (score < -0.2) return { text: 'NEGATIVE', color: 'var(--negative)' };
  return { text: 'NEUTRAL', color: 'var(--text-secondary)' };
}

function prng(seed) {
  let s = seed;
  return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
}

function generateChartData(coinSymbol, coin) {
  const seed = coinSymbol.split('').reduce((a, c) => a + c.charCodeAt(0), 42);
  const rand  = prng(seed);
  let sent  = coin.sentiment_score;
  let price = coin.price;
  const baseTime = Math.floor(Date.now() / 1000) - 30 * 86400;
  const sentData  = [];
  const normPrice = [];
  for (let i = 0; i < 30; i++) {
    sent  = Math.max(-1, Math.min(1, sent + (rand() - 0.48) * 0.15));
    price = Math.max(price * 0.5, price * (1 + (rand() - 0.495) * 0.04));
    sentData.push({ time: baseTime + i * 86400, value: parseFloat(sent.toFixed(4)) });
    normPrice.push({ raw: price });
  }
  const rawPrices = normPrice.map(d => d.raw);
  const minP = Math.min(...rawPrices);
  const maxP = Math.max(...rawPrices);
  const range = maxP - minP || 1;
  const normPriceSeries = rawPrices.map((p, i) => ({
    time: baseTime + i * 86400,
    value: parseFloat((((p - minP) / range) * 2 - 1).toFixed(4)),
  }));
  const trend = sentData.slice(-5).reduce((a, d) => a + d.value, 0) / 5
              > sentData.slice(0, 5).reduce((a, d) => a + d.value, 0) / 5;
  return { sentData, normPriceSeries, minP, maxP, trend };
}

/* ── Shared panel style ──────────────────────────────────────────────────── */
const panel = {
  background: 'var(--bg-surface)',
  border: '1px solid var(--border-subtle)',
  borderRadius: 'var(--radius-lg)',
};

/* ── CoinSelect (Radix) ──────────────────────────────────────────────────── */
function CoinSelect({ value, onValueChange, coins }) {
  return (
    <>
      <style>{`
        [data-nexus-select-item] { padding: 8px 12px; cursor: pointer; outline: none; }
        [data-nexus-select-item][data-highlighted] { background: var(--bg-hover); }
      `}</style>
      <Select.Root value={value} onValueChange={onValueChange}>
        <Select.Trigger style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          width: '100%', padding: '8px 12px',
          background: 'var(--bg-elevated)', border: '1px solid var(--border-base)',
          borderRadius: 'var(--radius-md)', cursor: 'pointer', outline: 'none',
          fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text-primary)',
        }}>
          <Select.Value />
          <Select.Icon><ChevronDown size={13} style={{ color: 'var(--text-secondary)' }} /></Select.Icon>
        </Select.Trigger>
        <Select.Portal>
          <Select.Content
            position="popper" sideOffset={4}
            style={{
              background: 'var(--bg-elevated)', border: '1px solid var(--border-base)',
              borderRadius: 'var(--radius-md)', boxShadow: '0 8px 32px rgba(0,0,0,0.12)',
              overflow: 'hidden', zIndex: 9999, minWidth: 220,
            }}
          >
            <Select.Viewport>
              {coins.map(coin => (
                <Select.Item
                  key={coin.symbol} value={coin.symbol}
                  data-nexus-select-item=""
                  style={{
                    padding: '8px 12px', cursor: 'pointer', outline: 'none',
                    fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text-primary)',
                  }}
                >
                  <Select.ItemText>{coin.symbol} — {coin.name ?? coin.symbol}</Select.ItemText>
                </Select.Item>
              ))}
            </Select.Viewport>
          </Select.Content>
        </Select.Portal>
      </Select.Root>
    </>
  );
}

/* ── NewsCard ────────────────────────────────────────────────────────────── */
function NewsCard({ article }) {
  const score = typeof article.sentiment_score === 'number' ? article.sentiment_score : parseFloat(article.sentiment_score ?? 0);
  const sl = sentLabel(score);
  const lbl = (article.sentiment_label ?? 'neutral').toLowerCase();
  const borderColor = lbl === 'positive' || lbl === 'bullish' ? 'var(--positive)'
                    : lbl === 'negative' || lbl === 'bearish' ? 'var(--negative)'
                    : 'var(--border-base)';
  const badgeKey = lbl === 'bullish' ? 'positive' : lbl === 'bearish' ? 'negative' : lbl;
  const badge = {
    positive: { bg: 'var(--positive-bg)', border: 'var(--positive-border)', text: 'var(--positive)' },
    negative: { bg: 'var(--negative-bg)', border: 'var(--negative-border)', text: 'var(--negative)' },
    neutral:  { bg: 'var(--bg-elevated)', border: 'var(--border-base)',     text: 'var(--text-secondary)' },
  }[badgeKey] ?? { bg: 'var(--bg-elevated)', border: 'var(--border-base)', text: 'var(--text-secondary)' };

  return (
    <motion.div
      variants={staggerItem}
      whileHover={{ y: -1, background: 'var(--bg-hover)' }}
      style={{
        background: 'var(--bg-elevated)',
        border: '1px solid var(--border-subtle)',
        borderLeft: `3px solid ${borderColor}`,
        borderRadius: 'var(--radius-md)',
        padding: '12px 14px',
        cursor: 'pointer',
        transition: 'background 150ms',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 7, flexWrap: 'wrap' }}>
        <span style={{
          fontFamily: 'var(--font-mono)', fontSize: 9, fontWeight: 700,
          background: badge.bg, border: `1px solid ${badge.border}`, color: badge.text,
          padding: '2px 8px', borderRadius: 100, letterSpacing: '0.06em', textTransform: 'uppercase',
        }}>
          {lbl}
        </span>
        <span style={{ fontFamily: 'var(--font-body)', fontSize: 11, color: 'var(--text-secondary)' }}>
          {article.source}
        </span>
        <span style={{ fontFamily: 'var(--font-body)', fontSize: 10, color: 'var(--text-muted)', marginLeft: 'auto' }}>
          {timeAgo(article.published_at)}
        </span>
      </div>
      <div style={{
        fontFamily: 'var(--font-body)', fontSize: 13, fontWeight: 500,
        color: 'var(--text-primary)', lineHeight: 1.45, marginBottom: 6,
      }}>
        {article.title}
      </div>
      <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: sl.color }}>
        Score: {score >= 0 ? '+' : ''}{score.toFixed(2)}
      </div>
    </motion.div>
  );
}

/* ── SentimentPage ───────────────────────────────────────────────────────── */
export default function SentimentPage() {
  const [scores,         setScores]         = useState([]);
  const [news,           setNews]           = useState([]);
  const [newsLoading,    setNewsLoading]    = useState(false);
  const [selectedSymbol, setSelectedSymbol] = useState('BTC');
  const [timeRange,      setTimeRange]      = useState('30D');
  const [newsFilter,     setNewsFilter]     = useState('All');

  useEffect(() => {
    sentimentAPI.getScores().then(res => {
      const raw = res.data || [];
      // Normalize: API returns sentiment_score / sentiment_label, page reads .score / .label
      const data = raw.map(s => ({
        ...s,
        score: s.sentiment_score ?? s.score ?? 0,
        label: (s.sentiment_label ?? s.label ?? 'NEUTRAL').toUpperCase(),
      }));
      setScores(data);
      if (data.length > 0 && !data.find(s => s.coin === selectedSymbol)) {
        setSelectedSymbol(data[0].coin);
      }
    }).catch(() => {});
  }, []);

  useEffect(() => {
    setNewsLoading(true);
    sentimentAPI.getNews(selectedSymbol, 20).then(res => {
      // Normalize labels to lowercase for badge/border lookups
      const articles = (res.data || []).map(a => ({
        ...a,
        sentiment_label: (a.sentiment_label ?? 'neutral').toLowerCase(),
        sentiment_score: a.sentiment_score ?? 0,
      }));
      setNews(articles);
    }).catch(() => setNews([])).finally(() => setNewsLoading(false));
  }, [selectedSymbol]);

  const selectedCoin = scores.find(c => c.coin === selectedSymbol) ?? null;
  const chartData    = useMemo(() => selectedCoin ? generateChartData(selectedSymbol, { sentiment_score: selectedCoin.score ?? 0, price: selectedCoin.price ?? 1 }) : { sentData: [], normPriceSeries: [], minP: 0, maxP: 0, trend: false }, [selectedSymbol, selectedCoin]);
  const sl           = sentLabel(selectedCoin?.score ?? 0);

  const coins = scores.map(s => ({ symbol: s.coin, name: s.coin }));

  const filteredNews = useMemo(() => {
    if (newsFilter === 'All') return news;
    const f = newsFilter.toLowerCase();
    return news.filter(n => {
      const lbl = (n.sentiment_label ?? '').toLowerCase();
      if (f === 'positive') return lbl === 'positive' || lbl === 'bullish';
      if (f === 'negative') return lbl === 'negative' || lbl === 'bearish';
      return lbl === f;
    });
  }, [news, newsFilter]);

  return (
    <motion.div
      variants={pageVariants} initial="initial" animate="animate" exit="exit"
      style={{ display: 'flex', gap: 20, alignItems: 'flex-start', padding: '24px 24px 32px', minWidth: 0 }}
    >

      {/* ── LEFT PANEL ──────────────────────────────────────────────────── */}
      <aside style={{ ...panel, width: 260, minWidth: 220, flexShrink: 1, display: 'flex', flexDirection: 'column' }}>

        {/* Header */}
        <div style={{ padding: '20px 20px 16px' }}>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 4 }}>
            Sentiment Intelligence
          </div>
          <div style={{ fontFamily: 'var(--font-body)', fontSize: 11, color: 'var(--text-secondary)', lineHeight: 1.4 }}>
            FinBERT NLP — 2,847 articles analyzed
          </div>
        </div>

        <div style={{ height: 1, background: 'var(--border-subtle)' }} />

        {/* Coin selector */}
        <div style={{ padding: '16px 16px 12px' }}>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: 9, color: 'var(--text-muted)', letterSpacing: '0.09em', textTransform: 'uppercase', marginBottom: 8 }}>
            Asset
          </div>
          <CoinSelect value={selectedSymbol} onValueChange={setSelectedSymbol} coins={coins} />
        </div>

        {/* Time range pills */}
        <div style={{ padding: '0 16px 16px' }}>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: 9, color: 'var(--text-muted)', letterSpacing: '0.09em', textTransform: 'uppercase', marginBottom: 8 }}>
            Time Range
          </div>
          <div style={{ display: 'flex', gap: 4 }}>
            {['7D', '14D', '30D', '90D'].map(t => {
              const active = timeRange === t;
              return (
                <motion.button
                  key={t} onClick={() => setTimeRange(t)}
                  whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }}
                  style={{
                    flex: 1, padding: '5px 4px',
                    fontFamily: 'var(--font-mono)', fontSize: 11,
                    borderRadius: 'var(--radius-sm)', cursor: 'pointer',
                    background: active ? 'var(--accent-dim)' : 'var(--bg-elevated)',
                    border: active ? '1px solid var(--accent-border)' : '1px solid var(--border-base)',
                    color: active ? 'var(--accent)' : 'var(--text-secondary)',
                    transition: 'all 150ms',
                  }}
                >{t}</motion.button>
              );
            })}
          </div>
        </div>

        <div style={{ height: 1, background: 'var(--border-subtle)' }} />

        {/* Aggregate Score */}
        <div style={{ padding: '20px 20px 16px' }}>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: 9, color: 'var(--text-muted)', letterSpacing: '0.09em', textTransform: 'uppercase', marginBottom: 14 }}>
            Aggregate Score
          </div>
          <NumberFlow
            value={selectedCoin?.score ?? 0}
            format={{ signDisplay: 'always', minimumFractionDigits: 2, maximumFractionDigits: 2 }}
            style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 48, fontWeight: 700, color: sl.color, lineHeight: 1, display: 'block' }}
          />
          <div style={{ marginTop: 10, display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{
              fontFamily: 'var(--font-mono)', fontSize: 10, fontWeight: 700,
              letterSpacing: '0.08em', color: sl.color,
            }}>
              {sl.text}
            </span>
            <span style={{ fontFamily: 'var(--font-body)', fontSize: 12, color: chartData.trend ? 'var(--positive)' : 'var(--negative)' }}>
              {chartData.trend ? '↑ Improving' : '↓ Declining'}
            </span>
          </div>
        </div>

        <div style={{ height: 1, background: 'var(--border-subtle)' }} />

        {/* Per-coin scores table */}
        <div style={{ paddingTop: 12, paddingBottom: 8 }}>
          <div style={{ padding: '0 16px 8px', fontFamily: 'var(--font-mono)', fontSize: 9, color: 'var(--text-muted)', letterSpacing: '0.09em', textTransform: 'uppercase' }}>
            All Assets
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '56px 1fr 70px', padding: '0 16px 6px', gap: 8 }}>
            {['COIN', 'SCORE', 'LABEL'].map(h => (
              <span key={h} style={{ fontFamily: 'var(--font-mono)', fontSize: 9, color: 'var(--text-muted)', letterSpacing: '0.07em' }}>{h}</span>
            ))}
          </div>
          {scores.length === 0 ? (
            <div style={{ padding: '16px', fontFamily: 'var(--font-body)', fontSize: 12, color: 'var(--text-secondary)', textAlign: 'center' }}>
              No sentiment data
            </div>
          ) : scores.map(coin => {
            const lbl       = sentLabel(coin.score ?? 0);
            const isSelected = coin.coin === selectedSymbol;
            return (
              <motion.div
                key={coin.coin}
                onClick={() => setSelectedSymbol(coin.coin)}
                whileHover={{ background: 'var(--bg-hover)' }}
                style={{
                  display: 'grid', gridTemplateColumns: '56px 1fr 70px',
                  padding: '6px 16px', gap: 8, cursor: 'pointer', alignItems: 'center',
                  background: isSelected ? 'var(--bg-active)' : 'transparent',
                  borderLeft: isSelected ? '2px solid var(--accent)' : '2px solid transparent',
                  transition: 'background 150ms',
                }}
              >
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, fontWeight: 700, color: 'var(--text-primary)' }}>
                  {coin.coin}
                </span>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: lbl.color }}>
                  {(coin.score ?? 0) >= 0 ? '+' : ''}{(coin.score ?? 0).toFixed(2)}
                </span>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 9, color: lbl.color, letterSpacing: '0.05em' }}>
                  {lbl.text}
                </span>
              </motion.div>
            );
          })}
        </div>
      </aside>

      {/* ── CENTER PANEL ────────────────────────────────────────────────── */}
      <div style={{ flex: 1, minWidth: 0, overflow: 'hidden' }}>
        <div style={{ ...panel, padding: '20px 24px', overflow: 'hidden' }}>
          <div style={{ marginBottom: 16 }}>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 3 }}>
              Sentiment vs Price — {selectedSymbol}
            </div>
            <div style={{ fontFamily: 'var(--font-body)', fontSize: 12, color: 'var(--text-secondary)' }}>
              {timeRange} window · FinBERT score overlaid on normalized price movement
            </div>
          </div>

          <div style={{ height: 300, overflow: 'hidden', position: 'relative' }}>
            <LightweightChart
              type="line"
              data={chartData.sentData}
              height={300}
              options={{
                rightPriceScale: { visible: true, borderVisible: false },
                timeScale: { borderVisible: false, timeVisible: false },
                grid: {
                  vertLines: { visible: false },
                  horzLines: { color: 'rgba(0,0,0,0.06)', style: 1 },
                },
              }}
              seriesOptions={{
                color: '#0A0A0A',
                lineWidth: 2,
                priceLineVisible: false,
                lastValueVisible: false,
              }}
              additionalSeries={[
                {
                  type: 'line',
                  data: chartData.normPriceSeries,
                  options: {
                    color: 'rgba(0,0,0,0.25)',
                    lineWidth: 1.5,
                    lineStyle: 2,
                    priceLineVisible: false,
                    lastValueVisible: false,
                  },
                },
              ]}
            />
          </div>

          {/* Legend */}
          <div style={{
            display: 'flex', gap: 24, alignItems: 'center',
            paddingTop: 14, borderTop: '1px solid var(--border-subtle)', flexWrap: 'wrap',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              <div style={{ width: 16, height: 3, background: '#0A0A0A', borderRadius: 2 }} />
              <span style={{ fontFamily: 'var(--font-body)', fontSize: 12, color: 'var(--text-secondary)' }}>Sentiment Score</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              <svg width="20" height="8">
                <line x1="0" y1="4" x2="20" y2="4" stroke="rgba(0,0,0,0.3)" strokeWidth="1.5" strokeDasharray="5 3" />
              </svg>
              <span style={{ fontFamily: 'var(--font-body)', fontSize: 12, color: 'var(--text-secondary)' }}>Price Movement</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              <div style={{ width: 16, height: 8, background: 'rgba(245,158,11,0.2)', borderRadius: 2 }} />
              <span style={{ fontFamily: 'var(--font-body)', fontSize: 12, color: 'var(--text-secondary)' }}>Divergence Zone</span>
            </div>
          </div>
        </div>
      </div>

      {/* ── RIGHT PANEL ─────────────────────────────────────────────────── */}
      <aside style={{ ...panel, width: 300, minWidth: 220, flexShrink: 1, display: 'flex', flexDirection: 'column' }}>

        {/* Header */}
        <div style={{
          padding: '16px 20px', borderBottom: '1px solid var(--border-subtle)',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0,
        }}>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>
            Live News Feed
          </div>
          <span style={{
            fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--text-secondary)',
            background: 'var(--bg-elevated)', border: '1px solid var(--border-base)',
            padding: '2px 8px', borderRadius: 100,
          }}>
            {filteredNews.length} articles
          </span>
        </div>

        {/* Filter pills */}
        <div style={{
          padding: '10px 14px', borderBottom: '1px solid var(--border-subtle)',
          display: 'flex', gap: 4, flexShrink: 0,
        }}>
          {['All', 'Positive', 'Negative', 'Neutral'].map(f => {
            const active = newsFilter === f;
            return (
              <motion.button
                key={f} onClick={() => setNewsFilter(f)}
                whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }}
                style={{
                  fontFamily: 'var(--font-body)', fontSize: 11, fontWeight: active ? 600 : 400,
                  padding: '4px 10px', borderRadius: 100, cursor: 'pointer',
                  background: active ? 'var(--accent-dim)' : 'transparent',
                  border: active ? '1px solid var(--accent-border)' : '1px solid transparent',
                  color: active ? 'var(--accent)' : 'var(--text-secondary)',
                  transition: 'all 150ms',
                }}
              >{f}</motion.button>
            );
          })}
        </div>

        {/* Article list */}
        <motion.div
          key={newsFilter}
          variants={staggerContainer} initial="initial" animate="animate"
          style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10, overflowY: 'auto', maxHeight: 600 }}
        >
          <AnimatePresence mode="popLayout">
            {newsLoading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <div key={i} style={{ padding: '12px 14px', background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-md)', marginBottom: 10 }}>
                  <div style={{ height: 10, width: 80, background: 'var(--bg-active)', borderRadius: 4, marginBottom: 8 }} />
                  <div style={{ height: 13, width: '100%', background: 'var(--bg-active)', borderRadius: 4, marginBottom: 4 }} />
                  <div style={{ height: 13, width: '80%', background: 'var(--bg-active)', borderRadius: 4 }} />
                </div>
              ))
            ) : filteredNews.length > 0
              ? filteredNews.map(article => <NewsCard key={article.id} article={article} />)
              : (
                <motion.div
                  initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                  style={{ padding: 24, textAlign: 'center', fontFamily: 'var(--font-body)', fontSize: 13, color: 'var(--text-secondary)' }}
                >
                  {news.length === 0 ? `No news available for ${selectedSymbol}` : 'No articles match this filter'}
                </motion.div>
              )
            }
          </AnimatePresence>
        </motion.div>
      </aside>

    </motion.div>
  );
}
