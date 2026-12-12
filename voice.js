// Speech output (experiment): talks to a local VibeVoice-Realtime server (ws://127.0.0.1:3000/stream, 24 kHz mono PCM16) and hands the sound to the game window.
// Everything is kept in this one file; main.js only calls init() and greet().
const fs = require('fs'), path = require('path'), cp = require('child_process'), crypto = require('crypto'), safe = require('./safefile.js'), newVoice = require('./newvoice.js');
let H = null;      // { cfg(), toGame(), send(), dir(name), countries() }
const RATE = 24000, MAX_QUEUE = 6;
function logLine(s) { try { const f = path.join(H.dir('stimme'), 'protokoll.txt'); try { fs.mkdirSync(path.dirname(f), { recursive: true }); } catch { /* exists */ } try { if (fs.statSync(f).size > 2e6) fs.renameSync(f, f + '.alt'); } catch { /* new file */ } fs.appendFileSync(f, new Date().toLocaleString('de-DE') + '  ' + s + '\n'); } catch { /* optional */ } }
let sickUntil = 0;      // after a sentence took too long the server is left alone for a while (it is overloaded; more requests would only pile up behind it)
let queue = [], bg = [], busy = false, greeted = new Set();      // bg: sounds made quietly in advance while nothing else is to do
let known = null, knownTimer = null;      // every name that ever played (kept in the folder stimme, file namen.json)

