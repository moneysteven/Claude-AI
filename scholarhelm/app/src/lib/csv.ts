// Spreadsheet files (step 4). The admin saves the school's list as CSV
// (Excel, Google Sheets and Numbers all can) or copies the cells, which
// gives tab-separated text. The rows are read here only to show a preview;
// the server checks every column again and makes the accounts.

/** Splits CSV or tab-separated text into rows of cells. Handles quotes, "" inside quotes and new lines inside quotes. */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^﻿/, '');
  const firstLine = src.split(/\r?\n/, 1)[0] ?? '';
  const sep = (firstLine.match(/\t/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? '\t' : ',';
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"' && cell === '') quoted = true;
    else if (c === sep) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some((x) => x.trim() !== '')) rows.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell);
  if (row.some((x) => x.trim() !== '')) rows.push(row);
  return rows;
}

/** The columns the import understands, and the headings people are likely to use for each. */
const HEADINGS: Record<string, string[]> = {
  kind: ['kind', 'type', 'role', 'who'],
  first_name: ['first name', 'first', 'given name', 'forename', 'first_name'],
  last_name: ['last name', 'last', 'surname', 'family name', 'last_name'],
  email: ['email', 'email address', 'e-mail'],
  phone: ['phone', 'mobile', 'cell', 'phone number', 'whatsapp'],
  student_number: ['student number', 'student no', 'number', 'student_number', 'student id'],
  class: ['class', 'form', 'class name'],
  children: ['children', 'child', "children's numbers", 'child numbers', 'child student number', 'parent of'],
  relationship: ['relationship', 'relation'],
};

export type ImportRow = Partial<Record<keyof typeof HEADINGS, string>>;

/** Turns rows (the first is the heading row) into people for `create_accounts`. Unknown columns are left out. */
export function rowsToPeople(rows: string[][]): { people: ImportRow[]; unknown: string[] } {
  const [head = [], ...body] = rows;
  const keys = head.map((h) => {
    const norm = h.trim().toLowerCase().replace(/\s+/g, ' ');
    return Object.keys(HEADINGS).find((k) => HEADINGS[k]?.includes(norm)) ?? null;
  });
  const unknown = head.filter((_, i) => keys[i] === null).map((h) => h.trim()).filter(Boolean);
  const people = body.map((r) => {
    const p: ImportRow = {};
    keys.forEach((k, i) => { if (k && r[i] !== undefined && r[i].trim() !== '') p[k as keyof ImportRow] = r[i].trim(); });
    return p;
  });
  return { people, unknown };
}

/**
 * The export guard: a cell that starts with = + - @, a tab or a carriage
 * return could run as a formula when the file is opened in a spreadsheet,
 * so it gets a leading ' and is shown as plain text.
 */
export function guardCell(value: string | number | null | undefined): string {
  const s = value === null || value === undefined ? '' : String(value);
  return /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
}

/** One CSV line, every cell guarded and quoted when needed. For any future export. */
export function toCsvLine(cells: (string | number | null | undefined)[]): string {
  return cells.map((c) => {
    const s = guardCell(c);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }).join(',');
}
