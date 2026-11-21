// Messprogramm für World Rise: startet das Spiel in einer eigenen Testkopie (eigene Einstellungen, ohne Ton), lässt es mit Bots spielen und misst
// in mehreren Durchgängen, wie flüssig das Bild läuft: Bilder pro Sekunde, Ruckler, Grafikspeicher, Takt der Grafikkarte.
//   Durchgang 1: das Spiel allein
//   Durchgang 2: das Spiel, während der Sprachserver geladen ist (und wartet)
//   Durchgang 3: das Spiel, während der Sprachserver dauernd Sätze erzeugt
// Aufruf:  node tools/bench.js [--secs 45] [--visible] [--no-server]      (oder "Messung starten.cmd")
// Das Ergebnis wird angezeigt und in den Ordner "messung" geschrieben. Es werden keine Einstellungen des echten Spiels verändert.
const fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
const ROOT = path.resolve(__dirname, '..'), argv = process.argv.slice(2);
const SECS = +(argv[argv.indexOf('--secs') + 1]) || 45, VISIBLE = argv.includes('--visible'), NOSERVER = argv.includes('--no-server');
const PORT = 9433, SERVER_DIR = path.resolve(ROOT, '..', 'VibeVoice');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const log = (...a) => console.log(new Date().toLocaleTimeString('de-DE'), ...a);

function sh(cmd, args) { try { return cp.spawnSync(cmd, args, { encoding: 'utf8', windowsHide: true, timeout: 8000 }).stdout || ''; } catch { return ''; } }
function nvidia(fields) { const o = sh('nvidia-smi', ['--query-gpu=' + fields, '--format=csv,noheader,nounits']).trim().split(/\r?\n/)[0] || ''; return o.split(',').map(s => s.trim()); }
function machineInfo() {
  const g = nvidia('name,memory.total,clocks.max.sm'), plan = (/\(([^)]+)\)\s*\*?/.exec(sh('powercfg', ['/getactivescheme'])) || [])[1] || '?';
  const mem = os.totalmem() / 2 ** 30, free = os.freemem() / 2 ** 30;
  return ['Grafikkarte: ' + g[0] + ', ' + g[1] + ' MB Grafikspeicher, maximaler Takt ' + g[2] + ' MHz', 'Energieschema von Windows: ' + plan + '  (bei Notebooks mit Armoury Crate / Leistungsmodus: dort steht der Modus "Silent" / "Leistung" / "Turbo")', 'Arbeitsspeicher: ' + mem.toFixed(1) + ' GB, frei ' + free.toFixed(1) + ' GB', 'Prozessor: ' + (os.cpus()[0] || {}).model + ', ' + os.cpus().length + ' Threads'];
}

// ---- DevTools protocol (the page of the game) ----
async function targets() { try { return await (await fetch('http://127.0.0.1:' + PORT + '/json')).json(); } catch { return []; } }
function cdp(wsUrl, expr) {
  return new Promise((res, rej) => {
    const ws = new WebSocket(wsUrl), t = setTimeout(() => { try { ws.close(); } catch { /* */ } rej(new Error('cdp timeout')); }, 20000);
    ws.onopen = () => ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: expr, returnByValue: true, awaitPromise: true } }));
    ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id === 1) { clearTimeout(t); ws.close(); res(m.result && m.result.result ? m.result.result.value : undefined); } };
    ws.onerror = () => { clearTimeout(t); rej(new Error('cdp error')); };
  });
}

