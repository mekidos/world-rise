const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let cfg = {};
// Nothing can be operated before the settings are there: a single click would save the standard values over the user's own ones.
// If loading fails it is tried again and again; the user is told, and nothing is overwritten meanwhile.
const cfgReady = (async () => {
  const note = document.createElement('div'); note.id = 'ladeHinweis'; note.setAttribute('role', 'status'); note.textContent = 'Einstellungen werden geladen …';
  note.style.cssText = 'position:fixed;left:50%;top:40%;transform:translate(-50%,-50%);z-index:9999;width:min(520px,86vw);padding:18px 22px;border-radius:12px;background:#1d1d29;border:1px solid #ffb56b;color:#fff;font:600 16px Segoe UI,sans-serif;text-align:center;display:none';
  document.body.inert = true; document.documentElement.appendChild(note); const show = setTimeout(() => { note.style.display = 'block'; }, 800);
  for (;;) {
    try { cfg = (await api.loadConfig()) || {}; break; }
    catch (e) { console.warn('loadConfig', e); note.textContent = 'Die Einstellungen konnten nicht geladen werden. Es wird alle zwei Sekunden neu versucht. Solange ist dieses Fenster gesperrt, damit deine gespeicherten Einstellungen nicht überschrieben werden.'; note.style.display = 'block'; await new Promise(r => setTimeout(r, 2000)); }
  }
  clearTimeout(show); note.remove(); setTimeout(() => { document.body.inert = false; }, 0); return cfg;      // (released only after all fields have been filled)
})();

// ================= areas and movable blocks =================
// Every part of the settings is a "block". The blocks are sorted into areas (the list on the left, see einstellungen-liste.js); an area shows its blocks as
// rows that open with a click. With the button "Anordnen" blocks can be moved, renamed, resized and put into another area: an area is a row of columns, a
// column is a stack of blocks; a block dropped at the left or right edge of another block opens a new column there. In the code an area is still called "tab".
const EIN = window.EINST;
const mkTab = a => ({ id: a.id, name: a.name, cols: [{ b: [...a.blocks], w: null }], top: [], back: {}, blocks: [...a.blocks, ...(a.alt ? a.alt.blocks : [])], ...(a.alt ? { fold: { name: a.alt.name, open: false, cols: [{ b: [...a.alt.blocks], w: null }] } } : {}) });
const DEFAULT_TABS = EIN.bereiche.map(mkTab);
const START = 'b1';      // the first area: it also holds the start page and always exists
const openBlk = {};      // blocks that are open: { blockId: true }
const HIDE = new Set((window.MOBILE && window.MOBILE.hide) || []);      // blocks that do not exist in the phone / tablet version
const blockEls = new Map([...document.querySelectorAll('#store .blk')].map(e => [e.dataset.blk, e]));
let arrOn = false;      // "Anordnen" is switched on
for (const [id, el] of blockEls) {      // the head of a block: a click opens or closes it; the tools for moving are only there with "Anordnen"
  const meta = EIN.block[id]; if (meta) el.dataset.title = meta.name;
  const h = document.createElement('div'); h.className = 'bh'; h.draggable = false; el.classList.add('collapsed');
  h.innerHTML = '<span class="grip" title="Zum Verschieben hier ziehen">⠿</span><div class="tx"><h2></h2><div class="was"></div></div><select class="wohin" title="Diesen Block in einen anderen Bereich legen"></select><button type="button" class="bt nm" title="Block umbenennen">✎</button><input type="range" class="fz" min="60" max="160" step="1" value="100" title="Schriftgröße in diesem Block, stufenlos (Doppelklick: 100 %)"><button type="button" class="bt up" title="Ganz nach oben">⤒</button><button type="button" class="bt s1" title="Einen Platz nach oben">↑</button><button type="button" class="bt s2" title="Einen Platz nach unten">↓</button><button type="button" class="bt dn" title="Ganz nach unten">⤓</button><button type="button" class="bt wd" title="Volle Breite: der Block geht an seiner Stelle über die ganze Breite. Noch einmal klicken: zurück in die Spalte">↔</button><button type="button" class="fold" aria-expanded="false" title="Block auf- oder zuklappen">▾</button>';
  h.querySelector('h2').textContent = el.dataset.title; h.querySelector('.was').textContent = meta ? meta.was : ''; el.prepend(h);
  h.querySelector('.fold').onclick = ev => { ev.stopPropagation(); setOpen(id, el.classList.contains('collapsed')); };
  h.addEventListener('click', ev => { if (arrOn || ev.target.closest('button, input, select')) return; setOpen(id, el.classList.contains('collapsed')); });
  { const fz = h.querySelector('.fz'), wo = h.querySelector('.wohin');
    for (const x of h.querySelectorAll('button, input, select')) { x.draggable = false; x.addEventListener('mousedown', e => e.stopPropagation()); }
    // the slider is used: the header can not be dragged meanwhile (no block moves by accident), until the button is released
    const lock = () => { h.draggable = false; const free = () => { h.draggable = arrOn; window.removeEventListener('pointerup', free, true); window.removeEventListener('mouseup', free, true); window.removeEventListener('pointercancel', free, true); window.removeEventListener('blur', free); }; window.addEventListener('pointerup', free, true); window.addEventListener('mouseup', free, true); window.addEventListener('pointercancel', free, true); window.addEventListener('blur', free); };
    fz.addEventListener('pointerdown', e => { lock(); try { fz.setPointerCapture(e.pointerId); } catch (err) { /* optional */ } }); fz.addEventListener('mousedown', lock); fz.addEventListener('touchstart', lock, { passive: true }); fz.addEventListener('dragstart', e => { e.preventDefault(); e.stopPropagation(); });
    fz.addEventListener('input', () => { blockZoom[id] = +fz.value; if (+fz.value === 100) delete blockZoom[id]; applyZoom(id); saveZoomSoon(); });
    fz.addEventListener('dblclick', () => { fz.value = 100; delete blockZoom[id]; applyZoom(id); saveZoomSoon(); });
    const go = (cls, fn) => { h.querySelector('.bt.' + cls).onclick = ev => { ev.stopPropagation(); fn(id); }; };
    go('up', moveTop); go('dn', moveBottom); go('s1', x => stepBlock(x, -1)); go('s2', x => stepBlock(x, 1)); go('wd', toggleWide); go('nm', renameBlock);
    wo.onchange = () => { const [tabId, grp] = wo.value.split('|'); if (tabId) { const t = tabs.find(q => q.id === tabId); placeBlock(id, tabId, grp && t && t.fold ? { type: 'bandcol', col: t.fold.cols[t.fold.cols.length - 1] } : { type: 'append' }); toast('„' + el.dataset.title + '“ liegt jetzt in „' + (grp && t.fold ? t.fold.name : t.name) + '“'); } }; }
  h.addEventListener('dragstart', e => { if (!h.draggable || e.target !== h) { e.preventDefault(); return; } e.dataTransfer.setData('text/plain', 'blk:' + id); e.dataTransfer.effectAllowed = 'move'; setTimeout(() => el.classList.add('dragging'), 0); document.body.classList.add('dragBlk'); });
  h.addEventListener('dragend', () => { el.classList.remove('dragging'); document.body.classList.remove('dragBlk'); clearDrop(); setTimeout(() => el.classList.remove('dragging'), 80); });
}
function renameBlock(id) {
  const el = blockEls.get(id), h = el.querySelector('.bh'), title = h.querySelector('h2'); if (!title) return;
  const input = document.createElement('input'); input.className = 'block-rename'; input.type = 'text'; input.maxLength = 80; input.value = title.textContent; input.addEventListener('mousedown', e => e.stopPropagation()); title.replaceWith(input);
  let done = false;
  const finish = save => { if (done) return; done = true; const std = EIN.block[id] ? EIN.block[id].name : el.dataset.title, v = save ? (input.value.trim() || std) : el.dataset.title; title.textContent = v; input.replaceWith(title); if (save) { el.dataset.title = v; const all = { ...(cfg.blockTitles || {}) }; if (v === std) delete all[id]; else all[id] = v; cfg.blockTitles = all; api.saveConfig({ blockTitles: all }); exportTabs(false); } };
  input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); finish(true); } else if (e.key === 'Escape') { e.preventDefault(); finish(false); } }); input.addEventListener('blur', () => finish(true)); input.focus(); input.select();
}
const soloOpen = () => { const c = $('einBlk'); return !c || c.checked; };
/** opens or closes a block; normally the other open blocks of the area close (switch in "Programm", "Fenster"). The head of the block stays where it is on the screen */
function setOpen(id, on) {
  const el = blockEls.get(id); if (!el) return; const seen = el.offsetParent, y = seen ? el.getBoundingClientRect().top : 0;
  const put = (b, o) => { const e = blockEls.get(b); e.classList.toggle('collapsed', !o); e.querySelector('.fold').setAttribute('aria-expanded', String(o)); if (o) openBlk[b] = true; else delete openBlk[b]; };
  put(id, on);
  if (on && soloOpen()) { const t = tabOf(id); if (t) for (const b of blocksOf(t)) if (b !== id && openBlk[b]) put(b, false); }
  if (seen) { panes.scrollTop += el.getBoundingClientRect().top - y; if (on) { const r = el.getBoundingClientRect(), p = panes.getBoundingClientRect(); if (r.top < p.top || r.top > p.bottom - 120) el.scrollIntoView({ block: 'start' }); } }
  api.saveConfig({ openBlk: { ...openBlk } }); exportTabs(false);
}
/** goes to a block from anywhere: its area, its group and the block itself open */
function openBlock(id, scroll = true) {
  const t = tabOf(id), el = blockEls.get(id); if (!t || !el) return null;
  if (t.fold && t.fold.cols.some(c => c.b.includes(id))) { const d = panes.querySelector('.pane[data-tab="' + t.id + '"] details.altgrp'); if (d) d.open = true; }
  if (activeTab !== t.id) showTab(t.id);
  if (el.classList.contains('collapsed')) setOpen(id, true);
  if (scroll) setTimeout(() => el.scrollIntoView({ block: 'start' }), 30);
  return el;
}
cfgReady.then(() => setTimeout(() => {      // the old standard sentences end with "!": the point sounds better, so they are replaced (own texts stay)
  const fix = (sel, from, to) => { const e = document.querySelector(sel); if (e && e.value === from) { e.value = to; e.dispatchEvent(new Event('change', { bubbles: true })); } };
  fix('[data-xo="voiceGreetA"]', 'Hi there, {name}!', 'Hi there, {name}.'); fix('[data-xo="voiceGreetB"]', 'Great to see you, thank you for being here!', 'Great to see you, thank you for being here.');
  fix('[data-xo="voiceCountryTpl"]', 'And the country is {country}!\nNow we are looking at {country}!\nHere comes {country}, what a place!\nNext stop is {country}!', 'And the country is {country}.\nNow we are looking at {country}.\nHere comes {country}, what a place.\nNext stop is {country}.');
}, 600));
cfgReady.then(cf => { for (const [id, v] of Object.entries(cf.blockTitles || {})) { const el=blockEls.get(id); if(el && typeof v === 'string' && v.trim()){ el.dataset.title=v.trim().slice(0,80); el.querySelector('.bh h2').textContent=el.dataset.title; } } });
cfgReady.then(cf => { for (const [id, v] of Object.entries(cf.openBlk || {})) if (v && blockEls.get(id)) { openBlk[id] = true; blockEls.get(id).classList.remove('collapsed'); blockEls.get(id).querySelector('.fold').setAttribute('aria-expanded', 'true'); } });
const blockZoom = {};      // font size of single blocks in per cent (missing = 100)
let zoomT = null;
function applyZoom(id) { const el = blockEls.get(id), bb = el && el.querySelector(':scope > .bb'), z = blockZoom[id] || 100; if (bb) bb.style.zoom = z === 100 ? '' : String(z / 100); const fz = el && el.querySelector('.bh .fz'); if (fz) { fz.value = z; fz.title = 'Schriftgröße in diesem Block: ' + z + ' % (Doppelklick: 100 %)'; } }
function saveZoomSoon() { clearTimeout(zoomT); zoomT = setTimeout(() => { api.saveConfig({ blockZoom: { ...blockZoom } }); exportTabs(false); }, 400); }
cfgReady.then(cf => { for (const [id, v] of Object.entries(cf.blockZoom || {})) if (blockEls.has(id) && +v >= 60 && +v <= 160) blockZoom[id] = +v; for (const id of blockEls.keys()) applyZoom(id); });
let tabs = [], activeTab = '', dragTab = null, heights = {}, widths = {};      // size of single blocks in pixels (missing = standard)
const tabbar = $('tabbar'), panes = $('panes');
const winGo = async (w, h) => {
  const r = await api.windowStdSize(w, h), m = $('winMsg');
  if (r) { $('winW').value = r.wanted.w; $('winH').value = r.wanted.h; m.style.display = ''; m.textContent = r.clamped ? 'Der Bildschirm lässt nur ' + r.w + ' × ' + r.h + ' Pixel zu (gewünscht: ' + r.wanted.w + ' × ' + r.wanted.h + '), das Fenster wurde darauf begrenzt.' : 'Übernommen und als Standard gespeichert: ' + r.w + ' × ' + r.h + ' Pixel.'; }
};
$('winApply').onclick = () => winGo(Math.round(+$('winW').value) || 900, Math.round(+$('winH').value) || 672);
document.querySelectorAll('[data-sw]').forEach(b => { b.onclick = async () => { if (b.dataset.sw === 'max') { const i = await api.windowInfo(); if (i) winGo(Math.min(4000, i.areaW), Math.min(3000, i.areaH)); } else { const [w, h] = b.dataset.sw.split('x').map(Number); winGo(w, h); } }; });
$('winArrange').onclick = () => api.winArrange(false);
{ const ab = $('winAutoBig'); let on = true; const paint = () => { ab.classList.toggle('on', on); ab.title = 'Beim Programmstart beide Fenster automatisch nebeneinander so groß wie möglich: ' + (on ? 'AN (grün), Klick schaltet aus' : 'AUS (rot), Klick schaltet an'); };
  paint(); cfgReady.then(cf => { on = cf.autoBig !== false; paint(); }); ab.onclick = () => { on = !on; paint(); api.saveConfig({ autoBig: on }); toast(on ? 'Automatisch groß beim Start: AN' : 'Automatisch groß beim Start: AUS'); }; }
function toast(t, err) { const e = $('doneToast'); if (!e) return; e.textContent = t; e.classList.toggle('err', !!err); e.style.display = 'block'; clearTimeout(toast.t); toast.t = setTimeout(() => { e.style.display = 'none'; }, Math.min(25000, 6000 + (err ? String(t).length * 70 : 0))); }
const wrongKind = (f, want) => toast('„' + f.name + '“ wurde nicht übernommen. Hier geht nur ' + want + '.', true);      // (a dropped file of the wrong kind)
{ let buf = [], bt = 0; try { api.onDataNotice(t => { buf.push(String(t)); clearTimeout(bt); bt = setTimeout(() => { toast(buf.join(String.fromCharCode(10, 10)), true); buf = []; }, 1200); }); } catch (e) { /* optional */ } }      // (several notices that come together are shown together)
/** a button that works for a while: it shows a spinner meanwhile and is blocked; afterwards a message says what was done */
function busyRun(btn, fn) { return async () => { if (btn.classList.contains('busy')) return; const old = btn.innerHTML; btn.classList.add('busy'); try { const r = await fn(); if (r) toast('Fertig: ' + r); } catch (e) { toast('Fehler: ' + (e && e.message || e), true); } finally { btn.classList.remove('busy'); btn.innerHTML = old; } }; }
$('winArrangeBig').onclick = () => api.winArrange(true);
cfgReady.then(c => { if (c.winStd) { $('winW').value = c.winStd.w; $('winH').value = c.winStd.h; } else { $('winW').value = 900; $('winH').value = 672; } });
setInterval(async () => { const i = await api.windowInfo(), e = $('winSize'); if (i && e) e.textContent = 'Fenster ' + i.w + ' × ' + i.h + ' Pixel (nutzbarer Bildschirm ' + i.areaW + ' × ' + i.areaH + ', Skalierung ' + Math.round(i.scale * 100) + ' %)'; }, 700);
const clone = o => JSON.parse(JSON.stringify(o));
/** an area has bands on top (each a row of its own with one or more columns, the first one can be a block over the full width), below them the normal columns, and perhaps a group that folds up as a whole (fold: "Alte Stimme") */
const allCols = t => [...(t.top || []).flatMap(r => r.cols), ...t.cols, ...(t.fold ? t.fold.cols : [])];
const blocksOf = t => allCols(t).flatMap(c => c.b);
function locate(t, id) {
  for (const r of t.top || []) for (let ci = 0; ci < r.cols.length; ci++) if (r.cols[ci].b.includes(id)) return { list: r.cols, ci, c: r.cols[ci], band: r };
  for (let ci = 0; ci < t.cols.length; ci++) if (t.cols[ci].b.includes(id)) return { list: t.cols, ci, c: t.cols[ci], band: null };
  if (t.fold) for (let ci = 0; ci < t.fold.cols.length; ci++) if (t.fold.cols[ci].b.includes(id)) return { list: t.fold.cols, ci, c: t.fold.cols[ci], band: null, fold: t.fold };
  return null;
}
const tabOf = id => tabs.find(t => blocksOf(t).includes(id));
const colOf = id => { for (const t of tabs) for (const c of allCols(t)) if (c.b.includes(id)) return c; return null; };
/** a flat list of blocks becomes columns: up to two columns, the chat log gets a column of its own */
function colsFromFlat(ids) {
  const rest = ids.filter(x => x !== 'chatlog'), n = rest.length >= 3 ? 2 : 1, cols = [];
  for (let i = 0; i < n; i++) cols.push({ b: [], w: null });
  rest.forEach((id, i) => cols[i % n].b.push(id));
  if (ids.includes('chatlog')) cols.push({ b: ['chatlog'], w: null });
  return cols.filter(c => c.b.length);
}
function normalize(saved) {
  const t = Array.isArray(saved && saved.tabs) && saved.tabs.length ? clone(saved.tabs) : clone(DEFAULT_TABS);
  const seen = new Set(), ids = c => (c.b || []).filter(b => blockEls.has(b) && !HIDE.has(b) && !seen.has(b) && seen.add(b)), w = c => Number.isFinite(c.w) ? c.w : null;
  for (const x of t) {
    if (!Array.isArray(x.cols)) x.cols = colsFromFlat(x.blocks || []);
    delete x.blocks; if (x.id === '__gear') x.name = 'Programm';      // (the first tab of the arrangements before build 155)
    x.top = (Array.isArray(x.top) ? x.top : []).map(r => ({ cols: (r.cols || []).map(c => ({ b: ids(c), w: w(c), full: !!c.full })).filter(c => c.b.length) })).filter(r => r.cols.length);
    x.back = x.back && typeof x.back === 'object' ? x.back : {};
    x.cols = x.cols.map(c => ({ b: ids(c), w: w(c) })).filter(c => c.b.length);
    if (x.fold && Array.isArray(x.fold.cols)) x.fold = { name: String(x.fold.name || 'Alte Stimme'), open: !!x.fold.open, cols: x.fold.cols.map(c => ({ b: ids(c), w: w(c) })).filter(c => c.b.length) }; else delete x.fold;
    if (x.fold && !x.fold.cols.length) delete x.fold;
  }
  if (!t.find(x => x.id === START)) t.unshift({ id: START, name: EIN.bereiche[0].name, cols: [], top: [], back: {} });
  for (const d of DEFAULT_TABS) for (const b of d.blocks) if (!seen.has(b) && !HIDE.has(b)) {      // new blocks go to the area where they belong by default, or to the one with their neighbours
    const x = t.find(q => q.id === d.id) || t.find(q => q.id !== START && blocksOf(q).some(o => d.blocks.includes(o))) || t[0], old = !!(d.fold && x.fold && d.fold.cols[0].b.includes(b)), cols = old ? x.fold.cols : x.cols;
    if (!cols.length) cols.push({ b: [], w: null }); cols[cols.length - 1].b.push(b); seen.add(b);
  }
  return HIDE.size ? t.filter(x => x.id === START || allCols(x).length) : t;      // phone version: areas whose blocks do not exist there disappear
}
/** the arrangement of all tabs and blocks as plain text (so it can be read and discussed without screenshots) */
function tabsText() {
  const L = ['ANORDNUNG DER BEREICHE UND BLÖCKE  ' + new Date().toLocaleString('de-DE'), ''];
  const line = b => { const el = blockEls.get(b), ti = el ? (el.dataset.title || (el.querySelector('h2') || {}).textContent || b) : b; return '- ' + (EIN.block[b] ? EIN.block[b].nr + '  ' : '') + ti + '   [' + b + ']' + (openBlk[b] ? '  (offen)' : '') + (heights[b] ? '  Höhe ' + heights[b] : '') + (widths[b] ? '  Breite ' + widths[b] : '') + (blockZoom[b] ? '  Schrift ' + blockZoom[b] + ' %' : ''); };
  for (const t of tabs) {
    L.push('BEREICH „' + t.name + '“' + (t.id === activeTab ? '   (gerade offen)' : ''));
    (t.top || []).forEach((r, ri) => { L.push('  Streifen oben ' + (ri + 1) + ' (über der ganzen Breite):'); r.cols.forEach((col, i) => { L.push('    Spalte ' + (i + 1) + (col.full ? ' (volle Breite)' : '') + ':'); for (const b of col.b || []) L.push('      ' + line(b)); }); });
    t.cols.forEach((col, i) => { L.push('  Spalte ' + (i + 1) + ':'); for (const b of col.b || []) L.push('    ' + line(b)); });
    if (t.fold) { L.push('  Gruppe „' + t.fold.name + '“' + (t.fold.open ? ' (offen)' : ' (zugeklappt)') + ':'); for (const col of t.fold.cols) for (const b of col.b) L.push('    ' + line(b)); }
    L.push('');
  }
  return L.join(String.fromCharCode(10));
}
let tabsExportT = null;
function exportTabs(manual) { clearTimeout(tabsExportT); tabsExportT = setTimeout(async () => { try { const p = await api.exportTabs(tabsText()); if (manual && $('tabsExportMsg')) $('tabsExportMsg').textContent = p ? 'Gespeichert: ' + p : 'Konnte nicht gespeichert werden'; } catch (e) { /* optional */ } }, manual ? 0 : 1500); }
function saveTabs() { api.saveConfig({ tabsLayout: { tabs, active: activeTab, heights, widths } }); exportTabs(false); }
function applySize(id) {
  const el = blockEls.get(id), h = heights[id];
  el.style.height = h ? h + 'px' : ''; el.classList.toggle('hsized', !!h);
}
// every block has its own width (missing = the standard width of its column); the column is as wide as its widest block. A single column takes the whole width (up to 960 pixels)
function colStyle(c, colEl) {
  const solo = !!colEl.__solo, base = c.w || (solo ? 960 : 440), isW = id => c.full || solo || blockEls.get(id).classList.contains('wide'), full = c.b.some(id => isW(id) && !widths[id]);
  let max = base;
  for (const id of c.b) { const w = widths[id], el = blockEls.get(id); if (w) max = Math.max(max, w); el.style.width = w ? w + 'px' : (isW(id) ? '100%' : base + 'px'); el.style.maxWidth = '100%'; }
  colEl.style.flex = (full ? '1 1 ' : '0 1 ') + max + 'px'; colEl.style.maxWidth = solo ? max + 'px' : '';
}
// resize handles: right edge = width of the column, bottom edge = height of the block, corner = both; double click = standard
for (const [id, el] of blockEls) {
  for (const mode of ['r', 'b', 'c']) {
    const h = document.createElement('div'); h.className = 'rz ' + mode; h.title = mode === 'r' ? 'Breite ändern (Doppelklick: Standard)' : mode === 'b' ? 'Höhe ändern (Doppelklick: Standard)' : 'Breite und Höhe ändern (Doppelklick: Standard)'; el.appendChild(h);
    h.addEventListener('dblclick', () => { const c = colOf(id); if (mode !== 'b' && c) { delete widths[id]; colStyle(c, el.parentElement); } if (mode !== 'r') { delete heights[id]; applySize(id); } saveTabs(); });
    h.addEventListener('pointerdown', e => {
      e.preventDefault(); e.stopPropagation(); h.setPointerCapture(e.pointerId);
      const c = colOf(id), colEl = el.parentElement, rw = el.getBoundingClientRect().width, rh = el.getBoundingClientRect().height, x0 = e.clientX, y0 = e.clientY;
      const move = e2 => {
        if (mode !== 'b' && c) { widths[id] = Math.round(Math.max(240, Math.min(panes.clientWidth - 8, rw + e2.clientX - x0))); colStyle(c, colEl); }
        if (mode !== 'r') { heights[id] = Math.round(Math.max(90, rh + e2.clientY - y0)); applySize(id); }
      };
      const up = () => { h.removeEventListener('pointermove', move); h.removeEventListener('pointerup', up); saveTabs(); };
      h.addEventListener('pointermove', move); h.addEventListener('pointerup', up);
    });
  }
}
for (const el of blockEls.values()) { el.addEventListener('dragover', blockOver); el.addEventListener('drop', blockDrop); el.addEventListener('dragleave', e => { if (!el.contains(e.relatedTarget)) el.classList.remove('dropl', 'dropr', 'dropt', 'dropb'); }); }      // once, not on every redraw

