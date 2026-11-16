"""Builds the high-detail layers of the globe from Natural Earth data (public domain).

Input  (data-src/): sr_hr.zip (shaded relief 21600x10800), rivers10.geojson, lakes10.geojson, ob50.zip (ocean bottom)
Output (assets/):   relief.jpg (crisp mountains), water.png (rivers and lakes), seafloor.jpg
Run:  python -I tools/build_detail.py
"""
import io, json, os, sys, zipfile
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'data-src')
OUT = os.path.join(ROOT, 'assets')
Image.MAX_IMAGE_PIXELS = None
W, H = 16384, 8192


def tif_from_zip(name):
    z = zipfile.ZipFile(os.path.join(SRC, name))
    tif = [n for n in z.namelist() if n.lower().endswith('.tif')][0]
    return Image.open(io.BytesIO(z.read(tif)))


def build_relief():
    im = tif_from_zip('sr_hr.zip').convert('L')
    print('relief source', im.size)
    im = im.resize((W, H), Image.LANCZOS)
    a = np.asarray(im, dtype=np.float32)
    flat = float(np.median(a[::8, ::8]))            # grey value of flat land / water
    a = np.clip(128 + (a - flat) * 1.5, 0, 255).astype(np.uint8)
    Image.fromarray(a, 'L').filter(ImageFilter.UnsharpMask(radius=1.5, percent=60, threshold=2)).save(os.path.join(OUT, 'relief.jpg'), quality=88)
    print('relief done, flat grey was', round(flat))


def build_water():
    img = Image.new('L', (W, H), 0)
    d = ImageDraw.Draw(img)
    xy = lambda p: ((p[0] + 180) / 360 * W, (90 - p[1]) / 180 * H)

    rivers = json.load(open(os.path.join(SRC, 'rivers10.geojson'), encoding='utf8'))['features']
    rivers.sort(key=lambda f: -(f['properties'].get('scalerank') or 9))        # big rivers are drawn last, on top
    n = 0
    for f in rivers:
        g = f.get('geometry')
        if not g:
            continue
        rank = f['properties'].get('scalerank')
        rank = 9 if rank is None else rank
        width = 4 if rank <= 2 else 3 if rank <= 5 else 2
        value = 255 if rank <= 4 else 215 if rank <= 7 else 165
        lines = [g['coordinates']] if g['type'] == 'LineString' else g['coordinates']
        for line in lines:
            seg = [line[0]]
            for p in line[1:]:
                if abs(p[0] - seg[-1][0]) > 180:           # date line: do not draw across the whole map
                    if len(seg) > 1: d.line([xy(q) for q in seg], fill=value, width=width, joint='curve')
                    seg = []
                seg.append(p)
            if len(seg) > 1:
                d.line([xy(q) for q in seg], fill=value, width=width, joint='curve'); n += 1
    lakes = json.load(open(os.path.join(SRC, 'lakes10.geojson'), encoding='utf8'))['features']
    for f in lakes:
        g = f.get('geometry')
        if not g:
            continue
        polys = [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']
        for poly in polys:
            d.polygon([xy(p) for p in poly[0]], fill=255)
            for hole in poly[1:]:
                d.polygon([xy(p) for p in hole], fill=0)
    img.filter(ImageFilter.GaussianBlur(0.8)).save(os.path.join(OUT, 'water.png'), optimize=True)
    print('water done:', n, 'river lines,', len(lakes), 'lakes')


def build_ocean():
    # sea floor as its own smooth layer: the source only uses a narrow band of greys, so stretch it in float
    ob = tif_from_zip('ob50.zip').convert('L')
    print('ocean bottom source', ob.size)
    o = np.asarray(ob, dtype=np.float32)
    o = np.clip((o - 140.0) / (180.0 - 140.0), 0, 1) * 65535           # stretch in 16 bit, so resizing can create smooth in-between tones
    big = Image.fromarray(o.astype(np.uint16)).resize((8192, 4096), Image.BICUBIC)
    o8 = (np.asarray(big, dtype=np.float32) / 257.0).clip(0, 255).astype(np.uint8)
    Image.fromarray(o8, 'L').filter(ImageFilter.GaussianBlur(1.6)).save(os.path.join(OUT, 'seafloor.jpg'), quality=90)
    print('ocean floor done')


if __name__ == '__main__':
    steps = sys.argv[1:] or ['relief', 'water', 'ocean']
    if 'water' in steps: build_water()
    if 'ocean' in steps: build_ocean()
    if 'relief' in steps: build_relief()
