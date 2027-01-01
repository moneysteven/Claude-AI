// Helm AI chat, Part 1 (Friday 1 January 2027): what happens to a file added to the message box.
//
// - At most 5 files, each at most 20 MB. Only photos, PDFs, Word documents (.docx) and text files.
// - A photo is drawn again on this phone and saved as a new JPEG. That drops everything the camera
//   wrote into the file (EXIF), including where it was taken. "Scan document" also finds the page,
//   crops and straightens it (scan.ts).
// - Words are read on this phone from a text file or a Word document, and sent once with the question
//   (never saved), as before. Reading the words in a photo or a PDF needs the AI service, which is not
//   switched on yet: the chip shows, and the app says so plainly rather than pretending.
// - Students cannot add photos yet: that waits for face blurring (Part 5).
import type { HelmRole } from '../helm';
import { DOC_MAX_CHARS, type ReadDoc } from '../reading';
import { readDocx } from './docx';
import { scanPixels, type Pixels } from './scan';

export const MAX_FILES = 5;
export const MAX_BYTES = 20 * 1024 * 1024;

export type AttachKind = 'image' | 'pdf' | 'word' | 'text';
export type Refusal = 'too_many' | 'too_big' | 'wrong_type' | 'old_word' | 'photo_student' | 'unreadable';

export interface Attachment {
  id: number;
  name: string;
  kind: AttachKind;
  size: number;
  state: 'preparing' | 'ready' | 'failed';
  /** 0 to 1 while it is being prepared on this phone. */
  progress: number;
  /** A picture for the chip and the preview (a photo, or the scanned page). */
  url?: string;
  /** The prepared photo (no EXIF), or the file itself. */
  blob?: Blob;
  /** The original photo before a scan, so the preview can offer it. */
  original?: { url: string; blob: Blob };
  scanned?: boolean;
  /** For a scan: was the page found (cropped and straightened) or kept whole. */
  pageFound?: boolean;
  /** Words read on this phone (text and Word files). */
  text?: string;
}

const WORD = /\.docx$/i;
const OLD_WORD = /\.doc$/i;

/** What kind of file this is, or why it is refused (before anything is read). */
export function classify(f: { name: string; type: string; size: number }, role: HelmRole, count: number): AttachKind | Refusal {
  if (count >= MAX_FILES) return 'too_many';
  if (f.size > MAX_BYTES) return 'too_big';
  if (f.type.startsWith('image/')) return role === 'student' ? 'photo_student' : 'image';
  if (f.type === 'application/pdf' || /\.pdf$/i.test(f.name)) return 'pdf';
  if (WORD.test(f.name) || f.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') return 'word';
  if (OLD_WORD.test(f.name) || f.type === 'application/msword') return 'old_word';
  if (f.type === 'text/plain' || /\.txt$/i.test(f.name)) return 'text';
  return 'wrong_type';
}
export const isRefusal = (k: AttachKind | Refusal): k is Refusal => !['image', 'pdf', 'word', 'text'].includes(k);

/** Tidies words read from a file: one space between words, no more than the server reads. */
export function tidy(text: string): string {
  return text.replace(/\r\n?/g, '\n').replace(/[^\S\n]+/g, ' ').replace(/ ?\n ?/g, '\n').trim().slice(0, DOC_MAX_CHARS);
}

/**
 * The words of every ready attachment that has words, as one document for the question (the server
 * takes one). Each file starts with its name on its own line. Null when there are none.
 */
export function joinDocs(list: Attachment[]): ReadDoc | null {
  const withText = list.filter((a) => a.state === 'ready' && a.text);
  if (!withText.length) return null;
  const text = withText.length === 1 ? withText[0]!.text! : withText.map((a) => `${a.name}\n${a.text}`).join('\n\n');
  return { name: withText.map((a) => a.name).join(', ').slice(0, 80), text: text.slice(0, DOC_MAX_CHARS) };
}

/** Files whose words cannot be read without the AI service (photos and PDFs). */
export const needsService = (list: Attachment[]) => list.filter((a) => a.state === 'ready' && (a.kind === 'image' || a.kind === 'pdf'));

/** True if JPEG bytes still carry an EXIF block (used by the tests, and a last check before use). */
export function hasExif(b: Uint8Array): boolean {
  if (b[0] !== 0xff || b[1] !== 0xd8) return false;
  let o = 2;
  while (o + 4 <= b.length && b[o] === 0xff) {
    const marker = b[o + 1]!, len = (b[o + 2]! << 8) | b[o + 3]!;
    if (marker === 0xe1 && b[o + 4] === 0x45 && b[o + 5] === 0x78 && b[o + 6] === 0x69 && b[o + 7] === 0x66) return true; // "Exif"
    if (marker === 0xda) break;
    o += 2 + len;
  }
  return false;
}

// ---- The browser parts (canvas). Not run in unit tests. ----

const PHOTO_MAX = 2048;

async function decode(blob: Blob): Promise<ImageBitmap> {
  // The camera's own turn (portrait or landscape) is applied, so the new file needs no EXIF to stand up.
  return createImageBitmap(blob, { imageOrientation: 'from-image' } as ImageBitmapOptions);
}

function canvasFor(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function toJpeg(c: HTMLCanvasElement): Promise<Blob> {
  return new Promise((ok, fail) => c.toBlob((b) => (b ? ok(b) : fail(new Error('encode'))), 'image/jpeg', 0.88));
}

/** A photo drawn again at most 2048 pixels long and saved as a new JPEG, which carries no EXIF. */
export async function cleanPhoto(blob: Blob, step: (p: number) => void): Promise<{ blob: Blob; pixels: () => Pixels }> {
  const bmp = await decode(blob);
  step(0.4);
  const k = Math.min(1, PHOTO_MAX / Math.max(bmp.width, bmp.height));
  const c = canvasFor(Math.round(bmp.width * k), Math.round(bmp.height * k));
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close?.();
  const out = await toJpeg(c);
  step(0.7);
  return { blob: out, pixels: () => { const d = g.getImageData(0, 0, c.width, c.height); return { data: d.data, width: d.width, height: d.height }; } };
}

/** "Scan document": the page found, cropped, straightened and levelled, as a new JPEG. */
export async function scanPhoto(blob: Blob, step: (p: number) => void): Promise<{ blob: Blob; found: boolean; original: Blob }> {
  const clean = await cleanPhoto(blob, (p) => step(p * 0.6));
  const { px, found } = scanPixels(clean.pixels());
  step(0.85);
  const c = canvasFor(px.width, px.height);
  c.getContext('2d')!.putImageData(new ImageData(px.data as Uint8ClampedArray<ArrayBuffer>, px.width, px.height), 0, 0);
  return { blob: await toJpeg(c), found, original: clean.blob };
}

/** Reads the words of a text or Word file. Null if there are none to read. */
export async function readWords(f: File, kind: 'text' | 'word'): Promise<string | null> {
  const raw = kind === 'text' ? await f.text() : await readDocx(new Uint8Array(await f.arrayBuffer()));
  if (raw == null) return null;
  const text = tidy(raw);
  return text.length >= 10 ? text : null;
}
