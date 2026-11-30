// Effects on the black screen while the wheel of doom is there. One 2D canvas (between the black veil and the wheel); every effect draws itself with additive light.
// start(list, o)  list: names of the effects, 'pkg' = the show package (rays + hyperspace + running lights, timed)   o: { names: [viewer names], spin: seconds the wheel spins }
// tick(sp)        every peg of the wheel (sp 0.5..1.6 = how fast it is)      stop()   the wheel stands still      end(sec)   fades out (the black veil fades with it)
export const BF_LIST = [
  ['rays', 'Kreisende Lichtstrahlen'], ['warp', 'Hyperraum-Sterne'], ['spot', 'Scheinwerferkegel'], ['lights', 'Lauflichter am Bildrand'], ['rings', 'Schockwellenringe im Takt'],
  ['embers', 'Glutfunken'], ['storm', 'Wetterleuchten'], ['rim', 'Schimmernder Globus-Umriss'], ['names', 'Schwebende Zuschauernamen'], ['haze', 'Farbiger Atem'],
  ['fire', 'Loderndes Feuer von unten und oben'], ['lasers', 'Laser-Show'], ['meteors', 'Meteorschauer'], ['tunnel', 'Zeittunnel'], ['disco', 'Disco-Lichtkegel mit Glitzern'], ['plasma', 'Plasma-Blitze']
];
let cv = null, cx = null, raf = 0, on = false, T0 = 0, last = 0, W = 0, H = 0, active = new Set(), pkg = false, names = [], spinDur = 5;
let spinK = 0.35, stoppedAt = -1, pegs = [], rings = [], stars = [], embers = [], floaters = [], bolts = [], flashA = 0, rayAng = 0, chase = 0, hue = 0, nextBolt = 1;
const TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), sm = v => { v = clamp(v); return v * v * (3 - 2 * v); };

