// Free placement of everything shown above the globe. Each item can be moved and resized; the values are
// stored as an offset in percent of the picture (x, y) and a size factor (s). They are applied with the CSS
// properties "translate" and "scale", which work on top of the animations (those use "transform").

// [key, CSS selector (null = 3D part of the result screen), name shown while editing, scene]
export const LAYOUT_ITEMS = [
  ['head', '.rd-head', 'Hinweis-Text: Ländername im Chat eintippen', 'play'],
  ['timer', '.rd-timer:not(.next)', 'Timer', 'play'],
  ['hurry', '.rd-hurry', 'HURRY UP', 'play'],
  ['rank', '.rk', 'Top Countries', 'play'],
  ['x2', '.rd-x2', 'Doppelte Punkte', 'play'],
  ['duel', '.duel', 'Duell-Balken', 'play'],
  ['howto', '.howto', 'How to Play', 'play'],
  ['banner', '.bn', 'Einblendung (New Leader, Combo, Dank)', 'play'],
  ['fxName', '.fx-name', 'Ländername beim Anflug', 'play'],
  ['fxPill', '.fx-pill.country', 'Land-Schild mit Punkten', 'play'],
  ['letsGo', '.bg-word.lets-go', "LET'S GO", 'play'],
  ['gameOver', '.bg-word.over', 'GAME OVER', 'play'],
  ['bnCombo', '.bn.combo', 'Combo Breaker', 'events'],
  ['bnThanks', '.bn.thanks', 'Dank für Geschenke', 'events'],
  ['bnDouble', '.bn.double', 'Letzte 30 Sekunden', 'events'],
  ['bnEvent', '.bn.event', 'Sonder-Einblendung', 'events'],
  ['monbar', '.monbar', 'MON-Balken', 'events'],
  ['whAlarm', '.wh-alarm b', 'WHEEL OF DOOM (Alarm)', 'events'],
  ['whIntro', '.wh-intro', 'Monster stellt sich vor', 'events'],
  ['wheel', '.wheel', 'Glücksrad', 'events'],
  ['timerNext', '.rd-timer.next', 'Timer nächste Runde', 'results'],
  ['num', '.bg-num', 'Große Countdown-Zahl', 'results'],
  ['rsTitle', '.rs-title', 'ROUND OVER', 'results'],
  ['rsWinner', '.rs-winner', 'Gewinner-Leiste', 'results'],
  ['rsSub', '.rs-sub', 'Überschrift der Liste', 'results'],
  ['rsList', '.rs-list', 'Länderliste', 'results'],
  ['pod', '.pod', 'Podest', 'results'],
  ['rsChamp', '.rs-champ', 'Sieger-Name unten', 'results'],
  ['trophy', null, '3D-Land', 'results'],
  ['flag', null, 'Flagge', 'results']
];

const CSS = `
  .lay-edit { position:absolute; inset:0; z-index:999; pointer-events:auto; cursor:default; }
  .lay-box { position:absolute; border:0.3vw dashed #38ff5e; background:#38ff5e14; border-radius:0.6vw; cursor:move; box-sizing:border-box; }
  .lay-box.sel { border-style:solid; box-shadow:0 0 0 0.35vw #fff7, 0 0 1.6vw #38ff5e; }
  .lay-box:hover, .lay-box.drag { background:#38ff5e30; border-style:solid; }
  .lay-box b { position:absolute; left:0; top:-3.2vw; font:700 2vw "Segoe UI",sans-serif; color:#04170a; background:#38ff5e; padding:0.2vw 0.9vw; border-radius:0.5vw; white-space:nowrap; pointer-events:none; }
  .lay-settings { position:absolute; right:-1vw; top:-1vw; width:2vw; height:2vw; border-radius:50%; background:#ffc83a; border:.25vw solid #312600; color:#312600; cursor:pointer; padding:0; z-index:2; }
  .lay-box i { position:absolute; right:-1.3vw; bottom:-1.3vw; width:2.6vw; height:2.6vw; background:#38ff5e; border:0.3vw solid #04170a; border-radius:50%; cursor:nwse-resize; }
  .lay-xbox { position:absolute; border:0.4vw solid #ff2d3d; border-radius:0.6vw; box-shadow:0 0 1.4vw #ff2d3d99; background:#ff2d3d14; cursor:pointer; box-sizing:border-box; }
  .lay-xbox i { position:absolute; right:-1.3vw; bottom:-1.3vw; width:2.6vw; height:2.6vw; background:#ff2d3d; border:0.3vw solid #2a0004; border-radius:50%; cursor:nwse-resize; }
  .lay-xbox b { position:absolute; left:0; bottom:-3.2vw; font:700 2vw "Segoe UI",sans-serif; color:#fff; background:#ff2d3d; padding:0.2vw 0.9vw; border-radius:0.5vw; white-space:nowrap; pointer-events:none; }
  .lay-help { position:absolute; left:2%; right:2%; bottom:1.5%; font:700 2.2vw/1.35 "Segoe UI",sans-serif; color:#04170a; background:#38ff5ee6; padding:0.8vw 1.6vw; border-radius:1vw; text-align:center; pointer-events:none; }
  .lay-on .lay-sample, .lay-on .rs, .lay-on .rs *, .lay-on .rd-timer, .lay-on .rk, .lay-on .rk * { animation:none !important; }
  .lay-sample { opacity:1 !important; } .lay-sample, .lay-sample * { animation:none !important; }
`;

