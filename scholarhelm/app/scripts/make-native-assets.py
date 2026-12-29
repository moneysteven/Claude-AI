#!/usr/bin/env python3
"""Checkpoint 8: the iPhone and Android app icons and launch screens.

Made only from the owner's real logo, resources/logo-source-384.jpg (a copy
of the owner's 384 x 384 app icon, the same artwork the welcome screen
shows). Nothing is drawn: the logo is placed, whole, on a plain brand
colour from the design tokens (src/styles.css).

  Android icons: like the iPhone icon, the whole logo fills the shape the
    phone cuts (squircle, rounded square or circle): no emerald plate, no
    logo shrunk inside a circle (the owner's request, 29 December 2026).
    The hidden edge of the adaptive icon continues the logo's own edge.
  Feature graphic (Google Play): --color-accent  #0d5c43 (brand emerald)
  Launch screen, Day:        --color-page    #faf8f3
  Launch screen, Night:      --color-page    #0b0d0f (Night)

The logo is only 384 px, so it is never made bigger than 1.25 times its
own size, except the 1024 px App Store icon, which Apple requires and which
has to be stretched 2.67 times: it is a stand-in until the owner sends a
1024 x 1024 (or larger) original (OWNER-DECISIONS.md, open question 12).

Run from scholarhelm/app:  python3 scripts/make-native-assets.py
Needs Pillow (free): pip install pillow
"""
from __future__ import annotations

import json
import math
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

APP = Path(__file__).resolve().parent.parent
RES = APP / 'resources'
SOURCE = RES / 'logo-source-384.jpg'
IOS = APP / 'ios/App/App/Assets.xcassets'
ANDROID = APP / 'android/app/src/main/res'
STORE = APP.parent / 'docs/store'

EMERALD = (0x0D, 0x5C, 0x43)
DAY = (0xFA, 0xF8, 0xF3)
NIGHT = (0x0B, 0x0D, 0x0F)
MAX_STRETCH = 1.25  # never larger than this, except the App Store icon

DENSITIES = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}


def logo() -> Image.Image:
    im = Image.open(SOURCE).convert('RGB')
    assert im.size[0] == im.size[1], 'the logo must be square'
    return im


def resized(im: Image.Image, side: int, allow_any: bool = False) -> Image.Image:
    if not allow_any and side > im.size[0] * MAX_STRETCH:
        raise SystemExit(f'{side} px would stretch the {im.size[0]} px logo too far')
    out = im.resize((side, side), Image.LANCZOS)
    if side > im.size[0]:
        # A light sharpen after stretching, so the edges are not soft.
        out = out.filter(ImageFilter.UnsharpMask(radius=1.2, percent=60, threshold=2))
    return out


def rounded(im: Image.Image, radius: int) -> Image.Image:
    """The logo with rounded corners, on a see-through background (drawn 4x, then shrunk, for smooth corners)."""
    s = im.size[0]
    big = Image.new('L', (s * 4, s * 4), 0)
    ImageDraw.Draw(big).rounded_rectangle((0, 0, s * 4 - 1, s * 4 - 1), radius * 4, fill=255)
    mask = big.resize((s, s), Image.LANCZOS)
    out = im.convert('RGBA')
    out.putalpha(mask)
    return out


def circle_mask(side: int) -> Image.Image:
    big = Image.new('L', (side * 4, side * 4), 0)
    ImageDraw.Draw(big).ellipse((0, 0, side * 4 - 1, side * 4 - 1), fill=255)
    return big.resize((side, side), Image.LANCZOS)


def centred(canvas: tuple[int, int], colour: tuple[int, int, int], piece: Image.Image) -> Image.Image:
    out = Image.new('RGB', canvas, colour)
    x = (canvas[0] - piece.size[0]) // 2
    y = (canvas[1] - piece.size[1]) // 2
    out.paste(piece, (x, y), piece if piece.mode == 'RGBA' else None)
    return out


