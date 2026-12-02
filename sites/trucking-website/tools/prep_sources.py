# usage: python3 tools/prep_sources.py   (run from the site folder)
# Renames the supplied photos by role and crops brochure stills to remove brochure
# text, logos and QR codes. Reads _source/original/, writes _source/roles/.
# Then run: python3 tools/optimize_images.py _source/roles assets/img
import os
from PIL import Image, ImageOps

SRC, OUT = "_source/original", "_source/roles"
# role name: (original file, crop as fractions left, top, width, height or None)
ROLES = {
    "tipper-gtl-8x4-3q.webp":       ("auman-gtl-8x4-dump-truck-green-front.webp", None),
    "tipper-gtl-8x4-front.webp":    ("auman-gtl-8x4-dump-truck-green-angle.webp", None),
    "tipper-6056-8x4.webp":         ("auman-6056-8x4-tolva-e6.webp", None),
    "tractor-bj4269.webp":          ("auman-r-bj4269.webp", None),
    "tractor-bj4269-saltflat.webp": ("auman-r-bj4269-hero.webp", None),
    "tractor-galaxy-highway.jpg":   ("auman-galaxy-6x4-highway-trailer.jpg", (0, 0.12, 1, 0.67)),
    "tractor-galaxy-headon.jpg":    ("auman-galaxy-6x4-head-on-road.jpg", (0.3, 0.015, 0.5, 0.93)),
    "tractor-galaxy-sunset.jpg":    ("auman-galaxy-6x4-catalog-hero.jpg", (0, 0.33, 1, 0.6)),
    "tractor-galaxy-studio.jpg":    ("auman-galaxy-6x4-studio-angles.jpg", (0.513, 0, 0.487, 0.635)),
    "tractor-galaxy-cab.jpg":       ("auman-galaxy-cabin-interior.jpg", (0.252, 0.015, 0.256, 0.63)),
    "tractor-460-amt-road.jpg":     ("auman-r-460-amt-6x4-tractor-hero.jpg", (0, 0.12, 1, 0.7)),
    "cargo-auman-c.webp":           ("auman-c-heavy-duty-truck.webp", None),
    "reefer-bj1186.webp":           ("auman-d-bj1186.webp", None),
    "reefer-bj1186-saltflat.webp":  ("auman-d-bj1186-hero.webp", None),
    "reefer-aumark-open.webp":      ("auman-job-ready-refrigerated-chiller.webp", None),
    "reefer-aumark.webp":           ("auman-job-ready-refrigerated-fridgeT.webp", None),
}

os.makedirs(OUT, exist_ok=True)
for role, (src, crop) in ROLES.items():
    im = ImageOps.exif_transpose(Image.open(os.path.join(SRC, src)))
    if im.mode in ("RGBA", "LA", "P"):
        # Cut-out product shots: put them on white like the other studio photos.
        im = im.convert("RGBA")
        bg = Image.new("RGB", im.size, (255, 255, 255))
        bg.paste(im, mask=im.getchannel("A"))
        im = bg
    im = im.convert("RGB")
    if crop:
        l, t, w, h = crop
        W, H = im.size
        im = im.crop((round(l * W), round(t * H), round((l + w) * W), round((t + h) * H)))
    path = os.path.join(OUT, role)
    if role.endswith(".webp"):
        im.save(path, "WEBP", quality=95, method=6)
    else:
        im.save(path, "JPEG", quality=95, optimize=True)
    print(f"{role:32s} {im.width}x{im.height}  <- {src}")
