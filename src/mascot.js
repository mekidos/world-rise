// The mascot: a cartoon globe with a face and gloved hands in the game window. The pictures are single parts
// (assets/mascot: globe, eye pairs, mouths, hands, fear parts) that are put together here, so there are many combinations.
// Its mouth follows the loudness of the voice (src/mascot-audio.js); every new sentence gets its own mood (eyes, a hand
// gesture, a closing smile). Gestures rotate: the one that has not been shown for the longest time comes first.
// It reacts to the game: gifts (heart), monsters (fear; during a destruction it shakes hard), the superhero (its eyes roll
// round and round). When quiet it waves or claps now and then.
// Cheap to run: the canvas is drawn again only when something in it changes; breathing, nodding, hopping and shaking are a
// CSS transform (done by the compositor). When the mascot is off, the loop stops completely.
// Settings (config.json "moderatorMascot"): { on, size (25..400 %), thresh (0..1), x, y (position of the bottom right
// corner, in % of the window; empty = standard place), oldVoice }. While the game is paused (or in the edit mode) it can be
// dragged with the mouse; mouse wheel or the green corner dot = size, arrow keys = fine steps, double click = standard.
import { createMascotAudio } from './mascot-audio.js';
import { realNow } from './clock.js';
// Two clocks: the mascot's own gestures run on the real time (it keeps moving while the game is paused). Reactions to what
// happens in the game (event, cheer) run on the game's clock (performance.now()), together with the picture they belong to.
// Never compare a time of the one clock with a time of the other.

const BASE = 200;      // px at 100 % (room for the hands beside the globe)
const U = 700;         // the drawing is laid out in 700 x 700 units
const SMIN = 25, SMAX = 400;
const EYES = { open: 0, half: 1, shut: 2, happy: 3, left: 4, right: 5, up: 6, wink: 7, wow: 8, stars: 9, proud: 10, squeeze: 11 };
const CAN_BLINK = [0, 4, 5, 6, 8, 10];
const HAND = { wave: 0, thumb: 1, point: 2, clap: 3, palm: 4, victory: 5, fist: 6, heart: 7, shrug: 8, face: 9, nervous: 10, five: 11 };
// The glove pictures are drawn for different sides: 1 = drawn for the right side of the globe, -1 = for the left side. The
// picture is mirrored when it stands on the other side, so the thumb always points to the globe. 8..11 show both hands (or
// belong to one place) and are never mirrored: [width, x, y] from the middle of the face.
const NATIVE = [-1, 1, -1, 1, 1, 1, 1, 0];
const PAIR = { 8: [500, 0, 143], 9: [250, 25, -95], 10: [300, 0, 165], 11: [270, 0, 125] };
// mouths: 0 shut, 1 big smile, 2 slightly open, 3 half, 4 wide, 5 laughing, 6 O, 7 U, 8 E (teeth), 9 F, 10 surprised, 11 tongue
const MOUTHS = { low: [2, 7, 9], mid: [3, 8, 6, 2, 9], high: [4, 5, 3, 6, 10] };
const MOODS = {
  hello: { eyes: [EYES.open, EYES.happy, EYES.wink], hands: [HAND.wave, HAND.victory, HAND.palm, HAND.thumb], end: [1] },
  thanks: { eyes: [EYES.stars, EYES.happy, EYES.squeeze], hands: [HAND.heart], end: [1, 11] },
  news: { eyes: [EYES.proud, EYES.open, EYES.wow], hands: [HAND.point, HAND.fist, HAND.palm, HAND.thumb], end: [1, 0] },
  cheer: { eyes: [EYES.happy, EYES.squeeze, EYES.stars], hands: [HAND.five, HAND.clap, HAND.victory, HAND.fist, HAND.thumb], end: [1, 11] },
  talk: { eyes: [EYES.open, EYES.up, EYES.proud, EYES.left, EYES.right, EYES.wow], hands: [HAND.shrug, HAND.palm, HAND.point, HAND.thumb, HAND.wave, HAND.victory, HAND.clap, HAND.fist], end: [0, 1] },
};
const THANKS_ALT = [HAND.thumb, HAND.clap];      // the heart stays special: if it was just shown, a thank-you gets one of these
const IDLE_HANDS = [HAND.wave, HAND.clap, HAND.thumb, HAND.victory, HAND.shrug, HAND.five];
const SLEEPY_AFTER = 82000, ASLEEP_AFTER = 90000;      // ms with nothing happening: yawns shortly before, then asleep
const NAP = 30000;      // no game running: the appearances do not stop it from falling asleep, but the nap ends after this time
// what it does while it waits: e = eyes, m = mouth, h = hand, lean = comes closer to the viewer, ms = how long
const SCENES = {
  bored: { ms: 5000, f: s => ({ e: s % 3 < 1.5 ? 'eyesBoredL' : 'eyesBoredR', m: 'mouthCrooked', rot: -5 }) },
  sigh: { ms: 4000, f: s => ({ e: 'eyesRoll', m: s < 1.6 ? 'mouthCrooked' : 'mouthSigh', sy: s < 1.6 ? -2 : 3 }) },
  ask: { ms: 5000, f: s => ({ e: 'eyesAsk', m: 'mouthAsk', h: 'handChin', question: true, rot: 7 }) },
  expect: { ms: 4000, f: s => ({ e: 'eyesBig', m: 0, lean: 0.07 }) },
  knock: { ms: 4200, f: s => ({ e: 'eyesCurious', m: 'mouthAsk', h: 'handKnock', lean: 0.08 }) },
  plead: { ms: 4000, f: s => ({ e: 'eyesPlead', m: 'mouthCrooked', rot: Math.sin(s * 2) * 5, lean: 0.04 }) },
  whistle: { ms: 5000, f: s => ({ e: s % 2.4 < 1.2 ? EYES.up : EYES.left, m: 'mouthWhistle', notes: true, rot: Math.sin(s * 3) * 6 }) },
  drum: { ms: 4500, f: s => ({ e: s % 3 < 1.5 ? 'eyesBoredR' : 'eyesRoll', m: 'mouthCrooked', h: 'handsDrum' }) },
  lookout: { ms: 5000, f: s => ({ e: Math.sin(s * 1.5) < 0 ? EYES.left : EYES.right, m: 0, h: 'handLookout', rot: Math.sin(s * 1.5) * 9 }) },
  cross: { ms: 2600, f: s => ({ e: 'eyesCross', m: 'mouthAsk' }) },
};
const KIND_MOOD = { welcome: 'hello', botGreeting: 'hello', test: 'hello', gift: 'thanks', bigGift: 'thanks', rose: 'thanks', botThanks: 'thanks', follow: 'thanks',
  country: 'news', botCountry: 'news', lead: 'news', score: 'news', almost: 'news', start: 'cheer', end: 'cheer' };

