import { createContext, useContext, useState, useEffect } from 'react';

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const [theme,         setTheme]         = useState(() => localStorage.getItem('nexus_theme')          || 'light');
  const [fontSize,      setFontSize]      = useState(() => localStorage.getItem('nexus_font_size')       || 'medium');
  const [compactMode,   setCompactMode]   = useState(() => localStorage.getItem('nexus_compact')         === 'true');
  const [animations,    setAnimations]    = useState(() => localStorage.getItem('nexus_animations')      !== 'false');
  const [chartTooltips, setChartTooltips] = useState(() => localStorage.getItem('nexus_chart_tooltips')  !== 'false');
  const [chartStyle,    setChartStyle]    = useState(() => localStorage.getItem('nexus_chart_style')     || 'line');
  const [resolvedTheme, setResolvedTheme] = useState('light');

  // Resolve system theme
  useEffect(() => {
    const resolve = () => {
      if (theme === 'system') {
        setResolvedTheme(window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
      } else {
        setResolvedTheme(theme);
      }
    };
    resolve();
    if (theme === 'system') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      mq.addEventListener('change', resolve);
      return () => mq.removeEventListener('change', resolve);
    }
  }, [theme]);

  // Apply CSS variables to :root
  useEffect(() => {
    const root = document.documentElement;
    const dark = resolvedTheme === 'dark';

    if (dark) {
      root.style.setProperty('--bg-base',       '#0A0A0A');
      root.style.setProperty('--bg-primary',    '#0A0A0A');
      root.style.setProperty('--bg-secondary',  '#111111');
      root.style.setProperty('--bg-tertiary',   '#1A1A1A');
      root.style.setProperty('--bg-surface',    '#111111');
      root.style.setProperty('--bg-hover',      '#1F1F1F');
      root.style.setProperty('--bg-card',       '#111111');
      root.style.setProperty('--bg-elevated',   '#161616');

      root.style.setProperty('--border-color',  'rgba(255,255,255,0.08)');
      root.style.setProperty('--border-subtle', 'rgba(255,255,255,0.06)');
      root.style.setProperty('--border-base',   'rgba(255,255,255,0.08)');
      root.style.setProperty('--border-strong', 'rgba(255,255,255,0.15)');

      root.style.setProperty('--text-primary',   '#FFFFFF');
      root.style.setProperty('--text-secondary', '#A1A1AA');
      root.style.setProperty('--text-tertiary',  '#71717A');
      root.style.setProperty('--text-muted',     '#52525B');
      root.style.setProperty('--text-disabled',  '#3F3F46');

      root.style.setProperty('--accent-green', '#22C55E');
      root.style.setProperty('--accent-red',   '#EF4444');
      root.style.setProperty('--accent-blue',  '#FFFFFF');
      root.style.setProperty('--positive',     '#22C55E');
      root.style.setProperty('--negative',     '#EF4444');

      root.style.setProperty('--sidebar-bg',     '#0D0D0D');
      root.style.setProperty('--sidebar-border', 'rgba(255,255,255,0.07)');
      root.style.setProperty('--sidebar-hover',  'rgba(255,255,255,0.06)');
      root.style.setProperty('--sidebar-active', 'rgba(255,255,255,0.92)');

      root.style.setProperty('--input-bg',     '#1A1A1A');
      root.style.setProperty('--input-border', 'rgba(255,255,255,0.12)');
      root.style.setProperty('--nav-bg',       '#0D0D0D');
      root.style.setProperty('--shadow',       '0 4px 24px rgba(0,0,0,0.5)');

      root.style.setProperty('--btn-primary-bg', '#FFFFFF');
      root.style.setProperty('--btn-primary-fg', '#0A0A0A');

      root.style.setProperty('--card-bg',     '#111111');
      root.style.setProperty('--card-border', 'rgba(255,255,255,0.07)');

      // Override positive/negative backgrounds for dark
      root.style.setProperty('--positive-bg',     'rgba(34,197,94,0.1)');
      root.style.setProperty('--positive-border', 'rgba(34,197,94,0.2)');
      root.style.setProperty('--negative-bg',     'rgba(239,68,68,0.1)');
      root.style.setProperty('--negative-border', 'rgba(239,68,68,0.2)');
    } else {
      root.style.setProperty('--bg-base',       '#F8F9FA');
      root.style.setProperty('--bg-primary',    '#F8F9FA');
      root.style.setProperty('--bg-secondary',  '#FFFFFF');
      root.style.setProperty('--bg-tertiary',   '#F1F3F5');
      root.style.setProperty('--bg-surface',    '#FFFFFF');
      root.style.setProperty('--bg-hover',      '#F1F3F5');
      root.style.setProperty('--bg-card',       '#FFFFFF');
      root.style.setProperty('--bg-elevated',   '#FFFFFF');

      root.style.setProperty('--border-color',  'rgba(0,0,0,0.08)');
      root.style.setProperty('--border-subtle', 'rgba(0,0,0,0.06)');
      root.style.setProperty('--border-base',   '#E2E8F0');
      root.style.setProperty('--border-strong', 'rgba(0,0,0,0.15)');

      root.style.setProperty('--text-primary',   '#0A0A0A');
      root.style.setProperty('--text-secondary', '#4B5563');
      root.style.setProperty('--text-tertiary',  '#6B7280');
      root.style.setProperty('--text-muted',     '#9CA3AF');
      root.style.setProperty('--text-disabled',  '#D1D5DB');

      root.style.setProperty('--accent-green', '#16A34A');
      root.style.setProperty('--accent-red',   '#DC2626');
      root.style.setProperty('--accent-blue',  '#0A0A0A');
      root.style.setProperty('--positive',     '#059669');
      root.style.setProperty('--negative',     '#DC2626');

      root.style.setProperty('--sidebar-bg',     '#FFFFFF');
      root.style.setProperty('--sidebar-border', '#E5E7EB');
      root.style.setProperty('--sidebar-hover',  '#F1F3F5');
      root.style.setProperty('--sidebar-active', '#0A0A0A');

      root.style.setProperty('--input-bg',     '#FFFFFF');
      root.style.setProperty('--input-border', 'rgba(0,0,0,0.12)');
      root.style.setProperty('--nav-bg',       '#FFFFFF');
      root.style.setProperty('--shadow',       '0 4px 24px rgba(0,0,0,0.08)');

      root.style.setProperty('--btn-primary-bg', '#0A0A0A');
      root.style.setProperty('--btn-primary-fg', '#FFFFFF');

      root.style.setProperty('--card-bg',     '#FFFFFF');
      root.style.setProperty('--card-border', 'rgba(0,0,0,0.08)');

      root.style.setProperty('--positive-bg',     'rgba(22,163,74,0.08)');
      root.style.setProperty('--positive-border', 'rgba(22,163,74,0.2)');
      root.style.setProperty('--negative-bg',     'rgba(220,38,38,0.08)');
      root.style.setProperty('--negative-border', 'rgba(220,38,38,0.2)');
    }

    // Font size
    const fontSizeMap = {
      small:  { base: '13px', sm: '11px', lg: '15px', xl: '18px', h1: '20px' },
      medium: { base: '14px', sm: '12px', lg: '16px', xl: '20px', h1: '22px' },
      large:  { base: '16px', sm: '13px', lg: '18px', xl: '24px', h1: '26px' },
    };
    const fs = fontSizeMap[fontSize] || fontSizeMap.medium;
    root.style.setProperty('--font-base', fs.base);
    root.style.setProperty('--font-sm',   fs.sm);
    root.style.setProperty('--font-lg',   fs.lg);
    root.style.setProperty('--font-xl',   fs.xl);
    root.style.setProperty('--font-h1',   fs.h1);
    root.style.fontSize = fs.base;

    // Compact mode
    const sp = compactMode
      ? { xs: '4px', sm: '8px', md: '12px', lg: '16px', xl: '20px', card: '12px 16px' }
      : { xs: '6px', sm: '12px', md: '16px', lg: '24px', xl: '32px', card: '20px 24px' };
    root.style.setProperty('--spacing-xs',   sp.xs);
    root.style.setProperty('--spacing-sm',   sp.sm);
    root.style.setProperty('--spacing-md',   sp.md);
    root.style.setProperty('--spacing-lg',   sp.lg);
    root.style.setProperty('--spacing-xl',   sp.xl);
    root.style.setProperty('--card-padding', sp.card);

    // Animations
    root.style.setProperty('--transition',      animations ? 'all 0.15s ease' : 'none');
    root.style.setProperty('--transition-slow', animations ? 'all 0.3s ease'  : 'none');

    // Data attributes for CSS selectors
    root.setAttribute('data-theme',   resolvedTheme);
    root.setAttribute('data-font',    fontSize);
    root.setAttribute('data-compact', String(compactMode));
  }, [resolvedTheme, fontSize, compactMode, animations]);

  const updateTheme         = (v) => { setTheme(v);         localStorage.setItem('nexus_theme',          v); };
  const updateFontSize      = (v) => { setFontSize(v);      localStorage.setItem('nexus_font_size',      v); };
  const updateCompact       = (v) => { setCompactMode(v);   localStorage.setItem('nexus_compact',        String(v)); };
  const updateAnimations    = (v) => { setAnimations(v);    localStorage.setItem('nexus_animations',     String(v)); };
  const updateChartTooltips = (v) => { setChartTooltips(v); localStorage.setItem('nexus_chart_tooltips', String(v)); };
  const updateChartStyle    = (v) => { setChartStyle(v);    localStorage.setItem('nexus_chart_style',    v); };

  return (
    <ThemeContext.Provider value={{
      theme,            updateTheme,
      resolvedTheme,
      fontSize,         updateFontSize,
      compactMode,      updateCompact,
      animations,       updateAnimations,
      chartTooltips,    updateChartTooltips,
      chartStyle,       updateChartStyle,
      isDark: resolvedTheme === 'dark',
    }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be inside ThemeProvider');
  return ctx;
}

export default ThemeContext;
