# usage: python3 tools/place_boil.py   (from the site folder; needs opencv-python-headless and numpy)
# Steven's seafood boil photo (_source/seafood-boil-studio.jpg) is a studio shot on plain white. This cuts the foil tray
# out, sets it on a dark wooden table under a warm pool of light with a soft shadow, and writes the web master
# _source/web/seafood-boil.jpg (square, so it crops well to the 4:5, 5:4 and 1:1 frames the site uses).
# Then: python3 tools/optimize_images.py _source/web/seafood-boil.jpg assets/img
import cv2, numpy as np

SIZE, CENTER = 1800, (900, 860)          # canvas, where the middle of the tray goes
rng = np.random.default_rng(11)

src = cv2.imread("_source/seafood-boil-studio.jpg").astype(np.float32)
L = cv2.cvtColor(src.astype(np.uint8), cv2.COLOR_BGR2GRAY).astype(np.float32)

# 1. Cut-out. The shadow under the tray is as dark as the foil, but smooth; the foil is fluted. So: textured pixels,
#    the one big piece, its convex hull (a foil tray seen from above is convex), pulled in 1 px and softened.
mean = cv2.blur(L, (5, 5)); sd = np.sqrt(np.maximum(cv2.blur(L * L, (5, 5)) - mean * mean, 0))
tex = ((sd > 5) | (L < 120)).astype(np.uint8)
n, lab, stats, _ = cv2.connectedComponentsWithStats(tex, 8)
keep = np.isin(lab, [i for i in range(1, n) if stats[i, cv2.CC_STAT_AREA] > 2000]).astype(np.uint8)
hull = cv2.convexHull(cv2.findNonZero(keep))
alpha = np.zeros(L.shape, np.uint8); cv2.fillConvexPoly(alpha, hull, 255, lineType=cv2.LINE_AA)
alpha = cv2.erode(alpha, np.ones((3, 3), np.uint8))
alpha = cv2.GaussianBlur(alpha.astype(np.float32) / 255, (0, 0), 0.9)
x, y, w, h = cv2.boundingRect(hull)
ox, oy = CENTER[0] - (x + w // 2), CENTER[1] - (y + h // 2)          # offset of the source on the canvas

def on_canvas(img, fill=0.0):
    out = np.full((SIZE, SIZE) + img.shape[2:], fill, np.float32)
    out[oy:oy + img.shape[0], ox:ox + img.shape[1]] = img
    return out

A = on_canvas(alpha)
tray = on_canvas(src)

# 2. Table: dark wooden planks (wavy grain, a seam between boards, each board a slightly different tone),
#    a warm pool of light over the tray and darker corners.
def fbm(octaves, shape=(SIZE, SIZE)):
    acc = np.zeros(shape, np.float32)
    for cells, wgt in octaves:
        g = rng.normal(0, 1, (max(2, cells * shape[0] // SIZE), cells)).astype(np.float32)
        acc += wgt * cv2.resize(g, (shape[1], shape[0]), interpolation=cv2.INTER_CUBIC)
    return acc
yy, xx = np.mgrid[0:SIZE, 0:SIZE].astype(np.float32)
PLANK = 330
board = ((yy + 140) // PLANK).astype(np.int32)                             # boards run left to right
def fibres(octaves):                                                       # long streaks along the boards
    acc = np.zeros((SIZE, SIZE), np.float32)
    for rows, cols, wgt in octaves:
        g = rng.normal(0, 1, (rows, cols)).astype(np.float32)
        acc += wgt * cv2.resize(g, (SIZE, SIZE), interpolation=cv2.INTER_CUBIC)
    return acc
fib = fibres([(60, 3, 1.0), (180, 5, .7), (500, 8, .45), (1400, 14, .25)])
wy = (fibres([(4, 3, 1.0), (9, 6, .4)]) * 7).astype(np.float32)          # boards are not perfectly straight-grained
fib = cv2.remap(fib, xx, np.clip(yy + wy, 0, SIZE - 1), cv2.INTER_LINEAR)
fib = (fib - fib.mean()) / (fib.std() + 1e-6)
lines = np.clip(fib - 1.3, 0, None)                                       # the odd darker grain line
tone = rng.normal(1, 0.08, board.max() + 2)[board]
patch = fibres([(3, 2, 1.0), (6, 4, .5)])                                 # lighter and darker stretches of a board
dark, mid = np.array([10, 15, 22], np.float32), np.array([26, 40, 58], np.float32)   # BGR walnut, very dark
mix = np.clip(0.5 + 0.16 * fib + 0.12 * patch - 0.35 * lines, 0, 1)
wood = (dark[None, None] + (mid - dark)[None, None] * mix[..., None]) * tone[..., None]
seam_y = (yy + 140) % PLANK
seam = np.clip(np.minimum(seam_y, PLANK - seam_y) / 3.0, 0, 1)                    # 0 at the gap between boards
edge_hi = np.exp(-((seam_y - 4) / 2.0) ** 2) * 0.25                              # a faint lit edge just below each gap
wood = wood * (0.35 + 0.65 * seam)[..., None] * (1 + edge_hi)[..., None]
r = np.hypot(xx - CENTER[0] + 60, yy - CENTER[1] + 80) / SIZE
light = 0.5 + 1.25 * np.exp(-(r / 0.40) ** 2)                             # pool of light, falling off to the corners
warm = np.array([0.88, 0.98, 1.10], np.float32)                           # BGR: warmer in the light
slate = wood * light[..., None] * (1 + (warm - 1)[None, None] * np.exp(-(r / 0.35) ** 2)[..., None])

# 3. Shadow: soft and wide toward the bottom (the light is above and behind), plus a tight contact shadow.
drop = cv2.GaussianBlur(np.roll(A, 40, axis=0), (0, 0), 38)
ambient = cv2.GaussianBlur(A, (0, 0), 22)
contact = cv2.GaussianBlur(np.roll(A, 7, axis=0), (0, 0), 5)
shade = 1 - np.clip(0.55 * drop + 0.35 * ambient + 0.7 * contact, 0, 0.9)
table = slate * shade[..., None]

# 4. Grade the tray to the room: a little less bright than the studio, warmer, darker toward the edges like the table.
tray_g = tray * (0.80 + 0.20 * np.clip(light / light.max(), 0, 1))[..., None] * np.array([0.95, 0.99, 1.04], np.float32)
out = tray_g * A[..., None] + table * (1 - A[..., None])
out += rng.normal(0, 2.2, out.shape).astype(np.float32)                    # one grain over everything
cv2.imwrite("_source/web/seafood-boil.jpg", np.clip(out, 0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 95])
print("seafood-boil", SIZE, "x", SIZE, "tray at", (ox, oy))
