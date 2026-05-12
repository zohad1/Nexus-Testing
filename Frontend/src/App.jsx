import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import ErrorBoundary from './components/ErrorBoundary';

import TechnicalAnalysisPage    from './pages/TechnicalAnalysisPage';
import AISignalsPage            from './pages/AISignalsPage';
import LandingPage              from './pages/LandingPage';
import LoginPage                from './pages/LoginPage';
import ForgotPasswordPage       from './pages/ForgotPasswordPage';
import GetStartedPage           from './pages/GetStartedPage';
import EnterprisePage           from './pages/EnterprisePage';
import AppLayout                from './components/layout/AppLayout';
import PortfolioManagerDashboard from './pages/PortfolioManagerDashboard';
import MarketHubPage            from './pages/MarketHubPage';
import SentimentPage            from './pages/SentimentPage';
import AnomalyPage              from './pages/AnomalyPage';
import DecisionPage             from './pages/DecisionPage';
import OptimizationPage         from './pages/OptimizationPage';
import ForecastPage             from './pages/ForecastPage';
import TechnicalPage            from './pages/TechnicalPage';
import PortfolioMgmtPage        from './pages/PortfolioMgmtPage';
import ReportsPage              from './pages/ReportsPage';
import AlertsPage               from './pages/AlertsPage';
import AuditPage                from './pages/AuditPage';
import ProfilePage              from './pages/ProfilePage';
import TradingPage              from './pages/TradingPage';
import AboutPage               from './pages/info/AboutPage';
import ContactPage             from './pages/info/ContactPage';
import PrivacyPage             from './pages/info/PrivacyPage';
import TermsPage               from './pages/info/TermsPage';
import SecurityPage            from './pages/info/SecurityPage';
import CompliancePage          from './pages/info/CompliancePage';
import AuthCallbackPage        from './pages/AuthCallbackPage';
import PaymentSuccessPage      from './pages/PaymentSuccessPage';
import RequireFeature          from './components/auth/RequireFeature';
import SettingsLayout          from './pages/settings/SettingsLayout';
import SettingsProfilePage     from './pages/settings/ProfilePage';
import SettingsSecurityPage    from './pages/settings/SecurityPage';
import SettingsNotifsPage      from './pages/settings/NotifsPage';
import SettingsAccountsPage    from './pages/settings/ConnectedAccountsPage';
import SettingsAppearancePage  from './pages/settings/AppearancePage';
import SettingsAlertsPage      from './pages/settings/AlertConfigPage';
import SettingsDataPage        from './pages/settings/PrivacyPage';
import SettingsPlanPage        from './pages/settings/PlanPage';

function wrap(Page) {
  return (
    <AppLayout>
      <ErrorBoundary>
        <Page />
      </ErrorBoundary>
    </AppLayout>
  );
}

function wrapLocked(Page, feature) {
  return (
    <AppLayout>
      <ErrorBoundary>
        <RequireFeature feature={feature}>
          <Page />
        </RequireFeature>
      </ErrorBoundary>
    </AppLayout>
  );
}

