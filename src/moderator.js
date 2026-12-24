// AI moderator (game window): picks short English lines for what happens in the game and speaks them with Inworld TTS
// (main process: inworld.js, the key stays there). Settings in opts.x: modOn (on/off), modVoice, modVol (0..100).
// Rules: at most one line every 3 seconds; a small queue that keeps only the most important things
// (gifts > new viewers > game events > inactivity); of each kind only the newest waits. When anything fails: silence.
import { playMp3, setModLevel, stopMod, modSpeaking } from './audio.js';
import { realNow, realTimeout, isPaused } from './clock.js';      // (NOT performance.now(): that is the game clock and stands still while the game is paused: the 3-second pause between sentences would never end)      // (its sound runs through its own channel there; the mascot reads the loudness from it: modAnalyser())

import { effective, split, german, countIn, voiceFor } from '../modlines.js';      // (the sentences: one list for the game and for the recording block)
const PRI = { gift: 4, bigGift: 4, rose: 4, welcome: 3, score: 2, lead: 2, start: 2, end: 2, almost: 2, idle: 1, test: 5 };
const priOf = k => PRI[k] ?? (/^(doom_|burst|pick_|winner)/.test(k) ? 4 : /^(come_|wheel)/.test(k) ? 3 : /^(show_|city|rebuild)/.test(k) ? 2 : 1);      // (the dramatic things first, then arrivals, then the rest)
const KEEP_MS = { gift: 20000, bigGift: 20000, rose: 20000, welcome: 15000, idle: 4000, test: 60000 };      // older than this: not worth saying any more (default 6 s)
const keepOf = k => KEEP_MS[k] ?? (/^(doom_|burst)/.test(k) ? 8000 : /^winner/.test(k) ? 14000 : 6000);
const GAP_MS = 3000;

