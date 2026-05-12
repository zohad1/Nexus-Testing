import { useState } from 'react';
import { Outlet, useLocation, Navigate, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import AdminSidebar from './AdminSidebar';
import AdminTopBar from './AdminTopBar';
import ToastContainer from '../ui/ToastContainer';
import { pageVariants } from '../../lib/animations';
import { getToken, getAdminUser, clearToken } from '../../lib/api';

export default function AdminLayout() {
  const navigate = useNavigate();
  const token    = getToken();
  const user     = getAdminUser();
  const [sidebarExpanded, setSidebarExpanded] = useState(true);
  const location = useLocation();

  if (!token || !user || user.role !== 'admin') return <Navigate to="/login" replace />;

  function handleSignOut() {
    clearToken();
    navigate('/login');
  }

  const sidebarWidth = sidebarExpanded ? 240 : 64;

  return (
    <div style={{ display: 'flex', height: '100vh', background: 'var(--bg-page)' }}>
      <AdminSidebar
        isExpanded={sidebarExpanded}
        onToggle={() => setSidebarExpanded(p => !p)}
      />

      <div style={{
        flex: 1,
        marginLeft: sidebarWidth,
        display: 'flex',
        flexDirection: 'column',
        transition: 'margin-left 0.22s',
        minWidth: 0,
      }}>
        <AdminTopBar
          onMenuToggle={() => setSidebarExpanded(p => !p)}
          user={user}
          onSignOut={handleSignOut}
        />

        <main style={{
          flex: 1,
          marginTop: 56,
          overflowY: 'auto',
          overflowX: 'hidden',
          padding: 24,
          background: 'var(--bg-page)',
        }}>
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              variants={pageVariants}
              initial="initial"
              animate="animate"
              exit="exit"
            >
              <Outlet />
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      <ToastContainer />
    </div>
  );
}
