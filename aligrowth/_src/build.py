#!/usr/bin/env python3
"""Assemble aligrowth/index.html (CSS + JS inline) from _src/.
   Also writes _preview/page.html: the same page as a fragment for the Claude Artifact preview
   (fonts inlined, PREVIEW mode on). Run:  python3 _src/build.py"""
import base64, json, os, re

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
read = lambda p: open(os.path.join(HERE, p), encoding='utf-8').read()

# responsive image sets that exist in assets/img: name -> (widths, w, h of the source)
META = {
    'hero': ([640, 1080, 1600], 1932, 2576), 'roots': ([640, 1080, 1600], 1932, 2576), 'ends': ([640, 1080, 1600], 1932, 2576),
    'about': ([600, 1000, 1400], 1932, 2576), 'hand-ritual': ([600, 900, 1200], 1218, 1639), 'hand-chin': ([600, 900, 1200], 1215, 1639),
    'hand-dryer': ([600, 900, 1200], 1218, 1624), 'hand-present': ([600, 900, 1200], 1215, 1624),
    'product-front': ([480, 800, 1200], 1200, 1600), 'product-close': ([480, 800, 1200], 1200, 1200),
}

def picture(m):
    key, sizes, alt, load = m.group(1).split('|')
    widths, W, H = META[key]
    s = lambda ext: ', '.join(f'assets/img/{key}-{w}.{ext} {w}w' for w in widths)
    w0 = widths[-1]; h0 = round(H * w0 / W)
    fallback = widths[1] if len(widths) > 1 else widths[0]
    eager = load == 'eager'
    attrs = 'fetchpriority="high" decoding="async"' if eager else 'loading="lazy" decoding="async"'
    return (f'<picture><source type="image/avif" srcset="{s("avif")}" sizes="{sizes}">'
            f'<source type="image/webp" srcset="{s("webp")}" sizes="{sizes}">'
            f'<img src="assets/img/{key}-{fallback}.jpg" srcset="{s("jpg")}" sizes="{sizes}" width="{w0}" height="{h0}" alt="{alt}" {attrs}></picture>')

body = re.sub(r'\{\{pic:([^}]+)\}\}', picture, read('body.html'))
css, app, scenes, head = read('style.css'), read('app.js'), read('scenes.js'), read('head.html')
wrap = lambda js: "document.addEventListener('DOMContentLoaded',function(){\n" + js + "\n});"
libs = ['assets/js/three.r128.min.js', 'assets/js/supabase-2.45.4.js', 'assets/js/bottle.js']

page = ('<!doctype html>\n<html lang="en" class="no-js">\n<head>\n' + head +
        '<script src="assets/js/config.js" defer></script>\n' + ''.join(f'<script src="{l}" defer></script>\n' for l in libs) +
        '<style>\n' + css + '\n</style>\n</head>\n<body>\n' + body +
        '\n<noscript><style>#loader{display:none}.rv{opacity:1!important;transform:none!important}</style></noscript>' +
        '\n<script>\n' + wrap(app) + '\n</script>\n<script>\n' + wrap(scenes) + '\n</script>\n</body>\n</html>\n')
open(os.path.join(ROOT, 'index.html'), 'w', encoding='utf-8').write(page)

# ---- preview fragment for the Artifact (no doctype/html/head/body; fonts as data URIs; preview mode on)
def inline_font(m):
    path = os.path.join(ROOT, m.group(1))
    return 'url(data:font/woff2;base64,' + base64.b64encode(open(path, 'rb').read()).decode() + ') format("woff2")'
pcss = re.sub(r'url\((assets/fonts/[^)]+\.woff2)\) format\("woff2"\)', inline_font, css)
phead = re.sub(r'<meta charset[^>]*>\n|<meta name="viewport"[^>]*>\n|<link rel="preload" as="font"[^>]*>\n|<link rel="canonical"[^>]*>\n', '', head)
phead = phead.replace('<title>Aligrowth by Alisaundra Lewis | Hair &amp; Scalp Oil</title>', '<title>Aligrowth Website</title>\n<meta name="claude:viewport-fit-sides" content="cover">')
os.makedirs(os.path.join(ROOT, '_preview', 'owner'), exist_ok=True)
# Public sharing of a Claude Artifact only accepts JPEG/PNG/GIF/WebP images and doesn't review font files,
# so the preview leaves out the AVIF copies and embeds the fonts. The live site keeps both.
AVIF_SRC = '<source type="image/avif" srcset="${set(\'avif\')}" sizes="${sizes}">'
assert AVIF_SRC in app, 'AVIF source template not found in app.js'
papp = app.replace(AVIF_SRC, '')
pbody = re.sub(r'<source type="image/avif"[^>]*>', '', body)
phead = re.sub(r'<link rel="preload" as="image" type="image/avif" imagesrcset="([^"]*)"',
               lambda m: '<link rel="preload" as="image" type="image/webp" imagesrcset="' + m.group(1).replace('.avif', '.webp') + '"', phead)
frag = (phead + '<script>window.ALIGROWTH_CONFIG={SUPABASE_URL:"",SUPABASE_ANON_KEY:"",PREVIEW:true};</script>\n' +
        ''.join(f'<script src="{l}"></script>\n' for l in libs if 'supabase' not in l) + '<style>\n' + pcss + '\n</style>\n' + pbody +
        '\n<script>\n' + wrap(papp) + '\n</script>\n<script>\n' + wrap(scenes) + '\n</script>\n')
open(os.path.join(ROOT, '_preview', 'page.html'), 'w', encoding='utf-8').write(frag)
# owner dashboard for the preview: same files, fonts embedded, no font preloads
ocss = open(os.path.join(ROOT, 'owner', 'owner.css'), encoding='utf-8').read()
ocss = re.sub(r'url\("\.\./(assets/fonts/[^")]+\.woff2)"\) format\("woff2"\)', inline_font, ocss)
ohtml = open(os.path.join(ROOT, 'owner', 'index.html'), encoding='utf-8').read()
ohtml = re.sub(r'\s*<link rel="preload" href="\.\./assets/fonts/[^>]*>', '', ohtml)
open(os.path.join(ROOT, '_preview', 'owner', 'owner.css'), 'w', encoding='utf-8').write(ocss)
open(os.path.join(ROOT, '_preview', 'owner', 'index.html'), 'w', encoding='utf-8').write(ohtml)
for name, text in (('page.html', frag), ('owner.css', ocss), ('owner/index.html', ohtml)):
    assert '.avif' not in text and not re.search(r'url\([^)]*\.woff2', text), name + ' still references AVIF or font files'
print('index.html', len(page) // 1024, 'KB · preview', len(frag) // 1024, 'KB · owner css', len(ocss) // 1024, 'KB')
