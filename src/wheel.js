// The wheel of fortune: it decides which monster destroys the globe. It rolls in, spins for about five seconds, stops at a monster,
// glows, and rolls out of the picture to the left or right like a real wheel. Then the game lets that monster appear.
const TAU = Math.PI * 2;
// kind -> [emoji, name on the wedge, colour]
export const WHEEL_ITEMS = {
  kraken: ['\u{1F419}', 'KRAKEN', '#7b2cbf'], golem: ['\u{1F5FF}', 'GOLEM', '#8a6d3b'], worm: ['\u{1FAB1}', 'WORM', '#c46a2c'], maw: ['\u{1F444}', 'MAW', '#c4102e'],
  frost: ['\u{1F9CA}', 'FROST', '#2a9df4'], meteor: ['☄️', 'METEOR', '#ff5a1f'], station: ['\u{1F6F8}', 'STATION', '#5a6b8c'], hero: ['\u{1F9B8}', 'HERO', '#16a05d']
};
const CSS = `
  .wheel { position:absolute; left:50%; top:50.5%; width:64vw; height:64vw; margin:-32vw 0 0 -32vw; z-index:5; pointer-events:none; will-change:transform; filter:drop-shadow(0 1.4vw 2.4vw #000c); }
  .wheel canvas { position:absolute; inset:0; width:100%; height:100%; }
  .wheel .wptr { position:absolute; left:50%; top:-6.4vw; width:10vw; height:13vw; margin-left:-5vw; transform-origin:50% 22%; filter:drop-shadow(0 0.5vw 0.6vw #000a); }
`;
const gold = (g, x0, y0, x1, y1) => { const gr = g.createLinearGradient(x0, y0, x1, y1); [[0, '#fff3a8'], [0.3, '#ffd84a'], [0.55, '#b77400'], [0.8, '#ffe48a'], [1, '#c98a00']].forEach(([o, c]) => gr.addColorStop(o, c)); return gr; };
const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = v => Math.max(0, Math.min(255, Math.round(v * k))); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };

