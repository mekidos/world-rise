// The figure player: shows a figure package made in MASKOT CHAT (assets/figur/<name>/figur.json + parts) instead of the
// built-in globe, with the same interface as createMascot() in src/mascot.js. Chosen by config.json "moderatorMascot":
// { figure: "Globus", ...the usual settings }. Without "figure" the old mascot stays in charge (see game.js).
// The game's situations are played with the figure's action names (naming convention: MASKOT CHAT / FIGUREN_KONVENTION.md):
// threats visit / doom / after / hero / herodoom, countdown cd5..cd1 / go, appearances santa / ufo / cows / astronaut /
// invaders / cat, gifts gift / rose, crown, joy, waiting scenes bored ... cross, sleepy / asleep, and the game moments
// wheel / pick_<monster> / almost / winner. The mouth follows the loudness of the voice (src/mascot-audio.js).
// An action the figure does not have is simply skipped, so any figure works, just with less to see.
// Cheap to run: about 30 pictures per second, and the loop stops completely while the mascot is hidden.
import './figur.js';
import { createMascotAudio } from './mascot-audio.js';
import { realNow } from './clock.js';

const BASE = 200, SMIN = 25, SMAX = 400, U = 700;
const DIR = 'assets/figur/';
const MOODS = {
  hello: { expr: 'froh', hands: ['wave', 'victory', 'palm', 'thumb'] },
  thanks: { expr: 'verliebt', hands: ['heart'], alt: ['thumb', 'clap'] },
  news: { expr: 'stolz', hands: ['point', 'fist', 'palm', 'thumb'] },
  cheer: { expr: 'begeistert', hands: ['five', 'clap', 'victory', 'fist', 'thumb'] },
  talk: { expr: null, hands: ['shrug', 'palm', 'point', 'thumb', 'wave', 'victory', 'clap', 'fist'] },
};
const KIND_MOOD = { welcome: 'hello', botGreeting: 'hello', test: 'hello', gift: 'thanks', bigGift: 'thanks', rose: 'thanks', botThanks: 'thanks', follow: 'thanks',
  country: 'news', botCountry: 'news', lead: 'news', score: 'news', almost: 'news', start: 'cheer', end: 'cheer' };
const SCENES = ['bored', 'sigh', 'ask', 'expect', 'knock', 'plead', 'whistle', 'drum', 'lookout', 'cross', 'idle'];
const IDLE_HANDS = ['wave', 'clap', 'thumb', 'victory', 'shrug', 'five'];
const EVENTS = ['santa', 'ufo', 'cows', 'astronaut', 'invaders', 'cd5', 'cd4', 'cd3', 'cd2', 'cd1', 'go', 'cat'];
const THREAT_ACTION = { visit: 'visit', doom: 'doom', after: 'after', hero: 'hero', heroDoom: 'herodoom' };
const SLEEPY_AFTER = 82000, ASLEEP_AFTER = 90000;      // ms with nothing happening
const PRIO = { rest: 0, hand: 1, moment: 2, react: 2, threat: 3, event: 4 };      // (fear wins over gifts, appearances win over everything)
const PLACE_NAMES = { ceremony: 'Siegerehrung', wait: 'Wartemodus', monster: 'Monsterangriff' };