function size() { const st = document.getElementById('stage'); const w = (st && st.clientWidth) || innerWidth, h = (st && st.clientHeight) || innerHeight, k = 0.75; W = Math.round(w * k); H = Math.round(h * k); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } }
const light = (x, y, r, col, a) => { const g = cx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`); cx.fillStyle = g; cx.fillRect(x - r, y - r, r * 2, r * 2); };

// ----- the effects: each gets t (seconds), dt, e (strength 0..1 of this effect, the show package times it), s (speed of the wheel 0..1)
const FX = {
  rays(t, dt, e, s) {      // a fan of light rays turns behind the wheel
    rayAng += dt * (0.25 + 0.9 * s); const R = Math.hypot(W, H), N = 16, cxp = W / 2, cyp = H * 0.505;
    cx.save(); cx.translate(cxp, cyp); cx.rotate(rayAng);
    for (let i = 0; i < N; i++) {
      const a = i / N * TAU, w = TAU / N * 0.32; const g = cx.createRadialGradient(0, 0, W * 0.1, 0, 0, R * 0.75); g.addColorStop(0, `rgba(255,226,140,${0.34 * e})`); g.addColorStop(0.6, `rgba(255,200,90,${0.12 * e})`); g.addColorStop(1, 'rgba(255,190,80,0)');
      cx.fillStyle = g; cx.beginPath(); cx.moveTo(0, 0); cx.arc(0, 0, R, a - w / 2, a + w / 2); cx.closePath(); cx.fill();
    }
    cx.restore(); light(cxp, cyp, W * 0.55, '255,214,120', 0.16 * e);
  },
  warp(t, dt, e, s) {      // stars race in towards the wheel as streaks
    if (!stars.length) for (let i = 0; i < 170; i++) stars.push({ a: rnd(0, TAU), d: rnd(0.05, 1), v: rnd(0.5, 1.2), c: Math.random() < 0.25 ? '170,210,255' : '255,255,255' });
    const R = Math.hypot(W, H) * 0.55, cxp = W / 2, cyp = H * 0.505, speed = (0.25 + 1.35 * s);
    for (const q of stars) {
      q.d -= dt * q.v * speed * 0.55; if (q.d < 0.04) { q.d = 1; q.a = rnd(0, TAU); }
      const d0 = q.d * R, len = (6 + 60 * s * q.v) * (0.3 + q.d), d1 = d0 + len, ca = Math.cos(q.a), sa = Math.sin(q.a), al = e * clamp(1 - q.d * 0.4) * clamp(q.d * 4);
      cx.strokeStyle = `rgba(${q.c},${0.75 * al})`; cx.lineWidth = 1 + (1 - q.d) * 1.6; cx.beginPath(); cx.moveTo(cxp + ca * d0, cyp + sa * d0); cx.lineTo(cxp + ca * d1, cyp + sa * d1); cx.stroke();
    }
  },
  spot(t, dt, e, s) {      // a cone of light from above, the rest stays dark; it pulses with the pegs
    const p = pegs.length ? pegs[pegs.length - 1] : -9, pulse = Math.exp(-(t - p) * 5) * 0.25, cxp = W / 2, cyp = H * 0.505, top = -H * 0.02, rr = W * 0.42;
    const g = cx.createLinearGradient(0, top, 0, cyp + rr); g.addColorStop(0, `rgba(255,244,215,${(0.42 + pulse) * e})`); g.addColorStop(1, `rgba(255,236,190,${(0.12 + pulse * 0.5) * e})`);
    cx.fillStyle = g; cx.beginPath(); cx.moveTo(cxp - W * 0.05, top); cx.lineTo(cxp + W * 0.05, top); cx.lineTo(cxp + rr * 1.05, cyp + rr); cx.lineTo(cxp - rr * 1.05, cyp + rr); cx.closePath(); cx.fill();
    light(cxp, cyp, rr * 1.25, '255,236,190', (0.2 + pulse) * e);
  },
  lights(t, dt, e, s) {      // a string of bulbs round the screen (casino style); it runs faster with the wheel and flashes when the wheel stops
    chase += dt * (3 + 22 * s); const m = Math.round(W * 0.025), N = 46, per = 2 * (W - 2 * m) + 2 * (H - 2 * m), done = stoppedAt >= 0 ? t - stoppedAt : -1;
    for (let i = 0; i < N; i++) {
      let d = i / N * per, x, y; const wd = W - 2 * m, hd = H - 2 * m;
      if (d < wd) { x = m + d; y = m; } else if ((d -= wd) < hd) { x = W - m; y = m + d; } else if ((d -= hd) < wd) { x = W - m - d; y = H - m; } else { d -= wd; x = m; y = H - m - d; }
      let lit = ((i + Math.floor(chase)) % 3 === 0) ? 1 : 0.18; if (done >= 0 && done < 1.6) lit = Math.sin(done * 22) > 0 ? 1 : 0.1; else if (done >= 1.6) lit = 0.7;
      lit *= clamp(e * 2 - i / N);      // the bulbs come on one after another
      if (lit <= 0.01) continue; light(x, y, 15, '255,206,90', 0.65 * lit); light(x, y, 5, '255,250,225', 0.95 * lit);
    }
  },
  rings(t, dt, e, s) {      // a thin ring runs out of the wheel with every peg
    const cxp = W / 2, cyp = H * 0.505;
    for (const r of rings) {
      const u = (t - r.t0) / 1.1; if (u > 1) continue; cx.strokeStyle = `rgba(255,230,160,${0.55 * (1 - u) * e})`; cx.lineWidth = 2.5 * (1 - u) + 0.5; cx.beginPath(); cx.arc(cxp, cyp, W * (0.32 + 0.7 * u * u * 0.9 + 0.3 * u), 0, TAU); cx.stroke();
    }
    rings = rings.filter(r => t - r.t0 < 1.1);
  },
  embers(t, dt, e) {      // warm sparks drift up from the bottom
    if (!embers.length) for (let i = 0; i < 90; i++) embers.push({ x: rnd(0, W), y: rnd(0, H), v: rnd(18, 70), sw: rnd(0, TAU), r: rnd(1.2, 3.2), ph: rnd(0, TAU) });
    for (const q of embers) {
      q.y -= q.v * dt; q.sw += dt * rnd(0.8, 1.6); q.x += Math.sin(q.sw) * 14 * dt; if (q.y < -10) { q.y = H + 10; q.x = rnd(0, W); }
      const fl = 0.55 + 0.45 * Math.sin(t * 9 + q.ph), al = e * fl * clamp(q.y / H * 1.6); light(q.x, q.y, q.r * 5, '255,150,40', 0.55 * al); light(q.x, q.y, q.r * 1.6, '255,230,160', 0.9 * al);
    }
  },
  storm(t, dt, e) {      // distant lightning behind dark clouds at the edge
    nextBolt -= dt; flashA *= Math.exp(-dt * 7);
    if (nextBolt < 0) { nextBolt = rnd(0.9, 2.6); const side = Math.random() < 0.5 ? 0.12 : 0.88, pts = []; let x = W * (side + rnd(-0.08, 0.08)), y = 0; while (y < H * rnd(0.35, 0.6)) { pts.push([x, y]); x += rnd(-26, 26); y += rnd(18, 40); } bolts.push({ pts, t0: t }); flashA = 0.35; }
    cx.fillStyle = `rgba(150,170,255,${flashA * e * 0.5})`; cx.fillRect(0, 0, W, H);
    for (const side of [0, 1]) { const g = cx.createRadialGradient(side ? W : 0, 0, 0, side ? W : 0, 0, W * 0.8); g.addColorStop(0, `rgba(60,60,90,${0.55 * e})`); g.addColorStop(1, 'rgba(40,40,70,0)'); cx.fillStyle = g; cx.fillRect(0, 0, W, H * 0.8); }
    for (const b of bolts) { const u = (t - b.t0) / 0.28; if (u > 1) continue; cx.strokeStyle = `rgba(220,230,255,${(1 - u) * e})`; cx.lineWidth = 2.6; cx.shadowColor = '#9bb4ff'; cx.shadowBlur = 16; cx.beginPath(); b.pts.forEach((p, i) => i ? cx.lineTo(p[0], p[1]) : cx.moveTo(p[0], p[1])); cx.stroke(); cx.shadowBlur = 0; }
    bolts = bolts.filter(b => t - b.t0 < 0.3);
  },
  rim(t, dt, e) {      // the globe is only a faint rim of light behind the wheel
    const cxp = W / 2, cyp = H * 0.505, r = Math.min(W * 0.42, H * 0.3) * 1.0, p = 0.75 + 0.25 * Math.sin(t * 1.6);
    const g = cx.createRadialGradient(cxp, cyp, r * 0.9, cxp, cyp, r * 1.12); g.addColorStop(0, 'rgba(90,160,255,0)'); g.addColorStop(0.45, `rgba(110,180,255,${0.38 * e * p})`); g.addColorStop(1, 'rgba(60,120,255,0)');
    cx.fillStyle = g; cx.beginPath(); cx.arc(cxp, cyp, r * 1.12, 0, TAU); cx.fill();
  },
  names(t, dt, e) {      // the names of the players float through the dark
    if (!floaters.length) { const list = names.length ? names : ['Mia', 'Leon', 'Sofia', 'Noah', 'Emma', 'Luca', 'Nora', 'Finn', 'Lina', 'Ben']; for (let i = 0; i < 16; i++) floaters.push({ n: list[i % list.length], x: rnd(0.08, 0.92) * W, y: rnd(0, 1) * H, v: rnd(10, 34), s: rnd(0.9, 1.7), ph: rnd(0, TAU) }); }
    cx.textAlign = 'center'; cx.font = 'bold 22px "Segoe UI", sans-serif';
    for (const q of floaters) { q.y -= q.v * dt; if (q.y < -30) { q.y = H + 30; q.x = rnd(0.08, 0.92) * W; } const al = e * (0.18 + 0.12 * Math.sin(t * 1.3 + q.ph)) * clamp(Math.min(q.y, H - q.y) / 90); cx.save(); cx.translate(q.x, q.y); cx.scale(q.s, q.s); cx.fillStyle = `rgba(255,255,255,${al})`; cx.shadowColor = 'rgba(255,255,255,0.5)'; cx.shadowBlur = 10; cx.fillText(q.n, 0, 0); cx.restore(); }
  },
  haze(t, dt, e, s) {      // a dark coloured mist; the colour changes with every segment that passes the pointer
    hue = (hue + dt * (20 + 260 * s)) % 360;
    for (let i = 0; i < 3; i++) { const a = t * 0.18 + i * 2.1, x = W * (0.5 + 0.3 * Math.cos(a)), y = H * (0.5 + 0.22 * Math.sin(a * 1.3)); light(x, y, W * 0.75, `${hsl2rgb((hue + i * 50) % 360)}`, 0.2 * e); }
  }
};
const hslc = (h, l = 60, a = 1) => `hsla(${((h % 360) + 360) % 360},100%,${l}%,${a})`;
let flames = null, meteors = [], arcs = [], nextMet = 0, nextArc = 0, glit = null;
Object.assign(FX, {
  fire(t, dt, e, s) {      // flames burn along the bottom and the top edge and reach almost to the wheel
    const N = 26, cxp = W / 2, hmax = H * 0.30;
    for (const side of [1, -1]) {
      const y0 = side > 0 ? H + 6 : -6;
      for (const [hue, hs, ws, al] of [[8, 1.0, 1.35, 0.55], [28, 0.82, 1.0, 0.7], [52, 0.58, 0.7, 0.85]]) {      // red, orange, yellow layers
        for (let i = 0; i < N; i++) {
          const x = (i + 0.5) / N * W + Math.sin(t * 2.1 + i * 1.7) * W * 0.012, w = W / N * ws * 1.5;
          const n = 0.5 + 0.5 * Math.sin(t * (5.5 + (i % 5)) + i * 2.3) * Math.sin(t * 3.1 + i * 0.9 + side), h = hmax * hs * (0.45 + 0.65 * n) * e * (1 + 0.25 * Math.sin(t * 1.7 + i));
          const sway = Math.sin(t * 4 + i * 1.3 + hue) * w * 0.35, g = cx.createLinearGradient(0, y0, 0, y0 - side * h);
          g.addColorStop(0, hslc(hue + 12, 68, 0.95 * al)); g.addColorStop(0.55, hslc(hue, 55, 0.55 * al)); g.addColorStop(1, hslc(hue - 8, 40, 0));
          cx.fillStyle = g; cx.beginPath(); cx.moveTo(x - w / 2, y0); cx.quadraticCurveTo(x - w * 0.35 + sway * 0.5, y0 - side * h * 0.55, x + sway, y0 - side * h); cx.quadraticCurveTo(x + w * 0.35 + sway * 0.5, y0 - side * h * 0.55, x + w / 2, y0); cx.closePath(); cx.fill();
        }
      }
      const gl = cx.createLinearGradient(0, y0, 0, y0 - side * hmax * 1.3); gl.addColorStop(0, `rgba(255,120,30,${0.35 * e})`); gl.addColorStop(1, 'rgba(255,60,0,0)'); cx.fillStyle = gl; cx.fillRect(0, side > 0 ? H - hmax * 1.3 : 0, W, hmax * 1.3);
    }
    if (embers.length === 0) for (let i = 0; i < 60; i++) embers.push({ x: rnd(0, W), y: rnd(0, H), v: rnd(60, 160), sw: rnd(0, TAU), r: rnd(1, 2.6), ph: rnd(0, TAU), up: Math.random() < 0.5 });
  },
  lasers(t, dt, e, s) {      // a laser show: coloured beams sweep over the screen from the four corners
    const srcs = [[0, H], [W, H], [0, 0], [W, 0], [W / 2, H], [W / 2, 0]], L = Math.hypot(W, H) * 1.2;
    cx.lineCap = 'round';
    for (let k = 0; k < srcs.length; k++) for (let j = 0; j < 3; j++) {
      const [sx, sy] = srcs[k], base = Math.atan2(H / 2 - sy, W / 2 - sx), ang = base + Math.sin(t * (1.1 + j * 0.5 + k * 0.13) + k * 2 + j) * (0.9 - j * 0.12), hue = (t * 70 + k * 60 + j * 120) % 360;
      cx.strokeStyle = hslc(hue, 55, 0.12 * e); cx.lineWidth = 16; cx.beginPath(); cx.moveTo(sx, sy); cx.lineTo(sx + Math.cos(ang) * L, sy + Math.sin(ang) * L); cx.stroke();
      cx.strokeStyle = hslc(hue, 75, 0.85 * e); cx.lineWidth = 2.4; cx.stroke();
    }
    light(W / 2, H * 0.505, W * 0.5, '255,255,255', 0.05 * e);
  },
  meteors(t, dt, e, s) {      // fiery meteors race across the screen with long tails
    nextMet -= dt; if (nextMet < 0) { nextMet = rnd(0.07, 0.2); const x = rnd(-0.1, 1.1) * W, sp = rnd(0.9, 1.7) * H, a = rnd(0.9, 1.25); meteors.push({ x, y: -H * 0.05, vx: Math.cos(a) * sp * (Math.random() < 0.5 ? -1 : 1), vy: Math.sin(a) * sp, len: rnd(0.12, 0.28), r: rnd(3, 7), hue: rnd(10, 50) }); }
    for (let i = meteors.length - 1; i >= 0; i--) {
      const m = meteors[i]; m.x += m.vx * dt; m.y += m.vy * dt; if (m.y > H * 1.1 || m.x < -W * 0.2 || m.x > W * 1.2) { meteors.splice(i, 1); continue; }
      const k = m.len, tx = m.x - m.vx * k, ty = m.y - m.vy * k, g = cx.createLinearGradient(m.x, m.y, tx, ty); g.addColorStop(0, hslc(m.hue + 20, 90, 0.95 * e)); g.addColorStop(0.3, hslc(m.hue, 60, 0.6 * e)); g.addColorStop(1, hslc(m.hue - 10, 40, 0));
      cx.strokeStyle = g; cx.lineWidth = m.r * 2; cx.lineCap = 'round'; cx.beginPath(); cx.moveTo(m.x, m.y); cx.lineTo(tx, ty); cx.stroke(); light(m.x, m.y, m.r * 6, '255,220,150', 0.8 * e);
    }
  },
  tunnel(t, dt, e, s) {      // rings of light rush towards you: a tunnel of time, faster with the wheel
    const cxp = W / 2, cyp = H * 0.505, K = 16, sp = 0.28 + 0.7 * s; tunnelPh = (tunnelPh + dt * sp) % 1;
    for (let k = 0; k < K; k++) {
      const u = (k / K + tunnelPh) % 1, r = Math.pow(u, 2.3) * Math.hypot(W, H) * 0.75 + 4, sides = 6, rot = t * 0.4 + k * 0.05, hue = (k * 24 + t * 90) % 360;
      cx.strokeStyle = hslc(hue, 60, Math.min(1, u * 1.6) * 0.8 * e); cx.lineWidth = 1 + u * u * 16; cx.beginPath();
      for (let i = 0; i <= sides; i++) { const a = rot + i / sides * TAU; i ? cx.lineTo(cxp + Math.cos(a) * r, cyp + Math.sin(a) * r) : cx.moveTo(cxp + Math.cos(a) * r, cyp + Math.sin(a) * r); } cx.stroke();
    }
    light(cxp, cyp, W * 0.5, '200,160,255', 0.12 * e);
  },
  disco(t, dt, e, s) {      // spotlights swing from above and a mirror ball scatters glitter
    const cols = [330, 190, 60, 120, 270, 10];
    for (let i = 0; i < 6; i++) {
      const sx = (i + 0.5) / 6 * W, ang = Math.PI / 2 + Math.sin(t * (0.9 + i * 0.17) + i * 1.9) * 0.75, L = H * 1.1, wd = 0.07;
      const g = cx.createLinearGradient(sx, 0, sx + Math.cos(ang) * L, Math.sin(ang) * L); g.addColorStop(0, hslc(cols[i] + t * 30, 70, 0.5 * e)); g.addColorStop(1, hslc(cols[i] + t * 30, 60, 0));
      cx.fillStyle = g; cx.beginPath(); cx.moveTo(sx, 0); cx.lineTo(sx + Math.cos(ang - wd) * L, Math.sin(ang - wd) * L); cx.lineTo(sx + Math.cos(ang + wd) * L, Math.sin(ang + wd) * L); cx.closePath(); cx.fill();
    }
    if (!glit) glit = Array.from({ length: 110 }, () => ({ x: rnd(0, W), y: rnd(0, H), p: rnd(0, TAU), f: rnd(2, 8), h: rnd(0, 360) }));
    for (const q of glit) { const a = Math.pow(Math.max(0, Math.sin(t * q.f + q.p)), 6) * e; if (a > 0.05) { light(q.x, q.y, 11, `255,255,255`, a); light(q.x, q.y, 20, hsl2rgb(q.h + t * 60), a * 0.6); } }
  },
  plasma(t, dt, e, s) {      // electric arcs jump from the edges towards the wheel
    nextArc -= dt; if (nextArc < 0) { nextArc = rnd(0.05, 0.14); for (let n = 0; n < 2; n++) { const side = Math.floor(rnd(0, 4)), x0 = side < 2 ? rnd(0, W) : (side === 2 ? 0 : W), y0 = side < 2 ? (side === 0 ? 0 : H) : rnd(0, H), tx = W / 2 + rnd(-0.1, 0.1) * W, ty = H * 0.505 + rnd(-0.1, 0.1) * W, pts = [[x0, y0]]; const N = 14; for (let i = 1; i < N; i++) { const u = i / N, jx = rnd(-1, 1) * W * 0.05 * (1 - u * 0.4), jy = rnd(-1, 1) * W * 0.05 * (1 - u * 0.4); pts.push([x0 + (tx - x0) * u * 0.62 + jx, y0 + (ty - y0) * u * 0.62 + jy]); } arcs.push({ pts, t0: t, hue: rnd(190, 290) }); } }
    for (let i = arcs.length - 1; i >= 0; i--) {
      const a = arcs[i], u = (t - a.t0) / 0.3; if (u > 1) { arcs.splice(i, 1); continue; }
      for (const [lw, al, l] of [[9, 0.18, 55], [3.5, 0.55, 65], [1.4, 1, 92]]) { cx.strokeStyle = hslc(a.hue, l, al * (1 - u) * e); cx.lineWidth = lw; cx.lineJoin = 'round'; cx.beginPath(); a.pts.forEach((p, k) => k ? cx.lineTo(p[0], p[1]) : cx.moveTo(p[0], p[1])); cx.stroke(); }
    }
  }
});
let tunnelPh = 0;
function hsl2rgb(h) { const f = n => { const k = (n + h / 30) % 12; return Math.round(255 * (0.5 - 0.5 * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); }; return `${f(0)},${f(8)},${f(4)}`; }

// strength of an effect over time: the show package times its three effects, every other effect simply runs
function strength(name, t) {
  if (!pkg || !['rays', 'warp', 'lights'].includes(name)) return sm(t / 0.6);
  const D = spinDur + 1.5, done = stoppedAt >= 0 ? t - stoppedAt : -1;
  if (name === 'warp') return sm((t - 0.2) / 1.0) * (done >= 0 ? clamp(1 - done / 1.2) : 1);      // the stars race at the start and die away with the wheel
  if (name === 'rays') return sm((t - 1.0) / 1.5) * (done >= 0 && done < 0.5 ? 1 + 1.8 * (1 - done / 0.5) : 1);      // the rays come in with the wheel and flare up when it stops
  if (name === 'lights') return sm((t - 0.1) / 0.9) * (0.4 + 0.6 * sm(t / D * 2.2)) * 1;      // the bulbs come on one after another
  return 1;
}
function frame(now) {
  if (!on) return; raf = requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000); last = now; const t = (now - T0) / 1000;
  size(); cx.clearRect(0, 0, W, H); cx.globalCompositeOperation = 'lighter';
  if (stoppedAt < 0) spinK = Math.max(0.15, spinK - dt * 0.12);      // (a peg sets the speed, between pegs it dies down a little)
  const s = stoppedAt >= 0 ? 0 : spinK;
  for (const n of active) FX[n](t, dt, strength(n, t), stoppedAt >= 0 ? 0.12 : s);
  cx.globalCompositeOperation = 'source-over';
}
export const blackfx = {
  start(list, o = {}) {
    if (!cv) { cv = document.getElementById('bfx'); if (!cv) return; cx = cv.getContext('2d'); }
    active = new Set(); pkg = false; for (const n of list || []) { if (n === 'pkg') { pkg = true; ['rays', 'warp', 'lights'].filter(k => !(o.removed || []).includes('bf_' + k)).forEach(k => active.add(k)); } else if (FX[n]) active.add(n); }
    if (!active.size) return;
    names = o.names || []; spinDur = o.spin || 5; stoppedAt = -1; pegs = []; rings = []; stars = []; embers = []; floaters = []; bolts = []; flashA = 0; spinK = 0.5; rayAng = 0; chase = 0; nextBolt = 1.2;
    meteors = []; arcs = []; glit = null; tunnelPh = 0; size(); cv.style.transitionDuration = '0.9s'; cv.style.opacity = '1'; on = true; T0 = last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
  },
  tick(sp) { if (!on) return; spinK = clamp(((+sp || 1) - 0.5) / 1.1) * 0.85 + 0.15; const t = (performance.now() - T0) / 1000; pegs.push(t); if (pegs.length > 4) pegs.shift(); if (active.has('rings')) rings.push({ t0: t }); },
  stop() { if (on) stoppedAt = (performance.now() - T0) / 1000; },
  end(sec = 1.2) { if (!cv || !on) return; cv.style.transitionDuration = sec + 's'; cv.style.opacity = '0'; const my = T0; setTimeout(() => { if (T0 === my) { on = false; cancelAnimationFrame(raf); cx.clearRect(0, 0, W, H); } }, sec * 1000 + 100); },
  off() { on = false; cancelAnimationFrame(raf); if (cv) { cv.style.opacity = '0'; cx.clearRect(0, 0, W, H); } }
};
