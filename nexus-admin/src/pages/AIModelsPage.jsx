import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle, Brain, TrendingUp, PieChart,
  RefreshCw, Download, Play, History, ChevronDown, ChevronUp,
  Check, X, Clock,
} from 'lucide-react';
import { aiAPI } from '../lib/api';
import { pageVariants, staggerContainer, staggerItem } from '../lib/animations';
import Badge from '../components/ui/Badge';
import DataTable from '../components/ui/DataTable';
import { useToast } from '../hooks/useToast';

/* ── Shared styles ───────────────────────────────────────────────────────── */
const card = {
  background:   '#FFFFFF',
  border:       '1px solid var(--border-subtle)',
  borderRadius: 'var(--radius-lg)',
  padding:      24,
  marginBottom: 0,
};

const divider = { height: 1, background: 'var(--border-subtle)', margin: '16px 0' };

const mono = (size = 12, color = 'var(--text-primary)', weight = 400) => ({
  fontFamily: 'var(--font-mono)', fontSize: size, color, fontWeight: weight,
});

const SKEL_CSS = `
  @keyframes skelShimmer{0%{background-position:200% 0}100%{background-position:-200% 0}}
  @keyframes spin{to{transform:rotate(360deg)}}
`;

function Skel({ w = '100%', h = 14, radius = 4 }) {
  return (
    <div style={{
      width: w, height: h, borderRadius: radius,
      background: 'linear-gradient(90deg,#F3F4F6 25%,#E9EAEC 50%,#F3F4F6 75%)',
      backgroundSize: '200% 100%', animation: 'skelShimmer 1.4s infinite',
    }} />
  );
}

function statusVariant(s) {
  if (!s) return 'warning';
  const sl = s.toLowerCase();
  if (['active','trained','loaded'].includes(sl)) return 'success';
  if (['not_trained','not_installed','error'].includes(sl)) return 'danger';
  return 'warning';
}
function statusLabel(s) {
  if (!s) return 'UNKNOWN';
  return s.replace(/_/g, ' ').toUpperCase();
}

/* ── Action button ───────────────────────────────────────────────────────── */
function ActionBtn({ icon: Icon, children, onClick, state }) {
  const [hov, setHov] = useState(false);
  const running = state === 'running';
  const done    = state === 'done';
  const failed  = state === 'error';
  return (
    <button
      onClick={onClick}
      disabled={running}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        display: 'flex', alignItems: 'center', gap: 5,
        padding: '7px 12px',
        background: done ? 'rgba(22,163,74,0.08)' : failed ? 'rgba(220,38,38,0.08)' : hov ? 'var(--bg-hover)' : 'none',
        border: `1px solid ${done ? 'rgba(22,163,74,0.3)' : failed ? 'rgba(220,38,38,0.3)' : 'var(--border-base)'}`,
        borderRadius: 'var(--radius-md)',
        fontSize: 12, cursor: running ? 'not-allowed' : 'pointer',
        color: done ? 'var(--positive)' : failed ? 'var(--negative)' : hov ? 'var(--text-primary)' : 'var(--text-secondary)',
        transition: 'all 0.12s', fontFamily: 'inherit', opacity: running ? 0.7 : 1,
        fontWeight: 500,
      }}
    >
      {running ? <RefreshCw size={12} style={{ animation: 'spin 1s linear infinite' }} />
       : done   ? <Check size={12} />
       : failed  ? <X size={12} />
       :           Icon && <Icon size={12} />}
      {running ? 'Running…' : done ? 'Done!' : failed ? 'Failed' : children}
    </button>
  );
}

function MetricCell({ label, value, loading, color }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <span style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{label}</span>
      {loading ? <Skel w={80} h={13} /> : (
        <span style={{ ...mono(13, color || 'var(--text-primary)', 600) }}>{value ?? '—'}</span>
      )}
    </div>
  );
}

function ProgressRow({ label, value, color }) {
  const pct = Math.min(100, Math.max(0, Math.round(value ?? 0)));
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginBottom: 8 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{label}</span>
        <span style={{ ...mono(12, 'var(--text-primary)', 600) }}>{pct}%</span>
      </div>
      <div style={{ height: 6, background: 'var(--bg-elevated)', borderRadius: 3 }}>
        <div style={{ width: `${pct}%`, height: '100%', background: color || '#0A0A0A', borderRadius: 3, transition: 'width 0.4s ease' }} />
      </div>
    </div>
  );
}

