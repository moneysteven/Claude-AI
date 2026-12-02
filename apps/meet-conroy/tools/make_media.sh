#!/usr/bin/env bash
# usage: bash tools/make_media.sh   (run from apps/meet-conroy; needs python3 + Pillow + numpy, node + playwright, ffmpeg)
# Rebuilds every local media file. Nothing comes from the web except the two Google Fonts used to render.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p assets/brand assets/icons assets/img assets/video

# A. brand files + icon set from the owner's logo (never redrawn)
[ -f _source/logo-full.jpg ] || cp brand/logo-full.jpg _source/logo-full.jpg
python3 tools/make_brand.py

# B. sample outputs (what Conroy "made" for the demo salon), rendered from _source/*.html
node tools/render_samples.js
# responsive WebP + JPG fallbacks (the PNGs stay as the "original quality" downloads)
python3 tools/optimize_images.py assets/img/promo-silk-press.png assets/img/promo-silk-press-square.png \
  assets/img/ebook-salon-pricing.png assets/img > /dev/null
# the e-book cover PNG is only a render source (the purchase downloads as a PDF): keep it out of the app
mkdir -p _source/renders && mv -f assets/img/ebook-salon-pricing.png _source/renders/

# C. sample promo clip: the website prompt's recipe C applied to the two posters (exact)
ffmpeg -y -i assets/img/promo-silk-press.png -i assets/img/promo-silk-press-square.png -filter_complex "\
[0:v]scale=2160:2700:force_original_aspect_ratio=increase,crop=2160:2700,zoompan=z='1+0.10*on/150':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=150:s=1080x1350:fps=30,setsar=1[a];\
[1:v]scale=2160:2700:force_original_aspect_ratio=increase,crop=2160:2700,zoompan=z='1.10-0.08*on/150':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=150:s=1080x1350:fps=30,setsar=1[b];\
[a][b]xfade=transition=fade:duration=1:offset=4,format=yuv420p[v]" \
-map "[v]" -an -c:v libx264 -preset slow -crf 24 -movflags +faststart assets/video/promo-clip.mp4
ffmpeg -y -ss 0 -i assets/video/promo-clip.mp4 -frames:v 1 -q:v 3 assets/img/promo-clip-poster.jpg

# budgets: each image <= 250 KB (the PNG originals are download files), clip <= 2 MB
echo "--- sizes (KB) ---"
du -k assets/brand/* assets/icons/* assets/img/* assets/video/* | sort -k2
echo "(promo-silk-press*.png are the original-quality download files; the UI shows the WebP/JPG sizes)"
