// The small school mark at the top of every signed-in screen (owner, 28 December 2026: "I don't
// want the D in a shield. I rather you put maybe like a mini school icon there"). A school
// building drawn here (no letter, no shield, no picture, nothing downloaded) on a rounded
// emerald tile, like an iOS app icon. The name it carries is always the person's own school
// (src/lib/schoolName.ts), never a fixed one.
import { t } from '../lib/i18n';

/** A school building: a pediment roof, four columns and a base, filled like an SF Symbol. */
export function SchoolGlyph({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false" className="sh-school-glyph" data-school-glyph="">
      <path d="M12 2.6 21.4 7.7a.9.9 0 0 1-.43 1.7H3.03a.9.9 0 0 1-.43-1.7z" fill="currentColor" />
      <rect x="4.6" y="10.8" width="2.4" height="7.4" rx="0.9" fill="currentColor" />
      <rect x="8.9" y="10.8" width="2.4" height="7.4" rx="0.9" fill="currentColor" />
      <rect x="12.7" y="10.8" width="2.4" height="7.4" rx="0.9" fill="currentColor" />
      <rect x="17" y="10.8" width="2.4" height="7.4" rx="0.9" fill="currentColor" />
      <rect x="2.6" y="19.4" width="18.8" height="2.2" rx="1.1" fill="currentColor" />
    </svg>
  );
}

/**
 * The school building on a rounded tile. With a name it is a labelled picture ("School: Demo
 * Primary School"); without one it is decoration next to a name that is already written out.
 */
export function SchoolBadge({ name, size = 28 }: { name?: string | null; size?: number }) {
  const label = name ? t('school.badge', { school: name }) : undefined;
  return (
    <span className="sh-school-badge" data-school-badge="" style={{ width: size, height: size, borderRadius: Math.round(size * 0.29) }}
      role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <SchoolGlyph size={Math.round(size * 0.6)} />
    </span>
  );
}
