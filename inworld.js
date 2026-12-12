// AI moderator, main-process part: speaks a short English line with Inworld TTS (streaming endpoint, MP3 24 kHz).
// The API key stays here (config.json "inworldApiKey"); the game window only gets the finished sound.
// Daily budget: at most DAY_LIMIT characters per day (local date), counted in moderator-usage.json.
// Anything that goes wrong is reported back as { ok: false, error } and the moderator simply stays quiet.
const fs = require('fs');
const path = require('path');

const DAY_LIMIT = 500000;
const MODEL = 'inworld-tts-2-flash';
const VOICES = ['Trevor', 'Piper', 'Chloe', 'Edward', 'Theodore', 'Victor', 'Oliver', 'Serena'];
let h = null;      // { readCfg, writeCfg, dir }
const state = { status: 'disconnected', error: '', lastOkAt: 0 };

function url() { return (process.env.WR_DATADIR && process.env.WR_INWORLD_URL) || 'https://api.inworld.ai';      // (WR_INWORLD_URL: a local test server, only together with a test data folder)
}
function today() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function usageFile() { return path.join(h.dir(), 'moderator-usage.json'); }
function usage() {
  try { const u = JSON.parse(fs.readFileSync(usageFile(), 'utf8')); if (u && u.day === today()) return { day: u.day, chars: Math.max(0, +u.chars || 0), calls: Math.max(0, +u.calls || 0) }; } catch { /* none yet */ }
  return { day: today(), chars: 0, calls: 0 };
}
function addUsage(n) { const u = usage(); u.chars += n; u.calls += 1; try { fs.writeFileSync(usageFile(), JSON.stringify(u)); } catch { /* counting is best effort */ } return u; }
function key() { const k = String((h.readCfg() || {}).inworldApiKey || '').trim(); return k; }
function auth(k) { return 'Basic ' + k; }      // (the portal shows the key already Base64-encoded: it is used as it is)

function init(helpers) { h = helpers; }

function status() {
  const k = key(), u = usage();
  return { hasKey: !!k, keyHint: k ? '…' + k.slice(-4) : '', status: k ? state.status : 'nokey', error: state.error, used: u.chars, calls: u.calls, limit: DAY_LIMIT, left: Math.max(0, DAY_LIMIT - u.chars), model: MODEL, voices: VOICES };
}
function setKey(k) { h.writeCfg({ inworldApiKey: String(k || '').trim() }); state.status = 'disconnected'; state.error = ''; return status(); }

/** text -> { ok, audio: Uint8Array (MP3) } or { ok: false, error } */
async function say(text, voice, encoding = 'MP3') {
  text = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 400);
  if (!text) return { ok: false, error: 'empty' };
  const k = key(); if (!k) { state.status = 'nokey'; return { ok: false, error: 'nokey' }; }
  if (usage().chars + text.length > DAY_LIMIT) return { ok: false, error: 'limit' };
  const voiceId = require('./modlines.js').safeVoice(voice) || VOICES[0];      // (the eight English ones or a German voice of the account)
  const ac = new AbortController(), timer = setTimeout(() => ac.abort(), 15000);
  try {
    const r = await fetch(url() + '/tts/v1/voice:stream', { method: 'POST', signal: ac.signal,
      headers: { Authorization: auth(k), 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ text, voiceId, modelId: MODEL, audioConfig: { audioEncoding: encoding, sampleRateHertz: 24000 } }) });
    if (!r.ok) { let msg = 'HTTP ' + r.status; try { const j = await r.json(); msg += ': ' + ((j.error && j.error.message) || j.message || ''); } catch { /* no body */ } throw new Error(msg); }
    // the answer comes as one JSON object per line; each carries a piece of the sound (Base64), decoded one by one
    const parts = []; let buf = '', err = '';
    const take = line => { line = line.trim(); if (!line) return; let o; try { o = JSON.parse(line); } catch { return; } if (o.error) { err = o.error.message || 'error ' + o.error.code; return; } const a = o.result && o.result.audioContent; if (a) parts.push(Buffer.from(a, 'base64')); };
    const dec = new TextDecoder();
    for await (const chunk of r.body) { buf += dec.decode(chunk, { stream: true }); let i; while ((i = buf.indexOf('\n')) >= 0) { take(buf.slice(0, i)); buf = buf.slice(i + 1); } }
    take(buf);
    if (err) throw new Error(err);
    if (!parts.length) throw new Error('no audio');
    addUsage(text.length);
    state.status = 'connected'; state.error = ''; state.lastOkAt = Date.now();
    return { ok: true, audio: new Uint8Array(Buffer.concat(parts)) };
  } catch (e) {
    state.status = 'error'; state.error = (e && e.name === 'AbortError') ? 'timeout' : String(e && e.message || e).slice(0, 200);
    console.error('[moderator]', state.error);
    return { ok: false, error: state.error };
  } finally { clearTimeout(timer); }
}

/** all voices of one language the account can use (lang: 'en' or 'de'); listing voices costs nothing */
async function listVoices(k, filter) {
  const found = new Map(); let page = '';
  for (let n = 0; n < 20; n++) {
    const q = new URLSearchParams({ filter }); if (page) q.set('pageToken', page);
    const r = await fetch(url() + '/voices/v1/voices?' + q, { headers: { Authorization: auth(k) } });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json(); for (const v of j.voices || []) { const id = String(v.voiceId || v.displayName || ''); if (id) found.set(id, { id, name: String(v.displayName || id).slice(0, 60), gender: String(v.gender || '').slice(0, 20), own: !!v.source && v.source !== 'SYSTEM' }); }
    page = j.nextPageToken || ''; if (!page) break;
  }
  return found;
}
/** which of the eight English voices the account really has, and which German voices there are */
async function checkVoices() {
  const k = key(); if (!k) return { ok: false, error: 'nokey' };
  try {
    const found = await listVoices(k, 'source = "SYSTEM" AND lang_code = "en"');
    const de = [...(await listVoices(k, 'lang_code = "de"')).values()].sort((x, y) => x.name.localeCompare(y.name, 'de'));
    state.status = 'connected'; state.error = '';
    return { ok: true, have: VOICES.filter(v => found.has(v)), missing: VOICES.filter(v => !found.has(v)), total: found.size, de };
  } catch (e) { state.status = 'error'; state.error = String(e && e.message || e).slice(0, 200); return { ok: false, error: state.error }; }
}

module.exports = { init, status, setKey, say, checkVoices, VOICES, DAY_LIMIT };
