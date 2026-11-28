"""Extract the real shoreline of Nantucket, Tuckernuck, Muskeget and nearby islets.

Source: GSHHG full-resolution shoreline (Wessel & Smith, NOAA/SOEST, LGPL),
as packaged in the PyPI wheel basemap-data-hires==2.0.0
(mpl_toolkits/basemap_data/gshhs_f.dat + gshhsmeta_f.dat).
Each meta line: type area_km2 npts south north byte_offset byte_count.
Data: little-endian float32 (lon, lat) pairs.

Usage:  python3 -I scripts/extract-coastline.py <path/to/basemap_data> src/data/nantucket-coast.json
"""
import json, struct, sys

src, out = sys.argv[1], sys.argv[2]
polys = []
with open(src + '/gshhsmeta_f.dat') as meta, open(src + '/gshhs_f.dat', 'rb') as dat:
    for line in meta:
        p = line.split()
        typ, area, npts = int(p[0]), float(p[1]), int(p[2])
        south, north, off, count = float(p[3]), float(p[4]), int(p[5]), int(p[6])
        if typ != 1 or not (south > 41.15 and north < 41.50):
            continue
        dat.seek(off)
        pts = list(struct.iter_unpack('<ff', dat.read(count)))
        lons = [x for x, _ in pts]
        if min(lons) > -70.40 and max(lons) < -69.90:
            polys.append({'area_km2': round(area, 3),
                          'points': [[round(x, 5), round(y, 5)] for x, y in pts]})
polys.sort(key=lambda o: -o['area_km2'])
names = {0: 'Nantucket', 1: 'Tuckernuck', 2: 'Muskeget', 3: 'Esther Island'}
for i, o in enumerate(polys):
    o['name'] = names.get(i, 'islet')
json.dump({'source': 'GSHHG full resolution (Wessel & Smith, NOAA/SOEST), LGPL; via basemap-data-hires 2.0.0',
           'yard': {'lat': 41.270833, 'lon': -70.082778, 'dms': "41°16'15\"N 70°04'58\"W"},
           'polygons': polys}, open(out, 'w'), separators=(',', ':'))
print(len(polys), 'polygons;', sum(len(o['points']) for o in polys), 'points')
