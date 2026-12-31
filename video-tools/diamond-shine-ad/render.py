"""Diamond Shine advert renderer (vertical 1080x1920, 30 fps). Free/local: PIL + numpy + ffmpeg.
python3 render.py timeline.json OUT.mp4 [--preview t1,t2,...]  (preview writes PNG frames only)
timeline.json: {"total": secs, "scenes": [{"start","end","visual","text","sub"?, ...}], "audio": "mix.wav"}
"""
import sys, os, json, math, glob, subprocess
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageEnhance

SP = "/tmp/claude-0/s/104509056260/scratchpad"
AD = f"{SP}/ad"; G = f"{AD}/gfx"
W, H, FPS = int(os.environ.get("AD_W", 1080)), int(os.environ.get("AD_H", 1920)), 30
NAVY = (5, 16, 58); BLUE = (24, 96, 235); RED = (214, 26, 32); WHITE = (255, 255, 255); SILVER = (222, 230, 242); GOLD = (255, 206, 0)
ANTON = f"{SP}/fonts/Anton-Regular.ttf"; MONT = f"{SP}/fonts/Montserrat[wght].ttf"
_fc = {}
def font(path, size, weight=None):
    k = (path, size, weight)
    if k not in _fc:
        f = ImageFont.truetype(path, size)
        if weight is not None:
            try: f.set_variation_by_axes([weight])
            except Exception: pass
        _fc[k] = f
    return _fc[k]

def ease(x): x = min(1.0, max(0.0, x)); return 1 - (1 - x) ** 3
def ease_io(x): x = min(1.0, max(0.0, x)); return x * x * (3 - 2 * x)
def back(x, s=1.6): x = min(1.0, max(0.0, x)); x -= 1; return x * x * ((s + 1) * x + s) + 1

# ------------------------------------------------------------------ assets
def load(name): return Image.open(f"{G}/{name}").convert("RGB")
CROPS = {k: load(f"crop_{k}.png") for k in ["tire", "brakes", "filter", "oil", "plugs", "alternator", "battery", "headlight", "diamond",
                                          "name", "banner", "andtires", "phone", "row", "logo"]}
BILL = Image.open(f"{AD}/in/billboard_clean.png").convert("RGB")
PHONE_ICON = CROPS["phone"].crop((40, 44, 324, 332))

def feather(img, edge=0.16, shape="rect"):
    """RGBA with soft edges so a crop melts into the blue background"""
    w, h = img.size
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    if shape == "ellipse":
        d = np.sqrt(((xx - w / 2) / (w / 2)) ** 2 + ((yy - h / 2) / (h / 2)) ** 2)
        a = np.clip((1 - d) / edge, 0, 1)
    else:
        ex, ey = w * edge, h * edge
        a = np.minimum.reduce([np.clip(xx / ex, 0, 1), np.clip((w - 1 - xx) / ex, 0, 1), np.clip(yy / ey, 0, 1), np.clip((h - 1 - yy) / ey, 0, 1)])
    a = a ** 1.4
    out = img.convert("RGBA"); out.putalpha(Image.fromarray((a * 255).astype(np.uint8))); return out

# ------------------------------------------------------------------ background
def make_bg():
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    d = np.sqrt(((xx - W / 2) / (W * 0.75)) ** 2 + ((yy - H * 0.47) / (H * 0.55)) ** 2)
    c0 = np.array(NAVY, np.float32); c1 = np.array((18, 70, 200), np.float32)
    k = np.clip(1 - d, 0, 1)[..., None] ** 1.6
    img = c0 * (1 - k) + c1 * k
    return img
BG = make_bg()
RNG = np.random.default_rng(7)
SPARKS = [(RNG.uniform(0, W), RNG.uniform(0, H), RNG.uniform(0.6, 2.2), RNG.uniform(0, 6.28), RNG.uniform(3, 9)) for _ in range(70)]