const startSeite = document.createElement('div'); startSeite.id = 'startSeite';      // filled by einstellungen-ui.js, stands on top of the first area
const tabIcon = t => EIN.icon((EIN.bereiche.find(a => a.id === t.id) || {}).icon || (t.id === '__gear' ? 'zahnrad' : 'ordner'));
const tabNr = t => (EIN.bereiche.find(a => a.id === t.id) || {}).nr || '';
function moveTab(t, d) { const i = tabs.indexOf(t), j = i + d; if (i < 0 || j < 0 || j >= tabs.length) return; tabs.splice(i, 1); tabs.splice(j, 0, t); draw(); saveTabs(); }
function renameTab(t) {
  const b = tabbar.querySelector('.tb[data-tab="' + t.id + '"]'), nm = b && b.querySelector('.nm'); if (!nm) return;
  const inp = document.createElement('input'); inp.type = 'text'; inp.maxLength = 40; inp.value = t.name; nm.replaceWith(inp); inp.focus(); inp.select(); let done = false;
  const end = ok => { if (done) return; done = true; if (ok && inp.value.trim()) t.name = inp.value.trim(); draw(); saveTabs(); };
  inp.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') end(true); else if (e.key === 'Escape') end(false); }; inp.onblur = () => end(true); inp.onclick = e => e.stopPropagation();
}
function draw() {
  tabbar.textContent = ''; panes.textContent = '';
  if (!tabs.find(t => t.id === activeTab)) activeTab = tabs[0].id;
  for (const t of tabs) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'tb' + (t.id === activeTab ? ' on' : ''); b.draggable = arrOn; b.dataset.tab = t.id; b.style.setProperty('--f', EIN.farben[t.id] || '#9a9ab5');
    b.innerHTML = tabIcon(t) + '<span class="nm"></span><span class="zi">' + tabNr(t) + '</span>'; b.querySelector('.nm').textContent = t.name;
    if (!blocksOf(t).length && tabs.length > 1 && t.id !== START) { const x = document.createElement('span'); x.className = 'x'; x.textContent = '✕'; x.title = 'Leeren Bereich löschen'; x.onclick = e => { e.stopPropagation(); tabs = tabs.filter(q => q !== t); draw(); saveTabs(); }; b.appendChild(x); }
    b.onclick = () => { if (activeTab !== t.id) { showTab(t.id); panes.scrollTop = 0; } };
    b.title = arrOn ? 'Doppelklick zum Umbenennen, ziehen zum Verschieben' : t.name;
    b.ondblclick = () => { if (arrOn) renameTab(t); };
    b.addEventListener('dragstart', e => { if (!arrOn) { e.preventDefault(); return; } dragTab = t; e.dataTransfer.setData('text/plain', 'tab:' + t.id); e.dataTransfer.effectAllowed = 'move'; document.body.classList.add('dragTab'); });
    b.addEventListener('dragend', () => { dragTab = null; document.body.classList.remove('dragTab'); clearDrop(); });
    b.addEventListener('dragover', e => {
      if (!dragTab && !document.body.classList.contains('dragBlk')) return; e.preventDefault();
      if (dragTab) { if (dragTab === t) return; const r = b.getBoundingClientRect(), before = e.clientY < r.top + r.height / 2; clearDrop(); b.classList.add(before ? 'insL' : 'insR'); }
      else b.classList.add('over');
    });
    b.addEventListener('dragleave', () => b.classList.remove('over', 'insL', 'insR'));
    b.addEventListener('drop', e => {
      e.preventDefault(); const before = b.classList.contains('insL'); clearDrop();
      const v = e.dataTransfer.getData('text/plain');
      if (v.startsWith('blk:')) placeBlock(v.slice(4), t.id, { type: 'append' });
      else if (v.startsWith('tab:') && dragTab && dragTab !== t) { const src = dragTab; tabs.splice(tabs.indexOf(src), 1); tabs.splice(tabs.indexOf(t) + (before ? 0 : 1), 0, src); draw(); saveTabs(); }
    });
    tabbar.appendChild(b);
    const pane = document.createElement('div'); pane.className = 'pane' + (t.id === activeTab ? ' on' : ''); pane.dataset.tab = t.id;
    const kopf = document.createElement('div'); kopf.className = 'kopfB'; kopf.innerHTML = '<h2></h2><button type="button" class="bt" title="Bereich umbenennen">✎</button><button type="button" class="bt" title="Bereich nach oben">↑</button><button type="button" class="bt" title="Bereich nach unten">↓</button><span></span>';
    kopf.querySelector('h2').textContent = t.name; { const k = kopf.querySelectorAll('.bt'); k[0].onclick = () => renameTab(t); k[1].onclick = () => moveTab(t, -1); k[2].onclick = () => moveTab(t, 1); }
    kopf.lastChild.textContent = blocksOf(t).length ? (t.id === START ? '' : 'Klick auf eine Zeile öffnet sie') : 'Dieser Bereich ist leer. Mit „Anordnen“ kannst du Blöcke hierher legen.'; pane.appendChild(kopf);
    if (t.id === START) pane.appendChild(startSeite);
    const mkCol = (c, ci, list, band, grp) => { const colEl = document.createElement('div'); colEl.className = 'col'; colEl.dataset.ci = ci; colEl.__band = band || grp; colEl.__col = c; colEl.__solo = list.length === 1; for (const id of c.b) colEl.appendChild(blockEls.get(id)); colStyle(c, colEl); return colEl; };
    for (const r of t.top || []) {      // bands on top: a row of its own; free room beside the blocks is a place to drop other blocks
      const row = document.createElement('div'); row.className = 'band'; row.__band = r;
      r.cols.forEach((c, ci) => row.appendChild(mkCol(c, ci, r.cols, r)));
      const free = document.createElement('div'); free.className = 'bandfree'; free.textContent = 'Hier daneben ablegen';
      free.addEventListener('dragover', e => { if (!document.body.classList.contains('dragBlk')) return; e.preventDefault(); e.stopPropagation(); clearDrop(); free.classList.add('dropcol'); });
      free.addEventListener('dragleave', () => free.classList.remove('dropcol'));
      free.addEventListener('drop', e => { const v = e.dataTransfer.getData('text/plain'); if (!v.startsWith('blk:')) return; e.preventDefault(); e.stopPropagation(); clearDrop(); placeBlock(v.slice(4), t.id, { type: 'bandend', band: r }); });
      row.appendChild(free); pane.appendChild(row);
    }
    const mainRow = document.createElement('div'); mainRow.className = 'band main';
    t.cols.forEach((c, ci) => mainRow.appendChild(mkCol(c, ci, t.cols))); pane.appendChild(mainRow);
    if (t.fold) {      // the group that folds up as a whole
      const d = document.createElement('details'); d.className = 'altgrp'; d.id = 'altStimme'; d.open = !!t.fold.open;
      const s = document.createElement('summary'); s.innerHTML = EIN.icon('server') + '<span class="nm"></span><span class="pf">▾</span>'; s.querySelector('.nm').textContent = t.fold.name; d.appendChild(s);
      const row = document.createElement('div'); row.className = 'band'; t.fold.cols.forEach((c, ci) => row.appendChild(mkCol(c, ci, t.fold.cols, null, t.fold))); d.appendChild(row);
      d.addEventListener('toggle', () => { if (t.fold && t.fold.open !== d.open) { t.fold.open = d.open; saveTabs(); } }); pane.appendChild(d);
    }
    // free space: a block dropped into a column goes to its bottom, anywhere else it opens a new column at the end
    pane.addEventListener('dragover', e => {
      if (!document.body.classList.contains('dragBlk') && !document.body.classList.contains('dragTab')) return;
      e.preventDefault(); clearDrop(); const col = e.target.closest('.col'); (col || pane).classList.add(col ? 'dropcol' : 'dropend');
    });
    pane.addEventListener('dragleave', e => { if (!pane.contains(e.relatedTarget)) clearDrop(); });
    pane.addEventListener('drop', e => {
      if (e.defaultPrevented) return;
      const v = e.dataTransfer.getData('text/plain'), col = e.target.closest('.col'), how = col ? (col.__band ? { type: 'bandcol', band: col.__band, col: col.__col } : { type: 'colend', ci: +col.dataset.ci }) : { type: 'end' };
      e.preventDefault(); clearDrop();
      if (v.startsWith('blk:')) placeBlock(v.slice(4), t.id, how); else if (v.startsWith('tab:')) mergeTab(v.slice(4), t.id, how);
    });
    panes.appendChild(pane);
  }
  if (arrOn) {
    const plus = document.createElement('button'); plus.type = 'button'; plus.className = 'tb plus'; plus.textContent = '+ Neuer Bereich'; plus.title = 'Klicken: leeren Bereich anlegen. Einen Block hierher ziehen: neuer Bereich mit diesem Block';
    plus.onclick = () => { const n = newTab(); activeTab = n.id; draw(); saveTabs(); renameTab(n); };
    plus.addEventListener('dragover', e => { e.preventDefault(); clearDrop(); plus.classList.add(dragTab ? 'insL' : 'over'); }); plus.addEventListener('dragleave', () => plus.classList.remove('over', 'insL'));
    plus.addEventListener('drop', e => { e.preventDefault(); clearDrop(); const v = e.dataTransfer.getData('text/plain'); if (dragTab) { const src = dragTab; tabs.splice(tabs.indexOf(src), 1); tabs.push(src); draw(); saveTabs(); } else if (v.startsWith('blk:')) { const n = newTab(); placeBlock(v.slice(4), n.id, { type: 'append' }); } });
    tabbar.appendChild(plus);
  }
  for (const [id, el] of blockEls) {
    const t = tabOf(id), loc = t && locate(t, id); if (!loc) continue;
    const wd = el.querySelector('.bh .bt.wd'); wd.classList.toggle('on', !!loc.band); wd.style.display = loc.fold ? 'none' : '';
    const wo = el.querySelector('.bh .wohin'); wo.textContent = ''; wo.add(new Option('Verschieben nach …', '')); for (const q of tabs) { if (q !== t || loc.fold) wo.add(new Option(q.name, q.id)); if (q.fold && !loc.fold) wo.add(new Option('  ' + q.fold.name, q.id + '|g')); }
    applyZoom(id);
  }
  if (window.__einDraw) window.__einDraw();
}
/** the mode in which blocks and areas are arranged: without it none of the tools is visible, so nothing moves by accident */
function setArr(on) {
  arrOn = !!on; document.body.classList.toggle('arr', arrOn); $('hdrArr').classList.toggle('on', arrOn); $('hdrArr').lastChild.textContent = arrOn ? 'Fertig' : 'Anordnen';
  for (const el of blockEls.values()) el.querySelector('.bh').draggable = arrOn; draw();
}
$('hdrArr').onclick = () => setArr(!arrOn); $('arrFertig').onclick = () => setArr(false);
const useTabs = (sv, active) => { tabs = normalize(sv); heights = sv && sv.heights && typeof sv.heights === 'object' ? clone(sv.heights) : {}; widths = sv && sv.widths && typeof sv.widths === 'object' ? clone(sv.widths) : {}; for (const id of blockEls.keys()) applySize(id); activeTab = tabs.find(t => t.id === active) ? active : tabs[0].id; draw(); };
const layoutNow = () => clone({ tabs, active: activeTab, heights, widths });
$('gearReset').onclick = () => { if (!confirm('Alle Bereiche, Blöcke und Größen in die Standard-Ordnung zurücksetzen? Deine jetzige Anordnung wird vorher gesichert, „Vorherige Anordnung“ holt sie zurück.')) return; api.saveConfig({ tabsLayoutBackup: layoutNow() }); useTabs(null, activeTab); saveTabs(); toast('Die Standard-Ordnung ist wieder da.'); };
$('gearRestore').onclick = async () => {
  const c = await api.loadConfig(), bk = c && c.tabsLayoutBackup;
  if (!bk) { alert('Es ist keine frühere Anordnung gespeichert.'); return; }
  if (!confirm('Die vorherige Anordnung wiederherstellen? Deine jetzige wird dabei gesichert: derselbe Knopf holt sie zurück.')) return;
  api.saveConfig({ tabsLayoutBackup: layoutNow() }); useTabs(bk, activeTab); saveTabs(); toast('Die vorherige Anordnung ist wieder da.');
};
// while a block or a tab is dragged near the upper or lower edge of the page, the page scrolls along (so a block can be dropped anywhere in a long tab)
let autoV = 0;
document.addEventListener('dragover', e => {
  if (!document.body.classList.contains('dragBlk') && !document.body.classList.contains('dragTab')) { autoV = 0; return; }
  const r = panes.getBoundingClientRect(), edge = 90; let v = 0;
  if (e.clientY < r.top + edge) v = -(1 - Math.max(0, e.clientY - r.top) / edge) * 30; else if (e.clientY > r.bottom - edge) v = (1 - Math.max(0, r.bottom - e.clientY) / edge) * 30;
  autoV = v;
}, true);
document.addEventListener('dragend', () => { autoV = 0; }, true); document.addEventListener('drop', () => { autoV = 0; }, true);
setInterval(() => { if (autoV) panes.scrollTop += autoV; }, 16);
function newTab() { let n = 1; while (tabs.find(t => t.id === 'n' + n)) n++; const t = { id: 'n' + n, name: 'Eigener Bereich ' + n, cols: [], top: [], back: {} }; tabs.push(t); return t; }
const DROP_CLS = ['dropl', 'dropr', 'dropt', 'dropb', 'dropcol', 'dropend', 'over', 'insL', 'insR'];
function clearDrop() { document.querySelectorAll('.' + DROP_CLS.join(',.')).forEach(e => e.classList.remove(...DROP_CLS)); }
// on which edge of a block the pointer is: l, r, t or b (the nearest edge, distances scaled to the shape of the block)
function dropSide(e, el) {
  const r = el.getBoundingClientRect(), k = r.height / Math.max(1, r.width);
  const d = { l: (e.clientX - r.left) * k, r: (r.right - e.clientX) * k, t: e.clientY - r.top, b: r.bottom - e.clientY };
  return Object.keys(d).reduce((m, x) => (d[x] < d[m] ? x : m), 't');
}
function dropEmptyCols(t) { t.cols = t.cols.filter(c => c.b.length); for (const r of t.top || []) r.cols = r.cols.filter(c => c.b.length); t.top = (t.top || []).filter(r => r.cols.length); if (t.fold) { t.fold.cols = t.fold.cols.filter(c => c.b.length); if (!t.fold.cols.length) delete t.fold; } }
/** how: {type:'near', ref, side} next to the block ref | {type:'colend', ci} bottom of a column | {type:'end'} new column at the end | {type:'append'} bottom of the last column */
function insertInto(t, ids, how) {
  const col = ids.slice();
  if (how.type === 'near') {
    const loc = locate(t, how.ref), c = loc.c;
    if (how.side === 't' || how.side === 'b') c.b.splice(c.b.indexOf(how.ref) + (how.side === 'b' ? 1 : 0), 0, ...col);
    else loc.list.splice(loc.ci + (how.side === 'r' ? 1 : 0), 0, { b: col, w: null });
  } else if (how.type === 'bandend' && how.band) how.band.cols.push({ b: col, w: null });
  else if (how.type === 'bandcol' && how.col) how.col.b.push(...col);
  else if (how.type === 'colend' && t.cols[how.ci]) t.cols[how.ci].b.push(...col);
  else if (how.type === 'append' && t.cols.length) t.cols[t.cols.length - 1].b.push(...col);
  else t.cols.push({ b: col, w: null });
}
/** full width at the place of the block: what stands above it stays above (in columns), the block fills a row of its own, everything below follows in the columns again; once more: back into the column */
function toggleWide(id) {
  const t = tabOf(id); if (!t) return; const loc = locate(t, id); if (!loc || loc.fold) return; t.back = t.back || {};
  if (loc.band) {
    const bk = t.back[id]; loc.c.b = loc.c.b.filter(x => x !== id); dropEmptyCols(t);
    if (!t.cols.length) t.cols.push({ b: [], w: null });
    const col = t.cols[Math.min(bk ? bk.ci : 0, t.cols.length - 1)]; col.b.splice(Math.min(bk ? bk.pos : 0, col.b.length), 0, id); delete t.back[id];
  } else {
    const el = blockEls.get(id), top = el && el.isConnected && el.offsetParent ? el.getBoundingClientRect().top : null, above = new Set();
    if (top != null) for (const c of t.cols) for (const x of c.b) { if (x === id) continue; const e2 = blockEls.get(x); if (e2 && e2.isConnected && e2.offsetParent && e2.getBoundingClientRect().bottom <= top + 8) above.add(x); }
    const pos = loc.c.b.filter(x => !above.has(x)).indexOf(id);
    t.back[id] = { ci: loc.ci, pos: Math.max(0, pos) };
    t.top = t.top || [];
    if (above.size) { const up = t.cols.map(c => ({ b: c.b.filter(x => above.has(x)), w: c.w })).filter(c => c.b.length); for (const c of t.cols) c.b = c.b.filter(x => !above.has(x)); t.top.push({ cols: up }); }
    loc.c.b = loc.c.b.filter(x => x !== id); dropEmptyCols(t);
    t.top.push({ cols: [{ b: [id], w: null, full: true }] }); delete widths[id];
  }
  draw(); saveTabs(); setTimeout(() => { const e = blockEls.get(id); if (e && e.scrollIntoView) e.scrollIntoView({ block: 'nearest' }); }, 60);
}
/** one place up or down in its column */
function stepBlock(id, d) {
  const t = tabOf(id), loc = t && locate(t, id); if (!loc) return; const l = loc.c.b, i = l.indexOf(id), j = i + d; if (j < 0 || j >= l.length) return;
  l.splice(i, 1); l.splice(j, 0, id); draw(); saveTabs(); blockEls.get(id).scrollIntoView({ block: 'nearest' });
}
/** all the way to the bottom: the end of its column (a block from a band goes to the end of the last column) */
function moveBottom(id) {
  const t = tabOf(id); if (!t) return; const loc = locate(t, id); if (!loc) return;
  if (loc.fold) { stepBlock(id, loc.c.b.length - 1 - loc.c.b.indexOf(id)); return; }
  loc.c.b = loc.c.b.filter(x => x !== id); if (t.back) delete t.back[id]; const wasBand = !!loc.band; dropEmptyCols(t);
  if (!t.cols.length) t.cols.push({ b: [], w: null });
  const col = wasBand ? t.cols[t.cols.length - 1] : (t.cols.includes(loc.c) ? loc.c : t.cols[Math.min(loc.ci, t.cols.length - 1)]); col.b.push(id);
  draw(); saveTabs(); setTimeout(() => { const e = blockEls.get(id); if (e && e.scrollIntoView) e.scrollIntoView({ block: 'end', behavior: 'smooth' }); }, 80);
}
/** all the way to the top: beside a wide block when there is room, else as a band of its own above everything */
function moveTop(id) {
  const t = tabOf(id); if (!t) return; const loc = locate(t, id); if (!loc) return;
  if (loc.fold || (!loc.band && !(t.top || []).length && t.cols.length === 1)) { stepBlock(id, -loc.c.b.indexOf(id)); return; }
  let target = null; const pane = panes.querySelector('.pane.on');
  if (pane) for (const row of pane.querySelectorAll('.band:not(.main)')) { const f = row.querySelector('.bandfree'); if (f && row.__band && f.getBoundingClientRect().width > 250) { target = row.__band; break; } }
  if (target && target === loc.band) { panes.scrollTop = 0; return; }
  loc.c.b = loc.c.b.filter(x => x !== id); const keep = target && (t.top || []).includes(target); dropEmptyCols(t);
  if (keep && (t.top || []).includes(target)) target.cols.push({ b: [id], w: null }); else { t.top = t.top || []; t.top.unshift({ cols: [{ b: [id], w: null }] }); }
  draw(); saveTabs(); panes.scrollTop = 0;
}
function placeBlock(id, tabId, how) {
  if (how.type === 'near' && how.ref === id) return;
  const t = tabs.find(q => q.id === tabId); if (!t) return; const y = panes.scrollTop, keep = how.type === 'bandcol' ? how.col : null, grp = t.fold;
  for (const q of tabs) { for (const c of allCols(q)) c.b = c.b.filter(b => b !== id); if (keep && !keep.b.length) keep.b.push(id); dropEmptyCols(q); }
  if (keep && keep.b.includes(id)) { if (grp && grp.cols.includes(keep)) t.fold = grp; } else insertInto(t, [id], how);      // (the last block of a column was dropped into its own column)
  draw(); panes.scrollTop = y; saveTabs();
}
// a whole tab is dropped into another tab: its blocks move there, the tab disappears. Next to a block (left/right) its columns are kept, above/below the blocks join that column.
function mergeTab(srcId, dstId, how) {
  const src = tabs.find(q => q.id === srcId), dst = tabs.find(q => q.id === dstId);
  if (!src || !dst || src === dst) return;
  if (src.id === START) { toast('Der Bereich „' + src.name + '“ bleibt bestehen: in ihm steht die Startseite. Seine Blöcke kannst du einzeln verschieben.', true); return; }
  if (how.type === 'near' && (how.side === 'l' || how.side === 'r')) {
    const loc = locate(dst, how.ref); loc.list.splice(loc.ci + (how.side === 'r' ? 1 : 0), 0, ...clone(allCols(src)));
  } else if (how.type === 'near' || how.type === 'colend') insertInto(dst, blocksOf(src), how);
  else dst.cols.push(...clone(allCols(src)));
  tabs = tabs.filter(q => q !== src); activeTab = dst.id; draw(); saveTabs();
}
function blockOver(e) {
  if (!document.body.classList.contains('dragBlk') && !document.body.classList.contains('dragTab')) return;
  e.preventDefault(); e.stopPropagation(); const el = e.currentTarget, side = dropSide(e, el);
  clearDrop(); el.classList.add('drop' + side);
}
function blockDrop(e) {
  const v = e.dataTransfer.getData('text/plain'); if (!v.startsWith('blk:') && !v.startsWith('tab:')) return;
  e.preventDefault(); e.stopPropagation(); const el = e.currentTarget, side = dropSide(e, el), ref = el.dataset.blk, t = tabOf(ref); clearDrop();
  if (v.startsWith('tab:')) mergeTab(v.slice(4), t.id, { type: 'near', ref, side });
  else placeBlock(v.slice(4), t.id, { type: 'near', ref, side });
}
tabs = normalize(null); activeTab = START; draw();
cfgReady.then(c => {
  const sv = c.tabsLayout;
  if (!c.layoutThemed3) {      // once (build 155): nine areas instead of the tabs. The arrangement the user had is kept: "Vorherige Anordnung" brings it back, tabsLayoutVor155 is never overwritten
    const p = { layoutThemed1: true, layoutThemed2: true, layoutThemed3: true }; if (sv) { p.tabsLayoutBackup = sv; p.tabsLayoutVor155 = sv; if (c.tabsLayoutBackup) p.tabsLayoutBackupAlt = c.tabsLayoutBackup; }
    api.saveConfig(p); setTimeout(saveTabs, 300); return;
  }
  if (sv) useTabs(sv, START);      // (the window always opens with the start page)
});

// ================= chat log =================
let tid = 0, cRecv = 0, cCmd = 0, cGifts = 0;
const entries = new Map();
function addEntry(id, user, text, source, delayMs) {
  const el = document.createElement('div'); el.className = 'msg';
  const t = new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  el.innerHTML = '<span class="time"></span><span class="who"></span><span class="txt"></span><span class="chip idle">an Spiel gesendet...</span>';
  el.children[0].textContent = t;
  el.children[1].textContent = user;
  el.children[2].textContent = text || '(leerer Text)';
  if (delayMs != null) { const d = document.createElement('span'); d.className = 'tag'; d.textContent = 'TikTok-Verzögerung ' + (delayMs / 1000).toFixed(1) + ' s'; el.children[2].appendChild(d); }
  if (source !== 'chat') { const g = document.createElement('span'); g.className = 'tag'; g.textContent = 'Test'; el.children[1].appendChild(g); }
  const log = $('chatLog');
  const stick = log.scrollTop + log.clientHeight >= log.scrollHeight - 8;
  log.appendChild(el);
  while (log.children.length > 300) log.removeChild(log.firstChild);
  if (stick) log.scrollTop = log.scrollHeight;
  if (id) entries.set(id, el.children[3]);
  else if (!String(text).startsWith('\u{1F381}')) dropEntry(el, 8000);
  if (entries.size > 400) entries.delete(entries.keys().next().value);
  return el;
}
// a message leaves the list once the game has dealt with it; only gifts stay until the next round
function dropEntry(el, ms) { setTimeout(() => { el.classList.add('gone'); setTimeout(() => el.remove(), 520); }, ms); }
function setResult(id, status) {
  if (testIds && testIds.has(id)) testIds.set(id, status);
  const chip = entries.get(id);
  const ok = status.startsWith('accepted:');
  const other = { cooldown: ['zu schnell (5-Sekunden-Sperre)', 'warn'], once: ['dieses Land schon 10-mal genannt (keine Punkte mehr)', 'warn'], roundover: ['Runde ist vorbei', 'idle'], paused: ['Spiel ist eingefroren', 'warn'] }[status] || (status.startsWith('next:') ? ['Geschenk: ' + status.slice(5) + ' kommt in der nächsten Runde', 'ok'] : ['kein Land erkannt', 'idle']);
  if (chip) { chip.textContent = ok ? status.slice(9) : other[0]; chip.className = 'chip ' + (ok ? 'ok' : other[1]); }
  if (ok) { cCmd++; $('cntCmd').textContent = cCmd; }
  else if (chip && !status.startsWith('next:')) { dropEntry(chip.parentElement, status === 'roundover' ? 2500 : 6000); entries.delete(id); }      // not counted: nothing more will happen with it
  if (ok && chip) { const row = chip.parentElement; setTimeout(() => { if (row.isConnected && !row.classList.contains('gone')) dropEntry(row, 0); }, 75000); }      // safety net
}
function clearLog() {
  $('chatLog').textContent = ''; entries.clear(); cRecv = cCmd = cGifts = 0; giftCount.clear(); giftPts.clear(); drawGifts();
  ['cntRecv', 'cntCmd', 'cntGifts'].forEach(i => $(i).textContent = '0');
}
$('clearLog').onclick = clearLog;
function sendToGame(user, text, source) {
  const id = 't' + (++tid);
  addEntry(id, user, text, source);
  // the manual test field gets a fresh viewer id each time, so the 5-second rule does not get in the way while testing
  api.ctl({ type: 'command', user, uid: source === 'manual' ? 'manual-' + id : 'test-' + user, text, id, boost: source === 'manual', demo: source === 'test' });
}
let lastManual = '';
function sendTest() {
  const i = $('testMsg');
  if (i.value.trim()) { lastManual = i.value.trim(); sendToGame('Du', i.value, 'manual'); }
  i.value = ''; i.focus();
}
$('lastBtn').onclick = () => { const i = $('testMsg'); if (lastManual) i.value = lastManual; i.focus(); };      // the last typed country comes back into the field
$('sendBtn').onclick = sendTest;
$('testMsg').addEventListener('keydown', e => { if (e.key === 'Enter') sendTest(); });
api.onChat(m => { cRecv++; $('cntRecv').textContent = cRecv; addEntry(m.id, m.user, m.text, 'chat', m.delayMs); });
const GIFT_ICON = { 'Rose': '\u{1F339}', 'TikTok': '\u{1F3B5}', 'Finger Heart': '\u{1FAF0}', 'Doughnut': '\u{1F369}', 'Confetti': '\u{1F38A}', 'Heart': '\u2764', 'Rocket': '\u{1F680}', 'Perfume': '\u{1F9F4}', 'Hand Heart': '\u{1FAF6}', 'Corgi': '\u{1F415}', 'Money Gun': '\u{1F4B8}', 'Swan': '\u{1F9A2}', 'Galaxy': '\u{1F30C}', 'Whale Diving': '\u{1F40B}', 'Sports Car': '\u{1F3CE}', 'Interstellar': '\u{1FA90}', 'Lion': '\u{1F981}' }, giftCount = new Map();
const giftPts = new Map();      // points that each kind of gift has brought in this round
function drawGifts() {
  const box = $('giftList'); box.textContent = '';
  for (const [name, n] of giftCount) {
    const c = document.createElement('span'); c.className = 'gchip'; c.title = name; c.style.cssText = 'display:inline-flex;flex-direction:column;align-items:center;line-height:1.15;padding:3px 8px';
    c.append((GIFT_ICON[name] || '\u{1F381}') + ' ', Object.assign(document.createElement('b'), { textContent: '\u00D7' + n }), Object.assign(document.createElement('span'), { textContent: Math.round((giftPts.get(name) || 0) * (+$('rosePts').value || 1)).toLocaleString('de-DE') + ' Pkt', style: 'opacity:.8;font-size:.9em' }));
    box.appendChild(c);
  }
}
api.onGift(g => {
  cGifts += g.count; $('cntGifts').textContent = cGifts; giftCount.set(g.gift, (giftCount.get(g.gift) || 0) + g.count); giftPts.set(g.gift, (giftPts.get(g.gift) || 0) + (Number(g.diamonds) || 1) * (Number(g.count) || 1)); drawGifts();
  const el = addEntry(null, g.user, '\u{1F381} ' + g.gift + ' × ' + g.count, g.test ? 'test' : 'chat');
  el.children[3].textContent = (g.diamonds * g.count) + ' Münzen'; el.children[3].className = 'chip warn';
  if ($('statsView').classList.contains('on')) refreshStats();
});
const DEMO_GIFTS = [['Rose', 1, 30], ['TikTok', 1, 14], ['Heart', 1, 10], ['Finger Heart', 5, 12], ['Rocket', 5, 6], ['Perfume', 20, 6], ['Doughnut', 30, 5], ['Hand Heart', 100, 4], ['Confetti', 100, 3], ['Corgi', 299, 2], ['Money Gun', 500, 1.5], ['Swan', 699, 1], ['Galaxy', 1000, 1], ['Whale Diving', 2150, 0.6], ['Sports Car', 7000, 0.4], ['Interstellar', 10000, 0.3], ['Lion', 29999, 0.1]];
function demoGiftSend(user) {
  let r = Math.random() * DEMO_GIFTS.reduce((a, g) => a + g[2], 0), pick = DEMO_GIFTS[0];
  for (const g of DEMO_GIFTS) { r -= g[2]; if (r <= 0) { pick = g; break; } }
  const count = pick[1] <= 5 && Math.random() < 0.35 ? 2 + Math.floor(Math.random() * 19) : 1;      // small gifts often come as a row
  api.testGift({ user: user || 'Du', gift: pick[0], diamonds: pick[1], count });
}
$('giftBtn').onclick = () => demoGiftSend();
{      // ten fixed test gifts, cheap to a little dearer: one click = exactly this gift
  const T = [['Rose', 1, '\u{1F339}'], ['TikTok', 1, '\u{1F3B5}'], ['Heart', 1, '\u2764'], ['Ice Cream Cone', 1, '\u{1F366}'], ['Finger Heart', 5, '\u{1FAF0}'], ['Rocket', 5, '\u{1F680}'], ['Perfume', 20, '\u{1F9F4}'], ['Doughnut', 30, '\u{1F369}'], ['Hand Heart', 100, '\u{1FAF6}'], ['Corgi', 299, '\u{1F415}']];
  for (const [gift, diamonds, ic] of T) {
    const b = document.createElement('button'); b.className = 'sec'; b.textContent = ic + ' ' + gift + ' (' + diamonds + ')';
    b.onclick = () => api.testGift({ user: 'Du', gift, diamonds, count: 1 });      // the same viewer as in the test field: his points account
    $('giftTests').appendChild(b);
  }
}

// ================= chat connection (automatic) =================
let chatOn = false, autoChat = false, retryTimer = null, connecting = false;
cfgReady.then(c => { $('user').value = c.user || ''; if ($('user').value.trim()) startAutoChat(); });
function setChatUi(on) { chatOn = on; $('chatBtn').textContent = on ? 'Chat trennen' : 'Chat verbinden'; }
let connAttempt = 0;      // each attempt has a number; the answer of an old (cancelled) attempt is ignored
async function tryConnect() {
  if (connecting || chatOn || !autoChat) return;
  const name = $('user').value.trim();
  if (!name) { $('chatStatus').textContent = 'Trage deinen TikTok-Nutzernamen ein, dann verbindet sich der Chat automatisch'; return; }
  connecting = true; const my = ++connAttempt;
  $('chatStatus').textContent = 'Verbinde...';
  const r = await api.startChat(name);
  if (my !== connAttempt) return;      // (cancelled or replaced meanwhile)
  connecting = false;
  if (r.ok) { setChatUi(true); return; }
  if (r.cancelled) return;
  $('chatStatus').textContent = r.error + ' Neuer Versuch in 15 Sekunden.';
  clearTimeout(retryTimer);
  if (autoChat) retryTimer = setTimeout(tryConnect, 15000);
}
function startAutoChat() { autoChat = true; clearTimeout(retryTimer); tryConnect(); }
$('chatBtn').onclick = async () => {
  api.saveConfig({ user: $('user').value });
  if (chatOn || autoChat) {
    autoChat = false; clearTimeout(retryTimer); connAttempt++; connecting = false;      // (a running attempt is cancelled: its answer no longer counts)
    await api.stopChat(); setChatUi(false);
    $('chatStatus').textContent = 'Chat getrennt (automatisches Verbinden ist aus)';
    return;
  }
  startAutoChat();
};
$('user').addEventListener('change', () => { api.saveConfig({ user: $('user').value }); if (!chatOn) startAutoChat(); });
api.onChatStatus(t => {
  $('chatStatus').textContent = t;
  if (autoChat && chatOn && /getrennt|fehler/i.test(t)) { setChatUi(false); clearTimeout(retryTimer); retryTimer = setTimeout(tryConnect, 5000); }
});
api.onViewers(v => {
  $('cntViewers').textContent = v ? v.count : '-';
  $('visitors').textContent = v && v.visitors ? ' (' + v.visitors + ' Besuche gesamt)' : '';
});