// ---- the speech server (only to put load on the graphics card) ----
let server = null;
async function serverUp() { try { return (await fetch('http://127.0.0.1:3000/config', { signal: AbortSignal.timeout(3000) })).ok; } catch { return false; } }
async function startServer() {
  if (await serverUp()) { log('Sprachserver läuft schon (wird nicht beendet).'); return 'extern'; }
  const py = path.join(SERVER_DIR, '.venv', 'Scripts', 'python.exe'), script = path.join(SERVER_DIR, 'demo', 'vibevoice_realtime_demo.py');
  if (!fs.existsSync(py) || !fs.existsSync(script)) { log('Sprachserver nicht gefunden in', SERVER_DIR, '- Durchgänge 2 und 3 entfallen.'); return null; }
  server = cp.spawn(py, [script, '--model_path', 'microsoft/VibeVoice-Realtime-0.5B', '--device', 'cuda', '--port', '3000'], { cwd: SERVER_DIR, windowsHide: true, stdio: 'ignore' });
  log('Sprachserver wird gestartet ...');
  for (let i = 0; i < 100; i++) { await sleep(3000); if (await serverUp()) { log('Sprachserver bereit.'); return 'eigen'; } }
  log('Sprachserver antwortet nicht.'); return null;
}
function stopServer() { if (server && server.pid) { try { cp.spawnSync('taskkill', ['/PID', String(server.pid), '/T', '/F'], { windowsHide: true }); } catch { /* */ } server = null; } }
let loadOn = false, loadDone = 0;
async function loadLoop() {      // sentence after sentence, as fast as the server allows
  const names = ['Mia', 'Tom', 'Lena', 'Paul', 'Nina', 'Kai', 'Zoe', 'Ben'];
  for (let i = 0; loadOn; i++) {
    await new Promise(res => { const ws = new WebSocket('ws://127.0.0.1:3000/stream?text=' + encodeURIComponent('Hi ' + names[i % names.length] + ', great to see you again!') + '&cfg=1.5&steps=10'); const t = setTimeout(() => { try { ws.close(); } catch { /* */ } res(); }, 30000); ws.binaryType = 'arraybuffer'; ws.onclose = () => { clearTimeout(t); loadDone++; res(); }; ws.onerror = () => { clearTimeout(t); res(); }; });
  }
}

// ---- GPU sampler ----
let gpuRows = [], gpuTimer = null;
function gpuStart() { gpuRows = []; gpuTimer = setInterval(() => { const g = nvidia('memory.used,utilization.gpu,clocks.sm,power.draw,temperature.gpu'); gpuRows.push(g.map(Number)); }, 1000); }
function gpuStop() { clearInterval(gpuTimer); const r = gpuRows, col = i => r.map(x => x[i]).filter(Number.isFinite); const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0, max = a => a.length ? Math.max(...a) : 0;
  return { vramAvg: avg(col(0)), vramMax: max(col(0)), utilAvg: avg(col(1)), clockAvg: avg(col(2)), powerAvg: avg(col(3)), tempMax: max(col(4)) }; }

