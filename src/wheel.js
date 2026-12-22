// The wheel of fortune: it decides which monster destroys the globe. It rolls in, spins for about five seconds, stops at a monster,
// glows, and rolls out of the picture to the left or right like a real wheel. Then the game lets that monster appear.
const TAU = Math.PI * 2;
// kind -> [emoji, name on the wedge, colour]
export const WHEEL_ITEMS = {
  kraken: ['\u{1F419}', 'KRAKEN', '#7b2cbf'], golem: ['\u{1F5FF}', 'GOLEM', '#8a6d3b'], worm: ['\u{1FAB1}', 'WORM', '#c46a2c'], maw: ['\u{1F444}', 'MAW', '#c4102e'],
  frost: ['\u{1F9CA}', 'FROST', '#2a9df4'], meteor: ['☄️', 'METEOR', '#ff5a1f'], station: ['\u{1F6F8}', 'DEATHSTAR', '#5a6b8c'], hero: ['\u{1F9B8}', 'HERO', '#16a05d'], cat: ['\u{1F431}', '\u2665 LUCKY CAT \u2665', '#e08a2e']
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
  .wh-ring { position:absolute; left:50%; top:50%; width:20vw; height:20vw; margin:-10vw 0 0 -10vw; border-radius:50%; border:1.2vw solid #ffd84a; z-index:7; pointer-events:none; opacity:0; animation:whRing 1.6s ease-out forwards; }
  @keyframes whRing { 0% { transform:scale(.3); opacity:.95; } 100% { transform:scale(5.2); opacity:0; } }
  .wh-star { position:absolute; top:-8vw; z-index:7; pointer-events:none; animation:whStar linear forwards; }
  @keyframes whStar { to { transform:translateY(115vh) rotate(300deg); } }
  .wh-spark { position:absolute; bottom:0; width:1vw; height:1vw; border-radius:50%; background:#ffb347; box-shadow:0 0 1.4vw #ff7a00; z-index:7; pointer-events:none; animation:whSpark 1.8s ease-out forwards; }
  @keyframes whSpark { 0% { transform:translate(0,0); opacity:1; } 100% { transform:translate(var(--dx),calc(var(--dy) * -1)); opacity:0; } }
  .wh-fxc { position:absolute; inset:0; width:100%; height:100%; z-index:7; pointer-events:none; }
  .wh-rainbow { position:absolute; left:50%; top:50.5%; width:150vw; height:150vw; margin:-75vw 0 0 -75vw; border-radius:50%; z-index:6; pointer-events:none; opacity:0; background:conic-gradient(#ff2a2a,#ff9a1a,#ffe81a,#32e03a,#1ad8ff,#3a4bff,#b43aff,#ff2a9a,#ff2a2a); -webkit-mask:radial-gradient(circle, transparent 0 36%, #000 40% 50%, transparent 54%); mask:radial-gradient(circle, transparent 0 36%, #000 40% 50%, transparent 54%); animation:whRainbow 3.4s ease-out forwards; mix-blend-mode:screen; }
  @keyframes whRainbow { 0% { opacity:0; transform:rotate(0) scale(.92); } 12% { opacity:1; } 100% { opacity:0; transform:rotate(260deg) scale(1.9); } }
  .wh-skull { position:absolute; bottom:-10vw; z-index:7; pointer-events:none; animation:whSkull 3.4s ease-out forwards; }
  @keyframes whSkull { 0% { transform:translateY(0) rotate(-12deg); opacity:0; } 15% { opacity:1; } 100% { transform:translateY(-95vh) rotate(18deg); opacity:0; } }
  .wh-conf { position:absolute; top:-4vw; width:2vw; height:3.2vw; z-index:7; pointer-events:none; animation:whConf linear forwards; }
  @keyframes whConf { to { transform:translate(var(--dx),115vh) rotate(var(--rot)); } }
  .wh-intro { padding:3vw 0 2vw; background:linear-gradient(90deg,#0000,#000b 14%,#000b 86%,#0000); position:absolute; left:0; right:0; top:50.5%; z-index:7; pointer-events:none; text-align:center; transform:translateY(-50%); }
  .wh-intro.zoom { inset:0; top:0; left:0; right:0; padding:0; background:none; transform:none; }
  .wh-intro.zoom .wz-i { position:absolute; left:50%; top:50.5%; width:40vw; height:40vw; margin:-20vw 0 0 -20vw; animation:whZoomIcon 1.25s cubic-bezier(.22,.8,.25,1.08) both; }
  .wh-intro.zoom .wz-i canvas { display:block; width:100%; height:100%; }
  .wh-intro.zoom .wz-n { position:absolute; left:0; right:0; top:calc(50.5% + 14vw); margin:0; animation:whZoomName .55s .65s ease-out both; text-align:center; text-shadow:0 0 3vw #000, 0 0 1.2vw #000a; }
  @keyframes whZoomIcon { 0% { transform:translateY(-21.1vw) scale(.2725); filter:drop-shadow(0 0 0 #ffe27a00); } 55% { transform:translateY(-9vw) scale(1.22); filter:drop-shadow(0 0 5vw #ffe27a); } 100% { transform:translateY(-7.5vw) scale(1); filter:drop-shadow(0 0 2vw #ffe27a88); } }
  @keyframes whZoomName { from { opacity:0; transform:translateY(3vw) scale(.6); } to { opacity:1; transform:none; } }
  .wh-intro span canvas { display:block; width:40vw; height:40vw; margin:0 auto; }
  .wh-intro span { display:block; font-size:34vw; line-height:1; filter:drop-shadow(0 1.4vw 2.4vw #000c); animation:whIntro .55s cubic-bezier(.2,1.4,.4,1) both, whRoar .22s linear .5s infinite alternate; }
  .wh-intro b { display:block; margin-top:1vw; font:900 11vw "Segoe UI",sans-serif; letter-spacing:.06em; color:#fff; -webkit-text-stroke:0.5vw #1a0a00; paint-order:stroke fill; text-shadow:0 1vw 0 #000a; animation:whIntro .55s .1s cubic-bezier(.2,1.4,.4,1) both; }
  @keyframes whIntro { from { transform:scale(0.15); opacity:0; } to { transform:scale(1); opacity:1; } }
  @keyframes whRoar { from { transform:scale(1) rotate(-1.5deg); } to { transform:scale(1.07) rotate(1.5deg); } }
  .wheel .wptr { position:absolute; left:50%; top:-6.4vw; width:10vw; height:13vw; margin-left:-5vw; transform-origin:50% 22%; filter:drop-shadow(0 0.5vw 0.6vw #000a); }
`;
const gold = (g, x0, y0, x1, y1) => { const gr = g.createLinearGradient(x0, y0, x1, y1); [[0, '#fff3a8'], [0.3, '#ffd84a'], [0.55, '#b77400'], [0.8, '#ffe48a'], [1, '#c98a00']].forEach(([o, c]) => gr.addColorStop(o, c)); return gr; };
const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = v => Math.max(0, Math.min(255, Math.round(v * k))); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };


/** drawn pictures of the monsters (they look like the real ones); the box is 100 x 100, the middle is (0,0) */
const customIcons = {};      // kind -> picture (canvas) the user put in instead of the drawn icon (settings: DOOM tab)
export function setWheelIcons(map) { for (const k of Object.keys(customIcons)) delete customIcons[k]; Object.assign(customIcons, map || {}); }
function drawIcon(kind, g, S, drawn) {
  const ci = drawn ? null : customIcons[kind];
  if (ci) { const k = Math.min(S / ci.width, S / ci.height); g.drawImage(ci, -ci.width * k / 2, -ci.height * k / 2, ci.width * k, ci.height * k); return; }
  g.save(); g.scale(S / 100, S / 100); g.lineJoin = g.lineCap = 'round';
  const ell = (x, y, rx, ry, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.fill(); };
  if (kind === 'kraken') {      // one big eye with tentacles
    g.strokeStyle = '#6a1fb0'; g.lineWidth = 9;
    for (let i = 0; i < 5; i++) { const x = -32 + i * 16; g.beginPath(); g.moveTo(x * 0.5, 18); g.quadraticCurveTo(x * 1.3, 36 + (i % 2) * 6, x + (i % 2 ? 9 : -9), 46); g.stroke(); }
    g.strokeStyle = '#b57cf0'; g.lineWidth = 2.5; for (let i = 0; i < 5; i++) { const x = -32 + i * 16; g.beginPath(); g.moveTo(x * 0.5, 18); g.quadraticCurveTo(x * 1.3, 36 + (i % 2) * 6, x + (i % 2 ? 9 : -9), 46); g.stroke(); }
    ell(0, -6, 34, 32, '#8a3fd8'); ell(0, -8, 28, 26, '#f6f6f0'); ell(0, -8, 15, 15, '#2fbf5a'); ell(0, -8, 6, 13, '#0a0a0a'); ell(-5, -14, 4, 4, '#fff');
    g.strokeStyle = '#d44'; g.lineWidth = 1.2; for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.3; g.beginPath(); g.moveTo(Math.cos(a) * 27, -8 + Math.sin(a) * 25); g.lineTo(Math.cos(a) * 18, -8 + Math.sin(a) * 17); g.stroke(); }
  } else if (kind === 'golem') {      // stone giant
    const st = (x, y, w, h, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, 4); g.fill(); g.strokeStyle = '#3a3226'; g.lineWidth = 2; g.stroke(); };
    st(-40, -2, 17, 26, '#7d6e55'); st(23, -2, 17, 26, '#7d6e55'); st(-24, -14, 48, 42, '#968665'); st(-15, -42, 30, 26, '#a39270'); st(-18, 28, 15, 18, '#7d6e55'); st(3, 28, 15, 18, '#7d6e55');
    g.fillStyle = '#ff9a1f'; g.shadowColor = '#ff7a00'; g.shadowBlur = 8; g.fillRect(-10, -33, 7, 6); g.fillRect(3, -33, 7, 6); g.shadowBlur = 0;
    g.strokeStyle = '#4a3f2e'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-8, -10); g.lineTo(-2, 2); g.lineTo(-10, 12); g.moveTo(10, -6); g.lineTo(6, 8); g.stroke();
    g.fillStyle = '#6a8a3a'; g.fillRect(-22, -14, 12, 3);
  } else if (kind === 'worm') {      // giant worm with a toothed mouth
    for (let i = 7; i >= 0; i--) { const x = 38 - i * 10, y = 24 - i * 6 + Math.sin(i * 1.3) * 7, r = 8 + (7 - i) * 1.3; ell(x, y, r, r, i % 2 ? '#c46a2c' : '#d98a43'); g.strokeStyle = '#7a3c10'; g.lineWidth = 1.4; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); }
    ell(-24, -22, 22, 21, '#c46a2c'); ell(-24, -22, 13, 12, '#2a0808');
    g.fillStyle = '#fff'; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; g.beginPath(); g.moveTo(-24 + Math.cos(a) * 13, -22 + Math.sin(a) * 12); g.lineTo(-24 + Math.cos(a + 0.2) * 7, -22 + Math.sin(a + 0.2) * 7); g.lineTo(-24 + Math.cos(a + 0.4) * 13, -22 + Math.sin(a + 0.4) * 12); g.fill(); }
    ell(-36, -38, 3.5, 3.5, '#111'); ell(-12, -38, 3.5, 3.5, '#111');
  } else if (kind === 'maw') {      // many eyes and a big red kiss-mouth
    ell(0, -4, 40, 34, '#5a0a30');
    for (const [x, y, r] of [[-24, -22, 6], [-8, -30, 7], [10, -29, 6], [26, -20, 6], [-34, -6, 5], [34, -6, 5]]) { ell(x, y, r, r, '#fff'); ell(x, y, r * 0.5, r * 0.5, '#111'); }
    g.fillStyle = '#c4102e'; g.beginPath(); g.moveTo(-26, 12); g.quadraticCurveTo(-14, -2, 0, 6); g.quadraticCurveTo(14, -2, 26, 12); g.quadraticCurveTo(14, 36, 0, 38); g.quadraticCurveTo(-14, 36, -26, 12); g.fill();
    g.strokeStyle = '#6a0014'; g.lineWidth = 2; g.beginPath(); g.moveTo(-24, 14); g.quadraticCurveTo(0, 22, 24, 14); g.stroke();
    ell(-8, 4, 6, 2.6, '#ff8a9a');
  } else if (kind === 'frost') {      // ice cube
    const L = (pts, c) => { g.fillStyle = c; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fill(); g.strokeStyle = '#ffffffcc'; g.lineWidth = 2; g.stroke(); };
    L([[0, -40], [36, -20], [0, 0], [-36, -20]], '#f4fcff'); L([[-36, -20], [0, 0], [0, 42], [-36, 22]], '#bfe7fb'); L([[36, -20], [0, 0], [0, 42], [36, 22]], '#8fd0f5');
    g.strokeStyle = '#ffffffaa'; g.lineWidth = 3; g.beginPath(); g.moveTo(-28, -8); g.lineTo(-28, 10); g.moveTo(-18, -14); g.lineTo(-10, -10); g.stroke();
    g.fillStyle = '#fff'; g.shadowColor = '#fff'; g.shadowBlur = 10; for (const [x, y] of [[-36, -34], [38, -30], [30, 36]]) { g.beginPath(); g.moveTo(x, y - 8); g.lineTo(x + 2, y - 2); g.lineTo(x + 8, y); g.lineTo(x + 2, y + 2); g.lineTo(x, y + 8); g.lineTo(x - 2, y + 2); g.lineTo(x - 8, y); g.lineTo(x - 2, y - 2); g.closePath(); g.fill(); } g.shadowBlur = 0;
  } else if (kind === 'meteor') {
    g.font = '90px "Segoe UI Emoji"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('\u2604\uFE0F', 0, 4);
  } else if (kind === 'station') {      // DeathStar
    const gr = g.createRadialGradient(-14, -14, 4, 0, 0, 44); gr.addColorStop(0, '#d8dce4'); gr.addColorStop(1, '#4a5160'); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 42, 0, TAU); g.fill();
    g.strokeStyle = '#2a2f3a'; g.lineWidth = 3; g.beginPath(); g.moveTo(-42, 2); g.lineTo(42, 2); g.stroke(); g.lineWidth = 1.4; for (const y of [-8, 12, 20]) { g.beginPath(); g.moveTo(-40 + Math.abs(y) * 0.2, y); g.lineTo(40 - Math.abs(y) * 0.2, y); g.stroke(); }
    ell(16, -16, 13, 13, '#8a909c'); ell(16, -16, 9, 9, '#3a4050'); ell(16, -16, 4, 4, '#5bff6a');
  } else if (kind === 'hero') {      // flying pose: fist forward, cape behind
    g.rotate(-0.38);
    g.fillStyle = '#d8212e'; g.beginPath(); g.moveTo(-8, -6); g.quadraticCurveTo(-34, -30, -52, -14); g.quadraticCurveTo(-40, -2, -52, 14); g.quadraticCurveTo(-30, 14, -8, 6); g.closePath(); g.fill();
    g.fillStyle = '#d8212e'; g.beginPath(); g.roundRect(-50, -2, 14, 9, 4); g.fill(); g.beginPath(); g.roundRect(-52, 7, 15, 9, 4); g.fill();
    g.fillStyle = '#1d5bd6'; g.beginPath(); g.roundRect(-36, -9, 52, 20, 9); g.fill();
    g.fillStyle = '#ffd21f'; g.beginPath(); g.moveTo(-6, -4); g.lineTo(4, -4); g.lineTo(-1, 6); g.closePath(); g.fill();
    g.fillStyle = '#e8b48a'; g.beginPath(); g.roundRect(14, -8, 28, 9, 4); g.fill(); ell(43, -4, 6, 6, '#e8b48a');
    ell(22, 7, 10, 8, '#e8b48a'); ell(24, 4, 8, 8, '#e8b48a'); g.fillStyle = '#2a1a10'; g.beginPath(); g.arc(24, 2, 9, Math.PI, TAU); g.fill();
  } else if (kind === 'cat') {
    ell(0, 6, 36, 32, '#e08a2e'); g.fillStyle = '#e08a2e'; g.beginPath(); g.moveTo(-34, -10); g.lineTo(-30, -42); g.lineTo(-8, -24); g.closePath(); g.fill(); g.beginPath(); g.moveTo(34, -10); g.lineTo(30, -42); g.lineTo(8, -24); g.closePath(); g.fill();
    g.fillStyle = '#f6b3b3'; g.beginPath(); g.moveTo(-28, -14); g.lineTo(-27, -32); g.lineTo(-14, -22); g.closePath(); g.fill(); g.beginPath(); g.moveTo(28, -14); g.lineTo(27, -32); g.lineTo(14, -22); g.closePath(); g.fill();
    ell(-13, 0, 7, 8, '#fff'); ell(13, 0, 7, 8, '#fff'); ell(-13, 1, 2.6, 6, '#111'); ell(13, 1, 2.6, 6, '#111'); ell(0, 12, 4, 3, '#e86a8a');
    g.strokeStyle = '#4a2a10'; g.lineWidth = 1.6; for (const s of [-1, 1]) for (const d of [-4, 4]) { g.beginPath(); g.moveTo(s * 10, 14 + d / 2); g.lineTo(s * 40, 14 + d * 2); g.stroke(); }
    g.beginPath(); g.moveTo(0, 15); g.quadraticCurveTo(-5, 22, -10, 18); g.moveTo(0, 15); g.quadraticCurveTo(5, 22, 10, 18); g.stroke();
  }
  g.restore();
}
/** the DRAWN icon (not the user's own picture) as a small picture address: for the settings window, so the originals can be seen there */
export function drawnIconURL(kind, px = 140) { const c = document.createElement('canvas'); c.width = c.height = px; const g = c.getContext('2d', { willReadFrequently: true }); g.translate(px / 2, px / 2); drawIcon(kind, g, px * 0.96, true); return c.toDataURL('image/png'); }
function iconCanvas(kind, px = 512) { const c = document.createElement('canvas'); c.width = c.height = px; const g = c.getContext('2d'); g.translate(px / 2, px / 2); drawIcon(kind, g, px * 0.96); return c; }

function drawWheel(kinds, skip = -1) {      // skip = the wedge whose icon is not drawn (it zooms out of the wheel as a loose picture)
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
    g.shadowColor = '#000a'; g.shadowBlur = 22; g.shadowOffsetY = 8; if (i !== skip) drawIcon(k, g, 170); g.restore();
    g.save(); g.translate(C + Math.cos(mid) * 205, C + Math.sin(mid) * 205); g.rotate(mid + Math.PI / 2); g.font = '900 ' + (name.length > 9 ? 19 : N > 8 ? 27 : 36) + 'px "Segoe UI"'; g.textAlign = 'center'; g.textBaseline = 'middle';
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
    const T_PRE = fx.alarm ? 2.1 : 0, T_IN = { pop: 0.7, drop: 1.05, roll: 1.4, portal: 1.3 }[ent], T_SPIN = Math.max(2, Math.min(15, +fx.dur || 5.0)), T_HOLD = 2.6, T_OUT = 1.4;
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
    /** the extras when the wheel has stopped: only the ones the user switched on (names: ring, stars, sparks, flash, skulls) */
    /** the extras when the wheel has stopped: only the ones the user switched on (names: ring, stars, sparks, skulls, fireworks, nova, coins, pillars, rainbow) */
    /** the real icon of the chosen wedge leaves the wheel: it is taken off the wheel (the wedge stays empty) and the same picture grows out of exactly that place into the middle */
    function zoomOut() {
      const w2 = drawWheel(kinds, win), c2 = wc.getContext('2d'); c2.clearRect(0, 0, 1000, 1000); c2.drawImage(w2, 0, 0);
      intro = add(document.createElement('div')); intro.className = 'wh-intro zoom'; const nm = WHEEL_ITEMS[kinds[win]][1];
      intro.innerHTML = '<div class="wz-i"></div><b class="wz-n"></b>'; intro.firstChild.appendChild(iconCanvas(kinds[win])); intro.lastChild.textContent = nm; if (nm.length > 9) intro.lastChild.style.fontSize = '8vw';
    }
    function party() {
      const ex = fx.extras || [], rnd = (a, b) => a + Math.random() * (b - a), mk = (cls, css, life) => { const e = document.createElement('div'); e.className = cls; if (css) e.style.cssText = css; add(e); setTimeout(() => e.remove(), life || 3000); return e; };
      if (ex.includes('ring')) for (let i = 0; i < 4; i++) mk('wh-ring', 'animation-delay:' + (i * 0.28) + 's', 2600);
      if (ex.includes('stars')) for (let i = 0; i < 34; i++) mk('wh-star', 'left:' + rnd(2, 96) + '%;animation-delay:' + rnd(0, 1.2) + 's;animation-duration:' + rnd(1.8, 3.2) + 's;font-size:' + rnd(3, 6) + 'vw', 4800).textContent = i % 3 ? '\u2B50' : '\u2728';
      if (ex.includes('skulls')) for (let i = 0; i < 9; i++) mk('wh-skull', 'left:' + rnd(6, 92) + '%;animation-delay:' + rnd(0, 1.2) + 's;font-size:' + rnd(5, 9) + 'vw', 4200).textContent = '\u{1F480}';
      if (ex.includes('rainbow')) { mk('wh-rainbow', '', 3600); mk('wh-rainbow', 'animation-delay:.35s;animation-direction:normal;filter:hue-rotate(60deg)', 4000); }
      const want = ['sparks', 'fireworks', 'nova', 'coins', 'pillars'].filter(k => ex.includes(k)); if (want.length) particles(want);
    }
    /** one canvas for the big light effects: rainbow fountains from top and bottom, fireworks, a supernova, a rain of coins, pillars of light */
    function particles(kinds) {
      const cv = document.createElement('canvas'); cv.className = 'wh-fxc'; const W = cv.width = Math.max(100, hud.clientWidth), H = cv.height = Math.max(100, hud.clientHeight), cx = cv.getContext('2d'), U = W / 400; add(cv);
      const rnd = (a, b) => a + Math.random() * (b - a), P = [], T0 = performance.now(), cxp = W / 2, cyp = H * 0.505; let last = T0, hueT = 0, acc = { top: 0, bot: 0 }, nextRocket = 0.15, rockets = 0, novaDone = false, coinsDone = false;
      const col = (h, l = 60, a = 1) => `hsla(${h % 360},100%,${l}%,${a})`;
      function frame2(now) {
        if (!cv.isConnected) return; const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)), t = Math.max(0, (now - T0) / 1000); last = now; hueT += dt * 260;
        cx.clearRect(0, 0, W, H); cx.globalCompositeOperation = 'lighter';
        if (kinds.includes('sparks') && t < 4.2) {      // fountains of rainbow sparks from the bottom and the top at the same time
          for (const side of ['bot', 'top']) {
            acc[side] += dt * 1500 * (t < 0.25 ? t / 0.25 : 1);
            while (acc[side] >= 1) { acc[side]--; const up = side === 'bot', nz = [0.18, 0.5, 0.82][Math.floor(Math.random() * 3)], ang = (up ? -Math.PI / 2 : Math.PI / 2) + rnd(-0.85, 0.85) + (nz - 0.5) * 0.5, sp = rnd(0.75, 2.0) * H; P.push({ k: 'dot', x: nz * W + rnd(-0.03, 0.03) * W, y: up ? H : 0, px: 0, py: 0, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, g: (up ? 1 : -1) * 1.8 * H, life: rnd(1.6, 3.0), max: 3.0, size: rnd(3.5, 9) * U, h: hueT + rnd(0, 160) }); }
          }
        }
        if (kinds.includes('fireworks') && rockets < 18 && t >= nextRocket) { rockets++; nextRocket = t + rnd(0.1, 0.22); P.push({ k: 'rocket', x: rnd(0.08, 0.92) * W, y: H, px: 0, py: 0, vx: rnd(-0.05, 0.05) * W, vy: -rnd(1.05, 1.5) * H, g: 1.25 * H, life: 4, max: 4, size: 3 * U, h: rnd(0, 360) }); }
        if (kinds.includes('nova') && !novaDone) { novaDone = true; for (let i = 0; i < 150; i++) { const a = rnd(0, 6.2832), sp = rnd(0.9, 3.2) * H; P.push({ k: 'streak', x: cxp, y: cyp, px: 0, py: 0, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 0, life: rnd(0.7, 1.4), max: 1.4, size: rnd(1.5, 4) * U, h: i % 3 ? 45 : 200 + rnd(0, 60) }); } }
        if (kinds.includes('nova') && t < 1.6) { const u = t / 1.6, r = u * 1.5 * H, g = cx.createRadialGradient(cxp, cyp, 0, cxp, cyp, Math.max(1, r)); g.addColorStop(0, `rgba(255,255,255,${0.95 * (1 - u)})`); g.addColorStop(0.35, `rgba(255,230,150,${0.55 * (1 - u)})`); g.addColorStop(1, 'rgba(255,160,60,0)'); cx.fillStyle = g; cx.fillRect(0, 0, W, H); cx.strokeStyle = `rgba(255,245,200,${0.9 * (1 - u)})`; cx.lineWidth = 8 * U * (1 - u) + 1; cx.beginPath(); cx.arc(cxp, cyp, u * 1.1 * H, 0, 6.2832); cx.stroke(); }
        if (kinds.includes('coins') && !coinsDone) { coinsDone = true; for (let i = 0; i < 80; i++) P.push({ k: 'coin', x: rnd(0.02, 0.98) * W, y: -rnd(0.02, 1.1) * H, px: 0, py: 0, vx: 0, vy: rnd(0.32, 0.6) * H, g: 0.15 * H, life: 5, max: 5, size: rnd(11, 20) * U, h: rnd(0, 6.28), sw: rnd(0, 6.28), rs: rnd(4, 9) }); }
        if (kinds.includes('pillars') && t < 2.8) {      // pillars of rainbow light grow from the bottom
          const N = 9; for (let i = 0; i < N; i++) { const t0 = i * 0.09, u = Math.max(0, Math.min(1, (t - t0) / 2.2)); if (u <= 0) continue; const hh = H * (0.25 + 0.75 * Math.sin(Math.PI * Math.min(1, u * 1.15)) ** 0.7) * (0.8 + 0.2 * Math.sin(t * 9 + i)), x = (i + 0.5) / N * W, w = W / N * 0.62, g = cx.createLinearGradient(0, H, 0, H - hh); g.addColorStop(0, col(i * 40 + hueT, 62, 0.85 * (1 - u * 0.5))); g.addColorStop(1, col(i * 40 + hueT + 40, 70, 0)); cx.fillStyle = g; cx.fillRect(x - w / 2, H - hh, w, hh); }
        }
        for (let i = P.length - 1; i >= 0; i--) {
          const q = P[i]; q.life -= dt; q.px = q.x; q.py = q.y; q.vy += q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt;
          if (q.k === 'coin') q.x += Math.sin(t * 3 + q.sw) * 30 * U * dt;
          if (q.k === 'rocket') {
            cx.strokeStyle = col(q.h, 70, 0.9); cx.lineWidth = q.size; cx.beginPath(); cx.moveTo(q.px, q.py); cx.lineTo(q.x, q.y); cx.stroke();
            if (q.vy > -0.12 * H || q.life < 0) { q.life = -1; const hh = q.h; for (let j = 0; j < 170; j++) { const a = rnd(0, 6.2832), sp = (j % 2 ? 0.42 : rnd(0.12, 0.78)) * H; P.push({ k: 'dot', x: q.x, y: q.y, px: q.x, py: q.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 0.35 * H, life: rnd(1.2, 2.3), max: 2.3, size: rnd(3, 7) * U, h: hh + rnd(-40, 100) + (j % 5) * 25 }); } }
          } else if (q.k === 'coin') {
            if (q.life < 0 || q.y > H + 40) { P.splice(i, 1); continue; }
            const w = Math.abs(Math.cos(t * q.rs + q.sw)) * q.size + 1.5; cx.globalCompositeOperation = 'source-over'; cx.fillStyle = '#ffcf33'; cx.strokeStyle = '#a56a00'; cx.lineWidth = 2; cx.beginPath(); cx.ellipse(q.x, q.y, w, q.size, 0, 0, 6.2832); cx.fill(); cx.stroke(); cx.fillStyle = '#fff1a0'; cx.beginPath(); cx.ellipse(q.x, q.y, w * 0.55, q.size * 0.55, 0, 0, 6.2832); cx.fill(); cx.globalCompositeOperation = 'lighter';
          } else if (q.k === 'streak') {
            const a = Math.max(0, q.life / q.max); cx.strokeStyle = col(q.h, 75, a); cx.lineWidth = q.size; cx.beginPath(); cx.moveTo(q.x - q.vx * 0.09, q.y - q.vy * 0.09); cx.lineTo(q.x, q.y); cx.stroke();
          } else {
            const a = Math.max(0, Math.min(1, q.life / (q.max * 0.45))); cx.strokeStyle = col(q.h, 55, a * 0.85); cx.lineWidth = q.size; cx.lineCap = 'round'; cx.beginPath(); cx.moveTo(q.px, q.py); cx.lineTo(q.x, q.y); cx.stroke();
            if (q.size > 4 * U) { cx.fillStyle = col(q.h, 85, a * 0.6); cx.beginPath(); cx.arc(q.x, q.y, q.size * 0.9, 0, 6.2832); cx.fill(); }
          }
          if (q.life < 0 && q.k !== 'rocket') P.splice(i, 1); else if (q.k === 'rocket' && q.life < 0) P.splice(i, 1);
        }
        cx.globalCompositeOperation = 'source-over';
        if (t < 4.2 || P.length) requestAnimationFrame(frame2); else cv.remove();
      }
      requestAnimationFrame(frame2);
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
      if (ts >= T_SPIN) { mode = 'win'; if (!stopped) { stopped = true; if (fx.zoomIcon) zoomOut(); cb.onStop && cb.onStop(kinds[win]); party(); cb.onCue && cb.onCue('fanfare'); cb.onCue && cb.onCue('intro'); } }
      if (fx.spot) beams.forEach((b, i) => { b.style.opacity = ts < -0.3 ? Math.min(1, (ti + 0) * 2) * 0.9 : 0.9; b.style.transform = `rotate(${Math.sin(t * 1.3 + i * 2.1) * 16}deg)`; });
      if (ts >= T_SPIN + 0.35 && !intro && !fx.zoomIcon) {
        intro = add(document.createElement('div')); intro.className = 'wh-intro' + (fx.zoomIcon ? ' zoom' : ''); const [em, nm] = WHEEL_ITEMS[kinds[win]]; intro.innerHTML = '<span></span><b></b>'; intro.firstChild.appendChild(iconCanvas(kinds[win])); intro.lastChild.textContent = nm; if (nm.length > 9) intro.lastChild.style.fontSize = '8vw'; if (kinds[win] === 'frost') intro.firstChild.style.animation += ', whBlink .4s steps(2) infinite';
        // (the wheel stays fully visible; the monster gets a dark, half-transparent backdrop instead)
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
