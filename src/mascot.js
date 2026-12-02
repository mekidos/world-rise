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

const BASE = 200;      // px at 100 % (room for the hands beside the globe)
const U = 700;         // the drawing is laid out in 700 x 700 units
const SMIN = 25, SMAX = 400;
const EYES = { open: 0, half: 1, shut: 2, happy: 3, left: 4, right: 5, up: 6, wink: 7, wow: 8, stars: 9, proud: 10, squeeze: 11 };
const CAN_BLINK = [0, 4, 5, 6, 8, 10];
const HAND = { wave: 0, thumb: 1, point: 2, clap: 3, palm: 4, victory: 5, fist: 6, heart: 7 };
// mouths: 0 shut, 1 big smile, 2 slightly open, 3 half, 4 wide, 5 laughing, 6 O, 7 U, 8 E (teeth), 9 F, 10 surprised, 11 tongue
const MOUTHS = { low: [2, 7, 9], mid: [3, 8, 6, 2, 9], high: [4, 5, 3, 6, 10] };
const MOODS = {
  hello: { eyes: [EYES.open, EYES.happy, EYES.wink], hands: [HAND.wave, HAND.victory, HAND.palm, HAND.thumb], end: [1] },
  thanks: { eyes: [EYES.stars, EYES.happy, EYES.squeeze], hands: [HAND.heart], end: [1, 11] },
  news: { eyes: [EYES.proud, EYES.open, EYES.wow], hands: [HAND.point, HAND.fist, HAND.palm, HAND.thumb], end: [1, 0] },
  cheer: { eyes: [EYES.happy, EYES.squeeze, EYES.stars], hands: [HAND.clap, HAND.victory, HAND.fist, HAND.thumb], end: [1, 11] },
  talk: { eyes: [EYES.open, EYES.up, EYES.proud, EYES.left, EYES.right, EYES.wow], hands: [HAND.palm, HAND.point, HAND.thumb, HAND.wave, HAND.victory, HAND.clap, HAND.fist], end: [0, 1] },
};
const THANKS_ALT = [HAND.thumb, HAND.clap];      // the heart stays special: if it was just shown, a thank-you gets one of these
const IDLE_HANDS = [HAND.wave, HAND.clap, HAND.thumb, HAND.victory];
const KIND_MOOD = { welcome: 'hello', botGreeting: 'hello', test: 'hello', gift: 'thanks', bigGift: 'thanks', rose: 'thanks', botThanks: 'thanks', follow: 'thanks',
  country: 'news', botCountry: 'news', lead: 'news', score: 'news', almost: 'news', start: 'cheer', end: 'cheer' };

// reactions to the harmless appearances: s = seconds since it began; e = eyes, m = mouth (a number = one of the first 12 pictures)
const SHOW_LOOKS = {
  santa: s => ({ e: s < 1.6 ? 'eyesStunned' : 'eyesJoy', m: s < 1.6 ? 10 : 'mouthJoy', hand: s < 1.6 ? null : HAND.wave, rot: Math.sin(s * 2) * 5, sx: Math.sin(s * 0.9) * 4 }),
  // the abduction, in step with the picture (src/hitfx.js 'ufo'): it arrives (puzzled), the cow goes up the beam (shocked), it leaves (waving, with tears)
  ufo: s => s < 1.45 ? { e: 'eyesPuzzled', m: 'mouthHmm', question: true, rot: Math.sin(s * 1.8) * 9 }
    : s < 3.1 ? { e: 'eyesStunned', m: 10, fearHand: 'handCheeks', rot: Math.sin(s * 22) * 3 }
    : { e: 'eyesCry', m: 'mouthWobble', hand: HAND.wave, rot: Math.sin(s * 2.5) * 5 },
  cows: s => s % 3.2 < 1.8 ? { e: 'eyesFlat', m: 'mouthPout', rot: -6 } : { e: 'eyesStunned', m: 10, fearHand: 'handCheeks', rot: 4 },      // (not amused, then stunned)
  astronaut: s => ({ e: s % 4 < 2.4 ? 'eyesSkeptic' : 'eyesSuspicious', m: 'mouthSkeptic', question: s % 5 > 3.4, rot: Math.sin(s * 0.55) * 10, sx: Math.sin(s * 0.55) * 5 }),
  invaders: s => ({ e: 'eyesSuspicious', m: s % 3 < 2 ? 'mouthSkeptic' : 'mouthHmm', fearHand: 'handShade', rot: Math.sin(s * 1.3) * 8 }),
  cat: s => ({ e: 'eyesHearts', m: 'mouthJoy', hand: HAND.heart, rot: Math.sin(s * 3) * 5 }),
};