const pct = (a, p) => a.length ? a[Math.min(a.length - 1, Math.floor(a.length * p))] : 0;
async function main() {
  const info = machineInfo(); info.forEach(l => log(l));
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wr-bench-')), ud = path.join(tmp, 'ud'), data = path.join(tmp, 'data'); fs.mkdirSync(ud, { recursive: true }); fs.mkdirSync(data, { recursive: true });
  fs.writeFileSync(path.join(ud, 'config.json'), JSON.stringify({ user: 'bench', musicVol: 0, sfxVol: 0, xopts: { botsOn: true, botScope: 'always', botLevel: 'lively', botSpeed: 2.5, titleOn: false, autoStart: true, autoWarm: false, voiceFollow: false, voiceCountries: false, simOn: false, fpsOn: false } }));
  const electron = require(path.join(ROOT, 'node_modules', 'electron'));
  const env = { ...process.env, WR_MUTE: '1', WR_DATADIR: data }; if (!VISIBLE) env.WR_HIDDEN = '1';
  log('Spiel wird gestartet (' + (VISIBLE ? 'sichtbar' : 'unsichtbar') + ') ...');
  const app = cp.spawn(electron, ['.', '--user-data-dir=' + ud, '--remote-debugging-port=' + PORT], { cwd: ROOT, env, stdio: 'ignore', windowsHide: true });
  let game = null; for (let i = 0; i < 60 && !game; i++) { await sleep(1000); game = (await targets()).find(t => t.title === 'World Rise Game'); }
  if (!game) { log('Das Spiel ließ sich nicht starten.'); app.kill(); return; }
  log('Spiel läuft, Aufwärmen (25 s) ...'); await sleep(25000);
  await cdp(game.webSocketDebuggerUrl, "(()=>{window.__B={d:[],last:0};const f=t=>{if(window.__B.last)window.__B.d.push(t-window.__B.last);window.__B.last=t;requestAnimationFrame(f)};requestAnimationFrame(f);return 1})()");
  const results = [];
  async function measure(name) {
    log('Durchgang: ' + name + ' (' + SECS + ' s) ...');
    await cdp(game.webSocketDebuggerUrl, "(()=>{window.__B.d=[];window.__B.last=0;return 1})()"); gpuStart(); loadDone = 0; await sleep(SECS * 1000);
    const g = gpuStop(), d = await cdp(game.webSocketDebuggerUrl, "(()=>window.__B.d.slice())()") || [], s = await cdp(game.webSocketDebuggerUrl, "(()=>window.__wr&&window.__wr.stats?window.__wr.stats():{})()") || {};
    const sorted = d.slice().sort((a, b) => a - b), tot = d.reduce((a, b) => a + b, 0) || 1;
    const r = { name, fps: d.length / (tot / 1000), p50: pct(sorted, 0.5), p95: pct(sorted, 0.95), p99: pct(sorted, 0.99), worst: sorted[sorted.length - 1] || 0, slow: d.filter(x => x > 50).length, frames: d.length, tex: s.tex, geo: s.geo, g, sentences: loadDone };
    results.push(r); log('  -> ' + r.fps.toFixed(1) + ' FPS, 95 % der Bilder unter ' + r.p95.toFixed(0) + ' ms, schlechtestes ' + r.worst.toFixed(0) + ' ms, Grafikspeicher ' + g.vramAvg.toFixed(0) + ' MB, Takt ' + g.clockAvg.toFixed(0) + ' MHz');
  }
  await measure('1. Spiel allein');
  if (!NOSERVER) {
    const st = await startServer();
    if (st) {
      await sleep(8000); await measure('2. Spiel + Sprachserver geladen (er wartet)');
      loadOn = true; loadLoop(); await measure('3. Spiel + Sprachserver erzeugt dauernd Sätze'); loadOn = false; await sleep(2000);
      if (st === 'eigen') stopServer();
    }
  }
  try { app.kill(); } catch { /* */ } stopServer();
  const L = [];
  L.push('MESSUNG World Rise  ' + new Date().toLocaleString('de-DE')); L.push(...info); L.push('Messdauer je Durchgang: ' + SECS + ' s, Fenster ' + (VISIBLE ? 'sichtbar' : 'unsichtbar'), '');
  for (const r of results) {
    L.push(r.name); L.push('  Bilder pro Sekunde (Durchschnitt): ' + r.fps.toFixed(1)); L.push('  Zeit pro Bild: Mitte ' + r.p50.toFixed(1) + ' ms, 95 % unter ' + r.p95.toFixed(1) + ' ms, 99 % unter ' + r.p99.toFixed(1) + ' ms, schlechtestes ' + r.worst.toFixed(0) + ' ms');
    L.push('  Ruckler (Bild länger als 50 ms): ' + r.slow + ' von ' + r.frames + ' Bildern');
    L.push('  Grafikspeicher: Durchschnitt ' + r.g.vramAvg.toFixed(0) + ' MB, Höchstwert ' + r.g.vramMax.toFixed(0) + ' MB   Auslastung ' + r.g.utilAvg.toFixed(0) + ' %   Takt ' + r.g.clockAvg.toFixed(0) + ' MHz   Leistung ' + r.g.powerAvg.toFixed(0) + ' W   Temperatur max ' + r.g.tempMax.toFixed(0) + ' °C');
    L.push('  Im Grafikspeicher des Spiels: Texturen ' + r.tex + ', Geometrien ' + r.geo + (r.sentences ? '   erzeugte Sätze: ' + r.sentences : '')); L.push('');
  }
  const txt = L.join('\n'); console.log('\n' + txt);
  const dir = path.join(ROOT, 'messung'); fs.mkdirSync(dir, { recursive: true }); const f = path.join(dir, 'messung_' + new Date().toISOString().replace(/[:T]/g, '-').slice(0, 16) + '.txt'); fs.writeFileSync(f, txt); log('Gespeichert:', f);
  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* */ }
}
main().then(() => process.exit(0), e => { console.error(e); stopServer(); process.exit(1); });
