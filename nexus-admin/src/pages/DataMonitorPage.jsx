import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { RefreshCw, TrendingUp, TrendingDown, Check, Search } from 'lucide-react';
import { dataAPI, anomalyAPI } from '../lib/api';
import { getToken } from '../lib/api';
import { pageVariants, staggerContainer, staggerItem } from '../lib/animations';
import Badge from '../components/ui/Badge';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import AreaChart from '../components/charts/AreaChart';
import BarChart from '../components/charts/BarChart';
import LineChart from '../components/charts/LineChart';
import DonutChart from '../components/charts/DonutChart';
import { useToast } from '../hooks/useToast';

const ADMIN_BASE = 'http://localhost:8000/admin';

/* ── Shared styles ─────────────────────────────────────────────────────── */
const panel = {
  background: '#FFFFFF',
  border: '1px solid var(--border-subtle)',
  borderRadius: 'var(--radius-lg)',
  padding: 24,
  marginBottom: 20,
};

const SKEL_CSS = `@keyframes skelShimmer{0%{background-position:200% 0}100%{background-position:-200% 0}}`;
function Skel({ w = '100%', h = 13, radius = 4 }) {
  return (
    <div style={{
      width: w, height: h, borderRadius: radius,
      background: 'linear-gradient(90deg,#F3F4F6 25%,#E9EAEC 50%,#F3F4F6 75%)',
      backgroundSize: '200% 100%', animation: 'skelShimmer 1.4s infinite',
      display: 'inline-block',
    }} />
  );
}

function PanelHeader({ title, subtitle, action }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 16 }}>
      <div>
        <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)' }}>{title}</div>
        {subtitle && <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2, fontFamily: 'var(--font-mono)' }}>{subtitle}</div>}
      </div>
      {action}
    </div>
  );
}

function MiniStat({ label, value, sub, loading }) {
  return (
    <motion.div variants={staggerItem} style={{
      background: '#FFFFFF', border: '1px solid var(--border-subtle)',
      borderRadius: 'var(--radius-lg)', padding: '16px 20px', flex: 1,
    }}>
      <div style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>{label}</div>
      {loading
        ? <Skel w="60%" h={22} radius={4} />
        : <div style={{ fontSize: 22, fontWeight: 700, color: 'var(--text-primary)', fontFamily: 'var(--font-mono)' }}>{value}</div>
      }
      {sub && !loading && <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 3 }}>{sub}</div>}
    </motion.div>
  );
}

function CoinBadge({ symbol }) {
  return (
    <span style={{ padding: '2px 7px', background: '#0A0A0A', color: '#FFFFFF', borderRadius: 4, fontSize: 11, fontFamily: 'var(--font-mono)', fontWeight: 700 }}>
      {symbol}
    </span>
  );
}

function PillGroup({ options, active, onSelect }) {
  return (
    <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
      {options.map(o => (
        <button key={o.value} onClick={() => onSelect(o.value)} style={{
          padding: '4px 10px', borderRadius: 20, fontSize: 11,
          fontFamily: 'var(--font-mono)', cursor: 'pointer',
          background: active === o.value ? '#0A0A0A' : 'var(--bg-elevated)',
          color:      active === o.value ? '#FFFFFF'  : 'var(--text-secondary)',
          border:     active === o.value ? 'none'     : '1px solid var(--border-base)',
          transition: 'all 0.12s',
        }}>{o.label}</button>
      ))}
    </div>
  );
}

function SkeletonRows({ cols, count = 6 }) {
  return Array.from({ length: count }).map((_, i) => (
    <tr key={i} style={{ borderBottom: '1px solid var(--border-subtle)', height: 48 }}>
      {Array.from({ length: cols }).map((__, j) => (
        <td key={j} style={{ padding: '0 16px' }}>
          <Skel w={j === 0 ? 100 : j === cols - 1 ? 60 : 80 + j * 10} />
        </td>
      ))}
    </tr>
  ));
}

function EmptyState({ cols, message = 'No data found.' }) {
  return (
    <tr>
      <td colSpan={cols} style={{ padding: '48px 16px', textAlign: 'center', fontSize: 13, color: 'var(--text-muted)' }}>
        {message}
      </td>
    </tr>
  );
}

function fmtPrice(p) {
  if (!p && p !== 0) return '—';
  if (p >= 1000) return `$${Number(p).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  if (p >= 1)    return `$${Number(p).toFixed(2)}`;
  return `$${Number(p).toFixed(4)}`;
}
function fmtVol(v) {
  if (!v && v !== 0) return '—';
  if (v >= 1e9) return `$${(v/1e9).toFixed(1)}B`;
  if (v >= 1e6) return `$${(v/1e6).toFixed(0)}M`;
  return `$${Number(v).toLocaleString()}`;
}
function relTime(iso) {
  if (!iso) return '—';
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1)  return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h/24)}d ago`;
}
function sevVariant(s) {
  return s === 'critical' ? 'danger' : s === 'high' ? 'warning' : s === 'medium' ? 'info' : 'default';
}
function sentVariant(s) {
  return s === 'positive' ? 'success' : s === 'negative' ? 'danger' : 'info';
}

