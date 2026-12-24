const { app, BrowserWindow, ipcMain, dialog, screen, net, shell, nativeImage } = require('electron');
const fs = require('fs');
const path = require('path');

// Laptops with two graphics chips: use the fast one (NVIDIA), not the built-in Intel chip.
app.commandLine.appendSwitch('force_high_performance_gpu');

let win = null;      // game window (this is what TikTok LIVE Studio captures)
let ctlWin = null;   // settings window
let tiktok = null;
let chatSeq = 0;

let cfgMigrated = false;
/** the settings file lives in the folder "einstellungen" next to the program (like the other data folders); the first time it is copied from the old place (the data folder of the program) */
const cfgFile = () => {
  const nf = path.join(userDir('einstellungen'), 'config.json');
  if (!cfgMigrated) { cfgMigrated = true; try { const of = path.join(app.getPath('userData'), 'config.json'); if (!fs.existsSync(nf) && fs.existsSync(of)) fs.copyFileSync(of, nf); } catch { /* the settings start empty */ } }
  return nf;
};

let previousVoiceServerState = 'off';
function send(ch, data) {
  if (ch === 'voice-server-state') { const next = data && data.state; if (next === 'on' && previousVoiceServerState !== 'on' && readCfg().xopts?.voiceServerReadyTone !== false) toGame('ctl', {type:'sfxTest', name:'serverready'}); previousVoiceServerState = next || 'off'; }
  for (const w of [win, ctlWin]) if (w && !w.isDestroyed()) w.webContents.send(ch, data);
}
function toGame(ch, data) { if (win && !win.isDestroyed()) win.webContents.send(ch, data); }

const safe = require('./safefile.js');      // (safe writing: helper file + rename, backup of the last good version, damaged files are kept and the user is told)
const pendingNotices = []; let lastNotice = '', lastNoticeAt = 0;
function flushNotices() { if (!pendingNotices.length) return; if (!ctlWin || ctlWin.isDestroyed() || ctlWin.webContents.isLoading()) { setTimeout(flushNotices, 3000); return; } while (pendingNotices.length) { try { ctlWin.webContents.send('data-notice', pendingNotices.shift()); } catch { /* window gone */ } } }
function noticeUser(t) { const now = Date.now(); if (t === lastNotice && now - lastNoticeAt < 60000) return; lastNotice = t; lastNoticeAt = now; pendingNotices.push(t); flushNotices(); }
safe.setNotifier(noticeUser);
// the voice settings are asked for every single piece of a sentence (hundreds of times in a row): the file is read once a second at most
let xoCache = null, xoAt = 0;
const xoNow = () => { if (!xoCache || Date.now() - xoAt > 1000) { xoCache = readCfg().xopts || {}; xoAt = Date.now(); } return xoCache; };
function readCfg() { const r = safe.readJson(cfgFile()); return r.data && typeof r.data === 'object' ? r.data : {}; }
function writeCfg(patch) { xoCache = null; try { safe.writeJson(cfgFile(), { ...readCfg(), ...patch }, true); } catch (e) { noticeUser('Die Einstellungen konnten nicht gespeichert werden: ' + (e && e.message || e)); throw e; } }

// First start: take over username and music from the ChatFlap test program, if present.
function importOldConfig() {
  if (fs.existsSync(cfgFile())) return;
  try {
    const old = JSON.parse(fs.readFileSync(path.join(app.getPath('appData'), 'chatflap', 'config.json'), 'utf8').replace(/^﻿/, ''));
    writeCfg({ user: old.user || '', musicFile: old.musicFile, musicVol: old.musicVol, sfxVol: old.sfxVol });
  } catch { /* nothing to import */ }
}

// Each window remembers where it was closed (also on a second monitor). If that monitor is off or gone,
// the window opens at its normal place on the main monitor.
function savedBounds(key) {
  const b = readCfg()[key];
  if (!b || ![b.x, b.y, b.width, b.height].every(Number.isFinite)) return null;
  const ok = screen.getAllDisplays().some(d => { const a = d.workArea; return b.x + 120 < a.x + a.width && b.x + b.width - 120 > a.x && b.y >= a.y - 10 && b.y + 60 < a.y + a.height; });
  return ok ? b : null;
}
function rememberBounds(w, key) {
  let timer = null;
  const store = () => { if (!w.isDestroyed() && !w.isMinimized() && !w.isMaximized() && !w.isFullScreen()) writeCfg({ [key]: w.getBounds() }); };
  const soon = () => { clearTimeout(timer); timer = setTimeout(store, 500); };
  w.on('move', soon); w.on('resize', soon); setTimeout(store, 2500);      // (also stored once after the start, in case the program is ended without closing the window)
  w.on('close', () => { clearTimeout(timer); if (!w.isDestroyed()) writeCfg({ [key]: w.isMaximized() || w.isMinimized() ? { ...w.getNormalBounds(), maximized: w.isMaximized() } : w.getBounds() }); });
}
const GAME_MIN_W = 360;      // smallest width of the game picture (height = width x 16 / 9): the whole picture is always shown, nothing is cut off
function createWindows() {
  importOldConfig(); ensureUserFolders(); optimizeExtras();
  const prefs = { preload: path.join(__dirname, 'preload.js'), backgroundThrottling: false, autoplayPolicy: 'no-user-gesture-required' };
  // Game window as tall as the screen allows: LIVE Studio captures the window's real pixels.
  const wa = screen.getPrimaryDisplay().workArea;
  const contentH = Math.max(640, wa.height - 50), contentW = Math.round(contentH * 9 / 16);
  const HIDDEN = !!process.env.WR_HIDDEN;      // for tests: the windows stand far outside the screen (not in the taskbar, no focus): nothing is seen, everything still runs and can be checked
  win = new BrowserWindow({
    title: 'World Rise Game', useContentSize: true, width: contentW, height: contentH, x: HIDDEN ? -20000 : wa.x + 10, y: wa.y + 5, show: !HIDDEN, skipTaskbar: HIDDEN, focusable: !HIDDEN,
    backgroundColor: '#05060f', webPreferences: prefs
  });
  if (HIDDEN) win.once('ready-to-show', () => win.showInactive());
  const [fw, fh] = win.getSize(), [cw, ch] = win.getContentSize();
  win.setAspectRatio(9 / 16, { width: fw - cw, height: fh - ch });
  win.setMinimumSize(GAME_MIN_W, Math.round(GAME_MIN_W * 16 / 9));      // never smaller than the whole picture needs
  const gb = savedBounds('winGame'); if (gb && !HIDDEN) win.setBounds({ x: gb.x, y: gb.y, width: gb.width, height: gb.height });
  { const gs = readCfg().gameStd; if (gs && gs.w && !HIDDEN) setGameW(gs.w, false); }      // the size set in the settings window (standard size of the game window); the place is the remembered one
  if (!HIDDEN) rememberBounds(win, 'winGame');
  win.on('page-title-updated', e => e.preventDefault()); // keep the title stable for LIVE Studio
  win.setMenuBarVisibility(false);
  win.loadFile('game.html');
  win.webContents.once('did-finish-load', () => {
    const c = readCfg();
    { const c = readCfg(); toGame('ctl', { type: 'vol', music: process.env.WR_MUTE ? 0 : (c.musicVol ?? 0.05), sfx: process.env.WR_MUTE ? 0 : (c.sfxVol ?? 0.05) }); toGame('ctl', { type:'soundLevels', levels:c.soundLevels || {} }); }   // the settings window starts the music once the game is ready
  });
  win.on('close', () => { if (ctlWin && !ctlWin.isDestroyed()) ctlWin.close(); });      // so the settings window stores its place as well
  win.on('closed', () => { win = null; statsRoundEnd({ aborted: true, countries: 0, winner: '', winnerPts: 0, lengthSec: cur ? Math.round((Date.now() - cur.start) / 1000) : 0 }); app.quit(); });      // (gifts of the running round that the game window could not hand over any more)

  ctlWin = new BrowserWindow({
    title: 'World Rise Settings', width: 1350, height: 940, x: HIDDEN ? -20000 : wa.x + contentW + 40, y: wa.y + 5, show: false, skipTaskbar: HIDDEN, focusable: !HIDDEN,
    backgroundColor: '#14141c', webPreferences: prefs
  });
  ctlWin.setMinimumSize(900, 620);
  // The settings window always opens in the standard size 1350 x 940 (it can be made bigger afterwards). Only its place is remembered,
  // also on a second monitor. The size is set several times: with two monitors of different scaling Windows can change it while the window moves.
  const stdSz = () => { const z = readCfg().winStd || {}; return { w: Math.max(900, Math.min(4000, +z.w || 900)), h: Math.max(620, Math.min(3000, +z.h || 672)) }; };
  // the size the window had when it was closed last (the standard size only when nothing is saved yet or for the orange button)
  const wantSz = () => stdSz();      // always the standard size (set in the settings window, 900 x 672 at the start); only the place is remembered
  const home = { x: wa.x + contentW + 40, y: wa.y + 5 };
  const place = () => {
    if (!ctlWin || ctlWin.isDestroyed()) return;
    const cb = savedBounds('winSettings'), at = cb ? { x: cb.x, y: cb.y } : home;
    const a = screen.getDisplayMatching({ x: at.x, y: at.y, width: 200, height: 200 }).workArea;
    const Z = wantSz(), w = Math.min(Z.w, a.width), h = process.env.WR_NOCLAMP ? Z.h : Math.min(Z.h, a.height);      // a screen that is smaller cannot show more
    if (ctlWin.isMaximized()) ctlWin.unmaximize();
    ctlWin.setBounds({ x: Math.max(a.x, Math.min(at.x, a.x + a.width - w)), y: Math.max(a.y, Math.min(at.y, a.y + a.height - h)), width: w, height: h });
  };
  if (!HIDDEN) place();      // (test copies: the settings window stays far outside the screen)
  ctlWin.once('ready-to-show', () => { if (HIDDEN) { ctlWin.showInactive(); return; } place(); ctlWin.show(); });
  if (!HIDDEN) for (const ms of [300, 900, 2000]) setTimeout(() => { if (ctlWin && !ctlWin.isDestroyed() && !ctlWin.userSized) { const [cw, ch] = ctlWin.getSize(), Z = wantSz(); if (cw !== Z.w || (ch !== Z.h && !(ch < Z.h))) place(); } }, ms);
  ctlWin.userSized = false;
  if (!HIDDEN) rememberBounds(ctlWin, 'winSettings');
  ctlWin.setMenuBarVisibility(false);
  ctlWin.on('page-title-updated', e => e.preventDefault());
  ctlWin.loadFile('control.html');
  ctlWin.on('closed', () => { ctlWin = null; });
  if (readCfg().overlayOn) setTimeout(ovOpen, 2800);      // the overlay window comes back when it was open at the end last time
  if (!HIDDEN) setTimeout(() => { arrangeWindows(readCfg().autoBig !== false).catch(() => {}); }, 2600);      // at every start: game window and settings window get their standard sizes and stand side by side (like the button in the settings)
}

// the orange button in the settings window: back to the standard size, keeping the place
// the game window: width of the picture in pixels (the height always follows: 9:16, so the whole picture is visible)
ipcMain.handle('gamewin:info', () => { if (!win || win.isDestroyed()) return null; const [w, h] = win.getContentSize(), a = screen.getDisplayMatching(win.getBounds()).workArea; return { w, h, minW: GAME_MIN_W, maxW: Math.floor((a.height - (win.getSize()[1] - h)) * 9 / 16) }; });
/** puts the game window to a width (height = 16/9 of it); a screen that is too small limits it. Returns what really happened */
function setGameW(w, save) {
  if (!win || win.isDestroyed()) return null;
  if (win.isMaximized()) win.unmaximize(); if (win.isFullScreen()) win.setFullScreen(false);
  const a = screen.getDisplayMatching(win.getBounds()).workArea, [, fh] = win.getSize(), [, ch] = win.getContentSize(), frameH = fh - ch;
  const maxW = process.env.WR_NOCLAMP ? 4000 : Math.floor((a.height - frameH) * 9 / 16);      // a screen cannot show a taller window
  const wanted = Math.max(GAME_MIN_W, Math.round(+w || GAME_MIN_W)); w = Math.min(maxW, wanted); const h = Math.round(w * 16 / 9);
  win.setContentSize(w, h); const b = win.getBounds();
  win.setBounds({ x: Math.max(a.x, Math.min(b.x, a.x + a.width - b.width)), y: Math.max(a.y, Math.min(b.y, a.y + a.height - b.height)), width: b.width, height: b.height });
  if (save) writeCfg({ gameStd: { w: wanted } });      // the wish is stored (not the clamped value): on a bigger screen it is used fully
  const [nw, nh] = win.getContentSize(); return { w: nw, h: nh, minW: GAME_MIN_W, maxW, wanted, clamped: nw < wanted - 2 };
}
ipcMain.handle('gamewin:set', (_e, w, save) => setGameW(w, !!save));
const stdSettingsSize = () => { const z = readCfg().winStd || {}; return { w: Math.max(900, Math.min(4000, +z.w || 900)), h: Math.max(620, Math.min(3000, +z.h || 672)) }; };
/** both windows side by side on the screen where the game window is now: the game on the left, the settings next to it. big = as large as this screen allows (game: full height; settings: the rest of the width and the full height), otherwise the standard sizes (game 360 wide / the saved width, settings 900 x 672 / the saved size) */
async function arrangeWindows(big) {
  if (!win || win.isDestroyed()) return false;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const area = () => screen.getDisplayMatching(win.getBounds()).workArea;
  if (win.isMaximized()) win.unmaximize(); if (win.isFullScreen()) win.setFullScreen(false);
  let a = area(); win.setPosition(a.x + 10, a.y + 5); await wait(120); a = area();      // (once more after the move: with two screens of different scaling Windows can change the size while it moves)
  const gs = readCfg().gameStd; setGameW(big ? 100000 : ((gs && gs.w) || 360), false); await wait(120);
  win.setPosition(a.x + 10, a.y + 5); setGameW(big ? 100000 : ((gs && gs.w) || 360), false); await wait(80);
  const gb = win.getBounds();
  if (ctlWin && !ctlWin.isDestroyed()) {
    if (ctlWin.isMaximized()) ctlWin.unmaximize();
    const Z = stdSettingsSize(), left = a.x + a.width - (gb.x + gb.width + 10);
    const w = process.env.WR_NOCLAMP ? Z.w : Math.max(300, Math.min(big ? left : Z.w, a.width)), h = process.env.WR_NOCLAMP ? Z.h : Math.min(big ? a.height - 10 : Z.h, a.height - 10);
    ctlWin.setMinimumSize(Math.min(900, w), Math.min(620, h));
    const x = Math.max(a.x, Math.min(gb.x + gb.width + 10, a.x + a.width - w));
    for (let i = 0; i < 3; i++) { ctlWin.setBounds({ x, y: a.y + 5, width: w, height: h }); await wait(150); }
    ctlWin.setMinimumSize(900, 620);
  }
  return true;
}
ipcMain.handle('win:arrange', (_e, big) => arrangeWindows(!!big));
ipcMain.handle('window:info', () => {
  if (!ctlWin || ctlWin.isDestroyed()) return null;
  const b = ctlWin.getBounds(), d = screen.getDisplayMatching(b);
  return { w: b.width, h: b.height, scale: d.scaleFactor, areaW: d.workArea.width, areaH: d.workArea.height };
});
ipcMain.handle('window:stdSize', async (_e, sz) => {
  if (!ctlWin || ctlWin.isDestroyed()) return false;
  if (sz && sz.w && sz.h) { const c = readCfg(); c.winStd = { w: Math.max(900, Math.min(4000, Math.round(+sz.w))), h: Math.max(620, Math.min(3000, Math.round(+sz.h))) }; writeCfg(c); }
  const Z = (() => { const z = readCfg().winStd || {}; return { w: Math.max(900, Math.min(4000, +z.w || 900)), h: Math.max(620, Math.min(3000, +z.h || 672)) }; })();
  if (ctlWin.isMaximized()) ctlWin.unmaximize();
  const b = ctlWin.getBounds(), a = screen.getDisplayMatching(b).workArea, w = Math.min(Z.w, a.width), h = process.env.WR_NOCLAMP ? Z.h : Math.min(Z.h, a.height);
  ctlWin.setBounds({ x: Math.max(a.x, Math.min(b.x, a.x + a.width - w)), y: Math.max(a.y, Math.min(b.y, a.y + a.height - h)), width: w, height: h });
  await new Promise(r => setTimeout(r, 300));
  if (ctlWin && !ctlWin.isDestroyed()) ctlWin.setSize(w, h);
  await new Promise(r => setTimeout(r, 150));
  const nb = ctlWin.getBounds();
  return { w: nb.width, h: nb.height, wanted: Z, clamped: Math.abs(nb.width - Z.w) > 3 || Math.abs(nb.height - Z.h) > 3 };
});

