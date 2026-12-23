// Builds the web part of the Android version (phone and tablet) from the PC game:
//   node tools/build-android.js           -> ../worldrise-android/www
// The game, the settings and all options are the SAME files as in the PC version, so every change made there is in the app after the next build.
const fs = require('fs'), path = require('path');
const SRC = path.resolve(__dirname, '..'), OUT = path.resolve(SRC, '..', 'worldrise-android', 'www');
const cp = (a, b) => { fs.mkdirSync(path.dirname(b), { recursive: true }); fs.copyFileSync(a, b); };
function copyDir(a, b, skip = () => false) {
  fs.mkdirSync(b, { recursive: true });
  for (const f of fs.readdirSync(a)) { const s = path.join(a, f), d = path.join(b, f); if (skip(s)) continue; fs.statSync(s).isDirectory() ? copyDir(s, d, skip) : cp(s, d); }
}
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
copyDir(path.join(SRC, 'assets'), path.join(OUT, 'assets'), s => /countries\.json$/.test(s));      // (the game uses countries.min.json)
copyDir(path.join(__dirname, 'mobile', 'klein'), path.join(OUT, 'assets', 'klein'));      // the earth pictures of the saving mode for weak phones
copyDir(path.join(SRC, 'node_modules', 'flag-icons', 'flags', '4x3'), path.join(OUT, 'node_modules', 'flag-icons', 'flags', '4x3'));
// the pictures the user changed on the PC (extras folder) go along: built-in ones that were replaced (PNG, WebP, JPG, SVG) and the own pictures
{
  const NAMES = ['astronaut', 'cat_head', 'cat_paw', 'alien', 'invader', 'ufo', 'ufo_drop', 'cow', 'santa', 'satellite', 'hero', 'title', 'ending', 'w_kraken', 'w_golem', 'w_worm', 'w_maw', 'w_frost', 'w_meteor', 'w_station', 'w_hero', 'w_cat', 'cloud_heart', 'cloud_star', 'cloud_cat', 'cloud_rabbit', 'cloud_fish', 'cloud_smiley', 'cloud_moon', 'cloud_paw'], IMG = /\.(svg|png|jpe?g|webp)$/i, man = { builtin: {}, custom: [] }, ex = path.join(SRC, 'extras');
  if (fs.existsSync(ex)) {
    const subOf = n => n === 'title' ? ['titelbilder', 'Standardbild'] : n === 'ending' ? ['abschlussbilder', 'Standardbild'] : /^cloud_/.test(n) ? ['wolken', n] : /^w_/.test(n) ? ['rad-symbole', n] : ['bilder', n];
    const findFile = n => { const [sub, base] = subOf(n); for (const [d, b] of [[path.join(ex, sub), base], [ex, n]]) { if (!fs.existsSync(d)) continue; const f = fs.readdirSync(d).find(x => x.toLowerCase().startsWith(b.toLowerCase() + '.') && IMG.test(x)); if (f) return [d, f]; } return [ex, null]; };
    for (const n of NAMES) { const [fd, f] = findFile(n); const dflt = path.join(SRC, 'assets', 'extras-default', n + '.svg'); if (f && !(f.endsWith('.svg') && fs.existsSync(dflt) && fs.readFileSync(path.join(fd, f)).equals(fs.readFileSync(dflt)))) { cp(path.join(fd, f), path.join(OUT, 'extras-user', n + path.extname(f))); man.builtin[n] = n + path.extname(f); } }
    const cu = path.join(ex, 'eigene'); if (fs.existsSync(cu)) for (const f of fs.readdirSync(cu)) if (IMG.test(f) && fs.statSync(path.join(cu, f)).size < 4e6) { cp(path.join(cu, f), path.join(OUT, 'extras-user', 'eigene', f)); man.custom.push(f); }
  }
  fs.mkdirSync(path.join(OUT, 'extras-user'), { recursive: true }); fs.writeFileSync(path.join(OUT, 'extras-user', 'manifest.json'), JSON.stringify(man));
}
// every script the two pages load goes along (so a new file in control.html is never forgotten here)
for (const page of ['control.html', 'game.html']) for (const m of fs.readFileSync(path.join(SRC, page), 'utf8').matchAll(/<script src="([^":]+\.js)"/g)) cp(path.join(SRC, m[1]), path.join(OUT, m[1]));
cp(path.join(__dirname, 'mobile', 'mobile-api.js'), path.join(OUT, 'mobile-api.js'));
cp(path.join(__dirname, 'mobile', 'mobile-voice.js'), path.join(OUT, 'mobile-voice.js'));
cp(path.join(__dirname, 'mobile', 'index.html'), path.join(OUT, 'index.html'));

