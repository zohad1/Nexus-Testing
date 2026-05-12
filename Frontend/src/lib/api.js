import axios from 'axios';

// ── Base URLs ─────────────────────────────────────────────────
const BACKEND_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

// ── Main API instance ─────────────────────────────────────────
const api = axios.create({
  baseURL: BACKEND_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// ── Request interceptor — attach auth token ───────────────────
api.interceptors.request.use(
  (config) => {
    const token = sessionStorage.getItem('nexus_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// ── Response interceptor — handle errors globally ────────────
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const url    = error?.config?.url ?? '';

    // Only redirect on 401 for auth endpoints (login/me/refresh).
    // Resource endpoints (prices, anomaly, etc.) return 401 when the
    // backend is misconfigured — those should be handled by each page.
    const isAuthEndpoint = url.includes('/auth/');
    if (status === 401 && isAuthEndpoint) {
      sessionStorage.removeItem('nexus_token');
      sessionStorage.removeItem('nexus_user');
      if (!window.location.pathname.includes('/login')) {
        window.location.href = '/login';
      }
    }

    if (status === 429) {
      console.warn('Rate limit hit. Please wait before trying again.');
    }

    if (status >= 500) {
      console.error('Server error:', url, status);
    }

    return Promise.reject(error);
  }
);

// ── Auth helpers ──────────────────────────────────────────────
export const setAuthToken = (token) => {
  sessionStorage.setItem('nexus_token', token);
};

export const clearAuthToken = () => {
  sessionStorage.removeItem('nexus_token');
  sessionStorage.removeItem('nexus_user');
};

export const getStoredUser = () => {
  const user = sessionStorage.getItem('nexus_user');
  return user ? JSON.parse(user) : null;
};

export const setStoredUser = (user) => {
  sessionStorage.setItem('nexus_user', JSON.stringify(user));
};

// ── Auth API calls ────────────────────────────────────────────
export const authAPI = {
  sendCode: (fullName, identifier, method = 'email') =>
    api.post('/auth/send-code', null, {
      params: { full_name: fullName, identifier, method }
    }),

  register: (data) =>
    api.post('/auth/register', data),

  login: (identifier, password) =>
    api.post('/auth/login', { identifier, password }),

  logout: () =>
    api.post('/auth/logout'),

  me: () =>
    api.get('/auth/me'),

  refresh: (refreshToken) =>
    api.post('/auth/refresh', { refresh_token: refreshToken }),

  forgotPassword: (identifier, method = 'email') =>
    api.post('/auth/forgot-password', { identifier, method }),

  resetPassword: (identifier, code, newPassword) =>
    api.post('/auth/reset-password', {
      identifier,
      code,
      new_password: newPassword,
    }),

  changePassword: (currentPassword, newPassword) =>
    api.put('/auth/change-password', {
      current_password: currentPassword,
      new_password:     newPassword,
    }),
};

// ── Prices API calls ──────────────────────────────────────────
export const pricesAPI = {
  getLatest: () =>
    api.get('/prices/latest'),

  getHistory: (coin, days = 30) =>
    api.get(`/prices/history/${coin}`, { params: { days } }),
};

// ── Sentiment API calls ───────────────────────────────────────
export const sentimentAPI = {
  getScores: () =>
    api.get('/sentiment/scores'),

  getNews: (coin, limit = 20) =>
    api.get(`/sentiment/news/${coin}`, { params: { limit } }),
};

// ── Anomaly API calls ─────────────────────────────────────────
export const anomalyAPI = {
  getAlerts: () =>
    api.get('/anomaly/alerts'),

  acknowledgeAlert: (alertId) =>
    api.post(`/anomaly/alerts/${alertId}/acknowledge`),

  getModelStatus: () =>
    api.get('/anomaly/status'),

  runDetection: () =>
    api.post('/anomaly/detect'),

  trainModels: () =>
    api.post('/anomaly/train'),
};

// ── Forecast API calls ────────────────────────────────────────
export const forecastAPI = {
  getForecast: (coin, days = 14) =>
    api.get(`/forecast/${coin}`, { params: { days } }),

  getAll: () =>
    api.get('/forecast/all'),

  getCoin: (symbol) =>
    api.get(`/forecast/${symbol}`),

  getStatus: () =>
    api.get('/forecast/status/models'),

  getChartData: (symbol) =>
    api.get(`/forecast/${symbol}/chart-data`),

  train: (symbol) =>
    api.post('/forecast/train', null, {
      params: symbol ? { symbol } : {},
    }),
};

// ── Portfolio API calls ───────────────────────────────────────
export const portfolioAPI = {
  getPortfolio: () =>
    api.get('/portfolio'),

  optimize: (strategy = 'max_sharpe') =>
    api.post('/optimization/optimize', { strategy }),

  getMetrics: () =>
    api.get('/portfolio/metrics'),

  addHolding: (data) =>
    api.post('/portfolio/holdings', data),

  updateHolding: (id, data) =>
    api.put(`/portfolio/holdings/${id}`, data),

  deleteHolding: (id) =>
    api.delete(`/portfolio/holdings/${id}`),
};

// ── Users API calls ───────────────────────────────────────────
export const usersAPI = {
  getMe: () =>
    api.get('/users/me'),

  updateMe: (fullName) =>
    api.put('/users/me', null, { params: { full_name: fullName } }),
};

// ── Exchange API calls ────────────────────────────────────────
export const exchangeAPI = {
  connect: (apiKey, secretKey) =>
    api.post('/exchange/connect', { api_key: apiKey, secret_key: secretKey }),

  getStatus: () =>
    api.get('/exchange/status'),

  disconnect: () =>
    api.delete('/exchange/disconnect'),

  getBalances: () =>
    api.get('/exchange/balances'),

  getPrices: () =>
    api.get('/exchange/prices'),

  getOpenOrders: () =>
    api.get('/exchange/open-orders'),

  getTradeHistory: (symbol, limit = 20) =>
    api.get(`/exchange/trades/${symbol}`, { params: { limit } }),

  getOrders: (limit = 50) =>
    api.get('/exchange/orders', { params: { limit } }),

  placeOrder: (data) =>
    api.post('/exchange/orders', data),

  cancelOrder: (orderId) =>
    api.delete(`/exchange/orders/${orderId}`),
};

// ── Plan API calls ────────────────────────────────────────────
export const planAPI = {
  getMyPlan: () => api.get('/users/my-plan'),
};

// ── Optimization API calls ────────────────────────────────────
export const optimizationAPI = {
  optimize: (strategy = 'max_sharpe') =>
    api.post('/optimization/optimize', { strategy }),

  getStrategies: () =>
    api.get('/optimization/strategies'),

  getFrontier: (symbols) =>
    api.get('/optimization/frontier', symbols ? { params: { symbols: symbols.join(',') } } : {}),

  getRisk: (symbol) =>
    api.get(`/optimization/risk/${symbol}`),

  custom: (symbols, strategy = 'max_sharpe') =>
    api.post('/optimization/custom', null, { params: { symbols, strategy } }),
};

// ── AI Signals API calls ──────────────────────────────────────
export const signalsAPI = {
  getLatest: () =>
    api.get('/signals/latest'),

  getCoin: (symbol) =>
    api.get(`/signals/${symbol}`),

  getBreakdown: (symbol) =>
    api.get(`/signals/${symbol}/breakdown`),
};

// ── Decision Engine API calls ─────────────────────────────────
export const decisionAPI = {
  analyzeTrade: (body) =>
    api.post('/decision/analyze-trade', body),

  getAnalogues: (symbol, params) =>
    api.get(`/decision/analogues/${symbol}`, { params }),

  getSummary: () =>
    api.get('/decision/summary'),

  getMarketContext: (symbol) =>
    api.get(`/decision/market-context/${symbol}`),
};

// ── Upgrade API calls ─────────────────────────────────────────
export const upgradeAPI = {
  requestUpgrade: (requestedRole) =>
    api.post('/upgrade/request', { requested_role: requestedRole }),

  getMyRequest: () =>
    api.get('/upgrade/my-request'),

  getAllRequests: (status = 'pending') =>
    api.get('/upgrade/all', { params: { status_filter: status } }),

  reviewRequest: (id, status, adminNote) =>
    api.post(`/upgrade/${id}/review`, { status, admin_note: adminNote }),
};

// ── Enterprise API calls ──────────────────────────────────────
export const enterpriseAPI = {
  contact: (data) => api.post('/enterprise/contact', data),
};

export default api;
