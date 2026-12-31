"""Free local Real-ESRGAN upscale (facefusion ONNX): python3 esrgan.py IN.png OUT.png [x2|x4]  (tiles of 256 with overlap)"""
import sys, os, numpy as np, onnxruntime as ort
from PIL import Image
M = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "models", "ff")
_S = {}
def sess(scale):
    if scale not in _S:
        o = ort.SessionOptions(); o.log_severity_level = 3
        _S[scale] = ort.InferenceSession(os.path.join(M, f"real_esrgan_x{scale}.onnx"), o, providers=["CPUExecutionProvider"])
    return _S[scale]
def upscale(img, scale=4, tile=256, pad=16):
    a = np.asarray(img.convert("RGB"), np.float32) / 255.0
    h, w = a.shape[:2]; out = np.zeros((h * scale, w * scale, 3), np.float32)
    s = sess(scale)
    for y in range(0, h, tile):
        for x in range(0, w, tile):
            y0, x0 = max(0, y - pad), max(0, x - pad); y1, x1 = min(h, y + tile + pad), min(w, x + tile + pad)
            t = a[y0:y1, x0:x1].transpose(2, 0, 1)[None]
            r = s.run(None, {"input": t})[0][0].transpose(1, 2, 0)
            yy, xx = (y - y0) * scale, (x - x0) * scale
            th, tw = min(tile, h - y) * scale, min(tile, w - x) * scale
            out[y * scale:y * scale + th, x * scale:x * scale + tw] = r[yy:yy + th, xx:xx + tw]
    return Image.fromarray((np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8))
if __name__ == "__main__":
    sc = int(sys.argv[3][1:]) if len(sys.argv) > 3 else 4
    upscale(Image.open(sys.argv[1]), sc).save(sys.argv[2])
