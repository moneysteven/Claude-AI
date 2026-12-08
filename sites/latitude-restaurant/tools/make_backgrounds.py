# usage: python3 tools/make_backgrounds.py   (from the site folder)
# Soft, blurred section backgrounds made from the venue's own photos (the CSS darkens them and adds the globe lines).
# Writes assets/img/bg-<name>.webp, small on purpose: the blur hides the low resolution.
from PIL import Image, ImageFilter, ImageEnhance
BG = {  # section -> photo master in _source/web
    "cooking": "fish-pot",       # What's cooking: warm amber curry
    "menu": "fried-plate",       # Food menu: reds and greens
    "drinks": "bar-night",       # Drinks: the blue-lit bar
    "vibe": "lounge-room",       # Pick your vibe: the neon lounge room
    "gallery": "logo-wall",      # Gallery: the purple Latitude globe wall
    "visit": "facade",           # Visit: the front at night
    "footer": "bar-full",        # Footer: the bar
}
for name, src in BG.items():
    im = Image.open(f"_source/web/{src}.jpg").convert("RGB")
    im.thumbnail((960, 960), Image.LANCZOS)
    im = im.filter(ImageFilter.GaussianBlur(14))
    im = ImageEnhance.Color(im).enhance(1.3)
    im = ImageEnhance.Contrast(im).enhance(1.1)
    im.save(f"assets/img/bg-{name}.webp", "WEBP", quality=55, method=6)
    print(name, im.size)
