// Settings window: the block "Inworld-Moderator und In-Game-Moderator" (Inworld TTS). The key goes straight to the main process and is never shown again
// (only its last four characters). Shows which speech system is active, the connection, today's use and the warnings.
(() => {
  const $m = id => document.getElementById(id);
  if (!$m('modStatus')) return;
  const sw = document.querySelector('[data-xo="modOn"]'), ig = document.querySelector('[data-xo="igOn"]'), voiceSel = document.querySelector('[data-xo="modVoice"]'), volR = document.querySelector('[data-xo="modVol"]');
  const fmtN = n => Math.round(n).toLocaleString('de-DE');
  const ST = { connected: 'verbunden', disconnected: 'noch nicht verbunden (erster Satz baut die Verbindung auf)', error: 'Fehler', nokey: 'kein Schlüssel' };
  async function refresh() {
    let s; try { s = await api.modStatus(); } catch (e) { return; }
    const on = !!(sw && sw.checked), old = !!(ig && ig.checked), vs = 'Stimme ' + (voiceSel ? voiceSel.value : '') + ', Lautstärke ' + (volR ? volR.value : '') + ' %';
    $m('modActive').textContent = on && old ? 'Aktiv: Inworld-Moderator (' + vs + '). Der In-Game-Moderator (alte Stimme) springt nur ein, wenn eine Aufnahme fehlt.' : on ? 'Aktiv: nur der Inworld-Moderator (' + vs + '). Der In-Game-Moderator (alte Stimme) ist aus.' : old ? 'Aktiv: nur der In-Game-Moderator (alte Stimme). Der Inworld-Moderator ist aus.' : 'Beide aus: es wird nichts gesprochen.';
    $m('modActive').style.color = on || old ? '#7dff9a' : '#ffb347';
    $m('modKeyHint').textContent = s.hasKey ? 'gespeichert (endet auf ' + s.keyHint + ')' : 'kein Schlüssel gespeichert';
    $m('modStatus').textContent = 'Verbindung: ' + (ST[s.status] || s.status) + (s.error ? ' – ' + s.error : '') + '  ·  heute verbraucht: ' + fmtN(s.used) + ' von ' + fmtN(s.limit) + ' Zeichen (' + s.calls + ' Sätze), verbleibend: ' + fmtN(s.left) + '  ·  Modell: ' + s.model;
    const w = [];
    if (!s.hasKey) w.push('Kein API-Schlüssel: der Moderator bleibt stumm.');
    if (s.left <= 0) w.push('Tagesgrenze erreicht: der Moderator bleibt bis morgen stumm.');
    else if (s.left < 25000) w.push('Fast am Tageslimit: noch ' + fmtN(s.left) + ' Zeichen.');
    if (s.status === 'error') w.push('Der letzte Aufruf ist fehlgeschlagen; der Moderator schweigt bei Fehlern.');
    $m('modWarn').textContent = w.join('  ');
  }
  $m('modKeySave').onclick = async () => { const k = $m('modKey').value.trim(); if (!k) return; await api.modSetKey(k); $m('modKey').value = ''; refresh(); };
  $m('modKeyDel').onclick = async () => { if (!confirm('Den gespeicherten Inworld-Schlüssel löschen?')) return; await api.modSetKey(''); refresh(); };
  $m('modTest').onclick = () => { api.ctl({ type: 'modTest' }); $m('modLast').textContent = 'Test läuft …'; };
  $m('modVoiceCheck').onclick = async () => {
    $m('modVoiceMsg').textContent = 'prüfe …';
    const r = await api.modVoices().catch(e => ({ ok: false, error: String(e) }));
    $m('modVoiceMsg').textContent = r.ok ? 'vorhanden: ' + (r.have.join(', ') || 'keine') + (r.missing.length ? '  ·  nicht gefunden: ' + r.missing.join(', ') : '') + '  (' + r.total + ' englische Stimmen im Konto)' : 'Fehler: ' + r.error;
    refresh();
  };
  const steps = []; api.onCtl(m => { if (m && m.type === 'modStep') { const d = new Date(), p = n => String(n).padStart(2, '0'); steps.push(p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds()) + '  ' + m.text); while (steps.length > 12) steps.shift(); const el = $m('modSteps'); if (el) { el.textContent = steps.join('\n'); el.scrollTop = el.scrollHeight; } } });
  api.onCtl(m => { if (m && m.type === 'modSpoke') { $m('modLast').textContent = m.text ? 'Zuletzt: „' + m.text + '“' : 'Stumm geblieben (' + (m.error === 'nokey' ? 'kein Schlüssel' : m.error === 'limit' ? 'Tagesgrenze' : m.error || 'Fehler') + ')'; refresh(); } });
  for (const f of [sw, ig, voiceSel, volR]) if (f) f.addEventListener('change', () => setTimeout(refresh, 50));
  // the mascot: settings in config.json "moderatorMascot" (the game saves the place when it is dragged there)
  { const on = $m('mascotOn'), size = $m('mascotSize'), th = $m('mascotThresh'), old = $m('mascotOld');
    let cur = { on: true, size: 100, thresh: 0.1, x: null, y: null, oldVoice: false };
    const show = () => { $m('mascotSizeV').textContent = size.value; $m('mascotThreshV').textContent = (+th.value).toFixed(2).replace('.', ','); };
    const save = async (extra) => { try { const c = await api.loadConfig(); cur = { ...cur, ...(c.moderatorMascot || {}) }; } catch (e) { /* keep */ } cur = { ...cur, on: on.checked, size: +size.value, thresh: +th.value, oldVoice: old.checked, ...(extra || {}) }; api.saveConfig({ moderatorMascot: cur }); api.ctl({ type: 'mascot', o: cur }); show(); };
    api.loadConfig().then(c => { cur = { ...cur, ...((c && c.moderatorMascot) || {}) }; on.checked = cur.on !== false; size.value = cur.size; th.value = cur.thresh; old.checked = cur.oldVoice === true; show(); });
    on.addEventListener('change', () => save()); old.addEventListener('change', () => save()); size.addEventListener('input', () => save()); th.addEventListener('input', () => save());
    $m('mascotHome').onclick = () => save({ x: null, y: null });
    const places = () => document.querySelectorAll('[data-mpinfo]').forEach(e => { e.textContent = cur.places && cur.places[e.dataset.mpinfo] ? 'eigener Platz' : 'wie normal'; });
    document.querySelectorAll('[data-mp]').forEach(b => { b.onclick = () => api.ctl({ type: 'mascotPlace', op: b.dataset.mp, key: b.dataset.k }); });
    api.loadConfig().then(c => { cur.places = ((c && c.moderatorMascot) || {}).places; places(); });
    api.onCtl(m => { if (m && m.type === 'mascotMoved' && m.o) { cur.places = m.o.places; places(); } });
    api.onCtl(m => { if (m && m.type === 'mascotMoved' && m.o) { cur = { ...cur, x: m.o.x, y: m.o.y, size: m.o.size }; if (m.o.size != null) size.value = m.o.size; show(); } });
  }
  refresh(); setInterval(() => { if (!document.hidden) refresh(); }, 5000);
})();