// Only one World Rise at a time: a second start just brings the existing windows to the front.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    for (const w of [ctlWin, win]) if (w && !w.isDestroyed()) { if (w.isMinimized()) w.restore(); w.show(); }
  });
  app.whenReady().then(createWindows);
}
app.on('window-all-closed', () => { stopChat(); app.quit(); });
// A new version that was built while the game was running waits in the folder "dist-next". When the running game ends, it replaces the old one (the next start has the new version).
app.on('quit', () => {
  try {
    if (!app.isPackaged) return;
    const live = path.dirname(process.execPath), root = path.resolve(live, '..', '..'), next = path.join(root, 'dist-next', 'WorldRise-win32-x64');
    if (path.basename(live) !== 'WorldRise-win32-x64' || path.basename(path.dirname(live)) !== 'dist' || !fs.existsSync(path.join(next, 'WorldRise.exe'))) return;
    const old = path.join(root, 'dist-old'), cmdFile = path.join(require('os').tmpdir(), 'worldrise-swap.cmd');
    fs.writeFileSync(cmdFile, ['@echo off', 'ping 127.0.0.1 -n 6 >nul', 'rmdir /s /q "' + old + '" 2>nul', 'move "' + live + '" "' + old + '" >nul', 'if errorlevel 1 exit /b', 'move "' + next + '" "' + live + '" >nul', 'if errorlevel 1 move "' + old + '" "' + live + '" >nul', 'rmdir /s /q "' + path.join(root, 'dist-next') + '" 2>nul', ''].join('\r\n'));
    require('child_process').spawn('cmd.exe', ['/c', cmdFile], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
  } catch { /* the swap is only a convenience */ }
});

// Messages between the two windows: game -> settings, settings -> game.
// ---- the overlay window: a small bar with the most important messages while the game runs (lamp, viewers, round time, run time) ----
let ovWin = null, ovPopup = null, ovPopupTimer = null, overlayFps = null, gameStatus = null, roundSince = 0, lastRoundState = '', ovStates = {};
const appStart = Date.now();
const OV_FULL = { w: 920, h: 34 }, OV_SMALL = { w: 130, h: 34 };      // the bar: full size, or only the lamp area (double click)
let quitting = false;
function ovCfg() { const c = readCfg(); return { on: !!ovWin && !ovWin.isDestroyed(), vertical: false, top: true, collapsed: !!c.overlayCollapsed }; }
function ovPush() {
  const toBar = !!ovWin && !ovWin.isDestroyed(), toCtl = !!ctlWin && !ctlWin.isDestroyed();      // (the bar in the settings window gets the same data as the overlay window)
  if (!toBar && !toCtl) return;
  const running = !!gameStatus && ['play', 'results'].includes(gameStatus.round) && !gameStatus.paused;
  const cfg = readCfg();
  const ovData = { running, viewers: chatLive ? lastViewers : null, roundSec: running ? (Date.now() - roundSince) / 1000 : 0, upSec: (Date.now() - appStart) / 1000, collapsed: !!cfg.overlayCollapsed, states: ovStates, fps: overlayFps, order: cfg.overlayOrder || [], duration: cfg.roundSec || 600, wheelReady: !!gameStatus?.wheelReady, wheelWhy: gameStatus?.wheelWhy || '', paused: !!(gameStatus && gameStatus.paused), waiting: !gameStatus || !['play', 'results'].includes(gameStatus.round) };
  if (toBar) ovWin.webContents.send('overlay', ovData);
  if (toCtl) ctlWin.webContents.send('overlay', ovData);
}
function ovSize() { if (!ovWin || ovWin.isDestroyed()) return; const s = readCfg().overlayCollapsed ? OV_SMALL : OV_FULL; ovWin.setContentSize(s.w, s.h); }
function ovTell() { if (ctlWin && !ctlWin.isDestroyed()) ctlWin.webContents.send('overlay-state', ovCfg()); }
function ovOpen() {
  if (ovWin && !ovWin.isDestroyed()) { ovWin.show(); return; }
  const c = readCfg(), v = !!c.overlayVertical;
  const sz = c.overlayCollapsed ? OV_SMALL : OV_FULL;
  ovWin = new BrowserWindow({ title: 'World Rise Overlay', frame: false, thickFrame: false, resizable: false, maximizable: false, minimizable: false, skipTaskbar: false, useContentSize: true, width: sz.w, height: sz.h, backgroundColor: '#0b0e1a', alwaysOnTop: true, autoHideMenuBar: true, webPreferences: { preload: path.join(__dirname, 'preload.js'), backgroundThrottling: false } });
  ovWin.setAlwaysOnTop(true, 'screen-saver');      // in front of all other windows (also of games and full-screen programs)
  const b = savedBounds('winOverlay'); if (b) ovWin.setPosition(b.x, b.y);
  rememberBounds(ovWin, 'winOverlay');
  try { ovWin.setContentProtection(true); } catch { /* optional */ }      // the overlay (with its buttons) is for the streamer only: it is left out of screen and window captures
  ovWin.setMenuBarVisibility(false); ovWin.on('page-title-updated', e => e.preventDefault());
  ovWin.loadFile('overlay.html'); ovWin.webContents.once('did-finish-load', ovPush);
  toGame('ctl', { type: 'overlayFps', on: true });
  ovWin.on('closed', () => { if (ovPopup && !ovPopup.isDestroyed()) ovPopup.close(); ovPopup = null; ovWin = null; overlayFps = null; toGame('ctl', { type: 'overlayFps', on: false }); if (!quitting) writeCfg({ overlayOn: false }); ovTell(); });      // (closing with the whole program is not "switched off")
  writeCfg({ overlayOn: true }); ovTell();
}
function ovClose() { if (ovWin && !ovWin.isDestroyed()) ovWin.close(); }
setInterval(ovPush, 1000);
function schedulePopupClose() { clearTimeout(ovPopupTimer); ovPopupTimer = setTimeout(() => { if (ovPopup && !ovPopup.isDestroyed()) ovPopup.hide(); }, 500); }
ipcMain.on('ov:popup', (e, action, data) => {
  const fromCtl = !!ctlWin && !ctlWin.isDestroyed() && e.sender === ctlWin.webContents && ['show','showMonster','showServer','showSound','leave'].includes(action);      // (the bar in the settings window)
  const fromBar = fromCtl || (ovWin && !ovWin.isDestroyed() && e.sender === ovWin.webContents);
  const fromPopup = ovPopup && !ovPopup.isDestroyed() && e.sender === ovPopup.webContents;
  if (!fromBar && !fromPopup) return;
  if (action === 'hold') { clearTimeout(ovPopupTimer); return; }
  if (action === 'leave') { schedulePopupClose(); return; }
  if (action === 'order' && fromBar && Array.isArray(data)) {
    const allowed = ['aServer','aSound','aStart','aBots','aPause','aWheel','aMonster','aEnd'];
    if (data.length === allowed.length && new Set(data).size === allowed.length && data.every(id => allowed.includes(id))) writeCfg({ overlayOrder: data });
    return;
  }
  if (action === 'duration' && fromPopup && [180,300,480].includes(data)) {
    if (ctlWin && !ctlWin.isDestroyed()) ctlWin.webContents.send('overlay-act', { type: 'duration', seconds: data });
    if (ovPopup && !ovPopup.isDestroyed()) ovPopup.hide();
    return;
  }
  if (action === 'chooseEvent' && fromPopup && data && typeof data === 'object') {
    const monsters = ['kraken','golem','worm','maw','frost','meteor','station','hero','cat'];
    const events = ['santa','ufo','astronaut','invaders','cows'];
    if (gameStatus?.wheelReady && monsters.includes(data.kind) && data.type === 'monster') toGame('ctl', { type:'doom', kind:data.kind });
    if (gameStatus?.wheelReady && events.includes(data.kind) && data.type === 'event') toGame('ctl', { type:'show', kind:data.kind });
    if (ovPopup && !ovPopup.isDestroyed()) ovPopup.hide();
    return;
  }
  if (fromPopup && (action === 'endRound' || (action === 'soundMute' && data && ['music','sfx','mod'].includes(data.kind)) || (action === 'soundVolume' && data && ['music','sfx','mod'].includes(data.kind) && Number.isFinite(data.value)))) { if (ctlWin && !ctlWin.isDestroyed()) ctlWin.webContents.send('overlay-act', action === 'endRound' ? action : action === 'soundMute' ? {type:'soundMute',kind:data.kind} : {type:'soundVolume',kind:data.kind,value:Math.max(0,Math.min(1,data.value))}); if (action === 'endRound') ovPopup.hide(); return; }
  if (fromPopup && ['serverAuto','serverToggle'].includes(action)) { if (ctlWin && !ctlWin.isDestroyed()) ctlWin.webContents.send('overlay-act', action); return; }
  if (!['show','showMonster','showServer','showSound'].includes(action) || !fromBar) return;
  const popupKind = action, monsterPopup = action === 'showMonster', serverPopup = action === 'showServer', soundPopup = action === 'showSound';
  if (ovPopup && !ovPopup.isDestroyed() && (ovPopup._popupKind !== popupKind || !!ovPopup._fromCtl !== fromCtl)) { const old = ovPopup; ovPopup = null; old.close(); }
  clearTimeout(ovPopupTimer);
  if (!ovPopup || ovPopup.isDestroyed()) {
    ovPopup = new BrowserWindow({ parent: fromCtl ? ctlWin : ovWin, show:false, frame:false, thickFrame:false, resizable:false, skipTaskbar:true, width:180, height:74, alwaysOnTop:true, backgroundColor:'#0b0e1a', webPreferences:{ preload:path.join(__dirname,'preload.js') } });
    ovPopup.setAlwaysOnTop(true, 'screen-saver');
    try { ovPopup.setContentProtection(true); } catch {}
    ovPopup._popupKind = popupKind; ovPopup._fromCtl = fromCtl;
    ovPopup.loadFile(soundPopup ? 'overlay-sound.html' : serverPopup ? 'overlay-server.html' : monsterPopup ? 'overlay-monster.html' : 'overlay-time.html');
    ovPopup.webContents.once('did-finish-load', () => { if (ovPopup && !ovPopup.isDestroyed()) ovPopup.webContents.send('overlay', { duration: readCfg().roundSec || 600, states: ovStates }); });
    const thisPopup = ovPopup; ovPopup.on('closed', () => { if (ovPopup === thisPopup) ovPopup = null; });
  }
  const cb = fromCtl ? ctlWin.getContentBounds() : null, parent = fromCtl ? { x: cb.x, y: cb.y + Math.round(Number(data && data.y) || 0), width: cb.width, height: 0 } : ovWin.getBounds(), display = screen.getDisplayMatching(parent).workArea;
  if (fromCtl) data = Number(data && data.x) || 0;
  const pw = monsterPopup ? 320 : soundPopup ? 420 : serverPopup ? 220 : 180, ph = monsterPopup ? 176 : serverPopup ? 94 : soundPopup ? 76 : 110; ovPopup.setSize(pw, ph);
  const x = Math.max(display.x, Math.min(display.x + display.width - pw, parent.x + Math.round(Number(data) || 0) - pw / 2));
  const below = parent.y + parent.height;
  const y = below + ph <= display.y + display.height ? below : Math.max(display.y, parent.y - ph);
  ovPopup.setPosition(x, y); if (!ovPopup.webContents.isLoading()) ovPopup.webContents.send('overlay', { duration: readCfg().roundSec || 600, states: ovStates }); ovPopup.showInactive();
});
ipcMain.on('ov:states', (_e, s) => { ovStates = s && typeof s === 'object' ? s : {}; ovPush(); if (ovPopup && !ovPopup.isDestroyed() && !ovPopup.webContents.isLoading()) ovPopup.webContents.send('overlay', { duration: readCfg().roundSec || 600, states: ovStates }); });
ipcMain.on('ov:act', (e, a) => { if (!ovWin || ovWin.isDestroyed() || e.sender !== ovWin.webContents) return; if (a === 'soundToggle' && ctlWin && !ctlWin.isDestroyed()) { ctlWin.webContents.send('overlay-act', a); return; } if (a === 'serverToggle') { if (ctlWin && !ctlWin.isDestroyed()) ctlWin.webContents.send('overlay-act', a); return; } if (a === 'wheelDoom') { toGame('ctl', { type: 'overlayWheel' }); return; } if (['bots', 'pause', 'endRound', 'start', 'demo'].includes(a) && ctlWin && !ctlWin.isDestroyed()) ctlWin.webContents.send('overlay-act', a); });      // the settings window does the work (so that its switches and the saved settings stay in step)
ipcMain.handle('overlay:get', () => ovCfg());
ipcMain.handle('overlay:set', (_e, o) => {
  o = o || {};
  if (o.collapse != null) { const now = !!readCfg().overlayCollapsed; writeCfg({ overlayCollapsed: o.collapse === 'toggle' ? !now : !!o.collapse }); ovSize(); ovPush(); }      // double click: only the lamp area, or the whole bar
  if (o.on != null) { if (o.on) ovOpen(); else ovClose(); }
  ovTell(); return ovCfg();
});
ipcMain.on('ctl', (e, msg) => {
  if (win && e.sender === win.webContents && msg && msg.type === 'fps') { overlayFps = { fps: msg.fps, state: msg.state }; if (ovWin && !ovWin.isDestroyed()) ovPush(); }
  if (win && e.sender === win.webContents && msg && msg.type === 'ready' && ovWin && !ovWin.isDestroyed()) toGame('ctl', { type: 'overlayFps', on: true });
  if (win && e.sender === win.webContents && msg && msg.type === 'status') { gameStatus = msg; if (msg.round !== lastRoundState) { if (msg.round === 'play') roundSince = Date.now(); lastRoundState = msg.round; } ovPush(); }
  if (win && e.sender === win.webContents && msg?.type === 'layoutSettings' && ctlWin && !ctlWin.isDestroyed()) { if (ctlWin.isMinimized()) ctlWin.restore(); ctlWin.show(); ctlWin.focus(); }
  if (win && e.sender === win.webContents) { if (ctlWin && !ctlWin.isDestroyed()) ctlWin.webContents.send('ctl', msg); }
  else toGame('ctl', msg);
});

// ---- the figure from MASKOT CHAT, read live: what is saved there shows up in the game at once ----
// Folder: the one chosen in the settings (moderatorMascot.figureDir), otherwise the MASKOT CHAT project next to the game.
// null = the figure that comes with the game (assets/figur).
function liveFigureDir(name) {
  const c = readCfg().moderatorMascot || {}, has = d => fs.existsSync(path.join(d, 'figur.json'));
  if (c.figureDir) return has(c.figureDir) ? c.figureDir : null;
  if (!/^[\p{L}\p{N} _-]{1,60}$/u.test(name)) return null;
  let dir = app.isPackaged ? path.dirname(process.execPath) : __dirname;
  for (let i = 0; i < 8; i++) {
    const d = path.join(dir, 'MASKOT CHAT', 'outputs', 'MaskotChat', 'Daten', 'Figuren', name);
    if (has(d)) return d;
    const up = path.dirname(dir); if (up === dir) break; dir = up;
  }
  return null;
}
ipcMain.handle('mascot:figure', (_e, name) => {
  try {
    const d = liveFigureDir(String(name || 'Globus')); if (!d) return null;
    const st = fs.statSync(path.join(d, 'figur.json'));
    return { dir: d, url: require('url').pathToFileURL(d).href + '/', stamp: st.mtimeMs + ':' + st.size, chosen: !!(readCfg().moderatorMascot || {}).figureDir };
  } catch { return null; }
});
ipcMain.handle('mascot:figurePick', async e => {
  const r = await dialog.showOpenDialog(BrowserWindow.fromWebContents(e.sender), { title: 'Figurordner aus MASKOT CHAT wählen (mit figur.json)', properties: ['openDirectory'] });
  if (r.canceled || !r.filePaths[0]) return false;
  if (!fs.existsSync(path.join(r.filePaths[0], 'figur.json'))) return 'leer';
  writeCfg({ moderatorMascot: { ...(readCfg().moderatorMascot || {}), figureDir: r.filePaths[0] } }); return true;
});
ipcMain.handle('mascot:figureAuto', () => { const m = { ...(readCfg().moderatorMascot || {}) }; delete m.figureDir; writeCfg({ moderatorMascot: m }); return true; });
ipcMain.handle('config:load', () => { const c = readCfg(); delete c.inworldApiKey; return c; });      // (the Inworld key never leaves the main process)
ipcMain.handle('tabs:export', (_e, text) => { try { const f = path.join(userDir('export'), 'tabs-anordnung.txt'); fs.writeFileSync(f, '﻿' + String(text || ''), 'utf8'); return f; } catch { return null; } });
ipcMain.handle('config:save', (_e, cfg) => { const r = writeCfg(cfg); snapSoon(); return r; });
// ---- the settings are also written as a readable file (folder export): everything that was set in the tabs; a file "umstellen.json" in the same folder changes settings from outside (applied within a few seconds)
let snapT = null;
function snapSoon() { clearTimeout(snapT); snapT = setTimeout(snapNow, 1500); }
async function snapNow() {
  try {
    const c = readCfg(), o = { _hinweis: 'Diese Datei zeigt alle Einstellungen. Zum Umstellen eine Datei umstellen.json im selben Ordner anlegen, z. B. {"xopts": {"voiceBots": true}}; das Programm wendet sie in wenigen Sekunden an und lädt das Einstellungsfenster neu.', gespeichert: new Date().toLocaleString('de-DE'), version: (() => { try { return require('./buildinfo.json'); } catch { return null; } })() };
    o.einstellungsdatei = cfgFile();
    for (const k of Object.keys(c)) if (!['user', 'musicFile', 'musicFiles', 'musicIndex', 'tabsLayout', 'tabsLayoutBackup', 'tabsLayoutBackupAlt', 'tabsLayoutVor155', 'blockZoom', 'folded', 'openBlk', 'aenderungen', 'neuGesehen', 'inworldApiKey'].includes(k)) o[k] = c[k];      // (the Inworld key must never stand in a file that may be passed on)
    try { o.sprachbausteine = await voice.intro('summary'); } catch { /* optional */ }
    fs.writeFileSync(path.join(userDir('export'), 'einstellungen.json'), JSON.stringify(o, null, 2), 'utf8');
  } catch { /* optional */ }
}
function applyOverride() {
  const f = path.join(userDir('export'), 'umstellen.json'); if (!fs.existsSync(f)) return false;
  let res = 'angewendet ' + new Date().toLocaleString('de-DE') + '\n';
  try {
    const p = JSON.parse(fs.readFileSync(f, 'utf8').replace(/^﻿/, '')), cur = readCfg(), patch = {};
    for (const k of Object.keys(p)) { if (k === 'xopts') { patch.xopts = { ...(cur.xopts || {}), ...p.xopts }; res += 'xopts: ' + Object.keys(p.xopts || {}).join(', ') + '\n'; } else { patch[k] = p[k]; res += k + '\n'; } }
    writeCfg(patch);
  } catch (e) { res = 'FEHLER: ' + (e && e.message || e) + '\n'; }
  try { fs.renameSync(f, path.join(userDir('export'), 'umstellen.angewendet.json')); fs.writeFileSync(path.join(userDir('export'), 'umstellen.ergebnis.txt'), res, 'utf8'); } catch { /* optional */ }
  if (ctlWin && !ctlWin.isDestroyed()) ctlWin.webContents.reload();      // the settings window loads the new values and passes them to the game
  snapSoon(); return true;
}
setInterval(() => { try { applyOverride(); } catch { /* optional */ } }, 2000);
app.whenReady().then(() => setTimeout(snapSoon, 8000));
ipcMain.handle('cfg:applyOverride', () => applyOverride());

// ---------- Music (list of titles) ----------
function musicFiles() {
  const c = readCfg();
  if (!Array.isArray(c.musicFiles)) { const list = c.musicFile ? [c.musicFile] : []; writeCfg({ musicFiles: list }); return list; }
  return c.musicFiles;
}
const musicBase = name => path.basename(name, path.extname(name)).replace(/[^\w .()\-äöüÄÖÜß]/g, '_').slice(0, 80) || 'titel';
/** where a title really lies: at its place, or under the same name in the music folder of the program ('' = the file is gone) */
function musicPath(f) {
  try { const d = userDir('musik'); for (const p of [f, path.join(d, path.basename(f)), path.join(d, musicBase(f) + path.extname(f).toLowerCase())]) if (fs.existsSync(p)) return p; } catch { /* counts as gone */ }
  return '';
}
const musicInfo = () => { const c = readCfg(); return { missing: musicFiles().filter(f => !musicPath(f)).map(f => path.basename(f)), files: musicFiles().map(f => path.basename(f)), current: c.musicIndex ?? 0, mode: c.musicMode || 'list', off: Array.isArray(c.musicOff) ? c.musicOff : [] }; };
ipcMain.handle('music:setOff', (_e, name, off) => { const c = readCfg(), l = (Array.isArray(c.musicOff) ? c.musicOff : []).filter(n => n !== name); if (off) l.push(name); writeCfg({ musicOff: l }); return musicInfo(); });
// the music is kept in an own folder of the program (musik): added files are COPIED there, so the original may be deleted
function musicStore(name, bytes) {
  const d = userDir('musik'); fs.mkdirSync(d, { recursive: true });
  const ext = path.extname(name).toLowerCase(), base = musicBase(name);
  let f = path.join(d, base + ext), n = 1; while (fs.existsSync(f)) f = path.join(d, base + ' (' + (++n) + ')' + ext);
  fs.writeFileSync(f, bytes); return f;
}
/** adds titles; when a title of the list is missing and a file of the same name comes, the title simply gets its file back (its place and its settings stay) */
function musicTake(name, bytes) {
  const same = f => musicBase(f).toLowerCase() === musicBase(name).toLowerCase() && path.extname(f).toLowerCase() === path.extname(name).toLowerCase();
  const back = musicFiles().some(f => same(f) && !musicPath(f)), f = musicStore(name, bytes); if (!back) writeCfg({ musicFiles: [...musicFiles(), f] });
}
ipcMain.handle('music:add', async () => {
  const r = await dialog.showOpenDialog(ctlWin, { filters: [{ name: 'Audio', extensions: ['mp3', 'wav', 'ogg', 'm4a'] }], properties: ['openFile', 'multiSelections'] });
  if (!r.canceled && r.filePaths.length) {
    for (const p of r.filePaths) { try { musicTake(path.basename(p), fs.readFileSync(p)); } catch (e) { refused(p, e.message || e); } }
  }
  return musicInfo();
});
ipcMain.handle('music:addData', (_e, name, bytes) => {
  try { if (!/\.(mp3|wav|ogg|m4a)$/i.test(String(name))) return null; musicTake(String(name), Buffer.from(bytes)); return musicInfo(); } catch (e) { refused(name, e.message || e); return null; }
});
ipcMain.handle('music:list', () => musicInfo());
ipcMain.handle('music:remove', (_e, i) => { const l = musicFiles().slice(); l.splice(i, 1); writeCfg({ musicFiles: l }); return musicInfo(); });
ipcMain.handle('music:play', (_e, i, loop) => {
  const l = musicFiles(); if (!l.length) return false;
  i = ((i % l.length) + l.length) % l.length;
  const f = musicPath(l[i]); if (!f) return false;      // (the settings window says that the file is gone and takes another title)
  try { toGame('ctl', { type: 'music', name: path.basename(l[i]), data: fs.readFileSync(f), loop: !!loop }); writeCfg({ musicIndex: i }); return i; }
  catch { return false; }
});
// own sound files instead of the built-in sounds (name: 'cheer', 'win', 'point')
const soundNames = () => { const s = readCfg().sounds || {}; const o = {}; for (const k of Object.keys(s)) o[k] = path.basename(s[k]).replace(/^[a-z0-9]+__/i, ''); return o; };
function sendSound(name) {
  const f = (readCfg().sounds || {})[name];
  try { toGame('ctl', { type: 'sound', name, data: f ? fs.readFileSync(f) : null }); } catch { toGame('ctl', { type: 'sound', name, data: null }); }
}
ipcMain.handle('sound:pick', async (_e, name) => {
  const r = await dialog.showOpenDialog(ctlWin, { filters: [{ name: 'Audio', extensions: ['mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac', 'opus'] }], properties: ['openFile'] });
  if (!r.canceled && r.filePaths[0]) {
    let f = r.filePaths[0];
    try {      // copied into the program's own folder "toene"
      const d = userDir('toene'); fs.mkdirSync(d, { recursive: true });
      const dest = path.join(d, String(name).replace(/[^a-z0-9]/gi, '') + '__' + path.basename(f).replace(/[^\w .()\-]/g, '_'));
      if (path.resolve(f).toLowerCase() !== path.resolve(dest).toLowerCase()) fs.copyFileSync(f, dest); f = dest;
    } catch (e) { noticeUser('Die Tondatei konnte nicht in den Spieleordner kopiert werden. Der bisherige Ton bleibt erhalten: ' + (e.message || e)); return soundNames(); }
    writeCfg({ sounds: { ...(readCfg().sounds || {}), [name]: f } }); sendSound(name);
  }
  return soundNames();
});
ipcMain.handle('sound:setData', (_e, name, fname, bytes) => {      // a sound file dropped into the window: copied into the folder "toene"
  try {
    if (!/\.(mp3|wav|ogg|m4a|aac|flac|opus)$/i.test(String(fname)) || !/^[a-z0-9_]+$/i.test(String(name))) return soundNames();
    const d = userDir('toene'); fs.mkdirSync(d, { recursive: true });
    const dest = path.join(d, String(name).replace(/[^a-z0-9]/gi, '') + '__' + path.basename(String(fname)).replace(/[^\w .()\-]/g, '_'));
    fs.writeFileSync(dest, Buffer.from(bytes)); writeCfg({ sounds: { ...(readCfg().sounds || {}), [name]: dest } }); sendSound(name);
  } catch (e) { noticeUser('Die Tondatei konnte nicht gespeichert werden. Der bisherige Ton bleibt erhalten: ' + (e.message || e)); }
  return soundNames();
});
ipcMain.handle('sound:clear', (_e, name) => { const s = { ...(readCfg().sounds || {}) }; delete s[name]; writeCfg({ sounds: s }); sendSound(name); return soundNames(); });
// ---- extra sounds for the pictures: any number per picture, each with its own delay (seconds after the appearance starts); the files are copied into toene/bild ----
const picSndDir = () => { const d = path.join(userDir('toene'), 'bild'); fs.mkdirSync(d, { recursive: true }); return d; };
const picSnds = () => { const o = readCfg().picSounds; return o && typeof o === 'object' ? o : {}; };
const sendPicSndMap = () => { const m = {}; for (const [pic, list] of Object.entries(picSnds())) m[pic] = list.map(e => ({ key: 'ps_' + e.id, delay: +e.delay || 0 })); toGame('ctl', { type: 'picSoundMap', map: m }); };
const sendPicSnd = e => { try { toGame('ctl', { type: 'picSound', key: 'ps_' + e.id, data: fs.readFileSync(path.join(picSndDir(), e.file)) }); } catch { /* the file is gone */ } };
const sendAllPicSnds = () => { for (const list of Object.values(picSnds())) for (const e of list) sendPicSnd(e); sendPicSndMap(); };
const AUDIO_RE = /\.(mp3|wav|ogg|m4a|aac|flac|opus)$/i;
function addPicSnd(pic, srcName, buf) {
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6), file = id + '__' + path.basename(srcName).replace(/[^\w .()\-]/g, '_');
  fs.writeFileSync(path.join(picSndDir(), file), buf);
  const o = { ...picSnds() }; o[pic] = [...(o[pic] || []), { id, file, name: path.basename(srcName), delay: 0 }]; writeCfg({ picSounds: o }); sendPicSnd({ id, file }); sendPicSndMap();
}
ipcMain.handle('picsnd:list', () => picSnds());
ipcMain.handle('picsnd:add', async (_e, pic) => {
  const r = await dialog.showOpenDialog(ctlWin, { filters: [{ name: 'Audio', extensions: ['mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac', 'opus'] }], properties: ['openFile', 'multiSelections'] });
  if (!r.canceled) for (const f of r.filePaths) { try { addPicSnd(String(pic), f, fs.readFileSync(f)); } catch (e) { refused(f, e.message || e); } }
  return picSnds();
});
ipcMain.handle('picsnd:addData', (_e, pic, fname, bytes) => { try { if (bytes && bytes.length >= 40e6) tooBig(fname, 40); else if (AUDIO_RE.test(String(fname)) && bytes) addPicSnd(String(pic), String(fname), Buffer.from(bytes)); } catch (e) { refused(fname, e.message || e); } return picSnds(); });
ipcMain.handle('picsnd:delay', (_e, pic, id, d) => { const o = { ...picSnds() }; o[pic] = (o[pic] || []).map(e => (e.id === id ? { ...e, delay: Math.max(0, Math.min(120, +d || 0)) } : e)); writeCfg({ picSounds: o }); sendPicSndMap(); return o; });
ipcMain.handle('picsnd:remove', (_e, pic, id) => {
  const o = { ...picSnds() }, e = (o[pic] || []).find(x => x.id === id); o[pic] = (o[pic] || []).filter(x => x.id !== id); if (!o[pic].length) delete o[pic]; writeCfg({ picSounds: o });
  if (e) { try { fs.unlinkSync(path.join(picSndDir(), e.file)); } catch { /* gone */ } toGame('ctl', { type: 'picSound', key: 'ps_' + e.id, data: null }); }
  sendPicSndMap(); return o;
});
ipcMain.handle('sound:load', () => { const cfg = readCfg(); if (!cfg.roseSoundMigrated) { const sounds = { ...(cfg.sounds || {}) }; if (sounds.point && !sounds.rose) sounds.rose = sounds.point; writeCfg({ sounds, roseSoundMigrated: true }); } for (const k of Object.keys(readCfg().sounds || {})) sendSound(k); sendAllPicSnds(); return soundNames(); });
ipcMain.handle('music:state', () => { const c = readCfg(); return { musicVol: c.musicVol ?? 0.05, sfxVol: c.sfxVol ?? 0.05 }; });      // remembered; 5 % the first time
ipcMain.on('vol', (_e, v) => { writeCfg({ musicVol: v.music, sfxVol: v.sfx }); toGame('ctl', { type: 'vol', music: process.env.WR_MUTE ? 0 : v.music, sfx: process.env.WR_MUTE ? 0 : v.sfx }); });

