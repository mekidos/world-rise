// The mascot: a cartoon globe with a face and gloved hands in the game window. The pictures are single parts
// (assets/mascot: globe, 12 eye pairs, 12 mouths, 8 hands) that are put together here, so there are many combinations.
// Its mouth follows the loudness of the voice (src/mascot-audio.js); every new sentence gets its own mood (eyes, a hand
// gesture, a closing smile), never the same twice in a row. It blinks, looks around, breathes, nods and hops.
// Cheap to run: the canvas is drawn again only when something in it changes; breathing, nodding and hopping are a CSS
// transform (done by the compositor). When the mascot is off, the loop stops completely.
// Settings (config.json "moderatorMascot"): { on, size (50..200 %), thresh (0..1), x, y (position of the bottom right
// corner, in % of the window; empty = standard place), oldVoice }. While the game is paused (or in the edit mode) it can be
// dragged with the mouse; mouse wheel = size, arrow keys = fine steps, double click = standard place and size.
import { createMascotAudio } from './mascot-audio.js';

const BASE = 200;      // px at 100 % (room for the hands beside the globe)
const U = 700;         // the drawing is laid out in 700 x 700 units
const EYES = { open: 0, half: 1, shut: 2, happy: 3, left: 4, right: 5, up: 6, wink: 7, wow: 8, stars: 9, proud: 10, squeeze: 11 };
const CAN_BLINK = [0, 4, 5, 6, 8, 10];
const HAND = { wave: 0, thumb: 1, point: 2, clap: 3, palm: 4, victory: 5, fist: 6, heart: 7 };
// mouths: 0 shut, 1 big smile, 2 slightly open, 3 half, 4 wide, 5 laughing, 6 O, 7 U, 8 E (teeth), 9 F, 10 surprised, 11 tongue
const MOUTHS = { low: [2, 7, 9], mid: [3, 8, 6, 2, 9], high: [4, 5, 3, 6, 10] };
const MOODS = {
  hello: { eyes: [EYES.open, EYES.happy, EYES.wink], hands: [HAND.wave, HAND.wave, HAND.victory, HAND.palm], end: [1] },
  thanks: { eyes: [EYES.stars, EYES.happy, EYES.squeeze], hands: [HAND.heart, HAND.thumb, HAND.clap], end: [1, 11] },
  news: { eyes: [EYES.proud, EYES.open, EYES.wow], hands: [HAND.point, HAND.fist, HAND.palm], end: [1, 0] },
  cheer: { eyes: [EYES.happy, EYES.squeeze, EYES.stars], hands: [HAND.clap, HAND.victory, HAND.fist, HAND.thumb], end: [1, 11] },
  talk: { eyes: [EYES.open, EYES.up, EYES.proud, EYES.left, EYES.right, EYES.wow], hands: [HAND.palm, HAND.point, HAND.thumb, null, null], end: [0, 1] },
};
const KIND_MOOD = { welcome: 'hello', botGreeting: 'hello', test: 'hello', gift: 'thanks', bigGift: 'thanks', rose: 'thanks', botThanks: 'thanks', follow: 'thanks',
  country: 'news', botCountry: 'news', lead: 'news', score: 'news', almost: 'news', start: 'cheer', end: 'cheer' };

const load = name => { const i = new Image(); i.src = 'assets/mascot/' + name + '.webp'; return i; };

