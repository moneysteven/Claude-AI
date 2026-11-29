"""Build the self-hosted web fonts and their metric-matched fallbacks.

Sources: Google Fonts files as packaged by Fontsource (latin subset):
  @fontsource-variable/newsreader  (wght 200-800, opsz 6-72)
  @fontsource-variable/archivo     (wght 100-900, wdth 62-125)
  @fontsource/ibm-plex-mono        (500)
All are SIL Open Font License 1.1.

Outputs (axis ranges from the brief, 2.3):
  public/fonts/newsreader-roman.woff2   wght 300-600, opsz 6-72   (preloaded)
  public/fonts/newsreader-italic.woff2  wght 300-600, opsz 6-72   (pull quote, reviews)
  public/fonts/archivo.woff2            wght 500-650, wdth 112-125 (labels and UI)
  public/fonts/ibm-plex-mono-500.woff2  500                       (preloaded: counter, clock, data)
  scripts/assets/fonts/*.ttf            static instances used to outline seal and OG text
  src/css/fonts.css                     @font-face rules + size-adjusted local fallbacks

Run: python3 -I scripts/build-fonts.py   (needs: pip install fonttools brotli)
"""
import os, shutil, sys
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NM = os.path.join(ROOT, 'node_modules')
PUB = os.path.join(ROOT, 'public', 'fonts')
ASSETS = os.path.join(ROOT, 'scripts', 'assets', 'fonts')
os.makedirs(PUB, exist_ok=True)
os.makedirs(ASSETS, exist_ok=True)

NEWS = os.path.join(NM, '@fontsource-variable/newsreader/files/newsreader-latin-opsz-normal.woff2')
NEWS_I = os.path.join(NM, '@fontsource-variable/newsreader/files/newsreader-latin-opsz-italic.woff2')
ARCH = os.path.join(NM, '@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2')
MONO = os.path.join(NM, '@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff2')


def limit(src, dst, axes):
    font = TTFont(src)
    out = instancer.instantiateVariableFont(font, axes)
    out.flavor = 'woff2'
    out.save(dst)
    print('web  ', os.path.relpath(dst, ROOT), os.path.getsize(dst), 'bytes')


def static(src, dst, axes):
    font = TTFont(src)
    out = instancer.instantiateVariableFont(font, axes)
    out.flavor = None
    out.save(dst)
    print('ttf  ', os.path.relpath(dst, ROOT))
    return dst


# 1. Web fonts, restricted to the axis ranges the design uses.
limit(NEWS, os.path.join(PUB, 'newsreader-roman.woff2'), {'wght': (300, 600), 'opsz': (6, 72)})
limit(NEWS_I, os.path.join(PUB, 'newsreader-italic.woff2'), {'wght': (300, 600), 'opsz': (6, 72)})
limit(ARCH, os.path.join(PUB, 'archivo.woff2'), {'wght': (500, 650), 'wdth': (112, 125)})
shutil.copyfile(MONO, os.path.join(PUB, 'ibm-plex-mono-500.woff2'))
print('web  ', 'public/fonts/ibm-plex-mono-500.woff2')

# 2. Static instances for outlining text in the seal / OG image (no live text there).
static(NEWS, os.path.join(ASSETS, 'Newsreader-SemiBold-24.ttf'), {'wght': 600, 'opsz': 24})
static(NEWS, os.path.join(ASSETS, 'Newsreader-Medium-72.ttf'), {'wght': 500, 'opsz': 72})
static(ARCH, os.path.join(ASSETS, 'Archivo-SemiBold-118.ttf'), {'wght': 600, 'wdth': 118})
mono = TTFont(MONO); mono.flavor = None; mono.save(os.path.join(ASSETS, 'IBMPlexMono-Medium.ttf'))
print('ttf  ', 'scripts/assets/fonts/IBMPlexMono-Medium.ttf')

# 3. Fallback metrics. Average advance width weighted by letter frequency (as Capsize does),
#    measured on the instance actually used, against metric-compatible local fonts.
LOWER = {'a': 8.2, 'b': 1.5, 'c': 2.8, 'd': 4.3, 'e': 12.7, 'f': 2.2, 'g': 2.0, 'h': 6.1, 'i': 7.0,
         'j': 0.15, 'k': 0.77, 'l': 4.0, 'm': 2.4, 'n': 6.7, 'o': 7.5, 'p': 1.9, 'q': 0.095, 'r': 6.0,
         's': 6.3, 't': 9.1, 'u': 2.8, 'v': 0.98, 'w': 2.4, 'x': 0.15, 'y': 2.0, 'z': 0.074, ' ': 18.0}
UPPER = {k.upper() if k != ' ' else ' ': v for k, v in LOWER.items()}


