# photo-fade.png: the whole photo (not a cut-out) with the daytime sky faded out and soft edges all round,
# so it melts into the poster's blue. Run from this folder.
import numpy as np, cv2
img = cv2.imread('photo-original.png').astype(np.float32) / 255            # 750 x 746
H, W = img.shape[:2]
person = cv2.resize(cv2.imread('person-mask.png', 0), (W, H)).astype(np.float32) / 255
hsv = cv2.cvtColor((img * 255).astype(np.uint8), cv2.COLOR_BGR2HSV).astype(np.float32)
v, s = hsv[..., 2] / 255, hsv[..., 1] / 255
skylike = ((v > 0.78) & (s < 0.22)).astype(np.uint8)
# sky = everything above the skyline. Find the skyline per column (first pixel that is not sky-like, or him),
# cap it to the upper part of the photo, and smooth it so white buildings and rooftops are never treated as sky.
line = np.zeros(W, np.float32)
for x in range(W):
    col = (skylike[:, x] == 0) | (person[:, x] >= 0.3)
    line[x] = np.argmax(col) if col.any() else H
line = np.minimum(line, H * 0.30)
pad = np.pad(line, 20, mode='edge'); line = np.array([np.median(pad[i:i + 41]) for i in range(W)], np.float32)
pad = np.pad(line, 12, mode='edge'); line = np.convolve(pad, np.ones(25) / 25, mode='valid').astype(np.float32)
yy0 = np.mgrid[0:H, 0:W][0].astype(np.float32)
sky = np.clip((line[None, :] - 4 - yy0) / 14, 0, 1)
sky = cv2.GaussianBlur(sky, (0, 0), 8)
sky = np.clip(sky * (1 - person), 0, 1)                                    # never touch him
# soft edges: left, bottom and top fade out; he stays fully opaque
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
left = np.clip(xx / (W * 0.22), 0, 1); bottom = np.clip((H - yy) / (H * 0.38), 0, 1); top = np.clip(yy / (H * 0.08), 0, 1)
right = np.clip((W - xx) / (W * 0.06), 0, 1)
edge = np.minimum.reduce([left, bottom, top, right]) ** 1.2
alpha = np.clip((1 - sky) * edge, 0, 1)
alpha = np.maximum(alpha, person * np.clip(bottom * 1.6, 0, 1))             # keep him solid except the very bottom fade
big = cv2.resize(img, (1500, 1492), interpolation=cv2.INTER_LANCZOS4)
big = cv2.bilateralFilter((np.clip(big, 0, 1) * 255).round().astype(np.uint8), 5, 18, 5)
a = cv2.resize(alpha, (1500, 1492), interpolation=cv2.INTER_LINEAR)
cv2.imwrite('photo-fade.png', np.dstack([big, (a * 255).astype(np.uint8)]))
print('ok; sky share', round(float((sky > 0.5).mean()), 3))
