"""Builds the game's map assets from Natural Earth source data (public domain).

Input  (data-src/): countries50.geojson, ne2.zip (Natural Earth II raster with shaded relief)
Output (assets/):   countries.json, earth.jpg, coast.png
Run:  python -I tools/build_data.py
"""
import io, json, math, os, sys, zipfile
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'data-src')
OUT = os.path.join(ROOT, 'assets')
os.makedirs(OUT, exist_ok=True)
Image.MAX_IMAGE_PIXELS = None

TEX_W, TEX_H = 8192, 4096
MASK_W, MASK_H = 4096, 2048


def unit(lng, lat):
    la, lo = math.radians(lat), math.radians(lng)
    return (math.cos(la) * math.sin(lo), math.sin(la), math.cos(la) * math.cos(lo))


def ring_area(ring):  # rough planar area in deg^2, scaled by cos(lat)
    a = 0.0
    for i in range(len(ring) - 1):
        x1, y1 = ring[i]; x2, y2 = ring[i + 1]
        a += (x1 * y2 - x2 * y1)
    lat = sum(p[1] for p in ring) / len(ring)
    return abs(a) / 2 * max(0.05, math.cos(math.radians(lat)))


def circle(lng0, lat0, r, n=56, wobble=0.0, seed=0):
    """closed ring around a point; r in degrees; wobble makes the outline irregular"""
    import random
    rnd = random.Random(seed)
    k = [1 + wobble * (rnd.random() * 2 - 1) for _ in range(n)]
    k = [(k[i - 1] + k[i] * 2 + k[(i + 1) % n]) / 4 for i in range(n)]          # smooth the wobble
    pts = [[lng0 + r * k[i] * math.cos(2 * math.pi * i / n) / math.cos(math.radians(lat0)),
            lat0 + r * k[i] * math.sin(2 * math.pi * i / n)] for i in range(n)]
    pts.reverse()
    return pts + [pts[0]]


def fun_features():
    """Fun countries that do not exist. 'base' < 0 means: hidden under the sea until it gets points."""
    ax, ay = -40.0, 31.0      # Atlantis: in the Atlantic, west of Gibraltar; Plato describes rings of land and water
    atlantis = [[circle(ax, ay, 1.0)], [circle(ax, ay, 2.5), circle(ax, ay, 1.75)[::-1]], [circle(ax, ay, 4.1), circle(ax, ay, 3.3)[::-1]]]
    # Wakanda: the films put it at the northern end of Lake Turkana, between Kenya, Ethiopia, South Sudan and Uganda
    wakanda = [[circle(35.3, 5.3, 1.25, n=40, wobble=0.35, seed=7)]]
    mk = lambda name, a3, polys, col, fun: {'type': 'Feature', 'geometry': {'type': 'MultiPolygon', 'coordinates': polys},
        'properties': {'NAME_EN': name, 'ADMIN': name, 'NAME_LONG': name, 'ADM0_A3': a3, 'TYPE': 'Fun', 'MAPCOLOR9': col, 'FUN': fun}}
    return [
        mk('Atlantis', 'XAT', atlantis, 5, {'tint': [0.95, 0.80, 0.42], 'amt': 0.82, 'base': -0.008, 'nomask': True}),
        mk('Wakanda', 'XWK', wakanda, 5, {'tint': [0.56, 0.26, 0.95], 'amt': 0.6, 'base': 0.0012, 'nomask': True}),
    ]


