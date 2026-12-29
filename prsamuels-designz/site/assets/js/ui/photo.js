/* Reads a photo from a phone or computer the right way up, at a sensible size. */
export async function readPhoto(file, longEdge = 1800) {
  if (!/^image\//.test(file.type) && !/\.(jpe?g|png|webp|heic|heif)$/i.test(file.name)) throw new Error('Please choose a photo.');
  let bmp;
  try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { throw new Error(`${file.name} could not be opened. Try saving it as a JPG first.`); }
  const k = Math.min(1, longEdge / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(bmp, 0, 0, c.width, c.height); bmp.close();
  return c;
}
export const toBlob = (canvas, type, quality) => new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error('The photo could not be prepared.'))), type, quality));
