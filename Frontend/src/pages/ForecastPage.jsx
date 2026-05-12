import { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import FeatureLock from '../components/ui/FeatureLock';
import * as Select from '@radix-ui/react-select';
import NumberFlow from '@number-flow/react';
import LightweightChart from '../components/charts/LightweightChart';
import {
  ChevronDown, ChevronUp,
  Download, ChevronRight, Brain, Info,
} from 'lucide-react';
import { pageVariants, staggerItem, expandDown } from '../lib/animations';

/* ── Shared styles ───────────────────────────────────────────────────────── */
const panel = {
  background: 'var(--bg-surface)',
  border: '1px solid var(--border-subtle)',
  borderRadius: 'var(--radius-lg)',
};


const STATIC_COINS = [
  { symbol: 'BTC', name: 'Bitcoin'   },
  { symbol: 'ETH', name: 'Ethereum'  },
  { symbol: 'SOL', name: 'Solana'    },
  { symbol: 'BNB', name: 'BNB'       },
  { symbol: 'ADA', name: 'Cardano'   },
  { symbol: 'AVAX', name: 'Avalanche'},
  { symbol: 'DOGE', name: 'Dogecoin' },
  { symbol: 'LINK', name: 'Chainlink'},
  { symbol: 'XRP', name: 'XRP'       },
];

/* ── Coin Select ─────────────────────────────────────────────────────────── */
function CoinSelect({ value, onValueChange }) {
  return (
    <Select.Root value={value} onValueChange={onValueChange}>
      <Select.Trigger style={{
        display: 'flex', alignItems: 'center', gap: 6,
        padding: '7px 12px', background: 'var(--bg-elevated)',
        border: '1px solid var(--border-base)', borderRadius: 'var(--radius-md)',
        cursor: 'pointer', outline: 'none',
        fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text-primary)',
        minWidth: 100,
      }}>
        <Select.Value />
        <Select.Icon><ChevronDown size={12} style={{ color: 'var(--text-secondary)' }} /></Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content style={{
          background: 'var(--bg-surface)', border: '1px solid var(--border-base)',
          borderRadius: 'var(--radius-md)', boxShadow: '0 8px 32px rgba(0,0,0,0.12)',
          zIndex: 999, overflow: 'hidden',
        }}>
          <Select.Viewport style={{ padding: 4 }}>
            {STATIC_COINS.map(c => (
              <Select.Item key={c.symbol} value={c.symbol} style={{
                padding: '7px 12px', fontFamily: "'DM Sans', sans-serif", fontSize: 13,
                color: 'var(--text-primary)', borderRadius: 'var(--radius-md)', cursor: 'pointer', outline: 'none',
              }}
                onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-elevated)'}
                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
              >
                <Select.ItemText>{c.symbol} — {c.name}</Select.ItemText>
              </Select.Item>
            ))}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}

