const SIZES = { sm: 16, md: 24, lg: 36 };

export default function Spinner({ size = 'md', color = 'var(--text-secondary)' }) {
  const px = SIZES[size] ?? SIZES.md;
  return (
    <svg width={px} height={px} viewBox="0 0 24 24" fill="none"
      style={{ animation: 'spin 0.7s linear infinite', flexShrink: 0 }}>
      <circle cx="12" cy="12" r="10" stroke={color} strokeWidth="2.5" strokeOpacity="0.2" />
      <path d="M12 2a10 10 0 0 1 10 10" stroke={color} strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}
