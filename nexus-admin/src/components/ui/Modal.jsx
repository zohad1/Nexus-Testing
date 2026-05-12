import * as Dialog from '@radix-ui/react-dialog';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';

const SIZE_MAP = { sm: 400, md: 520, lg: 680 };

export default function Modal({ open, onClose, title, description, children, size = 'md' }) {
  const width = SIZE_MAP[size] ?? SIZE_MAP.md;
  return (
    <Dialog.Root open={open} onOpenChange={v => !v && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', zIndex: 1000 }} />
        <Dialog.Content asChild>
          <AnimatePresence>
            {open && (
              <motion.div
                initial={{ opacity: 0, scale: 0.96, y: -8 }}
                animate={{ opacity: 1, scale: 1,    y: 0  }}
                exit={{    opacity: 0, scale: 0.96, y: -8 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                style={{ position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%,-50%)', width, maxWidth: 'calc(100vw - 32px)', background: '#FFFFFF', borderRadius: 'var(--radius-lg)', boxShadow: '0 20px 60px rgba(0,0,0,0.15)', zIndex: 1001, outline: 'none' }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '20px 24px 16px', borderBottom: '1px solid var(--border-subtle)' }}>
                  <div>
                    <Dialog.Title style={{ margin: 0, fontSize: 17, fontWeight: 700, color: 'var(--text-primary)', fontFamily: 'var(--font-display)' }}>{title}</Dialog.Title>
                    {description && <Dialog.Description style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-secondary)' }}>{description}</Dialog.Description>}
                  </div>
                  <Dialog.Close asChild>
                    <button style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: 4, borderRadius: 4, lineHeight: 1 }}
                      onMouseEnter={e => e.currentTarget.style.color = 'var(--text-primary)'}
                      onMouseLeave={e => e.currentTarget.style.color = 'var(--text-muted)'}>
                      <X size={18} />
                    </button>
                  </Dialog.Close>
                </div>
                <div style={{ padding: '20px 24px 24px' }}>{children}</div>
              </motion.div>
            )}
          </AnimatePresence>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
