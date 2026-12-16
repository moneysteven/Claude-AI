import { t } from '../lib/i18n';
// The ScholarHelm JA name with a small mark. The full logo can't be read
// below 96 px, so small places use a square crop of the graduate's head
// from the same artwork (no new drawing).
// [Owner to fill in: high-resolution original logo file, at least 1024 px]
export function BrandMark({ onDark = false, showName = true }: { onDark?: boolean; showName?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span aria-hidden="true" className="sh-logo-crop size-8 shrink-0 rounded-chip shadow-card" />
      {showName && (
        <span className={`text-title-sm font-bold tracking-tight ${onDark ? 'text-white' : 'text-ink'}`}>{t('auth.appName')}</span>
      )}
    </span>
  );
}
