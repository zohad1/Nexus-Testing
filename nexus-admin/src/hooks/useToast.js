import { useToastStore } from '../store/useToastStore';

export function useToast() {
  const addToast = useToastStore((s) => s.addToast);

  return {
    toast: {
      success: (message) => addToast({ type: 'success', message }),
      error:   (message) => addToast({ type: 'error',   message }),
      warning: (message) => addToast({ type: 'warning', message }),
      info:    (message) => addToast({ type: 'info',    message }),
    },
  };
}
