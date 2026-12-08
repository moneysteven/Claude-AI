# usage: python3 tools/crop_stock.py <folder with the downloaded Unsplash photos>
# Crops the free Unsplash drink photos used on the drinks menu (one per drink section) to 4:3, 1600x1200,
# keeping the glass in frame, and writes them to _source/web/stock-*.jpg. Then run tools/optimize_images.py on them.
# Where each photo came from: content/stock-photos.json.
import json, os, sys
from PIL import Image
src = sys.argv[1]
for p in json.load(open("content/stock-photos.json")):
    im = Image.open(os.path.join(src, p["file"])).convert("RGB")
    W, H = im.size
    if W / H > 4 / 3:   # landscape: crop the sides around the focus point
        cw, ch = round(H * 4 / 3), H
        x = min(max(round(p["focus"] * W - cw / 2), 0), W - cw); box = (x, 0, x + cw, ch)
    else:               # portrait: crop top and bottom around the focus point
        cw, ch = W, round(W * 3 / 4)
        y = min(max(round(p["focus"] * H - ch / 2), 0), H - ch); box = (0, y, cw, y + ch)
    im.crop(box).resize((1600, 1200), Image.LANCZOS).save(f"_source/web/{p['key']}.jpg", "JPEG", quality=92)
    print(p["key"], im.size, "->", box)