def write_json(path: Path, data: dict) -> None:
    path.write_text(json.dumps(data, indent=2) + '\n')


def ios(src: Image.Image) -> list[str]:
    notes = []
    # App icon: one 1024 px picture; Xcode makes every smaller size from it.
    # Apple does not allow see-through pixels, and rounds the corners itself.
    icon_dir = IOS / 'AppIcon.appiconset'
    for f in icon_dir.glob('*.png'):
        f.unlink()
    icon = whole_icon(src, 1024, 'squircle')  # full-bleed square: iOS rounds the corners
    icon.save(icon_dir / 'AppIcon-1024.png', optimize=True)
    icon.save(RES / 'icon-1024-stand-in.png', optimize=True)
    write_json(icon_dir / 'Contents.json', {
        'images': [{'filename': 'AppIcon-1024.png', 'idiom': 'universal', 'platform': 'ios', 'size': '1024x1024'}],
        'info': {'author': 'xcode', 'version': 1},
    })
    notes.append('iOS app icon 1024 px, whole logo inside the iPhone shape (from 384 px: stand-in)')

    # Launch screen: the logo at its own size in the middle of a 2732 px
    # square, Day and Night. The launch screen fills the phone's screen with
    # the middle of this square.
    splash_dir = IOS / 'Splash.imageset'
    for f in splash_dir.glob('*.png'):
        f.unlink()
    piece = rounded(src, 40)
    day = centred((2732, 2732), DAY, piece)
    night = centred((2732, 2732), NIGHT, piece)
    day.save(splash_dir / 'splash-day.png', optimize=True)
    night.save(splash_dir / 'splash-night.png', optimize=True)
    day.save(RES / 'splash-day-2732.png', optimize=True)
    night.save(RES / 'splash-night-2732.png', optimize=True)
    write_json(splash_dir / 'Contents.json', {
        'images': [
            {'idiom': 'universal', 'filename': 'splash-day.png', 'scale': '1x'},
            {'idiom': 'universal', 'filename': 'splash-night.png', 'scale': '1x',
             'appearances': [{'appearance': 'luminosity', 'value': 'dark'}]},
            {'idiom': 'universal', 'filename': 'splash-day.png', 'scale': '2x'},
            {'idiom': 'universal', 'filename': 'splash-night.png', 'scale': '2x',
             'appearances': [{'appearance': 'luminosity', 'value': 'dark'}]},
            {'idiom': 'universal', 'filename': 'splash-day.png', 'scale': '3x'},
            {'idiom': 'universal', 'filename': 'splash-night.png', 'scale': '3x',
             'appearances': [{'appearance': 'luminosity', 'value': 'dark'}]},
        ],
        'info': {'author': 'xcode', 'version': 1},
    })
    notes.append('iOS launch screen 2732 px, Day and Night, logo at 384 px (not stretched)')
    return notes


def squircle_mask(side: int, n: float = 5.0) -> Image.Image:
    """The iPhone icon shape: a superellipse |x|^n + |y|^n = 1 (continuous
    corners, about 22.37 % of the side), drawn 4x, then shrunk, so it is smooth."""
    big = side * 4
    r = big / 2
    pts = []
    for i in range(720):
        t = 2 * math.pi * i / 720
        c, s = math.cos(t), math.sin(t)
        pts.append((r + r * math.copysign(abs(c) ** (2 / n), c), r + r * math.copysign(abs(s) ** (2 / n), s)))
    m = Image.new('L', (big, big), 0)
    ImageDraw.Draw(m).polygon(pts, fill=255)
    return m.resize((side, side), Image.LANCZOS)


def masked(im: Image.Image, mask: Image.Image) -> Image.Image:
    out = im.convert('RGBA')
    out.putalpha(ImageChops.multiply(out.getchannel('A'), mask))
    return out