// ================= options =================
const roundSec = () => Math.max(10, (parseInt($('roundMin').value, 10) || 0) * 60 + (parseInt($('roundSecs').value, 10) || 0));
const resultsSec = () => Math.max(5, parseInt($('resultsSec').value, 10) || 10);
const flagBoxes = [...document.querySelectorAll('input.flag')];
const flags = () => Object.fromEntries(flagBoxes.map(b => [b.dataset.flag, b.checked]));
function setRoundFields(sec) { $('roundMin').value = Math.floor(sec / 60); $('roundSecs').value = sec % 60; }
function sendOpts() { api.ctl({ type: 'opts', height: $('optHeight').value, cam: $('optCam').value, headerFx: $('optHeader').value, hitFx: $('optHit').value, doomSec: +$('doomSec').value || 3, extraScale: esFac(), coinPts: +$('rosePts').value || 1, avatarPct: +$('avPct').value || 100, cloudAmt: $('optCloudAmt').value / 100, shapeN: +$('optShapeN').value, rankIcon: $('optIcon').value, labels: $('optLabels').checked, meteors: $('optMeteors').checked, flags: flags(), mon: { need: +$('monNeed').value || 100, gap: +$('monGap').value || 0 }, goOut: $('optGoOut').value, overOut: $('optOverOut').value, roundSec: roundSec(), resultsSec: resultsSec() }); }
function saveOpts() {
  api.saveConfig({ optHeight: $('optHeight').value, optCam: $('optCam').value, optHeader: $('optHeader').value, optHit: $('optHit').value, optDoom: $('doomSec').value, optAvatar: $('avPct').value, optCoin: $('rosePts').value, optCloudAmt: $('optCloudAmt').value, optShapeN: $('optShapeN').value, optIcon: $('optIcon').value, optLabels: $('optLabels').checked, optMeteors: $('optMeteors').checked, optFlags: flags(), optMon: { need: +$('monNeed').value || 100, gap: +$('monGap').value || 0 }, optGoOut: $('optGoOut').value, optOverOut: $('optOverOut').value, roundSec: roundSec(), resultsSec: resultsSec() });
  sendOpts();
}
cfgReady.then(c => {
  if (c.optHeight) $('optHeight').value = c.optHeight;
  if (c.optCam) $('optCam').value = c.optCam;
  if (c.optHeader) $('optHeader').value = c.optHeader;
  if (c.optHit) { $('optHit').value = c.optHit; if (!$('optHit').value) $('optHit').value = 'mix'; }
  if (c.optDoom) $('doomSec').value = c.optDoom;
  if (c.optCoin) $('rosePts').value = c.optCoin;
  if (c.optAvatar) $('avPct').value = c.optAvatar; $('avLbl').textContent = $('avPct').value; drawAvPre(c.avatarPresets || {});
  if (c.optFlags && !c.flagsV2) { c.optFlags.duel = true; c.optFlags.podium = true; c.optFlags.eye = false; api.saveConfig({ flagsV2: true, optFlags: c.optFlags }); }
  if (c.optFlags && c.optFlags.cl_veil == null) {      // the old single choice becomes check boxes
    const o = c.optClouds || 'shapes', f = c.optFlags;
    f.cl_shapes = o === 'shapes' || o === 'veilshapes'; f.cl_veil = o === 'veil' || o === 'veilshapes' || o === 'mix'; f.cl_heap = o === 'heap' || o === 'mix'; f.cl_storm = o === 'storm' || o === 'mix'; api.saveConfig({ optFlags: f });
  }
  if (c.optFlags) for (const b of flagBoxes) if (c.optFlags[b.dataset.flag] != null) b.checked = !!c.optFlags[b.dataset.flag];
  if (c.optMon) { $('monNeed').value = c.optMon.need; $('monGap').value = c.optMon.gap; }
  if (c.optCloudAmt) $('optCloudAmt').value = c.optCloudAmt;
  if (c.optShapeN) $('optShapeN').value = c.optShapeN;
  $('cloudAmtLbl').textContent = $('optCloudAmt').value; $('shapeNLbl').textContent = $('optShapeN').value;
  if (c.optIcon) { $('optIcon').value = c.optIcon; if (!$('optIcon').value) $('optIcon').value = 'crown'; }
  if (c.optGoOut) $('optGoOut').value = c.optGoOut;
  if (c.optOverOut) $('optOverOut').value = c.optOverOut;
  if (c.optLabels != null) $('optLabels').checked = !!c.optLabels;
  if (c.optMeteors != null) $('optMeteors').checked = !!c.optMeteors;
  if (c.roundSec) setRoundFields(c.roundSec);
  if (!c.resultsSec10) { if (+c.resultsSec === 15) c.resultsSec = 10; api.saveConfig({ resultsSec: c.resultsSec || 10, resultsSec10: true }); }      // (once: the old standard of 15 s becomes 10 s)
  if (c.resultsSec) $('resultsSec').value = c.resultsSec;
  sendOpts();
});
for (const id of ['optHeight', 'optCam', 'optHeader', 'optHit', 'doomSec', 'rosePts', 'optIcon', 'optGoOut', 'optOverOut', 'optLabels', 'optMeteors', 'monNeed', 'monGap', 'optCloudAmt', 'optShapeN']) $(id).onchange = saveOpts;
for (const id of ['roundMin', 'roundSecs']) $(id).onchange = () => { setRoundFields(Math.min(7200, roundSec())); saveOpts(); };      // (the fields show the time the game really uses: at least 10 seconds, at most two hours)
$('resultsSec').onchange = () => { $('resultsSec').value = resultsSec(); saveOpts(); };
// Number fields: what stands in the field is what is saved and what the game uses. An emptied field gets its last valid value back, a value outside the limits becomes the limit.
{
  const last = new WeakMap(), ok = f => f.value !== '' && Number.isFinite(+f.value), keep = f => { if (ok(f)) last.set(f, f.value); };
  cfgReady.then(() => setTimeout(() => document.querySelectorAll('input[type="number"]').forEach(keep), 0));
  document.addEventListener('focusin', e => { if (e.target.type === 'number') keep(e.target); }, true);
  document.addEventListener('change', e => {      // (capture: before the handlers of the field itself)
    const f = e.target; if (!f || f.type !== 'number') return;
    const round = f.id === 'roundMin' || f.id === 'roundSecs';
    if (!ok(f)) f.value = round ? '0' : (last.get(f) ?? f.defaultValue);
    if (!ok(f)) return;
    if (f.min !== '' && +f.value < +f.min) f.value = f.min;
    if (!round && f.max !== '' && +f.value > +f.max) f.value = f.max;
    keep(f);
  }, true);
}
// Text that still stands in a field (typed, but not left yet) is taken over when the window closes.
{
  let open = null; document.addEventListener('input', e => { open = e.target; }, true); document.addEventListener('change', () => { open = null; }, true);
  window.addEventListener('beforeunload', () => { const f = open; open = null; if (f && f.isConnected && !document.body.inert) f.dispatchEvent(new Event('change', { bubbles: true })); });
}
$('optCloudAmt').oninput = () => { $('cloudAmtLbl').textContent = $('optCloudAmt').value; saveOpts(); };
$('optShapeN').oninput = () => { $('shapeNLbl').textContent = $('optShapeN').value; saveOpts(); };
for (const b of flagBoxes) b.onchange = () => { saveOpts(); drawDropdowns(); };
// pull-down lists with check boxes: open with a click on the bar, close with a click anywhere else
function drawDropdowns() { document.querySelectorAll('.dd').forEach(d => { const all = [...d.querySelectorAll('input')]; d.querySelector('.ddBtn b').textContent = all.filter(b => b.checked).length + ' von ' + all.length + ' an'; }); }
document.querySelectorAll('.dd .ddBtn').forEach(btn => { btn.onclick = () => { const d = btn.parentElement, open = !d.classList.contains('open'); document.querySelectorAll('.dd.open').forEach(o => o.classList.remove('open')); d.classList.toggle('open', open); }; });
document.addEventListener('mousedown', e => { document.querySelectorAll('.dd.open').forEach(d => { if (!d.contains(e.target)) d.classList.remove('open'); }); });
cfgReady.then(() => setTimeout(drawDropdowns, 0));
// freeze: everything in the game window stands still until the button is pressed again
{      // DOOM tab: summon a certain monster (the wheel always comes first)
  const go = (pick, destroy) => api.ctl({ type: 'wheel', fx: 'all', pick, test: !destroy });
  document.querySelectorAll('[data-dpick]').forEach(b => { b.onclick = () => go(b.dataset.dpick, b.dataset.destroy === '1'); });
  $('doomSpin').onclick = () => api.ctl({ type: 'wheel' });
  const boxes = () => [...document.querySelectorAll('input[data-flag^="wh_"]')];
  const count = () => { const n = boxes().filter(b => b.checked).length; const e = $('doomCount'); e.textContent = n + ' von ' + boxes().length + ' Monstern sind eingeschaltet (sie erscheinen auf dem Rad und bei Besuchen)' + (n < 2 ? ' (weniger als 2: dann nimmt das Rad alle Monster)' : ''); e.style.color = n < 2 ? '#ff6a74' : ''; };
  const setAll = on => { boxes().forEach(b => { b.checked = on; }); boxes()[0] && boxes()[0].dispatchEvent(new Event('change')); count(); };
  boxes().forEach(b => b.addEventListener('change', count));
  $('doomAllOn').onclick = () => setAll(true); $('doomAllOff').onclick = () => setAll(false);
  $('doomThree').onclick = () => { const l = boxes().sort(() => Math.random() - 0.5); l.forEach((b, i) => { b.checked = i < 3; }); l[0].dispatchEvent(new Event('change')); count(); };
  cfgReady.then(() => setTimeout(count, 200));
}
document.querySelectorAll('[data-wxtest]').forEach(b => { b.onclick = () => api.ctl({ type: 'wheel', fx: 'drop', test: true, wx: b.dataset.wxtest }); });
document.querySelectorAll('[data-bftest]').forEach(b => { b.onclick = () => api.ctl({ type: 'wheel', fx: 'drop', test: true, bf: b.dataset.bftest }); });
document.querySelectorAll('[data-wtest]').forEach(b => { b.onclick = () => api.ctl({ type: 'wheel', fx: b.dataset.wtest }); });
document.querySelectorAll('[data-monadd]').forEach(b => { b.onclick = () => api.ctl(b.dataset.monadd === 'full' ? { type: 'monAdd', full: true } : { type: 'monAdd', n: +b.dataset.monadd }); });
$('monReset').onclick = () => api.ctl({ type: 'monReset' });
$('monInsertRose').onclick = () => { const f=document.querySelector('[data-xo="monCaption"]'), a=f.selectionStart ?? f.value.length, b=f.selectionEnd ?? a; f.setRangeText('🌹',a,b,'end'); f.focus(); f.dispatchEvent(new Event('change',{bubbles:true})); };
$('openExtras') && ($('openExtras').onclick = () => api.openFolder('extras'));
let frozen = false;
const showFrozen = () => { $('pauseBtn').textContent = frozen ? 'Spiel fortsetzen' : 'Spiel einfrieren'; $('hdrPause').innerHTML = EIN.icon(frozen ? 'spielen' : 'pause') + (frozen ? 'Weiter' : 'Pause'); $('hdrPause').classList.toggle('on', frozen); };
const setFrozen = on => { frozen = on; api.ctl({ type: 'pause', on }); showFrozen(); };
$('pauseBtn').onclick = () => setFrozen(!frozen); $('hdrPause').onclick = () => setFrozen(!frozen);
let moving = false; $('hdrMove').onclick = () => { moving = !moving; $('hdrMove').classList.toggle('on', moving); $('mehrBtn').classList.toggle('on', moving); api.ctl({ type: 'liveEdit', on: moving }); };
showFrozen();
// size of the profile picture: stepless, with presets
let avPresets = {};
function drawAvPre(p) { avPresets = p; $('avPre').innerHTML = ''; for (const [n, v] of Object.entries(p)) { const o = document.createElement('option'); o.value = n; o.textContent = n + ' (' + v + ' %)'; $('avPre').appendChild(o); } }
$('avPct').oninput = () => { $('avLbl').textContent = $('avPct').value; saveOpts(); };
$('avReset').onclick = () => { $('avPct').value = 100; $('avPct').oninput(); };
$('avTest').onclick = () => api.ctl({ type: 'command', user: 'Beispiel', uid: 'avtest' + Date.now(), text: ['Brazil', 'Japan', 'Italy', 'Canada'][Math.floor(Math.random() * 4)], id: 'av' + Date.now(), boost: true });
$('avSave').onclick = () => { const n = $('avName').value.trim().slice(0, 30); if (!n) return; avPresets[n] = +$('avPct').value; api.saveConfig({ avatarPresets: avPresets }); drawAvPre(avPresets); $('avPre').value = n; $('avName').value = ''; };
$('avLoad').onclick = () => { const v = avPresets[$('avPre').value]; if (v) { $('avPct').value = v; $('avPct').oninput(); } };
$('avDel').onclick = () => { delete avPresets[$('avPre').value]; api.saveConfig({ avatarPresets: avPresets }); drawAvPre(avPresets); };
document.querySelectorAll('.preset').forEach(b => { b.onclick = () => { setRoundFields(parseInt(b.dataset.sec, 10)); saveOpts(); api.ctl({ type: 'newRound' }); }; });
$('newRoundBtn').onclick = () => { saveOpts(); api.ctl({ type: 'newRound' }); };
$('endRoundBtn').onclick = () => api.ctl({ type: 'endRound' });
const mmss = s => { s = Math.max(0, Math.ceil(s)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };

// ================= music list =================
let music = { files: [], current: 0, mode: 'list' }, musicStarted = false;
// Every title has its own settings: g = plays in the normal game, t = title picture / waiting for the start, e = closing picture, r = repeats itself
let mt = {}, curScene = null, playing = '', sceneTimer = null;      // mt: { fileName: { g, t, e, r } } (saved in the settings file)
const SCN = { title: 't', ending: 'e', game: 'g' };
const trk = n => (mt[n] || (mt[n] = { g: !(music.off || []).includes(n), t: false, e: false, r: false }));
const saveMt = () => api.saveConfig({ musicTracks: mt });
const fehlt = n => (music.missing || []).includes(n);      // (the file of this title is gone)
const listFor = sc => music.files.filter(n => trk(n)[SCN[sc]] && !fehlt(n));
/** missing music files are said once, and they stay marked in the list and in the check on the start page */
const gemeldet = new Set();
function musikMeldung() {
  const f = (music.missing || []).filter(n => !gemeldet.has(n)); if (!f.length) return; f.forEach(n => gemeldet.add(n));
  toast((f.length > 1 ? 'Musikdateien fehlen: ' : 'Musikdatei fehlt: ') + f.map(n => '„' + n + '“').join(', ') + '. So lange spielt ein anderer Titel. Neu hinzufügen oder entfernen: Such 605.', true);
}
async function playName(name, loopForce) {
  const i = music.files.indexOf(name); if (i < 0) return;
  const loop = loopForce !== undefined ? loopForce : (trk(name).r || listFor(curScene || 'game').length <= 1);
  const r = await api.musicPlay(i, loop); if (r !== false) { playing = name; music.current = r; drawPlaylist(); return; }
  music = { ...music, ...(await api.musicList()) }; drawPlaylist();      // it did not start: is the file gone?
  if (fehlt(name)) { gemeldet.delete(name); musikMeldung(); if (playing !== name) applyScene(); } else toast('Der Titel „' + name + '“ lässt sich nicht abspielen: Die Datei konnte nicht gelesen werden.', true);
}
/** the picture changed: the music of that picture starts (when the title that is playing already belongs to it, it just goes on) */
function applyScene() {
  const l = listFor(curScene || 'game');
  if (!l.length) { if (!playing) { const g = listFor('game').concat(music.files.filter(n => !fehlt(n))); if (g.length) playName(g[0]); } return; }      // (no title for this picture, or its file is gone: the music goes on; when nothing plays yet, the game music starts, or any title that is there)
  if (l.includes(playing)) return;      // (the title that plays belongs to this picture too: it goes on)
  playName(l[0]);
}
function drawPlaylist() {
  const box = $('mtList'); if (!box) return; box.textContent = '';
  $('trackCount').textContent = music.files.length;
  if (!music.files.length) { box.innerHTML = '<p class="hint">Noch keine Musik ausgewählt. „Titel hinzufügen“ oder Dateien hierher ziehen.</p>'; return; }
  music.files.forEach((name, i) => {
    const t = trk(name), row = document.createElement('div'); row.className = 'mtr' + (fehlt(name) ? ' weg' : name === playing ? ' now' : '');
    const pl = document.createElement('button'); pl.className = 'sec pl'; pl.textContent = '\u25B6'; pl.title = 'Diesen Titel jetzt abspielen'; pl.onclick = () => playName(name);
    const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = (i + 1) + '. ' + (fehlt(name) ? 'Datei fehlt: ' : '') + name; nm.title = name;
    row.append(pl, nm);
    for (const [k, txt, tip] of [['g', 'Spiel', 'Im normalen Spielbetrieb abspielen'], ['t', 'Titel', 'Beim Titelbild und solange kein Spiel läuft abspielen'], ['e', 'Ende', 'Beim Abschlussbild abspielen'], ['r', 'Wdh.', 'Diesen Titel wiederholen']]) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'mtg' + (t[k] ? ' on' : ''); b.textContent = txt; b.title = tip + (t[k] ? ' (an)' : ' (aus)');
      b.onclick = () => { t[k] = !t[k]; saveMt(); drawPlaylist(); if (k !== 'r' && curScene) { if (!t[k] && name === playing && SCN[curScene] === k) applyScene(); else if (t[k] && SCN[curScene] === k && !listFor(curScene).includes(playing)) applyScene(); } else if (k === 'r' && name === playing) playName(name); };
      row.appendChild(b);
    }
    const dl = document.createElement('button'); dl.className = 'sec dl'; dl.textContent = '\u2716'; dl.title = 'Titel aus der Liste entfernen';
    dl.onclick = async () => { music = { ...music, ...(await api.musicRemove(i)) }; delete mt[name]; saveMt(); if (playing === name) playing = ''; drawPlaylist(); applyScene(); };
    row.appendChild(dl); box.appendChild(row);
  });
}
// one title ended (list mode): the next title of the picture that is on the screen follows
function nextInScene() {
  const l = listFor(curScene || 'game'); if (!l.length) return;
  const k = l.indexOf(playing); playName(l[(k + 1) % l.length]);
}
cfgReady.then(c => { mt = c.musicTracks || {}; drawPlaylist(); });
api.musicList().then(m => { music = m; drawPlaylist(); });
const pctLbl = () => { $('musicPct').textContent = Math.round($('musicVol').value * 100); $('sfxPct').textContent = Math.round($('sfxVol').value * 100); };
api.musicState().then(st => { $('musicVol').value = st.musicVol; $('sfxVol').value = st.sfxVol; pctLbl(); });
$('musicBtn').onclick = async () => {
  const had = music.files.length;
  music = { ...music, ...(await api.musicAdd()) };
  drawPlaylist();
  if (!had && music.files.length) applyScene();
};
// drop music files into the list: they are copied into an own folder of the program, so the original may be deleted afterwards
{
  const zone = $('musicBtn').closest('.bb');
  const isFiles = e => e.dataTransfer && [...e.dataTransfer.types].includes('Files');
  zone.addEventListener('dragover', e => { if (!isFiles(e)) return; e.preventDefault(); e.stopPropagation(); zone.classList.add('musicDrop'); });
  zone.addEventListener('dragleave', e => { if (!zone.contains(e.relatedTarget)) zone.classList.remove('musicDrop'); });
  zone.addEventListener('drop', async e => {
    if (!isFiles(e)) return; e.preventDefault(); e.stopPropagation(); zone.classList.remove('musicDrop');
    const had = music.files.length; let any = false;
    for (const f of [...e.dataTransfer.files]) {
      if (!/\.(mp3|wav|ogg|m4a)$/i.test(f.name)) { wrongKind(f, 'Musik (MP3, WAV, OGG, M4A)'); continue; }
      const r = await api.musicAddData(f.name, new Uint8Array(await f.arrayBuffer())); if (r) { music = { ...music, ...r }; any = true; }
    }
    if (any) { drawPlaylist(); if (!had && music.files.length) applyScene(); }
  });
}
// test statistics: the test rounds of this program run (not stored)
{
  const key = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const fmtT = ms => new Date(ms).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  const draw = async () => {
    const box = $('btTable'); if (!box || !api.statsDay) return;
    const day = await api.statsDay(key()), s = ((day && day.sessions) || []).filter(x => x.unsaved);
    if (!s.length) { box.innerHTML = '<p class="hint">Noch keine Testrunde beendet. Eine Runde zählt, wenn sie zu Ende geht (Ergebnisbild).</p>'; return; }
    let h = '<table class="tbl"><tr><th>Start</th><th>Dauer</th><th>Spieler</th><th>Nachrichten</th><th>Länder</th><th>Sieger</th><th>Geschenke</th><th>Diamanten</th></tr>', tp = 0, tm = 0, td = 0, tg = 0;
    for (const x of s) { const g = (x.gifts || []).reduce((a, q) => a + (q.count || 1), 0), d = (x.gifts || []).reduce((a, q) => a + (q.diamonds || 0) * (q.count || 1), 0); tp += x.players || 0; tm += x.messages || 0; td += d; tg += g;
      h += '<tr><td>' + fmtT(x.start) + '</td><td>' + Math.round((x.lengthSec || 0) / 60 * 10) / 10 + ' Min</td><td>' + (x.players || 0) + '</td><td>' + (x.messages || 0) + '</td><td>' + (x.countries || 0) + '</td><td>' + (x.winner || '-') + ' (' + (x.winnerPts || 0) + ')</td><td>' + g + '</td><td>' + d + '</td></tr>'; }
    h += '<tr><th>Summe (' + s.length + ' Runden)</th><th></th><th>' + tp + '</th><th>' + tm + '</th><th></th><th></th><th>' + tg + '</th><th>' + td + '</th></tr></table>';
    box.innerHTML = h;
  };
  if ($('btRefresh')) { $('btRefresh').onclick = draw; $('btReset').onclick = async () => { await api.statsClearTest(); api.ctl({ type: 'botReset' }); draw(); }; setInterval(draw, 15000); draw(); }
}
$('likesTest').onclick = () => api.ctl({ type: 'likes', add: 10 });
$('likesRestart').onclick = () => api.ctl({ type: 'restartGame' });
$('likesSkip').onclick = () => api.ctl({ type: 'likesSkip' });
$('musicToggle').onclick = () => api.ctl({ type: 'musicToggle' });
function sendVol() { api.setVolumes({ music: parseFloat($('musicVol').value), sfx: parseFloat($('sfxVol').value) }); }
$('musicVol').oninput = () => { pctLbl(); sendVol(); }; $('sfxVol').oninput = () => { pctLbl(); sendVol(); };

// ================= messages from the game window =================
let lastStatusAt = 0;
let lastGameLoad = null;
function gameReady(m) {   // once per LOAD of the game page (also after the game window was reloaded): hand over ALL options again and start the music
  const load = m && m.load; if (load && load === lastGameLoad) return; if (!load && musicStarted) return;
  lastGameLoad = load || lastGameLoad; musicStarted = true;
  api.soundLoad().then(drawSounds);
  cfgReady.then(() => { sendOpts(); window.__xoPush && window.__xoPush(); window.__sendCovers && window.__sendCovers(); window.__sendRemovedEffects && window.__sendRemovedEffects(); window.__customInfoSync && window.__customInfoSync(); window.__sceneBandsSync && window.__sceneBandsSync(); api.ctl({ type: 'layout', layout: layCur }); api.ctl({ type: 'layoutHidden', hidden: layHidden }); api.ctl({ type: 'cloudOff', list: [...cloudOff] }); api.ctl({ type: 'reloadExtras' }); api.musicList().then(l => { music = l; drawPlaylist(); setTimeout(musikMeldung, 1500); setTimeout(() => { if (!curScene) { curScene = 'game'; applyScene(); } }, 5000); }); });      // (the music waits for the game to say which picture is on: title or game; after 5 seconds without word the game music starts)
}
api.onCtl(m => {
  if (m.type === 'layoutSettings') {
    const map = { head:['texts','[data-xo="hintTypeText"]'], headStop:['texts','[data-xo="hintStopText"]'], timer:['round','#roundMin'], timerNext:['round','#roundMin'], hurry:['round'], rank:['rknew'], x2:['ideas'], duel:['duel2'], howto:['ideas'], banner:['ideas'], fxName:['texts'], fxPill:['texts'], letsGo:['texts','[data-xo="letsGoText"]'], gameOver:['texts','[data-xo="gameOverText"]'], bnCombo:['ideas'], bnThanks:['ideas'], bnDouble:['ideas'], bnEvent:['ideas'], monbar:['monbar','[data-xo="monCaption"]'], whAlarm:['wheelfx'], whIntro:['wheelfx'], wheel:['wheelfx'], num:['round'], rsTitle:['round'], rsWinner:['round'], rsSub:['round'], rsList:['rknew'], pod:['round'], rsChamp:['round'], trophy:['round'], flag:['round'] };
    const [id,selector] = map[m.key] || ['layout'], block = openBlock(id);
    if (block) setTimeout(() => { const f = selector && block.querySelector(selector); if (f) { f.focus({ preventScroll: true }); if (f.select && f.type === 'text') f.select(); } }, 80);
    return;
  }
  if (m.type === 'botStat') {
    const e = $('botMonitor'), t = $('btLive'), sc = m.secs || {}, tot = Object.values(sc).reduce((a, b) => a + b, 0) || 1, pc = k => Math.round((sc[k] || 0) / tot * 100) + ' %';
    if (e) e.textContent = m.on ? 'Bots: ' + m.state + ' | ' + m.sent + ' Bot-Nachrichten | echte Länder pro Minute: ' + m.cpm : 'Bot-Monitor: Bots sind aus';
    if (t && m.on) t.innerHTML = 'Zeitanteile der Bots: schreiben ' + pc('write') + ', Pause ' + pc('pause') + ', still wegen echter Zuschauer ' + pc('quiet') + ', still weil genug Länder genannt werden ' + pc('low') + ', Bremse ' + pc('brake') + ', Spiel wartet ' + pc('wait') + ', nicht im Einsatz ' + pc('scope') + '<br><small>Letzte Entscheidungen: ' + (m.log || []).slice(-8).join(' &rarr; ') + '</small>';
  }
  else if (m.type === 'likeWait') { $('likesStat').textContent = m.on ? 'wartet: ' + m.got + ' / ' + m.need + ' Likes' : ''; }
  else if (m.type === 'musicState') { $('musicToggle').textContent = m.on ? 'Musik pausieren' : 'Musik fortsetzen'; }
  else if (m.type === 'monState') { if (window.__monState) window.__monState(m); }
  else if (m.type === 'kontoTop') { if (window.__kontoTop) window.__kontoTop(m); }
  else if (m.type === 'fps') { if (window.__fpsUpdate) window.__fpsUpdate(m); }
  else if (m.type === 'voiceLog') { if (window.__voiceLogStart && m.kind === 'start') window.__voiceLogStart(m.name); }
  else if (m.type === 'scene') { clearTimeout(sceneTimer); sceneTimer = setTimeout(() => { if (m.scene !== curScene) { curScene = m.scene; applyScene(); } else if (!playing) applyScene(); }, 700); }      // (only when the picture stays: short flickers do not change the music)
  else if (m.type === 'musicEnded') {
    nextInScene();
  }
  else if (m.type === 'cmdResult') setResult(m.id, m.status);
  else if (m.type === 'extraScaleChanged') { if (m.scale === 100) delete extraScale[m.name]; else extraScale[m.name] = m.scale; api.saveConfig({ extraScale }); api.ctl({ type: 'opts', extraScale: esFac() }); drawPicEdit(); }
  else if (m.type === 'pickExtra') {
    openBlock('picedit', false);
    drawPicEdit().then(() => { document.querySelectorAll('.pic.found').forEach(e => e.classList.remove('found')); const card = [...document.querySelectorAll('.pic')].find(e => e.dataset.name === m.name || e.dataset.name === m.name + '.svg'); if (card) { card.classList.add('found'); card.scrollIntoView({ block: 'center' }); } });
  }
  else if (m.type === 'layoutChanged') { layCur = m.layout || {}; api.saveConfig({ layout: layCur }); $('layInfo').textContent = 'Änderung gespeichert (noch in keinem Preset).'; }
  else if (m.type === 'ready') gameReady(m);
  else if (m.type === 'roundStarted') clearLog();
  else if (m.type === 'giftWarn') { const el = addEntry(null, 'Geschenk', m.text, 'chat'); el.style.color = '#ff6a74'; el.style.fontWeight = '700'; }
  else if (m.type === 'warmProg') { window.__warmProg && window.__warmProg(m); }
  else if (m.type === 'coverNo') { window.__coverNoSave && window.__coverNoSave(m); }
  else if (m.type === 'frozen') { frozen = !!m.on; showFrozen(); }
  else if (m.type === 'endCd') { const l = $('warmLine'); if (l) l.textContent = m.left > 0 ? 'Abschlussbild: Pause in ' + Math.floor(m.left / 60) + ':' + String(m.left % 60).padStart(2, '0') : (m.paused ? 'Abschlussbild vorbei: Spiel pausiert' : ''); }
  else if (m.type === 'warmDone') { window.__warmDone && window.__warmDone(m); }
  else if (m.type === 'wheelIcons') { WHEEL_PREV = m.icons || {}; drawWheelIcons(); }
  else if (m.type === 'coverPos') { window.__coverPos && window.__coverPos(m); }
  else if (m.type === 'benchStatus') {
    if (m.error && !m.finished) { $('fpsRecordStatus').textContent = m.error; return; }
    const active = !!m.active;
    for (const id of ['fpsBenchFull','fpsBenchSmall','fpsRecordStart','fpsRecordStop']) $(id).disabled = active;
    $('perfOn').disabled = active; $('perfOn').checked = active; $('perfT').textContent = active ? 'AN' : 'AUS';
    if (m.error) $('fpsRecordStatus').textContent = m.error;
    else if (active) $('fpsRecordStatus').textContent = 'Vergleichstest läuft · ' + m.remaining + ' Sekunden verbleiben';
    else if (m.finished) $('fpsRecordStatus').textContent = 'Test beendet. Bericht wird gespeichert …';
  }
  else if (m.type === 'perfTick') { const r = $('fpsRecordStatus'); if (r) r.textContent = 'Aufzeichnung läuft · ' + m.fps + ' FPS · ' + m.act; const e = $('perfLive'); e.textContent = m.fps + ' Bilder/s   schlechtester Frame: ' + m.worst + ' ms   Tätigkeit: ' + m.act; e.style.color = m.fps >= 55 ? '#4be08a' : m.fps >= 30 ? '#ffd84a' : '#ff6a74'; }
  else if (m.type === 'perfReport') { api.perfSave(m.text, m.fresh).then(f => { if (f) $('perfLive').title = f; if (m.final) $('fpsRecordStatus').textContent = f ? 'Test beendet und gespeichert: ' + f : 'Speichern fehlgeschlagen. Bitte erneut testen.'; }).catch(() => { if (m.final) $('fpsRecordStatus').textContent = 'Speichern fehlgeschlagen. Bitte erneut testen.'; }); }
  else if (m.type === 'shown') { for (const id of m.ids || []) { const chip = entries.get(id); if (chip) { dropEntry(chip.parentElement, 1200); entries.delete(id); } } }
  else if (m.type === 'roundEnded') { if ($('statsView').classList.contains('on')) setTimeout(refreshStats, 300); if (window.__histRefresh) setTimeout(() => window.__histRefresh(false), 1500); }
  else if (m.type === 'status') {
    lastStatusAt = Date.now(); lastStatus = m;
    if (m.ready) gameReady();      // in case this window opened after the game had already reported "ready"
    $('meterBar').style.width = Math.round(m.level * 100) + '%';
    $('audioStatus').innerHTML = m.audio !== 'running' ? '<b style="color:var(--bad)">Ton-System: ' + esc(m.audio) + '</b>'
      : m.level > 0.003 ?'<b class="live">&#9679;</b> Ton wird ausgegeben' : 'Still (Musik pausiert, keine Musik gewählt' + ((music.missing || []).length ? ', Musikdatei fehlt' : '') + ' oder Lautstärke auf 0)';
    if (!!m.paused !== frozen) { frozen = !!m.paused; showFrozen(); }
    if ($('fpsNow') && m.ms > 0) $('fpsNow').textContent = Math.round(1000 / m.ms);
    $('roundStatus').textContent = $('topStatus').textContent = m.paused ? 'Eingefroren. Nachrichten aus dem Chat zählen solange nicht.' : m.round === 'play' ? 'Runde läuft: noch ' + mmss(m.left) + ', ' + m.players + ' Spieler, ' + m.countries + ' Länder'
      : m.round === 'results' ? 'Endbild, nächste Runde in ' + Math.ceil(m.left) + ' Sekunden' : 'Lädt...';
  }
});
setInterval(() => { if (Date.now() - lastStatusAt > 2000) $('audioStatus').textContent = 'Keine Daten vom Spielfenster'; }, 1000);