// reactions to the harmless appearances: s = seconds since it began; e = eyes, m = mouth (a number = one of the first 12 pictures)
const SHOW_LOOKS = {
  santa: s => ({ e: s < 1.6 ? 'eyesStunned' : 'eyesJoy', m: s < 1.6 ? 10 : 'mouthJoy', both: s >= 1.6, hat: 'hatSanta', hearts: true, rot: Math.sin(s * 2) * 5, sx: Math.sin(s * 0.9) * 4 }),
  // the abduction, in step with the picture (src/hitfx.js 'ufo'): it arrives (suspicious), the cow goes up the beam (the globe
  // turns red with rage, steam), it leaves (shaking a fist, calming down). red = how red the globe is (0..1)
  ufo: s => s < 1.45 ? { e: 'eyesGlare', m: 'mouthFrown', rot: Math.sin(s * 1.8) * 6 }
    : s < 3.4 ? { e: s < 2.2 ? 'eyesFurious' : 'eyesRage', m: s % 0.8 < 0.4 ? 'mouthTeeth' : 'mouthRoar', fearHand: 'fistsTwo', red: Math.min(1, (s - 1.45) / 0.6), steam: true, rot: Math.sin(s * 34) * 4, sx: Math.sin(s * 41) * 2.5 }
    : { e: 'eyesAngry', m: s % 0.9 < 0.55 ? 'mouthHey' : 'mouthTeeth', fearHand: 'fistShake', red: Math.max(0, 1 - (s - 3.4) / 2), steam: s < 4.2, rot: Math.sin(s * 9) * 4 },
  cows: s => s % 3.2 < 1.8 ? { e: 'eyesFlat', m: 'mouthPout', rot: -6, hand: s > 3.2 ? HAND.face : null } : { e: 'eyesStunned', m: 10, fearHand: 'handCheeks', rot: 4 },      // (not amused, then stunned)
  astronaut: s => ({ e: s % 4 < 2.4 ? 'eyesSkeptic' : 'eyesSuspicious', m: 'mouthSkeptic', question: s % 5 > 3.4, rot: Math.sin(s * 0.55) * 10, sx: Math.sin(s * 0.55) * 5 }),
  invaders: s => ({ e: 'eyesSuspicious', m: s % 3 < 2 ? 'mouthSkeptic' : 'mouthHmm', fearHand: 'handShade', rot: Math.sin(s * 1.3) * 8 }),
  // the countdown before a new round (the game calls event('cd5') ... event('cd1') with the spoken number, then event('go'))
  // (the glove shows the number with its fingers: it always matches the big number on the screen, because both start in the same moment)
  cd5: s => ({ e: 'cd32', m: 'cd25', fearHand: 'cd17', rot: Math.sin(s * 18) * 1.2 }),
  cd4: s => ({ e: 'cd01', m: 'cd26', fearHand: 'cd18', sx: Math.sin(s * 42) * 1.3, rot: Math.sin(s * 30) }),
  cd3: s => ({ e: 'cd31', m: 'cd27', fearHand: 'cd19', rot: Math.sin(s * 6) * 3 }),
  cd2: s => ({ e: 'cd30', m: 'cd28', fearHand: 'cd20', rot: Math.sin(s * 6) * -3 }),
  cd1: s => ({ e: 'cd03', m: 'cd29', fearHand: 'cd21', rot: Math.sin(s * 14) * 2 }),
  go: s => s < 0.9 ? { e: 'cd05', m: 'cd09', fearHand: 'cd13', rot: Math.sin(s * 22) * 2.5 } : s < 1.8 ? { e: 'cd02', m: 'cd12', fearHand: 'cd16', rot: Math.sin(s * 9) * 3 } : { e: 'cd08', m: 'cd12', rot: Math.sin(s * 5) * 3 },
  cat: s => ({ e: 'eyesHearts', m: 'mouthJoy', hand: HAND.heart, hearts: true, rot: Math.sin(s * 3) * 5 }),
};

const load = name => { const i = new Image(); i.src = 'assets/mascot/' + name + '.webp'; return i; };

