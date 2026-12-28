// Draws a student's parent code as a QR on the phone (28 December 2026). It
// uses qrcode-generator (MIT), the same free library the preview already
// bundles; no picture service and no download. The QR holds only the code
// ("SH-8K4M-92QX-7P"), which fits QR's capitals-and-digits mode, so it is the
// smallest, crispest QR there is (21 by 21 squares) and reads from across a room.

export interface QrMatrix { size: number; dark: (row: number, col: number) => boolean }

export async function qrMatrix(text: string): Promise<QrMatrix> {
  const { default: qrcode } = await import('qrcode-generator');
  // M: 15% of the squares can be smudged or covered and it still reads.
  const qr = qrcode(0, 'M');
  qr.addData(text, /^[0-9A-Z $%*+\-./:]*$/.test(text) ? 'Alphanumeric' : 'Byte');
  qr.make();
  const size = qr.getModuleCount();
  return { size, dark: (r, c) => qr.isDark(r, c) };
}

/** One SVG path of every dark square (with the 4-square quiet edge QR readers need). */
export function qrPath(m: QrMatrix, quiet = 4): { d: string; viewBox: string } {
  const parts: string[] = [];
  for (let r = 0; r < m.size; r++) {
    let c = 0;
    while (c < m.size) {
      if (!m.dark(r, c)) { c++; continue; }
      let run = 1;
      while (c + run < m.size && m.dark(r, c + run)) run++;
      parts.push(`M${c + quiet} ${r + quiet}h${run}v1h-${run}z`);
      c += run;
    }
  }
  const full = m.size + quiet * 2;
  return { d: parts.join(''), viewBox: `0 0 ${full} ${full}` };
}
