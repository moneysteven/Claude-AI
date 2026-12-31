"""One straight video: the advert plays ON the client's billboard (frame, poles, sky all kept).
python3 render_screen.py tl_screen.json OUT.mp4 [--preview t1,t2,...]
The advert content is drawn at the screen's own shape (900x1016) and warped onto the billboard's screen area every frame."""
import os, sys, json, math
os.environ["AD_W"], os.environ["AD_H"] = "900", "1016"
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cv2, subprocess
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance
import render as R
from render import (ease, ease_io, back, bg_frame, text_img, chrome_text, ribbon, place, feather, star, stream, close_before, cover,
                    CROPS, brand_bug, phone_strip, headline, RED, GOLD, SILVER, WHITE, MONT, PRODUCT_KEYS, ANTON, font)
CW, CH = R.W, R.H                      # 900 x 1016 screen content
OW, OH, FPS = 1080, 1920, 30           # final video
AD = R.AD
PHOTO = Image.open(f"{AD}/in/billboard_x2.png").convert("RGB")   # 2052 x 3200
PW, PH = PHOTO.size
# inner screen corners in the original 1026x1600 photo (TL, TR, BR, BL), pushed 1.5 px into the frame so no print shows
Q1 = np.float32([(215.5, 332.5), (812.5, 263.5), (815.5, 978.5), (212.5, 967.5)])
Q = Q1 * 2.0
RECT = np.float32([(0, 0), (CW, 0), (CW, CH), (0, CH)])
# the printed sign, rectified to the screen shape (what the screen shows when it is "off")
_Hinv = cv2.getPerspectiveTransform(Q, RECT)
ART = Image.fromarray(cv2.warpPerspective(np.asarray(PHOTO), _Hinv, (CW, CH), flags=cv2.INTER_AREA))

def fit(im, bw, bh):
    s = min(bw / im.width, bh / im.height); return im.resize((max(1, int(im.width * s)), max(1, int(im.height * s))), Image.LANCZOS)
_pf = {}
def product(k):
    if k not in _pf: _pf[k] = feather(ImageEnhance.Sharpness(fit(CROPS[k], 780, 560)).enhance(1.2), 0.14)
    return _pf[k]

STRIP_S = 0.82
def overlays(fr, t, sc, local):
    if sc.get("nobrand"): return
    place(fr, brand_bug(), CW / 2, 62, 0.72)
    pulse = 1 + 0.035 * max(0, math.sin(t * 2 * math.pi / 2.2)) ** 6
    place(fr, phone_strip(), CW / 2, CH - 78, STRIP_S * pulse)