function CoinPill({ symbol, dim }) {
  return (
    <span style={{
      padding: '2px 7px',
      background: dim ? 'var(--bg-elevated)' : '#0A0A0A',
      color: dim ? 'var(--text-muted)' : '#FFFFFF',
      borderRadius: 4, fontSize: 10, fontFamily: 'var(--font-mono)', fontWeight: 700,
    }}>{symbol}</span>
  );
}

/* ════════════════════════════════════════════════════════════════════════════
   CARD 1 — Isolation Forest
════════════════════════════════════════════════════════════════════════════ */
function IsolationForestCard({ data, loading, onRetrain, retState }) {
  const [expanded, setExpanded] = useState(false);
  const trainedCoins = data?.trained_coins ?? [];
  const allCoins = ['BTC','ETH','BNB','SOL','ADA','XRP','DOGE','MATIC','AVAX','LINK'];

  return (
    <motion.div variants={staggerItem} style={card}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 40, height: 40, borderRadius: 'var(--radius-md)', background: 'var(--bg-elevated)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <AlertTriangle size={20} color="#0A0A0A" />
          </div>
          <div>
            <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', fontFamily: 'var(--font-display)' }}>Isolation Forest</div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 1 }}>Anomaly Detection — Custom Built</div>
          </div>
        </div>
        {loading ? <Skel w={60} h={20} radius={10} /> : <Badge variant={statusVariant(data?.status)}>{statusLabel(data?.status)}</Badge>}
      </div>

      <div style={divider} />

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px 20px', marginBottom: 16 }}>
        <MetricCell label="Training Records" value={data?.training_records?.toLocaleString()} loading={loading} />
        <MetricCell label="Contamination"    value="5%"  />
        <MetricCell label="Trained Coins"    value={`${trainedCoins.length} / ${data?.total_coins ?? 10}`} loading={loading}
          color={trainedCoins.length === 10 ? 'var(--positive)' : 'var(--text-primary)'} />
        <MetricCell label="Model Size"       value={data?.file_size_kb ? `${(data.file_size_kb/1024).toFixed(1)} MB` : '—'} loading={loading} />
      </div>

      {/* Coverage progress */}
      <div style={{ marginBottom: 16 }}>
        <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>
          Model Coverage
        </div>
        <ProgressRow label="Coins Trained" value={(trainedCoins.length / 10) * 100} />
      </div>

      {/* Trained coins */}
      <div style={{ marginBottom: 16 }}>
        <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>
          {loading ? 'Trained Coins' : trainedCoins.length > 0 ? 'Trained Coins' : 'Not Yet Trained'}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
          {loading
            ? Array.from({length:5}).map((_,i) => <Skel key={i} w={40} h={20} radius={4} />)
            : allCoins.map(c => <CoinPill key={c} symbol={c} dim={!trainedCoins.includes(c)} />)
          }
        </div>
      </div>

      {/* Expandable coin details */}
      {!loading && data?.coin_details && Object.keys(data.coin_details).length > 0 && (
        <div style={{ marginBottom: 16 }}>
          <button
            onClick={() => setExpanded(e => !e)}
            style={{ display:'flex', alignItems:'center', gap:4, background:'none', border:'none', cursor:'pointer', fontSize:11, color:'var(--text-muted)', fontFamily:'var(--font-mono)', fontWeight:600, padding:0, marginBottom:8 }}
          >
            {expanded ? <ChevronUp size={12}/> : <ChevronDown size={12}/>}
            {expanded ? 'Hide' : 'Show'} Per-Coin Metadata
          </button>
          {expanded && (
            <table style={{ width:'100%', borderCollapse:'collapse' }}>
              <thead>
                <tr style={{ background:'var(--bg-surface)' }}>
                  {['Coin','Samples','Anomaly Rate','Trained At'].map(h => (
                    <th key={h} style={{ ...mono(10,'var(--text-muted)',500), padding:'5px 8px', textAlign:'left', textTransform:'uppercase' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {Object.entries(data.coin_details).map(([coin, d], i, arr) => (
                  <tr key={coin} style={{ borderBottom: i < arr.length-1 ? '1px solid var(--border-subtle)' : 'none' }}>
                    <td style={{ padding:'6px 8px' }}><CoinPill symbol={coin} /></td>
                    <td style={{ ...mono(12,'var(--text-secondary)'), padding:'6px 8px' }}>{d.n_samples?.toLocaleString()}</td>
                    <td style={{ ...mono(12,'var(--text-primary)',600), padding:'6px 8px' }}>{d.anomaly_rate}%</td>
                    <td style={{ ...mono(11,'var(--text-muted)'), padding:'6px 8px' }}>{d.trained_at}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <ActionBtn icon={RefreshCw} onClick={() => onRetrain('isolation_forest')} state={retState}>
          Retrain Model
        </ActionBtn>
        {data?.model_files > 0 && (
          <ActionBtn icon={Download} onClick={() => window.open(aiAPI.downloadModel('isolation_forest_BTC'), '_blank')}>
            Download BTC .pkl
          </ActionBtn>
        )}
      </div>
    </motion.div>
  );
}

/* ════════════════════════════════════════════════════════════════════════════
   CARD 2 — LSTM Sentiment
════════════════════════════════════════════════════════════════════════════ */
function LSTMCard({ data, loading, onRetrain, retState }) {
  const processedPct = data?.total_articles > 0
    ? Math.round((data.processed_articles / data.total_articles) * 100) : 0;

  const testAcc = data?.test_accuracy != null ? (data.test_accuracy * 100).toFixed(1) : null;
  const valAcc  = data?.best_val_accuracy != null ? (data.best_val_accuracy * 100).toFixed(1) : null;

  return (
    <motion.div variants={staggerItem} style={card}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 40, height: 40, borderRadius: 'var(--radius-md)', background: 'var(--bg-elevated)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <Brain size={20} color="#0A0A0A" />
          </div>
          <div>
            <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', fontFamily: 'var(--font-display)' }}>LSTM Sentiment</div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 1 }}>{data?.description || 'FinBERT + Custom LSTM — Ensemble'}</div>
          </div>
        </div>
        {loading ? <Skel w={60} h={20} radius={10} /> : <Badge variant={statusVariant(data?.status)}>{statusLabel(data?.status)}</Badge>}
      </div>

      <div style={divider} />

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px 20px', marginBottom: 16 }}>
        <MetricCell label="Total Articles"     value={data?.total_articles?.toLocaleString()} loading={loading} />
        <MetricCell label="Processed Articles" value={data?.processed_articles?.toLocaleString()} loading={loading} />
        <MetricCell label="Coverage"           value={loading ? null : `${processedPct}%`} loading={loading}
          color={processedPct === 100 ? 'var(--positive)' : 'var(--text-primary)'} />
        <MetricCell label="LSTM File"          value={loading ? null : data?.lstm_file_exists ? `${(data.lstm_file_kb/1024).toFixed(0)} MB` : 'Missing'} loading={loading}
          color={data?.lstm_file_exists ? 'var(--positive)' : 'var(--negative)'} />
      </div>

      {/* News coverage bar */}
      <div style={{ marginBottom: 16 }}>
        <ProgressRow label="News Processed" value={processedPct} />
      </div>

      {/* Real accuracy from nexus_lstm_metrics.json */}
      {!loading && (testAcc || valAcc) && (
        <div style={{ marginBottom: 16 }}>
          <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>Real Accuracy Metrics</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            {testAcc && (
              <div style={{ textAlign:'center', padding:'12px 8px', background:'var(--bg-surface)', borderRadius:'var(--radius-md)' }}>
                <div style={{ ...mono(28,'#0A0A0A',700) }}>{testAcc}%</div>
                <div style={{ fontSize: 11, color:'var(--text-muted)', marginTop: 3 }}>Test Accuracy</div>
              </div>
            )}
            {valAcc && (
              <div style={{ textAlign:'center', padding:'12px 8px', background:'var(--bg-surface)', borderRadius:'var(--radius-md)' }}>
                <div style={{ ...mono(28,'#0A0A0A',700) }}>{valAcc}%</div>
                <div style={{ fontSize: 11, color:'var(--text-muted)', marginTop: 3 }}>Best Val Accuracy</div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Model config details */}
      {!loading && data?.dataset && (
        <div style={{ marginBottom: 16 }}>
          <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>Model Configuration</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px 16px' }}>
            {[
              { label:'Epochs Trained', value: data.epochs_trained },
              { label:'Training Size',  value: data.training_size?.toLocaleString() },
              { label:'Vocab Size',     value: data.vocab_size?.toLocaleString() },
              { label:'Max Seq Len',    value: data.max_seq_length },
              { label:'Trained At',     value: data.trained_at },
              { label:'Dataset',        value: data.dataset ? data.dataset.split('/').pop() : null },
            ].filter(m => m.value).map(m => (
              <MetricCell key={m.label} label={m.label} value={m.value} />
            ))}
          </div>
        </div>
      )}

      {/* FinBERT status */}
      <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:16, padding:'10px 12px', background:'var(--bg-surface)', borderRadius:'var(--radius-md)', border:'1px solid var(--border-subtle)' }}>
        <div style={{ width:8, height:8, borderRadius:'50%', background: data?.finbert_loaded ? 'var(--positive)' : '#9CA3AF', flexShrink:0 }} />
        <span style={{ fontSize:12, color:'var(--text-secondary)', fontWeight:500 }}>FinBERT</span>
        <span style={{ marginLeft:'auto', ...mono(11, data?.finbert_loaded ? 'var(--positive)' : 'var(--text-muted)', 700), textTransform:'uppercase' }}>
          {loading ? '…' : data?.finbert_loaded ? 'LOADED' : 'NOT LOADED'}
        </span>
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <ActionBtn icon={RefreshCw} onClick={() => onRetrain('lstm_sentiment')} state={retState}>
          Retrain on New Data
        </ActionBtn>
        {data?.lstm_file_exists && (
          <ActionBtn icon={Download} onClick={() => window.open(aiAPI.downloadModel('lstm_sentiment'), '_blank')}>
            Download .h5
          </ActionBtn>
        )}
      </div>
    </motion.div>
  );
}

/* ════════════════════════════════════════════════════════════════════════════
   CARD 3 — Prophet Forecast
════════════════════════════════════════════════════════════════════════════ */
function ProphetCard({ data, loading, onRetrain, retState }) {
  const coinAcc = data?.coin_accuracy ?? {};
  const coins   = Object.keys(coinAcc);

  return (
    <motion.div variants={staggerItem} style={card}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 40, height: 40, borderRadius: 'var(--radius-md)', background: 'var(--bg-elevated)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <TrendingUp size={20} color="#0A0A0A" />
          </div>
          <div>
            <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', fontFamily: 'var(--font-display)' }}>Prophet Forecast</div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 1 }}>Facebook Prophet — Time Series</div>
          </div>
        </div>
        {loading ? <Skel w={60} h={20} radius={10} /> : <Badge variant={statusVariant(data?.status)}>{statusLabel(data?.status)}</Badge>}
      </div>

      <div style={divider} />

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px 20px', marginBottom: 16 }}>
        <MetricCell label="Coins Forecasting" value={data?.coins_forecasting} loading={loading}
          color={data?.coins_forecasting > 0 ? 'var(--positive)' : 'var(--text-primary)'} />
        <MetricCell label="Forecast Horizon"  value={data?.forecast_horizon ? `${data.forecast_horizon} days` : '14 days'} />
        <MetricCell label="Training Points"   value={data?.training_points?.toLocaleString()} loading={loading} />
        <MetricCell label="Model Files"       value={data?.model_files ? `${data.model_files} .pkl` : '0'} loading={loading} />
      </div>

      {/* Forecasting coins pills */}
      {!loading && (data?.forecasting_coins ?? []).length > 0 && (
        <div style={{ marginBottom: 16 }}>
          <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>
            Active Forecast Models
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
            {(data.forecasting_coins).map(c => <CoinPill key={c} symbol={c} />)}
          </div>
        </div>
      )}

      {/* Real accuracy from forecast_meta_*.json */}
      {!loading && coins.length > 0 && (
        <div style={{ marginBottom: 16 }}>
          <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>
            Real Accuracy — MAPE by Coin
          </div>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                {['Coin','MAPE','Quality','Direction','Change'].map(h => (
                  <th key={h} style={{ ...mono(10,'var(--text-muted)',500), padding:'4px 8px', textAlign:'left', textTransform:'uppercase' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {coins.map((coin, i) => {
                const acc = coinAcc[coin];
                const qualColor = acc.quality === 'excellent' ? 'var(--positive)' : acc.quality === 'good' ? '#D97706' : 'var(--text-muted)';
                const dirColor  = acc.direction === 'BULLISH' ? 'var(--positive)' : 'var(--negative)';
                return (
                  <tr key={coin} style={{ borderBottom: i < coins.length-1 ? '1px solid var(--border-subtle)' : 'none' }}>
                    <td style={{ padding:'6px 8px' }}><CoinPill symbol={coin} /></td>
                    <td style={{ ...mono(12,'var(--text-primary)',600), padding:'6px 8px' }}>
                      {acc.mape != null ? `${acc.mape.toFixed(2)}%` : '—'}
                    </td>
                    <td style={{ ...mono(11, qualColor, 700), padding:'6px 8px', textTransform:'uppercase' }}>
                      {acc.quality || '—'}
                    </td>
                    <td style={{ ...mono(11, dirColor, 700), padding:'6px 8px' }}>
                      {acc.direction || '—'}
                    </td>
                    <td style={{ ...mono(11,'var(--text-secondary)'), padding:'6px 8px' }}>
                      {acc.change_pct != null ? `${acc.change_pct > 0 ? '+' : ''}${acc.change_pct.toFixed(1)}%` : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <ActionBtn icon={Play} onClick={() => onRetrain('prophet')} state={retState}>
          Run Forecast — All Coins
        </ActionBtn>
      </div>
    </motion.div>
  );
}

/* ════════════════════════════════════════════════════════════════════════════
   CARD 4 — Portfolio Optimizer
════════════════════════════════════════════════════════════════════════════ */
function PortfolioOptCard({ data, loading, onRetrain, retState }) {
  const last = data?.last_result;
  return (
    <motion.div variants={staggerItem} style={card}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 40, height: 40, borderRadius: 'var(--radius-md)', background: 'var(--bg-elevated)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <PieChart size={20} color="#0A0A0A" />
          </div>
          <div>
            <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', fontFamily: 'var(--font-display)' }}>Portfolio Optimizer</div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 1 }}>PyPortfolioOpt — Markowitz EF</div>
          </div>
        </div>
        {loading ? <Skel w={60} h={20} radius={10} /> : <Badge variant={statusVariant(data?.status)}>{statusLabel(data?.status)}</Badge>}
      </div>

      <div style={divider} />

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px 20px', marginBottom: 16 }}>
        <MetricCell label="Algorithm"       value="Markowitz EF" />
        <MetricCell label="Objective"       value="Max Sharpe" />
        <MetricCell label="Library"         value={data?.pypfopt_version ? `pypfopt ${data.pypfopt_version}` : '—'} loading={loading}
          color="var(--positive)" />
        <MetricCell label="Last Run"        value={last?.ran_at || 'Not yet run'} loading={loading} />
      </div>

      {/* Last optimization result */}
      <div style={{ marginBottom: 16, padding: 14, background: 'var(--bg-surface)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)' }}>
        <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 10 }}>
          {last ? 'Last Optimization Result' : 'No results yet — run optimization'}
          {last?.ran_at && <span style={{ fontWeight: 400, marginLeft: 8 }}>{last.ran_at}</span>}
        </div>
        {loading ? (
          <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
            {[1,2,3].map(i => <Skel key={i} w="100%" h={14} />)}
          </div>
        ) : last ? (
          [
            { label: 'Expected Return',   value: last.expected_return != null ? `+${(last.expected_return*100).toFixed(1)}%` : null, color: 'var(--positive)' },
            { label: 'Annual Volatility', value: last.volatility != null ? `${(last.volatility*100).toFixed(1)}%` : null, color: 'var(--text-primary)' },
            { label: 'Sharpe Ratio',      value: last.sharpe_ratio != null ? last.sharpe_ratio.toFixed(2) : null, color: 'var(--positive)' },
          ].map((r, i, arr) => (
            <div key={r.label} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'8px 0', borderBottom: i < arr.length-1 ? '1px solid var(--border-subtle)' : 'none' }}>
              <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{r.label}</span>
              <span style={{ ...mono(14, r.color, 700) }}>{r.value ?? '—'}</span>
            </div>
          ))
        ) : (
          <div style={{ fontSize: 12, color: 'var(--text-muted)', fontStyle: 'italic' }}>
            Run optimization to see Sharpe ratio and expected return.
          </div>
        )}
      </div>

      {/* Weights table if available */}
      {!loading && last?.weights && Object.keys(last.weights).length > 0 && (
        <div style={{ marginBottom: 16 }}>
          <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>
            Optimal Weights
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {Object.entries(last.weights)
              .sort(([,a],[,b]) => b-a)
              .map(([coin, w]) => (
                <div key={coin} style={{ display:'flex', alignItems:'center', gap:6, background:'var(--bg-surface)', borderRadius:6, padding:'4px 10px', border:'1px solid var(--border-subtle)' }}>
                  <span style={{ ...mono(10,'var(--text-muted)',700) }}>{coin}</span>
                  <span style={{ ...mono(12,'var(--text-primary)',700) }}>{(w*100).toFixed(1)}%</span>
                </div>
              ))
            }
          </div>
        </div>
      )}

      <ActionBtn icon={Play} onClick={() => onRetrain('portfolio_optimizer')} state={retState}>
        Run Optimization Now
      </ActionBtn>
    </motion.div>
  );
}

/* ════════════════════════════════════════════════════════════════════════════
   TRAINING HISTORY TABLE
════════════════════════════════════════════════════════════════════════════ */
const histCols = [
  { key: 'created_at',   label: 'Date',     render: v => <span style={{ fontFamily:'var(--font-mono)', fontSize:11, color:'var(--text-muted)' }}>{v || '—'}</span> },
  { key: 'model_name',   label: 'Model',    render: v => <span style={{ fontSize:12, fontWeight:500, color:'var(--text-primary)' }}>{v}</span> },
  { key: 'trigger',      label: 'Trigger',  width:90, render: v => <Badge variant={v === 'manual' ? 'info' : 'default'}>{v}</Badge> },
  { key: 'records',      label: 'Records',  width:90, render: v => <span style={{ fontFamily:'var(--font-mono)', fontSize:12 }}>{v?.toLocaleString() || '—'}</span> },
  { key: 'duration_str', label: 'Duration', width:90, render: v => <span style={{ fontFamily:'var(--font-mono)', fontSize:12, color:'var(--text-muted)' }}>{v || '—'}</span> },
  { key: 'notes',        label: 'Notes',    render: v => <span style={{ fontSize:11, color:'var(--text-secondary)', maxWidth:200, display:'block', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{v || '—'}</span> },
  { key: 'status',       label: 'Status',   width:90, render: v => <Badge variant={v === 'success' ? 'success' : v === 'skipped' ? 'warning' : 'danger'}>{v}</Badge> },
];

/* ════════════════════════════════════════════════════════════════════════════
   MAIN PAGE
════════════════════════════════════════════════════════════════════════════ */
export default function AIModelsPage() {
  const { toast } = useToast();
  const [rawData,    setRawData]    = useState(null);
  const [loading,    setLoading]    = useState(true);
  const [retState,   setRetState]   = useState({});
  const [lastFetch,  setLastFetch]  = useState(null);

  const fetchModels = useCallback(async () => {
    setLoading(true);
    try {
      const res = await aiAPI.getStatus();
      setRawData(res.data);
      setLastFetch(new Date());
    } catch (err) {
      toast.error(`Failed to load model status: ${err?.response?.data?.detail || err.message}`);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchModels(); }, [fetchModels]);

  const handleRetrain = async (modelKey) => {
    setRetState(s => ({ ...s, [modelKey]: 'running' }));
    try {
      const res = await aiAPI.retrain(modelKey);
      const d   = res.data;
      if (d.status === 'success') {
        toast.success(`${modelKey} retrained in ${d.duration_s}s`);
        setRetState(s => ({ ...s, [modelKey]: 'done' }));
        setTimeout(() => { fetchModels(); setRetState(s => { const n={...s}; delete n[modelKey]; return n; }); }, 2500);
      } else if (d.status === 'skipped') {
        toast.info(`${modelKey}: ${d.notes}`);
        setRetState(s => ({ ...s, [modelKey]: 'done' }));
        setTimeout(() => setRetState(s => { const n={...s}; delete n[modelKey]; return n; }), 2500);
      } else {
        toast.error(`${modelKey} failed: ${d.notes || 'Unknown error'}`);
        setRetState(s => ({ ...s, [modelKey]: 'error' }));
        setTimeout(() => setRetState(s => { const n={...s}; delete n[modelKey]; return n; }), 3000);
      }
    } catch (err) {
      toast.error(`Retrain failed: ${err?.response?.data?.detail || err.message}`);
      setRetState(s => ({ ...s, [modelKey]: 'error' }));
      setTimeout(() => setRetState(s => { const n={...s}; delete n[modelKey]; return n; }), 3000);
    }
  };

  const models  = rawData?.models   ?? {};
  const history = rawData?.training_history ?? [];

  return (
    <motion.div variants={pageVariants} initial="initial" animate="animate" exit="exit">
      <style>{SKEL_CSS}</style>

      {/* Header */}
      <div style={{ marginBottom: 28, display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700, color: 'var(--text-primary)', fontFamily: 'var(--font-display)' }}>AI Models</h1>
          <p style={{ margin: '5px 0 0', fontSize: 13, color: 'var(--text-secondary)' }}>
            Monitor, evaluate, and manage all AI models
            {lastFetch && <span style={{ marginLeft: 10, fontSize: 11, color: 'var(--text-muted)' }}>· Updated {lastFetch.toLocaleTimeString()}</span>}
          </p>
        </div>
        <button
          onClick={fetchModels}
          disabled={loading}
          style={{ display:'flex', alignItems:'center', gap:5, padding:'8px 14px', background:'none', border:'1px solid var(--border-base)', borderRadius:'var(--radius-md)', fontSize:12, cursor: loading ? 'not-allowed':'pointer', color:'var(--text-secondary)', fontFamily:'inherit' }}
          onMouseEnter={e => { if (!loading) e.currentTarget.style.background='var(--bg-hover)'; }}
          onMouseLeave={e => { e.currentTarget.style.background='none'; }}
        >
          <RefreshCw size={12} style={{ animation: loading ? 'spin 1s linear infinite' : 'none' }} />
          Refresh
        </button>
      </div>

      {/* 2×2 model cards */}
      <motion.div
        variants={staggerContainer}
        initial="initial"
        animate="animate"
        style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 28 }}
      >
        <IsolationForestCard
          data={models.isolation_forest}
          loading={loading}
          onRetrain={handleRetrain}
          retState={retState['isolation_forest']}
        />
        <LSTMCard
          data={models.lstm_sentiment}
          loading={loading}
          onRetrain={handleRetrain}
          retState={retState['lstm_sentiment']}
        />
        <ProphetCard
          data={models.prophet_forecast}
          loading={loading}
          onRetrain={handleRetrain}
          retState={retState['prophet']}
        />
        <PortfolioOptCard
          data={models.portfolio_optimizer}
          loading={loading}
          onRetrain={handleRetrain}
          retState={retState['portfolio_optimizer']}
        />
      </motion.div>

      {/* Training History */}
      <div id="training-history" style={{ background:'#FFFFFF', border:'1px solid var(--border-subtle)', borderRadius:'var(--radius-lg)', padding:24 }}>
        <div style={{ fontSize:15, fontWeight:600, color:'var(--text-primary)', marginBottom:4 }}>Model Training History</div>
        <div style={{ fontSize:12, color:'var(--text-muted)', marginBottom:20 }}>
          {history.length > 0 ? `${history.length} runs from the database` : 'No runs recorded yet — retrain a model to populate'}
        </div>
        {loading ? (
          <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
            {[1,2,3].map(i => <Skel key={i} w="100%" h={36} radius={6} />)}
          </div>
        ) : history.length === 0 ? (
          <div style={{ padding:'32px 0', textAlign:'center', fontSize:13, color:'var(--text-muted)' }}>
            No training history yet. Click "Retrain" on any model card to start.
          </div>
        ) : (
          <DataTable columns={histCols} data={history} />
        )}
      </div>
    </motion.div>
  );
}
