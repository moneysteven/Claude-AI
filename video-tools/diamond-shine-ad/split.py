"""Split the finished ad into WhatsApp Status parts (each <= 59.5 s) at scene boundaries near equal thirds/halves."""
import json, subprocess, sys
tl = json.load(open(sys.argv[1])); src = sys.argv[2]; prefix = sys.argv[3]
total = tl["total"]; n = 1
while total / n > 59.0: n += 1
bounds = sorted(set(round(sc["start"], 3) for sc in tl["scenes"] if sc["start"] > 0))
cuts = [0.0]
for k in range(1, n):
    target = total * k / n
    cuts.append(min(bounds, key=lambda b: abs(b - target)))
cuts.append(total)
for i in range(n):
    a, b = cuts[i], cuts[i + 1]; d = b - a
    out = f"{prefix}_Status_Part{i + 1}.mp4"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{a:.3f}", "-i", src, "-t", f"{d:.3f}",
                    "-af", f"afade=t=in:st=0:d=0.12,afade=t=out:st={d - 0.25:.3f}:d=0.25",
                    "-c:v", "libx264", "-preset", "medium", "-crf", "21", "-maxrate", "2200k", "-bufsize", "4400k", "-pix_fmt", "yuv420p",
                    "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", out], check=True)
    print(out, f"{a:.2f}-{b:.2f}", f"{d:.1f}s")
