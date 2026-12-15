// Shrink a photo to 2 megapixels or less on the phone, before it is
// uploaded (loopholes round, 15 December 2026). The `upload` Edge
// Function still decodes, checks and re-encodes every picture, and still
// refuses anything over 2 megapixels; this only saves it the work (a
// 2-megapixel re-encode costs about 0.4 to 0.6 s of server CPU) and saves
// the family's data. PNG stays PNG (a crest may be see-through); JPEG
// stays JPEG. Anything else, or a phone that cannot draw pictures, is sent
// as it is and the server decides.

export const MAX_PIXELS = 2_000_000;

/** The size to draw at: the same shape, at most `max` pixels, never larger than the original. */
export function targetSize(width: number, height: number, max = MAX_PIXELS): { width: number; height: number } {
  if (!(width > 0 && height > 0) || width * height <= max) return { width, height };
  const scale = Math.sqrt(max / (width * height));
  let w = Math.max(1, Math.floor(width * scale));
  let h = Math.max(1, Math.floor(height * scale));
  while (w * h > max) {
    if (w >= h) w--;
    else h--;
  }
  return { width: w, height: h };
}

export async function shrinkImage(file: Blob, max = MAX_PIXELS): Promise<Blob> {
  const type = file.type === 'image/jpg' ? 'image/jpeg' : file.type;
  if (type !== 'image/jpeg' && type !== 'image/png') return file;
  if (typeof createImageBitmap !== 'function' || typeof document === 'undefined') return file;
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return file; // not a picture the phone can read: the server will say so
  }
  try {
    const size = targetSize(bitmap.width, bitmap.height, max);
    if (size.width === bitmap.width && size.height === bitmap.height) return file;
    const canvas = document.createElement('canvas');
    canvas.width = size.width;
    canvas.height = size.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, size.width, size.height);
    const out = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, type, 0.85));
    return out ?? file;
  } finally {
    bitmap.close();
  }
}