// ---------- Statistics: one file per calendar day in the folder "stats" ----------
// Each round ("session") is stored with viewers, active players and all gifts.
function statsDir() {
  const dir = path.join(process.env.WR_DATADIR || (app.isPackaged ? path.resolve(path.dirname(process.execPath), '..', '..') : __dirname), 'stats');      // (WR_DATADIR: tests keep their statistics in their own folder)
  try { fs.mkdirSync(dir, { recursive: true }); fs.accessSync(dir, fs.constants.W_OK); return dir; }
  catch { const d = path.join(app.getPath('userData'), 'stats'); fs.mkdirSync(d, { recursive: true }); return d; }
}
const dayKey = t => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
// Folders next to the program where the user can change things: "extras" (pictures that fly through the game as SVG files) and "monsters".
function userDir(name) {
  const dir = path.join(process.env.WR_DATADIR || (app.isPackaged ? path.resolve(path.dirname(process.execPath), '..', '..') : __dirname), name);      // (WR_DATADIR: for tests, so that they never touch the real folders)
  try { fs.mkdirSync(dir, { recursive: true }); fs.accessSync(dir, fs.constants.W_OK); return dir; }
  catch { const d = path.join(app.getPath('userData'), name); fs.mkdirSync(d, { recursive: true }); return d; }
}
const EXTRAS_README = 'So ist der Ordner "extras" sortiert:\r\n' + '\r\n' + 'bilder          die Bilder, die im Spiel durchs Bild fliegen (Astronaut, Katze, Aliens, UFO, Kuh, Santa ...)\r\n' + 'rad-symbole     die Symbole der Monster auf dem Glücksrad (w_kraken, w_golem ...)\r\n' + 'wolken          die Formwolken (cloud_herz.png ...), PNG mit durchsichtigem Hintergrund\r\n' + 'schlund-filme   die drei Filme des Schlund-Kopfes (Lauern, Fauchen, Saugen), ändern über das Einstellungsfenster\r\n' + 'titelbilder     alle Titelbilder (das Standardbild heißt Standardbild.*)\r\n' + 'abschlussbilder alle Abschlussbilder (das Standardbild heißt Standardbild.*)\r\n' + 'eigene          eigene Bilder, die ab und zu durchs Bild fliegen\r\n' + '_originale      die Originale von Bildern, die das Programm verkleinert hat\r\n' + '_sonstiges      Dateien, die das Spiel nicht kennt (hierher sortiert)\r\n' + '\r\n' + 'Am einfachsten änderst du alles im Einstellungsfenster (590 in die Suche tippen: Bilder-Editor). Löschst du eine mitgelieferte Datei, legt das Programm beim nächsten Start das Original wieder an (Ausnahme: gelöschte Formwolken bleiben gelöscht).\r\n';
const MONSTERS_README = 'Dieser Ordner ist für eigene Monster gedacht (zum Beispiel aus Blender als GLB-Datei exportiert).\r\n\r\n'
  + 'Lege die Datei hier hinein und sag mir Dateiname und Monster, dann baue ich sie ein.\r\n'
  + 'Hinweise: Füße auf dem Nullpunkt, Blick nach vorn, einfache Materialien, Bilder höchstens 2048 Pixel, unter 50.000 Dreiecken.\r\n';
