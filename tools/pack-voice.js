// Puts the saved speech recordings of the PC into the phone version (no speech server there): only what the game can play, already trimmed and
// levelled like on the PC, plus a small list (manifest.json) and the speech switches. Nothing else from the settings file is copied (no keys).
const fs = require('fs'), path = require('path');
module.exports = function packVoice(SRC, OUT) {
  let all = {}; try { all = JSON.parse(fs.readFileSync(path.join(SRC, 'einstellungen', 'config.json'), 'utf8')); } catch { /* no settings: no recordings */ }
  const x = all.xopts || {}, voice = require(path.join(SRC, 'voice.js'));
  const countries = JSON.parse(fs.readFileSync(path.join(SRC, 'assets', 'countries.min.json'), 'utf8'));
  // (only reading functions of voice.js are used; init() is not called, so nothing is started and nothing is written)
  voice._setHost({ cfg: () => ({ xopts: x }), dir: n => path.join(SRC, n), countries: () => countries, send() {}, toGame() {} });
  const V = voice._mobile(); fs.mkdirSync(OUT, { recursive: true });
  let n = 0, bytes = 0;
  const newVoice = require(path.join(SRC, 'newvoice.js'));
  newVoice.init({ dir: n => path.join(SRC, n), opts: () => x, tts: async () => ({ ok: false }), de: require(path.join(SRC, 'modlines.js')).translator(countries, x.modDe) });      // (only reading: nothing is recorded while packing)
  const german = newVoice.on() && x.modLang === 'de';      // German: the old recordings are English and never go to the phone
  const put = (pcm, text) => { const t = text || (pcm && pcm.t), better = newVoice.on() && t ? newVoice.get(t) : null, src = better || (german ? null : pcm); if (!src || !src.length) return null; const out = V.finish(src), f = 'v' + (++n) + '.pcm'; fs.writeFileSync(path.join(OUT, f), out); bytes += out.length; return f; };
  const man = { switches: {}, countries: {}, intro: [], tour: [], greet: [], outro: [], follow: [], friend: null, tail: null, names: {}, bots: {}, botVariants: {} };
  for (const k of ['voiceFollow', 'voiceCountries', 'voiceBots', 'voiceBotsSpeak', 'voiceBotThanks', 'voiceBotsMark', 'voiceThanksFollow', 'voiceIntroOn', 'voicePartIntro', 'voicePartCountry', 'voicePartOutro', 'voiceVol', 'voiceBotGreetSec', 'voiceBotThanksSec', 'voiceBotCountrySec', 'voiceBotCountryMode', 'voiceBotCountryEvery']) if (x[k] !== undefined) man.switches[k] = x[k];
  for (const c of countries) {
    const k = V.countrySelected(c.id), name = put(k ? V.countryVariantPcm(c.id, k) : null, c.name + '.');      // (a new recording counts also without an old one)
    const sentence = name ? null : put(V.tplList().map(t => V.readCache(V.countryKey(c.id, t))).find(Boolean));
    if (name || sentence) man.countries[c.id] = { name, sentence };
  }
  const rows = (kind, scene) => V.libChosen(kind, scene).map(r => ({ f: put(r.pcm), weight: r.weight || 1 })).filter(r => r.f);
  man.intro = rows('cintro', 'points'); man.tour = rows('cintro', 'tour'); man.greet = rows('intro'); man.outro = rows('outro'); man.follow = rows('follow');
  man.friend = put(V.readCache(V.gkey('')), 'Hi friend, great to see you!'); man.tail = put(V.readCache(V.tail().key), V.tail().text);
  const known = Object.values(V.loadKnown()).map(v => v.n), choice = V.readChoices();
  const testDir = path.join(SRC, 'stimme', 'test'), botSlugs = fs.existsSync(testDir) ? fs.readdirSync(testDir).map(f => (/^g4-(.+?)-[a-z]{2}-.+\.pcm$/.exec(f) || [])[1]).filter(Boolean) : [];
  for (const raw of known) { const nm = V.cleanName(raw); if (!nm) continue; const full = V.readCache(V.gkey(nm)), short = V.readCache(V.nameKey4(nm)); if (full || short) man.names[V.slug(nm)] = { name: put(short, nm + '!'), full: put(full) }; }
  for (const s of new Set([...botSlugs, ...Object.keys(choice)])) {
    const nameSound = V.readCache('g4-' + s, true); const botFile = put(nameSound, s.replace(/_/g, ' ') + '!'); if (botFile) man.bots[s] = botFile;
    if (choice[s]) { const f = put(V.botVarRead(s, choice[s])); if (f) man.botVariants[s] = f; }
  }
  // the AI moderator: every saved piece of the voice (file name = hash of the text), so the phone finds the sentences, numbers, countries and names like the PC
  const lang = x.modLang === 'de' ? 'de' : 'en', mv = require(path.join(SRC, 'modlines.js')).voiceFor({ ...x, modVoice: x.modVoice || 'Theodore' }, lang), iw = path.join(SRC, 'stimme', 'inworld', mv + (lang === 'de' ? '_de' : '')), mod = [];
  if (fs.existsSync(iw)) { fs.mkdirSync(path.join(OUT, 'inworld'), { recursive: true }); for (const f of fs.readdirSync(iw)) if (/^[0-9a-f]{20}\.pcm$/.test(f) && fs.statSync(path.join(iw, f)).size > 400) { fs.copyFileSync(path.join(iw, f), path.join(OUT, 'inworld', f)); mod.push(f.slice(0, 20)); bytes += fs.statSync(path.join(iw, f)).size; } }
  man.mod = { voice: mv, lang, files: mod }; man.texts = { modVoiceDe: x.modVoiceDe || '', modLang: lang, modLines: x.modLines || '', modDe: x.modDe || '' };      // (the phone speaks the language of the PC and the user's sentences)
  fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(man));
  console.log('speech: ' + n + ' recordings, ' + (bytes / 1048576).toFixed(1) + ' MB; countries ' + Object.keys(man.countries).length + ', names ' + Object.keys(man.names).length + ', bots ' + Object.keys(man.bots).length + ', intros ' + man.greet.length + ', outros ' + man.outro.length);
};