const inject = (html, extraHead) => html.replace(/<script/, '<script src="mobile-voice.js"></script>\n<script src="mobile-api.js"></script>\n<script').replace('</head>', extraHead + '\n</head>');
let game = fs.readFileSync(path.join(SRC, 'game.html'), 'utf8');
require('./pack-voice.js')(SRC, path.join(OUT, 'voice'));
fs.writeFileSync(path.join(OUT, 'game.html'), inject(game, '<style>html.mobile, html.mobile * { touch-action: none; }</style>'));
let ctl = fs.readFileSync(path.join(SRC, 'control.html'), 'utf8');
const css = `<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
<style>
  html.mobile #winBox { display:none; }
  html.mobile #app { padding:6px 8px; }
  html.mobile #kopf1 { padding-right:50px; min-height:44px; }      /* (the closing cross of the window) */
  html.mobile #kopf2 .kb { height:36px; padding:0 10px; }
  html.mobile .pcOnly { display:none !important; }
  html.mobile #searchX { min-height:0; }
  @media (max-width: 480px) { html.mobile #kopf2 .kb { padding:0 8px; font-size:12.5px; gap:5px; } html.mobile #eWheel .ic, html.mobile #eMonster .ic, html.mobile #hdrArr .ic { display:none; } html.mobile #hdrArr { padding:0 10px; } }
  html.mobile #hdrMove, html.mobile .ord, html.mobile #picOpenCustom, html.mobile #monAddFile, html.mobile #monOpenFolder, html.mobile #openExtras, html.mobile #openMonsters { display:none !important; }
  html.mobile .pane { flex-direction:column !important; }
  html.mobile .col { flex:none !important; width:100% !important; }
  html.mobile .blk { width:100% !important; max-width:100% !important; }
  html.mobile .blk.hsized { height:auto !important; }
  html.mobile input[type=text], html.mobile input[type=number], html.mobile select { font-size:16px; }
  html.mobile button { min-height:34px; }
  html.mobile .nr, html.mobile .fz1, html.mobile .hmehr { min-height:26px; }
  /* speech on the device plays saved recordings only: the switches that need the speech server are hidden */
  html.mobile label:has([data-xo="voiceBack"]), html.mobile label:has([data-xo="voicePrefetch"]), html.mobile label:has([data-xo="voiceIdleFill"]) { display:none !important; }
  /* no Inworld voice and no picture bands on the device (the mascot settings in the same block stay) */
  html.mobile .modPc, html.mobile #nvBox, html.mobile [data-blk="moderator"] .bb > p.hint:first-child, html.mobile #modActive, html.mobile [data-blk="moderator"] .bb > .sw, html.mobile #modKey, html.mobile #modStatus, html.mobile #modWarn { display:none !important; }
  html.mobile [data-blk="moderator"] .bb > .row:has(#modKey), html.mobile [data-blk="moderator"] .bb > .row:has([data-xo="modVoice"]), html.mobile [data-blk="moderator"] .bb > .row:has([data-xo="modVol"]), html.mobile [data-blk="moderator"] .bb > .row:has(#modTest) { display:none !important; }
</style>`;
fs.writeFileSync(path.join(OUT, 'control.html'), inject(ctl, css));
console.log('www ready:', OUT);