const COINS = ['BTC','ETH','SOL','BNB','XRP','DOGE','ADA','AVAX','LINK','MATIC'];
const COIN_PILLS = [
  { label: 'All', value: '' },
  ...COINS.slice(0, 6).map(c => ({ label: c, value: c })),
];

/* ── Shared page button ─────────────────────────────────────────────────── */
function PageBtn({ children, onClick, disabled }) {
  const [hov, setHov] = useState(false);
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        padding: '6px 12px', background: hov && !disabled ? 'var(--bg-hover)' : 'none',
        border: '1px solid var(--border-base)', borderRadius: 'var(--radius-md)',
        fontSize: 12, cursor: disabled ? 'default' : 'pointer',
        color: disabled ? 'var(--text-muted)' : 'var(--text-primary)',
        opacity: disabled ? 0.5 : 1, fontFamily: 'inherit', transition: 'all 0.1s',
      }}
    >{children}</button>
  );
}

/* ══════════════════════════════════════════════════════════════════════════
   PRICES TAB
══════════════════════════════════════════════════════════════════════════ */
function PricesTab({ priceData, loading, page, setPage, coinFilter, setCoinFilter, onRefresh, chartData }) {
  const prices     = priceData.prices  ?? [];
  const total      = priceData.total   ?? 0;
  const totalPages = priceData.total_pages ?? (Math.ceil(total / 20) || 1);

  const TH = ({ children, right }) => (
    <th style={{ padding: '10px 16px', textAlign: right ? 'right' : 'left', fontSize: 10, fontWeight: 600, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.05em', whiteSpace: 'nowrap' }}>{children}</th>
  );

  return (
    <>
      <motion.div variants={staggerContainer} initial="initial" animate="animate"
        style={{ display: 'flex', gap: 16, marginBottom: 20 }}>
        <MiniStat label="Total Records"  value={loading ? null : total.toLocaleString()} sub="All-time price records"  loading={loading} />
        <MiniStat label="Symbols"        value={loading ? null : COINS.length}           sub="Tracked coins"           loading={loading} />
        <MiniStat label="Fetches Today"  value={chartData?.total_24h ?? 0}               sub="Last 24 hours"           loading={false}   />
        <MiniStat label="This Page"      value={loading ? null : prices.length}          sub={`Page ${page}`}          loading={loading} />
      </motion.div>

      <div style={{ ...panel, paddingBottom: 0 }}>
        <PanelHeader
          title="Current Prices"
          subtitle={total > 0 ? `${total.toLocaleString()} records` : 'No price data yet'}
          action={
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <PillGroup options={COIN_PILLS} active={coinFilter} onSelect={v => { setCoinFilter(v); setPage(1); }} />
              <button onClick={onRefresh} disabled={loading}
                style={{ background: 'none', border: 'none', cursor: loading ? 'not-allowed' : 'pointer', color: 'var(--text-muted)', padding: 6, borderRadius: 6 }}
                onMouseEnter={e => { if (!loading) e.currentTarget.style.color = 'var(--text-primary)'; }}
                onMouseLeave={e => { e.currentTarget.style.color = 'var(--text-muted)'; }}>
                <RefreshCw size={15} style={{ animation: loading ? 'spin 1s linear infinite' : 'none' }} />
              </button>
            </div>
          }
        />

        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: 'var(--bg-surface)', borderBottom: '1px solid var(--border-subtle)' }}>
                <TH>Symbol</TH>
                <TH right>Price</TH>
                <TH right>24H Change</TH>
                <TH right>Volume 24H</TH>
                <TH>Timestamp</TH>
              </tr>
            </thead>
            <tbody>
              {loading
                ? <SkeletonRows cols={5} count={8} />
                : prices.length === 0
                  ? <EmptyState cols={5} message="No price records in database yet. Prices fetch every 15 minutes." />
                  : prices.map((p, i) => {
                      const chg = p.price_change_24h;
                      const positive = chg > 0;
                      return (
                        <tr key={p.id} style={{ borderBottom: i < prices.length-1 ? '1px solid var(--border-subtle)' : 'none', height: 48 }}>
                          <td style={{ padding: '0 16px' }}><CoinBadge symbol={p.symbol} /></td>
                          <td style={{ padding: '0 16px', textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: 13 }}>{fmtPrice(p.price)}</td>
                          <td style={{ padding: '0 16px', textAlign: 'right' }}>
                            {chg == null ? <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>—</span> : (
                              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: positive ? 'var(--positive)' : 'var(--negative)' }}>
                                {positive ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
                                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, fontWeight: 600 }}>
                                  {positive ? '+' : ''}{Number(chg).toFixed(2)}%
                                </span>
                              </div>
                            )}
                          </td>
                          <td style={{ padding: '0 16px', textAlign: 'right', fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text-muted)' }}>{fmtVol(p.volume_24h)}</td>
                          <td style={{ padding: '0 16px', fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>{relTime(p.timestamp)}</td>
                        </tr>
                      );
                    })
              }
            </tbody>
          </table>
        </div>

        {!loading && total > 20 && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 0 18px', borderTop: '1px solid var(--border-subtle)', marginTop: 8 }}>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text-muted)' }}>
              Page {page} of {totalPages} — {total.toLocaleString()} records
            </span>
            <div style={{ display: 'flex', gap: 6 }}>
              <PageBtn disabled={page === 1} onClick={() => setPage(p => p - 1)}>← Prev</PageBtn>
              <PageBtn disabled={page === totalPages} onClick={() => setPage(p => p + 1)}>Next →</PageBtn>
            </div>
          </div>
        )}
      </div>

      <div style={panel}>
        <PanelHeader title="Fetch Frequency — Last 24 Hours" subtitle="Number of price records stored per hour" />
        {!chartData || chartData.total_24h === 0 ? (
          <div style={{ height: 180, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
            No price fetches recorded in last 24 hours
          </div>
        ) : (
          <BarChart
            data={chartData.hourly}
            categories={chartData.categories}
            height={180}
            color="#0A0A0A"
          />
        )}
      </div>
    </>
  );
}

