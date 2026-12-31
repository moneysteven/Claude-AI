#!/usr/bin/env python3
"""Small Mixkit (mixkit.co, free license) stock-video helper.

Usage:
  python3 -I mixkit.py search <slug> [page]        -> JSON list of {id, path, title, thumb, preview}
  python3 -I mixkit.py get <clip-path-or-url>       -> JSON {id, title, duration, mp4: {...}, best}
  python3 -I mixkit.py download <clip-path-or-url> <out_dir>  -> downloads best (1080 > 720 > 360)
  python3 -I mixkit.py thumbs <slug> <out_dir> [page]  -> downloads search thumbnails + labelled sheet

Requests to mixkit.co are spaced >= 4 s apart (a timestamp file keeps the gap
across separate invocations) and 429 responses are retried with back-off.
"""
import json
import os
import re
import sys
import time
import html as htmlmod

import requests

UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36")
BASE = "https://mixkit.co"
GAP = 4.0
STAMP = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".mixkit_last_request")

S = requests.Session()
S.headers.update({"User-Agent": UA,
                  "Accept-Language": "en-US,en;q=0.9",
                  "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"})


def _wait():
    try:
        last = float(open(STAMP).read().strip())
    except Exception:
        last = 0.0
    d = time.time() - last
    if d < GAP:
        time.sleep(GAP - d)
    with open(STAMP, "w") as f:
        f.write(str(time.time()))


def fetch(url, tries=5):
    """GET a mixkit.co page with spacing and 429 back-off. Returns text."""
    for i in range(tries):
        _wait()
        r = S.get(url, timeout=60, allow_redirects=True)
        if r.status_code == 429:
            time.sleep(15 * (i + 1))
            continue
        r.raise_for_status()
        return r.text
    raise RuntimeError("rate limited: " + url)


def search(slug, page=1):
    url = f"{BASE}/free-stock-video/{slug}/"
    if page and int(page) > 1:
        url += f"?page={page}"
    h = fetch(url)
    items = []
    seen = set()
    parts = re.split(r'data-algolia-analytics-object-id="video-', h)[1:]
    for part in parts:
        mm = re.match(r'(\d+)"', part)
        if not mm:
            continue
        vid = mm.group(1)
        block = part
        lk = re.search(r'<a href="(/free-stock-video/[^"]+)" class="item-grid-video-player__overlay-link">\s*([^<]*?)\s*</a>', block)
        if not lk or vid in seen:
            continue
        path, title = lk.group(1), lk.group(2)
        seen.add(vid)
        thumb = re.search(r'<img src="(https://assets\.mixkit\.co/[^"]+)"', block)
        prev = re.search(r'<video src="(https://assets\.mixkit\.co/[^"]+\.mp4)"', block)
        items.append({"id": vid, "path": path, "title": htmlmod.unescape(title.strip()),
                      "thumb": thumb.group(1) if thumb else None,
                      "preview": prev.group(1) if prev else None})
    return items


def _head_ok(url):
    try:
        r = S.head(url, timeout=30, allow_redirects=True)
        return r.status_code == 200 and int(r.headers.get("content-length", "1")) > 0
    except Exception:
        return False


def get(path):
    if path.startswith("http"):
        url = path
    else:
        if not path.startswith("/"):
            path = "/free-stock-video/" + path.strip("/") + "/"
        url = BASE + path
    h = fetch(url)
    idm = re.search(r'data-algolia-analytics-item-id="(\d+)"', h)
    vid = idm.group(1) if idm else re.search(r"-(\d+)/?$", url.rstrip("/")).group(1)
    tm = re.search(r"<title>([^<]*)", h)
    title = htmlmod.unescape(tm.group(1)).replace(" - Free Stock Video", "").strip() if tm else ""
    dm = re.search(r'"duration":"PT(\d+)M(\d+)S"', h)
    duration = int(dm.group(1)) * 60 + int(dm.group(2)) if dm else None
    links = sorted(set(re.findall(r'https://assets\.mixkit\.co/[^"\'\s]+?\.mp4', h)))
    mp4 = {}
    for l in links:
        q = re.search(r"-(\d{3,4})\.mp4$", l)
        if q:
            mp4[q.group(1)] = l
        else:
            mp4.setdefault("other", l)
    # Older ids: a 1080 version often exists even when only 720 is linked.
    if "1080" not in mp4:
        guess = f"https://assets.mixkit.co/videos/{vid}/{vid}-1080.mp4"
        if _head_ok(guess):
            mp4["1080"] = guess
    best = mp4.get("1080") or mp4.get("720") or mp4.get("other") or mp4.get("360")
    return {"id": vid, "url": url, "title": title, "duration": duration, "mp4": mp4, "best": best}


def download(path, out_dir):
    info = get(path)
    os.makedirs(out_dir, exist_ok=True)
    q = [k for k, v in info["mp4"].items() if v == info["best"]][0]
    out = os.path.join(out_dir, f"mixkit_{info['id']}_{q}.mp4")
    if not os.path.exists(out) or os.path.getsize(out) == 0:
        with S.get(info["best"], stream=True, timeout=300) as r:
            r.raise_for_status()
            with open(out + ".part", "wb") as f:
                for chunk in r.iter_content(1 << 20):
                    f.write(chunk)
        os.replace(out + ".part", out)
    info["file"] = out
    return info


def thumbs(slug, out_dir, page=1):
    """Download search-result thumbnails and build one labelled contact sheet."""
    from PIL import Image, ImageDraw, ImageFont
    items = search(slug, page)
    os.makedirs(out_dir, exist_ok=True)
    tiles = []
    for it in items:
        if not it["thumb"]:
            continue
        p = os.path.join(out_dir, f"t_{it['id']}.jpg")
        if not os.path.exists(p):
            try:
                r = S.get(it["thumb"], timeout=60)
                r.raise_for_status()
                open(p, "wb").write(r.content)
            except Exception:
                continue
        tiles.append((it, p))
    if not tiles:
        return items, None
    W, H, cols = 320, 180, 5
    rows = (len(tiles) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * W, rows * (H + 22)), "black")
    try:
        font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 13)
    except Exception:
        font = ImageFont.load_default()
    d = ImageDraw.Draw(sheet)
    for i, (it, p) in enumerate(tiles):
        try:
            im = Image.open(p).convert("RGB")
        except Exception:
            continue
        im.thumbnail((W, H))
        x, y = (i % cols) * W, (i // cols) * (H + 22)
        sheet.paste(im, (x, y))
        d.text((x + 3, y + H + 3), f"{it['id']} {it['title'][:34]}", fill="yellow", font=font)
    sp = os.path.join(out_dir, f"sheet_{slug.replace('/', '_')}_p{page}.jpg")
    sheet.save(sp, quality=80)
    return items, sp


if __name__ == "__main__":
    cmd = sys.argv[1]
    if cmd == "search":
        print(json.dumps(search(sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 1), indent=1))
    elif cmd == "get":
        print(json.dumps(get(sys.argv[2]), indent=1))
    elif cmd == "download":
        print(json.dumps(download(sys.argv[2], sys.argv[3]), indent=1))
    elif cmd == "thumbs":
        items, sp = thumbs(sys.argv[2], sys.argv[3], int(sys.argv[4]) if len(sys.argv) > 4 else 1)
        print(json.dumps({"sheet": sp, "items": [(i["id"], i["path"], i["title"]) for i in items]}, indent=1))
    else:
        print(__doc__)
