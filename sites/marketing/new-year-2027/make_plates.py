# Builds the realistic night layers from the real photo (run from this folder):
#   city-night.png  the city behind him, darkened, blue night grade, out-of-focus with light bokeh, fading into the sky at the top
#   person-night.png  him, cut out (person.png), with a gentle night grade and a warm rim light from the fireworks
import numpy as np, cv2, random
random.seed(2027); np.random.seed(2027)
img = cv2.imread('photo.jpg').astype(np.float32) / 255.0          # 1500 x 1492, BGR
a = cv2.imread('person-mask.png', 0).astype(np.float32) / 255.0
H, W = a.shape
# --- city: remove him (inpaint) so no halo, then make it night
hole = (cv2.dilate((a > 0.05).astype(np.uint8), np.ones((25, 25), np.uint8)) * 255)
city = cv2.inpaint((img * 255).astype(np.uint8), hole, 9, cv2.INPAINT_TELEA).astype(np.float32) / 255.0
lum = cv2.cvtColor(city, cv2.COLOR_BGR2GRAY)
night = city * 0.22
night = night * np.array([1.25, 0.82, 0.62], np.float32)          # BGR: push toward deep blue
night = np.clip(night, 0, 1)
# city lights as bokeh: warm and cool discs where buildings are (bright, non-sky areas)
bokeh = np.zeros_like(night)
for i in range(170):
    x = random.randint(0, W - 1); y = random.randint(int(H * .2), int(H * .78))
    if lum[y, x] < 0.35: continue
    r = random.randint(10, 34)
    col = random.choice([(0.35, 0.75, 1.0), (0.45, 0.85, 1.0), (0.2, 0.55, 1.0), (1.0, 0.95, 0.85), (1.0, 0.8, 0.45), (0.6, 0.9, 1.0)])  # BGR: warm golds mostly
    disc = np.zeros((H, W), np.float32); cv2.circle(disc, (x, y), r, 1.0, -1, cv2.LINE_AA)
    ring = np.zeros((H, W), np.float32); cv2.circle(ring, (x, y), r, 1.0, 2, cv2.LINE_AA)
    k = random.uniform(.10, .32)
    bokeh += (disc * 0.55 + ring * 0.45)[..., None] * np.array(col, np.float32) * k
night = night + cv2.GaussianBlur(bokeh, (0, 0), 1.5)
night = cv2.GaussianBlur(night, (0, 0), 7)                         # shallow depth of field
# fade the top (the old daytime sky) into transparency so the night sky shows through
yy = np.linspace(0, 1, H)[:, None]
sky_fade = np.clip((yy - 0.10) / 0.16, 0, 1) * np.ones((1, W))
city_rgba = np.dstack([np.clip(night, 0, 1), sky_fade]).astype(np.float32)
cv2.imwrite('city-night.png', (city_rgba * 255).astype(np.uint8))
# --- him: night grade, clean edges, soft warm rim light from the fireworks above
p = img.copy()
g = cv2.cvtColor(p, cv2.COLOR_BGR2GRAY)[..., None]
p = np.minimum(p, 0.93)                                             # tame the sun hotspot on the head
p = p * 0.80 + (p - g) * 0.06
p = np.clip(((p - 0.5) * 1.08 + 0.5) * np.array([1.06, 0.98, 0.95], np.float32), 0, 1)
a2 = cv2.GaussianBlur(cv2.erode((a * 255).astype(np.uint8), np.ones((3, 3), np.uint8)), (0, 0), 0.8).astype(np.float32) / 255.0
edge_zone = np.clip((1 - a2) * 4, 0, 1) * (a2 > 0.02)
p = p * (1 - edge_zone[..., None] * 0.55)                           # pull the daylight fringe down
inner = cv2.erode((a2 > 0.5).astype(np.uint8), np.ones((15, 15), np.uint8)).astype(np.float32)
edge = cv2.GaussianBlur(np.clip(a2 - cv2.GaussianBlur(inner, (0, 0), 7), 0, 1), (0, 0), 5)
side = np.clip(np.linspace(1.0, -0.2, W), 0, 1)[None, :]            # only the left/upper side catches the glow
rim = edge * side * np.clip(1.15 - yy * 1.4, 0, 1)
p = 1 - (1 - p) * (1 - rim[..., None] * np.array([0.25, 0.55, 1.0], np.float32) * 0.45)
person = np.dstack([np.clip(p, 0, 1), a2])
cv2.imwrite('person-night.png', (person * 255).astype(np.uint8))
print('ok', W, H)