// ================= demo =================
// Demo: all countries of the game, shuffled; every country comes once before any comes a second time.
let DEMO_COUNTRIES = ['Germany', 'Brazil', 'Japan', 'South Africa', 'Mexico', 'France', 'Kenya', 'India', 'Peru', 'Norway'];
(() => { const x = new XMLHttpRequest(); x.open('GET', 'assets/countries.min.json'); x.responseType = 'json';
  x.onload = () => { if (Array.isArray(x.response) && x.response.length) { const all = x.response; DEMO_COUNTRIES = all.map(c => c.name); demoBag = [];
    const z = new XMLHttpRequest(); z.open('GET', 'assets/country_size.json'); z.responseType = 'json';      // the size of the largest piece of every country (km2): the demo only uses large countries
    z.onload = () => { if (z.response) { DEMO_SIZE = new Map(all.map(c => [c.name, z.response[c.id] ?? 1e9])); demoBag = []; } }; z.send(); } }; x.send(); })();
let DEMO_SIZE = new Map();
const demoBigOnly = () => { const f = document.querySelector('[data-xo="botBigOnly"]'), m = document.querySelector('[data-xo="botMinArea"]'); return f && !f.checked ? 0 : (parseFloat(m && m.value) || 300); };
let demoBag = [];
function nextDemoCountry() {
  if (!demoBag.length) { const min = demoBigOnly(); demoBag = DEMO_COUNTRIES.filter(n => !min || (DEMO_SIZE.get(n) ?? 1e9) >= min); for (let i = demoBag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [demoBag[i], demoBag[j]] = [demoBag[j], demoBag[i]]; } }
  return demoBag.pop();
}
const DEMO_USERS = ['Mia', 'Leon', 'Sofia', 'Noah', 'Emma', 'Lukas', 'Aylin', 'Mateo', 'Yuki', 'Omar', 'Chloe', 'Ivan', 'Zara', 'Diego', 'Hana', 'Tom', 'Lena', 'Finn', 'Nora', 'Elias'];      // (the 20 bots)
let demoTimer = null, demoLast = '', demoQuiet = false;
function demoTick() {
  if (frozen || demoQuiet) { demoTimer = setTimeout(demoTick, 400); return; }      // (quiet: the demo viewers write nothing, the list that is already there is only worked off)      // paused game: no demo viewers either
  // now and then a second viewer names the country that just came, so rankings and combos have something to show
  const user = DEMO_USERS[Math.floor(Math.random() * DEMO_USERS.length)], r = Math.random() * 100, pc = id => Math.max(0, Math.min(100, +$(id).value || 0));
  if ($('demoGift').checked && Math.random() * 100 < pc('demoGiftPct')) demoGiftSend(user);
  if ($('demoMon').checked && r < pc('demoMonPct')) api.ctl({ type: 'monGift', n: 1, user, uid: 'demo-' + user });      // (a demo viewer sends a rose)
  else {
    const fav = $('demoFav').value.trim(), same = n => n.toLowerCase() === demoLast.toLowerCase();
    let name = fav && !same(fav) && Math.random() * 100 < pc('demoFavPct') ? fav : nextDemoCountry();
    for (let i = 0; i < 8 && same(name); i++) name = nextDemoCountry();      // (never the same country twice in a row)
    demoLast = name; sendToGame(user, name, 'test');
  }
  demoTimer = setTimeout(demoTick, parseFloat($('demoSpeed').value) * 1000 * (0.6 + Math.random() * 0.8));
}
$('demoBtn').onclick = () => {
  if (demoTimer) { clearTimeout(demoTimer); demoTimer = null; $('demoBtn').textContent = 'Demo starten'; }
  else { $('demoBtn').textContent = 'Demo stoppen'; demoTick(); }
};
$('demoQuiet').onclick = () => { demoQuiet = !demoQuiet; $('demoQuiet').textContent = demoQuiet ? 'Demo-Kommentare wieder an' : 'Demo-Kommentare stoppen'; $('demoQuiet').classList.toggle('on', demoQuiet); };
$('demoWheel').onclick = () => api.ctl({ type: 'wheel' });
$('demoSpeed').oninput = () => { $('demoLbl').textContent = parseFloat($('demoSpeed').value).toFixed(1); };

// ================= own sounds =================
// the same sound can stand in several groups (it is the same file): the groups only help to find it
{
  const SND = {
    'Allgemein': [['point', 'Punkt-Ton (Land bekommt Punkte)'], ['rose', 'Rose (MON-Balken)'], ['whoosh', 'Rauschen (Flüge, Wechsel)'], ['lead', 'Glanz (Führungswechsel, Gewinner)'], ['gameover', 'GAME OVER (Einblendung)'], ['win', 'Rundenende'], ['cheer', 'Jubel im Endbild'], ['rebuild', 'Globus setzt sich zusammen']],
    'Glücksrad': [['tick', 'Tick (jeder Zacken des Rades)'], ['whoosh', 'Rad erscheint (Rauschen)'], ['charge', 'Alarm vorher (Aufladen)'], ['boom', 'Aufschlag des Rades'], ['lead', 'Rad bleibt stehen (Glanz)'], ['cheer', 'Fanfare beim Gewinner'], ['suck', 'Wirbel (Auftritt aus dem Portal)'], ['roar', 'Brüllen beim Symbol des Monsters']],
    'Monster und Zerstörung': [['charge', 'Aufladen (Waffe)'], ['laser', 'Laserstrahl'], ['boom', 'Explosion des Globus'], ['monwarn', 'Unheimliches Ankündigungs-Geräusch (Kraken, Wurm, Schlund, Meteor, Station, Held, Katze)'], ['punch', 'Faustschlag, Einschlag'], ['squeeze', 'Zerdrücken (Kraken)'], ['crack', 'Risse im Globus'], ['drill', 'Bohren (Wurm)'], ['suck', 'Einsaugen (Schlund, Wirbel)'], ['chomp', 'Schmatzen'], ['freeze', 'Eismonster: Auftritt und Frost'], ['beam', 'Wegbeamen'], ['kiss', 'Kuss (Schlund)'], ['wave', 'Schallwelle'], ['mawroar', 'Brüllen des Schlunds (vor der Schallwelle)'], ['stationsnd', 'Death Star: ganze Zerstörung als ein Ton'], ['cowsnd', 'Kühe-Abwurf mit Muh (Mutterschiff)'], ['santasnd', 'Weihnachtsmann (Schlitten, Glöckchen, Ho-Ho-Ho)'], ['ufofly', 'Mutterschiff fliegt ein'], ['gong', 'Gong (Katze)']]
  };
  for (const [grp, list] of Object.entries(SND)) {
    const det = document.createElement('details'); det.className = 'sg'; det.open = grp === 'Allgemein'; const sm = document.createElement('summary'); sm.textContent = grp + ' (' + list.length + ')'; det.appendChild(sm);
    for (const [k, t] of list) { const d = document.createElement('div'); d.className = 'snd'; d.dataset.snd = k; d.innerHTML = '<span></span><b>eingebaut</b><button class="sec">Datei...</button><button class="sec">Zurück</button><button class="sec" title="Diesen Ton jetzt abspielen">\u25B6</button>'; d.children[0].textContent = t; det.appendChild(d); }
    $('sndList').appendChild(det);
  }
}
// Individual levels apply to the same sound everywhere it appears.
{
  const controls = new Map(); let levels = {};
  function attach(name, parent) {
    if (!name || !parent) return;
    const wrap = document.createElement('span'); wrap.className='sound-level'; wrap.style.cssText = 'display:inline-flex;align-items:center;gap:4px;white-space:nowrap;width:auto;flex:none';
    const text = document.createElement('span'); text.textContent = 'Lautstärke'; text.style.width='auto'; const slider = document.createElement('input'); slider.type='range'; slider.min='0'; slider.max='200'; slider.step='1'; slider.value='100'; slider.style.width='95px'; slider.title='Lautstärke dieses Tons, 100 % ist unverändert';
    const value = document.createElement('b'); value.textContent='100 %'; wrap.append(text,slider,value); parent.appendChild(wrap);
    if (!controls.has(name)) controls.set(name, []); controls.get(name).push({slider,value});
    slider.oninput = () => { levels[name] = +slider.value; for (const e of controls.get(name)) { e.slider.value=slider.value; e.value.textContent=slider.value+' %'; } api.ctl({type:'soundLevels',levels}); };
    slider.onchange = () => api.saveConfig({soundLevels:{...levels}});
  }
  document.querySelectorAll('#sndList .snd').forEach(row => attach(row.dataset.snd, row));
  document.querySelectorAll('#store [data-blk="sounds"] [data-sndplay]').forEach(b => attach(b.dataset.sndplay, b.parentElement));
  cfgReady.then(c => { levels = c.soundLevels && typeof c.soundLevels === 'object' ? {...c.soundLevels} : {}; for (const [name, list] of controls) for (const e of list) { const n = Number.isFinite(+levels[name]) && levels[name] != null ? +levels[name] : 100; e.slider.value=n; e.value.textContent=n+' %'; } api.ctl({type:'soundLevels',levels}); });
}
function drawSounds(names) {
  window.__sndNames = names;
  document.querySelectorAll('.snd').forEach(row => { const n = (names || {})[row.dataset.snd]; row.children[1].textContent = n || 'eingebaut'; row.children[1].style.color = n ? 'var(--ok)' : ''; });
  document.querySelectorAll('[data-sndst]').forEach(b => { const n = (names || {})[b.dataset.sndst]; b.textContent = n ? 'eigene Datei: ' + n : 'mitgelieferter Ton'; b.style.color = n ? 'var(--ok)' : ''; });
}
document.querySelectorAll('[data-sndplay]').forEach(b => { b.onclick = () => api.ctl({ type: 'sfxTest', name: b.dataset.sndplay }); });
document.querySelectorAll('[data-sndpick]').forEach(b => { b.onclick = async () => drawSounds(await api.soundPick(b.dataset.sndpick)); });
document.querySelectorAll('[data-sndclear]').forEach(b => { b.onclick = async () => drawSounds(await api.soundClear(b.dataset.sndclear)); });
document.querySelectorAll('[data-sndpick]').forEach(b => {      // a sound file can be dragged into the row of its sound
  const zone = b.parentElement, name = b.dataset.sndpick;
  const files = e => e.dataTransfer && [...e.dataTransfer.types].includes('Files');
  zone.addEventListener('dragover', e => { if (!files(e)) return; e.preventDefault(); e.stopPropagation(); zone.classList.add('musicDrop'); });
  zone.addEventListener('dragleave', e => { if (!zone.contains(e.relatedTarget)) zone.classList.remove('musicDrop'); });
  zone.addEventListener('drop', async e => {
    if (!files(e)) return; e.preventDefault(); e.stopPropagation(); zone.classList.remove('musicDrop');
    const f = [...e.dataTransfer.files].find(x => /\.(mp3|wav|ogg|m4a|aac|flac|opus)$/i.test(x.name)); if (!f) return;
    drawSounds(await api.soundSetData(name, f.name, new Uint8Array(await f.arrayBuffer())));
  });
});
if ($('sndOpenDir')) $('sndOpenDir').onclick = () => api.openFolder('toene');
$('santaTest').onclick = () => api.ctl({ type: 'show', kind: 'santa' });
$('cowTest').onclick = () => api.ctl({ type: 'show', kind: 'cows' });
$('cityTest').onclick = () => api.ctl({ type: 'show', kind: 'city', iso: 'DE' });
$('stTest').onclick = () => api.ctl({ type: 'doom', kind: 'station' });
$('mawTest').onclick = () => api.ctl({ type: 'doom', kind: 'maw' });
document.querySelectorAll('.snd').forEach(row => {
  const picker = row.children[2]; picker.title = 'Datei auswählen oder eine Audiodatei hierher ziehen';
  const hasFiles = e => e.dataTransfer && [...e.dataTransfer.types].includes('Files');
  row.addEventListener('dragover', e => { if (!hasFiles(e)) return; e.preventDefault(); e.stopPropagation(); row.classList.add('musicDrop'); });
  row.addEventListener('dragleave', e => { if (!row.contains(e.relatedTarget)) row.classList.remove('musicDrop'); });
  row.addEventListener('drop', async e => { if (!hasFiles(e)) return; e.preventDefault(); e.stopPropagation(); row.classList.remove('musicDrop'); const f=[...e.dataTransfer.files].find(x=>/\.(mp3|wav|ogg|m4a|aac|flac|opus)$/i.test(x.name)); if (!f) { toast('Bitte eine Audiodatei ablegen.', true); return; } try { drawSounds(await api.soundSetData(row.dataset.snd, f.name, new Uint8Array(await f.arrayBuffer()))); } catch (err) { toast('Ton konnte nicht gespeichert werden: ' + err.message, true); } });
  row.children[2].onclick = async () => drawSounds(await api.soundPick(row.dataset.snd));
  row.children[3].onclick = async () => drawSounds(await api.soundClear(row.dataset.snd));
  row.children[4].onclick = () => api.ctl({ type: 'sfxTest', name: row.dataset.snd });
});

// ================= self test before a stream =================
// Sends 30 country names in 6 seconds and checks: are they recognised, does the picture stay smooth, is there sound, is the chat connected.
let lastStatus = null, testIds = null;
$('selfTestBtn').onclick = async () => {
  const box = $('selfTest'); box.style.display = ''; box.textContent = 'Selbsttest läuft (8 Sekunden)...';
  if (demoTimer) $('demoBtn').click();
  api.ctl({ type: 'newRound' });
  await new Promise(r => setTimeout(r, 700));
  testIds = new Map(); let worst = 0, sum = 0, n = 0, level = 0;
  const probe = setInterval(() => { if (lastStatus) { worst = Math.max(worst, lastStatus.ms || 0); sum += lastStatus.ms || 0; n++; level = Math.max(level, lastStatus.level || 0); } }, 250);
  for (let i = 0; i < 30; i++) {
    const id = 't' + (++tid), name = nextDemoCountry();
    addEntry(id, 'Selbsttest ' + (i + 1), name, 'test'); testIds.set(id, null);
    api.ctl({ type: 'command', user: 'Selbsttest ' + (i + 1), uid: 'selftest-' + id, text: name, id });
    await new Promise(r => setTimeout(r, 200));
  }
  await new Promise(r => setTimeout(r, 1800));
  clearInterval(probe);
  const ok = [...testIds.values()].filter(v => v && v.startsWith('accepted:')).length, avg = n ? sum / n : 0;
  const mark = (good, text) => '<div>' + (good ? '<b class="live">&#10004;</b> ' : '<b style="color:var(--bad)">&#10008;</b> ') + text + '</div>';
  box.innerHTML = mark(ok === 30, 'Erkennung: ' + ok + ' von 30 Ländernamen erkannt')
    + mark(avg > 0 && avg < 20 && worst < 34, 'Bild: im Schnitt ' + avg.toFixed(1) + ' ms pro Bild, langsamster Wert ' + worst.toFixed(1) + ' ms (' + (avg < 20 ? 'flüssig' : avg < 34 ? 'knapp' : 'zu langsam') + ')')
    + mark(lastStatus && lastStatus.audio === 'running' && level > 0.003, 'Ton: ' + (lastStatus && lastStatus.audio === 'running' ? (level > 0.003 ? 'wird ausgegeben' : 'still (Lautstärke prüfen)') : 'Ton-System läuft nicht'))
    + mark(chatOn, 'TikTok-Chat: ' + (chatOn ? 'verbunden' : 'nicht verbunden (erst möglich, wenn du live bist)'));
  testIds = null;
  api.ctl({ type: 'newRound' });
};

// ================= statistics =================
const pad = n => String(n).padStart(2, '0');
const keyOf = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
let calMonth = new Date(); calMonth.setDate(1);
let selDay = keyOf(new Date()), days = {}, showSessions = false;
const num = n => Math.round(n).toLocaleString('de-DE');
const money = diamonds => (diamonds * (parseFloat($('rate').value) || 0)).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ' + $('currency').value;

function showView(stats) {
  $('tabChat').classList.toggle('on', !stats); $('tabStats').classList.toggle('on', stats);
  $('chatView').classList.toggle('on', !stats); $('statsView').classList.toggle('on', stats);
  $('clearLog').style.display = stats ? 'none' : '';
  if (stats) refreshStats();
}
$('tabChat').onclick = () => showView(false);
$('tabStats').onclick = () => showView(true);
$('calPrev').onclick = () => { calMonth.setMonth(calMonth.getMonth() - 1); drawCalendar(); };
$('calNext').onclick = () => { calMonth.setMonth(calMonth.getMonth() + 1); drawCalendar(); };
$('openFolder').onclick = () => api.statsOpenFolder();
$('delDay').onclick = async () => {
  const info = days[selDay];
  if (!info) { alert('Für diesen Tag ist nichts gespeichert.'); return; }
  if (!confirm('Alle Aufzeichnungen vom ' + selDay.split('-').reverse().join('.') + ' wirklich löschen?\n\n' + info.sessions + ' Runde(n) und ' + info.gifts + ' Geschenk(e) gehen dabei verloren. Das lässt sich nicht rückgängig machen.')) return;
  await api.statsDeleteDay(selDay); await refreshStats();
};
api.statsFolder().then(p => { const e = document.createElement('p'); e.className = 'hint'; e.textContent = 'Gespeichert wird pro Tag eine Datei im Ordner: ' + p; $('openFolder').closest('div').parentElement.appendChild(e); });
$('toggleSessions').onclick = () => {
  showSessions = !showSessions;
  $('sessionTable').style.display = showSessions ? '' : 'none';
  $('toggleSessions').textContent = showSessions ? 'Runden ausblenden' : 'Zuschauer pro Runde anzeigen';
};
for (const id of ['rate', 'currency']) $(id).onchange = () => { api.saveConfig({ diamondRate: parseFloat($('rate').value) || 0, currency: $('currency').value }); drawDay(); };
cfgReady.then(c => { if (c.diamondRate != null) $('rate').value = c.diamondRate; if (c.currency) $('currency').value = c.currency; });

