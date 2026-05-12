import { useState } from 'react';
import Modal from './Modal';

export default function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title        = 'Are you sure?',
  message,
  confirmLabel = 'Confirm',
  confirmVariant = 'default',
}) {
  const [loading, setLoading] = useState(false);
  const isDanger = confirmVariant === 'danger';

  async function handleConfirm() {
    setLoading(true);
    try {
      await onConfirm();
      onClose();
    } catch {
      // onConfirm already shows a toast on error — just close
      onClose();
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal open={open} onClose={loading ? () => {} : onClose} title={title} size="sm">
      {message && (
        <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.6, marginBottom: 24 }}>
          {message}
        </p>
      )}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
        <button
          onClick={onClose}
          disabled={loading}
          style={{
            padding: '9px 18px',
            background: 'none',
            border: '1px solid var(--border-base)',
            borderRadius: 'var(--radius-md)',
            fontSize: 13,
            cursor: loading ? 'not-allowed' : 'pointer',
            color: 'var(--text-primary)',
            opacity: loading ? 0.5 : 1,
          }}
        >
          Cancel
        </button>
        <button
          onClick={handleConfirm}
          disabled={loading}
          style={{
            padding: '9px 18px',
            background: isDanger ? 'var(--negative)' : '#0A0A0A',
            color: '#FFFFFF',
            border: 'none',
            borderRadius: 'var(--radius-md)',
            fontSize: 13,
            fontWeight: 600,
            cursor: loading ? 'not-allowed' : 'pointer',
            opacity: loading ? 0.7 : 1,
            display: 'flex',
            alignItems: 'center',
            gap: 7,
            minWidth: 80,
            justifyContent: 'center',
          }}
        >
          {loading ? (
            <>
              <span style={{
                width: 13, height: 13, borderRadius: '50%',
                border: '2px solid rgba(255,255,255,0.3)',
                borderTopColor: '#FFFFFF',
                display: 'inline-block',
                animation: 'cfmSpin 0.7s linear infinite',
              }} />
              Working…
            </>
          ) : confirmLabel}
        </button>
      </div>
      <style>{`@keyframes cfmSpin { to { transform: rotate(360deg); } }`}</style>
    </Modal>
  );
}
