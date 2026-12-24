// World Rise - game window. A message with a country name gives that country points: the camera flies
// there, the viewer's picture appears, small pictures drip into the country and the country pulses.
// Rounds have a set length; at the end the result screen shows the winning country and the top 10 players.
import { isPaused, setPaused } from './clock.js';      // must stay the first import
import { BOT_NAMES, BOT_AVATARS } from './botdata.js';
import { createGlobe } from './globe.js';
import { createModerator } from './moderator.js';
import { createMascot } from './mascot.js';
import { createFigureMascot } from './mascot-figur.js';
import { createFx } from './fx.js';
import { createRoundHud, HEADER_EFFECTS, TROPHY_POS, FLAG_POS } from './round.js';
import { createHitFx, HIT_EFFECTS } from './hitfx.js';
import { createLayout, LAYOUT_ITEMS } from './layout.js';
import { createWheel, WHEEL_ITEMS, setWheelIcons, drawnIconURL } from './wheel.js';
import { giftEmoji, giftTier, isKnownGift } from './giftart.js';
import { blackfx, BF_LIST } from './blackfx.js';
import { sfx, playPcm, playModPcm, modSpeaking, setExtraSound, setMusic, toggleMusic, setVolumes, currentLevel, audioState, setCustomSound, setKeepAlive, stopSfx, setSoundLevels, stopPcm } from './audio.js';

const api = window.api;
const $ = id => document.getElementById(id);

function load(url, type) { // XHR works with file:// pages
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open('GET', url); x.responseType = type;
    x.onload = () => x.response ? resolve(x.response) : reject(new Error('empty ' + url));
    x.onerror = () => reject(new Error('cannot load ' + url));
    x.send();
  });
}

// ---- options (changed in the settings window) ----
const opts = {
  height: 'pulse',     // 'pulse' = rises only while points flow in, 'stay' = also keeps a lasting height
  cam: 'country',      // 'country' = the whole country fills the picture, 'region' = wider view
  roundSec: 600,       // length of a round
  resultsSec: 10,      // how long the result screen stays
  headerFx: 'glow',    // 'off', one of the 5 effects, 'round' (new one each round) or 'cycle' (changes every 15 s)
  hitFx: 'mix',        // extra effect when a country scores: 'off', 'mix' or one of HIT_EFFECTS
  cloudAmt: 0.8, shapeN: 4,      // how much sky the clouds cover (0.1..1) and how many shape clouds float around
  labels: true,        // country names on the globe
  meteors: true,       // shooting stars
  rankIcon: 'crown',   // icon of the leading country in the live ranking
  // switches from the settings window ("Aussehen des Spiels")
  flags: { dust: true, newLeader: true, howTo: true, thanks: true, lastMinute: true, captain: true, combo: true, duel: true, podium: true,
    night: false, planes: true, cl_veil: true, cl_heap: false, cl_storm: false, cl_shapes: true, moon: true, sats: false,
    bf_pkg: true, bf_rays: false, bf_warp: false, bf_spot: false, bf_lights: false, bf_rings: false, bf_embers: false, bf_storm: false, bf_rim: false, bf_names: false, bf_haze: false, bf_fire: false, bf_lasers: false, bf_meteors: false, bf_tunnel: false, bf_disco: false, bf_plasma: false,
    ufo: true, meteor: true, astronaut: true, station: true, hero: true, santa: true, cat: true, invaders: true, cows: true,
    kraken: true, golem: true, worm: true, maw: true, frost: true, mypic: true,
    roseBonus: true, wfx_pop: false, monBar: true, monReset: true, wfx_alarm: true, wfx_drop: true, wfx_roll: true, wfx_portal: true, wfx_avatars: true, wfx_intro: true },
  coinPts: 1,      // points per coin of a gift
  x: { botBigOnly: true, botMinArea: 300, landFx: 'off', lfx_rim: true, botScope: 'always', botLow: true, botLowN: 6, botQueue: 1, botPauseOn: true, botMonCapOn: true, botMonCap: 70, botsOn: false, botSpeed: 6, botMon: false, botMonPct: 10, botFill: true, botQuiet: 10, botBalance: true, botActive: 40, botPause: 15, botWave: false, botWaveMin: 5, botCountries: '', endOn: false, endBy: 'minutes', endMinutes: 60, endCustom: 5, giftEv1Name: 'Corgi', giftEv1Kind: 'santa', giftEv2Name: '', giftEv2Kind: 'off', giftEv3Name: '', giftEv3Kind: 'off', santaAt: 0, cowsAt: 2.0, titleLikes: false, titleLikesNeed: 100, dustStyle: '1', monRoar: true, stationOld: true, mawLead: 0.4, stationDelay: 0, thanksMin: 2, wheelSpin: 5, wheelSound: true, autoWarm: false, titleOn: true, titleEvery: 5, titleSec: 6, endSec: 0, adaptive: false, fpsCap: 0, titleHead: 'WORLD RISE', titleSub: 'Welcome to the game, have fun!', resultsExtra: 5, nameLenPill: 8, nameLenPodium: 8, nameLenThanks: 16, nameLenBonus: 14, endMode: 'never', endRounds: 20, endTime: '23:00', endHead: 'THANK YOU FOR PLAYING!', endSub: 'The game is over now. See you next time!' },      // extra settings of the settings window (xopts)
  doomSec: 3,      // seconds between the bursting of the globe and its rebuilding (then the result screen follows)
  mon: { need: 100, gap: 0 },      // the MON bar: how many times the word must be typed, and the pause (seconds) one viewer has to keep
  goOut: 'mix',        // how "LET'S GO!" leaves the picture
  overOut: 'mix'       // how "GAME OVER" leaves the picture
};
const CLOUD_KINDS = { off: 0, shapes: 0, veil: 1, heap: 2, storm: 3, mix: 4, veilshapes: 1 };      // the veil and heap clouds are gone, only the shape clouds are left
const NAME_FIX = { CN: 'China' };     // the map data calls it "People's Republic of China"
const TEST_BOOST = 5;    // a name typed into the test field of the settings window counts five times and is shown next
// ---- frame rate measurement (switch in the settings, gear tab): which activity costs how much time ----
const benchmark = { active:false, finishing:false, small:false, deadline:0, timer:null, nextBot:0, botIndex:0, roundNo:0, wheelAt:0, wheelDone:false };
const perf = { on: false, start: 0, tot: null, acts: new Map(), sec: { t0: 0, n: 0, ms: 0, worst: 0 }, slow: [], lastRep: 0 };
function perfActivity() {
  if (wheel && wheel.isBusy()) return 'Glücksrad';
  if (round.doomed) return 'Zerstörung' + (globe && globe.monsterKind() ? ' (' + globe.monsterKind() + ')' : '');
  if (globe && globe.monsterActive()) return 'Monster ' + globe.monsterKind();
  if (round.state === 'results') return 'Endbild';
  if (round.state !== 'play') return round.state;
  if (hitFx && hitFx.count() > 40) return 'Effekte/Auftritte';
  return busy ? 'Länder-Anflug' : 'Ruhig';
}
const perfNew = () => ({ n: 0, ms: 0, worst: 0, slow: 0, bad: 0 });
function perfStart() {
  perf.on = true; perf.start = performance.now(); perf.tot = perfNew(); perf.acts = new Map(); perf.slow = []; perf.samples = []; perf.sec = { t0: perf.start, n: 0, ms: 0, worst: 0 }; perf.lastRep = perf.start; perf.fresh = true;
  const gl = (() => { try { const c = document.getElementById('globe'), x = c.getContext('webgl2') || c.getContext('webgl'), e = x.getExtension('WEBGL_debug_renderer_info'); return e ? x.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'unbekannt'; } catch (e) { return 'unbekannt'; } })();
  perf.benchmarkInfo = benchmark.active ? (benchmark.small ? 'kleine 3D-Zeichenfläche' : 'normale 3D-Zeichenfläche') + ', Golem, 180 Sekunden, Flächen oben/unten: ' + (opts.x.sceneBandTop ?? 10) + '/' + (opts.x.sceneBandBottom ?? 10) + ' %' : '';
  perf.sys = { gpu: gl, window: innerWidth + 'x' + innerHeight, dpr: devicePixelRatio, quality: window.WR_Q || new URLSearchParams(location.search).get('q') || '1', cores: navigator.hardwareConcurrency, mem: navigator.deviceMemory || '?' };
}
function perfFrame(raw, now) {
  if (raw > 1500) return;      // window hidden / minimised: not a real frame
  const a = perfActivity(); let s = perf.acts.get(a); if (!s) perf.acts.set(a, s = perfNew());
  for (const q of [perf.tot, s]) { q.n++; q.ms += raw; if (raw > q.worst) q.worst = raw; if (raw > 33.4) q.slow++; if (raw > 50) q.bad++; }
  if (raw > 50 && perf.slow.length < 60) perf.slow.push({ t: Math.round((now - perf.start) / 1000), ms: Math.round(raw), act: a, parts: hitFx ? hitFx.count() : 0, q: queue.length });
  const c = perf.sec; c.n++; c.ms += raw; if (raw > c.worst) c.worst = raw;
  if (now - c.t0 >= 1000) {
    const fps = Math.round(c.n * 1000 / (now - c.t0));
    perf.samples.push({ t: Math.round((now - perf.start) / 1000), fps, worst: Math.round(c.worst), act: a });
    api.ctl({ type: 'perfTick', fps, worst: Math.round(c.worst), act: a });
    perf.sec = { t0: now, n: 0, ms: 0, worst: 0 };
  }
  if (now - perf.lastRep >= 5000) { perf.lastRep = now; api.ctl({ type: 'perfReport', text: perfText(now), fresh: !!perf.fresh }); perf.fresh = false; }
}
function perfText(now) {
  const T = perf.tot, dur = Math.round((now - perf.start) / 1000), f = x => x.n ? (x.n * 1000 / x.ms).toFixed(1) : '-';
  const rows = [...perf.acts].sort((a, b) => b[1].ms - a[1].ms).map(([k, x]) => `${k.padEnd(28)} ${String(Math.round(x.ms / 1000)).padStart(5)} s   ${f(x).padStart(6)} fps   schlechtester Frame ${String(Math.round(x.worst)).padStart(4)} ms   unter 30 fps: ${x.slow} Frames, ueber 50 ms: ${x.bad}`);
  return ['WORLD RISE LEISTUNGSMESSUNG', 'Dauer: ' + dur + ' s   Gesamt: ' + f(T) + ' fps (Durchschnitt)   schlechtester Frame: ' + Math.round(T.worst) + ' ms   Frames unter 30 fps: ' + T.slow + ' von ' + T.n + ' (' + (T.n ? (T.slow * 100 / T.n).toFixed(1) : 0) + ' %)',
    'Vergleichstest: ' + (perf.benchmarkInfo || 'nein'), 'System: ' + JSON.stringify(perf.sys), 'Runde: ' + round.state + ', Nachrichten dieser Runde: ' + round.msgs + ', Warteschlange: ' + queue.length, '',
    'Nach Tätigkeit:', ...rows, '', 'Langsamste Momente (Frame über 50 ms): Sekunde / ms / Tätigkeit / Partikel / Warteschlange', ...perf.slow.map(s => `${s.t} s   ${s.ms} ms   ${s.act}   ${s.parts}   ${s.q}`), '', 'Verlauf pro Sekunde: Sekunde / FPS / schlechtestes Bild in ms / Tätigkeit', ...perf.samples.map(s => `${s.t} s   ${s.fps} FPS   ${s.worst} ms   ${s.act}`)].join('\r\n');
}
/** the extra effects of the globe explosion (tab 1, block "Globus-Explosion") */
function boomFxSync() {
  if (!globe) return; const x = opts.x;
  globe.setBoomFx({ dust: x.boomDust !== false, wave: x.boomWave !== false, cracks: x.boomCracks !== false, fire: x.boomFire !== false, flags: x.boomFlags !== false, nebula: x.boomNebula !== false, hole: x.boomHole !== false,
    top: () => [...scores.entries()].filter(e => e[1] && e[1].pts > 0).sort((a, b) => b[1].pts - a[1].pts).slice(0, 8).map(e => e[0]) });
}
function applyLook() {
  if (!globe) return;
  { const ck = [opts.flags.cl_veil && 1, opts.flags.cl_heap && 2, opts.flags.cl_storm && 3].filter(Boolean); globe.setClouds(ck.length === 0 ? 0 : ck.length === 1 ? ck[0] : 4, !!opts.flags.cl_shapes, opts.cloudAmt, opts.shapeN); } globe.setLabels(opts.labels); globe.setMeteors(opts.meteors);
  const f = opts.flags;
  globe.setExtras({ night: false, planes: f.planes !== false, moon: f.moon, sats: f.sats, sun: false });
  boomFxSync();
  if (!f.duel) hud.setDuel();
  hud.setRankIcon(opts.rankIcon === 'random' ? randIcon : opts.rankIcon);
}
const mon = { n: 0, seen: new Map(), who: new Map() };      // who: viewers that typed MON (uid -> {name, avatar, real})      // the MON bar: how often the word was typed, and when each viewer typed it last
let monUntil = 0;      // the MON bar is only there for 2 s: when somebody types MON, and once a minute as a reminder
let monGiftOverlayDone = false;      // after the Corgi/monster gift hint appears, the skull bar stays hidden for this whole round
let summoning = false, doomHoldUntil = 0;      // doomHoldUntil: from the first moment a monster is called until it really appears nothing may release the round (no camera trip to a country)
function holdDoom(ms) { doomHoldUntil = Math.max(doomHoldUntil, performance.now() + ms); }      // a gift calls a monster: the MON bar is controlled by that sequence
function monShow() { if (!hud || summoning) return; if (!monGiftOverlayDone && opts.flags.monBar && round.state === 'play' && !editing && !round.doomed && performance.now() < monUntil) hud.setMon(mon.n, opts.mon.need); else hud.setMon(null); }
let monHintT = 0, monHintOff = 0;
function monFlash() { monUntil = performance.now() + 2800; monShow(); setTimeout(monShow, 2850); clearTimeout(monHintT); monHintT = setTimeout(monHintShow, 2800); }      // (the same bar switches to the hint "monster = gift" for 2 s, then it fades out)
function monHintShow() {
  if (!hud || monGiftOverlayDone || !opts.flags.monBar || round.state !== 'play' || editing || round.doomed || (wheel && wheel.isBusy()) || performance.now() < monUntil - 30) return;
  const items = [];
  for (let i = 1; i <= 3; i++) {
    const name = String(opts.x['monGift' + i + 'Name'] || '').trim(), kind = opts.x['monGift' + i + 'Kind']; if (!name || !kind || kind === 'off') continue;
    let icon = ''; try { icon = drawnIconURL(kind) || ''; } catch (e) { /* emoji instead */ }
    items.push({ icon, emoji: '\u{1F47E}', gift: giftEmoji(name) });
  }
  if (!items.length) return;
  hud.monHint(items); clearTimeout(monHintOff); monHintOff = setTimeout(() => hud.monHint(null), 2000);
}      // 2 s fully there + a soft fade in and out
setInterval(() => { if (round.state === 'play' && !round.doomed && !(wheel && wheel.isBusy())) monFlash(); }, 60000);
/** a viewer typed MON (or the test button adds some); at 100 % the wheel of fortune starts */
function monAdd(k = 1, uid = null) {
  if (!opts.flags.monBar || round.state !== 'play' || round.doomed || (wheel && wheel.isBusy())) return false;
  const now = performance.now();
  if (uid != null && opts.mon.gap > 0 && now - (mon.seen.get(uid) || -1e9) < opts.mon.gap * 1000) return false;
  if (uid != null) mon.seen.set(uid, now);
  mon.n = Math.min(opts.mon.need, mon.n + k); monFlash(); hud.monPulse(); sfx('rose'); monSync();
  if (mon.n >= opts.mon.need) { setTimeout(() => { mon.n = 0; mon.seen.clear(); monShow(); monSync(); }, 1200); startWheel(); }
  return true;
}
/** the state of the MON bar for the settings window (live display in the test block) */
function monSync() { try { api.ctl({ type: 'monState', n: mon.n, need: opts.mon.need }); } catch (e) { /* optional */ } }
let roseQ = 0, roseTimer = 0;
/** the roses tick into the bar one by one: every rose is one visible point (faster when it is a big series) */
function roseTick() {
  roseTimer = 0; if (roseQ <= 0) return;
  if (!monAdd(1)) { roseQ = 0; return; }
  roseQ--; if (mon.n >= opts.mon.need) { roseQ = 0; return; }
  if (roseQ > 0) roseTimer = setTimeout(roseTick, roseQ > 40 ? 60 : roseQ > 15 ? 120 : 250);
}
/** roses fill the MON bar (every rose one point): n roses of a viewer; the viewer's picture goes into the wheel's black screen */
function monGiftAdd(n, user, uid, avatarUrl) {
  const k = Math.max(1, Math.round(+n || 1));
  const ok = !!opts.flags.monBar && round.state === 'play' && !round.doomed && !(wheel && wheel.isBusy());
  if (ok) { roseQ = Math.min(opts.mon.need, roseQ + k); if (!roseTimer) roseTick(); }
  if (ok && (user || uid)) { const key = String(uid || user), rec = mon.who.get(key) || { name: user || 'Viewer', avatar: null, real: true }; mon.who.set(key, rec); if (avatarUrl && !rec.avatar) avatarFor({ avatar: avatarUrl }).then(a => { if (a) rec.avatar = a; }).catch(() => {}); }
  return ok;
}
/** a certain gift calls a certain monster at once (no wheel): the globe is destroyed the way that monster does it */
const MON_TITLE = { kraken: 'The Kraken', golem: 'The Golem', worm: 'The Giant Worm', maw: 'The Maw', frost: 'The Frost Crystal', meteor: 'The Meteor', station: 'The Battle Station', hero: 'The Superhero', cat: 'The Lucky Cat' };
/** a gift calls a monster: first the MON bar shows, then the gift with the monster (the same bar), then the announcement with red glowing edges (2 s); only then the monster comes */
function summonMonster(kind, giftName, onFail) {      // onFail: the monster could not come any more
  if (round.state !== 'play' || round.doomed || (wheel && wheel.isBusy())) return false;
  const no = round.no, same = () => round.no === no && round.state === 'play';
  round.doomed = true; holdDoom(11000); queue.length = 0; focusId = null; globe.focus(null); globe.overview(0.8); clearTimeout(monHintT);
  let icon = ''; try { icon = drawnIconURL(kind) || ''; } catch (e) { /* emoji instead */ }
  summoning = true;
  if (hud && opts.flags.monBar) hud.setMon(mon.n, opts.mon.need);      // 1: the MON bar
  if (giftName !== null) setTimeout(() => { if (same() && hud) { monGiftOverlayDone = true; hud.monHint([{ icon, emoji: '\u{1F47E}', gift: giftEmoji(giftName || '') }]); } }, 1100);      // the gift/monster hint replaces the bar; keep skulls hidden for the rest of the round
  setTimeout(() => { if (same() && hud) hud.monAnn((MON_TITLE[kind] || 'The monster') + ' is being summoned!'); sfx('point'); }, 2600);      // 3: the announcement
  setTimeout(() => { summoning = false; if (hud) hud.monAnn(null); }, 5300);
  setTimeout(() => { if (same()) doom(kind, onFail); else if (onFail) onFail(); }, 5500);
  return true;
}
// The monster of a gift never comes before half of the playing time is over, so the globe is not destroyed right at the start: a gift in the first half is kept until then.
// A gift at a moment when no monster can come (result screen, waiting mode, another monster or the wheel is running) is kept for the next round. At most one per round, the oldest first.
const monWaiting = [];
const MON_DE = { kraken: 'Das Auge mit Tentakeln', golem: 'Der Golem', worm: 'Der Riesenwurm', maw: 'Der Schlund', frost: 'Das Frost-Kristallwesen', meteor: 'Der Meteor', station: 'Der Death Star', hero: 'Der Superheld', cat: 'Die Lucky Cat' };
const monNote = text => { try { api.ctl({ type: 'giftWarn', text }); } catch (e) { /* optional */ } };
const monHalf = left => left <= round.durationSec / 2;
const monSoon = () => monWaiting.some(it => it.no !== round.no);      // one is already waiting for the half of this round
function monKeep(it, front, soon) {      // it.no: the round in which it could not come (it waits for a later one; -1: this round is fine too); soon: it comes in this round
  if (front) monWaiting.unshift(it); else monWaiting.push(it);
  if (soon) { monNote((MON_DE[it.kind] || 'Das Monster') + ' von ' + String(it.g.user || 'Viewer') + ' (' + it.g.gift + ') ist vorgemerkt und kommt, sobald die Hälfte der Spielzeit vorbei ist.'); return; }
  monNote((MON_DE[it.kind] || 'Das Monster') + ' von ' + String(it.g.user || 'Viewer') + ' (' + it.g.gift + ') konnte gerade nicht kommen und ist vorgemerkt: nächste Runde nach der Hälfte der Spielzeit' + (monWaiting.length > 1 ? ' (' + monWaiting.length + ' warten, eines pro Runde)' : '') + '.');
}
function monWaitingCheck(left) {      // called in every picture of a running round
  if (!monWaiting.length || left <= 0 || !monHalf(left) || round.doomed || likeWait || titleWait || benchmark.active || (wheel && wheel.isBusy()) || globe.monsterActive() || globe.exploding()) return;
  const i = monWaiting.findIndex(it => it.no !== round.no); if (i < 0) return;
  const it = monWaiting[i], no = round.no; if (!summonMonster(it.kind, it.want, () => monKeep({ ...it, no }, true))) return;
  monWaiting.splice(i, 1); monNote((MON_DE[it.kind] || 'Das Monster') + ' von ' + String(it.g.user || 'Viewer') + ' (' + it.g.gift + ') kommt jetzt.');
  summonBanner(it.g, it.kind, false).catch(e => console.error(e));
}
function monsterGiftCheck(g) {
  const name = String(g.gift || '').toLowerCase(); if (!name) return false;
  for (let i = 1; i <= 3; i++) {
    const want = String(opts.x['monGift' + i + 'Name'] || '').trim().toLowerCase(), kind = opts.x['monGift' + i + 'Kind'];
    if (want && kind && kind !== 'off' && name.includes(want)) {
      const no = round.no, later = () => { if (!g.sim && !benchmark.active) monKeep({ kind, want, g, no }); };      // (also when the round is broken off in the seconds before the monster appears)
      if (!g.sim && !benchmark.active && round.state === 'play' && !round.doomed && !(wheel && wheel.isBusy()) && (likeWait || titleWait || !monHalf((round.endsAt - performance.now()) / 1000))) {      // first half of the round
        const soon = !monSoon(); g._summoned = true; g._kind = kind; g._later = soon ? 'half' : 'next'; monKeep({ kind, want, g, no: -1 }, false, soon);
      } else if (summonMonster(kind, want, later)) { g._summoned = true; g._kind = kind; }
      else if (!g.sim && !benchmark.active) { g._summoned = true; g._kind = kind; g._later = 'next'; later(); }
      return true;
    }
  }
  return false;
}
const HOLD_MS = 5000;      // how long the "how to play" card stands at the start of a round
const HEIGHT_MODES = ['pulse', 'bounce', 'heartbeat', 'tower', 'slam', 'rocket'];
let heightIx = 0;
const POINTS = 10, COOLDOWN_MS = 5000;   // a viewer can score once every 5 seconds

// ---- round state ----
const scores = new Map();   // country id -> { pts, at (time the current score was reached), c }
const users = new Map();    // viewer id -> { name, avatar, pts, by: Map(country id -> pts), last }
// AI moderator (Inworld TTS, settings: tab 1 "AI Moderator"): when it is on, the old speech output is muted (not removed)
const moderator = createModerator({ api: window.api, getX: () => opts.x, onSpeak: (t, err, kind) => { if (t) mascot.mood(kind); try { window.api.ctl({ type: 'modSpoke', text: t, error: err || '' }); } catch (e) { /* only a display */ } },
  onStep: t => { try { window.api.ctl({ type: 'modStep', text: t }); } catch (e) { /* only a display */ } }, isVoiceBusy: () => voicePlaying,
  countryDe: n => { const c = byName.get(norm(n)); return c && c.names && c.names.de; } });
