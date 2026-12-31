import cv2, numpy as np, glob, json, os
fs = sorted(glob.glob("up_product/f_*.png"))
E = {int(k): v for k, v in json.load(open("hub_ell.json")).items()}
# fill the frames the tracker lost (logo still visible there): extrapolate from the neighbours
E[69] = [393.2, 973.7, 23.5, 59.5, 178.0]; E[70] = [390.5, 973.5, 20.5, 60.0, 179.0]
for k, j in zip([81, 80, 79], [1, 2, 3]):
    E[k] = [596.0 + 1.0 * j, 978.1, max(14.0, 28.1 - 3.0 * j), 49.0, 6.0]
runs = [list(range(0, 71)), list(range(79, 145))]
S = {}
for run in runs:
    run = [i for i in run if i in E]
    P = np.array([E[i] for i in run], np.float64)
    # unwrap the angle (an ellipse angle is defined modulo 180)
    for k in range(1, len(P)):
        while P[k, 4] - P[k - 1, 4] > 90: P[k, 4] -= 180
        while P[k, 4] - P[k - 1, 4] < -90: P[k, 4] += 180
    # robust smoothing: median over 7, then mean over 5
    Q = P.copy()
    for c in range(5):
        med = np.array([np.median(P[max(0, k - 3):k + 4, c]) for k in range(len(P))])
        Q[:, c] = np.array([med[max(0, k - 2):k + 3].mean() for k in range(len(P))])
    for i, q in zip(run, Q): S[i] = q
def paint(im, ell, grow=1.38, rng=np.random.default_rng(5)):
    ex, ey, ma, mi, ang = ell; ma *= grow; mi *= grow
    h, w = im.shape[:2]
    x0, y0 = int(max(0, ex - 80)), int(max(0, ey - 80)); x1, y1 = int(min(w, ex + 80)), int(min(h, ey + 80))
    sub = im[y0:y1, x0:x1].astype(np.float32)
    cx, cy = ex - x0, ey - y0
    mask = np.zeros(sub.shape[:2], np.float32); cv2.ellipse(mask, ((cx, cy), (ma, mi), ang), 1.0, -1, cv2.LINE_AA)
    mask = cv2.GaussianBlur(mask, (0, 0), 1.6)
    yy, xx = np.mgrid[0:sub.shape[0], 0:sub.shape[1]].astype(np.float32)
    r = max(ma, mi) / 2
    t = np.clip((yy - (cy - r)) / (2 * r), 0, 1)[..., None]
    col = np.array([205, 202, 198], np.float32) * (1 - t) + np.array([112, 110, 108], np.float32) * t
    hl = np.exp(-(((xx - (cx - 0.25 * r)) ** 2 + (yy - (cy - 0.3 * r)) ** 2) / (0.4 * r) ** 2))[..., None] * 28
    col = col + hl + rng.normal(0, 2.5, col.shape).astype(np.float32)
    ring = np.zeros(sub.shape[:2], np.float32); cv2.ellipse(ring, ((cx, cy), (ma, mi), ang), 1.0, max(1, int(r * 0.10)), cv2.LINE_AA)
    ring = cv2.GaussianBlur(ring, (0, 0), 0.8)
    col = col * (1 - 0.35 * ring[..., None])
    m = mask[..., None]
    im[y0:y1, x0:x1] = np.clip(sub * (1 - m) + col * m, 0, 255).astype(np.uint8)
    return im
os.makedirs("up_product_fixed", exist_ok=True)
for i, f in enumerate(fs):
    im = cv2.imread(f)
    if i in S: im = paint(im, S[i])
    cv2.imwrite(f"up_product_fixed/{os.path.basename(f)}", im)
# check sheet: frames 60-90 and some face-on frames, crops around the hub
sel = [5, 9, 22, 27, 29, 36, 60, 66, 68, 69, 79, 80, 81, 82, 84, 100]
th = []
for i in sel:
    im = cv2.imread(f"up_product_fixed/{os.path.basename(fs[i])}")
    x, y = (S[i][0], S[i][1]) if i in S else (500, 980)
    c = im[int(y) - 110:int(y) + 110, int(x) - 110:int(x) + 110]; c = cv2.resize(c, (150, 150)); cv2.putText(c, str(i), (4, 16), 0, 0.5, (0, 255, 255), 1)
    th.append(c)
cv2.imwrite("hub_fix2_check.jpg", np.vstack([np.hstack(th[:8]), np.hstack(th[8:])]))
print("painted", len(S))