export function createModerator({ api, getX, onSpeak, onStep, isVoiceBusy, countryDe }) {
  const isDe = () => getX().modLang === 'de';      // German: the English sentence is chosen, its German translation is spoken
  const tr = t => (isDe() ? german(t, getX().modDe) || t : t);
  const land = n => (isDe() && countryDe && countryDe(n)) || clean(n, 80);      // (the full name, like the recording of the country)
  const q = []; let busy = false, lastStart = 0, lastActivity = realNow(), idleGap = 45000;
  const stats = { played: 0 };      // (for the tests: how many lines were really played)
  let waitNote = null; const welcomed = new Set(); const recent = {};      // recent: the last line of each kind (never the same twice in a row)
  const on = () => getX().modOn === true;
  const muted = () => getX().modMute === true;      // quiet: nothing is said, nothing is recorded, nothing piles up
  const step = t => { try { if (onStep) onStep(t); } catch (e) { /* only a display */ } };      // (diagnosis: the settings window shows the last steps)
  const withTimeout = (p, ms, what) => Promise.race([p, new Promise((_, rej) => realTimeout(() => rej(new Error(what + ': Zeitgrenze von ' + Math.round(ms / 1000) + ' s überschritten')), ms))]);
  const short = t => '„' + String(t).slice(0, 38) + (String(t).length > 38 ? '…' : '') + '“';
  const vol = () => (muted() ? 0 : Math.max(0, Math.min(100, Number(getX().modVol ?? 80))) / 100);      // (muted in the middle of a sentence: silent at once)
  function pick(kind) { let l = effective(getX().modLines)[kind]; if (l && isDe()) l = l.filter(t => german(t, getX().modDe)); if (!l || !l.length) return null; let i = Math.floor(Math.random() * l.length); if (l.length > 1 && i === recent[kind]) i = (i + 1) % l.length; recent[kind] = i; return l[i]; }
  function fill(t, d) { return t.replace('{name}', clean(d.name) || (isDe() ? 'Freund' : 'friend')).replace('{country}', land(d.country) || (isDe() ? 'dieses Land' : 'that country')).replace('{capital}', cap(d.capital)); }
  const cap = c => { const n = clean(c); return n ? (isDe() ? (german(n + '.', getX().modDe) || n + '.').slice(0, -1) : n) : (isDe() ? 'die Hauptstadt' : 'its capital'); };
  function clean(s, max = 24) { return String(s || '').replace(/[^\p{L}\p{N} ._'-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, max); }      // (emoji and odd signs out: they would be read aloud strangely)
  function push(kind, text, parts) {
    const now = realNow();
    for (let i = q.length - 1; i >= 0; i--) if (q[i].kind === kind && kind !== 'test') q.splice(i, 1);      // of each kind only the newest waits
    q.push({ kind, text, parts, pri: priOf(kind), at: now });
    q.sort((a, b) => b.pri - a.pri || a.at - b.at);
    while (q.length > 4) q.pop();      // too much at once: the least important goes
    pump();
  }
  function pump() {
    if (busy || !q.length) return;
    const now = realNow();
    for (let i = q.length - 1; i >= 0; i--) if (now - q[i].at > keepOf(q[i].kind)) q.splice(i, 1);
    if (!q.length) return;
    const wait = lastStart + GAP_MS - now; if (wait > 0) { realTimeout(pump, wait + 20); return; }
    if (isPaused() && q[0] && q[0].kind !== 'test') { realTimeout(pump, 400); return; }      // paused: he keeps quiet (the test button still speaks)
    if (isVoiceBusy && isVoiceBusy()) { if (q[0] !== waitNote) { waitNote = q[0]; step('wartet: eine Länder- oder Bot-Ansage spricht gerade'); } realTimeout(pump, 300); return; }      // one voice at a time: a country or bot announcement is playing
    const it = q.shift(); if (muted()) { q.length = 0; step('Der Moderator ist stumm geschaltet: nichts gesagt'); return; }
    if (it.kind !== 'test' && !on()) { q.length = 0; return; }
    busy = true; lastStart = now; curKind = it.kind;
    const dog = realTimeout(() => { if (busy) { busy = false; step('Abbruch: ' + short(it.text) + ' hing mehr als 40 s, der Moderator macht weiter'); pump(); } }, 40000);      // (watchdog: a stuck step never blocks the queue)
    (async () => {
      try {
        step('Satz ' + short(it.text) + ': lade Aufnahme');
        const voice = voiceFor(getX()); let r = null;
        if (getX().modSaved !== false && it.parts && api.modSayParts) { try { r = await withTimeout(api.modSayParts(it.parts, voice), 15000, 'Aufnahme laden'); } catch (e) { r = null; step('Aufnahme: ' + (e && e.message || e)); } }      // saved pieces first (free); missing ones: the whole sentence live as before
        if (!(r && r.ok && r.audio)) { if (r && r.error) step('Aufnahmen unvollständig (' + r.error + '): der ganze Satz wird live gesprochen'); r = await withTimeout(api.modSay(it.text, voice), 25000, 'Live-Satz'); }
        if (r && r.ok && r.audio) { if (onSpeak) onSpeak(it.text, '', it.kind); step('Satz ' + short(it.text) + ': wird abgespielt'); const played = await playMp3(r.audio, vol()); stats.played += played ? 1 : 0; step('Satz ' + short(it.text) + (played ? ': fertig' : ': Wiedergabe fehlgeschlagen')); }
        else { if (onSpeak) onSpeak('', r && r.error); step('Satz ' + short(it.text) + ': stumm geblieben (' + ((r && r.error) || 'kein Ton') + ')'); }
      } catch (e) { step('Satz ' + short(it.text) + ': Fehler – ' + (e && e.message || e)); }
      finally { clearTimeout(dog); busy = false; lastStart = Math.max(lastStart, realNow() - GAP_MS + 600); pump(); }      // (a short breath after each line)
    })();
  }
  /** kind: welcome, score, lead, start, end, almost, gift (d.coins, d.rose), idle; d: { name, country } */
  function event(kind, d = {}) {
    if (kind !== 'idle') lastActivity = realNow();
    if (!on() || muted()) return;
    if (kind === 'welcome') { const k = clean(d.name).toLowerCase(); if (!k || welcomed.has(k)) return; welcomed.add(k); if (welcomed.size > 2000) welcomed.clear(); }
    if (kind === 'winner' && clean(d.capital)) kind = 'winner_cap';      // (a country without a capital: the sentence without it)
    if (kind === 'gift') kind = d.rose ? 'rose' : (Number(d.coins) || 0) >= 100 ? 'bigGift' : 'gift';
    { const en = pick(kind); if (!en) return; const tpl = tr(en); push(kind, fill(tpl, d), split(tpl).map(p => p.t ? { t: p.t, live: false } : p.name ? { t: (clean(d.name) || (isDe() ? 'Freund' : 'friend')) + '!', live: true } : p.capital ? { t: cap(d.capital) + '.', live: true } : { t: (land(d.country) || (isDe() ? 'dieses Land' : 'that country')) + '.', live: true })); }
  }
  /** a short shout that does not wait for the 3-second gap (countdown number, "Let's go!"): only the saved recording, nothing is made live (it would come too late); it never cuts a sentence that is speaking */
  const qCache = new Map(); let qSeq = 0;      // the short shouts are loaded once (the silence at the end is cut off by the main process) and kept: no delay when the number appears
  async function quickAudio(text) {
    const voice = voiceFor(getX()), key = voice + '|' + (getX().modLang || 'en') + '|' + text; if (qCache.has(key)) return qCache.get(key);
    const r = api.modSayParts ? await withTimeout(api.modSayParts([{ t: text, live: false, trim: true }], voice), 4000, 'Aufnahme laden') : null;
    if (r && r.ok && r.audio) { qCache.set(key, r.audio); return r.audio; } return null;
  }
  async function quick(text) {
    if (!on() || muted() || isPaused()) return;
    if (busy ? curKind !== 'count' : modSpeaking()) return;      // a normal sentence that is speaking is never cut; the previous number is (a new number always wins)
    const my = ++qSeq; busy = true; curKind = 'count';
    try {
      const audio = await quickAudio(text); if (my !== qSeq) return;
      if (audio) { if (onSpeak) onSpeak(text, '', 'count'); step('Ansage ' + short(text) + ': wird abgespielt'); await playMp3(audio, vol()); }
      else step('Ansage ' + short(text) + ': nicht aufgenommen, ausgelassen');
    } catch (e) { step('Ansage ' + short(text) + ': Fehler – ' + (e && e.message || e)); }
    finally { if (my === qSeq) { busy = false; curKind = ''; lastStart = Math.max(lastStart, realNow() - GAP_MS + 500); pump(); } }
  }
  function warm() { if (!on() || muted()) return; for (const t of Object.values(countIn(getX().modLang, getX().modDe))) quickAudio(t).catch(() => {}); }
  /** the last seconds before a new round: the number is spoken; waiting sentences are dropped so that nothing talks in between */
  function count(n) { const t = countIn(getX().modLang, getX().modDe)[n]; if (!t || !on() || muted()) return; q.length = 0; quick(t); }
  function letsGo() { quick(countIn(getX().modLang, getX().modDe).go); }
  /** test button: three example lines (also when the switch is off) */
  function test() { for (const en of effective('').test) { const t = tr(en); push('test', t, [{ t, live: false }]); } }
  // inactivity: after 30..60 seconds without anything happening, one line that invites the viewers
  let curKind = '';
  setInterval(() => { if (isPaused() && modSpeaking() && curKind !== 'test') stopMod(); }, 200);      // the game is paused: a sentence that is just being spoken stops at once
  setInterval(() => {
    if (!on() || muted() || busy || q.length) return;
    if (realNow() - lastActivity > idleGap) { lastActivity = realNow(); idleGap = 30000 + Math.random() * 30000; event('idle'); }
  }, 1000);
  return { forget: () => qCache.clear(), event, test, count, letsGo, warm, applyLevel: () => setModLevel(vol()), activity: () => { lastActivity = realNow(); }, busy: () => busy, pending: () => q.length > 0, queue: () => q.map(x => x.kind), stats };
}