/** the In-Game moderator (the old voice): own switch; without a saved value it is on exactly when the Inworld moderator is off (as it was before) */
const igOn = () => (opts.x.igOn !== undefined ? opts.x.igOn !== false : opts.x.modOn !== true);
// the mascot (a little globe with a face) talks with the moderator's voice; only while the AI moderator is on. Settings: config.json "moderatorMascot"
const mascotArgs = { isActive: () => opts.x.modOn === true, isEditing: () => editing || !!(layout && layout.isLive()),
  isIdle: () => standbyOn || likeWait || titleWait || coverKind === 'title',
  getSituation: () => (round.doomed || (round.state === 'play' && globe && globe.monsterActive())) ? 'monster' : (standbyOn || likeWait || titleWait || coverKind === 'title') ? 'wait' : (round.state === 'over' || round.state === 'results' || coverKind === 'ending') ? 'ceremony' : '',
  getThreat: () => globe ? { kind: globe.monsterKind(), active: globe.monsterActive(), doomed: !!round.doomed } : null, onMoved: async o => { try { const c = await window.api.loadConfig(), m = { ...o, ...((c && c.moderatorMascot) || {}), x: o.x, y: o.y, size: o.size, places: o.places }; window.api.saveConfig({ moderatorMascot: m }); window.api.ctl({ type: 'mascotMoved', o }); } catch (e) { /* only the place */ } } };      // (only place and size come from the game: everything else, like the chosen folder of the figure, stays as it was saved)
// two players with the same interface: the built-in globe, and a figure package (config.json moderatorMascot.figure, see src/mascot-figur.js)
const mascotOld = createMascot(mascotArgs), mascotFig = createFigureMascot(mascotArgs);
let mascotCur = mascotOld, mascotCfg = {};
const mascot = new Proxy({}, { get: (_, k) => {
  if (k === 'set') return o => { if (o && typeof o === 'object') mascotCfg = { ...mascotCfg, ...o }; const useFig = !!mascotCfg.figure; mascotCur = useFig ? mascotFig : mascotOld; mascotCur.set({ ...mascotCfg, on: mascotCfg.on !== false }); (useFig ? mascotOld : mascotFig).set({ ...mascotCfg, on: false }); };
  const v = mascotCur[k]; return typeof v === 'function' ? v.bind(mascotCur) : v;
} });
try { window.api.loadConfig().then(c => mascot.set(c && c.moderatorMascot)).catch(() => {}); } catch (e) { /* standard settings */ }
if (window.api && window.api.testMode) { window.__wrMod = moderator; window.__wrMascot = mascot; }
{ const tag = document.createElement('div'); tag.id = 'modTag'; tag.textContent = 'Inworld Moderator';      // always in view while the AI moderator is on (it is an AI voice, and the viewers should know)
  tag.style.cssText = 'position:fixed;right:1.2vw;bottom:1.2vw;z-index:50;font:700 1.6vw "Segoe UI",sans-serif;color:#fff;background:#0008;border:1px solid #fff6;border-radius:0.8vw;padding:0.3vw 0.9vw;opacity:.7;pointer-events:none;display:none';
  const put = () => { if (document.body && !tag.isConnected) document.body.appendChild(tag); tag.style.display = opts.x.modOn === true || mascot.oldVoiceShown() ? 'block' : 'none'; };
  setInterval(put, 1000); }
const round = { state: 'loading', endsAt: 0, resultsUntil: 0, lastTick: -1, startedAt: 0, msgs: 0, realMsgs: 0, no: 0, double: false, leader: null, holdUntil: 0, showAt: 0, doomed: false };
// ---- player accounts: every viewer (and bot) has an account with points: gifts, correct country names; points are spent with the chat words (santa, monster) ----
const acct = new Map(), kontoRound = new Set(), kontoWarn = new Map(); let acctT = 0, topT = 0;
// ---- game history: everything that happens in a game is written down (chat, gifts, point bookings, rounds), also of the bots and the viewer simulation (marked), so that it can be read afterwards ----
const hist = { id: null, buf: [], byMsg: new Map(), t0: 0, gifts: 0, live: false };      // a game is only kept when gifts were given AND it ran at least a minute (until then everything waits in memory)
const HIST_MIN_MS = 60000;
const srcOfKey = k => /^\d{5,}$/.test(String(k)) ? 'real' : /^bot-\d+$/.test(String(k)) ? 'bot' : 'test';
const srcOfMsg = m => (m.bot || m.demo) ? 'bot' : m.sim ? 'sim' : (m.uid && /^\d{5,}$/.test(String(m.uid))) ? 'real' : 'test';
function histCheck() { if (hist.id && !hist.live && hist.gifts > 0 && Date.now() - hist.t0 >= HIST_MIN_MS) hist.live = true; }
function histEv(e) { if (!hist.id) return e; e.t = Date.now(); if (e.k === 'gift') hist.gifts++; if (hist.buf.length < 30000) hist.buf.push(e); histCheck(); if (hist.live && hist.buf.length >= 40) histFlush(false); return e; }
function histFlush(sync) {
  histCheck(); if (!hist.id || !hist.live || !hist.buf.length) return; const b = hist.buf; hist.buf = [];
  try { if (sync && api.historyAppendSync) api.historyAppendSync(hist.id, b); else if (api.historyAppend) api.historyAppend(hist.id, b); } catch (e) { /* optional */ }
}
function histBegin() { if (benchmark.active || benchmark.finishing || hist.id) return; hist.id = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19); hist.buf = []; hist.byMsg.clear(); hist.t0 = Date.now(); hist.gifts = 0; hist.live = false; histEv({ k: 'start' }); }
function histEnd() { if (!hist.id) return; histEv({ k: 'end' }); histFlush(true); hist.id = null; hist.buf = []; hist.live = false; }
setInterval(() => histFlush(false), 5000);
try { window.addEventListener('beforeunload', () => histFlush(true)); window.addEventListener('pagehide', () => histFlush(true)); } catch (e) { /* no window */ }
const kOn = () => !benchmark.active && !benchmark.finishing && opts.x.kontoOn !== false;
const kNum = (k, d) => { const v = Number(opts.x[k]); return Number.isFinite(v) ? v : d; };
const kKey = (uid, name) => (uid && (/^\d{5,}$/.test(String(uid)) || /^bot-\d+$/.test(String(uid))) ? String(uid) : 'n:' + String(name || 'Viewer'));      // (a real TikTok id or a bot id; everything else (tests, typed names) counts by name)
function kontoSnapshot() { const o = {}; for (const [k, a] of acct) o[k] = { n: a.n, pts: a.pts, last: a.last || 0 }; return o; }
// Saving has a fixed maximum delay: the timer is NOT restarted by further changes (so a steady stream of bookings still writes every 2.5 s); on closing the window the rest is written synchronously.
function kontoSaveSoon() { if (acctT) return; acctT = setTimeout(() => { acctT = 0; try { api.kontoSave(kontoSnapshot()); } catch (e) { /* optional */ } }, 2500); }
function kontoFlush() { if (!acctT) return; clearTimeout(acctT); acctT = 0; try { if (api.kontoSaveSync) api.kontoSaveSync(kontoSnapshot()); else api.kontoSave(kontoSnapshot()); } catch (e) { /* closing */ } }
try { window.addEventListener('beforeunload', kontoFlush); window.addEventListener('pagehide', kontoFlush); } catch (e) { /* no window */ }
const isRealKey = k => /^\d{5,}$/.test(String(k));      // (a real TikTok viewer has a numeric id; bots, the viewer simulation and test names have not)
const kontoTop = (n = 10) => [...acct.entries()].map(([k, a]) => ({ k, n: a.n, pts: a.pts, real: isRealKey(k) })).sort((a, b) => b.pts - a.pts).slice(0, n);
function kontoPush() { clearTimeout(topT); topT = setTimeout(() => { try { api.ctl({ type: 'kontoTop', top: kontoTop(10).map(x => ({ n: x.n, pts: x.pts, real: x.real })), total: acct.size }); } catch (e) { /* optional */ } }, 400); }
function kontoAdd(uid, name, pts, why, src) {
  if (!kOn() || !pts) return 0; const k = kKey(uid, name), a = acct.get(k) || { n: name || 'Viewer', pts: 0 };
  a.pts = Math.max(0, Math.round(a.pts + pts)); if (name) a.n = String(name); a.last = Date.now(); acct.set(k, a); kontoSaveSoon(); kontoPush();
  histEv({ k: 'pts', u: String(a.n), key: k, src: src || srcOfKey(k), d: Math.round(pts), tot: a.pts, why: why || '' }); return a.pts;
}
/** the top 10 players for the end screen (with their picture when they played in this round) */
function kontoResults() {
  if (!kOn() || opts.x.kontoList === false) return null;
  return kontoTop(200).filter(x => x.pts > 0 && (opts.x.kontoBots === true || x.real)).slice(0, 10).map(x => { const u = users.get(x.k) || [...users.values()].find(q => q.name === x.n); return { name: String(x.n).slice(0, 14), avatar: u ? u.avatar : null, pts: x.pts }; });
}
/** "santa" / "monster" in the chat: spends points; returns a report text or '' when it is no command */
function kontoCommand(m) {
  if (!kOn()) return '';
  const w = String(m.text || '').trim().toLowerCase().replace(/^!/, ''); if (!w) return '';
  const sw = String(opts.x.kontoSantaWord || 'santa').trim().toLowerCase(), mw = String(opts.x.kontoMonsterWord || 'monster').trim().toLowerCase();
  const kind = w === sw ? 'santa' : w === mw ? 'monster' : ''; if (!kind) return '';
  const uid = m.uid || m.user, key = kKey(uid, m.user), cost = kind === 'santa' ? kNum('kontoSantaCost', 100) : kNum('kontoMonsterCost', 500), have = (acct.get(key) || { pts: 0 }).pts;
  if (have < cost) {
    const t = performance.now(); if (t - (kontoWarn.get(key) || -1e9) > 20000 && hud) { kontoWarn.set(key, t); hud.banner({ kind: 'event', small: kind.toUpperCase() + ' COSTS ' + cost + ' POINTS', text: String(m.user || 'Viewer').slice(0, 14) + ': ' + have + ' / ' + cost, ms: 2600 }); }
    return 'konto:too few points (' + have + '/' + cost + ')';
  }
  let back = false; const giveBack = () => {      // the appearance could not come any more (the round ended first): the points go back
    if (back) return; back = true; kontoAdd(uid, m.user, cost, 'back:' + kind);
    try { api.ctl({ type: 'giftWarn', text: String(m.user || 'Viewer') + ' bekommt ' + cost + ' Punkte zurück: ' + (kind === 'santa' ? 'Der Weihnachtsmann' : 'Das Monster') + ' konnte vor dem Rundenende nicht mehr kommen.' }); } catch (e) { /* optional */ }
  };
  if (kind === 'santa') { if (evHold || !SHOWS.santa || round.state !== 'play' || round.doomed || (wheel && wheel.isBusy())) return 'konto:busy'; }
  else if (!summonMonster(MONSTERS[Math.floor(Math.random() * MONSTERS.length)], null, giveBack)) return 'konto:busy';
  kontoAdd(uid, m.user, -cost, 'cmd:' + kind); histEv({ k: 'cmd', u: String(m.user || ''), src: srcOfMsg(m), kind, cost });
  if (kind === 'santa') { giftEvent('santa', giveBack); if (hud) hud.banner({ kind: 'event', small: 'SANTA CALLED BY', text: String(m.user || 'Viewer').slice(0, 14) + '   -' + cost, ms: 2600 }); }
  try { api.ctl({ type: 'giftWarn', text: String(m.user || 'Viewer') + ' hat ' + (kind === 'santa' ? 'den Weihnachtsmann' : 'ein Monster') + ' für ' + cost + ' Punkte gerufen' }); } catch (e) { /* optional */ }
  return 'konto:' + kind;
}
const gifters = new Set();      // viewers who gave a gift in this round: their country also counts when typed during the result screen
let carry = [];                 // such messages, kept for the start of the next round
/** takes waiting events off the list; the settings window removes their messages */
function flushQueue() { const ids = queue.flatMap(ev => ev.ids || []); queue.length = 0; if (ids.length) api.ctl({ type: 'shown', ids }); }
let combo = { id: null, uids: new Set() };     // viewers who named the same country one after the other
let stars = new Set();                          // the podium players of the last round carry a star
const rndBetween = (a, b) => a + Math.random() * (b - a);
// wins of each country today (kept in the program's own storage, starts new every day)
function winsToday(addId) {
  const day = new Date().toDateString();
  let w = {}; try { w = JSON.parse(localStorage.getItem('wins') || '{}'); } catch { w = {}; }
  if (w.day !== day) w = { day, wins: {} };
  if (addId) { w.wins[addId] = (w.wins[addId] || 0) + 1; localStorage.setItem('wins', JSON.stringify(w)); }
  return w.wins;
}

