import { Navigate } from 'react-router-dom';
import usePlanStore from '../../store/usePlanStore';

export default function RequireFeature({ feature, children }) {
  const hasFeature = usePlanStore(s => s.hasFeature);
  const loaded     = usePlanStore(s => s.loaded);
  const loadPlan   = usePlanStore(s => s.loadPlan);

  if (!loaded) {
    loadPlan();
    return (
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        minHeight: '60vh',
      }}>
        <div style={{
          width: 32, height: 32,
          border: '3px solid #E5E7EB', borderTopColor: '#0A0A0A',
          borderRadius: '50%', animation: 'rf-spin 0.8s linear infinite',
        }} />
        <style>{`@keyframes rf-spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  if (!hasFeature(feature)) {
    return (
      <Navigate
        to="/app/settings/plan"
        replace
        state={{ lockedFeature: feature }}
      />
    );
  }

  return children;
}