/* ── Pill Button Group ───────────────────────────────────────────────────── */
function PillGroup({ options, value, onChange }) {
  return (
    <div style={{ display: 'flex', gap: 2 }}>
      {options.map(opt => {
        const active = value === opt.value;
        return (
          <button key={opt.value} onClick={() => onChange(opt.value)} style={{
            padding: '6px 12px', borderRadius: 'var(--radius-md)', border: 'none',
            background: active ? 'var(--accent)' : 'var(--bg-elevated)',
            color: active ? '#fff' : 'var(--text-secondary)',
            fontFamily: "'DM Sans', sans-serif", fontSize: 12, fontWeight: active ? 600 : 400,
            cursor: 'pointer', transition: 'all 0.15s',
          }}>
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

/* ── Model Performance Accordion ─────────────────────────────────────────── */
function ModelPerformance({ model, coin, quality }) {
  const [open, setOpen] = useState(false);
  const mape    = quality?.mape            != null ? `${quality.mape.toFixed(2)}%`    : '—';
  const dirAcc  = quality?.directional_accuracy != null ? `${quality.directional_accuracy.toFixed(1)}%` : '—';
  const rating  = quality?.quality         ? quality.quality.toUpperCase()            : '—';
  const samples = quality?.sample_size     != null ? quality.sample_size              : '—';
  return (
    <div style={{ ...panel, overflow: 'hidden' }}>
      <button onClick={() => setOpen(v => !v)} style={{
        width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '14px 20px', background: 'none', border: 'none', cursor: 'pointer',
        fontFamily: "'DM Sans', sans-serif",
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Brain size={14} style={{ color: 'var(--text-secondary)' }} />
          <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>
            Model Performance
          </span>
          <span style={{
            fontSize: 11, padding: '2px 7px', borderRadius: 'var(--radius-sm)',
            background: 'var(--bg-elevated)', color: 'var(--text-secondary)',
            fontFamily: 'var(--font-mono)',
          }}>{model}</span>
        </div>
        {open ? <ChevronUp size={14} style={{ color: 'var(--text-muted)' }} />
               : <ChevronRight size={14} style={{ color: 'var(--text-muted)' }} />}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div variants={expandDown} initial="initial" animate="animate" exit="exit"
            style={{ padding: '0 20px 16px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            {[
              { label: 'MAPE',                value: mape },
              { label: 'Quality Rating',      value: rating },
              { label: 'Directional Accuracy', value: dirAcc },
              { label: 'Training Samples',    value: samples },
            ].map(({ label, value }) => (
              <div key={label} style={{
                padding: '10px 14px', background: 'var(--bg-elevated)',
                borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)',
              }}>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4, fontFamily: 'var(--font-body)' }}>
                  {label}
                </div>
                <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', fontFamily: 'var(--font-mono)' }}>
                  {value}
                </div>
              </div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ── Main Page ───────────────────────────────────────────────────────────── */
export default function ForecastPage() {
  const [coin,       setCoin]       = useState('BTC');
  const [period,     setPeriod]     = useState(14);
  const [model,      setModel]      = useState('prophet');
  const [chartData,  setChartData]  = useState(null);
  const [loading,    setLoading]    = useState(false);
  const [notTrained, setNotTrained] = useState(false);

  const BACKEND = import.meta.env.VITE_API_URL || 'http://localhost:8000';

  useEffect(() => {
    const token = sessionStorage.getItem('nexus_token');
    if (!token) return;
    setLoading(true);
    setNotTrained(false);
    fetch(
      `${BACKEND}/forecast/${coin}/chart-data?period=${period}&model=${model}&history_days=90`,
      { headers: { Authorization: `Bearer ${token}` } }
    )
      .then(r => r.json())
      .then(data => {
        if (data.error && data.predicted?.length === 0) {
          setNotTrained(true);
          setChartData(null);
        } else {
          setChartData(data);
        }
      })
      .catch(() => { setNotTrained(true); setChartData(null); })
      .finally(() => setLoading(false));
  }, [coin, period, model]);

  const forecast = useMemo(() => {
    if (!chartData?.predicted?.length) return [];
    const firstPrice = chartData.predicted[0]?.price ?? 0;
    return chartData.predicted.map(p => ({
      x:      new Date(p.date),
      y:      p.price,
      upper:  p.upper ?? p.price * 1.05,
      lower:  p.lower ?? p.price * 0.95,
      change: firstPrice > 0
        ? ((p.price - firstPrice) / firstPrice * 100).toFixed(2)
        : '0.00',
    }));
  }, [chartData]);

  const direction  = chartData?.direction  ?? (forecast.length ? (forecast[forecast.length-1].y >= forecast[0].y ? 'UP' : 'DOWN') : 'UP');
  const totalChange = chartData?.change_pct != null ? Math.abs(chartData.change_pct).toFixed(1) : '0.0';
  const confidence  = chartData?.confidence ?? 0;
  const isUp        = direction === 'UP';

  const histPoints     = (chartData?.historical ?? []).map(h => ({ time: Math.floor(new Date(h.date).getTime() / 1000), value: h.price }));
  const forecastPoints = forecast.map(d => ({ time: Math.floor(d.x.getTime() / 1000), value: d.y }));
  const upperPoints    = forecast.map(d => ({ time: Math.floor(d.x.getTime() / 1000), value: d.upper }));
  const lowerPoints    = forecast.map(d => ({ time: Math.floor(d.x.getTime() / 1000), value: d.lower }));

  const dayOptions = [
    { label: '7D',  value: 7  },
    { label: '14D', value: 14 },
    { label: '30D', value: 30 },
  ];
  const modelOptions = [
    { label: 'Prophet',  value: 'prophet'  },
    { label: 'LSTM',     value: 'lstm'     },
    { label: 'Ensemble', value: 'ensemble' },
  ];

  const handleDownloadCSV = () => {
    if (!forecast.length) return;
    const header = 'Date,Predicted Price,Lower Bound,Upper Bound,Change%';
    const rows = forecast.map(d =>
      `${d.x.toLocaleDateString()},${d.y},${d.lower},${d.upper},${d.change}%`
    );
    const csv = [header, ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${coin}_forecast_${period}d_${model}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <FeatureLock
      feature="forecast"
      requiredPlan="trader"
      title="Price Forecasting requires Trader plan"
      description="Prophet model generates 14-day ahead predictions with confidence bands for all 10 tracked coins."
    >
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      style={{ padding: '24px 28px', display: 'flex', flexDirection: 'column', gap: 20 }}
    >
      {/* Page Header */}
      <div>
        <h1 style={{
          fontSize: 22, fontWeight: 800, color: 'var(--text-primary)',
          fontFamily: 'var(--font-display)', margin: 0,
        }}>Predictive Analytics</h1>
        <p style={{
          fontSize: 12, color: 'var(--text-muted)', margin: '4px 0 0',
          fontFamily: 'var(--font-mono)',
        }}>LSTM Neural Network + Facebook Prophet</p>
      </div>

      {/* Controls Row */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <CoinSelect value={coin} onValueChange={setCoin} />
        <PillGroup options={dayOptions} value={period} onChange={setPeriod} />
        <PillGroup options={modelOptions} value={model} onChange={setModel} />
      </div>

      {/* Direction Banner */}
      {loading ? (
        <div style={{ padding: '20px', background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-lg)', display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 36, height: 36, background: 'var(--bg-elevated)', borderRadius: '50%' }} />
          <div style={{ flex: 1 }}>
            <div style={{ height: 12, width: 120, background: 'var(--bg-elevated)', borderRadius: 4, marginBottom: 8 }} />
            <div style={{ height: 18, width: 240, background: 'var(--bg-elevated)', borderRadius: 4 }} />
          </div>
        </div>
      ) : notTrained ? (
        <div style={{ padding: '20px', background: 'var(--warning-bg)', border: '1px solid var(--warning-border)', borderRadius: 'var(--radius-lg)', fontFamily: 'var(--font-body)', fontSize: 14, color: 'var(--warning)' }}>
          Model not yet trained for {coin}. Run the forecast training pipeline to generate predictions.
        </div>
      ) : chartData ? (
        <div style={{
          padding: '16px 20px',
          background: isUp ? 'var(--positive-bg)' : 'var(--negative-bg)',
          border: `1px solid ${isUp ? 'var(--positive-border)' : 'var(--negative-border)'}`,
          borderRadius: 'var(--radius-lg)',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <span style={{ fontSize: 36, lineHeight: 1, color: isUp ? 'var(--positive)' : 'var(--negative)' }}>
              {isUp ? '↑' : '↓'}
            </span>
            <div>
              <div style={{ fontSize: 13, color: 'var(--text-secondary)', fontFamily: 'var(--font-body)', marginBottom: 2 }}>
                {period}-day {model} forecast
                {model === 'ensemble' && chartData.prophet_change != null && chartData.lstm_change != null && (
                  <span style={{ marginLeft: 8, fontSize: 11, color: 'var(--text-muted)' }}>
                    Prophet {chartData.prophet_change >= 0 ? '+' : ''}{chartData.prophet_change?.toFixed(1)}% · LSTM {chartData.lstm_change >= 0 ? '+' : ''}{chartData.lstm_change?.toFixed(1)}%
                  </span>
                )}
              </div>
              <div style={{
                fontSize: 18, fontWeight: 700, color: isUp ? 'var(--positive)' : 'var(--negative)',
                fontFamily: 'var(--font-display)',
              }}>
                {coin} predicted {isUp ? 'UP' : 'DOWN'}{' '}
                <NumberFlow value={parseFloat(totalChange)} suffix="%" format={{ maximumFractionDigits: 1 }} />
                {' '}over {period} days
              </div>
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4, fontFamily: 'var(--font-body)' }}>
              Model Confidence
            </div>
            <div style={{ fontSize: 22, fontWeight: 700, color: 'var(--text-primary)', fontFamily: 'var(--font-mono)' }}>
              <NumberFlow value={confidence} suffix="%" />
            </div>
          </div>
        </div>
      ) : (
        <div style={{ padding: '16px 20px', background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-lg)', fontFamily: 'var(--font-body)', fontSize: 13, color: 'var(--text-secondary)' }}>
          Select a coin and horizon to generate a forecast.
        </div>
      )}

      {/* Main Forecast Chart */}
      <div style={{ ...panel, padding: '16px 8px 8px' }}>
        <div style={{ padding: '0 16px 8px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', fontFamily: 'var(--font-body)' }}>
            {coin} {period}D {model.charAt(0).toUpperCase() + model.slice(1)} Forecast
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, fontSize: 11, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <span style={{ width: 20, height: 2, background: 'var(--text-secondary)', display: 'inline-block' }} />
              Historical
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <span style={{ width: 20, height: 2, background: 'var(--accent)', display: 'inline-block' }} />
              Predicted
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <span style={{ width: 20, height: 8, background: 'rgba(10,10,10,0.12)', display: 'inline-block', borderRadius: 2 }} />
              Confidence Band
            </span>
          </div>
        </div>
        <div style={{ height: 340 }}>
          <LightweightChart
            key={`${coin}-${period}-${model}`}
            type="area"
            data={histPoints}
            height={340}
            options={{
              rightPriceScale: { visible: true, borderVisible: false },
              timeScale: { borderVisible: false, timeVisible: true },
              grid: {
                vertLines: { visible: false },
                horzLines: { color: 'rgba(0,0,0,0.06)', style: 1 },
              },
            }}
            seriesOptions={{
              lineColor: 'var(--text-secondary)',
              topColor: 'rgba(0,0,0,0.04)',
              bottomColor: 'rgba(0,0,0,0.0)',
              lineWidth: 1.5,
              priceLineVisible: false,
              lastValueVisible: false,
            }}
            additionalSeries={[
              {
                type: 'line',
                data: forecastPoints,
                options: {
                  color: 'var(--accent)',
                  lineWidth: 2,
                  priceLineVisible: false,
                  lastValueVisible: false,
                },
              },
              {
                type: 'line',
                data: upperPoints,
                options: {
                  color: 'rgba(10,10,10,0.20)',
                  lineWidth: 1,
                  lineStyle: 2,
                  priceLineVisible: false,
                  lastValueVisible: false,
                },
              },
              {
                type: 'line',
                data: lowerPoints,
                options: {
                  color: 'rgba(10,10,10,0.20)',
                  lineWidth: 1,
                  lineStyle: 2,
                  priceLineVisible: false,
                  lastValueVisible: false,
                },
              },
            ]}
          />
        </div>
      </div>

      {/* Forecast Table */}
      <motion.div style={panel} variants={staggerItem}>
        <div style={{
          padding: '16px 20px 12px',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          borderBottom: '1px solid var(--border-subtle)',
        }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', fontFamily: 'var(--font-body)' }}>
            {period}-Day Price Forecast — {coin} ({model})
          </div>
          <button onClick={handleDownloadCSV} style={{
            display: 'flex', alignItems: 'center', gap: 6,
            padding: '6px 12px', background: 'var(--bg-elevated)',
            border: '1px solid var(--border-base)', borderRadius: 'var(--radius-md)',
            cursor: 'pointer', fontSize: 12, color: 'var(--text-secondary)',
            fontFamily: "'DM Sans', sans-serif",
          }}>
            <Download size={12} />
            Download CSV
          </button>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12, fontFamily: 'var(--font-mono)' }}>
            <thead>
              <tr>
                {['Date', 'Predicted Price', 'Lower Bound', 'Upper Bound', 'Change %'].map(col => (
                  <th key={col} style={{
                    padding: '10px 16px', textAlign: col === 'Date' ? 'left' : 'right',
                    color: 'var(--text-muted)', fontWeight: 500, fontSize: 11,
                    borderBottom: '1px solid var(--border-subtle)',
                  }}>{col}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              <AnimatePresence>
                {forecast.slice(0, period).map((row, i) => {
                  const isToday = i === 0;
                  const pct = parseFloat(row.change);
                  return (
                    <motion.tr
                      key={row.x.toISOString()}
                      variants={staggerItem}
                      initial="initial"
                      animate="animate"
                      style={{
                        background: isToday ? 'var(--bg-active)' : 'transparent',
                      }}
                    >
                      <td style={{ padding: '9px 16px', color: 'var(--text-secondary)' }}>
                        {row.x.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                        {isToday && <span style={{
                          marginLeft: 8, fontSize: 10, padding: '1px 6px',
                          background: 'var(--accent)', color: '#fff',
                          borderRadius: 'var(--radius-sm)', fontFamily: 'var(--font-body)',
                        }}>Next</span>}
                      </td>
                      <td style={{ padding: '9px 16px', textAlign: 'right', color: 'var(--text-primary)', fontWeight: 600 }}>
                        <NumberFlow value={row.y} format={{ style: 'currency', currency: 'USD', maximumFractionDigits: row.y < 1 ? 4 : 0 }} />
                      </td>
                      <td style={{ padding: '9px 16px', textAlign: 'right', color: 'var(--text-secondary)' }}>
                        <NumberFlow value={row.lower} format={{ style: 'currency', currency: 'USD', maximumFractionDigits: row.lower < 1 ? 4 : 0 }} />
                      </td>
                      <td style={{ padding: '9px 16px', textAlign: 'right', color: 'var(--text-secondary)' }}>
                        <NumberFlow value={row.upper} format={{ style: 'currency', currency: 'USD', maximumFractionDigits: row.upper < 1 ? 4 : 0 }} />
                      </td>
                      <td style={{
                        padding: '9px 16px', textAlign: 'right',
                        color: pct >= 0 ? 'var(--positive)' : 'var(--negative)', fontWeight: 600,
                      }}>
                        {pct >= 0 ? '+' : ''}{row.change}%
                      </td>
                    </motion.tr>
                  );
                })}
              </AnimatePresence>
            </tbody>
          </table>
        </div>
      </motion.div>

      {/* Model Performance */}
      <ModelPerformance model={model} coin={coin} quality={chartData?.quality} />

      {/* Disclaimer */}
      <p style={{
        fontSize: 11, color: 'var(--text-muted)', fontFamily: 'var(--font-body)',
        margin: 0, textAlign: 'center', lineHeight: 1.6,
      }}>
        <Info size={11} style={{ display: 'inline', marginRight: 4, verticalAlign: 'middle' }} />
        AI forecasts are for informational purposes only and do not constitute financial advice.
      </p>
    </motion.div>
    </FeatureLock>
  );
}
