import { useState, useEffect } from 'react';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

const ROLE_DISPLAY = {
  analyst:           'Analyst',
  trader:            'Trader',
  portfolio_manager: 'Portfolio Manager',
  admin:             'Administrator',
};

function getInitials(fullName) {
  if (!fullName) return '?';
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function parseStoredUser() {
  try {
    const raw = sessionStorage.getItem('nexus_user');
    if (raw) return JSON.parse(raw);
  } catch {}
  return null;
}

export function useCurrentUser() {
  const stored = parseStoredUser();

  const [user, setUser] = useState({
    fullName:  stored?.full_name  || stored?.name || '',
    email:     stored?.email      || '',
    role:      stored?.role       || 'analyst',
    avatarUrl: stored?.avatar_url || null,
  });

  useEffect(() => {
    const token = sessionStorage.getItem('nexus_token');
    if (!token) return;

    let cancelled = false;
    fetch(`${API_URL}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        const fresh = {
          fullName:  data.full_name  || data.name || '',
          email:     data.email      || '',
          role:      data.role       || 'analyst',
          avatarUrl: data.avatar_url || null,
        };
        setUser(fresh);
        // keep sessionStorage in sync
        sessionStorage.setItem('nexus_user', JSON.stringify({
          full_name:  fresh.fullName,
          email:      fresh.email,
          role:       fresh.role,
          avatar_url: fresh.avatarUrl,
        }));
      })
      .catch(() => {});

    return () => { cancelled = true; };
  }, []);

  return {
    ...user,
    initials:    getInitials(user.fullName),
    roleDisplay: ROLE_DISPLAY[user.role] || user.role,
    isAdmin:     user.role === 'admin',
    isTrader:    user.role === 'trader',
    isPM:        user.role === 'portfolio_manager',
  };
}
