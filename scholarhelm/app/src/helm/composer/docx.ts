// Helm AI chat, Part 1 (Friday 1 January 2027): the words of a Word document (.docx), read on this phone.
// A .docx is a zip file; the words are in word/document.xml. The zip is read with the browser's own
// DecompressionStream, so no library is added and nothing is sent. Old .doc files (before 2007) are a
// different format and are not read here: the app says so.

const u16 = (b: Uint8Array, o: number) => b[o]! | (b[o + 1]! << 8);
const u32 = (b: Uint8Array, o: number) => (b[o]! | (b[o + 1]! << 8) | (b[o + 2]! << 16) | (b[o + 3]! << 24)) >>> 0;

async function inflateRaw(data: Uint8Array): Promise<Uint8Array> {
  const ds = new DecompressionStream('deflate-raw');
  const w = ds.writable.getWriter();
  void w.write(data as Uint8Array<ArrayBuffer>).catch(() => undefined);
  void w.close().catch(() => undefined);
  return new Uint8Array(await new Response(ds.readable).arrayBuffer());
}

/** One file out of a zip, by name, or null if it is not there (or the zip is damaged). */
export async function unzipOne(zip: Uint8Array, name: string): Promise<Uint8Array | null> {
  // The end-of-central-directory record is in the last 64 KB.
  let eocd = -1;
  for (let i = zip.length - 22; i >= Math.max(0, zip.length - 65_557); i--) if (u32(zip, i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) return null;
  const count = u16(zip, eocd + 10);
  let at = u32(zip, eocd + 16);
  for (let n = 0; n < count && at + 46 <= zip.length; n++) {
    if (u32(zip, at) !== 0x02014b50) return null;
    const method = u16(zip, at + 10), csize = u32(zip, at + 20), nlen = u16(zip, at + 28), xlen = u16(zip, at + 30), clen = u16(zip, at + 32);
    const local = u32(zip, at + 42);
    const fname = new TextDecoder().decode(zip.subarray(at + 46, at + 46 + nlen));
    if (fname === name) {
      if (u32(zip, local) !== 0x04034b50) return null;
      const start = local + 30 + u16(zip, local + 26) + u16(zip, local + 28);
      const body = zip.subarray(start, start + csize);
      if (method === 0) return body;
      if (method === 8) return inflateRaw(body);
      return null;
    }
    at += 46 + nlen + xlen + clen;
  }
  return null;
}

const ENTITY: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

/** The plain words of word/document.xml: one line per paragraph, tabs as spaces. */
export function docxXmlToText(xml: string): string {
  return xml
    .replace(/<w:tab\/>/g, ' ')
    .replace(/<w:br\/>/g, '\n')
    .replace(/<\/w:p>/g, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&(amp|lt|gt|quot|apos);/g, (_, e: string) => ENTITY[e]!)
    .replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(Number(d)))
    .replace(/[^\S\n]+/g, ' ')
    .split('\n').map((l) => l.trim()).filter(Boolean).join('\n');
}

/** The words of a .docx, or null if it is not a Word document this can read. */
export async function readDocx(bytes: Uint8Array): Promise<string | null> {
  const xml = await unzipOne(bytes, 'word/document.xml');
  if (!xml) return null;
  return docxXmlToText(new TextDecoder().decode(xml));
}
