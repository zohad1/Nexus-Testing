import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

// ── Admin API instance ─────────────────────────────────────────────────────
const adminApi = axios.create({
  baseURL: API_URL,
  timeout: 20000,
  headers: { 'Content-Type': 'application/json' },
});

// ── Token helpers ──────────────────────────────────────────────────────────
export const getToken = () =>
  localStorage.getItem('nexus_admin_token');

export const setToken = (token) =>
  localStorage.setItem('nexus_admin_token', token);

export const clearToken = () => {
  localStorage.removeItem('nexus_admin_token');
  localStorage.removeItem('nexus_admin_user');
};

export const getAdminUser = () => {
  const u = localStorage.getItem('nexus_admin_user');
  return u ? JSON.parse(u) : null;
};

export const setAdminUser = (user) =>
  localStorage.setItem('nexus_admin_user', JSON.stringify(user));

// ── Request interceptor ────────────────────────────────────────────────────
adminApi.interceptors.request.use(
  (config) => {
    const token = getToken();
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
  },
  (error) => Promise.reject(error)
);

// ── Response interceptor ───────────────────────────────────────────────────
adminApi.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error?.response?.status === 401) {
      clearToken();
      window.location.href = '/login';
    }
    if (error?.response?.status === 403) {
      console.error('Admin access required');
    }
    return Promise.reject(error);
  }
);

// ── Auth API ───────────────────────────────────────────────────────────────
export const authAPI = {
  login: (identifier, password) =>
    adminApi.post('/auth/login', { identifier, password }),
  me: () =>
    adminApi.get('/auth/me'),
  logout: () =>
    adminApi.post('/auth/logout'),
};

// ── Admin Dashboard API ────────────────────────────────────────────────────
export const dashboardAPI = {
  getStats: (period = 'today') =>
    adminApi.get('/admin/stats', { params: { period } }),
  getLegacyStats: () =>
    adminApi.get('/admin/dashboard-stats'),
  getSystemHealth: () =>
    adminApi.get('/admin/system/health'),
  triggerJob: (jobId) =>
    adminApi.post('/admin/system/trigger-job', null, {
      params: { job_id: jobId }
    }),
};

// ── Admin Actions API ──────────────────────────────────────────────────────
export const actionsAPI = {
  fetchPrices:    () => adminApi.post('/admin/actions/fetch-prices'),
  processNews:    () => adminApi.post('/admin/actions/process-news'),
  runAnomaly:     () => adminApi.post('/admin/actions/run-anomaly'),
  retrainModels:  () => adminApi.post('/admin/actions/retrain-models'),
};

// ── Users API ──────────────────────────────────────────────────────────────
export const usersAPI = {
  getAll: (params) =>
    adminApi.get('/admin/users', { params }),
  getById: (id) =>
    adminApi.get(`/admin/users/${id}`),
  changeRole: (id, newRole) =>
    adminApi.put(`/admin/users/${id}/role`, null, {
      params: { new_role: newRole }
    }),
  toggleStatus: (id) =>
    adminApi.put(`/admin/users/${id}/toggle-status`),
  deleteUser: (id) =>
    adminApi.delete(`/admin/users/${id}`),
  createUser: (data) =>
    adminApi.post('/admin/users', data),
};

// ── Audit API ──────────────────────────────────────────────────────────────
export const auditAPI = {
  getLogs: (params) =>
    adminApi.get('/admin/audit-logs', { params }),
};

// ── AI Models API ──────────────────────────────────────────────────────────
export const aiAPI = {
  getStatus: () =>
    adminApi.get('/admin/ai-models/status'),
  retrain: (modelName) =>
    adminApi.post(`/admin/ai-models/retrain/${modelName}`),
  downloadModel: (modelName) =>
    `${API_URL}/admin/ai-models/download/${modelName}`,
};

// ── Data Monitor API ───────────────────────────────────────────────────────
export const dataAPI = {
  getPrices: (params) =>
    adminApi.get('/admin/data/prices', { params }),
  getNews: (params) =>
    adminApi.get('/admin/data/news', { params }),
  getAlerts: (params) =>
    adminApi.get('/admin/data/alerts', { params }),
};

// ── Prices API (from main endpoints) ──────────────────────────────────────
export const pricesAPI = {
  getLatest: () =>
    adminApi.get('/prices/latest'),
};

// ── Anomaly API ────────────────────────────────────────────────────────────
export const anomalyAPI = {
  getStats: () =>
    adminApi.get('/anomaly/alerts/stats'),
  getAlerts: (params) =>
    adminApi.get('/anomaly/alerts', { params }),
  acknowledge: (id) =>
    adminApi.post(`/anomaly/alerts/${id}/acknowledge`),
  acknowledgeAll: () =>
    adminApi.post('/anomaly/alerts/acknowledge-all'),
};

// ── Notifications API ─────────────────────────────────────────────────────
export const notificationsAPI = {
  getCount: () =>
    adminApi.get('/admin/notifications/count'),
  getAll: (params) =>
    adminApi.get('/admin/notifications', { params }),
  resolveAnomaly: (id) =>
    adminApi.post(`/admin/notifications/resolve-anomaly/${id}`),
  approveUpgrade: (id) =>
    adminApi.post(`/admin/notifications/approve-upgrade/${id}`),
  rejectUpgrade: (id) =>
    adminApi.post(`/admin/notifications/reject-upgrade/${id}`),
};

// ── Upgrade Requests API ───────────────────────────────────────────────────
export const upgradeAPI = {
  getAll: (statusFilter = 'all') =>
    adminApi.get('/upgrade/all', { params: { status_filter: statusFilter } }),
  review: (id, status, adminNote = null) =>
    adminApi.post(`/upgrade/${id}/review`, { status, admin_note: adminNote }),
};

export default adminApi;
