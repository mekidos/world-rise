const { contextBridge, ipcRenderer } = require('electron');

const on = (ch, cb) => ipcRenderer.on(ch, (_e, d) => cb(d));

contextBridge.exposeInMainWorld('api', {
  loadConfig: () => ipcRenderer.invoke('config:load'),
  saveConfig: c => ipcRenderer.invoke('config:save', c),
  startChat: u => ipcRenderer.invoke('chat:start', u),
  stopChat: () => ipcRenderer.invoke('chat:stop'),
  musicAdd: () => ipcRenderer.invoke('music:add'),
  musicList: () => ipcRenderer.invoke('music:list'),
  musicRemove: i => ipcRenderer.invoke('music:remove', i),
  musicPlay: (i, loop) => ipcRenderer.invoke('music:play', i, loop),
  statsRoundStart: () => ipcRenderer.send('stats:roundStart'),
  statsRoundEnd: d => ipcRenderer.send('stats:roundEnd', d),
  statsDays: () => ipcRenderer.invoke('stats:days'),
  statsDay: d => ipcRenderer.invoke('stats:day', d),
  statsOpenFolder: () => ipcRenderer.invoke('stats:openFolder'),
  extraGet: n => ipcRenderer.invoke('extras:get', n),
  openFolder: n => ipcRenderer.invoke('folder:open', n),
  statsOverview: () => ipcRenderer.invoke('stats:overview'),
  windowStdSize: () => ipcRenderer.invoke('window:stdSize'),
  statsFolder: () => ipcRenderer.invoke('stats:folder'),
  statsDeleteDay: d => ipcRenderer.invoke('stats:deleteDay', d),
  testGift: g => ipcRenderer.send('stats:testGift', g),
  onGift: cb => on('gift', cb),
  musicState: () => ipcRenderer.invoke('music:state'),
  soundPick: n => ipcRenderer.invoke('sound:pick', n),
  soundClear: n => ipcRenderer.invoke('sound:clear', n),
  soundLoad: () => ipcRenderer.invoke('sound:load'),
  setVolumes: v => ipcRenderer.send('vol', v),
  getAvatar: url => ipcRenderer.invoke('avatar:get', url),
  ctl: m => ipcRenderer.send('ctl', m),
  onCtl: cb => on('ctl', cb),
  onChat: cb => on('chat', cb),
  onViewers: cb => on('viewers', cb),
  onChatStatus: cb => on('chat-status', cb)
});
