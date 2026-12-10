// Settings window: the block "AI Moderator" (Inworld TTS). The key goes straight to the main process and is never shown again
// (only its last four characters). Shows which speech system is active, the connection, today's use and the warnings.
(() => {
  const $m = id => document.getElementById(id);
  if (!$m('modStatus')) return;
  const sw = document.querySelector('[data-xo="modOn"]'), voiceSel = document.querySelector('[data-xo="modVoice"]'), volR = document.querySelector('[data-xo="modVol"]');
  const fmtN = n => Math.round(n).toLocaleString('de-DE');
  const ST = { connected: 'verbunden', disconnected: 'noch nicht verbunden (erster Satz baut die Verbindung auf)', error: 'Fehler', nokey: 'kein Schlüssel' };
  async function refresh() {
    let s; try { s = await api.modStatus(); } catch (e) { return; }
    const on = !!(sw && sw.checked);
    $m('modActive').textContent = on ? 'Aktiv: AI Moderator (Inworld, Stimme ' + (voiceSel ? voiceSel.value : '') + ', Lautstärke ' + (volR ? volR.value : '') + ' %). Der alte Sprachassistent ist stumm.' : 'Aktiv: alter Sprachassistent. Der AI Moderator ist aus.';
    $m('modActive').style.color = on ? '#7dff9a' : '';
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
  api.onCtl(m => { if (m && m.type === 'modSpoke') { $m('modLast').textContent = m.text ? 'Zuletzt: „' + m.text + '“' : 'Stumm geblieben (' + (m.error === 'nokey' ? 'kein Schlüssel' : m.error === 'limit' ? 'Tagesgrenze' : m.error || 'Fehler') + ')'; refresh(); } });
  for (const f of [sw, voiceSel, volR]) if (f) f.addEventListener('change', () => setTimeout(refresh, 50));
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
