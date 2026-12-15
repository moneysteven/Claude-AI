import { describe, expect, it } from 'vitest';
import { MAX_PIXELS, shrinkImage, targetSize } from './imageShrink';

describe('upload › photos shrunk to 2 megapixels on the phone before upload', () => {
  it('a 12-megapixel photo is drawn at 2 megapixels or less, same shape', () => {
    const s = targetSize(4000, 3000);
    expect(s.width * s.height).toBeLessThanOrEqual(MAX_PIXELS);
    expect(s.width * s.height).toBeGreaterThan(MAX_PIXELS * 0.99);
    expect(Math.abs(s.width / s.height - 4 / 3)).toBeLessThan(0.01);
  });
  it('a tall, narrow picture keeps its shape too', () => {
    const s = targetSize(1000, 9000);
    expect(s.width * s.height).toBeLessThanOrEqual(MAX_PIXELS);
    expect(Math.abs(s.width / s.height - 1 / 9)).toBeLessThan(0.01);
  });
  it('a small picture is never made larger', () => {
    expect(targetSize(800, 600)).toEqual({ width: 800, height: 600 });
    expect(targetSize(1600, 1250)).toEqual({ width: 1600, height: 1250 });
  });
  it('files that are not PNG or JPEG are sent unchanged (the server checks them)', async () => {
    const pdf = new Blob(['%PDF-1.4'], { type: 'application/pdf' });
    expect(await shrinkImage(pdf)).toBe(pdf);
  });
});