// recording block: show the groups of sentences and what is missing, record the ticked ones on a click (after asking, because it costs money once)
(() => {
  const btn = document.getElementById('nvMake'), info = document.getElementById('nvInfo'), box = document.getElementById('nvGroups'); if (!btn || !box || !window.api || !window.api.nvPlan) return;
  const ticked = new Set(); let seen = false, last = null;
  const show = p => {
    if (!p) return; last = p;
    if (!seen && p.groups) { seen = true; for (const g of p.groups) if (g.todo) ticked.add(g.id); }
    if (!box.contains(document.activeElement)) {
      box.textContent = '';
      for (const g of p.groups || []) {
        const row = document.createElement('label'); row.className = 'sw';
        row.innerHTML = '<input type="checkbox"><span class="tr"><i></i></span><em></em>';
        const cb = row.querySelector('input'); cb.checked = ticked.has(g.id); cb.onchange = () => { if (cb.checked) ticked.add(g.id); else ticked.delete(g.id); };
        row.querySelector('em').textContent = g.label + ': ' + (g.todo ? g.todo + ' von ' + g.all + ' fehlen (' + g.chars + ' Zeichen)' : 'alle ' + g.all + ' aufgenommen');
        box.appendChild(row);
      }
    }
    info.textContent = p.running ? 'Aufnahme läuft: ' + p.done + ' von ' + p.total : (p.error ? 'Letzter Fehler: ' + p.error + ' · ' : '') + 'Stimme ' + p.voice;
  };
  const refresh = () => window.api.nvPlan().then(show).catch(() => {});
  btn.onclick = async () => {
    const p = await window.api.nvPlan(); if (!p || p.running) return; show(p);
    const g = (p.groups || []).filter(x => ticked.has(x.id) && x.todo); if (!g.length) { info.textContent = 'Nichts markiert oder alles schon aufgenommen.'; return; }
    const n = g.reduce((t, x) => t + x.todo, 0), c = g.reduce((t, x) => t + x.chars, 0);
    if (!confirm(n + ' Sätze (' + c + ' Zeichen) einmal bei Inworld aufnehmen? Das kann Geld kosten.')) return;
    btn.disabled = true; const t = setInterval(refresh, 1000);
    try { await window.api.nvMake(g.map(x => x.id)); } finally { clearInterval(t); btn.disabled = false; refresh(); }
  };
  btn.addEventListener('mouseenter', refresh); setTimeout(refresh, 1500); setInterval(() => { if (!document.hidden) refresh(); }, 15000); document.addEventListener('change', e => { if (e.target && e.target.dataset && e.target.dataset.xo === 'modVoice') setTimeout(refresh, 800); });
})();