function drawWheel(kinds) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 1000; const g = cv.getContext('2d'), C = 500, N = kinds.length, D = TAU / N;
  // outer rim: polished gold with an engraved band
  g.fillStyle = gold(g, 0, 0, 1000, 1000); g.beginPath(); g.arc(C, C, 496, 0, TAU); g.fill();
  g.strokeStyle = '#7a4d00'; g.lineWidth = 5; g.beginPath(); g.arc(C, C, 494, 0, TAU); g.stroke();
  g.fillStyle = '#3a2200'; g.beginPath(); g.arc(C, C, 452, 0, TAU); g.fill();
  g.strokeStyle = gold(g, 1000, 0, 0, 1000); g.lineWidth = 8; g.beginPath(); g.arc(C, C, 448, 0, TAU); g.stroke();
  // the wedges
  kinds.forEach((k, i) => {
    const [emoji, name, col] = WHEEL_ITEMS[k], a0 = -Math.PI / 2 + i * D, a1 = a0 + D, mid = a0 + D / 2;
    const base = i % 2 ? shade(col, 0.78) : col, gr = g.createRadialGradient(C, C, 110, C, C, 440); gr.addColorStop(0, shade(col, 0.45)); gr.addColorStop(0.6, base); gr.addColorStop(1, shade(col, 1.25));
    g.fillStyle = gr; g.beginPath(); g.moveTo(C, C); g.arc(C, C, 442, a0, a1); g.closePath(); g.fill();
    g.save(); g.beginPath(); g.moveTo(C, C); g.arc(C, C, 442, a0, a1); g.closePath(); g.clip();       // fine light streaks, like brushed metal
    g.strokeStyle = 'rgba(255,255,255,0.10)'; g.lineWidth = 2; for (let r = 130; r < 440; r += 14) { g.beginPath(); g.arc(C, C, r, a0, a1); g.stroke(); }
    g.restore();
    g.strokeStyle = gold(g, 0, 0, 1000, 1000); g.lineWidth = 7; g.beginPath(); g.moveTo(C + Math.cos(a0) * 110, C + Math.sin(a0) * 110); g.lineTo(C + Math.cos(a0) * 442, C + Math.sin(a0) * 442); g.stroke();
    g.save(); g.translate(C + Math.cos(mid) * 330, C + Math.sin(mid) * 330); g.rotate(mid + Math.PI / 2);
    g.shadowColor = '#000a'; g.shadowBlur = 22; g.shadowOffsetY = 8; g.font = '150px "Segoe UI Emoji"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(emoji, 0, 6); g.restore();
    g.save(); g.translate(C + Math.cos(mid) * 205, C + Math.sin(mid) * 205); g.rotate(mid + Math.PI / 2); g.font = '900 36px "Segoe UI"'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineJoin = 'round'; g.lineWidth = 8; g.strokeStyle = '#1a0a00'; g.strokeText(name, 0, 0); g.fillStyle = '#fff6d0'; g.fillText(name, 0, 0); g.restore();
  });
  // the studs between the wedges
  for (let i = 0; i < N; i++) {
    const a = -Math.PI / 2 + i * D, x = C + Math.cos(a) * 447, y = C + Math.sin(a) * 447, gr = g.createRadialGradient(x - 4, y - 4, 1, x, y, 17);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.5, '#ffd84a'); gr.addColorStop(1, '#8a5a00'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, 17, 0, TAU); g.fill();
  }
  // gloss over the wedges
  const gl = g.createRadialGradient(330, 300, 20, 400, 400, 520); gl.addColorStop(0, 'rgba(255,255,255,0.26)'); gl.addColorStop(0.5, 'rgba(255,255,255,0.04)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gl; g.beginPath(); g.arc(C, C, 440, 0, TAU); g.fill();
  // the hub
  g.fillStyle = '#2a1600'; g.beginPath(); g.arc(C, C, 122, 0, TAU); g.fill();
  g.fillStyle = gold(g, 400, 400, 600, 600); g.beginPath(); g.arc(C, C, 112, 0, TAU); g.fill();
  const hg = g.createRadialGradient(C - 20, C - 24, 6, C, C, 84); hg.addColorStop(0, '#fff7d0'); hg.addColorStop(0.5, '#d89400'); hg.addColorStop(1, '#6b3d00'); g.fillStyle = hg; g.beginPath(); g.arc(C, C, 84, 0, TAU); g.fill();
  g.fillStyle = '#7a0f1c'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 26 : 58; g.lineTo(C + Math.cos(a) * r, C + Math.sin(a) * r); } g.closePath(); g.fill();
  g.strokeStyle = '#ffe48a'; g.lineWidth = 4; g.stroke();
  return cv;
}
function drawPointer() {
  const cv = document.createElement('canvas'); cv.width = 200; cv.height = 260; const g = cv.getContext('2d');
  g.lineJoin = 'round'; g.beginPath(); g.moveTo(100, 252); g.lineTo(18, 70); g.quadraticCurveTo(100, -8, 182, 70); g.closePath();
  const gr = g.createLinearGradient(0, 0, 200, 260); gr.addColorStop(0, '#ff6a6a'); gr.addColorStop(0.5, '#c8001e'); gr.addColorStop(1, '#6b0010'); g.fillStyle = gr; g.fill();
  g.lineWidth = 10; g.strokeStyle = gold(g, 0, 0, 200, 260); g.stroke();
  const jg = g.createRadialGradient(90, 62, 4, 100, 70, 34); jg.addColorStop(0, '#ffffff'); jg.addColorStop(0.4, '#9be7ff'); jg.addColorStop(1, '#1b5fa8'); g.fillStyle = jg; g.beginPath(); g.arc(100, 72, 32, 0, TAU); g.fill();
  g.strokeStyle = gold(g, 0, 0, 200, 260); g.lineWidth = 6; g.stroke();
  return cv;
}
const easeOutQuart = u => 1 - Math.pow(1 - u, 4), easeOutBack = u => { const c = 1.70158; u -= 1; return 1 + (c + 1) * u * u * u + c * u * u; };