def avg_width(font, weights):
    cmap = font.getBestCmap(); hmtx = font['hmtx']; upm = font['head'].unitsPerEm
    total = sum(weights.values())
    return sum(hmtx[cmap[ord(ch)]][0] * w for ch, w in weights.items()) / total / upm


def vmetrics(font):
    upm = font['head'].unitsPerEm; os2 = font['OS/2']; hhea = font['hhea']
    if os2.fsSelection & (1 << 7):  # USE_TYPO_METRICS
        return os2.sTypoAscender / upm, -os2.sTypoDescender / upm, os2.sTypoLineGap / upm
    return hhea.ascent / upm, -hhea.descent / upm, hhea.lineGap / upm


def inst(src, axes):
    return instancer.instantiateVariableFont(TTFont(src), axes)


SYS = '/usr/share/fonts/truetype/liberation/'
pairs = [
    # (family, used instance, weights, fallback local names, metric-compatible file, descriptors)
    # Text (19 px, opsz 16-19) and display (wght 340 at viewport scale, opsz 72) differ in width,
    # so headlines get their own fallback face.
    ('Newsreader', inst(NEWS, {'wght': 400, 'opsz': 18}), LOWER,
     ['Times New Roman', 'TimesNewRomanPSMT', 'Liberation Serif'], SYS + 'LiberationSerif-Regular.ttf', 'font-style: normal;'),
    ('Newsreader Display', inst(NEWS, {'wght': 340, 'opsz': 72}), LOWER,
     ['Times New Roman', 'TimesNewRomanPSMT', 'Liberation Serif'], SYS + 'LiberationSerif-Regular.ttf', 'font-style: normal;'),
    ('Newsreader Italic', inst(NEWS_I, {'wght': 380, 'opsz': 48}), LOWER,
     ['Times New Roman Italic', 'TimesNewRomanPS-ItalicMT', 'Liberation Serif Italic'], SYS + 'LiberationSerif-Italic.ttf', 'font-style: italic;'),
    ('Archivo', inst(ARCH, {'wght': 600, 'wdth': 120}), UPPER,
     ['Arial Bold', 'Arial-BoldMT', 'Liberation Sans Bold'], SYS + 'LiberationSans-Bold.ttf', 'font-weight: 551 900;'),
    ('Archivo', inst(ARCH, {'wght': 500, 'wdth': 120}), UPPER,
     ['Arial', 'ArialMT', 'Liberation Sans'], SYS + 'LiberationSans-Regular.ttf', 'font-weight: 100 550;'),
    ('IBM Plex Mono', TTFont(MONO), LOWER,
     ['Courier New', 'CourierNewPSMT', 'Liberation Mono'], SYS + 'LiberationMono-Regular.ttf', ''),
]
rules = []
for family, used, weights, locals_, fb_file, extra in pairs:
    fb = TTFont(fb_file)
    size_adjust = avg_width(used, weights) / avg_width(fb, weights)
    asc, desc, gap = vmetrics(used)
    src = ', '.join('local("%s")' % n for n in locals_)
    rules.append(
        '@font-face {\n  font-family: "%s Fallback";\n  src: %s;\n  %s\n  size-adjust: %.2f%%;\n'
        '  ascent-override: %.2f%%;\n  descent-override: %.2f%%;\n  line-gap-override: %.2f%%;\n}'
        % (family, src, extra, size_adjust * 100, asc / size_adjust * 100, desc / size_adjust * 100,
           gap / size_adjust * 100))
    print('fallback', family, extra or '', 'size-adjust %.2f%%' % (size_adjust * 100))

css = """/* Generated by scripts/build-fonts.py. Do not edit by hand.
   Google Fonts (via Fontsource), latin subset, SIL Open Font License 1.1. */

@font-face {
  font-family: "Newsreader";
  src: url("/fonts/newsreader-roman.woff2") format("woff2");
  font-weight: 300 600;
  font-style: normal;
  font-display: swap;
}
@font-face {
  font-family: "Newsreader";
  src: url("/fonts/newsreader-italic.woff2") format("woff2");
  font-weight: 300 600;
  font-style: italic;
  font-display: swap;
}
@font-face {
  font-family: "Archivo";
  src: url("/fonts/archivo.woff2") format("woff2");
  font-weight: 500 650;
  font-stretch: 112% 125%;
  font-style: normal;
  font-display: swap;
}
@font-face {
  font-family: "IBM Plex Mono";
  src: url("/fonts/ibm-plex-mono-500.woff2") format("woff2");
  font-weight: 500;
  font-style: normal;
  font-display: swap;
}

/* Metric-matched local fallbacks so the swap does not move layout. */
""" + '\n'.join(rules) + '\n'
open(os.path.join(ROOT, 'src', 'css', 'fonts.css'), 'w').write(css)
print('css   src/css/fonts.css')