export function createFigureMascot({ isActive, isEditing, onMoved, getThreat, isIdle, getSituation }) {
  let cfg = { on: true, size: 100, thresh: 0.1, x: null, y: null, oldVoice: false };
  const audio = createMascotAudio(() => cfg.oldVoice === true);
  const fig = new window.MaskotFigure();
  let loaded = '', loading = '';      // the figure that is shown / that is being loaded
  let source = '';                    // where it came from: the live folder of MASKOT CHAT with its file stamp, or '' = the game's own
  const cv = document.createElement('canvas'); cv.id = 'mascotFig';
  cv.style.cssText = 'position:fixed;z-index:51;display:none;pointer-events:none;transform-origin:50% 85%;will-change:transform';
  const ctx = cv.getContext('2d');
  const dot = document.createElement('div'); dot.title = 'Ziehen: Größe';
  dot.style.cssText = 'position:fixed;z-index:100001;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;background:#38ff5e;border:3px solid #04170a;cursor:nwse-resize;display:none;box-sizing:border-box';
  const tag = document.createElement('div');
  tag.style.cssText = 'position:fixed;z-index:100002;left:50%;top:40%;transform:translateX(-50%);font:700 14px sans-serif;color:#04170a;background:#38ff5e;border-radius:8px;padding:6px 10px;pointer-events:none;display:none;white-space:nowrap';
  let px = 0, running = false, last = 0, lastDraw = 0, drag = null, sz = null, picked = false, saveTimer = null, editOn = false, situation = '', placing = null;

  // ---- what the figure is doing ----
  const stats = { frames: 0, draws: 0, threat: '', action: '' };
  let cur = null;      // the action that is playing: { name, until, prio, key }
  let busyAt = realNow(), nextScene = realNow() + 6000, nextShades = realNow() + 40000 + Math.random() * 40000, shadesUntil = 0;
  let nextKind = null, nextKindAt = 0, talkingWas = false;
  let previewUntil = 0, pendingPreview = null;      // a preview from the settings window shows the figure for a moment, even when it is hidden otherwise
  let event = null, healed = false, sawDoom = false, activeEnd = 0, threatWas = '';
  const handUsed = {};
  const wake = () => { busyAt = realNow(); if (cur && cur.key === 'sleep') stop(); };
  const has = name => !!(fig.doc && ((fig.doc.actions || {})[name] || fig.aliasAction(name)));
  const dur = name => { const a = fig.doc && ((fig.doc.actions || {})[name] || fig.aliasAction(name)); return a ? (a.duration || 3) * 1000 : 0; };
  function stop() { fig.actions = []; cur = null; }
  /** plays one action as the main one (a higher or equal priority replaces the one that plays now) */
  function play(name, prio, key) {
    const now = realNow();
    if (!has(name)) return false;
    if (cur && now < cur.until && cur.prio > prio) return false;
    fig.actions = []; fig.play(name, now / 1000); cur = { name, until: now + dur(name), prio, key: key || name }; stats.action = name; return true;
  }
  function chooseHand(list) {
    const s = list.filter(has).sort((a, b) => (handUsed[a] || 0) - (handUsed[b] || 0));
    if (!s.length) return null;
    const h = s.length > 1 && Math.random() < 0.35 ? s[1] : s[0]; handUsed[h] = realNow(); return h;
  }
  const pick = list => { const l = list.filter(has); return l.length ? l[Math.floor(Math.random() * l.length)] : null; };
  function threatState(now) {
    let th = null; try { th = getThreat && getThreat(); } catch (e) { th = null; }
    if (!th) return '';
    if (th.active) activeEnd = now;
    if (event && now < event.until && !th.doomed) return '';      // (a harmless appearance uses the same stage as the monsters: no fear then)
    if (!th.doomed) healed = false;
    if (healed && !th.active) return '';
    if (!th.doomed) sawDoom = false; else if (th.active) sawDoom = true;
    const recent = th.active || now - activeEnd < 2500;
    if (th.kind === 'hero' && th.active) return th.doomed ? 'heroDoom' : 'hero';
    if (th.doomed) return !sawDoom ? 'visit' : recent ? 'doom' : 'after';
    return th.active ? 'visit' : '';
  }
  function mouthOf(lv, now) {
    if (lv < 0.06) return 'X';
    if (lv < 0.28) return 'B';
    if (lv < 0.55) return Math.floor(now / 130) % 2 ? 'C' : 'E';
    return Math.floor(now / 110) % 3 === 0 ? 'C' : 'D';
  }
  function onSentence(now) {
    const kind = now - nextKindAt < 6000 ? nextKind : null, m = MOODS[KIND_MOOD[kind] || 'talk'];
    if (m.expr) fig.setExpression(m.expr, now / 1000, 4.5);
    if (cur && now < cur.until && cur.prio >= PRIO.moment) return;      // (reactions to the game win over gestures)
    const h = KIND_MOOD[kind] === 'thanks' && now - (handUsed.heart || -1e9) < 7000 ? chooseHand(m.alt) : chooseHand(m.hands);
    if (h) play(h, PRIO.hand, 'hand');
  }

  function step(now, dt) {
    const speaking = audio.speaking(), lv = audio.level(cfg.thresh, dt);
    fig.liveMouth = speaking ? mouthOf(lv, now) : null;
    if (speaking) { wake(); if (!talkingWas) onSentence(now); }
    talkingWas = speaking;
    if (event && now >= event.until) event = null;
    // the threat state: played again and again while it lasts
    const ts = threatState(now); stats.threat = ts;
    if (ts) {
      wake();
      if (ts !== threatWas || !cur || now >= cur.until) play(THREAT_ACTION[ts], PRIO.threat, 'th');
    } else if (threatWas && cur && cur.key === 'th') stop();
    threatWas = ts;
    if (cur && now >= cur.until) cur = null;
    // waiting: scenes and gestures now and then, tired and asleep after a long quiet time
    const quiet = now - busyAt;
    if (!cur && !ts && !speaking) {
      if (quiet >= ASLEEP_AFTER) play('asleep', PRIO.rest, 'sleep');
      else if (quiet >= SLEEPY_AFTER) play('sleepy', PRIO.rest, 'sleep');
      else if (quiet > 7000 && now >= nextScene) {
        nextScene = now + 9000 + Math.random() * 8000;
        const n = Math.random() < 0.7 ? pick(SCENES) : chooseHand(IDLE_HANDS);
        if (n) play(n, PRIO.rest, 'scene');
      }
    }
    // sunglasses now and then when nothing happens
    if (shadesUntil && now > shadesUntil) { fig.setVariant('brille', 'ohne'); shadesUntil = 0; }
    if (!shadesUntil && !cur && !speaking && quiet > 20000 && now >= nextShades) { if (fig.setVariant('brille', 'sonne')) shadesUntil = now + 5000; nextShades = now + 60000 + Math.random() * 60000; }
  }

  // ---- drawing ----
  function draw(now) {
    wearHat();
    const k = px / U; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, px, px);
    fig.draw(ctx, px / 2, px, k, now / 1000); stats.draws++;
  }
  function frame(ts) {
    if (!running) return;
    const now = realNow(); stats.frames++;
    if (now - lastDraw >= 30) { const dt = Math.min(0.1, last ? (now - last) / 1000 : 1 / 60); last = now; lastDraw = now; if (loaded) { step(now, dt); draw(now); } }
    requestAnimationFrame(frame);
  }

  function preview(name) {
    if (!loaded) { pendingPreview = name; return false; }      // (still loading: played as soon as the figure is there)
    if (!has(name)) return false;
    const now = realNow(); previewUntil = now + Math.max(6000, dur(name) + 1500); wake(); sync();
    if (EVENTS.includes(name)) event = { kind: name, until: now + dur(name) };
    return play(name, 9, 'preview');
  }

  // ---- the hat picked in the settings (an action with its own hats swaps it while it runs: see figur.js) ----
  function wearHat() {
    if (!loaded || !fig.doc) return;
    const want = cfg.hat || 'ohne';
    if ((fig.variants || {}).hut !== want) fig.setVariant('hut', want);
  }

  // ---- loading the figure ----
  // It is read from the MASKOT CHAT folder when there is one (and read again when the file there changes), else from assets/figur.
  const liveInfo = async name => { try { return window.api && window.api.mascotFigure ? await window.api.mascotFigure(name) : null; } catch (e) { return null; } };
  const readJson = url => new Promise(res => {
    const x = new XMLHttpRequest(); x.open('GET', url); x.responseType = 'json';
    x.onload = () => res(x.response); x.onerror = () => res(null); x.send();
  });
  async function loadFigure(name, info) {
    if (!name || name === loading) return;
    loading = name;
    try {
      if (info === undefined) info = await liveInfo(name);
      let base = info ? info.url : DIR + encodeURIComponent(name) + '/', doc = await readJson(base + 'figur.json');
      const key = info ? info.url + info.stamp : '';
      if (!doc && info) { if (loaded === name) { source = key; return; } base = DIR + encodeURIComponent(name) + '/'; doc = await readJson(base + 'figur.json'); }      // (unreadable: keep what is shown)
      if (!doc || loading !== name) return;
      await fig.load(doc, base);
      loaded = name; source = key; cur = null; loading = ''; sync();
      if (pendingPreview) { const n = pendingPreview; pendingPreview = null; preview(n); }
    } catch (e) { /* keep what is shown */ } finally { if (loading === name) loading = ''; }
  }
  setInterval(async () => {      // saved in MASKOT CHAT? then load it again
    if (!loaded || loading || !cfg.figure) return;
    const name = loaded, info = await liveInfo(name), key = info ? info.url + info.stamp : '';
    if (key !== source && loaded === name) loadFigure(name, info);
  }, 1500);

  // ---- moving and sizing it (same as the built-in mascot) ----
  const sizePct = () => Math.max(SMIN, Math.min(SMAX, +cfg.size || 100));
  const sizePx = () => Math.round(BASE * sizePct() / 100);
  const spot = () => { const k = placing || situation, p = k && cfg.places && cfg.places[k]; return p || cfg; };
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
    else { cv.style.right = '1.2vw'; cv.style.bottom = 'calc(1.2vw + 3.4vw)'; }
    placeDot();
  }
  function placeDot() {
    if (!editOn) return;
    const r = parseFloat(getComputedStyle(cv).right) || 0, b = parseFloat(getComputedStyle(cv).bottom) || 0, s = sizePx();
    dot.style.left = (innerWidth - r - s * 0.08) + 'px'; dot.style.top = (innerHeight - b - s * 0.08) + 'px';
  }
  function resize() {
    const s = sizePx(), d = Math.min(2, window.devicePixelRatio || 1), n = Math.round(s * d);
    if (n !== px) { px = n; cv.width = cv.height = n; }
    place();
  }
  function sync() {
    if (!cv.isConnected && document.body) { document.body.appendChild(cv); document.body.appendChild(dot); document.body.appendChild(tag); }
    const now = (getSituation && getSituation()) || '';
    if (now !== situation && !drag && !sz) { situation = now; if (running) glide(); }
    tag.style.display = placing ? 'block' : 'none'; if (placing) tag.textContent = 'Platz für ' + PLACE_NAMES[placing] + ': Maskottchen hinziehen';
    if (cfg.figure && String(cfg.figure) !== loaded) loadFigure(String(cfg.figure));
    wearHat();
    const pv = realNow() < previewUntil;
    const show = !!(cfg.figure && loaded && (pv || (cfg.on !== false && (isActive() || cfg.oldVoice === true))));
    cv.style.display = show ? 'block' : 'none';
    const edit = show && canEdit();
    if (!edit) picked = false;
    editOn = edit; dot.style.display = edit ? 'block' : 'none'; if (edit) placeDot();
    cv.style.zIndex = edit ? '100000' : '51';
    cv.style.pointerEvents = edit ? 'auto' : 'none'; cv.style.cursor = edit ? 'move' : ''; cv.style.outline = edit ? '3px dashed #38ff5e' : '';
    if (show && !running) { running = true; last = 0; resize(); requestAnimationFrame(frame); }
    if (!show) running = false;
  }
  const save = () => { clearTimeout(saveTimer); saveTimer = setTimeout(() => { if (onMoved) onMoved({ ...cfg }); }, 300); };
  const canEdit = () => !!placing || isEditing();
  const saveNow = () => { clearTimeout(saveTimer); if (onMoved) onMoved({ ...cfg }); };
  const clampPos = v => Math.max(5, Math.min(100, v));
  const setSize = v => { cfg.size = Math.round(Math.max(SMIN, Math.min(SMAX, v))); resize(); save(); };
  function currentPos() {
    const r = parseFloat(getComputedStyle(cv).right) || 0, b = parseFloat(getComputedStyle(cv).bottom) || 0, p = spot();
    if (p.x == null || p.y == null) { p.x = clampPos(100 - r / innerWidth * 100); p.y = clampPos(100 - b / innerHeight * 100); }
  }
  cv.addEventListener('pointerdown', e => { if (!canEdit()) return; e.preventDefault(); e.stopPropagation(); cv.style.transition = ''; currentPos(); picked = true; drag = { x: e.clientX, y: e.clientY, x0: spot().x, y0: spot().y }; try { cv.setPointerCapture(e.pointerId); } catch (err) { /* fine */ } });
  cv.addEventListener('pointermove', e => { if (!drag) return; const p = spot(); p.x = clampPos(drag.x0 + (e.clientX - drag.x) / innerWidth * 100); p.y = clampPos(drag.y0 + (e.clientY - drag.y) / innerHeight * 100); place(); });
  cv.addEventListener('pointerup', () => { if (!drag) return; drag = null; saveNow(); if (placing) { placing = null; glide(); sync(); } });
  cv.addEventListener('click', e => e.stopPropagation());
  cv.addEventListener('wheel', e => { if (!canEdit()) return; e.preventDefault(); e.stopPropagation(); setSize(sizePct() * (e.deltaY < 0 ? 1.06 : 1 / 1.06)); }, { passive: false });
  cv.addEventListener('dblclick', e => { if (!canEdit()) return; e.stopPropagation(); cfg.x = null; cfg.y = null; cfg.size = 100; resize(); save(); });
  dot.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); currentPos(); const r = cv.getBoundingClientRect(); sz = { cx: r.left + r.width / 2, cy: r.top + r.height / 2, d0: Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2)) || 1, s0: sizePct() }; try { dot.setPointerCapture(e.pointerId); } catch (err) { /* fine */ } });
  dot.addEventListener('pointermove', e => { if (!sz) return; cfg.size = Math.round(Math.max(SMIN, Math.min(SMAX, sz.s0 * Math.hypot(e.clientX - sz.cx, e.clientY - sz.cy) / sz.d0))); resize(); });
  dot.addEventListener('pointerup', () => { if (!sz) return; sz = null; save(); });
  dot.addEventListener('click', e => e.stopPropagation());
  window.addEventListener('pointerdown', e => { if (e.target !== cv) picked = false; }, true);
  window.addEventListener('keydown', e => {
    if (!picked || !canEdit() || !/^Arrow(Left|Right|Up|Down)$/.test(e.key)) return;
    e.preventDefault(); e.stopImmediatePropagation(); cv.style.transition = ''; currentPos(); const p = spot(), st = e.shiftKey ? 1 : e.altKey ? 0.05 : 0.25;
    if (e.key === 'ArrowLeft') p.x = clampPos(p.x - st); else if (e.key === 'ArrowRight') p.x = clampPos(p.x + st); else if (e.key === 'ArrowUp') p.y = clampPos(p.y - st); else p.y = clampPos(p.y + st);
    place(); save();
  }, true);
  window.addEventListener('resize', () => { if (running) resize(); });
  setInterval(sync, 300);

  return {
    set(o) { if (o && typeof o === 'object') cfg = { ...cfg, ...o }; resize(); sync(); },
    mood(kind) { nextKind = kind; nextKindAt = realNow(); wake(); },
    crown() { wake(); play('crown', PRIO.moment); },
    react(kind) { wake(); play(kind === 'rose' ? 'rose' : 'gift', PRIO.react); },
    event(kind, ms) {
      if (!EVENTS.includes(kind)) return;
      const now = realNow(); wake(); healed = false;
      if (play(kind, PRIO.event)) event = { kind, until: now + Math.max(ms || 0, dur(kind)) };
    },
    cheer() { wake(); healed = true; event = null; play('joy', PRIO.event); },
    /** preview from the settings window: plays one action (figure name or WorldRise name) and shows the figure meanwhile */
    preview,
    /** game moments without a call of their own: 'wheel', 'pick_<monster>', 'almost', 'winner' */
    moment(kind) { wake(); play(kind, PRIO.moment); },
    placeCmd,
    get: () => ({ ...cfg }), stats, el: cv,
    testQuiet(ms) { busyAt = realNow() - ms; },
    testScene(name) { wake(); play(name, PRIO.event); },
    testHand() { },
    oldVoiceShown: () => cfg.on !== false && cfg.oldVoice === true && !!cfg.figure,
  };
}
