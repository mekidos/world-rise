// counts up the build number (called by "npm run pack" and "npm run pack:next"); buildinfo.json is shown in both windows
const fs = require('fs'), p = require('path').join(__dirname, '..', 'buildinfo.json');
let b = {}; try { b = JSON.parse(fs.readFileSync(p, 'utf8')); } catch { /* first time */ }
const d = new Date(), z = n => String(n).padStart(2, '0');
b.build = (b.build || 0) + 1; b.time = `${z(d.getDate())}.${z(d.getMonth() + 1)}. ${z(d.getHours())}:${z(d.getMinutes())}`;
fs.writeFileSync(p, JSON.stringify(b)); console.log('build ' + b.build + ' (' + b.time + ')');
