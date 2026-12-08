// The ScholarHelm JA name with a simple helm mark. This is a clean
// placeholder until the owner supplies the final square logo.
// [Owner to fill in: logo, crest and exact brand colours]
export function BrandMark({ onDark = false, size = 'normal' }: { onDark?: boolean; size?: 'normal' | 'large' }) {
  const box = size === 'large' ? 'size-12' : 'size-9';
  return (
    <span className="inline-flex items-center gap-2">
      <svg viewBox="0 0 48 48" className={box} aria-hidden="true">
        <rect width="48" height="48" rx="10" fill={onDark ? '#ffffff' : '#0B3D1E'} />
        <circle cx="24" cy="24" r="11" fill="none" stroke={onDark ? '#0B3D1E' : '#ffffff'} strokeWidth="3.5" />
        <g stroke={onDark ? '#0B3D1E' : '#ffffff'} strokeWidth="3.5" strokeLinecap="round">
          <path d="M24 6v8M24 34v8M6 24h8M34 24h8" />
        </g>
        <circle cx="24" cy="24" r="3.5" fill="#FED100" />
      </svg>
      <span className={`font-bold tracking-tight ${size === 'large' ? 'text-title' : 'text-title-sm'} ${onDark ? 'text-white' : 'text-ink'}`}>
        ScholarHelm{' '}
        <span className={onDark ? 'text-gold' : 'text-helm'}>JA</span>
      </span>
    </span>
  );
}
