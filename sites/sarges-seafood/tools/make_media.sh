#!/usr/bin/env bash
# usage: bash tools/make_media.sh   (run from the site folder; needs ffmpeg)
# Builds the hero video (wide + phone), the "Craving" band video and the gallery video tiles
# from the originals in _source/. Every output is muted, fast-start, with a WebM copy and a poster.
set -euo pipefail
V=assets/video; I=assets/img; mkdir -p $V $I
X264="-an -c:v libx264 -preset slow -profile:v high -pix_fmt yuv420p -movflags +faststart"
webm(){ ffmpeg -v error -y -i "$1.mp4" -c:v libvpx-vp9 -crf "${2:-38}" -b:v 0 -deadline good -cpu-used 3 -row-mt 1 -an "$1.webm"; }
poster(){ ffmpeg -v error -y -ss "${2:-0}" -i "$1.mp4" -frames:v 1 -q:v 3 "$I/$(basename $1)-poster.jpg"; }

EXT=_source/video-exterior-night.mov; INT=_source/video-interior-night.mov; KIT=_source/video-kitchen-night.mov
REEL=_source/video-now-open-reel.mov; FISH=_source/video-fishing-reel.mov; PLATE=_source/video-seafood-plate.mp4
CAKE=_source/video-opening-cake.mov

# ---- HERO: opening night outside -> the cooks inside -> steam off the pots (about 9 s, crossfaded)
hero(){ # $1 name, $2 W, $3 H, $4/$5/$6 crops for the three clips
  ffmpeg -v error -y -ss 4.4 -t 3.3 -i $EXT -ss 0.3 -t 4.3 -i $INT -ss 0.6 -t 2.8 -i $KIT -filter_complex "\
[0:v]fps=30,$4,scale=$2:$3:flags=lanczos,setsar=1,format=yuv420p[a];\
[1:v]fps=30,$5,scale=$2:$3:flags=lanczos,setsar=1,format=yuv420p[b];\
[2:v]fps=30,$6,scale=$2:$3:flags=lanczos,setsar=1,format=yuv420p[c];\
[a][b]xfade=transition=fade:duration=0.6:offset=2.7[ab];[ab][c]xfade=transition=fade:duration=0.6:offset=6.4,eq=contrast=1.05:saturation=1.1[v]" \
  -map "[v]" $X264 -crf ${7:-25} $V/$1.mp4
  webm $V/$1 40; poster $V/$1 0.8
}
hero hero 1280 720 "crop=1320:742:0:110" "crop=1314:739:0:120" "crop=1320:742:0:120" 25
hero hero-mobile 720 1280 "crop=553:984:400:0" "crop=552:982:280:0" "crop=553:986:380:0" 26

# ---- CRAVING band: the seafood plate (the client's Drive video), wide crop, 10 s loop
ffmpeg -v error -y -ss 0 -t 10 -i $PLATE -vf "fps=30,crop=1320:880:0:480,scale=1280:-2:flags=lanczos" $X264 -crf 27 $V/promo-plate.mp4
webm $V/promo-plate 40; poster $V/promo-plate 4
# phones get the whole portrait frame
ffmpeg -v error -y -ss 0 -t 10 -i $PLATE -vf "fps=30,scale=720:-2:flags=lanczos" $X264 -crf 28 $V/promo-plate-mobile.mp4
webm $V/promo-plate-mobile 40; poster $V/promo-plate-mobile 4

# ---- GALLERY tiles (muted 6-8 s loops) + posters
ffmpeg -v error -y -ss 0 -t 6.5 -i $REEL -vf "fps=30,crop=1230:1230:30:803,scale=720:720:flags=lanczos" $X264 -crf 28 $V/g-now-open.mp4
webm $V/g-now-open; poster $V/g-now-open 2.2
ffmpeg -v error -y -ss 0 -t 5.8 -i $FISH -vf "fps=30,crop=1260:2498:28:204,scale=540:-2:flags=lanczos" $X264 -crf 28 $V/g-fishing.mp4
webm $V/g-fishing; poster $V/g-fishing 0.8
ffmpeg -v error -y -ss 0 -t 8 -i $PLATE -vf "fps=30,scale=640:-2:flags=lanczos" $X264 -crf 28 $V/g-seafood-plate.mp4
webm $V/g-seafood-plate; poster $V/g-seafood-plate 4.5
ffmpeg -v error -y -ss 0.3 -t 6 -i $CAKE -vf "fps=30,scale=960:-2:flags=lanczos" $X264 -crf 28 $V/g-opening-cake.mp4
webm $V/g-opening-cake; poster $V/g-opening-cake 1.5

ls -la $V $I | grep -E 'mp4|webm|poster'
