#!/bin/bash
# Gallery video tiles: muted 4-7 s loops, 720 px wide, each with its own poster. Run from the site folder.
set -e
loop(){ # $1 src  $2 start  $3 length  $4 name  $5 extra filter (optional)
  ffmpeg -v error -y -ss $2 -t $3 -i $1 -vf "${5:+$5,}scale=720:-2:flags=lanczos,fps=30,eq=contrast=1.05:saturation=1.1" -an \
    -c:v libx264 -preset slow -crf 28 -profile:v high -pix_fmt yuv420p -movflags +faststart assets/video/$4.mp4
  ffmpeg -v error -y -ss 0.6 -i assets/video/$4.mp4 -frames:v 1 -q:v 4 assets/img/$4-poster.jpg
  echo "$4 $(du -k assets/video/$4.mp4 | cut -f1) KB"
}
loop _source/video-d-drive.mov 0 3.85 loop-seafood-boil "crop=1240:2480:42:198"
loop _source/video-g-screenrec-2.mov 0 5.1 loop-quesadillas
loop _source/video-c-drive.mov 0.3 6.0 loop-latitude-wall
loop _source/video-c-drive.mov 11.2 6.2 loop-the-bar
loop _source/video-e-img1942.mov 0 4.2 loop-lounge-room
loop _source/video-a-drive.mov 4.6 6.0 loop-arrival
