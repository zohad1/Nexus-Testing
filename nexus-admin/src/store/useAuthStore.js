import { create } from 'zustand';

export const useAuthStore = create((set) => ({
  admin: JSON.parse(localStorage.getItem('nexus_admin_user') || 'null'),
  token: localStorage.getItem('nexus_admin_token') || null,
  isAuthenticated: !!localStorage.getItem('nexus_admin_token'),

  login: (admin, token) => {
    localStorage.setItem('nexus_admin_token', token);
    localStorage.setItem('nexus_admin_user', JSON.stringify(admin));
    set({ admin, token, isAuthenticated: true });
  },

  logout: () => {
    localStorage.removeItem('nexus_admin_token');
    localStorage.removeItem('nexus_admin_user');
    set({ admin: null, token: null, isAuthenticated: false });
    const base = import.meta.env.VITE_ADMIN_BASE ?? '/';
    window.location.href = base.replace(/\/$/, '') + '/login';
  },
}));
