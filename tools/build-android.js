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
copyDir(path.join(SRC, 'node_modules', 'flag-icons', 'flags', '4x3'), path.join(OUT, 'node_modules', 'flag-icons', 'flags', '4x3'));
cp(path.join(SRC, 'game.bundle.js'), path.join(OUT, 'game.bundle.js'));
cp(path.join(SRC, 'control.js'), path.join(OUT, 'control.js'));
cp(path.join(__dirname, 'mobile', 'mobile-api.js'), path.join(OUT, 'mobile-api.js'));
cp(path.join(__dirname, 'mobile', 'index.html'), path.join(OUT, 'index.html'));

const inject = (html, extraHead) => html.replace(/<script/, '<script src="mobile-api.js"></script>\n<script').replace('</head>', extraHead + '\n</head>');
let game = fs.readFileSync(path.join(SRC, 'game.html'), 'utf8');
fs.writeFileSync(path.join(OUT, 'game.html'), inject(game, ''));
let ctl = fs.readFileSync(path.join(SRC, 'control.html'), 'utf8');
const css = `<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
<style>
  html.mobile #winBox { display:none; }
  html.mobile #app { padding:6px 8px; }
  html.mobile #top { padding-right:48px; flex-wrap:wrap; gap:6px; }
  html.mobile #top h1 { font-size:15px; }
  html.mobile #topBtns button { padding:8px 12px; font-size:14px; }
  html.mobile #hdrMove { display:none; }
  html.mobile #tabbar { overflow-x:auto; flex-wrap:nowrap; }
  html.mobile #tabbar .tb { padding:9px 12px; white-space:nowrap; flex:none; }
  html.mobile .pane { flex-direction:column !important; }
  html.mobile .col { flex:none !important; width:100% !important; }
  html.mobile .blk { width:100% !important; max-width:100% !important; }
  html.mobile .blk.hsized { height:auto !important; }
  html.mobile input[type=text], html.mobile input[type=number], html.mobile select { font-size:16px; }
  html.mobile button { min-height:34px; }
</style>`;
fs.writeFileSync(path.join(OUT, 'control.html'), inject(ctl, css));
console.log('www ready:', OUT);
