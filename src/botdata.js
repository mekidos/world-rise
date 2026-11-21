// The 100 invented viewers ("bots") and their ten little profile pictures (simple flat illustrations, drawn here as SVG).
// Several bots share a picture: bot number n has picture n % 10.

const ALL_BOT_NAMES = [
  'Mia', 'Leon', 'Sofia', 'Noah', 'Emma', 'Lukas', 'Aylin', 'Mateo', 'Yuki', 'Omar',
  'Chloe', 'Ivan', 'Zara', 'Diego', 'Hana', 'Tom', 'Lena', 'Finn', 'Nora', 'Elias',
  'Ida', 'Paul', 'Lea', 'Ben', 'Maya', 'Jonas', 'Amira', 'Felix', 'Clara', 'Theo',
  'Ella', 'Jan', 'Luna', 'Ali', 'Anna', 'Max', 'Sara', 'Tim', 'Eva', 'Karl',
  'Rosa', 'Kai', 'Nele', 'Oskar', 'Mila', 'Emil', 'Jana', 'Nico', 'Liv', 'Hugo',
  'Sven', 'Ava', 'Pablo', 'Mina', 'Jakob', 'Ruby', 'Timo', 'Alma', 'Ravi', 'Ines',
  'Luca', 'Frida', 'Samir', 'Greta', 'Leo K', 'Tara', 'Moritz', 'Elif', 'Bruno', 'Vera',
  'Anton', 'Nina', 'Milo', 'Sina', 'Arda', 'Lotta', 'Joris', 'Kira', 'Dario', 'Emi',
  'Cem', 'Lia', 'Rafa', 'Tessa', 'Yara', 'Ole', 'Pia', 'Nils', 'Zoe', 'Ahmet',
  'Mara', 'Henri', 'Ayla', 'Basti', 'Cora', 'Dilan', 'Enzo', 'Fiona', 'Gabi', 'Ilya'
];

const sv = body => 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><defs><clipPath id="c"><circle cx="64" cy="64" r="64"/></clipPath></defs><g clip-path="url(#c)">' + body + '</g></svg>');
const eyes = (y = 62, dx = 17, r = 6) => `<circle cx="${64 - dx}" cy="${y}" r="${r}" fill="#222"/><circle cx="${64 + dx}" cy="${y}" r="${r}" fill="#222"/><circle cx="${64 - dx + 2}" cy="${y - 2}" r="2" fill="#fff"/><circle cx="${64 + dx + 2}" cy="${y - 2}" r="2" fill="#fff"/>`;
const smile = (y = 82, w = 16) => `<path d="M${64 - w} ${y} Q64 ${y + 16} ${64 + w} ${y}" stroke="#222" stroke-width="4" fill="none" stroke-linecap="round"/>`;

