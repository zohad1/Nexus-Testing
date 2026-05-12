/* ── mockUsers ────────────────────────────────────────────────────────────── */
export const mockUsers = [
  { id: 1,  name: 'Zohad Ahmed',    email: 'zohad@nexus.app',    role: 'admin',   joined: '2025-10-01', lastLogin: '2026-01-15 14:23', status: 'active',   alertsCount: 12, tradesCount: 47 },
  { id: 2,  name: 'Sara Khan',      email: 'sara@nexus.app',     role: 'analyst', joined: '2025-10-15', lastLogin: '2026-01-15 09:10', status: 'active',   alertsCount: 8,  tradesCount: 23 },
  { id: 3,  name: 'Ali Raza',       email: 'ali@nexus.app',      role: 'viewer',  joined: '2025-11-01', lastLogin: '2026-01-14 17:45', status: 'active',   alertsCount: 3,  tradesCount: 5  },
  { id: 4,  name: 'Fatima Malik',   email: 'fatima@nexus.app',   role: 'analyst', joined: '2025-11-10', lastLogin: '2026-01-13 11:30', status: 'active',   alertsCount: 15, tradesCount: 61 },
  { id: 5,  name: 'Usman Tariq',    email: 'usman@nexus.app',    role: 'viewer',  joined: '2025-11-20', lastLogin: '2026-01-10 08:00', status: 'inactive', alertsCount: 0,  tradesCount: 2  },
  { id: 6,  name: 'Ayesha Siddiqi', email: 'ayesha@nexus.app',   role: 'analyst', joined: '2025-12-01', lastLogin: '2026-01-15 13:55', status: 'active',   alertsCount: 6,  tradesCount: 18 },
  { id: 7,  name: 'Hassan Butt',    email: 'hassan@nexus.app',   role: 'viewer',  joined: '2025-12-10', lastLogin: '2026-01-12 10:20', status: 'active',   alertsCount: 2,  tradesCount: 7  },
  { id: 8,  name: 'Nadia Qureshi',  email: 'nadia@nexus.app',    role: 'analyst', joined: '2025-12-20', lastLogin: '2026-01-15 11:00', status: 'active',   alertsCount: 9,  tradesCount: 34 },
  { id: 9,  name: 'Bilal Sheikh',   email: 'bilal@nexus.app',    role: 'viewer',  joined: '2026-01-05', lastLogin: '2026-01-14 15:30', status: 'inactive', alertsCount: 1,  tradesCount: 0  },
  { id: 10, name: 'Mariam Javed',   email: 'mariam@nexus.app',   role: 'analyst', joined: '2026-01-10', lastLogin: '2026-01-15 12:45', status: 'active',   alertsCount: 4,  tradesCount: 11 },
];

/* ── mockPrices ───────────────────────────────────────────────────────────── */
export const mockPrices = [
  { symbol: 'BTC',   name: 'Bitcoin',   price: 67240.00, change24h:  2.50, volume: 28400000000, marketCap: 1320000000000, lastFetch: '2026-01-15 14:22' },
  { symbol: 'ETH',   name: 'Ethereum',  price: 3521.00,  change24h:  1.80, volume: 14200000000, marketCap:  423000000000, lastFetch: '2026-01-15 14:22' },
  { symbol: 'BNB',   name: 'BNB',       price: 612.49,   change24h: -0.22, volume:  2800000000, marketCap:   89000000000, lastFetch: '2026-01-15 14:22' },
  { symbol: 'SOL',   name: 'Solana',    price: 184.20,   change24h:  3.04, volume:  3100000000, marketCap:   76000000000, lastFetch: '2026-01-15 14:22' },
  { symbol: 'XRP',   name: 'XRP',       price: 0.5421,   change24h: -1.12, volume:  1200000000, marketCap:   33000000000, lastFetch: '2026-01-15 14:22' },
  { symbol: 'DOGE',  name: 'Dogecoin',  price: 0.1604,   change24h: -2.41, volume:  1800000000, marketCap:   22000000000, lastFetch: '2026-01-15 14:22' },
  { symbol: 'ADA',   name: 'Cardano',   price: 0.4612,   change24h:  0.34, volume:   900000000, marketCap:   18000000000, lastFetch: '2026-01-15 14:22' },
  { symbol: 'AVAX',  name: 'Avalanche', price: 36.41,    change24h:  1.55, volume:   700000000, marketCap:   15000000000, lastFetch: '2026-01-15 14:22' },
  { symbol: 'LINK',  name: 'Chainlink', price: 17.84,    change24h:  2.18, volume:   500000000, marketCap:    9000000000, lastFetch: '2026-01-15 14:22' },
  { symbol: 'MATIC', name: 'Polygon',   price: 0.8900,   change24h:  0.80, volume:   600000000, marketCap:    8000000000, lastFetch: '2026-01-15 14:22' },
];