const load = name => { const i = new Image(); i.src = 'assets/mascot/' + name + '.webp'; return i; };

export function createMascot({ isActive, isEditing, onMoved, getThreat, onLog }) {
  let cfg = { on: true, size: 100, thresh: 0.1, x: null, y: null, oldVoice: false };
  // oldVoice: the mascot is also shown without the AI moderator and talks with the old speech output (bots included)
  const audio = createMascotAudio(() => cfg.oldVoice === true);
  const img = { globe: load('globe'), eyes: [], mouth: [], hand: [] };
  for (let i = 0; i < 12; i++) { img.eyes.push(load('eyes' + i)); img.mouth.push(load('mouth' + i)); }
  for (let i = 0; i < 8; i++) img.hand.push(load('hand' + i));
  const fear = {}; for (const n of ['eyesScared', 'eyesCry', 'eyesDizzy', 'eyesEmpty', 'mouthWobble', 'mouthScream', 'mouthClench', 'sweat', 'sweat3', 'handCover', 'handCheeks',
    'eyesSkeptic', 'eyesPuzzled', 'eyesFlat', 'eyesHearts', 'eyesJoy', 'eyesStunned', 'eyesSuspicious', 'eyesJoyTears', 'mouthSkeptic', 'mouthHmm', 'mouthPout', 'mouthJoy',
    'handsUpL', 'handsUpR', 'fistsUpL', 'fistsUpR', 'handShade', 'question']) fear[n] = load(n);
  const cv = document.createElement('canvas'); cv.id = 'mascot';
  cv.style.cssText = 'position:fixed;z-index:51;display:none;pointer-events:none;transform-origin:50% 85%;will-change:transform';
  const ctx = cv.getContext('2d');
  const dot = document.createElement('div'); dot.title = 'Ziehen: Größe';      // the green dot for the size (pause / edit mode only)
  dot.style.cssText = 'position:fixed;z-index:100001;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;background:#38ff5e;border:3px solid #04170a;cursor:nwse-resize;display:none;box-sizing:border-box';
  let px = 0, running = false, last = 0, t = 0, drawn = '', drag = null, picked = false, saveTimer = null, editOn = false;
  const last_ = {};      // the last pick of each list (never the same twice in a row)
  function pick(key, list) { let v = list[Math.floor(Math.random() * list.length)]; for (let i = 0; i < 6 && list.length > 1 && v === last_[key]; i++) v = list[Math.floor(Math.random() * list.length)]; last_[key] = v; return v; }
  const handUsed = {};      // when each gesture was shown last: the oldest comes first (one of the two oldest, so it is not a fixed order)
  function chooseHand(list) {
    const s = [...list].sort((a, b) => (handUsed[a] || 0) - (handUsed[b] || 0));
    const h = s.length > 1 && Math.random() < 0.35 ? s[1] : s[0]; handUsed[h] = performance.now(); return h;
  }

  // ---- what the face is doing ----
  let nextKind = null, nextKindAt = 0, mood = null, moodEyes = 0, hand = null, handSide = 1, handAt = 0, handUntil = 0;
  let talkingWas = false, silentSince = 0, hopAt = -1e9, tilt = 0;
  let mouth = 0, mouthAt = 0, endMouth = 0, endUntil = 0;
  let blinkAt = -1e9, nextBlink = 0, look = EYES.open, lookUntil = 0, nextLook = 0, idleMouth = 0, idleUntil = 0;
  let react = null, nextIdleHand = performance.now() + 9000 + Math.random() * 8000;      // react: a short reaction without speech (a gift)
  let threatWas = '', threatAt = 0, activeEnd = 0, fearStep = 0, fearAt = 0, sawDoom = false;
  const log = l => { if (onLog) onLog(l); };
  let seen = [];      // (log: what was really shown during an appearance)
  const logEnd = why => { if (!event) return; log('Reaktion ' + event.kind + ' Ende (' + why + '): ' + (seen.join(' > ') || 'NICHTS gezeichnet')); seen = []; };
  let healed = false, event = null, joyAt = 0, joyUntil = 0;

  function showHand(h, now, ms) { hand = h; handSide = h === HAND.heart ? 0 : Math.random() < 0.5 ? -1 : 1; handAt = now; handUntil = now + ms; }
  function moodHand(m, now) {
    if (m === MOODS.thanks) return now - (handUsed[HAND.heart] || -1e9) < 7000 ? chooseHand(THANKS_ALT) : chooseHand([HAND.heart]);
    return chooseHand(m.hands);
  }
  function startSentence(now) {
    const name = now - nextKindAt < 4000 ? (KIND_MOOD[nextKind] || 'talk') : 'talk';
    mood = MOODS[name]; moodEyes = pick('eyes', mood.eyes);
    showHand(moodHand(mood, now), now, 60000); hopAt = now;
  }

  function sizePct() { return Math.max(SMIN, Math.min(SMAX, +cfg.size || 100)); }
  function sizePx() { return Math.round(BASE * sizePct() / 100); }
  function place() {
    const s = sizePx(); cv.style.width = cv.style.height = s + 'px';
    if (cfg.x != null && cfg.y != null) { cv.style.right = (100 - cfg.x) + 'vw'; cv.style.bottom = (100 - cfg.y) + 'vh'; }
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
  function draw(f) {
    const k = px / U; ctx.setTransform(k, 0, 0, k, 0, 0); ctx.clearRect(0, 0, U, U);
    const gx = 350 - 231, gy = U - 556 - 6, cx = 350, cy = gy + 318;
    ctx.drawImage(img.globe, gx, gy);
    if (f.talking || f.alarm) {      // the ball on the antenna glows while the voice speaks (red while it is afraid)
      const c = f.alarm ? '255,70,60' : '255,220,60', g = ctx.createRadialGradient(cx + 2, gy + 26, 4, cx + 2, gy + 26, 52); g.addColorStop(0, 'rgba(' + c + ',.95)'); g.addColorStop(0.45, 'rgba(' + c + ',.6)'); g.addColorStop(1, 'rgba(' + c + ',0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx + 2, gy + 26, 52, 0, Math.PI * 2); ctx.fill();
    }
    // cheeks (pale when afraid)
    ctx.fillStyle = f.fear ? 'rgba(170,200,255,.45)' : 'rgba(255,105,140,.55)';
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(cx + s * 150, cy + 45, 34, 20, 0, 0, Math.PI * 2); ctx.fill(); }
    // eyes (anchored at the eyebrows, so they stay in place while blinking)
    const e = typeof f.eyes === 'string' ? fear[f.eyes] : img.eyes[f.eyes];
    if (ready(e)) { const w = e.naturalWidth * 1.8, h = e.naturalHeight * 1.8; ctx.drawImage(e, cx - w / 2, cy - 148, w, h); }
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
    part(m, cx, cy + 100, 1.3, 1, f.stretch);
    // sweat
    if (f.sweat) part(fear.sweat, cx + 175, cy - 125 + f.sweatY, 1.1);
    if (f.sweat3) part(fear.sweat3, cx - 175, cy - 175 + f.sweatY * 0.6, 1.1);
    // hands
    if (f.question) part(fear.question, cx + 210, cy - 205 + f.questionY, 1.35);
    if (f.party) {      // cheering: both hands stretched up, left and right of the globe
      for (const s of [-1, 1]) { ctx.save(); ctx.translate(cx + s * 258, cy - 60 - f.lift); ctx.rotate(s * f.swing); part(fear[f.party + (s < 0 ? 'L' : 'R')], 0, 0, 1.55); ctx.restore(); }
    }
    else if (f.fearHand === 'handShade') part(fear.handShade, cx - 60, cy - 150, 1.9);
    else if (f.fearHand) { if (f.fearHand === 'handCover') part(fear.handCover, cx, cy - 50, 2.0); else part(fear.handCheeks, cx, cy + 70, 2.5); }
    else if (f.hand != null && f.pop > 0) {
      const x = cx + f.side * 238, y = f.side ? cy + 100 : cy + 148;
      ctx.save(); ctx.translate(x, y); ctx.rotate(f.wave); ctx.scale((f.side < 0 ? -1 : 1) * f.pop, f.pop);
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
      if (now > idleUntil) { idleMouth = 0; if (Math.random() < dt * 0.14) { idleMouth = Math.random() < 0.8 ? 1 : 11; idleUntil = now + 1500 + Math.random() * 1500; } }
      mouth = idleMouth;
    }
    // eyes: the mood of the sentence (with glances in between), glances when quiet, blinking
    if (now > nextLook) { look = pick('look', talking ? [moodEyes, moodEyes, EYES.open, EYES.left, EYES.right, EYES.up] : [EYES.left, EYES.right, EYES.up, EYES.open, EYES.wink]); lookUntil = now + (look === EYES.wink ? 450 : 700 + Math.random() * 900); nextLook = lookUntil + (talking ? 700 : 2500 + Math.random() * 4000); }
    let eyes = react ? react.eyes : now < lookUntil ? look : (talking || now < endUntil) ? moodEyes : EYES.open;
    if (now > nextBlink) { blinkAt = now; nextBlink = now + 2600 + Math.random() * 3800; }
    const b = now - blinkAt;      // blink: half - shut - half
    if (b < 190 && CAN_BLINK.includes(eyes)) eyes = b < 50 || b > 130 ? EYES.half : EYES.shut;
    // when quiet: now and then a gesture (the one that was not there for the longest time)
    if (!talking && !threat && hand == null && !react && now > nextIdleHand) { const h = chooseHand(IDLE_HANDS); showHand(h, now, 1900); if (h === HAND.wave) react = { eyes: EYES.happy, mouth: 1, until: now + 1900 }; nextIdleHand = now + 12000 + Math.random() * 13000; }
    if (talking || hand != null) nextIdleHand = Math.max(nextIdleHand, now + 8000);
    // the hand: pops in with a little overshoot, moves, pops out
    let show = null, pop = 0, wave = 0;
    if (hand != null) {
      const a = (now - handAt) / 260, z = (handUntil - now) / 180;
      if (z <= 0) hand = null;
      else {
        show = hand; const p = Math.min(1, a), back = 1 + 2.7 * Math.pow(p - 1, 3) + 1.7 * Math.pow(p - 1, 2); pop = Math.max(0, back * Math.min(1, z));
        const s = (now - handAt) / 1000;
        wave = hand === HAND.wave ? Math.sin(s * 11) * 0.28 : hand === HAND.clap ? Math.sin(s * 22) * 0.08 : hand === HAND.fist ? Math.sin(s * 9) * 0.16 : hand === HAND.heart ? Math.sin(s * 6) * 0.05 : Math.sin(s * 4) * 0.07;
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
    } else if (threat === 'doom' || threat === 'heroDoom') {      // the globe is destroyed: big fear and hard shaking in every direction
      if (now - fearAt > 1100) { fearAt = now; fearStep++; }
      const st = fearStep % 4;
      if (threat === 'heroDoom') {      // the hero races round the globe: the eyes run round after him, now and then they are dizzy
        eyes = st === 3 ? 'eyesDizzy' : 'eyesEmpty'; roll = t * 9;
        mouth = ['mouthScream', 'mouthWobble', 'mouthScream', 'mouthClench'][st];
        fearHand = st === 3 ? 'handCheeks' : null;
      } else {
        eyes = st < 2 ? 'eyesScared' : 'eyesCry';
        mouth = ['mouthScream', 'mouthWobble', 'mouthScream', 'mouthClench'][st];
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
    if (event && now > event.until) { logEnd('Zeit um'); event = null; }
    if (joyUntil > now && !(threat === 'doom' || threat === 'heroDoom')) {
      const j = (now - joyAt) / 1000;
      party = Math.floor(j / 1.3) % 2 ? 'fistsUp' : 'handsUp'; lift = Math.round(Math.abs(Math.sin(j * 7)) * 34); swing = Math.round(Math.sin(j * 7) * 12) / 100;
      eyes = ['eyesJoy', 'eyesJoy', EYES.happy, 'eyesJoyTears'][Math.floor(j / 0.9) % 4]; if (!talking) mouth = 'mouthJoy';
      show = null; fearHand = null; sweat = sweat3 = alarm = isFear = false; roll = null; sx = Math.sin(j * 3.5) * 3; sy = 0; rot = Math.sin(j * 7) * 6; hopY = -Math.abs(Math.sin(j * 5.5)) * 11;
    } else if (event && !threat) {
      const l = SHOW_LOOKS[event.kind]((now - event.at) / 1000);
      eyes = l.e; if (!talking) mouth = l.m; show = l.hand ?? null; fearHand = l.fearHand || null; question = !!l.question; rot = l.rot || 0; sx = l.sx || 0;
      if (show != null) { handSide = show === HAND.heart ? 0 : 1; pop = 1; wave = show === HAND.wave ? Math.sin(t * 11) * 0.28 : 0; }
      hand = null;
    }
    // body: breathing, nodding while talking, a little hop at the start of a sentence
    const breathe = 1.01 + 0.01 * Math.sin(t * 1.6);
    const tiltTarget = talking ? Math.sin(t * 5.2) * 3 * (0.4 + open * 0.6) : Math.sin(t * 0.7) * 0.8;
    tilt += (tiltTarget - tilt) * (1 - Math.exp(-dt * 6));
    const h = (now - hopAt) / 420, hop = h < 1 ? -Math.sin(h * Math.PI) * 9 : 0;
    const k2 = threat === 'doom' || threat === 'heroDoom' ? 0.94 + 0.04 * Math.sin(t * 19) : 1;      // (it cringes a little)
    cv.style.transform = 'translate(' + sx.toFixed(1) + '%,' + (hop + hopY + sy).toFixed(1) + '%) rotate(' + (tilt + rot).toFixed(2) + 'deg) scale(' + (k2 * breathe * (1 - open * 0.015)).toFixed(4) + ',' + (k2 * breathe * (1 + open * 0.03)).toFixed(4) + ')';
    if (editOn) placeDot();
    const stretch = talking ? 0.9 + Math.round(open * 5) / 20 : 1;
    const sweatY = sweat ? Math.round(((t * 40) % 40)) : 0;
    const f = { talking, eyes, mouth, stretch, hand: show, side: handSide, pop: Math.round(pop * 40) / 40, wave: Math.round(wave * 60) / 60, fearHand, sweat, sweat3, sweatY, roll: roll == null ? null : Math.round(roll * 12) / 12, alarm, fear: isFear, party, lift, swing, question, questionY: question ? Math.round(Math.sin(t * 5) * 14) : 0 };
    const key = [talking ? 1 : 0, eyes, mouth, stretch, show, f.side, f.pop, f.wave, fearHand, sweat, sweat3, sweatY, f.roll, alarm, party, lift, swing, question, f.questionY].join('|');
    if (key !== drawn && ready(img.globe)) { drawn = key; draw(f); stats.draws++; stats.last = f; stats.threat = threat; }
    stats.frames++;
    if (event) { const k = f.party ? 'Jubel' : String(f.eyes) + (threat ? ' [ueberlagert: ' + threat + ']' : '') + (talking ? ' [spricht]' : ''); if (seen[seen.length - 1] !== k && seen.length < 14) seen.push(k); }
    requestAnimationFrame(frame);
  }
  const stats = { frames: 0, draws: 0, last: null, threat: '' };
  for (const i of [img.globe, ...img.eyes, ...img.mouth, ...img.hand, ...Object.values(fear)]) i.addEventListener('load', () => { drawn = ''; });

  // ---- moving and sizing it ----
  function sync() {
    if (!cv.isConnected && document.body) { document.body.appendChild(cv); document.body.appendChild(dot); }
    const show = !!(cfg.on !== false && (isActive() || cfg.oldVoice === true));
    cv.style.display = show ? 'block' : 'none';
    const edit = show && isEditing();
    if (!edit) picked = false;
    editOn = edit; dot.style.display = edit ? 'block' : 'none'; if (edit) placeDot();
    cv.style.zIndex = edit ? '100000' : '51';      // (above the green frames of the layout editor, which cover the whole picture)
    cv.style.pointerEvents = edit ? 'auto' : 'none'; cv.style.cursor = edit ? 'move' : ''; cv.style.outline = edit ? '3px dashed #38ff5e' : '';
    if (show && !running) { running = true; last = 0; resize(); requestAnimationFrame(frame); }
    if (!show) running = false;
  }
  const save = () => { clearTimeout(saveTimer); saveTimer = setTimeout(() => { if (onMoved) onMoved({ ...cfg }); }, 300); };
  const clampPos = v => Math.max(5, Math.min(100, v));
  const setSize = v => { cfg.size = Math.round(Math.max(SMIN, Math.min(SMAX, v))); resize(); save(); };
  function currentPos() { const r = parseFloat(getComputedStyle(cv).right) || 0, b = parseFloat(getComputedStyle(cv).bottom) || 0; if (cfg.x == null || cfg.y == null) { cfg.x = clampPos(100 - r / innerWidth * 100); cfg.y = clampPos(100 - b / innerHeight * 100); } }
  cv.addEventListener('pointerdown', e => { if (!isEditing()) return; e.preventDefault(); e.stopPropagation(); currentPos(); picked = true; drag = { x: e.clientX, y: e.clientY, x0: cfg.x, y0: cfg.y }; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => { if (!drag) return; cfg.x = clampPos(drag.x0 + (e.clientX - drag.x) / innerWidth * 100); cfg.y = clampPos(drag.y0 + (e.clientY - drag.y) / innerHeight * 100); place(); });
  cv.addEventListener('pointerup', () => { if (!drag) return; drag = null; save(); });
  cv.addEventListener('click', e => e.stopPropagation());
  cv.addEventListener('wheel', e => { if (!isEditing()) return; e.preventDefault(); e.stopPropagation(); setSize(sizePct() * (e.deltaY < 0 ? 1.06 : 1 / 1.06)); }, { passive: false });
  cv.addEventListener('dblclick', e => { if (!isEditing()) return; e.stopPropagation(); cfg.x = null; cfg.y = null; cfg.size = 100; resize(); save(); });
  // the green dot: drag away from the middle = bigger, towards it = smaller
  let sz = null;
  dot.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); currentPos(); const r = cv.getBoundingClientRect(); sz = { cx: r.left + r.width / 2, cy: r.top + r.height / 2, d0: Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2)) || 1, s0: sizePct() }; dot.setPointerCapture(e.pointerId); });
  dot.addEventListener('pointermove', e => { if (!sz) return; cfg.size = Math.round(Math.max(SMIN, Math.min(SMAX, sz.s0 * Math.hypot(e.clientX - sz.cx, e.clientY - sz.cy) / sz.d0))); resize(); });
  dot.addEventListener('pointerup', () => { if (!sz) return; sz = null; save(); });
  dot.addEventListener('click', e => e.stopPropagation());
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
    /** a reaction without speech: 'gift' / 'rose' (a heart, star eyes) */
    react(kind) {
      const now = performance.now();
      if (kind === 'gift' || kind === 'rose') { const hh = moodHand(MOODS.thanks, now); showHand(hh, now, 2800); react = { eyes: pick('reyes', [EYES.stars, EYES.happy]), mouth: 1, until: now + 2800 }; hopAt = now; nextKind = kind; nextKindAt = now; }
    },
    /** a harmless appearance begins (santa, ufo, cows, astronaut, invaders, cat) */
    event(kind, ms) { logEnd('naechster Auftritt'); log('Auftritt ' + kind + (SHOW_LOOKS[kind] ? '' : ' (keine Reaktion vorgesehen)') + ' | Maskottchen ' + (running ? 'sichtbar' : 'AUS')); if (SHOW_LOOKS[kind]) { const now = performance.now(); event = { kind, at: now, until: now + (ms || 6000) }; joyUntil = 0; } },
    /** the destroyed globe has come together again */
    cheer() { logEnd('Jubel'); log('Jubel (Globus setzt sich zusammen)'); healed = true; joyAt = performance.now(); joyUntil = joyAt + 5200; event = null; react = null; hand = null; },
    get: () => ({ ...cfg }), stats, el: cv,
    /** shown because of the old voice (the AI moderator itself is off)? */
    oldVoiceShown: () => cfg.on !== false && cfg.oldVoice === true,
  };
}