def full_bleed_layer(src: Image.Image, k: float) -> Image.Image:
    """Android 8+ foreground, 108 dp: the whole logo fills the 72 dp the phone
    shows (like the iPhone icon), and the hidden 18 dp band round it continues
    the logo's own edge pixels, softened, so when a phone zooms or moves the
    icon no plate, border or see-through edge appears."""
    full, inner = round(108 * k), round(72 * k)
    pad = (full - inner) // 2
    art = resized(src, inner)
    out = Image.new('RGB', (full, full))
    # Stretch each edge strip outward, then the corners, then soften the band.
    out.paste(art.crop((0, 0, inner, 1)).resize((inner, pad)), (pad, 0))
    out.paste(art.crop((0, inner - 1, inner, inner)).resize((inner, full - pad - inner)), (pad, pad + inner))
    out.paste(art.crop((0, 0, 1, inner)).resize((pad, inner)), (0, pad))
    out.paste(art.crop((inner - 1, 0, inner, inner)).resize((full - pad - inner, inner)), (pad + inner, pad))
    for (cx, cy), (px, py) in (((0, 0), (0, 0)), ((inner - 1, 0), (pad + inner, 0)),
                               ((0, inner - 1), (0, pad + inner)), ((inner - 1, inner - 1), (pad + inner, pad + inner))):
        out.paste(art.getpixel((cx, cy)), (px, py, px + (pad if px == 0 else full - pad - inner),
                                           py + (pad if py == 0 else full - pad - inner)))
    out = out.filter(ImageFilter.GaussianBlur(max(1, round(3 * k))))
    out.paste(art, (pad, pad))
    return out


# ---------------------------------------------------------------------------
# Whole-logo icons (owner, 29 December 2026): "I want the whole picture visible
# in every shape: squircle, rounded square, circle and iPhone." The artwork is
# never cut, recoloured or redrawn: it is placed as large as it can be with the
# graduate, cap, book, bus, "ScholarHelm JA" and "LEARN . TRACK . ACHIEVE"
# inside each shape's safe area, and the scene's own edge colours are carried
# outward (more softly the further out) so the shape is filled edge to edge
# with no box or seam.
# The parts that must stay whole (in 384 px logo coordinates): cap, graduate, book, bus, name, tagline.
KEEP = [(92,0),(218,0),(60,60),(330,40),(262,132),(384,132),(384,230),(70,212),(322,212),
        (14,270),(374,270),(14,342),(374,342),(46,381),(344,381)]
def inside_circle(px, py, S, r):
    return math.hypot(px - S/2, py - S/2) <= r
def inside_squircle(px, py, S, inset, n=5.0):
    a = S/2 - inset
    x, y = abs(px - S/2)/a, abs(py - S/2)/a
    return x**n + y**n <= 1
