// The sound library of the speech (settings window): editable sentence tabs and bot names; every sentence has three variants.
// Every tab has the same table: a text (changeable), three variants (listen, choose, click the number = make exactly this variant again), a switch "into the game".
(function () {
  const box = document.getElementById('vlib'); if (!box || !window.api) return;
  const api = window.api, op = (...a) => api.voiceIntro(...a);
  const css = document.createElement('style'); css.textContent = `
    @keyframes vflash { 0% { box-shadow:0 0 0 0 #38ff5e00; } 20% { box-shadow:0 0 0 3px #38ff5e, 0 0 16px #38ff5ecc; } 60% { box-shadow:0 0 0 3px #38ff5e99, 0 0 10px #38ff5e77; } 100% { box-shadow:0 0 0 0 #38ff5e00; } }
    @keyframes vwork { 0%,100% { box-shadow:0 0 0 2px #ff9a1a88; } 50% { box-shadow:0 0 0 3px #ff9a1a, 0 0 14px #ff9a1aaa; } }
    .vslot.fresh { outline:2px solid #c36aff !important; } .vslot.flash { animation:vflash 2.2s ease-out; } .vslot.work { animation:vwork .9s ease-in-out infinite; } .vbody.run { outline:2px solid #ff9a1a; animation:vwork 1s ease-in-out infinite; } .vbody.ack { animation:vflash 1.2s ease-out; }`;
  document.head.appendChild(css);
  const TABS = [
    { id: 'intro', label: 'Einleitung', hint: 'Der erste Teil der Begrüßung (vor dem Namen), z. B. „Hi there,“. Jeder Satz lässt sich ändern. Im Spiel nimmt das Programm bei jedem Auftritt zufällig eine der Zeilen mit Haken „ins Spiel“ (deren gewählte Variante).', editable: true, what: 'Satz' },
    { id: 'name', label: 'Name (Bots)', hint: 'Die Namen der 20 Bots und eigene Namen, je 3 Varianten. Die gewählte Variante kommt ins Spiel. Mit „+ Name“ fügst du einen eigenen Namen hinzu (z. B. einen Stammzuschauer).', editable: false, what: 'Name' },
    { id: 'outro', label: 'Schlusssatz', hint: 'Der letzte Teil der Begrüßung (nach dem Namen), z. B. „Great to see you, thank you for being here.“. Das Spiel nimmt zufällig einen der angekreuzten Sätze, damit es nicht immer gleich klingt.', editable: true, what: 'Satz' },
    { id: 'cintro', label: 'Länder-Einleitung', hint: 'Einleitung vor dem Ländernamen. Aktive Sätze werden zufällig nach ihrer eingestellten Häufigkeit ausgewählt. Die Prozentanzeige gilt bei Punktevergabe. „Ohne Punkte“ wählt Sätze für Kamerafahrten; dafür muss eine Aufnahme ausgewählt sein.', editable: true, what: 'Satz' },
    { id: 'follow', label: 'Folgen-Dank', hint: 'Fünf Dankesätze für echte neue TikTok-Follower. Texte bearbeiten, je drei Sprachvarianten erzeugen und eine Variante ins Spiel übernehmen. Der Sprachserver muss laufen.', editable: true, what: 'Satz' }
  ];
  const state = {}; let cur = 'intro', running = false; try { cur = localStorage.getItem('vlibTab') || 'intro'; if (cur === 'test') cur = 'follow'; } catch (e) { /* optional */ }
  const names = () => { const n = state.name; if (n && n.length) return n.map(r => r.text); return typeof DEMO_USERS !== 'undefined' ? DEMO_USERS : []; };
  const coreNames = () => (typeof DEMO_USERS !== 'undefined' ? DEMO_USERS : []);
  const el = (t, c, txt) => { const e = document.createElement(t); if (c) e.style.cssText = c; if (txt != null) e.textContent = txt; return e; };
  const btn = (txt, title, fn, c) => { const b = el('button', c || 'padding:2px 9px', txt); b.className = 'sec'; b.type = 'button'; if (title) b.title = title; b.onclick = fn; return b; };
  const say = (t, err) => { try { toast(t, err); } catch (e) { /* optional */ } };
  const bar = el('div', 'display:flex;gap:4px;flex-wrap:wrap;margin:6px 0'); box.appendChild(bar);
  const hint = el('p', 'font-size:12px;opacity:.85;margin:4px 0'); box.appendChild(hint);
  const tools = el('div', 'display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:4px 0'); box.appendChild(tools);
  const stat = el('div', 'font-size:12px;opacity:.9;margin:2px 0 6px', ''); box.appendChild(stat);
  const body = el('div', 'max-height:480px;overflow:auto;border:1px solid var(--line);border-radius:8px;padding:6px'); body.className = 'vbody'; box.appendChild(body);
  const tabBtns = {}, flashKeys = new Set(), workKeys = new Set(), freshKeys = new Set();
  for (const t of TABS) { const b = el('button', 'padding:5px 12px;border-radius:8px 8px 0 0;font-weight:700', t.label); b.className = 'sec'; b.type = 'button'; b.onclick = () => show(t.id); bar.appendChild(b); tabBtns[t.id] = b; }
  const inGame = r => r.use && r.chosen && r.ms[r.chosen - 1];
  const counts = async () => { for (const t of TABS) { const rows = state[t.id] || (state[t.id] = await op('lib', t.id, coreNames()) || []); const use = rows.filter(inGame).length; tabBtns[t.id].textContent = t.label + ' (' + use + '/' + rows.length + ')'; tabBtns[t.id].title = use + ' von ' + rows.length + ' Zeilen sind im Spiel'; } };
  const mark = () => { for (const t of TABS) { tabBtns[t.id].style.background = t.id === cur ? '#2a4a8a' : ''; tabBtns[t.id].style.color = t.id === cur ? '#fff' : ''; } };
  async function refresh(kind) { state[kind] = await op('lib', kind, coreNames()) || []; if (cur === kind) draw(); counts(); }
  const busy = new Set();
  async function make(kind, id, k, b, s) {
    const key = kind + '|' + id + '|' + k; if (busy.has(key) || workKeys.has(key)) return; busy.add(key); workKeys.add(key); window.dispatchEvent(new CustomEvent('wr-voice-variant',{detail:{kind,id,k,state:'working'}})); let completed = false; const old = b.textContent; b.textContent = '…'; b.disabled = true; if (s) s.classList.add('work');
    try { const r = await op('libMake', kind, id, k); workKeys.delete(key); if (r && r.ok) { completed = true; freshKeys.add(key); window.dispatchEvent(new CustomEvent('wr-voice-variant',{detail:{kind,id,k,state:'done'}})); flashKeys.add(key); setTimeout(() => { flashKeys.delete(key); }, 2400); await refresh(kind); if (r.why) say('Variante ' + k + ' erzeugt, aber ⚠ ' + r.why + ' (nach 5 Versuchen; zum Anhören ▶)', true); } else say((r && r.msg) || 'Nicht möglich', true); }
    catch (e) { say('Fehler: ' + (e && e.message || e), true); } finally { if (!completed) window.dispatchEvent(new CustomEvent('wr-voice-variant',{detail:{kind,id,k,state:'failed'}})); busy.delete(key); workKeys.delete(key); b.textContent = old; b.disabled = false; if (s) s.classList.remove('work'); }
  }
  window.addEventListener('wr-voice-variant', e => { const d=e.detail||{}; if(d.kind!=='name') return; const key=d.kind+'|'+d.id+'|'+d.k; if(d.state==='working') workKeys.add(key); else { workKeys.delete(key); if(d.state==='done') freshKeys.add(key); } if(cur==='name') { if(d.state==='done') refresh('name'); else draw(); } });
  function slot(kind, r, k) {
    const ms = r.ms[k - 1], bad = r.bad[k - 1], isCh = r.chosen === k && !!ms, key = kind + '|' + r.id + '|' + k;
    const s = el('div', 'display:inline-flex;align-items:center;gap:3px;padding:1px 4px;border-radius:7px;margin-right:4px;' + (isCh && r.use ? 'background:#1f9d5533;outline:2px solid #1f9d55;' : isCh ? 'outline:1px dashed #1f9d5588;' : '') + (bad ? 'border-bottom:2px solid #ff9a1a;' : '')); s.className = 'vslot'; s.dataset.key = key;
    if (freshKeys.has(key)) s.classList.add('fresh'); if (flashKeys.has(key)) s.classList.add('flash'); if (workKeys.has(key)) s.classList.add('work');
    const rd = el('input'); rd.type = 'radio'; rd.name = 'c_' + kind + r.id; rd.checked = isCh; rd.disabled = !ms; rd.title = ms ? 'Diese Variante ins Spiel übernehmen (setzt die Zeile auch auf „ins Spiel“)' : 'noch nicht erzeugt';
    rd.onchange = async () => { const q = await op('libChoose', kind, r.id, k); if (q && q.ok) refresh(kind); else say((q && q.msg) || 'Nicht möglich', true); };
    const pl = btn('▶', ms ? 'Anhören (' + (ms / 1000).toFixed(1) + ' s)' + (bad ? ' · ⚠ ' + bad : '') : 'noch nicht erzeugt', async () => { const q = await op('libPlay', kind, r.id, k); if (!q || !q.ok) say((q && q.msg) || 'Nicht möglich', true); }, 'padding:1px 7px'); pl.disabled = !ms;
    const nb = btn(String(k), (ms ? 'Auf die Zahl klicken: genau diese Variante ' + k + ' neu erzeugen' : 'Auf die Zahl klicken: diese Variante ' + k + ' erzeugen') + ' (wird nicht abgespielt)', () => make(kind, r.id, k, nb, s), 'padding:1px 8px;font-weight:700;' + (ms ? '' : 'background:#c98a00;color:#fff')); nb.className = 'sec';
    s.append(rd, pl, nb); if (bad) s.appendChild(el('span', 'color:#ff9a1a;font-size:12px', '⚠')); return s;
  }
  /** a bot name is changed: the old sounds go, the name is saved (also for the game), the three new variants are made automatically */
  async function renameBot(r, nv, tx) {
    const core = coreNames(), i = core.indexOf(r.text); let q;
    if (i >= 0) { q = await op('libRename', r.text, nv); if (!q || !q.ok) { say((q && q.msg) || 'Nicht möglich', true); tx.value = r.text; return; } core[i] = q.name; try { api.saveConfig({ botNames: core.slice(0, 20) }); api.ctl({ type: 'botNames', names: core.slice(0, 20) }); } catch (e) { /* optional */ } }
    else { q = await op('libText', 'name', r.id, nv); if (q && q.ok === false) { say(q.msg || 'Nicht möglich', true); tx.value = r.text; return; } }
    const newName = (q && q.name) || nv; await refresh('name'); say('Name geändert: „' + newName + '“, die Varianten werden jetzt erzeugt ...');
    const rr = await op('libMissing', 'name', coreNames(), newName); if (rr && rr.ok === false) say(rr.msg || 'Nicht möglich', true); await refresh('name');
  }
  function runAll(label, fn) {
    return async () => { if (running) { say('Es läuft schon etwas, bitte warten oder abbrechen.', true); return; } running = true; body.classList.add('run'); stat.textContent = label + ' ...'; try { const r = await fn(); if (r && r.ok === false) say(r.msg || 'Nicht möglich', true); } finally { running = false; body.classList.remove('run'); body.classList.remove('ack'); void body.offsetWidth; body.classList.add('ack'); } };
  }
  function draw() {
    mark(); const t = TABS.find(x => x.id === cur); hint.textContent = t.hint; tools.textContent = ''; body.textContent = ''; stat.textContent = '';
    const rows = state[cur] || [], kind = cur;
    tools.appendChild(btn('Alle fehlenden erzeugen', 'Erzeugt alle noch fehlenden Varianten dieser Liste nacheinander (der Server muss laufen)', runAll('Alle fehlenden Varianten werden erzeugt', () => op('libMissing', kind, coreNames())), 'padding:3px 10px;background:#1f9d55;color:#fff'));
    tools.appendChild(btn('Alle ⚠ neu', 'Erzeugt nur die Varianten neu, die mit ⚠ markiert sind', runAll('Die markierten Varianten werden neu erzeugt', () => op('libBad', kind, coreNames()))));
    tools.appendChild(btn('Abbrechen', 'Stoppt das Erzeugen (Fertiges bleibt)', () => op('libCancel')));
    tools.appendChild(btn(t.id === 'name' ? '+ Name' : '+ Zeile', t.id === 'name' ? 'Eigenen Namen hinzufügen (3 Varianten werden erzeugt)' : 'Neue Zeile mit eigenem Text', async () => { const r = await op('libAdd', kind, t.id === 'name' ? 'Alex' : 'Your sentence here,'); if (r && r.ok === false) say(r.msg, true); await refresh(kind); }));
    if (t.editable) tools.appendChild(btn('Standardtexte ergänzen', 'Fügt die Beispielsätze hinzu, die noch fehlen', async () => { const r = await op('libDefaults', kind); say((r && r.added || 0) + ' Beispielsätze ergänzt'); refresh(kind); }));
    else tools.appendChild(btn('Ordner öffnen (WAV zum Anhören)', 'Öffnet einen Ordner mit abspielbaren WAV-Dateien der Bot-Namen und Einleitungen', async () => { const q = await api.voiceOpenBotFolder(names()); say(q && q.count ? q.count + ' WAV-Dateien im Ordner' : 'Noch nichts zum Anhören da.', !(q && q.count)); }));
    if (t.id === 'name') { const sel = el('select', 'min-width:150px'); sel.appendChild(new Option('alle zeigen', '')); for (const r of rows) sel.appendChild(new Option(r.text, r.id)); sel.value = state._botFilter || ''; sel.onchange = () => { state._botFilter = sel.value; draw(); }; tools.appendChild(sel); }
    const filt = state._botFilter; const list = t.id !== 'name' || !filt ? rows : rows.filter(r => r.id === filt);
    const full = rows.filter(r => r.ms.every(Boolean)).length, nbad = rows.reduce((a, r) => a + r.bad.filter(Boolean).length, 0);
    stat.textContent = rows.length + ' Zeilen, davon ' + full + ' mit allen 3 Varianten, ' + rows.filter(inGame).length + ' im Spiel' + (nbad ? ', ' + nbad + ' Varianten mit ⚠' : '') + '. Zahl anklicken = diese Variante neu erzeugen (ohne Abspielen). Punkt = Variante wählen (setzt die Zeile ins Spiel).';
    const head = el('div', 'display:grid;grid-template-columns:' + (t.id === 'name' ? '58px' : '26px') + ' 54px 1fr auto;gap:6px;font-size:12px;opacity:.7;margin-bottom:2px'); for (const h of ['#', 'ins Spiel', t.what, 'Variante 1 · 2 · 3']) head.appendChild(el('span', '', h)); body.appendChild(head);
    list.forEach(r => {
      const row = el('div', 'display:grid;grid-template-columns:' + (t.id === 'name' ? '58px' : '26px') + ' 54px 1fr auto;gap:6px;align-items:center;padding:3px 0;border-top:1px solid #ffffff14');
      const number = el('span', 'opacity:.85;font-size:12px;display:flex;align-items:center;gap:4px', String(rows.indexOf(r) + 1)); const botIndex = t.id === 'name' ? coreNames().indexOf(r.text) : -1; if (botIndex >= 0 && window.WR_BOT_AVATARS?.length) { const img = document.createElement('img'); img.src = window.WR_BOT_AVATARS[botIndex % window.WR_BOT_AVATARS.length]; img.alt = ''; img.title = 'Profilbild von ' + r.text; img.style.cssText = 'width:24px;height:24px;border-radius:50%;flex:none'; number.appendChild(img); } row.appendChild(number);
      if (t.id === 'name') row.appendChild(el('span', 'justify-self:center;opacity:.6', '✓')); else {
        const use = el('input'); use.type = 'checkbox'; use.checked = r.use; use.disabled = !(r.chosen && r.ms[r.chosen - 1]); use.title = use.disabled ? 'Erst eine Variante erzeugen und wählen' : 'Diese Zeile im Spiel benutzen'; use.style.justifySelf = 'center';
        use.onchange = async () => { await op('libUse', kind, r.id, use.checked); refresh(kind); }; row.appendChild(use);
      }
      if (t.editable || t.id === 'name') { const tx = el('input', 'width:100%;min-width:120px'); tx.type = 'text'; tx.value = r.text; tx.maxLength = t.id === 'name' ? 20 : 200; tx.placeholder = t.id === 'name' ? 'Name' : 'Text eintragen (englisch)';
        tx.onchange = async () => {
          const nv = tx.value.trim(); if (!nv || nv === r.text) { tx.value = r.text; return; }
          if (r.ms.some(Boolean) && !confirm(t.id === 'name' ? 'Der Name „' + r.text + '“ wird zu „' + nv + '“ geändert. Die 3 alten Varianten werden gelöscht, die neuen werden automatisch erzeugt (der Server muss laufen). Fortfahren?' : 'Der Text wurde geändert: die 3 Varianten dieser Zeile werden gelöscht und müssen neu erzeugt werden. Fortfahren?')) { tx.value = r.text; return; }
          if (t.id === 'name') await renameBot(r, nv, tx); else { const q = await op('libText', kind, r.id, tx.value); if (q && q.ok === false) say(q.msg || 'Nicht möglich', true); await refresh(kind); }
        }; row.appendChild(tx); }
      else row.appendChild(el('b', '', r.text));
      const sl = el('div', 'display:flex;align-items:center;flex-wrap:wrap'); for (let k = 1; k <= 3; k++) sl.appendChild(slot(kind, r, k));
      if (kind === 'cintro') { const label = el('label', 'display:inline-flex;align-items:center;gap:3px;margin-left:6px;font-size:12px'); const check = document.createElement('input'); check.type='checkbox'; check.checked=!!r.tour; check.disabled=!(r.chosen && r.ms[r.chosen-1]); check.title='Diesen Satz bei Kamerafahrt ohne neue Punkte verwenden'; check.onchange=async()=>{const q=await op('libTourUse',kind,r.id,check.checked); if (!q?.ok) say('Auswahl konnte nicht gespeichert werden',true); await refresh(kind);}; label.append(check,document.createTextNode('Ohne Punkte')); sl.appendChild(label); }
      if (kind === 'cintro') { const active = rows.filter(inGame), total = active.reduce((sum, x) => sum + (x.weight || 100), 0), tourRows = rows.filter(x => x.tour && x.chosen && x.ms[x.chosen-1]), tourTotal = tourRows.reduce((sum,x)=>sum+(x.weight||100),0); const wrap = el('label', 'display:inline-flex;align-items:center;gap:4px;flex-wrap:wrap;margin-left:6px;font-size:12px'); const slider = el('input', 'width:90px'); slider.type='range'; slider.min='1'; slider.max='100'; slider.value=String(r.weight || 100); slider.title='Gewichtung dieses Satzes: ein größerer Wert wird öfter ausgewählt'; slider.disabled=!inGame(r) && !r.tour; const pct=(v,t)=>t?(Math.round(1000*v/t)/10).toLocaleString('de-DE')+' %':'–'; const result=el('span', '', 'Punkte: ' + (inGame(r) ? pct(r.weight||100,total) : 'aus') + ' · Ohne Punkte: ' + (r.tour ? pct(r.weight||100,tourTotal) : 'aus')); slider.onchange=async()=>{const q=await op('libWeight',kind,r.id,+slider.value); if (!q?.ok) say('Gewichtung konnte nicht gespeichert werden',true); await refresh(kind);}; wrap.append(el('span','','Häufigkeit'),slider,result); sl.appendChild(wrap); }
      if (t.editable || r.custom) sl.appendChild(btn('🗑', 'Zeile löschen', async () => { if (confirm('Diese Zeile mit ihren Varianten löschen?')) { await op('libDel', kind, r.id); refresh(kind); } }, 'padding:1px 7px')); row.appendChild(sl); body.appendChild(row);
    });
    if (!list.length) body.appendChild(el('div', 'opacity:.7;padding:8px', 'Noch keine Zeilen. „+ Zeile“ drücken oder „Standardtexte ergänzen“.'));
  }
  function drawTest() {
    stat.textContent = 'Spielt eine zufällige Kombination so ab, wie das Spiel sie bei einem neuen Bot spricht: eine Einleitung, ein Bot-Name, ein Schlusssatz (nur Zeilen im Spiel mit gewählter Variante).';
    const row = el('div', 'display:flex;gap:6px;align-items:center;flex-wrap:wrap'); const n = el('input', 'width:60px'); n.type = 'number'; n.min = 1; n.max = 20; n.value = 3; const info = el('span', 'font-size:12px;opacity:.9', '');
    const go = btn('Zufällige Kombinationen testen', 'Spielt so viele Kombinationen nacheinander ab', async () => {
      if (go.classList.contains('busy')) return; go.classList.add('busy'); go.disabled = true; const N = Math.max(1, Math.min(20, +n.value || 3)); const out = [];
      try { for (let i = 0; i < N; i++) { info.textContent = 'Kombination ' + (i + 1) + ' von ' + N + ' ...'; const r = await op('compose', names()); if (!r || !r.ok) { say((r && r.msg) || 'Nicht möglich', true); info.textContent = (r && r.msg) || ''; break; } out.push((i + 1) + ': ' + r.desc); info.textContent = out.join('   '); await new Promise(res => setTimeout(res, (r.ms || 3000) + 900)); } if (out.length) say(out.length + ' Kombinationen abgespielt'); }
      finally { go.classList.remove('busy'); go.disabled = false; }
    }, 'padding:3px 10px;background:#1f9d55;color:#fff');
    row.append(go, el('span', '', 'Anzahl'), n, info); body.appendChild(row);
    const ov = el('div', 'margin-top:10px;font-size:13px'); const lines = []; for (const t of TABS) { if (t.id === 'test') continue; const rows = state[t.id] || []; const use = rows.filter(inGame); lines.push('<b>' + t.label + ':</b> ' + use.length + ' von ' + rows.length + ' Zeilen im Spiel' + (use.length && t.id !== 'name' ? ' &ndash; ' + use.map(r => '„' + String(r.text).replace(/</g, '&lt;') + '“').slice(0, 12).join(', ') : '')); }
    ov.innerHTML = lines.join('<br>'); body.appendChild(ov);
  }
  function show(id) { cur = TABS.some(t => t.id === id) ? id : 'intro'; try { localStorage.setItem('vlibTab', cur); } catch (e) { /* optional */ } refresh(cur); }
  api.onVoiceLib(m => {
    if (m.error) { say(m.error, true); stat.textContent = m.error; return; }
    if (m.start) { stat.textContent = 'Erzeuge ' + m.total + ' Varianten ...'; return; }
    if (m.progress) { stat.textContent = 'Erzeuge ' + (m.progress.i + 1) + ' von ' + m.progress.total + ' (Variante ' + m.progress.k + ') ...'; const key = cur + '|' + m.progress.id + '|' + m.progress.k; document.querySelectorAll('.vslot.work').forEach(e => { if (!workKeys.has(e.dataset.key)) e.classList.remove('work'); }); const s = body.querySelector('[data-key="' + key + '"]'); if (s) { s.classList.add('work'); s.scrollIntoView({ block: 'nearest' }); } return; }
    if (m.making && m.attempt > 1) { stat.textContent = 'Versuch ' + m.attempt + ' von 5: ' + (m.why || ''); return; }
    if (m.done) { stat.textContent = (m.cancelled ? 'Abgebrochen: ' : 'Fertig: ') + m.made + ' Varianten erzeugt.'; if (cur !== 'test') refresh(cur); else counts(); if (!m.cancelled && m.made) say(m.made + ' Varianten erzeugt'); return; }      // (the end message also has a number "made": it must be handled before the single-variant message)
    if (m.made) { const k = m.made.kind + '|' + m.made.id + '|' + m.made.k; flashKeys.add(k); setTimeout(() => flashKeys.delete(k), 2400); if (!body.contains(document.activeElement) || document.activeElement.tagName !== 'INPUT') refresh(m.made.kind); return; }
  });
  const initNames = (typeof cfgReady !== 'undefined' ? cfgReady : Promise.resolve({}));
  initNames.then(cf => { try { if (cf && Array.isArray(cf.botNames) && cf.botNames.length === 20 && typeof DEMO_USERS !== 'undefined') { DEMO_USERS.splice(0, 20, ...cf.botNames.map(String)); api.ctl({ type: 'botNames', names: DEMO_USERS.slice(0, 20) }); } } catch (e) { /* optional */ } show(cur); window.__vlibShow = show; window.__vlibCounts = counts; });
})();