async function refreshStats() { days = await api.statsDays(); drawCalendar(); drawDay(); drawOverview(); }
$('ovRefresh').onclick = () => { drawOverview(); drawDayEval(); };
function ovTab(day) { $('ovTabDay').classList.toggle('on', day); $('ovTabAll').classList.toggle('on', !day); $('ovDay').style.display = day ? '' : 'none'; $('overview').style.display = day ? 'none' : ''; }
$('ovTabDay').onclick = () => ovTab(true); $('ovTabAll').onclick = () => ovTab(false);
/** evaluation of the day that is clicked in the calendar */
function drawDayEval() {
  const box = $('ovDay'), sessions = ((dayData && dayData.sessions) || []).filter(s => !s.unsaved);
  if (!sessions.length) { box.innerHTML = '<div class="empty">Für diesen Tag sind keine echten LIVE-Runden gespeichert.</div>'; return; }
  const bars = (rows, fmt) => { const max = Math.max(1, ...rows.map(r => r[1])); return '<div class="bars">' + rows.map(r => '<div class="b"><span title="' + esc(r[0]) + '">' + esc(r[0]) + '</span><i style="width:' + Math.round(r[1] / max * 100) + '%"></i><em>' + fmt(r[1]) + '</em></div>').join('') + '</div>'; };
  const empty = t => '<div class="empty">' + t + '</div>', top = (o, n) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n);
  const wins = {}, pop = {}, hrs = Array.from({ length: 24 }, () => ({ r: 0, p: 0, v: 0 })), ids = new Set();
  for (const s of sessions) {
    if (s.winner) wins[s.winner] = (wins[s.winner] || 0) + 1;
    for (const [n, p] of Object.entries(s.popular || {})) pop[n] = (pop[n] || 0) + p;
    const hh = new Date(s.start).getHours(); hrs[hh].r++; hrs[hh].p += s.players || 0; hrs[hh].v += s.viewersAvg || 0;
    for (const id of s.playerIds || []) ids.add(id);
  }
  const hv = hrs.map((x, i) => [i, x]).filter(([, x]) => x.r);
  box.innerHTML = '<p class="hint" style="margin:0 0 8px">' + num(sessions.length) + ' Runden, ' + num(ids.size) + ' verschiedene Spieler an diesem Tag.</p><div class="ovGrid"><div>'
    + '<h4>Siegerländer (Siege, Top 20)</h4>' + (Object.keys(wins).length ? bars(top(wins, 20), v => num(v) + '×') : empty('Noch keine Sieger.'))
    + '<h4>Höchste Plätze: Länder nach Punkten (Top 20)</h4>' + (Object.keys(pop).length ? bars(top(pop, 20), v => num(v) + ' m') : empty('Für diesen Tag nicht aufgezeichnet.'))
    + '</div><div>'
    + '<h4>Stoßzeiten: Ø Zuschauer pro Runde</h4>' + bars(hv.map(([i, x]) => [String(i).padStart(2, '0') + ':00 Uhr  (' + x.r + ' Runden)', Math.round(x.v / x.r)]), v => num(v))
    + '<h4>Ø aktive Spieler pro Runde</h4>' + bars(hv.map(([i, x]) => [String(i).padStart(2, '0') + ':00 Uhr', Math.round(x.p / x.r * 10) / 10]), v => String(v).replace('.', ','))
    + '</div></div>';
}
async function drawOverview() {
  const o = await api.statsOverview(), box = $('overview');
  if (!o || !o.rounds) { box.innerHTML = '<div class="empty">Noch keine gespeicherten LIVE-Runden. Die Auswertung füllt sich, sobald du live warst.</div>'; return; }
  const bars = (rows, fmt) => { const max = Math.max(1, ...rows.map(r => r[1])); return '<div class="bars">' + rows.map(r => '<div class="b"><span title="' + esc(r[0]) + '">' + esc(r[0]) + '</span><i style="width:' + Math.round(r[1] / max * 100) + '%"></i><em>' + fmt(r[1]) + '</em></div>').join('') + '</div>'; };
  const empty = t => '<div class="empty">' + t + '</div>';
  const hours = o.hours.filter(h => h.rounds).map(h => [String(h.hour).padStart(2, '0') + ':00 Uhr  (' + h.rounds + ' Runden)', h.viewers]), hoursP = o.hours.filter(h => h.rounds).map(h => [String(h.hour).padStart(2, '0') + ':00 Uhr', h.players]);
  const weekLabel = k => { const [y, m, d] = k.split('-'); return 'Woche ab ' + d + '.' + m + '.'; };
  box.innerHTML = '<p class="hint" style="margin:0 0 8px">' + num(o.rounds) + ' Runden an ' + num(o.days) + ' Tagen (nur echte LIVE-Runden).</p><div class="ovGrid"><div>'
    + '<h4>Siegerländer (Siege)</h4>' + (o.winners.length ? bars(o.winners, v => num(v) + '×') : empty('Noch keine Sieger.'))
    + '<h4>Beliebteste Länder (Punkte)</h4>' + (o.popular.length ? bars(o.popular, v => num(v) + ' m') : empty('Wird ab jetzt mitgeschrieben.'))
    + '<h4>Neue Spieler pro Tag</h4>' + (o.tracked ? bars(o.newPlayers.filter(x => x.fresh != null).slice(-14).map(x => [x.day.split('-').reverse().join('.'), x.fresh]), v => num(v)) : empty('Wird ab jetzt mitgeschrieben.'))
    + '</div><div>'
    + '<h4>Stoßzeiten: Ø Zuschauer pro Runde nach Uhrzeit</h4>' + (hours.length ? bars(hours, v => num(v)) : empty('Noch keine Daten.')) + '<h4>Ø aktive Spieler pro Runde nach Uhrzeit</h4>' + (hoursP.length ? bars(hoursP, v => String(v).replace('.', ',')) : empty('Noch keine Daten.'))
    + '<h4>Geschenkgeber über alle Tage</h4>' + (o.givers.length ? bars(o.givers.map(g => [g.name, g.diamonds]), v => num(v) + ' \u{1F48E}') : empty('Noch keine Geschenke.'))
    + '</div></div>';
}
function drawCalendar() {
  $('calTitle').textContent = calMonth.toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
  const grid = $('calGrid'); grid.textContent = '';
  for (const w of ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']) { const e = document.createElement('div'); e.className = 'wd'; e.textContent = w; grid.appendChild(e); }
  const first = (calMonth.getDay() + 6) % 7, n = new Date(calMonth.getFullYear(), calMonth.getMonth() + 1, 0).getDate(), today = keyOf(new Date());
  for (let i = 0; i < first; i++) grid.appendChild(document.createElement('div'));
  for (let d = 1; d <= n; d++) {
    const key = calMonth.getFullYear() + '-' + pad(calMonth.getMonth() + 1) + '-' + pad(d), info = days[key];
    const e = document.createElement('div');
    e.className = 'd' + (info ? ' has' : '') + (key === selDay ? ' sel' : '') + (key === today ? ' today' : '');
    e.innerHTML = d + '<small>' + (info && info.diamonds ? num(info.diamonds) : '') + '</small>';
    if (info) e.onclick = () => { selDay = key; drawCalendar(); drawDay(); };
    grid.appendChild(e);
  }
}
let dayData = null;
async function drawDay() {
  dayData = await api.statsDay(selDay);
  const [y, mo, d] = selDay.split('-').map(Number);
  $('dayTitle').textContent = new Date(y, mo - 1, d).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const sessions = (dayData && dayData.sessions) || [];
  const byGift = new Map(), byUser = new Map();
  let diamonds = 0, gifts = 0, testGifts = 0, peak = 0, players = 0;
  for (const s of sessions) {
    peak = Math.max(peak, s.viewersPeak || 0); players += s.players || 0;
    for (const g of s.gifts) {
      if (g.test) { testGifts += g.count; continue; }
      const v = g.diamonds * g.count; diamonds += v; gifts += g.count;
      const a = byGift.get(g.gift) || { count: 0, diamonds: 0 }; a.count += g.count; a.diamonds += v; byGift.set(g.gift, a);
      const b = byUser.get(g.uid) || { name: g.user, count: 0, diamonds: 0 }; b.count += g.count; b.diamonds += v; b.name = g.user; byUser.set(g.uid, b);
    }
  }
  const card = (n, t) => '<div class="stat"><div class="n">' + n + '</div><div class="t">' + t + '</div></div>';
  $('daySum').innerHTML = card(num(gifts), 'Geschenke') + card(num(diamonds), 'Münzen') + card(money(diamonds), 'Geschätzter Wert')
    + card(num(sessions.length), 'Runden' + (sessions.some(s => s.unsaved) ? ' (davon ' + sessions.filter(s => s.unsaved).length + ' Test)' : '')) + card(num(peak), 'Höchste Zuschauerzahl') + card(num(players), 'Aktive Spieler (alle Runden)');
  const table = (head, rows, empty) => rows.length ? '<table><tr>' + head.map(h => '<th' + (h[1] ? ' class="r"' : '') + '>' + h[0] + '</th>').join('') + '</tr>'
    + rows.map(r => '<tr>' + r.map((c, i) => '<td' + (head[i][1] ? ' class="r"' : '') + '>' + c + '</td>').join('') + '</tr>').join('') + '</table>' : '<div class="empty">' + empty + '</div>';
  $('giftTable').innerHTML = table([['Geschenk'], ['Anzahl', 1], ['Münzen', 1], ['Wert', 1]],
    [...byGift].sort((a, b) => b[1].diamonds - a[1].diamonds).map(([name, a]) => [esc(name), num(a.count), num(a.diamonds), money(a.diamonds)]),
    'An diesem Tag gab es keine echten Geschenke.' + (testGifts ? ' (' + testGifts + ' Test-Geschenke werden nicht mitgerechnet und nicht gespeichert.)' : ''));
  drawDayEval();
  $('giverTable').innerHTML = table([['Zuschauer'], ['Geschenke', 1], ['Münzen', 1], ['Wert', 1]],
    [...byUser.values()].sort((a, b) => b.diamonds - a.diamonds).map(a => [esc(a.name), num(a.count), num(a.diamonds), money(a.diamonds)]),
    'Niemand hat an diesem Tag geschenkt.');
  const time = t => new Date(t).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  $('sessionTable').innerHTML = table([['Start'], ['Art'], ['Dauer', 1], ['Zuschauer Spitze', 1], ['Zuschauer Schnitt', 1], ['Aktive Spieler', 1], ['Nachrichten', 1], ['Siegerland'], ['Münzen', 1]],
    sessions.map(s => [time(s.start), s.unsaved ? '<span class="chip warn">Test, nicht gespeichert</span>' : s.live ? '<span class="chip ok">LIVE</span>' : '<span class="chip idle">ältere Aufzeichnung</span>', mmss(s.lengthSec), num(s.viewersPeak || 0), num(s.viewersAvg || 0), num(s.players || 0), num(s.messages || 0),
      esc(s.winner || '-'), num(s.gifts.reduce((a, g) => a + (g.test ? 0 : g.diamonds * g.count), 0))]),
    'Für diesen Tag sind keine Runden gespeichert.');
}

// ================= placement of the texts (presets) =================
let layEditing = false, layCur = {}, layPresets = [];
function migrateWordLayout(layout) { const out = JSON.parse(JSON.stringify(layout || {})); if (out.word) { if (!out.letsGo) out.letsGo = { ...out.word }; if (!out.gameOver) out.gameOver = { ...out.word }; delete out.word; } return out; }
function layOn(on) {
  layEditing = on; $('layBtn').textContent = on ? 'Fertig' : 'Verschieben starten';
  api.ctl(editMsg(on));
}
function movList() { return LAY_ITEMS.filter(i => i[2] === lvScene && movSel[i[0]]).map(i => i[0]); }
function editMsg(on) { return { type: 'layoutEdit', on, scene: $('layScene').value, only: movList() }; }
$('layBtn').onclick = () => layOn(!layEditing);
function useLayout(l, info) { layCur = migrateWordLayout(l); api.saveConfig({ layout: layCur }); api.ctl({ type: 'layout', layout: layCur }); $('layInfo').textContent = info; if (layEditing) api.ctl(editMsg(true)); }
$('layReset').onclick = () => { if (confirm('Alle Einblendungen an ihre ursprüngliche Stelle und Größe zurücksetzen?')) useLayout({}, 'Alles zurückgesetzt.'); };
function drawPresets() {
  const box = $('layPresets'); box.textContent = '';
  for (let i = 0; i < 5; i++) {
    const p = layPresets[i];
    const row = document.createElement('div'); row.className = 'row'; row.style.marginTop = '6px';
    row.innerHTML = '<input type="text"><button class="sec" style="margin:0">Speichern</button><button class="sec" style="margin:0">Laden</button>';
    const [name, save, load] = row.children;
    name.value = p ? p.name : ''; name.placeholder = 'Preset ' + (i + 1) + (p ? '' : ' (leer)'); name.style.flex = '1';
    load.disabled = !p;
    save.onclick = () => {
      if (p && !confirm('Preset „' + p.name + '“ mit der jetzigen Anordnung überschreiben?')) return;
      layPresets[i] = { name: name.value.trim() || 'Preset ' + (i + 1), layout: JSON.parse(JSON.stringify(layCur)), saved: new Date().toISOString() };
      api.saveConfig({ layoutPresets: layPresets }); drawPresets(); $('layInfo').textContent = 'Gespeichert als „' + layPresets[i].name + '“.';
    };
    load.onclick = () => useLayout(p.layout, '„' + p.name + '“ geladen.');
    name.onchange = () => { if (layPresets[i]) { layPresets[i].name = name.value.trim() || layPresets[i].name; api.saveConfig({ layoutPresets: layPresets }); } };
    box.appendChild(row);
  }
}
cfgReady.then(c => { layCur = migrateWordLayout(c.layout); layPresets = Array.isArray(c.layoutPresets) ? c.layoutPresets.map(p => p && ({ ...p, layout: migrateWordLayout(p.layout) })) : []; if (JSON.stringify(layCur) !== JSON.stringify(c.layout || {}) || JSON.stringify(layPresets) !== JSON.stringify(c.layoutPresets || [])) api.saveConfig({ layout: layCur, layoutPresets: layPresets }); api.ctl({ type: 'layout', layout: layCur }); drawPresets(); });


// ================= which overlays are shown (mini tabs) =================
const LAY_SCENES = [['play', 'Spielansicht'], ['events', 'Einblendungen'], ['results', 'Endbild']];
const LAY_ITEMS = [
  ['head', 'Hinweis-Text: Ländername im Chat eintippen', 'play'], ['timer', 'Timer', 'play'], ['hurry', 'HURRY UP', 'play'], ['rank', 'Top Countries', 'play'], ['x2', 'Doppelte Punkte', 'play'], ['duel', 'Duell-Balken', 'play'],
  ['howto', 'How to Play', 'play'], ['banner', 'Einblendung (New Leader u. a.)', 'play'], ['letsGo', "LET'S GO", 'play'], ['gameOver', 'GAME OVER', 'play'],
  ['bnCombo', 'Combo Breaker', 'events'], ['bnThanks', 'Dank für Geschenke', 'events'], ['bnDouble', 'Letzte 30 Sekunden', 'events'], ['monbar', 'MON-Balken', 'events'], ['wheel', 'Glücksrad', 'events'],
  ['timerNext', 'Timer nächste Runde', 'results'], ['num', 'Große Countdown-Zahl', 'results'], ['rsTitle', 'ROUND OVER', 'results'], ['rsWinner', 'Gewinner-Leiste', 'results'], ['rsSub', 'Überschrift der Liste', 'results'],
  ['rsList', 'Länderliste', 'results'], ['pod', 'Podest', 'results'], ['rsChamp', 'Sieger-Name unten', 'results'], ['trophy', '3D-Land', 'results'], ['flag', 'Flagge', 'results']
];
let layHidden = {}, lvScene = 'play', movSel = {};
function drawLayVis() {
  const tabsEl = $('lvTabs'), list = $('lvList'); tabsEl.textContent = ''; list.textContent = '';
  for (const [sc, name] of LAY_SCENES) {
    const off = LAY_ITEMS.filter(i => i[2] === sc && layHidden[i[0]]).length;
    const b = document.createElement('button'); b.className = 'sec' + (sc === lvScene ? ' on' : ''); b.textContent = name + (off ? ' (' + off + ' aus)' : '');
    b.onclick = () => { lvScene = sc; $('layScene').value = sc; if (layEditing) api.ctl(editMsg(true)); drawLayVis(); }; tabsEl.appendChild(b);
  }
  for (const [k, name, sc] of LAY_ITEMS) {
    if (sc !== lvScene) continue;
    const row = document.createElement('div'); row.className = 'lvRow';
    const l1 = document.createElement('label'); l1.className = 'sw nm'; const c = document.createElement('input'); c.type = 'checkbox'; c.checked = !layHidden[k];
    c.onchange = () => { if (c.checked) delete layHidden[k]; else layHidden[k] = true; api.saveConfig({ layHidden }); api.ctl({ type: 'layoutHidden', hidden: layHidden }); drawLayVis(); };
    { const tr = document.createElement('span'); tr.className = 'tr'; tr.appendChild(document.createElement('i')); const em = document.createElement('em'); em.textContent = name; l1.append(c, tr, em); }
    row.append(l1); list.appendChild(row);
  }
}
$('lvAll').onclick = () => { for (const i of LAY_ITEMS) if (i[2] === lvScene) movSel[i[0]] = true; if (layEditing) api.ctl(editMsg(true)); drawLayVis(); };
$('lvNone').onclick = () => { for (const i of LAY_ITEMS) if (i[2] === lvScene) delete movSel[i[0]]; if (layEditing) api.ctl(editMsg(true)); drawLayVis(); };
cfgReady.then(c => { layHidden = c.layHidden && typeof c.layHidden === 'object' ? { ...c.layHidden } : {}; if (Object.hasOwn(layHidden, 'word')) { const old = !!layHidden.word; if (!Object.hasOwn(layHidden, 'letsGo')) layHidden.letsGo = old; if (!Object.hasOwn(layHidden, 'gameOver')) layHidden.gameOver = old; delete layHidden.word; api.saveConfig({ layHidden }); api.ctl({ type: 'layoutHidden', hidden: layHidden }); } drawLayVis(); });
drawLayVis();

// ================= editor for pictures and monster files =================
const PIC_NAMES = [['astronaut', 'Astronaut mit Skelett'], ['cat_head', 'Katzenkopf'], ['cat_paw', 'Katzentatze'], ['alien', 'Alien (Reihe oben)'], ['invader', 'Pixel-Alien (Reihe unten)'], ['ufo', 'UFO (entführt die Kuh)'], ['ufo_drop', 'UFO (wirft die Kühe ab)'], ['cow', 'Kuh'], ['santa', 'Weihnachtsmann mit Schlitten'], ['satellite', 'Satellit (kreist um den Globus)'], ['hero', 'Superheld (Bild fliegt nach rechts, Faust vorn)'], ['title', 'Titelbild (Spielstart)'], ['ending', 'Abschlussbild (Spielende)']];
let extraScale = {};      // size per picture in percent (100 = as before)
const esFac = () => Object.fromEntries(Object.entries(extraScale).map(([k, v]) => [k, v / 100]));      // the game wants factors
cfgReady.then(c => { extraScale = c.extraScale && typeof c.extraScale === 'object' ? c.extraScale : {}; api.ctl({ type: 'opts', extraScale: esFac() }); });
function scaleRow(card, key) {
  const w = document.createElement('div'); w.innerHTML = '<span></span><input type="range" min="20" max="300" step="5">';
  const r = w.querySelector('input'), s = w.querySelector('span'), upd = () => { s.textContent = 'Größe im Spiel: ' + r.value + ' %'; };
  r.value = extraScale[key] || 100; upd();
  r.oninput = () => { upd(); extraScale[key] = +r.value; if (extraScale[key] === 100) delete extraScale[key]; api.saveConfig({ extraScale }); api.ctl({ type: 'opts', extraScale: esFac() }); };
  card.appendChild(w);
}
/** the sounds that belong to a picture: the card in the picture editor has a note button that jumps to the setting (tab with the block "Eigene Töne", the right sound row lights up and has a button back to the picture) and a play button for each sound */
const PIC_MOTHER = { go: 'ufofly', play: [['ufofly', 'Einflug'], ['cowsnd', 'Kühe']] };
const PIC_CAT = { go: 'catsnd', play: [['catsnd', 'Miau']] };
const PIC_SOUNDS = { ufo_drop: PIC_MOTHER, cow: PIC_MOTHER, santa: { go: 'santasnd', play: [['santasnd', 'Ton']] }, cat_head: PIC_CAT, cat_paw: PIC_CAT };
function showTab(id) { activeTab = id; tabbar.querySelectorAll('.tb[data-tab]').forEach(x => x.classList.toggle('on', x.dataset.tab === id)); panes.querySelectorAll('.pane').forEach(x => x.classList.toggle('on', x.dataset.tab === id)); saveTabs(); }
function flash(el) { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 2600); }
/** switches to the tab with the block "Eigene Töne", opens block and group and lets the row of the sound light up; a button in that row leads back to the picture */
function gotoSound(key, fromName) {
  const blk = openBlock('sounds', false); if (!blk) return;
  const btn = blk.querySelector('[data-sndplay="' + key + '"]'), target = btn ? btn.closest('.row') : blk.querySelector('.snd[data-snd="' + key + '"]'); if (!target) return;
  const det = target.closest('details'); if (det) det.open = true;
  document.querySelectorAll('.backbtn').forEach(x => x.remove());
  const back = document.createElement('button'); back.type = 'button'; back.className = 'sec backbtn'; back.textContent = '\u21A9 zurück zum Bild';
  back.onclick = () => { if (!openBlock('picedit', false)) return; setTimeout(() => { const card = document.querySelector('.pic[data-name="' + fromName + '"]'); if (card) { card.scrollIntoView({ block: 'center' }); flash(card); } }, 60); back.remove(); };
  target.appendChild(back); setTimeout(() => { target.scrollIntoView({ block: 'center' }); flash(target); }, 60);
}
// ---- extra sounds of the pictures: any number, each with its own delay; shown in the card of the picture and in the block "Eigene Töne" (the same list) ----
const EVENT_PICS = ['astronaut', 'cat_head', 'cat_paw', 'alien', 'invader', 'ufo', 'ufo_drop', 'cow', 'santa', 'hero'];      // pictures of an appearance in the game (the satellite orbits all the time, title and ending pictures are covers)
let picSnds = {};
const picTitle = p => { if (p.startsWith('custom:')) return 'Eigenes Bild: ' + p.slice(7); const f = PIC_NAMES.find(x => x[0] === p); return f ? f[1] : p; };
async function refreshPicSnds() { try { picSnds = (await api.picSoundList()) || {}; } catch (e) { picSnds = {}; } renderPicSnds(); }
function picSndRow(pic, e, group) {
  const r = document.createElement('div'); r.className = 'xr';
  if (group) { const pt = document.createElement('span'); pt.className = 'pt'; pt.textContent = picTitle(pic); r.appendChild(pt); }
  const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = e.name; nm.title = e.name; r.appendChild(nm);
  const l1 = document.createElement('span'); l1.textContent = 'startet nach'; const inp = document.createElement('input'); inp.type = 'number'; inp.min = '0'; inp.max = '120'; inp.step = '0.1'; inp.value = String(e.delay || 0); const l2 = document.createElement('span'); l2.textContent = 's';
  inp.title = 'Sekunden nach dem Beginn des Auftritts dieses Bildes im Spiel';
  inp.onchange = async () => { picSnds = await api.picSoundDelay(pic, e.id, inp.value); renderPicSnds(); };
  const pl = document.createElement('button'); pl.type = 'button'; pl.className = 'sec'; pl.textContent = '▶'; pl.title = 'Diesen Ton jetzt abspielen'; pl.onclick = () => api.ctl({ type: 'sfxTest', name: 'ps_' + e.id });
  const rm = document.createElement('button'); rm.type = 'button'; rm.className = 'sec'; rm.textContent = '✕'; rm.title = 'Diesen Ton entfernen'; rm.onclick = async () => { if (confirm('\u201E' + e.name + '\u201C von diesem Bild entfernen?')) { picSnds = await api.picSoundRemove(pic, e.id); renderPicSnds(); } };
  r.append(l1, inp, l2, pl, rm);
  if (group) { const back = document.createElement('button'); back.type = 'button'; back.className = 'sec'; back.textContent = '\u21A9 zum Bild'; back.title = 'Springt zur Karte dieses Bildes im Bilder-Editor'; back.onclick = () => jumpToPic(pic); r.appendChild(back); }
  return r;
}
function jumpToPic(pic) {
  if (!openBlock('picedit', false)) return;
  setTimeout(() => { const card = [...document.querySelectorAll('.pic')].find(c => c.dataset.name === pic); if (card) { card.scrollIntoView({ block: 'center' }); flash(card); } }, 80);
}
function renderPicSnds() {
  document.querySelectorAll('.xsnd-list').forEach(box => { box.textContent = ''; for (const e of picSnds[box.dataset.pic] || []) box.appendChild(picSndRow(box.dataset.pic, e, false)); });
  const g = $('picSndGroup'); if (!g) return; g.textContent = '';
  const all = Object.entries(picSnds).filter(([, l]) => l && l.length), n = all.reduce((s, [, l]) => s + l.length, 0);
  const det = document.createElement('details'); det.className = 'sg'; det.open = n > 0; const sm = document.createElement('summary'); sm.textContent = 'Zusätzliche Töne zu Bildern (' + n + ')'; det.appendChild(sm);
  if (!n) { const h = document.createElement('p'); h.className = 'hint'; h.textContent = 'Noch keine. Im Bilder-Editor bei einem Bild auf „+ Ton hinzufügen“ klicken: Datei wählen und einstellen, wie viele Sekunden nach dem Auftritt des Bildes der Ton starten soll.'; det.appendChild(h); }
  const list = document.createElement('div'); list.className = 'xsnd-list';
  for (const [pic, l] of all) for (const e of l) list.appendChild(picSndRow(pic, e, true));
  det.appendChild(list); g.appendChild(det);
}
function soundRows(card, name) {
  const def = PIC_SOUNDS[name], custom = name.startsWith('custom:'), ev = custom || EVENT_PICS.includes(name); if (!def && !ev) return;
  if (custom) card.dataset.name = name;
  const box = document.createElement('div'); box.className = 'picsnd';
  if (def) {
    const row = document.createElement('div'); row.className = 'r';
    const go = document.createElement('button'); go.type = 'button'; go.className = 'sec nt'; go.textContent = '♪ Ton einstellen'; go.title = 'Springt zu den Einstellungen dieses Tons (Block „Eigene Töne“); dort führt ein Knopf wieder zurück zum Bild';
    go.onclick = () => gotoSound(def.go, name); row.appendChild(go);
    for (const [key, label] of def.play) { const b = document.createElement('button'); b.type = 'button'; b.className = 'sec'; b.textContent = '▶ ' + label; b.title = 'Diesen Ton jetzt abspielen'; b.onclick = () => api.ctl({ type: 'sfxTest', name: key }); row.appendChild(b); }
    box.appendChild(row);
  }
  if (ev) {
    const x = document.createElement('div'); x.className = 'xsnd-box';
    const add = document.createElement('button'); add.type = 'button'; add.className = 'sec'; add.textContent = '+ Ton hinzufügen'; add.title = 'Einen weiteren Ton zu diesem Bild: er startet einige Sekunden nach dem Auftritt des Bildes im Spiel (die Zeit stellst du danach ein)';
    add.onclick = async () => { picSnds = await api.picSoundAdd(name); renderPicSnds(); };
    const list = document.createElement('div'); list.className = 'xsnd-list'; list.dataset.pic = name; x.append(add, list);
    const files = e => e.dataTransfer && [...e.dataTransfer.types].includes('Files');
    x.addEventListener('dragover', e => { if (!files(e)) return; e.preventDefault(); e.stopPropagation(); x.classList.add('musicDrop'); });
    x.addEventListener('dragleave', e => { if (!x.contains(e.relatedTarget)) x.classList.remove('musicDrop'); });
    x.addEventListener('drop', async e => { if (!files(e)) return; e.preventDefault(); e.stopPropagation(); x.classList.remove('musicDrop'); for (const f of [...e.dataTransfer.files]) if (/\.(mp3|wav|ogg|m4a|aac|flac|opus)$/i.test(f.name)) picSnds = await api.picSoundAddData(name, f.name, new Uint8Array(await f.arrayBuffer())); renderPicSnds(); });
    box.appendChild(x);
  }
  card.appendChild(box); renderPicSnds();
}
/** cards with picture, Replace / Original / Folder (and the size slider): used for the game pictures and for the wheel icons */
async function fillCards(grid, names, o = {}) {
  for (const [name, title] of names) {
    const svg = await api.extraGet(name), card = document.createElement('div'); card.className = 'pic';
    card.innerHTML = '<div class="th"></div><b></b><br><button class="sec">Ersetzen...</button><button class="sec">Original</button><button class="sec">Ordner</button>' + (o.show ? '<button class="sec">Im Spiel zeigen</button>' : ''); card.dataset.name = name;
    card.querySelector('b').textContent = title;
    if (svg) { const im = document.createElement('img'); im.src = svg; card.querySelector('.th').appendChild(im); } else if (WHEEL_PREV[name.replace(/^w_/, '')]) { const im = document.createElement('img'); im.src = WHEEL_PREV[name.replace(/^w_/, '')]; im.title = 'das gezeichnete Original-Symbol'; card.querySelector('.th').appendChild(im); } else card.querySelector('.th').textContent = o.none || 'kein Bild';
    const [rb, ob, fb, sb] = card.querySelectorAll('button'); fb.classList.add('ord');
    if (o.heart) {      // a small heart behind the folder button: filled = this cloud is shown in the game, empty = it is not
      const key = name.replace(/^cloud_/, ''), hb = document.createElement('button'); hb.type = 'button'; hb.className = 'hrt'; hb.dataset.cl = key;
      const upd = () => { const on = !cloudOff.has(key); hb.textContent = on ? '\u2665' : '\u2661'; hb.classList.toggle('off', !on); hb.title = on ? 'Diese Wolke wird im Spiel angezeigt (Klick: ausschalten)' : 'Diese Wolke wird NICHT angezeigt (Klick: einschalten)'; };
      hb.onclick = () => { if (cloudOff.has(key)) cloudOff.delete(key); else cloudOff.add(key); api.saveConfig({ cloudOff: [...cloudOff] }); api.ctl({ type: 'cloudOff', list: [...cloudOff] }); upd(); };
      upd(); fb.after(hb);
    }
    if (o.del) {      // delete a cloud completely: from the game and from the disk
      const key = name.replace(/^cloud_/, ''), db = document.createElement('button'); db.type = 'button'; db.className = 'sec'; db.textContent = 'Löschen'; db.title = 'Diese Wolke komplett löschen (aus dem Spiel und von der Festplatte)';
      db.onclick = async () => { if (!confirm('Wolke „' + title + '“ komplett löschen?\n\nSie wird aus dem Spiel entfernt und die Datei von der Festplatte gelöscht. Das lässt sich nicht rückgängig machen.')) return; await api.cloudDel(name); delete extraScale[name]; cloudOff.delete(key); api.saveConfig({ extraScale, cloudOff: [...cloudOff] }); api.ctl({ type: 'opts', extraScale: esFac() }); api.ctl({ type: 'reloadExtras' }); drawPicEdit(); };
      (card.querySelector('.hrt') || fb).after(db);
      if (!CLOUD_DEF[key]) ob.style.display = 'none';      // an own cloud has no original to go back to
    } fb.onclick = () => api.showFile('builtin', name); if (sb) sb.onclick = () => api.ctl({ type: 'showExtra', name }); if (o.scale) { scaleRow(card, name); soundRows(card, name); }
    rb.onclick = async () => { if (await api.extraReplace(name)) { api.ctl({ type: 'reloadExtras' }); drawPicEdit(); drawWheelIcons(); } };
    ob.onclick = async () => { if (await api.extraRestore(name)) { api.ctl({ type: 'reloadExtras' }); drawPicEdit(); drawWheelIcons(); } };
    grid.appendChild(card);
  }
}
const CLOUD_DEF = { heart: 'Herz', star: 'Stern', cat: 'Katze', rabbit: 'Hase', fish: 'Fisch', smiley: 'Smiley', moon: 'Mond', paw: 'Pfote' };      // the eight clouds that come with the program (all others are the user's own)
let CLOUD_PICS = [];
let cloudOff = new Set();      // the clouds switched off with the heart icon (names without cloud_)
cfgReady.then(c => { cloudOff = new Set(Array.isArray(c.cloudOff) ? c.cloudOff : []); api.ctl({ type: 'cloudOff', list: [...cloudOff] }); document.querySelectorAll('.hrt[data-cl]').forEach(b => { const on = !cloudOff.has(b.dataset.cl); b.textContent = on ? '\u2665' : '\u2661'; b.classList.toggle('off', !on); }); });
let WHEEL_PREV = {};      // the drawn originals of the wheel icons (sent by the game)
const WHEEL_PICS = [['w_kraken', 'Auge mit Tentakeln'], ['w_golem', 'Golem'], ['w_worm', 'Riesenwurm'], ['w_maw', 'Schlund'], ['w_frost', 'Frost-Kristallwesen'], ['w_meteor', 'Meteor'], ['w_station', 'Death Star'], ['w_hero', 'Superheld'], ['w_cat', 'Lucky Cat']];
async function drawWheelIcons() { const g = $('wiGrid'); if (!g) return; g.textContent = ''; await fillCards(g, WHEEL_PICS, { none: 'gezeichnetes Symbol' }); }
async function drawPicEdit() {
  const built = $('picBuilt'); built.textContent = ''; const grid = document.createElement('div'); grid.className = 'pics'; built.appendChild(grid);
  await fillCards(grid, PIC_NAMES, { show: true, scale: true, none: 'kein Bild' });
  const cu = $('picCustom'); cu.textContent = ''; const list = await api.extraCustom();
  if (!list.length) cu.innerHTML = '<span class="hint">Noch keine eigenen Bilder.</span>';
  for (const it of list) {
    const card = document.createElement('div'); card.className = 'pic'; card.innerHTML = '<div class="th"><img></div><span></span><br><button class="sec">Entfernen</button><button class="sec">Ordner</button><button class="sec">Im Spiel zeigen</button>'; card.dataset.name = it.file;
    card.querySelector('img').src = it.url; card.querySelector('span').textContent = it.file;
    card.querySelectorAll('button')[1].classList.add('ord'); card.querySelectorAll('button')[1].onclick = () => api.showFile('custom', it.file); card.querySelectorAll('button')[2].onclick = () => api.ctl({ type: 'showExtra', name: it.file }); scaleRow(card, it.file);
    soundRows(card, 'custom:' + it.file);
    card.querySelector('button').onclick = async () => { if (confirm('„' + it.file + '“ aus dem Ordner entfernen?')) { await api.extraDel(it.file); api.ctl({ type: 'reloadExtras' }); drawPicEdit(); } };
    cu.appendChild(card);
  }
  const cg = $('cloudPics'); if (cg) { cg.textContent = ''; let cn = []; try { cn = api.cloudList ? (await api.cloudList() || []) : Object.keys(CLOUD_DEF); } catch (e) { /* no list */ } CLOUD_PICS = cn.map(n => ['cloud_' + n, 'Wolke: ' + (CLOUD_DEF[n] || n)]); if (!cn.length) cg.innerHTML = '<span class="hint">Keine Wolken vorhanden: mit „Wolke hinzufügen...“ eine neue anlegen.</span>'; await fillCards(cg, CLOUD_PICS, { none: 'gezeichnete Wolke', heart: true, scale: true, del: true }); }
}
$('picAdd').onclick = async () => { if (await api.extraAdd()) { api.ctl({ type: 'reloadExtras' }); drawPicEdit(); } };
$('picOpenCustom').onclick = () => api.openFolder('custom');
drawPicEdit(); drawWheelIcons(); refreshPicSnds();

// ---- the three films of the maw's head: single pictures or one animated file become one sheet of pictures (webp with alpha) that the game cuts up ----
(() => {
  const box = $('mawClips'); if (!box || !api.mawGet) return;
  const CL = [['lauern', 'Lauern (Schleife)', 'Original: 40 Bilder, 20 pro Sekunde'], ['fauchen', 'Fauchen (einmal)', 'Original: 40 Bilder, 20 pro Sekunde'], ['saugen', 'Saugen (Schleife)', 'Original: 40 Bilder, 20 pro Sekunde']];
  const DEF = { lauern: 'assets/models/maw_head.webp', fauchen: 'assets/models/maw_fauchen.webp', saugen: 'assets/models/maw_saugen.webp' };
  let pickFor = '';
  const cards = {};
  for (const [id, title, orig] of CL) {
    const c = document.createElement('div'); c.className = 'pic'; c.style.width = '230px';
    c.innerHTML = '<div class="th" style="height:120px"><img style="max-height:120px"></div><b></b><br><span class="hint inf"></span><br><button class="sec">Film wählen...</button><button class="sec">Original</button><button class="sec">Im Spiel zeigen</button><div style="margin-top:4px">Bilder pro Sekunde <input type="number" min="1" max="60" value="20" style="width:56px"></div>';
    c.querySelector('b').textContent = title; box.appendChild(c); cards[id] = { c, img: c.querySelector('img'), inf: c.querySelector('.inf'), fps: c.querySelector('input'), orig };
    const [pb, ob, sb] = c.querySelectorAll('button');
    pb.onclick = () => { pickFor = id; $('mawFiles').click(); };
    ob.onclick = async () => { await api.mawRestore(id); api.ctl({ type: 'reloadExtras' }); show(id); };
    sb.onclick = () => api.ctl({ type: 'doom', kind: 'maw' });
    cards[id].fps.onchange = async () => { const m = await api.mawGet(id); if (!m) return; const fps = Math.max(1, Math.min(60, +cards[id].fps.value || 20)); const r = await fetch(m.url); await api.mawSet(id, new Uint8Array(await (await r.blob()).arrayBuffer()), { n: m.n, cols: m.cols, rows: m.rows, fps }); api.ctl({ type: 'reloadExtras' }); show(id); };
  }
  const show = async id => { const k = cards[id], m = await api.mawGet(id); k.img.src = m ? m.url : DEF[id]; k.inf.textContent = m ? 'Eigener Film: ' + m.n + ' Bilder, ' + m.fps + ' pro Sekunde' : k.orig; if (m) k.fps.value = m.fps; };
  const same = (a, b) => { let d = 0; for (let i = 0; i < a.length; i += 4) d += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) + Math.abs(a[i + 3] - b[i + 3]); return d / (a.length / 4) < 0.5; };
  async function frames(files) {
    const out = []; const one = files.length === 1 ? files[0] : null;
    if (one && typeof ImageDecoder !== 'undefined' && /\.(webp|png|gif)$/i.test(one.name)) {
      try {
        const dec = new ImageDecoder({ data: await one.arrayBuffer(), type: one.type || 'image/' + one.name.split('.').pop().toLowerCase() }); await dec.tracks.ready;
        const n = dec.tracks.selectedTrack.frameCount; if (n > 1) { let ms = 0; for (let i = 0; i < n; i++) { const r = await dec.decode({ frameIndex: i }); out.push(await createImageBitmap(r.image)); ms += (r.image.duration || 0) / 1000; r.image.close(); } out.fps = ms > 0 ? Math.round(1000 * n / ms) : 0; return out; }
      } catch (e) { /* not animated or not readable: falls through */ }
    }
    const sorted = [...files].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    for (const f of sorted) out.push(await createImageBitmap(f)); out.fps = 0; return out;
  }
  $('mawFiles').onchange = async () => {
    const id = pickFor, files = [...$('mawFiles').files]; $('mawFiles').value = ''; if (!files.length || !cards[id]) return;
    const info = cards[id].inf; info.textContent = 'Bilder werden zusammengesetzt ...';
    try {
      let fr = await frames(files); if (fr.length < 2) { info.textContent = 'Zu wenige Bilder: für einen Film braucht es mindestens zwei.'; return; }
      if (fr.length > 200) fr = fr.slice(0, 200);
      const W0 = fr[0].width, H0 = fr[0].height, mx = +$('mawSize').value || 384, k = Math.min(1, mx / Math.max(W0, H0));
      let fw = Math.max(16, Math.round(W0 * k)), fh = Math.max(16, Math.round(H0 * k));
      const grid = n => { const c = Math.max(1, Math.ceil(Math.sqrt(n * fh / fw))); return [c, Math.ceil(n / c)]; };
      // a loop whose last picture equals the first one would stand still for a moment: that picture is left out (only for the loops)
      if (id !== 'fauchen') { const probe = fr.slice(0, 1).concat(fr.slice(-1)).map(b => { const c = document.createElement('canvas'); c.width = 64; c.height = 64; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(b, 0, 0, 64, 64); return x.getImageData(0, 0, 64, 64).data; }); if (same(probe[0], probe[1])) fr.pop(); }
      let [cols, rows] = grid(fr.length); while (cols * fw > 4096 || rows * fh > 4096) { fw = Math.floor(fw * 0.9); fh = Math.floor(fh * 0.9); [cols, rows] = grid(fr.length); }
      const cv = document.createElement('canvas'); cv.width = cols * fw; cv.height = rows * fh; const cx = cv.getContext('2d'); cx.imageSmoothingQuality = 'high';
      fr.forEach((b, i) => cx.drawImage(b, (i % cols) * fw, Math.floor(i / cols) * fh, fw, fh));
      const blob = await new Promise(r => cv.toBlob(r, 'image/webp', 0.9)); if (!blob) throw new Error('webp');
      const fps = fr.fps || +cards[id].fps.value || 20; if (fr.fps) cards[id].fps.value = fps;
      if (await api.mawSet(id, new Uint8Array(await blob.arrayBuffer()), { n: fr.length, cols, rows, fps })) api.ctl({ type: 'reloadExtras' });
      await show(id); info.textContent += ' · ' + fw + ' × ' + fh + ' pro Bild, ' + Math.round(blob.size / 1024) + ' KB';
    } catch (e) { info.textContent = 'Das hat nicht geklappt (' + (e && e.message || e) + '). Bitte PNG- oder WebP-Bilder mit Alpha verwenden.'; }
  };
  for (const [id] of CL) show(id);
})();

