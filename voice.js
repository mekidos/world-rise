// Speech output (experiment): talks to a local VibeVoice-Realtime server (ws://127.0.0.1:3000/stream, 24 kHz mono PCM16) and hands the sound to the game window.
// Everything is kept in this one file; main.js only calls init() and greet().
const fs = require('fs'), path = require('path');
let H = null;      // { cfg(), toGame(), send(), dir(name), countries() }
const RATE = 24000, MAX_QUEUE = 6;
let queue = [], busy = false, greeted = new Set();

/** a viewer name made safe for the voice: no emojis, no underscores, only latin letters, digits, space . ' - ; empty or blocked names become "new friend" */
function cleanName(n, block) {
  let s = String(n || '').normalize('NFKC').replace(/_/g, ' ').replace(/[^A-Za-z0-9\u00C0-\u017F .'-]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 20).trim();
  if (!/[A-Za-z\u00C0-\u017F]/.test(s)) return '';
  const words = String(block || '').split(/[\n,;]+/).map(w => w.trim().toLowerCase()).filter(Boolean), low = s.toLowerCase();
  if (words.some(w => low.includes(w))) return '';
  return s;
}
const opts = () => ((H && H.cfg().xopts) || {});
const base = () => String(opts().voiceUrl || 'ws://127.0.0.1:3000').replace(/\/+$/, '');

/** asks the server for one sentence: resolves with a Buffer of PCM16 (or null) */
function generate(text, tries = 2) {
  return new Promise(resolve => {
    let ws, parts = [], done = false, timer;
    const end = v => { if (done) return; done = true; clearTimeout(timer); try { ws && ws.close(); } catch { /* already closed */ } resolve(v); };
    try {
      const o = opts(), url = base() + '/stream?text=' + encodeURIComponent(text) + '&cfg=1.5' + (o.voiceName ? '&voice=' + encodeURIComponent(o.voiceName) : '');
      ws = new WebSocket(url); ws.binaryType = 'arraybuffer';
      timer = setTimeout(() => end(parts.length ? Buffer.concat(parts) : null), 40000);
      ws.onmessage = ev => { if (typeof ev.data !== 'string') parts.push(Buffer.from(ev.data)); };
      ws.onerror = () => end(parts.length ? Buffer.concat(parts) : null);
      ws.onclose = ev => { if (ev.code === 1013 && tries > 0 && !parts.length) { done = true; clearTimeout(timer); setTimeout(() => generate(text, tries - 1).then(resolve), 1200); } else end(parts.length ? Buffer.concat(parts) : null); };
    } catch { end(null); }
  });
}
const gkey = n => 'g-' + (n ? n.toLowerCase().replace(/[^a-z0-9À-ſ]+/g, '_') : 'newfriend');      // (greetings are kept too: the same name is instant the next time)
const cacheFile = key => path.join(H.dir('stimme'), (key + '-' + (opts().voiceName || 'standard')).replace(/[^A-Za-z0-9_-]/g, '_') + '.pcm');      // (each voice has its own saved sounds)

async function work() {
  if (busy) return; busy = true;
  while (queue.length) {
    const it = queue.shift(); let pcm = null;
    try {
      if (it.key) { try { pcm = fs.readFileSync(cacheFile(it.key)); it.fromCache = true; } catch { /* not made yet */ } }
      if (!pcm) { H.send('voice-status', 'erzeuge: ' + it.text + ' ...'); pcm = await generate(it.text); if (pcm && pcm.length && it.key) { try { fs.mkdirSync(H.dir('stimme'), { recursive: true }); fs.writeFileSync(cacheFile(it.key), pcm); } catch { /* cache is optional */ } } }
    } catch { pcm = null; }
    if (pcm && pcm.length) { H.toGame('ctl', { type: 'voice', pcm, rate: RATE, vol: Math.max(0, Math.min(1.5, (opts().voiceVol ?? 80) / 100)) }); H.send('voice-status', 'gesprochen: ' + it.text + (it.fromCache ? ' (aus dem Speicher)' : '')); }
    else H.send('voice-status', 'Kein Ton vom Sprachserver (läuft er? Adresse stimmt?)');
  }
  busy = false;
}
function say(text, key, kind) {
  if (queue.length >= MAX_QUEUE || (kind === 'country' && (queue.length >= 2 || busy))) return false;      // (nothing piles up: when it is too much, the new one is dropped)
  queue.push({ text, key }); work(); return true;
}
module.exports = {
  init(h) { H = h; },
  /** a new follower: "Welcome {name}, thank you for being here!" (once per name and program run) */
  greet(name) {
    const o = opts(); if (!o.voiceFollow) return false;
    const n = cleanName(name, o.voiceBlock), k = (n || '#').toLowerCase(); if (n && greeted.has(k)) return false; if (n) greeted.add(k);
    return say(n ? 'Welcome ' + n + ', thank you for being here!' : 'Welcome, new friend!', gkey(n), 'greet');
  },
  testGreet(name) { const n = cleanName(name, opts().voiceBlock); return say(n ? 'Welcome ' + n + ', thank you for being here!' : 'Welcome, new friend!', gkey(n), 'greet'); },
  /** a country name (fixed text: the sound is made once and kept in the folder "stimme") */
  country(id, name) { if (!opts().voiceCountries) return false; return say('And the country is ' + name + '!', 'c-' + id, 'country'); },
  testCountry(name) { return say('And the country is ' + name + '!', null, 'greet'); },
  cleanName,
  /** makes the sound of every country in advance (so nothing has to wait during the game) */
  async pregen(progress) {
    let list = []; try { list = H.countries(); } catch { /* none */ }
    const names = String(opts().voiceNames || '').split(/[\n,;]+/).map(x => cleanName(x, opts().voiceBlock)).filter(Boolean);
    list = list.map(c => ({ key: 'c-' + c.id, text: 'And the country is ' + c.name + '!' })).concat([{ key: gkey(''), text: 'Welcome, new friend!' }], names.map(x => ({ key: gkey(x), text: 'Welcome ' + x + ', thank you for being here!' })));
    let n = 0, fail = 0;
    for (const c of list) {
      const key = c.key; let have = false; try { have = fs.statSync(cacheFile(key)).size > 0; } catch { /* missing */ }
      if (!have) { const pcm = await generate(c.text); if (pcm && pcm.length) { try { fs.mkdirSync(H.dir('stimme'), { recursive: true }); fs.writeFileSync(cacheFile(key), pcm); } catch { fail++; } } else { fail++; if (fail >= 3 && n === 0) return { done: 0, total: list.length, error: true }; } }
      n++; progress && progress(n, list.length);
    }
    return { done: n, total: list.length, error: false };
  },
  async check() {
    try {
      const u = base().replace(/^ws/, 'http') + '/config', r = await fetch(u, { signal: AbortSignal.timeout(4000) }); const j = await r.json();
      return { ok: true, voices: j.voices || [], def: j.default_voice || '' };
    } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
  }
};
