// Pre-computes the 3D shapes of all countries so the game starts quickly.
// Input:  assets/countries.json      Output: assets/geo.json, assets/geo_f32.bin, assets/geo_u32.bin
// Run:    node tools/build_geometry.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

globalThis.window = globalThis.window || {};           // the geometry library looks for window.THREE
const { default: ConicPolygonGeometry } = await import('three-conic-polygon-geometry');

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const A = p => path.join(ROOT, 'assets', p);
const BASE_R = 0.6, LAND_R = 1.0, LINE_R = 1.0012, RES = 3, DEG = Math.PI / 180;

const countries = JSON.parse(fs.readFileSync(A('countries.json'), 'utf8'));
const f32 = [], u32 = [];
let fLen = 0, uLen = 0;
const pushF = arr => { const s = fLen; f32.push(arr); fLen += arr.length; return [s, arr.length]; };
const pushU = arr => { const s = uLen; u32.push(arr); uLen += arr.length; return [s, arr.length]; };

function unit(lng, lat) {
  const la = lat * DEG, lo = lng * DEG;
  return [Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo)];
}
function ringSegments(ring, out) {   // great-circle interpolation so long borders follow the curved surface
  let prev = null;
  for (const [lng, lat] of ring) {
    const cur = unit(lng, lat);
    if (prev) {
      const dot = Math.max(-1, Math.min(1, prev[0] * cur[0] + prev[1] * cur[1] + prev[2] * cur[2]));
      const steps = Math.max(1, Math.ceil(Math.acos(dot) / (1.5 * DEG)));
      let a = prev;
      for (let s = 1; s <= steps; s++) {
        let b = cur;
        if (s < steps) {
          const t = s / steps, v = [0, 1, 2].map(i => prev[i] + (cur[i] - prev[i]) * t), n = Math.hypot(...v);
          b = v.map(x => x / n);
        }
        out.push(a[0] * LINE_R, a[1] * LINE_R, a[2] * LINE_R, b[0] * LINE_R, b[1] * LINE_R, b[2] * LINE_R);
        a = b;
      }
    }
    prev = cur;
  }
}
function merge(geoms) {
  let vN = 0, iN = 0;
  for (const g of geoms) { vN += g.attributes.position.array.length; iN += g.index.array.length; }
  const pos = new Float32Array(vN), idx = new Uint32Array(iN);
  let vo = 0, io = 0;
  for (const g of geoms) {
    const p = g.attributes.position.array, ix = g.index.array, base = vo / 3;
    pos.set(p, vo);
    for (let k = 0; k < ix.length; k++) idx[io + k] = ix[k] + base;
    vo += p.length; io += ix.length;
  }
  return { pos, idx };
}

const index = {};
const t0 = Date.now();
for (const c of countries) {
  const tops = [], sides = [], segs = [];
  for (const poly of c.polys) {
    try {
      tops.push(new ConicPolygonGeometry(poly, BASE_R, LAND_R, false, true, false, RES));
      sides.push(new ConicPolygonGeometry(poly, BASE_R, LAND_R, false, false, true, RES));
      for (const ring of poly) ringSegments(ring, segs);
    } catch (e) { console.warn('polygon failed:', c.name, e.message); }
  }
  if (!tops.length) continue;
  const top = merge(tops), side = merge(sides);
  index[c.id] = { tp: pushF(top.pos), ti: pushU(top.idx), sp: pushF(side.pos), si: pushU(side.idx), ln: pushF(Float32Array.from(segs)) };
  if (c.hi) {     // detailed shape of small countries, for the 3D model on the result screen
    const t2 = [], s2 = [], l2 = [];
    // round the corners of coarse outlines (corner cutting), so tiny islands do not look like cut paper
    const smooth = ring => {
      let r = ring.slice(0, -1);
      for (let it = 0; it < 2 && r.length >= 4 && r.length < 400; it++) {
        const o = [];
        for (let i = 0; i < r.length; i++) {
          const a = r[i], b = r[(i + 1) % r.length];
          o.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
        }
        r = o;
      }
      return [...r, r[0]];
    };
    for (const raw of c.hi) {
      const poly = raw.map(smooth);
      try {
        t2.push(new ConicPolygonGeometry(poly, BASE_R, LAND_R, false, true, false, RES));
        s2.push(new ConicPolygonGeometry(poly, BASE_R, LAND_R, false, false, true, RES));
        for (const ring of poly) ringSegments(ring, l2);
      } catch (e) { console.warn('detailed polygon failed:', c.name, e.message); }
    }
    if (t2.length) {
      const a = merge(t2), b = merge(s2);
      index[c.id].hi = { tp: pushF(a.pos), ti: pushU(a.idx), sp: pushF(b.pos), si: pushU(b.idx), ln: pushF(Float32Array.from(l2)) };
    }
  }
}
const F = new Float32Array(fLen), U = new Uint32Array(uLen);
let o = 0; for (const a of f32) { F.set(a, o); o += a.length; }
o = 0; for (const a of u32) { U.set(a, o); o += a.length; }
fs.writeFileSync(A('geo_f32.bin'), Buffer.from(F.buffer));
fs.writeFileSync(A('geo_u32.bin'), Buffer.from(U.buffer));
fs.writeFileSync(A('geo.json'), JSON.stringify(index));
// runtime country list without the raw outlines
fs.writeFileSync(A('countries.min.json'), JSON.stringify(countries.map(({ polys, hi, ...rest }) => rest)));
console.log(`geometry: ${Object.keys(index).length} countries, ${(F.byteLength / 1e6).toFixed(1)} MB floats, ${(U.byteLength / 1e6).toFixed(1)} MB indices, ${Date.now() - t0} ms`);