def fit(src, S, test):
    """Largest logo size L and offset so every KEEP point passes test."""
    best = None
    for L in range(int(S*1.2), int(S*0.2), -2):
        k = L / src.size[0]
        xs = [p[0]*k for p in KEEP]; ys = [p[1]*k for p in KEEP]
        # centre the KEEP box, then try small nudges
        bx = (S - (max(xs)+min(xs)))/2; by = (S - (max(ys)+min(ys)))/2
        for dx in range(-int(S*.04), int(S*.04)+1, max(1, S//128)):
            for dy in range(-int(S*.04), int(S*.04)+1, max(1, S//128)):
                ox, oy = bx+dx, by+dy
                if all(test(x+ox, y+oy) for x, y in zip(xs, ys)):
                    return L, ox, oy
    raise SystemExit('no fit')
def compose(src, S, L, ox, oy):
    """Background: the logo mirrored outward on every side (so the scene carries on
    without a seam) and blurred more the further it is from the logo; foreground:
    the logo itself, unchanged, with a soft edge so no line shows."""
    big = src.resize((L, L), Image.LANCZOS)
    # Carry the edge pixels straight outward (no mirrored copies of words or pictures).
    tile = Image.new('RGB', (L*3, L*3))
    e = max(1, L//96)  # a thin strip, averaged, so single pixels do not streak
    tile.paste(big, (L, L))
    tile.paste(big.crop((0, 0, L, e)).resize((3, 1), Image.BOX).resize((L, L), Image.BICUBIC), (L, 0))
    tile.paste(big.crop((0, L-e, L, L)).resize((3, 1), Image.BOX).resize((L, L), Image.BICUBIC), (L, 2*L))
    tile.paste(big.crop((0, 0, e, L)).resize((1, 6), Image.BOX).resize((L, L), Image.BICUBIC), (0, L))
    tile.paste(big.crop((L-e, 0, L, L)).resize((1, 6), Image.BOX).resize((L, L), Image.BICUBIC), (2*L, L))
    for (cx, cy), (px, py) in (((0, 0), (0, 0)), ((L-e, 0), (2*L, 0)), ((0, L-e), (0, 2*L)), ((L-e, L-e), (2*L, 2*L))):
        tile.paste(big.crop((cx, cy, cx+e, cy+e)).resize((L, L)), (px, py))
    ox, oy = round(ox), round(oy)
    base = Image.new('RGB', (S, S)); base.paste(tile, (ox - L, oy - L))
    # distance (px) outside the logo square
    box = Image.new('L', (S, S), 0); ImageDraw.Draw(box).rectangle((ox, oy, ox+L-1, oy+L-1), fill=255)
    out = base.filter(ImageFilter.GaussianBlur(L*0.004))
    for frac, sigma in ((0.02, 0.012), (0.06, 0.03), (0.12, 0.055)):
        grow = round(L*frac)
        near = box.filter(ImageFilter.MaxFilter(1))  # placeholder
        m = Image.new('L', (S, S), 255)
        ImageDraw.Draw(m).rectangle((ox-grow, oy-grow, ox+L-1+grow, oy+L-1+grow), fill=0)
        m = m.filter(ImageFilter.GaussianBlur(max(1, L*frac*0.6)))
        out = Image.composite(base.filter(ImageFilter.GaussianBlur(L*sigma)), out, m)
    f = max(2, round(L*0.02))
    m = Image.new('L', (L, L), 0)
    ImageDraw.Draw(m).rectangle((f, f, L-1-f, L-1-f), fill=255)
    m = m.filter(ImageFilter.GaussianBlur(f*0.7))
    fg = big.convert('RGBA'); fg.putalpha(m)
    return out, fg, (ox, oy)
def flat(bg, fg, pos):
    out = bg.convert('RGBA'); out.alpha_composite(fg, pos); return out.convert('RGB')


def whole_icon(src: Image.Image, side: int, shape: str) -> Image.Image:
    """A flat square icon, side px: 'squircle' fits the iPhone / Google Play /
    rounded-square shapes, 'circle' fits a circle."""
    S = side * 2  # drawn at 2x, then shrunk
    if shape == 'circle':
        L, ox, oy = fit(src, S, lambda x, y: inside_circle(x, y, S, S / 2 * 0.97))
    else:
        L, ox, oy = fit(src, S, lambda x, y: inside_squircle(x, y, S, S * 0.03))
    return flat(*compose(src, S, L, ox, oy)).resize((side, side), Image.LANCZOS)


def adaptive_layers(src: Image.Image, k: float) -> tuple[Image.Image, Image.Image]:
    """Android 8+ icon, 108 dp: back layer = the carried-out scene, front layer
    = the logo inside the central 66 dp safe circle (transparent round it)."""
    full = round(108 * k)
    S = full * 2
    L, ox, oy = fit(src, S, lambda x, y: inside_circle(x, y, S, S * 33 / 108))
    bg, fg, pos = compose(src, S, L, ox, oy)
    front = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    front.alpha_composite(fg, pos)
    return bg.resize((full, full), Image.LANCZOS), front.resize((full, full), Image.LANCZOS)


def previous_preview(src: Image.Image, side: int, shape: str) -> Image.Image:
    """The 28 December full-bleed icon (cut off by every shape), kept only for the before picture."""
    layer = full_bleed_layer(src, 4)  # xxxhdpi
    full = layer.size[0]
    cut = round(full * 18 / 108)
    view = layer.crop((cut, cut, full - cut, full - cut)).resize((side, side), Image.LANCZOS)
    if shape == 'circle':
        return masked(view, circle_mask(side))
    if shape == 'squircle':
        return masked(view, squircle_mask(side))
    return rounded(view, round(side * 0.12))  # the rounded square some phones use


def adaptive_preview(src: Image.Image, side: int, shape: str) -> Image.Image:
    """What a phone shows: the middle 72 of the 108 dp layers, cut to its shape."""
    bg, fg = adaptive_layers(src, 4)  # xxxhdpi
    layer = bg.convert('RGBA'); layer.alpha_composite(fg)
    full = layer.size[0]
    cut = round(full * 18 / 108)
    view = layer.crop((cut, cut, full - cut, full - cut)).resize((side, side), Image.LANCZOS)
    if shape == 'circle':
        return masked(view, circle_mask(side))
    if shape == 'squircle':
        return masked(view, squircle_mask(side))
    return rounded(view, round(side * 0.12))


def android(src: Image.Image) -> list[str]:
    notes = []
    for name, k in DENSITIES.items():
        d = ANDROID / f'mipmap-{name}'
        side = round(48 * k)
        # Older phones: the whole logo inside an iPhone-style rounded square,
        # and inside a circle for round-icon phones.
        masked(whole_icon(src, side, 'squircle'), squircle_mask(side)).save(d / 'ic_launcher.png', optimize=True)
        masked(whole_icon(src, side, 'circle'), circle_mask(side)).save(d / 'ic_launcher_round.png', optimize=True)
        # Android 8 and later: back layer (the scene carried outward) and front
        # layer (the logo in the safe circle); the phone cuts its own shape.
        back, front = adaptive_layers(src, k)
        back.save(d / 'ic_launcher_background.png', optimize=True)
        front.save(d / 'ic_launcher_foreground.png', optimize=True)
    old_colour = ANDROID / 'values/ic_launcher_background.xml'
    if old_colour.exists():
        old_colour.unlink()
    for f in ('ic_launcher.xml', 'ic_launcher_round.xml'):
        (ANDROID / 'mipmap-anydpi-v26' / f).write_text(
            '<?xml version="1.0" encoding="utf-8"?>\n'
            '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n'
            '    <background android:drawable="@mipmap/ic_launcher_background"/>\n'
            '    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>\n'
            '</adaptive-icon>\n')
    notes.append('Android icons: adaptive back and front layers, older square and round icons, whole logo in every shape')

    # Launch screens, portrait and landscape, Day and Night: the logo
    # (120 dp, never stretched more than 1.25 times) in the middle.
    sizes = {'mdpi': (320, 480), 'hdpi': (480, 800), 'xhdpi': (720, 1280), 'xxhdpi': (960, 1600), 'xxxhdpi': (1280, 1920)}
    for name, (w, h) in sizes.items():
        k = DENSITIES[name]
        side = min(round(120 * k), int(src.size[0] * MAX_STRETCH))
        piece = rounded(resized(src, side), round(side * 0.1))
        for night, colour in ((False, DAY), (True, NIGHT)):
            for orient, canvas in (('port', (w, h)), ('land', (h, w))):
                folder = f'drawable-{orient}-night-{name}' if night else f'drawable-{orient}-{name}'
                (ANDROID / folder).mkdir(exist_ok=True)
                centred(canvas, colour, piece).save(ANDROID / folder / 'splash.png', optimize=True)
    # The fallback (no orientation or density in the folder name).
    piece = rounded(resized(src, 160), 16)
    centred((480, 320), DAY, piece).save(ANDROID / 'drawable/splash.png', optimize=True)
    (ANDROID / 'drawable-night').mkdir(exist_ok=True)
    centred((480, 320), NIGHT, piece).save(ANDROID / 'drawable-night/splash.png', optimize=True)
    notes.append('Android launch screens: portrait and landscape, Day and Night, 5 densities')
    return notes


def store(src: Image.Image) -> list[str]:
    """Google Play's own two pictures: the 512 px icon and the 1024 x 500 feature graphic."""
    STORE.mkdir(parents=True, exist_ok=True)
    # 512 px is 1.33 times the logo: a stand-in, like the 1024 px App Store icon.
    # Full-bleed square (Google Play rounds the corners itself); the whole logo inside its rounded shape.
    whole_icon(src, 512, 'squircle').save(STORE / 'play-icon-512.png', optimize=True)
    # The logo at its own size on the brand emerald (no words or pictures added).
    centred((1024, 500), EMERALD, rounded(src, 32)).save(STORE / 'play-feature-graphic-1024x500.png', optimize=True)
    return ['Google Play icon 512 px (whole logo, from 384 px: stand-in) and feature graphic 1024 x 500']


PAPER = (0xF0, 0xEE, 0xE9)
INK = (0x16, 0x16, 0x16)
FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
FONT_BOLD = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'


def font(size: int, bold: bool = False) -> ImageFont.ImageFont:
    try:
        return ImageFont.truetype(FONT_BOLD if bold else FONT, size)
    except OSError:
        return ImageFont.load_default()


def paste(sheet: Image.Image, piece: Image.Image, xy: tuple[int, int]) -> None:
    sheet.paste(piece, xy, piece if piece.mode == 'RGBA' else None)


def screen(size: tuple[int, int], path: Path) -> Image.Image:
    """A launch screen as it fills a phone, with the phone's rounded corners."""
    shot = Image.open(path).convert('RGB')
    w, h = size
    scale = max(w / shot.size[0], h / shot.size[1])
    shot = shot.resize((round(shot.size[0] * scale), round(shot.size[1] * scale)), Image.LANCZOS)
    x, y = (shot.size[0] - w) // 2, (shot.size[1] - h) // 2
    m = Image.new('L', (w * 4, h * 4), 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, w * 4 - 1, h * 4 - 1), 160, fill=255)
    return masked(shot.crop((x, y, x + w, y + h)), m.resize((w, h), Image.LANCZOS))


def contact_sheet(src: Image.Image) -> str:
    """docs/design/ck8/icons-and-splash.png: every icon as a phone shows it."""
    sheet = Image.new('RGB', (2400, 2640), PAPER)
    d = ImageDraw.Draw(sheet)
    h1, h2, small = font(30, True), font(28, True), font(21)
    d.text((40, 30), "ScholarHelm JA: app icons and launch screens (Checkpoint 8), from the owner's 384 px logo", INK, h1)

    d.text((40, 100), 'iPhone app icon (iOS rounds the corners)', INK, h2)
    ios_icon = Image.open(RES / 'icon-1024-stand-in.png').convert('RGB')
    x = 40
    for side in (360, 180, 120, 80, 58):
        paste(sheet, masked(ios_icon.resize((side, side), Image.LANCZOS), squircle_mask(side)), (x, 150))
        d.text((x, 150 + side + 12), f'{side} px', INK, small)
        x += side + 40
    d.multiline_text((x + 20, 170), '1024 px master is stretched from 384 px:\na stand-in until the owner sends a\n1024 x 1024 original.', INK, small, spacing=8)

    d.text((40, 610), 'Android: the whole logo in every shape the phone uses, with the scene carried out to the edges', INK, h2)
    x = 40
    for shape, label in (('squircle', 'squircle (Samsung, many)'), ('rounded', 'rounded square'), ('circle', 'circle (Pixel)')):
        paste(sheet, adaptive_preview(src, 240, shape), (x, 660))
        d.text((x, 915), label, INK, small)
        x += 300
    legacy = ANDROID / 'mipmap-xxxhdpi'
    for f, label in (('ic_launcher.png', 'older phones (192 px)'), ('ic_launcher_round.png', 'older round (192 px)')):
        paste(sheet, Image.open(legacy / f).convert('RGBA'), (x, 684))
        d.text((x, 915), label, INK, small)
        x += 290
    d.text((40, 960), 'Nothing important is cut off in any shape: the scene is carried out to the edges round the whole logo.', INK, small)

    d.text((40, 1030), 'Launch screen: iPhone 6.9 inch (Day, Night) and Android (Day, Night)', INK, h2)
    x = 40
    for path, size in ((IOS / 'Splash.imageset/splash-day.png', (550, 1195)), (IOS / 'Splash.imageset/splash-night.png', (550, 1195)),
                       (ANDROID / 'drawable-port-xxhdpi/splash.png', (520, 780)), (ANDROID / 'drawable-port-night-xxhdpi/splash.png', (520, 780))):
        paste(sheet, screen(size, path), (x, 1080))
        x += size[0] + 50

    d.text((40, 2320), 'Google Play: 512 px icon (full-bleed square; Google rounds the corners) and the 1024 x 500 feature graphic', INK, h2)
    play = Image.open(STORE / 'play-icon-512.png').convert('RGB')
    paste(sheet, play.resize((200, 200), Image.LANCZOS), (40, 2370))
    paste(sheet, masked(play.resize((200, 200), Image.LANCZOS), squircle_mask(200)), (270, 2370))
    feat = Image.open(STORE / 'play-feature-graphic-1024x500.png').convert('RGB')
    paste(sheet, feat.resize((410, 200), Image.LANCZOS), (500, 2370))
    d.text((40, 2590), 'Left: as uploaded. Middle: as Google Play shows it.', INK, small)
    out = APP.parent / 'docs/design/ck8/icons-and-splash.png'
    sheet.save(out, optimize=True)
    return f'Contact sheet: {out.relative_to(APP.parent)}'


def before_after(src: Image.Image) -> str:
    """docs/design/ck8/android-icon-before-after.png."""
    sheet = Image.new('RGB', (1580, 900), PAPER)
    d = ImageDraw.Draw(sheet)
    h1, h2, small = font(30, True), font(26, True), font(21)
    d.text((40, 30), 'App icon: before and after (the owner asked to see the whole picture in every shape)', INK, h1)
    shapes = (('squircle', 'squircle'), ('rounded', 'rounded square'), ('circle', 'circle'))
    for row, (title, fn) in enumerate((('Before (28 December): every shape cut off the edges of the logo', previous_preview),
                                       ('After: the whole logo inside every shape, the scene carried out to the edges', adaptive_preview))):
        y = 100 + row * 380
        d.text((40, y), title, INK, h2)
        x = 40
        for shape, label in shapes:
            paste(sheet, fn(src, 260, shape), (x, y + 50))
            d.text((x, y + 320), label, INK, small)
            x += 310
        if True:
            ios_icon = (Image.open(RES / 'icon-1024-stand-in.png').convert('RGB') if row else resized(src, 1024, allow_any=True)).resize((260, 260), Image.LANCZOS)
            paste(sheet, masked(ios_icon, squircle_mask(260)), (x + 60, y + 50))
            d.text((x + 60, y + 320), 'iPhone', INK, small)
    out = APP.parent / 'docs/design/ck8/android-icon-before-after.png'
    sheet.save(out, optimize=True)
    return f'Before and after: {out.relative_to(APP.parent)}'


def main() -> None:
    src = logo()
    print(f'Source: {SOURCE.relative_to(APP)} ({src.size[0]} x {src.size[1]})')
    for n in ios(src) + android(src) + store(src) + [contact_sheet(src), before_after(src)]:
        print(' -', n)


if __name__ == '__main__':
    main()