function AnimatedRoutes() {
  const location = useLocation();
  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>

        {/* ── Public ──────────────────────────────────────────────── */}
        <Route path="/"               element={<LandingPage />} />
        <Route path="/login"          element={<LoginPage />} />
        <Route path="/get-started"    element={<GetStartedPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/enterprise"  element={<EnterprisePage />} />
        <Route path="/about"         element={<AboutPage />}        />
        <Route path="/contact"       element={<ContactPage />}      />
        <Route path="/privacy"       element={<PrivacyPage />}      />
        <Route path="/terms"         element={<TermsPage />}        />
        <Route path="/security"      element={<SecurityPage />}     />
        <Route path="/compliance"    element={<CompliancePage />}   />
        <Route path="/auth/callback"   element={<AuthCallbackPage />}   />
        <Route path="/payment/success" element={<PaymentSuccessPage />} />

        {/* ── /app/* — canonical sidebar routes ───────────────────── */}
        <Route path="/app/dashboard"    element={wrap(PortfolioManagerDashboard)} />
        <Route path="/app/signals"      element={wrapLocked(AISignalsPage,    'ai_signals')} />
        <Route path="/app/market"       element={wrap(MarketHubPage)} />
        <Route path="/app/sentiment"    element={wrap(SentimentPage)} />
        <Route path="/app/anomaly"      element={wrap(AnomalyPage)} />
        <Route path="/app/decision"     element={wrapLocked(DecisionPage,     'decision_engine')} />
        <Route path="/app/forecast"     element={wrapLocked(ForecastPage,     'forecast')} />
        <Route path="/app/trading"      element={wrapLocked(TradingPage,      'trading_terminal')} />
        <Route path="/app/portfolio"    element={wrap(PortfolioMgmtPage)} />
        <Route path="/app/optimization" element={wrapLocked(OptimizationPage, 'portfolio_optimize')} />
        <Route path="/app/reports"      element={wrapLocked(ReportsPage,      'reports')} />
        <Route path="/app/alerts"       element={wrap(AlertsPage)} />
        <Route path="/app/audit"        element={wrapLocked(AuditPage,        'audit_trail')} />
        <Route path="/app/settings" element={wrap(SettingsLayout)}>
          <Route index                  element={<Navigate to="profile" replace />} />
          <Route path="profile"         element={<SettingsProfilePage />} />
          <Route path="security"        element={<SettingsSecurityPage />} />
          <Route path="notifs"          element={<SettingsNotifsPage />} />
          <Route path="accounts"        element={<SettingsAccountsPage />} />
          <Route path="appearance"      element={<SettingsAppearancePage />} />
          <Route path="alerts"          element={<SettingsAlertsPage />} />
          <Route path="data"            element={<SettingsDataPage />} />
          <Route path="plan"            element={<SettingsPlanPage />} />
        </Route>
        <Route path="/app/profile"      element={wrap(ProfilePage)} />
        {/* /app  → /app/dashboard */}
        <Route path="/app"             element={<Navigate to="/app/dashboard" replace />} />

        {/* ── Legacy redirects (old paths → new /app/* paths) ─────── */}
        <Route path="/dashboard"   element={<Navigate to="/app/dashboard"    replace />} />
        <Route path="/market-hub"  element={<Navigate to="/app/market"       replace />} />
        <Route path="/sentiment"   element={<Navigate to="/app/sentiment"    replace />} />
        <Route path="/risk-anomaly" element={<Navigate to="/app/anomaly"     replace />} />
        <Route path="/decision"    element={<Navigate to="/app/decision"     replace />} />
        <Route path="/forecast"    element={<Navigate to="/app/forecast"     replace />} />
        <Route path="/optimization" element={<Navigate to="/app/optimization" replace />} />
        <Route path="/technical"   element={<Navigate to="/app/dashboard"    replace />} />

      </Routes>
    </AnimatePresence>
  );
}

import { useEffect } from 'react';
import usePlanStore from './store/usePlanStore';

function AppRoot({ children }) {
  useEffect(() => {
    const token = sessionStorage.getItem('nexus_token');
    if (token) {
      const { loadPlan } = usePlanStore.getState();
      loadPlan();
    }

    // Sync plan when token changes in another tab
    const handleStorage = (e) => {
      if (e.key === 'nexus_token') {
        const { clearPlan, loadPlan } = usePlanStore.getState();
        if (!e.newValue) {
          clearPlan();
        } else {
          clearPlan();
          loadPlan();
        }
      }
    };

    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  return children;
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AppRoot>
          <Routes>
            {/* Standalone — no sidebar, opens in new tab from Technical nav item */}
            <Route path="/technical-analysis" element={<TechnicalAnalysisPage />} />
            {/* All other routes */}
            <Route path="/*" element={<AnimatedRoutes />} />
          </Routes>
        </AppRoot>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
