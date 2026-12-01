// CSV import / export, entirely in the browser (free; nothing is uploaded anywhere but the database).
// RFC 4180: quoted fields, doubled quotes, commas and line breaks inside quotes; a UTF-8 BOM is added
// on export so Excel opens accented text correctly. Cells that start with = + - @ are prefixed with '
// so a spreadsheet never runs them as formulas.

export type CsvRow = Record<string, string>;

export function parseCsv(text: string): { headers: string[]; rows: CsvRow[] } {
  const src = text.replace(/^\uFEFF/, "");
  const out: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let q = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i]!;
    if (q) {
      if (c === '"') {
        if (src[i + 1] === '"') { cell += '"'; i++; } else q = false;
      } else cell += c;
      continue;
    }
    if (c === '"') q = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      out.push(row); row = [];
    } else cell += c;
  }
  if (cell !== "" || row.length) { row.push(cell); out.push(row); }
  const nonEmpty = out.filter((r) => r.some((v) => v.trim() !== ""));
  const headers = (nonEmpty[0] ?? []).map((h) => h.trim().toLowerCase().replace(/\s+/g, "_"));
  const rows = nonEmpty.slice(1).map((r) => Object.fromEntries(headers.map((h, i) => [h, (r[i] ?? "").trim().replace(/^'(?=[=+\-@])/, "")])));
  return { headers, rows };
}

const cellText = (v: unknown): string => {
  if (v === null || v === undefined) return "";
  let s = Array.isArray(v) ? v.join("|") : String(v);
  if (/^[=+\-@]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function toCsv(headers: string[], rows: Array<Record<string, unknown>>): string {
  return "\uFEFF" + [headers.join(","), ...rows.map((r) => headers.map((h) => cellText(r[h])).join(","))].join("\r\n") + "\r\n";
}

export function downloadCsv(filename: string, csv: string) {
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** "yes", "true", "1", "y", "on" -> true ; "no", "false", "0", "n", "off" -> false ; "" -> undefined ; else null (invalid) */
export function parseBool(v: string | undefined): boolean | undefined | null {
  if (v === undefined || v.trim() === "") return undefined;
  const s = v.trim().toLowerCase();
  if (["yes", "true", "1", "y", "on"].includes(s)) return true;
  if (["no", "false", "0", "n", "off"].includes(s)) return false;
  return null;
}

export const yesNo = (b: boolean) => (b ? "yes" : "no");