// ---- the overview of the speech tab: quick start with a check list, navigation, search, remembered open sections ----
(function () {
  const dash = document.getElementById('vdash'); if (!dash || !window.api) return;
  const api = window.api, op = (...a) => api.voiceIntro(...a);
  const el = (t, c, txt) => { const e = document.createElement(t); if (c) e.style.cssText = c; if (txt != null) e.textContent = txt; return e; };
  const btn = (txt, title, fn, c) => { const b = el('button', c || 'padding:3px 10px', txt); b.className = 'sec'; b.type = 'button'; if (title) b.title = title; b.onclick = fn; return b; };
  const say = (t, err) => { try { toast(t, err); } catch (e) { /* optional */ } };
  const fld = k => document.querySelector('[data-xo="' + k + '"]');
  const val = k => { const f = fld(k); return f ? (f.type === 'checkbox' ? f.checked : f.value) : undefined; };
  const set = (k, v) => { const f = fld(k); if (!f) return false; if (f.type === 'checkbox') f.checked = !!v; else f.value = v; f.dispatchEvent(new Event('input', { bubbles: true })); f.dispatchEvent(new Event('change', { bubbles: true })); return true; };
  const secs = () => [...document.querySelectorAll('details.vsec')];
  const openSec = (id, scroll) => { const d = document.querySelector('details.vsec[data-sec="' + id + '"]'); if (!d) return; d.open = true; if (scroll) d.scrollIntoView({ block: 'start', behavior: 'smooth' }); };
  const goTab = tab => { openSec('bausteine', true); try { localStorage.setItem('vlibTab', tab); if (window.__vlibShow) window.__vlibShow(tab); } catch (e) { /* optional */ } };
  // --- header
  const head = el('div', 'display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:4px'); const title = el('b', 'font-size:15px', 'Schnellstart: Begrüßung testen'); const overall = el('span', 'padding:2px 10px;border-radius:10px;font-weight:700;font-size:12px;background:#555;color:#fff', 'prüfe ...'); head.append(title, overall); dash.appendChild(head);
  const list = el('div', 'border:1px solid var(--line);border-radius:10px;padding:6px 10px;margin:4px 0'); dash.appendChild(list);
  const bar = el('div', 'display:flex;gap:6px;flex-wrap:wrap;margin:6px 0'); dash.appendChild(bar);
  const nav = el('div', 'display:flex;gap:5px;flex-wrap:wrap;margin:6px 0;align-items:center'); dash.appendChild(nav);
  const search = el('input', 'min-width:220px;width:100%;box-sizing:border-box'); search.type = 'search'; search.placeholder = 'Einstellung suchen (z. B. Server, Bots, Länder, Lautstärke) ...'; dash.appendChild(search);
  // --- the check list
  async function check() {
    let srv = false; try { srv = !!(await api.voiceCheck()).ok; } catch (e) { /* off */ }
    const cnt = {}; for (const k of ['intro', 'outro', 'name']) { const rows = await op('lib', k, typeof DEMO_USERS !== 'undefined' ? DEMO_USERS : []) || []; cnt[k] = { n: rows.length, use: rows.filter(r => r.use && r.chosen && r.ms[r.chosen - 1]).length }; }
    const vol = +val('voiceVol') || 0, sfxEl = document.getElementById('sfxVol'), sfx = sfxEl ? Math.round((parseFloat(sfxEl.value) || 0) * 100) : 100;
    const rows = [
      [srv ? 'Sprachserver läuft' : 'Sprachserver aus', srv, srv ? 'Server läuft' : 'Server aus: unter „Sprachserver“ starten', () => { const b = document.getElementById('voiceSrvStart'); if (b) b.click(); }, 'Start', true],
      ['Bausteine im Spiel benutzen', val('voiceIntroOn') !== false, 'Schalter „Gespeicherte Bausteine im Spiel benutzen“', () => set('voiceIntroOn', true), 'Einschalten', true],
      ['Einleitung: mindestens 1 Zeile im Spiel', cnt.intro.use > 0, cnt.intro.use + ' von ' + cnt.intro.n + ' Zeilen im Spiel', () => goTab('intro'), 'Öffnen', true],
      ['Name: Bots mit gewählter Variante', cnt.name.use >= 1, cnt.name.use + ' von ' + cnt.name.n + ' Namen gewählt', () => goTab('name'), 'Öffnen', true],
      ['Schlusssatz: mindestens 1 Zeile im Spiel', cnt.outro.use > 0, cnt.outro.use + ' von ' + cnt.outro.n + ' Zeilen im Spiel', () => goTab('outro'), 'Öffnen', true],
      ['Bots ausprobieren und aussprechen', !!val('voiceBots') && !!val('voiceBotsSpeak'), 'zwei Schalter unter „Test mit Bots“', () => { set('voiceBots', true); set('voiceBotsSpeak', true); }, 'Einschalten', true],
      ['„Neue Namen live erzeugen“ ist ' + (val('voiceLiveGen') ? 'an' : 'aus'), !val('voiceLiveGen'), val('voiceLiveGen') ? 'Namen werden auch im Spiel erzeugt; benötigt Grafikspeicher' : 'schont die Grafikkarte im Spiel', () => set('voiceLiveGen', false), 'Ausschalten', false],
      ['„Ländernamen sprechen“ ist ' + (val('voiceCountries') ? 'an' : 'aus'), !val('voiceCountries'), val('voiceCountries') ? 'Länderansagen sind aktiviert' : 'bei Bedarf einschalten, wenn die Ländernamen erzeugt sind', () => set('voiceCountries', false), 'Ausschalten', false],
      ['Lautstärke der Stimme ausreichend', vol >= 40, 'jetzt ' + vol + ' %', () => set('voiceVol', 80), 'Auf 80 % setzen', true],
      ['Effekte-Lautstärke nicht auf 0 (die Stimme läuft über den Effekte-Regler)', sfx >= 10, 'jetzt ' + sfx + ' %' + (sfx < 10 ? ' (stumm: die Stimme ist nicht zu hören)' : ''), () => { const e = document.getElementById('sfxVol'); if (e) { e.value = 0.5; e.dispatchEvent(new Event('input', { bubbles: true })); } }, 'Auf 50 % setzen', true]
    ];
    list.textContent = ''; let must = 0, bad = 0;
    for (const [label, ok, info, fix, fixLabel, required] of rows) {
      const r = el('div'); r.className = 'vchk'; const sym = el('span', '', ok ? '✓' : required ? '✗' : '!'); sym.className = ok ? 'ok' : required ? 'no' : 'info'; r.appendChild(sym);
      const t = el('div'); t.appendChild(el('b', '', label)); t.appendChild(el('span', 'opacity:.75;margin-left:8px;font-size:12px', info)); r.appendChild(t);
      if (!ok) r.appendChild(btn(fixLabel, 'Behebt diesen Punkt', async () => { await fix(); setTimeout(check, 600); }, 'padding:1px 9px;font-size:12px')); else r.appendChild(el('span'));
      list.appendChild(r); if (!ok && required) must++; if (!ok) bad++;
    }
    overall.textContent = must ? must + ' Punkt(e) fehlen' : bad ? 'bereit (' + bad + ' Empfehlung)' : 'alles bereit'; overall.style.background = must ? '#a52a3a' : bad ? '#c98a00' : '#1f9d55';
  }
  bar.append(
    btn('Für den Begrüßungs-Test einstellen', 'Stellt alle Schalter für den Test mit den Bots richtig (Bausteine an, Bots sprechen, Simulation und Live-Erzeugung aus, Länder aus, Stimme laut genug)', async () => {
      const ch = []; for (const [k, v, n] of [['voiceIntroOn', true, 'Bausteine im Spiel'], ['voiceBots', true, 'Bots ausprobieren'], ['voiceBotsSpeak', true, 'Bots aussprechen'], ['voiceLiveGen', false, 'Live-Erzeugung aus'], ['voiceCountries', false, 'Länder aus']]) if (val(k) !== v) { set(k, v); ch.push(n); }
      if ((+val('voiceVol') || 0) < 40) { set('voiceVol', 80); ch.push('Lautstärke 80 %'); }
      say(ch.length ? 'Eingestellt: ' + ch.join(', ') : 'Es war schon alles richtig eingestellt.'); setTimeout(check, 700);
    }, 'padding:4px 12px;background:#1f9d55;color:#fff;font-weight:700'),
    btn('Prüfen', 'Liste neu prüfen', check),
    btn('Einstellungsdatei öffnen', 'Öffnet den Ordner mit der Datei einstellungen.json: dort stehen alle Einstellungen, ohne den Inworld-Schlüssel (zum Nachsehen und zum Weitergeben)', () => api.openFolder('export'))
  );
  // --- navigation
  const names = [['bausteine', 'Bausteine'], ['server', 'Server'], ['wer', 'Wer wird begrüßt'], ['hoertest', 'Hörtest'], ['bots', 'Bots'], ['aufraeumen', 'Aufräumen']];
  nav.appendChild(el('span', 'font-size:12px;opacity:.75', 'Springen zu:')); for (const [id, lab] of names) nav.appendChild(btn(lab, 'Öffnet den Abschnitt „' + lab + '“', () => openSec(id, true), 'padding:2px 9px;font-size:12px'));
  nav.appendChild(btn('Alle zuklappen', 'Klappt alle Abschnitte zu', () => secs().forEach(d => { d.open = false; }), 'padding:2px 9px;font-size:12px'));
  nav.appendChild(btn('Alle aufklappen', 'Klappt alle Abschnitte auf', () => secs().forEach(d => { d.open = true; }), 'padding:2px 9px;font-size:12px'));
  // --- remember open sections
  let saved = {}; try { saved = JSON.parse(localStorage.getItem('vsecOpen') || '{}'); } catch (e) { saved = {}; }
  for (const d of secs()) { const id = d.dataset.sec; if (id in saved) d.open = !!saved[id]; d.addEventListener('toggle', () => { saved[id] = d.open; try { localStorage.setItem('vsecOpen', JSON.stringify(saved)); } catch (e) { /* optional */ } }); }
  // --- search: hides everything that does not match, opens sections with matches
  search.addEventListener('input', () => {
    const q = search.value.trim().toLowerCase();
    for (const d of secs()) {
      const kids = [...d.children].filter(c => c.tagName !== 'SUMMARY'); let any = false;
      for (const c of kids) { const txt = (c.textContent + ' ' + [...c.querySelectorAll('[title],[placeholder]')].map(x => (x.title || '') + ' ' + (x.placeholder || '')).join(' ')).toLowerCase(); const hit = !q || txt.includes(q) || c.id === 'vlib'; c.style.display = hit ? '' : 'none'; if (hit && q) any = true; }
      d.style.display = !q || any || d.querySelector('summary').textContent.toLowerCase().includes(q) ? '' : 'none'; if (q && any) d.open = true;
    }
  });
  setTimeout(check, 1500); setInterval(() => { if (document.visibilityState === 'visible') check(); }, 12000);
})();