def scene_frame(sc, t, idx=None):
    if idx is not None: R.SCENE_IDX = idx
    local = t - sc["start"]; dur = sc["end"] - sc["start"]; u = local / max(dur, 1e-6); v = sc["visual"]
    if v == "ART":                                         # the printed billboard design
        fr = ART.convert("RGBA")
        if sc.get("sparkle"):                              # glint on the diamond
            a = max(0.0, math.sin(local * 2.2)); st = star(50 + 30 * a, a); fr.alpha_composite(st, (int(CW * 0.53 - st.width / 2), int(CH * 0.10 - st.height / 2)))
            a2 = max(0.0, math.sin(local * 2.2 + 1.8)); st2 = star(34 + 20 * a2, a2); fr.alpha_composite(st2, (int(CW * 0.70 - st2.width / 2), int(CH * 0.24 - st2.height / 2)))
        if sc.get("cta"):
            pulse = 1 + 0.04 * max(0, math.sin(local * 2 * math.pi / 1.2)) ** 4
            place(fr, ribbon("CALL TODAY", 84, RED, 640), CW / 2, CH * 0.60, back((local - 0.2) / 0.5) * pulse, ease((local - 0.2) / 0.3))
    elif v == "AI_PRODUCT":
        fr = cover(stream((R.SCENE_IDX, "pr"), f"{AD}/ai/up_product_fixed").at(u), 1.0 + 0.05 * u).convert("RGBA")
    elif v == "BROLL":
        b = sc["broll"]
        fr = stream((R.SCENE_IDX, "br"), b["file"], b.get("crop_x", 0.5), b.get("start", 0), b.get("dur", dur + 0.5)).at(min(1.0, local / b.get("dur", dur + 0.5)))
        fr = ImageEnhance.Contrast(ImageEnhance.Color(cover(fr, 1.0 + 0.06 * u)).enhance(1.12)).enhance(1.06).convert("RGBA")
        g = np.zeros((CH, CW), np.float32); g[:300] = np.linspace(0.6, 0, 300)[:, None]; g[CH - 260:] = np.linspace(0, 0.65, 260)[:, None]
        sh = Image.new("RGBA", (CW, CH), (2, 8, 30, 0)); sh.putalpha(Image.fromarray((g * 255).astype(np.uint8))); fr.alpha_composite(sh)
    elif v in PRODUCT_KEYS:
        fr = bg_frame(t)
        glow = Image.new("RGBA", (CW, CH), (0, 0, 0, 0)); ImageDraw.Draw(glow).ellipse((120, 260, 780, 860), fill=(60, 140, 255, 90))
        fr.alpha_composite(glow.filter(ImageFilter.GaussianBlur(70)))
        zin = back(local / 0.6, 1.2)
        place(fr, product(PRODUCT_KEYS[v]), CW / 2, 560 + 8 * math.sin(local * 1.4), (0.82 + 0.18 * zin) * (1 + 0.06 * u), ease(local / 0.3))
        for dx, dy, ph in [(-250, -190, 0.0), (260, -90, 0.9), (-170, 210, 1.7)]:
            a = max(0.0, math.sin(local * 2.4 + ph)); st = star(22 + 9 * a, a); fr.alpha_composite(st, (int(CW / 2 + dx - st.width / 2), int(560 + dy - st.height / 2)))
    elif v == "TITLE_CARD":
        fr = bg_frame(t)
        dm = feather(fit(CROPS["diamond"], 520, 400), 0.22, "ellipse")
        place(fr, dm, CW / 2, 250, 0.6 + 0.4 * back(local / 0.6), ease(local / 0.25))
        place(fr, chrome_text("DIAMOND SHINE", 160, 860), CW / 2 - (1 - ease((local - 0.25) / 0.5)) * 600, 470, 1.0, ease((local - 0.25) / 0.4))
        place(fr, ribbon("AUTO PARTS & ACCESSORIES", 62, RED, 860), CW / 2, 615, 0.7 + 0.3 * back((local - 0.6) / 0.5), ease((local - 0.6) / 0.3))
        place(fr, chrome_text("AND TIRES", 104, 700), CW / 2, 745, 1.0, ease((local - 0.95) / 0.35))
        fl = max(0.0, 1 - local / 0.35)
        if fl > 0: fr.alpha_composite(Image.new("RGBA", (CW, CH), (255, 255, 255, int(200 * fl))))
        z = 1.0 + 0.05 * ease_io(u)
        if z > 1.001: fr = cover(fr.convert("RGB"), z, 0.5, 0.45).convert("RGBA")
    elif v == "PHONE_CARD":
        fr = bg_frame(t)
        place(fr, text_img(sc.get("card_title", "CALL NOW"), 150, GOLD, glow=(255, 140, 0), max_w=840), CW / 2, 220, back(local / 0.5), ease(local / 0.3))
        ph = feather(fit(CROPS["phone"], 840, 400), 0.04)
        pulse = 1 + 0.045 * max(0, math.sin(local * 2 * math.pi / 1.1)) ** 4
        place(fr, ph, CW / 2, 470, (0.7 + 0.3 * back((local - 0.2) / 0.5)) * pulse, ease((local - 0.2) / 0.3))
        place(fr, chrome_text("DIAMOND SHINE", 100, 820), CW / 2, 700, 1.0, ease((local - 0.5) / 0.4))
        place(fr, text_img("AUTO PARTS • ACCESSORIES • TIRES", 50, SILVER, path=MONT, weight=800, max_w=840), CW / 2, 800, 1.0, ease((local - 0.7) / 0.4))
    else:
        fr = bg_frame(t)
    if sc.get("text") and v not in ("TITLE_CARD", "PHONE_CARD", "ART"):
        headline(fr, sc["text"], t - sc.get("text_t0", sc["start"]), y=sc.get("text_y", 170), size=sc.get("text_size", 104))
    overlays(fr, t, sc, local)
    return fr

def content_at(tl, t):
    scenes = tl["scenes"]; X = tl.get("xfade", 0.22); cur = len(scenes) - 1
    for i, sc in enumerate(scenes):
        if sc["start"] <= t < sc["end"]: cur = i; break
    close_before(cur - 1)
    sc = scenes[cur]; fr = scene_frame(sc, t, cur)
    if cur > 0 and t - sc["start"] < X and not sc.get("cut"):
        prev = scenes[cur - 1]; pf = scene_frame(prev, min(t, prev["end"] - 1e-3), cur - 1)
        fr = Image.blend(pf, fr, ease_io((t - sc["start"]) / X))
    if sc.get("power_on") is not None:                     # screen switching on: white flash + scan lines
        p = (t - sc["start"]) / 0.45
        if 0 <= p < 1:
            fl = Image.new("RGBA", (CW, CH), (235, 245, 255, int(255 * (1 - p) ** 1.5))); fr.alpha_composite(fl)
            d = ImageDraw.Draw(fr)
            for k in range(6):
                y = int((k * 173 + p * 900) % CH); d.rectangle((0, y, CW, y + 3), fill=(255, 255, 255, int(120 * (1 - p))))
    return fr.convert("RGB")

