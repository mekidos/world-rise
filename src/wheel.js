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
  .wh-alarm { position:absolute; inset:0; z-index:6; pointer-events:none; background:radial-gradient(ellipse at center, #0000 35%, #ff000055 100%), #0007; animation:whDark .5s ease-in-out infinite alternate; }
  .wh-alarm b { position:absolute; left:-5%; right:-5%; top:44%; padding:1.2vw 0; text-align:center; font:900 8.6vw "Segoe UI",sans-serif; letter-spacing:.06em; color:#fff; background:repeating-linear-gradient(-45deg,#c8001e 0 4vw,#7a0010 4vw 8vw); border-top:0.9vw solid #ffd84a; border-bottom:0.9vw solid #ffd84a; text-shadow:0 0.5vw 0 #3a0008; animation:whShake .09s linear infinite, whBlink .5s steps(2) infinite; }
  .wh-alarm i { position:absolute; left:0; right:0; font:900 3vw "Segoe UI",sans-serif; font-style:normal; text-align:center; color:#ffd84a; letter-spacing:.3em; top:56.5%; text-shadow:0 0.3vw 0.6vw #000; }
  @keyframes whDark { from { opacity:.55; } to { opacity:1; } }
  @keyframes whShake { 0% { transform:translate(0.4vw,0.2vw); } 25% { transform:translate(-0.5vw,0.3vw); } 50% { transform:translate(0.3vw,-0.4vw); } 75% { transform:translate(-0.3vw,-0.2vw); } 100% { transform:translate(0.4vw,0.2vw); } }
  @keyframes whBlink { from { filter:brightness(1); } to { filter:brightness(1.7); } }
  .wh-portal { position:absolute; left:50%; top:50.5%; width:104vw; height:104vw; margin:-52vw 0 0 -52vw; z-index:4; pointer-events:none; border-radius:50%;
    background:conic-gradient(from 0deg,#7b2cbf,#00c2ff,#ff5ad0,#ffd84a,#7b2cbf); -webkit-mask:radial-gradient(circle closest-side,#0000 50%,#000 64%,#0000 97%); mask:radial-gradient(circle closest-side,#0000 50%,#000 64%,#0000 97%); filter:blur(0.4vw) drop-shadow(0 0 3vw #b04dff); }
  .wh-beam { position:absolute; top:-6%; width:34vw; height:112%; z-index:3; pointer-events:none; transform-origin:50% 0; clip-path:polygon(46% 0, 54% 0, 100% 100%, 0 100%); background:linear-gradient(#fff8c8cc,#fff8c800 85%); mix-blend-mode:screen; }
  .wh-conf { position:absolute; top:-4vw; width:2vw; height:3.2vw; z-index:7; pointer-events:none; animation:whConf linear forwards; }
  @keyframes whConf { to { transform:translate(var(--dx),115vh) rotate(var(--rot)); } }
  .wh-intro { position:absolute; left:0; right:0; top:50.5%; z-index:7; pointer-events:none; text-align:center; transform:translateY(-50%); }
  .wh-intro span { display:block; font-size:34vw; line-height:1; filter:drop-shadow(0 1.4vw 2.4vw #000c); animation:whIntro .55s cubic-bezier(.2,1.4,.4,1) both, whRoar .22s linear .5s infinite alternate; }
  .wh-intro b { display:block; margin-top:1vw; font:900 11vw "Segoe UI",sans-serif; letter-spacing:.06em; color:#fff; -webkit-text-stroke:0.5vw #1a0a00; paint-order:stroke fill; text-shadow:0 1vw 0 #000a; animation:whIntro .55s .1s cubic-bezier(.2,1.4,.4,1) both; }
  @keyframes whIntro { from { transform:scale(0.15); opacity:0; } to { transform:scale(1); opacity:1; } }
  @keyframes whRoar { from { transform:scale(1) rotate(-1.5deg); } to { transform:scale(1.07) rotate(1.5deg); } }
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

const easeOutCubic = u => 1 - Math.pow(1 - u, 3);
const easeOutBounce = u => { const n = 7.5625, d = 2.75; if (u < 1 / d) return n * u * u; if (u < 2 / d) return n * (u -= 1.5 / d) * u + 0.75; if (u < 2.5 / d) return n * (u -= 2.25 / d) * u + 0.9375; return n * (u -= 2.625 / d) * u + 0.984375; };

/** how a wheel can appear (settings: "Aussehen > Glücksrad-Auftritt") */
export const WHEEL_FX = ['alarm', 'drop', 'roll', 'portal', 'spot', 'avatars', 'intro'];

export function createWheel(hud) {
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  let busy = false, root = null, extra = [];
  const killExtra = () => { for (const e of extra) e.remove(); extra = []; };
  const add = e => { hud.appendChild(e); extra.push(e); return e; };
  /** kinds: the monsters on the wheel; win: the index of the one it stops at.
   *  cb: { onTick(speed), onStop(kind), onGone(kind), onCue(name) }
   *  fx: { alarm, entrance: 'pop'|'drop'|'roll'|'portal', spot, avatars: [{name, avatar}], intro } */
  function spin(kinds, win, cb = {}, fx = {}) {
    if (busy) return false; busy = true;
    const N = kinds.length, D = TAU / N, turns = 7, off = (Math.random() - 0.5) * 0.5 * D;
    const total = TAU * turns - (win * D + D / 2) + off, dir = Math.random() < 0.5 ? -1 : 1;
    const ent = ['drop', 'roll', 'portal'].includes(fx.entrance) ? fx.entrance : 'pop';
    root = document.createElement('div'); root.className = 'wheel'; root.style.visibility = 'hidden';
    const wc = drawWheel(kinds), ov = document.createElement('canvas'); ov.width = ov.height = 1000; const og = ov.getContext('2d');
    const ptr = document.createElement('canvas'); ptr.className = 'wptr'; ptr.width = 200; ptr.height = 260; ptr.getContext('2d').drawImage(drawPointer(), 0, 0);
    root.append(wc, ov, ptr); hud.appendChild(root);
    // viewer pictures on the rim (drawn on the turning part, so they travel with the wheel)
    if (fx.avatars && fx.avatars.length) {
      const wg = wc.getContext('2d'), list = fx.avatars.slice(0, 14), M = list.length;
      list.forEach((p, i) => {
        const a = -Math.PI / 2 + (i + 0.5) / M * TAU, x = 500 + Math.cos(a) * 472, y = 500 + Math.sin(a) * 472, R = 33;
        const ring = () => { wg.lineWidth = 7; wg.strokeStyle = '#fff3a8'; wg.beginPath(); wg.arc(x, y, R, 0, TAU); wg.stroke(); wg.lineWidth = 3; wg.strokeStyle = '#7a4d00'; wg.beginPath(); wg.arc(x, y, R + 4, 0, TAU); wg.stroke(); };
        wg.save(); wg.fillStyle = `hsl(${(i * 47) % 360} 55% 42%)`; wg.beginPath(); wg.arc(x, y, R, 0, TAU); wg.fill(); wg.fillStyle = '#fff'; wg.font = '900 36px "Segoe UI"'; wg.textAlign = 'center'; wg.textBaseline = 'middle';
        if (p.emoji) { wg.font = '40px "Segoe UI Emoji"'; wg.fillText(p.emoji, x, y + 4); } else wg.fillText(String(p.name || '?').slice(0, 1).toUpperCase(), x, y + 2); wg.restore(); ring();
        if (p.avatar) { const im = new Image(); im.onload = () => { wg.save(); wg.beginPath(); wg.arc(x, y, R, 0, TAU); wg.clip(); wg.drawImage(im, x - R, y - R, R * 2, R * 2); wg.restore(); ring(); }; im.src = p.avatar; }
      });
    }
    // spotlights and confetti
    let beams = [];
    if (fx.spot) for (let i = 0; i < 3; i++) { const b = document.createElement('div'); b.className = 'wh-beam'; b.style.left = (8 + i * 30) + '%'; add(b); beams.push(b); }
    let alarmEl = null;
    if (fx.alarm) { alarmEl = add(document.createElement('div')); alarmEl.className = 'wh-alarm'; alarmEl.innerHTML = '<b>WHEEL OF DOOM</b><i>THE CHAT HAS SPOKEN</i>'; }
    let portalEl = null;
    if (ent === 'portal') { portalEl = add(document.createElement('div')); portalEl.className = 'wh-portal'; portalEl.style.opacity = 0; }
    const T_PRE = fx.alarm ? 2.1 : 0, T_IN = { pop: 0.7, drop: 1.05, roll: 1.4, portal: 1.3 }[ent], T_SPIN = 5.0, T_HOLD = fx.intro ? 2.6 : 1.1, T_OUT = 1.4;
    let t0 = performance.now(), last = t0, theta = 0, ticks = 0, flick = 0, stopped = false, rolled = 0, inDir = Math.random() < 0.5 ? -1 : 1, impacted = false, cued = false, pcued = false, intro = null, confetti = false;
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
    function party() {
      for (let i = 0; i < 70; i++) {
        const c = document.createElement('div'); c.className = 'wh-conf'; const side = i % 2 ? 1 : 0;
        c.style.left = (side ? 100 - Math.random() * 14 : Math.random() * 14) + '%'; c.style.background = `hsl(${Math.floor(Math.random() * 360)} 90% 58%)`;
        c.style.setProperty('--dx', ((side ? -1 : 1) * (10 + Math.random() * 40)) + 'vw'); c.style.setProperty('--rot', (Math.random() * 1080 - 540) + 'deg');
        c.style.animationDuration = (2.2 + Math.random() * 2.2) + 's'; c.style.animationDelay = (Math.random() * 0.5) + 's'; add(c);
        setTimeout(() => c.remove(), 5200);
      }
    }
    function frame() {
      if (!root) return;
      const now = performance.now(), t = (now - t0) / 1000, dt = Math.min(0.05, (now - last) / 1000); last = now;
      const W = hud.clientWidth * 0.64, r = W / 2;
      if (alarmEl && t >= T_PRE) { alarmEl.remove(); alarmEl = null; }
      if (fx.alarm && !cued) { cued = true; cb.onCue && cb.onCue('alarm'); }
      let scale = 1, tx = 0, ty = 0, mode = 'spin', spinRot = 0;
      const ti = t - T_PRE;
      if (ti < 0) { root.style.visibility = 'hidden'; if (fx.spot) beams.forEach((b, i) => { b.style.opacity = 0; }); requestAnimationFrame(frame); return; }
      root.style.visibility = '';
      const u = Math.min(1, ti / T_IN);
      if (ent === 'pop') scale = Math.max(0.001, easeOutBack(u));
      else if (ent === 'drop') { ty = -(hud.clientHeight * 0.95) * (1 - easeOutBounce(u)); if (!impacted && u >= 0.364) { impacted = true; cb.onCue && cb.onCue('impact'); } }
      else if (ent === 'roll') { const rem = (hud.clientWidth * 0.5 + W * 0.6) * (1 - easeOutCubic(u)) * inDir; tx = rem; spinRot = rem / r; }
      else { scale = Math.max(0.001, easeOutBack(u)); spinRot = (1 - u) * (1 - u) * 9; if (portalEl) { portalEl.style.opacity = u < 0.8 ? Math.min(1, u * 3) : Math.max(0, (1 - u) * 5); portalEl.style.transform = `rotate(${ti * 3.2}rad) scale(${0.3 + u * 0.9})`; } if (!pcued) { pcued = true; cb.onCue && cb.onCue('portal'); } }
      if (ent !== 'portal' && portalEl) portalEl.remove();
      if (ent === 'portal' && portalEl && u >= 1) { portalEl.remove(); portalEl = null; }
      const ts = ti - T_IN;
      if (ts >= 0 && ts < T_SPIN) theta = total * easeOutQuart(ts / T_SPIN);
      else if (ts >= T_SPIN) theta = total;
      if (ts >= T_SPIN) { mode = 'win'; if (!stopped) { stopped = true; cb.onStop && cb.onStop(kinds[win]); party(); cb.onCue && cb.onCue('fanfare'); if (fx.intro) { cb.onCue && cb.onCue('intro'); } } }
      if (fx.spot) beams.forEach((b, i) => { b.style.opacity = ts < -0.3 ? Math.min(1, (ti + 0) * 2) * 0.9 : 0.9; b.style.transform = `rotate(${Math.sin(t * 1.3 + i * 2.1) * 16}deg)`; });
      if (fx.intro && ts >= T_SPIN + 0.35 && !intro) {
        intro = add(document.createElement('div')); intro.className = 'wh-intro'; const [em, nm] = WHEEL_ITEMS[kinds[win]]; intro.innerHTML = '<span></span><b></b>'; intro.firstChild.textContent = em; intro.lastChild.textContent = nm;
        root.style.opacity = 0.35;
      }
      const tr = ts - T_SPIN - T_HOLD;
      if (tr > 0) {      // it rolls out of the picture: the wheel turns with the distance it covers
        const uo = Math.min(1, tr / T_OUT), dist = Math.pow(uo, 2.2) * (hud.clientWidth * 0.5 + W * 0.6); tx = dir * dist; spinRot = dist / r * dir; ty = 0; scale = 1;
        if (intro) { intro.style.opacity = Math.max(0, 1 - uo * 3); }
        if (uo >= 1) { root.remove(); root = null; killExtra(); busy = false; cb.onGone && cb.onGone(kinds[win]); return; }
      }
      rolled = spinRot;
      const pegs = Math.floor(theta / D); if (pegs !== ticks && ts >= 0) { ticks = pegs; flick = 1; const sp = Math.max(0.5, 1.6 - ts / T_SPIN * 1.2); cb.onTick && cb.onTick(sp); }
      flick = Math.max(0, flick - dt * 7);
      root.style.transform = `translate(${tx}px,${ty}px) scale(${scale})`;
      wc.style.transform = `rotate(${theta + rolled}rad)`; ptr.style.transform = `rotate(${-flick * 0.5}rad)`;
      ptr.style.display = tr > 0 ? 'none' : '';
      bulbs(ti, tr > 0 ? 'off' : mode);
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    return true;
  }
  return { spin, isBusy: () => busy, clear() { if (root) root.remove(); root = null; killExtra(); busy = false; } };
}