_star = {}
def star(size, alpha=1.0, color=(255, 255, 255)):
    k = (int(size), int(alpha * 8), color)
    if k not in _star: _star[k] = _star_make(int(size), int(alpha * 8) / 8.0, color)
    return _star[k]
def _star_make(size, alpha=1.0, color=(255, 255, 255)):
    s = int(size * 4) | 1; im = Image.new("L", (s, s), 0); d = ImageDraw.Draw(im); c = s // 2
    d.polygon([(c, 0), (c + size * 0.18, c - size * 0.18), (s - 1, c), (c + size * 0.18, c + size * 0.18), (c, s - 1),
               (c - size * 0.18, c + size * 0.18), (0, c), (c - size * 0.18, c - size * 0.18)], fill=int(255 * alpha))
    im = Image.fromarray(np.maximum(np.asarray(im), np.asarray(im.filter(ImageFilter.GaussianBlur(size * 0.35))) * 1.0).astype(np.uint8))
    rgba = Image.new("RGBA", (s, s), color + (0,)); rgba.putalpha(im); return rgba

def bg_frame(t, streak=True):
    img = BG.copy()
    if streak:   # moving horizontal light flare like the billboard
        y = H * 0.30 + 40 * math.sin(t * 0.6)
        band = np.exp(-((np.arange(H) - y) / 22.0) ** 2)[:, None] * (0.55 + 0.25 * math.sin(t * 2.1))
        xs = np.exp(-((np.arange(W) - (W / 2 + 260 * math.sin(t * 0.45))) / 420.0) ** 2)[None, :]
        img += (band * xs)[..., None] * np.array([90, 150, 255], np.float32)
    im = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).convert("RGBA")
    for x, y, sz, ph, sp in SPARKS:
        a = 0.5 + 0.5 * math.sin(t * sp * 0.4 + ph)
        if a < 0.25: continue
        st = star(sz * 5, a * 0.9)
        im.alpha_composite(st, (int(x - st.width / 2), int((y - t * 12 * sz) % H - st.height / 2)))
    return im

# ------------------------------------------------------------------ text
def text_img(text, size, fill=WHITE, path=ANTON, stroke=0, stroke_fill=(0, 0, 0), shadow=True, max_w=980, weight=None, glow=None):
    f = font(path, size, weight)
    while f.getlength(text) > max_w and size > 30:
        size -= 4; f = font(path, size, weight)
    bb = f.getbbox(text, stroke_width=stroke)
    w, h = bb[2] - bb[0] + 40, bb[3] - bb[1] + 40
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.text((20 - bb[0], 20 - bb[1]), text, font=f, fill=fill, stroke_width=stroke, stroke_fill=stroke_fill)
    if shadow or glow:
        a = im.getchannel("A")
        sh = Image.new("RGBA", im.size, (glow or (0, 0, 0)) + (0,)); sh.putalpha(a.filter(ImageFilter.GaussianBlur(10 if glow else 6)).point(lambda v: int(v * (0.9 if glow else 0.75))))
        base = Image.new("RGBA", im.size, (0, 0, 0, 0)); base.alpha_composite(sh, (0, 0 if glow else 6)); base.alpha_composite(im); im = base
    return im