/**
 * hud: the element above the globe. o.box3d(key) returns {x, y, w, h} (0..1 of the picture) of a 3D part,
 * o.move3d(key) is called when a 3D part was moved, o.changed(layout) when the user lets go of an item.
 */
export function createLayout(hud, o) {
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const rules = document.createElement('style'); document.head.appendChild(rules);
  let lay = {}, edit = null, scene = 'play', hid = {}, onlyKeys = null;
  const get = k => lay[k] || { x: 0, y: 0, s: 1 };
  function apply() {
    let css = '';
    for (const [k, sel] of LAYOUT_ITEMS) {
      const v = lay[k]; if (!sel || !v) continue;
      if (k === 'duel') { const m = (50 - 36 * Math.min(v.s, 1.38)).toFixed(2); css += `#hud ${sel} { translate:${v.x.toFixed(2)}vw ${v.y.toFixed(2)}vh; left:${m}%; right:${m}%; }\n`; }      // (the duel bar: size = width only, the height and the text stay as they are; 1 = 72 % of the picture)
      else css += `#hud ${sel} { translate:${v.x.toFixed(2)}vw ${v.y.toFixed(2)}vh; scale:${v.s.toFixed(3)}; }\n`;
    }
    if (!edit || edit.live) for (const [k, sel] of LAYOUT_ITEMS) if (sel && hid[k]) css += `#hud ${sel} { display:none !important; }\n`;
    rules.textContent = css;
  }
  /** items the user switched off: { key: true } */
  function setHidden(h) { hid = {}; for (const [k] of LAYOUT_ITEMS) if (h && h[k]) hid[k] = true; apply(); }
  function set(l) {
    lay = {};
    for (const [k] of LAYOUT_ITEMS) { const v = l && l[k]; if (v && [v.x, v.y, v.s].every(Number.isFinite)) lay[k] = { x: v.x, y: v.y, s: Math.max(0.2, Math.min(k === 'duel' ? 1.38 : 4, v.s)) }; }
    apply(); for (const [k, sel] of LAYOUT_ITEMS) if (!sel) o.move3d(k);
  }
  function put(k, v) {
    if (Math.abs(v.x) < 0.05 && Math.abs(v.y) < 0.05 && Math.abs(v.s - 1) < 0.005) delete lay[k]; else lay[k] = v;
    apply(); if (!LAYOUT_ITEMS.find(i => i[0] === k)[1]) o.move3d(k);
  }

  // ---- edit mode: a green frame around every item, drag = move, wheel or corner = size, double click = back ----
  function rectOf(k, sel) {
    const H = hud.getBoundingClientRect();
    if (!sel) { const b = o.box3d(k); return b && { left: b.x * H.width, top: b.y * H.height, width: b.w * H.width, height: b.h * H.height }; }
    const e = hud.querySelector(sel); if (!e) return null;
    const r = e.getBoundingClientRect(); if (!r.width || !r.height) return null;
    if (edit && edit.live) { const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || +cs.opacity < 0.05) return null; }      // paused game: only what is on the screen right now
    return { left: r.left - H.left, top: r.top - H.top, width: r.width, height: r.height };
  }
  function frame() {
    if (!edit) return;
    for (const [k, sel, , sc] of LAYOUT_ITEMS) {
      const box = edit.boxes[k], r = (edit.live ? !!sel || (o.has3d && o.has3d(k)) : sc === scene) && (!onlyKeys || onlyKeys.includes(k)) ? rectOf(k, sel) : null;
      box.style.display = r ? '' : 'none'; const settings = box.querySelector('.lay-settings'); if (settings) settings.style.display = edit.live ? '' : 'none';
      if (r) Object.assign(box.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
    }
    if (edit.live && o.extraBoxes) {      // special pictures (astronaut, cat, UFO ...): a red frame, double click = find it in the settings
      const list = o.extraBoxes(), pool = edit.xboxes || (edit.xboxes = []);
      while (pool.length < list.length) { const x = document.createElement('div'); x.className = 'lay-xbox'; x.innerHTML = '<b></b><i></i>'; x.addEventListener('dblclick', () => o.onExtra && o.onExtra(x.dataset.name));
        x.lastChild.addEventListener('pointerdown', ev => {      // the red dot in the corner: drag = size of this picture
          ev.preventDefault(); ev.stopPropagation(); const hnd = x.lastChild; hnd.setPointerCapture(ev.pointerId);
          const name = x.dataset.name, r = x.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, d0 = Math.hypot(ev.clientX - cx, ev.clientY - cy) || 1, base = o.getExtraScale ? o.getExtraScale(name) : 1;
          let last = base;
          const mv = e2 => { last = Math.max(0.2, Math.min(3, base * Math.hypot(e2.clientX - cx, e2.clientY - cy) / d0)); o.onExtraScale && o.onExtraScale(name, last, false); };
          const up = () => { hnd.removeEventListener('pointermove', mv); hnd.removeEventListener('pointerup', up); o.onExtraScale && o.onExtraScale(name, last, true); };
          hnd.addEventListener('pointermove', mv); hnd.addEventListener('pointerup', up);
        }); edit.root.insertBefore(x, edit.root.firstChild); pool.push(x); }
      pool.forEach((x, i) => { const d = list[i]; x.style.display = d ? '' : 'none'; if (d) { x.dataset.name = d.name; x.firstChild.textContent = d.name + ' (Doppelklick: im Editor zeigen, roter Punkt: Größe)'; Object.assign(x.style, { left: d.left + 'px', top: d.top + 'px', width: d.width + 'px', height: d.height + 'px' }); } });
    }
    edit.raf = requestAnimationFrame(frame);
  }
  function selectBox(k) { if (!edit) return; edit.sel = k; for (const [kk, b] of Object.entries(edit.boxes)) b.classList.toggle('sel', kk === k); }
  window.addEventListener('keydown', ev => {      // arrow keys: move the picked picture bit by bit (the value is saved a moment later)
    if (!edit || !edit.sel || !/^Arrow(Left|Right|Up|Down)$/.test(ev.key)) return;
    const k = edit.sel, v = get(k), st = ev.shiftKey ? 0.5 : ev.altKey ? 0.02 : 0.1;
    ev.preventDefault();
    put(k, { ...v, x: v.x + (ev.key === 'ArrowRight' ? st : ev.key === 'ArrowLeft' ? -st : 0), y: v.y + (ev.key === 'ArrowDown' ? st : ev.key === 'ArrowUp' ? -st : 0) });
    edit.wLast = Date.now(); edit.wDirty = true;
    if (!edit.wIv) { const ed = edit; ed.wIv = setInterval(() => { if (ed.wDirty && Date.now() - ed.wLast > 300) { ed.wDirty = false; clearInterval(ed.wIv); ed.wIv = null; o.changed(lay); } }, 100); }
  });
  function start(sc, only) {
    scene = sc || 'play'; onlyKeys = Array.isArray(only) && only.length ? only : null;
    if (edit) { cancelAnimationFrame(edit.raf); edit.root.remove(); edit = null; }      // restart with another selection
    hud.classList.add('lay-on');
    const root = document.createElement('div'); root.className = 'lay-edit';
    const help = document.createElement('div'); help.className = 'lay-help';
    help.textContent = 'Verschieben: ziehen, dann Pfeiltasten für Feinarbeit (Umschalt: größer, Alt: winzig) · Größe: Mausrad oder grünen Punkt · Doppelklick: zurück';
    edit = { root, boxes: {} };
    for (const [k, , name] of LAYOUT_ITEMS) {
      const box = document.createElement('div'); box.className = 'lay-box';
      box.innerHTML = '<b></b><i></i>'; box.firstChild.textContent = name;
      const dot=document.createElement('button'); dot.type='button'; dot.className='lay-settings'; dot.title='Passende Einstellung öffnen'; dot.setAttribute('aria-label', 'Einstellungen für '+name); dot.textContent='•'; dot.addEventListener('pointerdown',e=>e.stopPropagation()); dot.addEventListener('dblclick',e=>e.stopPropagation()); dot.addEventListener('click',e=>{e.preventDefault();e.stopPropagation(); if(o.onSettings) o.onSettings(k);}); box.appendChild(dot);
      box.addEventListener('pointerdown', ev => {
        ev.preventDefault(); box.setPointerCapture(ev.pointerId); box.classList.add('drag'); selectBox(k);      // (the picked one can be moved on with the arrow keys)
        const H = hud.getBoundingClientRect(), v0 = { ...get(k) }, x0 = ev.clientX, y0 = ev.clientY, sizing = ev.target.tagName === 'I';
        const r = box.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, d0 = Math.hypot(x0 - cx, y0 - cy) || 1;
        const move = e2 => {
          if (sizing) put(k, { ...v0, s: Math.max(0.2, Math.min(k === 'duel' ? 1.38 : 4, v0.s * Math.hypot(e2.clientX - cx, e2.clientY - cy) / d0)) });
          else put(k, { ...v0, x: v0.x + (e2.clientX - x0) / H.width * 100, y: v0.y + (e2.clientY - y0) / H.height * 100 });
        };
        const up = () => { box.removeEventListener('pointermove', move); box.removeEventListener('pointerup', up); box.classList.remove('drag'); o.changed(lay); };
        box.addEventListener('pointermove', move); box.addEventListener('pointerup', up);
      });
      box.addEventListener('wheel', ev => { ev.preventDefault(); const v = get(k); put(k, { ...v, s: Math.max(0.2, Math.min(k === 'duel' ? 1.38 : 4, v.s * (ev.deltaY < 0 ? 1.05 : 1 / 1.05))) }); edit.wLast = Date.now(); edit.wDirty = true;      // saved a moment after the last turn of the wheel: with a real clock (the game clock stands still while the game is paused, the size would not be saved)
        if (!edit.wIv) { const ed = edit; ed.wIv = setInterval(() => { if (ed.wDirty && Date.now() - ed.wLast > 300) { ed.wDirty = false; clearInterval(ed.wIv); ed.wIv = null; o.changed(lay); } }, 100); } }, { passive: false });
      box.addEventListener('dblclick', () => { put(k, { x: 0, y: 0, s: 1 }); o.changed(lay); });
      root.appendChild(box); edit.boxes[k] = box;
    }
    hud.appendChild(root); apply();
    edit.raf = requestAnimationFrame(frame);
  }
  /** the game is paused: every item that is on the screen right now can be moved */
  function startLive() { start('live', null); edit.live = true; apply(); }
  function stop() {
    if (!edit) return;
    if (edit.wIv) { clearInterval(edit.wIv); if (edit.wDirty) o.changed(lay); }      // a size that was just turned is saved when the mode ends
    cancelAnimationFrame(edit.raf); edit.root.remove(); edit = null; hud.classList.remove('lay-on'); apply();
  }
  return {
    set, setHidden, startLive, isLive: () => !!(edit && edit.live), visible: k => !hid[k], get: () => JSON.parse(JSON.stringify(lay)), start, stop, isEditing: () => !!edit, scene: () => scene,
    /** position of a 3D part with the user's offset: base = {x, y} (0..1) plus size (factor) */
    item: get
  };
}