export function createMascot({ isActive, isEditing, onMoved, getThreat, isIdle, getSituation }) {
  let cfg = { on: true, size: 100, thresh: 0.1, x: null, y: null, oldVoice: false };
  // oldVoice: the mascot is also shown without the AI moderator and talks with the old speech output (bots included)
  const audio = createMascotAudio(() => cfg.oldVoice === true);
  const img = { globe: load('globe'), eyes: [], mouth: [], hand: [] };
  for (let i = 0; i < 12; i++) { img.eyes.push(load('eyes' + i)); img.mouth.push(load('mouth' + i)); }
  for (let i = 0; i < 8; i++) img.hand.push(load('hand' + i));
  for (const n of ['handsShrug', 'handFace', 'handsNervous', 'handsFive']) img.hand.push(load(n));
  const fear = {}; for (const n of ['eyesScared', 'eyesCry', 'eyesDizzy', 'eyesEmpty', 'mouthWobble', 'mouthScream', 'mouthClench', 'sweat', 'sweat3', 'handCover', 'handCheeks',
    'eyesSkeptic', 'eyesPuzzled', 'eyesFlat', 'eyesHearts', 'eyesJoy', 'eyesStunned', 'eyesSuspicious', 'eyesJoyTears', 'mouthSkeptic', 'mouthHmm', 'mouthPout', 'mouthJoy',
    'handsUpL', 'handsUpR', 'fistsUpL', 'fistsUpR', 'handShade', 'question',
    'mouthOpen', 'tongue', 'mouthYawn', 'mouthDrool', 'eyesTired', 'eyesSleep', 'shades', 'zzz', 'hatParty', 'hatSanta', 'confetti', 'crown',
    'eyesAngry', 'eyesFurious', 'eyesRage', 'eyesGlare', 'mouthTeeth', 'mouthRoar', 'mouthFrown', 'mouthHey', 'fistShake', 'fistsTwo', 'steamL', 'steamR', 'anger',
    'eyesBoredL', 'eyesBoredR', 'eyesRoll', 'eyesAsk', 'eyesBig', 'eyesCurious', 'eyesPlead', 'eyesCross', 'mouthCrooked', 'mouthSigh', 'mouthWhistle', 'mouthAsk', 'notes', 'handChin', 'handKnock', 'handsDrum', 'handLookout']) fear[n] = load(n);
  for (let i = 1; i <= 32; i++) fear['cd' + String(i).padStart(2, '0')] = load('cd' + String(i).padStart(2, '0'));      // the countdown sheet: 01-08 eyes, 09-12 mouths, 13-16 hands
  const cv = document.createElement('canvas'); cv.id = 'mascot';
  cv.style.cssText = 'position:fixed;z-index:51;display:none;pointer-events:none;transform-origin:50% 85%;will-change:transform';
  const ctx = cv.getContext('2d');
  const dot = document.createElement('div'); dot.title = 'Ziehen: Größe';      // the green dot for the size (pause / edit mode only)
  dot.style.cssText = 'position:fixed;z-index:100001;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;background:#38ff5e;border:3px solid #04170a;cursor:nwse-resize;display:none;box-sizing:border-box';
  let sz = null, px = 0, running = false, last = 0, t = 0, drawn = '', drag = null, picked = false, saveTimer = null, editOn = false;
  const last_ = {};      // the last pick of each list (never the same twice in a row)
  function pick(key, list) { let v = list[Math.floor(Math.random() * list.length)]; for (let i = 0; i < 6 && list.length > 1 && v === last_[key]; i++) v = list[Math.floor(Math.random() * list.length)]; last_[key] = v; return v; }
  const handUsed = {};      // when each gesture was shown last: the oldest comes first (one of the two oldest, so it is not a fixed order)
  function chooseHand(list) {
    const s = [...list].sort((a, b) => (handUsed[a] || 0) - (handUsed[b] || 0));
    const h = s.length > 1 && Math.random() < 0.35 ? s[1] : s[0]; handUsed[h] = realNow(); return h;
  }

  // ---- what the face is doing ----
  let nextKind = null, nextKindAt = 0, mood = null, moodEyes = 0, hand = null, handSide = 1, handAt = 0, handUntil = 0;
  let talkingWas = false, silentSince = 0, hopAt = -1e9, tilt = 0;
  let mouth = 0, mouthAt = 0, endMouth = 0, endUntil = 0;
  let blinkAt = -1e9, nextBlink = 0, look = EYES.open, lookUntil = 0, nextLook = 0, idleMouth = 0, idleUntil = 0;
  let react = null, nextIdleHand = realNow() + 9000 + Math.random() * 8000;      // react: a short reaction without speech (a gift)
  let threatWas = '', threatAt = 0, activeEnd = 0, fearStep = 0, fearAt = 0, sawDoom = false;
  let scene = null, nextScene = realNow() + 6000, calmAt = realNow(), napAt = 0, wasIdle = false, healed = false, event = null, joyAt = 0, joyUntil = 0;
  let busyAt = realNow(), crownUntil = 0, shadesUntil = 0, nextShades = realNow() + 40000 + Math.random() * 40000, heartAt = 0;
  const wake = () => { busyAt = realNow(); };
  /** a small heart rises from the mascot */
  function riseHeart() {
    const r = cv.getBoundingClientRect(), h = document.createElement('div'), size = r.width * (0.09 + Math.random() * 0.07);
    h.className = 'mascotHeart'; h.textContent = ['\u2764\ufe0f', '\ud83d\udc96', '\ud83d\udc95'][Math.floor(Math.random() * 3)];
    h.style.cssText = 'position:fixed;z-index:52;pointer-events:none;line-height:1;font-size:' + size.toFixed(0) + 'px;left:' + (r.left + r.width * (0.12 + Math.random() * 0.68)).toFixed(0) + 'px;top:' + (r.top + r.height * (0.2 + Math.random() * 0.25)).toFixed(0) + 'px';
    document.body.appendChild(h);
    const dx = (Math.random() - 0.5) * r.width * 0.35;
    h.animate([{ transform: 'translate(0,0) scale(.4)', opacity: 0 }, { opacity: 1, offset: 0.15 }, { transform: 'translate(' + dx.toFixed(0) + 'px,' + (-r.height * 0.85).toFixed(0) + 'px) scale(1.15)', opacity: 0 }], { duration: 2200, easing: 'ease-out' }).onfinish = () => h.remove();
  }

  function showHand(h, now, ms) { hand = h; handSide = h >= HAND.heart ? 0 : Math.random() < 0.5 ? -1 : 1; handAt = now; handUntil = now + ms; }
  function moodHand(m, now) {
    if (m === MOODS.thanks) return now - (handUsed[HAND.heart] || -1e9) < 7000 ? chooseHand(THANKS_ALT) : chooseHand([HAND.heart]);
    return chooseHand(m.hands);
  }
  function startSentence(now) {
    const name = now - nextKindAt < 4000 ? (KIND_MOOD[nextKind] || 'talk') : 'talk';
    mood = MOODS[name]; moodEyes = pick('eyes', mood.eyes);
    showHand(moodHand(mood, now), now, 60000); hopAt = now;
  }

  /** the eyes look at the big countdown number: the direction from the mascot to the number, chosen from the pictures that have a direction (about six) */
  let gazeLast = null;
  function gaze() {
    const n = document.querySelector('.bg-num');
    if (n) {
      const a = n.getBoundingClientRect(), b = cv.getBoundingClientRect();
      if (a.width && b.width) {
        const dx = a.left + a.width / 2 - (b.left + b.width / 2), dy = a.top + a.height / 2 - (b.top + b.height * 0.45), ang = Math.atan2(dy, dx) * 180 / Math.PI;      // (0 = right, 90 = down, -90 = up)
        gazeLast = Math.hypot(dx, dy) < b.width * 0.15 ? EYES.open : ang > -22.5 && ang <= 22.5 ? EYES.right : ang > 22.5 && ang <= 67.5 ? EYES.right : ang > -67.5 && ang <= -22.5 ? EYES.up : ang > -112.5 && ang <= -67.5 ? EYES.up : ang > 67.5 && ang <= 112.5 ? EYES.open : ang > 112.5 && ang <= 157.5 ? 'cd30' : ang > -157.5 && ang <= -112.5 ? 'cd06' : EYES.left;
      }
    }
    return gazeLast;
  }

  function sizePct() { return Math.max(SMIN, Math.min(SMAX, +cfg.size || 100)); }
  function sizePx() { return Math.round(BASE * sizePct() / 100); }
  // own places for some situations (cfg.places: ceremony / wait / monster); without one the normal place (cfg.x, cfg.y) is used
  const PLACE_NAMES = { ceremony: 'Siegerehrung', wait: 'Wartemodus', monster: 'Monsterangriff' };
  let situation = '', placing = null;
  const tag = document.createElement('div');
  tag.style.cssText = 'position:fixed;z-index:100002;left:50%;top:40%;transform:translateX(-50%);font:700 14px sans-serif;color:#04170a;background:#38ff5e;border-radius:8px;padding:6px 10px;pointer-events:none;display:none;white-space:nowrap';
  function spot() { const k = placing || situation, p = k && cfg.places && cfg.places[k]; return p || cfg; }      // the place that counts now (and that dragging changes)
  function placeCmd(op, key) {
    if (!PLACE_NAMES[key]) return;
    const places = { ...(cfg.places || {}) };
    if (op === 'clear') { delete places[key]; placing = null; cfg.places = places; glide(); if (onMoved) onMoved({ ...cfg }); }
    else { if (!places[key]) { currentPos(); const p = spot(); places[key] = { x: p.x, y: p.y }; } cfg.places = places; placing = key; glide(); }
    sync();
  }
  function glide() { cv.style.transition = 'right 1.2s ease-in-out, bottom 1.2s ease-in-out'; place(); }
  function place() {
    const s = sizePx(), p = spot(); cv.style.width = cv.style.height = s + 'px';
    if (p.x != null && p.y != null) { cv.style.right = (100 - p.x) + 'vw'; cv.style.bottom = (100 - p.y) + 'vh'; }
    else { cv.style.right = '1.2vw'; cv.style.bottom = 'calc(1.2vw + 3.4vw)'; }      // (standard: just above the "AI Moderator" sign)
    placeDot();
  }
  function placeDot() {
    if (!editOn) return;
    const r = parseFloat(getComputedStyle(cv).right) || 0, b = parseFloat(getComputedStyle(cv).bottom) || 0, s = sizePx();
    dot.style.left = (innerWidth - r - s * 0.08) + 'px'; dot.style.top = (innerHeight - b - s * 0.08) + 'px';
  }
  function resize() {
    const s = sizePx(), d = Math.min(2, window.devicePixelRatio || 1), n = Math.round(s * d);
    if (n !== px) { px = n; cv.width = cv.height = n; drawn = ''; }
    place();
  }

  // ---- drawing (only when the key changes) ----
  const ready = i => i && i.complete && i.naturalWidth > 0;
  function part(i, x, y, scale, sx = 1, sy = 1) { if (!ready(i)) return; const w = i.naturalWidth * scale * sx, h = i.naturalHeight * scale * sy; ctx.drawImage(i, x - w / 2, y - h / 2, w, h); }
  function wide(i, x, y, w, rot = 0) { if (!ready(i)) return; const h = w * i.naturalHeight / i.naturalWidth; ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.drawImage(i, -w / 2, -h / 2, w, h); ctx.restore(); }
  function draw(f) {
    const k = px / U; ctx.setTransform(k, 0, 0, k, 0, 0); ctx.clearRect(0, 0, U, U);
    const gx = 350 - 231, gy = U - 556 - 6, cx = 350, cy = gy + 318;
    ctx.drawImage(img.globe, gx, gy);
    if (f.red) {      // red with rage: only the globe is on the canvas yet, so only it is tinted
      ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = 'rgba(235,25,15,' + (f.red * 0.8).toFixed(2) + ')'; ctx.fillRect(0, 0, U, U); ctx.globalCompositeOperation = 'source-over';
    }
    if (f.talking || f.alarm) {      // the ball on the antenna glows while the voice speaks (red while it is afraid)
      const c = f.alarm ? '255,70,60' : '255,220,60', g = ctx.createRadialGradient(cx + 2, gy + 26, 4, cx + 2, gy + 26, 52); g.addColorStop(0, 'rgba(' + c + ',.95)'); g.addColorStop(0.45, 'rgba(' + c + ',.6)'); g.addColorStop(1, 'rgba(' + c + ',0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx + 2, gy + 26, 52, 0, Math.PI * 2); ctx.fill();
    }
    if (f.siren != null) {      // warning light: the ball on the antenna flashes neon red while a monster is there
      const on = f.siren, x = cx + 2, y = gy + 26, R = on ? 78 : 40, g = ctx.createRadialGradient(x, y, 6, x, y, R);
      g.addColorStop(0, 'rgba(255,20,60,' + (on ? 1 : 0.55) + ')'); g.addColorStop(0.4, 'rgba(255,0,50,' + (on ? 0.75 : 0.3) + ')'); g.addColorStop(1, 'rgba(255,0,50,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = on ? '#ff1744' : '#a80f2c'; ctx.beginPath(); ctx.arc(x, y, 23, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = on ? '#fff' : '#ff8a9a'; ctx.beginPath(); ctx.arc(x - 7, y - 8, 6, 0, Math.PI * 2); ctx.fill();
    }
    // cheeks (pale when afraid)
    ctx.fillStyle = f.fear ? 'rgba(170,200,255,.45)' : 'rgba(255,105,140,.55)';
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(cx + s * 150, cy + 45, 34, 20, 0, 0, Math.PI * 2); ctx.fill(); }
    // eyes (anchored at the eyebrows, so they stay in place while blinking)
    const e = typeof f.eyes === 'string' ? fear[f.eyes] : img.eyes[f.eyes];
    if (ready(e)) { const z = /^(eyes(Tired|Sleep|Angry|Furious|Rage|Glare|BoredL|BoredR|Roll|Ask|Big|Curious|Plead|Cross)|cd0[1-8]|cd3[0-2])$/.test(f.eyes) ? (/^cd3[0-2]$/.test(f.eyes) ? 300 : 262) / e.naturalWidth : 1.8, w = e.naturalWidth * z, h = e.naturalHeight * z; ctx.drawImage(e, cx - w / 2, cy - 148, w, h); }
    if (f.eyes === 'eyesEmpty' && f.roll != null) {      // rolling eyes: the pupils run round and round inside the empty eyeballs
      const ex = (36.5 - 75) * 1.8, ey = cy - 148 + 65 * 1.8, rr = 24;
      for (const s of [ex, -ex - 1]) {
        const x = cx + s + Math.cos(f.roll) * rr, y = ey + Math.sin(f.roll) * rr;
        ctx.fillStyle = '#1f5fd6'; ctx.beginPath(); ctx.arc(x, y, 22, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#0a1d4f'; ctx.beginPath(); ctx.arc(x, y, 12, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x + 6, y - 7, 6, 0, Math.PI * 2); ctx.fill();
      }
    }
    // mouth
    const m = typeof f.mouth === 'string' ? fear[f.mouth] : img.mouth[f.mouth];
    if (f.mouth === 11) {      // the tongue hangs out and wags
      wide(fear.mouthOpen, cx, cy + 92, 200);
      if (ready(fear.tongue)) { const w = 118, h = w * fear.tongue.naturalHeight / fear.tongue.naturalWidth; ctx.save(); ctx.translate(cx, cy + 98); ctx.rotate(f.wag); ctx.drawImage(fear.tongue, -w / 2, 0, w, h * (1 + Math.abs(f.wag) * 0.5)); ctx.restore(); }
    } else if (f.mouth === 'mouthYawn') wide(m, cx, cy + 115, 165);
    else if (f.mouth === 'mouthDrool') wide(m, cx, cy + 105, 120);
    else if (f.mouth === 'mouthTeeth' || f.mouth === 'mouthFrown') wide(m, cx, cy + 102, 185);
    else if (f.mouth === 'mouthRoar') wide(m, cx, cy + 112, 160);
    else if (f.mouth === 'mouthHey') wide(m, cx + 18, cy + 105, 195);
    else if (f.mouth === 'mouthCrooked') wide(m, cx, cy + 100, 160);
    else if (f.mouth === 'mouthSigh') wide(m, cx + 45, cy + 108, 220);
    else if (f.mouth === 'mouthWhistle') wide(m, cx, cy + 105, 80);
    else if (f.mouth === 'mouthAsk') wide(m, cx, cy + 108, 85);
    else if (/^cd(09|1[0-2]|2[5-9])$/.test(f.mouth)) wide(m, cx, cy + 100, { cd09: 210, cd10: 170, cd11: 95, cd12: 200, cd25: 220, cd26: 110, cd27: 180, cd28: 70, cd29: 140 }[f.mouth]);
    else part(m, cx, cy + 100, 1.3, 1, f.stretch);
    if (f.notes != null) wide(fear.notes, cx + 115 + f.notes, cy + 80 - f.notes * 2, 95, f.notes / 100);
    if (f.steam != null) { for (const s of [-1, 1]) wide(fear[s < 0 ? 'steamL' : 'steamR'], cx + s * (235 + f.steam), cy - 150 - f.steam, 150 + f.steam); wide(fear.anger, cx + 135, cy - 185, 100 + f.steam * 0.5); }
    if (f.shades) wide(fear.shades, cx, cy - 55, 330);
    if (f.hat === 'hatSanta') wide(fear.hatSanta, cx + 55, gy + 62, 400);
    else if (f.hat === 'hatParty') wide(fear.hatParty, cx - 100, gy + 42, 230, -0.34);
    else if (f.hat === 'crown') wide(fear.crown, cx, gy + 48, 310);
    if (f.zzz != null) wide(fear.zzz, cx + 200, cy - 190 - f.zzz, 190);
    if (f.confetti != null) for (const s of [-1, 1]) wide(fear.confetti, cx + s * 210, cy - 235 + f.confetti, 200, s * 0.3);
    // sweat
    if (f.sweat) part(fear.sweat, cx + 175, cy - 125 + f.sweatY, 1.1);
    if (f.sweat3) part(fear.sweat3, cx - 175, cy - 175 + f.sweatY * 0.6, 1.1);
    // hands
    if (f.question) part(fear.question, cx + 210, cy - 205 + f.questionY, 1.35);
    if (f.prop === 'handChin') wide(fear.handChin, cx - 115, cy + 155, 150);
    else if (f.prop === 'handKnock') wide(fear.handKnock, cx + 205, cy + 95, 200 + f.beat * 70);
    else if (f.prop === 'handsDrum') wide(fear.handsDrum, cx, cy + 145 + f.beat * 18, 250);
    else if (f.prop === 'handLookout') wide(fear.handLookout, cx - 70, cy - 145, 250);
    if (f.both) {      // both hands up, waving
      for (const s of [-1, 1]) { ctx.save(); ctx.translate(cx + s * 258, cy - 20); ctx.rotate(s * f.swing); part(fear[s < 0 ? 'handsUpL' : 'handsUpR'], 0, 0, 1.55); ctx.restore(); }
    }
    else if (f.party) {      // cheering: both hands stretched up, left and right of the globe
      for (const s of [-1, 1]) { ctx.save(); ctx.translate(cx + s * 258, cy - 60 - f.lift); ctx.rotate(s * f.swing); part(fear[f.party + (s < 0 ? 'L' : 'R')], 0, 0, 1.55); ctx.restore(); }
    }
    else if (f.fearHand === 'fistsTwo') for (const side of [0, 1]) { const i = fear.fistsTwo; if (!ready(i)) continue; const w = i.naturalWidth / 2; ctx.drawImage(i, side * w, 0, w, i.naturalHeight, cx + (side ? 120 : -300), cy + 55, 180, 180 * i.naturalHeight / w); }      // (one fist on each side, the mouth stays free)
    else if (f.fearHand === 'fistShake') wide(fear.fistShake, cx + 232, cy + 55, 200, f.fist);
    else if (f.fearHand === 'cd13') { const i = fear.cd13; if (ready(i)) for (const side of [0, 1]) { const w = i.naturalWidth / 2, dw = 150, dh = dw * i.naturalHeight / w; ctx.drawImage(i, side * w, 0, w, i.naturalHeight, cx + (side ? 105 : -255), cy + 218 - dh, dw, dh); } }      // (both fists beside the globe, so the shouting mouth stays free)
    else if (/^cd(1[4-9]|2[0-4])$/.test(f.fearHand)) { const P = { cd14: [225, 95, 170], cd15: [225, 110, 215], cd16: [225, 120, 225], cd17: [220, 95, 235], cd18: [220, 95, 235], cd19: [220, 100, 205], cd20: [220, 100, 185], cd21: [225, 90, 170], cd22: [225, 115, 175], cd23: [225, 110, 200], cd24: [225, 115, 215] }[f.fearHand]; wide(fear[f.fearHand], cx + P[0], cy + P[1], P[2]); }      // (the countdown hands)
    else if (f.fearHand === 'handsNervous') wide(img.hand[HAND.nervous], cx, cy + 165, 310);
    else if (f.fearHand === 'handShade') part(fear.handShade, cx - 60, cy - 150, 1.9);
    else if (f.fearHand) { if (f.fearHand === 'handCover') part(fear.handCover, cx, cy - 50, 2.0); else part(fear.handCheeks, cx, cy + 70, 2.5); }
    else if (f.hand != null && PAIR[f.hand] && f.pop > 0) {
      const [w, dx, dy] = PAIR[f.hand]; ctx.save(); ctx.translate(cx + dx, cy + dy); ctx.rotate(f.wave); ctx.scale(f.pop, f.pop); wide(img.hand[f.hand], 0, 0, w); ctx.restore();
    }
    else if (f.hand != null && f.pop > 0) {
      const x = cx + f.side * 238, y = f.side ? cy + 100 : cy + 148;
      ctx.save(); ctx.translate(x, y); ctx.rotate(f.wave); ctx.scale((f.side && NATIVE[f.hand] && f.side !== NATIVE[f.hand] ? -1 : 1) * f.pop, f.pop);
      part(img.hand[f.hand], 0, 0, f.side ? 1.1 : 1.35); ctx.restore();
    }
  }

  /** what is happening in the game: '' | 'visit' (a monster is there) | 'doom' (it destroys the globe) | 'after' (destroyed) | 'hero' | 'heroDoom' */
  function threatState(now) {
    let th = null; try { th = getThreat && getThreat(); } catch (e) { th = null; }
    if (!th) return '';
    if (th.active) activeEnd = now;
    if (event && !th.doomed) return '';      // (a harmless appearance uses the same stage as the monsters: no fear then)
    if (!th.doomed) healed = false;
    if (healed && !th.active) return '';      // (the globe is whole again: no more sadness, although the game still counts the round as destroyed)
    if (!th.doomed) sawDoom = false; else if (th.active) sawDoom = true;
    const recent = th.active || now - activeEnd < 2500;
    if (th.kind === 'hero' && th.active) return th.doomed ? 'heroDoom' : 'hero';
    if (th.doomed) return !sawDoom ? 'visit' : recent ? 'doom' : 'after';      // (before the monster comes: nervous; after it has gone: sad)
    return th.active ? 'visit' : '';
  }

  function frame(now) {
    if (!running) return;
    const dt = Math.min(0.1, last ? (now - last) / 1000 : 1 / 60); last = now; t += dt;
    const talking = audio.speaking(), open = audio.level(+cfg.thresh || 0.1, dt);
    const threat = threatState(now);
    if (threat !== threatWas) { threatWas = threat; threatAt = now; fearStep = 0; fearAt = now; if (threat) hand = null; }
    if (talking && !talkingWas && now - silentSince > 350) startSentence(now);      // (the short gaps between the parts of one greeting do not count)
    if (!talking && talkingWas) { silentSince = now; endMouth = mood ? pick('end', mood.end) : 0; endUntil = now + 900; handUntil = Math.min(handUntil, now + 800); }
    talkingWas = talking;
    if (react && now > react.until) react = null;
    // mouth: a shape that fits the loudness, changed at most every 90 ms
    if (talking) {
      const pool = open < 0.06 ? null : open < 0.28 ? 'low' : open < 0.6 ? 'mid' : 'high';
      if (now - mouthAt > 90) { mouthAt = now; mouth = pool ? pick('mouth', MOUTHS[pool]) : 0; }
    } else if (now < endUntil) mouth = endMouth;
    else if (react) mouth = react.mouth;
    else {
      if (now > idleUntil) { idleMouth = 0; if (Math.random() < dt * 0.14) { idleMouth = Math.random() < 0.65 ? 1 : 11; idleUntil = now + (idleMouth === 11 ? 3000 : 1500) + Math.random() * 1500; } }
      mouth = idleMouth;
    }
    // eyes: the mood of the sentence (with glances in between), glances when quiet, blinking
    if (now > nextLook) { look = pick('look', talking ? [moodEyes, moodEyes, EYES.open, EYES.left, EYES.right, EYES.up] : [EYES.left, EYES.right, EYES.up, EYES.open, EYES.wink]); lookUntil = now + (look === EYES.wink ? 450 : 700 + Math.random() * 900); nextLook = lookUntil + (talking ? 700 : 2500 + Math.random() * 4000); }
    let eyes = react ? react.eyes : now < lookUntil ? look : (talking || now < endUntil) ? moodEyes : EYES.open;
    if (now > nextBlink) { blinkAt = now; nextBlink = now + 2600 + Math.random() * 3800; }
    const b = now - blinkAt;      // blink: half - shut - half
    if (b < 190 && CAN_BLINK.includes(eyes)) eyes = b < 50 || b > 130 ? EYES.half : EYES.shut;
    // when quiet: now and then a gesture (the one that was not there for the longest time)
    if (!talking && !threat && hand == null && !react && now > nextIdleHand) { const h = chooseHand(IDLE_HANDS); showHand(h, now, 1900); if (h === HAND.wave) react = { eyes: EYES.happy, mouth: 1, until: now + 1900, own: true /* its own wave does not count as something happening */ }; nextIdleHand = now + 12000 + Math.random() * 13000; }
    if (talking || hand != null) nextIdleHand = Math.max(nextIdleHand, now + 8000);
    // the hand: pops in with a little overshoot, moves, pops out
    let show = null, pop = 0, wave = 0;
    if (hand != null) {
      const a = (now - handAt) / 260, z = (handUntil - now) / 180;
      if (z <= 0) hand = null;
      else {
        show = hand; const p = Math.min(1, a), back = 1 + 2.7 * Math.pow(p - 1, 3) + 1.7 * Math.pow(p - 1, 2); pop = Math.max(0, back * Math.min(1, z));
        const s = (now - handAt) / 1000;
        wave = hand === HAND.five ? Math.sin(s * 14) * 0.05 : hand === HAND.face ? 0 : hand === HAND.wave ? Math.sin(s * 11) * 0.28 : hand === HAND.clap ? Math.sin(s * 22) * 0.08 : hand === HAND.fist ? Math.sin(s * 9) * 0.16 : hand === HAND.heart ? Math.sin(s * 6) * 0.05 : Math.sin(s * 4) * 0.07;
      }
    }
    // ---- reactions to the game (they win over the rest) ----
    let fearHand = null, sweat = false, sweat3 = false, roll = null, alarm = false, isFear = false;
    let sx = 0, sy = 0, rot = 0;      // shaking (percent of its size, degrees)
    const s = (now - threatAt) / 1000;
    if (threat) { show = null; isFear = threat !== 'hero'; }
    if (threat === 'visit') {      // a monster is there: scared look, a drop of sweat, a little trembling
      eyes = b < 140 ? 'eyesScared' : eyes === EYES.shut || eyes === EYES.half ? eyes : 'eyesScared';
      if (!talking) mouth = Math.floor(s * 1.2) % 3 === 2 ? 'mouthClench' : 'mouthWobble';
      sweat = true; sx = Math.sin(t * 38) * 0.8; rot = Math.sin(t * 29) * 1.5;
      if (s % 6 > 3.5) fearHand = 'handsNervous';
    } else if (threat === 'doom' || threat === 'heroDoom') {      // the globe is destroyed: big fear and hard shaking in every direction
      if (now - fearAt > 1100) { fearAt = now; fearStep++; }
      const st = fearStep % 4;
      if (threat === 'heroDoom') {      // the hero races round the globe: the eyes run round after him, now and then they are dizzy
        eyes = st === 3 ? 'eyesDizzy' : 'eyesEmpty'; roll = t * 9;
        if (!talking) mouth = ['mouthScream', 'mouthWobble', 'mouthScream', 'mouthClench'][st];
        fearHand = st === 3 ? 'handCheeks' : null;
      } else {
        eyes = st < 2 ? 'eyesScared' : 'eyesCry';
        if (!talking) mouth = ['mouthScream', 'mouthWobble', 'mouthScream', 'mouthClench'][st];      // (while it speaks, the mouth follows the voice: scared and speaking)
        fearHand = st === 1 ? 'handCover' : st === 3 ? 'handCheeks' : null;
      }
      sweat = true; sweat3 = true; alarm = true;
      sx = Math.sin(t * 31) * 7 + Math.sin(t * 13) * 4; sy = Math.sin(t * 23) * 6 + Math.cos(t * 41) * 3; rot = Math.sin(t * 27) * 11;
    } else if (threat === 'after') {      // afterwards: sad, with tears
      eyes = 'eyesCry'; if (!talking) mouth = 'mouthWobble';
      sy = Math.sin(t * 2) * 1;
    } else if (threat === 'hero') {      // the superhero flies round: the eyes run round after him, the globe sways along
      eyes = 'eyesEmpty'; roll = t * 7;
      if (!talking) mouth = 10;
      rot = Math.sin(t * 7) * 8; sx = Math.cos(t * 7) * 3;
    }
    // a harmless appearance, and the joy when the globe has put itself together again
    let party = null, lift = 0, swing = 0, question = false, hopY = 0;
    let red = 0, steam = null, fist = 0;
    let both = false, hat = null, shades = false, zzz = null, confetti = null;
    const gt = performance.now();      // game clock, for event and joy
    if (event && gt > event.until) event = null;
    if (joyUntil > gt && !(threat === 'doom' || threat === 'heroDoom')) {
      const j = (gt - joyAt) / 1000;
      party = Math.floor(j / 1.3) % 2 ? 'fistsUp' : 'handsUp'; lift = Math.round(Math.abs(Math.sin(j * 7)) * 34); swing = Math.round(Math.sin(j * 7) * 12) / 100;
      eyes = ['eyesJoy', 'eyesJoy', EYES.happy, 'eyesJoyTears'][Math.floor(j / 0.9) % 4]; if (!talking) mouth = 'mouthJoy';
      hat = 'hatParty'; confetti = Math.round((j * 60) % 90 / 6) * 6;
      show = null; fearHand = null; sweat = sweat3 = alarm = isFear = false; roll = null; sx = Math.sin(j * 3.5) * 3; sy = 0; rot = Math.sin(j * 7) * 6; hopY = -Math.abs(Math.sin(j * 5.5)) * 11;
    } else if (event && !threat) {
      const l = SHOW_LOOKS[event.kind]((gt - event.at) / 1000);
      eyes = l.e; if (/^cd[1-5]$/.test(event.kind)) { const g = gaze(); if (g != null) eyes = g; } else gazeLast = null;      // (the countdown: the eyes follow the number)
      if (!talking) mouth = l.m; show = l.hand ?? null; fearHand = l.fearHand || null; question = !!l.question; rot = l.rot || 0; sx = l.sx || 0;
      if (show != null) { handSide = show >= HAND.heart ? 0 : 1; pop = 1; wave = show === HAND.wave ? Math.sin(t * 11) * 0.28 : 0; }
      both = !!l.both; if (both) { show = null; swing = Math.round(Math.sin(t * 9) * 22) / 100; }
      hat = l.hat || null;
      red = Math.round((l.red || 0) * 20) / 20; if (l.steam) steam = Math.round((t * 60) % 36 / 6) * 6; if (fearHand === 'fistShake') fist = Math.round(Math.sin(t * 17) * 22) / 100;
      if (l.hearts && Math.abs(gt - heartAt) > 280) { heartAt = gt; riseHeart(); }      // (game clock: no new hearts while paused)
      hand = null;
    }
    // quiet for a long time: tired with a yawn now and then, later asleep. Anything that happens wakes it.
    // (without a running game the harmless appearances do not keep it up: it reacts and goes back to sleep)
    const idle = !!(isIdle && isIdle()), happening = !!(threat || event || joyUntil > gt), busy = talking || (react && !react.own) || isEditing();
    if (busy || idle !== wasIdle || (!idle && happening)) wake();
    wasIdle = idle;
    if (idle && now - busyAt > ASLEEP_AFTER) { if (!napAt) napAt = now; else if (!happening && now - napAt > NAP) { wake(); napAt = 0; } } else napAt = 0;
    const quiet = happening ? 0 : now - busyAt;
    // waiting: bored looks, questioning looks at the viewer, knocking on the glass ...
    let prop = null, beat = 0, notes = null, lean = 0;
    if (busy || happening || quiet > SLEEPY_AFTER) { calmAt = now; scene = null; }
    else {
      if (scene && now > scene.until) { scene = null; calmAt = now; nextScene = now + 2500 + Math.random() * 4000; }
      if (!scene && hand == null && !react && now > nextScene && now - calmAt > 2000) { const name = pick('scene', Object.keys(SCENES)); scene = { name, at: now, until: now + SCENES[name].ms }; }
      if (scene) {
        const se = (now - scene.at) / 1000, l = SCENES[scene.name].f(se);
        eyes = l.e; mouth = l.m; show = null; hand = null; shades = false; prop = l.h || null; question = !!l.question;
        rot = l.rot || 0; sy = l.sy || 0; lean = (l.lean || 0) * Math.min(1, se * 2.5);
        if (prop === 'handKnock') beat = se % 1.4 < 0.75 && Math.sin(se * 25) > 0 ? 1 : 0; else if (prop === 'handsDrum') beat = Math.floor(se * 7) % 2;
        if (l.notes) notes = Math.round((se * 22) % 30 / 5) * 5;
        nextIdleHand = Math.max(nextIdleHand, now + 5000);
      }
    }
    if (quiet > ASLEEP_AFTER) {
      eyes = 'eyesSleep'; mouth = 'mouthDrool'; show = null; hand = null; zzz = Math.round((Math.sin(t * 1.4) + 1) * 8); rot = 7; sy = 2;
      nextIdleHand = now + 8000;
    } else if (quiet > SLEEPY_AFTER) {
      eyes = 'eyesTired'; show = null; hand = null; if ((quiet - SLEEPY_AFTER) % 11000 < 2600) { mouth = 'mouthYawn'; eyes = 'eyesSleep'; }
      nextIdleHand = now + 8000;
    } else if (!scene && !threat && !event && joyUntil <= gt) {      // now and then the sunglasses
      if (now > nextShades) { shadesUntil = now + 5000; nextShades = now + 60000 + Math.random() * 60000; }
      shades = show == null && now < shadesUntil;
    }
    if (!hat && !threat && now < crownUntil) hat = 'crown';
    // it always floats a little (not while it is being moved by the mouse)
    if (!drag && !sz) { sx += Math.sin(t * 0.75) * 1.8 + Math.sin(t * 0.31) * 0.8; sy += Math.sin(t * 1.25) * 2.4; rot += Math.sin(t * 0.55) * 1.2; }
    // body: breathing, nodding while talking, a little hop at the start of a sentence
    const breathe = 1.01 + 0.01 * Math.sin(t * 1.6);
    const tiltTarget = talking ? Math.sin(t * 5.2) * 3 * (0.4 + open * 0.6) : Math.sin(t * 0.7) * 0.8;
    tilt += (tiltTarget - tilt) * (1 - Math.exp(-dt * 6));
    const h = (now - hopAt) / 420, hop = h < 1 ? -Math.sin(h * Math.PI) * 9 : 0;
    const k2 = threat === 'doom' || threat === 'heroDoom' ? 0.94 + 0.04 * Math.sin(t * 19) : 1;      // (it cringes a little)
    cv.style.transform = 'translate(' + sx.toFixed(1) + '%,' + (hop + hopY + sy).toFixed(1) + '%) rotate(' + (tilt + rot).toFixed(2) + 'deg) scale(' + ((1 + lean) * k2 * breathe * (1 - open * 0.015)).toFixed(4) + ',' + ((1 + lean) * k2 * breathe * (1 + open * 0.03)).toFixed(4) + ')';
    const siren = threat === 'visit' || threat === 'doom' || threat === 'heroDoom' ? Math.floor(t * 4) % 2 : null;
    const wag = mouth === 11 ? Math.round(Math.sin(t * 7) * 16) / 100 : 0;
    if (editOn) placeDot();
    const stretch = talking ? 0.9 + Math.round(open * 5) / 20 : 1;
    const sweatY = sweat ? Math.round(((t * 40) % 40)) : 0;
    const f = { talking, eyes, mouth, stretch, hand: show, side: handSide, pop: Math.round(pop * 40) / 40, wave: Math.round(wave * 60) / 60, fearHand, sweat, sweat3, sweatY, roll: roll == null ? null : Math.round(roll * 12) / 12, alarm, fear: isFear, party, lift, swing, question, questionY: question ? Math.round(Math.sin(t * 5) * 14) : 0, both, hat, shades, zzz, confetti, siren, wag, red, steam, fist, prop, beat, notes };
    const key = [talking ? 1 : 0, eyes, mouth, stretch, show, f.side, f.pop, f.wave, fearHand, sweat, sweat3, sweatY, f.roll, alarm, party, lift, swing, question, f.questionY, both, hat, shades, zzz, confetti, siren, wag, red, steam, fist, prop, beat, notes].join('|');
    if (key !== drawn && ready(img.globe)) { drawn = key; draw(f); stats.draws++; stats.last = f; stats.threat = threat; }
    stats.frames++;
    requestAnimationFrame(frame);
  }
  const stats = { frames: 0, draws: 0, last: null, threat: '' };
  for (const i of [img.globe, ...img.eyes, ...img.mouth, ...img.hand, ...Object.values(fear)]) i.addEventListener('load', () => { drawn = ''; });

  // ---- moving and sizing it ----
  function sync() {
    if (!cv.isConnected && document.body) { document.body.appendChild(cv); document.body.appendChild(dot); document.body.appendChild(tag); }
    const now = (getSituation && getSituation()) || '';
    if (now !== situation && !drag && !sz) { situation = now; if (running) glide(); }
    tag.style.display = placing ? 'block' : 'none'; if (placing) tag.textContent = 'Platz für ' + PLACE_NAMES[placing] + ': Maskottchen hinziehen';
    const show = !!(cfg.on !== false && (isActive() || cfg.oldVoice === true));
    cv.style.display = show ? 'block' : 'none';
    const edit = show && canEdit();
    if (!edit) picked = false;
    editOn = edit; dot.style.display = edit ? 'block' : 'none'; if (edit) placeDot();
    cv.style.zIndex = edit ? '100000' : '51';      // (above the green frames of the layout editor, which cover the whole picture)
    cv.style.pointerEvents = edit ? 'auto' : 'none'; cv.style.cursor = edit ? 'move' : ''; cv.style.outline = edit ? '3px dashed #38ff5e' : '';
    if (show && !running) { running = true; last = 0; resize(); requestAnimationFrame(frame); }
    if (!show) running = false;
  }
  const save = () => { clearTimeout(saveTimer); saveTimer = setTimeout(() => { if (onMoved) onMoved({ ...cfg }); }, 300); };
  const canEdit = () => !!placing || isEditing();
  const saveNow = () => { clearTimeout(saveTimer); if (onMoved) onMoved({ ...cfg }); };      // (at once: while paused the game clock holds timers back)
  const clampPos = v => Math.max(5, Math.min(100, v));
  const setSize = v => { cfg.size = Math.round(Math.max(SMIN, Math.min(SMAX, v))); resize(); save(); };
  function currentPos() { const r = parseFloat(getComputedStyle(cv).right) || 0, b = parseFloat(getComputedStyle(cv).bottom) || 0; const p = spot(); if (p.x == null || p.y == null) { p.x = clampPos(100 - r / innerWidth * 100); p.y = clampPos(100 - b / innerHeight * 100); } }
  cv.addEventListener('pointerdown', e => { if (!canEdit()) return; e.preventDefault(); e.stopPropagation(); cv.style.transition = ''; currentPos(); picked = true; drag = { x: e.clientX, y: e.clientY, x0: spot().x, y0: spot().y }; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => { if (!drag) return; const p = spot(); p.x = clampPos(drag.x0 + (e.clientX - drag.x) / innerWidth * 100); p.y = clampPos(drag.y0 + (e.clientY - drag.y) / innerHeight * 100); place(); });
  cv.addEventListener('pointerup', () => { if (!drag) return; drag = null; saveNow(); if (placing) { placing = null; glide(); sync(); } });
  cv.addEventListener('click', e => e.stopPropagation());
  cv.addEventListener('wheel', e => { if (!canEdit()) return; e.preventDefault(); e.stopPropagation(); setSize(sizePct() * (e.deltaY < 0 ? 1.06 : 1 / 1.06)); }, { passive: false });
  cv.addEventListener('dblclick', e => { if (!canEdit()) return; e.stopPropagation(); cfg.x = null; cfg.y = null; cfg.size = 100; resize(); save(); });
  // the green dot: drag away from the middle = bigger, towards it = smaller
  dot.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); currentPos(); const r = cv.getBoundingClientRect(); sz = { cx: r.left + r.width / 2, cy: r.top + r.height / 2, d0: Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2)) || 1, s0: sizePct() }; dot.setPointerCapture(e.pointerId); });
  dot.addEventListener('pointermove', e => { if (!sz) return; cfg.size = Math.round(Math.max(SMIN, Math.min(SMAX, sz.s0 * Math.hypot(e.clientX - sz.cx, e.clientY - sz.cy) / sz.d0))); resize(); });
  dot.addEventListener('pointerup', () => { if (!sz) return; sz = null; save(); });
  dot.addEventListener('click', e => e.stopPropagation());
  window.addEventListener('pointerdown', e => { if (e.target !== cv) picked = false; }, true);
  window.addEventListener('keydown', e => {
    if (!picked || !canEdit() || !/^Arrow(Left|Right|Up|Down)$/.test(e.key)) return;
    e.preventDefault(); e.stopImmediatePropagation(); cv.style.transition = ''; currentPos(); const p = spot(); const st = e.shiftKey ? 1 : e.altKey ? 0.05 : 0.25;
    if (e.key === 'ArrowLeft') p.x = clampPos(p.x - st); else if (e.key === 'ArrowRight') p.x = clampPos(p.x + st); else if (e.key === 'ArrowUp') p.y = clampPos(p.y - st); else p.y = clampPos(p.y + st);
    place(); save();
  }, true);
  window.addEventListener('resize', () => { if (running) resize(); });
  setInterval(sync, 300);

  return {
    /** settings from config.json "moderatorMascot" */
    set(o) { if (o && typeof o === 'object') cfg = { ...cfg, ...o }; resize(); sync(); },
    /** what the next sentence is about (welcome, gift, country, lead, ...): decides its mood */
    mood(kind) { nextKind = kind; nextKindAt = realNow(); wake(); },
    /** a country takes the lead: the crown for a few seconds */
    crown() { crownUntil = realNow() + 5000; wake(); },
    /** a reaction without speech: 'gift' / 'rose' (a heart, star eyes) */
    react(kind) {
      const now = realNow(); wake();
      if (kind === 'rose') {      // the look of the cat appearance: hearts in the eyes, the heart sign, little hearts rising; more roses make it last longer
        const t = performance.now();
        if (!event || t > event.until || !event.rose) event = { kind: 'cat', at: t, until: t + 3000, rose: true }; else if (event.rose) event.until = t + 3000;
        joyUntil = 0; react = null; hand = null; hopAt = now; nextKind = kind; nextKindAt = now;
      } else if (kind === 'gift') { const hh = moodHand(MOODS.thanks, now); showHand(hh, now, 2800); react = { eyes: pick('reyes', [EYES.stars, EYES.happy]), mouth: 1, until: now + 2800 }; hopAt = now; nextKind = kind; nextKindAt = now; }
    },
    /** a harmless appearance begins (santa, ufo, cows, astronaut, invaders, cat) */
    event(kind, ms) { if (SHOW_LOOKS[kind]) { const now = performance.now(); event = { kind, at: now, until: now + (ms || 6000) }; joyUntil = 0; } },
    /** the destroyed globe has come together again */
    cheer() { wake(); healed = true; joyAt = performance.now(); joyUntil = joyAt + 5200; event = null; react = null; hand = null; },
    /** game moments for the figure player (wheel, pick_*, almost, winner): the built-in globe has nothing special for them */
    moment() { },
    placeCmd,
    get: () => ({ ...cfg }), stats, el: cv,
    /** for the hidden tests only: pretend to have been quiet for a while / show one gesture */
    testQuiet(ms) { busyAt = realNow() - ms; },
    testScene(name) { wake(); hand = null; react = null; scene = { name, at: realNow(), until: realNow() + SCENES[name].ms }; calmAt = 0; },
    testHand(h, side) { showHand(h, realNow(), 2500); handSide = side; wake(); },
    /** shown because of the old voice (the AI moderator itself is off)? */
    oldVoiceShown: () => cfg.on !== false && cfg.oldVoice === true,
  };
}
