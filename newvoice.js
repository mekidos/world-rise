// The old sentences in the new (Inworld) voice: every sentence is recorded ONCE, saved as a file and then played from the file, free of charge.
// The files lie in stimme/inworld/<voice>/ (not in git, not in the package: they can hold viewer names). Key = the text itself.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
let H = null;      // { dir(name), opts(), tts(text, voice) }
const state = { running: false, done: 0, total: 0, error: '' };
function init(helpers) { H = helpers; }
const voiceName = lang => require('./modlines.js').voiceFor(H.opts(), lang);
const norm = t => String(t || '').replace(/\s+/g, ' ').trim();
// language 'de': the text is translated first and the file lies in the folder <voice>_de, so English and German recordings never mix
const langOf = lang => (lang || H.opts().modLang) === 'de' ? 'de' : 'en';
const say = (t, lang) => langOf(lang) === 'de' && H.de ? norm(H.de(norm(t))) : norm(t);
const file = (t, v, lang) => path.join(H.dir('stimme'), 'inworld', (v || voiceName(lang)) + (langOf(lang) === 'de' ? '_de' : ''), crypto.createHash('sha1').update(say(t, lang).toLowerCase()).digest('hex').slice(0, 20) + '.pcm');
const on = () => !!H && H.opts().modOn === true;      // the Inworld moderator is on: everything is spoken from the recordings
/** is it recorded? (only looks at the file, does not read it) */
function has(text, v, lang) { if (!H || !norm(text)) return false; try { return fs.statSync(file(text, v, lang)).size > 0; } catch { return false; } }
function get(text, v, lang) { if (!H || !norm(text)) return null; try { const b = fs.readFileSync(file(text, v, lang)); return b.length ? b : null; } catch { return null; } }
/** the sound without the WAV header (every piece of the streamed answer carries its own) */
function bare(buf) {
  const out = []; let at = 0;
  for (;;) {
    const r = buf.indexOf('RIFF', at, 'latin1');
    if (r < 0) { out.push(buf.subarray(at)); break; }
    out.push(buf.subarray(at, r));
    const d = buf.indexOf('data', r + 12, 'latin1'); if (d < 0 || d - r > 200) { out.push(buf.subarray(r, r + 4)); at = r + 4; continue; }
    at = d + 8;
  }
  const pcm = Buffer.concat(out); return pcm.subarray(0, pcm.length & ~1);
}
const pending = new Map();
/** records one sentence (costs money once); a sentence that is already saved is never asked for again */
function make(text, v, lang, force) {      // force: record again, the old file is replaced only when the new sound has arrived
  v = v || voiceName(lang);
  const have = force ? null : get(text, v, lang); if (have) return Promise.resolve({ ok: true, pcm: have, saved: true });
  const f = file(text, v, lang); if (pending.has(f)) return pending.get(f);
  const p = (async () => {
    const r = await H.tts(say(text, lang), v);
    if (!r || !r.ok) return { ok: false, error: (r && r.error) || 'error' };
    const pcm = bare(Buffer.from(r.audio)); if (pcm.length < 2400) return { ok: false, error: 'no audio' };
    try { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f + '.tmp', pcm); fs.renameSync(f + '.tmp', f); } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
    return { ok: true, pcm };
  })().finally(() => pending.delete(f));
  pending.set(f, p); return p;
}
const unique = texts => [...new Map(texts.map(norm).filter(Boolean).map(t => [t.toLowerCase(), t])).values()];
function plan(texts, lang) { const all = unique(texts), todo = all.filter(t => !has(t, undefined, lang)), size = l => l.reduce((n, t) => n + say(t, lang).length, 0), open = rest && rest.id === langOf(lang) + '|' + voiceName(lang) ? rest.texts : []; return { all: all.length, todo: todo.length, chars: size(todo), allChars: size(all), resume: open.length, resumeChars: size(open), lang: langOf(lang), voice: voiceName(lang), running: state.running, done: state.done, total: state.total, error: state.error }; }
/** records everything that is still missing (redo: everything again), one after the other. After a failure it waits and goes on; it stops after six failures in a row.
 *  A broken off "again" run is continued by the next one. */
let rest = null;      // (also read by plan: the question before recording says how much is really left)
async function makeAll(texts, lang, redo) {
  if (state.running) return { ok: false, error: 'running' };
  const v = voiceName(lang), id = langOf(lang) + '|' + v;      // (the voice chosen at the start, for the whole run)
  const all = redo === true;
  const todo = !redo ? unique(texts).filter(t => !has(t, undefined, lang)) : all && rest && rest.id === id ? unique(rest.texts) : unique(texts);
  Object.assign(state, { running: true, done: 0, total: todo.length, error: '' });
  let fails = 0; const open = new Set(todo);
  try {
    for (const t of todo) {
      let r = await make(t, v, lang, !!redo);
      while (!r.ok && r.error !== 'nokey' && r.error !== 'limit' && ++fails < 6) { state.error = r.error; await new Promise(res => setTimeout(res, Math.min(fails * 3000, 12000))); r = await make(t, v, lang, !!redo); }
      if (r.ok) { fails = 0; state.done++; state.error = ''; open.delete(t); } else { state.error = r.error; break; }
    }
  } finally { state.running = false; if (all) rest = open.size ? { id, texts: [...open] } : null; }
  return { ok: state.done === todo.length, done: state.done, total: todo.length, error: state.error };
}
const progress = () => ({ running: state.running, done: state.done, total: state.total, error: state.error });
module.exports = { progress, init, on, has, get, make, plan, makeAll, bare };