/* ── mockAlerts ───────────────────────────────────────────────────────────── */
export const mockAlerts = [
  { id: 1,  coin: 'BTC',   severity: 'critical', score: 0.89, description: 'Volume spike 340% above 7-day average',               acknowledged: false, createdAt: '2026-01-15 14:20' },
  { id: 2,  coin: 'ETH',   severity: 'high',     score: 0.67, description: 'Price 18% below 7-day moving average',                acknowledged: false, createdAt: '2026-01-15 13:58' },
  { id: 3,  coin: 'SOL',   severity: 'medium',   score: 0.41, description: 'Correlation with BTC dropped from 0.82 to 0.31',      acknowledged: false, createdAt: '2026-01-15 13:30' },
  { id: 4,  coin: 'ADA',   severity: 'high',     score: 0.55, description: 'Unusual price deviation detected',                    acknowledged: false, createdAt: '2026-01-15 12:47' },
  { id: 5,  coin: 'BNB',   severity: 'low',      score: 0.28, description: 'Volume slightly above baseline',                      acknowledged: true,  createdAt: '2026-01-15 12:00' },
  { id: 6,  coin: 'DOGE',  severity: 'medium',   score: 0.48, description: 'Sentiment score dropped to -0.42',                    acknowledged: false, createdAt: '2026-01-15 11:55' },
  { id: 7,  coin: 'XRP',   severity: 'high',     score: 0.61, description: 'Anomaly score crossed 0.6 threshold',                 acknowledged: false, createdAt: '2026-01-15 11:30' },
  { id: 8,  coin: 'BTC',   severity: 'critical', score: 0.91, description: 'Flash crash detected: -8% in 15 minutes',             acknowledged: true,  createdAt: '2026-01-14 23:10' },
  { id: 9,  coin: 'ETH',   severity: 'medium',   score: 0.44, description: 'Sentiment divergence from price trend',               acknowledged: true,  createdAt: '2026-01-14 20:00' },
  { id: 10, coin: 'AVAX',  severity: 'low',      score: 0.31, description: 'Low volume day, below 30-day average',                acknowledged: true,  createdAt: '2026-01-14 18:00' },
  { id: 11, coin: 'LINK',  severity: 'medium',   score: 0.52, description: 'RSI entered overbought territory (78)',               acknowledged: false, createdAt: '2026-01-14 15:30' },
  { id: 12, coin: 'MATIC', severity: 'high',     score: 0.63, description: 'Liquidity pool imbalance detected',                   acknowledged: false, createdAt: '2026-01-14 12:00' },
  { id: 13, coin: 'SOL',   severity: 'critical', score: 0.85, description: 'Network congestion spike — tx fees +400%',            acknowledged: true,  createdAt: '2026-01-13 09:00' },
  { id: 14, coin: 'ADA',   severity: 'low',      score: 0.22, description: 'Minor deviation within normal range',                 acknowledged: true,  createdAt: '2026-01-13 06:30' },
  { id: 15, coin: 'BTC',   severity: 'high',     score: 0.72, description: 'Whale wallet moved 1,200 BTC to exchange',            acknowledged: false, createdAt: '2026-01-12 21:45' },
];