// ---- drag a picture onto the window: onto a card = replaces that picture, anywhere else in the editor = new own picture ----
window.addEventListener('dragover', e => e.preventDefault()); window.addEventListener('drop', e => e.preventDefault());
(() => {
  const blk = blockEls.get('picedit'); if (!blk) return;
  const names = new Set(PIC_NAMES.map(p => p[0]));
  blk.addEventListener('dragover', e => { e.preventDefault(); document.querySelectorAll('.pic.drop').forEach(x => x.classList.remove('drop')); const cd = e.target.closest && e.target.closest('.pic'); if (cd && names.has(cd.dataset.name)) cd.classList.add('drop'); });
  blk.addEventListener('dragleave', e => { if (!blk.contains(e.relatedTarget)) document.querySelectorAll('.pic.drop').forEach(x => x.classList.remove('drop')); });
  blk.addEventListener('drop', async e => {
    e.preventDefault(); const cd = e.target.closest && e.target.closest('.pic'); document.querySelectorAll('.pic.drop').forEach(x => x.classList.remove('drop'));
    let ok = 0;
    for (const f of [...e.dataTransfer.files]) {
      const m = /\.(svg|png|jpe?g|webp)$/i.exec(f.name); if (!m) { wrongKind(f, 'ein Bild (PNG, JPG, WebP, SVG)'); continue; }
      const bytes = new Uint8Array(await f.arrayBuffer());
      if (cd && names.has(cd.dataset.name)) { if (await api.extraReplaceData(cd.dataset.name, m[1].toLowerCase(), bytes)) ok++; break; }
      if (await api.extraAddData(f.name, bytes)) ok++;
    }
    if (ok) { api.ctl({ type: 'reloadExtras' }); drawPicEdit(); }
  });
})();

// drag PNGs into the cloud block: onto a cloud = replaces that cloud, anywhere else in the block = new clouds
(() => {
  const blk = blockEls.get('cloudpics'); if (!blk) return;
  const isCard = cd => cd && /^cloud_/.test(cd.dataset.name || '');
  blk.addEventListener('dragover', e => { e.preventDefault(); document.querySelectorAll('.pic.drop').forEach(x => x.classList.remove('drop')); const cd = e.target.closest && e.target.closest('.pic'); if (isCard(cd)) cd.classList.add('drop'); });
  blk.addEventListener('dragleave', e => { if (!blk.contains(e.relatedTarget)) document.querySelectorAll('.pic.drop').forEach(x => x.classList.remove('drop')); });
  blk.addEventListener('drop', async e => {
    e.preventDefault(); const cd = e.target.closest && e.target.closest('.pic'); document.querySelectorAll('.pic.drop').forEach(x => x.classList.remove('drop'));
    let ok = 0;
    for (const f of [...e.dataTransfer.files]) {
      const m = /\.(png|jpe?g|webp)$/i.exec(f.name); if (!m) { wrongKind(f, 'ein Bild (PNG, JPG, WebP)'); continue; } const bytes = new Uint8Array(await f.arrayBuffer());
      if (isCard(cd)) { if (await api.extraReplaceData(cd.dataset.name, m[1].toLowerCase(), bytes)) ok++; break; }
      if (await api.cloudAddData(f.name, bytes)) ok++;
    }
    if (ok) { api.ctl({ type: 'reloadExtras' }); drawPicEdit(); }
  });
  if ($('cloudAdd')) $('cloudAdd').onclick = async () => { if (await api.cloudAdd()) { api.ctl({ type: 'reloadExtras' }); drawPicEdit(); } };
  if ($('cloudOpen')) $('cloudOpen').onclick = () => api.openFolder('extras');
})();

// phone / tablet: picture quality (the game is reloaded with the new value)
if ($('optQuality') && api.getQuality) {
  api.getQuality().then(q => { const o = [...$('optQuality').options].map(x => +x.value).reduce((a, v) => Math.abs(v - q) < Math.abs(a - q) ? v : a, 1); $('optQuality').value = String(o); });
  $('optQuality').onchange = async () => { await api.saveConfig({ quality: +$('optQuality').value }); api.reloadGame(); };
}
// phone / tablet: saving mode for weak devices (the game is reloaded)
if ($('optWeak') && api.getWeak) {
  const showWeak = () => api.getWeak().then(w => { $('optWeak').value = w.mode; $('weakNow').textContent = w.on ? 'an' : 'aus'; });
  showWeak();
  $('optWeak').onchange = async () => { await api.saveConfig({ weakMode: $('optWeak').value }); await showWeak(); api.reloadGame(); };
}

// ================= test tab: show chosen overlays =================
{
  const SA = [["head", "Hinweis-Text: Ländername im Chat eintippen", "play"], ["timer", "Timer", "play"], ["hurry", "HURRY UP", "play"], ["rank", "Top Countries", "play"], ["x2", "Doppelte Punkte", "play"], ["duel", "Duell-Balken", "play"], ["howto", "How to Play", "play"], ["banner", "Einblendung (New Leader, Combo, Dank)", "play"], ["fxName", "Ländername beim Anflug", "play"], ["fxPill", "Land-Schild mit Punkten", "play"], ["bnCombo", "Combo Breaker", "events"], ["bnThanks", "Dank für Geschenke", "events"], ["bnDouble", "Letzte 30 Sekunden", "events"], ["monbar", "MON-Balken", "events"], ["whAlarm", "WHEEL OF DOOM (Alarm)", "events"], ["whIntro", "Monster stellt sich vor", "events"], ["wheel", "Glücksrad", "events"], ["timerNext", "Timer nächste Runde", "results"], ["num", "Große Countdown-Zahl", "results"], ["rsTitle", "ROUND OVER", "results"], ["rsWinner", "Gewinner-Leiste", "results"], ["rsSub", "Überschrift der Liste", "results"], ["rsList", "Länderliste", "results"], ["pod", "Podest", "results"], ["rsChamp", "Sieger-Name unten", "results"], ["trophy", "3D-Land", "results"], ["flag", "Flagge", "results"]], SC = {"play": "Spielansicht", "events": "Einblendungen", "results": "Endbild"}, box = $('saList'), sel = new Set();
  if (box) {
    let sendT = null;
    const send = () => { clearTimeout(sendT); sendT = setTimeout(() => { api.ctl({ type: 'previewItems', keys: [...sel], clean: $('saClean').checked && (sel.size > 0 || on) }); api.saveConfig({ previewSel: [...sel] }); }, 180); };      // (the choice is saved at once: no button needed)      // several clicks in a row = one update
    let on = false;
    for (const sc of ['play', 'events', 'results']) {
      const h = document.createElement('h4'); h.textContent = SC[sc]; h.style.margin = '10px 0 4px'; box.appendChild(h);
      for (const [k, label, s] of SA) if (s === sc) {
        const l = document.createElement('label'); l.className = 'sw'; const i = document.createElement('input'); i.type = 'checkbox'; i.dataset.k = k;
        i.onchange = () => { on = true; if ($('saClean')) { $('saClean').checked = true; $('saSwT').textContent = 'AN'; } if (i.checked) sel.add(k); else sel.delete(k); send(); };
        { const tr = document.createElement('span'); tr.className = 'tr'; tr.appendChild(document.createElement('i')); const em = document.createElement('em'); em.textContent = label; l.append(i, tr, em); } box.appendChild(l);
      }
    }
    const all = on => { box.querySelectorAll('input').forEach(i => { i.checked = on; if (on) sel.add(i.dataset.k); else sel.delete(i.dataset.k); }); send(); };
    $('saAll').onclick = () => { on = true; $('saClean').checked = true; $('saSwT').textContent = 'AN'; all(true); }; $('saNone').onclick = () => { on = true; all(false); };
    $('saEnd').onclick = () => { on = false; $('saClean').checked = false; $('saSwT').textContent = 'AUS'; clearTimeout(sendT); box.querySelectorAll('input').forEach(i => { i.checked = false; }); sel.clear(); api.ctl({ type: 'previewItems', keys: [], clean: false }); };
    $('saClean').checked = false; $('saSwT').textContent = 'AUS';      // the switch always starts OFF (red)
    $('saClean').onchange = () => { $('saSwT').textContent = $('saClean').checked ? 'AN' : 'AUS'; if ($('saClean').checked) { on = true; send(); } else { on = false; sel.clear(); box.querySelectorAll('input').forEach(i => { i.checked = false; }); clearTimeout(sendT); api.ctl({ type: 'previewItems', keys: [], clean: false }); } };      // the globe-only view starts at once, also without a ticked overlay
    $('saSave').style.display = 'none'; $('saInfo').textContent = 'Alles wird sofort automatisch gespeichert (Auswahl und Positionen). Verschieben: ziehen, danach mit den Pfeiltasten feiner (Umschalt: größere Schritte, Alt: ganz kleine).';
    $('saSave').onclick = () => { api.saveConfig({ layout: layCur, previewSel: [...sel] }); $('saInfo').textContent = 'Gespeichert (' + sel.size + ' Einblendungen, Positionen übernommen).'; setTimeout(() => { $('saInfo').textContent = ''; }, 4000); };
  }
}

// ================= performance measurement switch =================
{
  const sw = $('perfOn'), t = $('perfT');
  if (sw) {
    sw.checked = false; t.textContent = 'AUS';      // always starts OFF
    const start = $('fpsRecordStart'), stop = $('fpsRecordStop'), status = $('fpsRecordStatus');
    sw.onchange = () => {
      t.textContent = sw.checked ? 'AN' : 'AUS';
      start.disabled = sw.checked; stop.disabled = !sw.checked;
      api.ctl({ type: 'perf', on: sw.checked });
      if (!sw.checked) { $('perfLive').textContent = 'Aus. Bericht wird gespeichert.'; $('perfLive').style.color = ''; status.textContent = 'Test beendet. Bericht wird gespeichert …'; }
      else { $('perfLive').textContent = 'Messung läuft ...'; status.textContent = 'Aufzeichnung läuft …'; }
    };
    start.onclick = () => { if (!sw.checked) { sw.checked = true; sw.onchange(); } };
    stop.onclick = () => { if (sw.checked) { sw.checked = false; sw.onchange(); } };
    $('fpsBenchFull').onclick = () => api.ctl({type:'benchStart', small:false});
    $('fpsBenchSmall').onclick = () => api.ctl({type:'benchStart', small:true});
    $('fpsRecordOpen').onclick = () => api.perfOpen();
    $('perfOpen').onclick = () => api.perfOpen();
  }
}

// ================= speech output (experiment) =================
{
  const st = t => { const e = $('voiceStat'); if (e) e.textContent = t; };
  const LANG = { en: 'Englisch', in: 'Englisch (Indien)', de: 'Deutsch', fr: 'Französisch', it: 'Italienisch', jp: 'Japanisch', kr: 'Koreanisch', nl: 'Niederländisch', pl: 'Polnisch', pt: 'Portugiesisch', sp: 'Spanisch' };
  const VOICES = ['en-Carter_man', 'en-Davis_man', 'en-Frank_man', 'en-Mike_man', 'en-Emma_woman', 'en-Grace_woman', 'in-Samuel_man', 'de-Spk0_man', 'de-Spk1_woman', 'fr-Spk0_man', 'fr-Spk1_woman', 'it-Spk0_woman', 'it-Spk1_man', 'jp-Spk0_man', 'jp-Spk1_woman', 'kr-Spk0_woman', 'kr-Spk1_man', 'nl-Spk0_man', 'nl-Spk1_woman', 'pl-Spk0_man', 'pl-Spk1_woman', 'pt-Spk0_woman', 'pt-Spk1_man', 'sp-Spk0_woman', 'sp-Spk1_man'];
  const label = v => { const m = /^([a-z]+)-(.+?)_(man|woman)$/.exec(v); return m ? (LANG[m[1]] || m[1]) + ': ' + m[2] + ' (' + (m[3] === 'man' ? 'Mann' : 'Frau') + ')' : v; };
  const sel = $('voiceName');
  const addVoice = v => { if (sel && ![...sel.options].some(o => o.value === v)) sel.add(new Option(label(v), v)); };
  { const cnt = async () => { const n = await api.voiceNames(); const e = $('voiceNameCount'); if (e) e.textContent = 'Gemerkte Namen: ' + n + ' (bleiben für immer gemerkt)'; }; cnt(); setInterval(cnt, 15000); }
  { const info = async () => { const r = await api.voiceTestInfo(); const e = $('voiceTestInfo'); if (e) e.textContent = 'Bot-Namen: ' + r.files + ' Rohtöne (' + (r.bytes / 1048576).toFixed(1).replace('.', ',') + ' MB), ' + r.variants + ' gewählte und ungewählte Varianten, ' + r.wavs + ' WAV-Dateien'; };
    if ($('voiceTestClear')) { $('voiceTestClear').onclick = async () => { if (!confirm('Die Rohtöne der Bots löschen?\n\nDeine gewählten Varianten der Bot-Namen bleiben erhalten und werden wieder eingesetzt.')) return; await busyRun($('voiceTestClear'), async () => { st('Lösche ...'); const n = await api.voiceTestClear(false); const m = n + ' Rohtöne gelöscht (Varianten und Auswahl bleiben)'; st(m); info(); return m; })(); }; info(); setInterval(info, 10000); }
    if ($('voiceVarClear')) { $('voiceVarClear').onclick = async () => { if (!confirm('ACHTUNG: Alle 3 Varianten jedes Bot-Namens, deine Auswahl und die WAV-Dateien werden gelöscht.\n\nDie Namen müssen danach alle neu erzeugt werden (je 3 Varianten). Wirklich löschen?')) return; await busyRun($('voiceVarClear'), async () => { st('Lösche ...'); const n = await api.voiceTestClear(true); const m = n + ' Einträge gelöscht, die Bot-Namen müssen neu erzeugt werden'; st(m); info(); return m; })(); }; } }
  { const box = $('voiceLog'); let first = true; const trig = {};      // the list: when the bot wrote, how long the server needed, when the voice began
    const tm = d => d.toLocaleTimeString('de-DE') + ',' + String(d.getMilliseconds()).padStart(3, '0').slice(0, 1);
    const add = (txt, cls) => { if (!box) return; if (first) { box.textContent = ''; first = false; } const d = document.createElement('div'); d.textContent = tm(new Date()) + '  ' + txt; if (cls) d.style.color = cls; box.appendChild(d); while (box.childNodes.length > 80) box.removeChild(box.firstChild); box.scrollTop = box.scrollHeight; };
    if ($('voiceLogClear')) $('voiceLogClear').onclick = () => { box.textContent = ''; first = false; };
    api.onVoiceLog(m => { if (m.kind === 'trigger') { trig[m.name] = Date.now(); add('Bot „' + m.name + '“ hat geschrieben: Follow-Simulation ausgelöst', '#ffd84a'); } else if (m.kind === 'made') add('   Server hat live erzeugt in ' + m.sec.toFixed(1).replace('.', ',') + ' s: ' + m.text); });
    window.__voiceLogStart = name => { try { api.voiceNote('Stimme beginnt: ' + name + (trig[name] ? '   (' + ((Date.now() - trig[name]) / 1000).toFixed(1) + ' s nach dem Schreiben)' : '')); } catch (e) { /* optional */ } add('Stimme beginnt: „' + name + '“' + (trig[name] ? '   (' + ((Date.now() - trig[name]) / 1000).toFixed(1).replace('.', ',') + ' s nach dem Schreiben)' : ''), '#7dff6b'); }; }
  if ($('voiceSrvStart')) {
    let startedAt = 0, lampBusy = false;
    const applyServerState = state => { if (!state) return; startedAt = state.state === 'starting' ? state.since || Date.now() : 0; window.__voiceServerState = state.state === 'error' ? 'off' : state.state; const e = $('voiceLamp'); if (!e) return; e.style.background = state.state === 'on' ? '#1f9d55' : state.state === 'starting' ? '#c98a00' : '#a52a3a'; e.textContent = state.state === 'on' ? '● Server läuft' : state.state === 'starting' ? '● Server startet (' + Math.round((Date.now()-startedAt)/1000) + ' s) ...' : state.state === 'error' ? '● Start fehlgeschlagen' : '● Server aus'; e.title = state.message || ''; };
    const lamp = async () => { if (lampBusy) return; lampBusy = true; try { const [r, state] = await Promise.all([api.voiceCheck(), api.voiceServerState()]); if (r.ok) applyServerState({state:'on'}); else if (state.state === 'on') applyServerState({state:'off'}); else applyServerState(state); } finally { lampBusy = false; } };
    api.onVoiceServerState(applyServerState); api.onVoiceStatus(t => { if (/Sprachserver startet/.test(t)) lamp(); });
    setInterval(lamp, 3000); lamp();
    $('voiceSrvStart').onclick = async () => { st('wird gestartet ...'); applyServerState({state:'starting', since:Date.now()}); const r = await api.voiceServerStart(); st(r.msg); lamp(); };
    const auto = document.querySelector('[data-xo="voiceServerAuto"]'); if (auto) auto.addEventListener('change', () => { if (auto.checked) setTimeout(() => api.voiceAutoStart(), 150); });
    $('voiceSrvStop').onclick = async () => { const r = await api.voiceServerStop(); startedAt = 0; st(r.msg); lamp(); };
    if ($('voiceCheck2')) $('voiceCheck2').onclick = () => $('voiceCheck').click();
    if ($('voiceDirPick')) $('voiceDirPick').onclick = async () => { const d = await api.voicePickDir(); if (d) { const f = document.querySelector('[data-xo="voiceServerDir"]'); f.value = d; f.dispatchEvent(new Event('change', { bubbles: true })); } };
  }
  if ($('voiceNamesSoundClear')) { const b = $('voiceNamesSoundClear'); const run = busyRun(b, async () => { st('Lösche ...'); const m = (await api.voiceClearSaved(true)) + ' Spieler-Namen-Töne gelöscht'; st(m); return m; }); b.onclick = () => { if (confirm('Die gespeicherten Töne aller Spieler-Namen (Begrüßung und „Willkommen zurück“) löschen? Sie werden bei Bedarf neu erzeugt.')) run(); }; }
  if ($('voiceCountrySoundClear')) { const b = $('voiceCountrySoundClear'); const run = busyRun(b, async () => { st('Lösche ...'); const m = (await api.voiceClearSaved('countries')) + ' Länder-Töne gelöscht'; st(m); return m; }); b.onclick = () => { if (confirm('Die gespeicherten Töne aller Länder löschen? Sie werden bei Bedarf neu erzeugt.')) run(); }; }
  if ($('takeCards')) {
    const cards = [...document.querySelectorAll('#takeCards .tk')]; let playT = null;
    const lit = i => { cards.forEach((c, k) => c.classList.toggle('play', k === i)); };
    const playOne = async i => { const r = await api.voicePlayTake(i); if (!r.ok) { toast(r.msg, true); return; } lit(i); clearTimeout(playT); playT = setTimeout(() => lit(-1), r.ms + 400); };
    let waiter = null;
    api.onVoiceTake(m => {
      if (m.error) { toast(m.error, true); st(m.error); if (waiter) waiter(new Error(m.error)); return; }
      if (m.start) { cards.forEach((c, k) => { c.style.display = k < m.n ? '' : 'none'; c.classList.remove('made', 'play'); c.querySelector('.tt').textContent = (k + 1) + ': ' + ((m.labels && m.labels[k]) || 'Variante'); c.querySelector('.tv').textContent = 'wartet ...'; }); return; }
      if (m.making != null && cards[m.making]) { const c = cards[m.making], tv = c.querySelector('.tv'), t0 = Date.now(); clearInterval(c._iv); const base = 'wird erzeugt' + (m.attempt > 1 ? ' (Versuch ' + m.attempt + ' von 3: ' + (m.why || 'neu') + ')' : ''); tv.textContent = base + ' ...'; c._iv = setInterval(() => { tv.textContent = base + ' ' + Math.round((Date.now() - t0) / 1000) + ' s'; }, 1000); }
      if (m.made != null && cards[m.made]) { const c = cards[m.made]; clearInterval(c._iv); c.querySelector('.tv').textContent = (m.ms / 1000).toFixed(1) + ' s lang, ' + m.secs + ' s erzeugt' + (m.bad ? ' · ⚠ Störung erkannt: ' + m.bad : ''); c.classList.remove('made'); void c.offsetWidth; c.classList.add('made'); lit(m.made); clearTimeout(playT); playT = setTimeout(() => lit(-1), m.ms + 500); }
      if (m.done) lit(-1);
    });
    const kindOf = () => (document.querySelector('input[name=takeKind]:checked') || {}).value || 'name';
    document.querySelectorAll('[data-takemode]').forEach(btn => { const run = busyRun(btn, async () => { const kind = kindOf(), err = new Promise((_, rej) => { waiter = rej; }); const ok = await Promise.race([api.voiceTakesTest(kind, $('voiceTestName').value, kind === 'country' ? $('voiceTakeCountryText').value : $('voiceTakeNameText').value, btn.dataset.takemode), err]); waiter = null; if (!ok) throw new Error('Hörtest nicht möglich (Sprachserver nicht erreichbar oder kein Ton).'); return 'Hörtest fertig, ' + cards.filter(c => c.style.display !== 'none').length + ' Varianten erzeugt und abgespielt'; }); btn.onclick = () => { if (document.querySelector('[data-takemode].busy')) { toast('Ein Hörtest läuft noch. Warte, bis er fertig ist.', true); return; } run(); }; });
    cards.forEach((c, k) => { c.querySelector('[data-tkplay]').onclick = () => playOne(k); });
  }
  if ($('voiceScanSaved')) { const b = $('voiceScanSaved'); const run = busyRun(b, async () => { st('Prüfe ...'); const r = await api.voiceScanSaved(10); const m = r.checked + ' Töne geprüft, ' + r.deleted + ' gelöscht'; st(m); return m; }); b.onclick = () => { if (confirm('Die 10 % der gespeicherten Töne mit den höchsten Tonhöhen-Spitzen löschen? Sie werden beim nächsten Vorabeinlesen neu erzeugt.')) run(); }; }
  if ($('voiceSavedClear')) { const b = $('voiceSavedClear'); const run = busyRun(b, async () => { st('Lösche ...'); const m = (await api.voiceClearSaved()) + ' Töne gelöscht'; st(m); return m; }); b.onclick = () => { if (confirm('Alle gespeicherten Sprachtöne löschen? Sie werden bei Bedarf neu erzeugt.')) run(); }; }
  if (sel) { sel.add(new Option('Standard des Servers (Carter)', '')); VOICES.forEach(addVoice); }
  if ($('voiceTestGreet')) {
    const alive = async () => { st('prüfe den Sprachserver ...'); const r = await api.voiceCheck(); if (!r.ok) st('Kein Sprachserver gefunden unter ' + (document.querySelector('[data-xo="voiceUrl"]').value || 'ws://127.0.0.1:3000') + '. Er muss zuerst gestartet werden (siehe Hinweis unten). Fehler: ' + r.error); return r.ok; };
    $('voiceTestGreet').onclick = async () => { if (!await alive()) return; st('wird erzeugt und gesprochen ...'); st((await api.voiceSay($('voiceTestName').value, '', 'greet')) ? 'in der Warteschlange' : 'Warteschlange voll'); };
    $('voiceTestCountry').onclick = async () => { if (!await alive()) return; st('wird erzeugt und gesprochen ...'); await api.voiceTestCountry('Brazil'); };
    $('voiceCheck').onclick = async () => { st('prüfe ...'); const r = await api.voiceCheck(); if (r.ok) r.voices.forEach(addVoice); st(r.ok ? 'Server läuft. Stimmen: ' + (r.voices.slice(0, 8).join(', ') || '-') + ' (Standard: ' + r.def + ')' : 'Server nicht erreichbar (' + r.error + ')'); };
    $('voicePregen').onclick = async () => { st('erzeuge ...'); const r = await api.voicePregen(); st(r.error ? 'Server nicht erreichbar' : 'fertig: ' + r.done + ' von ' + r.total + ' Sätzen'); };
    api.onVoiceProgress(p => st('erzeuge ' + p.done + ' / ' + p.total));
    api.onVoiceStatus(t => st(t));
  }
}


// ================= FPS block (tab "Auswertung"): the numbers come from the game window; a line shows the last minute =================
{
  const hist = [], MAXN = 120, live = $('fpsLive'), cv = $('fpsChart');
  const draw = () => {
    if (!cv) return; const g = cv.getContext('2d'), W = cv.width, H = cv.height, top = 144; g.clearRect(0, 0, W, H);
    g.font = '11px Consolas, monospace'; g.fillStyle = '#6b6b92'; g.strokeStyle = '#2b2b40'; g.lineWidth = 1;
    for (const v of [30, 60, 120]) { const y = H - 14 - (H - 24) * v / top; g.beginPath(); g.moveTo(26, y); g.lineTo(W, y); g.stroke(); g.fillText(String(v), 2, y + 4); }
    if (hist.length < 2) return;
    const x = i => 28 + (W - 32) * i / (MAXN - 1), y = v => H - 14 - (H - 24) * Math.min(top, v) / top;
    for (let i = 1; i < hist.length; i++) { const v = hist[i]; g.strokeStyle = v >= 50 ? '#7dff6b' : v >= 30 ? '#ffd84a' : '#ff6b6b'; g.lineWidth = 2; g.beginPath(); g.moveTo(x(i - 1), y(hist[i - 1])); g.lineTo(x(i), y(v)); g.stroke(); }
    g.fillStyle = '#6b6b92'; g.fillText('letzte Minute', W - 84, H - 2);
  };
  let lastAt = 0;
  window.__fpsUpdate = m => {
    lastAt = Date.now(); hist.push(m.fps); while (hist.length > MAXN) hist.shift();
    const mn = Math.min(...hist), av = hist.reduce((a, b) => a + b, 0) / hist.length;
    live.style.color = m.fps >= 50 ? '#7dff6b' : m.fps >= 30 ? '#ffd84a' : '#ff6b6b';
    live.textContent = 'FPS ' + m.fps.toFixed(0) + '   (Ø ' + av.toFixed(0) + ', niedrigster Wert der letzten Minute ' + mn.toFixed(0) + ')' + String.fromCharCode(10) + 'Schlechtestes Bild ' + m.worst.toFixed(0) + ' ms   Zeichenaufrufe ' + m.calls + '   Dreiecke ' + (m.tris / 1000).toFixed(0) + ' k' + String.fromCharCode(10) + 'Texturen ' + m.tex + '   Geometrien ' + m.geo + String.fromCharCode(10) + 'JS-Speicher ' + m.js + ' MB' + (m.gpu ? '   Speicher des Grafikprozesses ' + m.gpu + ' MB' : '') + String.fromCharCode(10) + 'Im Spiel: ' + m.state;
    draw();
  };
  if (cv) { draw(); setInterval(() => { if (lastAt && Date.now() - lastAt > 3000 && live) { live.style.color = ''; live.textContent = 'Keine Messwerte (Messung aus, Spiel nicht gestartet oder Spielfenster zu).'; lastAt = 0; hist.length = 0; draw(); } }, 1500); }
}

// ================= test block "Geschenke: Rosen und Monster": the MON bar is filled by roses =================
{
  const state = $('gmState'); let timer = null;
  const show = m => { if (state) state.textContent = 'MON-Leiste: ' + m.n + ' von ' + m.need + ' Rosen' + (m.need ? '  (' + Math.round(m.n / m.need * 100) + ' %)' : ''); };
  window.__monState = show;
  document.querySelectorAll('[data-gmrose]').forEach(b => { b.onclick = () => {
    if (b.dataset.gmrose !== 'series') { api.ctl({ type: 'monGift', n: +b.dataset.gmrose, user: 'Du', uid: 'test-rose' }); return; }
    api.ctl({ type: 'monGift', n: 10, user: 'Du', uid: 'test-rose' });
  }; });
  if ($('gmReset')) $('gmReset').onclick = () => api.ctl({ type: 'monReset' });
  document.querySelectorAll('[data-mgtest]').forEach(b => { b.onclick = () => { const i = b.dataset.mgtest, f = document.querySelector('[data-xo="monGift' + i + 'Name"]'), name = (f && f.value.trim()) || ''; if (!name) { if (state) state.textContent = 'Erst den Namen des Geschenks eintragen.'; return; } api.testGift({ user: 'Du', gift: name, diamonds: 1, count: 1 }); if (state) state.textContent = 'Geschenk „' + name + '“ geschickt. Das Monster kommt erst, wenn die Hälfte der Spielzeit vorbei ist.'; }; });
  setTimeout(() => api.ctl({ type: 'monSyncReq' }), 2500);
}

