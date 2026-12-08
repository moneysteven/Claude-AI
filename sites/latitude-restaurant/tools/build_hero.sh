#!/bin/bash
# Builds the hero walk-in video from the client's own night footage (portrait 4K iPhone clips).
#   A = _source/video-a-drive.mov  (arrival under the fairy lights)   12.6s -> 16.0s
#   B = _source/video-b-drive.mov  (walk up to the LATITUDE facade and inside) 0.3s -> 8.6s
# Wide screens get a 16:9 band cropped from the portrait frame (crop y = 21% keeps the sign + room in view).
# Phones get the full portrait frame. Run from the site folder.
set -e
A=_source/video-a-drive.mov; B=_source/video-b-drive.mov
GRADE="hqdn3d=2:2:4:4,eq=contrast=1.06:saturation=1.12"
mk(){ # $1 = per-clip filter (crop/scale), $2 = out name, $3 = crf
ffmpeg -v error -y -ss 12.6 -t 3.4 -i $A -ss 0.3 -t 8.3 -i $B -filter_complex "\
[0:v]fps=30,$1,$GRADE,setsar=1,format=yuv420p[a];[1:v]fps=30,$1,$GRADE,setsar=1,format=yuv420p[b];\
[a][b]xfade=transition=fade:duration=1.0:offset=2.4,format=yuv420p[v]" -map "[v]" -an \
  -c:v libx264 -preset slow -crf $3 -profile:v high -pix_fmt yuv420p -movflags +faststart assets/video/$2.mp4
ffmpeg -v error -y -i assets/video/$2.mp4 -c:v libvpx-vp9 -crf 40 -b:v 0 -deadline good -cpu-used 4 -row-mt 1 -an assets/video/$2.webm
echo "$2: $(du -k assets/video/$2.mp4 | cut -f1) KB mp4, $(du -k assets/video/$2.webm | cut -f1) KB webm"
}
mk "crop=2160:1215:0:806,scale=1920:1080:flags=lanczos" hero ${CRF:-26}
mk "scale=1080:1920:flags=lanczos" hero-mobile ${CRF_M:-27}
# posters: the lit facade with the LATITUDE sign (about 4.4 s in = B at 2.3 s)
ffmpeg -v error -y -ss 4.4 -i assets/video/hero.mp4 -frames:v 1 -q:v 3 assets/img/hero-poster.jpg
ffmpeg -v error -y -ss 4.4 -i assets/video/hero-mobile.mp4 -frames:v 1 -q:v 3 assets/img/hero-poster-mobile.jpg