export const BOT_NAMES = ALL_BOT_NAMES.slice(0, 25);      // (25 bots: the first 25 names of the list)
export const BOT_AVATARS = [
  // 1 boy with brown hair on blue
  sv('<rect width="128" height="128" fill="#4aa8ff"/><circle cx="64" cy="120" r="42" fill="#ff7a59"/><circle cx="64" cy="66" r="36" fill="#ffd2a8"/><path d="M28 62 Q30 24 64 24 Q98 24 100 62 Q86 44 64 46 Q42 44 28 62Z" fill="#6b4226"/>' + eyes() + smile()),
  // 2 girl with ponytail on pink
  sv('<rect width="128" height="128" fill="#ff8fb8"/><circle cx="64" cy="120" r="42" fill="#7b5cff"/><circle cx="98" cy="56" r="14" fill="#f2c14e"/><circle cx="64" cy="66" r="36" fill="#ffd9bd"/><path d="M28 64 Q28 22 64 22 Q100 22 100 64 Q88 40 64 42 Q40 40 28 64Z" fill="#f2c14e"/>' + eyes() + '<circle cx="42" cy="78" r="6" fill="#ff9aa8" opacity=".7"/><circle cx="86" cy="78" r="6" fill="#ff9aa8" opacity=".7"/>' + smile()),
  // 3 orange cat on green
  sv('<rect width="128" height="128" fill="#5fd39a"/><path d="M26 56 L30 14 L58 36Z M102 56 L98 14 L70 36Z" fill="#ff9d3c"/><circle cx="64" cy="70" r="40" fill="#ff9d3c"/><path d="M40 62 q4 -14 10 0 M78 62 q4 -14 10 0" stroke="#fff" stroke-width="0" fill="none"/>' + eyes(66, 16, 6) + '<path d="M58 78 L70 78 L64 86Z" fill="#ff6f8f"/><path d="M64 86 Q56 96 48 90 M64 86 Q72 96 80 90" stroke="#222" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M30 80 H10 M30 88 L12 94 M98 80 H118 M98 88 L116 94" stroke="#222" stroke-width="2.5" stroke-linecap="round"/>'),
  // 4 robot on grey-blue
  sv('<rect width="128" height="128" fill="#8aa0c8"/><rect x="62" y="8" width="4" height="18" fill="#444"/><circle cx="64" cy="8" r="6" fill="#ff5a5a"/><rect x="26" y="28" width="76" height="66" rx="14" fill="#cfd8e8" stroke="#445" stroke-width="4"/><rect x="40" y="46" width="18" height="18" rx="4" fill="#1b2a4a"/><rect x="70" y="46" width="18" height="18" rx="4" fill="#1b2a4a"/><circle cx="49" cy="55" r="4" fill="#4de1ff"/><circle cx="79" cy="55" r="4" fill="#4de1ff"/><rect x="44" y="76" width="40" height="8" rx="3" fill="#445"/><path d="M52 76 v8 M60 76 v8 M68 76 v8 M76 76 v8" stroke="#cfd8e8" stroke-width="2"/><rect x="48" y="96" width="32" height="30" fill="#6e7fa5"/>'),
  // 5 panda on mint
  sv('<rect width="128" height="128" fill="#9be7c4"/><circle cx="30" cy="30" r="16" fill="#222"/><circle cx="98" cy="30" r="16" fill="#222"/><circle cx="64" cy="68" r="42" fill="#fff"/><ellipse cx="46" cy="62" rx="12" ry="15" fill="#222" transform="rotate(20 46 62)"/><ellipse cx="82" cy="62" rx="12" ry="15" fill="#222" transform="rotate(-20 82 62)"/><circle cx="47" cy="61" r="4" fill="#fff"/><circle cx="81" cy="61" r="4" fill="#fff"/><ellipse cx="64" cy="80" rx="8" ry="6" fill="#222"/><path d="M56 88 Q64 96 72 88" stroke="#222" stroke-width="3" fill="none" stroke-linecap="round"/>'),
  // 6 green alien on purple
  sv('<rect width="128" height="128" fill="#6a4cc9"/><path d="M64 14 C100 14 108 62 90 92 C80 108 48 108 38 92 C20 62 28 14 64 14Z" fill="#7cdc5e"/><ellipse cx="46" cy="62" rx="14" ry="20" fill="#111" transform="rotate(-18 46 62)"/><ellipse cx="82" cy="62" rx="14" ry="20" fill="#111" transform="rotate(18 82 62)"/><circle cx="50" cy="55" r="4" fill="#fff"/><circle cx="78" cy="55" r="4" fill="#fff"/><path d="M54 92 Q64 98 74 92" stroke="#235a18" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M52 16 L46 4 M76 16 L82 4" stroke="#7cdc5e" stroke-width="4" stroke-linecap="round"/><circle cx="46" cy="4" r="4" fill="#ffd84a"/><circle cx="82" cy="4" r="4" fill="#ffd84a"/>'),
  // 7 astronaut on dark blue
  sv('<rect width="128" height="128" fill="#1d2a5c"/><circle cx="20" cy="22" r="2" fill="#fff"/><circle cx="108" cy="30" r="2" fill="#fff"/><circle cx="100" cy="100" r="2" fill="#fff"/><circle cx="64" cy="68" r="46" fill="#f4f4f8"/><rect x="30" y="44" width="68" height="46" rx="22" fill="#2c3e6e"/><rect x="34" y="48" width="60" height="38" rx="19" fill="#3b86d6"/><ellipse cx="50" cy="58" rx="9" ry="5" fill="#fff" opacity=".55"/><circle cx="64" cy="70" r="10" fill="#ffd2a8"/><circle cx="60" cy="68" r="2" fill="#222"/><circle cx="68" cy="68" r="2" fill="#222"/><rect x="26" y="96" width="76" height="30" rx="14" fill="#f4f4f8"/><circle cx="64" cy="112" r="6" fill="#ff5a5a"/>'),
  // 8 frog on yellow
  sv('<rect width="128" height="128" fill="#ffd84a"/><circle cx="38" cy="40" r="20" fill="#5fc23c"/><circle cx="90" cy="40" r="20" fill="#5fc23c"/><circle cx="38" cy="40" r="11" fill="#fff"/><circle cx="90" cy="40" r="11" fill="#fff"/><circle cx="40" cy="42" r="6" fill="#222"/><circle cx="88" cy="42" r="6" fill="#222"/><ellipse cx="64" cy="76" rx="44" ry="36" fill="#5fc23c"/><path d="M32 82 Q64 108 96 82" stroke="#235a18" stroke-width="4" fill="none" stroke-linecap="round"/><circle cx="56" cy="66" r="2.5" fill="#235a18"/><circle cx="72" cy="66" r="2.5" fill="#235a18"/><circle cx="32" cy="80" r="5" fill="#ff9aa8" opacity=".7"/><circle cx="96" cy="80" r="5" fill="#ff9aa8" opacity=".7"/>'),
  // 9 pirate on teal
  sv('<rect width="128" height="128" fill="#2aa7a7"/><circle cx="64" cy="122" r="40" fill="#222"/><circle cx="64" cy="68" r="36" fill="#f2c9a0"/><path d="M26 54 Q64 14 102 54 L102 44 Q64 4 26 44Z" fill="#d6283c"/><path d="M26 54 Q64 40 102 54 L102 62 Q64 48 26 62Z" fill="#d6283c"/><circle cx="46" cy="70" r="6" fill="#222"/><circle cx="82" cy="70" r="11" fill="#222"/><path d="M71 62 L102 44" stroke="#222" stroke-width="3"/><circle cx="46" cy="68" r="2" fill="#fff"/><path d="M46 88 Q64 98 82 88" stroke="#7a3b1e" stroke-width="4" fill="none" stroke-linecap="round"/><circle cx="30" cy="84" r="5" fill="#ffd84a"/>'),
  // 10 wizard on violet
  sv('<rect width="128" height="128" fill="#8a5cff"/><path d="M64 4 L92 56 H36Z" fill="#3a2d8a"/><ellipse cx="64" cy="58" rx="40" ry="9" fill="#2c2270"/><path d="M64 20 l3 7 7 .6 -5.4 4.6 1.8 7 -6.4 -4 -6.4 4 1.8 -7 -5.4 -4.6 7 -.6Z" fill="#ffd84a"/><circle cx="64" cy="82" r="30" fill="#ffd2a8"/><path d="M36 86 Q64 140 92 86 Q90 116 64 124 Q38 116 36 86Z" fill="#e9e9f2"/>' + eyes(78, 12, 5) + '<path d="M56 90 Q64 96 72 90" stroke="#a04a3a" stroke-width="3" fill="none" stroke-linecap="round"/>')
];
