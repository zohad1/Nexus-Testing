import { useTheme } from '../../contexts/ThemeContext';
import { Sun, Moon, Monitor, Check } from 'lucide-react';

function ToggleRow({ value, onChange, label, desc, last }) {
  return (
    <div style={{
      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      padding: '13px 0',
      borderBottom: last ? 'none' : '1px solid var(--border-color)',
    }}>
      <div>
        <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>{label}</div>
        {desc && <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>{desc}</div>}
      </div>
      <div
        onClick={() => onChange(!value)}
        style={{
          width: 48, height: 26, borderRadius: 13,
          background: value ? 'var(--btn-primary-bg)' : 'var(--bg-tertiary)',
          border: '1px solid var(--border-color)',
          position: 'relative', cursor: 'pointer', flexShrink: 0,
          transition: 'background 0.2s',
        }}
      >
        <div style={{
          position: 'absolute', top: 3,
          left: value ? 23 : 3,
          width: 18, height: 18, borderRadius: '50%',
          background: value ? 'var(--btn-primary-fg)' : 'var(--text-muted)',
          transition: 'left 0.2s',
          boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
        }} />
      </div>
    </div>
  );
}

const section = {
  background: 'var(--card-bg)',
  border: '1px solid var(--border-color)',
  borderRadius: 10,
  padding: 28,
  marginBottom: 20,
};

const sectionHead = {
  fontSize: 11, fontWeight: 700, color: 'var(--text-muted)',
  textTransform: 'uppercase', letterSpacing: '0.10em',
  fontFamily: "'JetBrains Mono', monospace",
  marginBottom: 20, paddingBottom: 12,
  borderBottom: '1px solid var(--border-color)',
};