# ---------------------------------------------------------------- camera over the billboard photo
PC = Q.mean(0)                                             # screen centre in photo px
def camera(t, total):
    zin = ease_io((t - 1.2) / 2.6)                         # push in after the sign is seen
    zout = ease_io((t - (total - 3.6)) / 3.0)              # pull back out at the end
    k = zin * (1 - zout)
    z = 1.0 + 0.27 * k
    ch = PH / z; cw = ch * OW / OH
    fx = PW / 2 + (PC[0] - PW / 2) * k + 4 * math.sin(t * 0.21); fy = PH * 0.47 + (PC[1] + 40 - PH * 0.47) * k + 6 * math.sin(t * 0.17)
    x0 = min(max(fx - cw / 2, 0), PW - cw); y0 = min(max(fy - ch / 2, 0), PH - ch)
    return x0, y0, cw, ch

GLASS = None
def frame_at(tl, t):
    global GLASS
    x0, y0, cw, ch = camera(t, tl["total"]); s = OW / cw
    A = np.float32([[s, 0, -x0 * s], [0, s, -y0 * s]])
    bg = cv2.warpAffine(np.asarray(PHOTO), A, (OW, OH), flags=cv2.INTER_LINEAR)
    quad = (Q - [x0, y0]) * s
    content = np.asarray(content_at(tl, t))
    Hm = cv2.getPerspectiveTransform(RECT, quad.astype(np.float32))
    warped = cv2.warpPerspective(content, Hm, (OW, OH), flags=cv2.INTER_LINEAR)
    m = cv2.warpPerspective(np.ones((CH, CW), np.float32), Hm, (OW, OH), flags=cv2.INTER_LINEAR)
    m = cv2.GaussianBlur(m, (0, 0), 0.7)[..., None]
    # LED screen look: a touch brighter + a faint diagonal glass reflection
    if GLASS is None:
        yy, xx = np.mgrid[0:CH, 0:CW].astype(np.float32)
        GLASS = np.clip(0.07 * np.exp(-((xx * 0.8 + yy * 0.6 - 0.35 * (CW + CH)) / 160.0) ** 2), 0, 1).astype(np.float32)
    gl = cv2.warpPerspective(GLASS, Hm, (OW, OH))[..., None]
    scr = warped.astype(np.float32) * 1.04 + gl * 255
    out = bg.astype(np.float32) * (1 - m) + scr * m
    # light spill from the screen onto the frame around it
    spill = cv2.GaussianBlur((warped.astype(np.float32) * m), (0, 0), 18) * 0.10
    ring = np.clip(cv2.GaussianBlur(m[..., 0], (0, 0), 18) - m[..., 0], 0, 1)[..., None]
    out = out + spill * (ring * 3)
    return np.clip(out, 0, 255).astype(np.uint8)

def render(tl, out):
    n = int(round(tl["total"] * FPS))
    cmd = ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{OW}x{OH}", "-r", str(FPS), "-i", "-",
           "-i", tl["audio"], "-map", "0:v", "-map", "1:a", "-c:a", "aac", "-b:a", "192k", "-shortest",
           "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", "-movflags", "+faststart", out]
    p = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    for i in range(n):
        p.stdin.write(frame_at(tl, i / FPS).tobytes())
        if i % 300 == 0: print(f"{i}/{n}", flush=True)
    p.stdin.close(); p.wait(); print("done", out)

if __name__ == "__main__":
    tl = json.load(open(sys.argv[1]))
    if len(sys.argv) > 3 and sys.argv[3] == "--preview":
        ts = [float(x) for x in sys.argv[4].split(",")]
        ims = [Image.fromarray(frame_at(tl, t)).resize((270, 480)) for t in ts]
        sheet = Image.new("RGB", (270 * min(8, len(ims)), 480 * ((len(ims) + 7) // 8)), "white")
        for i, im in enumerate(ims): sheet.paste(im, ((i % 8) * 270, (i // 8) * 480))
        sheet.save(sys.argv[2]); print("preview", sys.argv[2])
    else:
        render(tl, sys.argv[2])
