// Effects on the black screen while the wheel of doom is there. One 2D canvas (between the black veil and the wheel); every effect draws itself with additive light.
// start(list, o)  list: names of the effects, 'pkg' = the show package (rays + hyperspace + running lights, timed)   o: { names: [viewer names], spin: seconds the wheel spins }
// tick(sp)        every peg of the wheel (sp 0.5..1.6 = how fast it is)      stop()   the wheel stands still      end(sec)   fades out (the black veil fades with it)
export const BF_LIST = [
  ['rays', 'Kreisende Lichtstrahlen'], ['warp', 'Hyperraum-Sterne'], ['spot', 'Scheinwerferkegel'], ['lights', 'Lauflichter am Bildrand'], ['rings', 'Schockwellenringe im Takt'],
  ['embers', 'Glutfunken'], ['storm', 'Wetterleuchten'], ['rim', 'Schimmernder Globus-Umriss'], ['names', 'Schwebende Zuschauernamen'], ['haze', 'Farbiger Atem']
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
    active = new Set(); pkg = false; for (const n of list || []) { if (n === 'pkg') { pkg = true; ['rays', 'warp', 'lights'].forEach(k => active.add(k)); } else if (FX[n]) active.add(n); }
    if (!active.size) return;
    names = o.names || []; spinDur = o.spin || 5; stoppedAt = -1; pegs = []; rings = []; stars = []; embers = []; floaters = []; bolts = []; flashA = 0; spinK = 0.5; rayAng = 0; chase = 0; nextBolt = 1.2;
    size(); cv.style.transitionDuration = '0.9s'; cv.style.opacity = '1'; on = true; T0 = last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
  },
  tick(sp) { if (!on) return; spinK = clamp(((+sp || 1) - 0.5) / 1.1) * 0.85 + 0.15; const t = (performance.now() - T0) / 1000; pegs.push(t); if (pegs.length > 4) pegs.shift(); if (active.has('rings')) rings.push({ t0: t }); },
  stop() { if (on) stoppedAt = (performance.now() - T0) / 1000; },
  end(sec = 1.2) { if (!cv || !on) return; cv.style.transitionDuration = sec + 's'; cv.style.opacity = '0'; const my = T0; setTimeout(() => { if (T0 === my) { on = false; cancelAnimationFrame(raf); cx.clearRect(0, 0, W, H); } }, sec * 1000 + 100); },
  off() { on = false; cancelAnimationFrame(raf); if (cv) { cv.style.opacity = '0'; cx.clearRect(0, 0, W, H); } }
};
