import { AnimatePresence } from 'framer-motion';
import { useToastStore } from '../../store/useToastStore';
import Toast from './Toast';

export default function ToastContainer() {
  const { toasts, removeToast } = useToastStore();
  return (
    <div style={{ position: 'fixed', bottom: 24, right: 24, zIndex: 9999, display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'flex-end', pointerEvents: 'none' }}>
      <AnimatePresence initial={false}>
        {toasts.map(t => <Toast key={t.id} id={t.id} message={t.message} type={t.type} onRemove={removeToast} />)}
      </AnimatePresence>
    </div>
  );
}