let randIcon = 'crown';      // icon of the leader when the setting is "at random": a new one in every round
const RAND_ICONS = ['crown', 'unicorn', 'rocket', 'diamond'];
let layout = null, editing = false, editAt = 0, lastRes = null;
let evHold = false;      // a gift event is waiting for the running country animation to end: no new country starts meanwhile
let titleWait = false, titleHoldSec = 6;      // the title picture stands: the whole game is paused while it is shown
let gateArmed = true;      // the wait for likes belongs to the START of the game: armed at program start and by "start from the beginning", used up by the start that really waits
let gameT0 = 0;      // start of the real game (for "the game ends after N minutes")
let lastMawHide = false, likeWait = false, likesGot = 0, likesDone = false;      // likesDone: the waiting for likes happened already in this run of the game
const WARN_KINDS = ['kraken', 'worm', 'maw', 'meteor'];      // the eerie announcement sound belongs to these (and to the battle station, the hero and the cat); golem and frost keep the old roar
const warnSfx = () => { if (opts.x.monRoar !== false) sfx('monwarn'); };
const sceneBandImages = {top:null, bottom:null};
function updateSceneBands() {
  const x = opts.x, enabled = benchmark.active || x.sceneBandsOn === true;
  const number = (value, fallback, min, max) => Math.min(max, Math.max(min, Number.isFinite(Number(value)) && value !== '' && value != null ? Number(value) : fallback));
  const top = enabled ? number(x.sceneBandTop, 10, 0, 35) : 0;
  const bottom = enabled ? number(x.sceneBandBottom, 10, 0, 35) : 0;
  const shift = enabled ? number(x.sceneBandShift, 0, -25, 25) : 0;
  for (const [side, height, color] of [['top',top,x.sceneBandTopColor], ['bottom',bottom,x.sceneBandBottomColor]]) {
    const band = document.getElementById('scene-band-' + side);
    if (!band) continue;
    band.style.height = height + '%';
    band.style.backgroundColor = /^#[0-9a-f]{6}$/i.test(color || '') ? color : '#000000';
    band.style.backgroundImage = sceneBandImages[side] ? 'url("' + sceneBandImages[side] + '")' : 'none';
  }
  if (globe) globe.setSceneBands(top / 100, bottom / 100, shift / 100, enabled && (benchmark.active ? benchmark.small : x.sceneBandSmallRender === true));
}
let customInfoEl = null, customInfoImage = null;
function updateCustomInfo() {
  if (!customInfoEl) { const box=document.createElement('div'); box.id='custom-info-overlay'; box.style.cssText='position:fixed;z-index:1000;pointer-events:none;display:none;transform:translate(-50%,-50%);text-align:center;'; const img=document.createElement('img');img.style.cssText='display:block;max-width:100%;max-height:55vh;object-fit:contain;margin:0 auto'; const text=document.createElement('div');text.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;font-family:Segoe UI,sans-serif;font-weight:800;text-shadow:0 2px 7px #000,0 0 5px #000';box.append(img,text);document.body.appendChild(box);customInfoEl=box; }
  const x=opts.x, img=customInfoEl.children[0], text=customInfoEl.children[1]; customInfoEl.style.display=x.customInfoOn===true?'block':'none';customInfoEl.style.left=Math.max(0,Math.min(100,Number(x.customInfoX??50)))+'%';customInfoEl.style.top=Math.max(0,Math.min(100,Number(x.customInfoY??35)))+'%';customInfoEl.style.width=Math.max(15,Math.min(100,Number(x.customInfoWidth??60)))+'%';text.style.fontSize=Math.max(2,Math.min(12,Number(x.customInfoFont??4)))+'vw';text.style.color=/^#[0-9a-f]{6}$/i.test(x.customInfoColor||'')?x.customInfoColor:'#ffffff';text.textContent=String(x.customInfoText||'').slice(0,500);img.style.display=customInfoImage?'block':'none';if(customInfoImage && img.src!==customInfoImage)img.src=customInfoImage; if(!customInfoImage)img.removeAttribute('src');
}
let globe = null, fx = null, hud = null, hitFx = null, focusId = null, lastActive = 0, viewH = 1, touring = false, idleRef = 0;
let rankDirty = false, rankAt = 0;
function rankTopPlayers() {      // per country of the big list: the five players who gave it the most points
  const m = {}; for (const s of [...scores.values()].sort((a, b) => b.pts - a.pts || a.at - b.at).slice(0, 10)) m[s.c.id] = [...users.entries()].filter(([, u]) => u.by.get(s.c.id)).sort((a, b) => b[1].by.get(s.c.id) - a[1].by.get(s.c.id)).slice(0, 5).map(([k, u]) => ({ name: u.name, avatar: u.avatar }));
  return m;
}
function drawRanking() {
  rankDirty = false; rankAt = performance.now();
  const list = [...scores.values()].sort((a, b) => b.pts - a.pts || a.at - b.at).slice(0, 10)
    .map(s => ({ id: s.c.id, name: s.c.name, iso2: s.c.iso2, code: codeOf(s.c), pts: s.pts, players: s.pl.size }));
  hud.setRanking(list);
  if (globe) globe.setLeader(list.length && list[0].pts > 0 && round.state === 'play' ? list[0].id : null);      // golden border round the country in first place
  if (opts.flags.duel && list.length >= 2) {
    const fans = id => [...users.values()].filter(u => u.by.get(id)).sort((a, b) => b.by.get(id) - a.by.get(id)).slice(0, 3).map(u => ({ name: u.name, avatar: u.avatar }));
    const lead = list[0].pts, gap = lead - list[1].pts, now = performance.now();
    hud.setDuel(list[0], list[1], { fansA: opts.flags.duelFans !== false ? fans(list[0].id) : [], fansB: opts.flags.duelFans !== false ? fans(list[1].id) : [],
      hot: opts.flags.duelHot !== false && lead >= 10 && (gap <= 3 || gap / Math.max(1, lead) <= 0.15), swap: opts.flags.duelSwap !== false,
      bonusLeft: duelBonus && duelBonus.id === list[1].id && now < duelBonus.until ? Math.ceil((duelBonus.until - now) / 1000) : 0 });
    // comeback bonus: the country in second place is far behind: for 10 seconds every name typed for it counts double
    if (opts.flags.duelBonus !== false && round.state === 'play' && lead >= 60 && list[1].pts <= lead * 0.6 && now > duelBonusCool) {
      duelBonus = { id: list[1].id, until: now + 10000 }; duelBonusCool = now + 50000; rankDirty = true;
      hud.banner({ kind: 'event', small: 'COMEBACK BONUS  x2  FOR 10 SECONDS', text: list[1].name, icon: { id: list[1].id, iso2: list[1].iso2 }, ms: 2800 }); sfx('lead');
    }
  } else hud.setDuel();
}
/** three-letter code of a country, as it can be typed in the chat */
const codeOf = c => (/^[A-Z]{3}$/.test(c.iso3 || '') ? c.iso3 : '');
let fxIndex = 0, fxChangedAt = 0;
function applyHeaderFx(step) {
  if (!hud) return;
  const mode = opts.headerFx;
  if (mode === 'round' || mode === 'cycle') { if (step) fxIndex = (fxIndex + 1) % HEADER_EFFECTS.length; hud.setHeaderFx(HEADER_EFFECTS[fxIndex]); }
  else hud.setHeaderFx(mode);
  fxChangedAt = performance.now();
}
const byName = new Map(), byIso2 = new Map(), byCode3 = new Map(), cjkNames = [];
// three-letter codes that are not the official ISO code but are common in sport
const CODE3_EXTRA = { ger: 'DE', ned: 'NL', sui: 'CH', por: 'PT', gre: 'GR', den: 'DK', cro: 'HR', eng: 'GB', rsa: 'ZA', ksa: 'SA', uae: 'AE', phi: 'PH', ina: 'ID',
  mas: 'MY', vie: 'VN', chi: 'CL', uru: 'UY', par: 'PY', alg: 'DZ', bul: 'BG', lat: 'LV', slo: 'SI', irn: 'IR', nep: 'NP' };
const CODE3_BLOCK = new Set(['and', 'are']);     // normal English words that are also country codes
const CJK = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/;
const FLAG_EMOJI = /[\u{1F1E6}-\u{1F1FF}]{2}/u;
const EXTRA_NAMES = { usa: 'US', america: 'US', 'united states': 'US', uk: 'GB', england: 'GB', 'great britain': 'GB', britain: 'GB',
  deutschland: 'DE', holland: 'NL', russia: 'RU', 'south korea': 'KR', korea: 'KR', turkey: 'TR', 'türkiye': 'TR', turkiye: 'TR', uae: 'AE', czechia: 'CZ' };

function norm(s) { return String(s || '').normalize('NFC').toLowerCase().replace(/[\uFE00-\uFE0F\u20E3]/g, ' ').replace(/[^\p{L}\p{M}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim(); }      // (\p{M}: the vowel signs of Hindi, Bengali ... belong to the word; the emoji variation signs do not)
function findCountry(text) {
  // 1. a flag emoji
  const fl = FLAG_EMOJI.exec(String(text || ''));
  if (fl) { const c = byIso2.get([...fl[0]].map(ch => String.fromCharCode(ch.codePointAt(0) - 0x1F1E6 + 65)).join('')); if (c) return c; }
  // 2. the longest group of words that is a country name in one of the languages (official names have up to 7 words and more: a shorter part must never win)
  const w = norm(text).split(' ').filter(Boolean).slice(0, 12);
  // 3. a three-letter code, but only if it is the whole message
  if (w.length === 1 && w[0].length === 3 && !CODE3_BLOCK.has(w[0]) && byCode3.has(w[0]) && !byName.has(w[0])) return byCode3.get(w[0]);
  for (let n = w.length; n >= 1; n--)
    for (let i = 0; i + n <= w.length; i++) {
      const c = byName.get(w.slice(i, i + n).join(' '));
      if (c) return c;
    }
  // 4. languages that write without spaces (Japanese, Chinese, Korean): the name may stand anywhere in the text
  if (CJK.test(text)) { const t = norm(text).replace(/ /g, ''); for (const [n, c] of cjkNames) if (t.includes(n)) return c; }
  return null;
}

function restHeight(p) {
  if (opts.height !== 'stay' || p <= 0) return 0;
  let max = 300; for (const s of scores.values()) max = Math.max(max, s.pts);
  return 0.006 + 0.06 * Math.pow(p / max, 0.6);     // capped: about 6.6 % of the globe radius at most
}
function refreshRest() { for (const [id, s] of scores) globe.setRest(id, restHeight(s.pts)); }
function report(id, status) { if (id) { api.ctl({ type: 'cmdResult', id, status }); const e = hist.byMsg.get(id); if (e) e.res = String(status).slice(0, 80); } }

// ---- profile pictures ----
const avatarUrls = new Map();
async function avatarFor(m) {
  if (!m.avatar) return null;
  if (String(m.avatar).startsWith('data:')) return m.avatar;      // (the pictures of the bots are drawn in the program itself)
  if (avatarUrls.has(m.avatar)) return avatarUrls.get(m.avatar);
  const r = await api.getAvatar(m.avatar).catch(() => null);
  const url = r ? URL.createObjectURL(new Blob([r.data], { type: r.type })) : null;
  avatarUrls.set(m.avatar, url);
  if (avatarUrls.size > 400) { const k = avatarUrls.keys().next().value; const u = avatarUrls.get(k); u && URL.revokeObjectURL(u); avatarUrls.delete(k); }
  return url;
}

// ---- director: shows the events one after the other (points are counted at once, only the show waits) ----
const queue = [];
let busy = false;
const sleep = ms => new Promise(r => setTimeout(r, ms));
let countryVoiceToken = 0, countryVoiceShown = false, countryVoiceId = null;
let playingNow = false, lastDm = false, lastAward = null, monShowUntil = 0;      // monShowUntil: end of the appearance of a monster or the hero (the countries wait for it)
async function pump() {
  if (busy) return;
  busy = true;
  while (queue.length && round.state === 'play' && !round.doomed) {
    // start of a round: the "how to play" card stands for five seconds; names typed meanwhile are counted and shown afterwards
    while ((performance.now() < round.holdUntil || evHold) && round.state === 'play') await sleep(60);
    while ((performance.now() < showHoldUntil || performance.now() < monShowUntil || (monShowUntil && globe.monsterActive())) && round.state === 'play' && !round.doomed) await sleep(100);      // an appearance (test, or a monster / the hero on the stage): the camera does not zoom to a country until it is completely gone
    if (monShowUntil && performance.now() >= monShowUntil && !globe.monsterActive()) monShowUntil = 0;
    if (!queue.length || round.state !== 'play' || round.doomed) break;
    // busy chat: the event with the most new points goes first (test inputs always stand at the front)
    let pickAt = 0;
    if (queue.length > 3 && !queue[0].boost && !queue[0].held) for (let i = 1; i < queue.length; i++) if (queue[i].gain > queue[pickAt].gain) pickAt = i;
    const ev = queue.splice(pickAt, 1)[0];
    playingNow = true; try { await play(ev, queue.length); } catch (e) { console.error(e); } finally { playingNow = false; }
    api.ctl({ type: 'shown', ids: ev.ids });      // the settings window takes these messages off its list, whatever happened
  }
  busy = false;
}
// Score shown only during the automatic tour, anchored below the actual country label.
let tourScoreId = null, tourScoreEl = null;
function drawTourScore() {
  if (!tourScoreEl) { tourScoreEl = document.createElement('div'); tourScoreEl.className = 'tour-score'; tourScoreEl.style.cssText = 'position:absolute;left:0;top:0;z-index:9;pointer-events:none;white-space:nowrap;color:#fff;font:900 3vw Segoe UI,sans-serif;text-shadow:0 2px 5px #000,0 0 5px #000;display:none'; $('hud').appendChild(tourScoreEl); }
  const score = tourScoreId && scores.get(tourScoreId), box = score && globe.labelBox(tourScoreId);
  if (!score || !box || !box.visible || busy || round.state !== 'play' || round.doomed || editing || warmMode) { tourScoreEl.style.display = 'none'; return; }
  tourScoreEl.textContent = score.pts.toLocaleString('en-US') + ' m';
  tourScoreEl.style.display = 'block'; tourScoreEl.style.transform = `translate(${(box.x * $('hud').clientWidth).toFixed(1)}px,${((box.y + box.h * .6) * $('hud').clientHeight).toFixed(1)}px) translate(-50%,0)`;
}
/** nobody has typed for 10 seconds: the camera flies to the best countries of the ranking one after the other (only a view: no points, no lifting), then back to the whole globe */
async function idleTour() {
  touring = true; const no = round.no; let tourVoiceToken = null;
  const stop = () => busy || queue.length || round.state !== 'play' || round.doomed || round.no !== no || isPaused() || editing || warmMode;
  try {
    const top = [...scores.values()].sort((a, b) => b.pts - a.pts || a.at - b.at).slice(0, 3);
    for (const s of top) {
      if (stop()) break;
      if (tourVoiceToken !== null && countryVoiceToken === tourVoiceToken) { countryVoiceToken++; countryVoiceShown = false; countryVoiceId = null; stopPcm('country'); stopPcm('botCountry'); tourVoiceToken = null; }
      tourScoreId = s.c.id; focusId = s.c.id; globe.focus(s.c.id); viewH = globe.flyTo(s.c.id, opts.cam) || 1; sfx('whoosh');
      while (globe.isFlying() && !stop()) await sleep(40);
      if (!stop() && opts.x.voiceCountries === true && (!(window.api && window.api.testMode) || window.__wrVoiceTest === true)) { tourVoiceToken = ++countryVoiceToken; countryVoiceShown = true; countryVoiceId = s.c.id; try { window.api.voiceSay(s.c.name, s.c.id, 'country', false, tourVoiceToken, 'tour'); } catch {} }
      for (let t = 0; t < 26 && !stop(); t++) await sleep(100);
      for (let t = 0; t < 80 && !stop() && tourVoiceToken !== null && countryVoiceToken === tourVoiceToken && voiceBusy; t++) await sleep(100);
    }
  } finally {
    if (tourVoiceToken !== null && countryVoiceToken === tourVoiceToken) { countryVoiceToken++; countryVoiceShown = false; countryVoiceId = null; stopPcm('country'); stopPcm('botCountry'); }
    tourScoreId = null; if (tourScoreEl) tourScoreEl.style.display = 'none'; touring = false; idleRef = performance.now();
    if (!stop() && focusId) { focusId = null; globe.focus(null); globe.overview(); round.showAt = performance.now() + 3200; }
  }
}
async function play(ev, backlog) {
  const c = ev.c, hurry = backlog > 2, rush = backlog > 6, voiceToken = ++countryVoiceToken; countryVoiceShown = false; countryVoiceId = null; stopPcm('country'); stopPcm('botCountry');
  if (focusId !== c.id) {
    focusId = c.id;
    globe.focus(c.id);
    viewH = globe.flyTo(c.id, opts.cam, rush ? 0.85 : hurry ? 1.1 : undefined) || 1;
    sfx('whoosh');
    while (globe.isFlying() && round.state === 'play' && !round.doomed) await sleep(40);
    if (round.state !== 'play' || round.doomed) return;
    await sleep(rush ? 120 : hurry ? 250 : 650);       // the name on the country itself has grown big while the camera flew here
  }
  if (round.state !== 'play' || round.doomed) return;
  lastActive = performance.now();
  fx.drop({
    nameLen: opts.x.nameLenPill,
    streak: (n => (n >= 10 ? n : 0))(streakOf(ev.uid)), countryId: c.id, countryName: c.name, code: codeOf(c), user: (stars.has(ev.uid) ? '\u2B50 ' : '') + ev.user, avatar: ev.avatarUrl, captain: isCaptain(ev.uid, c.id),
    gainText: '+' + ev.gain + ' m' + (ev.bonus ? '  \u{1F381} +' + ev.bonus : ''),
    totalText: landed => (landed ? ev.total : ev.total - ev.gain).toLocaleString('en-US') + ' m',
    onCoin: i => sfx('point', 0.9 + i * 0.07),
    onFirst: () => {
      refreshRest();
      if (voiceToken !== countryVoiceToken || focusId !== c.id || isPaused()) return;
      countryVoiceShown = true; countryVoiceId = c.id;
      if (!isPaused() && opts.x.voiceCountries === true && (!(window.api && window.api.testMode) || window.__wrVoiceTest === true)) {
        if (!ev.isBot || (opts.x.botVoice !== false && botCountryShouldSpeak())) try { voiceAwait = voiceToken; Promise.resolve(window.api.voiceSay(c.name, c.id, 'country', !!ev.isBot, voiceToken, 'points', crowded())).then(ok => { if (ok === false && voiceAwait === voiceToken) voiceAwait = null; }, () => {}); } catch (e) { /* optional */ }
      }
      { const x = opts.x, id = c.id; try {      // the extra optical actions on the country that rises (each can be switched on and off)
        if (!removedEffects.has('lfx_rim') && x.lfx_rim === true) globe.rimBlink(id);
        if (!removedEffects.has('lfx_breathe') && x.lfx_breathe === true) globe.breathe(id);
        for (const k of ['flash', 'wave', 'beam']) if (!removedEffects.has('lfx_'+k) && x['lfx_' + k] === true) hitFx.landFx(id, k);
      } catch (e) { /* only decoration */ } }
      // rise in proportion to how close the camera is, so small countries do not shoot out of the picture
      const hm = opts.height === 'mix' ? HEIGHT_MODES[heightIx++ % HEIGHT_MODES.length] : opts.height === 'stay' ? 'pulse' : opts.height;
      globe.setPulseMode(hm);
      globe.pulse(c.id, Math.min(opts.cam === 'region' ? 0.06 : 0.04, viewH * 0.03) * (hm === 'rocket' ? 1.8 : 1), 0.11);
      hitFx.play(opts.hitFx, c.id);
      lastActive = performance.now();
    }
  });
  fx.pin({ countryId: c.id, uid: ev.uid, name: ev.user, avatar: ev.avatarUrl, iso2: c.iso2 });
  await sleep(rush ? 2100 : hurry ? 2500 : 4300);
  // the announcement of this country is finished before the camera leaves (twelve seconds more at most; three of them for a sound that is still being made)
  for (let t = 0; t < 120 && countryVoiceToken === voiceToken && round.state === 'play' && !round.doomed && !isPaused() && (voiceNowToken === voiceToken || voiceQ.some(v => v.countryToken === voiceToken) || (t < 30 && voiceAwait === voiceToken)); t++) await sleep(100);
  if (countryVoiceToken === voiceToken) { countryVoiceShown = false; countryVoiceId = null; ++countryVoiceToken; stopPcm('country'); stopPcm('botCountry'); }
}
/** the player who gave a country the most points wears a crown (only when the country has several players) */
function isCaptain(uid, id) {
  const s = scores.get(id), u = users.get(uid);
  if (!opts.flags.captain || !s || !u || s.pl.size < 2) return false;
  const mine = u.by.get(id) || 0;
  for (const o of users.values()) if (o !== u && (o.by.get(id) || 0) >= mine) return false;
  return true;
}
function leaderId() { let best = null; for (const s of scores.values()) if (!best || s.pts > best.pts || (s.pts === best.pts && s.at < best.at)) best = s; return best ? best.c.id : null; }

const roseBank = new Map();      // the points account of every viewer (gifts not yet used for a country): key -> points. It stays over the rounds until it is used, or until the game is started anew
let botVoicedAt = 0, botCountryVoiceCount = 0;
function botCountryShouldSpeak() { const every = opts.x.voiceBotCountryMode === 'every' ? 1 : Math.max(1, Math.min(100, Math.round(Number(opts.x.voiceBotCountryEvery) || 1))); return ++botCountryVoiceCount % every === 0; }
function botCountryGap(x) { return x.voiceBotCountryMode === 'every' ? 0 : Math.max(10, Math.min(120, Number(x.voiceBotCountrySec) || 30)) * 1000; }
async function handleMessage(m, real = false) {
  if (benchmark.active && !m.bot) return;
  if (m.bot && !opts.x.botsOn && !benchmark.active) return;
  if (!benchmark.active && m.user && ((m.bot && opts.x.botVoice !== false && opts.x.voiceBotThanks === true) || ((m.bot || m.demo) && (opts.x.voiceBots === true) && performance.now() - botVoicedAt > 2500))) { botVoicedAt = performance.now(); try { window.api.voiceBot(m.user, !!m.bot); } catch (e) { /* optional */ } }      // (test of the speech output with the names of the bots)
  if (hist.id && m.text != null) { const e = histEv({ k: 'chat', u: String(m.user || ''), src: srcOfMsg(m), text: String(m.text).slice(0, 200) }); if (m.id) { hist.byMsg.set(m.id, e); if (hist.byMsg.size > 300) hist.byMsg.delete(hist.byMsg.keys().next().value); } }
  if (real && !m.bot) moderator.activity();
  if (real || m.boost) bot.noteReal();      // a real viewer (or the test field, or the viewer simulation) writes: the bots step back
  if (isPaused() || editing || warmMode) { report(m.id, 'paused'); return; }
  if (standbyOn && (real || m.boost) && !m.bot && !m.demo && globe && findCountry(m.text)) { carry.push({ ...m, uid: String(m.uid || m.user || '?') }); startRound(true); return; }      // waiting for the start: the first valid country name (chat, test field or demo) starts the game and counts as the first point
  if (round.state !== 'play' || round.doomed) {
    // result screen: plain names do not count, but a viewer who gave a gift gets the country shown at the start of the next round
    const key = String(m.uid || m.user || '?'), c2 = (round.state === 'results' || round.state === 'over') && (gifters.has(key) || gifters.has('n:' + m.user)) && globe && findCountry(m.text);
    if (c2) { carry = carry.filter(x => x.uid !== key); carry.push({ ...m, uid: key, id: null }); report(m.id, 'next:' + c2.name); }
    else report(m.id, 'roundover');
    return;
  }
  { const kc = kontoCommand(m); if (kc) { report(m.id, kc); return; } }
  if (/^\s*mon\s*$/i.test(String(m.text || ''))) {      // the word MON does not fill the bar any more: only roses do. The invented viewers (bots, simulation, demo) send a rose this way.
    if (opts.flags.monBar && (m.bot || m.demo)) { const ok = monGiftAdd(1, m.user, m.uid, null); report(m.id, ok ? 'accepted:rose ' + mon.n + ' / ' + opts.mon.need : 'cooldown'); return; }
    report(m.id, 'ignored'); return;
  }
  const c = globe && findCountry(m.text);
  if (!c) { report(m.id, 'ignored'); return; }
  const uid = String(m.uid || m.user || '?'), now = performance.now();
  let u = users.get(uid);
  if (!u) { u = { name: m.user || 'Viewer', avatar: null, pts: 0, by: new Map(), last: -1e9, real }; users.set(uid, u); }
  if (now - u.last < COOLDOWN_MS) { report(m.id, 'cooldown'); return; }
  // a player may name the same country up to 10 times: 10 points the first time, 9 the second time ... 1 point the tenth time; from the 11th time on nothing counts and the country is not shown.
  // Gift givers and the test field are exempt (always the full points).
  const exempt = !!m.boost || gifters.has(uid) || gifters.has('n:' + (m.user || ''));
  if (!u.cnt) u.cnt = new Map();
  const nth = (u.cnt.get(c.id) || 0) + 1;
  if (!exempt && nth > POINTS) { report(m.id, 'once'); return; }
  u.cnt.set(c.id, nth);
  u.last = now; u.name = m.user || u.name;
  // count the points at once
  let gain = (exempt ? POINTS : POINTS + 1 - nth) * (m.boost ? TEST_BOOST : 1) * (round.double ? 2 : 1);
  if (duelBonus && performance.now() < duelBonus.until && c.id === duelBonus.id && !m.bot) gain *= 2;      // comeback bonus
  if (m.bot) gain = Math.min(gain, POINTS);      // the bots never give more than 10 points
  let bonus = 0;
  for (const k of [uid, 'n:' + (m.user || '')]) { const rb = roseBank.get(k); if (rb) { bonus += rb; roseBank.delete(k); } }      // the points account of this viewer (gifts given before the country was typed) goes to this country
  gain += bonus;
  u.lastC = c.id;
  // combo: three different viewers name the same country one after the other -> this message counts double
  if (combo.id !== c.id) combo = { id: c.id, uids: new Set() };
  combo.uids.add(uid);
  if (opts.flags.combo && combo.uids.size >= 3) {
    gain *= 2; const comboUids = [...combo.uids]; combo = { id: null, uids: new Set() };
    hud.banner({ kind: 'combo', small: 'COMBO BREAKER', text: c.name + '  +' + gain + ' m', people: [...comboUids].map(k => users.get(k)).filter(Boolean).slice(-3).map(q => ({ name: q.name, avatar: q.avatar })), ms: 3000 });
  }
  touchStreak(uid);
  u.pts += gain; u.by.set(c.id, (u.by.get(c.id) || 0) + gain);
  const s = scores.get(c.id) || { pts: 0, at: 0, c, pl: new Set() };
  s.pts += gain; s.at = now; s.pl.add(uid); scores.set(c.id, s); round.msgs++; if (real) round.realMsgs++;
  if (real && !m.bot && !m.demo && !m.sim) moderator.event('score', { name: m.user, country: c.name }); else moderator.activity();      // (the moderator names only real viewers)
  rankDirty = true;
  const lead = leaderId();
  if (lead !== round.leader) {
    if (round.leader && lead === c.id) moderator.event('lead', { country: c.name });
    if (round.leader && opts.flags.newLeader && lead === c.id) { hud.banner({ tilt: true, small: 'NEW LEADER', text: c.name, icon: { id: c.id, iso2: c.iso2 }, ms: 2600 }); sfx('lead'); mascot.crown(); }
    round.leader = lead; fx.leader = lead;
  }
  if (kOn()) { let kp = kNum('kontoCountry', 1); if (!kontoRound.has(uid)) { kontoRound.add(uid); kp += kNum('kontoFirst', 2); } kontoAdd(uid, m.user, kp, 'country', srcOfMsg(m)); }
  if (real && m.user) { try { window.api.voiceHello(m.user); } catch (e) { /* only decoration */ } }      // a real viewer named a valid country: the greeting (once per program run)
  if (!m.bot) bot.noteCountry();      // a country named by a real viewer: the bots only step in when too few are named
  report(m.id, 'accepted:' + c.name + ' ' + s.pts + ' m');
  const avatarUrl = await avatarFor(m);
  if (avatarUrl) u.avatar = avatarUrl;
  if (round.state !== 'play') return;
  // several messages for the same waiting country are shown together ("+30 m")
  const waiting = queue.find(ev => ev.c.id === c.id);
  if (m.boost) {      // test input: jumps the queue and is shown next
    if (waiting) queue.splice(queue.indexOf(waiting), 1);
    queue.unshift({ c, uid, boost: true, user: u.name, avatarUrl: u.avatar, gain: gain + (waiting ? waiting.gain : 0), total: s.pts, ids: [...(waiting ? waiting.ids : []), m.id] });
    pump(); return;
  }
  // (while the how-to card stands, the viewer who typed first keeps the place and the picture)
  if (waiting) { waiting.gain += gain; waiting.total = s.pts; waiting.ids.push(m.id); if (!waiting.held) { waiting.user = u.name; waiting.uid = uid; waiting.avatarUrl = u.avatar; waiting.isBot = !!m.bot; } return; }
  if (queue.length >= 60) { api.ctl({ type: 'shown', ids: [m.id] }); return; }
  queue.push({ c, uid, isBot: !!m.bot, user: u.name, avatarUrl: u.avatar, gain, bonus, total: s.pts, ids: [m.id], held: now < round.holdUntil });
  pump();
}

// ---- bot players: 100 invented viewers who type country names so that something always happens ----
// They step back by themselves: when the real viewers already name enough countries, while real viewers write (fill mode: only after a quiet time), while the director is busy, and in regular pauses (the globe is shown whole and the small events come).
let allCountries = [], countrySize = {};      // countrySize: id -> the largest piece of the country in km2 (assets/country_size.json)
{ const z = new XMLHttpRequest(); z.open('GET', 'assets/country_size.json'); z.responseType = 'json'; z.onload = () => { if (z.response) countrySize = z.response; }; z.send(); }
/** a random country for the artificial players: only large ones (the size is set in the bot block); a small country or small islands would look poor when the camera shows them */
function bigPick() {
  const x = opts.x, min = x.botBigOnly === false ? 0 : Math.max(0, +x.botMinArea || 300);
  for (let i = 0; i < 60; i++) { const c = allCountries[Math.floor(Math.random() * allCountries.length)]; if (!min || (countrySize[c.id] ?? 1e9) >= min) return c; }
  return allCountries[Math.floor(Math.random() * allCountries.length)];
}
const isBigEnough = c => { const x = opts.x, min = x.botBigOnly === false ? 0 : Math.max(0, +x.botMinArea || 300); return !min || (countrySize[c.id] ?? 1e9) >= min; };
let rkKey = '', bdKey = '';
// ---- FPS display (switch in the settings, tab 1): how fast the picture really runs, the worst single frame and what lives in the graphics memory ----
let fpsAcc = { n: 0, sum: 0, min: 1e9, worst: 0, t0: 0 };
let overlayFpsOn = false;
let fpsLast = 0, fpsFrames = 0, fpsWorst = 0, fpsT0 = 0, fpsGpu = '', fpsGpuAt = 0;
function fpsTick(t) {
  if (!opts.x.fpsOn && !overlayFpsOn) { fpsLast = 0; fpsT0 = 0; return; }
  if (!fpsT0) { fpsT0 = t; fpsFrames = 0; fpsWorst = 0; }
  if (fpsLast) { const d = t - fpsLast; fpsFrames++; if (d > fpsWorst) fpsWorst = d; } fpsLast = t;
  if (t - fpsT0 >= 500) {
    const fps = fpsFrames / ((t - fpsT0) / 1000); let s = { calls: 0, tris: 0, tex: 0, geo: 0 }; try { s = globe.stats(); } catch (e) { /* no globe yet */ }
    const mem = performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : 0;
    const state = (standbyOn ? 'Warten' : round.state) + (globe.monsterActive() ? ', Monster' : '') + (focusId ? ', Land' : ', Globus') + (voiceBusy ? ', Stimme' : '');
    try { api.ctl({ type: 'fps', fps, worst: fpsWorst, calls: s.calls, tris: s.tris, tex: s.tex, geo: s.geo, js: mem, gpu: fpsGpu, state }); } catch (e) { /* optional */ }
    if (opts.x.fpsOn) { fpsAcc.n++; fpsAcc.sum += fps; fpsAcc.min = Math.min(fpsAcc.min, fps); fpsAcc.worst = Math.max(fpsAcc.worst, fpsWorst); if (!fpsAcc.t0) fpsAcc.t0 = t;
    if (t - fpsAcc.t0 >= 10000) {      // every 10 seconds one line for the log file (messung/spiel_<date>.log)
      try { window.api.fpsLog('FPS Ø ' + (fpsAcc.sum / fpsAcc.n).toFixed(0) + ' / min ' + fpsAcc.min.toFixed(0) + ' / schlechtestes Bild ' + fpsAcc.worst.toFixed(0) + ' ms | Texturen ' + s.tex + ' Geometrien ' + s.geo + ' | ' + state); } catch (e) { /* optional */ }
      fpsAcc = { n: 0, sum: 0, min: 1e9, worst: 0, t0: t };
    } }
    fpsT0 = t; fpsFrames = 0; fpsWorst = 0;
    if (t - fpsGpuAt > 2000) { fpsGpuAt = t; try { window.api.gpuMem().then(v => { fpsGpu = v || ''; }).catch(() => {}); } catch (e) { /* optional */ } }
  }
}
const voiceQ = [], botVoiceQueues = { botThanks: [], botGreeting: [], botCountry: [] };
const botVoiceEnd = { botThanks: 0, botGreeting: 0, botCountry: 0 };
let voiceBusy = false, voicePlaying = false, botThanksTimer = null, voiceNowToken = null;      // voicePlaying: a recording is really sounding (voiceBusy also covers the short wait for the moderator)
// a crowd: more than five countries are waiting. Then only the country name is spoken until at most two are left; otherwise the whole sentence, and people wait.
let crowdOn = false, voiceAwait = null;      // voiceAwait: the announcement that was asked for and has not arrived yet
function crowded() { if (queue.length > 5) crowdOn = true; else if (queue.length <= 2) crowdOn = false; return crowdOn; }
function pumpVoice() {
  if (voiceBusy) return;
  clearTimeout(botThanksTimer); botThanksTimer = null;
  const x = opts.x;
  if (x.voiceBotThanks !== true) botVoiceQueues.botThanks.length = 0;
  if (x.voiceBotsSpeak !== true) botVoiceQueues.botGreeting.length = 0;
  if (x.voiceCountries !== true) botVoiceQueues.botCountry.length = 0;
  let v = voiceQ.shift(), soonest = Infinity;
  if (!v) for (const [kind, key] of [['botThanks','voiceBotThanksSec'], ['botGreeting','voiceBotGreetSec'], ['botCountry','voiceBotCountrySec']]) {
    const q = botVoiceQueues[kind]; if (!q.length) continue;
    const gap = kind === 'botCountry' ? botCountryGap(x) : Math.max(10, Math.min(120, Number(x[key]) || 30)) * 1000;
    const wait = botVoiceEnd[kind] ? botVoiceEnd[kind] + gap - performance.now() : 0;
    if (wait <= 0) { v = q.shift(); break; }
    soonest = Math.min(soonest, wait);
  }
  if (!v) { if (Number.isFinite(soonest)) botThanksTimer = setTimeout(pumpVoice, soonest); return; }
  { const why = voiceStale(v); if (why) { voiceDropped(v, why); pumpVoice(); return; } }
  if (v.kind !== 'country' && v.kind !== 'botCountry' && crowded()) { pumpVoice(); return; }      // greetings and thanks wait for nobody while it is busy: they are left out
  voiceBusy = true; voiceNowToken = v.countryToken ?? null;
  (async () => {
    try {
      if (v.mark && v.mark.ticks) { for (let k = 0; k < v.mark.ticks; k++) { sfx('tick'); await sleep(240); } await sleep(380); }
      if (v.mark && v.mark.name) { if (opts.x.voiceBotsMark !== false) { try { hud.banner({ kind: 'event', small: 'NEW FOLLOWER (TEST)', text: v.mark.name, ms: 2600 }); } catch (e) { /* decoration */ } } api.ctl({ type: 'voiceLog', kind: 'start', name: v.mark.name }); }
      if ((!opts.x.botsOn || opts.x.botVoice === false) && v.kind in botVoiceQueues) return;
      if (opts.x.modOn === true && v.kind === 'greet') return;      // (the Inworld moderator welcomes new viewers itself)
      if (v.nv ? opts.x.modOn !== true || opts.x.modMute === true || isPaused() : !igOn()) return;      // new-voice recordings need the Inworld moderator, the old voice needs the In-Game moderator
      { const t0 = performance.now(); while ((moderator.busy() || moderator.pending()) && performance.now() - t0 < 8000) await sleep(250); }      // one voice at a time: a moderator sentence is playing
      { const why = voiceStale(v); if (why) { voiceDropped(v, why + ' (nach dem Warten)'); return; } }
      mascot.mood(v.kind);
      voicePlaying = true; const ptag = v.kind === 'country' ? 'country' : v.kind === 'botCountry' ? 'botCountry' : v.kind in botVoiceQueues ? 'bot' : v.kind === 'greet' ? 'greet' : '';
      if (v.nv) await playModPcm(v.pcm, v.rate, Math.max(0, Math.min(100, Number(opts.x.modVol ?? 80))) / 100, ptag);      // (the new voice has its own channel: the moderator volume, not the effects volume)
      else await playPcm(v.pcm, v.rate, v.vol, ptag);
    } finally { voicePlaying = false; if (v.kind in botVoiceEnd) botVoiceEnd[v.kind] = performance.now(); voiceBusy = false; voiceNowToken = null; pumpVoice(); }
  })();
}
// ---- extra sounds of the pictures (settings: picture editor): each starts some seconds after the appearance of its picture began ----
let picSnd = {};      // { pictureName: [{ key, delay }] }
const KIND_PICS = { astronaut: ['astronaut'], cat: ['cat_head', 'cat_paw'], invaders: ['alien', 'invader'], ufo: ['ufo'], cows: ['ufo_drop', 'cow'], santa: ['santa'], hero: ['hero'] };
function picSoundsFor(pics) { const no = round.no; for (const p of pics || []) for (const e of picSnd[p] || []) setTimeout(() => { if (round.no === no && round.state !== 'results') sfx(e.key, 1); }, Math.max(0, +e.delay || 0) * 1000); }
{ const x = new XMLHttpRequest(); x.open('GET', 'buildinfo.json'); x.responseType = 'json';      // the version number stands in the corner for the first seconds after the start only (the picture goes to the viewers)
  x.onload = () => { const b = x.response; if (!b) return; const e = document.createElement('div'); e.textContent = 'Version ' + b.build + '  ' + b.time; e.style.cssText = 'position:fixed;left:1vw;bottom:0.8vw;z-index:99;font:700 2.4vw "Segoe UI",sans-serif;color:#fff;background:#000a;padding:0.3vw 1.2vw;border-radius:1vw;pointer-events:none;transition:opacity 1.5s'; document.body.appendChild(e); setTimeout(() => { e.style.opacity = '0'; }, 8000); setTimeout(() => e.remove(), 10000); }; x.send(); }
if (window.api && window.api.testMode) window.__wr = { st: () => round.state + (round.doomed ? '+doomed' : '') + (isPaused() ? '+paused' : ''), focus: () => focusId, holdLeft: () => showHoldUntil - performance.now(), modSpeaking: () => modSpeaking(), waitReset: () => { waitEv.next = 0; }, testTour: () => idleTour(), testCountryMode: () => ({ allowed: botCountryShouldSpeak(), gap: botCountryGap(opts.x) }), testMonHint: on => hud.monHint(on ? [{gift:'🐕',emoji:'👾'}] : null), testCountryVoice: () => ({ token: countryVoiceToken, shown: countryVoiceShown, id: countryVoiceId, voiceBusy }), testTourInfo: () => ({ busy, touring, queued: queue.length, focusId, tourScoreId }), waitDbg: () => ({ standbyOn, coverKind, kinds: waitKinds(), fly: globe.isFlying(), mon: globe.monsterActive(), paused: isPaused(), likeWait, titleWait, editing, warmMode, state: round.state, opt: opts.x.waitEvents, last: waitEv.last, next: Math.round(waitEv.next - performance.now()) }), standby: () => standby(), kontoAdd: (u, n, p) => kontoAdd(u, n, p), stats: () => globe.stats(), doom: k => doom(k), frostTest: fire => { window.__frostCues = []; return globe.monster('frost', fire ? 'fire' : 'charge', n => { window.__frostCues.push(n); sfx(n); }); }, timeUp: () => timeUp(), round, acct, queue: () => queue.length, summon: k => summonMonster(k, null), handleMessage, scores: () => scores, bonus: () => duelBonus };      // (only in test copies: lets the tests feed the game)
let duelBonus = null, duelBonusCool = 0;      // the comeback bonus of the duel: { id, until }
setInterval(() => { if (duelBonus && performance.now() > duelBonus.until) { duelBonus = null; rankDirty = true; } else if (duelBonus) rankDirty = true; }, 1000);
const BOT_STATES = { aus: 'aus', write: 'schreiben', pause: 'Pause (kleine Ereignisse)', quiet: 'still: echte Zuschauer schreiben', brake: 'Bremse: Länder warten auf ihre Anzeige', low: 'still: genug Länder werden genannt', wait: 'Spiel wartet / Rundenstart', scope: 'aus: nicht im gewählten Einsatz (Live / Test)' };
const bot = {
  order: [], pos: 0, last: -1, n: 0, sent: 0, nextAt: 0, cycleStart: 0, inPause: false, wave: null, waveAt: 0, lastReal: -1e9, realTimes: [], countryTimes: [], statAt: 0, live: false,
  state: 'aus', log: [], t0: 0, lastTick: 0, secs: { write: 0, pause: 0, quiet: 0, brake: 0, low: 0, wait: 0, scope: 0 },
  noteReal() { const t = performance.now(); this.lastReal = t; this.realTimes.push(t); if (this.realTimes.length > 60) this.realTimes.shift(); },
  noteCountry() { const t = performance.now(); this.countryTimes.push(t); if (this.countryTimes.length > 400) this.countryTimes.shift(); },      // a country named by a real viewer (or the simulation)
  cpm() { const t = performance.now(); return this.countryTimes.filter(q => t - q < 60000).length; },
  reset() { this.sent = 0; for (const k of Object.keys(this.secs)) this.secs[k] = 0; this.log = []; this.t0 = performance.now(); this.countryTimes = []; },
  setState(s, now) { if (s === this.state) return; this.state = s; if (!this.t0) this.t0 = now; this.log.push(Math.round((now - this.t0) / 1000) + ' s: ' + BOT_STATES[s]); if (this.log.length > 14) this.log.shift(); },
  next() {      // all 100 take turns in a mixed order; when all are through, the next mixed round starts (the same bot never writes twice in a row)
    if (this.pos >= this.order.length) {
      this.order = BOT_NAMES.map((_, i) => i); for (let i = this.order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [this.order[i], this.order[j]] = [this.order[j], this.order[i]]; }
      if (this.order[0] === this.last) { const j = 1 + Math.floor(Math.random() * (this.order.length - 1)); [this.order[0], this.order[j]] = [this.order[j], this.order[0]]; }
      this.pos = 0;
    }
    return (this.last = this.order[this.pos++]);
  },
  lastC: null,
  country() {      // never the same country twice in a row
    let c = this.anyCountry(); for (let i = 0; i < 20 && c.id === this.lastC; i++) c = i < 10 ? this.anyCountry() : bigPick();
    this.lastC = c.id; return c;
  },
  anyCountry() {
    const x = opts.x;
    if (x.botCountries && Math.random() < 0.6) { const l = String(x.botCountries).split(/[,;\n]/).map(s => s.trim()).filter(Boolean); if (l.length) { const c = findCountry(l[Math.floor(Math.random() * l.length)]); if (c && isBigEnough(c)) return c; } }
    const pick = () => bigPick();
    let best = pick();
    if (x.botBalance !== false) for (let i = 0; i < 2; i++) { const c = pick(); if (((scores.get(c.id) || {}).pts || 0) < ((scores.get(best.id) || {}).pts || 0)) best = c; }      // balance: of three chosen countries the one with the fewest points
    return best;
  },
  send(text, idx = this.next()) { this.lastText = text; handleMessage({ id: 'bot' + (++this.n), user: BOT_NAMES[idx], uid: 'bot-' + idx, text, avatar: BOT_AVATARS[idx % BOT_AVATARS.length], demo: true, bot: true }); this.sent++; },
  allowedHere() { const sc = opts.x.botScope || 'always'; return sc !== 'live' || this.live; },      // "live" = a real TikTok LIVE is connected, "test" = the viewer simulation runs
  tick() {
    const x = opts.x, now = performance.now(), dt = this.lastTick ? Math.min(1, (now - this.lastTick) / 1000) : 0.25; this.lastTick = now;
    if (now - this.statAt > 1000) { this.statAt = now; api.ctl({ type: 'botStat', on: !!x.botsOn, sent: this.sent, cpm: this.cpm(), state: BOT_STATES[this.state], secs: this.secs, log: this.log }); }
    if (benchmark.active || benchmark.finishing) return;
    if (!x.botsOn) { this.state = 'aus'; return; }
    const stay = s => { this.setState(s, now); if (this.secs[s] !== undefined) this.secs[s] += dt; };
    if (!this.allowedHere()) { stay('scope'); return; }
    if (!globe || isPaused() || editing || warmMode || likeWait || titleWait || round.state !== 'play' || round.doomed || now < round.holdUntil) { stay('wait'); return; }
    if (x.botFill !== false && now - this.lastReal < Math.max(1, +x.botQuiet || 10) * 1000) { stay('quiet'); return; }      // fill mode: only after a quiet time
    if (x.botLow !== false && this.cpm() >= Math.max(1, +x.botLowN || 6)) { stay('low'); return; }      // enough countries are named by real viewers: the game runs by itself
    const act = Math.max(5, +x.botActive || 40) * 1000, pau = Math.max(0, +x.botPause || 15) * 1000;
    if (x.botPauseOn !== false && pau > 0) {      // regular pauses: the camera goes back to the whole globe and the small events (mother ship, cows, a monster that only introduces itself ...) can come
      if (!this.cycleStart) this.cycleStart = now;
      const ph = (now - this.cycleStart) % (act + pau);
      if (ph >= act) { if (!this.inPause) { this.inPause = true; round.showAt = Math.min(round.showAt, now + 9000); } stay('pause'); return; }
      this.inPause = false;
    }
    const load = queue.length + (busy ? 1 : 0);
    if (load > Math.max(1, +x.botQueue || 1)) { stay('brake'); return; }      // the brake: the camera must not be overwhelmed
    stay('write');
    if (this.wave) {
      if (now >= this.wave.next) { this.send(this.wave.list[this.wave.i++]); this.wave.next = now + 1100; if (this.wave.i >= this.wave.list.length) { this.wave = null; this.waveAt = now; } }
      return;
    }
    if (x.botWave && now - this.waveAt > Math.max(1, +x.botWaveMin || 5) * 60000 && !queue.length) {      // a wave: a short rush on two countries (the duel bar moves)
      if (!this.waveAt) { this.waveAt = now; return; }
      const a = this.country().name, b = this.country().name; this.wave = { list: [a, b, a, b, a, b, a, b], i: 0, next: now }; return;
    }
    if (now < this.nextAt) return;
    this.nextAt = now + Math.max(0.2, +x.botSpeed || 6) * 1000 * (0.6 + Math.random() * 0.8) * (x.botFill === false ? 1 + 1.5 * this.realTimes.filter(t => now - t < 10000).length : 1);      // (without fill mode: the more real viewers write, the slower the bots)
    const capOk = x.botMonCapOn === false || mon.n < Math.max(1, +x.botMonCap || 70) / 100 * opts.mon.need;      // the MON bar is only filled by the bots up to this level: the last part belongs to the real viewers
    const text = x.botMon && capOk && Math.random() * 100 < (+x.botMonPct || 0) ? 'MON' : this.country().name;
    this.send(text);
  }
};
setInterval(() => { try { bot.tick(); } catch (e) { console.error(e); } }, 250);


// ---- rounds ----
function startRound(forceLets) {
  if (!benchmark.active) { if (round.state === 'results' || forceLets === true) { moderator.letsGo(); if (opts.x.modOn === true && opts.x.modMute !== true) mascot.event('go', 2600); } moderator.event('start'); } round.modAlmost = false;      // (after a result screen: first "Let's go!", then the sentence about the new round)
  standbyOn = false; hud.setSpecial(false); clearTimeout(specT); if (hud) hud.rankBig(false); roseQ = 0;
  const fromResults = round.state === 'results' || forceLets === true; if (hitFx) hitFx.reloadExtras();      // (forceLets: after the wait for likes the round starts like after a result screen, with "LET'S GO")
  hud.hideTimerBox(false); round.lastRound = false;
  if (!benchmark.active) roundSeq++; try { if (!benchmark.active) localStorage.setItem('roundSeq', String(roundSeq)); } catch { /* storage not available */ }
  if (!benchmark.active) api.statsRoundEnd(statsOf(null));      // (a round that was broken off, or the wait for the first country: its real gifts and viewers belong into the statistics too)
  histBegin(); histEv({ k: 'roundStart', no: roundSeq });
  scores.clear(); users.clear(); kontoRound.clear(); flushQueue(); hud.setHint('type');
  // after a result screen: everything leaves with an animation and "LET'S GO!" starts the round
  fx.clear(); hitFx.clear(); globe.resetHeights();
  const rebuilt = globe.rebuild();      // after a destroyed globe: the pieces fly together again
  if (rebuilt) { sfx('rebuild'); mascot.cheer(); } else globe.restore(); globe.hideTrophy(fromResults); hud.hideResults(fromResults); hud.setRanking([]); globe.setLeader(null);
  if (fromResults) { hud.letsGo(opts.goOut, (x, y, col) => (col === 'rainbow' ? hitFx.popRainbow(x, y) : hitFx.pop(x, y, col, 8))); sfx('lead'); }
  randIcon = RAND_ICONS[Math.floor(Math.random() * RAND_ICONS.length)]; hud.setRankIcon(opts.rankIcon === 'random' ? randIcon : opts.rankIcon);
  focusId = null; globe.focus(null);
  if (round.no++) globe.overview(1.8);      // back to the whole globe after a result screen
  // the "how to play" card stands for five seconds; the clock of the round starts only after it
  roundsRun++; if (roundsRun <= 1 || forceLets === true) gameT0 = performance.now(); if (coverKind === 'ending') { hud.hideCover(); coverKind = ''; }
  const skipTitle0 = skipTitleOnce, showTitle = opts.x.titleOn !== false && !skipTitleOnce && roundsRun === 1,      // (the title picture belongs to the start of the game only, never in between)
     titleSec = Math.max(1, +opts.x.titleSec || 6);
  skipTitleOnce = false;
  const likeGate = gateArmed && opts.x.titleLikes === true && !(window.api && window.api.testMode); likeWait = false; likesGot = 0; if (likeGate) gateArmed = false;      // the title picture stays until enough likes have come in
  const titleHold = !likeGate && showTitle && !(window.api && window.api.testMode); titleHoldSec = titleSec;
  if (showTitle || likeGate) showCover('title', (likeGate || titleHold) ? 0 : titleSec, roundsRun === 1);      // (the very first one without fading in)
  const hold = (likeGate || titleHold) ? 0 : Math.max(opts.flags.howTo ? HOLD_MS : 0, showTitle ? titleSec * 1000 + 600 : 0);
  monGiftOverlayDone = false; clearTimeout(monHintOff);
  round.durationSec = opts.roundSec; round.state = 'play'; round.endsAt = performance.now() + hold + round.durationSec * 1000; round.lastTick = -1;
  round.startedAt = performance.now(); round.msgs = 0; round.realMsgs = 0;
  round.double = false; round.leader = null; fx.leader = null; round.wheelDoom = false; hud.setDouble(false); hud.setDuel(); combo = { id: null, uids: new Set() };
  if (opts.flags.monReset) { mon.n = 0; mon.seen.clear(); mon.who.clear(); } monShow();
  round.holdUntil = performance.now() + Math.max(hold, rebuilt ? 2900 : 0); round.showAt = performance.now() + (rebuilt ? 4200 : 1800); round.doomed = false;
  if (hold) hud.howTo();
  if (likeGate) beginLikeWait(); else if (titleHold) beginTitleHold();
  // countries typed by gift givers during the result screen come first
  const kept = carry; carry = []; gifters.clear();
  for (const m of kept) handleMessage(m, true);
  if (!benchmark.active) api.statsRoundStart();
  api.ctl({ type: 'roundStarted' });
  applyHeaderFx(opts.headerFx === 'round');
}
/** the title picture waits for likes: the counter is shown on the picture, the clock of the round stands still meanwhile */
function paintLikes() {
  const need = Math.max(1, +opts.x.titleLikesNeed || 100);
  hud.coverLikes(likeWait ? { got: Math.min(likesGot, need), need } : null);
  api.ctl({ type: 'likeWait', on: likeWait, got: Math.min(likesGot, need), need });
}
// a click with the mouse on the game picture counts as one like (to try it out without TikTok)
document.addEventListener('pointerdown', e => { if (!likeWait || coverEdit || e.button !== 0) return; likesGot++; paintLikes(); if (likesGot >= Math.max(1, +opts.x.titleLikesNeed || 100)) endLikeWait(); });
/** the title picture waits for likes: the whole game stands still (no sounds, no events) until the likes are there */
function beginTitleHold() {
  titleWait = true; setPaused(true); const t0 = Date.now();
  const iv = setInterval(() => { if (!titleWait) { clearInterval(iv); return; } if (Date.now() - t0 >= Math.max(1, titleHoldSec) * 1000) { clearInterval(iv); endLikeWait(); } }, 200);      // (real time: the game clock stands still)
}
let standbyOn = false, sceneNow = '';      // standbyOn: the title picture is over, but no game was started yet (the "auto start" switch in the settings is off)
/** no game is running: the globe stands calm, nothing counts, until "Start new round" is pressed in the settings */
function standby() {
  histEnd(); round.double = false; hud.setDouble(false); hud.setSpecial(false); waitEv.next = performance.now() + 8000; standbyOn = true; round.state = 'ended'; hud.hideResults(true); globe.setLeader(null); hud.setRanking([]); hud.setTimer(0); hud.hideTimerBox(true); hud.setHint('type'); hud.setDuel();
  focusId = null; globe.focus(null); globe.overview(1.2);
}
// which part of the program is on the screen (the settings window plays the music chosen for it): title picture or waiting = 'title', closing picture = 'ending', else 'game'
let idleSent = null;
setInterval(() => { const idleNow = !!(warmMode || standbyOn || coverKind === 'title'); if (idleNow !== idleSent) { idleSent = idleNow; try { window.api.voiceIdle(idleNow); } catch (e) { /* optional */ } } }, 1000);      // (title picture, optimisation run or waiting for the first country name: the speech server can fill up its sounds)
setInterval(() => { const s = (coverKind === 'title' || standbyOn) ? 'title' : (coverKind === 'ending' || (round.state === 'ended' && !standbyOn)) ? 'ending' : 'game'; if (s !== sceneNow) { sceneNow = s; api.ctl({ type: 'scene', scene: s }); } }, 400);
function beginLikeWait() { likeWait = true; likesGot = 0; paintLikes(); setPaused(true); }
let titleFade = false, startWish = false;      // titleFade: the title picture is just fading out; startWish: "Neue Runde" was pressed while it was still there (the round starts right after it, instead of the waiting mode)
function endLikeWait() {
  if (!likeWait && !titleWait) return; if (likeWait) likesDone = true; likeWait = false; titleWait = false; gateArmed = false; paintLikes(); clearTimeout(coverTimer);
  setPaused(false);
  const cv = $('hud').querySelector('.cv'); if (cv) cv.style.transition = 'opacity 2.2s ease';      // the picture fades out slowly, the globe appears behind it
  round.holdUntil = performance.now() + 4000; round.showAt = performance.now() + 8000; hud.hideCover();
  const no = round.no; titleFade = true;
  setTimeout(() => { titleFade = false; const wish = startWish; startWish = false; if (round.no !== no || likeWait) return; if (cv) cv.style.transition = ''; coverKind = ''; if (!wish && !(window.api && window.api.testMode)) { standby(); return; } startRound(true); }, 2300);      // then a normal start with "LET'S GO"
}
/** everything that is going on is stopped and the game starts from the very beginning: the title picture (and the wait for likes, when it is switched on) comes first */
function restartGame() {
  round.no++; clearTimeout(coverTimer); clearInterval(coverCd); likeWait = false; titleWait = false; startWish = false; likesDone = false; likesGot = 0; gateArmed = true;
  warmMode = false; try { hud.warmPanel(null); } catch (e) { /* none */ }
  try { wheel.clear(); } catch (e) { /* none */ }
  round.catBusy = false; round.doomed = false; round.wheelDoom = false; round.state = 'over'; queue.length = 0; focusId = null; playingNow = false;
  const hc = $('hud').querySelector(':scope > canvas'); if (hc) hc.style.removeProperty('visibility');
  globe.focus(null); globe.restore(); globe.resetHeights(); globe.hideTrophy(false); hitFx.clear(); fx.clear(); hud.setMon(null); hud.hideResults(false); hud.hideCover(); coverKind = '';
  setPaused(false); api.ctl({ type: 'frozen', on: false });
  roundsRun = 0; skipTitleOnce = false; startRound();
}
function results() {
  hud.setMon(null);
  // winner: most points; on a tie the country that reached the score first
  const ranked = [...scores.values()].sort((a, b) => b.pts - a.pts || a.at - b.at);
  const w = ranked[0];
  const top = [...users.values()].sort((a, b) => b.pts - a.pts).slice(0, 10).map(u => {
    let fav = null, best = 0;
    for (const [id, p] of u.by) if (p > best) { best = p; fav = id; }
    return { name: u.name, avatar: u.avatar, pts: u.pts, fav: fav && scores.get(fav) ? scores.get(fav).c.name : '' };
  });
  hitFx.setFace(top.length && top[0].pts > 0 ? top[0].avatar : null);      // the best player of this round becomes the face of the astronaut
  // per country: the five players who gave it the most points
  const countries = ranked.slice(0, 10).map(s => ({ id: s.c.id, name: s.c.name, iso2: s.c.iso2, pts: s.pts, players: s.pl.size,
    top: [...users.entries()].filter(([, u]) => u.by.get(s.c.id)).sort((a, b) => b[1].by.get(s.c.id) - a[1].by.get(s.c.id)).slice(0, 5).map(([k, u]) => ({ name: u.name, avatar: u.avatar, pts: u.by.get(s.c.id), acct: roseBank.get(k) || roseBank.get('n:' + u.name) || 0 })) }));
  // the three best players of the round: they stand on the podium and carry a star in the next round
  const best = [...users.entries()].sort((a, b) => b[1].pts - a[1].pts).slice(0, 3);
  stars = new Set(opts.flags.podium ? best.map(e => e[0]) : []);
  const podium = opts.flags.podium ? best.map(([k, u]) => ({ name: String(u.name).slice(0, Math.max(1, +opts.x.nameLenPodium || 8)), avatar: u.avatar, pts: u.pts, acct: roseBank.get(k) || roseBank.get('n:' + u.name) || 0 })) : null;      // acct: the unused gift points (account) of this player

  const winnerTop = w ? [...users.entries()].filter(([k, u]) => w.pl.has(k) && (u.by.get(w.c.id) || 0) > 0)
    .sort((a, b) => b[1].by.get(w.c.id) - a[1].by.get(w.c.id))
    .slice(0, 5).map(([, u]) => ({ name: u.name, avatar: u.avatar, pts: u.by.get(w.c.id) })) : [];
  return { konto: kontoResults(), nameLen: Math.max(1, +opts.x.nameLenPodium || 8), winner: w ? { id: w.c.id, name: w.c.name, iso2: w.c.iso2, capital: String(w.c.capital || '').replace(/\s+/g, ' '), pts: w.pts, players: w.pl.size, winsToday: winsToday(w.c.id)[w.c.id], top: winnerTop } : null, users: top, countries, podium };
}
/** the clock has run out: "GAME OVER" stands on the screen for a moment, then the result screen comes */
function timeUp() {
  if (round.state !== 'play') return;
  round.state = 'over'; flushQueue(); hud.setHint('stop');
  hud.setTimer(0); hud.setDouble(false);
  hud.gameOver((x, y, col) => hitFx.pop(x, y, col, 9), opts.overOut); if (opts.x.gameOverSound !== false) sfx('gameover');      // some of the ways the letters leave throw sparks
  sfx('lead');      // no second tremor here: the globe shakes only when it bursts
  const no = round.no;
  if (scores.size) { setTimeout(() => { if (round.state === 'over' && round.no === no) hud.rankBig(true, rankTopPlayers()); }, 900); setTimeout(() => { if (round.state === 'over' && round.no === no) endRound(); }, 4300); }      // (the list of top countries steps forward, big like the result table, and stands there for at least 3 s)
  else setTimeout(() => { if (round.state === 'over' && round.no === no) endRound(); }, 2150);
}
/** why a country announcement is no longer valid ('' = still fine); the reason is shown in the diagnosis of the moderator block */
function voiceStale(v) {
  if (v.kind !== 'country' && v.kind !== 'botCountry') return '';
  return !countryVoiceShown ? 'das Land wird nicht mehr angezeigt' : focusId !== countryVoiceId ? 'die Kamera ist schon bei einem anderen Land' : round.state !== 'play' || round.doomed ? 'die Runde läuft nicht mehr' : v.countryToken !== countryVoiceToken ? 'eine neuere Ansage ersetzt sie' : isPaused() ? 'das Spiel ist pausiert' : '';
}
function voiceDropped(v, why) { try { api.ctl({ type: 'modStep', text: 'Länderansage verworfen (' + v.kind + '): ' + why }); } catch (e) { /* only a display */ } }
/** the numbers of the running round for the statistics; res = null: the round has no result (broken off), it is only kept when a gift or a viewer was there */
function statsOf(res) {
  return { aborted: !res, lengthSec: Math.round((performance.now() - (round.startedAt || performance.now())) / 1000), players: users.size, messages: round.msgs || 0, countries: scores.size,
    realPlayers: [...users.values()].filter(u => u.real).length, realMessages: round.realMsgs || 0,
    winner: res && res.winner ? res.winner.name : '', winnerPts: res && res.winner ? res.winner.pts : 0,
    playerIds: [...users.entries()].filter(([, u]) => u.real).map(([id]) => String(id)).slice(0, 3000),
    popular: Object.fromEntries([...scores.values()].sort((a, b) => b.pts - a.pts).slice(0, 25).map(q => [q.c.name, q.pts])) };
}
window.addEventListener('beforeunload', () => { if (!benchmark.active && (round.state === 'play' || round.state === 'over' || standbyOn)) api.statsRoundEnd(statsOf(null)); });      // (the program is closed in the middle of a round)
function endRound() {
  if (round.state !== 'play' && round.state !== 'over') return;
  round.lastTick = -1;
  round.lastRound = shouldEnd(); if (round.lastRound) hud.hideTimerBox(true);      // the game ends after this round: the result is shown, but no counter for a next round
  round.state = 'results'; round.resultsUntil = performance.now() + (opts.resultsSec + Math.max(0, +opts.x.resultsExtra || 0)) * 1000;      // (resultsExtra: a few seconds more, so the gift accounts on the podium can be read)
  flushQueue(); fx.clear();
  focusId = null; globe.focus(null);
  const res = results(), no = round.no;
  histEv({ k: 'roundEnd', no: roundSeq, winner: res.winner ? res.winner.name : '', wpts: res.winner ? res.winner.pts : 0, countries: (res.countries || []).slice(0, 10).map(c => ({ n: c.name, pts: c.pts, pl: c.players })), top: (res.konto || []).slice(0, 10).map(p => ({ n: p.name, pts: p.pts })) });
  const still = () => round.state === 'results' && round.no === no;
  sfx('win');
  const turned = !!(res.konto && res.konto.length && hud.rankIsBig() && hud.rankFlip(res.konto));      // the big list turns round: its back shows the ten best players
  if (!turned) hud.rankBig(false);
  hud.showResults(res, { turned }); lastRes = res;
  if (!benchmark.active) moderator.warm();
  if (!benchmark.active) { if (res.winner) { moderator.event('winner', { country: res.winner.name, capital: res.winner.capital }); mascot.moment('winner'); } else moderator.event('end'); }      // (with a winner: the winner and the capital; the plain round-end line only when nobody won)
  if (!res.winner) globe.overview(1.2);
  else {
    // the camera flies to the winner; there the country leaves the globe and flies to its place on the result screen
    globe.showcase(res.winner.id, 1.1);
    const go = () => {
      if (!still()) return;
      if (globe.isFlying()) { setTimeout(go, 40); return; }
      if (layout.visible('trophy')) { const tp = trophyAt(); globe.showTrophy(res.winner.id, tp.y, tp.size, tp.x); } sfx('lead');
      setTimeout(() => { if (still()) { if (layout.visible('flag')) { const fp = flagAt(); globe.showFlag(res.winner.id, fp.x, fp.y, fp.w); } sfx('cheer'); } }, 1500);
    };
    setTimeout(go, 900);
  }
  if (!benchmark.active) api.statsRoundEnd(statsOf(res));
  api.ctl({ type: 'roundEnded', winner: res.winner ? res.winner.name + ' ' + res.winner.pts + ' m' : 'nobody' });
}

const stats = { frames: 0, ms: 0, worst: 0 };
async function start() {
  const t0 = performance.now();
  const [countries, index, f32, u32] = await Promise.all([
    load('assets/countries.min.json', 'json'), load('assets/geo.json', 'json'),
    load('assets/geo_f32.bin', 'arraybuffer'), load('assets/geo_u32.bin', 'arraybuffer')
  ]);
  allCountries = countries;      // (the bots pick from this list)
  const ids = new Map(countries.map(c => [c.id, c]));
  for (const c of countries) for (const n of [c.name, c.admin, c.nameLong]) if (n) byName.set(norm(n), c);
  for (const [n, id] of Object.entries(EXTRA_NAMES)) if (ids.has(id)) byName.set(norm(n), ids.get(id));
  // names in the other languages (English keeps priority); very short names are left out, they would match normal words
  for (const c of countries) for (const v of Object.values(c.names || {})) {
    const k = norm(v), cjk = CJK.test(k);
    if (k.length < (cjk ? 2 : /^[\u0000-\u024f]+$/.test(k) ? 4 : 3) || byName.has(k)) continue;      // Latin script: at least 4 letters
    byName.set(k, c);
    if (cjk) cjkNames.push([k.replace(/ /g, ''), c]);
  }
  cjkNames.sort((a, b) => b[0].length - a[0].length);
  for (const c of countries) { if (c.iso2) byIso2.set(c.iso2.toUpperCase(), c); if (c.iso3 && /^[A-Z]{3}$/.test(c.iso3)) byCode3.set(c.iso3.toLowerCase(), c); }
  for (const [n, id] of Object.entries(CODE3_EXTRA)) if (ids.has(id) && !byCode3.has(n)) byCode3.set(n, ids.get(id));
  for (const [id, n] of Object.entries(NAME_FIX)) if (ids.has(id)) { ids.get(id).name = n; byName.set(norm(n), ids.get(id)); }
  const cities = await load('assets/cities.json', 'json').catch(() => []);
  load('assets/capitals/list.json', 'json').then(l => { capPics = new Set((Array.isArray(l) ? l : []).map(s => String(s).toUpperCase())); }).catch(() => {});
  globe = await createGlobe($('globe'), countries, { index, f32: new Float32Array(f32), u32: new Uint32Array(u32), cities }, $('front'));
  hitFx = createHitFx($('hud'), globe);
  fx = createFx($('hud'), globe);
  muteWhenClean(hitFx, ['play', 'ambient', 'sky', 'popRainbow', 'pop']); muteWhenClean(fx, ['drop', 'pin']);      // in the clean globe view nothing may fall in from the background
  hud = createRoundHud($('hud'));
  wheel = createWheel($('hud'));
  layout = createLayout($('hud'), {
    box3d(k) {      // rough frame around the 3D parts (fractions of the picture; the picture is 9:16)
      if (k === 'trophy') { const t = trophyAt(), h = t.size * 1.3, w = h * 16 / 9; return { x: t.x - w / 2, y: t.y - h / 2, w, h }; }
      const f = flagAt(), w = f.w * 16 / 9; return { x: f.x - 0.02, y: f.y - f.w * 0.42, w: w + 0.03, h: f.w * 0.84 };
    },
    has3d: k => round.state === 'results' || (previewing && pvKeys.includes(k)),
    extraBoxes: () => hitFx.extraBoxes(),
    getExtraScale: n => hitFx.getScale(n),
    onExtraScale: (n, s, done) => { hitFx.setScale(n, s); if (isPaused()) hitFx.update(0); if (done) api.ctl({ type: 'extraScaleChanged', name: n, scale: Math.round(s * 100) }); },
    onExtra: name => api.ctl({ type: 'pickExtra', name }),
    onSettings: key => api.ctl({ type: 'layoutSettings', key: key === 'head' && round.state !== 'play' ? 'headStop' : key }),
    move3d(k) { if (k === 'trophy') { const t = trophyAt(); globe.moveTrophy(t.x, t.y, t.size); } else { const f = flagAt(); globe.moveFlag(f.x, f.y, f.w); } },
    changed: l => api.ctl({ type: 'layoutChanged', layout: l })
  });
  applyLook();
  globe.setRenderScale(opts.x.renderScale);
  updateSceneBands();
  globe.setGolemSquash(opts.x.golemSquash);
  $('loading').remove();
  const loadMs = Math.round(performance.now() - t0);
  window.WR = {   // for tests
    bot, globe, fx, hud, hitFx, countries, scores, users, opts, round, handleMessage, stats, queue, loadMs, MONSTERS, startRound, endRound, findCountry, applyLook, runShow, doom, setPaused,
    snap: (q = 0.9) => { globe.update(0); return $('globe').toDataURL('image/jpeg', q); }
  };
  loadWheelIcons();
  startRound();
  setTimeout(() => globe.preloadFlags(), 6000);      // the flags of all countries are loaded quietly in the background

  const hudClasses = $('hud').classList;
  let prev = performance.now();
  const weakCap = new URLSearchParams(location.search).get('weak') === '1' ? 60 : 0;      // saving mode for weak phones: never more than 60 pictures per second (a 90 Hz screen then gets every second one = 45), otherwise the phone gets hot and slows itself down
  let frameErrs = 0, lastDraw = 0, slowMs = 0, fastMs = 0, liteLvl = 0;
  /** adaptive quality (optional), in two steps: the frame rate stays under 40 for 3 seconds -> step 1 (no clouds, no extra ground detail, 80 % resolution); still too slow for another 3 seconds -> step 2 (64 % resolution); over 55 for 10 seconds -> one step back */
  function adaptive(rawMs) {
    if (!opts.x.adaptive) { if (liteLvl) { liteLvl = 0; globe.setLite(0); } slowMs = fastMs = 0; return; }
    if (rawMs > 1500) return;
    // (a single hitch only takes a little off the fast time, it does not start the 10 seconds over)
    if (rawMs > 25) { slowMs += rawMs; fastMs = Math.max(0, fastMs - rawMs * 3); } else if (rawMs < 18.2) { fastMs += rawMs; slowMs = Math.max(0, slowMs - rawMs); } else { slowMs = Math.max(0, slowMs - rawMs * 0.5); }
    if (liteLvl < 2 && slowMs > 3000) { liteLvl++; globe.setLite(liteLvl); slowMs = 0; fastMs = 0; }
    else if (liteLvl > 0 && fastMs > 10000) { liteLvl--; globe.setLite(liteLvl); fastMs = 0; slowMs = 0; }
  }
  // one failing frame must never stop the game for good: the next frame is always scheduled, and the error is reported (red entry in the settings protocol)
  let soundOnlyOn = false, soundOnlyNote = null;
  function frame() {
    requestAnimationFrame(frame);
    if (opts.x.soundOnly === true) {      // sound-only mode: nothing is drawn (no load for the graphics card), sounds and voice still work
      if (!soundOnlyOn) { soundOnlyOn = true; if (!soundOnlyNote) { soundOnlyNote = document.createElement('div'); soundOnlyNote.style.cssText = 'position:fixed;inset:0;display:flex;align-items:center;justify-content:center;text-align:center;background:#0b1026;color:#9fc0ff;font:700 4vw "Segoe UI",sans-serif;z-index:99999;padding:6vw'; soundOnlyNote.textContent = 'Nur-Ton-Modus: die Grafik ist aus (zum Ausprobieren der Töne). Ausschalten in den Einstellungen bei Nummer 909.'; document.body.appendChild(soundOnlyNote); } soundOnlyNote.style.display = 'flex'; }
      return;
    } else if (soundOnlyOn) { soundOnlyOn = false; if (soundOnlyNote) soundOnlyNote.style.display = 'none'; prev = performance.now(); lastDraw = 0; }
    const cap = +opts.x.fpsCap || weakCap, t = performance.now();
    if (cap > 0 && t - lastDraw < 1000 / cap - 2) return;      // frame rate limit (phone version: saves power and gives the stream program room)
    fpsTick(t);
    if (lastDraw) adaptive(t - lastDraw); lastDraw = t;
    try { frameBody(); } catch (e) { console.error(e); if (frameErrs++ < 3) api.ctl({ type: 'giftWarn', text: 'Interner Fehler im Spiel: ' + (e && e.message || e) + ' (' + String(e && e.stack || '').split(String.fromCharCode(10))[1] + ')' }); }
  }
  function frameBody() {
    const now = performance.now();      // the game's own clock: it stands still while the game is frozen
    if (isPaused()) { prev = now; return; }
    if (perf.on) perfFrame(now - prev, now);
    const dt = Math.min(0.05, (now - prev) / 1000); prev = now;
    if (editing || warmMode) { globe.update(dt); hitFx.update(dt); fx.update(now); return; }      // texts are being moved: the round stands still
    if (round.doomed && round.state === 'play' && now > doomHoldUntil && !summoning && !wheel.isBusy() && !globe.monsterActive() && !globe.exploding() && !round.catBusy) {      // (the cat is no globe monster: while it plays, nothing may reset the doom)
      if (!round.idleSince) round.idleSince = now; else if (now - round.idleSince > 8000) { round.doomed = false; round.wheelDoom = false; round.idleSince = 0; round.showAt = now + 3000; monShow(); }      // nothing is going on: the round runs again
    } else round.idleSince = 0;
    const dm = round.doomed && round.state !== 'results';
    if (dm !== lastDm) { lastDm = dm; if (!cleanMode) globe.setLabels(dm ? false : opts.labels); }      // the country names go away too while the globe is destroyed
    if (hudClasses.contains('doomed') !== dm) hudClasses.toggle('doomed', dm);      // every destruction (wheel, monster, hero, station, cat): the texts go away
    const monsterHud = dm && round.state === 'play';
    if (hudClasses.contains('monster') !== monsterHud) hudClasses.toggle('monster', monsterHud);      // and everything but the thank-you banner (and GAME OVER) is hidden while it happens
    stats.frames++; stats.ms += dt * 1000; stats.worst = Math.max(stats.worst, dt * 1000);
    if (round.state === 'play') {
      if (likeWait) { round.endsAt += dt * 1000; round.holdUntil = now + 1500; }      // the title picture waits for likes: the round has not really started yet
      if (round.doomed) round.endsAt += dt * 1000;      // wheel, monster and globe explosion: the clock stands still, the round ends only with GAME OVER
      const left = (round.endsAt - now) / 1000;
      hud.setTimer(Math.min(left, round.durationSec));
      const sec = Math.ceil(left);
      if (sec <= 10 && sec > 0 && sec !== round.lastTick) { round.lastTick = sec; sfx('tick'); }
      if (opts.headerFx === 'cycle' && now - fxChangedAt > 15000) applyHeaderFx(true);
      playExtras(now, left);
      if (!round.modAlmost && left <= 20 && left > 4 && round.leader && !round.doomed && !benchmark.active) { round.modAlmost = true; const ls = scores.get(round.leader); if (ls) moderator.event('almost', { country: ls.c.name }); mascot.moment('almost'); }      // the last 20 seconds: the leader is about to win
      monWaitingCheck(left);
      if (left <= 0) timeUp();
      else if (focusId && !busy && !touring && now - lastActive > 6000) { focusId = null; globe.focus(null); globe.overview(); round.showAt = now + 3200; idleRef = now; }
      else if (!focusId && !touring && !busy && !queue.length && now >= showHoldUntil && !round.doomed && !editing && !warmMode && scores.size && left > 8 && now - Math.max(lastActive, idleRef, round.endsAt - round.durationSec * 1000) > 10000) idleTour();      // nobody types for 10 seconds: the camera visits the countries of the ranking
    } else if (round.state === 'results') {
      const left = benchmark.active ? Math.min(1, (round.resultsUntil - now) / 1000) : (round.resultsUntil - now) / 1000;
      if (benchmark.active && !benchmark.resultAt) benchmark.resultAt = now;
      if (benchmark.active && now - benchmark.resultAt >= 1000) { benchmark.resultAt = 0; startRound(); return; }
      if (!round.lastRound) hud.setNext(left);
      const sec = Math.ceil(left);      // the last five seconds are counted down in huge numbers
      if (!round.lastRound && sec <= 5 && sec >= 1 && sec !== round.lastTick) { round.lastTick = sec; hud.bigNumber(sec); sfx('tick'); if (!benchmark.active) { moderator.count(sec); if (opts.x.modOn === true && opts.x.modMute !== true) mascot.event('cd' + sec, 1100); } }
      if (left <= 0) { if (!benchmark.active && shouldEnd()) endGame(); else startRound(); }
    }
    if (round.double && round.state !== 'play' && !editing) { round.double = false; hud.setDouble(false); }      // (the sign only belongs to a running round)
    if (rankDirty && now - rankAt > 220 && round.state === 'play') drawRanking();
    hitFx.setSantaHidden(!!focusId || globe.camHeight() <= 5.8);      // (Santa flies high above the globe: not seen while the camera looks at a country)
    { const mawOn = globe.monsterKind() === 'maw'; if (mawOn !== lastMawHide) { lastMawHide = mawOn; hitFx.setHidden(mawOn); } }      // the maw is always the top layer: nothing flies over its head
    hitFx.setSpeed(globe.monsterKind() === 'hero' ? globe.spinNow() : 0);      // the speed streaks while the hero makes the globe spin faster
    globe.update(dt);
    drawTourScore();
    hitFx.update(dt);
    fx.update(now);
  }
  requestAnimationFrame(frame);
  try { api.kontoLoad().then(o => { let dropped = 0; for (const [k, v] of Object.entries(o || {})) if (v && Number.isFinite(+v.pts)) { if (!isRealKey(k)) { dropped++; continue; } acct.set(k, { n: String(v.n || 'Viewer'), pts: Math.round(+v.pts), last: v.last || 0 }); } if (dropped) kontoSaveSoon(); kontoPush(); }).catch(() => {}); } catch (e) { /* optional */ }
  api.ctl({ type: 'ready', load: Math.round(performance.timeOrigin) });      // (the number tells the settings window which load of the game page this is)
}

api.onChat(m => handleMessage(m, true));
// Ctrl + click in the game window: the texts can be moved and resized while the game runs (again, or Esc, to leave)
window.addEventListener('click', e => { if (e.ctrlKey && layout && !editing) { if (layout.isLive()) layout.stop(); else layout.startLive(); } });
window.addEventListener('keydown', e => { if (e.key === 'Escape' && layout && layout.isLive() && !isPaused()) layout.stop(); });
// a gift arrives: say thank you in the picture
// safety net: a gift whose thank-you banner does not come up is reported to the settings window (red entry in the protocol), never silently lost
api.onGift(async g => {
  histEv({ k: 'gift', u: String(g.user || ''), src: g.sim ? 'sim' : g.test ? srcOfKey(kKey(g.uid, g.user)) : 'real', gift: String(g.gift || ''), n: Math.max(1, +g.count || 1), coins: Math.max(0, Number(g.diamonds) || 0) * Math.max(1, +g.count || 1) });
  let summoned = false; try { summoned = monsterGiftCheck(g); } catch (e) { console.error(e); }
  if (!summoned) try { giftEventCheck(g); } catch (e) { console.error(e); }
  let shown = false; try { shown = await onGiftInner(g); } catch (e) { console.error(e); api.ctl({ type: 'giftWarn', text: 'Fehler bei Geschenk ' + g.gift + ': ' + (e && e.message || e) }); return; }
  if (shown && !editing) setTimeout(() => { if (!document.querySelector('#hud .bn.thanks')) api.ctl({ type: 'giftWarn', text: 'Geschenk ' + g.gift + ' von ' + g.user + ' angekommen, aber das Danke-Banner ist nicht zu sehen (Einblendung „Dank für Geschenke“ ausgeschaltet?).' }); }, 500);
});
/** a certain gift starts an event (e.g. the Corgi sends Santa over the globe): the country that is shown right now is shown to the end, then the camera goes to the whole globe and the event starts */
function giftEventCheck(g) {
  const name = String(g.gift || '').toLowerCase(); if (!name) return;
  for (let i = 1; i <= 3; i++) {
    const want = String(opts.x['giftEv' + i + 'Name'] || '').trim().toLowerCase(), kind = opts.x['giftEv' + i + 'Kind'];
    if (want && kind && kind !== 'off' && name.includes(want)) { giftEvent(kind); return; }
  }
}
function giftEvent(kind, onFail) {      // onFail: the round ended before the event could start
  if (evHold || !SHOWS[kind] || round.state !== 'play' || round.doomed) return;
  evHold = true; const no = round.no, t0 = performance.now();
  const go = () => {
    if (round.no !== no || round.state !== 'play' || round.doomed) { evHold = false; if (onFail) onFail(); return; }
    if (!playingNow || performance.now() - t0 > 15000) { evHold = false; testShow(kind, onFail); return; }      // (the same way as the test button: camera to the whole globe, then the event; the countries wait meanwhile)
    setTimeout(go, 150);
  };
  go();
}
/** the big banner of a gift that calls a monster; later: it is only kept, for the second half of this round ('half') or for the next round ('next') */
async function summonBanner(g, kind, later) {
  if (!later) histEv({ k: 'cmd', u: String(g.user || ''), src: g.sim ? 'sim' : g.test ? srcOfKey(kKey(g.uid, g.user)) : 'real', kind: 'gift-monster:' + (kind || ''), cost: 0 });
  if (!hud) return false;
  const avatar = g.avatar ? await avatarFor({ avatar: g.avatar }) : null, coins = Math.max(1, (Number(g.diamonds) || 1) * Math.max(1, Number(g.count) || 1)), title = String(MON_TITLE[kind] || 'THE MONSTER').toUpperCase();
  hud.banner({ kind: 'thanks', small: later ? title + (later === 'half' ? ' COMES AT HALF TIME' : ' COMES NEXT ROUND') : 'SUMMONED ' + title, text: String(g.user || 'Viewer').slice(0, Math.max(1, +opts.x.nameLenThanks || 16)), icon: { avatar, name: g.user }, gift: { emoji: giftEmoji(g.gift), tier: 5, line: g.gift + (g.count > 1 ? ' \u00D7' + g.count : '') + '  \u00B7  ' + coins.toLocaleString('en') + ' coins', pts: later === 'half' ? 'arrives in the second half' : later ? 'saved for the next round' : 'the gift called the monster' }, ms: 5200 });
  return true;
}
async function onGiftInner(g) {
  if (g.uid && g.uid !== 'test') gifters.add(String(g.uid)); if (g.user) gifters.add('n:' + g.user);
  if (g._summoned) {      // the gift was used up by calling the monster: no points for the account or a country, and a big banner says who called it
    if (g._later) { if (!g.sim) moderator.event('gift', { name: g.user, coins: Math.max(1, (Number(g.diamonds) || 1) * Math.max(1, Number(g.count) || 1)), rose: false }); mascot.react('gift'); }      // (the monster comes later: at least the thanks come now)
    return summonBanner(g, g._kind, g._later);
  }
  const isRose = /rose/i.test(String(g.gift || ''));
  let roseTo = '';
  lastAward = null; if (opts.flags.roseBonus) roseTo = awardRose(g);      // (in every state: outside a running round the points go into the account for the next round)
  const coins0 = Math.max(1, (Number(g.diamonds) || 1) * Math.max(1, Number(g.count) || 1));
  if (!g.sim) moderator.event('gift', { name: g.user, coins: coins0, rose: isRose });
  mascot.react(isRose ? 'rose' : 'gift');      // (the mascot thanks with a heart, also without a spoken sentence)
  kontoAdd(g.uid, g.user, Math.round(coins0 * kNum('kontoCoin', 1)), 'gift:' + g.gift, g.sim ? 'sim' : (g.test ? srcOfKey(kKey(g.uid, g.user)) : 'real'));      // the value of the gift in coins goes to the account of the giver
  if (lastAward && coins0 <= 10 && hud) { const id = lastAward.id; setTimeout(() => { if (round.state === 'play') hud.rankFly(id, giftEmoji(g.gift)); }, 250); }      // small gift: a little picture flies into the points of the country in the list
  if (!hud || !opts.flags.thanks || coins0 < (opts.x.thanksMin ?? 2) || !isKnownGift(g.gift)) return false;      // (the thank-you banner only for the gifts of the price list)      // (a one-coin gift gets no banner, so many roses do not flood the picture)
  const avatar = g.avatar ? await avatarFor({ avatar: g.avatar }) : null;
  const coins = Math.max(1, (Number(g.diamonds) || 1) * Math.max(1, Number(g.count) || 1)), tier = giftTier(coins), gp = Math.round(coins * (opts.coinPts || 1)), cn = roseTo ? roseTo.split('  ')[0] : '';
  hud.banner({ kind: 'thanks', small: cn ? 'THANK YOU  \u2192  ' + cn : 'THANK YOU', text: String(g.user).slice(0, Math.max(1, +opts.x.nameLenThanks || 16)), icon: { avatar, name: g.user }, rose: isRose,
    gift: { emoji: giftEmoji(g.gift), tier, line: g.gift + (g.count > 1 ? ' \u00D7' + g.count : '') + '  \u00B7  ' + coins.toLocaleString('en') + ' coins', pts: opts.flags.roseBonus ? '+' + gp + ' pts' + (round.state !== 'play' ? ' (saved for the next round)' : cn ? ' \u2192 ' + cn : ' (waiting for a country)') : '' }, ms: tier >= 4 ? 5200 : 3800 });
  return true;      // (a banner must be on the screen now)
}

/** a rose gives points to the country the giver named last; without one it waits for the next country. Returns the country name (or '') */
function awardRose(gf) {
  // every gift counts: coins x points per coin (a row of roses arrives as one total, main.js waits for the end of the row)
  const coins = Math.max(1, (Number(gf.diamonds) || 1) * Math.max(1, Number(gf.count) || 1)), pts = Math.max(1, Math.round(coins * (opts.coinPts || 1)));
  const who = gf.uid && gf.uid !== 'test' ? String(gf.uid) : 'n:' + gf.user;
  if (round.state !== 'play') { roseBank.set(who, (roseBank.get(who) || 0) + pts); lastAward = null; return ''; }      // result screen / game over: the gift is kept for the next round
  let key = gf.uid && gf.uid !== 'test' && users.has(String(gf.uid)) ? String(gf.uid) : null;
  if (!key) for (const [k, q] of users) if (q.name === gf.user) { key = k; break; }
  const u = key && users.get(key), s = u && u.lastC && scores.get(u.lastC);
  if (!s) { roseBank.set(who, (roseBank.get(who) || 0) + pts); lastAward = null; return ''; }
  lastAward = { id: s.c.id };
  u.pts += pts; u.by.set(s.c.id, (u.by.get(s.c.id) || 0) + pts); s.pts += pts; s.at = performance.now(); s.pl.add(key); rankDirty = true;
  const lead = leaderId(), toFirst = lead !== round.leader && lead === s.c.id && !!round.leader;
  if (lead !== round.leader) { round.leader = lead; fx.leader = lead; }
  refreshRest(); sfx('point');
  if (toFirst && coins >= 100 && opts.flags.giftStar !== false) giftSpotlight(s.c, gf, pts, coins);
  return s.c.name + '  +' + pts + ' m';
}
/** a gift lifts a country to first place: the camera flies there, big banner, the country stays in the middle for a moment */
async function giftSpotlight(c, gf, pts, coins) {
  if (busy || queue.length || round.state !== 'play' || round.doomed || (wheel && wheel.isBusy()) || editing) return;
  busy = true;
  try {
    const no = round.no;
    focusId = c.id; globe.focus(c.id); globe.flyTo(c.id, opts.cam, 1.2); sfx('whoosh');
    hud.banner({ tilt: true, small: 'GIFT TAKES THE LEAD', text: c.name + '  +' + pts + ' m', icon: { id: c.id, iso2: c.iso2 }, ms: 4200 }); sfx('lead'); mascot.crown();
    while (globe.isFlying() && round.state === 'play' && !round.doomed && round.no === no) await sleep(40);
    if (round.state !== 'play' || round.doomed || round.no !== no) return;
    lastActive = performance.now();
    globe.setPulseMode('rocket'); globe.pulse(c.id, Math.min(0.06, viewH * 0.04), 0.14); hitFx.play(opts.hitFx, c.id);
    fx.pin({ countryId: c.id, uid: gf.uid || 'n:' + gf.user, name: gf.user, avatar: gf.avatar || null, iso2: c.iso2 });
    await sleep(3600);
  } finally { busy = false; }
}
// ---- free placement of the texts (edit mode started from the settings window) ----
function trophyAt() { const v = layout ? layout.item('trophy') : { x: 0, y: 0, s: 1 }; return { x: TROPHY_POS.x + v.x / 100, y: TROPHY_POS.y + v.y / 100, size: TROPHY_POS.size * v.s }; }
function flagAt() { const v = layout ? layout.item('flag') : { x: 0, y: 0, s: 1 }; return { x: FLAG_POS.x + v.x / 100, y: FLAG_POS.y + v.y / 100, w: FLAG_POS.w * v.s }; }
const SAMPLE = ['DE', 'BR', 'JP', 'US', 'FR', 'IN', 'MX', 'IT', 'NG', 'PH'];
function sampleScene(scene) {
  const cs = SAMPLE.map(k => byIso2.get(k)).filter(Boolean);
  hud.editSamples(null); globe.hideTrophy(); hud.hideResults();
  if (scene === 'results' || (scene === 'all' && pvWantRes)) {
    if (scene === 'results') { hud.setDuel(); hud.setDouble(false); }
    const users = ['Mia', 'Leon', 'Sofia', 'Noah', 'Emma'].map((name, i) => ({ name, avatar: null, pts: 120 - i * 20 }));
    const c0 = cs[0];
    hud.showResults({ winner: { id: c0.id, name: c0.name, iso2: c0.iso2, capital: String(c0.capital || '').replace(/\s+/g, ' '), pts: 1250, players: 14, winsToday: 2 }, users,
      countries: cs.map((c, i) => ({ id: c.id, name: c.name, iso2: c.iso2, pts: 1250 - i * 110, players: 14 - i, top: users.slice(0, 5 - (i % 3)) })), podium: users.slice(0, 3) });
    hud.setNext(9);
    const t = trophyAt(); globe.showTrophy(c0.id, t.y, t.size, t.x);
    setTimeout(() => { if (editing && (layout.scene() === 'results' || (previewing && pvKeys.includes('flag')))) { const f = flagAt(); globe.showFlag(c0.id, f.x, f.y, f.w); } }, 400);
  }
  if (scene !== 'results') {      // 'play' and 'events' both show the playing screen behind the samples
    const list = cs.map((c, i) => ({ id: c.id, name: c.name, iso2: c.iso2, code: codeOf(c), pts: 1250 - i * 110, players: 14 - i }));
    hud.setRanking(list); hud.setTimer(599); hud.setDouble(true); hud.setDuel(list[0], list[1]);
  }
  hud.editSamples(scene);
}
/** test tab: only the chosen overlays are shown (all of them at once, wherever they would normally come up); the game stands still.
 *  clean = only the globe, no background effects, no satellites, no country names. The shown items can be moved (green frames) */
let pvKeys = [], previewing = false, lastHidden = {}, cleanMode = false, pvWantRes = false, pvSaved = null;
function previewItems(keys, clean) {
  let st = document.getElementById('pvStyle');
  if (!keys.length && !clean) {
    if (st) st.remove();
    if (previewing) { previewing = false; cleanMode = false; pvSaved = null; setEditing(false); layout.setHidden(lastHidden); applyLook(); }
    return;
  }
  if (!globe) return;
  if (!st) { st = document.createElement('style'); st.id = 'pvStyle'; document.head.appendChild(st); }
  previewing = true; $('hud').classList.remove('doomed'); layout.setHidden({});      // what the user switched off in the list does not matter here
  if (!editing) { editing = true; editAt = performance.now(); fx.clear(); hitFx.clear(); }
  if (clean && !cleanMode) { cleanMode = true; if (!pvSaved) pvSaved = { ex: { moon: !!opts.flags.moon, sats: !!opts.flags.sats, planes: opts.flags.planes !== false, sun: false } }; globe.setExtras({ night: false, moon: false, sats: false, planes: false, sun: false, comet: false, aurora: false, sparkle: false }); globe.setLabels(false); globe.setMeteors(false); globe.setClouds(0, false, 0.05, 0); queue.length = 0; focusId = null; globe.focus(null); globe.overview(0.8); fx.clear(); hitFx.clear(); }
  if (!clean && cleanMode) { cleanMode = false; pvSaved = null; applyLook(); }
  pvKeys = keys;
  pvWantRes = LAYOUT_ITEMS.some(([k, , , sc]) => sc === 'results' && keys.includes(k));
  sampleScene('all');
  if (!keys.includes('trophy')) globe.hideTrophy();
  if (keys.includes('timerNext')) hud.setNext(9);      // (the timer and the "next round" timer are one box: the next-round one wins when both are ticked)
  const rk = $('hud').querySelector('.rk'); if (rk) rk.style.display = '';
  const SEL = { banner: '.bn:not(.combo):not(.thanks):not(.double):not(.event)', whAlarm: '.wh-alarm' };
  st.textContent = LAYOUT_ITEMS.filter(([k, sel]) => sel && !keys.includes(k)).map(([k, sel]) => `#hud ${SEL[k] || sel} { display:none !important; }`).join('\n')
    + (keys.includes('monbar') ? '' : '\n#hud .monbar { display:none !important; }');
  layout.startLive();      // green frames: the shown items can be moved and resized; every change is saved
}
function muteWhenClean(o, names) { for (const n of names) { const f = o[n]; if (typeof f === 'function') o[n] = (...a) => (cleanMode ? undefined : f.apply(o, a)); } }
function setEditing(on, scene, only) {
  if (!globe) return;
  if (on) {
    $('hud').classList.remove('doomed');
    if (!editing) { editing = true; editAt = performance.now(); fx.clear(); hitFx.clear(); }
    sampleScene(scene); layout.start(scene, only);
  } else if (editing) {
    const d = performance.now() - editAt; editing = false;
    round.endsAt += d; round.resultsUntil += d; round.holdUntil += d; round.showAt += d;
    layout.stop(); hud.editSamples(null); globe.hideTrophy(); hud.hideResults(); monShow();
    if (round.state === 'results' && lastRes) {
      hud.showResults(lastRes);
      if (lastRes.winner) { const t = trophyAt(), f = flagAt(); globe.showTrophy(lastRes.winner.id, t.y, t.size, t.x); setTimeout(() => globe.showFlag(lastRes.winner.id, f.x, f.y, f.w), 400); }
    } else { hud.setRanking([]); drawRanking(); hud.setDouble(round.double); if (!opts.flags.duel) hud.setDuel(); }
  }
}

// ---- wheel of fortune: it picks the monster that destroys the globe ----
let wheel = null;
/** the black veil between the globe and the wheel: fades in / out softly (sec) */
function black(on, sec) { const el = document.getElementById('blackout'); if (!el) return; el.style.transitionDuration = (sec || 0.9) + 's'; el.style.opacity = on ? '1' : '0'; }
let wheelEntNo = -1;
const overlayWheelKinds = () => MONSTERS.filter(k => opts.flags[k] !== false && opts.flags['wh_' + k] !== false && WHEEL_ITEMS[k]);
/** why the buttons "Glücksrad" and "Monster" rest right now ('' = they work); the settings window and the overlay show this text */
const overlayWheelWhy = () => editing || warmMode || cleanMode ? 'Gerade wird die Anzeige bearbeitet oder die Grafik vorbereitet.'
  : standbyOn || likeWait || titleWait || coverKind === 'title' || round.state === 'ended' ? 'Erst muss eine Runde laufen: oben „Neue Runde“ drücken.'
    : isPaused() ? 'Das Spiel ist angehalten: erst weiterlaufen lassen.'
      : round.state !== 'play' ? 'Die Runde ist vorbei: In der nächsten Runde geht es wieder.'
        : round.doomed || !wheel || wheel.isBusy() ? 'Gerade läuft schon ein Monster oder das Glücksrad.'
          : !overlayWheelKinds().length ? 'Es ist kein Monster eingeschaltet: Such 400.' : '';
const overlayWheelReady = () => !overlayWheelWhy();
let wheelBackgroundNo = 0, lastWheelBackground = '', removedEffects = new Set();
function startWheel(only = null, pick = null, test = false, bf = null, wx = null, zoom = null, overlay = false) {
  if (!wheel || wheel.isBusy() || round.doomed) return;
  if (test && standbyOn && round.state === 'ended' && pick) { testShow(pick); return; }
  if (round.state !== 'play') return;
  if (overlay && !overlayWheelReady()) return;
  let kinds = benchmark.active ? ['golem','kraken'] : overlay ? overlayWheelKinds() : [...MONSTERS, 'hero', 'cat'].filter(k => (k === pick || (opts.flags[k] !== false && opts.flags['wh_' + k] !== false)) && WHEEL_ITEMS[k]);      // (wh_xxx: the switch of the DOOM tab: may the wheel choose it?)
  if (!overlay && kinds.length < 2) {      // fewer than two monsters switched on for the wheel: it would never start (and the MON counter would be used up for nothing), so the wheel takes all monsters (the settings window says so too)
    kinds = [...MONSTERS, 'hero', 'cat'].filter(k => WHEEL_ITEMS[k]);
  }
  // how the wheel appears: every switched-on extra is used; of the three entrances (falls, rolls, portal) one is picked. `only` = test of a single one
  if (!benchmark.active && !overlay && !only && opts.flags.wheelShow === false) {      // the wheel is switched off: the chosen monster (or a random one of the allowed ones) comes at once, without a wheel
    const kind = pick || kinds[Math.floor(Math.random() * kinds.length)]; hud.setMon(null);
    if (test) { testShow(kind); return; }
    const no0 = round.no; round.doomed = true; queue.length = 0; focusId = null; globe.focus(null); globe.overview(0.8);
    setTimeout(() => { if (round.state === 'play' && round.no === no0) doom(kind); else round.doomed = false; }, 900); return;
  }
  const on = k => only ? only === k : opts.flags['wfx_' + k] !== false;
  const ALLE = ['drop', 'roll', 'portal', 'pop'], on2 = k => only ? only === k : k === 'pop' ? opts.flags.wfx_pop === true : opts.flags['wfx_' + k] !== false;      // pop (jumps up) is only used when it is switched on
  let ents = ALLE.filter(on2); if (!ents.length && !only) ents = ['drop', 'roll', 'portal'];      // (all switched off: the normal ones come)
  const fx = { zoomIcon: zoom ? zoom === 'on' : true, dur: opts.x.wheelSpin, extras: wx ? [wx] : ['ring', 'stars', 'sparks', 'skulls', 'fireworks', 'nova', 'coins', 'pillars', 'rainbow'].filter(k => opts.flags['wx_' + k]), alarm: on('alarm'), spot: false, intro: true, entrance: benchmark.active ? 'pop' : ents.length ? ents[Math.floor(Math.random() * ents.length)] : 'pop' };
  if (on('avatars')) {
    const FACES = ['\u{1F600}', '\u{1F60E}', '\u{1F929}', '\u{1F973}', '\u{1F47B}', '\u{1F984}', '\u{1F431}', '\u{1F436}', '\u{1F98A}', '\u{1F43C}', '\u{1F438}', '\u{1F435}'];
    const face = (u, i) => u.real || u.avatar ? { name: u.name, avatar: u.avatar } : { name: u.name, avatar: null, emoji: FACES[i % FACES.length] };      // only demo viewers and tests get invented faces
    let list = [...mon.who.values()].slice(0, 14).map(face);
    if (!list.length && only === 'avatars') list = ['Mia', 'Leon', 'Sofia', 'Noah', 'Emma', 'Luca', 'Nora', 'Finn'].map((name, i) => face({ name, avatar: null, real: false }, i));
    fx.avatars = list.length ? list : null;
  }
  round.showAt = performance.now() + 1e9;      // no other show while the wheel is there
  round.doomed = true; holdDoom(9000); round.wheelDoom = !only && !test; focusId = null; globe.focus(null); globe.overview(0.8); queue.length = 0; hud.setMon(null);
  const no = round.no, win = pick && kinds.includes(pick) ? kinds.indexOf(pick) : Math.floor(Math.random() * kinds.length);
  { let list = bf ? (removedEffects.has('bf_'+bf) ? [] : [bf]) : [...BF_LIST.map(x => x[0]).filter(k => !removedEffects.has('bf_'+k) && opts.flags['bf_' + k] === true), ...(opts.flags.bf_pkg !== false ? ['pkg'] : [])];
    if (!bf && list.length > 1) {
      if (opts.x.wheelBackgroundMode === 'sequence') { list = [list[wheelBackgroundNo++ % list.length]]; }
      else { let choices = list.length > 1 ? list.filter(x => x !== lastWheelBackground) : list; const selected = choices[Math.floor(Math.random() * choices.length)]; lastWheelBackground = selected; list = [selected]; }
    }
    blackfx.start(list, { names: [...mon.who.values()].map(u => u.name).filter(Boolean).slice(0, 16), spin: +opts.x.wheelSpin || 5, removed: [...removedEffects] }); }      // the effects on the black screen (settings: DOOM tab)
  black(true, 1.2);      // the picture fades to black for the wheel (for every wheel, so nobody can guess the monster); the icon of the winner fades it back in
  if (kinds[win] === 'maw') setTimeout(() => { if (round.no === no && round.doomed) globe.clearStage(true); }, 1900);      // the winner is the maw: while the screen is black, planes, satellites and the moon disappear
  const cue = name => { if (name === 'alarm') { sfx('charge'); globe.shake(0.02, 1.8); } else if (name === 'impact') { sfx('boom'); globe.shake(0.05, 0.6); } else if (name === 'portal') sfx('suck'); else if (name === 'fanfare') sfx('cheer'); else if (name === 'intro') { black(false, 1.4); blackfx.end(1.4); sfx('roar', 0.8); globe.shake(0.03, 0.8); } };
  setTimeout(() => {
    if (round.no !== no) { round.doomed = false; globe.clearStage(false); black(false, 0.3); blackfx.off(); return; }
    sfx('whoosh'); if (!benchmark.active) { moderator.event('wheel'); mascot.moment('wheel'); }
    wheel.spin(kinds, win, { onTick: sp => { blackfx.tick(sp); if (opts.x.wheelSound !== false) sfx('tick', sp); }, onStop: () => { blackfx.stop(); if (opts.x.wheelSound !== false) sfx('lead'); if (!benchmark.active) moderator.event('pick_' + kinds[win]); mascot.moment('pick_' + kinds[win]); }, onCue: cue, onGone: kind => { sfx('whoosh'); black(false, 0.3); blackfx.off(); if (round.no !== no || round.state !== 'play') { globe.clearStage(false); return; } round.doomed = false; if (only || test) { globe.clearStage(false); round.wheelDoom = false; monShow(); round.showAt = performance.now() + 15000; if (test) showWhenFree(kind, no); return; } doom(kind); } }, fx);   // the cat and every test only show the animation; nothing is destroyed
  }, fx.alarm ? 100 : 900);
}
/** shows exactly this monster (or the cat) as soon as the stage is free */
function showWhenFree(kind, no) {
  let n = 0; const t = setInterval(() => {
    if (round.no !== no || round.state !== 'play' || ++n > 40) { clearInterval(t); return; }
    if (round.doomed || globe.monsterActive()) return;
    clearInterval(t); round.showAt = performance.now() + 15000; runShow(kind);
  }, 150);
}
// ---- players who take part round after round get a flame with the number of rounds ----
function streakOf(uid) {
  try { const s = JSON.parse(localStorage.getItem('streaks') || '{}')[uid]; return s && s.last >= roundSeq - 1 ? s.n : 0; } catch { return 0; }
}
let roundSeq = 0;
try { roundSeq = parseInt(localStorage.getItem('roundSeq') || '0', 10) || 0; } catch { roundSeq = 0; }
function touchStreak(uid) {
  try {
    const all = JSON.parse(localStorage.getItem('streaks') || '{}'), s = all[uid];
    if (!s) all[uid] = { n: 1, last: roundSeq }; else if (s.last === roundSeq) return; else if (s.last === roundSeq - 1) { s.n++; s.last = roundSeq; } else all[uid] = { n: 1, last: roundSeq };
    const keys = Object.keys(all); if (keys.length > 4000) for (const k of keys) if (all[k].last < roundSeq - 40) delete all[k];
    localStorage.setItem('streaks', JSON.stringify(all));
  } catch { /* storage not available */ }
}
// ---- things that happen during a round, apart from the points ----
const PLACES = {
  ufo: [[-100, 40], [-60, -33], [10, 50], [25, -28], [78, 22], [135, -25], [-47, -15], [30, 50], [105, 35], [-3, 40], [20, 5], [45, 60]],
  launch: [[-80.6, 28.5], [63.3, 45.9], [-52.8, 5.2], [131, 30.4], [100.3, 40.9], [80.2, 13.7], [-120.6, 34.7]]
};
// Entertainment for the wide view: whenever the whole globe is in the picture and nobody is typing, one of the
// events switched on in the settings plays, then the next one. [name, how long it takes in ms]
const SHOWS = { mypic: 9000, ufo: 4200, astronaut: 11500, station: 8200, hero: 7600, santa: 7000, cat: 4800, invaders: 8500, cows: 6500, kraken: 7600, golem: 6200, worm: 6400, maw: 6600, frost: 6600, meteor: 8800, city: 9000 };
const MONSTERS = ['kraken', 'golem', 'worm', 'maw', 'frost', 'meteor', 'station'];
const THREATS = [...MONSTERS, 'hero', 'cat'];      // they come when the whole globe is in view, but not in the first 15 seconds of a round
let showBag = [];
let specT = 0;
const SPECIAL = new Set(['santa', 'ufo', 'cows', 'astronaut', 'invaders']);
/** a special event (sleigh, mothership, astronaut, aliens): the overlays fade out softly, the game goes on when the picture has really left the screen */
function specialBegin(kind) {
  if (!SPECIAL.has(kind) || !hud) return;
  const ms = kind === 'santa' ? Math.round((window.innerWidth + 450) / 235 * 1000) + 300 : (SHOWS[kind] || 6000);      // (the sleigh flies 235 px per second: gone after that time)
  hud.setSpecial(true); clearTimeout(specT);
  specT = setTimeout(() => { hud.setSpecial(false); if (kind === 'santa') stopSfx('santasnd', 0.3); if (kind === 'ufo' || kind === 'cows') { stopSfx('ufofly', 0.3); stopSfx('cowsnd', 0.3); } }, ms);
  showHoldUntil = performance.now() + ms + 400;      // (a plain min() with the start value 0 never held anything: the camera zoomed to a country while the astronaut was still flying)
}
/** wait mode: the camera flies to a country, a card shows the capital, the flag and the number of people, then back to the whole globe (no points, nothing scores) */
let cityBag = [], capPics = new Set();      // capPics: the countries (ISO2) that have a picture of their capital in assets/capitals (list.json); it is loaded only for its card and given back with it
function cityShow(iso) {
  if (!globe || !hud || !standbyOn || round.state !== 'ended') return false;
  const want = iso && byIso2.get(String(iso).toUpperCase());      // (test button: this country now)
  if (want) cityBag.push(want);
  else if (!cityBag.length) { cityBag = [...byIso2.values()].filter(c => c.capital && c.iso2 && !c.fun); for (let i = cityBag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [cityBag[i], cityBag[j]] = [cityBag[j], cityBag[i]]; } }
  const c = cityBag.pop(); if (!c) return false;
  const no = round.no, gone = () => round.no !== no || !standbyOn || round.state !== 'ended';
  if (!benchmark.active) moderator.event('city', { country: c.name });
  (async () => {
    focusId = c.id; globe.focus(c.id); globe.flyTo(c.id, opts.cam, 1.2); sfx('whoosh');
    const t0 = performance.now(); while (globe.isFlying() && !gone() && performance.now() - t0 < 6000) await sleep(60);
    if (gone()) return;
    const pop = c.pop >= 1e6 ? (c.pop / 1e6).toFixed(c.pop >= 1e7 ? 0 : 1) + ' million people' : c.pop ? Math.round(c.pop / 1000) + ' thousand people' : '';
    hud.banner({ kind: 'event', icon: c, small: 'CAPITAL OF ' + String(c.name).toUpperCase() + (pop ? '  \u00b7  ' + pop.toUpperCase() : ''), text: String(c.capital).replace(/\s+/g, ' '), ms: 5200, pic: capPics.has(c.iso2.toUpperCase()) ? 'assets/capitals/' + c.iso2.toLowerCase() + '.webp' : '' });
    const t1 = performance.now(); while (performance.now() - t1 < 5600 && !gone()) await sleep(100);
    if (!gone() && focusId === c.id) { focusId = null; globe.focus(null); globe.overview(0.8); }
  })().catch(e => console.error(e));
  return true;
}
function runShow(kind) { if (kind === 'city') return cityShow(); const ok = runShow0(kind); if (ok && kind !== 'mypic') { if (!benchmark.active) moderator.event(MONSTERS.includes(kind) || kind === 'hero' || kind === 'cat' ? 'come_' + kind : 'show_' + kind); picSoundsFor(KIND_PICS[kind]); specialBegin(kind); if (kind === 'santa' || focusId == null) mascot.event(kind, kind === 'santa' ? Math.round((window.innerWidth + 450) / 235 * 1000) : kind === 'ufo' ? 5600 : SHOWS[kind]); } return ok; }
function runShow0(kind) {
  if (kind === 'mypic' && !hitFx.hasCustom()) return false;
  if (kind === 'hero') { globe.hero(false); heroSounds(7); warnSfx(); }
  else if (MONSTERS.includes(kind)) { if (!globe.monster(kind, 'charge', n => { if (n === 'roar' && WARN_KINDS.includes(kind)) { warnSfx(); return; } if (kind === 'station' && n === 'whoosh') { warnSfx(); return; } sfx(n, n === 'roar' ? 0.8 + Math.random() * 0.4 : 1); })) return false; }
  else if (kind === 'ufo') {
    for (let i = 0; i < 12; i++) { const p = PLACES[kind][Math.floor(Math.random() * PLACES[kind].length)]; if (hitFx.ambient(kind, p[0], p[1])) return true; }
    return false;      // none of the places is on the visible side right now
  }
  else {
    hitFx.sky(kind, kind === 'mypic' ? { onPick: f => picSoundsFor(['custom:' + f]) } : undefined); if (kind === 'cat') warnSfx();
    if (kind === 'santa') { const no = round.no; setTimeout(() => { if (round.no === no && (round.state === 'play' || standbyOn)) sfx('santasnd'); }, Math.max(0, (+opts.x.santaAt || 0) * 1000)); }      // sleigh bells, hooves and "Ho ho ho" (one sound file for the whole flight)
    if (kind === 'cows') { sfx('ufofly'); const no = round.no; setTimeout(() => { if (round.no === no && (round.state === 'play' || standbyOn)) sfx('cowsnd'); }, Math.max(0, (Number.isFinite(Number(opts.x.cowsAt)) ? Number(opts.x.cowsAt) : 2) * 1000)); }      // the ship flies in (synthesized), the drop of the cows (the file) starts when the first cow falls
    if (kind === 'cat') setTimeout(() => { if (round.state === 'play' || standbyOn) { globe.spin(3.2); globe.shake(0.02, 0.5); sfx('gong'); } }, 1500);
  }
  return true;
}
/** test button: calls the camera back to the whole globe (also while a demo keeps sending countries), holds the queue back and shows the appearance */
let showHoldUntil = 0;
function testShow(kind, onFail) {
  const now = performance.now(); showHoldUntil = now + (SHOWS[kind] || 9000) + 5000; round.showAt = showHoldUntil + 3000;
  focusId = null; globe.focus(null); if (globe.isFlying() || globe.camHeight() < 5.8) globe.overview(0.8);
  const no = round.no, startedInStandby = standbyOn;
  const t0 = now, go = () => {
    if (round.no !== no || round.doomed || (startedInStandby ? !standbyOn || round.state !== 'ended' : round.state !== 'play')) { if (onFail) onFail(); return; }
    if ((!playingNow && !globe.isFlying() && globe.camHeight() > 5.8) || performance.now() - t0 > 12000) { if (!runShow(kind)) { round.showAt = performance.now() + 400; if (onFail) onFail(); } } else setTimeout(go, 150);
  };
  setTimeout(go, 400);
}

// ---- waiting mode: the globe waits for the first country name or for the start button. Meanwhile one of the events (Santa, UFO, astronaut, aliens, monsters ...) shows up, every 30 seconds another one. No country is shown, nothing scores.
// The monsters follow the same switches as the wheel (events tab + "wh_" switch), the other events the switches of their picture effects.
const waitEv = { next: 0, last: '', bag: [] };
function waitKinds() { const f = opts.flags; return Object.keys(SHOWS).filter(k => (k === 'city' ? opts.x.waitCity !== false : f[k]) && (!THREATS.includes(k) || f['wh_' + k] !== false) && !(k === 'mypic' && !(hitFx && hitFx.hasCustom()))); }
function waitEventTick() {
  if (!standbyOn || !globe || !hud || !hitFx || isPaused() || editing || warmMode || likeWait || titleWait || coverKind || round.state !== 'ended' || opts.x.waitEvents === false) return;
  const now = performance.now(); if (now < waitEv.next) return;
  if (globe.monsterActive() || globe.isFlying()) { waitEv.next = now + 1500; return; }
  const all = waitKinds(); if (!all.length) { waitEv.next = now + 10000; return; }
  const pool = all.filter(k => k !== waitEv.last).length ? all.filter(k => k !== waitEv.last) : all;      // never the same event twice in a row
  if (!waitEv.bag.some(k => pool.includes(k))) { waitEv.bag = [...pool]; for (let i = waitEv.bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [waitEv.bag[i], waitEv.bag[j]] = [waitEv.bag[j], waitEv.bag[i]]; } }
  const at = waitEv.bag.findIndex(k => pool.includes(k)), kind = waitEv.bag.splice(at, 1)[0];
  waitEv.last = kind; waitEv.next = now + 30000;      // (30 seconds from start to start; the longest event lasts less than 12 seconds)
  focusId = null; globe.focus(null); if (globe.isFlying() || globe.camHeight() < 5.8) globe.overview(0.8);
  whenOverview(() => { if (!standbyOn || round.state !== 'ended') return; if (!runShow(kind)) waitEv.next = performance.now() + 2000; }, 4000);
}
setInterval(() => { try { waitEventTick(); } catch (e) { console.error(e); } }, 500);
// ---- title picture (game start, now and then) and closing picture (the very last round) ----
let roundsRun = 0, coverKind = '';
const startedAt = Date.now();
// the pictures chosen in the settings (several can be active: they take turns); 'std' = the standard picture
const coverSel = { title: ['std'], ending: ['std'] }, coverNo = { title: 0, ending: 0 }; let coverNoInit = false, coverCd = null;
async function coverImage(kind, peek) {
  try {
    const list = coverSel[kind] && coverSel[kind].length ? coverSel[kind] : ['std'];
    let it = list[0];
    if (list.length > 1 && opts.x.coverOrder !== 'first') { it = opts.x.coverOrder === 'random' ? list[Math.floor(Math.random() * list.length)] : list[coverNo[kind] % list.length]; if (!peek) { coverNo[kind]++; api.ctl({ type: 'coverNo', kind, n: coverNo[kind] % 1000 }); } }
    if (it !== 'std') return it;
    return window.api && window.api.extraGet ? await window.api.extraGet(kind) : null;
  } catch (e) { return null; }
}
function coverTexts() { if (!hud) return; if (coverKind === 'title') hud.setCoverTexts(opts.x.titleHead, opts.x.titleSub); else if (coverKind === 'ending') hud.setCoverTexts(opts.x.endHead, opts.x.endSub); }
/** font, size, colour and place of the two texts of a cover (settings: Test tab, block "Titelbild und Abschlussbild") */
const COVER_DEF = { title: { head: { x: 50, y: 12, size: 11.5, color: '#ffffff', bold: true }, sub: { x: 50, y: 90, size: 5.8, color: '#ffe14a', bold: true } }, end: { head: { x: 50, y: 12, size: 10, color: '#ffffff', bold: true }, sub: { x: 50, y: 90, size: 5.8, color: '#ffe14a', bold: true } } };
function coverStyle(kind) {
  const p = kind === 'title' ? 'title' : 'end', x = opts.x, num = (v, d) => (v === undefined || v === '' || isNaN(+v) ? d : +v), out = {};
  for (const part of ['head', 'sub']) {
    const d = COVER_DEF[p][part], k = p + (part === 'head' ? 'Head' : 'Sub');
    out[part] = { x: num(x[k + 'X'], d.x), y: num(x[k + 'Y'], d.y), size: num(x[k + 'Size'], d.size), color: x[k + 'Color'] || d.color, bold: x[k + 'Bold'] === undefined ? d.bold : !!x[k + 'Bold'], italic: !!x[k + 'Italic'], font: x[p + 'Font'] || 'Segoe UI' };
  }
  return out;
}
function applyCoverStyle(kind) { if (hud && kind) hud.styleCover(coverStyle(kind)); }
let coverTimer = null;
async function showCover(kind, sec, instant) {
  if (kind === 'ending' && likeWait) { likeWait = false; setPaused(false); }      // the likes counter belongs to the start picture only
  if (kind !== 'title' || !likeWait) hud.coverLikes(null);
  coverKind = kind;
  hud.showCover(null, kind === 'title' ? opts.x.titleHead : opts.x.endHead, kind === 'title' ? opts.x.titleSub : opts.x.endSub, instant); applyCoverStyle(kind);      // (at once, with the dark background: the globe is never seen before it; the picture follows)
  coverImage(kind).then(img => { if (coverKind === kind) hud.setCoverImage(img); });
  clearTimeout(coverTimer);
  clearInterval(coverCd);
  if (kind === 'ending' && sec > 0 && round.state === 'ended') {      // the real end of the game: the time that is left is shown in the settings window; when it is over the game is paused (the picture stays), so there is time to close the program
    const endAt = Date.now() + sec * 1000;
    const tick = () => {
      const left = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
      if (coverKind !== 'ending') { clearInterval(coverCd); api.ctl({ type: 'endCd', left: 0 }); return; }
      if (left <= 0) { clearInterval(coverCd); setPaused(true); api.ctl({ type: 'frozen', on: true }); api.ctl({ type: 'endCd', left: 0, paused: true }); return; }
      api.ctl({ type: 'endCd', left });
    };
    tick(); coverCd = setInterval(tick, 1000);
  } else if (sec > 0) { const k = kind; coverTimer = setTimeout(() => { if (coverKind === k && !coverEdit) { hud.hideCover(); coverKind = ''; } }, sec * 1000); }
}
/** edit mode: the cover stays on the screen and its two texts can be dragged with the mouse; every move is reported to the settings window (it saves the place) */
let coverEdit = false;
function setCoverEdit(on, kind) {
  coverEdit = !!on;
  if (on) { showCover(kind, 0).then(() => hud.coverDrag(true, (part, x, y) => api.ctl({ type: 'coverPos', kind, part, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 }))); }
  else { hud.coverDrag(false); hud.hideCover(); coverKind = ''; }
}
/** the last round is over: the game ends for good (by number of rounds or by time of day) */
function shouldEnd() {
  const x = opts.x;
  if (!x.endOn) return false;      // the switch: the game never ends by itself while it is off
  if (x.endBy === 'rounds') return roundsRun >= Math.max(1, +x.endRounds || 1);
  const mins = x.endMinutes === 'custom' ? Math.max(0.1, +x.endCustom || 5) : Math.max(1, +x.endMinutes || 60);
  return (performance.now() - gameT0) / 60000 >= mins;      // (the running round is played to its end first: the check happens after the result screen)
}
function endGame() {
  histEnd(); round.state = 'ended'; hud.hideResults(true); globe.setLeader(null); globe.hideTrophy(true); hud.setRanking([]); hud.setTimer(0); hud.hideTimerBox(true); hud.setHint('type');
  hud.gameOver((x, y, col) => hitFx.pop(x, y, col, 9), opts.overOut); if (opts.x.gameOverSound !== false) sfx('gameover'); sfx('lead');      // GAME OVER once more, then the closing picture
  const no = round.no;
  setTimeout(() => { if (round.state === 'ended' && round.no === no) showCover('ending', Math.max(0, +opts.x.endSec || 0)); }, 3400);      // endSec 0 = the closing picture stays for good
}
// ---- optimisation run (button in the settings header): the game stops, everything that would otherwise be prepared during the live game is prepared now ----
let warmMode = false, warmToken = 0;
let skipTitleOnce = false, xoSeen = false;
/** auto = at the start of the game: only the title picture is on the screen (nothing of the run is visible for the viewers) */
/** the run must never leave the game standing still: whatever goes wrong, the screen is freed and a new round starts (the error is reported in the settings protocol) */
async function runWarmup(auto) {
  try { await runWarmupInner(auto); }
  catch (e) {
    console.error(e); api.ctl({ type: 'giftWarn', text: 'Die Vorbereitung ist fehlgeschlagen: ' + (e && e.message || e) });
    if (warmMode) { warmMode = false; hud.warmPanel(null); hitFx.clear(); fx.clear(); if (auto) { hud.hideCover(); coverKind = ''; } globe.restore(); globe.overview(0.3); skipTitleOnce = !!auto; startRound(); api.ctl({ type: 'warmDone', ms: 0, auto: !!auto, error: true }); }
  }
}
async function runWarmupInner(auto) {
  const tok = ++warmToken, t0 = performance.now(), alive = () => tok === warmToken && warmMode, over = () => performance.now() - t0 > 180000;      // (the limit: 3 minutes)
  const wait = ms => new Promise(r => setTimeout(r, ms));
  warmMode = true; fx.clear(); hitFx.clear(); queue.length = 0; focusId = null; globe.focus(null); globe.overview(0.2);
  if (auto) await showCover('title', 0); else { hud.hideCover(); coverKind = ''; }
  const STEPS = ['Prepare shaders', 'Load flags', 'Camera flights', 'Images and icons', 'Hit effects', 'Monster previews', 'Wheel preview'];
  // the live display: always in the settings window (only the user sees it); in the game picture only for a run the user started by hand (never for the viewers at the automatic start)
  const lap = []; let lapStep = -1, lapT = t0, lastSay = -1, lastSayT = 0;      // how long each step took (shown in the settings: where did the time go?)
  const say = (step, detail, p) => { if (!alive()) return; if (step !== lapStep) { const now = performance.now(); if (lapStep >= 0) lap.push(STEPS[lapStep] + ' ' + ((now - lapT) / 1000).toFixed(1) + ' s'); lapStep = step; lapT = now; }
    // (not for every one of the 250 flags: each message makes the settings window redraw its list, that alone cost seconds)
    const nowT = performance.now(); if (step === lastSay && p < 99 && nowT - lastSayT < 160) return; lastSay = step; lastSayT = nowT; api.ctl({ type: 'warmProg', steps: STEPS, cur: step, detail, pct: p, ms: Math.round(performance.now() - t0), auto: !!auto }); if (!auto) hud.warmPanel(STEPS, step, detail, p, false); };
  const ovw = async () => { for (let k = 0; k < 150 && alive() && (globe.isFlying() || globe.camHeight() < 5.8); k++) await wait(40); };
  say(0, 'Compiling monster and explosion shaders', 2); await wait(300);
  if (alive()) globe.warmShaders(); await wait(150);
  say(1, 'Loading country flags', 6);
  // the flags load while the camera tour runs (both took about 8 seconds, one after the other)
  let flagsDone = false; const flagsP = alive() ? globe.preloadFlagsNow((i, n) => { if (i === n) flagsDone = true; }) : Promise.resolve();
  // the 12 countries that won most rounds in the last 7 days (the stream's own favourites), filled up with well-known ones
  let names = []; try { names = (await window.api.warmCountries()) || []; } catch (e) { names = []; }
  const tour = [], all = [...byIso2.values()]; for (const n of names) { const c = all.find(x => x.name === n); if (c && !tour.includes(c)) tour.push(c); }
  for (const k of ['US', 'BR', 'DE', 'JP', 'AU', 'IN', 'EG', 'IS', 'MN', 'ZA', 'FR', 'NZ']) { const c = byIso2.get(k); if (c && tour.length < 12 && !tour.includes(c)) tour.push(c); }
  for (let i = 0; i < tour.length && alive() && !over(); i++) {      // a quick tour of close-ups: country, name, ground and light are used once
    say(2, 'Flying to ' + tour[i].name + ' (' + (i + 1) + ' of ' + tour.length + ')', 8 + 50 * i / tour.length);
    focusId = tour[i].id; globe.focus(tour[i].id); globe.flyTo(tour[i].id, 'country', 0.45); await wait(120);
    for (let k = 0; k < 120 && alive() && globe.isFlying(); k++) await wait(40);
    if (alive()) { globe.setPulseMode('pulse'); globe.pulse(tour[i].id, 0.02, 0.08); await wait(160); }
  }
  focusId = null; globe.focus(null); globe.overview(0.3);
  if (!flagsDone && alive()) { say(2, 'Finishing flag loading', 58); await flagsP; }
  say(3, 'Loading images, wheel icons and covers', 58);
  if (alive()) { hitFx.reloadExtras(); await loadWheelIcons(); await coverImage('title', true); await coverImage('ending', true); }
  say(4, 'Preparing hit effects', 62);
  if (alive() && tour[0]) { for (const k of HIT_EFFECTS) { if (!alive()) break; try { hitFx.play(k, tour[0].id); } catch (e) { /* next */ } await wait(60); } }
  hitFx.clear();
  // every monster destroys the globe once, in fast motion (the pictures behind it are used once, so nothing has to be prepared later)
  const monLap = [];
  for (const k of [...MONSTERS, 'hero']) {
    if (!alive() || over()) break;
    const monT = performance.now();
    say(5, 'Monster preview: ' + k, 66 + 26 * ([...MONSTERS, 'hero'].indexOf(k)) / (MONSTERS.length + 1));
    await ovw(); if (!alive()) break;
    const tOvw = performance.now() - monT;
    let started = true; globe.setMawLead(opts.x.mawLead ?? 0.4); if (k === 'hero') globe.hero(true); else started = globe.monster(k, 'fire', () => {});
    if (started === false) continue;
    const tm = performance.now(); let tSim = 0;
    let after = -1;      // (when the globe has burst, a few more steps follow, then the run goes on: the globe is put together again by rebuild)
    for (let n = 0; n < 500 && alive() && performance.now() - tm < 7000; n++) { for (let j = 0; j < 12; j++) globe.update(0.05, j === 11); await wait(16); if (n > 3 && !globe.monsterActive() && !globe.exploding()) break; if (globe.exploding()) { if (after < 0) after = 0; if (++after > 6) break; } }
    tSim = performance.now() - tm;
    if (globe.rebuild()) for (let n = 0; n < 200 && alive() && globe.exploding(); n++) { for (let j = 0; j < 8; j++) globe.update(0.05, j === 7); await wait(16); }
    globe.restore(); globe.overview(0.01); hitFx.clear(); monLap.push(k + ' ' + ((performance.now() - monT) / 1000).toFixed(1) + ' s (camera ' + (tOvw / 1000).toFixed(1) + ', scene ' + (tSim / 1000).toFixed(1) + ')');
  }
  // the wheel once, quick (its pictures are drawn once)
  if (alive() && !over() && wheel) {
    say(6, 'Spinning the wheel', 94);
    const kinds = [...MONSTERS, 'hero', 'cat'].filter(k => WHEEL_ITEMS[k]);
    try { wheel.spin(kinds, 0, { onTick() {}, onStop() {}, onGone() {}, onCue() {} }, { dur: 2, entrance: 'pop', alarm: false, extras: [], avatars: null, intro: true }); } catch (e) { /* only a rehearsal */ }
    for (let k = 0; k < 400 && alive() && wheel.isBusy() && !over() && k < 85; k++) await wait(40);      // (once the winner is announced, everything has been drawn: the rest of the roll-out is not needed)
    wheel.clear();
  }
  globe.overview(0.3);
  const ok = alive(), secs = ((performance.now() - t0) / 1000).toFixed(1);
  hitFx.clear(); fx.clear();
  if (ok) { say(STEPS.length, 'Completed in ' + secs + ' seconds', 100); if (!auto) await wait(1400); }
  hud.warmPanel(null); warmMode = false;
  if (auto) { hud.hideCover(); coverKind = ''; }
  if (ok && auto && !(window.api && window.api.testMode)) { skipTitleOnce = true; standby(); api.ctl({ type: 'warmDone', ms: Math.round(performance.now() - t0), auto: !!auto, secs: +secs, laps: lap, mons: monLap, cut: over() }); }      // (auto start is off: after the optimisation run the game waits for the first country name)
  else if (ok) { skipTitleOnce = auto; startRound(); api.ctl({ type: 'warmDone', ms: Math.round(performance.now() - t0), auto: !!auto, secs: +secs, laps: lap, mons: monLap, cut: over() }); }
}
/** the user's own pictures for the wheel icons (DOOM tab) */
async function loadWheelIcons() {
  if (!window.api || !window.api.extraGet) return;
  const map = {};
  for (const k of [...MONSTERS, 'hero', 'cat']) {
    try { const u = await window.api.extraGet('w_' + k); if (!u) continue; const im = new Image(); im.src = u; await im.decode(); const c = document.createElement('canvas'), H = 512; c.height = H; c.width = Math.max(64, Math.round(H * im.naturalWidth / Math.max(1, im.naturalHeight))); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); map[k] = c; } catch (e) { /* no picture: the drawn icon stays */ }
  }
  setWheelIcons(map);
  try { const icons = {}; for (const k of [...MONSTERS, 'hero', 'cat']) { icons[k] = drawnIconURL(k); await new Promise(r => setTimeout(r, 0)); } api.ctl({ type: 'wheelIcons', icons }); } catch (e) { /* the preview is only a help */ }
  try { if (api.wheelTemplates) { const big = {}; for (const k of [...MONSTERS, 'hero', 'cat']) big[k] = drawnIconURL(k, 512); api.wheelTemplates(big); } } catch (e) { /* only a template for the folder */ }      // the drawn originals as pictures in the folder rad-symbole/_vorlagen, to look at and to use as a template
}
function nextShow(now) {
  const f = opts.flags;
  const ok = k => f[k] !== false && !!f[k] && (!THREATS.includes(k) || performance.now() - round.startedAt > 15000);      // the monsters and the battle station: not in the first 15 seconds
  if (!showBag.some(ok)) { showBag = Object.keys(SHOWS).filter(k => f[k]); for (let i = showBag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [showBag[i], showBag[j]] = [showBag[j], showBag[i]]; } }
  const at = showBag.findIndex(ok);
  if (at < 0) { round.showAt = now + 4000; return; }
  const kind = showBag.splice(at, 1)[0];
  const started = runShow(kind); round.showAt = started ? now + SHOWS[kind] + rndBetween(1800, 3800) : now + 400;
  if (started && (kind === 'hero' || MONSTERS.includes(kind))) monShowUntil = performance.now() + (SHOWS[kind] || 8000) + 500;
}
/** whooshes of the hero, quicker and quicker */
function heroSounds(n) { const no = round.no; let t = 0; for (let i = 0; i < n; i++) { t += Math.max(260, 900 - i * 130); setTimeout(() => { if (round.no === no && round.state !== 'results') sfx('whoosh', 1 + i * 0.12); }, t); } }
/** Nobody has typed a single country in the whole round: at the end the globe is destroyed.
 *  kind: 'station' or 'eye' (a beam) or 'hero' (he makes the globe spin until it flies apart). */
/** calls cb as soon as the camera has finished flying back and looks at the whole globe (a monster or the hero started during the flight would be lost) */
function whenOverview(cb, cap = 5000) {
  const t0 = performance.now(), tick = () => { if ((!globe.isFlying() && globe.camHeight() > 5.8) || performance.now() - t0 > cap) cb(); else setTimeout(tick, 80); };
  setTimeout(tick, 200);
}
function doom(kind = 'station', onFail) {
  round.doomed = true; holdDoom(9000); queue.length = 0; focusId = null; globe.focus(null); globe.overview(0.8);
  const no = round.no, still = () => round.no === no && (round.state === 'play' || round.state === 'over');
  const afterBoom = () => {      // the globe bursts: GAME OVER stands there for about two seconds, after doomSec seconds the globe puts itself together again and the result screen follows
    if (round.no !== no || round.state !== 'play') return;
    round.state = 'over'; flushQueue(); hud.setHint('stop'); hud.setTimer(0); hud.setDouble(false); hud.setMon(null); clearTimeout(monHintT); hud.monHint(null); roseQ = 0;
    hud.gameOver((x, y, col) => hitFx.pop(x, y, col, 9), opts.overOut); if (opts.x.gameOverSound !== false) sfx('gameover'); sfx('lead'); if (!benchmark.active) moderator.event('burst');
    if (scores.size === 0) { setTimeout(() => { if (round.no === no && round.state === 'over') startRound(); }, 5000); return; }      // nobody scored: no ranking and no podium, the next game starts 5 seconds after the burst (the pieces fly together again in startRound)
    setTimeout(() => { if (round.no === no && round.state === 'over') hud.rankBig(true, rankTopPlayers()); }, 1200);      // the list of top countries steps forward, big like the result table
    setTimeout(() => {
      if (round.no !== no || round.state !== 'over') return;
      if (globe.rebuild()) { sfx('rebuild'); mascot.cheer(); if (!benchmark.active) moderator.event('rebuild'); }
      setTimeout(() => { if (round.no === no && round.state === 'over') endRound(); }, 2900 + 3000);      // (stands big for at least 3 s before the result table comes)
    }, opts.doomSec * 1000);
  };
  const pops = () => { for (let i = 0; i < 7; i++) setTimeout(() => hitFx.pop(0.5 + rndBetween(-0.22, 0.22), 0.5 + rndBetween(-0.13, 0.13), ['#ffffff', '#ffb347', '#ff5a1a', '#ffe066'][i % 4], 22), i * 70); };
  whenOverview(() => {
  if (round.no !== no || round.state !== 'play') { if (onFail) onFail(); return; }
  if (!benchmark.active && (MONSTERS.includes(kind) || kind === 'cat' || kind === 'hero')) moderator.event('doom_' + kind);      // (the dramatic sentence for this destroyer)
  if (MONSTERS.includes(kind)) {      // each monster destroys the globe in its own way and calls for its sounds itself
    globe.setMawLead(opts.x.mawLead ?? 0.4); globe.setStationDelay(opts.x.stationDelay ?? 0);
    const ok = globe.monster(kind, 'fire', n => { if (!still()) return; if (n === 'roar' && WARN_KINDS.includes(kind)) { warnSfx(); return; } if (kind === 'station' && ['lead', 'charge', 'laser', 'whoosh'].includes(n)) return; if (kind === 'station' && ['crack', 'boom'].includes(n) && opts.x.stationOld === false) { if (n === 'boom') { pops(); afterBoom(); } return; } if (n === 'bang') { sfx('boom'); return; } sfx(n);      // (the battle station has its own complete sound: the single sounds stay quiet)
 if (n === 'boom') { pops(); afterBoom(); } });
    if (!ok) { round.doomed = false; round.wheelDoom = false; monShow(); if (onFail) onFail(); }      // (could not start: the game goes on instead of standing still)
    return;
  }
  if (kind === 'cat') {      // the lucky cat: the paw burns into the globe, the globe shakes and bursts
    // The cat is drawn on the canvas of the picture effects, which is hidden (with the whole HUD) during a destruction: it is shown for the cat, and the 3-second "nothing is going on" check waits for it.
    warnSfx(); round.catBusy = true; const hc = $('hud').querySelector(':scope > canvas'); if (hc) hc.style.setProperty('visibility', 'visible', 'important');
    const catDone = () => { round.catBusy = false; if (hc) hc.style.removeProperty('visibility'); }; setTimeout(catDone, 16000);
    picSoundsFor(KIND_PICS.cat);
    hitFx.sky('cat', { destroy: true, onHead: () => { if (still()) sfx('catsnd'); }, onHit: () => { if (!still()) return; globe.shake(0.05, 1.8); sfx('gong'); }, onBoom: () => { setTimeout(catDone, 900); if (!still()) return; globe.blast(); sfx('boom'); pops(); afterBoom(); } });
    return;
  }
  const hero = kind === 'hero', rate = kind === 'eye' ? 0.7 : 1, at = hero ? 5000 : 3250;
  if (hero) { globe.hero(true); heroSounds(11); warnSfx(); picSoundsFor(KIND_PICS.hero); }      // (started only in the wide view: see whenOverview)
  else {
    globe.station('fire', kind); sfx('whoosh');
    setTimeout(() => { if (still()) sfx('charge', 2.4 * rate); }, 1350);                  // the weapon charges
    setTimeout(() => { if (still()) sfx('laser', rate); }, 2600);                         // the beam
  }
  setTimeout(() => {                                                                        // the globe bursts
    if (!still()) return;
    sfx('boom'); afterBoom();
    for (let i = 0; i < 7; i++) setTimeout(() => hitFx.pop(0.5 + rndBetween(-0.22, 0.22), 0.5 + rndBetween(-0.13, 0.13), ['#ffffff', '#ffb347', '#ff5a1a', '#ffe066'][i % 4], 22), i * 70);
  }, at);
  });
}
function playExtras(now, left) {
  const f = opts.flags;
  // the last 30 seconds count double (short test rounds: the last 15 seconds)
  const span = round.durationSec >= 60 ? 30 : round.durationSec >= 30 ? 15 : 0;
  if (f.lastMinute && span && left <= span && left > 1 && !round.double) {
    round.double = true; hud.setDouble(true); sfx('lead');
    hud.banner({ kind: 'double', text: 'FINAL ' + span + ' SECONDS!', big: 'DOUBLE POINTS', ms: 4500 });
  }
  // in every round another destroyer has its turn (of those switched on)
  const dk = ['hero', ...MONSTERS].filter(k => f[k]), dkind = dk[round.no % (dk.length || 1)], dat = dkind === 'hero' ? 6.9 : dkind === 'station' ? 7.6 : dkind === 'maw' ? 8.2 : dkind === 'worm' ? 7.6 : MONSTERS.includes(dkind) ? 6.8 : 5.2;
  if (dkind && !round.doomed && round.msgs === 0 && left <= dat && left > dat - 1.2 && round.durationSec >= 20) { doom(dkind); return; }
  // the whole globe is in view and nobody is typing: show something
  if (!round.doomed && !focusId && !busy && !queue.length && now > round.showAt && now > round.holdUntil - 2500 && left > 12 && !globe.isFlying()) nextShow(now);
}
function startBenchmark(small, testSeconds) {
  if (benchmark.active || benchmark.finishing || perf.on || bot.live || !globe || editing || warmMode) {
    api.ctl({type:'benchStatus', active:false, error:'Test nicht gestartet. Bitte LIVE-Verbindung, laufende Messung oder Bearbeitungsmodus zuerst beenden.'});
    return;
  }
  histEnd();
  benchmark.previousGate = gateArmed;
  benchmark.active = true; benchmark.small = !!small; benchmark.testFast = !!window.api.testMode && Number(testSeconds) > 0;
  benchmark.deadline = Date.now() + (benchmark.testFast ? Math.min(180, Math.max(10, Number(testSeconds))) * 1000 : 180000);
  benchmark.nextBot = Date.now() + 6000; benchmark.botIndex = 0; benchmark.roundNo = 0; benchmark.wheelDone = false; benchmark.resultAt = 0;
  gateArmed = false; likeWait = false; titleWait = false; setPaused(false); skipTitleOnce = true;
  if (coverKind) { hud.hideCover(); coverKind = ''; }
  updateSceneBands(); perfStart(); startRound(true);
  api.ctl({type:'benchStatus', active:true, remaining:Math.ceil((benchmark.deadline - Date.now()) / 1000)});
  benchmark.timer = setInterval(benchmarkTick, 250);
}
function benchmarkTick() {
  if (!benchmark.active) return;
  const now = Date.now(), remaining = Math.max(0, Math.ceil((benchmark.deadline - now) / 1000));
  if (remaining <= 0 || bot.live) { finishBenchmark(!!bot.live); return; }
  if (round.no !== benchmark.roundNo && round.state === 'play') {
    benchmark.roundNo = round.no; benchmark.wheelDone = false; benchmark.wheelAt = now + (benchmark.testFast ? 6000 : 30000); benchmark.nextBot = now + 5500;
    round.endsAt = performance.now() + 180000; round.durationSec = 180; round.showAt = performance.now() + 1e9;
  }
  if (round.state === 'play' && !round.doomed && !benchmark.wheelDone && now >= benchmark.wheelAt) {
    benchmark.wheelDone = true; startWheel(null, 'golem', false, 'pkg', 'ring', 'on');
  }
  if (round.state === 'play' && !round.doomed && now >= benchmark.nextBot && performance.now() >= round.holdUntil) {
    const countries = ['Germany','Japan','Brazil','France','India','Canada','Australia','Italy','Mexico','Spain'];
    const i = benchmark.botIndex++; bot.send(countries[i % countries.length], i % BOT_NAMES.length); benchmark.nextBot = now + 1000;
  }
  if (benchmark.lastRemaining !== remaining) { benchmark.lastRemaining = remaining; api.ctl({type:'benchStatus', active:true, remaining}); }
}
function finishBenchmark(interrupted) {
  clearInterval(benchmark.timer); benchmark.timer = null;
  benchmark.active = false; benchmark.finishing = true; gateArmed = benchmark.previousGate;
  if (perf.on) { api.ctl({type:'perfReport', text:perfText(performance.now()), fresh:!!perf.fresh, final:true}); perf.on = false; perf.fresh = false; }
  round.no++; wheel.clear(); blackfx.off(); black(false, 0.1); globe.clearStage(false); globe.restore(); flushQueue(); fx.clear(); hitFx.clear();
  round.doomed = false; round.state = 'ended'; updateSceneBands();
  hud.gameOver((x,y,col) => hitFx.pop(x,y,col,9), opts.overOut); if (opts.x.gameOverSound !== false) sfx('gameover');
  api.ctl({type:'benchStatus', active:false, finished:true, error:interrupted ? 'Vergleichstest wegen LIVE-Verbindung beendet; Bericht wurde gespeichert.' : ''});
  setTimeout(() => { benchmark.finishing = false; standby(); }, 3000);
}

api.onCtl(m => {
  if (cleanMode && ['show', 'doom', 'monAdd', 'monReset', 'wheel', 'wheelTest', 'testShow', 'gift'].includes(m.type)) return;      // the clean globe view: no actions from outside
  if (m.type === 'benchStart') startBenchmark(m.small, m.testSeconds);
  else if (m.type === 'command') handleMessage(m);
  else if (m.type === 'voiceMark') { if (opts.x.botsOn && m.kind === 'trigger') sfx('tick'); }      // (test of the speech output: the bot has just written)
  else if (m.type === 'voice') {
    if ((!opts.x.botsOn || opts.x.botVoice === false) && m.kind in botVoiceQueues) return;
    { const why = voiceStale(m); if (why) { voiceDropped(m, why); return; } }
    if (m.countryToken === voiceAwait) voiceAwait = null;
    if (m.kind === 'botCountry') { const gap = botCountryGap(opts.x); if (botVoiceEnd.botCountry && performance.now() - botVoiceEnd.botCountry < gap) return; botVoiceQueues.botCountry.length = 0; botVoiceQueues.botCountry.push(m); }
    else if (m.kind in botVoiceQueues) { botVoiceQueues[m.kind].push(m); }
    else if (m.kind === 'country') { for (let i = voiceQ.length - 1; i >= 0; i--) if (voiceQ[i].kind === 'country') voiceQ.splice(i, 1); m.at = performance.now(); voiceQ.unshift(m); if (crowded()) { stopPcm('bot'); stopPcm('greet'); } }
    else { voiceQ.push(m); if (voiceQ.length > 6) voiceQ.shift(); }
    pumpVoice();
  }
  else if (m.type === 'music') setMusic(m.data, m.loop !== false, () => api.ctl({ type: 'musicEnded' }));
  else if (m.type === 'musicToggle') api.ctl({ type: 'musicState', on: toggleMusic() });
  else if (m.type === 'vol') setVolumes(m.music, m.sfx);
  else if (m.type === 'cloudOff') { if (globe) { globe.setCloudOff(Array.isArray(m.list) ? m.list : []); if (window.__wr) window.__wr.cloudOffApplied = Array.isArray(m.list) ? m.list.length : 0; } }      // (before the game is ready the message is ignored: the settings window sends it again when the game says it is ready)
  else if (m.type === 'opts') {
    if (m.height) opts.height = m.height;
    if (m.cam) opts.cam = m.cam;
    if (m.roundSec) opts.roundSec = Math.max(10, Math.min(7200, m.roundSec));
    if (m.resultsSec) opts.resultsSec = Math.max(5, Math.min(300, m.resultsSec));
    if (m.hitFx) opts.hitFx = m.hitFx;
    if (m.cloudAmt != null) opts.cloudAmt = +m.cloudAmt;
    if (m.shapeN != null) opts.shapeN = +m.shapeN;
    if (m.labels != null) opts.labels = !!m.labels;
    if (m.meteors != null) opts.meteors = !!m.meteors;
    if (m.rankIcon) opts.rankIcon = m.rankIcon;
    if (m.flags) { Object.assign(opts.flags, m.flags); for (const k of THREATS) if (('wh_' + k) in m.flags) opts.flags[k] = m.flags['wh_' + k] !== false; }      // the switches of the monster block are the only rule: they decide for the wheel and for the random visits
    if (m.extraScale && globe && hitFx) { globe.setCloudScales && globe.setCloudScales(m.extraScale); hitFx.setScales(m.extraScale); globe.setHeroScale && globe.setHeroScale(m.extraScale.hero || 1); }
    if (m.coinPts != null) opts.coinPts = Math.max(0.1, Math.min(1000, +m.coinPts || 1));
    if (m.avatarPct != null && fx) fx.setScale(Math.max(0.3, Math.min(2, (+m.avatarPct || 100) / 100)));
    if (m.doomSec != null) opts.doomSec = Math.max(1, Math.min(60, +m.doomSec || 3));
    if (m.mon) { opts.mon.need = Math.max(1, Math.min(100000, Math.round(+m.mon.need) || 100)); opts.mon.gap = Math.max(0, Math.min(3600, +m.mon.gap || 0)); monShow(); }
    if (m.goOut) opts.goOut = m.goOut;
    if (m.overOut) opts.overOut = m.overOut;
    applyLook();
    if (m.headerFx && m.headerFx !== opts.headerFx) { opts.headerFx = m.headerFx; applyHeaderFx(false); }
    if (globe) { refreshRest(); if (focusId) globe.flyTo(focusId, opts.cam); }
  }
  else if (m.type === 'removedEffects') { removedEffects = new Set(Array.isArray(m.ids) ? m.ids.filter(x => typeof x === 'string') : []); }
  else if (m.type === 'soundLevels') setSoundLevels(m.levels);
  else if (m.type === 'sound') setCustomSound(m.name, m.data);
  else if (m.type === 'sfxTest') sfx(m.name, 1);
  else if (m.type === 'picSound') setExtraSound(m.key, m.data);
  else if (m.type === 'picSoundMap') picSnd = m.map || {};
  else if (m.type === 'pause') { if ((likeWait || titleWait) && !m.on) return; if (m.on) { ++countryVoiceToken; countryVoiceShown = false; countryVoiceId = null; botVoiceQueues.botCountry.length = 0; for (let i=voiceQ.length-1;i>=0;i--) if (voiceQ[i].kind === 'country') voiceQ.splice(i,1); stopPcm('country'); stopPcm('botCountry'); } setPaused(m.on); if (!m.on) pumpVoice(); if (layout && !editing) { if (m.on) layout.startLive(); else layout.stop(); } }      // the music plays on; while paused every visible text can be moved
  else if (!globe) return;
  else if (m.type === 'layout') layout.set(m.layout || {});
  else if (m.type === 'layoutHidden') { lastHidden = m.hidden || {}; if (!previewing) layout.setHidden(lastHidden); }
  else if (m.type === 'reloadExtras') { if (hitFx && globe) { hitFx.reloadExtras(); loadWheelIcons(); globe.reloadSat && globe.reloadSat(); } }
  else if (m.type === 'liveEdit') { if (!editing) { if (m.on === false || (m.on == null && layout.isLive())) layout.stop(); else layout.startLive(); } }
  else if (m.type === 'perf') { if (m.on && !perf.on) perfStart(); else if (!m.on && perf.on) { api.ctl({ type: 'perfReport', text: perfText(performance.now()), fresh: !!perf.fresh, final: true }); perf.fresh = false; perf.on = false; } }
  else if (m.type === 'cover') { if (m.kind === 'hide') { setCoverEdit(false); } else showCover(m.kind, m.kind === 'title' ? Math.max(1, +opts.x.titleSec || 6) : Math.max(0, +opts.x.endSec || 0)); }
  else if (m.type === 'coverEdit') setCoverEdit(m.on, m.kind);
  else if (m.type === 'warm') { if (m.on) runWarmup(); else if (warmMode) { warmToken++; warmMode = false; hud.warmPanel(null); hitFx.clear(); startRound(); api.ctl({ type: 'warmDone', ms: 0, cancelled: true }); } }
  else if (m.type === 'sceneBandImage') { if (m.side === 'top' || m.side === 'bottom') { sceneBandImages[m.side] = typeof m.url === 'string' && /^data:image\/(png|jpeg|webp);base64,/i.test(m.url) ? m.url : null; updateSceneBands(); } }
  else if (m.type === 'customInfoImage') { customInfoImage = typeof m.url === 'string' && /^data:image\/(png|jpeg|webp);base64,/i.test(m.url) ? m.url : null; updateCustomInfo(); }
  else if (m.type === 'xopts') { Object.assign(opts.x, m.o || {}); moderator.applyLevel(); boomFxSync();
    if (!opts.x.botsOn) {
      for (const q of Object.values(botVoiceQueues)) q.length = 0;
      for (let i = queue.length - 1; i >= 0; i--) if (queue[i].isBot) queue.splice(i, 1);
      bot.wave = null;
      stopPcm('bot');
      stopPcm('botCountry');
    }
    updateSceneBands(); updateCustomInfo(); if (hud && hud.setDisplayText) hud.setDisplayText(opts.x); pumpVoice();
    if (globe) globe.setGolemSquash(opts.x.golemSquash);
    if (globe && globe.setRenderScale(opts.x.renderScale) && isPaused()) globe.update(0); try { setKeepAlive(opts.x.keepAlive === true); } catch (e) { /* optional */ } if (!xoSeen) { xoSeen = true; if (opts.x.autoWarm && !warmMode && round.state === 'play') runWarmup(true); else if (gateArmed && opts.x.titleLikes === true && !(window.api && window.api.testMode)) restartGame(); }
    if (titleWait) { titleHoldSec = Math.max(1, +opts.x.titleSec || 6); if (opts.x.titleOn === false) { titleWait = false; setPaused(false); hud.hideCover(); coverKind = ''; round.holdUntil = performance.now() + HOLD_MS; hud.howTo(); } }      // (the title picture is switched off in the settings: the first start did not know that yet)
    if (hud) { const key = ['rkStyle', 'rkX', 'rkY', 'rkZ', 'rkPersp', 'rkScale', 'rkSpin', 'rkSpinAxis', 'rkBgOn', 'rkBg1', 'rkBg2', 'rkBgA', 'rkFrameOn', 'rkFrameColor', 'rkFrameW', 'rkFrameGlow'].map(k => opts.x[k]).join('|'); if (key !== rkKey) { rkKey = key; hud.setRankStyle(opts.x); } }      // (the new version of the Top Countries list)
    { const r = document.documentElement.style, x = opts.x, n = (v, d) => (v === '' || v == null || !Number.isFinite(+v) ? d : +v); r.setProperty('--abw', n(x.avRingW, 0.9) + 'vw'); r.setProperty('--ac', x.avRingColor || '#ff8a00'); r.setProperty('--ag', String(n(x.avRingGlow, 100) / 100)); }      // (ring round the profile picture)
    if (globe) { const bk = [opts.x.bdW, opts.x.bdColor, opts.x.bdGlow, opts.x.landSat].join('|'); if (bk !== bdKey) { bdKey = bk; globe.setBorder({ w: opts.x.bdW, color: opts.x.bdColor, glow: opts.x.bdGlow }); globe.setSaturation(opts.x.landSat); } }      // (borders of the countries)
    if (hud && coverKind) { coverTexts(); applyCoverStyle(coverKind); } }      // (the settings arrive a moment after the first start: when the wait for likes is on, the game starts again from the beginning, now with the title picture and the counter)

  else if (m.type === 'coverSel') { for (const k of ['title', 'ending']) if (Array.isArray(m[k])) { coverSel[k] = m[k].filter(x => typeof x === 'string'); if (!coverNoInit && m.no) coverNo[k] = +m.no[k] || 0; } coverNoInit = true; if (coverKind && !warmMode) coverImage(coverKind, true).then(img => { if (img && coverKind) hud.setCoverImage(img); }); }      // (the choice arrives a moment after the start: a picture that is already shown is changed to the chosen one)
  else if (m.type === 'monPct') monAdd(Math.max(1, Math.round(opts.mon.need * (+m.pct || 25) / 100)));      // MON button of the phone: fills the MON bar by a part
  else if (m.type === 'previewItems') previewItems(Array.isArray(m.keys) ? m.keys : [], !!m.clean);
  else if (m.type === 'layoutEdit') setEditing(m.on, m.scene === 'results' || m.scene === 'events' ? m.scene : 'play', m.only);
  else if (editing) return;      // no new round etc. while the texts are being moved
  else if (m.type === 'newRound') { if (titleWait && !likeWait) { startWish = true; endLikeWait(); } else if (titleFade) startWish = true; else startRound(standbyOn ? true : undefined); }
  else if (m.type === 'overlayFps') { overlayFpsOn = !!m.on; }
  else if (m.type === 'overlayWheel') startWheel(null, null, false, null, null, null, true);
  else if (m.type === 'wheel') startWheel(m.fx && m.fx !== 'all' ? m.fx : null, m.pick || null, !!m.test, m.bf || null, m.wx || null, m.zoom || null);
  else if (m.type === 'monAdd') { if (m.full) monAdd(opts.mon.need); else monAdd(+m.n || 1); }
  else if (m.type === 'monReset') { mon.n = 0; mon.seen.clear(); monShow(); monSync(); }
  else if (m.type === 'monGift') monGiftAdd(m.n, m.user, m.uid, m.avatar);
  else if (m.type === 'kontoReq') kontoPush();
  else if (m.type === 'kontoClear') { acct.clear(); kontoSaveSoon(); kontoPush(); }
  else if (m.type === 'kontoTest') { const kinds = [1, 5, 30, 100, 299]; for (let i = 0; i < 12; i++) { const bi = Math.floor(Math.random() * BOT_NAMES.length); kontoAdd('bot-' + bi, BOT_NAMES[bi], kinds[Math.floor(Math.random() * kinds.length)] * kNum('kontoCoin', 1), 'test-button', 'bot'); } }
  else if (m.type === 'kontoGive') { kontoAdd(m.uid || null, m.user || 'Du', +m.pts || 0, 'give', 'test'); }
  else if (m.type === 'botNames') { const l = Array.isArray(m.names) ? m.names : []; for (let i = 0; i < BOT_NAMES.length && i < l.length; i++) if (l[i]) BOT_NAMES[i] = String(l[i]); }      // (the bot names changed in the settings)
  else if (m.type === 'monSyncReq') monSync();
  else if (m.type === 'doom') { if (round.state === 'play' && !round.doomed) { const no = round.no; round.doomed = true; holdDoom(9000); queue.length = 0; focusId = null; globe.focus(null); globe.overview(0.8); setTimeout(() => { if (round.state === 'play' && round.no === no) doom(m.kind); }, 900); } }      // test button in the settings window
  else if (m.type === 'showExtra') {
    if (round.state === 'play' && !round.doomed) {
      focusId = null; globe.focus(null); globe.overview(0.5); round.showAt = performance.now() + 12000;
      const k = { astronaut: 'astronaut', cat_head: 'cat', cat_paw: 'cat', alien: 'invaders', invader: 'invaders', ufo: 'ufo', ufo_drop: 'cows', cow: 'cows', santa: 'santa' }[m.name];
      if (m.name === 'title' || m.name === 'ending') { showCover(m.name, m.name === 'title' ? Math.max(1, +opts.x.titleSec || 6) : Math.max(0, +opts.x.endSec || 0) || 8); return; }
      if (m.name === 'satellite') return;
      if (m.name === 'hero') { setTimeout(() => globe.hero(false), 600); return; }
      setTimeout(() => { if (k) runShow(k); else hitFx.mypic(m.name); }, 600);
    }
  }
  else if (m.type === 'likes') { if (likeWait) { likesGot += Math.max(0, +m.add || 0); paintLikes(); if (likesGot >= Math.max(1, +opts.x.titleLikesNeed || 100)) endLikeWait(); } }
  else if (m.type === 'likesSkip') endLikeWait();
  else if (m.type === 'live') bot.live = !!m.on;
  else if (m.type === 'botReset') bot.reset();
  else if (m.type === 'restartGame') restartGame();
  else if (m.type === 'member') moderator.event('welcome', { name: m.name });      // someone entered the LIVE room
  else if (m.type === 'modTest') moderator.test();
  else if (m.type === 'nvChanged') moderator.forget();
  else if (m.type === 'mascot') mascot.set(m.o);
  else if (m.type === 'mascotPlay') { const f = mascot.preview; if (f) f(m.name); }      // (preview of one animation: only the figure player has it)
  else if (m.type === 'mascotPlace') mascot.placeCmd(m.op, m.key);
  else if (m.type === 'show') { if (m.kind === 'city') { if (standbyOn && round.state === 'ended') { focusId = null; cityShow(m.iso); } } else if (round.state === 'play' && !round.doomed) testShow(m.kind); }      // test button in the settings window
  else if (m.type === 'endRound') endRound();
});
setInterval(() => {
  const now = performance.now();
  api.ctl({
    type: 'status', wheelReady: overlayWheelReady(), wheelWhy: overlayWheelWhy(), paused: isPaused(), level: currentLevel(), audio: audioState(), queue: queue.length, ready: !!globe, round: round.state === 'over' ? 'play' : round.state,
    left: round.state === 'play' ? (round.endsAt - now) / 1000 : round.state === 'results' ? (round.resultsUntil - now) / 1000 : 0,
    players: users.size, countries: scores.size, ms: frameMs, parts: hitFx ? hitFx.count() : 0
  });
}, 120);
let frameMs = 0, lastFrames = 0, lastMsSum = 0;
setInterval(() => { const f = stats.frames - lastFrames; if (f > 0) frameMs = (stats.ms - lastMsSum) / f; lastFrames = stats.frames; lastMsSum = stats.ms; }, 1000);

start().catch(e => { $('loading').textContent = 'Error: ' + e.message; console.error(e); });