/** where every picture of the extras folder lives (sorted into folders): flying pictures, wheel symbols, clouds, the maw films, the standard title / ending picture (inside the cover folders) */
function extraLoc(name) {
  if (name === 'title') return { sub: 'titelbilder', base: 'Standardbild' };
  if (name === 'ending') return { sub: 'abschlussbilder', base: 'Standardbild' };
  if (/^cloud_/.test(name)) return { sub: 'wolken', base: name };
  if (/^maw_/.test(name)) return { sub: 'schlund-filme', base: name };
  if (/^w_/.test(name)) return { sub: 'rad-symbole', base: name };
  return { sub: 'bilder', base: name };
}
const extraDir = name => { const d = path.join(userDir('extras'), extraLoc(name).sub); fs.mkdirSync(d, { recursive: true }); return d; };
/** once (and harmless when repeated): loose files of the extras folder move into their folders; files the game does not know go to "_sonstiges" */
function migrateExtras() {
  const ex = userDir('extras'); let moved = 0;
  const move = (from, toDir, toName) => { try { fs.mkdirSync(toDir, { recursive: true }); let to = path.join(toDir, toName); if (fs.existsSync(to)) { toDir = path.join(ex, '_sonstiges'); fs.mkdirSync(toDir, { recursive: true }); to = path.join(toDir, path.basename(from)); if (fs.existsSync(to)) return; } fs.renameSync(from, to); moved++; } catch (e) { console.error('migrate', from, e.message); } };
  for (const f of fs.readdirSync(ex)) {
    const full = path.join(ex, f); let st; try { st = fs.statSync(full); } catch { continue; } if (!st.isFile()) continue;
    const m = /^(.+)\.(svg|png|jpe?g|webp|json)$/i.exec(f); if (!m) continue;
    const base = m[1], ext = m[2].toLowerCase();
    if (EXTRA_NAMES.includes(base) || /^cloud_[a-z0-9_-]+$/.test(base) || /^maw_(head|fauchen|saugen)$/.test(base)) { const L = extraLoc(base); move(full, path.join(ex, L.sub), L.base + '.' + ext); }
    else if (ext !== 'json') move(full, path.join(ex, '_sonstiges'), f);
  }
  if (moved) console.log('extras sorted: ' + moved + ' files moved');
}
function ensureUserFolders() {
  try {
    const ex = userDir('extras'), src = path.join(__dirname, 'assets', 'extras-default');
    migrateExtras();
    const gone = readCfg().cloudDeleted || [];
    for (const f of fs.readdirSync(src)) {
      const m = /^(.+)\.([a-z0-9]+)$/i.exec(f); if (!m) continue; const base = m[1], cm = /^cloud_(.+)$/.exec(base);
      if (cm && gone.includes(cm[1])) continue;
      if (!extraFile(base)) { const L = extraLoc(base); fs.mkdirSync(path.join(ex, L.sub), { recursive: true }); fs.copyFileSync(path.join(src, f), path.join(ex, L.sub, L.base + '.' + m[2])); }
    }
    for (const sub of ['bilder', 'rad-symbole', 'wolken', 'schlund-filme', 'titelbilder', 'abschlussbilder', 'eigene']) fs.mkdirSync(path.join(ex, sub), { recursive: true });
    const rm = path.join(ex, 'LIES MICH.txt'); fs.writeFileSync(rm, EXTRAS_README);
    const mo = userDir('monsters'), rm2 = path.join(mo, 'LIES MICH.txt'); if (!fs.existsSync(rm2)) fs.writeFileSync(rm2, MONSTERS_README);
  } catch (e) { console.error('user folders', e); }
}
const EXT_ORDER = ['svg', 'png', 'webp', 'jpg', 'jpeg'];      // a built-in picture can be an SVG or a PNG / WebP / JPG (transparent PNGs work)
const cleanName = n => String(n).replace(/[^a-z0-9_-]/g, '');
const CLOUD_RE = /^cloud_[a-z0-9_-]{1,30}$/;
const isExtraName = n => EXTRA_NAMES.includes(n) || CLOUD_RE.test(n);      // (the clouds are an open list: every file cloud_<name>.png is a cloud)
const extraFile = name => { const L = extraLoc(name), ex = userDir('extras'); for (const [d, b] of [[path.join(ex, L.sub), L.base], [ex, name]]) for (const e of EXT_ORDER) { const f = path.join(d, b + '.' + e); if (fs.existsSync(f)) return f; } return null; };
/** pictures are kept small so they load quickly: at most this many pixels high (the cover pictures a little more) */
const maxHeightOf = name => (name === 'title' || name === 'ending' ? 1920 : /^(w_|cloud_)/.test(name) ? 512 : 1024);
function shrinkBuf(buf, ext, maxH) {
  try {
    if (!['png', 'jpg', 'jpeg'].includes(ext)) return buf;
    const img = nativeImage.createFromBuffer(buf), sz = img.getSize(); if (!sz.height || sz.height <= maxH) return buf;
    const r = img.resize({ height: maxH, quality: 'best' }); return ext === 'png' ? r.toPNG() : r.toJPEG(90);
  } catch { return buf; }
}
/** once at the start: pictures in the extras folders that are bigger than needed are made smaller (the originals go to the folder "_originale") */
function optimizeExtras() {
  try {
    const ex = userDir('extras'), bak = path.join(ex, '_originale'), names = [...EXTRA_NAMES, ...fs.readdirSync(path.join(ex, 'wolken')).map(f => /^(cloud_[a-z0-9_-]+)\.(png|jpe?g)$/i.exec(f)).filter(Boolean).map(m => m[1])];
    for (const name of new Set(names)) {
      const file = extraFile(name); if (!file) continue; const m = /\.(png|jpe?g)$/i.exec(file); if (!m) continue;
      const buf = fs.readFileSync(file), small = shrinkBuf(buf, m[1].toLowerCase(), maxHeightOf(name));
      if (small !== buf && small.length < buf.length) { fs.mkdirSync(bak, { recursive: true }); const bf = path.join(bak, path.basename(file)); if (!fs.existsSync(bf)) fs.copyFileSync(file, bf); fs.writeFileSync(file, small); }
    }
  } catch (e) { console.error('optimize extras', e); }
}
const putExtra = (name, bufIn, ext) => {
  const buf = shrinkBuf(bufIn, ext, maxHeightOf(name)), L = extraLoc(name), dir = extraDir(name);
  for (const d of [dir, userDir('extras')]) for (const b of [L.base, name]) for (const e of EXT_ORDER) { try { fs.unlinkSync(path.join(d, b + '.' + e)); } catch { /* not there */ } }
  fs.writeFileSync(path.join(dir, L.base + '.' + ext), buf);
};
// Own persistent picture for the freely controlled information overlay.
const sceneBandKey = side => side === 'top' ? 'sceneBandTopImage' : side === 'bottom' ? 'sceneBandBottomImage' : null;
ipcMain.handle('sceneBand:get', (_event, side) => {
  const key = sceneBandKey(side); if (!key) return null;
  const file = readCfg()[key];
  try { return file && fs.existsSync(file) ? {name:path.basename(file).replace(/^\d+__/, ''), url:dataUrl(file)} : null; } catch { return null; }
});
ipcMain.handle('sceneBand:pick', async (_event, side) => {
  const key = sceneBandKey(side); if (!key) return null;
  const result = await dialog.showOpenDialog(ctlWin, {title:'Bild für die Fläche wählen', filters:[{name:'Bilder',extensions:['png','jpg','jpeg','webp']}], properties:['openFile']});
  if (result.canceled || !result.filePaths[0]) return null;
  try {
    const source = result.filePaths[0]; if (fs.statSync(source).size > 12000000) throw new Error('Das Bild ist größer als 12 MB.');
    const folder = path.join(userDir('extras'), 'globusflaechen'); fs.mkdirSync(folder, {recursive:true});
    const target = path.join(folder, Date.now() + '__' + path.basename(source).replace(/[^\w .()\-]/g,'_'));
    fs.copyFileSync(source, target); writeCfg({[key]:target}); return true;
  } catch (error) { noticeUser('Das Bild konnte nicht kopiert werden: ' + error.message); return null; }
});
ipcMain.handle('sceneBand:clear', (_event, side) => { const key = sceneBandKey(side); if (!key) return false; writeCfg({[key]:null}); return true; });
ipcMain.handle('customInfo:get', () => { const f=readCfg().customInfoImage; try { return f && fs.existsSync(f) ? {name:path.basename(f).replace(/^\d+__/,''),url:dataUrl(f)} : null; } catch { return null; } });
ipcMain.handle('customInfo:pick', async () => { const r=await dialog.showOpenDialog(ctlWin,{title:'Bild für eigene Einblendung wählen',filters:[{name:'Bilder',extensions:['png','jpg','jpeg','webp']}],properties:['openFile']}); if(r.canceled || !r.filePaths[0]) return null; try { const src=r.filePaths[0], stat=fs.statSync(src); if(stat.size>12000000) throw new Error('Das Bild ist größer als 12 MB.'); const d=path.join(userDir('extras'),'einblendungen'); fs.mkdirSync(d,{recursive:true}); const dest=path.join(d,Date.now()+'__'+path.basename(src).replace(/[^\w .()\-]/g,'_')); fs.copyFileSync(src,dest); writeCfg({customInfoImage:dest}); return {name:path.basename(src),url:dataUrl(dest)}; } catch(e) { noticeUser('Das Bild konnte nicht kopiert werden: '+e.message); return null; } });
ipcMain.handle('customInfo:clear', () => { writeCfg({customInfoImage:null}); return true; });
ipcMain.handle('extras:get', (_e, name) => { try { const f = extraFile(cleanName(name)); return f ? dataUrl(f) : null; } catch { return null; } });
// ---- editor for the pictures and monster files (settings window) ----
const EXTRA_NAMES = ['astronaut', 'cat_head', 'cat_paw', 'alien', 'invader', 'ufo', 'ufo_drop', 'cow', 'santa', 'satellite', 'hero', 'title', 'ending', 'w_kraken', 'w_golem', 'w_worm', 'w_maw', 'w_frost', 'w_meteor', 'w_station', 'w_hero', 'w_cat', 'cloud_heart', 'cloud_star', 'cloud_cat', 'cloud_rabbit', 'cloud_fish', 'cloud_smiley', 'cloud_moon', 'cloud_paw'];
const IMG_EXT = /\.(svg|png|jpg|jpeg|webp)$/i, MIME = { svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', mp4: 'video/mp4', webm: 'video/webm' };
const VID_EXT = /\.(mp4|webm)$/i, COVER_EXT = /\.(svg|png|jpg|jpeg|webp|mp4|webm)$/i;      // (the title and closing picture can also be a short film that plays in a loop, without sound)
// a dropped or chosen file: an existing file of the same name is never overwritten (the new one gets " (2)"), and a file that cannot be taken is always reported
function freeFile(dir, file, bytes) {
  const ext = path.extname(file), base = path.basename(file, ext); let f = path.join(dir, file), n = 1;
  const taken = () => /^Standardbild$/i.test(path.basename(f, ext)) || (fs.existsSync(f) && !(bytes && fs.readFileSync(f).equals(bytes)));      // (the very same picture once more: nothing to do)
  while (taken()) f = path.join(dir, base + ' (' + (++n) + ')' + ext);
  return f;
}
const refused = (file, why) => { noticeUser('Die Datei „' + path.basename(String(file)) + '“ wurde nicht übernommen: ' + why); return false; };
const tooBig = (file, mb) => refused(file, 'Sie ist größer als ' + mb + ' MB.');
const customDir = () => { const d = path.join(userDir('extras'), 'eigene'); fs.mkdirSync(d, { recursive: true }); return d; };
const dataUrl = f => 'data:' + (MIME[path.extname(f).slice(1).toLowerCase()] || 'application/octet-stream') + ';base64,' + fs.readFileSync(f).toString('base64');
// ---- several title / ending pictures: the standard picture (title.* / ending.*) and the files in the folders "titelbilder" / "abschlussbilder"; the settings choose which ones are shown ----
const coverDir = kind => { const d = path.join(userDir('extras'), kind === 'ending' ? 'abschlussbilder' : 'titelbilder'); fs.mkdirSync(d, { recursive: true }); return d; };
ipcMain.handle('covers:list', (_e, kind) => {
  try {
    const out = [], std = extraFile(kind === 'ending' ? 'ending' : 'title'); if (std) out.push({ id: 'std', file: 'Standardbild', video: VID_EXT.test(std), url: dataUrl(std) });
    for (const f of fs.readdirSync(coverDir(kind)).filter(f => COVER_EXT.test(f) && !/^Standardbild\./i.test(f)).slice(0, 40)) out.push(VID_EXT.test(f) ? { id: f, file: f, video: true, url: null } : { id: f, file: f, url: dataUrl(path.join(coverDir(kind), f)) });      // (a film is not sent along: it would be too big for the list)
    return out;
  } catch { return []; }
});
ipcMain.handle('covers:get', (_e, kind, id) => { try { return dataUrl(path.join(coverDir(kind), path.basename(String(id)))); } catch { return null; } });
function addCover(kind, f, buf, maxPic) {
  const vid = VID_EXT.test(f); if (buf.length > (vid ? 60e6 : maxPic)) return tooBig(f, vid ? 60 : 12);
  const b = vid ? buf : shrinkBuf(buf, path.extname(f).slice(1).toLowerCase(), 1920); fs.writeFileSync(freeFile(coverDir(kind), f, b), b); return true;
}
ipcMain.handle('covers:add', async (_e, kind) => {
  const r = await dialog.showOpenDialog(ctlWin, { title: 'Bilder wählen', filters: [{ name: 'Bilder und kurze Filme', extensions: ['jpg', 'jpeg', 'png', 'webp', 'svg', 'mp4', 'webm'] }], properties: ['openFile', 'multiSelections'] });
  if (r.canceled) return 0;
  let n = 0; for (const f of r.filePaths) { try { if (addCover(kind, path.basename(f), fs.readFileSync(f), Infinity)) n++; } catch (e) { refused(f, e.message || e); } } return n;
});
ipcMain.handle('covers:addData', (_e, kind, file, bytes) => {
  const f = path.basename(String(file)); if (!COVER_EXT.test(f) || !bytes) return refused(f, 'Diese Dateiart geht hier nicht.');
  try { return addCover(kind, f, Buffer.from(bytes), 12e6); } catch (e) { return refused(f, e.message || e); }
});
ipcMain.handle('covers:del', () => false); // Cover removal is handled as a reversible selection, never a filesystem deletion.
// ---- the head of the maw: a film as a sheet of pictures (maw_head.webp + maw_head.json: n, cols, rows, fps); without it the game uses the one that comes with the program ----
const MAW_CLIPS = { lauern: 'maw_head', fauchen: 'maw_fauchen', saugen: 'maw_saugen' };      // the three films of the maw's head
const mawFiles = clip => { const n = MAW_CLIPS[clip] || MAW_CLIPS.lauern, d = path.join(userDir('extras'), 'schlund-filme'); fs.mkdirSync(d, { recursive: true }); return [path.join(d, n + '.webp'), path.join(d, n + '.json')]; };
ipcMain.handle('maw:get', (_e, clip) => { try { const [w, j] = mawFiles(clip); if (!fs.existsSync(w) || !fs.existsSync(j)) return null; return { ...JSON.parse(fs.readFileSync(j, 'utf8')), url: dataUrl(w) }; } catch { return null; } });
ipcMain.handle('maw:set', (_e, clip, bytes, meta) => { try { if (!bytes || bytes.length > 40e6 || !meta) return false; const [w, j] = mawFiles(clip); const m = { n: Math.max(1, Math.min(400, +meta.n | 0)), cols: Math.max(1, +meta.cols | 0), rows: Math.max(1, +meta.rows | 0), fps: Math.max(1, Math.min(60, +meta.fps || 24)) }; fs.writeFileSync(w, Buffer.from(bytes)); fs.writeFileSync(j, JSON.stringify(m)); return true; } catch { return false; } });
ipcMain.handle('maw:restore', (_e, clip) => { for (const f of mawFiles(clip)) { try { fs.unlinkSync(f); } catch { /* not there */ } } return true; });
// ---- the clouds: an open list (every cloud_<name>.png in the extras folder); delete = from the game AND from the disk; add = new picture(s)
const cloudNames = () => { try { return [...new Set(fs.readdirSync(path.join(userDir('extras'), 'wolken')).map(f => /^cloud_([a-z0-9_-]{1,30})\.(png|webp|jpe?g|svg)$/i.exec(f)).filter(Boolean).map(m => m[1].toLowerCase()))].sort(); } catch { return []; } };
// the drawn symbols of the wheel (they are not files: the program draws them) are saved once as pictures into rad-symbole/_vorlagen: so they can be looked at and used as a template for an own symbol
ipcMain.handle('wheel:templates', (_e, icons) => {
  try {
    const d = path.join(userDir('extras'), 'rad-symbole', '_vorlagen'); fs.mkdirSync(d, { recursive: true }); let n = 0;
    for (const [k, url] of Object.entries(icons || {})) { if (!/^[a-z_]{2,20}$/.test(k)) continue; const m = /^data:image\/png;base64,(.+)$/.exec(String(url)); if (!m) continue; const f = path.join(d, 'w_' + k + '_vorlage.png'); if (!fs.existsSync(f)) { fs.writeFileSync(f, Buffer.from(m[1], 'base64')); n++; } }
    const rm = path.join(d, 'LIES MICH.txt'); fs.writeFileSync(rm, 'Das sind die gezeichneten Original-Symbole des Glücksrads als Bild (512 Pixel).\r\nSie dienen nur als Vorlage zum Ansehen: das Spiel benutzt sie nicht.\r\nUm ein Symbol zu ersetzen: im Einstellungsfenster 460 in die Suche tippen (Glücksrad-Symbole austauschen) und bei dem Monster auf „Ersetzen...“ klicken (PNG mit durchsichtigem Hintergrund). Die Datei landet dann eine Ebene höher im Ordner rad-symbole als w_<monster>.png.\r\n');
    return n;
  } catch { return 0; }
});
ipcMain.handle('clouds:list', () => cloudNames());
ipcMain.handle('clouds:del', (_e, name) => {
  name = String(name).replace(/^cloud_/, ''); if (!/^[a-z0-9_-]{1,30}$/.test(name)) return false;
  for (const e of EXT_ORDER) { try { fs.unlinkSync(path.join(userDir('extras'), 'wolken', 'cloud_' + name + '.' + e)); } catch { /* not there */ } try { fs.unlinkSync(path.join(userDir('extras'), 'cloud_' + name + '.' + e)); } catch { /* not there */ } }
  const c = readCfg(); writeCfg({ cloudDeleted: [...new Set([...(c.cloudDeleted || []), name])], cloudOff: (c.cloudOff || []).filter(n => n !== name) });
  return true;
});
function addCloud(base, buf, ext) {
  let n = String(base).toLowerCase().replace(/\.[a-z0-9]+$/, '').replace(/^cloud_/, '').replace(/[^a-z0-9_-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 24) || 'wolke', name = n, k = 2;
  while (cloudNames().includes(name)) name = n.slice(0, 22) + '_' + k++;
  putExtra('cloud_' + name, buf, ext); const c = readCfg(); if ((c.cloudDeleted || []).includes(name)) writeCfg({ cloudDeleted: c.cloudDeleted.filter(x => x !== name) });
  return name;
}
ipcMain.handle('clouds:add', async () => {
  const r = await dialog.showOpenDialog(ctlWin, { title: 'Neue Formwolken wählen (PNG mit durchsichtigem Hintergrund)', filters: [{ name: 'Bilder', extensions: ['png', 'webp', 'jpg', 'jpeg'] }], properties: ['openFile', 'multiSelections'] });
  if (r.canceled) return 0; let n = 0; for (const f of r.filePaths) { try { addCloud(path.basename(f), fs.readFileSync(f), path.extname(f).slice(1).toLowerCase()); n++; } catch (e) { refused(f, e.message || e); } } return n;
});
ipcMain.handle('clouds:addData', (_e, file, bytes) => {
  const m = /\.(png|webp|jpe?g)$/i.exec(String(file)); if (!m || !bytes) return refused(file, 'Diese Dateiart geht hier nicht.'); if (bytes.length > 8e6) return tooBig(file, 8);
  addCloud(path.basename(String(file)), Buffer.from(bytes), m[1].toLowerCase()); return true;
});
ipcMain.handle('extras:custom', () => { try { return fs.readdirSync(customDir()).filter(f => IMG_EXT.test(f)).slice(0, 40).filter(f => fs.statSync(path.join(customDir(), f)).size < 4e6).map(f => ({ file: f, url: dataUrl(path.join(customDir(), f)) })); } catch { return []; } });
ipcMain.handle('extras:replace', async (_e, name) => {
  if (!isExtraName(name)) return false;
  const r = await dialog.showOpenDialog(ctlWin, { title: 'Neues Bild für "' + name + '" wählen (SVG, PNG, WebP oder JPG)', defaultPath: app.getPath('pictures'), filters: [{ name: 'Bild', extensions: ['svg', 'png', 'webp', 'jpg', 'jpeg'] }], properties: ['openFile'] });
  if (r.canceled || !r.filePaths[0]) return false;
  putExtra(name, fs.readFileSync(r.filePaths[0]), path.extname(r.filePaths[0]).slice(1).toLowerCase()); return true;
});
ipcMain.handle('extras:replaceData', (_e, name, ext, bytes) => {      // picture dropped onto the settings window
  ext = String(ext).toLowerCase(); if (!isExtraName(name) || !EXT_ORDER.includes(ext) || !bytes) return false; if (bytes.length > 6e6) { noticeUser('Das neue Bild wurde nicht übernommen: Es ist größer als 6 MB. Das bisherige bleibt.'); return false; }
  putExtra(name, Buffer.from(bytes), ext); return true;
});
function addCustom(f, buf) {
  const b = shrinkBuf(buf, path.extname(f).slice(1).toLowerCase(), 1024); if (b.length >= 4e6) return tooBig(f, 4);      // (the game only shows pictures below this size)
  fs.writeFileSync(freeFile(customDir(), f, b), b); return true;
}
ipcMain.handle('extras:addData', (_e, file, bytes) => {
  const f = path.basename(String(file)); if (!IMG_EXT.test(f) || !bytes) return refused(f, 'Diese Dateiart geht hier nicht.');
  try { return addCustom(f, Buffer.from(bytes)); } catch (e) { return refused(f, e.message || e); }
});
ipcMain.handle('extras:restore', (_e, name) => {      // back to the original: the default picture of the program, or (wheel icons) the drawn one
  if (!isExtraName(name)) return false;
  const dd = path.join(__dirname, 'assets', 'extras-default'), f = EXT_ORDER.map(e => path.join(dd, name + '.' + e)).find(x => fs.existsSync(x));
  if (f) putExtra(name, fs.readFileSync(f), path.extname(f).slice(1)); else { const L = extraLoc(name); for (const d of [extraDir(name), userDir('extras')]) for (const b of [L.base, name]) for (const e of EXT_ORDER) { try { fs.unlinkSync(path.join(d, b + '.' + e)); } catch { /* not there */ } } }
  return true;
});
ipcMain.handle('extras:add', async () => {
  const r = await dialog.showOpenDialog(ctlWin, { title: 'Eigene Bilder wählen', filters: [{ name: 'Bilder', extensions: ['svg', 'png', 'jpg', 'jpeg', 'webp'] }], properties: ['openFile', 'multiSelections'] });
  if (r.canceled) return 0;
  let n = 0; for (const f of r.filePaths) { try { if (addCustom(path.basename(f), fs.readFileSync(f))) n++; } catch (e) { refused(f, e.message || e); } } return n;
});
ipcMain.handle('extras:del', (_e, file) => { try { fs.unlinkSync(path.join(customDir(), path.basename(String(file)))); return true; } catch { return false; } });
ipcMain.handle('monsters:list', () => { try { return fs.readdirSync(userDir('monsters')).filter(f => /\.(glb|gltf)$/i.test(f)); } catch { return []; } });
ipcMain.handle('monsters:add', async () => {
  const r = await dialog.showOpenDialog(ctlWin, { title: 'Monster-Datei wählen', filters: [{ name: '3D-Modell', extensions: ['glb', 'gltf'] }], properties: ['openFile', 'multiSelections'] });
  if (r.canceled) return 0;
  let n = 0; for (const f of r.filePaths) { try { const b = fs.readFileSync(f); fs.writeFileSync(freeFile(userDir('monsters'), path.basename(f), b), b); n++; } catch (e) { refused(f, e.message || e); } } return n;
});
ipcMain.handle('folder:show', (_e, kind, name) => { const f = kind === 'custom' ? path.join(customDir(), path.basename(String(name))) : (extraFile(cleanName(name)) || path.join(extraDir(cleanName(name)), 'x.svg')); if (fs.existsSync(f)) shell.showItemInFolder(f); else shell.openPath(path.dirname(f)); return true; });
ipcMain.handle('folder:open', (_e, name) => shell.openPath(name === 'custom' ? customDir() : name === 'toene' ? userDir('toene') : name === 'export' ? userDir('export') : userDir(name === 'monsters' ? 'monsters' : 'extras')));
const dayFile = key => path.join(statsDir(), key + '.json');
// Reading: only a MISSING file is a new day. A damaged or wrongly structured file is kept (".broken-<time>"), the verified backup is used if there is one, and the user is told.
function readDay(key) {
  const f = dayFile(key), r = safe.readJson(f);
  if (r.status === 'missing') return { date: key, sessions: [] };
  if (r.data && Array.isArray(r.data.sessions)) return r.data;
  const kept = r.data ? safe.keepBroken(f) : '';      // (readable JSON but not a day file: also kept; a damaged file was already kept by readJson)
  if (r.data) noticeUser('Die Statistik-Datei „' + key + '.json“ hatte eine unerwartete Form. Sie wurde aufbewahrt (' + path.basename(kept || f) + '), der Tag beginnt neu.');
  return { date: key, sessions: [] };
}
function writeDay(day) { try { safe.writeJson(dayFile(day.date), day, true); return true; } catch (e) { noticeUser('Die Statistik konnte nicht gespeichert werden: ' + (e && e.message || e)); return false; } }
let lastViewers = 0;
let chatLive = false;  // connected to a real TikTok LIVE right now
let cur = null;        // the round that is running: collects viewers and gifts
let saved = null;      // the round that just ended: late gifts (result screen) are added to it
// Only what happens in a real TikTok LIVE is written to disk (real players, real gifts).
// Test rounds and test gifts are kept in memory: visible in the statistics until the program closes.
const memDays = new Map();
function memPush(s) { const k = dayKey(s.start); if (!memDays.has(k)) memDays.set(k, []); memDays.get(k).push(s); return s; }
function newCollector() { return { start: Date.now(), gifts: [], peak: lastViewers, sum: 0, n: 0, live: chatLive }; }
function sampleViewers() { if (cur) { cur.peak = Math.max(cur.peak, lastViewers); cur.sum += lastViewers; cur.n++; } }
setInterval(sampleViewers, 5000);
ipcMain.on('stats:roundStart', () => { cur = newCollector(); saved = null; });
function statsRoundEnd(d) {
  if (!cur) return;
  if (d.aborted && !cur.gifts.length && !d.players) { cur = null; return; }      // (broken off before anything happened: not a round)
  sampleViewers();
  const base = { start: cur.start, end: Date.now(), lengthSec: d.lengthSec, viewersPeak: cur.peak, viewersAvg: cur.n ? Math.round(cur.sum / cur.n) : cur.peak,
    countries: d.countries, winner: d.winner, winnerPts: d.winnerPts, playerIds: Array.isArray(d.playerIds) ? d.playerIds : [], popular: d.popular && typeof d.popular === 'object' ? d.popular : {} };
  const real = cur.gifts.filter(g => !g.test), tests = cur.gifts.filter(g => g.test);
  const realPlayers = d.realPlayers || 0, realMessages = d.realMessages || 0, testPlayers = Math.max(0, (d.players || 0) - realPlayers);
  const live = cur.live;      // every round of a real LIVE counts (also quiet ones: they show how many people watched)
  cur = null;
  saved = { key: null, base, mem: null };
  if (live) {
    const day = readDay(dayKey(base.start));
    day.sessions.push({ ...base, live: true, players: realPlayers, messages: realMessages, gifts: real }); writeDay(day);
    saved.key = day.date;
  }
  if (testPlayers || tests.length)
    saved.mem = memPush({ ...base, unsaved: true, players: testPlayers, messages: Math.max(0, (d.messages || 0) - realMessages), gifts: tests });
}
ipcMain.on('stats:roundEnd', (_e, d) => statsRoundEnd(d || {}));
function recordGift(g) {
  send('gift', g);
  if (cur) { cur.gifts.push(g); if (!g.test && chatLive) cur.live = true; return; }
  const b = saved ? saved.base : { start: g.t, end: g.t, lengthSec: 0, viewersPeak: lastViewers, viewersAvg: lastViewers, countries: 0, winner: '', winnerPts: 0 };
  if (g.test) {       // never written to disk
    if (saved && saved.mem) saved.mem.gifts.push(g);
    else { const m = memPush({ ...b, unsaved: true, players: 0, messages: 0, gifts: [g] }); if (saved) saved.mem = m; }
    return;
  }
  // real gift during the result screen (belongs to the round that just ended) or while no round runs
  const key = (saved && saved.key) || dayKey(b.start), day = readDay(key);
  let s = day.sessions.find(x => x.start === b.start);
  if (!s) { s = { ...b, live: true, players: 0, messages: 0, gifts: [] }; day.sessions.push(s); if (saved) saved.key = key; }
  s.gifts.push(g); writeDay(day);
}
/** what the statistics show: stored rounds plus the test rounds of this program run */
function shownDay(key) {
  const day = readDay(key), mem = memDays.get(key) || [];
  return { date: key, sessions: [...day.sessions, ...mem].sort((a, b) => a.start - b.start) };
}
ipcMain.on('stats:testLive', (_e, on, withGift) => { if (!process.env.WR_DATADIR) return; chatLive = !!on; if (cur && on) cur.live = true; if (withGift) recordGift({ t: Date.now(), uid: '1111111', user: 'Echt', gift: 'Rose', giftId: '1', count: 1, diamonds: 1, test: false }); });      // (test hook: only with WR_DATADIR; pretends a real LIVE / a real gift)
ipcMain.handle('stats:clearTest', () => { memDays.clear(); if (saved) saved.mem = null; return true; });      // (only the test part of the reference is reset: a late real gift still finds its round)
ipcMain.on('stats:testGift', (_e, g) => {
  const gift = { t: Date.now(), uid: 'test', user: g?.user || 'Test-Zuschauer', gift: g?.gift || 'Rose', giftId: '0', count: Math.max(1, Math.round(+g?.count || 1)), diamonds: g?.diamonds ?? 1, test: true };
  recordGift(gift);
  if (/rose/i.test(gift.gift)) toGame('ctl', { type: 'monGift', n: gift.count, user: gift.user, uid: gift.uid });
});
ipcMain.handle('stats:days', () => {
  const out = {};
  const keys = new Set(memDays.keys());
  for (const f of fs.readdirSync(statsDir())) { const mt = /^(\d{4}-\d{2}-\d{2})\.json$/.exec(f); if (mt) keys.add(mt[1]); }
  for (const key of keys) {
    const mt = [key, key];
    const day = shownDay(key); let diamonds = 0, gifts = 0;
    if (!day.sessions.length) continue;
    for (const s of day.sessions) for (const g of s.gifts) if (!g.test) { diamonds += g.diamonds * g.count; gifts += g.count; }
    out[mt[1]] = { sessions: day.sessions.length, diamonds, gifts };
  }
  return out;
});
ipcMain.handle('stats:day', (_e, key) => /^\d{4}-\d{2}-\d{2}$/.test(String(key)) ? shownDay(key) : null);
/** overview over all stored days: winners, busy hours, gift givers, diamonds per week, new players, popular countries */
ipcMain.handle('stats:overview', () => {
  const days = [];
  for (const f of fs.readdirSync(statsDir())) { const m = /^(\d{4}-\d{2}-\d{2})\.json$/.exec(f); if (m) days.push(m[1]); }
  days.sort();
  const winners = {}, hours = Array.from({ length: 24 }, () => ({ rounds: 0, players: 0, viewers: 0 })), givers = {}, weeks = {}, newPer = [], pop = {}, seen = new Set();
  let rounds = 0, tracked = false;
  const weekOf = key => { const d = new Date(key + 'T12:00:00'), t = new Date(d); t.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return dayKey(t.getTime()); };
  for (const key of days) {
    const day = readDay(key); let fresh = 0, any = false;
    for (const s of day.sessions || []) {
      if (s.unsaved) continue; rounds++;
      if (s.winner) winners[s.winner] = (winners[s.winner] || 0) + 1;
      const h = new Date(s.start).getHours(); hours[h].rounds++; hours[h].players += s.players || 0; hours[h].viewers += s.viewersAvg || 0; hours[h].peak = Math.max(hours[h].peak || 0, s.viewersPeak || 0);
      for (const g of s.gifts || []) if (!g.test) {
        const dia = g.diamonds * g.count, q = givers[g.uid] || (givers[g.uid] = { name: g.user, count: 0, diamonds: 0 }); q.name = g.user; q.count += g.count; q.diamonds += dia;
        const w = weekOf(key); weeks[w] = (weeks[w] || 0) + dia;
      }
      if (Array.isArray(s.playerIds) && s.playerIds.length) { tracked = true; any = true; for (const id of s.playerIds) if (!seen.has(id)) { seen.add(id); fresh++; } }
      for (const [n, p] of Object.entries(s.popular || {})) pop[n] = (pop[n] || 0) + p;
    }
    newPer.push({ day: key, fresh: any ? fresh : null });
  }
  const top = (o, n) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n);
  return { rounds, days: days.length, tracked,
    winners: top(winners, 20), hours: hours.map((h, i) => ({ hour: i, rounds: h.rounds, players: h.rounds ? Math.round(h.players / h.rounds * 10) / 10 : 0, viewers: h.rounds ? Math.round(h.viewers / h.rounds) : 0, peak: h.peak || 0 })),
    givers: Object.values(givers).sort((a, b) => b.diamonds - a.diamonds).slice(0, 15),
    weeks: Object.entries(weeks).sort((a, b) => (a[0] < b[0] ? -1 : 1)).slice(-10), newPlayers: newPer.slice(-30), popular: top(pop, 15) };
});
ipcMain.handle('stats:openFolder', () => shell.openPath(statsDir()));
ipcMain.handle('stats:folder', () => statsDir());
// performance report (frame rate measurement, switched on in the settings): one text file per measurement run, in the folder "leistung" next to the program
let perfFile = null;
ipcMain.handle('perf:save', (_e, text, fresh) => {
  try {
    const dir = userDir('leistung'); if (fresh || !perfFile) { const d = new Date(), p = n => String(n).padStart(2, '0'); perfFile = path.join(dir, 'leistung-' + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds()) + '-' + String(d.getMilliseconds()).padStart(3, '0') + '.txt'); }
    fs.writeFileSync(perfFile, String(text || '')); return perfFile;
  } catch (e) { return ''; }
});
// the countries of the optimisation run: the 12 that won most rounds (rank 1) in the last 7 days; refreshed every 7 days
ipcMain.handle('warm:countries', () => {
  try {
    const c = readCfg(), wl = c.warmList, now = Date.now();
    if (wl && Array.isArray(wl.list) && wl.list.length >= 12 && now - wl.at < 7 * 864e5) return wl.list;
    const cnt = {};
    for (const f of fs.readdirSync(statsDir())) {
      const mm = /^(\d{4}-\d{2}-\d{2})\.json$/.exec(f); if (!mm || now - new Date(mm[1] + 'T12:00:00').getTime() > 7.5 * 864e5) continue;
      for (const s of readDay(mm[1]).sessions || []) if (!s.unsaved && s.winner) cnt[s.winner] = (cnt[s.winner] || 0) + 1;
    }
    const list = Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 12).map(e => e[0]);
    if (list.length >= 12) writeCfg({ warmList: { at: now, list } });
    return list;
  } catch { return []; }
});
ipcMain.handle('perf:open', () => { try { return shell.openPath(userDir('leistung')); } catch { return ''; } });
/** deletes a whole day: its file and the test rounds of this program run */
ipcMain.handle('stats:deleteDay', (_e, key) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(key))) return false;
  memDays.delete(key);
  for (const f of [dayFile(key), dayFile(key) + '.bak']) { try { fs.unlinkSync(f); } catch (e) { if (e.code !== 'ENOENT') { noticeUser('Die Aufzeichnungen vom ' + key.split('-').reverse().join('.') + ' konnten nicht gelöscht werden: ' + e.message); return false; } } }      // (the backup belongs to the day as well)
  return true;
});

