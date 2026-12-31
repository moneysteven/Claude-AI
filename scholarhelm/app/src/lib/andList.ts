// Lists of names in one line (owner's all-in-one prompt, Stage 1 Checkpoint 1, item 5; 31 December
// 2026): "Shanique", "Shanique & Jaden", "Shanique, Jaden & Tia". Commas between the names and a
// single "&" before the last one (no comma before the "&"), never "Shanique & Jaden & Tia".
// The preview file uses the same rule (scripts/demo-parts/v43.js, shAndJoin).

/** Joins names as "A", "A & B" or "A, B & C". Blank names are left out. */
export function andList(items: readonly (string | null | undefined)[]): string {
  const names = items.map((x) => (x ?? '').trim()).filter(Boolean);
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} & ${names[names.length - 1]}`;
}

/** The same for a list the server sends as one comma-separated line ("Ann Brown, Tia Brown"). */
export function andListOfLine(line: string | null | undefined): string {
  return andList((line ?? '').split(','));
}
