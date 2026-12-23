// Safe reading and writing of the small data files (settings, player accounts, sound library):
// - written into a helper file first and then renamed, so a crash can never leave a half-written file
// - the newest good version is also kept as <file>.bak
// - a damaged file is never silently thrown away: it is kept as <file>.broken-<time>, the backup is loaded instead, and the user is told
const fs = require('fs'), path = require('path');
let notifier = null;
const notify = t => { try { if (notifier) notifier(t); } catch { /* optional */ } };
function parseFile(f) { try { return { ok: true, data: JSON.parse(fs.readFileSync(f, 'utf8').replace(/^﻿/, '')) }; } catch (e) { return { ok: false, error: e }; } }
function keepBroken(f) { const b = f + '.broken-' + new Date().toISOString().replace(/[:.]/g, '-'); try { fs.copyFileSync(f, b); return b; } catch { return ''; } }
/** { data, status }: status 'ok' | 'missing' (no file) | 'recovered' (damaged, taken from the backup) | 'lost' (damaged, no backup; the damaged file is kept) */
function readJson(f) {
  if (!fs.existsSync(f)) return { data: null, status: 'missing' };
  const m = parseFile(f); if (m.ok) return { data: m.data, status: 'ok' };
  const kept = keepBroken(f), bk = parseFile(f + '.bak'), name = path.basename(f);
  if (bk.ok) { try { fs.copyFileSync(f + '.bak', f); } catch { /* the backup data is still used */ } notify('Die Datei „' + name + '“ war beschädigt und wurde aus der Sicherung wiederhergestellt. Die beschädigte Datei liegt als ' + path.basename(kept || f) + ' daneben.'); return { data: bk.data, status: 'recovered' }; }
  if (kept && m.error instanceof SyntaxError) { try { fs.unlinkSync(f); } catch { /* it is reported again next time */ } }      // (the copy is there: without this every further reading would make another copy and another message; only when the CONTENT is damaged, never when the file could just not be read for a moment)
  notify('Die Datei „' + name + '“ war beschädigt und es gab keine Sicherung. Die beschädigte Datei wurde aufbewahrt (' + path.basename(kept || f) + '), es wird mit leeren Werten weitergemacht.');
  return { data: null, status: 'lost' };
}
/** writes atomically; keeps the last good version as .bak */
function writeJson(f, obj, pretty) {
  const s = JSON.stringify(obj, null, pretty ? 2 : 0); fs.mkdirSync(path.dirname(f), { recursive: true });
  const tmp = f + '.tmp'; fs.writeFileSync(tmp, s); JSON.parse(fs.readFileSync(tmp, 'utf8'));      // (what was written can be read back)
  fs.renameSync(tmp, f);
  try { fs.copyFileSync(f, f + '.bak'); } catch { /* optional */ }      // (the backup is always the newest good version)
}
module.exports = { readJson, writeJson, keepBroken, setNotifier: fn => { notifier = fn; } };