// ---------- Speech output (experiment, see voice.js) ----------
const voice = require('./voice.js');
{ const c = readCfg(), o = c.xopts || {}; if (!c.voiceAutoAllV97 && o.voiceServerAuto) writeCfg({xopts:{...o,voiceServerWaitingOnly:false},voiceAutoAllV97:true}); }
{ const c = readCfg(), o = c.xopts || {}; if (!c.igOnV130 && o.igOn === undefined) writeCfg({ xopts: { ...o, igOn: o.modOn !== true }, igOnV130: true }); }      // In-Game moderator (old voice): on exactly when the Inworld moderator is off, as before
let voiceCountryCatalog;
voice.init({ base: () => (app.isPackaged ? path.resolve(path.dirname(process.execPath), '..', '..') : __dirname), cfg: () => readCfg(), toGame: (c, d) => toGame(c, d), send: (c, d) => send(c, d), dir: n => userDir(n), countries: () => voiceCountryCatalog ||= JSON.parse(fs.readFileSync(path.join(__dirname, 'assets', 'countries.min.json'), 'utf8')).map(c => ({ id: c.id, name: c.name, capital: c.capital || '' })) });
ipcMain.handle('voice:say', (_e, text, key, kind, bot, token, scene, short) => kind === 'country' ? voice.country(String(key || ''), String(text || ''), !!bot, token, scene === 'tour' ? 'tour' : 'points', !!short) : voice.testGreet(String(text || '')));
const inworld = require('./inworld.js');      // AI moderator (Inworld TTS): the key and the daily budget live here
inworld.init({ readCfg, writeCfg, dir: () => userDir('einstellungen') });
const newVoice = require('./newvoice.js');      // the old sentences in the Inworld voice, recorded once
let deT = null, deFor = null;      // the translator for German recordings (rebuilt when the user changes a German text)
const deOf = t => { const u = xoNow().modDe || ''; if (!deT || deFor !== u) { deFor = u; deT = require('./modlines.js').translator(JSON.parse(fs.readFileSync(path.join(__dirname, 'assets', 'countries.min.json'), 'utf8')), u); } return deT(t); };
newVoice.init({ dir: n => userDir(n), opts: xoNow, tts: (t, v) => inworld.say(t, v, 'LINEAR16'), de: deOf });
ipcMain.handle('nv:plan', (_e, lang) => ({ ...newVoice.plan(voice.newVoiceTexts(undefined, lang), lang), groups: voice.newVoiceGroups(lang).map(g => { const p = newVoice.plan(g.texts, lang); return { id: g.id, label: g.label, all: p.all, todo: p.todo, chars: p.chars }; }) }));
const nvChanged = r => { toGame('ctl', { type: 'nvChanged' }); return r; };      // (the game drops the short shouts it has loaded)
ipcMain.handle('nv:make', (_e, ids, lang, redo) => newVoice.makeAll(voice.newVoiceTexts(Array.isArray(ids) ? ids.map(String) : undefined, lang), lang, redo === true).then(nvChanged));
ipcMain.handle('nv:state', () => newVoice.progress());      // (cheap: asked every two seconds while recording)
ipcMain.handle('nv:redo', (_e, texts, lang) => (Array.isArray(texts) && texts.length && texts.length <= 12 ? newVoice.makeAll(texts.map(t => String(t).slice(0, 400)), lang === 'de' ? 'de' : 'en', 'one').then(nvChanged) : { ok: false, error: 'texts' }));
// the AI moderator from saved pieces: fixed pieces must be saved, names and countries are recorded once when they are needed (and saved)
async function sayPartsOf(parts, voiceName, lang) {
  try {
    if (!Array.isArray(parts) || !parts.length || parts.length > 12) return { ok: false, error: 'parts' };
    const v = require('./modlines.js').safeVoice(voiceName) || 'Trevor', pcms = [];
    for (const p of parts) {
      const t = String(p && p.t || '').slice(0, 400); if (!t) return { ok: false, error: 'parts' };      // (a sentence of the sound library may have up to 200 characters: never cut, the recording is found by the whole text)
      let b = newVoice.get(t, v, lang);
      if (!b) { if (!p.live) return { ok: false, error: 'missing' }; const r = await newVoice.make(t, v, lang); if (!r.ok) return { ok: false, error: r.error || 'make' }; b = r.pcm; }
      if (p.trim) { let e = Math.floor(b.length / 2) - 1; while (e > 0 && Math.abs(b.readInt16LE(e * 2)) < 700) e--; b = b.subarray(0, Math.min(b.length, (e + 1 + 2400) * 2)); }      // (the short shouts: the silence at the end is cut off, so that one number does not run into the next)
      pcms.push(b);
    }
    const gap = Buffer.alloc(24000 * 2 * 0.12), pcm = Buffer.concat(pcms.flatMap((b, i) => i ? [gap, b] : [b])), h = Buffer.alloc(44);
    h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(24000, 24); h.writeUInt32LE(48000, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
    return { ok: true, audio: new Uint8Array(Buffer.concat([h, pcm])), saved: true };
  } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
}
ipcMain.handle('mod:sayParts', (_e, parts, voiceName) => sayPartsOf(parts, voiceName));
// the sentence editor: which pieces of each sentence are already recorded, and a listening sample (names and countries are recorded once when needed)
const modLinesLib = require('./modlines.js');
ipcMain.handle('mod:linesInfo', (_e, lines, de) => {
  const x = readCfg().xopts || {}, vs = { en: modLinesLib.voiceFor(x, 'en'), de: modLinesLib.voiceFor(x, 'de') };
  const L = lines && typeof lines === 'object' ? modLinesLib.effective(lines) : modLinesLib.effective(x.modLines), user = de && typeof de === 'object' ? de : modLinesLib.germanUser(x.modDe);
  const totals = { en: { all: 0, missing: 0, chars: 0 }, de: { all: 0, missing: 0, chars: 0 } }, seen = { en: new Set(), de: new Set() };
  const count = (lang, t) => { const k = t.toLowerCase(), have = newVoice.has(t, vs[lang], lang); if (!seen[lang].has(k)) { seen[lang].add(k); totals[lang].all++; if (!have) { totals[lang].missing++; totals[lang].chars += t.length; } } return have; };
  const sentence = (kind, tpl, lang) => { if (!tpl) return { tpl: '', err: '', pieces: [], missing: 0 }; const err = modLinesLib.check(kind, tpl), pieces = modLinesLib.split(tpl).filter(p => p.t).map(p => ({ t: p.t, have: count(lang, p.t) })); return { tpl, err, pieces, missing: pieces.filter(p => !p.have).length }; };
  const kinds = {};
  for (const [k, list] of Object.entries(L)) kinds[k] = list.map(tpl => ({ ...sentence(k, tpl, 'en'), de: sentence(k, modLinesLib.german(tpl, user), 'de'), deStandard: modLinesLib.DE[tpl] || '' }));
  for (const t of Object.values(modLinesLib.COUNT)) { count('en', t); count('de', modLinesLib.german(t, user) || t); }      // (the spoken countdown and "Let's go!" count as well)
  const count6 = [5, 4, 3, 2, 1, 'go'].map(n => modLinesLib.COUNT[n]).map(t => ({ en: t, de: modLinesLib.german(t, user) || '', standard: modLinesLib.DE[t] || '', haveEn: newVoice.has(t, vs.en, 'en'), haveDe: newVoice.has(modLinesLib.german(t, user) || t, vs.de, 'de') }));
  // the greetings and country introductions of the sound library: English there, the German text here
  const extra = voice.newVoiceGroups('en').filter(g => ['intro', 'cintro', 'botgreet'].includes(g.id)).flatMap(g => g.texts);
  return { count: count6, voice: vs.en, voiceDe: vs.de, kinds, totals, extra: [...new Set(extra)].map(t => ({ en: t, de: modLinesLib.german(t, user) || '', standard: modLinesLib.DE[t] || '', have: newVoice.has(t, vs.de, 'de') })) };
});
ipcMain.handle('mod:preview', (_e, tpl, voiceName, lang) => { const de = lang === 'de', parts = modLinesLib.split(String(tpl || '')).map(p => p.t ? { t: p.t, live: false } : p.name ? { t: 'Anna!', live: true } : p.capital ? { t: 'Berlin.', live: true } : { t: de ? 'Deutschland.' : 'Germany.', live: true }); return sayPartsOf(parts, voiceName, lang); });
ipcMain.handle('mod:say', (_e, text, voice) => inworld.say(text, voice));
ipcMain.handle('mod:status', () => inworld.status());
ipcMain.handle('mod:setKey', (_e, k) => inworld.setKey(k));
ipcMain.handle('mod:voices', () => inworld.checkVoices());
ipcMain.handle('voice:freeSpeak', (_e, text) => voice.freeSpeak(text));
ipcMain.handle('voice:freeReplay', () => voice.freeReplay());
ipcMain.handle('voice:testCountry', (_e, name) => voice.testCountry(String(name || 'Brazil')));
ipcMain.handle('voice:bot', (_e, name, bot) => voice.botName(String(name || ''), !!bot));
ipcMain.handle('voice:testInfo', () => voice.testInfo());
ipcMain.handle('voice:testClear', (_e, withVariants) => voice.testClear(!!withVariants));
ipcMain.on('voice:idle', (_e, on) => { try { voice.setIdle(!!on); } catch { /* optional */ } });
ipcMain.handle('voice:clearSaved', (_e, mode) => voice.clearSaved(mode));
ipcMain.handle('voice:serverStart', () => voice.serverStart());
ipcMain.handle('voice:serverState', () => voice.serverState());
ipcMain.handle('voice:autoStart', () => voice.autoStart());
ipcMain.handle('voice:serverStop', () => voice.serverStop());
ipcMain.handle('voice:pickDir', async () => { const r = await dialog.showOpenDialog(ctlWin, { title: 'Ordner des Sprachservers (VibeVoice) wählen', properties: ['openDirectory'] }); return r.canceled ? null : r.filePaths[0]; });
app.on('before-quit', () => { quitting = true; try { if (!process.env.WR_HIDDEN) voice.serverStopQuiet(); } catch { /* quitting */ } });      // (a server that was started from here ends with the program)
ipcMain.on('voice:note', (_e, t) => { try { voice.note(String(t || '')); } catch { /* optional */ } });
ipcMain.on('perf:log', (_e, line) => {      // one line every 10 seconds from the FPS display: written to messung/spiel_<date>.log together with the graphics card values
  try {
    const dir = path.join(userDir('messung')), f = path.join(dir, 'spiel_' + new Date().toISOString().slice(0, 10) + '.log');
    require('child_process').execFile('nvidia-smi', ['--query-gpu=memory.used,utilization.gpu,clocks.sm,temperature.gpu', '--format=csv,noheader,nounits'], { windowsHide: true, timeout: 5000 }, (err, out) => {
      const g = err ? '' : ' | Grafikkarte (MB, %, MHz, °C): ' + String(out).trim().replace(/\s*,\s*/g, ' / ');
      try { fs.appendFileSync(f, new Date().toLocaleTimeString('de-DE') + '  ' + String(line) + g + '\n'); } catch { /* optional */ }
    });
  } catch { /* optional */ }
});
ipcMain.handle('perf:gpu', () => { try { const g = app.getAppMetrics().find(p => p.type === 'GPU'); return g ? Math.round(g.memory.workingSetSize / 1024) : null; } catch { return null; } });
ipcMain.handle('voice:takesTest', (_e, kind, name, text, mode) => voice.takesTest(String(kind || 'name'), String(name || ''), String(text || ''), String(mode || 'quality')));
ipcMain.handle('voice:scanSaved', (_e, pct) => voice.scanSaved(pct));
ipcMain.handle('voice:intro', async (_e, op, a, b, c, d) => {
  try { return await voice.intro(String(op || ''), a, b, c, d); }
  catch (e) {      // an error in the speech library is written down (stimme\fehler.log) and shown, not swallowed
    try { fs.appendFileSync(path.join(userDir('stimme'), 'fehler.log'), new Date().toLocaleString('de-DE') + '  ' + op + ' ' + JSON.stringify([a, b, c]).slice(0, 200) + '\n' + String(e && e.stack || e) + '\n\n'); } catch { /* optional */ }
    noticeUser('Interner Fehler bei „' + op + '“: ' + (e && e.message || e) + ' (Einzelheiten in stimme\\fehler.log)'); return { ok: false, msg: 'Interner Fehler: ' + (e && e.message || e) };
  }
});
ipcMain.handle('voice:openBotFolder', async (_e, names) => { const r = await voice.intro('botExport', Array.isArray(names) ? names.map(String) : []); await shell.openPath(r.dir); return r; });
// ---------- Game history: one file per game (one JSON line per event) in the folder "spielverlauf". Only games with gifts that ran at least a minute are kept; files older than N days (setting, 7 by default) are removed ----------
const histId = s => /^[0-9T-]{10,30}$/.test(String(s)) ? String(s) : null;
const histDir = () => userDir('spielverlauf');
const histKeepDays = () => { const v = (readCfg().xopts || {}).histDays, n = Number(v); return v === undefined || v === null || v === '' || !Number.isFinite(n) ? 7 : Math.max(0, Math.min(365, Math.round(n))); };      // (0 = never delete)
function histAppend(id, evs) {
  id = histId(id); if (!id || !Array.isArray(evs) || !evs.length) return false;
  const f = path.join(histDir(), id + '.jsonl');
  try { fs.appendFileSync(f, evs.map(e => JSON.stringify(e)).join('\n') + '\n'); } catch (e) { noticeUser('Der Spielverlauf konnte nicht gespeichert werden: ' + (e && e.message || e)); return false; }
  return true;
}
function histRead(id) {
  id = histId(id); if (!id) return [];
  try { return fs.readFileSync(path.join(histDir(), id + '.jsonl'), 'utf8').split('\n').filter(Boolean).map(l => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean); } catch { return []; }
}
function histSummary(id) {
  const ev = histRead(id), s = { id, start: ev.length ? ev[0].t : 0, end: 0, open: true, chat: 0, gifts: 0, coins: 0, rounds: 0, src: {}, giftSrc: {} };
  for (const e of ev) {
    if (e.k === 'end') { s.end = e.t; s.open = false; } else if (e.k === 'roundStart') s.rounds++;
    else if (e.k === 'chat') { s.chat++; s.src[e.src] = (s.src[e.src] || 0) + 1; }
    else if (e.k === 'gift') { s.gifts += e.n || 1; s.coins += e.coins || 0; s.giftSrc[e.src] = (s.giftSrc[e.src] || 0) + (e.coins || 0); }
  }
  if (!s.end && ev.length) s.end = ev[ev.length - 1].t; return s;
}
const histQualifies = s => s.gifts > 0 && s.end - s.start >= 60000;
function histNames() { try { return fs.readdirSync(histDir()).filter(n => /\.jsonl$/.test(n)).sort().reverse(); } catch { return []; } }
function histCleanup() {      // too old files and the short games without gifts of the first version go away (a game that is still being written is left alone)
  const days = histKeepDays(), now = Date.now();
  for (const n of histNames()) {
    const f = path.join(histDir(), n); let st; try { st = fs.statSync(f); } catch { continue; }
    if (now - st.mtimeMs < 10 * 60000) continue;
    const old = days > 0 && now - st.mtimeMs > days * 86400000;
    if (old || !histQualifies(histSummary(n.replace(/\.jsonl$/, '')))) { try { fs.unlinkSync(f); } catch { /* optional */ } }
  }
}
app.whenReady().then(() => setTimeout(histCleanup, 4000)); setInterval(histCleanup, 3600000);
ipcMain.on('history:append', (_e, id, evs) => { histAppend(id, evs); });
ipcMain.on('history:appendSync', (e, id, evs) => { e.returnValue = histAppend(id, evs); });
ipcMain.handle('history:list', () => histNames().map(n => histSummary(n.replace(/\.jsonl$/, ''))).filter(histQualifies));
ipcMain.handle('history:get', (_e, id) => histRead(id));
ipcMain.handle('history:delete', (_e, ids) => { let n = 0; for (const id of (Array.isArray(ids) ? ids : [ids])) { const x = histId(id); if (!x) continue; try { fs.unlinkSync(path.join(histDir(), x + '.jsonl')); n++; } catch { /* optional */ } } return n; });
ipcMain.handle('history:openFolder', () => shell.openPath(histDir()));
const kontoFile = () => path.join(userDir('konto'), 'konto.json');
ipcMain.handle('konto:load', () => { const r = safe.readJson(kontoFile()); return r.data && typeof r.data === 'object' ? r.data : {}; });
ipcMain.on('konto:save', (_e, o) => { try { safe.writeJson(kontoFile(), o && typeof o === 'object' ? o : {}); } catch (e) { noticeUser('Die Punktekonten konnten nicht gespeichert werden: ' + (e && e.message || e)); } });
ipcMain.on('konto:saveSync', (e, o) => { let ok = false; try { safe.writeJson(kontoFile(), o && typeof o === 'object' ? o : {}); ok = true; } catch (err) { noticeUser('Die Punktekonten konnten nicht gespeichert werden: ' + (err && err.message || err)); } e.returnValue = ok; });      // on closing: the game waits for the result
ipcMain.on('voice:hello', (_e, n) => { try { voice.hello(String(n || '')); } catch { /* optional */ } });
ipcMain.handle('voice:playTake', (_e, i) => voice.playTake(+i || 0));
ipcMain.handle('voice:keepTake', (_e, i) => voice.keepTake(+i || 0));
ipcMain.handle('voice:names', () => voice.knownCount());
ipcMain.handle('voice:clearNames', () => voice.clearKnown());
ipcMain.handle('voice:check', () => voice.check());
ipcMain.handle('voice:pregen', () => voice.pregen((d, t) => send('voice-progress', { done: d, total: t })));

// ---------- Chat ----------
async function startChat(username) {
  stopChat(true);
  const { TikTokLiveConnection, WebcastEvent, ControlEvent } = (process.env.WR_DATADIR && process.env.WR_FAKETIKTOK) ? require(process.env.WR_FAKETIKTOK) : require('tiktok-live-connector');      // (WR_FAKETIKTOK: a stand-in connection for tests, only together with WR_DATADIR)
  username = String(username || '').replace(/^@/, '').trim().toLowerCase(); // TikTok handles are lowercase
  if (!username) throw new Error('Kein TikTok-Nutzername eingetragen.');
  // Every attempt has its own connection object. Messages and results of an old (cancelled or replaced) attempt are ignored and that connection is closed.
  const conn = new TikTokLiveConnection(username, {}); tiktok = conn;
  const on = (ev, fn) => conn.on(ev, (...a) => { if (conn === tiktok) fn(...a); });
  on(WebcastEvent.CHAT, d => {
    // tiktok-live-connector v2: the text is in `content` (older versions used `comment`)
    const u = d.user || {};
    try { const nm = u.nickname || u.displayId || u.uniqueId || ''; voice.noteName(nm); } catch { /* optional */ }
    send('chat', {
      id: 'c' + (++chatSeq),
      delayMs: (Number(d.common?.createTime) > 0) ? Math.max(0, Date.now() - Number(d.common.createTime)) : null,
      uid: String(u.id || u.idStr || u.displayId || u.uniqueId || u.nickname || '?'),
      user: u.nickname || u.displayId || u.uniqueId || '?',
      avatar: u.avatarThumb?.urlList?.[0] || null,
      text: String(d.content ?? d.comment ?? '')
    });
  });
  on(ControlEvent.DISCONNECTED, () => { chatLive = false; send('chat-status', 'Chat getrennt'); send('viewers', null); lastViewers = 0; });
  on(ControlEvent.ERROR, e => send('chat-status', 'Chat-Fehler: ' + (e?.info || e?.message || String(e))));
  on(WebcastEvent.ROOM_USER, d => {
    lastViewers = Number(d.total ?? d.viewerCount ?? 0);
    send('viewers', { count: lastViewers, visitors: Number(d.totalUser ?? 0) });
  });
  on(WebcastEvent.FOLLOW, d => { try { const u = d.user || {}; voice.followThanks(false); } catch { /* optional */ } });      // an actual follow triggers a selected thank-you sentence
  on(WebcastEvent.MEMBER, d => { try { const u = d.user || {}; voice.noteName(u.nickname || u.displayId || u.uniqueId || ''); toGame('ctl', { type: 'member', name: String(u.nickname || u.uniqueId || '').slice(0, 40) }); } catch { /* optional */ } });      // someone enters the live room: the name is known before the first message
  on(WebcastEvent.LIKE, d => { toGame('ctl', { type: 'likes', add: Math.max(1, Number(d.likeCount) || 1), total: Number(d.totalLikeCount) || 0 }); });      // taps on the screen
  const roseStreaks = new Map();      // viewer + gift -> how many roses of the row were counted already
  on(WebcastEvent.GIFT, d => {
    // gifts that can be sent in a row ("combo") report every step: count them once, when the row has ended
    const gift = d.gift || {}, combo = gift.combo || gift.type === 1;
    if (/rose/i.test(String(gift.name || ''))) {      // the MON bar: every single rose is one point, also while a row of roses is still running
      const u0 = d.user || {}, uid0 = String(u0.id || u0.idStr || u0.displayId || u0.uniqueId || u0.nickname || '?'), key = uid0 + '|' + (d.giftId || ''), cnt = Math.max(1, Number(d.repeatCount) || 1), prev = roseStreaks.get(key) || 0;
      const delta = cnt >= prev ? cnt - prev : cnt; roseStreaks.set(key, cnt); if (Number(d.repeatEnd) || !combo) roseStreaks.delete(key);
      if (delta > 0) toGame('ctl', { type: 'monGift', n: delta, user: u0.nickname || u0.displayId || '?', uid: uid0, avatar: u0.avatarThumb?.urlList?.[0] || null });
    }
    if (combo && !Number(d.repeatEnd)) return;
    const u = d.user || {};
    recordGift({ t: Date.now(), uid: String(u.id || u.idStr || u.displayId || u.uniqueId || u.nickname || '?'), user: u.nickname || u.displayId || '?', avatar: u.avatarThumb?.urlList?.[0] || null,
      gift: gift.name || ('Gift ' + d.giftId), giftId: String(d.giftId || ''), count: Math.max(1, Number(d.repeatCount) || 1), diamonds: Number(gift.diamondCount) || 0 });
  });
  let state;
  const cancelled = () => { const c = new Error('Verbindungsversuch abgebrochen.'); c.cancelled = true; return c; };
  try { state = await conn.connect(); }
  catch (e) { if (conn === tiktok) { tiktok = null; try { conn.disconnect(); } catch { /* closing */ } throw e; } throw cancelled(); }
  if (conn !== tiktok) { try { conn.disconnect(); } catch { /* closing */ } throw cancelled(); }      // (cancelled while connecting: the late success is ignored)
  const initial = Number(state?.roomInfo?.user_count);
  if (initial > 0) { lastViewers = initial; send('viewers', { count: initial, visitors: 0 }); }
  chatLive = true; if (cur) cur.live = true; toGame('ctl', { type: 'live', on: true });
  send('chat-status', 'Chat verbunden mit @' + username);
}
function stopChat(silent) {
  toGame('ctl', { type: 'live', on: false });
  chatLive = false;
  if (tiktok) { try { tiktok.disconnect(); } catch {} tiktok = null; }
  if (silent) return;
  send('chat-status', 'Chat getrennt');
  send('viewers', null);
}
ipcMain.handle('chat:start', async (_e, u) => {
  try { await startChat(u); return { ok: true }; }
  catch (e) {
    if (e && e.cancelled) return { ok: false, cancelled: true, error: 'Verbindungsversuch abgebrochen.' };      // (an old attempt must not touch the state of a newer one)
    let msg = String(e?.message || e);
    if (/Room ID/i.test(msg)) msg = 'Kein Live-Raum für diesen Namen gefunden. Prüfe die Schreibweise und ob du live bist.';
    else if (/online/i.test(msg)) msg = 'Dieses Konto ist gerade nicht live.';
    return { ok: false, error: msg };
  }
});
ipcMain.handle('test:chatState', () => process.env.WR_DATADIR ? { chatLive, hasConn: !!tiktok } : null);
ipcMain.handle('chat:stop', () => stopChat());

// ---------- Profile pictures ----------
// The game window cannot load TikTok images into WebGL/canvas directly (no CORS), so the main
// process downloads them and hands over the bytes. Only TikTok's image hosts are allowed.
const avatarCache = new Map();
const AVATAR_HOSTS = /(^|\.)(tiktokcdn\.com|tiktokcdn-eu\.com|tiktokcdn-us\.com|tiktokv\.com|ttwstatic\.com|byteimg\.com)$/i;
ipcMain.handle('avatar:get', async (_e, url) => {
  try {
    const u = new URL(String(url));
    if (u.protocol !== 'https:' || !AVATAR_HOSTS.test(u.hostname)) return null;
    if (avatarCache.has(url)) return avatarCache.get(url);
    const res = await net.fetch(url, { signal: AbortSignal.timeout(6000) });
    if (!res.ok) return null;
    const type = res.headers.get('content-type') || 'image/webp';
    const buf = Buffer.from(await res.arrayBuffer());
    if (!/^image\//.test(type) || buf.length > 400 * 1024) return null;
    const out = { type, data: buf };
    avatarCache.set(url, out);
    if (avatarCache.size > 500) avatarCache.delete(avatarCache.keys().next().value);
    return out;
  } catch { return null; }
});