def build_countries():
    gj = json.load(open(os.path.join(SRC, 'countries50.geojson'), encoding='utf8'))
    gj['features'] += fun_features()
    # capitals (Natural Earth populated places), keyed by the 3-letter country code
    capitals = {}
    try:
        for f in json.load(open(os.path.join(SRC, 'places110.geojson'), encoding='utf8'))['features']:
            q = f['properties']
            if q.get('adm0cap') == 1 and (q.get('featurecla') == 'Admin-0 capital' or q.get('adm0_a3') not in capitals):
                capitals[q.get('adm0_a3')] = q.get('name')
    except FileNotFoundError:
        print('no capitals file')
    capitals.update({'XAT': 'Poseidonis', 'XWK': 'Birnin Zana'})
    # detailed outlines (1:10 million) for small countries: used for the big 3D model on the result screen
    fine = {}
    try:
        for f in json.load(open(os.path.join(SRC, 'countries10.geojson'), encoding='utf8'))['features']:
            g = f['geometry']
            fine[f['properties'].get('ADM0_A3')] = [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']
    except FileNotFoundError:
        print('no detailed outlines')
    out, seen = [], set()
    for f in gj['features']:
        p = {k.upper(): v for k, v in f['properties'].items()}
        g = f['geometry']
        polys = [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']
        polys = [[[[round(x, 3), round(y, 3)] for x, y in ring] for ring in poly] for poly in polys]
        iso2 = p.get('ISO_A2_EH') or p.get('ISO_A2') or ''
        if not (len(iso2) == 2 and iso2.isalpha()):
            iso2 = ''
        cid = iso2 or p.get('ADM0_A3') or p.get('SOV_A3')
        if cid in seen:
            cid = p.get('ADM0_A3')
        seen.add(cid)

        # centre + angular radius from the main land masses (ignore far-away small islands)
        areas = [ring_area(poly[0]) for poly in polys]
        big = max(areas)
        main = [poly for poly, a in zip(polys, areas) if a >= big * 0.2]
        vx = vy = vz = 0.0
        pts = []
        for poly, a in zip(polys, areas):
            if a < big * 0.2:
                continue
            for x, y in poly[0]:
                u = unit(x, y); pts.append(u)
                vx += u[0]; vy += u[1]; vz += u[2]
        n = math.sqrt(vx * vx + vy * vy + vz * vz) or 1
        c = (vx / n, vy / n, vz / n)
        radius = max(math.acos(max(-1, min(1, c[0] * u[0] + c[1] * u[1] + c[2] * u[2]))) for u in pts)
        clat, clng = math.degrees(math.asin(c[1])), math.degrees(math.atan2(c[0], c[2]))
        # half extents east-west / north-south around the centre (for fitting the camera)
        ex, ez = c[2], -c[0]; en = math.hypot(ex, ez) or 1; ex, ez = ex / en, ez / en        # east = Y x c
        nx, ny, nz = c[1] * ez - 0, c[2] * ex - c[0] * ez, 0 - c[1] * ex                     # north = c x east
        hw = max(abs(u[0] * ex + u[2] * ez) for u in pts)
        hh = max(abs(u[0] * nx + u[1] * ny + u[2] * nz) for u in pts)

        hi = None
        if p.get('ADM0_A3') in fine:
            def near(pt):      # only the parts inside the box of the main land (far-away islands would make the model tiny)
                q = unit(pt[0], pt[1])
                return (q[0] * c[0] + q[1] * c[1] + q[2] * c[2] > 0 and abs(q[0] * ex + q[2] * ez) <= hw * 1.35 + 0.002
                        and abs(q[0] * nx + q[1] * ny + q[2] * nz) <= hh * 1.35 + 0.002)
            hi = [[[[round(x, 4), round(y, 4)] for x, y in ring] for ring in poly] for poly in fine[p.get('ADM0_A3')] if near(poly[0][0])]
            hi = hi or None
            # archipelagos: the model shows the biggest island and its neighbours, not specks spread over an ocean
            hic = his = None
            if hi:
                bigp = max(hi, key=lambda poly: ring_area(poly[0]))
                us = [unit(x, y) for x, y in bigp[0]]
                m = [sum(u[i] for u in us) for i in range(3)]; ml = math.sqrt(sum(v * v for v in m)) or 1; m = [v / ml for v in m]
                br = max(math.acos(max(-1, min(1, sum(a * b for a, b in zip(m, u))))) for u in us)
                if br < 0.3 * max(hw, hh):
                    lim2 = math.cos(min(1.5, br * 4.5))
                    hi = [poly for poly in hi if sum(a * b for a, b in zip(unit(*poly[0][0][:2]), m)) >= lim2]
                    pts2 = [unit(x, y) for poly in hi for x, y in poly[0]]
                    his = round(max(math.acos(max(-1, min(1, sum(a * b for a, b in zip(m, u))))) for u in pts2), 5)
                    hic = [round(math.degrees(math.atan2(m[0], m[2])), 3), round(math.degrees(math.asin(m[1])), 3)]

        names = {}
        for k, v in p.items():
            if k.startswith('NAME_') and len(k) in (7, 8) and isinstance(v, str) and v and k not in ('NAME_LEN', 'NAME_ALT', 'NAME_CIAWF', 'NAME_SORT', 'NAME_LONG'):
                names[k[5:].lower()] = v
        out.append({
            'id': cid,
            'name': p.get('NAME_EN') or p.get('NAME') or p.get('ADMIN'),
            'admin': p.get('ADMIN'),
            'nameLong': p.get('NAME_LONG'),
            'iso2': iso2, 'iso3': p.get('ISO_A3_EH') or p.get('ADM0_A3'),
            'type': p.get('TYPE'),
            'pop': p.get('POP_EST'),
            'color': int(p.get('MAPCOLOR9') or 1),
            'center': [round(clng, 2), round(clat, 2)],
            'label': [round(p.get('LABEL_X') or clng, 2), round(p.get('LABEL_Y') or clat, 2)],
            'radius': round(radius, 4),
            'ext': [round(hw, 4), round(hh, 4)],
            'fun': p.get('FUN'),
            'capital': capitals.get(p.get('ADM0_A3')) or capitals.get(p.get('ISO_A3_EH')) or '',
            'names': names,
            'polys': polys,
            'hi': hi, 'hic': hic, 'his': his,
        })
    out.sort(key=lambda c: c['name'])
    json.dump(out, open(os.path.join(OUT, 'countries.json'), 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    print('countries:', len(out), 'with iso2:', sum(1 for c in out if c['iso2']))
    return out


def build_mask(countries):
    # land mask in equirectangular projection, blurred -> soft "distance to coast" for the ocean shader
    img = Image.new('L', (MASK_W, MASK_H), 0)
    d = ImageDraw.Draw(img)
    def xy(p):
        return ((p[0] + 180) / 360 * MASK_W, (90 - p[1]) / 180 * MASK_H)
    for c in countries:
        if c.get('fun') and c['fun'].get('nomask'):
            continue
        for poly in c['polys']:
            d.polygon([xy(p) for p in poly[0]], fill=255)
            for hole in poly[1:]:
                d.polygon([xy(p) for p in hole], fill=0)
    # wrap horizontally before blurring so the date line has no seam
    pad = 64
    wide = Image.new('L', (MASK_W + 2 * pad, MASK_H))
    wide.paste(img, (pad, 0)); wide.paste(img.crop((MASK_W - pad, 0, MASK_W, MASK_H)), (0, 0)); wide.paste(img.crop((0, 0, pad, MASK_H)), (MASK_W + pad, 0))
    near = wide.filter(ImageFilter.GaussianBlur(6)).crop((pad, 0, MASK_W + pad, MASK_H))
    far = wide.filter(ImageFilter.GaussianBlur(28)).crop((pad, 0, MASK_W + pad, MASK_H))
    Image.merge('RGB', (img, near, far)).save(os.path.join(OUT, 'coast.png'), optimize=True)
    print('coast mask done')


def build_texture():
    z = zipfile.ZipFile(os.path.join(SRC, 'ne2.zip'))
    tif = [n for n in z.namelist() if n.lower().endswith('.tif')][0]
    im = Image.open(io.BytesIO(z.read(tif))).convert('RGB')
    print('raster', tif, im.size)
    im = im.resize((TEX_W, TEX_H), Image.LANCZOS)
    im.save(os.path.join(OUT, 'earth.jpg'), quality=90, subsampling=0)
    print('texture done')


if __name__ == '__main__':
    cs = build_countries()
    build_mask(cs)
    if '--no-texture' not in sys.argv:
        build_texture()
