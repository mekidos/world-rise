// The AI moderator's mascot: a small cartoon globe with a face in the bottom right corner of the game window.
// Its mouth follows the loudness of the moderator's voice (src/mascot-audio.js). It blinks now and then, breathes
// slowly and nods a little while it talks; when it is quiet it smiles from time to time.
// Cheap to run: the globe itself is drawn once into a cache; the face is drawn again only when it really changes
// (mouth, blink, smile); breathing and nodding are a CSS transform (done by the compositor). When the window is
// hidden, requestAnimationFrame stops by itself; when the mascot is off, the loop stops completely.
// Settings (config.json "moderatorMascot"): { on, size (50..200 %), thresh (0..1), x, y (position of the bottom right
// corner, in % of the window; empty = standard place) }. In the edit mode of the game it can be dragged with the mouse.
import { createMascotAudio } from './mascot-audio.js';

const BASE = 150;      // px at 100 %

export function createMascot({ isActive, isEditing, onMoved }) {
  let cfg = { on: true, size: 100, thresh: 0.1, x: null, y: null, oldVoice: false };
  // oldVoice: the mascot is also shown without the AI moderator and talks with the old speech output (bots included)
  const audio = createMascotAudio(() => cfg.oldVoice === true);
  const cv = document.createElement('canvas'); cv.id = 'mascot';
  cv.style.cssText = 'position:fixed;z-index:51;display:none;pointer-events:none;transform-origin:50% 85%;will-change:transform';
  const ctx = cv.getContext('2d');
  let px = 0, body = null, running = false, last = 0, t = 0;
  let mouth = 0, smile = 0, smileTarget = 0, nextSmile = 0, blinkUntil = 0, nextBlink = 0, tilt = 0, drawn = '';
  let drag = null;

  function sizePx() { return Math.round(BASE * Math.max(0.5, Math.min(2, (+cfg.size || 100) / 100))); }
  function place() {
    const s = sizePx(); cv.style.width = cv.style.height = s + 'px';
    if (cfg.x != null && cfg.y != null) { cv.style.right = (100 - cfg.x) + 'vw'; cv.style.bottom = (100 - cfg.y) + 'vh'; }
    else { cv.style.right = '1.2vw'; cv.style.bottom = 'calc(1.2vw + 3.4vw)'; }      // (standard: just above the "AI Moderator" sign)
  }
  function resize() {
    const s = sizePx(), d = Math.min(2, window.devicePixelRatio || 1), n = Math.round(s * d);
    if (n !== px) { px = n; cv.width = cv.height = n; body = null; drawn = ''; }
    place();
  }

  // ---- the globe (drawn once per size) ----
  function drawBody() {
    const n = px, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d');
    const r = n * 0.40, cx = n / 2, cy = n * 0.56;
    // antenna with a little ball (it glows while the moderator speaks: drawn with the face)
    g.strokeStyle = '#2b4a6b'; g.lineWidth = n * 0.022; g.lineCap = 'round';
    g.beginPath(); g.moveTo(cx, cy - r * 0.96); g.quadraticCurveTo(cx + r * 0.08, cy - r * 1.18, cx + r * 0.02, cy - r * 1.3); g.stroke();
    // soft shadow
    g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(cx, cy + r * 1.02, r * 0.7, r * 0.12, 0, 0, Math.PI * 2); g.fill();
    // sea
    const sea = g.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
    sea.addColorStop(0, '#6fd3ff'); sea.addColorStop(0.55, '#1f8fe0'); sea.addColorStop(1, '#0b4f9a');
    g.fillStyle = sea; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
    // land (simple cartoon blobs, clipped to the globe)
    g.save(); g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.clip();
    const land = g.createLinearGradient(cx - r, cy - r, cx + r, cy + r); land.addColorStop(0, '#7ee36b'); land.addColorStop(1, '#2fa34a');
    g.fillStyle = land;
    const blob = (x, y, w, h, rot) => { g.beginPath(); g.ellipse(cx + x * r, cy + y * r, w * r, h * r, rot, 0, Math.PI * 2); g.fill(); };
    blob(-0.62, -0.38, 0.42, 0.26, -0.5); blob(-0.45, 0.25, 0.2, 0.42, 0.3); blob(0.55, -0.45, 0.45, 0.22, 0.2); blob(0.62, 0.2, 0.3, 0.36, -0.2); blob(0.1, 0.86, 0.6, 0.18, 0); blob(-0.05, -0.92, 0.5, 0.14, 0);
    g.restore();
    // shine and rim
    const sh = g.createRadialGradient(cx - r * 0.45, cy - r * 0.5, 0, cx - r * 0.45, cy - r * 0.5, r * 0.6); sh.addColorStop(0, 'rgba(255,255,255,.55)'); sh.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = sh; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#0a3466'; g.lineWidth = n * 0.02; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke();
    body = c;
  }

  // ---- the face (drawn again only when it changes) ----
  function drawFace(open, blink, sm, talking) {
    const n = px, r = n * 0.40, cx = n / 2, cy = n * 0.56;
    ctx.clearRect(0, 0, n, n); ctx.drawImage(body, 0, 0);
    // antenna ball
    ctx.fillStyle = talking ? '#ffe45a' : '#ff6b6b'; ctx.shadowColor = talking ? '#ffe45a' : 'transparent'; ctx.shadowBlur = talking ? n * 0.06 : 0;
    ctx.beginPath(); ctx.arc(cx + r * 0.02, cy - r * 1.32, n * 0.035, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
    // eyes
    const ey = cy - r * 0.18, ex = r * 0.34, ew = r * 0.22, eh = r * 0.27 * (blink ? 0.12 : 1);
    for (const s of [-1, 1]) {
      ctx.fillStyle = '#fff'; ctx.strokeStyle = '#0a3466'; ctx.lineWidth = n * 0.012;
      ctx.beginPath(); ctx.ellipse(cx + s * ex, ey, ew, Math.max(eh, n * 0.006), 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      if (!blink) { ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(cx + s * ex + r * 0.03, ey + r * 0.04, ew * 0.48, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cx + s * ex + r * 0.07, ey - r * 0.02, ew * 0.16, 0, Math.PI * 2); ctx.fill(); }
    }
    // cheeks
    ctx.fillStyle = 'rgba(255,120,140,' + (0.25 + sm * 0.25) + ')';
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(cx + s * r * 0.58, cy + r * 0.2, r * 0.12, r * 0.07, 0, 0, Math.PI * 2); ctx.fill(); }
    // mouth: a curve when shut (more curved = smile), an open oval while speaking
    const my = cy + r * 0.38, mw = r * (0.36 + sm * 0.08);
    ctx.lineCap = 'round'; ctx.strokeStyle = '#0a2a4f'; ctx.lineWidth = n * 0.022;
    if (open < 0.06) {
      ctx.beginPath(); ctx.moveTo(cx - mw, my - r * 0.02); ctx.quadraticCurveTo(cx, my + r * (0.1 + sm * 0.16), cx + mw, my - r * 0.02); ctx.stroke();
    } else {
      const oh = r * (0.06 + open * 0.3), ow = mw * (0.85 - open * 0.15);
      ctx.fillStyle = '#4a1020'; ctx.beginPath(); ctx.ellipse(cx, my + oh * 0.35, ow, oh, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.save(); ctx.beginPath(); ctx.ellipse(cx, my + oh * 0.35, ow, oh, 0, 0, Math.PI * 2); ctx.clip();
      ctx.fillStyle = '#ff6f8a'; ctx.beginPath(); ctx.ellipse(cx, my + oh * 1.05, ow * 0.6, oh * 0.55, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
  }

  function frame(now) {
    if (!running) return;
    const dt = Math.min(0.1, last ? (now - last) / 1000 : 1 / 60); last = now; t += dt;
    const talking = audio.speaking(), open = audio.level(+cfg.thresh || 0.1, dt);
    mouth = open;
    // blinking: every 3..7 seconds for 150 ms
    if (now > nextBlink) { blinkUntil = now + 150; nextBlink = now + 3000 + Math.random() * 4000; }
    const blink = now < blinkUntil;
    // a smile now and then when quiet
    if (!talking && now > nextSmile) { smileTarget = smileTarget > 0.5 ? 0 : 1; nextSmile = now + (smileTarget ? 1800 + Math.random() * 1500 : 4000 + Math.random() * 6000); }
    if (talking) smileTarget = 0.3;
    smile += (smileTarget - smile) * (1 - Math.exp(-dt * 4));
    // breathing (1.00..1.02) and a small nod while talking (+-2 degrees), as a transform
    const breathe = 1.01 + 0.01 * Math.sin(t * 1.6);
    const tiltTarget = talking ? Math.sin(t * 5.2) * 2 * (0.4 + mouth * 0.6) : Math.sin(t * 0.7) * 0.4;
    tilt += (tiltTarget - tilt) * (1 - Math.exp(-dt * 6));
    cv.style.transform = 'rotate(' + tilt.toFixed(2) + 'deg) scale(' + breathe.toFixed(4) + ')';
    // the face: only when something is visibly different
    const key = (mouth < 0.06 ? 0 : Math.round(mouth * 20)) + '|' + (blink ? 1 : 0) + '|' + Math.round(smile * 12) + '|' + (talking ? 1 : 0);
    if (!body) drawBody();
    if (key !== drawn) { drawn = key; drawFace(mouth, blink, smile, talking); stats.draws++; }
    stats.frames++;
    requestAnimationFrame(frame);
  }
  const stats = { frames: 0, draws: 0 };

  function sync() {
    if (!cv.isConnected && document.body) document.body.appendChild(cv);
    const show = !!(cfg.on !== false && (isActive() || cfg.oldVoice === true));
    cv.style.display = show ? 'block' : 'none';
    const edit = show && isEditing();
    cv.style.pointerEvents = edit ? 'auto' : 'none'; cv.style.cursor = edit ? 'move' : ''; cv.style.outline = edit ? '2px dashed #ffe45a' : '';
    if (show && !running) { running = true; last = 0; resize(); requestAnimationFrame(frame); }
    if (!show) running = false;
  }
  // dragging (edit mode only): the bottom right corner follows the mouse; saved when let go
  cv.addEventListener('pointerdown', e => { if (!isEditing()) return; const b = cv.getBoundingClientRect(); drag = { dx: b.right - e.clientX, dy: b.bottom - e.clientY }; cv.setPointerCapture(e.pointerId); e.preventDefault(); });
  cv.addEventListener('pointermove', e => { if (!drag) return; cfg.x = Math.max(5, Math.min(100, (e.clientX + drag.dx) / innerWidth * 100)); cfg.y = Math.max(5, Math.min(100, (e.clientY + drag.dy) / innerHeight * 100)); place(); });
  cv.addEventListener('pointerup', () => { if (!drag) return; drag = null; if (onMoved) onMoved({ ...cfg }); });
  window.addEventListener('resize', () => { if (running) resize(); });
  setInterval(sync, 500);

  return {
    /** settings from config.json "moderatorMascot" */
    set(o) { if (o && typeof o === 'object') cfg = { ...cfg, ...o }; resize(); sync(); },
    get: () => ({ ...cfg }), stats, el: cv,
    /** shown because of the old voice (the AI moderator itself is off)? */
    oldVoiceShown: () => cfg.on !== false && cfg.oldVoice === true,
  };
}
