import { create } from 'zustand';

/* ── Toast store ──────────────────────────────────────────────────────────── */
export const useToastStore = create((set) => ({
  toasts: [],
  addToast: (toast) => {
    const id = Date.now() + Math.random();
    set((s) => ({ toasts: [...s.toasts, { ...toast, id }] }));
    return id;
  },
  removeToast: (id) =>
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

/* ── Notification store ───────────────────────────────────────────────────── */
export const useNotificationStore = create((set, get) => ({
  // Drawer state only — real notifications fetched by NotificationDrawer
  notifications: [],   // kept for TopBar badge (synced by drawer on open)
  drawerOpen: false,
  unreadCount: 0,

  openDrawer:   () => set({ drawerOpen: true }),
  closeDrawer:  () => set({ drawerOpen: false }),
  toggleDrawer: () => set((s) => ({ drawerOpen: !s.drawerOpen })),

  // Called by drawer after fetch to keep badge in sync
  setUnreadCount: (count) => set({ unreadCount: count }),
  setNotifications: (notifs) => set({
    notifications:  notifs,
    unreadCount: notifs.filter((n) => !n.is_read).length,
  }),

  // Legacy helpers used by TopBar badge
  markRead:    (id) => set((s) => ({
    notifications: s.notifications.map((n) =>
      n.id === id ? { ...n, is_read: true } : n
    ),
    unreadCount: Math.max(0, s.unreadCount - 1),
  })),
  markAllRead: () => set((s) => ({
    notifications: s.notifications.map((n) => ({ ...n, is_read: true })),
    unreadCount: 0,
  })),
}));
