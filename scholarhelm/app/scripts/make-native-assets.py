#!/usr/bin/env python3
"""Checkpoint 8: the iPhone and Android app icons and launch screens.

Made only from the owner's real logo, resources/logo-source-384.jpg (a copy
of the owner's 384 x 384 app icon, the same artwork the welcome screen
shows). Nothing is drawn: the logo is placed, whole, on a plain brand
colour from the design tokens (src/styles.css).

  Icon background (Android): --color-accent  #0d5c43 (brand emerald)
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
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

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
    icon = resized(src, 1024, allow_any=True)
    icon.save(icon_dir / 'AppIcon-1024.png', optimize=True)
    icon.save(RES / 'icon-1024-stand-in.png', optimize=True)
    write_json(icon_dir / 'Contents.json', {
        'images': [{'filename': 'AppIcon-1024.png', 'idiom': 'universal', 'platform': 'ios', 'size': '1024x1024'}],
        'info': {'author': 'xcode', 'version': 1},
    })
    notes.append('iOS app icon 1024 px (stretched 2.67x from 384 px: stand-in)')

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


def android(src: Image.Image) -> list[str]:
    notes = []
    for name, k in DENSITIES.items():
        d = ANDROID / f'mipmap-{name}'
        # Older phones: the whole logo, corners slightly rounded.
        side = round(48 * k)
        rounded(resized(src, side), round(side * 0.1)).save(d / 'ic_launcher.png', optimize=True)
        # Round icon: the logo inside an emerald circle.
        disc = Image.new('RGBA', (side, side), EMERALD + (255,))
        disc.putalpha(circle_mask(side))
        inner = round(side * 0.75)
        piece = rounded(resized(src, inner), round(inner * 0.15))
        disc.alpha_composite(piece, ((side - inner) // 2, (side - inner) // 2))
        disc.save(d / 'ic_launcher_round.png', optimize=True)
        # Android 8 and later: the logo (54 of 108 dp, rounded 8 dp) on a
        # see-through layer over the emerald background, so it stays whole
        # inside every shape a phone cuts icons to (circle, squircle, square).
        full = round(108 * k)
        inner = round(54 * k)
        layer = Image.new('RGBA', (full, full), (0, 0, 0, 0))
        piece = rounded(resized(src, inner), round(8 * k))
        layer.alpha_composite(piece, ((full - inner) // 2, (full - inner) // 2))
        layer.save(d / 'ic_launcher_foreground.png', optimize=True)
    (ANDROID / 'values/ic_launcher_background.xml').write_text(
        '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n'
        '    <!-- Brand emerald (design token --color-accent), behind the logo. -->\n'
        '    <color name="ic_launcher_background">#0D5C43</color>\n</resources>\n'
    )
    notes.append('Android icons: legacy, round and adaptive (foreground + emerald background), 5 densities')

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
    resized(src, 512, allow_any=True).save(STORE / 'play-icon-512.png', optimize=True)
    # The logo at its own size on the brand emerald (no words or pictures added).
    centred((1024, 500), EMERALD, rounded(src, 32)).save(STORE / 'play-feature-graphic-1024x500.png', optimize=True)
    return ['Google Play icon 512 px (stretched 1.33x: stand-in) and feature graphic 1024 x 500']


def main() -> None:
    src = logo()
    print(f'Source: {SOURCE.relative_to(APP)} ({src.size[0]} x {src.size[1]})')
    for n in ios(src) + android(src) + store(src):
        print(' -', n)


if __name__ == '__main__':
    main()
