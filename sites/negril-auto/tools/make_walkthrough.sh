#!/usr/bin/env bash
# usage: bash tools/make_walkthrough.sh <recordings_dir> <out.mp4>   (after node tools/record_walkthrough.js <recordings_dir>)
set -e
D="$1"; OUT="$2"
ffmpeg -v error -y \
  -loop 1 -t 3.5 -i "$D/card-start.png" -ss 0.4 -i "$D/desktop.webm" -loop 1 -t 2.8 -i "$D/card-mobile.png" \
  -ss 0.4 -i "$D/phone.webm" -loop 1 -t 4.5 -i "$D/card-end.png" -filter_complex "\
[0:v]fps=30,scale=1440:900,setsar=1,format=yuv420p,fade=t=in:st=0:d=0.6,fade=t=out:st=2.9:d=0.6[c1];\
[1:v]fps=30,scale=1440:900,setsar=1,format=yuv420p[d];\
[2:v]fps=30,scale=1440:900,setsar=1,format=yuv420p,fade=t=in:st=0:d=0.5,fade=t=out:st=2.3:d=0.5[c2];\
[3:v]fps=30,scale=-2:820,pad=iw+16:ih+16:8:8:color=0x2A2D31,pad=1440:900:(ow-iw)/2:(oh-ih)/2:color=0x0D0E10,setsar=1,format=yuv420p[m];\
[4:v]fps=30,scale=1440:900,setsar=1,format=yuv420p,fade=t=in:st=0:d=0.6[c3];\
[c1][d][c2][m][c3]concat=n=5:v=1:a=0[v]" -map "[v]" -c:v libx264 -preset medium -crf 23 -pix_fmt yuv420p -movflags +faststart "$OUT"