/* ── mockAuditLogs ────────────────────────────────────────────────────────── */
export const mockAuditLogs = [
  { id: 1,  timestamp: '2026-01-15 14:23:01', user: 'Zohad Ahmed', action: 'LOGIN',            details: 'Successful login from Chrome/Windows 11',           ip: '192.168.1.1',   status: 'success' },
  { id: 2,  timestamp: '2026-01-15 14:22:45', user: 'System',      action: 'PRICE_FETCH',      details: 'CoinGecko: 10 coins updated successfully',           ip: 'internal',      status: 'success' },
  { id: 3,  timestamp: '2026-01-15 14:10:22', user: 'Zohad Ahmed', action: 'ALERT_ACK',        details: 'BTC Volume Spike alert acknowledged',                ip: '192.168.1.1',   status: 'success' },
  { id: 4,  timestamp: '2026-01-15 13:58:14', user: 'Sara Khan',   action: 'TRADE_PROPOSED',   details: 'BTC BUY $5,000 — Risk Score: 42',                   ip: '192.168.1.50',  status: 'success' },
  { id: 5,  timestamp: '2026-01-15 13:45:00', user: 'System',      action: 'FINBERT_RUN',      details: '50 articles processed, 3 high-confidence signals',   ip: 'internal',      status: 'success' },
  { id: 6,  timestamp: '2026-01-15 13:30:00', user: 'System',      action: 'ANOMALY_SCAN',     details: '10 coins scanned, 2 alerts generated',               ip: 'internal',      status: 'success' },
  { id: 7,  timestamp: '2026-01-15 13:15:44', user: 'Zohad Ahmed', action: 'PORTFOLIO_UPDATE', details: 'Added 0.5 BTC position at $67,240',                  ip: '192.168.1.1',   status: 'success' },
  { id: 8,  timestamp: '2026-01-15 13:00:00', user: 'System',      action: 'PRICE_FETCH',      details: 'CoinGecko: 10 coins updated successfully',           ip: 'internal',      status: 'success' },
  { id: 9,  timestamp: '2026-01-15 12:47:33', user: 'Fatima Malik',action: 'SETTINGS_CHANGED', details: 'Alert threshold BTC changed from 5% to 3%',          ip: '10.0.0.12',     status: 'success' },
  { id: 10, timestamp: '2026-01-15 12:30:00', user: 'System',      action: 'ANOMALY_SCAN',     details: '10 coins scanned, 0 alerts generated',               ip: 'internal',      status: 'success' },
  { id: 11, timestamp: '2026-01-15 12:15:09', user: 'Zohad Ahmed', action: 'REPORT_GENERATED', details: 'Portfolio Summary PDF — Jan 2026 exported',          ip: '192.168.1.1',   status: 'success' },
  { id: 12, timestamp: '2026-01-15 12:00:00', user: 'System',      action: 'PRICE_FETCH',      details: 'CoinGecko: partial failure, 7/10 coins updated',     ip: 'internal',      status: 'failed'  },
  { id: 13, timestamp: '2026-01-15 11:55:28', user: 'Sara Khan',   action: 'ALERT_ACK',        details: 'ETH Sentiment Drop alert acknowledged',              ip: '192.168.1.50',  status: 'success' },
  { id: 14, timestamp: '2026-01-15 11:45:00', user: 'System',      action: 'FINBERT_RUN',      details: '50 articles processed, 1 high-confidence signal',    ip: 'internal',      status: 'success' },
  { id: 15, timestamp: '2026-01-15 11:30:00', user: 'System',      action: 'PRICE_FETCH',      details: 'CoinGecko: 10 coins updated successfully',           ip: 'internal',      status: 'success' },
  { id: 16, timestamp: '2026-01-15 11:12:55', user: 'Ali Raza',    action: 'TRADE_PROPOSED',   details: 'ETH SELL $2,000 — rejected (Risk Score: 61)',        ip: '10.0.0.33',     status: 'failed'  },
  { id: 17, timestamp: '2026-01-15 11:00:00', user: 'System',      action: 'ANOMALY_SCAN',     details: '10 coins scanned, 1 alert generated',                ip: 'internal',      status: 'success' },
  { id: 18, timestamp: '2026-01-15 10:45:00', user: 'System',      action: 'PRICE_FETCH',      details: 'CoinGecko: 10 coins updated successfully',           ip: 'internal',      status: 'success' },
  { id: 19, timestamp: '2026-01-15 10:22:17', user: 'Zohad Ahmed', action: 'LOGIN',            details: 'Successful login from Chrome/Windows 11',           ip: '192.168.1.105', status: 'success' },
  { id: 20, timestamp: '2026-01-15 10:15:00', user: 'System',      action: 'FINBERT_RUN',      details: '50 articles processed, 0 high-confidence signals',   ip: 'internal',      status: 'success' },
];

/* ── mockAIModels ─────────────────────────────────────────────────────────── */
export const mockAIModels = {
  isolationForest: {
    name: 'Isolation Forest',
    status: 'active',
    lastTrained: '2026-01-14 03:00',
    accuracy: 94.2,
    recordsProcessed: 148320,
    description: 'Anomaly detection on price and volume data',
  },
  lstmSentiment: {
    name: 'FinBERT Sentiment',
    status: 'active',
    lastTrained: '2026-01-15 02:30',
    accuracy: 88.7,
    recordsProcessed: 52400,
    description: 'NLP sentiment analysis on crypto news articles',
  },
  prophet: {
    name: 'Prophet Forecasting',
    status: 'active',
    lastTrained: '2026-01-13 04:00',
    accuracy: 81.3,
    recordsProcessed: 72000,
    description: 'Time-series price forecasting per coin',
  },
  pyportfolioopt: {
    name: 'PyPortfolioOpt',
    status: 'idle',
    lastTrained: '2026-01-10 12:00',
    accuracy: 97.1,
    recordsProcessed: 5,
    description: 'Markowitz efficient frontier portfolio optimization',
  },
};

/* ── mockSystemStats ──────────────────────────────────────────────────────── */
export const mockSystemStats = {
  uptime: '14d 7h 22m',
  cpuUsage: 23.4,
  memoryUsage: 61.8,
  dbSize: '184 MB',
  totalPriceRecords: 148320,
  totalNewsArticles: 52400,
  totalAlerts: 341,
  totalUsers: 10,
  schedulerStatus: 'running',
  apiVersion: 'v1.0.0',
  pythonVersion: '3.11.4',
  fastapiVersion: '0.104.1',
  lastBackup: '2026-01-15 03:00',
};