/* ══════════════════════════════════════════════════════════════════════════
   NEWS TAB
══════════════════════════════════════════════════════════════════════════ */
function NewsTab({ newsData, loading, page, setPage, coinFilter, setCoinFilter, onRefresh, chartData }) {
  const [search,     setSearch]     = useState('');
  const [sentFilter, setSentFilter] = useState('');

  const articles   = newsData.articles   ?? [];
  const total      = newsData.total      ?? 0;
  const totalPages = newsData.total_pages ?? (Math.ceil(total / 20) || 1);

  const displayed = search
    ? articles.filter(a => (a.title ?? '').toLowerCase().includes(search.toLowerCase()))
    : articles;

  const TH = ({ children }) => (
    <th style={{ padding: '10px 16px', textAlign: 'left', fontSize: 10, fontWeight: 600, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.05em', whiteSpace: 'nowrap' }}>{children}</th>
  );

  const SENT_PILLS = [
    { label: 'All',      value: '' },
    { label: 'Positive', value: 'positive' },
    { label: 'Negative', value: 'negative' },
    { label: 'Neutral',  value: 'neutral'  },
  ];

  const processedCount = articles.filter(a => a.processed).length;

  return (
    <>
      <motion.div variants={staggerContainer} initial="initial" animate="animate"
        style={{ display: 'flex', gap: 16, marginBottom: 20 }}>
        <MiniStat label="Total Articles"  value={loading ? null : total.toLocaleString()}   sub="All-time"                    loading={loading} />
        <MiniStat label="This Page"       value={loading ? null : articles.length}          sub="Loaded"                      loading={loading} />
        <MiniStat label="Source"          value="NewsAPI"                                   sub={`${newsData.processed ?? processedCount} processed`} loading={false} />
        <MiniStat label="With Sentiment"  value={loading ? null : articles.filter(a => a.sentiment_label).length} sub="On this page" loading={loading} />
      </motion.div>

      <div style={panel}>
        <PanelHeader title="Sentiment Timeline" subtitle="Daily avg score per coin — last 30 days" />
        {!chartData?.has_data ? (
          <div style={{ height: 220, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: 13, textAlign: 'center' }}>
            No sentiment data yet. Process news articles to populate this chart.
          </div>
        ) : (
          <LineChart
            series={chartData.series}
            categories={chartData.categories}
            height={220}
            colors={['#0A0A0A','#4B5563','#9CA3AF','#D1D5DB']}
          />
        )}
      </div>

      <div style={{ ...panel, paddingBottom: 0 }}>
        <PanelHeader
          title="News Articles"
          subtitle={`${total.toLocaleString()} total`}
          action={
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ position: 'relative' }}>
                <Search size={12} color="var(--text-muted)" style={{ position: 'absolute', left: 8, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
                <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search titles…"
                  style={{ padding: '6px 10px 6px 26px', border: '1px solid var(--border-base)', borderRadius: 'var(--radius-md)', fontSize: 12, outline: 'none', background: '#FFFFFF', width: 160 }} />
              </div>
              <button onClick={onRefresh} disabled={loading}
                style={{ background: 'none', border: 'none', cursor: loading ? 'not-allowed' : 'pointer', color: 'var(--text-muted)', padding: 6, borderRadius: 6 }}
                onMouseEnter={e => { if (!loading) e.currentTarget.style.color = 'var(--text-primary)'; }}
                onMouseLeave={e => { e.currentTarget.style.color = 'var(--text-muted)'; }}>
                <RefreshCw size={15} style={{ animation: loading ? 'spin 1s linear infinite' : 'none' }} />
              </button>
            </div>
          }
        />

        <div style={{ display: 'flex', gap: 16, marginBottom: 14, flexWrap: 'wrap' }}>
          <PillGroup options={COIN_PILLS}  active={coinFilter}  onSelect={v => { setCoinFilter(v); setPage(1); }} />
          <div style={{ width: 1, background: 'var(--border-subtle)' }} />
          <PillGroup options={SENT_PILLS}  active={sentFilter}  onSelect={setSentFilter} />
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: 'var(--bg-surface)', borderBottom: '1px solid var(--border-subtle)' }}>
                <TH>Title</TH>
                <TH>Coin</TH>
                <TH>Source</TH>
                <TH>Sentiment</TH>
                <TH>Score</TH>
                <TH>Status</TH>
                <TH>Published</TH>
              </tr>
            </thead>
            <tbody>
              {loading
                ? <SkeletonRows cols={7} count={8} />
                : displayed.length === 0
                  ? <EmptyState cols={7} message={total === 0 ? 'No news articles in database yet.' : 'No articles match your search.'} />
                  : displayed
                      .filter(a => !sentFilter || (a.sentiment_label ?? '').toLowerCase() === sentFilter)
                      .map((a, i, arr) => (
                        <tr key={a.id} style={{ borderBottom: i < arr.length-1 ? '1px solid var(--border-subtle)' : 'none', height: 48 }}>
                          <td style={{ padding: '0 16px', maxWidth: 300 }}>
                            <span title={a.title} style={{ fontSize: 12, color: 'var(--text-primary)', display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 280 }}>
                              {(a.title ?? '').length > 60 ? a.title.slice(0, 60) + '…' : (a.title ?? '—')}
                            </span>
                          </td>
                          <td style={{ padding: '0 16px' }}>
                            {a.coin ? <CoinBadge symbol={a.coin} /> : <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>—</span>}
                          </td>
                          <td style={{ padding: '0 16px', fontSize: 12, color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>{a.source ?? '—'}</td>
                          <td style={{ padding: '0 16px' }}>
                            {a.sentiment_label
                              ? <Badge variant={sentVariant(a.sentiment_label)}>{a.sentiment_label}</Badge>
                              : <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>pending</span>
                            }
                          </td>
                          <td style={{ padding: '0 16px', fontFamily: 'var(--font-mono)', fontSize: 12, color: a.sentiment_score > 0 ? 'var(--positive)' : a.sentiment_score < 0 ? 'var(--negative)' : 'var(--text-muted)' }}>
                            {a.sentiment_score != null ? `${a.sentiment_score > 0 ? '+' : ''}${Number(a.sentiment_score).toFixed(2)}` : '—'}
                          </td>
                          <td style={{ padding: '0 16px' }}>
                            <Badge variant={a.processed ? 'success' : 'warning'}>{a.processed ? 'DONE' : 'PENDING'}</Badge>
                          </td>
                          <td style={{ padding: '0 16px', fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                            {relTime(a.published_at)}
                          </td>
                        </tr>
                      ))
              }
            </tbody>
          </table>
        </div>

        {!loading && total > 20 && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 0 18px', borderTop: '1px solid var(--border-subtle)', marginTop: 8 }}>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text-muted)' }}>
              Page {page} of {totalPages} — {total.toLocaleString()} articles
            </span>
            <div style={{ display: 'flex', gap: 6 }}>
              <PageBtn disabled={page === 1} onClick={() => setPage(p => p - 1)}>← Prev</PageBtn>
              <PageBtn disabled={page === totalPages} onClick={() => setPage(p => p + 1)}>Next →</PageBtn>
            </div>
          </div>
        )}
      </div>
    </>
  );
}

/* ══════════════════════════════════════════════════════════════════════════
   ALERTS TAB
══════════════════════════════════════════════════════════════════════════ */
function AlertsTab({ alertData, loading, page, setPage, coinFilter, setCoinFilter, onRefresh, chartData }) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pendingId,   setPendingId]   = useState(null);
  const { toast } = useToast();

  const alerts     = alertData.alerts    ?? [];
  const total      = alertData.total     ?? 0;
  const totalPages = alertData.total_pages ?? (Math.ceil(total / 20) || 1);

  const active   = alerts.filter(a => !a.acknowledged).length;
  const acked    = alerts.filter(a =>  a.acknowledged).length;
  const critical = alerts.filter(a => a.severity === 'critical').length;

  const donutSeries = [
    alerts.filter(a => a.severity === 'critical').length,
    alerts.filter(a => a.severity === 'high').length,
    alerts.filter(a => a.severity === 'medium').length,
    alerts.filter(a => a.severity === 'low').length,
  ];

  function handleAck(id) { setPendingId(id); setConfirmOpen(true); }
  async function doAck() {
    try {
      await anomalyAPI.acknowledge(pendingId);
      toast.success('Alert acknowledged');
    } catch (err) {
      toast.error(err?.response?.data?.detail || 'Failed to acknowledge alert');
    }
  }

  const TH = ({ children, right }) => (
    <th style={{ padding: '10px 16px', textAlign: right ? 'right' : 'left', fontSize: 10, fontWeight: 600, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.05em', whiteSpace: 'nowrap' }}>{children}</th>
  );

  return (
    <>
      <motion.div variants={staggerContainer} initial="initial" animate="animate"
        style={{ display: 'flex', gap: 16, marginBottom: 20 }}>
        <MiniStat label="Total Alerts"  value={loading ? null : total.toLocaleString()}    loading={loading} />
        <MiniStat label="Active"        value={loading ? null : active}   sub="Need action"   loading={loading} />
        <MiniStat label="Acknowledged"  value={loading ? null : acked}    sub="Resolved"      loading={loading} />
        <MiniStat label="Critical"      value={loading ? null : critical} sub="High priority" loading={loading} />
      </motion.div>

      <div style={{ display: 'grid', gridTemplateColumns: '40fr 60fr', gap: 20, marginBottom: 20 }}>
        <div style={panel}>
          <PanelHeader title="Alerts by Severity" />
          {loading
            ? <div style={{ height: 240, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Skel w={160} h={160} radius="50%" /></div>
            : donutSeries.every(v => v === 0)
              ? <div style={{ height: 240, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, color: 'var(--text-muted)' }}>No alerts</div>
              : <DonutChart series={donutSeries} labels={['Critical','High','Medium','Low']} colors={['#DC2626','#D97706','#0A0A0A','#16A34A']} height={240} />
          }
        </div>
        <div style={panel}>
          <PanelHeader title="Alert Volume — Last 30 Days" />
          {!chartData || chartData.total === 0 ? (
            <div style={{ height: 220, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
              No alerts in the last 30 days
            </div>
          ) : (
            <BarChart
              data={chartData.daily}
              categories={chartData.categories}
              height={220}
              color="#0A0A0A"
            />
          )}
        </div>
      </div>

      <div style={{ ...panel, paddingBottom: 0 }}>
        <PanelHeader
          title="All Alerts"
          subtitle={`${total.toLocaleString()} total`}
          action={
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <PillGroup options={COIN_PILLS} active={coinFilter} onSelect={v => { setCoinFilter(v); setPage(1); }} />
              <button onClick={onRefresh} disabled={loading}
                style={{ background: 'none', border: 'none', cursor: loading ? 'not-allowed' : 'pointer', color: 'var(--text-muted)', padding: 6, borderRadius: 6 }}
                onMouseEnter={e => { if (!loading) e.currentTarget.style.color = 'var(--text-primary)'; }}
                onMouseLeave={e => { e.currentTarget.style.color = 'var(--text-muted)'; }}>
                <RefreshCw size={15} style={{ animation: loading ? 'spin 1s linear infinite' : 'none' }} />
              </button>
            </div>
          }
        />

        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: 'var(--bg-surface)', borderBottom: '1px solid var(--border-subtle)' }}>
                <TH>Symbol</TH>
                <TH>Severity</TH>
                <TH right>Score</TH>
                <TH>Description</TH>
                <TH>Status</TH>
                <TH>Time</TH>
                <TH>Actions</TH>
              </tr>
            </thead>
            <tbody>
              {loading
                ? <SkeletonRows cols={7} count={6} />
                : alerts.length === 0
                  ? <EmptyState cols={7} message="No anomaly alerts in database yet." />
                  : alerts.map((a, i) => {
                      const sym = a.symbol ?? a.coin ?? '?';
                      return (
                        <tr key={a.id} style={{ borderBottom: i < alerts.length-1 ? '1px solid var(--border-subtle)' : 'none', height: 50 }}>
                          <td style={{ padding: '0 16px' }}><CoinBadge symbol={sym} /></td>
                          <td style={{ padding: '0 16px' }}><Badge variant={sevVariant(a.severity)}>{a.severity}</Badge></td>
                          <td style={{ padding: '0 16px', textAlign: 'right' }}>
                            <div style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'flex-end', gap: 2 }}>
                              <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, fontWeight: 600 }}>{a.score != null ? Number(a.score).toFixed(2) : '—'}</span>
                              {a.score != null && (
                                <div style={{ width: 48, height: 3, background: 'rgba(0,0,0,0.08)', borderRadius: 2 }}>
                                  <div style={{ width: `${Math.min(100, a.score * 100)}%`, height: '100%', borderRadius: 2, background: a.severity === 'critical' ? 'var(--negative)' : a.severity === 'high' ? 'var(--warning)' : 'var(--text-muted)' }} />
                                </div>
                              )}
                            </div>
                          </td>
                          <td style={{ padding: '0 16px', fontSize: 12, color: 'var(--text-secondary)', maxWidth: 260 }}>
                            <span style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {a.description ?? '—'}
                            </span>
                          </td>
                          <td style={{ padding: '0 16px' }}>
                            <Badge variant={a.acknowledged ? 'success' : 'warning'}>
                              {a.acknowledged ? 'Resolved' : 'Active'}
                            </Badge>
                          </td>
                          <td style={{ padding: '0 16px', fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                            {relTime(a.created_at)}
                          </td>
                          <td style={{ padding: '0 12px' }}>
                            {!a.acknowledged && (
                              <button
                                onClick={() => handleAck(a.id)}
                                style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '5px 10px', background: 'none', border: '1px solid var(--border-base)', borderRadius: 6, fontSize: 12, cursor: 'pointer', color: 'var(--text-secondary)', transition: 'all 0.12s' }}
                                onMouseEnter={e => { e.currentTarget.style.background = 'var(--positive-bg)'; e.currentTarget.style.borderColor = 'var(--positive-border)'; e.currentTarget.style.color = 'var(--positive)'; }}
                                onMouseLeave={e => { e.currentTarget.style.background = 'none'; e.currentTarget.style.borderColor = 'var(--border-base)'; e.currentTarget.style.color = 'var(--text-secondary)'; }}
                              >
                                <Check size={12} /> Ack
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })
              }
            </tbody>
          </table>
        </div>

        {!loading && total > 20 && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 0 18px', borderTop: '1px solid var(--border-subtle)', marginTop: 8 }}>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text-muted)' }}>
              Page {page} of {totalPages} — {total.toLocaleString()} alerts
            </span>
            <div style={{ display: 'flex', gap: 6 }}>
              <PageBtn disabled={page === 1} onClick={() => setPage(p => p - 1)}>← Prev</PageBtn>
              <PageBtn disabled={page === totalPages} onClick={() => setPage(p => p + 1)}>Next →</PageBtn>
            </div>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={doAck}
        title="Acknowledge Alert"
        message="Mark this alert as acknowledged? It will be moved to resolved status."
        confirmLabel="Acknowledge"
        confirmVariant="default"
      />
    </>
  );
}

/* ══════════════════════════════════════════════════════════════════════════
   PORTFOLIO TAB — real data
══════════════════════════════════════════════════════════════════════════ */
function PortfolioTab({ chartData }) {
  const portfolio = chartData || {
    holdings: [], total_portfolios: 0,
    total_holdings: 0, total_value: 0, total_pnl: 0,
  };

  const fmtUSD = (n) => {
    if (!n && n !== 0) return '—';
    if (Math.abs(n) >= 1000)
      return `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    if (Math.abs(n) >= 1)
      return `$${Number(n).toFixed(2)}`;
    return `$${Number(n).toFixed(4)}`;
  };

  const TH = ({ children }) => (
    <th style={{ padding: '10px 16px', textAlign: 'left', fontSize: 10, fontWeight: 600, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.05em', whiteSpace: 'nowrap' }}>
      {children}
    </th>
  );

  return (
    <>
      <motion.div variants={staggerContainer} initial="initial" animate="animate"
        style={{ display: 'flex', gap: 16, marginBottom: 20 }}>
        <MiniStat label="Total Portfolios" value={portfolio.total_portfolios} sub="Active users with holdings" />
        <MiniStat label="Total Holdings"   value={portfolio.total_holdings}   sub="Unique positions" />
        <MiniStat
          label="Total Value"
          value={portfolio.total_value > 0 ? fmtUSD(portfolio.total_value) : '$0'}
          sub="Live market prices"
        />
        <MiniStat
          label="Total P&L"
          value={portfolio.total_holdings > 0 ? fmtUSD(portfolio.total_pnl) : '$0'}
          sub={portfolio.total_pnl >= 0 ? 'Unrealized gain' : 'Unrealized loss'}
        />
      </motion.div>

      <div style={panel}>
        <PanelHeader
          title="Holdings Breakdown"
          subtitle="All positions across all users — live prices"
        />

        {portfolio.holdings.length === 0 ? (
          <div style={{ padding: 40, textAlign: 'center', fontSize: 13, color: 'var(--text-muted)' }}>
            No holdings found. Users need to add positions in Portfolio Management to see data here.
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ background: 'var(--bg-surface)', borderBottom: '1px solid var(--border-subtle)' }}>
                  <TH>User</TH>
                  <TH>Coin</TH>
                  <TH>Qty</TH>
                  <TH>Entry Price</TH>
                  <TH>Current Price</TH>
                  <TH>Current Value</TH>
                  <TH>P&L</TH>
                  <TH>P&L %</TH>
                </tr>
              </thead>
              <tbody>
                {portfolio.holdings.map((h, i) => (
                  <tr key={h.id} style={{
                    borderBottom: i < portfolio.holdings.length - 1 ? '1px solid var(--border-subtle)' : 'none',
                    height: 48,
                  }}>
                    <td style={{ padding: '0 16px', fontSize: 12, fontWeight: 500, color: 'var(--text-primary)', maxWidth: 160 }}>
                      <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={h.user_email}>
                        {h.user_name}
                      </div>
                      <div style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                        #{h.user_id}
                      </div>
                    </td>
                    <td style={{ padding: '0 16px' }}><CoinBadge symbol={h.symbol} /></td>
                    <td style={{ padding: '0 16px', fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text-secondary)' }}>
                      {h.quantity}
                    </td>
                    <td style={{ padding: '0 16px', fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text-muted)' }}>
                      {fmtUSD(h.entry_price)}
                    </td>
                    <td style={{ padding: '0 16px', fontFamily: 'var(--font-mono)', fontSize: 12, fontWeight: 600, color: 'var(--text-primary)' }}>
                      {fmtUSD(h.current_price)}
                    </td>
                    <td style={{ padding: '0 16px', fontFamily: 'var(--font-mono)', fontSize: 12, fontWeight: 700 }}>
                      {fmtUSD(h.current_value)}
                    </td>
                    <td style={{ padding: '0 16px', fontFamily: 'var(--font-mono)', fontSize: 12, fontWeight: 600, color: h.pnl_positive ? 'var(--positive)' : 'var(--negative)' }}>
                      {h.pnl >= 0 ? '+' : ''}{fmtUSD(h.pnl)}
                    </td>
                    <td style={{ padding: '0 16px', fontFamily: 'var(--font-mono)', fontSize: 12, color: h.pnl_positive ? 'var(--positive)' : 'var(--negative)' }}>
                      {h.pnl_pct >= 0 ? '+' : ''}{h.pnl_pct.toFixed(2)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}

/* ══════════════════════════════════════════════════════════════════════════
   MAIN PAGE
══════════════════════════════════════════════════════════════════════════ */
const TABS = [
  { id: 'prices',    label: 'Prices'           },
  { id: 'news',      label: 'News & Sentiment' },
  { id: 'alerts',    label: 'Alerts'           },
  { id: 'portfolio', label: 'Portfolio'        },
];

export default function DataMonitorPage() {
  const { toast } = useToast();

  const [activeTab,  setActiveTab]  = useState('prices');
  const [priceData,  setPriceData]  = useState({ prices: [], total: 0 });
  const [newsData,   setNewsData]   = useState({ articles: [], total: 0 });
  const [alertData,  setAlertData]  = useState({ alerts: [], total: 0 });
  const [loading,    setLoading]    = useState(false);
  const [page,       setPage]       = useState(1);
  const [coinFilter, setCoinFilter] = useState('');

  const [chartData, setChartData] = useState({
    hourlyFetches:     { hourly: Array(24).fill(0), categories: [], total_24h: 0 },
    dailyAlerts:       { daily: [], categories: [], total: 0 },
    sentimentTimeline: { series: [], categories: [], has_data: false },
    portfolio:         { holdings: [], total_portfolios: 0, total_holdings: 0, total_value: 0, total_pnl: 0 },
  });

  useEffect(() => { setPage(1); }, [activeTab, coinFilter]);

  /* ── Table data fetchers ─────────────────────────────────────────────── */
  const fetchPrices = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, page_size: 20 };
      if (coinFilter) params.symbol = coinFilter;
      const res = await dataAPI.getPrices(params);
      setPriceData(res.data);
    } catch (err) {
      console.error('Prices fetch failed:', err);
    } finally {
      setLoading(false);
    }
  }, [page, coinFilter]);

  const fetchNews = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, page_size: 20 };
      if (coinFilter) params.coin = coinFilter;
      const res = await dataAPI.getNews(params);
      setNewsData(res.data);
    } catch (err) {
      console.error('News fetch failed:', err);
    } finally {
      setLoading(false);
    }
  }, [page, coinFilter]);

  const fetchAlerts = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, page_size: 20 };
      if (coinFilter) params.coin = coinFilter;
      const res = await dataAPI.getAlerts(params);
      setAlertData(res.data);
    } catch (err) {
      console.error('Alerts fetch failed:', err);
    } finally {
      setLoading(false);
    }
  }, [page, coinFilter]);

  /* ── Chart data fetcher ──────────────────────────────────────────────── */
  const fetchChartData = useCallback(async (tab) => {
    try {
      const token   = getToken();
      const headers = { Authorization: `Bearer ${token}` };

      if (tab === 'prices') {
        const res = await fetch(`${ADMIN_BASE}/charts/hourly-fetches`, { headers });
        if (res.ok) {
          const data = await res.json();
          setChartData(prev => ({ ...prev, hourlyFetches: data }));
        }
      } else if (tab === 'alerts') {
        const res = await fetch(`${ADMIN_BASE}/charts/daily-alerts`, { headers });
        if (res.ok) {
          const data = await res.json();
          setChartData(prev => ({ ...prev, dailyAlerts: data }));
        }
      } else if (tab === 'news') {
        const res = await fetch(`${ADMIN_BASE}/charts/sentiment-timeline`, { headers });
        if (res.ok) {
          const data = await res.json();
          setChartData(prev => ({ ...prev, sentimentTimeline: data }));
        }
      } else if (tab === 'portfolio') {
        const res = await fetch(`${ADMIN_BASE}/charts/portfolio-overview`, { headers });
        if (res.ok) {
          const data = await res.json();
          setChartData(prev => ({ ...prev, portfolio: data }));
        }
      }
    } catch (err) {
      console.error('Chart data fetch error:', err);
    }
  }, []);

  /* ── Tab-driven effects ──────────────────────────────────────────────── */
  useEffect(() => {
    if (activeTab === 'prices') {
      fetchPrices();
      fetchChartData('prices');
    }
  }, [activeTab, fetchPrices, fetchChartData]);

  useEffect(() => {
    if (activeTab === 'news') {
      fetchNews();
      fetchChartData('news');
    }
  }, [activeTab, fetchNews, fetchChartData]);

  useEffect(() => {
    if (activeTab === 'alerts') {
      fetchAlerts();
      fetchChartData('alerts');
    }
  }, [activeTab, fetchAlerts, fetchChartData]);

  useEffect(() => {
    if (activeTab === 'portfolio') {
      fetchChartData('portfolio');
    }
  }, [activeTab, fetchChartData]);

  async function handleFetchNow() {
    if (activeTab === 'prices')    { await fetchPrices();  fetchChartData('prices');    }
    else if (activeTab === 'news') { await fetchNews();    fetchChartData('news');      }
    else if (activeTab === 'alerts') { await fetchAlerts(); fetchChartData('alerts');   }
    else if (activeTab === 'portfolio') { fetchChartData('portfolio'); }
    toast.success('Data refreshed');
  }

  const sharedProps = { loading, page, setPage, coinFilter, setCoinFilter };

  return (
    <motion.div variants={pageVariants} initial="initial" animate="animate" exit="exit">
      <style>{SKEL_CSS}</style>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 24 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700, color: 'var(--text-primary)', fontFamily: 'var(--font-display)' }}>Data Monitor</h1>
          <p style={{ margin: '5px 0 0', fontSize: 13, color: 'var(--text-secondary)' }}>Real-time monitoring of data ingestion pipeline</p>
        </div>
        <button onClick={handleFetchNow} disabled={loading}
          style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '10px 18px', background: '#0A0A0A', color: '#FFFFFF', border: 'none', borderRadius: 'var(--radius-md)', fontSize: 13, fontWeight: 600, cursor: loading ? 'not-allowed' : 'pointer', opacity: loading ? 0.7 : 1 }}
          onMouseEnter={e => { if (!loading) e.currentTarget.style.background = '#1A1A1A'; }}
          onMouseLeave={e => { e.currentTarget.style.background = '#0A0A0A'; }}>
          <RefreshCw size={14} style={{ animation: loading ? 'spin 1s linear infinite' : 'none' }} />
          {loading ? 'Loading…' : 'Refresh'}
        </button>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', borderBottom: '1px solid var(--border-subtle)', marginBottom: 24, gap: 0 }}>
        {TABS.map(tab => (
          <button key={tab.id} onClick={() => setActiveTab(tab.id)} style={{
            padding: '10px 20px', background: 'none', border: 'none', cursor: 'pointer',
            fontSize: 13, fontWeight: activeTab === tab.id ? 600 : 400,
            color: activeTab === tab.id ? 'var(--text-primary)' : 'var(--text-secondary)',
            borderBottom: activeTab === tab.id ? '2px solid #0A0A0A' : '2px solid transparent',
            marginBottom: -1, transition: 'all 0.12s',
          }}>{tab.label}</button>
        ))}
      </div>

      {/* Tab content */}
      <AnimatePresence mode="wait">
        <motion.div key={activeTab} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.15 }}>
          {activeTab === 'prices' && (
            <PricesTab {...sharedProps} priceData={priceData} onRefresh={fetchPrices}
              chartData={chartData.hourlyFetches} />
          )}
          {activeTab === 'news' && (
            <NewsTab {...sharedProps} newsData={newsData} onRefresh={fetchNews}
              chartData={chartData.sentimentTimeline} />
          )}
          {activeTab === 'alerts' && (
            <AlertsTab {...sharedProps} alertData={alertData} onRefresh={fetchAlerts}
              chartData={chartData.dailyAlerts} />
          )}
          {activeTab === 'portfolio' && (
            <PortfolioTab chartData={chartData.portfolio} />
          )}
        </motion.div>
      </AnimatePresence>
    </motion.div>
  );
}
