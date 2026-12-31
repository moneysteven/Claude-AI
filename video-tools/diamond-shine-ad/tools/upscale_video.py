"""python3 upscale_video.py IN.mp4 OUTDIR  -> OUTDIR/f_%04d.png upscaled x2 (Real-ESRGAN, free)"""
import sys, os, subprocess, glob
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from esrgan import upscale
from PIL import Image
src, out = sys.argv[1], sys.argv[2]
os.makedirs(out + "/raw", exist_ok=True)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", src, out + "/raw/f_%04d.png"], check=True)
fs = sorted(glob.glob(out + "/raw/f_*.png"))
for i, f in enumerate(fs):
    o = os.path.join(out, os.path.basename(f))
    if not os.path.exists(o): upscale(Image.open(f), 2).save(o)
    if i % 20 == 0: print(i, len(fs), flush=True)
print("done", len(fs))
