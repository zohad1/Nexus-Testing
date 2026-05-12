import { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import usePlanStore from '../../store/usePlanStore';
import Sidebar from './Sidebar';
import TopBar from './TopBar';
import TickerBar from './TickerBar';
import RightAlertsPanel from './RightAlertsPanel';
import NotificationDrawer from '../notifications/NotificationDrawer';
import ToastContainer from '../notifications/ToastContainer';
import './AppLayout.css';

export default function AppLayout({ children }) {
  const [alertsPanelOpen, setAlertsPanelOpen] = useState(true);
  const toggleAlertsPanel = () => setAlertsPanelOpen(p => !p);
  const location = useLocation();

  useEffect(() => {
    // Refresh plan on every navigation — catches role changes made by admin
    const { refreshPlan } = usePlanStore.getState();
    refreshPlan();
  }, [location.pathname]);

  // Auto-close live alerts panel when on the anomaly or alerts page
  useEffect(() => {
    if (
      location.pathname === '/app/anomaly' ||
      location.pathname === '/app/alerts'
    ) {
      setAlertsPanelOpen(false);
    }
  }, [location.pathname]);

  return (
    <div className="app-shell">
      <div className="ticker-bar-row">
        <TickerBar />
      </div>
      <Sidebar />
      <TopBar
        alertsPanelOpen={alertsPanelOpen}
        onToggleAlerts={toggleAlertsPanel}
      />
      <main className="app-main">
        <div className="app-main-inner">
          {children}
        </div>
      </main>
      <RightAlertsPanel
        isOpen={alertsPanelOpen}
        onToggle={toggleAlertsPanel}
      />
      <NotificationDrawer />
      <ToastContainer />
    </div>
  );
}