export function createMascot({ isActive, isEditing, onMoved }) {
  let cfg = { on: true, size: 100, thresh: 0.1, x: null, y: null, oldVoice: false };
  // oldVoice: the mascot is also shown without the AI moderator and talks with the old speech output (bots included)
  const audio = createMascotAudio(() => cfg.oldVoice === true);
  const img = { globe: load('globe'), eyes: [], mouth: [], hand: [] };
  for (let i = 0; i < 12; i++) { img.eyes.push(load('eyes' + i)); img.mouth.push(load('mouth' + i)); }
  for (let i = 0; i < 8; i++) img.hand.push(load('hand' + i));
  const cv = document.createElement('canvas'); cv.id = 'mascot';
  cv.style.cssText = 'position:fixed;z-index:51;display:none;pointer-events:none;transform-origin:50% 85%;will-change:transform';
  const ctx = cv.getContext('2d');
  let px = 0, running = false, last = 0, t = 0, drawn = '', drag = null, picked = false, saveTimer = null;
  const last_ = {};      // the last pick of each list (never the same twice in a row)
  function pick(key, list) { let v = list[Math.floor(Math.random() * list.length)]; for (let i = 0; i < 6 && list.length > 1 && v === last_[key]; i++) v = list[Math.floor(Math.random() * list.length)]; last_[key] = v; return v; }

  // ---- what the face is doing ----
  let nextKind = null, nextKindAt = 0, mood = null, moodEyes = 0, hand = null, handSide = 1, handAt = 0, handUntil = 0;
  let talkingWas = false, silentSince = 0, hopAt = -1e9, tilt = 0;
  let mouth = 0, mouthAt = 0, endMouth = 0, endUntil = 0;
  let blinkAt = -1e9, nextBlink = 0, look = EYES.open, lookUntil = 0, nextLook = 0, idleMouth = 0, idleUntil = 0;

  function startSentence(now) {
    const name = now - nextKindAt < 4000 ? (KIND_MOOD[nextKind] || 'talk') : 'talk';
    mood = MOODS[name]; moodEyes = pick('eyes', mood.eyes);
    const h = pick('hand', mood.hands);
    hand = h; handSide = h === HAND.heart ? 0 : Math.random() < 0.5 ? -1 : 1; handAt = now; handUntil = now + 60000; hopAt = now;
  }

  function sizePx() { return Math.round(BASE * Math.max(0.5, Math.min(2, (+cfg.size || 100) / 100))); }
  function place() {
    const s = sizePx(); cv.style.width = cv.style.height = s + 'px';
    if (cfg.x != null && cfg.y != null) { cv.style.right = (100 - cfg.x) + 'vw'; cv.style.bottom = (100 - cfg.y) + 'vh'; }
    else { cv.style.right = '1.2vw'; cv.style.bottom = 'calc(1.2vw + 3.4vw)'; }      // (standard: just above the "AI Moderator" sign)
  }
  function resize() {
    const s = sizePx(), d = Math.min(2, window.devicePixelRatio || 1), n = Math.round(s * d);
    if (n !== px) { px = n; cv.width = cv.height = n; drawn = ''; }
    place();
  }

  // ---- drawing (only when the key changes) ----
  const ready = i => i.complete && i.naturalWidth > 0;
  function part(i, x, y, scale, sx = 1, sy = 1) { if (!ready(i)) return; const w = i.naturalWidth * scale * sx, h = i.naturalHeight * scale * sy; ctx.drawImage(i, x - w / 2, y - h / 2, w, h); }
  function draw(f) {
    const k = px / U; ctx.setTransform(k, 0, 0, k, 0, 0); ctx.clearRect(0, 0, U, U);
    const gx = 350 - 231, gy = U - 556 - 6, cx = 350, cy = gy + 318;
    ctx.drawImage(img.globe, gx, gy);
    if (f.talking) {      // the ball on the antenna glows while the voice speaks
      const g = ctx.createRadialGradient(cx + 2, gy + 26, 4, cx + 2, gy + 26, 52); g.addColorStop(0, 'rgba(255,236,90,.95)'); g.addColorStop(0.45, 'rgba(255,220,60,.6)'); g.addColorStop(1, 'rgba(255,220,60,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx + 2, gy + 26, 52, 0, Math.PI * 2); ctx.fill();
    }
    // cheeks
    ctx.fillStyle = 'rgba(255,105,140,.55)';
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(cx + s * 150, cy + 45, 34, 20, 0, 0, Math.PI * 2); ctx.fill(); }
    const e = img.eyes[f.eyes];
    if (ready(e)) { const w = e.naturalWidth * 1.8, h = e.naturalHeight * 1.8; ctx.drawImage(e, cx - w / 2, cy - 148, w, h); }      // (anchored at the eyebrows, so they stay in place while blinking)
    part(img.mouth[f.mouth], cx, cy + 100, 1.3, 1, f.stretch);
    if (f.hand != null && f.pop > 0) {
      const x = cx + f.side * 238, y = f.side ? cy + 100 : cy + 175;
      ctx.save(); ctx.translate(x, y); ctx.rotate(f.wave); ctx.scale((f.side < 0 ? -1 : 1) * f.pop, f.pop);
      part(img.hand[f.hand], 0, 0, f.side ? 1.1 : 1.35); ctx.restore();
    }
  }

  function frame(now) {
    if (!running) return;
    const dt = Math.min(0.1, last ? (now - last) / 1000 : 1 / 60); last = now; t += dt;
    const talking = audio.speaking(), open = audio.level(+cfg.thresh || 0.1, dt);
    if (talking && !talkingWas && now - silentSince > 350) startSentence(now);      // (the short gaps between the parts of one greeting do not count)
    if (!talking && talkingWas) { silentSince = now; endMouth = mood ? pick('end', mood.end) : 0; endUntil = now + 900; handUntil = now + 800; }
    talkingWas = talking;
    // mouth: a shape that fits the loudness, changed at most every 90 ms
    if (talking) {
      const pool = open < 0.06 ? null : open < 0.28 ? 'low' : open < 0.6 ? 'mid' : 'high';
      if (now - mouthAt > 90) { mouthAt = now; mouth = pool ? pick('mouth', MOUTHS[pool]) : 0; }
    } else if (now < endUntil) mouth = endMouth;
    else {
      if (now > idleUntil) { idleMouth = 0; if (Math.random() < dt * 0.14) { idleMouth = Math.random() < 0.8 ? 1 : 11; idleUntil = now + 1500 + Math.random() * 1500; } }
      mouth = idleMouth;
    }
    // eyes: the mood of the sentence (with glances in between), glances when quiet, blinking
    if (now > nextLook) { look = pick('look', talking ? [moodEyes, moodEyes, EYES.open, EYES.left, EYES.right, EYES.up] : [EYES.left, EYES.right, EYES.up, EYES.open, EYES.wink]); lookUntil = now + (look === EYES.wink ? 450 : 700 + Math.random() * 900); nextLook = lookUntil + (talking ? 700 : 2500 + Math.random() * 4000); }
    let eyes = now < lookUntil ? look : (talking || now < endUntil) ? moodEyes : EYES.open;
    if (now > nextBlink) { blinkAt = now; nextBlink = now + 2600 + Math.random() * 3800; }
    const b = now - blinkAt;      // blink: half - shut - half
    if (b < 190 && CAN_BLINK.includes(eyes)) eyes = b < 50 || b > 130 ? EYES.half : EYES.shut;
    // the hand: pops in with a little overshoot, moves, pops out
    let show = null, pop = 0, wave = 0;
    if (hand != null) {
      const a = (now - handAt) / 260, z = (handUntil - now) / 180;
      if (z <= 0) hand = null;
      else {
        show = hand; const p = Math.min(1, a), back = 1 + 2.7 * Math.pow(p - 1, 3) + 1.7 * Math.pow(p - 1, 2); pop = Math.max(0, back * Math.min(1, z));
        const s = (now - handAt) / 1000;
        wave = hand === HAND.wave ? Math.sin(s * 11) * 0.28 : hand === HAND.clap ? Math.sin(s * 22) * 0.08 : hand === HAND.fist ? Math.sin(s * 9) * 0.16 : Math.sin(s * 4) * 0.07;
      }
    }
    // body: breathing, nodding while talking, a little hop at the start of a sentence
    const breathe = 1.01 + 0.01 * Math.sin(t * 1.6);
    const tiltTarget = talking ? Math.sin(t * 5.2) * 3 * (0.4 + open * 0.6) : Math.sin(t * 0.7) * 0.8;
    tilt += (tiltTarget - tilt) * (1 - Math.exp(-dt * 6));
    const h = (now - hopAt) / 420, hop = h < 1 ? -Math.sin(h * Math.PI) * 9 : 0;
    cv.style.transform = 'translateY(' + hop.toFixed(1) + '%) rotate(' + tilt.toFixed(2) + 'deg) scale(' + (breathe * (1 - open * 0.015)).toFixed(4) + ',' + (breathe * (1 + open * 0.03)).toFixed(4) + ')';
    const stretch = talking ? 0.9 + Math.round(open * 5) / 20 : 1;
    const f = { talking, eyes, mouth, stretch, hand: show, side: handSide, pop: Math.round(pop * 40) / 40, wave: Math.round(wave * 60) / 60 };
    const key = [talking ? 1 : 0, eyes, mouth, stretch, show, f.side, f.pop, f.wave].join('|');
    if (key !== drawn && ready(img.globe)) { drawn = key; draw(f); stats.draws++; stats.last = f; }
    stats.frames++;
    requestAnimationFrame(frame);
  }
  const stats = { frames: 0, draws: 0, last: null };
  for (const i of [img.globe, ...img.eyes, ...img.mouth, ...img.hand]) i.addEventListener('load', () => { drawn = ''; });

  // ---- moving it ----
  function sync() {
    if (!cv.isConnected && document.body) document.body.appendChild(cv);
    const show = !!(cfg.on !== false && (isActive() || cfg.oldVoice === true));
    cv.style.display = show ? 'block' : 'none';
    const edit = show && isEditing();
    if (!edit) picked = false;
    cv.style.zIndex = edit ? '100000' : '51';      // (above the green frames of the layout editor, which cover the whole picture)
    cv.style.pointerEvents = edit ? 'auto' : 'none'; cv.style.cursor = edit ? 'move' : ''; cv.style.outline = edit ? '3px dashed #38ff5e' : '';
    if (show && !running) { running = true; last = 0; resize(); requestAnimationFrame(frame); }
    if (!show) running = false;
  }
  const save = () => { clearTimeout(saveTimer); saveTimer = setTimeout(() => { if (onMoved) onMoved({ ...cfg }); }, 300); };
  const clampPos = v => Math.max(5, Math.min(100, v));
  function currentPos() { const r = parseFloat(getComputedStyle(cv).right) || 0, b = parseFloat(getComputedStyle(cv).bottom) || 0; if (cfg.x == null || cfg.y == null) { cfg.x = clampPos(100 - r / innerWidth * 100); cfg.y = clampPos(100 - b / innerHeight * 100); } }
  cv.addEventListener('pointerdown', e => { if (!isEditing()) return; e.preventDefault(); e.stopPropagation(); currentPos(); picked = true; drag = { x: e.clientX, y: e.clientY, x0: cfg.x, y0: cfg.y }; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => { if (!drag) return; cfg.x = clampPos(drag.x0 + (e.clientX - drag.x) / innerWidth * 100); cfg.y = clampPos(drag.y0 + (e.clientY - drag.y) / innerHeight * 100); place(); });
  cv.addEventListener('pointerup', () => { if (!drag) return; drag = null; save(); });
  cv.addEventListener('click', e => e.stopPropagation());
  cv.addEventListener('wheel', e => { if (!isEditing()) return; e.preventDefault(); e.stopPropagation(); cfg.size = Math.round(Math.max(50, Math.min(200, (+cfg.size || 100) * (e.deltaY < 0 ? 1.06 : 1 / 1.06)))); resize(); save(); }, { passive: false });
  cv.addEventListener('dblclick', e => { if (!isEditing()) return; e.stopPropagation(); cfg.x = null; cfg.y = null; cfg.size = 100; resize(); save(); });
  window.addEventListener('pointerdown', e => { if (e.target !== cv) picked = false; }, true);
  window.addEventListener('keydown', e => {
    if (!picked || !isEditing() || !/^Arrow(Left|Right|Up|Down)$/.test(e.key)) return;
    e.preventDefault(); e.stopImmediatePropagation(); currentPos(); const st = e.shiftKey ? 1 : e.altKey ? 0.05 : 0.25;
    if (e.key === 'ArrowLeft') cfg.x = clampPos(cfg.x - st); else if (e.key === 'ArrowRight') cfg.x = clampPos(cfg.x + st); else if (e.key === 'ArrowUp') cfg.y = clampPos(cfg.y - st); else cfg.y = clampPos(cfg.y + st);
    place(); save();
  }, true);
  window.addEventListener('resize', () => { if (running) resize(); });
  setInterval(sync, 300);

  return {
    /** settings from config.json "moderatorMascot" */
    set(o) { if (o && typeof o === 'object') cfg = { ...cfg, ...o }; resize(); sync(); },
    /** what the next sentence is about (welcome, gift, country, lead, ...): decides its mood */
    mood(kind) { nextKind = kind; nextKindAt = performance.now(); },
    get: () => ({ ...cfg }), stats, el: cv,
    /** shown because of the old voice (the AI moderator itself is off)? */
    oldVoiceShown: () => cfg.on !== false && cfg.oldVoice === true,
  };
}