// ================= version number (counted up at every build of the program) =================
{ const x = new XMLHttpRequest(); x.open('GET', 'buildinfo.json'); x.responseType = 'json';
  x.onload = () => { const b = x.response; if (b && $('verTag')) $('verTag').textContent = 'Version ' + b.build + ' · gebaut ' + b.time; }; x.send(); }

// (the auto start switch was removed: the program always starts in the waiting mode)

{ // icons of the buttons in the head
  for (const [id, n] of [['eStart', 'spielen'], ['eEnd', 'stopp'], ['eBots', 'bot'], ['eWheel', 'rad'], ['eMonster', 'monster'], ['hdrMove', 'schieben'], ['mehrBtn', 'mehr'], ['hdrOv', 'fenster'], ['eServer', 'server'], ['hdrArr', 'ordnen']]) $(id).insertAdjacentHTML('afterbegin', EIN.icon(n));
  window.mehrLage = () => { const m = $('mehrMenu'); m.style.left = ''; m.style.right = ''; if (m.offsetParent && m.getBoundingClientRect().left < 4) { m.style.left = '0'; m.style.right = 'auto'; } };      // (in a narrow window the button may stand on the left)
  $('mehrBtn').onclick = e => { e.stopPropagation(); $('mehrWrap').classList.toggle('auf'); mehrLage(); }; document.addEventListener('pointerdown', e => { if (!$('mehrWrap').contains(e.target)) $('mehrWrap').classList.remove('auf'); });
}

// ================= extra settings sent to the game (fields with data-xo) =================
{
  const fields = [...document.querySelectorAll('[data-xo]')];
  const val = f => f.type === 'checkbox' ? f.checked : f.type === 'number' ? (f.value === '' ? undefined : +f.value) : f.value;
  const rv = f => { const s = f.nextElementSibling; if (s && s.classList.contains('rv')) s.textContent = (+f.value === 0 && s.dataset.zero) ? s.dataset.zero : (+f.value).toString().replace('.', ',') + (f.dataset.xo === 'titleSec' || f.dataset.xo === 'endSec' ? ' s' : ''); };
  fields.filter(f => f.type === 'range').forEach(f => { rv(f); f.addEventListener('input', () => rv(f)); });
  const collect = () => { const o = {}; for (const f of fields) { const v = val(f); if (v !== undefined) o[f.dataset.xo] = v; } return o; };
  const RKF = fields.filter(f => /^rk/.test(f.dataset.xo)); let rkSaved = null; const RKDEF = new Map(RKF.map(f => [f, f.type === 'checkbox' ? f.defaultChecked : f.getAttribute('value')]));      // the settings of the new Top Countries list: shown at once, but only kept for good with the confirm button
  const push = () => { const o = collect(); const keep = { ...o }; if (rkSaved) Object.assign(keep, rkSaved); api.saveConfig({ xopts: keep }); api.ctl({ type: 'xopts', o }); };
  const rkNow = () => { const o = {}; for (const f of RKF) { const v = val(f); if (v !== undefined) o[f.dataset.xo] = v; } return o; };
  { const ok = $('rkOk'), rs = $('rkReset'), msg = $('rkMsg');
    if (ok) ok.onclick = () => { rkSaved = rkNow(); push(); msg.textContent = 'Gespeichert: so bleibt die Liste auch beim nächsten Start.'; setTimeout(() => { msg.textContent = ''; }, 4000); };
    if (rs) rs.onclick = () => { for (const f of RKF) { if (f.type === 'checkbox') f.checked = RKDEF.get(f); else f.value = RKDEF.get(f); if (f.type === 'range') rv(f); } rkSaved = rkNow(); push(); msg.textContent = 'Zurückgesetzt auf die ursprünglichen Werte.'; setTimeout(() => { msg.textContent = ''; }, 4000); }; }
  { const twins = fields.filter(f => f.dataset.xo === 'kontoBots'); for (const f of twins) f.addEventListener('change', () => { for (const g of twins) g.checked = f.checked; }); }      // (the switch exists in two blocks: both always show the same value)
  for (const f of fields) f.addEventListener('change', push);
  { let t = null; for (const f of fields) if (/^(rk|bd|landSat|avRing|golemSquash|sceneBand)/.test(f.dataset.xo) && (f.type === 'range' || f.type === 'color')) f.addEventListener('input', () => { clearTimeout(t); t = setTimeout(push, 60); }); }      // (the list is seen while a slider or a colour moves)
  window.__xoPush = () => api.ctl({ type: 'xopts', o: collect() });
  cfgReady.then(c => { const o = { ...(c.xopts || {}) }; if (!c.countryAlwaysV96) { o.voiceBotCountryMode = 'every'; api.saveConfig({ xopts: o, countryAlwaysV96: true }); } if (o.botScope === 'test') o.botScope = 'always'; for (const f of fields) if (o[f.dataset.xo] !== undefined) { if (f.type === 'checkbox') f.checked = !!o[f.dataset.xo]; else { if (f.dataset.xo === 'voiceName' && o.voiceName && ![...f.options].some(x => x.value === o.voiceName)) f.add(new Option(o.voiceName, o.voiceName)); /* a voice only the server knows: without its entry the field would be empty and the next change would save that */ f.value = o[f.dataset.xo]; } if (f.type === 'range') rv(f); } rkSaved = rkNow(); window.__xoPush(); });
}

// Explicitly resolve duplicate gift assignments without deleting either gift name.
{
 const box = $('giftOverlapNotice');
 const field = key => document.querySelector('[data-xo="'+key+'"]');
 function drawGiftConflicts() {
  if (!box) return; box.replaceChildren(); const found=[];
  for(let m=1;m<=3;m++) for(let e=1;e<=3;e++) { const mn=field('monGift'+m+'Name'), mk=field('monGift'+m+'Kind'), en=field('giftEv'+e+'Name'), ek=field('giftEv'+e+'Kind'); if(!mn||!mk||!en||!ek) continue; const a=mn.value.trim().toLowerCase(), b=en.value.trim().toLowerCase(); if(a&&b&&mk.value!=='off'&&ek.value!=='off'&&(a.includes(b)||b.includes(a))) found.push({mn,mk,en,ek}); }
  if(!found.length){ box.textContent='Jedes Geschenk löst eine Aktion aus. Unterschiedliche Geschenke können Monster oder Ereignisse starten.'; box.style.color=''; return; }
  box.style.color='#ffb56b'; for(const {mn,mk,en,ek} of found){const row=document.createElement('div'); row.style.margin='6px 0'; const t=document.createElement('span');t.textContent='Doppelt belegt: „'+mn.value+'“ / „'+en.value+'“. Bisher hat das Monster Vorrang. ';row.appendChild(t); for(const [label,disable] of [['Monster verwenden',ek],['Ereignis verwenden',mk]]){const b=document.createElement('button');b.type='button';b.className='sec';b.textContent=label;b.style.margin='2px';b.onclick=()=>{disable.value='off';disable.dispatchEvent(new Event('change',{bubbles:true}));drawGiftConflicts();};row.appendChild(b);}box.appendChild(row); }
 }
 for(const f of document.querySelectorAll('[data-xo^="monGift"], [data-xo^="giftEv"]')){f.addEventListener('change',drawGiftConflicts);f.addEventListener('input',drawGiftConflicts);} cfgReady.then(()=>setTimeout(drawGiftConflicts,500));
}

cfgReady.then(c => { if ((c.xopts || {}).wheelBackgroundMode === 'all') { const f=document.querySelector('[data-xo="wheelBackgroundMode"]'); if (f) { f.value='random'; f.dispatchEvent(new Event('change',{bubbles:true})); } } });

// Effects removed by the user stay unavailable in this installation.
{
 let removed = new Set();
 const send = () => api.ctl({type:'removedEffects',ids:[...removed]}); window.__sendRemovedEffects = send;
 const targets = [...document.querySelectorAll('[data-blk="wheelfx"] input[data-flag^="bf_"]'), ...document.querySelectorAll('[data-blk="landfx"] input[data-xo^="lfx_"]')].filter(f => f.dataset.flag !== 'bf_pkg');
 function removeRow(f) { f.checked=false; const row=f.closest('.wfx') || f.closest('label.sw'); if(row) row.style.display='none'; }
 for (const f of targets) { const id=f.dataset.flag || f.dataset.xo, row=f.closest('.wfx') || f.closest('label.sw'); if(!row)continue; const b=document.createElement('button'); b.type='button'; b.className='sec'; b.textContent='✕'; b.title='Diesen Effekt dauerhaft entfernen'; b.style.marginLeft='6px'; if(row.tagName==='LABEL') row.insertAdjacentElement('afterend',b); else row.appendChild(b); b.onclick=e=>{e.preventDefault();e.stopPropagation(); removed.add(id); removeRow(f); b.remove(); f.dispatchEvent(new Event('change',{bubbles:true})); api.saveConfig({removedEffects:[...removed]}); send(); }; b.dataset.removeEffect=id; }
 cfgReady.then(c=>{removed=new Set(Array.isArray(c.removedEffects)?c.removedEffects:[]);for(const f of targets){const id=f.dataset.flag||f.dataset.xo;if(removed.has(id)){removeRow(f);const b=document.querySelector('[data-remove-effect="'+id+'"]');if(b)b.remove();}}send();});
}

// ================= choice buttons (instead of pull-down menus): each group belongs to a hidden field with data-xo =================
{
  const groups = [...document.querySelectorAll('.choice[data-for]')];
  const sync = () => {
    for (const g of groups) { const f = document.querySelector('input[data-xo="' + g.dataset.for + '"]'); if (!f) continue; for (const b of g.querySelectorAll('button')) b.classList.toggle('on', b.dataset.v === String(f.value)); }
    const by = (document.querySelector('input[data-xo="endBy"]') || {}).value, mn = (document.querySelector('input[data-xo="endMinutes"]') || {}).value, on = document.querySelector('[data-xo="endOn"]');
    const show = (id, v) => { const e = $(id); if (e) e.style.display = v ? '' : 'none'; };
    show('endMinBox', by !== 'rounds'); show('endRoundBox', by === 'rounds'); show('endCustomRow', mn === 'custom');
    if ($('endBox') && on) $('endBox').classList.toggle('off', !on.checked);
  };
  const setX = (k, v) => { const f = document.querySelector('[data-xo="' + k + '"]'); if (f) { f.value = v; f.dispatchEvent(new Event('change', { bubbles: true })); } };
  const HOOKS = {      // a level sets several values at once
    botLevel: v => { const L = { calm: [20, 20, 25, 1, 10], normal: [10, 40, 15, 1, 6], lively: [5, 90, 8, 4, 2.5] }[v]; if (L) { setX('botQuiet', L[0]); setX('botActive', L[1]); setX('botPause', L[2]); setX('botQueue', L[3]); setX('botSpeed', L[4]); } },
    botMonLevel: v => { const P = { soft: 5, mid: 10, strong: 22 }[v]; if (P) setX('botMonPct', P); }
  };
  for (const g of groups) for (const b of g.querySelectorAll('button')) b.onclick = () => { const f = document.querySelector('input[data-xo="' + g.dataset.for + '"]'); if (!f) return; f.value = b.dataset.v; f.dispatchEvent(new Event('change', { bubbles: true })); if (HOOKS[g.dataset.for]) HOOKS[g.dataset.for](b.dataset.v); sync(); };
  const on = document.querySelector('[data-xo="endOn"]'); if (on) on.addEventListener('change', sync);
  sync(); setInterval(sync, 700);      // (the saved values arrive a moment after the start)
}

// ================= game window size =================
{
  const show = i => { if (i) $('gwSize').textContent = 'Spielbild jetzt ' + i.w + ' × ' + i.h + ' Pixel (zulässig auf diesem Bildschirm: ' + i.minW + ' bis ' + i.maxW + ' Pixel Breite)'; };
  const set = async w => {
    const info = w === 'max' ? await api.gameWinInfo() : null, i = await api.gameWinSet(w === 'max' ? (info ? info.maxW : 540) : w, true), m = $('gwMsg');
    if (i) { show(i); $('gwW').value = i.wanted || i.w; m.style.display = ''; m.textContent = i.clamped ? 'Der Bildschirm lässt nur ' + i.w + ' × ' + i.h + ' Pixel zu (gewünscht: ' + i.wanted + ' × ' + Math.round(i.wanted * 16 / 9) + '), das Fenster wurde darauf begrenzt. Der Wunsch bleibt gespeichert.' : 'Übernommen und als Standard gespeichert: ' + i.w + ' × ' + i.h + ' Pixel.'; }
  };
  if ($('gwApply')) {
    $('gwApply').onclick = () => set(+$('gwW').value);
    document.querySelectorAll('[data-gw]').forEach(b => { b.onclick = () => set(b.dataset.gw === 'max' ? 'max' : +b.dataset.gw); });
    setInterval(async () => { const i = await api.gameWinInfo(); if (i) show(i); }, 2000);
    api.gameWinInfo().then(i => { if (i) { show(i); $('gwW').value = i.w; $('gwW').max = i.maxW; } });
  }
}

// ================= title and closing picture =================
if ($('cvTitleShow')) {
  const rl = async (name, orig) => { if (orig ? await api.extraRestore(name) : await api.extraReplace(name)) { api.ctl({ type: 'reloadExtras' }); drawPicEdit(); } };
  $('cvTitleShow').onclick = () => api.ctl({ type: 'cover', kind: 'title' }); $('cvEndShow').onclick = () => api.ctl({ type: 'cover', kind: 'ending' }); $('cvHide').onclick = () => { api.ctl({ type: 'cover', kind: 'hide' }); for (const id of ['cvEditT', 'cvEditE']) { $(id).checked = false; } $('cvEditTT').textContent = $('cvEditET').textContent = 'AUS'; };
  $('cvTitleImg').onclick = () => rl('title', false); $('cvTitleOrig').onclick = () => rl('title', true); $('cvEndImg').onclick = () => rl('ending', false); $('cvEndOrig').onclick = () => rl('ending', true);
}

// ================= move the cover texts live =================
if ($('cvEditT')) {
  const sw = { title: [$('cvEditT'), $('cvEditTT')], end: [$('cvEditE'), $('cvEditET')] };
  const set = (kind, on) => { const [c, t] = sw[kind]; c.checked = on; t.textContent = on ? 'AN' : 'AUS'; };
  for (const kind of ['title', 'end']) sw[kind][0].onchange = () => {
    const on = sw[kind][0].checked; set(kind, on);
    if (on) { set(kind === 'title' ? 'end' : 'title', false); api.ctl({ type: 'coverEdit', on: true, kind }); } else api.ctl({ type: 'coverEdit', on: false });
  };
  window.__coverPos = m => {      // the game reports a moved text: save the place in the fields
    const k = (m.kind === 'title' ? 'title' : 'end') + (m.part === 'head' ? 'Head' : 'Sub');
    const fx = document.querySelector('[data-xo="' + k + 'X"]'), fy = document.querySelector('[data-xo="' + k + 'Y"]');
    if (fx && fy) { fx.value = m.x; fy.value = m.y; fy.dispatchEvent(new Event('change')); }
  };
}

// ================= optimisation run (header button) =================
{
  let warming = false;
  const b = $('hdrWarm'), upd = () => { b.innerHTML = EIN.icon('funke') + (warming ? 'Vorbereitung stoppen' : 'Grafik vorbereiten'); b.title = warming ? 'Die Grafik wird gerade vorbereitet' : 'Lädt alle Monster und Effekte einmal vor, damit das Spiel später nicht hängt. Danach beginnt das Spiel neu'; b.classList.toggle('on', warming); };
  b.onclick = () => { warming = !warming; upd(); api.ctl({ type: 'warm', on: warming }); };
  window.__warmDone = (m) => { warming = false; upd(); if (m && m.secs) { b.title = 'Letzter Lauf: ' + m.secs + ' Sekunden' + (m.auto ? ' (automatisch beim Start)' : '') + (m.cut ? ' - Zeitgrenze erreicht' : '') + '\n' + (m.laps || []).join('\n') + '\nMonster: ' + (m.mons || []).join(', '); window.__warmLast = m; console.log('Optimierung', m.secs, m.laps, m.mons); } };
  upd();
}

// ================= the bar in the settings window (under the name): the same lamp, times and buttons as the overlay window; the button next to it pulls the overlay out as its own window =================
{
  const E = id => document.getElementById(id);
  const mmss = s => { s = Math.max(0, Math.floor(s)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
  const hms = s => { s = Math.max(0, Math.floor(s)); return Math.floor(s / 3600) + ':' + String(Math.floor(s / 60) % 60).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
  // the wheel and the monsters only work while a round is running: a grey button says why, as a tip and with a click
  let warum = 'Das Spiel lädt noch.'; const RAD = [['eWheel', E('eWheel').title], ['eMonster', E('eMonster').title]];
  for (const [id] of RAD) { E(id).title = 'Gerade nicht möglich. ' + warum; E(id).addEventListener('click', () => { if (E(id).getAttribute('aria-disabled') === 'true') toast(E(id).textContent.trim() + ' geht gerade nicht. ' + warum); }); }
  if (api.onOverlay) api.onOverlay(d => {
    E('eLamp').classList.toggle('on', !!d.running); E('eState').textContent = d.paused ? 'Spiel pausiert' : d.running ? 'Spiel läuft' : 'Kein Spiel';
    E('eViewers').textContent = d.viewers == null ? '-' : String(d.viewers); E('eRound').textContent = d.running ? mmss(d.roundSec) : '--:--'; E('eUp').textContent = hms(d.upSec);
    warum = d.wheelReady ? '' : d.wheelWhy || 'Das Spiel lädt noch.'; for (const [id, t] of RAD) { const b = E(id); b.setAttribute('aria-disabled', String(!d.wheelReady)); b.title = warum ? 'Gerade nicht möglich. ' + warum : t; }
    E('eFps').textContent = d.fps && Number.isFinite(d.fps.fps) ? Math.round(d.fps.fps) + ' FPS' : '-- FPS'; E('eActivity').textContent = ' · ' + (d.fps?.state || 'wird gemessen');
    const s = d.states || {}, srv = E('eServer'); srv.classList.toggle('on', s.server === 'on'); srv.classList.toggle('act', s.server === 'starting'); srv.title = s.server === 'on' ? 'Sprachserver läuft – klicken zum Stoppen' : s.server === 'starting' ? 'Sprachserver startet – klicken zum Stoppen' : 'Sprachserver aus – klicken zum Starten'; E('eBots').classList.toggle('on', !!s.bots);
  });
  for (const [id, a] of [['eServer', 'serverToggle'], ['eStart', 'start'], ['eBots', 'bots'], ['eWheel', 'wheelDoom'], ['eEnd', 'endRound']]) E(id).onclick = () => { if (E(id).getAttribute('aria-disabled') !== 'true' && window.__ovAct) window.__ovAct(a); };
  const pop = (btn, kind) => { const open = () => { if (btn.getAttribute('aria-disabled') === 'true') return; const r = btn.getBoundingClientRect(); api.overlayPopup(kind, { x: r.left + r.width / 2, y: r.bottom }); }; btn.addEventListener('pointerenter', open); btn.addEventListener('pointerleave', () => api.overlayPopup('leave')); return open; };
  const openMon = pop(E('eMonster'), 'showMonster'); E('eMonster').addEventListener('click', openMon);
}

// ================= overlay window: one switch in the block, one button in the header (next to the speaker) =================
{
  const upd = o => {
    if (!o) return; $('ovOn').checked = !!o.on;
    $('ovOnT').textContent = o.on ? 'AN' : 'AUS';
    $('hdrOv').classList.toggle('on', !!o.on);
  };
  if (api.overlayGet) {
    api.overlayGet().then(upd); if (api.onOverlayState) api.onOverlayState(upd);
    $('ovOn').onchange = async () => upd(await api.overlaySet({ on: $('ovOn').checked }));
    $('hdrOv').onclick = async () => { const o = await api.overlayGet(); upd(await api.overlaySet({ on: !o.on })); };
  } else { $('hdrOv').style.display = 'none'; }
}

// ================= the three volumes: music, effects, mascot. One place for all sliders and speaker buttons (block 600, start page, menu under "Ton", overlay window) and for the big "Ton" button =================
{
  const PC = !window.MOBILE, xo = k => document.querySelector('[data-xo="' + k + '"]'), num = v => parseFloat(v) || 0;
  const xoSet = (f, v) => { if (f.type === 'checkbox') f.checked = v; else f.value = v; for (const n of ['input', 'change']) f.dispatchEvent(new Event(n, { bubbles: true })); };
  const modAn = () => PC && xo('modOn').checked;
  const regler = (id, name) => ({ name, get: () => num($(id).value), set: v => { $(id).value = v; $(id).dispatchEvent(new Event('input', { bubbles: true })); } });
  // the mascot speaks with the voice of the moderator: its slider and its mute switch are the ones of the block "Inworld-Moderator" (638, 639); muted counts as 0 %
  const K = { m: regler('musicVol', 'Musik'), s: regler('sfxVol', 'Effekte') };
  if (PC) K.mod = { name: 'Maskottchen', get: () => xo('modMute').checked ? 0 : num(xo('modVol').value) / 100, set: v => { const w = Math.round(v * 100); if (num(xo('modVol').value) !== w) xoSet(xo('modVol'), w); if (w > 0 && xo('modMute').checked) xoSet(xo('modMute'), false); } };
  let old = { m: 0.05, s: 0.05, mod: 0.8 }, saved = null, bereit = false; const letzt = {};      // old: the last volume of each one that was not 0
  const merken = () => api.saveConfig({ volOld: { ...old, v: 2 } });
  const modLaut = () => { if (num(xo('modVol').value) > 0) xoSet(xo('modMute'), false); else K.mod.set(old.mod); };
  /** the speaker button: silent, and the next click brings the old volume back */
  const stumm = k => {
    if (!K[k]) return; const v = K[k].get();
    if (v > 0) { old[k] = v; merken(); if (k === 'mod') xoSet(xo('modMute'), true); else K[k].set(0); } else if (k === 'mod') modLaut(); else K[k].set(old[k]);
    zeigen();
  };
  const still = () => !K.m.get() && !K.s.get() && !(modAn() && K.mod.get());
  const spalten = [];      // every column on the screen: k, b (speaker), r (slider), z (number), w (the column), nur (number without %)
  const zeigen = () => {
    for (let i = spalten.length - 1; i >= 0; i--) if (!spalten[i].w.isConnected) spalten.splice(i, 1);
    for (const c of spalten) {
      const v = K[c.k].get(), n = K[c.k].name, ruht = c.k === 'mod' && !modAn(); c.b.textContent = v === 0 ? '\u{1F507}' : v > 0.5 ? '\u{1F50A}' : '\u{1F509}'; c.b.classList.toggle('off', v === 0);
      c.b.title = v === 0 ? n + ' ist stumm. Klick: wieder an' : 'Klick: ' + n + ' stumm schalten. Noch einmal klicken: der alte Wert kommt zurück'; c.b.setAttribute('aria-label', n + (v === 0 ? ' wieder an' : ' stumm schalten'));
      c.r.value = v; c.z.textContent = Math.round(100 * v) + (c.nur ? '' : ' %'); c.w.classList.toggle('ruht', ruht); c.w.title = ruht ? 'Das Maskottchen spricht gerade nicht: Der Inworld-Moderator ist aus (Such 631)' : '';
    }
    const mu = still(), b = $('hdrMute'), h = EIN.icon(mu ? 'stumm' : 'ton') + (mu ? 'Ton aus' : 'Ton'); if (b.dataset.mu !== String(mu)) { b.dataset.mu = mu; b.innerHTML = h; }
    b.classList.toggle('on', !mu); b.classList.toggle('off', mu); b.title = mu ? 'Alles ist stumm: ein Klick stellt die vorherige Lautstärke wieder her' : 'Musik, Effekte und Maskottchen mit einem Klick stumm schalten; darüberfahren: Lautstärke';
  };
  const spalte = c => { spalten.push(c); c.b.onclick = () => stumm(c.k); if (c.r.id !== 'musicVol' && c.r.id !== 'sfxVol') c.r.addEventListener('input', () => { K[c.k].set(num(c.r.value)); zeigen(); }); };
  /** a row with the three sliders next to each other */
  window.__tonZeile = () => {
    const w = document.createElement('div'); w.className = 'vols tonz';
    for (const k of Object.keys(K)) {
      const d = document.createElement('div'), l = document.createElement('label'), n = document.createElement('span'), z = document.createElement('b'), v = document.createElement('div'), b = document.createElement('button'), r = document.createElement('input');
      n.textContent = K[k].name; l.append(n, z); b.type = 'button'; b.className = 'spk'; r.type = 'range'; r.min = 0; r.max = 1; r.step = 0.01; r.dataset.ton = k; r.setAttribute('aria-label', 'Lautstärke ' + K[k].name); v.className = 'vrow'; v.append(b, r); d.append(l, v); w.appendChild(d);
      setTimeout(() => { spalte({ k, b, r, z, w: d }); zeigen(); }, 0);
    }
    return w;
  };
  window.__ton = { stumm, still, set: (k, v) => { if (K[k]) { K[k].set(v); zeigen(); } }, mod: () => (K.mod ? K.mod.get() : 0) };
  spalte({ k: 'm', b: $('musicSpk'), r: $('musicVol'), z: $('musicPct'), w: $('musicVol').closest('.vrow').parentElement, nur: true });
  spalte({ k: 's', b: $('sfxSpk'), r: $('sfxVol'), z: $('sfxPct'), w: $('sfxVol').closest('.vrow').parentElement, nur: true });
  if (K.mod) spalte({ k: 'mod', b: $('modSpk'), r: $('modQ'), z: $('modPct'), w: $('modSpalte'), nur: true });
  for (const id of ['musicVol', 'sfxVol']) $(id).addEventListener('input', zeigen);
  // the big button: everything silent, and exactly the same as before with the next click
  $('hdrMute').onclick = () => {
    if (!still()) { saved = { m: K.m.get(), s: K.s.get(), mod: modAn() && K.mod.get() > 0 }; api.saveConfig({ volBeforeMute: saved }); K.m.set(0); K.s.set(0); if (saved.mod) xoSet(xo('modMute'), true); }
    else { const v = saved && (saved.m || saved.s || saved.mod) ? saved : { m: 0.05, s: 0.05, mod: true }; K.m.set(v.m); K.s.set(v.s); if (modAn() && v.mod !== false) modLaut(); }
    zeigen();
  };
  // the menu under the button stays inside the window
  const wrap = $('volumeQuickWrap'), menu = $('volumeQuick'); menu.appendChild(window.__tonZeile());
  const platz = () => { menu.style.left = '-60px'; const r = menu.getBoundingClientRect(); if (!r.width) return; const zu = Math.max(0, r.right - (innerWidth - 8)); menu.style.left = Math.max(8 - wrap.getBoundingClientRect().left, -60 - zu) + 'px'; };
  wrap.addEventListener('pointerenter', () => requestAnimationFrame(platz)); wrap.addEventListener('focusin', () => requestAnimationFrame(platz)); wrap.addEventListener('pointerleave', () => { if (wrap.contains(document.activeElement)) document.activeElement.blur(); });      // (it closes when the mouse leaves, also after a click in it)
  Promise.all([cfgReady, api.musicState()]).then(([c]) => {
    saved = c.volBeforeMute || null; const o = c.volOld || {}; for (const k of Object.keys(old)) if (o[k] > 0 && (o.v === 2 || o[k] >= 0.03)) old[k] = o[k];      // (older versions also remembered the 1 % on the way to 0)
    setTimeout(() => { zeigen(); bereit = true; }, 300);
  });
  // a volume that stands still for a moment is the one to come back to (not the 1 % that a slider passes on its way to 0)
  setInterval(() => { zeigen(); if (!bereit) return; let neu = false; for (const k of Object.keys(K)) { const v = K[k].get(); if (v > 0 && v === letzt[k] && v !== old[k]) { old[k] = v; neu = true; } letzt[k] = v; } if (neu) merken(); }, 500);
  zeigen();
}

// ================= live display of the optimisation run (only here, never in the game picture) =================
{
  let t0 = null, iv = null, last = null;
  const fmt = ms => (ms / 1000).toFixed(1).replace('.', ',') + ' s';
  const tick = () => { if (t0 == null) return; const t = fmt(Date.now() - t0); $('wbTime').textContent = t; $('warmLine').textContent = 'Grafik wird vorbereitet: ' + t + (last && last.detail ? ' \u00B7 ' + last.detail : ''); };
  window.__warmProg = m => {
    last = m; if (t0 == null) { t0 = Date.now() - (m.ms || 0); iv = setInterval(tick, 100); }
    const box = $('warmBox'); box.style.display = '';
    const ul = $('wbSteps'); if (ul.children.length !== m.steps.length) { ul.textContent = ''; for (const s of m.steps) { const li = document.createElement('li'); li.textContent = s; ul.appendChild(li); } }
    [...ul.children].forEach((li, i) => { li.style.color = i < m.cur ? '#9fe8b4' : i === m.cur ? '#fff' : '#7d86a8'; li.textContent = (i < m.cur ? '\u2714 ' : i === m.cur ? '\u25B6 ' : '\u25CB ') + m.steps[i]; });
    $('wbDetail').textContent = m.detail || ''; $('wbBar').style.width = Math.max(0, Math.min(100, m.pct || 0)) + '%'; tick();
  };
  const done = window.__warmDone;
  window.__warmDone = m => {
    if (done) done(m);
    if (iv) { clearInterval(iv); iv = null; }
    if (t0 != null) { const total = m && m.ms ? m.ms : Date.now() - t0; $('wbTime').textContent = fmt(total) + ' (fertig)'; $('warmLine').textContent = 'Grafik ist vorbereitet: ' + fmt(total); setTimeout(() => { if (t0 == null) $('warmLine').textContent = ''; }, 15000); }
    t0 = null; last = null;
  };
}

// ================= title and ending pictures: choose which ones are shown and in which order =================
{
  const sel = { title: ['std'], ending: ['std'] }, ord = { title: [], ending: [] }, hidden = { title: [], ending: [] }, no = { title: 0, ending: 0 };
  const ordered = (kind, list) => list.slice().sort((p, q) => { const a = ord[kind].indexOf(p.id), b = ord[kind].indexOf(q.id); return (a < 0 ? 999 : a) - (b < 0 ? 999 : b); });
  const save = () => api.saveConfig({ coverSel: { title: sel.title, ending: sel.ending }, coverOrd: { title: ord.title, ending: ord.ending }, coverHidden: { title: hidden.title, ending: hidden.ending } });
  const active = (kind, list) => { const ids = list.map(x => x.id), a = sel[kind].filter(id => ids.includes(id)); return a.length ? a : ['std']; };
  const sendSel = async () => {
    const m = { type: 'coverSel', no: { ...no } };
    for (const k of ['title', 'ending']) {
      const list = ordered(k, await api.coversList(k)), act = active(k, list); m[k] = [];
      for (const it of list) if (act.includes(it.id)) { if (it.id === 'std') m[k].push('std'); else { const u = await api.coversGet(k, it.id); if (u) m[k].push(u); } }
    }
    api.ctl(m);
  };
  const draw = async box => {
    const kind = box.dataset.kind; box.textContent = '';
    const all = ordered(kind, await api.coversList(kind)), list = all.filter(x => !hidden[kind].includes(x.id)), act = active(kind, list); ord[kind] = all.map(x => x.id);
    list.forEach((it, idx) => {
      const on = act.includes(it.id), t = document.createElement('div'); t.className = 'cvt' + (on ? ' on' : ''); t.title = it.id === 'std' ? 'Das Standardbild (änderbar mit „Bild ersetzen“)' : it.file; t.draggable = true;
      t.innerHTML = '<div class="im"></div><div class="ck"></div><span></span>'; if (it.video) { const im = t.querySelector('.im'), video = document.createElement('video'); if (it.url) video.src = it.url; video.muted = true; video.loop = true; video.preload = 'metadata'; video.playsInline = true; video.style.cssText = 'width:100%;height:100%;object-fit:cover'; im.appendChild(video); t.addEventListener('mouseenter', async () => { if (!video.src && it.id !== 'std') { const url = await api.coversGet(kind, it.id); if (url) video.src = url; } if (t.matches(':hover')) video.play().catch(() => {}); }); t.addEventListener('mouseleave', () => { video.pause(); video.currentTime = 0; }); } else t.querySelector('.im').style.backgroundImage = 'url("' + it.url + '")'; t.querySelector('span').textContent = it.id === 'std' ? 'Standard' : it.file.replace(/\.[^.]+$/, '');
      t.querySelector('.ck').textContent = on && act.length > 1 ? String(act.indexOf(it.id) + 1) : '\u2713';
      const move = d => { const j = idx + d; if (j < 0 || j >= list.length) return; const ids = list.map(x => x.id); ids.splice(j, 0, ids.splice(idx, 1)[0]); ord[kind] = ids; save(); draw(box); sendSel(); };
      for (const [cls, ch, d, tt] of [['ml', '\u25C0', -1, 'nach links'], ['mr', '\u25B6', 1, 'nach rechts']]) { const mv = document.createElement('div'); mv.className = 'mv ' + cls; mv.textContent = ch; mv.title = 'Bild ' + tt + ' verschieben'; mv.onclick = e => { e.stopPropagation(); move(d); }; t.appendChild(mv); }
      if (it.id !== 'std') { const rm = document.createElement('div'); rm.className = 'rm'; rm.textContent = '✕'; rm.title = 'Aus dieser Auswahl ausblenden (Datei bleibt erhalten)'; rm.onclick = e => { e.stopPropagation(); if (!hidden[kind].includes(it.id)) hidden[kind].push(it.id); sel[kind] = sel[kind].filter(x => x !== it.id); save(); draw(box); sendSel(); }; t.appendChild(rm); }
      t.onclick = () => { const a = sel[kind].filter(x => list.some(l => l.id === x)); const i = a.indexOf(it.id); if (i >= 0) a.splice(i, 1); else a.push(it.id); sel[kind] = a.length ? a : ['std']; save(); draw(box); sendSel(); };
      t.addEventListener('dragstart', e => { e.dataTransfer.setData('text/plain', 'cv:' + kind + ':' + it.id); e.dataTransfer.effectAllowed = 'move'; });
      t.addEventListener('dragover', e => { if (e.dataTransfer.types.includes('Files')) return; e.preventDefault(); t.classList.add('ov'); }); t.addEventListener('dragleave', () => t.classList.remove('ov'));
      t.addEventListener('drop', e => {
        const d = e.dataTransfer.getData('text/plain'); t.classList.remove('ov'); if (!d.startsWith('cv:' + kind + ':')) return; e.preventDefault(); e.stopPropagation();
        const id = d.slice(('cv:' + kind + ':').length), ids = list.map(x => x.id).filter(x => x !== id), at = ids.indexOf(it.id); if (id === it.id) return;
        const r = t.getBoundingClientRect(); ids.splice(e.clientX > r.left + r.width / 2 ? at + 1 : at, 0, id); ord[kind] = ids; save(); draw(box); sendSel();
      });
      box.appendChild(t);
    });
    const add = document.createElement('div'); add.className = 'cva'; add.innerHTML = '<b>+</b>Bild oder Film hinzufügen'; add.onclick = async () => { if (await api.coversAdd(kind)) { hidden[kind] = []; save(); draw(box); } }; box.appendChild(add);
    if (hidden[kind].length) { const restore = document.createElement('button'); restore.className='sec'; restore.textContent='Ausgeblendete Bilder wieder anzeigen ('+hidden[kind].length+')'; restore.onclick=()=>{ hidden[kind]=[]; save(); draw(box); }; box.appendChild(restore); }
  };
  const boxes = [...document.querySelectorAll('.cvg')];
  if (!api.coversList) boxes.forEach(b => { b.style.display = 'none'; });
  else {
    for (const b of boxes) {
      b.addEventListener('dragover', e => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); b.classList.add('drop'); } }); b.addEventListener('dragleave', () => b.classList.remove('drop'));
      b.addEventListener('drop', async e => { if (!e.dataTransfer.files.length) return; e.preventDefault(); e.stopPropagation(); b.classList.remove('drop'); let ok = 0; for (const f of [...e.dataTransfer.files]) { if (!/\.(svg|png|jpe?g|webp|mp4|webm)$/i.test(f.name)) { wrongKind(f, 'ein Bild (PNG, JPG, WebP, SVG) oder einen Film (MP4, WebM)'); continue; } if (await api.coversAddData(b.dataset.kind, f.name, new Uint8Array(await f.arrayBuffer()))) ok++; } if (ok) { await draw(b); sendSel(); } });
    }
    cfgReady.then(async c => { const o = c.coverSel || {}, od = c.coverOrd || {}, hd = c.coverHidden || {}; for (const k of ['title', 'ending']) { if (Array.isArray(o[k]) && o[k].length) sel[k] = o[k]; if (Array.isArray(od[k])) ord[k] = od[k]; if (Array.isArray(hd[k])) hidden[k] = hd[k]; no[k] = +((c.coverNo || {})[k]) || 0; } for (const b of boxes) await draw(b); sendSel(); });
    window.__sendCovers = sendSel;
    window.__coverNoSave = m => { no[m.kind] = m.n; api.saveConfig({ coverNo: { ...no } }); };
  }
}

