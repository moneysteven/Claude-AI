#!/usr/bin/env python3
"""ScholarHelm JA - write the real app's bundled offline map (Checkpoint 4).

The Live Map uses MapLibre GL JS. When the free vector tiles cannot load
(no signal, or the tile host is down) it draws Jamaica from the same
offline data the design demo carries, so the map still works:

    <script id="d-JM_GEO">         coastline and parish borders (geoBoundaries, CC BY 4.0)
    <script id="d-OSM_ROADS">      roads ([class, name, [lng, lat, lng, lat, ...]]), (c) OpenStreetMap contributors
    <script id="d-STREET_LABELS">  street names ([name, lat, lng, angle, major]), (c) OpenStreetMap contributors

Writes app/public/map/:
    jm-geo.json              the coastline and the 14 parish outlines
    roads-JM-NN.json         the roads that touch each parish (one file per parish)
    labels-JM-NN.json        the street names in each parish

One file per parish keeps a phone from downloading the whole island: the
map loads the school's parish first and its neighbours as you pan.

    python3 scripts/extract-map-data.py docs/design/ScholarHelm-JA-demo.html
"""
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(HERE), 'app', 'public', 'map')
PAD = 0.01  # degrees (about 1 km) around each parish, so roads at a border are in both files


def block(html: str, name: str):
    m = re.search(r'<script([^>]*)id="%s"([^>]*)>(.*?)</script>' % name, html, re.S)
    if not m:
        sys.exit('No <script id="%s"> block found' % name)
    body = m.group(3)
    if 'data-packed="gzip-base64"' in m.group(1) + m.group(2):  # packed since master fix Checkpoint 1
        import base64, gzip
        body = gzip.decompress(base64.b64decode(body)).decode('utf-8')
    return json.loads(body)


def rings(g):
    return g if isinstance(g[0][0], list) else [g]


def bbox(rs):
    xs = [p[0] for r in rs for p in r]
    ys = [p[1] for r in rs for p in r]
    return min(xs) - PAD, min(ys) - PAD, max(xs) + PAD, max(ys) + PAD


def dump(name, data):
    with open(os.path.join(OUT, name), 'w', encoding='utf-8') as f:
        json.dump(data, f, separators=(',', ':'))


def main(path: str) -> None:
    html = open(path, encoding='utf-8').read()
    geo = block(html, 'd-JM_GEO')
    roads = block(html, 'd-OSM_ROADS')
    labels = block(html, 'd-STREET_LABELS')
    os.makedirs(OUT, exist_ok=True)
    dump('jm-geo.json', {'coast': geo['coast'], 'parishes': geo['parishes'],
                         'source': 'Borders: geoBoundaries (CC BY 4.0)'})
    boxes = {iso: bbox(rings(g)) for iso, g in geo['parishes'].items()}
    index = {}
    for iso, (x0, y0, x1, y1) in sorted(boxes.items()):
        mine = []
        for cls, nm, flat in roads:
            xs, ys = flat[0::2], flat[1::2]
            if max(xs) < x0 or min(xs) > x1 or max(ys) < y0 or min(ys) > y1:
                continue
            mine.append([cls, nm, flat])
        lab = [l for l in labels if x0 <= l[2] <= x1 and y0 <= l[1] <= y1]
        dump('roads-%s.json' % iso, mine)
        dump('labels-%s.json' % iso, lab)
        index[iso] = [round(v, 4) for v in (x0, y0, x1, y1)]
    dump('index.json', {'parishes': index, 'credit': 'Roads (c) OpenStreetMap contributors (ODbL). Borders: geoBoundaries (CC BY 4.0).'})
    print('Wrote', len(index), 'parishes to', OUT)


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(HERE), 'docs', 'design', 'ScholarHelm-JA-demo.html'))
