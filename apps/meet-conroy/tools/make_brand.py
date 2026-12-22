# usage: python3 tools/make_brand.py            (run from apps/meet-conroy; needs Pillow + numpy)
# Builds every brand file FROM THE OWNER'S LOGO (_source/logo-full.jpg, 1024x1024). Never redraws it.
#   assets/brand/emblem-{256,512,1024}.webp + .png   the gold C + neural brain, square, ground faded to #0C0D13
#   assets/brand/logo-full-{960,1600}.webp + .jpg    the whole logo
#   assets/brand/wordmark.webp                       MEETCONROY + SUPER INTELLIGENCE band (on #0C0D13)
#   assets/brand/wordmark-name.webp / -tag.webp      the two lines keyed to transparency (launch + sidebar)
#   assets/icons/icon-192.png icon-512.png icon-maskable-512.png apple-touch-icon.png favicon.png
import os
import numpy as np
from PIL import Image, ImageFilter

SRC = "_source/logo-full.jpg"
INK = np.array([12, 13, 19], dtype=np.float32)          # --ink #0C0D13
os.makedirs("assets/brand", exist_ok=True)
os.makedirs("assets/icons", exist_ok=True)

logo = Image.open(SRC).convert("RGB")
assert logo.size == (1024, 1024), logo.size

# The C is centred at about (505, 398) with an outer radius of ~287 px; the wordmark's first row is y=736.
# A 660 px square centred on the C (x 175-835, y 68-728) keeps the C's terminals inside and shows no letters.
EMBLEM_BOX = (175, 68, 835, 728)
# Wordmark rows (measured): MEETCONROY y 736-816, x 113-935; rules + SUPER INTELLIGENCE y 848-878, x 116-918.
NAME_BOX = (96, 722, 952, 830)
TAG_BOX = (96, 836, 952, 890)
BAND_BOX = (96, 720, 952, 896)


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def lum(a):
    return a[..., 0] * .2126 + a[..., 1] * .7152 + a[..., 2] * .0722


def fade_ground(im, radial=True):
    """Blend the dark logo ground to exactly --ink so the emblem sits on the app with no visible box.
    Only dark pixels move (the gold and the brain's light are untouched)."""
    a = np.asarray(im).astype(np.float32)
    h, w = a.shape[:2]
    L = lum(a)
    dark = 1 - smoothstep(34, 92, L)                     # 1 on the ground, 0 on gold / light
    if radial:
        yy, xx = np.mgrid[0:h, 0:w]
        r = np.hypot(xx - w / 2, yy - h / 2) / (w / 2)
        wgt = smoothstep(0.78, 1.0, r) * dark + smoothstep(0.98, 1.10, r) * (1 - dark) * .85
        wgt = np.maximum(wgt, dark * 0.55)                 # inner ground also deepens toward ink
    else:
        wgt = dark
    out = a * (1 - wgt[..., None]) + INK * wgt[..., None]
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))


def key_alpha(im, lo=30, hi=120):
    """Key light-on-dark artwork to transparency (premultiplied against the local ground)."""
    a = np.asarray(im).astype(np.float32)
    L = lum(a)
    al = smoothstep(lo, hi, L)
    bg = np.array([22, 22, 30], dtype=np.float32)
    safe = np.maximum(al, 1e-3)[..., None]
    rgb = (a - (1 - al[..., None]) * bg) / safe
    rgb = np.clip(rgb, 0, 255)
    out = np.dstack([rgb, al * 255]).astype(np.uint8)
    return Image.fromarray(out, "RGBA")


def sharpen_small(im, size):
    r = im.resize((size, size), Image.LANCZOS)
    if size <= 256:
        r = r.filter(ImageFilter.UnsharpMask(radius=0.8, percent=60, threshold=2))
    return r


def save_webp(im, path, q=82):
    im.save(path, "WEBP", quality=q, method=6)


# ---------- emblem ----------
emblem = fade_ground(logo.crop(EMBLEM_BOX))
for s in (256, 512, 1024):
    r = sharpen_small(emblem, s)
    save_webp(r, f"assets/brand/emblem-{s}.webp", 84 if s < 1024 else 80)
    if s >= 512:    # keep the PNG fallback under budget: 256 colours + dither is invisible on this artwork
        r = r.quantize(colors=256 if s == 512 else 64, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.FLOYDSTEINBERG)
    r.save(f"assets/brand/emblem-{s}.png", optimize=True)
# the thinking brain's small size (20 to 32 px, 3x screens): about 3 KB, WebP only (docs/design-2026-12-22/thinking-brain.md 4.3)
save_webp(sharpen_small(emblem, 96), "assets/brand/emblem-96.webp", 82)

# ---------- full logo ----------
for w in (960, 1600):
    r = logo.resize((w, w), Image.LANCZOS) if w < 1024 else logo   # never upscale: "1600" keeps the 1024 px original
    save_webp(r, f"assets/brand/logo-full-{w}.webp", 82)
    r.save(f"assets/brand/logo-full-{w}.jpg", "JPEG", quality=84, optimize=True, progressive=True)

# ---------- wordmark ----------
band = fade_ground(logo.crop(BAND_BOX), radial=False)
save_webp(band, "assets/brand/wordmark.webp", 86)
name = key_alpha(logo.crop(NAME_BOX))
tag = key_alpha(logo.crop(TAG_BOX), lo=28, hi=110)
save_webp(name, "assets/brand/wordmark-name.webp", 88)
save_webp(tag, "assets/brand/wordmark-tag.webp", 88)
name.save("assets/brand/wordmark-name.png", optimize=True)

# ---------- icons ----------
def q(im):  # PNG icons over 128 px: 256-colour palette + dither keeps them under the 250 KB image budget
    return im.quantize(colors=256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.FLOYDSTEINBERG)


def on_ink(scale, size):
    can = Image.new("RGB", (size, size), tuple(int(v) for v in INK))
    s = round(size * scale)
    e = sharpen_small(emblem, s)
    can.paste(e, ((size - s) // 2, (size - s) // 2))
    return can

sharpen_small(emblem, 192).save("assets/icons/icon-192.png", optimize=True)
q(sharpen_small(emblem, 512)).save("assets/icons/icon-512.png", optimize=True)
q(on_ink(0.80, 512)).save("assets/icons/icon-maskable-512.png", optimize=True)
on_ink(0.92, 180).save("assets/icons/apple-touch-icon.png", optimize=True)
sharpen_small(emblem, 48).save("assets/icons/favicon.png", optimize=True)

for d in ("assets/brand", "assets/icons"):
    for f in sorted(os.listdir(d)):
        print(f"{d}/{f}", os.path.getsize(os.path.join(d, f)) // 1024, "KB")
