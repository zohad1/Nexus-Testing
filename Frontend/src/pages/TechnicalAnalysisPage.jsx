import { useState, useEffect, useRef, useCallback } from 'react';
import {
  createChart, CrosshairMode, LineStyle,
  CandlestickSeries, HistogramSeries, LineSeries,
} from 'lightweight-charts';
import Editor from '@monaco-editor/react';
import axios from 'axios';
import useCurrencyStore from '../store/useCurrencyStore';

// ── Constants ──────────────────────────────────────────────────────────────────
const COINS   = ['BTC','ETH','BNB','SOL','ADA','XRP','DOGE','MATIC','AVAX','LINK'];
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

// ── Binance public market data (no auth required) ─────────────────────────────
const BINANCE_API = 'https://api.binance.com/api/v3';

const COIN_TO_BINANCE = {
  BTC:   'BTCUSDT',
  ETH:   'ETHUSDT',
  BNB:   'BNBUSDT',
  SOL:   'SOLUSDT',
  ADA:   'ADAUSDT',
  XRP:   'XRPUSDT',
  DOGE:  'DOGEUSDT',
  MATIC: 'MATICUSDT',
  AVAX:  'AVAXUSDT',
  LINK:  'LINKUSDT',
};

const INTERVAL_MAP = {
  '1m':  '1m',
  '5m':  '5m',
  '15m': '15m',
  '30m': '30m',
  '1H':  '1h',
  '4H':  '4h',
  '1D':  '1d',
  '1W':  '1w',
};

const CANDLE_LIMIT = {
  '1m':  500,
  '5m':  500,
  '15m': 500,
  '30m': 500,
  '1H':  500,
  '4H':  500,
  '1D':  365,
  '1W':  200,
};

