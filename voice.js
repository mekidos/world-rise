// Speech output (experiment): talks to a local VibeVoice-Realtime server (ws://127.0.0.1:3000/stream, 24 kHz mono PCM16) and hands the sound to the game window.
// Everything is kept in this one file; main.js only calls init() and greet().
const fs = require('fs'), path = require('path'), cp = require('child_process');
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
  const words = String(block || '').split(/[\n,;]+/).map(w => w.trim().toLowerCase()).filter(Boolean), low = s.toLowerCase();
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
      ws.onerror = () => end(parts.length ? Buffer.concat(parts) : null);
      ws.onclose = ev => { if (ev.code === 1013 && tries > 0 && !parts.length) { done = true; genActive = Math.max(0, genActive - 1); clearTimeout(timer); setTimeout(() => generate(text, tries - 1, key, ov).then(resolve), 1200); } else end(parts.length ? Buffer.concat(parts) : null); };
    } catch { end(null); }
  });
}
const hash = s => { let h = 5381; for (const ch of String(s)) h = ((h * 33) ^ ch.charCodeAt(0)) >>> 0; return h.toString(36); };
const tplA = () => String(opts().voiceGreetA || 'Hi there, {name}.'), tplB = () => String(opts().voiceGreetB || 'Great to see you, thank you for being here.');      // (the two halves of the greeting can be changed in the settings)
const gkey = n => 'g1-' + hash(n ? tplA() : 'nf') + '-' + (n ? n.toLowerCase().replace(/[^a-z0-9À-ſ]+/g, '_') : 'newfriend');      // (the first half is kept per name and wording: the same name is instant the next time)
const slug = n => n.toLowerCase().replace(/[^a-z0-9\u00C0-\u017F]+/g, '_');
const BACK_TPL = 'Welcome back, {name}!\nHey {name}, great to have you back!\n{name} is back, let us go!';
const backList = () => { const l = String(opts().voiceBackTpl || BACK_TPL).split(/\r?\n/).map(x => x.trim()).filter(x => /\{name\}/i.test(x)); return l.length ? l : BACK_TPL.split('\n'); };
const backKey = (tpl, n) => 'g3-' + hash(tpl) + '-' + slug(n);
const backParts = (tpl, n) => [{ text: tpl.replace(/\{name\}/gi, n), key: backKey(tpl, n) }];
const COUNTRY_TPL = 'And the country is {country}.';
/** the sentences for a country name: one per line in the settings; the game takes one of them each time (a mixture) */
const tplList = () => { const l = String(opts().voiceCountryTpl || '').split(/\r?\n/).map(x => x.trim()).filter(x => /\{country\}/i.test(x)); return l.length ? l : [COUNTRY_TPL]; };
const countryText = (name, tpl) => (tpl || tplList()[0]).replace(/\{country\}/gi, name);
const countryKey = (id, tpl) => { const t = tpl || tplList()[0]; return t === COUNTRY_TPL ? 'c-' + id : 'c-' + hash(t) + '-' + id; };      // (with the standard sentence the sounds that already exist are used)
const lastTpl = {};
const tail = () => ({ key: 'g2-' + hash(tplB()), text: tplB(), fixed: true });      // (the second half never changes: it is made once and then comes from the saved sounds)
const testDir = () => path.join(H.dir('stimme'), 'test');      // the sounds of the bot names (a test): kept apart, so they are easy to delete
const cacheFile = (key, test) => path.join(test ? testDir() : H.dir('stimme'), (key + '-' + (opts().voiceName || 'standard') + '-' + quality(key).name).replace(/[^A-Za-z0-9_-]/g, '_') + '.pcm');      // (each voice has its own saved sounds)
const readCache = (key, test) => { try { const b = fs.readFileSync(cacheFile(key, test)); return b.length ? b : null; } catch { return null; } };
const writeCache = (key, pcm, test) => { try { fs.mkdirSync(test ? testDir() : H.dir('stimme'), { recursive: true }); fs.writeFileSync(cacheFile(key, test), pcm); } catch { /* the saved sounds are optional */ } };
/** sound in the first 50 ms: speech starts later, this is the short music the model sometimes makes at the very beginning */
const strictK = () => ({ strict: 1.0, normal: 1.25, loose: 1.8 }[opts().voiceStrict] || 1.8);      // (how much a sound may be disturbed before it counts as flawed: loose is the standard)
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
let intro = { kind: 'greet', items: [] }, introTok = 0;
const send = (m) => H.send('voice-intro', m);
const vol = () => Math.max(0, Math.min(1.5, (opts().voiceVol ?? 80) / 100));
const playPcm = (pcm) => H.toGame('ctl', { type: 'voice', kind: '', mark: null, pcm: finishPcm(pcm), rate: RATE, vol: vol() });
async function introGenerate(kind, text, count, endings) {
  const tok = ++introTok, base0 = String(text || '').replace(/[\s,.!?:;…]+$/, '').trim().slice(0, 120); kind = kind === 'country' ? 'country' : 'greet';
  if (!base0) { send({ error: 'Bitte zuerst einen Satz eintragen.' }); return false; }
  const ends = (Array.isArray(endings) && endings.length ? endings : ['.']).map(String), n = Math.max(1, Math.min(60, +count || 30));
  let chk = { ok: false }; for (let i = 0; i < 3 && !chk.ok; i++) { chk = await module.exports.check(10000); if (!chk.ok && i < 2) await new Promise(r => setTimeout(r, 1500)); }
  if (!chk.ok) { send({ error: /timeout|abort/i.test(String(chk.error || '')) ? 'Der Sprachserver antwortet nicht innerhalb von 10 Sekunden (vermutlich beschäftigt).' : 'Der Sprachserver ist nicht erreichbar. Starte ihn oben mit „Start“.' }); return false; }
  intro = { kind, items: [] }; pauseFill = true;
  try {
    for (let w = 0; genActive > 0 && w < 150; w++) await new Promise(r => setTimeout(r, 400));
    send({ start: true, kind, n }); let fails = 0;
    for (let i = 0; i < n; i++) {
      if (tok !== introTok) { send({ done: true, cancelled: true, made: intro.items.length }); return true; }
      const end = ends[i % ends.length], t = base0 + end, t0 = Date.now(); send({ making: i, n, text: t });
      const g = await gen2(t, kind === 'country' ? 'c-x' : 'g1-x', null, (a, why) => send({ making: i, n, text: t, attempt: a, why }));
      if (tok !== introTok) { send({ done: true, cancelled: true, made: intro.items.length }); return true; }
      if (!g.pcm || !g.pcm.length) { if (++fails >= 3 && !intro.items.length) { send({ error: 'Der Server liefert keinen Ton (3 Versuche je Satz). Abgebrochen.' }); return false; } continue; }
      fails = 0; const tr = trimSilence(g.pcm), it = { pcm: g.pcm, label: t, bad: g.why || '', ms: Math.round(tr.length / 2 / RATE * 1000), secs: +((Date.now() - t0) / 1000).toFixed(1) };
      intro.items.push(it); send({ made: intro.items.length - 1, n, label: it.label, ms: it.ms, secs: it.secs, bad: it.bad });
    }
    send({ done: true, made: intro.items.length }); return true;
  } finally { pauseFill = false; }
}
const introSavedList = kind => introLoad(kind).map(x => ({ id: x.id, label: x.label, ms: Math.round(trimSilence(x.pcm).length / 2 / RATE * 1000) }));
function introSave(kind, idxs) {
  kind = kind === 'country' ? 'country' : 'greet'; if (intro.kind !== kind) return { ok: false, msg: 'Die Liste oben gehört zu einer anderen Art. Erzeuge sie neu.' };
  const d = introDir(kind); try { fs.mkdirSync(d, { recursive: true }); } catch { /* exists */ }
  let idx = []; try { idx = JSON.parse(fs.readFileSync(path.join(d, 'index.json'), 'utf8')); } catch { idx = []; }
  let add = 0; for (const i of (idxs || [])) { const it = intro.items[+i]; if (!it || !it.pcm) continue; const id = 'e' + Date.now().toString(36) + add; try { fs.writeFileSync(path.join(d, id + '.pcm'), it.pcm); idx.push({ id, label: it.label }); add++; } catch { /* skip */ } }
  try { fs.writeFileSync(path.join(d, 'index.json'), JSON.stringify(idx)); } catch { return { ok: false, msg: 'Konnte nicht speichern.' }; }
  logLine('Einleitungen gespeichert (' + kind + '): ' + add + ' neue, gesamt ' + idx.length); return { ok: true, added: add, total: introCount(kind) };
}
function introDelete(kind, id) {
  const d = introDir(kind); let idx = []; try { idx = JSON.parse(fs.readFileSync(path.join(d, 'index.json'), 'utf8')); } catch { idx = []; }
  const keep = id ? idx.filter(x => x.id !== id) : []; for (const x of idx) if (!id || x.id === id) { try { fs.unlinkSync(path.join(d, x.id + '.pcm')); } catch { /* gone */ } }
  try { fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'index.json'), JSON.stringify(keep)); } catch { /* optional */ } return { ok: true, total: keep.length };
}
const wavOf = pcm => { const h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(RATE, 24); h.writeUInt32LE(RATE * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40); return Buffer.concat([h, pcm]); };
const msOf = pcm => Math.round(trimSilence(pcm).length / 2 / RATE * 1000);
const fail = msg => { send({ error: msg }); return { ok: false, msg }; };
/** the fixed last sentence: made on request (or found in the saved sounds) */
async function tailEnsure(force) {
  const t = tail(); let p = force ? null : readCache(t.key);
  if (!p) { const g = await gen2(t.text, t.key, null, null); if (!g.pcm || g.why) return null; writeCache(t.key, g.pcm); p = g.pcm; }
  return p;
}
async function waitFree() { for (let w = 0; genActive > 0 && w < 150; w++) await new Promise(r => setTimeout(r, 400)); }
/** listening test of the whole: introduction + name (or country) + closing sentence put together, like in the game */
async function introTest(kind, name, src) {
  kind = kind === 'country' ? 'country' : 'greet'; const nm = kind === 'country' ? (String(name || 'Brazil').trim() || 'Brazil') : (cleanName(name, opts().voiceBlock) || 'Anna');
  let ip = null;
  if (src && Array.isArray(src.cands) && src.cands.length && intro.kind === kind) { const ok = src.cands.map(i => intro.items[+i]).filter(x => x && x.pcm && !x.bad); if (ok.length) ip = ok[Math.floor(Math.random() * ok.length)].pcm; }
  else if (src && src.cand != null && intro.items[+src.cand] && intro.kind === kind) ip = intro.items[+src.cand].pcm;
  else if (src && src.saved) { const f = introLoad(kind).find(x => x.id === src.saved); if (f) ip = f.pcm; }
  if (!ip) ip = introPick(kind);
  if (!ip) return fail('Es gibt noch keine Einleitung: erst Einleitungen erzeugen und anhaken (oder speichern).');
  let chk = { ok: false }; for (let i = 0; i < 2 && !chk.ok; i++) chk = await module.exports.check(8000);
  const key = kind === 'country' ? 'cn-test-' + slug(nm) : nameKey4(nm), text = nm + (kind === 'country' ? '.' : '!');
  let npcm = readCache(key, true);
  if (!npcm && !chk.ok) return fail('Der Name „' + nm + '“ ist noch nicht erzeugt und der Sprachserver ist nicht erreichbar. Server starten oder erst die Bot-Namen erzeugen.');
  pauseFill = true;
  try {
    await waitFree();
    if (!npcm) { send({ testing: 'Der Name „' + nm + '“ wird erzeugt ...' }); const g = await gen2(text, kind === 'country' ? 'cn-x' : 'g4-x', null, null); if (!g.pcm || g.why) return fail('Der Name konnte nicht sauber erzeugt werden (' + (g.why || 'kein Ton') + '). Nochmal versuchen.'); npcm = g.pcm; writeCache(key, npcm, true); }
    let tp = null; if (kind === 'greet') { tp = readCache(tail().key); if (!tp && chk.ok) { send({ testing: 'Der Schlusssatz wird erzeugt ...' }); tp = await tailEnsure(false); } }
    playPcm(ip); playPcm(npcm); if (tp) playPcm(tp);
    send({ tested: true, name: nm, tail: !!tp }); return { ok: true, ms: msOf(ip) + msOf(npcm) + (tp ? msOf(tp) : 0), tail: !!tp };
  } finally { pauseFill = false; }
}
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
const readChoices = () => { try { return JSON.parse(fs.readFileSync(choiceFile(), 'utf8')); } catch { return {}; } };
function writeChoice(nm, k) { const c = readChoices(); c[slug(nm)] = k; try { fs.mkdirSync(varDir(), { recursive: true }); fs.writeFileSync(choiceFile(), JSON.stringify(c)); } catch { /* optional */ } }
const botVarRead = (nm, k) => { try { const b = fs.readFileSync(varFile(nm, k)); return b.length ? b : null; } catch { return null; } };
const botVarAll = nm => { for (let k = 1; k <= BOT_VARIANTS; k++) if (!botVarRead(nm, k)) return false; return !!readCache(nameKey4(nm), true); };
/** makes the variants of one bot name (clean ones only), saves them, and puts the best one (by the chosen rule) in place as the name sound */
async function botVariantsMake(nm) {
  try { fs.mkdirSync(varDir(), { recursive: true }); } catch { /* exists */ }
  const mode = selectMode(nameKey4(nm)); let best = 0, bestScore = -1e9, got = 0;
  for (let k = 1; k <= BOT_VARIANTS; k++) {
    if (botVarRead(nm, k)) { got++; continue; }
    const g = await gen2(nm + '!', nameKey4(nm), null, null); if (!g.pcm || g.why) continue;
    try { fs.writeFileSync(varFile(nm, k), g.pcm); got++; } catch { /* skip */ }
  }
  if (!got) return false;
  for (let k = 1; k <= BOT_VARIANTS; k++) { const p = botVarRead(nm, k); if (!p) continue; const sc = score(p, mode === 'lively' ? 'lively' : 'calm'); if (sc > bestScore) { bestScore = sc; best = k; } }
  const ch = readChoices()[slug(nm)], pick = ch && botVarRead(nm, ch) ? ch : best;
  const p = botVarRead(nm, pick); if (p) { writeCache(nameKey4(nm), p, true); writeChoice(nm, pick); }
  return true;
}
/** a short overview of the sound library (for the settings file that can be read from outside) */
function summaryLib() {
  const out = {}; for (const k of ['intro', 'outro', 'cintro']) { let rows = []; try { rows = libRead(k).rows; } catch { rows = []; } out[k] = { zeilen: rows.length, imSpiel: rows.filter(r => r.use && r.chosen).length, texteImSpiel: rows.filter(r => r.use && r.chosen).map(r => r.text), mitWarnung: rows.reduce((a, r) => a + Object.values(r.bad || {}).filter(Boolean).length, 0) }; }
  const ch = readChoices(); out.botNamen = { gewaehlt: Object.keys(ch).length, eigene: readExtra() }; return out;
}
// ---- library operations (the three tabs: introductions, closing sentences, bot names; every row has three variants) ----
let libChain = Promise.resolve(), libTok = 0;
const libRun = fn => { const p = libChain.then(fn, fn); libChain = p.catch(() => {}); return p; };      // (one request to the server at a time)
const libSend = m => H.send('voice-lib', m);
const nameBad = () => { try { return JSON.parse(fs.readFileSync(path.join(varDir(), 'bad.json'), 'utf8')); } catch { return {}; } };
function setNameBad(nm, k, why) { const b = nameBad(); if (why) b[slug(nm) + '_' + k] = why; else delete b[slug(nm) + '_' + k]; try { fs.mkdirSync(varDir(), { recursive: true }); fs.writeFileSync(path.join(varDir(), 'bad.json'), JSON.stringify(b)); } catch { /* optional */ } }
const extraFile = () => path.join(libDir('name'), 'extra.json');
const readExtra = () => { try { const a = JSON.parse(fs.readFileSync(extraFile(), 'utf8')); return Array.isArray(a) ? a.map(String) : []; } catch { return []; } };
const writeExtra = a => { try { fs.mkdirSync(libDir('name'), { recursive: true }); fs.writeFileSync(extraFile(), JSON.stringify(a)); } catch { /* optional */ } };
function dropNameFiles(n) { const nm = cleanName(n, opts().voiceBlock) || String(n); for (let k = 1; k <= 3; k++) { try { fs.unlinkSync(varFile(nm, k)); } catch { /* none */ } } try { fs.unlinkSync(cacheFile(nameKey4(nm), true)); } catch { /* none */ } const c = readChoices(); delete c[slug(nm)]; try { fs.writeFileSync(choiceFile(), JSON.stringify(c)); } catch { /* optional */ } }
function libList(kind, names) {
  if (kind === 'name') {
    const ch = readChoices(), bad = nameBad(), core = (Array.isArray(names) ? names : []).map(String), extra = readExtra().filter(x => !core.some(c => c.toLowerCase() === x.toLowerCase()));
    return core.concat(extra).map(n => { const nm = cleanName(n, opts().voiceBlock) || String(n), ms = [1, 2, 3].map(k => { const p = botVarRead(nm, k); return p ? msOf(p) : 0; }); return { id: String(n), text: String(n), use: true, chosen: ch[slug(nm)] || 0, ms, bad: [1, 2, 3].map(k => bad[slug(nm) + '_' + k] || ''), fixedText: !extra.includes(n), custom: extra.includes(n) }; });
  }
  const idx = libRead(kind); return idx.rows.map(r => ({ id: r.id, text: r.text, use: !!r.use, chosen: r.chosen || 0, ms: libMs(kind, r.id), bad: [1, 2, 3].map(k => (r.bad && r.bad[k]) || '') }));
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
  libMem[kind] = null; return { ok: true, why: g.why || '', ms: msOf(g.pcm) };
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
  const idx = libRead(kind), r = idx.rows.find(x => x.id === id); if (!r || !libPcm(kind, id, k)) return fail('Diese Variante gibt es nicht.'); r.chosen = k; r.use = true; libWrite(kind, idx); libMem[kind] = null; return { ok: true };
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
    for (const p of it.parts) {
      let pcm = null; try { pcm = await partPcm(p, it.silent ? (+opts().voiceTakes || 3) : 1); } catch { pcm = null; }
      if (it.silent) continue;      // (only made in advance and saved)
      if (it.kind === 'country' && Date.now() - it.at > 6000) break;
      if (pcm && pcm.length) { pcm = finishPcm(pcm); H.toGame('ctl', { type: 'voice', kind: it.kind || '', mark: p.mark || null, pcm, rate: RATE, vol: Math.max(0, Math.min(1.5, (opts().voiceVol ?? 80) / 100)) }); H.send('voice-status', 'gesprochen: ' + p.text + (p.fromCache ? ' (aus dem Speicher)' : '')); }
      else { H.send('voice-status', 'Kein Ton vom Sprachserver (läuft er? Adresse stimmt?)'); break; }
    }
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
function loadKnown() { if (known) return known; try { known = JSON.parse(fs.readFileSync(namesFile(), 'utf8')); } catch { known = {}; } return known; }
function saveKnownSoon() { clearTimeout(knownTimer); knownTimer = setTimeout(() => { try { fs.mkdirSync(H.dir('stimme'), { recursive: true }); fs.writeFileSync(namesFile(), JSON.stringify(known)); } catch { /* optional */ } }, 3000); }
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
const botSeen = new Set(), simSeen = new Set(); let lastSim = 0;
function botName(raw) {
  if (!H) return false; const o = opts();
  const n = cleanName(raw, o.voiceBlock), k = n.toLowerCase(); if (!n) return false;
  // a brand new follower is simulated: the greeting is made LIVE (nothing is taken from the saved sounds, nothing is saved), at most every few seconds like real followers; this shows whether the game stutters meanwhile
  if (o.voiceBotsFollow && !simSeen.has(k) && Date.now() - lastSim >= Math.max(3, +o.voiceBotsFollowSec || 15) * 1000) {
    simSeen.add(k); lastSim = Date.now(); H.send('voice-status', 'Simulierter neuer Follower: ' + n);
    H.send('voice-log', { kind: 'trigger', name: n });      // (the settings window writes it into the list with the time)
    if (o.voiceBotsMark !== false) H.toGame('ctl', { type: 'voiceMark', kind: 'trigger', name: n });      // (a short tick in the game: the moment the bot wrote)
    say(greetParts(n).map(p => (p.nameKey ? { text: p.text, key: null, live: true, mark: { sim: true, name: n } } : p)), 'greet');
  }
  if (!o.voiceBots || botSeen.has(k)) return false; botSeen.add(k);
  const p = greetParts(n), pi = p.indexOf(nameOf(p)); p[pi] = { ...p[pi], test: true };
  if (o.voiceBotsSpeak) return say(p, 'greet');
  if (bg.length < 60 && !readCache(p[pi].key, true)) { bg.push({ parts: [p[pi]], silent: true }); work(); }
  return true;
}
function testInfo() { try { const f = fs.readdirSync(testDir()); let b = 0; for (const x of f) { try { b += fs.statSync(path.join(testDir(), x)).size; } catch { /* gone */ } } return { files: f.length, bytes: b }; } catch { return { files: 0, bytes: 0 }; } }
async function testClear() { simSeen.clear(); botSeen.clear(); let n = 0, i = 0; try { for (const x of fs.readdirSync(testDir())) { try { await fs.promises.rm(path.join(testDir(), x), { recursive: true, force: true }); n++; } catch { /* in use */ } if (++i % 10 === 0) await new Promise(r => setTimeout(r, 0)); } } catch { /* no folder */ } return n; }
let idle = false, filling = false, stopT = null;
const voiceOn = () => { const o = opts(); return !!(o.voiceFollow || o.voiceCountries || o.voiceBots || o.voiceBotsFollow || o.voiceBack); };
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
function say(parts, kind) {
  const cachedAll = parts.every(p => p.pcm || (p.key && readCache(p.key, p.test)));
  if (queue.length >= MAX_QUEUE || (kind === 'country' && (queue.length >= (cachedAll ? 3 : 2) || (busy && !cachedAll)))) return false;      // (a country name that is already saved is cheap: it is not dropped only because the server is busy)      // (nothing piles up: when it is too much, the new one is dropped)
  { const fx = parts.find(p => p.fixed); if (kind === 'greet' && parts.length > 1 && fx && fx.key && !readCache(fx.key)) queue.push({ parts: [fx], silent: true }); }      // (the fixed half is not saved yet: it is made first, so there is no gap later)
  queue.push({ parts, kind, at: Date.now() }); work(); return true;
}
// ---- the sound library: rows of texts with three recorded variants each (introductions, closing sentences, country introductions; the bot names live in their own files) ----
const LIB = { intro: { max: 30, key: 'g1-x' }, outro: { max: 10, key: 'g2-x' }, cintro: { max: 10, key: 'c-x' } };
const LIB_DEFAULTS = {
  intro: ['Hi there,', 'Hey there,', 'Welcome,', 'Hello and welcome,', 'Great to see you,', 'Hi friend,', 'Look who is here,', 'Welcome to the game,', 'Nice to meet you,', 'Hello,'],
  outro: ['Great to see you, thank you for being here.', 'Welcome to the game, have fun.', 'So glad you joined us today.', 'Thanks for being here, good luck.'],
  cintro: ['And the country is', 'Now we are looking at', 'Here comes', 'Next stop is']
};
const libDir = kind => path.join(H.dir('stimme'), 'bausteine', kind);
const libIdx = kind => path.join(libDir(kind), 'index.json');
const newRow = t => ({ id: 'r' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36), text: t, use: false, chosen: 0, bad: {} });
function libRead(kind) {
  let idx = null; try { idx = JSON.parse(fs.readFileSync(libIdx(kind), 'utf8')); } catch { idx = null; }
  if (!idx || !Array.isArray(idx.rows)) { idx = { v: 2, rows: (LIB_DEFAULTS[kind] || []).map(newRow) }; if (kind === 'outro' && idx.rows[0]) idx.rows[0].text = tplB(); libWrite(kind, idx); }
  if (idx.v !== 2) { idx.v = 2; for (const r of idx.rows) if (r.chosen) r.use = true; libWrite(kind, idx); }      // (once: a chosen variant means the row is in the game)
  return idx;
}
function libWrite(kind, idx) { try { fs.mkdirSync(libDir(kind), { recursive: true }); fs.writeFileSync(libIdx(kind), JSON.stringify(idx)); } catch { /* optional */ } }
const libFile = (kind, id, k) => path.join(libDir(kind), id + '_' + k + '.pcm');
const libPcm = (kind, id, k) => { try { const b = fs.readFileSync(libFile(kind, id, k)); return b.length ? b : null; } catch { return null; } };
const libMs = (kind, id) => [1, 2, 3].map(k => { const p = libPcm(kind, id, k); return p ? msOf(p) : 0; });
/** the sounds the game may use: rows that are switched on and have a chosen variant */
function libChosen(kind) {
  let idx; try { idx = libRead(kind); } catch { return []; } const out = [];
  for (const r of idx.rows) { if (!r.use || !r.chosen) continue; const p = libPcm(kind, r.id, r.chosen); if (p) out.push({ id: r.id, label: r.text, pcm: p }); }
  return out;
}
const libMem = {};
function libChosenCached(kind) { let st = null; try { st = fs.statSync(libIdx(kind)).mtimeMs; } catch { return []; } const m = libMem[kind]; if (m && m.st === st && Date.now() - m.at < 5000) return m.list; const list = libChosen(kind); libMem[kind] = { st, at: Date.now(), list }; return list; }
const introLoad = kind => libChosenCached(kind === 'country' ? 'cintro' : 'intro');
const outroOn = () => opts().voiceIntroOn !== false && libChosenCached('outro').length > 0;
const outroPick = () => { const l = libChosenCached('outro'); return l.length ? l[Math.floor(Math.random() * l.length)].pcm : null; };
const tailPart = () => (outroOn() ? { text: '(Schlusssatz)', pcm: outroPick(), fixed: true } : tail());
const introCount = kind => { try { return introLoad(kind).length; } catch { return 0; } };
const introOn = kind => opts().voiceIntroOn !== false && introCount(kind) > 0;
const introPick = kind => { const l = introLoad(kind); return l.length ? l[Math.floor(Math.random() * l.length)].pcm : null; };
const nameKey4 = n => 'g4-' + slug(n);
const countryNameKey = id => 'cn-' + id;
const greetParts = n => (n && introOn('greet') ? [{ text: '(Einleitung)', pcm: introPick('greet') }, { text: n + '!', key: nameKey4(n), nameKey: true }, tailPart()] : n ? [{ text: tplA().replace(/\{name\}/gi, n), key: gkey(n), nameKey: true }, tailPart()] : [{ text: 'Hi friend, great to see you!', key: gkey('') }]);
const nameOf = ps => ps.find(p => p.nameKey) || ps[0];
// ---- the speech server (a Python program of its own) can be started and stopped from the settings ----
let srv = null, srvWatch = null;      // srv: the process that was started from here
const serverDir = () => { const o = String(opts().voiceServerDir || '').trim(); return o || path.resolve(H.base(), '..', 'VibeVoice'); };
async function serverUp() { return (await module.exports.check()).ok; }
async function serverStart() {
  if (await serverUp()) return { ok: true, msg: 'Der Sprachserver läuft schon.' };
  if (srv) return { ok: true, msg: 'Der Sprachserver wird gerade gestartet ...' };
  const dir = serverDir(), py = path.join(dir, '.venv', 'Scripts', 'python.exe'), script = path.join(dir, 'demo', 'vibevoice_realtime_demo.py');
  if (!fs.existsSync(py) || !fs.existsSync(script)) return { ok: false, msg: 'Server nicht gefunden in: ' + dir + ' (Ordner „VibeVoice“ mit .venv)' };
  let port = '3000'; try { port = new URL(base().replace(/^ws/, 'http')).port || '3000'; } catch { /* default */ }
  let out = 'ignore'; try { out = fs.openSync(path.join(dir, 'server.log'), 'w'); } catch { /* no log */ }
  srv = cp.spawn(py, [script, '--model_path', 'microsoft/VibeVoice-Realtime-0.5B', '--device', 'cuda', '--port', port], { cwd: dir, windowsHide: true, stdio: ['ignore', out, out] });
  srv.on('exit', () => { srv = null; H.send('voice-status', 'Der Sprachserver wurde beendet'); });
  srv.on('error', e => { srv = null; H.send('voice-status', 'Der Sprachserver ließ sich nicht starten: ' + (e && e.message || e)); });
  H.send('voice-status', 'Sprachserver startet, das Modell wird geladen (2 bis 3 Minuten beim ersten Mal) ...');
  clearInterval(srvWatch); let n = 0;
  srvWatch = setInterval(async () => { n++; if (!srv) { clearInterval(srvWatch); return; } if (await serverUp()) { clearInterval(srvWatch); H.send('voice-status', 'Sprachserver läuft'); ping(); } else if (n > 100) { clearInterval(srvWatch); H.send('voice-status', 'Der Sprachserver antwortet nach 5 Minuten noch nicht (siehe VibeVoice\\server.log)'); } else if (n % 5 === 0) H.send('voice-status', 'Sprachserver startet ... (' + n * 3 + ' s)'); }, 3000);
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
  clearInterval(srvWatch); let did = false;
  if (srv && srv.pid) { try { cp.spawnSync('taskkill', ['/PID', String(srv.pid), '/T', '/F'], { windowsHide: true }); } catch { /* gone */ } srv = null; did = true; }
  const pid = pidOnPort(serverPort()); if (pid) { try { cp.spawnSync('taskkill', ['/PID', pid, '/T', '/F'], { windowsHide: true }); did = true; } catch { /* gone */ } }
  return did ? { ok: true, msg: 'Sprachserver beendet.' } : { ok: false, msg: 'Es läuft kein Sprachserver (auf Port ' + serverPort() + ').' };
}
module.exports = {
  makeSound, score, analyze, serverStart, serverStop, serverStopQuiet() { try { if (srv || pidOnPort(serverPort())) serverStop(); } catch { /* quitting */ } }, serverStartedHere: () => !!srv,
  /** at the start of the program: the server is started when the speech output is on (switch in the settings) */
  autoStart() { const o = opts(); if (o.voiceServerAuto && (o.voiceFollow || o.voiceCountries)) serverStart(); },
  /** a line for the log file stimme/protokoll.txt (so a test can be evaluated afterwards) */
  note(text) { logLine(text); },
  init(h) { H = h; { const send0 = H.send; H.send = (c, d) => { try { if (c === 'voice-status') logLine(String(d)); else if (c === 'voice-log') logLine('[' + d.kind + '] ' + (d.name || d.text || '') + (d.sec ? '  ' + d.sec.toFixed(1) + ' s' : '')); } catch { /* the log is optional */ } return send0(c, d); }; logLine('=== Programmstart ==='); } setTimeout(() => { try { module.exports.autoStart(); } catch { /* optional */ } }, 4000); setTimeout(() => { try { ping(); warm(); } catch { /* optional */ } }, 8000); },
  /** the game says: nothing is going on (title picture, optimisation run, waiting for the first country name) or a game runs again */
  setIdle(on) {
    if (!on && idle) { gameStart = Date.now(); seenGame.clear(); backWait.clear(); }      // (the waiting state ends: a new game begins)
    idle = !!on; const o = opts();
    if (idle) { clearTimeout(stopT); if (o.voiceServerWaitingOnly && voiceOn()) serverStart(); try { ping(); } catch { /* optional */ } idleFill(); }
    else if (o.voiceServerWaitingOnly) { clearTimeout(stopT); stopT = setTimeout(() => { if (!idle) { const r = serverStop(); if (r.ok) H.send('voice-status', 'Spiel läuft: der Sprachserver wurde beendet (gibt Grafikspeicher frei)'); } }, 6000); }
  },
  warm, noteName, botName, testInfo, testClear, _badSound: badSound, _trim: trimSilence,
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
  testGreet(name) { return say(greetParts(cleanName(name, opts().voiceBlock)), 'greet'); },
  /** a country name (fixed text: the sound is made once and kept in the folder "stimme") */
  country(id, name) {
    if (!opts().voiceCountries) return false;
    if (introOn('country')) {      // a chosen introduction ("And the country is") + the name of the country made on its own
      const intro = introPick('country'), key = countryNameKey(id), nm = readCache(key);
      if (nm) { const vol = Math.max(0, Math.min(1.5, (opts().voiceVol ?? 80) / 100)); H.toGame('ctl', { type: 'voice', kind: 'country', mark: null, pcm: finishPcm(intro), rate: RATE, vol }); H.toGame('ctl', { type: 'voice', kind: 'country', mark: null, pcm: finishPcm(nm), rate: RATE, vol }); logLine('Land gesprochen (Einleitung + Name aus dem Speicher): ' + name); return true; }
      return say([{ text: '(Einleitung)', pcm: intro }, { text: name + '.', key }], 'country');
    }
    const tpls = tplList(), have = tpls.filter(t => readCache(countryKey(id, t)));
    if (have.length) {      // a saved sentence goes straight to the game (not twice the same one in a row)
      const pool = have.length > 1 ? have.filter(t => t !== lastTpl[id]) : have, tpl = pool[Math.floor(Math.random() * pool.length)]; lastTpl[id] = tpl;
      logLine('Land gesprochen (aus dem Speicher): ' + countryText(name, tpl));
      H.toGame('ctl', { type: 'voice', kind: 'country', mark: null, pcm: trimSilence(readCache(countryKey(id, tpl))), rate: RATE, vol: Math.max(0, Math.min(1.5, (opts().voiceVol ?? 80) / 100)) }); return true;
    }
    const tpl = tpls[Math.floor(Math.random() * tpls.length)];
    return say([{ text: countryText(name, tpl), key: countryKey(id, tpl) }], 'country');
  },
  takesTest(kind, name, text, mode) {
    const o = opts(), nm = cleanName(name, o.voiceBlock) || 'Anna', free = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 200), m = ['quality', 'random', 'punct', 'cfg', 'voice'].includes(mode) ? mode : 'quality';
    const std = kind === 'country' ? countryText('Brazil', tplList()[0]) : tplA().replace(/\{name\}/gi, nm);
    return takesTest(free || std, kind === 'country' ? countryKey('BR', tplList()[0]) : gkey(nm), m);      // (only a listening sample: nothing is saved as a sound)
  },
  /** plays one version of the last listening test again */
  async intro(op, a, b, c, d) {
    if (op === 'gen') return introGenerate(a, b, c, d);
    if (op === 'cancel') { introTok++; return true; }
    if (op === 'play') { const it = intro.items[+a]; if (!it) return { ok: false }; playPcm(it.pcm); return { ok: true, ms: it.ms }; }
    if (op === 'save') return introSave(a, b);
    if (op === 'saved') return introSavedList(a);
    if (op === 'playSaved') { const f = introLoad(a).find(x => x.id === b); if (!f) return { ok: false }; playPcm(f.pcm); return { ok: true, ms: Math.round(trimSilence(f.pcm).length / 2 / RATE * 1000) }; }
    if (op === 'delete') return introDelete(a, b);
    if (op === 'test') return introTest(a, b, c);
    if (op === 'tailGen') { pauseFill = true; try { await waitFree(); const p = await tailEnsure(!!a); if (!p) return fail('Der Schlusssatz konnte nicht sauber erzeugt werden (Server läuft? Nochmal versuchen).'); playPcm(p); return { ok: true, ms: msOf(p) }; } finally { pauseFill = false; } }
    if (op === 'tailPlay') { const p = readCache(tail().key); if (!p) return fail('Der Schlusssatz ist noch nicht erzeugt: auf „Erzeugen“ drücken.'); playPcm(p); return { ok: true, ms: msOf(p) }; }
    if (op === 'tailInfo') { const p = readCache(tail().key); return { has: !!p, ms: p ? msOf(p) : 0, text: tplB() }; }
    if (op === 'botNames') return (Array.isArray(a) ? a : []).map(n => { const nm = cleanName(n, opts().voiceBlock) || String(n), p = readCache(nameKey4(nm), true); return { name: String(n), has: !!p, ms: p ? msOf(p) : 0 }; });
    if (op === 'botPlay') { const nm = cleanName(a, opts().voiceBlock) || String(a), p = readCache(nameKey4(nm), true); if (!p) return fail('Der Name „' + a + '“ ist noch nicht erzeugt (Knopf „Namen der 20 Bots vorab erzeugen“).'); playPcm(p); return { ok: true, ms: msOf(p) }; }
    if (op === 'botExport') return exportBotWav(Array.isArray(a) ? a : []);
    if (op === 'botVariants') { const ch = readChoices(); return (Array.isArray(a) ? a : []).map(n => { const nm = cleanName(n, opts().voiceBlock) || String(n), vs = []; for (let k = 1; k <= BOT_VARIANTS; k++) { const p = botVarRead(nm, k); vs.push(p ? msOf(p) : 0); } return { name: String(n), ms: vs, chosen: ch[slug(nm)] || 0 }; }); }
    if (op === 'botVarPlay') { const nm = cleanName(a, opts().voiceBlock) || String(a), p = botVarRead(nm, +b); if (!p) return fail('Diese Variante gibt es noch nicht (Knopf „Namen der 20 Bots vorab erzeugen“).'); playPcm(p); return { ok: true, ms: msOf(p) }; }
    if (op === 'botMake') {      // one bot name: (re)make the three variants
      const nm = cleanName(a, opts().voiceBlock) || String(a); let chk = { ok: false }; for (let i = 0; i < 2 && !chk.ok; i++) chk = await module.exports.check(8000);
      if (!chk.ok) return fail('Der Sprachserver ist nicht erreichbar. Starte ihn oben mit „Start“.');
      pauseFill = true;
      try {
        await waitFree();
        if (b) { for (let k = 1; k <= BOT_VARIANTS; k++) { try { fs.unlinkSync(varFile(nm, k)); } catch { /* none */ } } try { fs.unlinkSync(cacheFile(nameKey4(nm), true)); } catch { /* none */ } const c = readChoices(); delete c[slug(nm)]; try { fs.writeFileSync(choiceFile(), JSON.stringify(c)); } catch { /* optional */ } }
        const ok = await botVariantsMake(nm); if (!ok) return fail('Der Name „' + nm + '“ konnte nicht sauber erzeugt werden (3 Versuche je Variante). Nochmal versuchen.');
        let got = 0; for (let k = 1; k <= BOT_VARIANTS; k++) if (botVarRead(nm, k)) got++; return { ok: true, got };
      } finally { pauseFill = false; }
    }
    if (op === 'lib') return libList(a, b);
    if (op === 'libMake') return libRun(async () => { pauseFill = true; try { await waitFree(); const r = await libMakeOne(a, b, +c); return r; } finally { pauseFill = false; } });
    if (op === 'libMissing') return libRun(() => libMissing(a, b, c, false));
    if (op === 'libBad') return libRun(() => libMissing(a, b, c, true));
    if (op === 'libCancel') { libTok++; return true; }
    if (op === 'libPlay') return libPlayRow(a, b, +c);
    if (op === 'libChoose') return libChooseRow(a, b, +c);
    if (op === 'libUse') { const idx = libRead(a), r = idx.rows.find(x => x.id === b); if (r) { r.use = !!c; libWrite(a, idx); libMem[a] = null; } return { ok: true }; }
    if (op === 'libRename') { const nn = cleanName(b, opts().voiceBlock); if (!nn) return fail('Der Name ist leer oder gesperrt (Sperrliste).'); dropNameFiles(a); return { ok: true, name: nn }; }
    if (op === 'summary') return summaryLib();
    if (op === 'libText' && a === 'name') { const nn = cleanName(c, opts().voiceBlock); if (!nn) return fail('Der Name ist leer oder gesperrt.'); const ex = readExtra(), i = ex.indexOf(String(b)); if (i < 0) return { ok: false }; if (ex.some((x, j) => j !== i && x.toLowerCase() === nn.toLowerCase())) return fail('Diesen Namen gibt es schon.'); dropNameFiles(b); ex[i] = nn; writeExtra(ex); return { ok: true, name: nn }; }
    if (op === 'libAdd' && a === 'name') { const ex = readExtra(); let t = cleanName(b, opts().voiceBlock) || 'Alex'; while (ex.some(x => x.toLowerCase() === t.toLowerCase())) t += 'a'; if (ex.length >= 30) return fail('Mehr Namen gehen nicht (höchstens 30 eigene).'); ex.push(t); writeExtra(ex); return { ok: true, id: t }; }
    if (op === 'libDel' && a === 'name') { dropNameFiles(b); writeExtra(readExtra().filter(x => x !== String(b))); return { ok: true }; }
    if (op === 'libText') { const idx = libRead(a), r = idx.rows.find(x => x.id === b); if (!r) return { ok: false }; const t = String(c || '').slice(0, 200); if (t !== r.text) { r.text = t; r.use = false; r.chosen = 0; r.bad = {}; for (let k = 1; k <= 3; k++) { try { fs.unlinkSync(libFile(a, b, k)); } catch { /* none */ } } libWrite(a, idx); libMem[a] = null; } return { ok: true }; }
    if (op === 'libAdd') { const idx = libRead(a); if (idx.rows.length >= (LIB[a] ? LIB[a].max : 10)) return fail('Mehr Zeilen gehen nicht (höchstens ' + LIB[a].max + ').'); idx.rows.push(newRow(String(b || ''))); libWrite(a, idx); return { ok: true }; }
    if (op === 'libDel') { const idx = libRead(a); idx.rows = idx.rows.filter(x => x.id !== b); for (let k = 1; k <= 3; k++) { try { fs.unlinkSync(libFile(a, b, k)); } catch { /* none */ } } libWrite(a, idx); libMem[a] = null; return { ok: true }; }
    if (op === 'libDefaults') { const idx = libRead(a), have = new Set(idx.rows.map(r => r.text)); let add = 0; for (const t of (LIB_DEFAULTS[a] || [])) if (!have.has(t) && idx.rows.length < LIB[a].max) { idx.rows.push(newRow(t)); add++; } libWrite(a, idx); return { ok: true, added: add }; }
    if (op === 'compose') return libCompose(a);
    if (op === 'botChoose') { const nm = cleanName(a, opts().voiceBlock) || String(a), p = botVarRead(nm, +b); if (!p) return fail('Diese Variante gibt es nicht.'); writeCache(nameKey4(nm), p, true); writeChoice(nm, +b); return { ok: true }; }
    return null;
  },
  playTake(i) { if (!lastTakes || !lastTakes.takes[i]) return { ok: false, msg: 'Erst einen Hörtest machen.' }; const pcm = trimSilence(lastTakes.takes[i]); H.toGame('ctl', { type: 'voice', kind: '', mark: null, pcm, rate: RATE, vol: Math.max(0, Math.min(1.5, (opts().voiceVol ?? 80) / 100)) }); return { ok: true, ms: Math.round(pcm.length / 2 / RATE * 1000) }; },
  /** the greeting sounds of the bots, the demo players and the viewer simulation (a test: kept in the folder stimme/test) */
  async pregenTest(names, progress) {      // only the names of the bots (no sentence), three variants each: the best one by the chosen rule is taken first, the user can pick another with a click
    const list = [...new Set(names.map(x => cleanName(x, opts().voiceBlock)).filter(Boolean))]; let n = 0, fail = 0;
    for (const nm of list) {
      if (!botVarAll(nm)) { const r = await botVariantsMake(nm); if (!r) { fail++; if (fail >= 3 && !n) return { done: 0, total: list.length, error: true }; } }
      n++; progress && progress(n, list.length);
    }
    return { done: n, total: list.length, error: false };
  },
  testCountry(name) { const t = tplList(); return say([{ text: countryText(name, t[Math.floor(Math.random() * t.length)]) }], 'greet'); },
  cleanName,
  /** makes the sounds of every country, of the fixed half of the greeting and of the names in the list in advance (so nothing has to wait later) */
  async pregen(progress) {
    let list = []; try { list = H.countries(); } catch { /* none */ }
    const names = [...new Set(String(opts().voiceNames || '').split(/[\n,;]+/).map(x => cleanName(x, opts().voiceBlock)).filter(Boolean).concat(Object.values(loadKnown()).map(v => v.n)))];      // (the names from the list and every name that ever played)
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
