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
  refresh(); setInterval(() => { if (!document.hidden) refresh(); }, 5000);
})();
