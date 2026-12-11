// The sentences of the AI moderator (one list for the game and for the recording block).
// A sentence without {name} / {country} is recorded as a whole (way 2); a sentence with them is cut at the place holders:
// the fixed pieces are recorded once, the name and the country are separate pieces (way 1). Countries are already recorded ("Germany.");
// a viewer's name is recorded once when it is needed ("Anna!") and saved.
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
/** a template -> pieces: { t: fixed text } | { name: true } | { country: true }; a sign right behind a place holder is dropped (the piece brings its own) */
function split(tpl) {
  const out = []; const re = /\{(name|country)\}[!.,?]*/g; let at = 0, m;
  while ((m = re.exec(tpl))) { const s = tpl.slice(at, m.index).trim(); if (s) out.push({ t: s }); out.push(m[1] === 'name' ? { name: true } : { country: true }); at = re.lastIndex; }
  const rest = tpl.slice(at).trim(); if (rest) out.push({ t: rest });
  return out;
}
/** the sentences that are really used: the defaults, or what the user changed in the sentence editor (settings field modLines, a JSON text { kind: [sentences] }); the kind "test" is never changed */
const MAXN = 12, MAXLEN = 160;
function effective(json) {
  let o = {}; try { o = typeof json === 'string' ? JSON.parse(json || '{}') : (json || {}); } catch { o = {}; }
  const out = {};
  for (const k of Object.keys(LINES)) { const a = k !== 'test' && o && Array.isArray(o[k]) ? o[k].map(x => String(x).replace(/\s+/g, ' ').trim().slice(0, MAXLEN)).filter(Boolean).slice(0, MAXN) : []; out[k] = a.length ? a : LINES[k].slice(); }
  return out;
}
/** the place holders each kind of event can fill (the others would be read as "friend" / "that country") */
const ALLOWED = { welcome: ['name'], score: ['name', 'country'], lead: ['country'], start: [], end: [], almost: ['country'], gift: ['name'], bigGift: ['name'], rose: ['name'], idle: [], test: [] };
/** checks one sentence: returns an error text or '' */
function check(kind, tpl) {
  const t = String(tpl || '').trim(); if (!t) return 'leer';
  if (t.length > MAXLEN) return 'zu lang (höchstens ' + MAXLEN + ' Zeichen)';
  const used = [...t.matchAll(/\{([^}]*)\}/g)].map(m => m[1]), ok = ALLOWED[kind] || [];
  for (const u of used) if (u !== 'name' && u !== 'country') return 'unbekannter Platzhalter {' + u + '}';
  for (const u of used) if (!ok.includes(u)) return 'der Platzhalter {' + u + '} gibt es bei diesem Anlass nicht';
  for (const p of split(t)) if (p.t && p.t.length > 80) return 'ein Satzteil ist länger als 80 Zeichen (Platzhalter {name} oder {country} dazwischen setzen)';
  if (!split(t).some(p => p.t)) return 'es fehlt fester Text';
  return '';
}
/** the fixed pieces of all sentences (for recording): whole sentences and the fixed pieces between the place holders */
function fixedTexts(lines = LINES) {
  const s = new Set();
  for (const l of Object.values(lines)) for (const tpl of l) for (const p of split(tpl)) if (p.t) s.add(p.t);
  return [...s];
}
module.exports = { LINES, split, fixedTexts, effective, check, ALLOWED, MAXN, MAXLEN };
