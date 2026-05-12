export const mockPrices = [
  { symbol: 'BTC',   name: 'Bitcoin',    price: 67240,  volume_24h: 28400000000, price_change_24h:  2.5, market_cap: 1320000000000, sentiment_score:  0.82, anomaly_score: 0.12 },
  { symbol: 'ETH',   name: 'Ethereum',   price: 3521,   volume_24h: 14200000000, price_change_24h:  1.8, market_cap:  423000000000, sentiment_score:  0.51, anomaly_score: 0.67 },
  { symbol: 'BNB',   name: 'BNB',        price: 580,    volume_24h:  2800000000, price_change_24h: -0.5, market_cap:   89000000000, sentiment_score: -0.31, anomaly_score: 0.34 },
  { symbol: 'SOL',   name: 'Solana',     price: 172,    volume_24h:  3100000000, price_change_24h:  4.2, market_cap:   76000000000, sentiment_score:  0.76, anomaly_score: 0.08 },
  { symbol: 'ADA',   name: 'Cardano',    price: 0.52,   volume_24h:   900000000, price_change_24h:  1.1, market_cap:   18000000000, sentiment_score:  0.22, anomaly_score: 0.15 },
  { symbol: 'XRP',   name: 'XRP',        price: 0.61,   volume_24h:  1200000000, price_change_24h: -1.2, market_cap:   33000000000, sentiment_score: -0.18, anomaly_score: 0.41 },
  { symbol: 'DOGE',  name: 'Dogecoin',   price: 0.16,   volume_24h:  1800000000, price_change_24h:  3.1, market_cap:   22000000000, sentiment_score:  0.44, anomaly_score: 0.22 },
  { symbol: 'AVAX',  name: 'Avalanche',  price: 38.2,   volume_24h:   700000000, price_change_24h: -0.3, market_cap:   15000000000, sentiment_score:  0.31, anomaly_score: 0.56 },
  { symbol: 'MATIC', name: 'Polygon',    price: 0.89,   volume_24h:   600000000, price_change_24h:  0.8, market_cap:    8000000000, sentiment_score:  0.18, anomaly_score: 0.19 },
  { symbol: 'LINK',  name: 'Chainlink',  price: 15.4,   volume_24h:   500000000, price_change_24h:  2.2, market_cap:    9000000000, sentiment_score:  0.62, anomaly_score: 0.29 },
];

export const mockAlerts = [
  { id: 1, coin: 'BTC',  score: 0.89, severity: 'critical', description: 'Volume spike 340% above 7-day average',                  acknowledged: false, created_at: new Date(Date.now() - 120000).toISOString() },
  { id: 2, coin: 'ETH',  score: 0.67, severity: 'high',     description: 'Price 18% below 7-day moving average',                   acknowledged: false, created_at: new Date(Date.now() - 480000).toISOString() },
  { id: 3, coin: 'SOL',  score: 0.41, severity: 'medium',   description: 'Correlation with BTC dropped from 0.82 to 0.31',         acknowledged: false, created_at: new Date(Date.now() - 900000).toISOString() },
  { id: 4, coin: 'ADA',  score: 0.55, severity: 'high',     description: 'Unusual price deviation detected',                       acknowledged: false, created_at: new Date(Date.now() - 1800000).toISOString() },
];

export const mockNews = [
  { id: 1, title: 'Bitcoin surges past $67K as institutional demand grows',           source: 'CoinDesk', coin: 'BTC', sentiment_label: 'positive', sentiment_score:  0.94, published_at: new Date(Date.now() - 300000).toISOString() },
  { id: 2, title: 'Ethereum network upgrade scheduled for next quarter',               source: 'The Block', coin: 'ETH', sentiment_label: 'positive', sentiment_score:  0.71, published_at: new Date(Date.now() - 900000).toISOString() },
  { id: 3, title: 'SEC issues warning on crypto derivatives trading',                  source: 'Reuters',   coin: 'BTC', sentiment_label: 'negative', sentiment_score: -0.68, published_at: new Date(Date.now() - 1800000).toISOString() },
  { id: 4, title: 'Solana DEX volume hits all-time high this week',                   source: 'Decrypt',   coin: 'SOL', sentiment_label: 'positive', sentiment_score:  0.82, published_at: new Date(Date.now() - 2700000).toISOString() },
  { id: 5, title: 'Crypto market shows mixed signals amid macro uncertainty',          source: 'Bloomberg', coin: 'BTC', sentiment_label: 'neutral',  sentiment_score:  0.12, published_at: new Date(Date.now() - 3600000).toISOString() },
];
