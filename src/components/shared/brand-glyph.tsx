/** The brand mark, also drawn for the favicon and social card in `src/seo/social-image.tsx`. */
export function BrandGlyph({ className }: { className?: string }) {
  const bars = [
    { x: 6.2, height: 22.4 },
    { x: 11.6, height: 19.5 },
    { x: 17, height: 16.6 },
    { x: 22.4, height: 13.8 },
  ];
  return (
    <svg aria-hidden viewBox="0 0 32 32" className={className}>
      <defs>
        <radialGradient id="brand-tile" cx="50%" cy="30%" r="70%">
          <stop offset="0" stopColor="#1d6b48" />
          <stop offset="1" stopColor="#0f3d2a" />
        </radialGradient>
        <linearGradient id="brand-wood" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#d08a52" />
          <stop offset="0.55" stopColor="#9a5127" />
          <stop offset="1" stopColor="#6a3014" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="7" fill="url(#brand-tile)" />
      {bars.map(({ x, height }) => (
        <rect
          key={x}
          x={x}
          y={16 - height / 2}
          width="3.6"
          height={height}
          rx="1.1"
          fill="url(#brand-wood)"
        />
      ))}
    </svg>
  );
}
