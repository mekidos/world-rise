// World Rise for phone and tablet: replaces the Electron "preload" (window.api).
// index.html creates one HUB (the "switchboard"); the game page and the settings page run in two frames and talk to each other through it.
(function () {
  'use strict';
  const isTop = window.parent === window;
  const role = isTop ? 'hub' : (/control\.html/.test(location.pathname) ? 'control' : 'game');

  // PC-only functions (speech server, history files, picture bands, Inworld voice ...): they exist, so the pages run, but do nothing.
  // Not listed on purpose: functions whose absence the pages check themselves (cloudList, overlayGet, mawGet, wheelTemplates (nine big pictures, seconds of work), coversList, customInfoGet, historyAppend, onOverlayAct ...).
  function pcOnly() {
    const give = v => () => Promise.resolve(typeof v === 'function' ? v() : v), none = () => {}, o = {};
    const off = { ok: false, msg: 'Nur in der PC-Fassung', error: 'Nur in der PC-Fassung', voices: [] };
    for (const n of ['onVoiceLog', 'onVoiceServerState', 'onVoiceStatus', 'onVoiceTake', 'onVoiceProgress', 'onVoiceFreeProgress', 'onVoiceIntro', 'onVoiceLib', 'onDataNotice', 'voiceNote', 'voiceIdle', 'voiceHello', 'fpsLog', 'overlayAct', 'overlayPopup', 'overlayStates', 'testLive', 'historyOpenFolder']) o[n] = none;
    for (const n of ['voiceNames', 'voiceClearNames', 'voiceClearSaved']) o[n] = give(0);
    for (const n of ['voiceCheck', 'voiceServerStart', 'voiceServerStop', 'voicePlayTake', 'voiceFreeSpeak', 'voiceFreeReplay', 'modSay', 'modVoices', 'nvRedo', 'nvState', 'testChatState', 'voiceTakesTest', 'voiceKeepTake', 'voiceTestCountry']) o[n] = give(off);
    o.voiceServerState = give({ state: 'off' }); o.voiceTestInfo = give({ files: 0, bytes: 0, variants: 0, chosen: 0 }); o.voicePregen = give({ error: true });
    o.voiceScanSaved = give({ checked: 0, deleted: 0 }); o.voiceSay = give(false); o.voiceBot = give(false); o.voiceAutoStart = give(false); o.voicePickDir = give(null); o.voiceOpenBotFolder = give(false);
    o.voiceIntro = give(() => []); o.picSoundList = give(() => ({})); o.historyList = give(() => []); o.historyGet = give(() => []); o.historyDelete = give(0);
    for (const n of ['sceneBandGet', 'sceneBandPick', 'sceneBandClear', 'exportTabs', 'musicSetOff', 'musicAddData', 'soundSetData', 'picSoundAdd', 'picSoundAddData', 'picSoundDelay', 'picSoundRemove', 'gpuMem', 'winArrange', 'statsClearTest']) o[n] = give(null);
    o.modStatus = give({ hasKey: false, status: 'nokey', used: 0, limit: 0, left: 0, calls: 0 }); o.modSetKey = give(false);
    return o;
  }

  // ---------------------------------------------------------------- the hub (only in the top page)
  function makeHub() {
    const subs = { game: [], control: [], gift: [] }, spies = [];
    let cfg = {}; try { cfg = JSON.parse(localStorage.getItem('wr_cfg') || '{}'); } catch (e) { cfg = {}; }
    const saveCfg = () => { try { localStorage.setItem('wr_cfg', JSON.stringify(cfg)); } catch (e) { /* full */ } };
    // first start: the mascot is shown although there is no Inworld voice on the device
    if (!cfg.moderatorMascot) cfg.moderatorMascot = { on: true, size: 100, thresh: 0.1, x: 99, y: 78, oldVoice: true };      /* above the rows of buttons */
    // the phone version is only for playing alone with the bots: the AI moderator (saved pieces) and the bots are always on
    const force = () => { const x = cfg.xopts = cfg.xopts || {}; Object.assign(x, { modOn: true, igOn: false, modSaved: true, modVoice: 'Theodore', botsOn: true, botScope: 'always' }); if (x.modVol == null) x.modVol = 80; };
    force(); saveCfg();
    let lastReady = null;
    const later = fn => setTimeout(fn, 0);
    const voice = window.mobileVoice({ cfg: () => cfg, saveCfg, toGame: m => toGame(m) });
    // ---- files (music, own sounds) in IndexedDB
    const dbp = new Promise(res => { const r = indexedDB.open('wr_files', 1); r.onupgradeneeded = () => r.result.createObjectStore('f'); r.onsuccess = () => res(r.result); r.onerror = () => res(null); });
    const dbDo = async (mode, fn) => { const db = await dbp; if (!db) return null; return new Promise(res => { const tx = db.transaction('f', mode), st = tx.objectStore('f'), rq = fn(st); tx.oncomplete = () => res(rq ? rq.result : null); tx.onerror = () => res(null); }); };
    const putFile = (k, blob) => dbDo('readwrite', s => s.put(blob, k));
    const getFile = k => dbDo('readonly', s => s.get(k));
    const delFile = k => dbDo('readwrite', s => s.delete(k));
    const blobUrl = b => new Promise(res => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => res(null); r.readAsDataURL(b); });
    const urlOf = async path => { try { const r = await fetch(path); if (!r.ok) return null; const b = await r.blob(); return /\.svg$/i.test(path) ? 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(await b.text()) : await blobUrl(b); } catch (e) { return null; } };
    let man_ = null; const manifest = async () => { if (man_) return man_; try { man_ = await (await fetch('extras-user/manifest.json')).json(); } catch (e) { man_ = { builtin: {}, custom: [] }; } return man_; };
    const toGame = m => { for (const cb of subs.game.slice()) later(() => { try { cb(m); } catch (e) { console.error(e); } }); };
    const toControl = m => { for (const cb of subs.control.slice()) later(() => { try { cb(m); } catch (e) { console.error(e); } }); };
    const pick = (doc, accept, multiple) => new Promise(res => {
      const i = doc.createElement('input'); i.type = 'file'; i.accept = accept; i.multiple = !!multiple; i.style.display = 'none'; doc.body.appendChild(i);
      i.onchange = () => { res([...i.files]); i.remove(); }; i.oncancel = () => { res([]); i.remove(); };
      i.click();
    });
    const musicInfo = () => ({ files: (cfg.musicFiles || []).map(f => f.name), current: cfg.musicIndex || 0, mode: cfg.musicMode || 'list' });
    const soundNames = () => Object.fromEntries(Object.entries(cfg.sounds || {}));
    const sendSound = async name => { const f = (cfg.sounds || {})[name]; let data = null; if (f) { const b = await getFile('s:' + name); if (b) data = new Uint8Array(await b.arrayBuffer()); } toGame({ type: 'sound', name, data }); };
    const GIFT = g => ({ t: Date.now(), uid: 'test', user: (g && g.user) || 'Test', gift: (g && g.gift) || 'Rose', giftId: '0', count: (g && g.count) || 1, diamonds: (g && g.diamonds) || 1, test: true });

    const hub = {
      spies, toGame, toControl, cfg: () => cfg,
      onSpy: fn => spies.push(fn),
      quality: () => { if (cfg.quality) return cfg.quality; const small = Math.min(screen.width, screen.height) < 700; return small ? 0.6 : 0.8; },      // phones start smaller than tablets
      // saving mode for weak phones: 'auto' = on when the device has 4 GB of memory or less
      weakMode: () => cfg.weakMode === 'on' || cfg.weakMode === 'off' ? cfg.weakMode : 'auto',
      weak: () => hub.weakMode() === 'on' || (hub.weakMode() === 'auto' && (navigator.deviceMemory || 8) <= 4),
      gameUrl: () => 'game.html?q=' + hub.quality() + (hub.weak() ? '&weak=1' : ''),
      reloadGame: () => { const f = document.getElementById('gameF'); if (f) f.src = hub.gameUrl() + '&t=' + Date.now(); },
      apiFor(r, doc) {      // (hub = this object)
        const no = () => Promise.resolve(null);
        const own = {
          loadConfig: async () => { force(); return JSON.parse(JSON.stringify(cfg)); },
          saveConfig: async c => { Object.assign(cfg, c); force(); saveCfg(); return cfg; },
          startChat: async () => false, stopChat: async () => false,
          getQuality: async () => hub.quality(), getWeak: async () => ({ mode: hub.weakMode(), on: hub.weak() }), reloadGame: () => hub.reloadGame(),
          musicList: async () => musicInfo(),
          musicAdd: async () => {
            const files = await pick(doc, 'audio/*', true); cfg.musicFiles = cfg.musicFiles || [];
            for (const f of files) { const key = 'm:' + Date.now() + ':' + Math.random().toString(36).slice(2, 7); await putFile(key, f); cfg.musicFiles.push({ name: f.name, key }); }
            saveCfg(); return musicInfo();
          },
          musicRemove: async i => { const l = cfg.musicFiles || []; if (l[i]) { await delFile(l[i].key); l.splice(i, 1); saveCfg(); } return musicInfo(); },
          musicPlay: async (i, loop) => {
            const l = cfg.musicFiles || []; if (!l.length) return false; i = ((i % l.length) + l.length) % l.length;
            const b = await getFile(l[i].key); if (!b) return false;
            toGame({ type: 'music', name: l[i].name, data: new Uint8Array(await b.arrayBuffer()), loop: !!loop }); cfg.musicIndex = i; saveCfg(); return i;
          },
          musicState: async () => ({ musicVol: cfg.musicVol ?? 0.05, sfxVol: cfg.sfxVol ?? 0.05 }),
          setVolumes: v => { cfg.musicVol = v.music; cfg.sfxVol = v.sfx; saveCfg(); toGame({ type: 'vol', music: v.music, sfx: v.sfx }); },
          soundPick: async name => {
            const [f] = await pick(doc, 'audio/*', false);
            if (f) { await putFile('s:' + name, f); cfg.sounds = { ...(cfg.sounds || {}), [name]: f.name }; saveCfg(); await sendSound(name); }
            return soundNames();
          },
          soundClear: async name => { const s = { ...(cfg.sounds || {}) }; delete s[name]; cfg.sounds = s; saveCfg(); await delFile('s:' + name); await sendSound(name); return soundNames(); },
          soundLoad: async () => { for (const k of Object.keys(cfg.sounds || {})) await sendSound(k); return soundNames(); },
          getAvatar: no,
          kontoLoad: async () => { try { return JSON.parse(localStorage.getItem('wr_konto') || '{}'); } catch (e) { return {}; } },
          kontoSave: o => { try { localStorage.setItem('wr_konto', JSON.stringify(o)); } catch (e) { /* full */ } },
          kontoSaveSync: o => { try { localStorage.setItem('wr_konto', JSON.stringify(o)); } catch (e) { /* full */ } return true; },
          // pictures: what was replaced on the device first, then what came along from the PC, then the built-in one
          extraGet: async name => {
            name = String(name).replace(/[^a-z_]/g, '');
            const own = await getFile('x:' + name); if (own) return blobUrl(own);
            const man = await manifest(); if (man.builtin[name]) { const u = await urlOf('extras-user/' + man.builtin[name]); if (u) return u; }
            return urlOf('assets/extras-default/' + name + '.svg');
          },
          extraCustom: async () => {
            const out = [], man = await manifest(), mine = cfg.customPics || [];
            for (const f of man.custom) if (!(cfg.customGone || []).includes(f)) { const u = await urlOf('extras-user/eigene/' + f); if (u) out.push({ file: f, url: u }); }
            for (const f of mine) { const b = await getFile('c:' + f); if (b) out.push({ file: f, url: await blobUrl(b) }); }
            return out;
          },
          extraReplace: async name => { const [f] = await pick(doc, 'image/*', false); if (!f) return false; await putFile('x:' + name, f); return true; },
          extraRestore: async name => { await delFile('x:' + name); return true; },
          extraAdd: async () => { const fl = await pick(doc, 'image/*', true); cfg.customPics = cfg.customPics || []; for (const f of fl) { await putFile('c:' + f.name, f); if (!cfg.customPics.includes(f.name)) cfg.customPics.push(f.name); } saveCfg(); return fl.length; },
          extraDel: async file => { cfg.customPics = (cfg.customPics || []).filter(x => x !== file); await delFile('c:' + file); const man = await manifest(); if (man.custom.includes(file)) cfg.customGone = [...(cfg.customGone || []), file]; saveCfg(); return true; },
          extraReplaceData: async () => false, extraAddData: async () => false,
          monstersList: async () => [], monstersAdd: async () => 0,
          showFile: async () => true, openFolder: async () => true, perfSave: async () => '', warmCountries: async () => [], perfOpen: async () => '',
          windowInfo: async () => null, gameWinInfo: async () => null, gameWinSet: async () => null, windowStdSize: async () => false,
          statsRoundStart() {}, statsRoundEnd() {},
          statsDays: async () => [], statsDay: no, statsOverview: no, statsFolder: async () => '', statsOpenFolder: async () => '', statsDeleteDay: async () => false,
          testGift: g => { const x = GIFT(g); for (const cb of subs.gift.slice()) later(() => cb(x)); spies.forEach(fn => fn('gift', r, x)); },
          onGift: cb => subs.gift.push(cb),
          onChat: () => {}, onViewers: () => {}, onChatStatus: () => {},
          ctl: m => {
            spies.forEach(fn => { try { fn('ctl', r, m); } catch (e) { /* the shell only watches */ } });
            if (r === 'game') {
              if (m && m.type === 'ready') { lastReady = m; later(() => toGame({ type: 'vol', music: cfg.musicVol ?? 0.05, sfx: cfg.sfxVol ?? 0.05 })); }
              toControl(m);
            } else toGame(m);
          },
          onCtl: cb => { subs[r].push(cb); if (r === 'control' && lastReady) later(() => cb(lastReady)); }
        };
        return { ...pcOnly(), ...own, ...voice.api };
      }
    };
    return hub;
  }

  if (isTop) { window.HUB = makeHub(); return; }
  const hub = window.parent.HUB;
  window.MOBILE = { hide: ['livestats', 'chat', 'giftmon', 'konto', 'chatlog', 'audioout', 'overlay', 'voice', 'voice_server', 'voice_hoertest', 'voice_bots', 'voice_aufraeumen', 'voicerec', 'modlines', 'botvoices', 'countryvoices', 'history', 'history2', 'custominfo', 'freeVoiceTest'] };      // blocks that exist only in the PC version
  document.documentElement.classList.add('mobile');
  window.api = hub.apiFor(role, document);
})();