async function fetchBinanceKlines(symbol, interval) {
  const binanceSymbol   = COIN_TO_BINANCE[symbol];
  if (!binanceSymbol) throw new Error(`Unknown symbol: ${symbol}`);
  const binanceInterval = INTERVAL_MAP[interval] || '1d';
  const limit           = CANDLE_LIMIT[interval] || 500;
  const url = `${BINANCE_API}/klines?symbol=${binanceSymbol}&interval=${binanceInterval}&limit=${limit}`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Binance API error: ${response.status}`);
  const data = await response.json();
  // [openTime, open, high, low, close, volume, ...]
  return data.map(k => ({
    time:   Math.floor(k[0] / 1000),
    open:   parseFloat(k[1]),
    high:   parseFloat(k[2]),
    low:    parseFloat(k[3]),
    close:  parseFloat(k[4]),
    volume: parseFloat(k[5]),
  }));
}

async function fetchBinanceTicker(symbol) {
  const binanceSymbol = COIN_TO_BINANCE[symbol];
  if (!binanceSymbol) return null;
  const response = await fetch(`${BINANCE_API}/ticker/24hr?symbol=${binanceSymbol}`);
  if (!response.ok) return null;
  const data = await response.json();
  return {
    symbol:    symbol,
    price:     parseFloat(data.lastPrice),
    change24h: parseFloat(data.priceChangePercent),
    high24h:   parseFloat(data.highPrice),
    low24h:    parseFloat(data.lowPrice),
    volume24h: parseFloat(data.volume),
  };
}

// ── Client-side indicator calculations ────────────────────────────────────────

function round4(n) {
  return Math.round(n * 10000) / 10000;
}

function calcSMA(candles, period) {
  return candles.map((c, i) => {
    if (i < period - 1) return null;
    const slice = candles.slice(i - period + 1, i + 1);
    const avg   = slice.reduce((sum, x) => sum + x.close, 0) / period;
    return { time: c.time, value: round4(avg) };
  }).filter(Boolean);
}

function calcEMA(candles, period) {
  const k      = 2 / (period + 1);
  const result = [];
  let   ema    = null;
  for (let i = 0; i < candles.length; i++) {
    if (i < period - 1) continue;
    if (ema === null) {
      ema = candles.slice(0, period).reduce((s, c) => s + c.close, 0) / period;
    } else {
      ema = candles[i].close * k + ema * (1 - k);
    }
    result.push({ time: candles[i].time, value: round4(ema) });
  }
  return result;
}

function calcBB(candles, period = 20, stdMult = 2) {
  const upper = [], middle = [], lower = [];
  for (let i = period - 1; i < candles.length; i++) {
    const slice    = candles.slice(i - period + 1, i + 1);
    const mean     = slice.reduce((s, c) => s + c.close, 0) / period;
    const variance = slice.reduce((s, c) => s + Math.pow(c.close - mean, 2), 0) / period;
    const std      = Math.sqrt(variance);
    const time     = candles[i].time;
    upper.push({ time, value: round4(mean + stdMult * std) });
    middle.push({ time, value: round4(mean) });
    lower.push({ time, value: round4(mean - stdMult * std) });
  }
  return { upper, middle, lower };
}

function calcRSI(candles, period = 14) {
  const result = [];
  let avgGain  = 0;
  let avgLoss  = 0;
  for (let i = 1; i < candles.length; i++) {
    const change = candles[i].close - candles[i - 1].close;
    const gain   = change > 0 ? change : 0;
    const loss   = change < 0 ? -change : 0;
    if (i <= period) {
      avgGain += gain / period;
      avgLoss += loss / period;
      if (i === period) {
        const rs  = avgLoss === 0 ? 100 : avgGain / avgLoss;
        result.push({ time: candles[i].time, value: round4(100 - 100 / (1 + rs)) });
      }
    } else {
      avgGain = (avgGain * (period - 1) + gain) / period;
      avgLoss = (avgLoss * (period - 1) + loss) / period;
      const rs  = avgLoss === 0 ? 100 : avgGain / avgLoss;
      result.push({ time: candles[i].time, value: round4(100 - 100 / (1 + rs)) });
    }
  }
  return result;
}

function calcMACD(candles, fast = 12, slow = 26, signal = 9) {
  const emaFast  = calcEMA(candles, fast);
  const emaSlow  = calcEMA(candles, slow);
  const slowMap  = new Map(emaSlow.map(d => [d.time, d.value]));
  const macdLine = [];
  for (const d of emaFast) {
    if (slowMap.has(d.time)) macdLine.push({ time: d.time, value: round4(d.value - slowMap.get(d.time)) });
  }
  const k          = 2 / (signal + 1);
  const signalLine = [];
  const histogram  = [];
  let   sigEMA     = null;
  for (let i = 0; i < macdLine.length; i++) {
    if (i < signal - 1) continue;
    if (sigEMA === null) {
      sigEMA = macdLine.slice(0, signal).reduce((s, d) => s + d.value, 0) / signal;
    } else {
      sigEMA = macdLine[i].value * k + sigEMA * (1 - k);
    }
    signalLine.push({ time: macdLine[i].time, value: round4(sigEMA) });
    histogram.push({ time: macdLine[i].time, value: round4(macdLine[i].value - sigEMA) });
  }
  return { macdLine, signalLine, histogram };
}

function calcVWAP(candles) {
  let cumVolume      = 0;
  let cumVolumePrice = 0;
  return candles.map(c => {
    const tp        = (c.high + c.low + c.close) / 3;
    cumVolumePrice += tp * c.volume;
    cumVolume      += c.volume;
    return { time: c.time, value: round4(cumVolume > 0 ? cumVolumePrice / cumVolume : 0) };
  });
}

// ── Default starter code ───────────────────────────────────────────────────────
const STARTER_CODE = `# NEXUS Custom Indicator
# Available variables: close, open, high, low, volume (pandas Series)
# Assign your output to 'result'

# Example: Momentum indicator
period = 14
result = close - close.shift(period)

# More examples:
# result = close.rolling(20).mean()          # SMA 20
# result = close.ewm(span=20).mean()         # EMA 20
# result = close.pct_change(5) * 100         # 5-day return %
`;

export default function TechnicalAnalysisPage() {
  const { fmt: fmtCurrencyStore } = useCurrencyStore();
  // ── State ──────────────────────────────────────────────────────────────────
  const [selectedCoin,     setSelectedCoin]     = useState('BTC');
  const [interval,         setInterval]         = useState('1D');
  const [activeIndicators, setActiveIndicators] = useState(['sma', 'ema']);
  const [loading,          setLoading]          = useState(true);
  const [error,            setError]            = useState('');
  const [code,             setCode]             = useState(STARTER_CODE);
  const [codeResult,       setCodeResult]       = useState('');
  const [codeRunning,      setCodeRunning]      = useState(false);
  const [chatMessages,     setChatMessages]     = useState([
    { role: 'assistant', content: 'Hello! I\'m NEXUS Indicator Engineer — your specialized AI for writing Python indicator code.\n\nAsk me to:\n• Write RSI, MACD, Bollinger Band indicators\n• Create custom trading signals\n• Debug your indicator code\n• Explain how any indicator works\n\nWhat indicator would you like to build?' }
  ]);
  const [chatInput,        setChatInput]        = useState('');
  const [chatLoading,      setChatLoading]      = useState(false);
  const [quickPrompts,     setQuickPrompts]     = useState([]);
  const [editorHeight,     setEditorHeight]     = useState(280);
  const [isDragging,       setIsDragging]       = useState(false);
  const [chartData,        setChartData]        = useState(null);
  const [ticker,           setTicker]           = useState(null);
  const [livePrice,        setLivePrice]        = useState(null);
  const [autoRefresh,      setAutoRefresh]      = useState(false);

  // ── Refs ───────────────────────────────────────────────────────────────────
  const chartContainerRef  = useRef(null);
  const chartRef           = useRef(null);
  const candleSeriesRef    = useRef(null);
  const volumeSeriesRef    = useRef(null);
  const indicatorSeriesRef = useRef({});
  const chatEndRef         = useRef(null);

  // On mount: pick up token from URL param (sessionStorage not shared across tabs)
  useEffect(() => {
    const params   = new URLSearchParams(window.location.search);
    const urlToken = params.get('token');
    if (urlToken) {
      sessionStorage.setItem('nexus_token', urlToken);
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  // Load quick prompts from API on mount
  useEffect(() => {
    const token = sessionStorage.getItem('nexus_token');
    if (!token) return;
    axios.get(`${API_URL}/chatbot/quick-prompts`, { headers: { Authorization: `Bearer ${token}` } })
      .then(res => setQuickPrompts(res.data?.prompts || []))
      .catch(() => {});
  }, []);

  const getHeaders = () => {
    const t = sessionStorage.getItem('nexus_token');
    return t ? { Authorization: `Bearer ${t}` } : {};
  };

  // ── Fetch chart data from Binance ──────────────────────────────────────────
  const fetchChartData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [candles, tickerData] = await Promise.all([
        fetchBinanceKlines(selectedCoin, interval),
        fetchBinanceTicker(selectedCoin),
      ]);
      setChartData({ candles });
      setTicker(tickerData);
      setLivePrice(tickerData?.price ?? null);
    } catch (err) {
      if (err.message.includes('Failed to fetch') || err.message.includes('NetworkError')) {
        setError('Cannot connect to Binance API. Check your internet connection.');
      } else {
        setError(`Failed to load chart: ${err.message}`);
      }
    } finally {
      setLoading(false);
    }
  }, [selectedCoin, interval]);

  useEffect(() => { fetchChartData(); }, [fetchChartData]);

  // Auto-refresh on short timeframes
  useEffect(() => {
    if (!autoRefresh) return;
    const shortTFs = ['1m', '5m', '15m', '30m'];
    if (!shortTFs.includes(interval)) return;
    const ms = interval === '1m' ? 10000 : interval === '5m' ? 30000 : 60000;
    const timer = setInterval(fetchChartData, ms);
    return () => clearInterval(timer);
  }, [autoRefresh, interval, fetchChartData]);


  // ── Build/rebuild chart on coin or interval change ─────────────────────────
  useEffect(() => {
    if (!chartContainerRef.current) return;

    if (chartRef.current) {
      chartRef.current.remove();
      chartRef.current           = null;
      candleSeriesRef.current    = null;
      volumeSeriesRef.current    = null;
      indicatorSeriesRef.current = {};
    }

    const chart = createChart(chartContainerRef.current, {
      width:  chartContainerRef.current.clientWidth,
      height: chartContainerRef.current.clientHeight,
      layout: {
        background: { color: '#FFFFFF' },
        textColor:  '#0A0A0A',
        fontFamily: 'JetBrains Mono, monospace',
        fontSize:   11,
      },
      watermark: {
        color:     'rgba(0,0,0,0.04)',
        visible:   true,
        text:      `${selectedCoin}/USDT`,
        fontSize:  72,
        horzAlign: 'center',
        vertAlign: 'center',
      },
      grid: {
        vertLines: { color: 'rgba(0,0,0,0.05)', style: LineStyle.Dotted },
        horzLines: { color: 'rgba(0,0,0,0.05)', style: LineStyle.Dotted },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: { color: 'rgba(0,0,0,0.3)', labelBackgroundColor: '#0A0A0A' },
        horzLine: { color: 'rgba(0,0,0,0.3)', labelBackgroundColor: '#0A0A0A' },
      },
      rightPriceScale: {
        borderColor:  'rgba(0,0,0,0.1)',
        scaleMargins: { top: 0.05, bottom: 0.35 },
      },
      timeScale: {
        borderColor:    'rgba(0,0,0,0.1)',
        timeVisible:    true,
        secondsVisible: interval === '1m',
        barSpacing:     interval === '1m' ? 6 : interval === '5m' ? 8 : 10,
        rightOffset:    10,
      },
    });

    chartRef.current = chart;

    candleSeriesRef.current = chart.addSeries(CandlestickSeries, {
      upColor:         '#16A34A',
      downColor:       '#DC2626',
      borderUpColor:   '#16A34A',
      borderDownColor: '#DC2626',
      wickUpColor:     '#16A34A',
      wickDownColor:   '#DC2626',
    });

    volumeSeriesRef.current = chart.addSeries(HistogramSeries, {
      color:        'rgba(0,0,0,0.08)',
      priceFormat:  { type: 'volume' },
      priceScaleId: '',
      scaleMargins: { top: 0.8, bottom: 0 },
    });

    const ro = new ResizeObserver(entries => {
      for (const entry of entries) {
        if (chartRef.current) {
          chartRef.current.applyOptions({
            width:  entry.contentRect.width,
            height: entry.contentRect.height,
          });
        }
      }
    });
    ro.observe(chartContainerRef.current);

    return () => {
      ro.disconnect();
      if (chartRef.current) { chartRef.current.remove(); chartRef.current = null; }
    };
  }, [selectedCoin, interval]);

  // ── Populate OHLCV data ────────────────────────────────────────────────────
  useEffect(() => {
    if (!chartData || !candleSeriesRef.current) return;
    const { candles } = chartData;
    if (!candles || candles.length === 0) return;

    const seen   = new Set();
    const unique = [...candles]
      .sort((a, b) => a.time - b.time)
      .filter(c => { if (seen.has(c.time)) return false; seen.add(c.time); return true; });

    candleSeriesRef.current.setData(unique);

    if (volumeSeriesRef.current) {
      volumeSeriesRef.current.setData(unique.map(c => ({
        time:  c.time,
        value: c.volume,
        color: c.close >= c.open ? 'rgba(22,163,74,0.3)' : 'rgba(220,38,38,0.3)',
      })));
    }

    if (chartRef.current) chartRef.current.timeScale().fitContent();
  }, [chartData]);

  // ── Plot Indicators (client-side, using Binance candle data) ─────────────────
  useEffect(() => {
    if (!chartRef.current || !chartData?.candles) return;

    Object.values(indicatorSeriesRef.current).forEach(s => {
      try { chartRef.current.removeSeries(s); } catch {}
    });
    indicatorSeriesRef.current = {};

    const candles = chartData.candles;
    if (candles.length < 30) return;

    // SMA — overlay on price scale
    if (activeIndicators.includes('sma')) {
      try {
        const s = chartRef.current.addSeries(LineSeries, {
          color: '#2563EB', lineWidth: 1.5, title: 'SMA 20', priceScaleId: 'right',
        });
        s.setData(calcSMA(candles, 20));
        indicatorSeriesRef.current['sma'] = s;
      } catch {}
    }

    // EMA — overlay on price scale
    if (activeIndicators.includes('ema')) {
      try {
        const s = chartRef.current.addSeries(LineSeries, {
          color: '#D97706', lineWidth: 1.5, lineStyle: LineStyle.Dashed,
          title: 'EMA 20', priceScaleId: 'right',
        });
        s.setData(calcEMA(candles, 20));
        indicatorSeriesRef.current['ema'] = s;
      } catch {}
    }

    // Bollinger Bands — overlay on price scale
    if (activeIndicators.includes('bb')) {
      try {
        const { upper, middle, lower } = calcBB(candles, 20, 2);
        const uS = chartRef.current.addSeries(LineSeries, {
          color: 'rgba(0,0,0,0.25)', lineWidth: 1, lineStyle: LineStyle.Dotted,
          title: 'BB Upper', priceScaleId: 'right',
        });
        const mS = chartRef.current.addSeries(LineSeries, {
          color: 'rgba(0,0,0,0.15)', lineWidth: 1,
          title: 'BB Mid', priceScaleId: 'right',
        });
        const lS = chartRef.current.addSeries(LineSeries, {
          color: 'rgba(0,0,0,0.25)', lineWidth: 1, lineStyle: LineStyle.Dotted,
          title: 'BB Lower', priceScaleId: 'right',
        });
        uS.setData(upper);
        mS.setData(middle);
        lS.setData(lower);
        indicatorSeriesRef.current['bb_upper']  = uS;
        indicatorSeriesRef.current['bb_middle'] = mS;
        indicatorSeriesRef.current['bb_lower']  = lS;
      } catch {}
    }

    // VWAP — overlay on price scale
    if (activeIndicators.includes('vwap')) {
      try {
        const s = chartRef.current.addSeries(LineSeries, {
          color: 'rgba(0,0,0,0.4)', lineWidth: 1.5, lineStyle: LineStyle.Dashed,
          title: 'VWAP', priceScaleId: 'right',
        });
        s.setData(calcVWAP(candles));
        indicatorSeriesRef.current['vwap'] = s;
      } catch {}
    }

    // RSI — separate panel at bottom
    if (activeIndicators.includes('rsi')) {
      try {
        const data = calcRSI(candles, 14);
        const s = chartRef.current.addSeries(LineSeries, {
          color: '#7C3AED', lineWidth: 1.5, title: 'RSI 14',
          priceScaleId: 'rsi',
          priceFormat:  { type: 'price', precision: 2, minMove: 0.01 },
        });
        s.priceScale().applyOptions({
          scaleMargins: { top: 0.75, bottom: 0.18 },
          borderColor:  'rgba(124,58,237,0.3)',
          autoScale:    true,
        });
        s.setData(data);
        indicatorSeriesRef.current['rsi'] = s;

        const times = data.map(d => d.time);
        const ob = chartRef.current.addSeries(LineSeries, {
          color: 'rgba(220,38,38,0.3)', lineWidth: 1, lineStyle: LineStyle.Dotted,
          title: '70', priceScaleId: 'rsi',
        });
        const os = chartRef.current.addSeries(LineSeries, {
          color: 'rgba(22,163,74,0.3)', lineWidth: 1, lineStyle: LineStyle.Dotted,
          title: '30', priceScaleId: 'rsi',
        });
        ob.setData(times.map(t => ({ time: t, value: 70 })));
        os.setData(times.map(t => ({ time: t, value: 30 })));
        indicatorSeriesRef.current['rsi_ob'] = ob;
        indicatorSeriesRef.current['rsi_os'] = os;
      } catch {}
    }

    // MACD — separate panel at bottom
    if (activeIndicators.includes('macd')) {
      try {
        const { macdLine, signalLine, histogram } = calcMACD(candles);
        const macdS = chartRef.current.addSeries(LineSeries, {
          color: '#2563EB', lineWidth: 1.5, title: 'MACD',
          priceScaleId: 'macd',
          priceFormat:  { type: 'price', precision: 4, minMove: 0.0001 },
        });
        macdS.priceScale().applyOptions({
          scaleMargins: { top: 0.85, bottom: 0.02 },
          borderColor:  'rgba(37,99,235,0.3)',
          autoScale:    true,
        });
        const sigS = chartRef.current.addSeries(LineSeries, {
          color: '#D97706', lineWidth: 1, title: 'Signal', priceScaleId: 'macd',
        });
        const histS = chartRef.current.addSeries(HistogramSeries, {
          color: 'rgba(0,0,0,0.2)', title: 'Hist', priceScaleId: 'macd',
        });
        macdS.setData(macdLine);
        sigS.setData(signalLine);
        histS.setData(histogram.map(d => ({
          time:  d.time,
          value: d.value,
          color: d.value >= 0 ? 'rgba(22,163,74,0.5)' : 'rgba(220,38,38,0.5)',
        })));
        indicatorSeriesRef.current['macd']   = macdS;
        indicatorSeriesRef.current['signal'] = sigS;
        indicatorSeriesRef.current['hist']   = histS;
      } catch {}
    }

  }, [chartData, activeIndicators]);

  // ── Run Custom Code ────────────────────────────────────────────────────────
  const runCode = async () => {
    setCodeRunning(true);
    setCodeResult('');
    try {
      const daysMap = { '1m': 1, '5m': 3, '15m': 7, '30m': 14, '1H': 30, '4H': 60, '1D': 365, '1W': 500 };
      const res = await axios.post(
        `${API_URL}/technical/custom-indicator`,
        { symbol: selectedCoin, formula: code, days: daysMap[interval] || 90 },
        { headers: getHeaders() }
      );
      if (res.data.error) { setCodeResult('Error: ' + res.data.error); return; }
      if (chartRef.current && res.data.values && res.data.timestamps) {
        // Remove old custom series and reference lines
        ['custom', 'custom_zero'].forEach(key => {
          if (indicatorSeriesRef.current[key]) {
            try { chartRef.current.removeSeries(indicatorSeriesRef.current[key]); } catch {}
            delete indicatorSeriesRef.current[key];
          }
        });

        const times       = res.data.timestamps.map(ts => Math.floor(new Date(ts).getTime() / 1000));
        const validValues = res.data.values
          .map((v, i) => ({ time: times[i], value: v }))
          .filter(d => d.value !== null && d.value !== undefined && !isNaN(d.value))
          .sort((a, b) => a.time - b.time);

        if (validValues.length === 0) {
          setCodeResult('Error: No valid values returned. Make sure result is assigned.');
          return;
        }

        const nums   = validValues.map(d => d.value);
        const minVal = Math.min(...nums);
        const maxVal = Math.max(...nums);
        const avgVal = nums.reduce((s, v) => s + v, 0) / nums.length;
        const midVal = (minVal + maxVal) / 2;

        const series = chartRef.current.addSeries(LineSeries, {
          color:                  '#7C3AED',
          lineWidth:              2,
          title:                  'Custom',
          priceScaleId:           'custom_indicator',
          priceFormat:            { type: 'price', precision: 2, minMove: 0.01 },
          lastValueVisible:       true,
          priceLineVisible:       false,
          crosshairMarkerVisible: true,
          crosshairMarkerRadius:  4,
        });
        series.priceScale().applyOptions({
          scaleMargins:  { top: 0.65, bottom: 0.02 },
          autoScale:     true,
          borderVisible: true,
          borderColor:   'rgba(124,58,237,0.4)',
          textColor:     '#7C3AED',
        });
        series.setData(validValues);
        indicatorSeriesRef.current['custom'] = series;

        // Mid-range reference line in same scale
        const zeroLine = chartRef.current.addSeries(LineSeries, {
          color:            'rgba(124,58,237,0.2)',
          lineWidth:        1,
          lineStyle:        LineStyle.Dotted,
          title:            '',
          priceScaleId:     'custom_indicator',
          lastValueVisible: false,
          priceLineVisible: false,
        });
        zeroLine.setData(validValues.map(d => ({ time: d.time, value: midVal })));
        indicatorSeriesRef.current['custom_zero'] = zeroLine;

        setCodeResult(
          `✓ Custom indicator applied. ` +
          `${validValues.length} points. ` +
          `Range: ${minVal.toFixed(2)} — ${maxVal.toFixed(2)}. ` +
          `Avg: ${avgVal.toFixed(2)}`
        );
      } else {
        setCodeResult('Indicator applied to chart successfully.');
      }
    } catch (err) {
      setCodeResult('Error: ' + (err?.response?.data?.detail || err.message));
    } finally {
      setCodeRunning(false);
    }
  };

  // ── AI Chatbot ─────────────────────────────────────────────────────────────
  const extractAndApplyCode = (messageContent) => {
    const match = messageContent.match(/```python\n([\s\S]+?)```/);
    if (match) {
      setCode(match[1].trim());
      setCodeResult('Code from AI loaded into editor. Click ▶ Run to apply.');
    }
  };

  const sendChatMessage = async (overrideText) => {
    const text = (overrideText || chatInput).trim();
    if (!text || chatLoading) return;
    setChatInput('');

    const newMessages = [...chatMessages, { role: 'user', content: text }];
    setChatMessages(newMessages);
    setChatLoading(true);

    try {
      const res = await axios.post(
        `${API_URL}/chatbot/chat`,
        {
          messages:      newMessages,
          symbol:        selectedCoin,
          current_price: livePrice,
          use_rag:       true,
        },
        { headers: getHeaders() }
      );

      const assistantMsg = {
        role:        'assistant',
        content:     res.data.content,
        rag_used:    res.data.rag_used,
        chunks_used: res.data.chunks_used,
        tokens:      res.data.tokens,
      };
      setChatMessages(prev => [...prev, assistantMsg]);
    } catch (err) {
      const errMsg = err?.response?.data?.detail || err.message || 'Chat service unavailable.';
      setChatMessages(prev => [...prev, { role: 'assistant', content: `Error: ${errMsg}` }]);
    } finally {
      setChatLoading(false);
      setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
    }
  };

  // ── Drag to resize editor ──────────────────────────────────────────────────
  const handleDragStart = (e) => { setIsDragging(true); e.preventDefault(); };
  useEffect(() => {
    const onMouseMove = (e) => {
      if (!isDragging) return;
      const container = document.getElementById('left-panel');
      if (!container) return;
      const rect = container.getBoundingClientRect();
      setEditorHeight(Math.max(150, Math.min(500, rect.bottom - e.clientY)));
    };
    const onMouseUp = () => setIsDragging(false);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup',  onMouseUp);
    return () => { window.removeEventListener('mousemove', onMouseMove); window.removeEventListener('mouseup', onMouseUp); };
  }, [isDragging]);

  const toggleIndicator = (ind) => {
    setActiveIndicators(prev => prev.includes(ind) ? prev.filter(i => i !== ind) : [...prev, ind]);
  };

  const fmtPrice = (p) => p == null ? '—' : fmtCurrencyStore(p);

  const fmtVol = (v) => v >= 1_000_000 ? `${(v / 1_000_000).toFixed(1)}M` : v.toFixed(0);

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div style={{
      display: 'flex', flexDirection: 'column',
      height: '100vh', width: '100vw',
      background: '#FFFFFF', overflow: 'hidden',
      fontFamily: "'Inter', sans-serif",
    }}>

      {/* ── TOP BAR ───────────────────────────────────────────────────────── */}
      <div style={{
        height: 52, background: '#0A0A0A',
        display: 'flex', alignItems: 'center',
        padding: '0 16px', gap: 8, flexShrink: 0,
        overflowX: 'auto', userSelect: 'none',
      }}>
        {/* Logo */}
        <div style={{ color: '#FFFFFF', fontWeight: 800, fontSize: 15, fontFamily: 'Syne,sans-serif', marginRight: 4, flexShrink: 0 }}>
          NEXUS
        </div>

        <div style={{ width: 1, height: 24, background: 'rgba(255,255,255,0.15)', flexShrink: 0 }} />

        {/* Coin selector */}
        <select
          value={selectedCoin}
          onChange={e => setSelectedCoin(e.target.value)}
          style={{
            background: '#1A1A1A', color: '#FFFFFF',
            border: '1px solid rgba(255,255,255,0.15)',
            borderRadius: 4, padding: '5px 10px',
            fontSize: 13, fontWeight: 700,
            fontFamily: 'JetBrains Mono, monospace',
            cursor: 'pointer', outline: 'none', flexShrink: 0,
          }}
        >
          {COINS.map(c => <option key={c} value={c}>{c}/USDT</option>)}
        </select>

        {/* Live Price */}
        {ticker && (
          <div style={{ flexShrink: 0, marginLeft: 4 }}>
            <span style={{ color: '#FFFFFF', fontWeight: 800, fontSize: 15, fontFamily: 'JetBrains Mono, monospace' }}>
              {fmtPrice(ticker.price)}
            </span>
            <span style={{
              marginLeft: 8, fontSize: 12, fontWeight: 600,
              fontFamily: 'JetBrains Mono, monospace',
              color: ticker.change24h >= 0 ? '#22C55E' : '#EF4444',
            }}>
              {ticker.change24h >= 0 ? '+' : ''}{ticker.change24h.toFixed(2)}%
            </span>
          </div>
        )}

        <div style={{ width: 1, height: 24, background: 'rgba(255,255,255,0.15)', flexShrink: 0, marginLeft: 4 }} />

        {/* Timeframe buttons */}
        <div style={{ display: 'flex', gap: 2, flexShrink: 0 }}>
          {['1m','5m','15m','30m','1H','4H','1D','1W'].map(tf => (
            <button
              key={tf}
              onClick={() => setInterval(tf)}
              style={{
                background:   interval === tf ? '#FFFFFF' : 'transparent',
                color:        interval === tf ? '#0A0A0A' : 'rgba(255,255,255,0.5)',
                border:       'none', borderRadius: 4,
                padding:      '4px 9px', fontSize: 12, cursor: 'pointer',
                fontFamily:   'JetBrains Mono, monospace',
                fontWeight:   interval === tf ? 700 : 400,
              }}
            >
              {tf}
            </button>
          ))}
        </div>

        <div style={{ width: 1, height: 24, background: 'rgba(255,255,255,0.15)', flexShrink: 0 }} />

        {/* Indicator label */}
        <span style={{ color: 'rgba(255,255,255,0.4)', fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.1em', flexShrink: 0 }}>
          Indicators:
        </span>

        {/* Indicator toggles */}
        <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
          {['SMA','EMA','BB','RSI','MACD','VWAP','ATR'].map(ind => (
            <button
              key={ind}
              onClick={() => toggleIndicator(ind.toLowerCase())}
              style={{
                background:    activeIndicators.includes(ind.toLowerCase()) ? '#FFFFFF' : 'transparent',
                color:         activeIndicators.includes(ind.toLowerCase()) ? '#0A0A0A' : 'rgba(255,255,255,0.5)',
                border:        '1px solid rgba(255,255,255,0.15)',
                borderRadius:  4, padding: '3px 8px',
                fontSize:      11, cursor: 'pointer',
                fontFamily:    'JetBrains Mono, monospace',
                textTransform: 'uppercase',
                fontWeight:    activeIndicators.includes(ind.toLowerCase()) ? 700 : 400,
              }}
            >
              {ind}
            </button>
          ))}
        </div>

        <div style={{ flex: 1 }} />

        {/* 24h stats */}
        {ticker && (
          <div style={{ display: 'flex', gap: 16, flexShrink: 0 }}>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: 9, color: 'rgba(255,255,255,0.3)', textTransform: 'uppercase' }}>24H High</div>
              <div style={{ fontSize: 11, color: '#22C55E', fontFamily: 'JetBrains Mono,monospace', fontWeight: 600 }}>
                ${fmtPrice(ticker.high24h)}
              </div>
            </div>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: 9, color: 'rgba(255,255,255,0.3)', textTransform: 'uppercase' }}>24H Low</div>
              <div style={{ fontSize: 11, color: '#EF4444', fontFamily: 'JetBrains Mono,monospace', fontWeight: 600 }}>
                ${fmtPrice(ticker.low24h)}
              </div>
            </div>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: 9, color: 'rgba(255,255,255,0.3)', textTransform: 'uppercase' }}>Volume</div>
              <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.6)', fontFamily: 'JetBrains Mono,monospace' }}>
                {fmtVol(ticker.volume24h)}
              </div>
            </div>
          </div>
        )}

        <div style={{ width: 1, height: 24, background: 'rgba(255,255,255,0.15)', flexShrink: 0 }} />

        {/* Live toggle */}
        <button
          onClick={() => setAutoRefresh(prev => !prev)}
          style={{
            background:   autoRefresh ? 'rgba(34,197,94,0.2)' : 'transparent',
            color:        autoRefresh ? '#22C55E' : 'rgba(255,255,255,0.4)',
            border:       `1px solid ${autoRefresh ? 'rgba(34,197,94,0.4)' : 'rgba(255,255,255,0.15)'}`,
            borderRadius: 4, padding: '3px 10px',
            fontSize: 11, cursor: 'pointer',
            fontFamily: 'JetBrains Mono, monospace', flexShrink: 0,
          }}
        >
          {autoRefresh ? '● LIVE' : '○ LIVE'}
        </button>

        {/* Refresh */}
        <button
          onClick={() => { fetchChartData(); }}
          style={{
            background: 'transparent', color: 'rgba(255,255,255,0.5)',
            border: '1px solid rgba(255,255,255,0.15)',
            borderRadius: 4, padding: '3px 10px',
            fontSize: 11, cursor: 'pointer', flexShrink: 0,
          }}
        >
          ↻
        </button>

        <div style={{ fontSize: 9, color: 'rgba(255,255,255,0.2)', textTransform: 'uppercase', letterSpacing: '0.08em', flexShrink: 0 }}>
          Binance Data
        </div>
      </div>

      {/* ── MAIN PANELS ───────────────────────────────────────────────────── */}
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>

        {/* LEFT PANEL */}
        <div id="left-panel" style={{
          flex: '1 1 60%', display: 'flex', flexDirection: 'column',
          borderRight: '1px solid rgba(0,0,0,0.1)', overflow: 'hidden', minWidth: 0,
        }}>
          {/* Chart area */}
          <div style={{ flex: 1, position: 'relative', overflow: 'hidden' }}>
            {loading && (
              <div style={{
                position: 'absolute', inset: 0, display: 'flex',
                alignItems: 'center', justifyContent: 'center',
                background: 'rgba(255,255,255,0.92)', zIndex: 10,
                flexDirection: 'column', gap: 12,
              }}>
                <div style={{
                  width: 32, height: 32, borderRadius: '50%',
                  border: '3px solid #E5E7EB', borderTopColor: '#0A0A0A',
                  animation: 'nexus-spin 0.8s linear infinite',
                }} />
                <span style={{ color: '#4B5563', fontSize: 13 }}>
                  Loading {selectedCoin} · {interval} from Binance...
                </span>
              </div>
            )}

            {!loading && error && (
              <div style={{
                position: 'absolute', inset: 0, display: 'flex',
                alignItems: 'center', justifyContent: 'center',
                flexDirection: 'column', gap: 12, background: '#FAFAFA',
              }}>
                <div style={{
                  width: 40, height: 40, borderRadius: '50%',
                  background: 'rgba(220,38,38,0.08)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20,
                }}>⚠</div>
                <span style={{ color: '#DC2626', fontSize: 13, textAlign: 'center', maxWidth: 320 }}>
                  {error}
                </span>
                <button
                  onClick={fetchChartData}
                  style={{
                    background: '#0A0A0A', color: '#FFFFFF', border: 'none',
                    borderRadius: 6, padding: '6px 20px', cursor: 'pointer',
                    fontSize: 13, fontWeight: 600,
                  }}
                >
                  Retry
                </button>
              </div>
            )}

            <div ref={chartContainerRef} style={{ width: '100%', height: '100%' }} />
          </div>

          {/* Drag handle */}
          <div
            onMouseDown={handleDragStart}
            style={{
              height: 6, background: '#F1F3F5',
              borderTop: '1px solid rgba(0,0,0,0.07)',
              borderBottom: '1px solid rgba(0,0,0,0.07)',
              cursor: 'ns-resize', flexShrink: 0,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}
          >
            <div style={{ width: 40, height: 2, borderRadius: 2, background: 'rgba(0,0,0,0.18)' }} />
          </div>

          {/* Code editor panel */}
          <div style={{ height: editorHeight, display: 'flex', flexDirection: 'column', flexShrink: 0, background: '#FAFAFA' }}>
            <div style={{
              height: 40, display: 'flex', alignItems: 'center',
              padding: '0 12px', gap: 8, background: '#F1F3F5',
              borderBottom: '1px solid rgba(0,0,0,0.08)', flexShrink: 0,
            }}>
              <span style={{ fontSize: 11, fontWeight: 700, color: '#0A0A0A', textTransform: 'uppercase', letterSpacing: '0.08em', fontFamily: "'JetBrains Mono', monospace" }}>
                Custom Indicator Editor
              </span>
              <div style={{ flex: 1 }} />
              <span style={{ fontSize: 11, color: '#9CA3AF', fontFamily: "'JetBrains Mono', monospace" }}>
                Python — assign output to <code style={{ background: 'rgba(0,0,0,0.06)', padding: '1px 4px', borderRadius: 3 }}>result</code>
              </span>
              <button
                onClick={() => { setCode(STARTER_CODE); setCodeResult(''); }}
                style={{ background: 'transparent', border: '1px solid rgba(0,0,0,0.15)', borderRadius: 4, padding: '3px 10px', fontSize: 11, cursor: 'pointer', color: '#4B5563' }}
              >
                Reset
              </button>
              <button
                onClick={runCode}
                disabled={codeRunning}
                style={{
                  background: codeRunning ? '#6B7280' : '#0A0A0A', color: '#FFFFFF',
                  border: 'none', borderRadius: 4, padding: '4px 16px',
                  fontSize: 12, fontWeight: 700,
                  cursor: codeRunning ? 'not-allowed' : 'pointer',
                  fontFamily: "'JetBrains Mono', monospace",
                }}
              >
                {codeRunning ? '● Running...' : '▶ Run'}
              </button>
            </div>

            <div style={{ flex: 1, overflow: 'hidden' }}>
              <Editor
                height="100%"
                language="python"
                value={code}
                onChange={v => setCode(v || '')}
                theme="light"
                options={{
                  minimap: { enabled: false },
                  fontSize: 13,
                  fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
                  lineNumbers: 'on',
                  scrollBeyondLastLine: false,
                  wordWrap: 'on',
                  automaticLayout: true,
                  padding: { top: 8 },
                  renderLineHighlight: 'none',
                  scrollbar: { verticalScrollbarSize: 4 },
                }}
              />
            </div>

            {codeResult && (
              <div style={{
                padding: '6px 12px', fontSize: 11,
                fontFamily: "'JetBrains Mono', monospace",
                color:      codeResult.startsWith('Error') ? '#DC2626' : '#16A34A',
                background: codeResult.startsWith('Error') ? 'rgba(220,38,38,0.06)' : 'rgba(22,163,74,0.06)',
                borderTop:  '1px solid rgba(0,0,0,0.06)', flexShrink: 0,
              }}>
                {codeResult.startsWith('Error') ? '✗ ' : '✓ '}{codeResult}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT PANEL — AI Chatbot */}
        <div style={{ width: 380, flexShrink: 0, display: 'flex', flexDirection: 'column', background: '#FFFFFF', overflow: 'hidden' }}>
          {/* Header */}
          <div style={{
            height: 56, display: 'flex', alignItems: 'center',
            padding: '0 16px', borderBottom: '1px solid rgba(0,0,0,0.08)',
            background: '#F8F9FA', gap: 10, flexShrink: 0,
          }}>
            <div style={{ width: 16, height: 16, background: '#0A0A0A', borderRadius: '50%', flexShrink: 0 }} />
            <div>
              <div style={{ fontSize: 13, fontWeight: 700, color: '#0A0A0A' }}>NEXUS Indicator Engineer</div>
              <div style={{ fontSize: 10, color: '#9CA3AF' }}>Powered by GROQ llama-3.3-70b + RAG</div>
            </div>
            <div style={{ flex: 1 }} />
            <span style={{ fontSize: 9, fontFamily: "'JetBrains Mono', monospace", color: '#16A34A', background: 'rgba(22,163,74,0.08)', padding: '2px 6px', borderRadius: 10, border: '1px solid rgba(22,163,74,0.2)' }}>
              ● ONLINE
            </span>
          </div>

          {/* Messages */}
          <div style={{ flex: 1, overflowY: 'auto', padding: '16px', display: 'flex', flexDirection: 'column', gap: 12, scrollbarWidth: 'thin' }}>
            {chatMessages.map((msg, i) => (
              <div key={i} style={{ display: 'flex', flexDirection: msg.role === 'user' ? 'row-reverse' : 'row', gap: 8, alignItems: 'flex-start' }}>
                <div style={{
                  width: 26, height: 26, borderRadius: '50%',
                  background: msg.role === 'user' ? '#0A0A0A' : '#F1F3F5',
                  border: msg.role === 'assistant' ? '1px solid rgba(0,0,0,0.1)' : 'none',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 9, fontWeight: 700,
                  color: msg.role === 'user' ? '#FFFFFF' : '#0A0A0A',
                  flexShrink: 0, fontFamily: "'JetBrains Mono', monospace",
                }}>
                  {msg.role === 'user' ? 'U' : 'AI'}
                </div>
                <div style={{ maxWidth: '85%', display: 'flex', flexDirection: 'column', gap: 4 }}>
                  {msg.role === 'assistant' ? (
                    <>
                      {/* Render assistant messages with code block detection */}
                      {msg.content.split(/(```[\s\S]*?```)/g).map((part, j) => {
                        const codeMatch = part.match(/```(?:python)?\n?([\s\S]+?)```/);
                        if (codeMatch) {
                          const codeLines = codeMatch[1].trim().split('\n');
                          return (
                            <div key={j} style={{ background: '#0A0A0A', borderRadius: 8, overflow: 'hidden', border: '1px solid rgba(255,255,255,0.1)' }}>
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 10px', background: '#1A1A1A', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
                                <span style={{ fontSize: 10, color: '#9CA3AF', fontFamily: "'JetBrains Mono', monospace" }}>python</span>
                                <button
                                  onClick={() => extractAndApplyCode(msg.content)}
                                  style={{ fontSize: 10, color: '#22C55E', background: 'rgba(34,197,94,0.1)', border: '1px solid rgba(34,197,94,0.2)', borderRadius: 4, padding: '2px 8px', cursor: 'pointer', fontFamily: "'JetBrains Mono', monospace" }}
                                >
                                  ↓ Apply to editor
                                </button>
                              </div>
                              <div style={{ padding: '10px 12px', overflowX: 'auto' }}>
                                {codeLines.map((line, k) => (
                                  <div key={k} style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 11, lineHeight: 1.7, color: line.trim().startsWith('#') ? '#6B7280' : line.includes('result') ? '#22C55E' : line.includes('def ') || line.includes('return') ? '#60A5FA' : '#E5E7EB', whiteSpace: 'pre' }}>
                                    {line || ' '}
                                  </div>
                                ))}
                              </div>
                            </div>
                          );
                        }
                        if (!part.trim()) return null;
                        return (
                          <div key={j} style={{ background: '#F8F9FA', color: '#0A0A0A', borderRadius: '12px 12px 12px 2px', padding: '8px 12px', fontSize: 12, lineHeight: 1.65, border: '1px solid rgba(0,0,0,0.08)', whiteSpace: 'pre-wrap', wordBreak: 'break-word', fontFamily: "'Inter', sans-serif" }}>
                            {part.trim()}
                          </div>
                        );
                      })}
                      {/* RAG metadata */}
                      {msg.rag_used && (
                        <div style={{ fontSize: 9, color: '#9CA3AF', fontFamily: "'JetBrains Mono', monospace", paddingLeft: 4 }}>
                          RAG: {msg.chunks_used} chunks · {msg.tokens?.total || 0} tokens
                        </div>
                      )}
                    </>
                  ) : (
                    <div style={{
                      background: '#0A0A0A', color: '#FFFFFF',
                      borderRadius: '12px 12px 2px 12px',
                      padding: '8px 12px', fontSize: 12, lineHeight: 1.65,
                      whiteSpace: 'pre-wrap', wordBreak: 'break-word',
                      fontFamily: "'Inter', sans-serif",
                    }}>
                      {msg.content}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {chatLoading && (
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <div style={{ width: 26, height: 26, borderRadius: '50%', background: '#F1F3F5', border: '1px solid rgba(0,0,0,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 9, fontWeight: 700, fontFamily: "'JetBrains Mono', monospace" }}>AI</div>
                <div style={{ background: '#F8F9FA', borderRadius: '12px 12px 12px 2px', padding: '10px 14px', border: '1px solid rgba(0,0,0,0.08)', display: 'flex', gap: 4, alignItems: 'center' }}>
                  {[0, 1, 2].map(i => (
                    <div key={i} style={{ width: 6, height: 6, borderRadius: '50%', background: '#9CA3AF', animation: `nexus-bounce 1.2s ${i * 0.2}s infinite` }} />
                  ))}
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Quick prompts */}
          <div style={{ padding: '8px 12px', display: 'flex', gap: 6, flexWrap: 'wrap', borderTop: '1px solid rgba(0,0,0,0.06)', flexShrink: 0, background: '#FAFAFA' }}>
            {(quickPrompts.length > 0 ? quickPrompts.slice(0, 6) : [
              { label: 'RSI Divergence', prompt: 'Write an RSI divergence indicator' },
              { label: 'MACD Crossover', prompt: 'Create a MACD crossover signal indicator' },
              { label: 'BB Squeeze', prompt: 'Build a Bollinger Band squeeze detector' },
              { label: 'Volume Spike', prompt: 'Write a volume spike detector' },
            ]).map(qp => (
              <button
                key={qp.label}
                onClick={() => sendChatMessage(qp.prompt)}
                style={{ background: '#FFFFFF', border: '1px solid rgba(0,0,0,0.1)', borderRadius: 20, padding: '3px 10px', fontSize: 10, cursor: 'pointer', color: '#4B5563', whiteSpace: 'nowrap', fontFamily: "'Inter', sans-serif" }}
              >
                {qp.label}
              </button>
            ))}
          </div>

          {/* Input */}
          <div style={{ padding: '10px 12px', borderTop: '1px solid rgba(0,0,0,0.08)', display: 'flex', gap: 8, flexShrink: 0, background: '#FFFFFF' }}>
            <textarea
              value={chatInput}
              onChange={e => setChatInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendChatMessage(); } }}
              placeholder="Ask me to write an indicator... (Enter to send)"
              rows={2}
              style={{ flex: 1, resize: 'none', border: '1px solid rgba(0,0,0,0.12)', borderRadius: 8, padding: '8px 10px', fontSize: 12, fontFamily: "'Inter', sans-serif", outline: 'none', background: '#FFFFFF', color: '#0A0A0A', lineHeight: 1.4 }}
            />
            <button
              onClick={() => sendChatMessage()}
              disabled={chatLoading || !chatInput.trim()}
              style={{
                width: 36, height: 52, flexShrink: 0,
                background: (chatLoading || !chatInput.trim()) ? '#E5E7EB' : '#0A0A0A',
                color:      (chatLoading || !chatInput.trim()) ? '#9CA3AF' : '#FFFFFF',
                border: 'none', borderRadius: 8, cursor: (chatLoading || !chatInput.trim()) ? 'not-allowed' : 'pointer',
                fontSize: 18, display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}
            >↑</button>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes nexus-spin   { to { transform: rotate(360deg); } }
        @keyframes nexus-bounce { 0%, 60%, 100% { transform: translateY(0); opacity: 0.4; } 30% { transform: translateY(-4px); opacity: 1; } }
      `}</style>
    </div>
  );
}
