// The ScholarHelm JA logo (the owner's app icon from the original demo)
// with the name beside it.
// [Owner to fill in: high-resolution logo file; the one here is 384 px]
export function BrandMark({ onDark = false, size = 'normal', showName = true }: { onDark?: boolean; size?: 'normal' | 'large'; showName?: boolean }) {
  const box = size === 'large' ? 'size-12 rounded-[12px]' : 'size-8 rounded-[8px]';
  return (
    <span className="inline-flex items-center gap-2">
      <img src="/brand/logo-384.jpg" alt="" width={48} height={48} className={`${box} object-cover shadow-card`} />
      {showName && (
        <span className={`font-bold tracking-tight ${size === 'large' ? 'text-title' : 'text-title-sm'} ${onDark ? 'text-white' : 'text-ink'}`}>
          ScholarHelm JA
        </span>
      )}
    </span>
  );
}