export default function AppearancePage() {
  const {
    theme,          updateTheme,
    resolvedTheme,  isDark,
    fontSize,       updateFontSize,
    compactMode,    updateCompact,
    animations,     updateAnimations,
    chartTooltips,  updateChartTooltips,
    chartStyle,     updateChartStyle,
  } = useTheme();

  return (
    <div style={{ maxWidth: 620 }}>

      {/* Header */}
      <div style={{ marginBottom: 28 }}>
        <h1 style={{
          fontSize: 'var(--font-h1)', fontWeight: 800,
          color: 'var(--text-primary)', margin: '0 0 4px',
          fontFamily: "'Syne', sans-serif",
        }}>
          Appearance
        </h1>
        <p style={{ fontSize: 'var(--font-base)', color: 'var(--text-secondary)', margin: 0 }}>
          Customize how NEXUS looks and feels
        </p>
      </div>

      {/* ── Theme ─────────────────────────────────────── */}
      <div style={section}>
        <div style={sectionHead}>Theme</div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
          {[
            { value: 'light',  label: 'Light',  Icon: Sun     },
            { value: 'dark',   label: 'Dark',   Icon: Moon    },
            { value: 'system', label: 'System', Icon: Monitor },
          ].map(opt => {
            const isSelected = theme === opt.value;
            const { Icon }   = opt;
            return (
              <button
                key={opt.value}
                onClick={() => updateTheme(opt.value)}
                style={{
                  padding: 0,
                  border: `2px solid ${isSelected ? 'var(--btn-primary-bg)' : 'var(--border-color)'}`,
                  borderRadius: 10, cursor: 'pointer', background: 'none',
                  overflow: 'hidden', transition: 'border-color 0.15s',
                }}
              >
                {/* Preview */}
                <div style={{
                  height: 90,
                  background: opt.value === 'system'
                    ? 'linear-gradient(135deg, #FFFFFF 50%, #0A0A0A 50%)'
                    : opt.value === 'dark' ? '#0A0A0A' : '#F8F9FA',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  position: 'relative',
                }}>
                  <div style={{
                    width: 80, height: 58, borderRadius: 6,
                    background: opt.value === 'dark' ? '#111111' : opt.value === 'system' ? '#888888' : '#FFFFFF',
                    border: `1px solid ${opt.value === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.08)'}`,
                    padding: 6, display: 'flex', gap: 4,
                  }}>
                    <div style={{ width: 14, background: opt.value === 'dark' ? '#1A1A1A' : '#F1F3F5', borderRadius: 3 }} />
                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 4, paddingTop: 2 }}>
                      {[70, 90, 55, 80].map((w, i) => (
                        <div key={i} style={{
                          height: 3, width: `${w}%`, borderRadius: 2,
                          background: opt.value === 'dark' ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.10)',
                        }} />
                      ))}
                    </div>
                  </div>
                  {isSelected && (
                    <div style={{
                      position: 'absolute', top: 7, right: 7,
                      width: 22, height: 22, borderRadius: '50%',
                      background: 'var(--btn-primary-bg)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}>
                      <Check size={12} color="var(--btn-primary-fg)" strokeWidth={3} />
                    </div>
                  )}
                </div>
                {/* Label */}
                <div style={{
                  padding: '10px 0 12px', display: 'flex', alignItems: 'center',
                  justifyContent: 'center', gap: 6, background: 'var(--card-bg)',
                }}>
                  <Icon size={13} color={isSelected ? 'var(--text-primary)' : 'var(--text-muted)'} />
                  <span style={{
                    fontSize: 13, fontWeight: isSelected ? 700 : 500,
                    color: isSelected ? 'var(--text-primary)' : 'var(--text-secondary)',
                  }}>
                    {opt.label}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {theme === 'system' && (
          <div style={{
            marginTop: 12, padding: '10px 14px',
            background: 'var(--bg-tertiary)', borderRadius: 8,
            fontSize: 12, color: 'var(--text-secondary)',
          }}>
            Currently using <strong>{resolvedTheme}</strong> mode based on your system settings.
          </div>
        )}
      </div>

      {/* ── Font Size ────────────────────────────────── */}
      <div style={section}>
        <div style={sectionHead}>Font Size</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
          {[
            { value: 'small',  label: 'Small',  size: 12, desc: 'More data, less space' },
            { value: 'medium', label: 'Medium', size: 14, desc: 'Default and balanced'  },
            { value: 'large',  label: 'Large',  size: 16, desc: 'Easier to read'        },
          ].map(opt => {
            const isSelected = fontSize === opt.value;
            return (
              <button
                key={opt.value}
                onClick={() => updateFontSize(opt.value)}
                style={{
                  padding: '16px', textAlign: 'center',
                  border: `2px solid ${isSelected ? 'var(--btn-primary-bg)' : 'var(--border-color)'}`,
                  borderRadius: 10, cursor: 'pointer',
                  background: isSelected ? 'var(--btn-primary-bg)' : 'var(--card-bg)',
                  transition: 'all 0.15s',
                }}
              >
                <div style={{
                  fontSize: opt.size, fontWeight: 700, marginBottom: 4,
                  color: isSelected ? 'var(--btn-primary-fg)' : 'var(--text-primary)',
                }}>
                  Aa
                </div>
                <div style={{
                  fontSize: 12, fontWeight: isSelected ? 700 : 500, marginBottom: 2,
                  color: isSelected ? 'var(--btn-primary-fg)' : 'var(--text-secondary)',
                }}>
                  {opt.label}
                </div>
                <div style={{
                  fontSize: 10,
                  color: isSelected
                    ? (isDark ? 'rgba(0,0,0,0.5)' : 'rgba(255,255,255,0.6)')
                    : 'var(--text-muted)',
                }}>
                  {opt.desc}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── Display Options ──────────────────────────── */}
      <div style={{ ...section, paddingBottom: 4 }}>
        <div style={sectionHead}>Display</div>
        <ToggleRow value={compactMode}   onChange={updateCompact}       label="Compact Mode"   desc="Reduce spacing for more data density" />
        <ToggleRow value={animations}    onChange={updateAnimations}    label="Animations"     desc="Enable UI transitions and motion effects" />
        <ToggleRow value={chartTooltips} onChange={updateChartTooltips} label="Chart Tooltips" desc="Show detailed tooltips when hovering over charts" last />
      </div>

      {/* ── Default Chart Style ──────────────────────── */}
      <div style={section}>
        <div style={sectionHead}>Default Chart Style</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
          {[
            {
              value: 'line', label: 'Line',
              preview: (dark) => (
                <svg width="60" height="36" viewBox="0 0 60 36">
                  <polyline points="0,28 10,22 20,25 30,15 40,18 50,10 60,14"
                    fill="none" stroke={dark ? '#FFFFFF' : '#0A0A0A'} strokeWidth="2" />
                </svg>
              ),
            },
            {
              value: 'candles', label: 'Candles',
              preview: () => (
                <svg width="60" height="36" viewBox="0 0 60 36">
                  {[
                    { x: 8,  open: 20, close: 10, high: 6,  low: 24 },
                    { x: 22, open: 14, close: 22, high: 10, low: 26 },
                    { x: 36, open: 18, close: 8,  high: 5,  low: 22 },
                    { x: 50, open: 12, close: 20, high: 8,  low: 24 },
                  ].map((c, i) => {
                    const isGreen = c.close < c.open;
                    const color   = isGreen ? '#16A34A' : '#DC2626';
                    const top     = Math.min(c.open, c.close);
                    const h       = Math.abs(c.close - c.open);
                    return (
                      <g key={i}>
                        <line x1={c.x} y1={c.high} x2={c.x} y2={c.low} stroke={color} strokeWidth="1" />
                        <rect x={c.x - 4} y={top} width={8} height={h} fill={color} />
                      </g>
                    );
                  })}
                </svg>
              ),
            },
            {
              value: 'area', label: 'Area',
              preview: (dark) => (
                <svg width="60" height="36" viewBox="0 0 60 36">
                  <defs>
                    <linearGradient id="areaG" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%"   stopColor={dark ? '#FFFFFF' : '#0A0A0A'} stopOpacity="0.3" />
                      <stop offset="100%" stopColor={dark ? '#FFFFFF' : '#0A0A0A'} stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <path d="M0,28 L10,22 L20,25 L30,15 L40,18 L50,10 L60,14 L60,36 L0,36 Z" fill="url(#areaG)" />
                  <polyline points="0,28 10,22 20,25 30,15 40,18 50,10 60,14"
                    fill="none" stroke={dark ? '#FFFFFF' : '#0A0A0A'} strokeWidth="2" />
                </svg>
              ),
            },
          ].map(opt => {
            const isSelected = chartStyle === opt.value;
            return (
              <button
                key={opt.value}
                onClick={() => updateChartStyle(opt.value)}
                style={{
                  padding: 0,
                  border: `2px solid ${isSelected ? 'var(--btn-primary-bg)' : 'var(--border-color)'}`,
                  borderRadius: 10, cursor: 'pointer', background: 'none', overflow: 'hidden',
                }}
              >
                <div style={{
                  height: 72, display: 'flex', alignItems: 'center', justifyContent: 'center',
                  background: 'var(--bg-tertiary)', position: 'relative',
                }}>
                  {opt.preview(isDark)}
                  {isSelected && (
                    <div style={{
                      position: 'absolute', top: 6, right: 6,
                      width: 20, height: 20, borderRadius: '50%',
                      background: 'var(--btn-primary-bg)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}>
                      <Check size={11} color="var(--btn-primary-fg)" strokeWidth={3} />
                    </div>
                  )}
                </div>
                <div style={{
                  padding: '10px 0 12px', fontSize: 13, textAlign: 'center',
                  fontWeight: isSelected ? 700 : 500,
                  color: isSelected ? 'var(--text-primary)' : 'var(--text-secondary)',
                  background: 'var(--card-bg)',
                }}>
                  {opt.label}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── Live Preview ─────────────────────────────── */}
      <div style={{
        ...section,
        border: '2px dashed var(--border-color)',
        background: 'var(--bg-tertiary)',
      }}>
        <div style={{
          fontSize: 11, fontWeight: 700, color: 'var(--text-muted)',
          textTransform: 'uppercase', letterSpacing: '0.10em',
          fontFamily: "'JetBrains Mono', monospace", marginBottom: 16,
        }}>
          Live Preview
        </div>
        <div style={{
          background: 'var(--card-bg)', border: '1px solid var(--border-color)',
          borderRadius: 8, padding: 'var(--card-padding)',
        }}>
          <div style={{ fontSize: 'var(--font-h1)', fontWeight: 800, color: 'var(--text-primary)', marginBottom: 4 }}>
            NEXUS Dashboard
          </div>
          <div style={{ fontSize: 'var(--font-base)', color: 'var(--text-secondary)', marginBottom: 16, lineHeight: 1.6 }}>
            This preview reflects your current settings instantly across the platform.
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <div style={{
              padding: '8px 16px', background: 'var(--btn-primary-bg)', color: 'var(--btn-primary-fg)',
              borderRadius: 8, fontSize: 'var(--font-sm)', fontWeight: 700,
            }}>
              Primary Button
            </div>
            <div style={{
              padding: '8px 16px', background: 'var(--bg-tertiary)', color: 'var(--text-secondary)',
              border: '1px solid var(--border-color)', borderRadius: 8,
              fontSize: 'var(--font-sm)', fontWeight: 500,
            }}>
              Secondary
            </div>
            <div style={{
              padding: '8px 16px', background: 'var(--positive-bg)', color: 'var(--accent-green)',
              borderRadius: 8, fontSize: 'var(--font-sm)', fontWeight: 700,
            }}>
              +4.2%
            </div>
            <div style={{
              padding: '8px 16px', background: 'var(--negative-bg)', color: 'var(--accent-red)',
              borderRadius: 8, fontSize: 'var(--font-sm)', fontWeight: 700,
            }}>
              −1.8%
            </div>
          </div>
        </div>
      </div>

    </div>
  );
}