def chrome_text(text, size, max_w=1000):
    """silver-chrome headline like the billboard lettering"""
    f = font(ANTON, size)
    while f.getlength(text) > max_w and size > 30: size -= 4; f = font(ANTON, size)
    bb = f.getbbox(text, stroke_width=4); w, h = bb[2] - bb[0] + 40, bb[3] - bb[1] + 40
    mask = Image.new("L", (w, h), 0); ImageDraw.Draw(mask).text((20 - bb[0], 20 - bb[1]), text, font=f, fill=255)
    grad = np.zeros((h, w, 3), np.float32); ys = np.linspace(0, 1, h)[:, None]
    top = np.array([255, 255, 255], np.float32); mid = np.array([170, 182, 205], np.float32); bot = np.array([245, 248, 255], np.float32)
    g = np.where(ys < 0.55, top * (1 - ys / 0.55) + mid * (ys / 0.55), mid * (1 - (ys - 0.55) / 0.45) + bot * ((ys - 0.55) / 0.45))
    grad[:] = g[:, None, :] if g.ndim == 2 else g
    face = Image.fromarray(np.broadcast_to(g.reshape(h, 1, 3), (h, w, 3)).astype(np.uint8)).convert("RGBA"); face.putalpha(mask)
    outline = Image.new("RGBA", (w, h), (10, 20, 70, 0)); om = Image.new("L", (w, h), 0)
    ImageDraw.Draw(om).text((20 - bb[0], 20 - bb[1]), text, font=f, fill=255, stroke_width=5, stroke_fill=255); outline.putalpha(om)
    glow = Image.new("RGBA", (w, h), (60, 140, 255, 0)); glow.putalpha(om.filter(ImageFilter.GaussianBlur(12)).point(lambda v: int(v * 0.8)))
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0)); out.alpha_composite(glow); out.alpha_composite(outline); out.alpha_composite(face); return out

