import { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle, XCircle, AlertTriangle, Info, X } from 'lucide-react';
import { useToastStore } from '../../store/notificationStore';

const TYPE_CONFIG = {
  success: { color: '#16A34A', Icon: CheckCircle },
  error:   { color: '#DC2626', Icon: XCircle },
  warning: { color: '#D97706', Icon: AlertTriangle },
  info:    { color: '#0A0A0A', Icon: Info },
};

function Toast({ toast }) {
  const removeToast = useToastStore((s) => s.removeToast);
  const cfg = TYPE_CONFIG[toast.type] ?? TYPE_CONFIG.info;
  const Icon = cfg.Icon;

  useEffect(() => {
    if (toast.critical) return;
    const t = setTimeout(() => removeToast(toast.id), 4000);
    return () => clearTimeout(t);
  }, [toast.id, toast.critical, removeToast]);

  return (
    <motion.div
      layout
      initial={{ x: 60, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: 60, opacity: 0 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      style={{
        background: '#FFFFFF',
        border: '1px solid rgba(0,0,0,0.1)',
        borderLeft: `3px solid ${cfg.color}`,
        borderRadius: 8,
        boxShadow: '0 4px 16px rgba(0,0,0,0.08)',
        padding: '14px 16px',
        minWidth: 300,
        maxWidth: 380,
        display: 'flex',
        alignItems: 'flex-start',
        gap: 10,
        pointerEvents: 'all',
      }}
    >
      <Icon size={16} color={cfg.color} style={{ flexShrink: 0, marginTop: 1 }} />

      <div style={{ flex: 1, minWidth: 0 }}>
        {toast.title && (
          <div style={{ fontSize: 13, fontWeight: 600, color: '#0A0A0A', marginBottom: toast.message ? 2 : 0 }}>
            {toast.title}
          </div>
        )}
        {toast.message && (
          <div style={{ fontSize: 12, color: '#4B5563', lineHeight: 1.4 }}>{toast.message}</div>
        )}
      </div>

      <button
        onClick={() => removeToast(toast.id)}
        style={{
          background: 'none', border: 'none', cursor: 'pointer',
          color: '#9CA3AF', padding: 0, flexShrink: 0, lineHeight: 1,
        }}
      >
        <X size={14} />
      </button>
    </motion.div>
  );
}

export default function ToastContainer() {
  const toasts = useToastStore((s) => s.toasts);

  return (
    <div style={{
      position: 'fixed', bottom: 24, right: 24,
      zIndex: 9999, pointerEvents: 'none',
      display: 'flex', flexDirection: 'column', gap: 8,
      alignItems: 'flex-end',
    }}>
      <AnimatePresence initial={false}>
        {toasts.map((t) => (
          <Toast key={t.id} toast={t} />
        ))}
      </AnimatePresence>
    </div>
  );
}
