# usage: python3 tools/make_intro.py   (run from the site folder; needs ffmpeg)
# Builds the opening intro for Sarge's Seafood:
#   1. the "keys" moment (the girl holding up the keys to the new place), at real speed, about 1.7 s
#   2. six quick cuts of 0.42 s each, building to the opening-night crowd
# The page then shows the logo and reveals itself.
#   assets/video/intro.mp4/.webm         wide screens (1280x720)
#   assets/video/intro-mobile.mp4/.webm  phones (540x960)
# Each SHOT: (file, start, end, desktop_crop, phone_mode)
#   desktop_crop: an ffmpeg crop= filter giving a 16:9 window of the source (cover crop)
#   phone_mode:   "blur" = whole frame fitted to the width over a blurred copy of itself (keeps the keys in frame)
#                 or a crop= filter giving a 9:16 window
import subprocess, os

REEL = "_source/video-now-open-reel.mov"      # square video inside a portrait screen recording
FISH = "_source/video-fishing-reel.mov"
DRIVE = "_source/video-seafood-plate.mp4"
EXT = "_source/video-exterior-night.mov"
SQ = "crop=1230:1230:30:803"                  # the square video area of the screen recording
FISHC = "crop=1260:2498:28:204"               # the video area of the fishing screen recording

SHOTS = [
    # the girl with the keys, real speed
    (REEL, 1.15, 2.85, SQ + ",crop=1230:692:0:90", "blur"),
    # NOW OPEN sign
    (REEL, 4.45, 4.85, SQ + ",crop=1230:692:0:205", "blur"),
    # boat at the fish pot
    (FISH, 0.2, 1.4, FISHC + ",crop=1260:709:0:650", FISHC + ",crop=1260:2240:0:120"),
    # lobster held over the water
    (FISH, 8.75, 9.35, FISHC + ",crop=1260:709:0:500", FISHC + ",crop=1260:2240:0:100"),
    # rows of fish in foil
    (REEL, 11.7, 12.1, "crop=1138:640:91:1100", "crop=360:640:480:1100"),
    # the seafood plate (Drive video)
    (DRIVE, 4.2, 5.4, "crop=1320:742:0:520", "crop=1038:1846:140:0"),
    # opening night: the crowd at the lit-up building
    (EXT, 5.0, 5.7, "crop=1320:742:0:110", "crop=553:984:420:0"),
]
FPS = 30
QUICK = 0.42                                    # length of each quick cut
GRADE = "eq=contrast=1.06:saturation=1.12"

files = sorted({s[0] for s in SHOTS}); idx = {f: i for i, f in enumerate(files)}
inputs = []
for f in files:
    inputs += ["-i", f]

def beat(k, shot, W, H, label, phone):
    f, a, b, dcrop, pmode = shot
    real = k == 0                                # the keys shot plays at real speed
    if real:
        seg = b - a; timing = f"trim=start={a:.3f}:duration={seg:.3f},setpts=PTS-STARTPTS"
    else:
        ln = min(b - a, 0.6); s = a + (b - a - ln) / 2
        timing = f"trim=start={s:.3f}:duration={ln:.3f},setpts=PTS-STARTPTS,setpts={QUICK / ln:.4f}*PTS"
    src = f"[{idx[f]}:v]{timing},fps={FPS}"
    if not phone:
        return f"{src},{dcrop},scale={W}:{H}:flags=lanczos,setsar=1[{label}{k}]"
    if pmode == "blur":                          # fit the square to the width, blurred copy behind
        return (f"{src},{SQ},split[{label}a{k}][{label}b{k}];"
                f"[{label}a{k}]scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},boxblur=24:2,eq=brightness=-0.12[{label}bg{k}];"
                f"[{label}b{k}]scale={round(W * .82 / 2) * 2}:-2:flags=lanczos[{label}fg{k}];"   # 82% wide: stays whole on tall 19.5:9 phones
                f"[{label}bg{k}][{label}fg{k}]overlay=(W-w)/2:(H-h)/2-40,setsar=1[{label}{k}]")
    return f"{src},{pmode},scale={W}:{H}:flags=lanczos,setsar=1[{label}{k}]"

def montage(W, H, label, phone):
    parts = [beat(k, sh, W, H, label, phone) for k, sh in enumerate(SHOTS)]
    ins = "".join(f"[{label}{k}]" for k in range(len(SHOTS)))
    total = (SHOTS[0][2] - SHOTS[0][1]) + QUICK * (len(SHOTS) - 1)
    parts.append(f"{ins}concat=n={len(SHOTS)}:v=1:a=0,trim=duration={total:.3f},setpts=PTS-STARTPTS,{GRADE},format=yuv420p[{label}]")
    return ";".join(parts)

def encode(fc, label, name, crf):
    mp4 = f"assets/video/{name}.mp4"
    subprocess.run(["ffmpeg", "-v", "error", "-y", *inputs, "-filter_complex", fc, "-map", f"[{label}]", "-an", "-c:v", "libx264", "-preset", "slow",
                    "-crf", str(crf), "-profile:v", "high", "-pix_fmt", "yuv420p", "-movflags", "+faststart", mp4], check=True)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", mp4, "-c:v", "libvpx-vp9", "-crf", "38", "-b:v", "0", "-deadline", "good", "-cpu-used", "2",
                    "-row-mt", "1", "-an", f"assets/video/{name}.webm"], check=True)
    print(name, {e: f"{os.path.getsize(f'assets/video/{name}.{e}') // 1024} KB" for e in ("mp4", "webm")})

os.makedirs("assets/video", exist_ok=True)
encode(montage(1280, 720, "wide", False), "wide", "intro", 27)
encode(montage(540, 960, "ph", True), "ph", "intro-mobile", 28)
