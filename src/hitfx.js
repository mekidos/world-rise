// Extra effects when a country scores: particles and emojis on a 2D layer above the globe.

export const HIT_EFFECTS = ['fireworks', 'confetti', 'hearts', 'coins', 'party', 'balloons', 'starfall', 'impact', 'fountain', 'spiral', 'giftbox'];
// things that happen on the globe now and then, independent of the points (switched on in the settings)
export const AMBIENT = ['ufo', 'whale', 'volcano', 'lightning'];
const MAX_PARTS = 520;      // hard limit, so many effects at once never slow the picture down

const TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];

/** the ten styles of the dust clouds at the rim of a rising country */
export const DUSTS = [
  { name: 'Erdstaub (braun)', cols: ['#97774e', '#86683f', '#a88658', '#7a5d38', '#b09060'], size: 1, speed: 1, n: 30, waves: 3, gap: 240, life: [1.1, 2.0], g: 0, rise: -6, al: 1 },
  { name: 'Sandstaub (hell)', cols: ['#d9bf8a', '#cdb07a', '#e6d0a0', '#c2a56e'], size: 1.1, speed: 1.1, n: 30, waves: 3, gap: 240, life: [1.1, 2.0], g: 0, rise: -10, al: 0.95 },
  { name: 'Vulkanasche (dunkelgrau)', cols: ['#4a4540', '#5a534c', '#3a3632', '#6a625a'], size: 1.2, speed: 0.9, n: 32, waves: 3, gap: 260, life: [1.4, 2.4], g: 0, rise: -30, al: 0.95 },
  { name: 'Rote Wüstenerde', cols: ['#b5623a', '#a0522d', '#c97a4a', '#8e4528'], size: 1, speed: 1, n: 30, waves: 3, gap: 240, life: [1.1, 2.0], g: 0, rise: -6, al: 1 },
  { name: 'Weiße Rauchwolken', cols: ['#f2f2f2', '#e2e2e2', '#ffffff', '#d4d8dc'], size: 1.3, speed: 0.8, n: 26, waves: 3, gap: 260, life: [1.4, 2.4], g: 0, rise: -25, al: 0.85 },
  { name: 'Grauer Betonstaub', cols: ['#9a9a98', '#8a8a88', '#b0b0ae', '#7c7c7a'], size: 1, speed: 1.1, n: 30, waves: 3, gap: 240, life: [1.0, 1.9], g: 0, rise: 0, al: 0.95 },
  { name: 'Goldener Glitzerstaub', cols: ['#ffd84a', '#ffe98a', '#ffb800', '#fff3b0'], size: 0.9, speed: 1.1, n: 34, waves: 3, gap: 220, life: [1.0, 1.8], g: 0, rise: -20, al: 0.9, add: true, embers: 0.5 },
  { name: 'Schlammspritzer', cols: ['#4e3a26', '#5e4630', '#3e2e1e', '#6a523a'], size: 0.7, speed: 1.4, n: 36, waves: 2, gap: 200, life: [0.8, 1.4], g: 520, rise: -80, al: 1, chunks: 0.4 },
  { name: 'Steinbrocken und Staub', cols: ['#8a7a66', '#7a6c58', '#9c8c76', '#6a5e4c'], size: 0.95, speed: 1.2, n: 30, waves: 3, gap: 220, life: [1.0, 1.8], g: 120, rise: -20, al: 1, chunks: 0.9 },
  { name: 'Glut und Asche', cols: ['#5a4a40', '#6a5648', '#4a3c34', '#7a645a'], size: 1, speed: 1, n: 30, waves: 3, gap: 240, life: [1.2, 2.2], g: 0, rise: -30, al: 0.95, embers: 0.9 },
];
export function createHitFx(hud, globe) {
  const cv = document.createElement('canvas');
  cv.width = 720; cv.height = 1280;
  cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;';
  hud.insertBefore(cv, hud.firstChild);        // below profile pictures and texts
  const g = cv.getContext('2d'), W = cv.width, H = cv.height;
  const parts = [], timers = [];
  let dirty = false, mixIndex = Math.floor(Math.random() * HIT_EFFECTS.length);

  // pictures from the "extras" folder (SVG files the user can change); without a file the built-in drawing is used
  const extras = {}, EXTRA_NAMES = ['astronaut', 'cat_head', 'cat_paw', 'alien', 'invader', 'ufo', 'ufo_drop', 'cow', 'santa'];
  async function loadExtras() {
    if (!window.api || !window.api.extraGet) return;
    for (const name of EXTRA_NAMES) {
      try {
        const svg = await window.api.extraGet(name); if (!svg) { delete extras[name]; continue; }      // (a data address: SVG, PNG, WebP or JPG)
        if (extras[name] && extras[name].svg === svg) continue;
        const img = new Image(); img.src = svg; await img.decode();
        const ar = (img.naturalWidth || 1) / (img.naturalHeight || 1), H = 512, c = document.createElement('canvas'); c.height = H; c.width = Math.max(64, Math.round(H * ar));
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); c.svg = svg; c.file = name; extras[name] = c;
      } catch (e) { delete extras[name]; }
    }
  }
  let scales = {};      // size factors per picture (built-in name or file name of an own picture)
  const drawn = [];     // what was drawn in the last picture: [{name, x, y, w, h}] (the settings can find and mark them)
  /** draws a picture from the extras folder in the size of an emoji; false = there is none */
  function drawExtra(name, x, y, size, rot) {
    const c = extras[name]; if (!c) return false;
    size *= scales[name] || 1;      // size set by the user for this picture
    const h = size * 1.26, w = h * c.width / c.height; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.save(); g.translate(x, y); if (rot) g.rotate(rot); g.drawImage(c, -w / 2, -h / 2, w, h); g.restore(); drawn.push({ name, x, y, w, h }); return true;
  }
  // pictures the user put into extras/eigene: they float through the picture now and then
  let custom = [];
  async function loadCustom() {
    if (!window.api || !window.api.extraCustom) return;
    try {
      const list = await window.api.extraCustom(), out = [];
      for (const it of list) { const img = new Image(); img.src = it.url; await img.decode().catch(() => {}); if (img.naturalWidth) { const H = 512, c = document.createElement('canvas'); c.height = H; c.width = Math.max(64, Math.round(H * img.naturalWidth / img.naturalHeight)); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); c.file = it.file; out.push(c); } }
      custom = out;
    } catch (e) { /* keep the old list */ }
  }
  // the pictures must be loaded BEFORE a show starts, otherwise the show would use the built-in drawing (the old astronaut) for the whole flight
  let loading = Promise.all([loadExtras(), loadCustom()]);
  const emojiCache = new Map();
  function emojiPic(ch) {
    let c = emojiCache.get(ch);
    if (!c) {
      c = document.createElement('canvas'); c.width = c.height = 96;
      const x = c.getContext('2d'); x.font = '76px "Segoe UI Emoji"'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(ch, 48, 52);
      emojiCache.set(ch, c);
    }
    return c;
  }
  // big pictures (the cat) come from a large canvas, so that they stay sharp
  const bigCache = new Map();
  function bigPic(ch) {
    let c = bigCache.get(ch);
    if (!c) { c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); x.font = '400px "Segoe UI Emoji"'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(ch, 256, 274); bigCache.set(ch, c); }
    return c;
  }
  function drawBig(ch, x, y, size, rot) {
    const s = size * 1.26; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.save(); g.translate(x, y); if (rot) g.rotate(rot); g.drawImage(bigPic(ch), -s / 2, -s / 2, s, s); g.restore();
  }
  /** a cat's paw in the colour of the cat's head */
  function drawPaw(x, y, size, rot) {
    g.save(); g.translate(x, y); g.rotate(rot); g.scale(size / 100, size / 100); g.lineWidth = 6; g.lineJoin = 'round';
    const blob = (cx, cy, rx, ry, r, fill) => { g.beginPath(); g.ellipse(cx, cy, rx, ry, r, 0, TAU); g.fillStyle = fill; g.fill(); g.strokeStyle = '#d9951a'; g.stroke(); };
    blob(0, 20, 40, 32, 0, '#ffc83d');
    for (const [cx, cy, r] of [[-44, -14, -0.35], [-16, -38, -0.1], [16, -38, 0.1], [44, -14, 0.35]]) blob(cx, cy, 17, 24, r, '#ffc83d');
    blob(0, 24, 23, 17, 0, '#ffe08a');
    g.restore();
  }
  function drawEmoji(ch, x, y, size, rot) {
    const s = size * 1.26;
    if (rot) { g.save(); g.translate(x, y); g.rotate(rot); g.drawImage(emojiPic(ch), -s / 2, -s / 2, s, s); g.restore(); }
    else g.drawImage(emojiPic(ch), x - s / 2, y - s / 2, s, s);
  }
  const later = (ms, fn) => timers.push({ at: performance.now() + ms, fn });
  function spark(x, y, vx, vy, o = {}) {
    if (parts.length >= MAX_PARTS) return;
    parts.push({ k: 'spark', x, y, vx, vy, g: o.g ?? 520, drag: o.drag ?? 1.6, life: o.life ?? rnd(0.7, 1.2), age: 0, size: o.size ?? rnd(2.2, 4.2), color: o.color || '#ffd84a', tail: o.tail ?? 0.012 });
  }
  function burst(x, y, n, speed, color, o = {}) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, s = speed * (0.35 + 0.65 * Math.sqrt(Math.random()));
      spark(x, y, Math.cos(a) * s, Math.sin(a) * s, { color: typeof color === 'function' ? color() : color, ...o });
    }
  }
  /** an emoji that flies: o = {vx, vy, g, drag, life, size, vr, sway, grow, bounceY} */
  function emoji(ch, x, y, o = {}) {
    if (parts.length >= MAX_PARTS) return;
    parts.push({ k: 'emoji', ch, x, y, vx: o.vx ?? 0, vy: o.vy ?? 0, g: o.g ?? 0, drag: o.drag ?? 0.4, life: o.life ?? 1.6, age: 0, size: o.size ?? 40,
      rot: o.rot ?? 0, vr: o.vr ?? 0, sway: o.sway ?? 0, grow: o.grow ?? 0, bounceY: o.bounceY ?? null, ph: o.ph ?? Math.random() * TAU, wave: o.wave ?? 0, glitter: !!o.glitter, onEnd: o.onEnd });
  }
  const flash = (x, y, size, color, life = 0.4) => parts.push({ k: 'flash', x, y, life, age: 0, size, color });

  const effects = {
    fireworks(id, x, y) {      // rockets climb, then three big double bursts with glitter
      for (let i = 0; i < 5; i++) later(i * 210, () => {
        const bx = x + rnd(-0.34, 0.34) * W, by = y - rnd(0.08, 0.32) * H, hue = Math.floor(Math.random() * 360);
        for (let k = 0; k < 6; k++) spark(x + (bx - x) * k / 6, y + (by - y) * k / 6, rnd(-20, 20), rnd(-20, 60), { g: 0, life: 0.3, color: '#fff3a8', size: 2 });
        flash(bx, by, 170, `hsl(${hue} 100% 78%)`);
        burst(bx, by, 56, 600, () => `hsl(${hue + rnd(-25, 25)} 100% ${rnd(58, 78)}%)`, { g: 250, drag: 1.8, life: rnd(1.0, 1.6), size: rnd(3, 5.5) });
        burst(bx, by, 18, 300, () => `hsl(${(hue + 180) % 360} 100% 72%)`, { g: 200, drag: 2.0, life: rnd(0.9, 1.3) });
        later(420, () => burst(bx, by, 16, 190, '#ffffff', { g: 320, life: rnd(0.5, 0.9), size: 1.8 }));     // crackling glitter
      });
    },
    confetti(id, x, y) {
      globe.flagColors(id).then(cols => {
        if (!cols.length) cols = ['#ffd84a', '#ff5a8a', '#4ea8de', '#3ddc97'];
        for (let i = 0; i < 62; i++) {
          const a = -Math.PI / 2 + rnd(-0.8, 0.8), s = rnd(420, 1100);
          parts.push({ k: 'rect', x: x + rnd(-18, 18), y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 950, drag: 1.7, life: rnd(1.5, 2.3), age: 0,
            size: rnd(11, 19), rot: rnd(0, TAU), vr: rnd(-12, 12), color: cols[i % cols.length] });
        }
      });
    },
    hearts(id, x, y) {         // a swarm of hearts floats up
      const set = ['\u2764\uFE0F', '\u{1F496}', '\u{1F495}', '\u{1F49B}', '\u{1F499}'];
      for (let i = 0; i < 11; i++) later(i * 80, () => emoji(pick(set), x + rnd(-70, 70), y + rnd(-10, 20), { vy: rnd(-330, -170), vx: rnd(-40, 40), sway: rnd(30, 80), life: rnd(1.5, 2.3), size: rnd(32, 62), grow: 0.35 }));
    },
    coins(id, x, y) {          // it rains money, the coins bounce on the country
      const set = ['\u{1FA99}', '\u{1FA99}', '\u{1F4B0}', '\u{1F4B5}', '\u{1F48E}'];
      for (let i = 0; i < 13; i++) later(i * 75, () => emoji(pick(set), x + rnd(-150, 150), y - rnd(0.34, 0.5) * H, { vy: rnd(250, 420), g: 1700, drag: 0.2, vr: rnd(-7, 7), life: 2.0, size: rnd(32, 50), bounceY: y + rnd(-20, 30) }));
    },
    party(id, x, y) {          // a burst of party emojis
      const set = ['\u{1F389}', '\u{1F973}', '\u{1F602}', '\u{1F60E}', '\u{1F929}', '\u{1F525}', '\u{1F38A}', '\u{1F483}', '\u{1F57A}', '\u{1F64C}'];
      flash(x, y, 170, '#ffd84a');
      for (let i = 0; i < 12; i++) { const a = rnd(0, TAU), s = rnd(260, 720); emoji(pick(set), x, y, { vx: Math.cos(a) * s, vy: Math.sin(a) * s - 180, g: 520, drag: 1.3, vr: rnd(-5, 5), life: rnd(1.4, 2.0), size: rnd(36, 62) }); }
    },
    balloons(id, x, y) {       // balloons rise; some carry a little gift
      for (let i = 0; i < 6; i++) later(i * 150, () => emoji(Math.random() < 0.8 ? '\u{1F388}' : '\u{1F381}', x + rnd(-110, 110), y + rnd(0, 40), { vy: rnd(-300, -190), sway: rnd(40, 90), life: rnd(2.0, 2.8), size: rnd(46, 70), grow: 0.15 }));
    },
    starfall(id, x, y) {       // golden stars fall from the sky onto the country and burst there
      for (let i = 0; i < 14; i++) later(i * 70, () => {
        const ty = y + rnd(-30, 40);
        emoji(i % 3 ? '\u2B50' : '\u{1F31F}', x + rnd(-140, 140), y - rnd(0.38, 0.55) * H, { vy: rnd(620, 900), vx: rnd(-50, 50), g: 500, drag: 0.1, vr: rnd(-6, 6), life: 1.6, size: rnd(30, 48), bounceY: ty,
          onEnd: p => burst(p.x, p.y, 8, 300, '#ffe066', { g: 350, life: 0.5, size: 3 }) });
      });
    },
    impact(id, x, y) {         // a small comet crashes into the country
      const sx = x - 0.55 * W, sy = y - 0.55 * H, T = 0.42;
      emoji('\u2604\uFE0F', sx, sy, { vx: (x - sx) / T, vy: (y - sy) / T, drag: 0, life: T, size: 70, rot: 0.8, onEnd: p => {
        flash(x, y, 300, '#ffd9a0', 0.5); parts.push({ k: 'ring', x, y, life: 0.6, age: 0, size: 220, color: '#ffb060', round: true });
        burst(x, y, 46, 760, () => pick(['#ff7a1a', '#ffb347', '#ffe066', '#ffffff']), { g: 500, life: rnd(0.6, 1.2), size: rnd(3, 6) });
      } });
      for (let i = 0; i < 18; i++) later(i * 20, () => { const f = i / 18; spark(sx + (x - sx) * f * 0.92, sy + (y - sy) * f * 0.92, rnd(-40, 40), rnd(-40, 40), { g: 0, life: 0.35, color: pick(['#ffb347', '#fff3a8', '#ff7a1a']), size: rnd(4, 8) }); });
    },
    fountain(id, x, y) {       // three golden fountains
      for (let j = -1; j <= 1; j++) for (let i = 0; i < 26; i++) later(i * 38, () => spark(x + j * 70, y, rnd(-80, 80) + j * 70, rnd(-980, -680), { g: 1450, drag: 0.3, life: rnd(0.9, 1.3), color: pick(['#ffd84a', '#fff3a8', '#ffffff', '#ffb347']), size: rnd(3, 5.5) }));
      flash(x, y, 140, '#ffd84a', 0.4);
    },
    spiral(id, x, y) {         // coloured stars wind out of the country in two spiral arms
      for (let arm = 0; arm < 2; arm++) for (let i = 0; i < 30; i++) later(i * 26, () => { const a = i * 0.46 + arm * Math.PI, sp = 220 + i * 17;
        spark(x, y, Math.cos(a) * sp, Math.sin(a) * sp - 60, { g: 0, drag: 0.55, life: rnd(1.0, 1.4), color: `hsl(${(i * 16 + arm * 150) % 360} 100% 65%)`, size: rnd(3.5, 6.5), tail: 0.03 }); });
      flash(x, y, 120, '#ffffff', 0.3);
    },
    giftbox(id, x, y) {        // gift boxes fly up and burst open
      for (let i = 0; i < 3; i++) later(i * 160, () => emoji('\u{1F381}', x + (i - 1) * 90, y, { vy: rnd(-980, -820), vx: (i - 1) * 40, g: 1900, drag: 0.1, vr: (i - 1) * 3, life: 0.46, size: 58, onEnd: p => {
        flash(p.x, p.y, 120, '#fff3a8', 0.35);
        for (let k = 0; k < 14; k++) { const a = rnd(0, TAU), sp = rnd(300, 800); parts.push({ k: 'rect', x: p.x, y: p.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 150, g: 900, drag: 1.5, life: rnd(1.0, 1.7), age: 0, size: rnd(10, 17), rot: rnd(0, TAU), vr: rnd(-12, 12), color: `hsl(${Math.floor(Math.random() * 360)} 100% 60%)` }); }
        for (let k = 0; k < 4; k++) emoji(pick(['\u2764\uFE0F', '\u{1F496}', '\u2728']), p.x, p.y, { vx: rnd(-200, 200), vy: rnd(-320, -120), g: 300, drag: 0.8, life: 1.3, size: rnd(30, 44) });
      } }));
    },
    // only for Atlantis: bubbles rise out of the sea
    bubbles(id, x, y) {
      for (let i = 0; i < 12; i++) later(i * 90, () => parts.push({ k: 'bubble', x: x + rnd(-90, 90), y: y + rnd(-10, 30), vx: rnd(-30, 30), vy: rnd(-260, -120), life: rnd(1.3, 2.4), age: 0, size: rnd(16, 46), ph: rnd(0, TAU), hue: rnd(0, 360) }));
    }
  };
  // ---- things in the sky (no place on the globe needed) ----
  // speed streaks over the globe while it spins up (the hero circles it faster and faster)
  let speedA = 0, speedTarget = 0, speedT = 0;
  function setSpeed(v) { speedTarget = Math.max(0, Math.min(1, (v - 0.45) / 2.2)); }
  function drawSpeed(dt) {
    speedT += dt * (0.8 + speedA * 3.2);
    const cx = W / 2, cy = H * 0.5, R = W * 0.43;
    g.save(); g.beginPath(); g.arc(cx, cy, R * 1.04, 0, TAU); g.clip(); g.lineCap = 'round'; g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 26; i++) {
      const yy = ((i * 0.6180339) % 1), y = cy - R + yy * 2 * R, ph = (i * 0.37) % 1, sp = 0.6 + ((i * 7) % 5) * 0.18;
      const x = cx + R * 1.3 - (((speedT * sp * 0.5 + ph) % 1) * 2.6 * R), len = (90 + (i % 4) * 60) * (0.5 + speedA * 1.4);
      g.strokeStyle = `rgba(255,255,255,${(0.55 * speedA * (1 - Math.abs(y - cy) / R * 0.55)).toFixed(3)})`; g.lineWidth = 2.5 + (i % 3) * 1.5;
      g.beginPath(); g.moveTo(x + len, y); g.lineTo(x, y); g.stroke();      // (the streaks run from right to left: the direction in which the globe turns under them)
    }
    g.restore();
  }
  // the astronaut of the picture file: the raised hand waves, and behind the visor sits the face of the best player of the last round
  let face = null;
  function setFace(url) { if (!url) { face = null; return; } const im = new Image(); im.onload = () => { face = im; }; im.onerror = () => { face = null; }; im.src = url; }
  function drawAstronaut(p, w, h) {
    const pic = p.pic, iw = pic.width, ih = pic.height, x0 = -w / 2, y0 = -h / 2, s = w / iw;
    const rx = 0.272 * iw, ry0 = 0.24 * ih, ry1 = 0.475 * ih;      // the raised arm and hand (left of the picture)
    // everything except the waving part
    g.save(); g.beginPath(); g.rect(x0, y0, w, h); g.rect(x0, y0 + ry0 * s, rx * s, (ry1 - ry0) * s); g.clip('evenodd'); g.drawImage(pic, x0, y0, w, h); g.restore();
    // the waving part: rows are pushed sideways more the higher they are, so the hand swings around the wrist
    const sw = Math.sin(p.age * 4.2) * 0.075 * iw, step = Math.max(2, Math.round(ih / 140));
    for (let y = ry0; y < ry1; y += step) {
      const k = (ry1 - y) / (ry1 - ry0), dx = sw * Math.pow(k, 1.4) - 0.01 * iw * k;
      g.drawImage(pic, 0, y, rx, step, x0 + dx * s, y0 + y * s, rx * s, step * s + 0.6);
    }
    if (face && face.naturalWidth) {      // the face of the best player in the visor
      const cx = x0 + 0.447 * w, cy = y0 + 0.222 * h, r = 0.118 * w;
      g.save(); g.beginPath(); g.ellipse(cx, cy, r * 1.06, r * 1.13, 0, 0, TAU); g.clip();
      const m = Math.min(face.naturalWidth, face.naturalHeight); g.drawImage(face, (face.naturalWidth - m) / 2, (face.naturalHeight - m) / 2, m, m, cx - r * 1.2, cy - r * 1.2, r * 2.4, r * 2.4);
      const gl = g.createLinearGradient(cx - r, cy - r, cx + r, cy + r); gl.addColorStop(0, 'rgba(255,255,255,0.35)'); gl.addColorStop(0.45, 'rgba(255,255,255,0)'); gl.addColorStop(1, 'rgba(0,10,40,0.35)');
      g.fillStyle = gl; g.fillRect(cx - r * 1.2, cy - r * 1.2, r * 2.4, r * 2.4); g.restore();
    }
  }
  // the astronaut is drawn once: a full space suit, and behind the visor a skull
  let astroPic = null;
  function astronautPic() {
    if (extras.astronaut) return extras.astronaut;
    if (astroPic) return astroPic;
    const c = astroPic = document.createElement('canvas'); c.width = 360; c.height = 500;
    const x = c.getContext('2d'), suit = '#f1f3f7', shade = '#bcc3cf', line = '#2c3342';
    x.lineJoin = x.lineCap = 'round';
    const limb = (pts, w) => { for (const [col, lw] of [[line, w + 9], [suit, w]]) { x.strokeStyle = col; x.lineWidth = lw; x.beginPath(); pts.forEach((q, i) => (i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]))); x.stroke(); } };
    const blob = (cx, cy, rx, ry, fill, rot = 0) => { x.beginPath(); x.ellipse(cx, cy, rx, ry, rot, 0, TAU); x.fillStyle = fill; x.fill(); x.strokeStyle = line; x.lineWidth = 4.5; x.stroke(); };
    const box = (bx, by, bw, bh, r, fill) => { x.beginPath(); x.roundRect(bx, by, bw, bh, r); x.fillStyle = fill; x.fill(); x.strokeStyle = line; x.lineWidth = 4.5; x.stroke(); };
    box(92, 168, 176, 190, 26, shade);                                           // life support pack on the back
    limb([[150, 340], [118, 402], [138, 452]], 46); limb([[210, 340], [248, 396], [228, 450]], 46);      // legs, floating
    blob(146, 466, 30, 19, shade, 0.25); blob(222, 464, 30, 19, shade, -0.3);    // boots
    limb([[122, 214], [62, 244], [36, 186]], 38); limb([[238, 214], [300, 250], [326, 304]], 38);        // arms
    blob(32, 172, 21, 21, shade); blob(330, 318, 21, 21, shade);                 // gloves
    box(108, 180, 144, 178, 34, suit);                                           // body
    x.fillStyle = '#d9dee6'; x.fillRect(110, 312, 140, 10); x.fillStyle = '#e2443c'; x.fillRect(110, 326, 140, 7);
    box(140, 226, 80, 56, 9, '#dfe4ec');                                         // chest panel with switches
    [['#ff4d4d', 152], ['#ffd84a', 172], ['#4ade80', 192], ['#3fa9ff', 212]].forEach(([col, bx]) => { x.fillStyle = col; x.beginPath(); x.arc(bx - 2, 244, 6, 0, TAU); x.fill(); });
    x.fillStyle = line; x.fillRect(150, 262, 60, 6);
    blob(180, 112, 92, 92, suit);                                                // helmet
    const vg = x.createRadialGradient(160, 92, 6, 180, 116, 78);
    vg.addColorStop(0, '#2b4270'); vg.addColorStop(0.55, '#101a33'); vg.addColorStop(1, '#05080f');
    blob(180, 116, 68, 64, vg);                                                  // visor
    x.save(); x.beginPath(); x.ellipse(180, 116, 65, 61, 0, 0, TAU); x.clip();   // the skull behind the glass
    x.fillStyle = '#efe8d2'; x.beginPath(); x.ellipse(180, 104, 40, 41, 0, 0, TAU); x.fill();
    x.beginPath(); x.roundRect(156, 126, 48, 38, 12); x.fill();
    x.fillStyle = '#cfc6ab'; x.beginPath(); x.ellipse(208, 106, 10, 30, 0.1, 0, TAU); x.fill();      // shadow on one side
    x.fillStyle = '#0b0d14'; x.beginPath(); x.ellipse(163, 108, 12, 14, 0.15, 0, TAU); x.fill(); x.beginPath(); x.ellipse(197, 108, 12, 14, -0.15, 0, TAU); x.fill();
    x.beginPath(); x.moveTo(180, 120); x.lineTo(173, 136); x.lineTo(187, 136); x.closePath(); x.fill();      // nose
    x.strokeStyle = '#0b0d14'; x.lineWidth = 2.6; x.beginPath(); x.moveTo(160, 148); x.lineTo(200, 148); x.stroke();
    for (let tx = 164; tx <= 196; tx += 8) { x.beginPath(); x.moveTo(tx, 141); x.lineTo(tx, 156); x.stroke(); }      // teeth
    x.restore();
    x.strokeStyle = 'rgba(255,255,255,0.55)'; x.lineWidth = 7; x.beginPath(); x.arc(180, 116, 54, Math.PI * 1.08, Math.PI * 1.42); x.stroke();      // light on the glass
    x.strokeStyle = 'rgba(255,255,255,0.3)'; x.lineWidth = 4; x.beginPath(); x.arc(180, 116, 44, Math.PI * 1.1, Math.PI * 1.3); x.stroke();
    return c;
  }
  let discoPic = null;
  function discoBall() {
    if (discoPic) return discoPic;
    const c = discoPic = document.createElement('canvas'); c.width = c.height = 160;
    const x = c.getContext('2d'), gr = x.createRadialGradient(58, 52, 6, 80, 80, 76);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.35, '#cfd6e6'); gr.addColorStop(1, '#4a526b');
    x.beginPath(); x.arc(80, 80, 74, 0, TAU); x.fillStyle = gr; x.fill(); x.save(); x.clip();
    x.strokeStyle = 'rgba(20,24,40,0.55)'; x.lineWidth = 2;
    for (let i = -4; i <= 4; i++) { x.beginPath(); x.ellipse(80, 80, Math.abs(i) * 18.5 || 0.5, 74, 0, 0, TAU); x.stroke(); x.beginPath(); x.moveTo(0, 80 + i * 17); x.lineTo(160, 80 + i * 17); x.stroke(); }
    for (let i = 0; i < 26; i++) { x.fillStyle = `hsla(${Math.floor(Math.random() * 360)},100%,75%,${rnd(0.35, 0.8)})`; x.fillRect(rnd(14, 132), rnd(14, 132), 13, 12); }
    x.restore();
    return c;
  }
  /** where the sleigh ends (rear edge and height of the picture, as fractions): the trail starts exactly there. Found once from the transparent pixels of the picture. */
  function picBox(c) {
    if (c.bb) return c.bb;
    const H = 96, Wd = Math.max(8, Math.round(H * c.width / c.height)), sm = document.createElement('canvas'); sm.width = Wd; sm.height = H;
    const x = sm.getContext('2d'); x.drawImage(c, 0, 0, Wd, H);
    let d = null; try { d = x.getImageData(0, 0, Wd, H).data; } catch (e) { d = null; }
    if (!d) return (c.bb = { x1: 0.9, ry: 0.5 });
    let x1 = -1; for (let xx = Wd - 1; xx >= 0 && x1 < 0; xx--) for (let yy = 0; yy < H; yy++) if (d[(yy * Wd + xx) * 4 + 3] > 40) { x1 = xx; break; }
    if (x1 < 0) x1 = Wd - 1;
    let sy = 0, n = 0; for (let xx = Math.max(0, x1 - Math.round(Wd * 0.08)); xx <= x1; xx++) for (let yy = 0; yy < H; yy++) if (d[(yy * Wd + xx) * 4 + 3] > 40) { sy += yy; n++; }
    let x0 = 0; for (let xx = 0; xx < Wd; xx++) { let hit = false; for (let yy = 0; yy < H; yy++) if (d[(yy * Wd + xx) * 4 + 3] > 40) { hit = true; break; } if (hit) { x0 = xx; break; } }
    // the rear ends of the four reindeer (fractions of the picture width): the height is the middle of the picture pixels in that column
    const rear = [0.27, 0.34, 0.5, 0.65].map(f => { const xx = Math.min(Wd - 1, Math.round(x0 + f * (x1 - x0))); let s2 = 0, n2 = 0; for (let yy = 0; yy < H; yy++) if (d[(yy * Wd + xx) * 4 + 3] > 40) { s2 += yy; n2++; } return { x: (xx + 1) / Wd, y: n2 ? s2 / n2 / H : 0.5 }; });
    let y0 = H, y1 = 0; for (let yy = 0; yy < H; yy++) for (let xx = x0; xx <= x1; xx++) if (d[(yy * Wd + xx) * 4 + 3] > 40) { if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; break; }
    return (c.bb = { x0: x0 / Wd, x1: (x1 + 1) / Wd, y0: y0 / H, y1: (y1 + 1) / H, ry: n ? sy / n / H : 0.5, rear });
  }
  /** one little sparkle of the trail (glitter, star or glow): the same look behind the sleigh and under the reindeer; k = strength 0..1 */
  function sparkle(x, y, h, spread, mv) {
    if (parts.length >= MAX_PARTS - 40) return;
    const px = x + Math.random() * mv, py = y + rnd(-spread, spread) * h, r = Math.random();
    if (r < 0.2) parts.push({ k: 'twinkle', x: px, y: py, vx: rnd(-6, 30), vy: rnd(-10, 40), g: 55, life: rnd(1.1, 2.4), age: 0, size: rnd(6, 16) * (h / 170), color: pick(TRAIL_COL), fr: rnd(9, 17), ph: rnd(0, TAU) });
    else if (r < 0.28) flash(px, py, rnd(26, 52) * (h / 170), pick(['#ffd84a', '#fff0b0', '#9fd8ff', '#ffb8ea']), rnd(0.45, 0.8));
    else spark(px, py, rnd(-12, 40), rnd(-20, 70), { g: 75, drag: 0.8, life: rnd(1.0, 2.4), color: pick(TRAIL_COL), size: rnd(1.4, 3.8), tail: 0.004 });
  }
  /** the magic trail behind the sleigh (as in the films): fine gold glitter, twinkling stars and a soft shimmering glow; everything stays where it was born and fades slowly while the sleigh flies on */
  const TRAIL_COL = ['#fff6c8', '#ffffff', '#ffd84a', '#ffe9a0', '#bfe4ff', '#ffc2ec'];
  let santaHidden = false;
  function santaTrail(p, w, h, dt) {
    const bb = picBox(p.pic), ox = p.x + (bb.x1 - 0.5) * w - w * 0.012, oy = p.y + (bb.ry - 0.5 + 0.1) * h;
    const on = santaHidden ? 0 : Math.min(1, p.age * 2.5, (1 - p.age / p.life) * 5);      // (while the camera looks at a country the sleigh is not seen and leaves no trail, the presents still fall) (it starts a moment after the sleigh appeared and stops when the sleigh fades out)
    p.acc = (p.acc || 0) + dt * 230 * on;
    const moved = Math.abs(p.vx) * dt;
    while (p.acc >= 1) { p.acc -= 1; sparkle(ox, oy, h, 0.045, moved); }
    // a lighter trail under each of the four reindeer (the same sparkle, about a third of the amount)
    p.acc2 = (p.acc2 || 0) + dt * 70 * on;
    while (p.acc2 >= 1) { p.acc2 -= 1; const r = bb.rear[Math.floor(Math.random() * bb.rear.length)]; sparkle(p.x + (r.x - 0.5) * w, p.y + (r.y - 0.5 + 0.03) * h, h, 0.03, moved); }
    // presents: when the sleigh is over the globe it lets them go, they float down on balloons
    if (!p.drops) { p.drops = [0.74, 0.62, 0.5, 0.38, 0.27].map(f => f * W + rnd(-0.02, 0.02) * W); }
    while (p.drops.length && p.x <= p.drops[0] && p.age > 0.6) { p.drops.shift(); gift(p.x + (bb.x1 - 0.5) * w * 0.8, p.y + (bb.ry - 0.5) * h - 0.08 * h, h); }
  }
  const giftCache = new Map();
  /** the present emoji in another colour: the same picture, the colour turned around (cached per colour) */
  function giftPic(hue) {
    let c = giftCache.get(hue);
    if (!c) { c = document.createElement('canvas'); c.width = c.height = 96; const x = c.getContext('2d'); x.filter = 'hue-rotate(' + hue + 'deg) saturate(1.15)'; x.drawImage(emojiPic('\u{1F381}'), 0, 0); giftCache.set(hue, c); }
    return c;
  }
  /** the sleigh picture: the sleigh stays as it is, the reindeer run: every reindeer bobs and its legs swing to and fro (the picture is cut into strips, the lower part of each strip is pushed sideways) */
  function drawSanta(p, w, h) {
    const c = p.pic, bb = picBox(c), cw = c.width, ch = c.height, bx0 = bb.x0 * cw, bx1 = bb.x1 * cw, by0 = bb.y0 * ch, by1 = bb.y1 * ch;
    const deerEnd = bx0 + (bx1 - bx0) * 0.7, legTop = by0 + (by1 - by0) * 0.56, legLen = by1 - legTop, k = w / cw, kh = h / ch, N = 56, sw = (deerEnd - bx0) / N, t = p.age * 9.5;
    // everything except the reindeer: drawn as it is
    g.save(); g.beginPath(); g.rect(-w / 2 + deerEnd * k, -h / 2, w - deerEnd * k, h); g.rect(-w / 2, -h / 2, bx0 * k, h); g.clip(); g.drawImage(c, -w / 2, -h / 2, w, h); g.restore();
    g.imageSmoothingEnabled = true;
    for (let i = 0; i < N; i++) {
      const sx = bx0 + i * sw, u = (sx - bx0) / (deerEnd - bx0) * 4, cell = Math.floor(u), f = u - cell;
      // gallop: the front legs of a reindeer swing the other way than its hind legs, every reindeer a little later than the one before
      const ph = t + cell * 1.15 + f * Math.PI * 1.15, dx = -w / 2 + sx * k;
      const bob = Math.sin(ph * 2) * 0.03 * legLen * kh, tilt = Math.cos(ph) * 0.02 * legLen * kh * (f - 0.5);
      g.drawImage(c, sx, 0, sw + 1, legTop, dx, -h / 2 + bob + tilt, sw * k + 1, legTop * kh);
      const bands = 10, bh = (by1 + 2 - legTop) / bands;
      for (let b = 0; b < bands; b++) {
        const fb = (b + 0.5) / bands, sh = Math.sin(ph) * 0.34 * legLen * fb * k, lift = Math.max(0, Math.cos(ph)) * 0.2 * legLen * fb * fb * kh;
        g.drawImage(c, sx, legTop + b * bh, sw + 1, bh + 1, dx + sh, -h / 2 + (legTop + b * bh) * kh + bob - lift, sw * k + 1, bh * kh + 1);
      }
    }
  }
  const BALLOONS = ['#ff4a5a', '#ffd23a', '#3ad0ff', '#6be35a', '#d066ff', '#ff8a3a'];
  function gift(x, y, h) {
    if (parts.length >= MAX_PARTS - 10) return;
    const R = 0.41 * W, tx = Math.max(W / 2 - R * 0.8, Math.min(W / 2 + R * 0.8, x + rnd(-0.03, 0.03) * W)), dn = (tx - W / 2) / R, dy = Math.sqrt(Math.max(0.05, 1 - dn * dn)) * R * 0.7;
    parts.push({ k: 'gift', x0: x, y0: y, tx, ty: 0.5 * H + rnd(-1, 1) * dy * 0.8, life: rnd(3.4, 4.2), age: 0, ph: rnd(0, TAU), cols: [pick(BALLOONS), pick(BALLOONS), pick(BALLOONS)], size: 0.8 * h / 170, hue: pick([0, 40, 100, 170, 215, 265, 310]), landed: false });
  }
  const sky = {
    astronaut() {              // drifts slowly past, close to the viewer and always in front of the globe
      const side = Math.random() < 0.5 ? 1 : -1;
      parts.push({ k: 'pic', pic: astronautPic(), x: side > 0 ? -190 : W + 190, y: rnd(0.36, 0.52) * H, vx: side * 98, vy: rnd(-10, 10), rot: rnd(-0.5, 0.5), vr: side * rnd(0.16, 0.3), size: 400, life: 11.2, age: 0 });
    },
    santa() {                  // a sleigh with reindeer crosses the sky and leaves a trail of glitter
      const y = rnd(0.27, 0.36) * H, o = { vx: -235, vy: 14, drag: 0, wave: 34, ph: 0, life: 5.3, glitter: true };
      if (!extras.santa) { emoji('\u{1F6F7}', W + 280, y, { vx: -235, vy: 6, drag: 0, wave: 34, life: 6.4, size: 150, glitter: true }); return; }      // (no picture file: a sleigh emoji flies, a own picture can be set in the settings)
      parts.push({ k: 'pic', pic: extras.santa, x: W + 280, y, vx: -235, vy: 6, rot: 0, vr: 0, size: 170, life: 6.4, age: 0 });
    },
    mypic(arg) {                  // one of the user's own pictures drifts past (a certain one when a file name is given; with {onPick} the game is told which one it is)
      if (!custom.length) return;
      const file = typeof arg === 'string' ? arg : null, side = Math.random() < 0.5 ? 1 : -1, pick = custom.find(c => c.file === file) || custom[Math.floor(Math.random() * custom.length)];
      if (arg && arg.onPick) { try { arg.onPick(pick.file); } catch (e) { /* optional */ } }
      parts.push({ k: 'pic', pic: pick, x: side > 0 ? -190 : W + 190, y: rnd(0.3, 0.55) * H, vx: side * 120, vy: rnd(-12, 12), rot: rnd(-0.4, 0.4), vr: side * rnd(0.1, 0.3), size: 320, life: 9.2, age: 0 });
    },
    cat(o) { parts.push({ k: 'cat', y: rnd(0.42, 0.5) * H, life: o && o.destroy ? 12 : 5.6, age: 0, destroy: !!(o && o.destroy), onHit: o && o.onHit, onBoom: o && o.onBoom, onHead: o && o.onHead }); },      // a giant cat gives the globe a push
    invaders() { parts.push({ k: 'inv', y: 0.29 * H, life: 8.2, age: 0 }); },           // little invaders march across the sky
    cows() {                   // a mother ship hovers over the globe and drops the cows back down to Earth
      const side = Math.random() < 0.5 ? 1 : -1, cows = [];
      for (let i = 0; i < 4; i++) cows.push({ bal: i === 1 || (i === 3 && Math.random() < 0.5), at: 2.0 + i * 0.75, dx: (i - 1.5) * 0.085 * W + rnd(-0.015, 0.015) * W, ph: rnd(0, TAU), done: false });
      parts.push({ k: 'mom', side, cows, life: 9.4, age: 0 });
    },
    disco() { parts.push({ k: 'disco', hue: rnd(0, 360), life: 6.6, age: 0 }); }        // disco time: a mirror ball and coloured lights
  };
  // ---- events on the globe that have nothing to do with the points ----
  const ambient = {
    ufo(x, y) { parts.push({ k: 'ufo', x: x - 0.75 * W, y: y - 0.3 * H, tx: x, ty: y - 0.075 * H, gy: y, life: 3.9, age: 0 }); },
    whale(x, y) {              // a whale jumps out of the sea
      emoji('\u{1F40B}', x, y + 10, { vy: -430, vx: rnd(-60, 60), g: 900, drag: 0.1, life: 1.05, size: 70, vr: rnd(-1.6, 1.6), rot: -0.3 });
      burst(x, y, 14, 260, '#cfeeff', { g: 520, life: rnd(0.4, 0.8), size: 3 });
      later(950, () => { burst(x, y, 18, 300, '#cfeeff', { g: 560, life: rnd(0.4, 0.8), size: 3 }); parts.push({ k: 'ring', x, y, life: 0.7, age: 0, size: 60, color: '#dff6ff' }); });
    },
    volcano(x, y) {            // a volcano spits fire
      emoji('\u{1F30B}', x, y, { life: 2.4, size: 58 });
      for (let i = 0; i < 16; i++) later(200 + i * 85, () => { spark(x + rnd(-6, 6), y - 22, rnd(-150, 150), rnd(-640, -330), { g: 900, drag: 0.4, life: rnd(0.8, 1.3), color: pick(['#ff5a1a', '#ffb347', '#ffe066']), size: rnd(3, 6) }); if (i % 3 === 0) flash(x, y - 26, 60, '#ff8a3a', 0.25); });
    },
    lightning(x, y) {          // a thunderstorm: two bolts
      for (let i = 0; i < 2; i++) later(i * 260, () => {
        const pts = [[x + rnd(-0.06, 0.06) * W, y - 0.16 * H]];
        for (let k = 1; k <= 6; k++) pts.push([pts[0][0] + (x - pts[0][0]) * k / 6 + (k < 6 ? rnd(-16, 16) : 0), pts[0][1] + (y - pts[0][1]) * k / 6]);
        parts.push({ k: 'bolt', pts, life: 0.3, age: 0, w: 0.5 }); flash(x, y, 70, '#cfe6ff', 0.25);
      });
    }
  };

  function drawParticle(p, dt, u) {
    if (p.k === 'spark') {
      const px = p.x, py = p.y, f = Math.exp(-p.drag * dt);
      p.vx *= f; p.vy = p.vy * f + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.min(1, (1 - u) * 1.6);
      g.strokeStyle = p.color; g.lineWidth = p.size * (1 - 0.5 * u); g.lineCap = 'round';
      g.beginPath(); g.moveTo(px - p.vx * p.tail, py - p.vy * p.tail); g.lineTo(p.x, p.y); g.stroke();
    } else if (p.k === 'gift') {      // a present with three balloons floats down onto the globe and bursts into sparkles when it lands
      const e = Math.min(1, p.age / (p.life * 0.92)), x = p.x0 + (p.tx - p.x0) * (1 - Math.pow(1 - e, 2)) + Math.sin(p.age * 1.9 + p.ph) * 12 * (1 - e), y = p.y0 + (p.ty - p.y0) * e;
      const sc = (1 - 0.5 * e) * p.size, inf = Math.min(1, Math.max(0, (p.age - 0.25) / 0.5)), a = Math.min(1, p.age * 8) * (u > 0.93 ? Math.max(0, (1 - u) / 0.07) : 1), sw = Math.sin(p.age * 1.9 + p.ph) * 0.1;
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = a;
      const gy = y, by = y - 78 * sc * inf;
      for (let j = -1; j <= 1; j++) {
        const bx = x + j * 26 * sc * inf, byy = by - (j === 0 ? 16 : 0) * sc, r = 19 * sc * inf;
        g.strokeStyle = '#ffffffaa'; g.lineWidth = Math.max(1, 1.5 * sc); g.beginPath(); g.moveTo(x, gy - 18 * sc); g.lineTo(bx, byy + r); g.stroke();
        if (r > 0.5) { const gr = g.createRadialGradient(bx - r * 0.35, byy - r * 0.35, r * 0.1, bx, byy, r * 1.05); gr.addColorStop(0, '#ffffffee'); gr.addColorStop(0.35, p.cols[j + 1]); gr.addColorStop(1, '#00000055'); g.fillStyle = gr; g.beginPath(); g.ellipse(bx, byy, r * 0.82, r, 0, 0, TAU); g.fill(); }
      }
      { const s = 56 * sc * 1.26, pic = giftPic(p.hue); g.save(); g.translate(x, gy); if (sw) g.rotate(sw); g.drawImage(pic, -s / 2, -s / 2, s, s); g.restore(); }
      if (!p.landed && u > 0.9) { p.landed = true; burst(x, gy, 14, 170, () => pick(TRAIL_COL), { g: 160, life: rnd(0.5, 1.0), size: rnd(1.8, 3.6) }); flash(x, gy, 54 * p.size, '#ffe9a0', 0.45); }
    } else if (p.k === 'twinkle') {      // a four-pointed star that glows and flickers
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      const tw = 0.5 + 0.5 * Math.sin(p.age * p.fr + p.ph), s = p.size * (1 - 0.4 * u), gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, s * 1.7);
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.min(1, (1 - u) * 2) * (0.35 + 0.65 * tw);
      gr.addColorStop(0, p.color); gr.addColorStop(1, '#0000'); g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y, s * 1.7, 0, TAU); g.fill();
      g.fillStyle = '#ffffff'; g.beginPath();
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 - Math.PI / 2, rr = i % 2 ? s * 0.28 : s * 1.5; g[i ? 'lineTo' : 'moveTo'](p.x + Math.cos(a) * rr, p.y + Math.sin(a) * rr); }
      g.closePath(); g.fill();
    } else if (p.k === 'rect') {
      const f = Math.exp(-p.drag * dt);
      p.vx *= f; p.vy = p.vy * f + p.g * dt; p.x += p.vx * dt + Math.sin(p.age * 7 + p.rot) * 0.6; p.y += p.vy * dt; p.rot += p.vr * dt;
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = Math.min(1, (1 - u) * 3);
      g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.scale(1, Math.cos(p.age * 9 + p.rot));     // flutters
      g.fillStyle = p.color; g.fillRect(-p.size / 2, -p.size * 0.32, p.size, p.size * 0.64);
      g.restore();
    } else if (p.k === 'emoji') {
      const f = Math.exp(-p.drag * dt);
      p.vx *= f; p.vy = p.vy * f + p.g * dt; p.x += (p.vx + Math.cos(p.age * 3 + p.ph) * p.sway) * dt; p.y += (p.vy + Math.cos(p.age * 2.2 + p.ph) * p.wave) * dt; p.rot += p.vr * dt;
      if (p.glitter) {
        for (let i = 0; i < 2; i++) spark(p.x + rnd(-14, 26), p.y + rnd(-6, 22), rnd(-20, 70), rnd(10, 100), { g: 70, drag: 1.2, life: rnd(0.5, 1.15), color: pick(['#fff6c8', '#ffffff', '#ffd84a', '#ffe9a0', '#bfe4ff']), size: rnd(1.6, 4.2), tail: 0.004 });
        if (Math.random() < 0.09) emoji('\u2728', p.x + rnd(0, 30), p.y + rnd(-8, 20), { vy: rnd(15, 50), life: rnd(0.6, 1.0), size: rnd(16, 30), vr: rnd(-2, 2) });
      }
      if (p.bounceY != null && p.y > p.bounceY && p.vy > 0) { p.y = p.bounceY; p.vy *= -0.5; p.vr *= 0.6; if (Math.abs(p.vy) < 60) p.bounceY = null, p.g = 0, p.vy = 0, p.vx = 0; }
      if (p.trail) for (let i = 0; i < 3; i++) spark(p.x + rnd(-8, 8), p.y + 30, rnd(-60, 60), rnd(150, 380), { g: 0, life: rnd(0.25, 0.5), color: pick(['#ffd84a', '#ff8a3a', '#ffffff']), size: rnd(3, 6) });
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = Math.min(1, u * 8, (1 - u) * 3.5);
      const s = p.size * (1 + p.grow * u);
      drawEmoji(p.ch, p.x, p.y, s, p.rot);
    } else if (p.k === 'flash') {
      const r = p.size * (0.3 + 0.7 * u), gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
      gr.addColorStop(0, p.color); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = 1 - u; g.fillStyle = gr;
      g.beginPath(); g.arc(p.x, p.y, r, 0, TAU); g.fill();
    } else if (p.k === 'screen') {
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = (1 - u) * 0.35; g.fillStyle = '#cfe0ff'; g.fillRect(0, 0, W, H);
    } else if (p.k === 'bolt') {
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = 1 - u * u; g.lineJoin = 'round'; g.lineCap = 'round';
      for (const [w, col] of [[16, '#3d7bff'], [7, '#9fd0ff'], [2.5, '#ffffff']]) {
        g.strokeStyle = col; g.lineWidth = w * (p.w || 1); g.beginPath(); p.pts.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.stroke();
      }
    } else if (p.k === 'dust') {      // a soft earth-coloured cloud that grows and drifts around the country
      p.vy += (p.g || 0) * dt; p.ox += p.vx * dt; p.oy += p.vy * dt; p.vx *= Math.exp(-0.8 * dt); p.vy *= Math.exp(-0.8 * dt);
      const q = globe.screenPos(p.id); if (!q || !q.visible) return;      // (fixed to the country: its position and size on the screen now)
      const kk = Math.max(0.2, (q.topY != null ? (q.y - q.topY) * H : p.rad0) / p.rad0); p.x = q.x * W + p.ox * kk; p.y = q.y * H + p.oy * kk;
      const r = p.size * (0.55 + 0.9 * Math.min(1, p.age / (p.life * 0.8))), a = Math.min(1, p.age * 6) * Math.pow(1 - u, 1.3) * p.al;
      g.globalCompositeOperation = p.add ? 'lighter' : 'source-over'; g.globalAlpha = a;
      const gr = g.createRadialGradient(p.x, p.y, r * 0.1, p.x, p.y, r);
      gr.addColorStop(0, p.color + 'ff'); gr.addColorStop(0.6, p.color + 'cc'); gr.addColorStop(1, p.color + '00');
      g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y, r, 0, TAU); g.fill();
    } else if (p.k === 'lfx') {      // extra optical actions on a rising country: they are fixed to the country (they follow it when the camera moves)
      const q = p.id ? globe.screenPos(p.id) : null; if (p.id && (!q || !q.visible)) return;
      const cx = q ? q.x * W : 0, cy = q ? q.y * H : 0, kk = q ? Math.max(0.2, (q.topY != null ? (q.y - q.topY) * H : p.rad0) / p.rad0) : 1, rad = (p.rad0 || 40) * kk;
      g.globalCompositeOperation = 'lighter';
      if (p.t === 'ring') { const r = rad * (0.5 + 1.7 * u); g.globalAlpha = (1 - u) * 0.9; g.strokeStyle = p.c; g.lineWidth = Math.max(1.5, 9 * (1 - u)); g.beginPath(); g.ellipse(cx, cy, r, r * 0.82, 0, 0, TAU); g.stroke(); }
      else if (p.t === 'flash') { const gr = g.createRadialGradient(cx, cy, 0, cx, cy, rad * 1.5); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.globalAlpha = Math.pow(1 - u, 2) * 0.8; g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, rad * 1.5, 0, TAU); g.fill(); }
      else if (p.t === 'beam') { const w = rad * (1.0 - 0.4 * u), gr = g.createLinearGradient(0, 0, 0, cy); gr.addColorStop(0, 'rgba(255,240,170,0)'); gr.addColorStop(1, 'rgba(255,240,170,0.85)'); g.globalAlpha = u < 0.2 ? u / 0.2 : (1 - u) / 0.8; g.fillStyle = gr; g.fillRect(cx - w / 2, 0, w, cy + rad * 0.3); g.fillStyle = 'rgba(255,255,255,0.6)'; g.fillRect(cx - w * 0.15, 0, w * 0.3, cy + rad * 0.3); }
      else if (p.t === 'scan') { const y = cy - rad + 2 * rad * u, hh = rad * 0.22, gr = g.createLinearGradient(0, y - hh, 0, y + hh); gr.addColorStop(0, 'rgba(80,230,255,0)'); gr.addColorStop(0.5, 'rgba(120,240,255,0.9)'); gr.addColorStop(1, 'rgba(80,230,255,0)'); g.globalAlpha = Math.sin(Math.PI * u) * 0.9; g.fillStyle = gr; g.fillRect(cx - rad * 1.15, y - hh, rad * 2.3, hh * 2); g.strokeStyle = 'rgba(200,255,255,0.9)'; g.lineWidth = 2; g.beginPath(); g.moveTo(cx - rad * 1.15, y); g.lineTo(cx + rad * 1.15, y); g.stroke(); }
      else if (p.t === 'cracks') { g.globalAlpha = u < 0.3 ? 1 : (1 - u) / 0.7; g.strokeStyle = '#ff9a2a'; g.lineWidth = 1 + 3 * (1 - u); g.lineCap = 'round'; for (const pl of p.lines) { g.beginPath(); pl.forEach(([dx, dy], i) => { const px = cx + dx * kk, py = cy + dy * kk; if (i) g.lineTo(px, py); else g.moveTo(px, py); }); g.stroke(); } }
      else if (p.t === 'bolt') { if (p.age < p.delay) return; const fl = Math.random() < 0.7 ? 1 : 0.35; g.globalAlpha = fl * (1 - u); g.lineJoin = 'round'; g.strokeStyle = '#6fa8ff'; g.lineWidth = 9; g.beginPath(); p.pts.forEach(([px, py], i) => { if (i) g.lineTo(px, py); else g.moveTo(px, py); }); g.stroke(); g.strokeStyle = '#ffffff'; g.lineWidth = 2.5; g.stroke(); }
    } else if (p.k === 'bubble') {
      p.x += (p.vx + Math.sin(p.age * 4 + p.ph) * 40) * dt; p.y += p.vy * dt;
      const r = p.size * (0.6 + 0.4 * Math.min(1, u * 4));
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.85;
      const gr = g.createRadialGradient(p.x - r * 0.3, p.y - r * 0.3, r * 0.1, p.x, p.y, r);
      gr.addColorStop(0, 'rgba(255,255,255,0.75)'); gr.addColorStop(0.35, `hsla(${p.hue},90%,75%,0.10)`); gr.addColorStop(0.92, `hsla(${p.hue + 80},90%,70%,0.45)`); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y, r, 0, TAU); g.fill();
      if (u > 0.93 && !p.popped) { p.popped = true; burst(p.x, p.y, 8, 170, '#dff4ff', { g: 200, life: 0.3, size: 1.8 }); }
    } else if (p.k === 'ring') {
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = 1 - u; g.strokeStyle = p.color; g.lineWidth = 6 * (1 - u) + 1;
      g.beginPath(); g.ellipse(p.x, p.y, p.size * u, p.size * u * (p.round ? 1 : 0.5), 0, 0, TAU); g.stroke();
    } else if (p.k === 'ufo') {
      // comes in from far outside and flies deep down to the globe (it gets smaller), hovers low with a thin beam, pulls up a cow, leaves
      const inn = Math.min(1, p.age / 1.15), out = Math.max(0, (p.age - 3.1) / 0.8), e = 1 - Math.pow(1 - inn, 3);
      const sc = 1.6 - 0.85 * e + out * out * 1.1;       // far from the globe = near the viewer = bigger
      const ux = p.x + (p.tx - p.x) * e + out * out * W * 0.9, uy = p.y + (p.ty - p.y) * e + Math.sin(p.age * 6) * 4 * sc - out * out * H * 0.3;
      const beam = Math.max(0, Math.min(1, (p.age - 1.2) / 0.25)) * (1 - Math.min(1, out * 5));
      if (beam > 0) {
        const gr = g.createLinearGradient(0, uy, 0, p.gy);
        gr.addColorStop(0, 'rgba(160,255,190,0.8)'); gr.addColorStop(1, 'rgba(160,255,190,0.1)');
        g.globalCompositeOperation = 'lighter'; g.globalAlpha = beam * (0.8 + 0.2 * Math.sin(p.age * 30)); g.fillStyle = gr;
        g.beginPath(); g.moveTo(ux - 9, uy + 6); g.lineTo(ux + 9, uy + 6); g.lineTo(ux + 30, p.gy + 6); g.lineTo(ux - 30, p.gy + 6); g.closePath(); g.fill();
        const cu = Math.max(0, Math.min(1, (p.age - 1.45) / 1.45));      // the cow travels up the beam
        g.globalCompositeOperation = 'source-over'; g.globalAlpha = beam * (1 - cu * cu * 0.9);
        if (!drawExtra('cow', ux, p.gy + (uy + 12 - p.gy) * cu, 24 - 10 * cu, p.age * 5)) drawEmoji('\u{1F404}', ux, p.gy + (uy + 12 - p.gy) * cu, 24 - 10 * cu, p.age * 5);
      }
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = Math.min(1, p.age * 4);
      if (!drawExtra('ufo', ux, uy, 66 * sc, Math.sin(p.age * 5) * 0.1 + out * 0.6)) drawEmoji('\u{1F6F8}', ux, uy, 66 * sc, Math.sin(p.age * 5) * 0.1 + out * 0.6);
    } else if (p.k === 'pic') {
      p.x += p.vx * dt; p.y += (p.vy + Math.sin(p.age * 0.9) * 12) * dt; p.rot += p.vr * dt;
      const h = p.size * (scales[p.pic.file] || 1), w = h * p.pic.width / p.pic.height;
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = Math.min(1, u * 12, (1 - u) * 12);
      if (p.pic.file === 'santa') santaTrail(p, w, h, dt);      // (drawn before the picture: the sparkles sit behind the sleigh)
      if (p.pic.file === 'santa' && santaHidden) { drawn.push({ name: p.pic.file, x: p.x, y: p.y, w: 0, h: 0 }); return; }      // (the sleigh keeps its place and flies on unseen)
      g.save(); g.translate(p.x, p.y); g.rotate(p.rot);
      const ar = p.pic.width / p.pic.height;
      if (p.pic.file === 'astronaut' && ar > 0.74 && ar < 0.78) drawAstronaut(p, w, h); else if (p.pic.file === 'santa') drawSanta(p, w, h); else g.drawImage(p.pic, -w / 2, -h / 2, w, h);
      g.restore(); drawn.push({ name: p.pic.file, x: p.x, y: p.y, w, h });
    } else if (p.k === 'cat') {
      // the head comes in from the right edge, a paw strikes at the globe, the head leaves again
      const dst = p.destroy;      // the cat that destroys: the paw stays on the globe, burns in, the globe bursts
      const inn = Math.min(1, p.age / 1.6), out = dst ? 0 : Math.max(0, (p.age - 4.2) / 1.0), e = (inn * inn * (3 - 2 * inn)) * (1 - out * out);      // (it glides in slowly and smoothly: it must be seen coming)
      const cx = W + 200 - e * 280, hit = Math.max(0, Math.min(1, (p.age - 1.85) / 0.38)), back = dst ? 0 : Math.max(0, Math.min(1, (p.age - 2.45) / 0.5));
      if (dst && p.age >= 1.6 && !p.headCb) { p.headCb = true; p.onHead && p.onHead(); }      // the head is fully in the picture now
      if (dst && p.age > 2.7 && !p.hitCb) { p.hitCb = true; p.onHit && p.onHit(); }
      if (dst && p.age > 4.4 && !p.boomed) { p.boomed = true; p.onBoom && p.onBoom(); p.life = p.age + 0.6; }
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
      if (!drawExtra('cat_head', cx, p.y + Math.sin(p.age * 2.4) * 8, 300, -0.22 + Math.sin(p.age * 2) * 0.04)) drawBig('\u{1F431}', cx, p.y + Math.sin(p.age * 2.4) * 8, 300, -0.22 + Math.sin(p.age * 2) * 0.04);
      if (dst && p.age > 1.7) {
        // the destroying cat: a huge paw comes in early from the lower right, gets smaller as it reaches into the picture, presses onto the globe, burns in (scorch mark, glowing cracks, sparks) until the globe bursts
        const u = Math.max(0, Math.min(1, (p.age - 1.7) / 1.0)), e = u * u * (3 - 2 * u), tx = W * 0.6, ty = p.y + 40;
        const sz = 430 - 280 * e + (p.age > 1.4 ? -8 * Math.min(1, (p.age - 2.7) / 0.2) : 0), px = tx + (W + 300 - tx) * (1 - e), py = ty + (p.y + 330 - ty) * (1 - e), rot = -0.9 - 0.5 * e;
        const heat = Math.max(0, Math.min(1, (p.age - 2.7) / 1.7));
        if (!p.cracks) { p.cracks = []; for (let i = 0; i < 11; i++) { const a = i / 11 * TAU + rnd(-0.2, 0.2), pts = [], n = 9; let x = 0, y = 0, aa = a; for (let j = 0; j < n; j++) { aa += rnd(-0.5, 0.5); x += Math.cos(aa) * rnd(22, 34); y += Math.sin(aa) * rnd(22, 34); pts.push([x, y]); } p.cracks.push(pts); } }
        if (heat > 0 || p.age > 2.7) {      // scorch mark under the paw
          g.save(); g.globalCompositeOperation = 'source-over'; const sg = g.createRadialGradient(tx - 40, ty, 0, tx - 40, ty, 170 + 60 * heat); sg.addColorStop(0, `rgba(20,6,0,${0.75 * Math.min(1, heat * 3)})`); sg.addColorStop(1, 'rgba(20,6,0,0)'); g.fillStyle = sg; g.beginPath(); g.arc(tx - 40, ty, 240, 0, TAU); g.fill(); g.restore();
        }
        g.globalCompositeOperation = 'source-over'; g.globalAlpha = Math.min(1, (p.age - 1.7) * 6);
        if (!drawExtra('cat_paw', px, py, sz, rot)) drawPaw(px, py, sz, rot);
        g.globalAlpha = 1;
        if (p.age > 2.7) {
          g.save(); g.globalCompositeOperation = 'lighter';
          const gp = g.createRadialGradient(tx - 40, ty, 0, tx - 40, ty, 150 + 70 * heat); gp.addColorStop(0, `rgba(255,${Math.round(230 - 140 * heat)},70,${0.5 + 0.3 * Math.sin(p.age * 14)})`); gp.addColorStop(1, 'rgba(255,60,0,0)'); g.fillStyle = gp; g.beginPath(); g.arc(tx - 40, ty, 230, 0, TAU); g.fill();
          const reach = Math.min(1, heat * 1.15); g.lineCap = 'round'; g.lineJoin = 'round';
          for (const pts of p.cracks) { const m = Math.max(1, Math.floor(pts.length * reach)); for (const [lw, al, col] of [[9, 0.25, '255,90,0'], [3, 0.95, '255,235,170']]) { g.strokeStyle = `rgba(${col},${al * (0.6 + 0.4 * Math.sin(p.age * 18 + pts[0][0]))})`; g.lineWidth = lw; g.beginPath(); g.moveTo(tx - 40, ty); for (let j = 0; j < m; j++) g.lineTo(tx - 40 + pts[j][0], ty + pts[j][1]); g.stroke(); } }
          g.restore();
          if (Math.random() < 0.9) burst(tx - 40 + rnd(-30, 30), ty + rnd(-30, 30), 3, 330 + 200 * heat, '#ffb04a', { g: 220, life: rnd(0.3, 0.8), size: rnd(2, 5) });
          if (Math.random() < 0.35) burst(tx - 40, ty, 1, 90, '#9a8f86', { g: -40, life: rnd(0.8, 1.4), size: rnd(6, 11) });      // smoke
          if (!p.done) { p.done = true; flash(tx - 40, ty, 260, '#ffffff', 0.35); burst(tx - 40, ty, 26, 640, '#fff6c8', { g: 300, life: rnd(0.4, 0.9), size: rnd(3, 6) }); parts.push({ k: 'ring', x: tx - 40, y: ty, life: 0.7, age: 0, size: 70, color: '#ffe9b0' }); }
        }
      } else if (p.age > 1.7 && back < 1) {
        const k = hit * (1 - back), px = cx - 90 - k * 250, py = p.y + 150 - k * 130;
        g.globalAlpha = Math.min(1, (p.age - 1.7) * 8) * (1 - back);
        if (!drawExtra('cat_paw', px, py, 150, -0.9 - k * 0.5)) drawPaw(px, py, 150, -0.9 - k * 0.5);
        if (dst && hit > 0.9) {      // the paw burns into the globe: a glowing print that pulses and gets hotter
          const heat = Math.min(1, (p.age - 1.5) / 1.5), gp = g.createRadialGradient(px - 40, py, 0, px - 40, py, 150 + 40 * heat);
          gp.addColorStop(0, `rgba(255,${Math.round(220 - 120 * heat)},60,${0.55 + 0.3 * Math.sin(p.age * 14)})`); gp.addColorStop(1, 'rgba(255,60,0,0)');
          g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = gp; g.beginPath(); g.arc(px - 40, py, 190, 0, TAU); g.fill(); g.restore(); g.globalAlpha = 1;
          if (Math.random() < 0.5) burst(px - 40, py, 2, 260, '#ffb04a', { g: 200, life: rnd(0.3, 0.7), size: rnd(2, 4) });
        }
        if (hit > 0.9 && !p.done) { p.done = true; flash(px - 40, py, 200, '#ffffff', 0.3); burst(px - 40, py, 16, 520, '#fff6c8', { g: 300, life: rnd(0.4, 0.8), size: rnd(3, 5) }); }
      }
    } else if (p.k === 'inv') {
      // two rows march sideways in steps, drop a little, march back; at the end they zip away
      const step = Math.floor(p.age / 0.42), leg = Math.floor(step / 7), k = step % 7, dir = leg % 2 ? -1 : 1;
      const away = Math.max(0, p.age - 7.1), ox = (dir > 0 ? k : 6 - k) * 30, oy = leg * 26 - away * away * 1900;
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = Math.min(1, p.age * 3);
      for (let r = 0; r < 2; r++) for (let c = 0; c < 5; c++)
        if (!drawExtra(r ? 'invader' : 'alien', 0.14 * W + ox + c * 78, p.y + oy + r * 66, 52, (step % 2 ? 0.12 : -0.12))) drawEmoji(r ? '\u{1F47E}' : '\u{1F47D}', 0.14 * W + ox + c * 78, p.y + oy + r * 66, 52, (step % 2 ? 0.12 : -0.12));
    } else if (p.k === 'mom') {
      // the mother ship glides in from the side, stops over the globe, opens its hatch for each cow and leaves again
      const inn = Math.min(1, p.age / 1.5), out = Math.max(0, (p.age - 7.8) / 1.4), e = 1 - Math.pow(1 - inn, 3);
      const mx = W / 2 + p.side * (1 - e) * W * 0.75 + p.side * out * out * W * 0.9, my = 0.27 * H + Math.sin(p.age * 1.7) * 0.006 * H - out * out * H * 0.05, ms = W * 0.19;
      for (const c of p.cows) {
        const cu = (p.age - c.at) / (c.bal ? 3.4 : 1.5);      // the ones on balloons sink slowly
        if (cu < 0) continue;
        const cx0 = mx + c.dx * 0.4, cy0 = my + ms * 0.2, ty = 0.47 * H, e2 = c.bal ? Math.min(1, cu) : Math.min(1, cu * cu * 0.9 + cu * 0.1), cx = cx0 + (W / 2 + c.dx - cx0) * Math.min(1, cu) + (c.bal ? Math.sin(p.age * 1.6 + c.ph) * 22 * (1 - cu) : 0), cy = cy0 + (ty - cy0) * e2, sc = 1 - 0.8 * Math.min(1, cu);
        if (cu < 1.05) {      // (balloon cows: the same, only slower)
          g.globalCompositeOperation = 'source-over'; g.globalAlpha = Math.min(1, cu * 6) * (cu > 0.97 ? Math.max(0, (1.05 - cu) / 0.08) : 1);
          if (c.bal) {
            const sw = Math.sin(p.age * 1.6 + c.ph) * 0.12;
            g.strokeStyle = '#ffffffaa'; g.lineWidth = 1.5; for (let j = -1; j <= 1; j++) { g.beginPath(); g.moveTo(cx + j * 8 * sc, cy - 20 * sc); g.lineTo(cx + j * 30 * sc, cy - 72 * sc); g.stroke(); }
            for (let j = -1; j <= 1; j++) drawEmoji('\u{1F388}', cx + j * 30 * sc, cy - 84 * sc - (j === 0 ? 14 : 0) * sc, 44 * sc, sw);
            drawEmoji('\u{1F404}', cx, cy, 74 * sc, sw);
          } else drawEmoji('\u{1F404}', cx, cy, 74 * sc, Math.sin(p.age * 5 + c.ph) * 0.5 + cu * 2.4);
        }
        if (!c.done && cu >= 1) { c.done = true; if (!c.bal) burst(cx, ty, 10, 220, '#ffffff', { g: 380, life: rnd(0.3, 0.6), size: 3 }); if (!c.bal) parts.push({ k: 'ring', x: cx, y: ty, life: 0.6, age: 0, size: 46, color: '#e8fbff' }); }
        const hatch = Math.max(0, 1 - Math.abs(p.age - c.at - 0.1) * 3.2);      // light under the ship at the moment a cow drops
        if (hatch > 0) { const hx = mx + c.dx * 0.4; g.globalCompositeOperation = 'lighter'; g.globalAlpha = hatch * 0.7; g.fillStyle = '#b8ffd0'; g.beginPath(); g.moveTo(hx - 10, my + ms * 0.22); g.lineTo(hx + 10, my + ms * 0.22); g.lineTo(hx + 36, my + ms * 0.62); g.lineTo(hx - 36, my + ms * 0.62); g.closePath(); g.fill(); }
      }
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = Math.min(1, p.age * 3);
      // flying: it leans into the direction of travel, bobs up and down, shakes a little, glows under the hull and blows sparks out of its engines
      const dmx = p.pmx == null ? 0 : mx - p.pmx; p.pmx = mx; p.lean = (p.lean || 0) + ((Math.max(-1, Math.min(1, dmx / (W * 0.012))) * 0.2) - (p.lean || 0)) * Math.min(1, dt * 6);
      const bob = Math.sin(p.age * 3.1) * 0.011 * H, rot = p.lean + Math.sin(p.age * 2.3) * 0.045 + Math.sin(p.age * 17) * 0.006, my2 = my + bob, sq = 1 + Math.sin(p.age * 6.2) * 0.018;
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = (0.32 + 0.14 * Math.sin(p.age * 9)) * Math.min(1, p.age * 3);
      { const gx = mx, gy = my2 + ms * 0.3, gr = g.createRadialGradient(gx, gy, 0, gx, gy, ms * 0.62); gr.addColorStop(0, '#b8ffd8'); gr.addColorStop(0.5, '#4bd6a0'); gr.addColorStop(1, '#0000'); g.fillStyle = gr; g.save(); g.translate(gx, gy); g.scale(1.4, 0.55); g.translate(-gx, -gy); g.beginPath(); g.arc(gx, gy, ms * 0.62, 0, TAU); g.fill(); g.restore(); }
      if (Math.random() < 0.7) { const ex = mx - Math.sign(dmx || p.side) * ms * 0.42, sd = Math.sign(dmx || 0); spark(ex + rnd(-6, 6), my2 + ms * 0.22, -sd * rnd(30, 150), rnd(20, 120), { g: 120, drag: 1.4, life: rnd(0.35, 0.8), color: pick(['#b8ffd8', '#7affc0', '#ffffff', '#ffe14a']), size: rnd(2, 4), tail: 0.01 }); }
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = Math.min(1, p.age * 3);
      g.save(); g.translate(mx, my2); g.scale(1 / sq, sq); g.translate(-mx, -my2);
      if (!drawExtra('ufo_drop', mx, my2, ms, rot) && !drawExtra('ufo', mx, my2, ms, rot)) drawEmoji('\u{1F6F8}', mx, my2, ms, rot);
      g.restore();
    } else if (p.k === 'disco') {
      const dn = Math.min(1, p.age / 0.9), up = Math.max(0, (p.age - 5.7) / 0.9), e = (1 - Math.pow(1 - dn, 3)) - up * up;
      const bx = W / 2, by = -90 + e * (0.245 * H + 90), on = Math.max(0, Math.min(1, (p.age - 0.8) / 0.4)) * (1 - Math.min(1, up * 3));
      if (on > 0) {
        g.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 7; i++) {
          const a = Math.PI / 2 + Math.sin(p.age * (1.1 + i * 0.17) + i * 2.1) * 0.75, len = 760, wd = 0.07;
          const col = `hsl(${(p.hue + i * 51 + p.age * 40) % 360} 100% 60%)`;
          const gr = g.createLinearGradient(bx, by, bx + Math.cos(a) * len, by + Math.sin(a) * len);
          gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
          g.globalAlpha = on * 0.34; g.fillStyle = gr;
          g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + Math.cos(a - wd) * len, by + Math.sin(a - wd) * len); g.lineTo(bx + Math.cos(a + wd) * len, by + Math.sin(a + wd) * len); g.closePath(); g.fill();
          // a spot of light wanders over the globe
          g.globalAlpha = on * 0.4; g.fillStyle = col; g.beginPath(); g.ellipse(bx + Math.cos(a) * 430, by + Math.sin(a) * 430, 38, 26, a, 0, TAU); g.fill();
        }
      }
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
      g.strokeStyle = '#9aa3b8'; g.lineWidth = 3; g.beginPath(); g.moveTo(bx, -10); g.lineTo(bx, by - 50); g.stroke();
      g.save(); g.translate(bx, by); g.rotate(Math.sin(p.age * 1.3) * 0.12); g.drawImage(discoBall(), -56, -56, 112, 112); g.restore();
      if (on > 0 && Math.random() < 0.3) { const a = Math.random() * TAU; spark(bx + Math.cos(a) * 50, by + Math.sin(a) * 50, Math.cos(a) * 60, Math.sin(a) * 60, { g: 0, life: 0.35, color: '#ffffff', size: 2.5 }); }
    }
  }

  return {
    /** kind: one of HIT_EFFECTS, 'mix' (a different one each time) or 'off' */
    play(kind, id) {
      if (kind === 'off') return null;
      if (id === 'XAT') kind = 'bubbles';      // Atlantis always bubbles, and only Atlantis
      else if (kind === 'mix' || !HIT_EFFECTS.includes(kind)) { kind = HIT_EFFECTS[mixIndex]; mixIndex = (mixIndex + 1) % HIT_EFFECTS.length; }
      const fn = effects[kind], p = globe.screenPos(id);
      if (!fn || !p || !p.visible) return null;
      fn(id, p.x * W, p.y * H);
      return kind;
    },
    /** dark earth-coloured dust clouds all around a country that shoots up (on top of the chosen effect) */
    /** puffs of dust that come out of the glowing rim at the SIDES of a country (the earth under it is pushed out); v = 1..10 (a style), see DUSTS */
    /** which: ring, wave, flash, beam, scan, cracks, sparks, glitter, lightning (the rim blink and the breathing are done by the globe itself) */
    landFx(id, which) {
      const p = globe.screenPos(id); if (!p || !p.visible) return;
      const cx = p.x * W, cy = p.y * H, rad = Math.max(14, (p.topY != null ? (p.y - p.topY) * H : 40)), base = { id, rad0: rad, age: 0 };
      if (which === 'ring') parts.push({ ...base, k: 'lfx', t: 'ring', life: 1.1, c: '#ffe9a8' });
      else if (which === 'wave') for (let i = 0; i < 3; i++) later(i * 150, () => parts.push({ ...base, k: 'lfx', t: 'ring', life: 1.25, c: 'hsl(' + (i * 120 + 20) + ' 100% 60%)' }));
      else if (which === 'flash') parts.push({ ...base, k: 'lfx', t: 'flash', life: 0.55 });
      else if (which === 'beam') parts.push({ ...base, k: 'lfx', t: 'beam', life: 1.2 });
      else if (which === 'scan') parts.push({ ...base, k: 'lfx', t: 'scan', life: 1.3 });
      else if (which === 'cracks') {
        const lines = globe.outline(id, 9).map(o => { let x = o.x * W - cx, y = o.y * H - cy; const pl = [[x, y]]; for (let i = 0; i < 4; i++) { x = x * 0.82 + rnd(-8, 8); y = y * 0.82 + rnd(-8, 8); pl.push([x, y]); } return pl; });
        parts.push({ ...base, k: 'lfx', t: 'cracks', life: 1.4, lines });
      }
      else if (which === 'sparks') for (let w = 0; w < 3; w++) later(w * 160, () => { for (const o of globe.outline(id, 14)) { const sp = rnd(80, 240); spark(o.x * W, o.y * H, o.ox * sp, o.oy * sp - 40, { color: pick(['#fff3b0', '#ffd84a', '#ffffff']), g: 320, drag: 1.4, life: rnd(0.5, 1.0), size: rnd(2.5, 4.2) }); } });
      else if (which === 'glitter') for (let i = 0; i < 44; i++) later(i * 28, () => { const a = rnd(0, TAU), d = Math.sqrt(Math.random()) * rad * 0.9; spark(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.8, rnd(-18, 18), rnd(-90, -30), { color: pick(['#ffffff', '#ffe98a', '#ffd84a']), g: -20, drag: 1.0, life: rnd(1.0, 1.8), size: rnd(3, 5.5), tail: 0 }); });
      else if (which === 'lightning') for (let k = 0; k < 3; k++) {
        const o = globe.outline(id, 1)[0]; if (!o) continue;
        const tx = o.x * W, ty = o.y * H, pts = [[tx + rnd(-70, 70), 0]]; for (let i = 1; i < 8; i++) pts.push([tx + (pts[0][0] - tx) * (1 - i / 8) + rnd(-26, 26), ty * i / 8 + rnd(-10, 10)]); pts.push([tx, ty]);
        parts.push({ k: 'lfx', t: 'bolt', rad0: rad, age: 0, life: 0.45, delay: k * 0.22, pts });
      }
    },
    dust(id, v = 1) {
      const d = DUSTS[(Math.max(1, Math.min(DUSTS.length, +v || 1))) - 1];
      // the country is pushed up out of the ground: while it rises, puffs come out of its rim all around (the outline is taken where it is NOW), start a little outside and travel away from it.
      // They are fixed to the country: they stay where they came out when the camera moves (every puff is kept as a distance from the middle of the country).
      for (let w = 0; w < d.waves * 3; w++) later(w * d.gap * 0.45, () => {
        const p = globe.screenPos(id); if (!p || !p.visible) return;
        const cx = p.x * W, cy = p.y * H, rad = Math.max(12, (p.topY != null ? (p.y - p.topY) * H : 40)), sz = Math.max(5, Math.min(26, rad * 0.3)) * d.size, sp0 = Math.max(24, Math.min(120, rad * 0.9)) * d.speed;
        for (const o of globe.outline(id, Math.ceil(d.n * 0.6))) {
          const sp = sp0 * rnd(0.5, 1.2), off = sz * 0.9, px = o.x * W + o.ox * off, py = o.y * H + o.oy * off;
          parts.push({ k: 'dust', id, rad0: rad, ox: px - cx, oy: py - cy, vx: o.ox * sp, vy: o.oy * sp + d.rise, g: d.g, add: d.add, life: rnd(d.life[0], d.life[1]), age: 0, size: sz * rnd(0.7, 1.3), al: rnd(0.75, 1) * d.al, color: pick(d.cols) });
          if (d.chunks && Math.random() < d.chunks) spark(px, py, o.ox * sp * 1.6, o.oy * sp * 1.6 - 60, { color: pick(d.cols), g: 700, drag: 1.2, life: rnd(0.5, 1.0), size: rnd(3, 6) * d.size });
          if (d.embers && Math.random() < d.embers) spark(px, py, o.ox * sp * 1.2, o.oy * sp * 1.2 - 90, { color: pick(['#ffb347', '#ff7a1a', '#ffe08a']), g: -60, drag: 1.0, life: rnd(0.6, 1.3), size: rnd(2, 3.6) });
        }
      });
    },
    /** an event at a place on the globe (longitude, latitude); returns false when the place is not in the picture */
    ambient(kind, lng, lat) {
      const fn = ambient[kind], p = globe.project(lng, lat);
      if (!fn || !p.visible) return false;
      fn(p.x * W, p.y * H); return true;
    },
    /** kind: 'astronaut', 'santa', 'cat', 'invaders', 'cows' or 'disco' */
    sky(kind, opt) { loading.then(() => { if (sky[kind]) sky[kind](opt); loading = Promise.all([loadExtras(), loadCustom()]); }); },      // (changed pictures are picked up in the background)
    reloadExtras() { loading = Promise.all([loadExtras(), loadCustom()]); },
    hasCustom: () => custom.length > 0,
    setScale(n, s) { scales[n] = s; if (Math.abs(s - 1) < 0.01) delete scales[n]; },
    getScale: n => scales[n] || 1,
    setFace, setSpeed,
    setScales(o) { scales = o && typeof o === 'object' ? o : {}; },
    /** the special pictures that are on the screen now, in pixels of the picture shown in the window (for the red frames) */
    extraBoxes() { const k = hud.clientWidth / W; return drawn.map(d => ({ name: d.name, left: (d.x - d.w / 2) * k, top: (d.y - d.h / 2) * k, width: d.w * k, height: d.h * k })); },
    /** a letter bursts into sparks of many colours */
    popRainbow(xf, yf) {
      const x = xf * W, y = yf * H;
      flash(x, y, 150, '#ffffff', 0.3);
      parts.push({ k: 'ring', x, y, life: 0.45, age: 0, size: 120, color: '#ffffff', round: true });
      for (let i = 0; i < 26; i++) { const a = Math.random() * TAU, sp = 240 + Math.random() * 620; spark(x, y, Math.cos(a) * sp, Math.sin(a) * sp - 120, { color: `hsl(${Math.floor(Math.random() * 360)} 100% 62%)`, g: 620, drag: 1.5, life: rnd(0.6, 1.15), size: rnd(3.5, 7), tail: 0.02 }); }
      for (let i = 0; i < 5; i++) { const a = Math.random() * TAU, sp = rnd(200, 520); parts.push({ k: 'rect', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 260, g: 900, drag: 1.4, life: rnd(0.9, 1.4), age: 0, size: rnd(10, 16), rot: rnd(0, TAU), vr: rnd(-12, 12), color: `hsl(${Math.floor(Math.random() * 360)} 100% 60%)` }); }
    },
    /** sparks at a place of the picture (0..1), e.g. for letters that burst */
    pop(xf, yf, color, n = 14) { flash(xf * W, yf * H, 110, color, 0.35); burst(xf * W, yf * H, n, 520, color, { g: 500, life: rnd(0.5, 0.9), size: rnd(3, 6) }); },
    count: () => parts.length,
    update(dt) {
      const now = performance.now();
      for (let i = timers.length - 1; i >= 0; i--) if (timers[i].at <= now) { const t = timers[i]; timers.splice(i, 1); t.fn(); }
      speedA += ((speedTarget) - speedA) * Math.min(1, dt * 3);      // the speed streaks fade in while the globe gets faster and fade out when it slows down
      if (!parts.length && speedA < 0.02) { if (dirty) { g.clearRect(0, 0, W, H); dirty = false; drawn.length = 0; } return; }
      g.clearRect(0, 0, W, H); dirty = true; drawn.length = 0;
      if (speedA >= 0.02) drawSpeed(dt);
      let catP = null;      // the lucky cat is drawn LAST: nothing can cover it
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i]; if (p.k === 'cat') { catP = p; continue; }
        p.age += dt;
        const u = p.age / p.life;
        if (u >= 1) { parts.splice(i, 1); p.onEnd && p.onEnd(p); continue; }
        drawParticle(p, dt, u);
      }
      if (catP) { catP.age += dt; const u = catP.age / catP.life; if (u >= 1) { const k = parts.indexOf(catP); if (k >= 0) parts.splice(k, 1); catP.onEnd && catP.onEnd(catP); } else drawParticle(catP, dt, u); }
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    },
    clear() { parts.length = 0; timers.length = 0; },
    /** hides everything of this layer (while the maw is there, nothing may cover its head) */
    setSantaHidden(on) { santaHidden = !!on; },
    setHidden(on) { cv.style.visibility = on ? 'hidden' : ''; }
  };
}
