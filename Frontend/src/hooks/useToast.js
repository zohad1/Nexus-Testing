import { useToastStore } from '../store/notificationStore';

export function useToast() {
  const { addToast, removeToast } = useToastStore();

  function make(type, title, message, opts = {}) {
    return addToast({ type, title, message, critical: opts.critical ?? false });
  }

  return {
    toast: {
      success: (title, message, opts)  => make('success', title, message, opts),
      error:   (title, message, opts)  => make('error',   title, message, opts),
      warning: (title, message, opts)  => make('warning', title, message, opts),
      info:    (title, message, opts)  => make('info',    title, message, opts),
    },
    removeToast,
  };
}
