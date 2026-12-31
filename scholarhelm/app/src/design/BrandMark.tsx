import { t } from '../lib/i18n';
import { CapGlyph } from './CapGlyph';
// The ScholarHelm JA name with a small mark. In the top bar the mark is a plain graduation cap glyph
// (CapGlyph, owner 31 December 2026) with a 6 px gap. The About card keeps the square crop of the
// graduate's head from the logo artwork (`photo`), as before.
// [Owner to fill in: high-resolution original logo file, at least 1024 px]
export function BrandMark({ onDark = false, showName = true, photo = false }: { onDark?: boolean; showName?: boolean; photo?: boolean }) {
  return (
    <span className={`inline-flex items-center ${photo ? 'gap-2' : 'gap-1.5'}`}>
      {photo ? <span aria-hidden="true" className="sh-logo-crop size-8 shrink-0 rounded-chip shadow-card" /> : <CapGlyph />}
      {showName && (
        <span className={`text-title-sm font-bold tracking-tight ${onDark ? 'text-white' : 'text-ink'}`}>{t('auth.appName')}</span>
      )}
    </span>
  );
}
