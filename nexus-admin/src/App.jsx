import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { useAuthStore } from './store/useAuthStore';
import AdminLoginPage     from './pages/AdminLoginPage';
import AdminDashboard     from './pages/AdminDashboard';
import UsersPage          from './pages/UsersPage';
import UserDetailPage     from './pages/UserDetailPage';
import DataMonitorPage    from './pages/DataMonitorPage';
import AIModelsPage       from './pages/AIModelsPage';
import AuditTrailPage     from './pages/AuditTrailPage';
import ReportsPage        from './pages/ReportsPage';
import SystemPage         from './pages/SystemPage';
import NotificationsPage  from './pages/NotificationsPage';
import PortfolioAdminPage    from './pages/PortfolioAdminPage';
import AlertsAdminPage       from './pages/AlertsAdminPage';
import UpgradeRequestsPage   from './pages/UpgradeRequestsPage';
import AdminProfilePage      from './pages/AdminProfilePage';
import AdminLayout           from './components/layout/AdminLayout';

/* ── Auth guard ─────────────────────────────────────────────────────────── */
function ProtectedRoute({ children }) {
  const isAuthenticated = useAuthStore(s => s.isAuthenticated);
  return isAuthenticated ? children : <Navigate to="/login" replace />;
}

/* ── Animated route tree ────────────────────────────────────────────────── */
function AppRoutes() {
  const location = useLocation();
  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        {/* Public */}
        <Route path="/login" element={<AdminLoginPage />} />

        {/* Protected — all rendered inside AdminLayout via <Outlet /> */}
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <AdminLayout />
            </ProtectedRoute>
          }
        >
          <Route index                element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard"     element={<AdminDashboard />} />
          <Route path="users"         element={<UsersPage />} />
          <Route path="users/:id"     element={<UserDetailPage />} />
          <Route path="data"          element={<DataMonitorPage />} />
          <Route path="ai-models"     element={<AIModelsPage />} />
          <Route path="alerts"        element={<AlertsAdminPage />} />
          <Route path="audit"         element={<AuditTrailPage />} />
          <Route path="reports"       element={<ReportsPage />} />
          <Route path="system"        element={<SystemPage />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="portfolio"     element={<PortfolioAdminPage />} />
          <Route path="upgrades"      element={<UpgradeRequestsPage />} />
          <Route path="profile"       element={<AdminProfilePage />} />
        </Route>

        {/* Catch-all → dashboard (or login if not authed — ProtectedRoute handles it) */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AnimatePresence>
  );
}

export default function App() {
  const base = import.meta.env.VITE_ADMIN_BASE ?? '/';
  return (
    <BrowserRouter basename={base}>
      <AppRoutes />
    </BrowserRouter>
  );
}
