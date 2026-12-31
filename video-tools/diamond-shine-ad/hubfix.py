import cv2, numpy as np, glob, json, sys, os
fs = sorted(glob.glob("up_product/f_*.png")); tr = {int(k): v for k, v in json.load(open("hub_track.json")).items()}
def find_cap(im, x, y, s):
    h, w = im.shape[:2]; R = int(60 * s)
    x0, y0, x1, y1 = max(0, int(x - R)), max(0, int(y - R)), min(w, int(x + R)), min(h, int(y + R))
    hsv = cv2.cvtColor(im[y0:y1, x0:x1], cv2.COLOR_BGR2HSV)
    blue = ((hsv[..., 0] > 95) & (hsv[..., 0] < 132) & (hsv[..., 1] > 70) & (hsv[..., 2] > 30)).astype(np.uint8)
    cyan = ((hsv[..., 0] > 85) & (hsv[..., 0] < 115) & (hsv[..., 1] > 60) & (hsv[..., 2] > 170)).astype(np.uint8)
    if cyan.sum() < 25: return None
    m = cv2.morphologyEx(np.maximum(blue, cyan), cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    n, lab, st, cen = cv2.connectedComponentsWithStats(m)
    cx, cy = x - x0, y - y0
    best = None
    for k in range(1, n):
        if st[k, 4] < 120: continue
        dd = np.hypot(cen[k][0] - cx, cen[k][1] - cy)
        ov = (cyan[lab == k]).sum()
        if ov < 15: continue
        if best is None or dd < best[0]: best = (dd, k)
    if best is None: return None
    cnts, _ = cv2.findContours((lab == best[1]).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    c = max(cnts, key=cv2.contourArea)
    if len(c) < 6: return None
    (ex, ey), (ma, mi), ang = cv2.fitEllipse(c)
    return (ex + x0, ey + y0), (ma, mi), ang
def paint(im, ell, grow=1.18):
    (ex, ey), (ma, mi), ang = ell; ma *= grow; mi *= grow
    h, w = im.shape[:2]
    mask = np.zeros((h, w), np.float32); cv2.ellipse(mask, ((ex, ey), (ma, mi), ang), 1.0, -1, cv2.LINE_AA)
    mask = cv2.GaussianBlur(mask, (0, 0), 1.2)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    r = max(ma, mi) / 2
    t = np.clip((yy - (ey - r)) / (2 * r), 0, 1)[..., None]
    col = np.array([214, 210, 205], np.float32) * (1 - t) + np.array([118, 114, 110], np.float32) * t     # BGR silver
    hl = np.exp(-(((xx - (ex - 0.25 * r)) ** 2 + (yy - (ey - 0.3 * r)) ** 2) / (0.35 * r) ** 2))[..., None] * 35
    col = np.clip(col + hl, 0, 255)
    ring = np.zeros((h, w), np.float32); cv2.ellipse(ring, ((ex, ey), (ma, mi), ang), 1.0, max(1, int(r * 0.12)), cv2.LINE_AA)
    col = col * (1 - 0.55 * ring[..., None])
    m = mask[..., None]
    return (im * (1 - m) + col * m).astype(np.uint8)
if __name__ == "__main__":
    test = len(sys.argv) > 1 and sys.argv[1] == "test"
    idx = [0, 40, 56, 64, 72, 88, 96, 120, 144] if test else range(len(fs))
    crops = []; done = 0
    os.makedirs("up_product_fixed", exist_ok=True)
    for i in idx:
        im = cv2.imread(fs[i]); sc, s, x, y = tr[i]
        ell = find_cap(im, x, y, s)
        if ell: im = paint(im, ell); done += 1
        if test: crops.append(cv2.resize(im[int(y) - 160:int(y) + 160, int(x) - 160:int(x) + 160], (220, 220)))
        else: cv2.imwrite(f"up_product_fixed/{os.path.basename(fs[i])}", im)
    if test: cv2.imwrite("hub_paint_test.jpg", np.hstack(crops))
    print("painted", done, "of", len(list(idx)))