def ribbon(text, size=64, color=RED, max_w=900):
    t = text_img(text, size, WHITE, shadow=False, max_w=max_w - 60)
    w, h = t.width + 50, t.height + 6
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle((0, 0, w - 1, h - 1), radius=h // 3, fill=color + (255,), outline=(255, 255, 255, 230), width=4)
    hl = Image.new("RGBA", (w, h), (0, 0, 0, 0)); ImageDraw.Draw(hl).rounded_rectangle((6, 5, w - 7, h // 2), radius=h // 4, fill=(255, 255, 255, 46))
    im.alpha_composite(hl); im.alpha_composite(t, ((w - t.width) // 2, (h - t.height) // 2 + 2)); return im

def place(fr, im, cx, cy, scale=1.0, alpha=1.0):
    if scale != 1.0: im = im.resize((max(1, int(im.width * scale)), max(1, int(im.height * scale))), Image.LANCZOS)
    if alpha < 1.0: a = im.getchannel("A").point(lambda v: int(v * alpha)); im = im.copy(); im.putalpha(a)
    fr.alpha_composite(im, (int(cx - im.width / 2), int(cy - im.height / 2)))

def headline(fr, text, t, y=330, size=128):
    """on-screen keyword text: up to two lines, pops in"""
    if not text: return
    p = back(t / 0.45); a = ease(t / 0.3)
    words = text.split(); lines = [text]
    if font(ANTON, size).getlength(text) > W - 120 and len(words) > 1:
        best = None
        for i in range(1, len(words)):
            a1, b1 = " ".join(words[:i]), " ".join(words[i:]); m = max(font(ANTON, size).getlength(a1), font(ANTON, size).getlength(b1))
            if best is None or m < best[0]: best = (m, [a1, b1])
        lines = best[1]
    yy = y
    for ln in lines:
        im = text_img(ln, size, WHITE, glow=(30, 110, 255), max_w=W - 100)
        place(fr, im, W / 2, yy + (1 - p) * 60, 0.85 + 0.15 * p, a); yy += im.height - 30

# ------------------------------------------------------------------ persistent brand elements
BUG = None
def brand_bug():
    global BUG
    if BUG is None:
        dm = CROPS["diamond"]; dm = feather(dm.resize((170, int(170 * dm.height / dm.width)), Image.LANCZOS), 0.25, "ellipse")
        name = chrome_text("DIAMOND SHINE", 66, 560)
        BUG = Image.new("RGBA", (dm.width + name.width + 10, max(dm.height, name.height)), (0, 0, 0, 0))
        BUG.alpha_composite(dm, (0, (BUG.height - dm.height) // 2)); BUG.alpha_composite(name, (dm.width - 6, (BUG.height - name.height) // 2))
    return BUG

STRIP = None
def phone_strip():
    global STRIP
    if STRIP is None:
        w, h = 940, 150
        im = Image.new("RGBA", (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
        d.rounded_rectangle((0, 0, w - 1, h - 1), radius=h // 2, fill=(10, 30, 110, 235), outline=(255, 255, 255, 235), width=5)
        ic = feather(PHONE_ICON.resize((112, 112), Image.LANCZOS), 0.06, "ellipse")
        num = text_img("876-867-3951", 104, WHITE, shadow=False, max_w=720)
        gw = 112 + 10 + num.width; x0 = (w - gw) // 2
        im.alpha_composite(ic, (x0, (h - 112) // 2)); im.alpha_composite(num, (x0 + 122, (h - num.height) // 2 + 2))
        STRIP = im
    return STRIP

def overlays(fr, t, sc, local):
    if sc.get("nobrand"): return
    a = ease(local / 0.35) if sc.get("brand_in") else 1.0
    place(fr, brand_bug(), W / 2, 120, 0.9, a)
    pulse = 1 + 0.035 * max(0, math.sin(t * 2 * math.pi / 2.2)) ** 6
    place(fr, phone_strip(), W / 2, 1765, pulse, a)

# ------------------------------------------------------------------ video sources
class Stream:
    """sequential reader of a clip: B-roll file (cover-cropped to 1080x1920 @30fps) or a PNG frame dir (native size)"""
    live = {}
    def __init__(self, key, src, crop_x=0.5, start=0.0, dur=None):
        if os.path.isdir(src):
            fs = sorted(glob.glob(f"{src}/f_*.png")); self.w, self.h = Image.open(fs[0]).size; self.n = len(fs)
            cmd = ["ffmpeg", "-v", "error", "-framerate", "24", "-i", f"{src}/f_%04d.png", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]
        else:
            self.w, self.h = W, H; self.n = max(2, int(round((dur or 5) * FPS)))
            vf = f"scale='if(gt(a,{W}/{H}),-2,{W})':'if(gt(a,{W}/{H}),{H},-2)':flags=lanczos,crop={W}:{H}:(iw-{W})*{crop_x}:(ih-{H})/2,fps={FPS}"
            cmd = ["ffmpeg", "-v", "error", "-ss", str(start), "-i", src] + (["-t", str(dur)] if dur else []) + ["-vf", vf, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]
        self.p = subprocess.Popen(cmd, stdout=subprocess.PIPE); self.i = -1; self.cur = None
    def at(self, u):
        want = min(self.n - 1, int(u * (self.n - 1)))
        while self.i < want:
            buf = self.p.stdout.read(self.w * self.h * 3)
            if len(buf) < self.w * self.h * 3: break
            self.cur = Image.frombuffer("RGB", (self.w, self.h), buf, "raw", "RGB", 0, 1); self.i += 1
        return self.cur
    def close(self):
        try: self.p.kill()
        except Exception: pass

def stream(key, *a, **k):
    if key not in Stream.live: Stream.live[key] = Stream(key, *a, **k)
    return Stream.live[key]

def close_before(idx):
    for k in list(Stream.live):
        if k[0] < idx: Stream.live.pop(k).close()

def cover(im, zoom=1.0, cx=0.5, cy=0.5):
    """scale an image to cover 1080x1920 (times zoom) around a focus point"""
    s = max(W / im.width, H / im.height) * zoom
    w, h = int(im.width * s + 0.5), int(im.height * s + 0.5)
    r = im.resize((w, h), Image.BICUBIC)
    x0 = min(max(int(cx * w - W / 2), 0), w - W); y0 = min(max(int(cy * h - H / 2), 0), h - H)
    return r.crop((x0, y0, x0 + W, y0 + H))

# billboard AI clip with the crisp original panel laid over it
PANEL_H = None
def billboard_frame(u, zoom):
    global PANEL_H
    fr = stream((SCENE_IDX, "bb"), f"{AD}/ai/up_billboard").at(u)          # 992x1728 upscaled frames
    if PANEL_H is None:
        Hs = np.load(f"{AD}/ai/H_frames.npy"); Hm = np.median(Hs, axis=0); Hm = Hm / Hm[2, 2]
        S = np.diag([2.0, 2.0, 1.0]); PANEL_H = S @ Hm               # original px -> upscaled frame px
    import cv2
    src = np.asarray(BILL)[:, :, ::-1]
    warped = cv2.warpPerspective(src, PANEL_H, (fr.width, fr.height), flags=cv2.INTER_AREA)
    m = np.zeros(BILL.size[::-1], np.float32); cv2.fillPoly(m, [np.array([(207, 325), (831, 257), (831, 984), (210, 978)], np.int32)], 1.0, cv2.LINE_AA)
    mw = cv2.warpPerspective(m, PANEL_H, (fr.width, fr.height)); mw = cv2.GaussianBlur(mw, (0, 0), 1.2)[..., None]
    base = np.asarray(fr).astype(np.float32)
    out = base * (1 - mw) + warped[:, :, ::-1].astype(np.float32) * mw
    im = Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))
    # focus point = panel centre
    c = PANEL_H @ np.array([518, 615, 1.0]); c = c[:2] / c[2]
    return cover(im, zoom, c[0] / im.width, c[1] / im.height)

# ------------------------------------------------------------------ scenes
PRODUCT_KEYS = {"CROP_TIRE": "tire", "CROP_BRAKES": "brakes", "CROP_OIL": "oil", "CROP_FILTER": "filter", "CROP_PLUGS": "plugs",
                "CROP_ALTERNATOR": "alternator", "CROP_BATTERY": "battery", "CROP_HEADLIGHT": "headlight", "CROP_ROW": "row"}
_feat = {}
def product_img(k):
    if k not in _feat:
        im = CROPS[k]; s = min(900 / im.width, 860 / im.height); im = im.resize((int(im.width * s), int(im.height * s)), Image.LANCZOS)
        im = ImageEnhance.Sharpness(im).enhance(1.25); _feat[k] = feather(im, 0.14)
    return _feat[k]

SCENE_IDX = 0
def scene_frame(sc, t, idx=None):
    global SCENE_IDX
    if idx is not None: SCENE_IDX = idx
    local = t - sc["start"]; dur = sc["end"] - sc["start"]; u = local / max(dur, 1e-6)
    v = sc["visual"]
    if v == "AI_BILLBOARD":
        fr = billboard_frame(u, 1.0 + 0.16 * ease_io(u)).convert("RGBA")
    elif v == "AI_PRODUCT":
        fr = cover(stream((SCENE_IDX, "pr"), f"{AD}/ai/up_product_fixed").at(u), 1.0 + 0.05 * u).convert("RGBA")
    elif v.startswith("BROLL"):
        b = sc["broll"]
        fr = stream((SCENE_IDX, "br"), b["file"], b.get("crop_x", 0.5), b.get("start", 0), b.get("dur", dur + 0.5)).at(min(1.0, local / b.get("dur", dur + 0.5)))
        fr = cover(fr, 1.0 + 0.06 * u)
        fr = ImageEnhance.Contrast(ImageEnhance.Color(fr).enhance(1.12)).enhance(1.06).convert("RGBA")
        grad = np.zeros((H, W), np.float32); grad[:520] = np.linspace(0.55, 0, 520)[:, None]; grad[1450:] = np.linspace(0, 0.6, 470)[:, None]
        sh = Image.new("RGBA", (W, H), (2, 8, 30, 0)); sh.putalpha(Image.fromarray((grad * 255).astype(np.uint8))); fr.alpha_composite(sh)
    elif v in PRODUCT_KEYS:
        fr = bg_frame(t)
        k = PRODUCT_KEYS[v]; im = product_img(k)
        glow = Image.new("RGBA", (W, H), (0, 0, 0, 0)); ImageDraw.Draw(glow).ellipse((140, 640, 940, 1360), fill=(60, 140, 255, 90))
        fr.alpha_composite(glow.filter(ImageFilter.GaussianBlur(80)))
        zin = back(local / 0.6, 1.2)
        place(fr, im, W / 2, 1010 + 10 * math.sin(local * 1.4), (0.82 + 0.18 * zin) * (1 + 0.06 * u), ease(local / 0.3))
        for j, (dx, dy, ph) in enumerate([(-260, -240, 0.0), (280, -120, 0.9), (-180, 260, 1.7)]):
            a = max(0.0, math.sin(local * 2.4 + ph)); st = star(26 + 10 * a, a)
            fr.alpha_composite(st, (int(W / 2 + dx - st.width / 2), int(1010 + dy - st.height / 2)))
    elif v == "TITLE_CARD":
        fr = bg_frame(t)
        dm = feather(CROPS["diamond"].resize((640, int(640 * CROPS["diamond"].height / CROPS["diamond"].width)), Image.LANCZOS), 0.22, "ellipse")
        place(fr, dm, W / 2, 610, 0.6 + 0.4 * back(local / 0.6), ease(local / 0.25))
        nm = chrome_text("DIAMOND SHINE", 190, 1000); place(fr, nm, W / 2 - (1 - ease((local - 0.25) / 0.5)) * 700, 900, 1.0, ease((local - 0.25) / 0.4))
        bn = ribbon("AUTO PARTS & ACCESSORIES", 70, RED, 1000); place(fr, bn, W / 2, 1080, 0.7 + 0.3 * back((local - 0.6) / 0.5), ease((local - 0.6) / 0.3))
        at = chrome_text("AND TIRES", 120, 800); place(fr, at, W / 2, 1230, 1.0, ease((local - 0.95) / 0.35))
        fl = max(0.0, 1 - local / 0.35)
        if fl > 0: fr.alpha_composite(Image.new("RGBA", (W, H), (255, 255, 255, int(200 * fl))))
        z = 1.0 + 0.05 * ease_io(u)
        if z > 1.001: fr = cover(fr.convert("RGB"), z, 0.5, 0.47).convert("RGBA")
        sw = (local - 1.6) / 1.1                      # a light sweep across the name
        if 0 < sw < 1:
            band = Image.new("L", (W, H), 0); ImageDraw.Draw(band).polygon([(sw * 1600 - 400, 0), (sw * 1600 - 250, 0), (sw * 1600 - 650, H), (sw * 1600 - 800, H)], fill=70)
            fr.alpha_composite(Image.new("RGBA", (W, H), (255, 255, 255, 0)), (0, 0)); white = Image.new("RGBA", (W, H), (255, 255, 255, 0)); white.putalpha(band.filter(ImageFilter.GaussianBlur(30))); fr.alpha_composite(white)
    elif v == "PHONE_CARD":
        fr = bg_frame(t)
        place(fr, text_img(sc.get("card_title", "CALL NOW"), 170, GOLD, glow=(255, 140, 0)), W / 2, 640, back(local / 0.5), ease(local / 0.3))
        ph = feather(CROPS["phone"].resize((1000, int(1000 * CROPS["phone"].height / CROPS["phone"].width)), Image.LANCZOS), 0.04)
        pulse = 1 + 0.045 * max(0, math.sin(local * 2 * math.pi / 1.1)) ** 4
        place(fr, ph, W / 2, 960, (0.7 + 0.3 * back((local - 0.2) / 0.5)) * pulse, ease((local - 0.2) / 0.3))
        place(fr, chrome_text("DIAMOND SHINE", 110, 900), W / 2, 1250, 1.0, ease((local - 0.5) / 0.4))
        place(fr, text_img("AUTO PARTS • ACCESSORIES • TIRES", 58, SILVER, path=MONT, weight=800, shadow=True), W / 2, 1370, 1.0, ease((local - 0.7) / 0.4))
    elif v == "END_CARD":
        fr = cover(BILL, 1.0 + 0.06 * ease_io(u), 0.5, 0.42).convert("RGBA")
        grad = np.zeros((H, W), np.float32); grad[1330:] = np.linspace(0, 0.78, H - 1330)[:, None]
        sh = Image.new("RGBA", (W, H), (2, 8, 30, 0)); sh.putalpha(Image.fromarray((grad * 255).astype(np.uint8))); fr.alpha_composite(sh)
        pulse = 1 + 0.04 * max(0, math.sin(local * 2 * math.pi / 1.2)) ** 4
        place(fr, ribbon("CALL TODAY", 96, RED, 760), W / 2, 1530, back((local - 0.2) / 0.5) * pulse, ease((local - 0.2) / 0.3))
        place(fr, phone_strip(), W / 2, 1745, 1.08 * (0.7 + 0.3 * back((local - 0.45) / 0.5)), ease((local - 0.45) / 0.3))
    else:
        fr = bg_frame(t)
    if sc.get("text") and v not in ("TITLE_CARD", "PHONE_CARD", "END_CARD"):
        headline(fr, sc["text"], t - sc.get("text_t0", sc["start"]), y=sc.get("text_y", 315), size=sc.get("text_size", 124))
        if sc.get("sub"):
            place(fr, ribbon(sc["sub"], 54, RED, 900), W / 2, sc.get("text_y", 330) + 210, 1.0, ease((t - sc.get("text_t0", sc["start"]) - 0.25) / 0.3))
    overlays(fr, t, sc, local)
    return fr

def frame_at(tl, t):
    scenes = tl["scenes"]; X = tl.get("xfade", 0.22)
    cur = None
    for i, sc in enumerate(scenes):
        if sc["start"] <= t < sc["end"] or (i == len(scenes) - 1 and t >= sc["start"]): cur = i; break
    if cur is None: cur = len(scenes) - 1
    close_before(cur - 1)
    sc = scenes[cur]; fr = scene_frame(sc, t, cur)
    # crossfade into this scene from the previous one
    if cur > 0 and t - sc["start"] < X and not sc.get("cut"):
        prev = scenes[cur - 1]; a = (t - sc["start"]) / X
        pf = scene_frame(prev, min(t, prev["end"] - 1e-3), cur - 1); SCENE_IDX_CUR = cur
        fr = Image.blend(pf, fr, ease_io(a))
    # fade from black at the very start, to black at the very end
    if t < 0.25: fr = Image.blend(Image.new("RGBA", (W, H), (0, 0, 0, 255)), fr, t / 0.25)
    if t > tl["total"] - 0.6: fr = Image.blend(fr, Image.new("RGBA", (W, H), (0, 0, 0, 255)), min(1, (t - (tl["total"] - 0.6)) / 0.6))
    return fr.convert("RGB")

def render(tl, out):
    n = int(round(tl["total"] * FPS))
    cmd = ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-"]
    if tl.get("audio"): cmd += ["-i", tl["audio"], "-map", "0:v", "-map", "1:a", "-c:a", "aac", "-b:a", "192k", "-shortest"]
    cmd += ["-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", "-movflags", "+faststart", out]
    p = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    for i in range(n):
        p.stdin.write(frame_at(tl, i / FPS).tobytes())
        if i % 300 == 0: print(f"{i}/{n}", flush=True)
    p.stdin.close(); p.wait(); print("done", out)

if __name__ == "__main__":
    tl = json.load(open(sys.argv[1]))
    if len(sys.argv) > 3 and sys.argv[3] == "--preview":
        ts = [float(x) for x in sys.argv[4].split(",")]
        ims = [frame_at(tl, t).resize((270, 480)) for t in ts]
        sheet = Image.new("RGB", (270 * min(8, len(ims)), 480 * ((len(ims) + 7) // 8)), "white")
        for i, im in enumerate(ims): sheet.paste(im, ((i % 8) * 270, (i // 8) * 480))
        sheet.save(sys.argv[2]); print("preview", sys.argv[2])
    else:
        render(tl, sys.argv[2])