// sentence editor of the AI moderator (tab "Sätze"): the sentences are kept in the settings field modLines; what is not changed stays standard
(() => {
  const list = document.getElementById('mlList'); if (!list || !window.api || !window.api.modLinesInfo) return;
  const KINDS = [['welcome', 'Neuer Zuschauer wird begrüßt', '{name}'], ['score', 'Ein Zuschauer vergibt Punkte', '{name} und {country}'], ['lead', 'Führungswechsel', '{country}'], ['start', 'Rundenstart', 'keine Platzhalter'], ['end', 'Rundenende', 'keine Platzhalter'], ['winner_cap', 'Siegerehrung: Siegerland und Hauptstadt', '{country} und {capital}'], ['winner', 'Siegerehrung: Siegerland (ohne Hauptstadt)', '{country}'], ['almost', 'Ein Land gewinnt gleich', '{country}'], ['gift', 'Geschenk', '{name}'], ['bigGift', 'Großes Geschenk (ab 100 Münzen)', '{name}'], ['rose', 'Rosen', '{name}'], ['idle', 'Ruhige Phase (Einladung zum Mitspielen)', 'keine Platzhalter'], ['come_kraken', 'Auftritt: Kraken', 'keine Platzhalter'], ['come_golem', 'Auftritt: Golem', 'keine Platzhalter'], ['come_worm', 'Auftritt: Sandwurm', 'keine Platzhalter'], ['come_maw', 'Auftritt: Schlund', 'keine Platzhalter'], ['come_frost', 'Auftritt: Frostwesen', 'keine Platzhalter'], ['come_meteor', 'Auftritt: Meteor', 'keine Platzhalter'], ['come_station', 'Auftritt: Kampfstation', 'keine Platzhalter'], ['come_hero', 'Auftritt: Superheld', 'keine Platzhalter'], ['come_cat', 'Auftritt: Glückskatze', 'keine Platzhalter'], ['doom_kraken', 'Zerstörung des Globus: Kraken (Game Over)', 'keine Platzhalter'], ['doom_golem', 'Zerstörung des Globus: Golem (Game Over)', 'keine Platzhalter'], ['doom_worm', 'Zerstörung des Globus: Sandwurm (Game Over)', 'keine Platzhalter'], ['doom_maw', 'Zerstörung des Globus: Schlund (Game Over)', 'keine Platzhalter'], ['doom_frost', 'Zerstörung des Globus: Frostwesen (Game Over)', 'keine Platzhalter'], ['doom_meteor', 'Zerstörung des Globus: Meteor (Game Over)', 'keine Platzhalter'], ['doom_station', 'Zerstörung des Globus: Kampfstation (Game Over)', 'keine Platzhalter'], ['doom_hero', 'Zerstörung des Globus: Superheld (Game Over)', 'keine Platzhalter'], ['doom_cat', 'Zerstörung des Globus: Glückskatze (Game Over)', 'keine Platzhalter'], ['burst', 'Der Globus platzt (Game Over, allgemein)', 'keine Platzhalter'], ['rebuild', 'Der Globus baut sich neu auf', 'keine Platzhalter'], ['wheel', 'Das Glücksrad dreht sich', 'keine Platzhalter'], ['pick_kraken', 'Glücksrad hat gewählt: Kraken', 'keine Platzhalter'], ['pick_golem', 'Glücksrad hat gewählt: Golem', 'keine Platzhalter'], ['pick_worm', 'Glücksrad hat gewählt: Sandwurm', 'keine Platzhalter'], ['pick_maw', 'Glücksrad hat gewählt: Schlund', 'keine Platzhalter'], ['pick_frost', 'Glücksrad hat gewählt: Frostwesen', 'keine Platzhalter'], ['pick_meteor', 'Glücksrad hat gewählt: Meteor', 'keine Platzhalter'], ['pick_station', 'Glücksrad hat gewählt: Kampfstation', 'keine Platzhalter'], ['pick_hero', 'Glücksrad hat gewählt: Superheld', 'keine Platzhalter'], ['pick_cat', 'Glücksrad hat gewählt: Glückskatze', 'keine Platzhalter'], ['show_santa', 'Besucher: Weihnachtsmann', 'keine Platzhalter'], ['show_ufo', 'Besucher: UFO', 'keine Platzhalter'], ['show_cows', 'Besucher: Kühe fallen vom Himmel', 'keine Platzhalter'], ['show_astronaut', 'Besucher: Astronaut', 'keine Platzhalter'], ['show_invaders', 'Besucher: Space Invaders', 'keine Platzhalter'], ['city', 'Hauptstadt-Karte im Wartemodus', '{country}']];
  const $ = id => document.getElementById(id), field = () => document.querySelector('[data-xo="modLines"]'), msg = t => { $('mlMsg').textContent = t || ''; };
  let cur = {}, info = null, dirty = false, tm = null, audio = null;
  const clean = () => { const o = {}; for (const [k] of KINDS) o[k] = (cur[k] || []).map(s => String(s).replace(/\s+/g, ' ').trim()).filter(Boolean); return o; };
  const statusOf = (k, i) => { const idx = (cur[k] || []).map((s, j) => [String(s).trim(), j]).filter(x => x[0]).map(x => x[1]).indexOf(i); return idx >= 0 && info && info.kinds[k] ? info.kinds[k][idx] : null; };
  async function load() { info = await window.api.modLinesInfo(); cur = {}; for (const [k] of KINDS) cur[k] = (info.kinds[k] || []).map(x => x.tpl); dirty = false; draw(); }
  async function refresh() { info = await window.api.modLinesInfo(clean()); draw(true); }
  function draw(keepFocus) {
    const act = keepFocus && document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.at : '';
    list.textContent = '';
    for (const [k, label, ph] of KINDS) {
      const box = document.createElement('div'); box.style.cssText = 'margin:10px 0;padding:8px;border:1px solid var(--line);border-radius:8px';
      const hd = document.createElement('b'); hd.textContent = label; const sm = document.createElement('span'); sm.className = 'hint'; sm.textContent = '  (' + ph + ')'; box.append(hd, sm);
      (cur[k] || []).forEach((tpl, i) => {
        const st = statusOf(k, i), row = document.createElement('div'); row.className = 'row'; row.style.cssText = 'gap:6px;flex-wrap:nowrap;align-items:center';
        const inp = document.createElement('input'); inp.type = 'text'; inp.value = tpl; inp.maxLength = 160; inp.style.cssText = 'flex:1;min-width:200px'; inp.dataset.at = k + ':' + i;
        inp.oninput = () => { cur[k][i] = inp.value; dirty = true; clearTimeout(tm); tm = setTimeout(refresh, 500); };
        const stt = document.createElement('span'); stt.style.cssText = 'min-width:150px;font-size:12px';
        if (!st) stt.textContent = ''; else if (st.err) { stt.textContent = 'Fehler: ' + st.err; stt.style.color = '#ff8a5a'; } else if (!st.missing) { stt.textContent = '✔ aufgenommen'; stt.style.color = '#4fd37a'; } else { stt.textContent = st.missing + ' von ' + st.pieces.length + ' Teilen fehlen'; stt.style.color = '#ffb56b'; stt.title = 'Fehlt: ' + st.pieces.filter(p => !p.have).map(p => '„' + p.t + '“').join(', '); }
        const play = document.createElement('button'); play.className = 'sec'; play.textContent = '▶ Anhören'; play.style.padding = '3px 8px';
        play.onclick = async () => { const t = String(cur[k][i] || '').trim(); if (!t) return; msg('Spiele …'); const r = await window.api.modPreview(t, (document.querySelector('[data-xo="modVoice"]') || {}).value || 'Trevor'); if (!r || !r.ok) { msg(r && r.error === 'missing' ? 'Dieser Satz ist noch nicht ganz aufgenommen: erst „Fehlende Teile aufnehmen“.' : r && r.error === 'nokey' ? 'Es ist kein Inworld-Schlüssel gespeichert.' : 'Nicht möglich: ' + (r && r.error)); return; } msg(''); try { if (audio) audio.pause(); audio = new Audio(URL.createObjectURL(new Blob([new Uint8Array(Object.values(r.audio))], { type: 'audio/wav' }))); audio.volume = Math.max(0, Math.min(1, (+((document.querySelector('[data-xo="modVol"]') || {}).value) || 80) / 100)); audio.play(); } catch (e) { msg('Abspielen nicht möglich'); } };
        const del = document.createElement('button'); del.className = 'sec'; del.textContent = '✕'; del.title = 'Satz löschen'; del.style.padding = '3px 8px'; del.disabled = (cur[k] || []).length <= 1;
        del.onclick = () => { cur[k].splice(i, 1); dirty = true; refresh(); };
        row.append(inp, stt, play, del); box.appendChild(row);
      });
      const add = document.createElement('button'); add.className = 'sec'; add.textContent = '+ Satz hinzufügen'; add.disabled = (cur[k] || []).length >= 12; add.style.marginTop = '4px';
      add.onclick = () => { cur[k].push(''); dirty = true; draw(); const e = list.querySelector('[data-at="' + k + ':' + (cur[k].length - 1) + '"]'); if (e) e.focus(); };
      box.appendChild(add); list.appendChild(box);
    }
    if (act) { const e = list.querySelector('[data-at="' + act + '"]'); if (e) { e.focus(); try { e.setSelectionRange(e.value.length, e.value.length); } catch (x) { /* optional */ } } }
    if (info) $('mlSummary').textContent = 'Feste Teile: ' + info.all + ' · aufgenommen: ' + (info.all - info.missing) + ' · fehlen: ' + info.missing + (info.missing ? ' (' + info.chars + ' Zeichen)' : '') + (dirty ? ' · noch nicht übernommen' : '') + ' · Stimme ' + info.voice;
  }
  $('mlApply').onclick = async () => {
    const o = clean(); info = await window.api.modLinesInfo(o); const bad = [];
    for (const [k, label] of KINDS) (info.kinds[k] || []).forEach(x => { if (x.err) bad.push(label + ': „' + x.tpl.slice(0, 40) + '“ – ' + x.err); });
    if (bad.length) { msg('Nicht übernommen. ' + bad.join(' | ')); draw(true); return; }
    const f = field(); f.value = JSON.stringify(o); f.dispatchEvent(new Event('change', { bubbles: true })); dirty = false; msg('Übernommen. Der Moderator benutzt jetzt diese Sätze.'); setTimeout(load, 300);
  };
  $('mlReset').onclick = async () => { if (!confirm('Alle Moderator-Sätze wieder auf die Standardsätze setzen? Aufnahmen bleiben gespeichert.')) return; const f = field(); f.value = ''; f.dispatchEvent(new Event('change', { bubbles: true })); msg('Auf Standard zurückgesetzt.'); setTimeout(load, 300); };
  $('mlRec').onclick = async () => {
    if (dirty) { msg('Erst „Änderungen übernehmen“.'); return; }
    const p = await window.api.nvPlan(); if (!p || p.running) return; const g = (p.groups || []).find(x => x.id === 'mod');
    if (!g || !g.todo) { msg('Alles aufgenommen.'); refresh(); return; }
    if (!confirm(g.todo + ' Satzteile (' + g.chars + ' Zeichen) einmal bei Inworld aufnehmen? Das kann Geld kosten.')) return;
    $('mlRec').disabled = true; msg('Aufnahme läuft …'); const t = setInterval(refresh, 2000);
    try { const r = await window.api.nvMake(['mod']); msg(r && r.ok ? 'Fertig.' : 'Nicht vollständig: ' + (r && r.error || '')); } finally { clearInterval(t); $('mlRec').disabled = false; refresh(); }
  };
  setTimeout(load, 1800); document.addEventListener('change', e => { if (e.target && e.target.dataset && e.target.dataset.xo === 'modVoice') setTimeout(() => { if (!dirty) load(); }, 800); });
})();