export function createWheel(hud) {
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  let busy = false, root = null;
  /** kinds: the monsters on the wheel; win: the index of the one it stops at. cb: { onTick(speed), onStop(kind), onGone(kind) } */
  function spin(kinds, win, cb = {}) {
    if (busy) return false; busy = true;
    const N = kinds.length, D = TAU / N, turns = 7, off = (Math.random() - 0.5) * 0.5 * D;
    const total = TAU * turns - (win * D + D / 2) + off, dir = Math.random() < 0.5 ? -1 : 1;
    root = document.createElement('div'); root.className = 'wheel';
    const wc = drawWheel(kinds), ov = document.createElement('canvas'); ov.width = ov.height = 1000; const og = ov.getContext('2d');
    const ptr = document.createElement('canvas'); ptr.className = 'wptr'; ptr.width = 200; ptr.height = 260; ptr.getContext('2d').drawImage(drawPointer(), 0, 0);
    root.append(wc, ov, ptr); hud.appendChild(root);
    const T_IN = 0.7, T_SPIN = 5.0, T_HOLD = 1.1, T_OUT = 1.4;
    let t0 = performance.now(), last = t0, theta = 0, ticks = 0, flick = 0, stopped = false, rolled = 0;
    const bulbs = (t, mode) => {
      og.clearRect(0, 0, 1000, 1000);
      for (let i = 0; i < 28; i++) {
        const a = i / 28 * TAU, x = 500 + Math.cos(a) * 474, y = 500 + Math.sin(a) * 474;
        const on = mode === 'spin' ? (i + Math.floor(t * 12)) % 3 === 0 : mode === 'win' ? Math.floor(t * 7) % 2 === 0 : (i % 2) === 0;
        const gr = og.createRadialGradient(x - 3, y - 3, 1, x, y, 15); gr.addColorStop(0, on ? '#ffffff' : '#9a7a2a'); gr.addColorStop(0.5, on ? '#fff09a' : '#6b4f10'); gr.addColorStop(1, on ? '#ffb300' : '#3a2a00');
        if (on) { og.shadowColor = '#ffd84a'; og.shadowBlur = 24; } else og.shadowBlur = 0;
        og.fillStyle = gr; og.beginPath(); og.arc(x, y, 15, 0, TAU); og.fill();
      }
      og.shadowBlur = 0;
      if (mode === 'win') {      // the chosen wedge glows
        const a0 = -Math.PI / 2 - D / 2 + off, a1 = a0 + D, p = 0.5 + 0.5 * Math.sin(t * 9);
        og.save(); og.beginPath(); og.moveTo(500, 500); og.arc(500, 500, 442, a0, a1); og.closePath(); og.fillStyle = `rgba(255,255,255,${0.18 + 0.22 * p})`; og.fill();
        og.strokeStyle = `rgba(255,240,160,${0.7 + 0.3 * p})`; og.lineWidth = 12; og.shadowColor = '#fff3a8'; og.shadowBlur = 36; og.stroke(); og.restore();
      }
    };
    function frame() {
      if (!root) return;
      const now = performance.now(), t = (now - t0) / 1000, dt = Math.min(0.05, (now - last) / 1000); last = now;
      const W = hud.clientWidth * 0.64, r = W / 2;
      let scale = 1, tx = 0, mode = 'spin';
      if (t < T_IN) scale = Math.max(0.001, easeOutBack(t / T_IN));
      const ts = t - T_IN;
      if (ts >= 0 && ts < T_SPIN) theta = total * easeOutQuart(ts / T_SPIN);
      else if (ts >= T_SPIN) theta = total;
      if (ts >= T_SPIN) { mode = 'win'; if (!stopped) { stopped = true; cb.onStop && cb.onStop(kinds[win]); } }
      const tr = ts - T_SPIN - T_HOLD;
      if (tr > 0) {      // it rolls out of the picture: the wheel turns with the distance it covers
        const u = Math.min(1, tr / T_OUT), dist = Math.pow(u, 2.2) * (hud.clientWidth * 0.5 + W * 0.6); tx = dir * dist; rolled = dist / r * dir;
        if (u >= 1) { root.remove(); root = null; busy = false; cb.onGone && cb.onGone(kinds[win]); return; }
      }
      const pegs = Math.floor(theta / D); if (pegs !== ticks && ts >= 0) { ticks = pegs; flick = 1; const sp = Math.max(0.5, 1.6 - ts / T_SPIN * 1.2); cb.onTick && cb.onTick(sp); }
      flick = Math.max(0, flick - dt * 7);
      root.style.transform = `translateX(${tx}px) scale(${scale})`;
      wc.style.transform = `rotate(${theta + rolled}rad)`; ptr.style.transform = `rotate(${-flick * 0.5}rad)`;
      ptr.style.display = tr > 0 ? 'none' : '';
      bulbs(t, tr > 0 ? 'off' : mode);
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    return true;
  }
  return { spin, isBusy: () => busy, clear() { if (root) root.remove(); root = null; busy = false; } };
}