// ================= game history: the last games can be read afterwards (the same block stands in the tab "1" and in the tab "Auswertung") =================
{
  const SRC = { real: 'echt', bot: 'Bot', sim: 'Test', test: 'Test' };
  const fmtT = t => new Date(t).toLocaleString('de-DE', { hour: '2-digit', minute: '2-digit' });
  const fmtDay = t => new Date(t).toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' });
  const dayKey = t => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const fmtS = t => new Date(t).toLocaleTimeString('de-DE');
  const dur = (a, b) => { const s = Math.max(0, Math.round((b - a) / 1000)); return s >= 3600 ? Math.floor(s / 3600) + ' h ' + Math.floor(s % 3600 / 60) + ' min' : Math.floor(s / 60) + ' min ' + (s % 60) + ' s'; };
  const num = n => (+n || 0).toLocaleString('de-DE');
  const mk = (tag, parent, text, cls) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (parent) parent.appendChild(e); return e; };
  const chip = (parent, src) => mk('span', parent, SRC[src] || src, 'chip2 ' + src);
  const table = (parent, head, rows, rightFrom) => {
    const t = mk('table', parent), tr = mk('tr', mk('thead', t)); head.forEach((x, i) => mk('th', tr, x, i >= rightFrom ? 'r' : ''));
    const tb = mk('tbody', t); for (const r of rows) { const row = mk('tr', tb); r.forEach((x, i) => { const td = mk('td', row, null, i >= rightFrom ? 'r' : ''); if (x && x.nodeType) td.appendChild(x); else td.textContent = x; }); } return t;
  };
  const srcCell = src => { const s = mk('span'); chip(s, src); return s; };
  const roots = [...document.querySelectorAll('.hsroot')];
  let list = [], curId = null;
  const q = (root, k) => root.querySelector('[data-hs="' + k + '"]');
  // the two "days" fields are one setting
  { const main = document.querySelector('[data-xo="histDays"]'), dup = document.querySelector('[data-xo-dup="histDays"]');
    if (main && dup) { const cp = (a, b) => { b.value = a.value; }; main.addEventListener('input', () => cp(main, dup)); dup.addEventListener('input', () => { cp(dup, main); main.dispatchEvent(new Event('change', { bubbles: true })); }); setInterval(() => { if (document.activeElement !== dup) cp(main, dup); }, 1500); } }
  const matches = (s, w) => !w || (s.search || '').includes(w);
  function drawList(root) {
    const box = q(root, 'list'), w = (q(root, 'search').value || '').trim().toLowerCase(), onlyReal = q(root, 'onlyReal').checked; box.textContent = '';
    const rows = list.filter(s => (!onlyReal || (s.src.real || 0) + (s.giftSrc.real || 0) > 0) && matches(s, w));
    if (!list.length) { mk('p', box, 'Noch kein Spiel aufgezeichnet. Aufgezeichnet wird, sobald in einem Spiel Geschenke kamen und es eine Minute lief.', 'hint'); q(root, 'detail').textContent = ''; return; }
    if (!rows.length) mk('p', box, 'Keine Treffer.', 'hint');
    const days = new Map(); for (const s of rows) { const k = dayKey(s.start); if (!days.has(k)) days.set(k, []); days.get(k).push(s); }
    let first = true;
    for (const [k, arr] of days) {
      const det = mk('details', box, null, 'hsday'); det.open = first || arr.some(s => s.id === curId); first = false;
      const sm = mk('summary', det); const tot = arr.reduce((a, s) => ({ g: a.g + s.gifts, c: a.c + s.coins, r: a.r + s.rounds }), { g: 0, c: 0, r: 0 });
      mk('b', sm, fmtDay(arr[0].start)); sm.append('  ' + arr.length + ' Spiele · ' + tot.r + ' Runden · ' + num(tot.g) + ' Geschenke · ' + num(tot.c) + ' Münzen  ');
      const del = mk('button', sm, 'Tag löschen', 'sec hsdel'); del.onclick = async ev => { ev.preventDefault(); ev.stopPropagation(); if (!confirm('Alle ' + arr.length + ' aufgezeichneten Spiele vom ' + fmtDay(arr[0].start) + ' endgültig löschen?')) return; await api.historyDelete(arr.map(s => s.id)); refresh(true); };
      for (const s of arr) {
        const row = mk('div', det, null, 'hsrow' + (s.id === curId ? ' on' : '')); mk('b', row, fmtT(s.start)); mk('span', row, dur(s.start, s.end) + (s.open ? ' (läuft / nicht regulär beendet)' : ''));
        mk('small', row, s.rounds + ' Runden · ' + s.chat + ' Chat · ' + s.gifts + ' Geschenke · ' + num(s.coins) + ' Münzen' + (s.giftSrc.real ? ' · echt ' + num(s.giftSrc.real) : '') + (s.giftSrc.bot || s.giftSrc.sim || s.giftSrc.test ? ' · Bot/Test ' + num((s.giftSrc.bot || 0) + (s.giftSrc.sim || 0) + (s.giftSrc.test || 0)) : ''));
        const d1 = mk('button', row, '✕', 'sec'); d1.title = 'Dieses Spiel löschen'; d1.onclick = async ev => { ev.stopPropagation(); if (!confirm('Dieses aufgezeichnete Spiel (' + fmtDay(s.start) + ' ' + fmtT(s.start) + ') endgültig löschen?')) return; await api.historyDelete([s.id]); if (curId === s.id) curId = null; refresh(true); };
        row.onclick = () => { curId = s.id; for (const r of roots) { r.querySelectorAll('.hsrow').forEach(e => e.classList.remove('on')); } showGame(s); row.classList.add('on'); };
      }
    }
  }
  async function showGame(s) {
    const ev = await api.historyGet(s.id);
    for (const root of roots) {
      const box = q(root, 'detail'); box.textContent = '';
      const chats = ev.filter(e => e.k === 'chat'), gifts = ev.filter(e => e.k === 'gift'), pts = ev.filter(e => e.k === 'pts'), rounds = ev.filter(e => e.k === 'roundEnd');
      { const d = mk('details', box); d.open = true; mk('summary', d, 'Übersicht');
        const by = {}; for (const e of chats) (by[e.src] = by[e.src] || { c: 0, g: 0, coins: 0 }).c++; for (const e of gifts) { const o = by[e.src] = by[e.src] || { c: 0, g: 0, coins: 0 }; o.g += e.n || 1; o.coins += e.coins || 0; }
        mk('p', d, fmtDay(s.start) + ' ' + fmtT(s.start) + ' · Dauer ' + dur(s.start, s.end) + ' · ' + s.rounds + ' Runden · ' + chats.length + ' Chat-Nachrichten · ' + s.gifts + ' Geschenke (' + num(s.coins) + ' Münzen)', 'hint');
        table(d, ['Herkunft', 'Chat', 'Geschenke', 'Münzen'], Object.entries(by).map(([k, o]) => [srcCell(k), num(o.c), num(o.g), num(o.coins)]), 1); }
      { const d = mk('details', box); d.open = true; mk('summary', d, 'Geschenke: wer hat was geschenkt (' + gifts.length + ' Vorgänge)');
        const g = new Map(); for (const e of gifts) { const k = e.src + '|' + e.u, o = g.get(k) || { u: e.u, src: e.src, n: 0, coins: 0, kinds: new Map() }; o.n += e.n || 1; o.coins += e.coins || 0; o.kinds.set(e.gift, (o.kinds.get(e.gift) || 0) + (e.n || 1)); g.set(k, o); }
        const rows = [...g.values()].sort((a, b) => b.coins - a.coins).slice(0, 40).map(o => [o.u, srcCell(o.src), num(o.n), num(o.coins), [...o.kinds.entries()].map(([k, n]) => n + '× ' + k).join(', ')]);
        if (rows.length) table(d, ['Name', 'Herkunft', 'Anzahl', 'Münzen', 'Geschenke'], rows, 2); else mk('p', d, 'Keine Geschenke.', 'hint'); }
      { const d = mk('details', box); mk('summary', d, 'Geschenke nach Art');
        const g = new Map(); for (const e of gifts) { const o = g.get(e.gift) || { n: 0, coins: 0, src: {} }; o.n += e.n || 1; o.coins += e.coins || 0; o.src[e.src] = (o.src[e.src] || 0) + (e.n || 1); g.set(e.gift, o); }
        const rows = [...g.entries()].sort((a, b) => b[1].coins - a[1].coins).map(([k, o]) => [k, num(o.n), num(o.coins), Object.entries(o.src).map(([x, n]) => (SRC[x] || x) + ' ' + n).join(', ')]);
        if (rows.length) table(d, ['Geschenk', 'Anzahl', 'Münzen', 'Herkunft (Anzahl)'], rows, 1); else mk('p', d, 'Keine Geschenke.', 'hint'); }
      { const d = mk('details', box); mk('summary', d, 'Punkte-Buchungen je Spieler (wie kommen die Konten zustande?)');
        const p = new Map(); for (const e of pts) { const o = p.get(e.key) || { u: e.u, src: e.src, sum: 0, tot: 0, list: [] }; o.sum += e.d; o.tot = e.tot; o.list.push(e); p.set(e.key, o); }
        const all = [...p.values()].sort((a, b) => b.sum - a.sum);
        if (!all.length) mk('p', d, 'Keine Buchungen.', 'hint');
        for (const o of all.slice(0, 30)) {
          const dd = mk('details', d); const sm = mk('summary', dd); sm.append(o.u + '  '); chip(sm, o.src); sm.append('  in diesem Spiel ' + (o.sum >= 0 ? '+' : '') + num(o.sum) + ', Kontostand danach ' + num(o.tot));
          const why = new Map(); for (const e of o.list) why.set(e.why || '?', (why.get(e.why || '?') || 0) + e.d);
          mk('p', dd, 'Zusammensetzung: ' + [...why.entries()].map(([k, v]) => k + ' ' + (v >= 0 ? '+' : '') + num(v)).join(' · '), 'hint');
          table(dd, ['Zeit', 'Grund', 'Punkte', 'Stand'], o.list.slice(-60).map(e => [fmtS(e.t), e.why || '', (e.d >= 0 ? '+' : '') + num(e.d), num(e.tot)]), 2);
        } }
      { const d = mk('details', box); mk('summary', d, 'Runden (' + rounds.length + ')');
        if (!rounds.length) mk('p', d, 'Keine abgeschlossene Runde.', 'hint');
        for (const r of rounds) mk('p', d, 'Runde ' + r.no + ' (' + fmtS(r.t) + '): Sieger ' + (r.winner || '–') + ' (' + num(r.wpts) + ' m) · Länder: ' + (r.countries || []).slice(0, 5).map(c => c.n + ' ' + num(c.pts)).join(', ') + (r.top && r.top.length ? ' · Top-Spieler: ' + r.top.slice(0, 5).map(x => x.n + ' ' + num(x.pts)).join(', ') : ''), 'hint'); }
      { const d = mk('details', box); mk('summary', d, 'Chat (' + chats.length + ' Nachrichten)');
        const sel = mk('select', d); for (const [v, t] of [['', 'alle Herkünfte'], ['real', 'nur echt'], ['bot', 'nur Bots'], ['test', 'nur Test']]) { const o = mk('option', sel, t); o.value = v; }
        const qi = mk('input', d); qi.placeholder = 'Name oder Text suchen'; const lst = mk('div', d, null, 'hschat');
        const draw = () => { lst.textContent = ''; const w = qi.value.trim().toLowerCase(); const rows = chats.filter(e => (!sel.value || e.src === sel.value || (sel.value === 'test' && e.src === 'sim')) && (!w || (e.u + ' ' + e.text).toLowerCase().includes(w)));
          for (const e of rows.slice(-400)) { const r = mk('div', lst); mk('i', r, fmtS(e.t)); chip(r, e.src); r.append(e.u + ': ' + e.text); if (e.res) mk('em', r, e.res); }
          if (rows.length > 400) mk('p', lst, 'Es werden die letzten 400 von ' + rows.length + ' Treffern gezeigt.', 'hint'); if (!rows.length) mk('p', lst, 'Keine Treffer.', 'hint'); };
        sel.onchange = draw; qi.oninput = draw; draw(); }
    }
  }
  let lastSig = '';
  async function refresh(force) {
    let nl; try { nl = await api.historyList(); } catch (e) { nl = []; }
    const sig = JSON.stringify(nl.map(s => [s.id, s.end, s.gifts, s.chat])); if (sig === lastSig && force !== true) return; lastSig = sig; list = nl;
    // the text for the search: every name and every gift of the game would need the whole file; the summary only knows the counts, so the search looks into the files once and keeps the result
    for (const s of list) if (s.search === undefined) { s.search = ''; }
    for (const root of roots) drawList(root);
    const w = (roots[0] && q(roots[0], 'search').value || '').trim().toLowerCase();
    if (w) await searchIndex();
  }
  const cache = new Map();      // game id -> lower case text of names, gifts and chat (built on demand for the search)
  async function searchIndex() {
    const w = (roots.map(r => q(r, 'search').value).find(v => v && v.trim()) || '').trim().toLowerCase(); if (!w) return;
    for (const s of list) { if (!cache.has(s.id + ':' + s.end)) { const ev = await api.historyGet(s.id); cache.set(s.id + ':' + s.end, ev.map(e => [e.u, e.text, e.gift].filter(Boolean).join(' ')).join('\n').toLowerCase()); } s.search = cache.get(s.id + ':' + s.end); }
    for (const root of roots) drawList(root);
  }
  for (const root of roots) {
    q(root, 'refresh').onclick = () => refresh(true); q(root, 'folder').onclick = () => api.historyOpenFolder();
    q(root, 'kontoReset').onclick = () => { if (!confirm('Alle Punkte der Spielerkonten (auch echte Zuschauer) wirklich auf 0 setzen?')) return; api.ctl({ type: 'kontoClear' }); };
    let t = null; q(root, 'search').oninput = ev => { for (const r of roots) if (r !== root) q(r, 'search').value = ev.target.value; clearTimeout(t); t = setTimeout(() => { if ((ev.target.value || '').trim()) searchIndex(); else for (const r of roots) drawList(r); }, 250); };
    q(root, 'onlyReal').onchange = ev => { for (const r of roots) { q(r, 'onlyReal').checked = ev.target.checked; drawList(r); } };
    q(root, 'delToday').onclick = async () => { const k = dayKey(Date.now()), ids = list.filter(s => dayKey(s.start) === k).map(s => s.id); if (!ids.length) { alert('Heute wurde noch kein Spiel aufgezeichnet.'); return; } if (!confirm(ids.length + ' aufgezeichnete Spiele von heute endgültig löschen?')) return; await api.historyDelete(ids); refresh(true); };
    q(root, 'delOlder').onclick = async () => { const dEl = root.querySelector('[data-xo="histDays"],[data-xo-dup="histDays"]'), n = Math.max(0, +dEl.value || 0), lim = Date.now() - n * 86400000, ids = list.filter(s => s.end < lim).map(s => s.id); if (!ids.length) { alert('Es gibt keine Spiele, die älter als ' + n + ' Tage sind.'); return; } if (!confirm(ids.length + ' Spiele, die älter als ' + n + ' Tage sind, endgültig löschen?')) return; await api.historyDelete(ids); refresh(true); };
    q(root, 'delAll').onclick = async () => { const ids = list.map(s => s.id); if (!ids.length) { alert('Es sind keine Spiele gespeichert.'); return; } if (!confirm('ALLE ' + ids.length + ' aufgezeichneten Spiele endgültig löschen? Das lässt sich nicht rückgängig machen.')) return; await api.historyDelete(ids); curId = null; refresh(true); };
  }
  if (roots.length) { window.__histRefresh = refresh; refresh(true); setInterval(() => { if (!document.hidden) refresh(false); }, 15000); }
}

// ================= buttons of the overlay window (only for the streamer): they act here, and the overlay shows the state =================
{
  const sw = k => document.querySelector('[data-xo="' + k + '"]');
  const ovAct = a => {
    if (document.body.inert) return;      // (the settings are not loaded yet)
    if (a === 'pause') setFrozen(!frozen);
    else if (a === 'endRound') $('endRoundBtn').click();
    else if (a === 'start') $('newRoundBtn').click();
    else if (a === 'demo') $('demoBtn').click();
    else if (a === 'soundToggle') $('hdrMute').click();
    else if (a && (a.type === 'soundVolume' || a.type === 'soundMute')) { const k = { music: 'm', sfx: 's', mod: 'mod' }[a.kind]; if (a.type === 'soundMute') window.__ton.stumm(k); else window.__ton.set(k, a.value); }
    else if (a === 'serverToggle') { if (window.__voiceServerState === 'on' || window.__voiceServerState === 'starting') $('voiceSrvStop').click(); else $('voiceSrvStart').click(); }
    else if (a === 'serverAuto') { const f = sw('voiceServerAuto'); if (f) { f.checked = !f.checked; f.dispatchEvent(new Event('change', { bubbles: true })); } }
    else if (a && a.type === 'duration' && [180, 300, 480].includes(a.seconds)) { setRoundFields(a.seconds); saveOpts(); }
    else if (a === 'bots') { const f = sw('botsOn'); if (f) { f.checked = !f.checked; f.dispatchEvent(new Event('change', { bubbles: true })); } }
    else if (a === 'wheelDoom') api.ctl({ type: 'overlayWheel' });
  };
  window.__ovAct = ovAct; if (api.onOverlayAct) api.onOverlayAct(ovAct);
  let last = '';
  setInterval(() => { const b = sw('botsOn'); const music = +$('musicVol').value || 0, sfx = +$('sfxVol').value || 0; const st = { bots: !!(b && b.checked), music, sfx, mod: window.__ton.mod(), soundOn: !window.__ton.still(), server: window.__voiceServerState || 'off', serverAuto: !!sw('voiceServerAuto')?.checked }, j = JSON.stringify(st); if (j !== last) { last = j; $('eBots').classList.toggle('on', st.bots); $('eBots').title = st.bots ? 'Die Bots sind an. Klick: aus' : 'Die Bots sind aus. Klick: an'; try { api.overlayStates(st); } catch (e) { /* optional */ } } }, 500);
}

{
  const sides = ['Top', 'Bottom'];
  const sync = async side => {
    const result = await api.sceneBandGet(side.toLowerCase());
    document.getElementById('scene' + side + 'Name').textContent = result?.name || 'Kein Bild';
    api.ctl({type:'sceneBandImage', side:side.toLowerCase(), url:result?.url || null});
  };
  window.__sceneBandsSync = () => sides.forEach(sync);
  for (const side of sides) {
    document.getElementById('scene' + side + 'Pick').onclick = async () => { if (await api.sceneBandPick(side.toLowerCase())) await sync(side); };
    document.getElementById('scene' + side + 'Clear').onclick = async () => { await api.sceneBandClear(side.toLowerCase()); await sync(side); };
  }
  document.getElementById('sceneBandsReset').onclick = () => {
    for (const [key, value] of [['sceneBandTop',10],['sceneBandBottom',10],['sceneBandShift',0]]) {
      const field = document.querySelector('[data-xo="' + key + '"]'); field.value = value; field.dispatchEvent(new Event('input', {bubbles:true})); field.dispatchEvent(new Event('change', {bubbles:true}));
    }
  };
  cfgReady.then(window.__sceneBandsSync);
}

{
  const text = $('freeVoiceText'), speak = $('freeVoiceSpeak'), replay = $('freeVoiceReplay'), status = $('freeVoiceStatus');
  let saveTimer;
  api.onVoiceFreeProgress(progress => { status.textContent = 'Abschnitt ' + progress.current + ' von ' + progress.total + (progress.cached ? ' · bereits gespeichert' : progress.attempt > 1 ? ' · erneuter Versuch ' + progress.attempt + ' von 3' : ' · wird erzeugt') + ' …'; });
  text.addEventListener('input', () => { if (!speak.disabled) speak.textContent = 'Satz erzeugen und abspielen'; clearTimeout(saveTimer); saveTimer = setTimeout(() => text.dispatchEvent(new Event('change', {bubbles:true})), 400); });
  speak.onclick = async () => {
    const sentence = text.value.trim();
    if (!sentence) { status.textContent = 'Bitte zuerst einen Text eingeben.'; text.focus(); return; }
    speak.disabled = true; replay.disabled = true; status.textContent = 'Der Satz wird erzeugt. Bitte warten …';
    try {
      const result = await api.voiceFreeSpeak(sentence);
      status.textContent = result.ok ? 'Alle ' + result.parts + ' Abschnitte bereit' + (result.reused ? ' (' + result.reused + ' gespeichert)' : '') + ' und zur Wiedergabe gesendet.' + (result.unsaved ? ' Hinweis: Einige Abschnitte bleiben nur bis zum Schließen im Speicher.' : '') : result.message;
      speak.textContent = result.resume ? 'Weiter erzeugen' : 'Satz erzeugen und abspielen';
      replay.disabled = !result.ok;
    } catch (error) { status.textContent = 'Fehler: ' + (error.message || error); }
    finally { speak.disabled = false; }
  };
  replay.onclick = async () => {
    const result = await api.voiceFreeReplay();
    status.textContent = result.ok ? 'Ton erneut an das Spiel gesendet.' : result.message;
  };
}
// ================= bot system: one switch with three positions (off / only in the LIVE / always) on top of the two old settings botsOn + botScope =================
(() => {
  const g = document.getElementById('botMode'); if (!g) return;
  const f = k => document.querySelector('[data-xo="' + k + '"]'), fire = e => e.dispatchEvent(new Event('change', { bubbles: true }));
  const HINT = { off: 'Aus: das Spiel läuft ohne Bots (keine Bot-Länder, keine Bot-Stimmen, keine Bot-Geschenke).', live: 'Nur im Live: die Bots spielen nur, solange TikTok LIVE verbunden ist.', always: 'Immer: die Bots spielen auch ohne TikTok-Verbindung (zum Ausprobieren).' };
  const get = () => { const on = f('botsOn'), sc = f('botScope'); return !on || !on.checked ? 'off' : (sc && sc.value === 'live' ? 'live' : 'always'); };
  const paint = () => { const m = get(); g.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.m === m)); const h = document.getElementById('botModeHint'); if (h) h.textContent = HINT[m]; };
  g.querySelectorAll('button').forEach(b => { b.onclick = () => { const m = b.dataset.m, on = f('botsOn'), sc = f('botScope'); if (!on || !sc) return; if (m !== 'off' && sc.value !== m) { sc.value = m; fire(sc); } if (on.checked !== (m !== 'off')) { on.checked = m !== 'off'; fire(on); } paint(); }; });
  setInterval(paint, 600); paint();
})();
