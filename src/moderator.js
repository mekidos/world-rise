// AI moderator (game window): picks short English lines for what happens in the game and speaks them with Inworld TTS
// (main process: inworld.js, the key stays there). Settings in opts.x: modOn (on/off), modVoice, modVol (0..100).
// Rules: at most one line every 3 seconds; a small queue that keeps only the most important things
// (gifts > new viewers > game events > inactivity); of each kind only the newest waits. When anything fails: silence.
import { playMp3 } from './audio.js';      // (its sound runs through its own channel there; the mascot reads the loudness from it: modAnalyser())

const LINES = {
  welcome: ["Welcome {name}! Glad you're here!", 'Hey {name}, ready for a round of World Rise?', "Good to see you, {name}! Let's play!",
    '{name} just joined! Welcome to the game!', "Hey there {name}! Pick a country and let's go!", 'Welcome in, {name}! Which country is yours?',
    'Hi {name}! Type a country and help it rise!'],
  score: ['{name} scores points for {country}! Nice one!', '{name} pushes {country} up! Great move!', 'Points for {country}, thanks to {name}!'],
  lead: ['{country} takes the lead! Exciting!', '{country} is in first place now!', 'New leader: {country}! Who can catch them?'],
  start: ['A new round begins! Type a country in the chat!', "New round! Pick your country and let's go!"],
  end: ["Round over! Let's see who won!", "Time's up! Let's see the winner!"],
  almost: ['{country} is about to win! Keep typing!', 'Only seconds left! {country} is almost there!'],
  gift: ['Thanks for the gift, {name}! Appreciate it!', 'Thank you, {name}! That helps a lot!'],
  bigGift: ["Wow, {name}! That's so generous! Thank you!", 'Huge thanks, {name}! That was amazing!'],
  rose: ["Nice roses, {name}! You're awesome!", 'Roses from {name}! Thank you!'],
  idle: ['Type a country in the chat to score points!', 'Which country will win today? Let me know!', "Don't be shy! Type a country name and join the game!",
    'The globe is waiting! Pick your favorite country!', "Come on, let's get this game started! Type a country!"],
  test: ["Hi, I'm your AI moderator for World Rise!", 'Germany takes the lead! Exciting!', 'Thanks for the gift, tester! Appreciate it!'],
};
const PRI = { gift: 4, bigGift: 4, rose: 4, welcome: 3, score: 2, lead: 2, start: 2, end: 2, almost: 2, idle: 1, test: 5 };
const KEEP_MS = { gift: 20000, bigGift: 20000, rose: 20000, welcome: 15000, idle: 4000, test: 60000 };      // older than this: not worth saying any more (default 6 s)
const GAP_MS = 3000;

export function createModerator({ api, getX, onSpeak }) {
  const q = []; let busy = false, lastStart = 0, lastActivity = performance.now(), idleGap = 45000;
  const stats = { played: 0 };      // (for the tests: how many lines were really played)
  const welcomed = new Set(); const recent = {};      // recent: the last line of each kind (never the same twice in a row)
  const on = () => getX().modOn === true;
  const vol = () => Math.max(0, Math.min(100, Number(getX().modVol ?? 80))) / 100;
  function pick(kind) { const l = LINES[kind]; let i = Math.floor(Math.random() * l.length); if (l.length > 1 && i === recent[kind]) i = (i + 1) % l.length; recent[kind] = i; return l[i]; }
  function fill(t, d) { return t.replace('{name}', clean(d.name) || 'friend').replace('{country}', clean(d.country) || 'that country'); }
  function clean(s) { return String(s || '').replace(/[^\p{L}\p{N} ._'-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 24); }      // (emoji and odd signs out: they would be read aloud strangely)
  function push(kind, text) {
    const now = performance.now();
    for (let i = q.length - 1; i >= 0; i--) if (q[i].kind === kind && kind !== 'test') q.splice(i, 1);      // of each kind only the newest waits
    q.push({ kind, text, pri: PRI[kind] || 1, at: now });
    q.sort((a, b) => b.pri - a.pri || a.at - b.at);
    while (q.length > 4) q.pop();      // too much at once: the least important goes
    pump();
  }
  function pump() {
    if (busy || !q.length) return;
    const now = performance.now();
    for (let i = q.length - 1; i >= 0; i--) if (now - q[i].at > (KEEP_MS[q[i].kind] || 6000)) q.splice(i, 1);
    if (!q.length) return;
    const wait = lastStart + GAP_MS - now; if (wait > 0) { setTimeout(pump, wait + 20); return; }
    const it = q.shift(); if (it.kind !== 'test' && !on()) { q.length = 0; return; }
    busy = true; lastStart = now;
    (async () => {
      try {
        const r = await api.modSay(it.text, getX().modVoice || 'Trevor');
        if (r && r.ok && r.audio) { if (onSpeak) onSpeak(it.text, '', it.kind); stats.played += (await playMp3(r.audio, vol())) ? 1 : 0; }
        else if (onSpeak) onSpeak('', r && r.error);
      } catch (e) { /* quiet */ }
      finally { busy = false; lastStart = Math.max(lastStart, performance.now() - GAP_MS + 600); pump(); }      // (a short breath after each line)
    })();
  }
  /** kind: welcome, score, lead, start, end, almost, gift (d.coins, d.rose), idle; d: { name, country } */
  function event(kind, d = {}) {
    if (kind !== 'idle') lastActivity = performance.now();
    if (!on()) return;
    if (kind === 'welcome') { const k = clean(d.name).toLowerCase(); if (!k || welcomed.has(k)) return; welcomed.add(k); if (welcomed.size > 2000) welcomed.clear(); }
    if (kind === 'gift') kind = d.rose ? 'rose' : (Number(d.coins) || 0) >= 100 ? 'bigGift' : 'gift';
    push(kind, fill(pick(kind), d));
  }
  /** test button: three example lines (also when the switch is off) */
  function test() { for (const t of LINES.test) push('test', t); }
  // inactivity: after 30..60 seconds without anything happening, one line that invites the viewers
  setInterval(() => {
    if (!on() || busy || q.length) return;
    if (performance.now() - lastActivity > idleGap) { lastActivity = performance.now(); idleGap = 30000 + Math.random() * 30000; event('idle'); }
  }, 1000);
  return { event, test, activity: () => { lastActivity = performance.now(); }, busy: () => busy, queue: () => q.map(x => x.kind), stats };
}
