// The parent's QR scanner (28 December 2026). Parents only: nothing on a
// student's screens imports this file.
//
// The camera is opened with getUserMedia, which works in the installed web
// app and inside the iPhone and Android app's web view (Checkpoint 8). The
// QR is read on the phone itself, free: the browser's own BarcodeDetector
// where there is one (Android Chrome, recent Safari), otherwise jsQR (Apache
// 2.0), which is only downloaded when the scanner opens, so the app's first
// download does not grow. No picture ever leaves the phone.

export type CameraProblem = 'denied' | 'none' | 'insecure' | 'busy' | 'unsupported';

/** Turns a camera error into one of a few plain cases for the screen. */
export function cameraProblem(err: unknown): CameraProblem {
  const name = (err as { name?: string } | null)?.name ?? '';
  if (name === 'NotAllowedError' || name === 'SecurityError' || name === 'PermissionDeniedError') return 'denied';
  if (name === 'NotFoundError' || name === 'OverconstrainedError' || name === 'DevicesNotFoundError') return 'none';
  if (name === 'NotReadableError' || name === 'TrackStartError' || name === 'AbortError') return 'busy';
  if (name === 'Insecure') return 'insecure';
  return 'unsupported';
}

/** The back camera, as sharp as the phone gives without slowing down. */
export async function openCamera(): Promise<MediaStream> {
  if (typeof window !== 'undefined' && window.isSecureContext === false) {
    throw Object.assign(new Error('The camera needs a secure address'), { name: 'Insecure' });
  }
  const md = typeof navigator !== 'undefined' ? navigator.mediaDevices : undefined;
  if (!md?.getUserMedia) throw Object.assign(new Error('No camera here'), { name: 'NotSupported' });
  return md.getUserMedia({
    audio: false,
    video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
  });
}

export function stopCamera(stream: MediaStream | null | undefined): void {
  stream?.getTracks().forEach((t) => t.stop());
}

/** True when the camera can switch its light on (many Android phones; not iPhone Safari). */
export function torchAvailable(stream: MediaStream | null): boolean {
  const track = stream?.getVideoTracks()[0];
  const caps = (track?.getCapabilities?.() ?? {}) as { torch?: boolean };
  return caps.torch === true;
}

export async function setTorch(stream: MediaStream | null, on: boolean): Promise<boolean> {
  const track = stream?.getVideoTracks()[0];
  if (!track) return false;
  try {
    await track.applyConstraints({ advanced: [{ torch: on } as MediaTrackConstraintSet] });
    return true;
  } catch {
    return false;
  }
}

interface Pixels { data: Uint8ClampedArray; width: number; height: number }

/** Reads a QR from pixels with jsQR (loaded on first use). The text, or null. */
export async function decodePixels(px: Pixels): Promise<string | null> {
  const { default: jsQR } = await import('jsqr');
  const hit = jsQR(px.data, px.width, px.height, { inversionAttempts: 'attemptBoth' });
  return hit?.data ? hit.data : null;
}

type Detector = { detect: (source: CanvasImageSource) => Promise<{ rawValue: string }[]> };

/** The browser's own QR reader, if it has one that reads QR codes. */
async function nativeDetector(): Promise<Detector | null> {
  const BD = (globalThis as { BarcodeDetector?: { new (o: { formats: string[] }): Detector; getSupportedFormats?: () => Promise<string[]> } }).BarcodeDetector;
  if (!BD) return null;
  try {
    const formats = (await BD.getSupportedFormats?.()) ?? ['qr_code'];
    return formats.includes('qr_code') ? new BD({ formats: ['qr_code'] }) : null;
  } catch {
    return null;
  }
}

/**
 * Looks at the video about 8 times a second and calls onText with the first
 * QR text it reads. Returns a function that stops looking.
 */
export function watchForQr(video: HTMLVideoElement, onText: (text: string) => void): () => void {
  let stopped = false;
  let timer = 0;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const detectorP = nativeDetector();
  const look = async () => {
    if (stopped) return;
    try {
      if (video.readyState >= 2 && video.videoWidth > 0) {
        const detector = await detectorP;
        let text: string | null = null;
        if (detector) {
          const found = await detector.detect(video);
          text = found[0]?.rawValue ?? null;
        } else if (ctx) {
          // A smaller copy is quicker to read and a QR on a phone screen is large enough.
          const scale = Math.min(1, 640 / Math.max(video.videoWidth, video.videoHeight));
          canvas.width = Math.round(video.videoWidth * scale);
          canvas.height = Math.round(video.videoHeight * scale);
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          text = await decodePixels(ctx.getImageData(0, 0, canvas.width, canvas.height));
        }
        if (text && !stopped) {
          onText(text);
          return;
        }
      }
    } catch {
      /* one bad frame: try the next */
    }
    if (!stopped) timer = window.setTimeout(() => void look(), 120);
  };
  timer = window.setTimeout(() => void look(), 200);
  return () => {
    stopped = true;
    window.clearTimeout(timer);
  };
}
