import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Briefcase, RefreshCw, User, TrendingUp, TrendingDown } from 'lucide-react';
import { usersAPI, dashboardAPI } from '../lib/api';
import { pageVariants, staggerContainer, staggerItem } from '../lib/animations';
import { useToast } from '../hooks/useToast';

function fmt(n) {
  if (n == null) return '—';
  if (Math.abs(n) >= 1e6) return `$${(n / 1e6).toFixed(2)}M`;
  if (Math.abs(n) >= 1e3) return `$${(n / 1e3).toFixed(1)}K`;
  return `$${(+n).toFixed(2)}`;
}

function pct(n) {
  if (n == null) return '—';
  const v = +n;
  return `${v >= 0 ? '+' : ''}${v.toFixed(2)}%`;
}

export default function PortfolioAdminPage() {
  const { toast } = useToast();
  const [stats,       setStats]       = useState(null);
  const [users,       setUsers]       = useState([]);
  const [loading,     setLoading]     = useState(true);
  const [loadingPort, setLoadingPort] = useState(false);
  const [portfolios,  setPortfolios]  = useState([]);

  useEffect(() => { load(); }, []);

  async function load() {
    setLoading(true);
    try {
      const [statsRes, usersRes] = await Promise.all([
        dashboardAPI.getStats(),
        usersAPI.getAll({ page: 1, page_size: 100 }),
      ]);
      setStats(statsRes.data.portfolio);
      const allUsers = usersRes.data.users ?? [];
      setUsers(allUsers);
      await loadPortfolios(allUsers);
    } catch (err) {
      console.error('Portfolio admin load failed:', err);
      toast.error('Failed to load portfolio data');
    } finally {
      setLoading(false);
    }
  }

  async function loadPortfolios(userList) {
    setLoadingPort(true);
    const usersWithPortfolio = userList.filter(u => u.role !== 'admin');
    const results = await Promise.allSettled(
      usersWithPortfolio.map(u => usersAPI.getById(u.id))
    );
    const items = results
      .map((r, i) => {
        if (r.status !== 'fulfilled') return null;
        const d = r.value.data;
        if (!d.portfolio?.exists) return null;
        return {
          user:     usersWithPortfolio[i],
          portfolio: d.portfolio,
          holdings:  d.holdings ?? [],
        };
      })
      .filter(Boolean);
    setPortfolios(items);
    setLoadingPort(false);
  }

  const totalValue = portfolios.reduce((s, p) => s + (p.portfolio.total_value ?? 0), 0);

  return (
    <motion.div variants={pageVariants} initial="initial" animate="animate" exit="exit" style={{ padding: 24 }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 28 }}>
        <div>
          <h1 style={{ fontSize: 26, fontWeight: 700, color: '#0A0A0A', margin: '0 0 6px', fontFamily: 'var(--font-display, Syne, sans-serif)' }}>
            Portfolio Overview
          </h1>
          <p style={{ fontSize: 14, color: '#4B5563', margin: 0 }}>
            All user portfolios and holdings across the platform
          </p>
        </div>
        <button
          onClick={load}
          disabled={loading}
          style={{
            display: 'flex', alignItems: 'center', gap: 5,
            padding: '8px 14px', background: 'none', border: '1px solid var(--border-base)',
            borderRadius: 'var(--radius-md)', fontSize: 12, cursor: loading ? 'not-allowed' : 'pointer',
            color: 'var(--text-secondary)', fontFamily: 'inherit',
          }}
          onMouseEnter={e => { if (!loading) e.currentTarget.style.background = 'var(--bg-hover)'; }}
          onMouseLeave={e => { e.currentTarget.style.background = 'none'; }}
        >
          <RefreshCw size={12} style={{ animation: loading ? 'spin 1s linear infinite' : 'none' }} />
          Refresh
        </button>
      </div>

      {/* Summary stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px,1fr))', gap: 14, marginBottom: 24 }}>
        {[
          { label: 'Portfolios',    value: loading ? '…' : (stats?.portfolios ?? portfolios.length) },
          { label: 'Holdings',      value: loading ? '…' : (stats?.holdings   ?? portfolios.reduce((s, p) => s + p.holdings.length, 0)) },
          { label: 'Platform AUM',  value: loading ? '…' : fmt(totalValue) },
          { label: 'Avg Portfolio', value: loading || portfolios.length === 0 ? '…' : fmt(totalValue / portfolios.length) },
        ].map(s => (
          <div key={s.label} style={{ background: '#FFFFFF', border: '1px solid var(--border-subtle)', borderRadius: 8, padding: '14px 18px' }}>
            <div style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>{s.label}</div>
            <div style={{ fontSize: 22, fontWeight: 700, color: 'var(--text-primary)', fontFamily: 'var(--font-mono)' }}>{s.value}</div>
          </div>
        ))}
      </div>

      {/* Loading state */}
      {(loading || loadingPort) && (
        <div style={{ textAlign: 'center', padding: 60, color: '#9CA3AF' }}>
          {loading ? 'Loading portfolio data…' : 'Loading individual portfolios…'}
        </div>
      )}

      {/* Empty */}
      {!loading && !loadingPort && portfolios.length === 0 && (
        <div style={{ textAlign: 'center', padding: 60, background: '#F8F9FA', borderRadius: 8, border: '1px solid rgba(0,0,0,0.06)' }}>
          <Briefcase size={36} color="#D1D5DB" style={{ marginBottom: 12 }} />
          <div style={{ fontSize: 15, fontWeight: 600, color: '#0A0A0A', marginBottom: 6 }}>No portfolios found</div>
          <div style={{ fontSize: 13, color: '#4B5563' }}>Users haven't created portfolios yet.</div>
        </div>
      )}

      {/* Portfolio cards */}
      {!loading && !loadingPort && portfolios.length > 0 && (
        <motion.div variants={staggerContainer} initial="initial" animate="animate"
          style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px,1fr))', gap: 16 }}>
          {portfolios.map(({ user, portfolio, holdings }) => {
            const pnl    = portfolio.total_gain_loss;
            const pnlPct = portfolio.total_gain_loss_pct;
            return (
              <motion.div key={user.id} variants={staggerItem} style={{
                background: '#FFFFFF', border: '1px solid var(--border-subtle)',
                borderRadius: 10, padding: 20,
              }}>
                {/* User row */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
                  <div style={{
                    width: 36, height: 36, borderRadius: '50%', background: '#0A0A0A',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                  }}>
                    <span style={{ fontSize: 13, fontWeight: 700, color: '#FFFFFF', fontFamily: 'var(--font-mono)' }}>
                      {(user.full_name || user.email || '?')[0].toUpperCase()}
                    </span>
                  </div>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 600, color: '#0A0A0A' }}>{user.full_name || '—'}</div>
                    <div style={{ fontSize: 11, color: '#4B5563', fontFamily: 'var(--font-mono)' }}>{user.email}</div>
                  </div>
                  <span style={{
                    marginLeft: 'auto', fontSize: 10, fontWeight: 700, fontFamily: 'var(--font-mono)',
                    background: '#F1F3F5', color: '#4B5563', borderRadius: 4, padding: '2px 8px', textTransform: 'uppercase',
                  }}>{user.role}</span>
                </div>

                {/* Portfolio metrics */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px 16px', marginBottom: 14 }}>
                  <div>
                    <div style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 3 }}>Total Value</div>
                    <div style={{ fontSize: 17, fontWeight: 700, color: '#0A0A0A', fontFamily: 'var(--font-mono)' }}>{fmt(portfolio.total_value)}</div>
                  </div>
                  <div>
                    <div style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 3 }}>P&L</div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      {pnl != null && (pnl >= 0 ? <TrendingUp size={13} color="#16A34A" /> : <TrendingDown size={13} color="#DC2626" />)}
                      <span style={{ fontSize: 14, fontWeight: 700, fontFamily: 'var(--font-mono)', color: pnl == null ? 'var(--text-muted)' : pnl >= 0 ? '#16A34A' : '#DC2626' }}>
                        {pnl != null ? `${fmt(Math.abs(pnl))} (${pct(pnlPct)})` : '—'}
                      </span>
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 3 }}>Holdings</div>
                    <div style={{ fontSize: 14, fontWeight: 600, color: '#0A0A0A', fontFamily: 'var(--font-mono)' }}>{holdings.length}</div>
                  </div>
                  <div>
                    <div style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 3 }}>Created</div>
                    <div style={{ fontSize: 11, color: '#4B5563', fontFamily: 'var(--font-mono)' }}>
                      {portfolio.created_at ? new Date(portfolio.created_at).toLocaleDateString() : '—'}
                    </div>
                  </div>
                </div>

                {/* Top holdings */}
                {holdings.length > 0 && (
                  <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 12 }}>
                    <div style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>Top Holdings</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {holdings.slice(0, 6).map(h => (
                        <span key={h.symbol} style={{
                          background: '#0A0A0A', color: '#FFFFFF',
                          borderRadius: 4, padding: '2px 8px',
                          fontSize: 10, fontFamily: 'var(--font-mono)', fontWeight: 700,
                        }}>{h.symbol}</span>
                      ))}
                      {holdings.length > 6 && (
                        <span style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', padding: '2px 4px' }}>
                          +{holdings.length - 6} more
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </motion.div>
            );
          })}
        </motion.div>
      )}

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </motion.div>
  );
}
