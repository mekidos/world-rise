// The sentences of the AI moderator (one list for the game and for the recording block).
// A sentence without {name} / {country} is recorded as a whole (way 2); a sentence with them is cut at the place holders:
// the fixed pieces are recorded once, the name and the country are separate pieces (way 1). Countries are already recorded ("Germany.");
// a viewer's name is recorded once when it is needed ("Anna!") and saved.
const LINES = {
  welcome: ['Welcome {name}! Glad you\'re here!', 'Hey {name}, ready for a round of World Rise?', 'Good to see you, {name}! Let\'s play!', '{name} just joined! Welcome to the game!', 'Hey there {name}! Pick a country and let\'s go!', 'Welcome in, {name}! Which country is yours?', 'Hi {name}! Type a country and help it rise!', 'Hello {name}! Great to have you here!', '{name} is in the house! Welcome!', 'Welcome aboard, {name}! Choose your country!', 'Hey {name}! Type a country and score points!', 'A warm welcome to {name}!'],
  score: ['{name} scores points for {country}! Nice one!', '{name} pushes {country} up! Great move!', 'Points for {country}, thanks to {name}!', '{name} sends {country} to the top! Wow!', 'Great job, {name}! {country} gets points!', '{country} is rising, thanks to {name}!', 'Nice play, {name}! {country} loves it!', '{name} backs {country}! Keep it coming!'],
  lead: ['{country} takes the lead! Exciting!', '{country} is in first place now!', 'New leader: {country}! Who can catch them?', '{country} jumps into the lead!', 'Watch out! {country} is on top now!', '{country} is leading the pack!', 'All eyes on {country}! They lead now!', '{country} grabs first place!'],
  start: ['A new round begins! Type a country in the chat!', 'New round! Pick your country and let\'s go!', 'Here we go! A new round is starting!', 'Round starts now! Type a country!', 'Let the new round begin! Pick a country!', 'Fresh round, fresh chances! Type your country!'],
  end: ['Round over! Let\'s see who won!', 'Time\'s up! Let\'s see the winner!', 'That\'s the end of the round! Who won?', 'And that\'s a wrap! Let\'s check the results!', 'The round is over! Here come the results!', 'Finished! Let\'s see how it ended!'],
  almost: ['{country} is about to win! Keep typing!', 'Only seconds left! {country} is almost there!', '{country} is close to winning! Don\'t stop!', 'Final seconds! {country} could take it!', 'Can anyone stop {country} now?'],
  gift: ['Thanks for the gift, {name}! Appreciate it!', 'Thank you, {name}! That helps a lot!', 'You\'re the best, {name}! Thanks for the gift!', 'A gift from {name}! You are so kind!', 'Thank you so much, {name}!', '{name} sends a gift! We love it!'],
  bigGift: ['Wow, {name}! That\'s so generous! Thank you!', 'Huge thanks, {name}! That was amazing!', '{name}, you are a legend! Thank you!', 'Incredible gift from {name}! Thank you so much!', 'Wow! {name} just made our day!'],
  rose: ['Nice roses, {name}! You\'re awesome!', 'Roses from {name}! Thank you!', 'A rose from {name}! So sweet!', 'Thanks for the rose, {name}!', '{name} is spreading the love with roses!'],
  idle: ['Type a country in the chat to score points!', 'Which country will win today? Let me know!', 'Don\'t be shy! Type a country name and join the game!', 'The globe is waiting! Pick your favorite country!', 'Come on, let\'s get this game started! Type a country!', 'Who is going to push their country to the top?', 'Type your country and see it rise!', 'Quiet in here! Let\'s get some points going!', 'Your country needs you! Type its name!', 'Hello chat! Which country wins this round?'],
  come_kraken: ['Something huge is rising from the deep!', 'The Kraken has arrived! Hold on tight!', 'Tentacles everywhere! The Kraken is here!', 'The sea is boiling! The Kraken awakens!', 'Look out! A giant Kraken is coming for the globe!'],
  come_golem: ['The ground is shaking! The Golem is coming!', 'A giant Golem is stomping closer!', 'Stone and fury! The Golem has arrived!', 'Can anyone stop the mighty Golem?', 'The Golem is here! Stay calm, everyone!'],
  come_worm: ['Something is moving under the sand! A giant worm!', 'The great Worm has appeared! Look at it!', 'Watch out! The Worm is slithering in!', 'A giant worm is crawling toward the globe!', 'The Worm is hungry and it is coming closer!'],
  come_maw: ['A giant mouth is opening in the sky! The Maw!', 'The Maw has appeared! It looks hungry!', 'Danger! The hungry Maw is here!', 'The Maw is opening wide! Brace yourselves!', 'What a monster mouth! The Maw is coming!'],
  come_frost: ['The air is freezing! The Frost Guardian is here!', 'It is getting cold! Frost is spreading!', 'The Frost Guardian has arrived! Brrr!', 'Ice everywhere! The Frost Guardian is awake!', 'A chill runs down the globe! Frost is coming!'],
  come_meteor: ['Look up! A meteor is racing toward us!', 'Incoming! A huge meteor is coming in!', 'A fiery meteor is heading for the globe!', 'Meteor alert! Everyone look to the sky!', 'A burning rock is falling from space!'],
  come_station: ['A giant battle station is moving into orbit!', 'Danger from space! The battle station has arrived!', 'The battle station is charging its weapon!', 'A huge station is coming. This looks bad!', 'The battle station has found our globe!'],
  come_hero: ['A hero is coming to the rescue!', 'Look! The superhero is flying in!', 'Up in the sky! It\'s our hero!', 'The hero has arrived! Hope is here!', 'The hero is on the way! Hold on!'],
  come_cat: ['The lucky cat is waving at us!', 'Look at that! The lucky cat has appeared!', 'The lucky cat is here! What will it do?', 'A giant cat paw is coming! Is it luck or doom?', 'Meow! The lucky cat is watching the globe!'],
  doom_kraken: ['The Kraken wraps the globe! Game over!', 'Crushed by tentacles! The game is over!', 'The Kraken pulls the world down! Game over!', 'Nothing can stop the Kraken now! Game over!', 'The Kraken wins! The globe is gone!', 'Down into the deep it goes! Game over!'],
  doom_golem: ['The Golem smashes the globe! Game over!', 'One mighty punch! The game is over!', 'The Golem crushes everything! Game over!', 'Rock solid destruction! The globe is gone!', 'The Golem wins this round! Game over!', 'The ground cracks and the world breaks! Game over!'],
  doom_worm: ['The Worm swallows the globe! Game over!', 'Eaten whole! The game is over!', 'The giant Worm devours everything! Game over!', 'The Worm bursts out and breaks the world! Game over!', 'Nothing is left but sand! Game over!', 'The Worm wins! The globe is gone!'],
  doom_maw: ['The Maw swallows everything! Game over!', 'Into the endless mouth! The game is over!', 'The Maw devours the globe! Game over!', 'One huge bite and it\'s all gone! Game over!', 'The hungry Maw has won! Game over!', 'The world is gone. The Maw is full! Game over!'],
  doom_frost: ['The globe freezes solid! Game over!', 'Frozen in time! The game is over!', 'The ice takes everything! Game over!', 'The Frost Guardian freezes the world! Game over!', 'Ice cold and shattered! The globe is gone!', 'Everything turns to ice and breaks! Game over!'],
  doom_meteor: ['The meteor hits the globe! Game over!', 'Impact! The world is on fire! Game over!', 'A direct hit! The game is over!', 'The meteor smashes everything! Game over!', 'Boom! The globe is shattered! Game over!', 'From space to ruin! The globe is gone! Game over!'],
  doom_station: ['The battle station fires! Game over!', 'One shot and the globe is gone! Game over!', 'The laser hits! The game is over!', 'The battle station destroys the world! Game over!', 'Nothing can stop that beam! Game over!', 'The station has won! The globe explodes! Game over!'],
  doom_cat: ['The lucky cat strikes! Game over!', 'One paw and the globe is gone! Game over!', 'So much for lucky! The game is over!', 'The cat\'s paw burns into the globe! Game over!', 'Meow! And the world falls apart! Game over!'],
  doom_hero: ['Even the hero can\'t save us now! Game over!', 'The hero hits the globe! The game is over!', 'A heroic strike, and the globe is gone! Game over!', 'The hero went too far! Game over!', 'What a punch! The globe is shattered! Game over!'],
  burst: ['The globe is gone! Game over!', 'And that\'s the end of the game!', 'Game over! The world has fallen!', 'It\'s all over! The globe has burst!', 'Boom! The game has come to an end!', 'The globe is in pieces! Game over!', 'That\'s it, folks! The game is over!', 'What a way to end it! Game over!'],
  rebuild: ['But wait! The globe is coming back together!', 'The pieces are flying back! The world is rebuilt!', 'The globe is whole again! What a comeback!', 'Like nothing ever happened! The globe is back!', 'The world rises again! Welcome back!', 'All repaired! Let\'s see the results!'],
  wheel: ['The wheel is spinning! What will it be?', 'Round and round it goes! Who will it pick?', 'The wheel of fate is turning!', 'Spin, wheel, spin! Where will it stop?', 'The wheel decides! Fingers crossed!', 'Here comes the wheel! Something big is coming!', 'Hold your breath! The wheel is spinning!', 'The wheel is spinning! Anything can happen!'],
  show_santa: ['Ho ho ho! Look, it is Santa Claus!', 'Santa is flying over the globe!', 'Is that Santa? Merry Christmas, everyone!', 'Jingle bells! Santa\'s sleigh is in the sky!', 'Santa is here! Have you been good this year?'],
  show_ufo: ['A UFO! We are not alone!', 'Look at that! A flying saucer is passing by!', 'A UFO is hovering over the globe!', 'Unidentified flying object! Is anyone home up there?', 'The aliens are visiting! Wave hello!'],
  show_cows: ['Cows from the sky! Is this real?', 'The aliens are dropping cows! Moo!', 'It\'s raining cows! What a day!', 'A UFO is dropping cows on the globe!', 'Moo! Flying cows are coming down!'],
  show_astronaut: ['An astronaut is floating by! Hello up there!', 'Look, a real astronaut is passing by!', 'Houston, we have a visitor! An astronaut!', 'An astronaut is waving at us! Wave back!', 'A tiny astronaut is drifting past the globe!'],
  show_invaders: ['Space invaders! They are coming for the globe!', 'Retro aliens are marching in!', 'The invaders have arrived! Pew pew pew!', 'Aliens in rows! It\'s a classic invasion!', 'Look out! The space invaders are here!'],
  city: ['Let\'s take a look at the capital of {country}!', 'Time for a quick trip to {country}!', 'Now flying to {country}!', 'Let\'s visit {country} while we wait!', 'Next stop: {country}!'],
  pick_kraken: ['The wheel has chosen the Kraken!', 'It\'s the Kraken! Oh no!', 'The Kraken is coming for us!'],
  pick_golem: ['The wheel picked the Golem!', 'It\'s the Golem! Brace yourselves!', 'Here comes the mighty Golem!'],
  pick_worm: ['The wheel stopped on the Worm!', 'It\'s the giant Worm! Look out!', 'The Worm has been chosen!'],
  pick_maw: ['The wheel picked the hungry Maw!', 'It\'s the Maw! Run!', 'The Maw has been chosen! Oh no!'],
  pick_frost: ['The wheel chose the Frost Guardian!', 'It\'s the Frost Guardian! Brrr!', 'Ice is coming! The Frost Guardian it is!'],
  pick_meteor: ['The wheel picked the Meteor!', 'It\'s the Meteor! Look up!', 'A meteor it is! Hold on!'],
  pick_station: ['The wheel chose the Battle Station!', 'It\'s the Battle Station! Danger!', 'The Battle Station has been picked!'],
  pick_hero: ['The wheel picked the Hero! Lucky us!', 'It\'s the Hero! Hooray!', 'The Hero has been chosen!'],
  pick_cat: ['The wheel chose the Lucky Cat!', 'It\'s the Lucky Cat! Meow!', 'Lucky Cat, here we go!'],
  winner_cap: ['And the winner of this round is {country}! The capital is {capital}!', 'And the winner is... {country}! Its capital city is {capital}!', 'The crown goes to {country}! The capital is {capital}!', 'Congratulations, {country}! You win this round! Home of {capital}!', 'Round winner: {country}! Capital city: {capital}!'],
  winner: ['And the winner of this round is {country}!', 'The crown goes to {country}!', 'Congratulations, {country}! You win this round!', 'Round over! {country} takes the victory!', 'And the winner is... {country}!'],
  test: ['Hi, I\'m your AI moderator for World Rise!', 'Germany takes the lead! Exciting!', 'Thanks for the gift, tester! Appreciate it!'],
};
/** the default sentences of Build 129 and before: a saved list that is still exactly this was never changed by the user and takes the (longer) new defaults */
const LEGACY = {
  welcome: ['Welcome {name}! Glad you\'re here!', 'Hey {name}, ready for a round of World Rise?', 'Good to see you, {name}! Let\'s play!', '{name} just joined! Welcome to the game!', 'Hey there {name}! Pick a country and let\'s go!', 'Welcome in, {name}! Which country is yours?', 'Hi {name}! Type a country and help it rise!'],
  score: ['{name} scores points for {country}! Nice one!', '{name} pushes {country} up! Great move!', 'Points for {country}, thanks to {name}!'],
  lead: ['{country} takes the lead! Exciting!', '{country} is in first place now!', 'New leader: {country}! Who can catch them?'],
  start: ['A new round begins! Type a country in the chat!', 'New round! Pick your country and let\'s go!'],
  end: ['Round over! Let\'s see who won!', 'Time\'s up! Let\'s see the winner!'],
  almost: ['{country} is about to win! Keep typing!', 'Only seconds left! {country} is almost there!'],
  gift: ['Thanks for the gift, {name}! Appreciate it!', 'Thank you, {name}! That helps a lot!'],
  bigGift: ['Wow, {name}! That\'s so generous! Thank you!', 'Huge thanks, {name}! That was amazing!'],
  rose: ['Nice roses, {name}! You\'re awesome!', 'Roses from {name}! Thank you!'],
  idle: ['Type a country in the chat to score points!', 'Which country will win today? Let me know!', 'Don\'t be shy! Type a country name and join the game!', 'The globe is waiting! Pick your favorite country!', 'Come on, let\'s get this game started! Type a country!'],
};
/** a template -> pieces: { t: fixed text } | { name: true } | { country: true }; a sign right behind a place holder is dropped (the piece brings its own) */
function split(tpl) {
  const out = []; const re = /\{(name|country|capital)\}[!.,?]*/g; let at = 0, m;
  while ((m = re.exec(tpl))) { const s = tpl.slice(at, m.index).trim(); if (s) out.push({ t: s }); out.push(m[1] === 'name' ? { name: true } : m[1] === 'capital' ? { capital: true } : { country: true }); at = re.lastIndex; }
  const rest = tpl.slice(at).trim(); if (rest) out.push({ t: rest });
  return out;
}
/** the sentences that are really used: the defaults, or what the user changed in the sentence editor (settings field modLines, a JSON text { kind: [sentences] }); the kind "test" is never changed */
const MAXN = 30, MAXLEN = 160;
function effective(json) {
  let o = {}; try { o = typeof json === 'string' ? JSON.parse(json || '{}') : (json || {}); } catch { o = {}; }
  const out = {};
  for (const k of Object.keys(LINES)) { const a = k !== 'test' && o && Array.isArray(o[k]) ? o[k].map(x => String(x).replace(/\s+/g, ' ').trim().slice(0, MAXLEN)).filter(Boolean).slice(0, MAXN) : []; const same = LEGACY[k] && JSON.stringify(a) === JSON.stringify(LEGACY[k]); out[k] = a.length && !same ? a : LINES[k].slice(); }
  return out;
}
/** the place holders each kind of event can fill (the others would be read as "friend" / "that country") */
const ALLOWED = { welcome: ['name'], score: ['name', 'country'], lead: ['country'], start: [], end: [], almost: ['country'], gift: ['name'], bigGift: ['name'], rose: ['name'], idle: [], city: ['country'], winner_cap: ['country', 'capital'], winner: ['country'], test: [] };
/** checks one sentence: returns an error text or '' */
function check(kind, tpl) {
  const t = String(tpl || '').trim(); if (!t) return 'leer';
  if (t.length > MAXLEN) return 'zu lang (höchstens ' + MAXLEN + ' Zeichen)';
  const used = [...t.matchAll(/\{([^}]*)\}/g)].map(m => m[1]), ok = ALLOWED[kind] || [];
  for (const u of used) if (u !== 'name' && u !== 'country' && u !== 'capital') return 'unbekannter Platzhalter {' + u + '}';
  for (const u of used) if (!ok.includes(u)) return 'der Platzhalter {' + u + '} gibt es bei diesem Anlass nicht';
  for (const p of split(t)) if (p.t && p.t.length > 80) return 'ein Satzteil ist länger als 80 Zeichen (Platzhalter {name} oder {country} dazwischen setzen)';
  if (!split(t).some(p => p.t)) return 'es fehlt fester Text';
  return '';
}
/** the fixed pieces of all sentences (for recording): whole sentences and the fixed pieces between the place holders */
/** the spoken countdown before a round and the shout at its start (short pieces, recorded once like the others) */
const COUNT = { 5: 'Five!', 4: 'Four!', 3: 'Three!', 2: 'Two!', 1: 'One!', go: 'Let\'s go!' };
function fixedTexts(lines = LINES, count = COUNT) {
  const s = new Set(Object.values(count));
  for (const l of Object.values(lines)) for (const tpl of l) for (const p of split(tpl)) if (p.t) s.add(p.t);
  return [...s];
}
// ---- German: a dictionary English -> German; the user's changes (settings field modDe, JSON) come first
const { LINES_DE, MORE_DE, CAPITALS_DE } = require('./modlines-de.js');
const DE = { ...MORE_DE };
for (const k of Object.keys(LINES)) LINES[k].forEach((en, i) => { if (LINES_DE[k] && LINES_DE[k][i]) DE[en] = LINES_DE[k][i]; });
for (const [en, de] of Object.entries(CAPITALS_DE)) DE[en + '.'] = de + '.';
function germanUser(json) { let o = {}; try { o = typeof json === 'string' ? JSON.parse(json || '{}') : (json || {}); } catch { o = {}; } return o && typeof o === 'object' ? o : {}; }
/** the German text of an English one (moderator sentence, piece, library sentence, countdown, capital); null = there is none */
function german(en, user) { const u = germanUser(user)[en]; return (typeof u === 'string' && u.trim()) ? u.replace(/\s+/g, ' ').trim().slice(0, MAXLEN) : DE[en] || null; }
/** for recording: any English text -> German ("Germany." -> "Deutschland." by the country list); a text without a translation stays as it is */
function translator(countries, user) {
  const c = {}; for (const x of countries || []) if (x.names && x.names.de) c[x.name + '.'] = x.names.de + '.';
  const u = germanUser(user);
  return t => german(t, u) || c[t] || t;
}
/** the sentences of one language: German = the translations of the English sentences in use */
function inLang(lines, lang, user) { if (lang !== 'de') return lines; const out = {}; for (const k of Object.keys(lines)) out[k] = lines[k].map(t => german(t, user)).filter(Boolean); return out; }
const countIn = (lang, user) => { const o = {}; for (const [k, v] of Object.entries(COUNT)) o[k] = lang === 'de' ? german(v, user) || v : v; return o; };
// the voice the moderator speaks with: in German the chosen German voice (modVoiceDe), without one the English voice
const safeVoice = v => String(v || '').replace(/[^\p{L}\p{N}_-]/gu, '').slice(0, 80);
const voiceFor = (o, lang) => (((lang || o.modLang) === 'de') && safeVoice(o.modVoiceDe)) || safeVoice(o.modVoice) || 'Trevor';
module.exports = { safeVoice, voiceFor, germanUser, DE, german, translator, inLang, countIn, COUNT, LINES, split, fixedTexts, effective, check, ALLOWED, MAXN, MAXLEN };