/** a viewer name made safe for the voice: no emojis, no underscores, only latin letters, digits, space . ' - ; empty or blocked names become "new friend" */
function cleanName(n, block) {
  let s = String(n || '').normalize('NFKC').replace(/_/g, ' ').replace(/[^A-Za-z0-9\u00C0-\u017F .'-]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 20).trim();
  if (!/[A-Za-z\u00C0-\u017F]/.test(s)) return '';
  const words = [], low = s.toLowerCase();
  if (words.some(w => low.includes(w))) return '';
  return s;
}
/** voice quality: fast = little work for the graphics card, high = the standard of the model, max = more calculation steps (finer sound, slower) */
const QUALITY = { high: { name: 'high', q: '&cfg=1.5' }, max: { name: 'max', q: '&cfg=1.5&steps=10' } };      // ("fast" is gone: its sound was bad; an old saved "fast" counts as high)
const quality = key => QUALITY[(isNameKey(key) ? opts().voiceQualityNames : opts().voiceQuality)] || QUALITY.high;      // (high is the standard)      // (the name half of a greeting has its own quality; everything else the main one)
const isNameKey = key => /^g[134]-/.test(String(key || '')) && !/-newfriend$/.test(String(key || ''));
const opts = () => ((H && H.cfg().xopts) || {});
const base = () => String(opts().voiceUrl || 'ws://127.0.0.1:3000').replace(/\/+$/, '');

/** asks the server for one sentence: resolves with a Buffer of PCM16 (or null) */
let genActive = 0, pauseFill = false;      // genActive: requests to the server that are running now; pauseFill: a listening test is running, the pre-generation waits
function generate(text, tries = 2, key, ov) {
  genActive++; return new Promise(resolve => {
    let ws, parts = [], done = false, timer;
    const end = v => { if (done) return; done = true; genActive = Math.max(0, genActive - 1); clearTimeout(timer); try { ws && ws.close(); } catch { /* already closed */ } resolve(v); };
    try {
      const o = opts(), url = base() + '/stream?text=' + encodeURIComponent(text) + (ov && ov.q != null ? ov.q : quality(key).q) + ((ov && ov.voice) || o.voiceName ? '&voice=' + encodeURIComponent((ov && ov.voice) || o.voiceName) : '');
      ws = new WebSocket(url); ws.binaryType = 'arraybuffer';
      timer = setTimeout(() => { sickUntil = Date.now() + 45000; H.send('voice-status', 'Zu langsam (über 25 s): der Satz wird nicht gesprochen. Der Server ist überlastet (Grafikspeicher voll?), er bekommt 45 Sekunden Pause.'); parts = []; end(null); }, 25000);      // (a cut-off sentence is worse than none)
      const limit = Math.max(8, text.split(/\s+/).length * 1.2) * 48000;      // (a sentence much longer than it should be: the model ran away; it is thrown away and the server is told to stop)
      let got = 0;
      ws.onmessage = ev => { if (typeof ev.data !== 'string') { const b = Buffer.from(ev.data); got += b.length; parts.push(b); if (got > limit) { parts = []; H.send('voice-status', 'Satz verworfen: das Modell hat sich verlaufen (zu lang)'); end(null); } } };
      ws.onerror = () => end(ov && ov.strictClose ? null : (parts.length ? Buffer.concat(parts) : null));
      ws.onclose = ev => { if (ev.code === 1013 && tries > 0 && !parts.length) { done = true; genActive = Math.max(0, genActive - 1); clearTimeout(timer); setTimeout(() => generate(text, tries - 1, key, ov).then(resolve), 1200); } else if (ov && ov.strictClose && ev.code !== 1000 && ev.code !== 1005) end(null); else end(parts.length ? Buffer.concat(parts) : null); };
    } catch { end(null); }
  });
}
const hash = s => { let h = 5381; for (const ch of String(s)) h = ((h * 33) ^ ch.charCodeAt(0)) >>> 0; return h.toString(36); };
const tplA = () => String('Hi there, {name}.'), tplB = () => String('Great to see you, thank you for being here.');      // (the two halves of the greeting can be changed in the settings)
const gkey = n => 'g1-' + hash(n ? tplA() : 'nf') + '-' + (n ? n.toLowerCase().replace(/[^a-z0-9À-ſ]+/g, '_') : 'newfriend');      // (the first half is kept per name and wording: the same name is instant the next time)
const slug = n => n.toLowerCase().replace(/[^a-z0-9\u00C0-\u017F]+/g, '_');
const BACK_TPL = 'Welcome back, {name}!\nHey {name}, great to have you back!\n{name} is back, let us go!';
const backList = () => { const l = String(BACK_TPL).split(/\r?\n/).map(x => x.trim()).filter(x => /\{name\}/i.test(x)); return l.length ? l : BACK_TPL.split('\n'); };
const backKey = (tpl, n) => 'g3-' + hash(tpl) + '-' + slug(n);
const backParts = (tpl, n) => [{ text: tpl.replace(/\{name\}/gi, n), key: backKey(tpl, n) }];
const COUNTRY_TPL = 'And the country is {country}.';
/** the sentences for a country name: one per line in the settings; the game takes one of them each time (a mixture) */
const tplList = () => { const l = String('').split(/\r?\n/).map(x => x.trim()).filter(x => /\{country\}/i.test(x)); return l.length ? l : [COUNTRY_TPL]; };
const countryText = (name, tpl) => (tpl || tplList()[0]).replace(/\{country\}/gi, name);
const countryKey = (id, tpl) => { const t = tpl || tplList()[0]; return t === COUNTRY_TPL ? 'c-' + id : 'c-' + hash(t) + '-' + id; };      // (with the standard sentence the sounds that already exist are used)
const lastTpl = {};
const tail = () => ({ key: 'g2-' + hash(tplB()), text: tplB(), fixed: true });      // (the second half never changes: it is made once and then comes from the saved sounds)
const testDir = () => path.join(H.dir('stimme'), 'test');      // the sounds of the bot names (a test): kept apart, so they are easy to delete
const cacheFile = (key, test) => path.join(test ? testDir() : H.dir('stimme'), (key + '-' + (opts().voiceName || 'standard') + '-' + quality(key).name).replace(/[^A-Za-z0-9_-]/g, '_') + '.pcm');      // (each voice has its own saved sounds)
const readCache = (key, test) => { try { const b = fs.readFileSync(cacheFile(key, test)); return b.length ? b : null; } catch { return null; } };
const writeCache = (key, pcm, test) => { try { fs.mkdirSync(test ? testDir() : H.dir('stimme'), { recursive: true }); const f = cacheFile(key, test), tmp = f + '.tmp'; fs.writeFileSync(tmp, pcm); fs.renameSync(tmp, f); } catch { /* the saved sounds are optional */ } };      // (helper file + rename: a program that ends in the middle of writing leaves no cut-off sound that counts as finished)
/** sound in the first 50 ms: speech starts later, this is the short music the model sometimes makes at the very beginning */
const strictK = () => 1.25;      // (how much a sound may be disturbed before it counts as flawed: loose is the standard)
function leadNoise(pcm) { const n = Math.min(1200, Math.floor(pcm.length / 2)); if (n < 600) return false; let s = 0; for (let i = 0; i < n; i++) { const v = pcm.readInt16LE(i * 2); s += v * v; } return Math.sqrt(s / n) > 400 * strictK(); }
/** finds what does not belong in a speech sound: noise or music at the start, background noise between the words, a click or a cut-off at the end; returns the reason, or '' when it is clean */
function badSound(pcm) {
  if (!pcm || pcm.length < 4800) return 'zu kurz';
  if (leadNoise(pcm)) return 'Geräusch am Anfang';
  const n = pcm.length >> 1, fr = 480, r = [];
  for (let s = 0; s + fr <= n; s += fr) { let e = 0; for (let j = 0; j < fr; j++) { const v = pcm.readInt16LE((s + j) * 2) / 32768; e += v * v; } r.push(Math.sqrt(e / fr)); }
  if (r.length < 8) return 'zu kurz';
  const peak = Math.max(...r); if (peak < 0.01) return 'fast stumm';
  const sp = r.filter(x => x > 0.25 * peak).sort((a, b) => a - b), med = sp[sp.length >> 1] || peak;
  const quiet = r.slice(5).filter(x => x < 0.2 * peak).sort((a, b) => a - b), floor = quiet.length >= 3 ? quiet[quiet.length >> 1] : 0;
  const shortSnd = n < 24000 * 1.5;      // (a single name is short: the measurements are less reliable, so the limits are looser)
  const K = strictK(); if (floor / med > (shortSnd ? 0.25 : 0.10) * K) return 'Hintergrundgeräusch oder Musik zwischen den Wörtern';
  if (r[r.length - 1] / peak > (shortSnd ? 0.30 : 0.15) * K) return 'Klick oder abgeschnittenes Ende';
  let first = r.length, last = -1; for (let i = 0; i < r.length; i++) if (r[i] > 0.2 * peak) { if (first === r.length) first = i; last = i; }
  { let run = 0; for (let i = 0; i < first - 1; i++) { if (r[i] > 0.08 * K * peak) { if (++run >= 3) return 'Geräusch oder Musik vor dem ersten Wort'; } else run = 0; } }      // (the whole start is looked at, not only the first moments)
  { const tail = r.slice(last + 3); if (tail.length >= 8) { const ts = tail.slice().sort((a, b) => a - b), tm = ts[ts.length >> 1], h = tail.length >> 1, m1 = tail.slice(0, h).reduce((a, b) => a + b, 0) / h, m2 = tail.slice(h).reduce((a, b) => a + b, 0) / (tail.length - h); if (!shortSnd && (tm > 0.07 * K * peak || (m2 > 0.04 * K * peak && m2 > 0.6 * m1))) return 'Ton oder Musik nach dem Satz'; } }      // (the whole end too: something that goes on or does not fade out after the last word)
  for (let i = last + 2; i < r.length; i++) if (r[i] > 0.06 * K * peak && r[i - 1] < 0.03 * peak && r[i] > 2.5 * r[i - 1]) return 'Geräusch nach dem letzten Wort';
  return '';
}
/** makes a sound and checks it: no sound from the server or a disturbing noise in it -> automatically tried again (up to 3 times); returns { pcm, why }: why is '' when clean */
async function gen2(text, key, ov, label) {
  let last = null, why = 'kein Ton vom Server';
  for (let a = 1; a <= 5; a++) {
    if (label) label(a, a > 1 ? why : '');
    const pcm = await generate(text, 5, key, ov);
    if (!pcm || !pcm.length) { why = 'kein Ton vom Server'; continue; }
    const w = badSound(pcm); if (!w) return { pcm, why: '' };
    last = pcm; why = w; H.send('voice-status', 'Störung erkannt (' + w + '), neu erzeugt (Versuch ' + a + ' von 5): ' + text);
  }
  return { pcm: last, why };
}
/** looks at the pitch (f0) of a sentence: range, highest peak above the middle, biggest jump from one moment to the next, change of the loudness */
function analyze(pcm) {
  const n = Math.floor(pcm.length / 2), fr = 960, hop = 480, f0 = [], en = []; if (n < fr * 3) return null;
  const x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = pcm.readInt16LE(i * 2) / 32768;
  for (let s = 0; s + fr <= n; s += hop) {
    let e = 0; for (let j = 0; j < fr; j++) e += x[s + j] * x[s + j]; const rms = Math.sqrt(e / fr); if (rms < 0.02) continue; en.push(rms);
    let best = 0, lag = 0; for (let L = 60; L <= 480; L++) { let c = 0; for (let j = 0; j + L < fr; j++) c += x[s + j] * x[s + j + L]; if (c > best) { best = c; lag = L; } }
    if (lag && best / (e || 1) > 0.45) f0.push(24000 / lag);
  }
  if (f0.length < 4 || en.length < 4) return null;
  { const m0 = f0.slice().sort((p, q) => p - q)[Math.floor(f0.length / 2)]; for (let i = 0; i < f0.length; i++) { if (f0[i] > m0 * 1.9) f0[i] /= 2; else if (f0[i] < m0 * 0.55) f0[i] *= 2; } }      // (the pitch finder sometimes jumps an octave: such frames are folded back)
  let jump = 0; for (let i = 1; i < f0.length; i++) jump = Math.max(jump, Math.abs(12 * Math.log2(f0[i] / f0[i - 1])));
  const s = f0.slice().sort((p, q) => p - q), med = s[Math.floor(s.length / 2)], p10 = s[Math.floor(s.length * 0.1)], p90 = s[Math.floor(s.length * 0.9)], p95 = s[Math.min(s.length - 1, Math.floor(s.length * 0.95))];
  const mean = en.reduce((p, q) => p + q, 0) / en.length, sd = Math.sqrt(en.reduce((p, q) => p + (q - mean) * (q - mean), 0) / en.length);
  return { range: 12 * Math.log2(p90 / p10), hi: 12 * Math.log2(p95 / med), jump, cv: sd / mean, med };
}
/** score of a take: 'calm' = even pitch without overshoots, 'lively' = more movement, but never extreme peaks or jumps (a voice that "tips over") */
function score(pcm, mode) {
  const a = analyze(pcm); if (!a) return 0;
  if (mode === 'lively') return Math.min(a.range, 8) + 6 * a.cv - 4 * Math.max(0, a.hi - 6) - 3 * Math.max(0, a.jump - 6);
  return -Math.abs(a.range - 4) - 3 * Math.max(0, a.hi - 4) - 3 * Math.max(0, a.jump - 4);
}
const selectMode = key => { const k = String(key || ''), v = /^cn?-/.test(k) ? opts().voiceSelectCountry : isNameKey(k) ? opts().voiceSelect : (opts().voiceSelectGreet || opts().voiceSelect); return ['calm', 'lively', 'first'].includes(v) ? v : 'calm'; };      // (three settings: the names, the countries, the fixed greeting parts)
/** makes a sound: with several takes the best one by the chosen rule is kept ("first" = no choice); a take that starts with noise is not taken */
async function makeSound(text, takes, key) {
  const mode = selectMode(key); takes = mode === 'first' ? 1 : Math.max(1, Math.min(6, takes | 0 || 1));
  if (takes === 1) { const g = await gen2(text, key); return g.why ? null : g.pcm; }      // (a sound with a disturbance is never kept)
  let best = null, bestScore = -1e9, scores = [];
  for (let t = 0; t < takes; t++) {
    H.send('voice-status', 'erzeuge Version ' + (t + 1) + ' von ' + takes + ': ' + text);
    const g = await gen2(text, key); if (!g.pcm || g.why) { if (!t && !g.pcm) return null; continue; }
    const sc = score(g.pcm, mode); scores.push(sc.toFixed(1));
    if (sc > bestScore) { bestScore = sc; best = g.pcm; }
  }
  if (best) H.send('voice-status', (mode === 'calm' ? 'ausgeglichenste' : 'lebhafteste') + ' Version gewählt (Werte ' + scores.join(' / ') + '): ' + text);
  return best;
}
/** listening test: variants of one sentence are made and played one after the other (each also saved as a sound file in stimme/versionen, nothing else is saved) */
let lastTakes = null;      // the versions of the last listening test (to play them again)
const TEST_VOICES = ['en-Carter_man', 'en-Davis_man', 'en-Frank_man', 'en-Mike_man', 'en-Emma_woman', 'en-Grace_woman'];
/** the variants of a sentence for a kind of comparison: [{label, text, ov}] */
function takeItems(mode, text) {
  const base0 = String(text).replace(/[\s!.?…]+$/, '');
  if (mode === 'quality') return [['Hoch', QUALITY.high.q], ['Sehr hoch', QUALITY.max.q]].map(([label, q]) => ({ label, text, ov: { q } }));
  if (mode === 'punct') return [['Ausrufezeichen', '!'], ['Punkt', '.'], ['Auslassung', '...']].map(([label, e]) => ({ label: label + ' („' + e + '“)', text: base0 + e, ov: null }));
  if (mode === 'cfg') return [['Wenig Betonung', '&cfg=1.0'], ['Normal', '&cfg=1.5'], ['Viel Betonung', '&cfg=2.2']].map(([label, q]) => ({ label: label + ' (' + q.slice(5) + ')', text, ov: { q } }));
  if (mode === 'voice') return TEST_VOICES.map(v => ({ label: v.replace(/^en-/, '').replace('_man', ' (Mann)').replace('_woman', ' (Frau)'), text, ov: { voice: v } }));
  return [1, 2, 3, 4, 5, 6].map(i => ({ label: 'Zufall ' + i, text, ov: null }));      // 'random': the same sentence six times
}
let testToken = 0;      // only one listening test at a time: a new one replaces the old one
async function takesTest(text, key, mode) {
  const tok = ++testToken, items = takeItems(mode, text), dir = path.join(H.dir('stimme'), 'versionen'); try { fs.mkdirSync(dir, { recursive: true }); } catch { /* exists */ }
  const stamp = new Date().toISOString().slice(11, 19).replace(/:/g, '-'); H.send('voice-status', 'Hörtest: ' + items.length + ' Varianten von „' + text + '“ werden erzeugt und nacheinander gespielt ...');
  let chk = { ok: false }; for (let i = 0; i < 3 && !chk.ok; i++) { chk = await module.exports.check(10000); if (!chk.ok && i < 2) await new Promise(r => setTimeout(r, 1500)); }      // (a busy server answers slowly: three tries, 10 s each)
  if (!chk.ok) { const slow = /timeout|abort/i.test(String(chk.error || '')); const msg = slow ? 'Der Sprachserver antwortet nicht innerhalb von 10 Sekunden (vermutlich ist er gerade beschäftigt oder die Grafikkarte ist voll). Gleich nochmal versuchen.' : 'Der Sprachserver ist nicht erreichbar (' + String(chk.error || 'keine Verbindung') + '). Starte ihn oben mit „Start“ und warte auf „Server läuft“.'; H.send('voice-take', { error: msg }); H.send('voice-status', 'Hörtest nicht möglich: ' + msg); return false; }
  pauseFill = true;
  try {
    for (let w = 0; genActive > 0 && w < 150; w++) { if (!w) H.send('voice-status', 'Der Server erzeugt gerade noch etwas im Hintergrund (Vorabeinlesen). Der Hörtest beginnt, sobald er frei ist ...'); await new Promise(r => setTimeout(r, 400)); }
    return await takesRun(items, key, dir, stamp, mode, tok);
  } finally { pauseFill = false; }
}
async function takesRun(items, key, dir, stamp, mode, tok) {
  H.send('voice-take', { start: true, n: items.length, labels: items.map(i => i.label) });
  lastTakes = { key, takes: [] };
  for (let t = 0; t < items.length; t++) {
    if (tok !== testToken) return true;      // (a newer test took over)
    H.send('voice-take', { making: t, attempt: 1 }); const t0 = Date.now();
    const g = await gen2(items[t].text, key, items[t].ov, (a, why) => H.send('voice-take', { making: t, attempt: a, why }));
    if (tok !== testToken) return true;
    const pcm = g.pcm; if (!pcm || !pcm.length) { H.send('voice-status', 'Hörtest abgebrochen (kein Ton vom Server, 3 Versuche)'); H.send('voice-take', { error: 'Hörtest abgebrochen: der Server hat auch nach 3 Versuchen keinen Ton geliefert.' }); return false; }
    lastTakes.takes.push(pcm); const secs = (Date.now() - t0) / 1000;
    const h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(RATE, 24); h.writeUInt32LE(RATE * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
    try { fs.writeFileSync(path.join(dir, mode + (t + 1) + '_' + stamp + '.wav'), Buffer.concat([h, pcm])); } catch { /* optional */ }
    const trimmed = trimSilence(pcm); H.send('voice-take', { made: t, ms: Math.round(trimmed.length / 2 / RATE * 1000), secs: +secs.toFixed(1), label: items[t].label, bad: g.why || '' });
    H.toGame('ctl', { type: 'voice', kind: '', mark: { ticks: t + 1 }, pcm: trimmed, rate: RATE, vol: Math.max(0, Math.min(1.5, (opts().voiceVol ?? 80) / 100)) });
    await new Promise(r => setTimeout(r, Math.min(7000, trimmed.length / 2 / RATE * 1000 + 700 + (t + 1) * 350)));      // (waits until it has been played: the frame of this variant stays lit meanwhile)
    H.send('voice-status', items[t].label + ' wird gespielt (' + secs.toFixed(1) + ' s erzeugt)');
  }
  H.send('voice-take', { done: true });
  H.send('voice-status', 'Hörtest fertig. Vor jeder Variante tickt es so oft, wie ihre Nummer ist. Mit „Anhören“ spielst du eine nochmal ab. Es wird nichts gespeichert.');
  return true;
}
// ---- introductions: many variants of the first part of a sentence ("Hi there," / "And the country is") are made; the user listens and chooses which go into the game ----
const send = (m) => H.send('voice-intro', m);
const vol = () => Math.max(0, Math.min(1.5, (opts().voiceVol ?? 80) / 100));
const playPcm = (pcm) => H.toGame('ctl', { type: 'voice', kind: '', mark: null, pcm: finishPcm(pcm), rate: RATE, vol: vol() });
const wavOf = pcm => { const h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(RATE, 24); h.writeUInt32LE(RATE * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40); return Buffer.concat([h, pcm]); };
const msOf = pcm => Math.round(trimSilence(pcm).length / 2 / RATE * 1000);
const fail = msg => { send({ error: msg }); return { ok: false, msg }; };
/** the fixed last sentence: made on request (or found in the saved sounds) */
async function waitFree() { for (let w = 0; genActive > 0 && w < 150; w++) await new Promise(r => setTimeout(r, 400)); }
/** listening test of the whole: introduction + name (or country) + closing sentence put together, like in the game */
/** writes playable WAV copies of the bot names (and the closing sentence and the chosen introductions) into the folder stimme/test/wav */
function exportBotWav(names) {
  const d = path.join(H.dir('stimme'), 'test', 'wav'); try { fs.mkdirSync(d, { recursive: true }); } catch { /* exists */ } let n = 0;
  for (const raw of names) { const nm = cleanName(raw, opts().voiceBlock) || String(raw), p = readCache(nameKey4(nm), true); if (p) { try { fs.writeFileSync(path.join(d, 'name_' + slug(nm) + '.wav'), wavOf(trimSilence(p))); n++; } catch { /* skip */ } } for (let k = 1; k <= BOT_VARIANTS; k++) { const v = botVarRead(nm, k); if (v) { try { fs.writeFileSync(path.join(d, 'name_' + slug(nm) + '_variante' + k + '.wav'), wavOf(trimSilence(v))); n++; } catch { /* skip */ } } } }
  const tp = readCache(tail().key); if (tp) { try { fs.writeFileSync(path.join(d, 'schlusssatz.wav'), wavOf(trimSilence(tp))); n++; } catch { /* skip */ } }
  let k = 0; for (const it of introLoad('greet')) { try { fs.writeFileSync(path.join(d, 'einleitung_' + (++k) + '.wav'), wavOf(trimSilence(it.pcm))); n++; } catch { /* skip */ } }
  return { dir: d, count: n };
}
// ---- bot names: three variants of each name; one of them is "the" name sound (chosen by rule at first, later by a click) ----
const BOT_VARIANTS = 3;
const varDir = () => path.join(testDir(), 'varianten');
const varFile = (nm, k) => path.join(varDir(), slug(nm) + '_' + k + '.pcm');
const choiceFile = () => path.join(varDir(), 'auswahl.json');
const dataFail = (what, e) => { try { H.send('data-notice', what + ' konnte nicht gespeichert werden: ' + (e && e.message || e)); } catch { /* optional */ } };
const readObj = f => { const r = safe.readJson(f); return r.data && typeof r.data === 'object' && !Array.isArray(r.data) ? r.data : {}; };
const readChoices = () => readObj(choiceFile());
function writeChoice(nm, k) { const c = readChoices(); c[slug(nm)] = k; try { safe.writeJson(choiceFile(), c); } catch (e) { dataFail('Die Auswahl der Bot-Varianten', e); } }
const botVarRead = (nm, k) => { try { const b = fs.readFileSync(varFile(nm, k)); if (b.length) b.t = nm + '!'; return b.length ? b : null; } catch { return null; } };
// ---- the same sentences in the new voice (saved recordings, see newvoice.js) ----
const textOf = p => (p.pcm ? p.pcm.t : p.text);
const igOn = () => (opts().igOn !== undefined ? opts().igOn !== false : opts().modOn !== true);
const gameKind = k => (k === 'countryParts' ? 'country' : k === 'botCountryParts' ? 'botCountry' : k || '');
const sendNew = (list, kind, countryToken) => H.toGame('ctl', { type: 'voice', nv: true, kind: gameKind(kind), mark: null, countryToken, pcm: Buffer.concat(list.map(b => normPcm(trimSilence(b)))), rate: RATE, vol: vol() });
/** true = taken over by the new voice; false = a recording is missing, the old voice goes on as before */
// in German the old voice and its recordings are never used (they are English): what is missing is recorded now, or it stays silent
const germanOnly = () => newVoice.on() && opts().modLang === 'de';
function sayNew(parts, kind, countryToken, old) {      // old: says the same with the old voice
  if (!newVoice.on()) return false;      // (Inworld moderator off: the old voice speaks as before)
  const de = germanOnly(), texts = parts.map(textOf); if (texts.some(t => !t)) return de;
  const have = texts.map(t => newVoice.get(t));
  if (have.every(Boolean)) { sendNew(have, kind, countryToken); return true; }
  if (opts().voiceNewAuto === false || (!de && kind !== 'greet' && kind !== 'botGreeting')) return de;      // (English: only greetings are recorded live, the old voice says the rest)
  Promise.all(texts.map(t => newVoice.make(t))).then(r => { if (r.every(x => x.ok)) sendNew(r.map(x => x.pcm), kind, countryToken); else { H.send('voice-status', 'Neue Stimme: Aufnahme nicht möglich (' + (r.find(x => !x.ok) || {}).error + ')' + (old ? ', die alte Stimme übernimmt' : ', diese Ansage bleibt stumm')); if (old) old(); } });
  return true;
}
/** everything the old voice can say, as texts */
/** everything that can be recorded, in groups (the block "Sätze aufnehmen" shows them one by one) */
function newVoiceGroups(lang) {
  const ml = require('./modlines.js'), l = (lang || opts().modLang) === 'de' ? 'de' : 'en';
  const rowsOf = kinds => { const o = []; for (const kind of kinds) { let rows = []; try { rows = libRead(kind).rows; } catch { rows = []; } for (const r of rows) if (r.use || r.tour) o.push(r.text); } return o; };
  const bots = ['Hi friend, great to see you!', tplB()]; for (const [sl] of Object.entries(readChoices())) bots.push(sl.replace(/_/g, ' ').replace(/\b\w/g, m => m.toUpperCase()) + '!');
  return [
    { id: 'mod', label: 'Moderator: Sätze und feste Satzteile (' + (l === 'de' ? 'Deutsch' : 'Englisch') + ')', texts: ml.fixedTexts(ml.inLang(ml.effective(opts().modLines), l, opts().modDe), ml.countIn(l, opts().modDe)) },
    { id: 'countries', label: 'Ländernamen', texts: H.countries().map(c => c.name + '.') },
    { id: 'capitals', label: 'Hauptstädte (für die Siegerehrung)', texts: [...new Set(H.countries().map(c => String(c.capital || '').replace(/[^\p{L}\p{N} ._'-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 24)).filter(Boolean))].map(t => t + '.') },
    { id: 'intro', label: 'Begrüßung: Einleitung, Schlusssatz, Folgen-Dank', texts: rowsOf(['intro', 'outro', 'follow']) },
    { id: 'cintro', label: 'Länder-Einleitungen', texts: rowsOf(['cintro']) },
    { id: 'botnames', label: 'Bot-Namen', texts: bots.slice(2) },
    { id: 'botgreet', label: 'Feste Begrüßung der Bots (2 Sätze)', texts: bots.slice(0, 2) },
  ];
}
function newVoiceTexts(ids, lang) { return newVoiceGroups(lang).filter(g => !ids || ids.includes(g.id)).flatMap(g => g.texts); }
/** makes the variants of one bot name (clean ones only), saves them, and puts the best one (by the chosen rule) in place as the name sound */
/** a short overview of the sound library (for the settings file that can be read from outside) */
function summaryLib() {
  const out = {}; for (const k of ['intro', 'outro', 'cintro']) { let rows = []; try { rows = libRead(k).rows; } catch { rows = []; } out[k] = { zeilen: rows.length, imSpiel: rows.filter(r => r.use && r.chosen).length, texteImSpiel: rows.filter(r => r.use && r.chosen).map(r => r.text), mitWarnung: rows.reduce((a, r) => a + Object.values(r.bad || {}).filter(Boolean).length, 0) }; }
  const ch = readChoices(); out.botNamen = { gewaehlt: Object.keys(ch).length, eigene: readExtra() }; return out;
}
// ---- library operations (the three tabs: introductions, closing sentences, bot names; every row has three variants) ----
let libChain = Promise.resolve(), libTok = 0;
const libRun = fn => { const p = libChain.then(fn, fn); libChain = p.catch(() => {}); return p; };      // (one request to the server at a time)
const libSend = m => H.send('voice-lib', m);
const nameBad = () => readObj(path.join(varDir(), 'bad.json'));
function setNameBad(nm, k, why) { const b = nameBad(); if (why) b[slug(nm) + '_' + k] = why; else delete b[slug(nm) + '_' + k]; try { safe.writeJson(path.join(varDir(), 'bad.json'), b); } catch (e) { dataFail('Die Störungsmarken der Bot-Namen', e); } }
const extraFile = () => path.join(libDir('name'), 'extra.json');
const readExtra = () => { const r = safe.readJson(extraFile()); return Array.isArray(r.data) ? r.data.map(String) : []; };
const writeExtra = a => { try { safe.writeJson(extraFile(), a); } catch (e) { dataFail('Die eigenen Namen', e); } };
function dropNameFiles(n) { const nm = cleanName(n, opts().voiceBlock) || String(n); for (let k = 1; k <= 3; k++) { try { fs.unlinkSync(varFile(nm, k)); } catch { /* none */ } } try { fs.unlinkSync(cacheFile(nameKey4(nm), true)); } catch { /* none */ } const c = readChoices(); delete c[slug(nm)]; try { fs.writeFileSync(choiceFile(), JSON.stringify(c)); } catch { /* optional */ } }
function libList(kind, names) {
  if (kind === 'name') {
    const ch = readChoices(), bad = nameBad(), core = (Array.isArray(names) ? names : []).map(String), extra = readExtra().filter(x => !core.some(c => c.toLowerCase() === x.toLowerCase()));
    return core.concat(extra).map(n => { const nm = cleanName(n, opts().voiceBlock) || String(n), ms = [1, 2, 3].map(k => { const p = botVarRead(nm, k); return p ? msOf(p) : 0; }); return { id: String(n), text: String(n), use: true, chosen: ch[slug(nm)] || 0, ms, bad: [1, 2, 3].map(k => bad[slug(nm) + '_' + k] || ''), fixedText: !extra.includes(n), custom: extra.includes(n) }; });
  }
  const idx = libRead(kind); return idx.rows.map(r => ({ id: r.id, text: r.text, use: !!r.use, chosen: r.chosen || 0, ms: libMs(kind, r.id), weight: Math.max(1, Math.min(100, Number(r.weight) || 100)), tour: !!r.tour, bad: [1, 2, 3].map(k => (r.bad && r.bad[k]) || '') }));
}
/** makes ONE variant of one row (k = 1..3); with a flaw after three tries the least bad one is kept and marked */
async function libMakeOne(kind, id, k) {
  const text = kind === 'name' ? String(id) : (libRead(kind).rows.find(r => r.id === id) || {}).text;
  if (!text || !String(text).trim()) return { ok: false, msg: 'Die Zeile hat keinen Text.' };
  const key = kind === 'name' ? nameKey4(cleanName(id, opts().voiceBlock) || String(id)) : LIB[kind].key;
  const g = await gen2(kind === 'name' ? String(text) + '!' : String(text), key, null, (a, why) => libSend({ making: { kind, id, k }, attempt: a, why }));
  if (!g.pcm || !g.pcm.length) return { ok: false, msg: 'Der Server hat keinen Ton geliefert (3 Versuche).' };
  if (kind === 'name') {
    const nm = cleanName(id, opts().voiceBlock) || String(id); try { fs.mkdirSync(varDir(), { recursive: true }); fs.writeFileSync(varFile(nm, k), g.pcm); } catch { return { ok: false, msg: 'Konnte nicht speichern.' }; }
    setNameBad(nm, k, g.why || ''); const ch = readChoices()[slug(nm)]; if (!ch || !botVarRead(nm, ch) || ch === k) { writeCache(nameKey4(nm), g.pcm, true); writeChoice(nm, k); }
  } else {
    try { fs.mkdirSync(libDir(kind), { recursive: true }); fs.writeFileSync(libFile(kind, id, k), g.pcm); } catch { return { ok: false, msg: 'Konnte nicht speichern.' }; }
    const idx = libRead(kind), r = idx.rows.find(x => x.id === id); if (r) { r.bad = r.bad || {}; r.bad[k] = g.why || ''; if (!r.chosen) { r.chosen = k; r.use = true; } else if (r.chosen === k) r.chosen = k; libWrite(kind, idx); }
  }
  clearLibMem(kind); return { ok: true, why: g.why || '', ms: msOf(g.pcm) };
}
async function libMissing(kind, names, only, badOnly) {
  const tok = ++libTok, rows = libList(kind, names).filter(r => String(r.text).trim() && (!only || r.id === only)), todo = []; for (const r of rows) for (let k = 1; k <= 3; k++) if (badOnly ? !!r.bad[k - 1] : !r.ms[k - 1]) todo.push([r.id, k]);
  if (!todo.length) { libSend({ done: true, kind, made: 0 }); return { ok: true, made: 0 }; }
  let chk = { ok: false }; for (let i = 0; i < 2 && !chk.ok; i++) chk = await module.exports.check(8000);
  if (!chk.ok) { libSend({ error: 'Der Sprachserver ist nicht erreichbar. Starte ihn oben mit „Start“.' }); return { ok: false, msg: 'Der Sprachserver ist nicht erreichbar.' }; }
  pauseFill = true;
  try {
    await waitFree(); let made = 0, fails = 0; libSend({ start: true, kind, total: todo.length });
    for (let i = 0; i < todo.length; i++) {
      if (tok !== libTok) { libSend({ done: true, kind, made, cancelled: true }); return { ok: true, made, cancelled: true }; }
      libSend({ progress: { i, total: todo.length, id: todo[i][0], k: todo[i][1] } });
      const r = await libMakeOne(kind, todo[i][0], todo[i][1]); if (r.ok) { made++; fails = 0; libSend({ made: { kind, id: todo[i][0], k: todo[i][1], ms: r.ms, why: r.why } }); } else if (++fails >= 4 && !made) { libSend({ error: r.msg }); return { ok: false, msg: r.msg }; }
    }
    libSend({ done: true, kind, made }); return { ok: true, made };
  } finally { pauseFill = false; }
}
function libPlayRow(kind, id, k) {
  let p = null; if (kind === 'name') p = botVarRead(cleanName(id, opts().voiceBlock) || String(id), k); else p = libPcm(kind, id, k);
  if (!p) return fail('Diese Variante gibt es noch nicht: auf die Zahl klicken, dann wird sie erzeugt.'); playPcm(p); return { ok: true, ms: msOf(p) };
}
function libChooseRow(kind, id, k) {
  if (kind === 'name') { const nm = cleanName(id, opts().voiceBlock) || String(id), p = botVarRead(nm, k); if (!p) return fail('Diese Variante gibt es nicht.'); writeCache(nameKey4(nm), p, true); writeChoice(nm, k); return { ok: true }; }
  const idx = libRead(kind), r = idx.rows.find(x => x.id === id); if (!r || !libPcm(kind, id, k)) return fail('Diese Variante gibt es nicht.'); r.chosen = k; r.use = true; libWrite(kind, idx); clearLibMem(kind); return { ok: true };
}
// Country-name variants are stored separately; existing standalone cn-* recordings remain usable as variant 1.
const countryVariantDir = () => path.join(H.dir('stimme'), 'laender-varianten');
const countryChoicesFile = () => path.join(countryVariantDir(), 'auswahl.json');
const countryChoices = () => readObj(countryChoicesFile());
const countryById = id => { try { return H.countries().find(c => String(c.id) === String(id)); } catch { return null; } };
const countryVariantFile = (id, k) => path.join(countryVariantDir(), String(id).replace(/[^A-Za-z0-9_-]/g, '_') + '_' + k + '.pcm');
function countryVariantPcm(id, k) {
  if (!countryById(id) || ![1, 2, 3].includes(+k)) return null;
  try { const b = fs.readFileSync(countryVariantFile(id, k)); if (b.length) return b; } catch { /* no variant file */ }
  return +k === 1 ? readCache(countryNameKey(id)) : null;
}
function countrySelected(id) {
  const ch = countryChoices()[String(id)];
  return ch && countryVariantPcm(id, +ch) ? +ch : countryVariantPcm(id, 1) ? 1 : 0;
}
function countryVariantList() {
  let countries = []; try { countries = H.countries(); } catch { /* no country data */ }
  return countries.map(c => ({ id:String(c.id), name:String(c.name), chosen:countrySelected(c.id), ms:[1,2,3].map(k => { const pcm = countryVariantPcm(c.id, k); return pcm ? msOf(pcm) : 0; }) }));
}
function countryVariantChoose(id, k) {
  if (!countryVariantPcm(id, k)) return fail('Diese Variante ist noch nicht vorhanden.');
  const ch = countryChoices(); ch[String(id)] = +k;
  try { fs.mkdirSync(countryVariantDir(), { recursive:true }); safe.writeJson(countryChoicesFile(), ch); } catch (e) { return fail('Auswahl konnte nicht gespeichert werden.'); }
  return { ok:true };
}
async function countryVariantMake(id, k) {
  const c = countryById(id); k = +k; if (!c || ![1,2,3].includes(k)) return fail('Land oder Variante ungültig.');
  const result = await gen2(c.name + '.', countryNameKey(c.id), null, (a, why) => libSend({ countryMaking:{id:c.id,k}, attempt:a, why }));
  if (!result.pcm || !result.pcm.length) return fail('Der Sprachserver hat keinen Ton geliefert.');
  try { fs.mkdirSync(countryVariantDir(), { recursive:true }); const dest = countryVariantFile(c.id,k), tmp = dest + '.tmp'; fs.writeFileSync(tmp,result.pcm); fs.renameSync(tmp,dest); } catch (e) { return fail('Die Aufnahme konnte nicht gespeichert werden.'); }
  if (!countrySelected(c.id)) { const saved = countryVariantChoose(c.id,k); if (!saved.ok) return saved; }
  return { ok:true, ms:msOf(result.pcm), why:result.why || '' };
}
async function countryVariantsMissing() {
  const token = ++libTok, rows = countryVariantList(), todo = [];
  for (const r of rows) for (let k=1;k<=3;k++) if (!r.ms[k-1]) todo.push([r.id,k]);
  if (!todo.length) return {ok:true,made:0};
  if (!(await module.exports.check(8000)).ok) return fail('Der Sprachserver ist nicht erreichbar.');
  pauseFill = true; let made = 0;
  try { await waitFree(); for (let i=0;i<todo.length;i++) { if (token!==libTok) return {ok:true,made,cancelled:true};
    libSend({countryProgress:{i:i+1,total:todo.length,id:todo[i][0],k:todo[i][1]}});
    const r=await countryVariantMake(todo[i][0],todo[i][1]); if (!r.ok) return {ok:false,msg:r.msg,made}; made++;
  } return {ok:true,made}; } finally { pauseFill=false; }
}
/** plays a random combination like the game: introduction + name + closing sentence */
async function libCompose(names) {
  const intro = libChosen('intro'); if (!intro.length) return fail('Es ist noch keine Einleitung ins Spiel übernommen: im Tab „Einleitung“ bei einer Zeile „ins Spiel“ ankreuzen (und eine Variante wählen).');
  const ch = readChoices(), pool = (Array.isArray(names) ? names : []).filter(n => { const nm = cleanName(n, opts().voiceBlock) || String(n); return ch[slug(nm)] && botVarRead(nm, ch[slug(nm)]); });
  if (!pool.length) return fail('Noch kein Bot-Name erzeugt: im Tab „Name“ erst erzeugen.');
  const i = intro[Math.floor(Math.random() * intro.length)], nm0 = pool[Math.floor(Math.random() * pool.length)], nm = cleanName(nm0, opts().voiceBlock) || String(nm0), np = readCache(nameKey4(nm), true);
  if (!np) return fail('Der Name „' + nm0 + '“ ist nicht verfügbar.');
  const outs = libChosen('outro'), o = outs.length ? outs[Math.floor(Math.random() * outs.length)] : null;
  playPcm(i.pcm); playPcm(np); if (o) playPcm(o.pcm);
  return { ok: true, ms: msOf(i.pcm) + msOf(np) + (o ? msOf(o.pcm) : 0), desc: '„' + i.label + '“ · ' + nm0 + (o ? ' · „' + o.label + '“' : ' (kein Schlusssatz ausgewählt)') };
}
const it_silent = p => !!p.bgItem;
/** one part of a sentence: from the saved sounds, or made by the server (and saved) */
async function partPcm(p, takes) {
  if (p.pcm) { p.fromCache = true; return p.pcm; }      // (a chosen introduction: it is ready)
  if (p.key) { const c = readCache(p.key, p.test); if (c) { p.fromCache = true; return c; } }
  if (Date.now() < sickUntil && !it_silent(p)) { H.send('voice-status', 'Server überlastet: ' + p.text + ' wird nicht erzeugt'); return null; }
  H.send('voice-status', 'erzeuge: ' + p.text + ' ...'); const t0 = Date.now();
  let pcm = await makeSound(p.text, p.live || p.test ? 1 : takes, p.key);
  if (p.live) { H.send('voice-status', 'live erzeugt in ' + ((Date.now() - t0) / 1000).toFixed(1).replace('.', ',') + ' s: ' + p.text); H.send('voice-log', { kind: 'made', sec: (Date.now() - t0) / 1000, text: p.text }); } if (pcm && pcm.length && p.key) writeCache(p.key, pcm, p.test); return pcm;
}
/** cuts the quiet part at the start and at the end of a sentence (the model leaves up to a second of silence there), so two halves join without a gap */
function trimSilence(pcm) {
  const w = 240, n = Math.floor(pcm.length / 2), nw = Math.ceil(n / w), mx = new Array(nw).fill(0); let gp = 0;
  for (let k = 0; k < nw; k++) { let m = 0; for (let j = k * w; j < Math.min(n, (k + 1) * w); j++) m = Math.max(m, Math.abs(pcm.readInt16LE(j * 2))); mx[k] = m; gp = Math.max(gp, m); }
  const thr = Math.max(350, gp * 0.06); let best = null, cur = null;      // (the speech = the biggest group of loud windows; a lone tick before it or a click after it is not part of it)
  for (let k = 0; k < nw; k++) { if (mx[k] <= thr) continue; if (cur && k - cur.end <= 30) { cur.end = k; cur.sum += mx[k]; } else { cur = { start: k, end: k, sum: mx[k] }; } if (!best || cur.sum > best.sum) best = cur; }
  if (best) {      // inside the group: a lone short tick before the first real run of speech, or a lone click far behind the last one, is cut off
    const runs = []; let r = null; for (let k = best.start; k <= best.end; k++) { if (mx[k] > thr) { if (r) r.end = k; else { r = { start: k, end: k }; runs.push(r); } } else r = null; }
    while (runs.length > 1 && runs[0].end - runs[0].start < 4 && runs[1].start - runs[0].end >= 4) runs.shift();
    while (runs.length > 1 && runs[runs.length - 1].end - runs[runs.length - 1].start < 3 && runs[runs.length - 1].start - runs[runs.length - 2].end >= 10) runs.pop();
    best = { start: runs[0].start, end: runs[runs.length - 1].end };
  }
  let a = best ? best.start * w : 0, b = best ? Math.min(n, (best.end + 1) * w) : n;
  const on = a, off = b;      // (first and last speech)
  a = Math.max(0, a - 480); b = Math.min(n, b + 960);      // (a little air is kept: 20 ms in front, 40 ms behind)
  if (b - a <= 2400) return pcm;
  const out = Buffer.from(pcm.subarray(a * 2, b * 2)), m = b - a;
  const gateIn = Math.max(0, on - 240 - a), fadeIn = Math.min(m, 240), gateOut = Math.min(m, off + 240 - a), fadeOut = Math.min(m - gateOut, 480);      // (everything before the first word and after the last word is silence, with soft ramps: no tick, no click)
  for (let i = 0; i < gateIn; i++) out.writeInt16LE(0, i * 2);
  for (let i = gateIn; i < Math.min(m, gateIn + fadeIn); i++) out.writeInt16LE(Math.round(out.readInt16LE(i * 2) * ((i - gateIn) / fadeIn)), i * 2);
  for (let i = gateOut; i < m; i++) out.writeInt16LE(i - gateOut < fadeOut ? Math.round(out.readInt16LE(i * 2) * (1 - (i - gateOut) / fadeOut)) : 0, i * 2);
  return out;
}
/** every sound that goes to the game: silence cut, the same loudness for all (switchable), optionally the pitch brought a little closer to the average */
let pitchTarget = 0;
function normPcm(pcm) {
  if (opts().voiceNorm === false) return pcm; const n = pcm.length >> 1; if (n < 2400) return pcm; let s = 0, c = 0, pk = 0;
  for (let i = 0; i < n; i++) { const v = Math.abs(pcm.readInt16LE(i * 2)); if (v > pk) pk = v; if (v > 600) { s += v * v; c++; } }
  if (c < 800 || pk < 300) return pcm; const rms = Math.sqrt(s / c), target = 4200; let g = target / rms; g = Math.min(g, 5, 31000 / pk); g = Math.max(g, 0.25); if (Math.abs(g - 1) < 0.05) return pcm;
  const out = Buffer.alloc(pcm.length); for (let i = 0; i < n; i++) out.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(pcm.readInt16LE(i * 2) * g))), i * 2); return out;
}
function pitchPcm(pcm) {
  if (opts().voicePitch !== true) return pcm;
  try {
    if (!pitchTarget) { const meds = []; for (const k of ['intro', 'outro']) for (const it of libChosen(k).slice(0, 6)) { const a = analyze(it.pcm); if (a && a.med) meds.push(a.med); } if (meds.length >= 3) { meds.sort((x, y) => x - y); pitchTarget = meds[meds.length >> 1]; } }
    if (!pitchTarget) return pcm; const a = analyze(pcm); if (!a || !a.med) return pcm; const f = Math.max(0.94, Math.min(1.06, pitchTarget / a.med)); if (Math.abs(f - 1) < 0.015) return pcm;
    const n = pcm.length >> 1, m = Math.floor(n / f), out = Buffer.alloc(m * 2); for (let i = 0; i < m; i++) { const x = i * f, i0 = Math.floor(x), fr = x - i0, a0 = pcm.readInt16LE(Math.min(n - 1, i0) * 2), a1 = pcm.readInt16LE(Math.min(n - 1, i0 + 1) * 2); out.writeInt16LE(Math.round(a0 + (a1 - a0) * fr), i * 2); } return out;
  } catch { return pcm; }
}
const finishPcm = pcm => pitchPcm(normPcm(trimSilence(pcm)));
async function work() {
  if (busy) return; busy = true;
  while (queue.length || bg.length) {
    const it = queue.length ? queue.shift() : bg.shift();
    if (it.kind === 'country' && Date.now() - it.at > 5000) continue;      // (a country name that is no longer on the screen is not spoken any more)      // it.parts: the pieces of one sentence; each is sent as soon as it is ready (the first one starts to play while the next is made)
    const grouped = [];
    for (const p of it.parts) {
      let pcm = null; try { pcm = await partPcm(p, it.silent ? (+opts().voiceTakes || 3) : 1); } catch { pcm = null; }
      if (it.silent) continue;      // (only made in advance and saved)
      if (it.kind === 'country' && Date.now() - it.at > 6000) break;
      if (pcm && pcm.length && (it.kind === 'botGreeting' || it.kind === 'botCountryParts' || it.kind === 'countryParts')) { grouped.push(finishPcm(pcm)); continue; }
      if (pcm && pcm.length) { pcm = finishPcm(pcm); H.toGame('ctl', { type: 'voice', kind: it.kind || '', mark: p.mark || null, countryToken: it.countryToken, pcm, rate: RATE, vol: Math.max(0, Math.min(1.5, (opts().voiceVol ?? 80) / 100)) }); H.send('voice-status', 'gesprochen: ' + p.text + (p.fromCache ? ' (aus dem Speicher)' : '')); }
      else { H.send('voice-status', 'Kein Ton vom Sprachserver (läuft er? Adresse stimmt?)'); break; }
    }
    if ((it.kind === 'botGreeting' || it.kind === 'botCountryParts' || it.kind === 'countryParts') && grouped.length) H.toGame('ctl', { type: 'voice', kind: it.kind === 'botGreeting' ? 'botGreeting' : it.kind === 'countryParts' ? 'country' : 'botCountry', countryToken: it.countryToken, pcm: Buffer.concat(grouped), rate: RATE, vol: Math.max(0, Math.min(1.5, (opts().voiceVol ?? 80) / 100)) });
  }
  busy = false;
}
/** makes the fixed half of the greeting (and "friend") in advance, so the second half follows at once, without waiting for the server */
function warm() {
  const o = opts(); if (!o.voiceFollow) return;
  const need = (outroOn() ? [] : [tail()]).concat([{ text: 'Hi friend, great to see you!', key: gkey('') }]).filter(p => !readCache(p.key));
  if (need.length && queue.length < MAX_QUEUE) { queue.push({ parts: need, silent: true }); work(); }
}
const namesFile = () => path.join(H.dir('stimme'), 'namen.json');
let gameStart = Date.now(); const seenGame = new Set(), backWait = new Set(), helloDone = new Set();      // (a new game starts when the waiting state ends)
function loadKnown() { if (known) return known; known = readObj(namesFile()); return known; }
function saveKnownSoon() { clearTimeout(knownTimer); knownTimer = setTimeout(() => { try { safe.writeJson(namesFile(), known); } catch (e) { dataFail('Die Liste der gemerkten Namen', e); } }, 3000); }
/** a viewer took part (chat or gift): the name is kept for good, and the greeting sound for it is made quietly in advance (when nothing else is to do) */
function noteName(raw) {
  if (!H) return; const n = cleanName(raw, opts().voiceBlock); if (!n) return;
  const k = loadKnown(), id = n.toLowerCase(), isNew = !k[id];
  if (!seenGame.has(id)) { seenGame.add(id); if (!isNew && k[id].last < gameStart && opts().voiceBack !== false) backWait.add(id); }      // (known from an earlier game: he gets "welcome back" at his first message)
  k[id] = { n, last: Date.now(), c: ((k[id] && k[id].c) || 0) + 1 }; saveKnownSoon();
  if (!isNew && opts().voiceBack !== false && opts().voicePrefetch !== false && (idle || opts().voiceLiveGen === true)) for (const tpl of backList()) { const p = backParts(tpl, n); if (!readCache(p[0].key) && bg.length < 60 && !bg.some(it => it.parts[0].key === p[0].key)) { p[0].bgItem = true; bg.push({ parts: p, silent: true }); work(); } }
  if (opts().voicePrefetch !== false && opts().voiceFollow && (idle || opts().voiceLiveGen === true)) { const p = greetParts(n).filter(q => q.key), np = nameOf(p); if (np && !readCache(np.key) && bg.length < 60 && !bg.some(it => it.parts[0].key === np.key)) { p.forEach(q => { q.bgItem = true; }); bg.push({ parts: p, silent: true }); work(); } }
  return isNew;
}
/** a name of a bot or of the viewer simulation (a test of this speech system): once per name; the sound is made in advance (and spoken, when switched on) and kept in the folder stimme/test */
const botSeen = new Set(), simSeen = new Set(), botThanksSeen = new Set(); let lastSim = 0;
function botName(raw, isBot = false) {
  if (!H) return false; const o = opts();
  if (isBot && !o.botsOn) return false;
  const n = cleanName(raw, o.voiceBlock), k = n.toLowerCase(); if (!n) return false;
  if (isBot && o.voiceBotThanks && !botThanksSeen.has(k) && module.exports.followThanks(true, n)) { botThanksSeen.add(k); H.send('voice-status', 'Folgen-Dank für Bot: ' + n); }
  if (!o.voiceBots || botSeen.has(k)) return false; botSeen.add(k);
  const p = greetParts(n), pi = p.indexOf(nameOf(p)); p[pi] = { ...p[pi], test: true };
  if (o.voiceBotsSpeak) return say(p, 'botGreeting');
  if (bg.length < 60 && !readCache(p[pi].key, true)) { bg.push({ parts: [p[pi]], silent: true }); work(); }
  return true;
}
function dirStat(d) { let files = 0, bytes = 0; try { for (const x of fs.readdirSync(d)) { const p = path.join(d, x); try { const st = fs.statSync(p); if (st.isFile()) { files++; bytes += st.size; } } catch { /* gone */ } } } catch { /* no folder */ } return { files, bytes }; }
function testInfo() { const raw = dirStat(testDir()), vars = dirStat(path.join(testDir(), 'varianten')), wav = dirStat(path.join(testDir(), 'wav')); return { files: raw.files, bytes: raw.bytes, variants: (() => { try { return fs.readdirSync(path.join(testDir(), 'varianten')).filter(f => /\.pcm$/.test(f)).length; } catch { return 0; } })(), variantBytes: vars.bytes, wavs: wav.files }; }
/** the name sound the game uses is a copy of the chosen variant: after the raw sounds are deleted, it is made again from the chosen variants */
function restoreChosen() { const ch = readChoices(); let n = 0; for (const [sl, k] of Object.entries(ch)) { try { const p = fs.readFileSync(path.join(varDir(), sl + '_' + k + '.pcm')); if (p.length) { writeCache('g4-' + sl, p, true); n++; } } catch { /* variant gone */ } } return n; }
/** withVariants false: only the raw sounds of the bots go (the chosen variants stay and are put back in place); true: everything including the three variants of every name and the choice */
async function testClear(withVariants) {
  simSeen.clear(); botSeen.clear(); let n = 0, i = 0;
  try { for (const x of fs.readdirSync(testDir())) { if (!withVariants && (x === 'varianten' || x === 'wav')) continue; try { await fs.promises.rm(path.join(testDir(), x), { recursive: true, force: true }); n++; } catch { /* in use */ } if (++i % 10 === 0) await new Promise(r => setTimeout(r, 0)); } } catch { /* no folder */ }
  if (!withVariants) restoreChosen();
  return n;
}
let idle = false, idleKnown = false, filling = false, stopT = null;
const voiceOn = () => { const o = opts(); return !!(o.voiceFollow || o.voiceCountries || o.voiceThanksFollow || o.voiceBots || o.voiceBack); };
/** a throw-away sentence: the first request after the start is slow (the model wakes up), so it is asked once beforehand */
let pinged = 0;
function ping() { if (!voiceOn() || Date.now() - pinged < 120000) return; pinged = Date.now(); generate('Hello there, how are you today?').then(p => H.send('voice-status', p ? 'Sprachserver aufgewärmt' : 'Sprachserver nicht erreichbar')); }
/** in the waiting time everything that is still missing is made: the fixed half, the names that were seen, the countries (stops at once when a game starts) */
async function idleFill() {
  if (filling || opts().voiceIdleFill === false || !voiceOn()) return; filling = true;
  try {
    for (let i = 0; i < 70 && idle && !(await serverUp()); i++) await new Promise(r => setTimeout(r, 3000));      // (the server may be starting: wait for it)
    if (!idle) return;
    let countries = []; try { countries = opts().voiceCountries ? H.countries() : []; } catch { /* none */ }
    const items = (outroOn() ? [] : [tail()]).concat([{ text: 'Hi friend, great to see you!', key: gkey('') }]);
    for (const v of Object.values(loadKnown())) { const np = nameOf(greetParts(v.n)); items.push({ text: np.text, key: np.key }); }
    if (opts().voiceBack !== false) for (const v of Object.values(loadKnown())) for (const tpl of backList()) { const p = backParts(tpl, v.n); items.push({ text: p[0].text, key: p[0].key }); }
    if (introOn('country')) { for (const c of countries) items.push({ key: countryNameKey(c.id), text: c.name + '.' }); } else for (const tpl of tplList()) for (const c of countries) items.push({ key: countryKey(c.id, tpl), text: countryText(c.name, tpl) });
    let made = 0;
    for (const it of items) {
      if (!idle) break; while (busy || queue.length || pauseFill) { await new Promise(r => setTimeout(r, 400)); if (!idle) break; } if (!idle) break;
      if (readCache(it.key)) continue;
      const pcm = await makeSound(it.text, +opts().voiceTakes || 3, it.key); if (pcm && pcm.length) { writeCache(it.key, pcm); made++; } else break;
    }
    if (made) H.send('voice-status', 'Im Wartezustand vorab erzeugt: ' + made + ' Töne');
  } finally { filling = false; }
}
function say(parts, kind, countryToken, oldOnly) {
  if (kind === 'greet' && opts().modOn === true && !parts.some(p => p.follow)) return false;      // (the Inworld moderator welcomes new viewers itself: no second welcome. The thanks for a follow is something else and is spoken)
  if (!oldOnly && sayNew(parts, kind, countryToken, germanOnly() ? null : () => say(parts, kind, countryToken, true))) return true;
  if (!oldOnly && !igOn()) return false;      // the In-Game moderator is off: the old voice makes nothing
  const cachedAll = parts.every(p => p.pcm || (p.key && readCache(p.key, p.test)));
  if (queue.length >= MAX_QUEUE || (kind === 'country' && (queue.length >= (cachedAll ? 3 : 2) || (busy && !cachedAll)))) return false;      // (a country name that is already saved is cheap: it is not dropped only because the server is busy)      // (nothing piles up: when it is too much, the new one is dropped)
  { const fx = parts.find(p => p.fixed); if (kind === 'greet' && parts.length > 1 && fx && fx.key && !readCache(fx.key)) queue.push({ parts: [fx], silent: true }); }      // (the fixed half is not saved yet: it is made first, so there is no gap later)
  queue.push({ parts, kind, countryToken, at: Date.now() }); work(); return true;
}
// ---- the sound library: rows of texts with three recorded variants each (introductions, closing sentences, country introductions; the bot names live in their own files) ----
const LIB = { intro: { max: 30, key: 'g1-x' }, outro: { max: 10, key: 'g2-x' }, cintro: { max: 10, key: 'c-x' }, follow: { max: 10, key: 'f-x' } };
const LIB_DEFAULTS = {
  intro: ['Hi there,', 'Hey there,', 'Welcome,', 'Hello and welcome,', 'Great to see you,', 'Hi friend,', 'Look who is here,', 'Welcome to the game,', 'Nice to meet you,', 'Hello,'],
  outro: ['Great to see you, thank you for being here.', 'Welcome to the game, have fun.', 'So glad you joined us today.', 'Thanks for being here, good luck.'],
  cintro: ['And the country is', 'Now we are looking at', 'Here comes', 'Next stop is'],
  follow: ['Thank you for following the channel!', 'Thanks for the follow, welcome to the game!', 'Welcome aboard, and thanks for following!', 'Thanks for joining the channel!', 'Thank you for following and supporting the stream!']
};
const libDir = kind => path.join(H.dir('stimme'), 'bausteine', kind);
const libIdx = kind => path.join(libDir(kind), 'index.json');
const newRow = t => ({ id: 'r' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36), text: t, use: false, chosen: 0, bad: {} });
function libRead(kind) {
  const r = safe.readJson(libIdx(kind)); let idx = r.data && Array.isArray(r.data.rows) ? r.data : null;
  if (!idx) {      // no file yet: the example lines are created; damaged and no backup: the example lines are only kept in memory, the damaged file stays untouched until the user changes something
    idx = { v: 2, rows: (LIB_DEFAULTS[kind] || []).map(newRow) }; if (kind === 'outro' && idx.rows[0]) idx.rows[0].text = tplB();
    if (r.status === 'missing') libWrite(kind, idx); else return idx;
  }
  if (idx.v !== 2) { idx.v = 2; for (const r of idx.rows) if (r.chosen) r.use = true; libWrite(kind, idx); }      // (once: a chosen variant means the row is in the game)
  return idx;
}
function libWrite(kind, idx) { try { safe.writeJson(libIdx(kind), idx); } catch (e) { dataFail('Die Sprachbausteine', e); } }
const libFile = (kind, id, k) => path.join(libDir(kind), id + '_' + k + '.pcm');
const libPcm = (kind, id, k) => { try { const b = fs.readFileSync(libFile(kind, id, k)); return b.length ? b : null; } catch { return null; } };
const libMs = (kind, id) => [1, 2, 3].map(k => { const p = libPcm(kind, id, k); return p ? msOf(p) : 0; });
/** the sounds the game may use: rows that are switched on and have a chosen variant */
function libChosen(kind, scene = 'points') {
  let idx; try { idx = libRead(kind); } catch { return []; } const out = [];
  for (const r of idx.rows) { if (!(scene === 'tour' && kind === 'cintro' ? r.tour : r.use) || !r.chosen) continue; const p = libPcm(kind, r.id, r.chosen); if (p) p.t = r.text; if (p) out.push({ id: r.id, label: r.text, pcm: p, weight: Math.max(1, Math.min(100, Number(r.weight) || 100)) }); }
  return out;
}
const libMem = {};
function libChosenCached(kind, scene = 'points') { const key = kind + ':' + scene; let st = null; try { st = fs.statSync(libIdx(kind)).mtimeMs; } catch { return []; } const m = libMem[key]; if (m && m.st === st && Date.now() - m.at < 5000) return m.list; const list = libChosen(kind, scene); libMem[key] = { st, at: Date.now(), list }; return list; }
const clearLibMem = kind => { delete libMem[kind + ':points']; delete libMem[kind + ':tour']; };
const introLoad = (kind, scene = 'points') => libChosenCached(kind === 'country' ? 'cintro' : 'intro', scene);
const outroOn = () => opts().voiceIntroOn !== false && libChosenCached('outro').length > 0;
const outroPick = () => { const l = libChosenCached('outro'); return l.length ? l[Math.floor(Math.random() * l.length)].pcm : null; };
const tailPart = () => (outroOn() ? { text: '(Schlusssatz)', pcm: outroPick(), fixed: true } : tail());
const introCount = (kind, scene) => { try { return introLoad(kind, scene).length; } catch { return 0; } };
const introOn = (kind, scene) => opts().voiceIntroOn !== false && introCount(kind, scene) > 0;
function weightedPick(rows, random = Math.random) { if (!rows.length) return null; let n = random() * rows.reduce((sum, r) => sum + r.weight, 0); for (const r of rows) { n -= r.weight; if (n < 0) return r; } return rows[rows.length - 1]; }
const introPick = (kind, scene = 'points') => { const l = introLoad(kind, scene); if (!l.length) return null; const pick = kind === 'country' ? weightedPick(l) : l[Math.floor(Math.random() * l.length)]; return pick.pcm; };
const nameKey4 = n => 'g4-' + slug(n);
const countryNameKey = id => 'cn-' + id;
const greetParts = n => {
  if (!n) return [{ text: 'Hi friend, great to see you!', key: gkey('') }];
  const o = opts(), parts = [];
  if (o.voicePartIntro !== false && introOn('greet')) parts.push({ text: '(Einleitung)', pcm: introPick('greet') });
  const useName = o.voicePartIntro === false || introOn('greet');
  parts.push(useName ? { text: n + '!', key: nameKey4(n), nameKey: true } : { text: tplA().replace(/\{name\}/gi, n), key: gkey(n), nameKey: true });
  if (o.voicePartOutro !== false) parts.push(tailPart());
  return parts;
};
const nameOf = ps => ps.find(p => p.nameKey) || ps[0];
// ---- the speech server (a Python program of its own) can be started and stopped from the settings ----
let srv = null, srvWatch = null;
let srvState = { state: 'off', since: 0, message: '' };
function reportSrv(state, message = '') { srvState = { state, since: state === 'starting' ? (srvState.state === 'starting' ? srvState.since : Date.now()) : 0, message }; if (H) H.send('voice-server-state', srvState); }
// srv is the process that was started here.
const serverDir = () => { const o = String(opts().voiceServerDir || '').trim(); return o || path.resolve(H.base(), '..', 'VibeVoice'); };
async function serverUp() { return (await module.exports.check()).ok; }
let serverStarting = null, serverGeneration = 0, autoRetryTimer = null, autoRetries = 0;
function retryAutoServer() { clearTimeout(autoRetryTimer); if (!opts().voiceServerAuto || autoRetries >= 3) return; const gen=serverGeneration; autoRetryTimer=setTimeout(() => { if (gen !== serverGeneration || !opts().voiceServerAuto || srv) return; autoRetries++; serverStart().catch(()=>{}); }, 5000); }
function serverStart() { if (serverStarting) return serverStarting; reportSrv('starting'); const gen = serverGeneration; serverStarting = serverStartImpl(gen).then(r => { if (!r.ok && gen === serverGeneration) reportSrv('error', r.msg); return r; }).catch(e => { if (gen === serverGeneration) reportSrv('error', e.message); throw e; }).finally(() => { serverStarting = null; }); return serverStarting; }
async function serverStartImpl(gen) {
  const up = await serverUp(); if (gen !== serverGeneration) return { ok: false, msg: 'Start abgebrochen.' };
  if (up) { autoRetries = 0; reportSrv('on'); return { ok: true, msg: 'Der Sprachserver läuft schon.' }; }
  if (srv) return { ok: true, msg: 'Der Sprachserver wird gerade gestartet ...' };
  const dir = serverDir(), py = path.join(dir, '.venv', 'Scripts', 'python.exe'), script = path.join(dir, 'demo', 'vibevoice_realtime_demo.py');
  if (!fs.existsSync(py) || !fs.existsSync(script)) return { ok: false, msg: 'Server nicht gefunden in: ' + dir + ' (Ordner „VibeVoice“ mit .venv)' };
  let port = '3000'; try { port = new URL(base().replace(/^ws/, 'http')).port || '3000'; } catch { /* default */ }
  let out = 'ignore'; try { out = fs.openSync(path.join(dir, 'server.log'), 'w'); } catch { /* no log */ }
  srv = cp.spawn(py, [script, '--model_path', 'microsoft/VibeVoice-Realtime-0.5B', '--device', 'cuda', '--port', port], { cwd: dir, windowsHide: true, stdio: ['ignore', out, out] });
  const child = srv;
  child.on('exit', () => { if (srv !== child) return; srv = null; if (srvState.state !== 'error') reportSrv('off', 'Der Sprachserver wurde beendet'); H.send('voice-status', 'Der Sprachserver wurde beendet'); retryAutoServer(); });
  child.on('error', e => { if (srv !== child) return; srv = null; reportSrv('error', e && e.message || String(e)); H.send('voice-status', 'Der Sprachserver ließ sich nicht starten: ' + (e && e.message || e)); retryAutoServer(); });
  H.send('voice-status', 'Sprachserver startet, das Modell wird geladen (2 bis 3 Minuten beim ersten Mal) ...');
  clearInterval(srvWatch); let n = 0;
  srvWatch = setInterval(async () => { n++; if (!srv) { clearInterval(srvWatch); return; } if (await serverUp()) { clearInterval(srvWatch); autoRetries = 0; reportSrv('on'); H.send('voice-status', 'Sprachserver läuft'); ping(); } else if (n > 100) { clearInterval(srvWatch); reportSrv('error', 'Der Sprachserver antwortet nach 5 Minuten noch nicht'); H.send('voice-status', 'Der Sprachserver antwortet nach 5 Minuten noch nicht (siehe VibeVoice\\server.log)'); } else if (n % 5 === 0) H.send('voice-status', 'Sprachserver startet ... (' + n * 3 + ' s)'); }, 3000);
  return { ok: true, msg: 'Sprachserver wird gestartet ...' };
}
/** the python process that listens on the server port (also when the server was started by hand): only a python program is ever ended */
function pidOnPort(port) {
  try {
    const out = cp.spawnSync('netstat', ['-ano', '-p', 'tcp'], { windowsHide: true, encoding: 'utf8' }).stdout || '';
    for (const line of out.split(/\r?\n/)) { const m = /^\s*TCP\s+\S+:(\d+)\s+\S+\s+LISTENING\s+(\d+)/i.exec(line); if (m && m[1] === String(port)) { const pid = m[2], t = cp.spawnSync('tasklist', ['/FI', 'PID eq ' + pid, '/FO', 'CSV', '/NH'], { windowsHide: true, encoding: 'utf8' }).stdout || ''; if (/python/i.test(t)) return pid; } }
  } catch { /* none */ }
  return null;
}
const serverPort = () => { try { return new URL(base().replace(/^ws/, 'http')).port || '3000'; } catch { return '3000'; } };
function serverStop() {
  serverGeneration++; clearTimeout(autoRetryTimer); autoRetries=0; reportSrv('off'); clearInterval(srvWatch); let did = false;
  if (srv && srv.pid) { try { cp.spawnSync('taskkill', ['/PID', String(srv.pid), '/T', '/F'], { windowsHide: true }); } catch { /* gone */ } srv = null; did = true; }
  const pid = pidOnPort(serverPort()); if (pid) { try { cp.spawnSync('taskkill', ['/PID', pid, '/T', '/F'], { windowsHide: true }); did = true; } catch { /* gone */ } }
  return did ? { ok: true, msg: 'Sprachserver beendet.' } : { ok: false, msg: 'Es läuft kein Sprachserver (auf Port ' + serverPort() + ').' };
}
let freeVoiceLast = null;
const freeVoiceMemory = new Map();
function freeVoiceCacheKey(text) {
  const settings = opts();
  return crypto.createHash('sha256').update(JSON.stringify({version:1, text, voice:settings.voiceName || '', quality:quality('free-text').name, server:base(), serverDir:settings.voiceServerDir || ''})).digest('hex');
}
function freeVoiceCacheFile(key) { return path.join(H.dir('stimme'), 'freitext-abschnitte', key + '.pcm'); }
function freeVoiceCacheRead(key) {
  const memory = freeVoiceMemory.get(key); if (memory) return memory;
  try { const pcm = fs.readFileSync(freeVoiceCacheFile(key)); if (pcm.length >= 2 && pcm.length % 2 === 0) { freeVoiceMemory.set(key, pcm); return pcm; } } catch { /* no saved section */ }
  return null;
}
function freeVoiceCacheWrite(key, pcm) {
  freeVoiceMemory.set(key, pcm);
  const file = freeVoiceCacheFile(key), temp = file + '.' + process.pid + '.tmp';
  try {
    fs.mkdirSync(path.dirname(file), {recursive:true});
    if (fs.existsSync(file) && fs.statSync(file).size >= 2) return true;
    fs.writeFileSync(temp, pcm);
    fs.renameSync(temp, file);
    return true;
  } catch {
    try { fs.unlinkSync(temp); } catch { /* no temporary file */ }
    return false;
  }
}
// Keep every word in order while limiting each synthesis request to a short utterance.
function freeVoiceSegments(text) {
  const sentences = [];
  const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter(undefined, {granularity:'sentence'}) : null;
  for (const paragraph of text.split(/\r?\n+/)) {
    const line = paragraph.trim(); if (!line) continue;
    if (segmenter) sentences.push(...Array.from(segmenter.segment(line), item => item.segment.trim()).filter(Boolean));
    else sentences.push(...(line.match(/[^.!?]+(?:[.!?]+|$)/g) || [line]).map(item => item.trim()).filter(Boolean));
  }
  const result = [];
  for (const sentence of sentences) {
    let current = '', count = 0;
    for (const word of sentence.split(/\s+/).filter(Boolean)) {
      if (word.length > 120) throw new Error('Ein Wort ist länger als 120 Zeichen. Bitte kürze es für die Sprachausgabe.');
      if (current && (count >= 8 || current.length + word.length + 1 > 75)) { result.push(current); current = ''; count = 0; }
      current += (current ? ' ' : '') + word; count++;
    }
    if (current) result.push(current);
  }
  return result;
}
module.exports = {
  /** for tools/pack-voice.js: the saved recordings for the phone version, finished like for playback */
  _setHost(h) { H = h; },
  _mobile: () => ({ finish: finishPcm, readCache, countrySelected, countryVariantPcm, libChosen, readChoices, botVarRead, slug, cleanName, loadKnown, gkey, tail, nameKey4, countryKey, tplList }),
  makeSound, score, analyze, _weightedPick: weightedPick, serverStart, serverStop, serverState: () => ({ ...srvState }), serverStopQuiet() { try { if (srv || pidOnPort(serverPort())) serverStop(); } catch { /* quitting */ } }, serverStartedHere: () => !!srv,
  /** at the start of the program: the server is started when the speech output is on (switch in the settings) */
  autoStart() { const o = opts(); if (o.voiceServerAuto) serverStart().then(r => { if (!r.ok) H.send('voice-status', r.msg); }).catch(e => H.send('voice-status', 'Sprachserver-Autostart fehlgeschlagen: ' + e.message)); },
  /** a line for the log file stimme/protokoll.txt (so a test can be evaluated afterwards) */
  note(text) { logLine(text); },
  init(h) { H = h; { const send0 = H.send; H.send = (c, d) => { try { if (c === 'voice-status') logLine(String(d)); else if (c === 'voice-log') logLine('[' + d.kind + '] ' + (d.name || d.text || '') + (d.sec ? '  ' + d.sec.toFixed(1) + ' s' : '')); } catch { /* the log is optional */ } return send0(c, d); }; logLine('=== Programmstart ==='); } setTimeout(() => { try { module.exports.autoStart(); } catch { /* optional */ } }, 4000); setTimeout(() => { try { ping(); warm(); } catch { /* optional */ } }, 8000); },
  /** the game says: nothing is going on (title picture, optimisation run, waiting for the first country name) or a game runs again */
  setIdle(on) {
    if (!on && idle) { gameStart = Date.now(); seenGame.clear(); backWait.clear(); }      // (the waiting state ends: a new game begins)
    idle = !!on; idleKnown = true; const o = opts();
    if (o.voiceServerAuto) { clearTimeout(stopT); if (!srv && !serverStarting) module.exports.autoStart(); }
    else if (idle) { clearTimeout(stopT); if (o.voiceServerWaitingOnly && voiceOn()) serverStart().then(r => { if (!r.ok) H.send('voice-status', r.msg); }).catch(e => H.send('voice-status', 'Sprachserver konnte nicht starten: ' + e.message)); try { ping(); } catch { /* optional */ } idleFill(); }
    else if (o.voiceServerWaitingOnly) { clearTimeout(stopT); stopT = setTimeout(() => { if (!idle) { const r = serverStop(); if (r.ok) H.send('voice-status', 'Spiel läuft: der Sprachserver wurde beendet (gibt Grafikspeicher frei)'); } }, 6000); }
  },
  warm, noteName, botName, testInfo, testClear, _badSound: badSound, _analyze: analyze, _trim: trimSilence,
  knownCount() { return Object.keys(loadKnown()).length; },
  /** deletes all saved voice sounds (not the list of names and not the bot test sounds) */
  async clearSaved(mode) {      // mode: 'names' (or true) = only the sounds of the names, 'countries' = only the countries, otherwise all (in small steps: the program never stands still)
    let n = 0; const d = H.dir('stimme'); let files = []; try { files = fs.readdirSync(d); } catch { return 0; }
    const pick = f => /\.pcm$/i.test(f) && (mode === true || mode === 'names' ? (/^g[134]-/.test(f) && !/newfriend/.test(f)) : mode === 'countries' ? /^cn?-/.test(f) : true);
    const list = files.filter(pick); let i = 0;
    for (const f of list) { try { await fs.promises.unlink(path.join(d, f)); n++; } catch { /* in use */ } if (++i % 10 === 0) { H.send('voice-status', 'Lösche ' + i + ' von ' + list.length + ' ...'); await new Promise(r => setImmediate(r)); } }
    return n;
  },
  /** looks at all saved sounds and deletes the given share with the highest pitch peaks (such sounds are the ones that "tip over"); they are made again at the next pre-generation (in small steps with progress, so the program stays usable) */
  async scanSaved(percent) {
    const d = H.dir('stimme'), rows = []; let skipped = 0, i = 0; const files = fs.readdirSync(d).filter(f => /\.pcm$/i.test(f));
    for (const f of files) { try { const a = analyze(await fs.promises.readFile(path.join(d, f))); if (a) rows.push({ f, bad: a.hi + 0.3 * a.jump, hi: a.hi }); else skipped++; } catch { skipped++; } if (++i % 8 === 0) { H.send('voice-status', 'Prüfe ' + i + ' von ' + files.length + ' ...'); await new Promise(r => setImmediate(r)); } }
    rows.sort((p, q) => q.bad - p.bad); const n = Math.max(0, Math.round(rows.length * Math.min(50, Math.max(0, +percent || 10)) / 100)); let del = 0;
    for (const r of rows.slice(0, n)) { try { await fs.promises.unlink(path.join(d, r.f)); del++; } catch { /* in use */ } }
    logLine('Prüfung der gespeicherten Töne: ' + rows.length + ' geprüft, ' + del + ' mit den höchsten Spitzen gelöscht'); return { checked: rows.length, deleted: del };
  },
  /** a viewer from an earlier game writes: "Welcome back, {name}!" (once per game; a different sentence each time from the saved ones) */
  back(raw) {
    const o = opts(); if (o.voiceBack === false) return false;
    const n = cleanName(raw, o.voiceBlock); if (!n || !backWait.has(n.toLowerCase())) return false; backWait.delete(n.toLowerCase());
    const have = backList().filter(t => readCache(backKey(t, n))); if (!have.length) return false;      // (no sound yet: it is made in the waiting time)
    const tpl = have[Math.floor(Math.random() * have.length)]; logLine('Willkommen zurück: ' + n);
    return say(backParts(tpl, n), 'greet');
  },
  clearKnown() { known = {}; saveKnownSoon(); return 0; },
  /** a real viewer named a valid country for the first time in this program run: new = the whole greeting, known from an earlier game = "welcome back" */
  hello(raw) {
    const o = opts(); if (!o.voiceFollow) return false; const n = cleanName(raw, o.voiceBlock); if (!n) return false; const id = n.toLowerCase();
    if (helloDone.has(id)) return false; helloDone.add(id);
    if (backWait.has(id) && o.voiceBack !== false && module.exports.back(raw)) return true;
    return module.exports.greet(raw);
  },
  /** a new follower: "Welcome {name}!" (only the name is made new) + "Thank you for being here!" (saved) (once per name and program run) */
  greet(name) {
    const o = opts(); if (!o.voiceFollow) return false;
    const n = cleanName(name, o.voiceBlock), k = (n || '#').toLowerCase(); if (n && greeted.has(k)) return false; if (n) greeted.add(k);
    const parts = greetParts(n);
    if (n && o.voiceLiveGen !== true && !readCache(nameOf(parts).key)) {      // the name is new and has no sound yet: it is kept for the waiting time, now only the saved general greeting is spoken
      noteName(name); return say(greetParts(''), 'greet');
    }
    return say(parts, 'greet');
  },
  /** a real TikTok follow: speak one of the selected, saved thank-you variants */
  followThanks(bot = false, name = '') {
    const o = opts(); if ((!bot && o.voiceThanksFollow === false) || o.voiceIntroOn === false) return false;
    const rows = libChosenCached('follow'); if (!rows.length) return false;
    const pick = rows[Math.floor(Math.random() * rows.length)], parts = [];
    if (bot && name) {
      const n = cleanName(name, o.voiceBlock), choice = readChoices()[slug(n)], pcm = choice && botVarRead(n, choice);
      if (pcm) parts.push({ text: n, pcm });
      else H.send('voice-status', 'Kein ausgewählter Namens-Ton für Bot ' + n + '; Folgen-Dank wird ohne Namen abgespielt.');
    }
    parts.push({ text: pick.label, pcm: pick.pcm, follow: true });
    logLine('Follower-Dank' + (bot && name ? ' für ' + name : '') + ': ' + pick.label);
    if (bot && germanOnly()) return say([...(cleanName(name, o.voiceBlock) ? [{ text: cleanName(name, o.voiceBlock) + '!' }] : []), { text: pick.label }], 'botThanks');      // (German: name and thanks from the German recordings; one joined sound has no text to translate)
    if (bot) return say([{ text: name + ': ' + pick.label, pcm: Buffer.concat(parts.map(p => finishPcm(p.pcm))) }], 'botThanks');
    return say(parts, 'greet');
  },
  freeSpeak(text) {
    const sentence = String(text || '').trim();
    if (!sentence || sentence.length > 1000) return Promise.resolve({ok:false, message:'Bitte einen Text mit höchstens 1000 Zeichen eingeben.'});
    return libRun(async () => {
      pauseFill = true;
      try {
        let parts;
        try { parts = freeVoiceSegments(sentence); } catch (error) { return {ok:false, message:error.message}; }
        if (!parts.length) return {ok:false, message:'Bitte zuerst einen Text eingeben.'};
        const keys = parts.map(freeVoiceCacheKey);
        const cached = keys.map(freeVoiceCacheRead);
        if (cached.some(pcm => !pcm)) {
          const check = await module.exports.check(5000);
          if (!check.ok) return {ok:false, resume:true, message:'Sprachserver nicht erreichbar. Bereits erzeugte Abschnitte bleiben erhalten. Bitte Server starten und weiter versuchen.'};
          await waitFree();
          if (genActive > 0) return {ok:false, resume:true, message:'Der Sprachserver ist noch beschäftigt. Bereits erzeugte Abschnitte bleiben erhalten. Bitte weiter versuchen.'};
        }
        const sounds = []; let unsaved = false, reused = 0;
        for (let i = 0; i < parts.length; i++) {
          if (freeVoiceCacheKey(parts[i]) !== keys[i]) return {ok:false, resume:true, message:'Stimme oder Server wurde geändert. Bitte erneut auf „Weiter erzeugen“ klicken.'};
          let pcm = cached[i] || freeVoiceCacheRead(keys[i]);
          if (pcm) { reused++; H.send('voice-free-progress', {current:i + 1, total:parts.length, cached:true}); }
          else {
            for (let attempt = 1; attempt <= 3 && !pcm; attempt++) {
              H.send('voice-free-progress', {current:i + 1, total:parts.length, attempt});
              pcm = await generate(parts[i], 2, 'free-text', {strictClose:true});
              if (!pcm && attempt < 3) await new Promise(resolve => setTimeout(resolve, 1500));
            }
            if (freeVoiceCacheKey(parts[i]) !== keys[i]) return {ok:false, resume:true, message:'Stimme oder Server wurde geändert. Bitte erneut auf „Weiter erzeugen“ klicken.'};
            if (!pcm || !pcm.length) return {ok:false, resume:true, message:'Teil ' + (i + 1) + ' von ' + parts.length + ' konnte auch nach drei Versuchen nicht erzeugt werden. Bereits erzeugte Abschnitte bleiben ' + (unsaved ? 'bis zum Schließen des Spiels' : 'gespeichert') + '. Klicke auf „Weiter erzeugen“.'};
            if (!freeVoiceCacheWrite(keys[i], pcm)) unsaved = true;
          }
          if (sounds.length) sounds.push(Buffer.alloc(Math.round(RATE * 0.2) * 2));
          sounds.push(trimSilence(pcm));
        }
        freeVoiceLast = Buffer.concat(sounds);
        playPcm(freeVoiceLast);
        return {ok:true, parts:parts.length, reused, unsaved};
      } finally { pauseFill = false; }
    });
  },
  freeReplay() {
    if (!freeVoiceLast) return {ok:false, message:'Bitte zuerst einen Satz erzeugen.'};
    playPcm(freeVoiceLast); return {ok:true};
  },
  newVoiceTexts(ids, lang) { return newVoiceTexts(ids, lang); },
  newVoiceGroups(lang) { return newVoiceGroups(lang).map(g => ({ id: g.id, label: g.label, texts: g.texts })); },
  testGreet(name) { return say(greetParts(cleanName(name, opts().voiceBlock)), 'greet'); },
  /** a country name (fixed text: the sound is made once and kept in the folder "stimme") */
  country(id, name, bot = false, countryToken, scene = 'points', short = false) {      // short: much is going on, only the name
    if (!opts().voiceCountries) return false;
    const tour = scene === 'tour'; if (tour && (opts().voicePartCountry === false || !introOn('country', 'tour'))) return false;
    const kind = bot ? 'botCountry' : 'country', chosen = countrySelected(id), namePcm = chosen && countryVariantPcm(id, chosen);
    const withIntro = !short && opts().voicePartCountry !== false;
    if (newVoice.on()) {      // introduction and name from the saved recordings of the new voice
      let rows = []; try { rows = libRead('cintro').rows.filter(r => (tour ? r.tour : r.use) && newVoice.get(r.text)).map(r => ({ text: r.text, weight: Math.max(1, Number(r.weight) || 100) })); } catch { rows = []; }
      const wanted = withIntro && introOn('country', tour ? 'tour' : 'points'), row = wanted ? weightedPick(rows) : null;
      if (sayNew((row ? [{ text: row.text }] : []).concat({ text: name + '.' }), kind, countryToken)) return true;      // (no recorded introduction: the name alone)
    }
    if (germanOnly()) return false;
    const prefix = withIntro && introOn('country', tour ? 'tour' : 'points') ? introPick('country', tour ? 'tour' : 'points') : null;
    if (namePcm) { const pcm = prefix ? Buffer.concat([finishPcm(prefix), finishPcm(namePcm)]) : namePcm; H.toGame('ctl', {type:'voice', kind, countryToken, pcm: prefix ? pcm : finishPcm(pcm), rate:RATE, vol:vol()}); return true; }
    if (!withIntro) return say([{text:name+'.',key:countryNameKey(id)}], kind, countryToken);
    if (prefix) return say([{text:'(Ländereinleitung)',pcm:prefix},{text:name+'.',key:countryNameKey(id)}], bot ? 'botCountryParts' : 'countryParts', countryToken);
    const tpls=tplList(), have=tpls.filter(t=>readCache(countryKey(id,t)));
    if (have.length) { const pool=have.length>1?have.filter(t=>t!==lastTpl[id]):have, tpl=pool[Math.floor(Math.random()*pool.length)]; lastTpl[id]=tpl; return say([{text:countryText(name,tpl),pcm:readCache(countryKey(id,tpl))}],kind,countryToken); }
    const tpl=tpls[Math.floor(Math.random()*tpls.length)]; return say([{text:countryText(name,tpl),key:countryKey(id,tpl)}],kind,countryToken);
  },
  takesTest(kind, name, text, mode) {
    const o = opts(), nm = cleanName(name, o.voiceBlock) || 'Anna', free = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 200), m = ['quality', 'random', 'punct', 'cfg', 'voice'].includes(mode) ? mode : 'quality';
    const std = kind === 'country' ? countryText('Brazil', tplList()[0]) : tplA().replace(/\{name\}/gi, nm);
    return takesTest(free || std, kind === 'country' ? countryKey('BR', tplList()[0]) : gkey(nm), m);      // (only a listening sample: nothing is saved as a sound)
  },
  /** plays one version of the last listening test again */
  async intro(op, a, b, c, d) {
    if (op === 'botExport') return exportBotWav(Array.isArray(a) ? a : []);
    if (op === 'countryList') return countryVariantList();
    if (op === 'countryMake') return libRun(async () => { pauseFill = true; try { await waitFree(); return await countryVariantMake(a, b); } finally { pauseFill = false; } });
    if (op === 'countryMissing') return libRun(countryVariantsMissing);
    if (op === 'countryPlay') { const pcm = countryVariantPcm(a, +b); if (!pcm) return fail('Diese Variante ist noch nicht vorhanden.'); playPcm(pcm); return {ok:true,ms:msOf(pcm)}; }
    if (op === 'countryChoose') return countryVariantChoose(a, +b);
    if (op === 'lib') return libList(a, b);
    if (op === 'libMake') return libRun(async () => { pauseFill = true; try { await waitFree(); const r = await libMakeOne(a, b, +c); return r; } finally { pauseFill = false; } });
    if (op === 'libMissing') return libRun(() => libMissing(a, b, c, false));
    if (op === 'libBad') return libRun(() => libMissing(a, b, c, true));
    if (op === 'libCancel') { libTok++; return true; }
    if (op === 'libPlay') return libPlayRow(a, b, +c);
    if (op === 'libChoose') return libChooseRow(a, b, +c);
    if (op === 'libTourUse' && a === 'cintro') { const idx = libRead(a), r = idx.rows.find(x => x.id === b); if (!r || (!!c && !(r.chosen && libPcm(a, r.id, r.chosen)))) return {ok:false}; r.tour = !!c; libWrite(a, idx); clearLibMem(a); return {ok:true}; }
    if (op === 'libWeight' && a === 'cintro') { const idx = libRead(a), r = idx.rows.find(x => x.id === b); if (!r || !Number.isFinite(+c)) return { ok: false }; r.weight = Math.max(1, Math.min(100, Math.round(+c))); libWrite(a, idx); clearLibMem(a); return { ok: true }; }
    if (op === 'libUse') { const idx = libRead(a), r = idx.rows.find(x => x.id === b); if (r) { r.use = !!c; libWrite(a, idx); clearLibMem(a); } return { ok: true }; }
    if (op === 'libRename') { const nn = cleanName(b, opts().voiceBlock); if (!nn) return fail('Der Name ist leer oder gesperrt (Sperrliste).'); dropNameFiles(a); return { ok: true, name: nn }; }
    if (op === 'summary') return summaryLib();
    if (op === 'libText' && a === 'name') { const nn = cleanName(c, opts().voiceBlock); if (!nn) return fail('Der Name ist leer oder gesperrt.'); const ex = readExtra(), i = ex.indexOf(String(b)); if (i < 0) return { ok: false }; if (ex.some((x, j) => j !== i && x.toLowerCase() === nn.toLowerCase())) return fail('Diesen Namen gibt es schon.'); dropNameFiles(b); ex[i] = nn; writeExtra(ex); return { ok: true, name: nn }; }
    if (op === 'libAdd' && a === 'name') { const ex = readExtra(); let t = cleanName(b, opts().voiceBlock) || 'Alex'; while (ex.some(x => x.toLowerCase() === t.toLowerCase())) t += 'a'; if (ex.length >= 30) return fail('Mehr Namen gehen nicht (höchstens 30 eigene).'); ex.push(t); writeExtra(ex); return { ok: true, id: t }; }
    if (op === 'libDel' && a === 'name') { dropNameFiles(b); writeExtra(readExtra().filter(x => x !== String(b))); return { ok: true }; }
    if (op === 'libText') { const idx = libRead(a), r = idx.rows.find(x => x.id === b); if (!r) return { ok: false }; const t = String(c || '').slice(0, 200); if (t !== r.text) { r.text = t; r.use = false; r.chosen = 0; r.bad = {}; for (let k = 1; k <= 3; k++) { try { fs.unlinkSync(libFile(a, b, k)); } catch { /* none */ } } libWrite(a, idx); clearLibMem(a); } return { ok: true }; }
    if (op === 'libAdd') { const idx = libRead(a); if (idx.rows.length >= (LIB[a] ? LIB[a].max : 10)) return fail('Mehr Zeilen gehen nicht (höchstens ' + LIB[a].max + ').'); idx.rows.push(newRow(String(b || ''))); libWrite(a, idx); return { ok: true }; }
    if (op === 'libDel') { const idx = libRead(a); idx.rows = idx.rows.filter(x => x.id !== b); for (let k = 1; k <= 3; k++) { try { fs.unlinkSync(libFile(a, b, k)); } catch { /* none */ } } libWrite(a, idx); clearLibMem(a); return { ok: true }; }
    if (op === 'libDefaults') { const idx = libRead(a), have = new Set(idx.rows.map(r => r.text)); let add = 0; for (const t of (LIB_DEFAULTS[a] || [])) if (!have.has(t) && idx.rows.length < LIB[a].max) { idx.rows.push(newRow(t)); add++; } libWrite(a, idx); return { ok: true, added: add }; }
    if (op === 'compose') return libCompose(a);
    return null;
  },
  playTake(i) { if (!lastTakes || !lastTakes.takes[i]) return { ok: false, msg: 'Erst einen Hörtest machen.' }; const pcm = trimSilence(lastTakes.takes[i]); H.toGame('ctl', { type: 'voice', kind: '', mark: null, pcm, rate: RATE, vol: Math.max(0, Math.min(1.5, (opts().voiceVol ?? 80) / 100)) }); return { ok: true, ms: Math.round(pcm.length / 2 / RATE * 1000) }; },
  /** the greeting sounds of the bots, the demo players and the viewer simulation (a test: kept in the folder stimme/test) */
  testCountry(name) { const t = tplList(); return say([{ text: countryText(name, t[Math.floor(Math.random() * t.length)]) }], 'greet'); },
  cleanName,
  /** makes the sounds of every country, of the fixed half of the greeting and of the names in the list in advance (so nothing has to wait later) */
  async pregen(progress) {
    let list = []; try { list = H.countries(); } catch { /* none */ }
    const names = [...new Set(Object.values(loadKnown()).map(v => v.n))];      // (the names from the list and every name that ever played)
    list = (outroOn() ? [] : [tail()]).concat([{ text: 'Hi friend, great to see you!', key: gkey('') }]).concat(names.map(x => { const np = nameOf(greetParts(x)); return { text: np.text, key: np.key }; }), introOn('country') ? list.map(c => ({ key: countryNameKey(c.id), text: c.name + '.' })) : [].concat(...tplList().map(tpl => list.map(c => ({ key: countryKey(c.id, tpl), text: countryText(c.name, tpl) })))));
    let n = 0, fail = 0;
    for (const c of list) {
      if (!readCache(c.key)) { const pcm = await makeSound(c.text, +opts().voiceTakes || 3, c.key); if (pcm && pcm.length) writeCache(c.key, pcm); else { fail++; if (fail >= 3 && n === 0) return { done: 0, total: list.length, error: true }; } }
      n++; progress && progress(n, list.length);
    }
    return { done: n, total: list.length, error: false };
  },
  async check(ms = 4000) {
    try {
      const u = base().replace(/^ws/, 'http') + '/config', r = await fetch(u, { signal: AbortSignal.timeout(ms) }); const j = await r.json();
      return { ok: true, voices: j.voices || [], def: j.default_voice || '' };
    } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
  }
};
