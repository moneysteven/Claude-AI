# usage: python3 tools/clean_photos.py   (from the site folder; needs: pip install opencv-python-headless)
# Cleans up three photos Steven asked about (Dec 2026) and writes the web masters in _source/web/, then
# run:  for n in seafood-boil tacos logo-wall; do python3 tools/optimize_images.py _source/web/$n.jpg assets/img; done
#  - seafood-boil: now made by tools/place_boil.py from Steven's studio photo (step 1 below is switched off).
#  - tacos: brighter night photo, the Instagram mute icon painted out.
#  - logo-wall: the sharpest frame of the 4K video (video C at 1.684 s), the crumpled napkin on the table painted out.
import cv2, numpy as np, subprocess, os

def frame(src, out, vf=None, ss=None):
    if not os.path.exists(out):
        subprocess.run(["ffmpeg", "-v", "error", "-y", *(["-ss", ss] if ss else []), "-i", src, *(["-vf", vf] if vf else []),
                        "-frames:v", "1", "-q:v", "1", out], check=True)
    return cv2.imread(out)

def levels(img, lo=0.4, hi=99.6):
    """Stretch each channel between its low/high percentiles (removes the grey haze), keeping colour balance close."""
    out = np.empty_like(img)
    for c in range(3):
        a, b = np.percentile(img[..., c], (lo, hi))
        out[..., c] = np.clip((img[..., c].astype(np.float32) - a) * 255.0 / max(b - a, 1), 0, 255)
    return cv2.addWeighted(img, 0.35, out, 0.65, 0)

def enhance(img, denoise=5, clahe=1.8, gamma=0.9, sat=1.12, sharpen=0.7, radius=1.6):
    if denoise:
        img = cv2.fastNlMeansDenoisingColored(img, None, denoise, denoise, 7, 21)
    img = levels(img)
    lab = cv2.cvtColor(img, cv2.COLOR_BGR2LAB)
    l, a, b = cv2.split(lab)
    l = cv2.createCLAHE(clipLimit=clahe, tileGridSize=(8, 8)).apply(l)
    if gamma != 1:
        l = cv2.LUT(l, np.array([((i / 255.0) ** gamma) * 255 for i in range(256)], np.uint8))
    img = cv2.cvtColor(cv2.merge([l, a, b]), cv2.COLOR_LAB2BGR)
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV).astype(np.float32)
    hsv[..., 1] = np.clip(hsv[..., 1] * sat, 0, 255)
    img = cv2.cvtColor(hsv.astype(np.uint8), cv2.COLOR_HSV2BGR)
    blur = cv2.GaussianBlur(img, (0, 0), radius)
    return cv2.addWeighted(img, 1 + sharpen, blur, -sharpen, 0)

def paint_out(img, ellipses, radius=12):
    mask = np.zeros(img.shape[:2], np.uint8)
    for (cx, cy, rx, ry) in ellipses:
        cv2.ellipse(mask, (cx, cy), (rx, ry), 0, 0, 360, 255, -1)
    return cv2.inpaint(img, mask, radius, cv2.INPAINT_TELEA)

def save(img, name):
    cv2.imwrite(f"_source/web/{name}.jpg", img, [cv2.IMWRITE_JPEG_QUALITY, 95])
    print(name, img.shape[1], "x", img.shape[0])

# 1. Seafood boil: replaced by Steven's studio photo, see tools/place_boil.py. The old version (frame 5 of the screen
#    recording) is kept here, switched off, in case it is ever wanted again.
if False:
    boil = frame("_source/video-d-drive.mov", "_source/stills/still-seafood-boil-sharp.jpg", r"crop=1240:2480:42:198,select=eq(n\,4)")
    boil = boil[700:700 + 1550]
    save(enhance(boil, denoise=3, clahe=1.5, gamma=0.85, sat=1.12, sharpen=0.35, radius=1.2), "seafood-boil")

# 2. Tacos: paint out the mute icon (bottom right), then brighten the night shot.
tacos = cv2.imread("_source/product-tacos.jpg")
tacos = paint_out(tacos, [(1239, 1676, 48, 48)], 18)
save(enhance(tacos, denoise=4, clahe=1.8, gamma=0.8, sat=1.1, sharpen=0.45, radius=1.3), "tacos")

# 3. Latitude wall: sharpest 4K frame, napkin painted out, cropped like before (portrait, logo + chairs).
wall = frame("_source/video-c-drive.mov", "_source/stills/still-logo-wall-4k.jpg", ss="1.684")
wall = paint_out(wall, [(1712, 2040, 42, 30)], 16)
wall = wall[640:640 + 2400]
save(enhance(wall, denoise=4, clahe=1.6, gamma=0.95, sat=1.05, sharpen=0.8, radius=1.8), "logo-wall")

# 4. Bar menu header: Steven's bar photo (same file as _source/interior-bar.jpg), upright, cropped to the TV,
#    the bottle shelf and the coolers (leaves out the bin and the floor), lightly cleaned.
from PIL import Image, ImageOps
#    The TV showed a cooking video, so it now shows a bar screen made from their own logo and blue cocktail photo
#    (tools/tv-screen.html, rendered by tools/render_tv.js), fitted to the screen's corners in perspective.
def put_on_screen(img, screen, quad, grow=1.5):
    q = np.float32(quad); c = q.mean(axis=0); q = c + (q - c) * (1 + grow / np.linalg.norm(q - c, axis=1, keepdims=True))
    w = int(max(np.linalg.norm(q[1] - q[0]), np.linalg.norm(q[2] - q[3]))); h = int(w * screen.shape[0] / screen.shape[1])
    small = cv2.resize(screen, (w, h), interpolation=cv2.INTER_AREA).astype(np.float32)
    small = small * 0.9 + 14                                   # screens photograph with lifted blacks and a bit less contrast
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)             # faint glare from the top left, like the light on the glass
    small += (np.clip(1 - (xx / w * 0.8 + yy / h), 0, 1) ** 2 * 16)[..., None]
    small = np.clip(small + np.random.default_rng(7).normal(0, 2.2, small.shape), 0, 255).astype(np.uint8)
    M = cv2.getPerspectiveTransform(np.float32([[0, 0], [w, 0], [w, h], [0, h]]), q)
    warped = cv2.warpPerspective(small, M, (img.shape[1], img.shape[0]), flags=cv2.INTER_LINEAR)
    mask = np.zeros(img.shape[:2], np.float32); cv2.fillConvexPoly(mask, q.astype(np.int32), 1.0)
    mask = cv2.GaussianBlur(mask, (0, 0), 0.8)[..., None]
    return (img * (1 - mask) + warped * mask).astype(np.uint8)

bar = ImageOps.exif_transpose(Image.open("_source/interior-bar.jpg")).convert("RGB")   # 1932 x 2576 upright
bar = cv2.cvtColor(np.array(bar), cv2.COLOR_RGB2BGR)
TV = [(304, 461), (1271, 532), (1248, 1061), (317, 1035)]                               # picture corners: TL, TR, BR, BL
bar = put_on_screen(bar, cv2.imread("_source/web/tv-screen.png"), TV)
bar = bar[430:430 + 1288]
save(enhance(bar, denoise=0, clahe=1.3, gamma=0.95, sat=1.05, sharpen=0.3, radius=1.2), "bar-full")
