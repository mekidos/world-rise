// Settings window: the block "Inworld-Moderator und In-Game-Moderator" (Inworld TTS). The key goes straight to the main process and is never shown again
// (only its last four characters). Shows which speech system is active, the connection, today's use and the warnings.
(() => {
  const $m = id => document.getElementById(id);
  if (!$m('modStatus')) return;
  const sw = document.querySelector('[data-xo="modOn"]'), ig = document.querySelector('[data-xo="igOn"]'), voiceSel = document.querySelector('[data-xo="modVoice"]'), volR = document.querySelector('[data-xo="modVol"]');
  const fmtN = n => Math.round(n).toLocaleString('de-DE');
  const ST = { connected: 'verbunden', disconnected: 'noch nicht verbunden (erster Satz baut die Verbindung auf)', error: 'Fehler', nokey: 'kein Schlüssel' };
  // language and German voice next to the test button: they mirror the saved fields (modLang in the tab "Sätze", modVoiceDe hidden here)
  const langField = document.querySelector('[data-xo="modLang"]'), deField = document.querySelector('[data-xo="modVoiceDe"]'), langSel = $m('modLangQuick'), deSel = $m('modVoiceDeSel');
  const langNow = () => (langField && langField.value === 'de' ? 'de' : 'en');
  let deList = [];
  const setField = (f, v) => { f.value = v; f.dispatchEvent(new Event('change', { bubbles: true })); };
  function syncQuick() {
    if (document.activeElement !== langSel) langSel.value = langNow();
    const cur = deField.value, ids = ['', ...deList.map(v => v.id)]; if (cur && !ids.includes(cur)) ids.push(cur);
    const key = ids.join('|') + '#' + (voiceSel ? voiceSel.value : '');
    if (deSel.dataset.key !== key) {
      deSel.dataset.key = key; deSel.textContent = '';
      for (const id of ids) { const v = deList.find(x => x.id === id), o = document.createElement('option'); o.value = id;
        o.textContent = id ? (v ? v.name + (v.gender ? ' (' + (v.gender === 'female' ? 'Frau' : v.gender === 'male' ? 'Mann' : v.gender) + ')' : '') + (v.own ? ' – eigene Stimme' : '') : id) : 'wie Englisch (' + (voiceSel ? voiceSel.value : '') + ')'; deSel.appendChild(o); }
    }
    if (document.activeElement !== deSel) deSel.value = cur;
  }
  async function loadDe() {
    $m('modVoiceDeMsg').textContent = 'hole …';
    const r = await api.modVoices().catch(e => ({ ok: false, error: String(e) }));
    if (!r.ok) { $m('modVoiceDeMsg').textContent = r.error === 'nokey' ? 'Kein Inworld-Schlüssel gespeichert.' : 'Fehler: ' + r.error; return r; }
    deList = r.de || []; api.saveConfig({ modVoicesDe: deList }); syncQuick();
    $m('modVoiceDeMsg').textContent = deList.length ? deList.length + ' deutsche Stimmen gefunden, oben auswählen.' : 'Inworld nennt keine deutsche Stimme für dein Konto.';
    return r;
  }
  $m('modVoiceDeLoad').onclick = loadDe;
  langSel.onchange = () => { setField(langField, langSel.value); langSel.blur(); if (langSel.value === 'de' && !deList.length) loadDe(); };
  deSel.onchange = () => { setField(deField, deSel.value); deSel.blur(); setTimeout(refresh, 50); };
  api.loadConfig().then(c => { if (Array.isArray(c && c.modVoicesDe) && !deList.length) deList = c.modVoicesDe; syncQuick(); });
  setInterval(syncQuick, 700);      // (the saved values arrive a moment after the start; the tab "Sätze" changes the language too)
  if (langField) langField.addEventListener('change', () => { syncQuick(); setTimeout(refresh, 50); });
  async function refresh() {
    let s; try { s = await api.modStatus(); } catch (e) { return; }
    const de = langNow() === 'de', on = !!(sw && sw.checked), old = !!(ig && ig.checked), vs = (de ? 'Deutsch, Stimme ' : 'Englisch, Stimme ') + ((de && deField.value) || (voiceSel ? voiceSel.value : '')) + ', Lautstärke ' + (volR ? volR.value : '') + ' %';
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
  { const on = $m('mascotOn'), size = $m('mascotSize'), th = $m('mascotThresh'), old = $m('mascotOld'), fig = $m('mascotFig'), hat = $m('mascotHat');
    let cur = { on: true, size: 100, thresh: 0.1, x: null, y: null, oldVoice: false };
    const show = () => { $m('mascotSizeV').textContent = size.value; $m('mascotThreshV').textContent = (+th.value).toFixed(2).replace('.', ','); };
    const save = async (extra) => { try { const c = await api.loadConfig(); cur = { ...cur, ...(c.moderatorMascot || {}) }; } catch (e) { /* keep */ } cur = { ...cur, on: on.checked, size: +size.value, thresh: +th.value, oldVoice: old.checked, figure: fig && fig.checked ? (cur.figure || 'Globus') : '', hat: hat ? hat.value : cur.hat, ...(extra || {}) }; api.saveConfig({ moderatorMascot: cur }); api.ctl({ type: 'mascot', o: cur }); show(); };
    api.loadConfig().then(c => { cur = { ...cur, ...((c && c.moderatorMascot) || {}) }; on.checked = cur.on !== false; size.value = cur.size; th.value = cur.thresh; old.checked = cur.oldVoice === true; if (fig) fig.checked = !!cur.figure; if (hat) hat.value = cur.hat || 'ohne'; show(); });
    // where the figure comes from: live from MASKOT CHAT (what is saved there is in the game a moment later) or the one in the game
    const dirInfo = async () => { const el = $m('mascotDirInfo'); if (!el || !api.mascotFigure) return; const i = await api.mascotFigure(cur.figure || 'Globus'); el.textContent = i ? 'Figur live aus MASKOT CHAT: ' + i.dir + (i.chosen ? ' (selbst gewählt)' : '') + '. Dort Gespeichertes erscheint sofort im Spiel.' : 'Kein MASKOT-CHAT-Ordner gefunden: Es gilt die mitgelieferte Figur.'; };
    const pickDir = $m('mascotDirPick'), autoDir = $m('mascotDirAuto');
    if (pickDir) pickDir.addEventListener('click', async () => { const r = await api.mascotFigurePick(); if (r === 'leer') $m('mascotDirInfo').textContent = 'In diesem Ordner liegt keine figur.json.'; else if (r) dirInfo(); });
    if (autoDir) autoDir.addEventListener('click', async () => { await api.mascotFigureAuto(); delete cur.figureDir; dirInfo(); });
    setTimeout(dirInfo, 800);
    on.addEventListener('change', () => save()); old.addEventListener('change', () => save()); if (fig) fig.addEventListener('change', () => save()); if (hat) hat.addEventListener('change', () => save()); size.addEventListener('input', () => save()); th.addEventListener('input', () => save());
    $m('mascotHome').onclick = () => save({ x: null, y: null });
    document.querySelectorAll('[data-mplay]').forEach(b => { b.onclick = () => api.ctl({ type: 'mascotPlay', name: b.dataset.mplay }); });      // (preview of one animation of the figure)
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
    info.textContent = p.running ? 'Aufnahme läuft: ' + p.done + ' von ' + p.total : (p.error ? 'Letzter Fehler: ' + p.error + ' · ' : '') + 'Stimme ' + p.voice + ' · Sprache ' + (p.lang === 'de' ? 'Deutsch' : 'Englisch');
  };
  const lang = () => ((document.querySelector('[data-xo="modLang"]') || {}).value === 'de' ? 'de' : 'en');
  const refresh = () => window.api.nvPlan(lang()).then(show).catch(() => {});
  btn.onclick = async () => {
    const p = await window.api.nvPlan(lang()); if (!p || p.running) return; show(p);
    const g = (p.groups || []).filter(x => ticked.has(x.id) && x.todo); if (!g.length) { info.textContent = 'Nichts markiert oder alles schon aufgenommen.'; return; }
    const n = g.reduce((t, x) => t + x.todo, 0), c = g.reduce((t, x) => t + x.chars, 0);
    if (!confirm(n + ' Sätze (' + c + ' Zeichen) einmal bei Inworld aufnehmen? Das kann Geld kosten.')) return;
    btn.disabled = true; const t = setInterval(refresh, 1000);
    try { await window.api.nvMake(g.map(x => x.id), lang()); } finally { clearInterval(t); btn.disabled = false; refresh(); }
  };
  btn.addEventListener('mouseenter', refresh); setTimeout(refresh, 1500); setInterval(() => { if (!document.hidden) refresh(); }, 15000); document.addEventListener('change', e => { if (e.target && e.target.dataset && ['modVoice', 'modVoiceDe', 'modLang'].includes(e.target.dataset.xo)) setTimeout(refresh, 800); });
})();

// sentence editor of the AI moderator (tab "Sätze"): every sentence in English and German. The English sentences are kept in the settings field
// modLines, the changed German texts in modDe (a dictionary English -> German); what is not changed stays standard
(() => {
  const list = document.getElementById('mlList'); if (!list || !window.api || !window.api.modLinesInfo) return;
  const KINDS = [['welcome', 'Neuer Zuschauer wird begrüßt', '{name}'], ['score', 'Ein Zuschauer vergibt Punkte', '{name} und {country}'], ['lead', 'Führungswechsel', '{country}'], ['start', 'Rundenstart', 'keine Platzhalter'], ['end', 'Rundenende', 'keine Platzhalter'], ['winner_cap', 'Siegerehrung: Siegerland und Hauptstadt', '{country} und {capital}'], ['winner', 'Siegerehrung: Siegerland (ohne Hauptstadt)', '{country}'], ['almost', 'Ein Land gewinnt gleich', '{country}'], ['gift', 'Geschenk', '{name}'], ['bigGift', 'Großes Geschenk (ab 100 Münzen)', '{name}'], ['rose', 'Rosen', '{name}'], ['idle', 'Ruhige Phase (Einladung zum Mitspielen)', 'keine Platzhalter'], ['come_kraken', 'Auftritt: Kraken', 'keine Platzhalter'], ['come_golem', 'Auftritt: Golem', 'keine Platzhalter'], ['come_worm', 'Auftritt: Sandwurm', 'keine Platzhalter'], ['come_maw', 'Auftritt: Schlund', 'keine Platzhalter'], ['come_frost', 'Auftritt: Frostwesen', 'keine Platzhalter'], ['come_meteor', 'Auftritt: Meteor', 'keine Platzhalter'], ['come_station', 'Auftritt: Kampfstation', 'keine Platzhalter'], ['come_hero', 'Auftritt: Superheld', 'keine Platzhalter'], ['come_cat', 'Auftritt: Glückskatze', 'keine Platzhalter'], ['doom_kraken', 'Zerstörung des Globus: Kraken (Game Over)', 'keine Platzhalter'], ['doom_golem', 'Zerstörung des Globus: Golem (Game Over)', 'keine Platzhalter'], ['doom_worm', 'Zerstörung des Globus: Sandwurm (Game Over)', 'keine Platzhalter'], ['doom_maw', 'Zerstörung des Globus: Schlund (Game Over)', 'keine Platzhalter'], ['doom_frost', 'Zerstörung des Globus: Frostwesen (Game Over)', 'keine Platzhalter'], ['doom_meteor', 'Zerstörung des Globus: Meteor (Game Over)', 'keine Platzhalter'], ['doom_station', 'Zerstörung des Globus: Kampfstation (Game Over)', 'keine Platzhalter'], ['doom_hero', 'Zerstörung des Globus: Superheld (Game Over)', 'keine Platzhalter'], ['doom_cat', 'Zerstörung des Globus: Glückskatze (Game Over)', 'keine Platzhalter'], ['burst', 'Der Globus platzt (Game Over, allgemein)', 'keine Platzhalter'], ['rebuild', 'Der Globus baut sich neu auf', 'keine Platzhalter'], ['wheel', 'Das Glücksrad dreht sich', 'keine Platzhalter'], ['pick_kraken', 'Glücksrad hat gewählt: Kraken', 'keine Platzhalter'], ['pick_golem', 'Glücksrad hat gewählt: Golem', 'keine Platzhalter'], ['pick_worm', 'Glücksrad hat gewählt: Sandwurm', 'keine Platzhalter'], ['pick_maw', 'Glücksrad hat gewählt: Schlund', 'keine Platzhalter'], ['pick_frost', 'Glücksrad hat gewählt: Frostwesen', 'keine Platzhalter'], ['pick_meteor', 'Glücksrad hat gewählt: Meteor', 'keine Platzhalter'], ['pick_station', 'Glücksrad hat gewählt: Kampfstation', 'keine Platzhalter'], ['pick_hero', 'Glücksrad hat gewählt: Superheld', 'keine Platzhalter'], ['pick_cat', 'Glücksrad hat gewählt: Glückskatze', 'keine Platzhalter'], ['show_santa', 'Besucher: Weihnachtsmann', 'keine Platzhalter'], ['show_ufo', 'Besucher: UFO', 'keine Platzhalter'], ['show_cows', 'Besucher: Kühe fallen vom Himmel', 'keine Platzhalter'], ['show_astronaut', 'Besucher: Astronaut', 'keine Platzhalter'], ['show_invaders', 'Besucher: Space Invaders', 'keine Platzhalter'], ['city', 'Hauptstadt-Karte im Wartemodus', '{country}']];
  const $ = id => document.getElementById(id), field = () => document.querySelector('[data-xo="modLines"]'), deField = () => document.querySelector('[data-xo="modDe"]'), msg = t => { $('mlMsg').textContent = t || ''; };
  let cur = {}, deRows = {}, extra = [], count = [], rest = null, info = null, dirty = false, tm = null;
  const norm = s => String(s || '').replace(/\s+/g, ' ').trim();
  const clean = () => { const o = {}; for (const [k] of KINDS) o[k] = (cur[k] || []).map(norm).filter(Boolean); return o; };
  /** the German dictionary: the saved one, updated with what stands in the fields now (a text that equals the standard is not saved) */
  const userDe = () => {
    let o = {}; try { o = JSON.parse((deField() && deField().value) || '{}'); } catch (e) { o = {}; }
    const set = (en, de, standard) => { en = norm(en); if (!en) return; de = norm(de); if (de && de !== standard) o[en] = de; else delete o[en]; };
    for (const [k] of KINDS) (cur[k] || []).forEach((en, i) => { const r = (deRows[k] || [])[i]; if (r) set(en, r.de, r.standard); });
    for (const x of extra.concat(count)) set(x.en, x.de, x.standard);
    return o;
  };
  const voice = lang => (lang === 'de' && (document.querySelector('[data-xo="modVoiceDe"]') || {}).value) || (document.querySelector('[data-xo="modVoice"]') || {}).value || 'Trevor';
  function take() {      // the answer of the main process -> the fields (only after loading)
    for (const [k] of KINDS) { cur[k] = (info.kinds[k] || []).map(x => x.tpl); deRows[k] = (info.kinds[k] || []).map(x => ({ de: x.de.tpl, standard: x.deStandard })); }
    extra = (info.extra || []).map(x => ({ en: x.en, de: x.de, standard: x.standard, have: x.have }));
    count = (info.count || []).map(x => ({ ...x }));
  }
  // countries, capitals, greetings and names are recorded as well, but not listed here: only how many are missing
  const OTHER = ['countries', 'capitals', 'intro', 'cintro', 'botnames', 'botgreet'], ALL = ['mod', ...OTHER];
  async function readRest() { const o = {}; for (const l of ['en', 'de']) { const p = await window.api.nvPlan(l); o[l] = ((p && p.groups) || []).filter(g => OTHER.includes(g.id)).reduce((n, g) => n + g.todo, 0); } rest = o; }
  // sentences that were typed but not taken over yet ("Änderungen übernehmen") are kept as a draft, so closing the window never loses them
  const DRAFT = 'mlDraft', readDraft = () => { try { return JSON.parse(localStorage.getItem(DRAFT) || 'null'); } catch (e) { return null; } };
  const saveDraft = () => { try { localStorage.setItem(DRAFT, JSON.stringify({ lines: clean(), de: userDe() })); } catch (e) { /* optional */ } }, dropDraft = () => { try { localStorage.removeItem(DRAFT); } catch (e) { /* optional */ } };
  async function load() {
    const d = readDraft(); info = d && d.lines ? await window.api.modLinesInfo(d.lines, d.de || {}) : await window.api.modLinesInfo(); await readRest(); take(); dirty = !!(d && d.lines); draw();
    if (dirty) msg('Deine noch nicht übernommenen Änderungen sind wieder da. Mit „Änderungen übernehmen“ gelten sie im Spiel.');
  }
  async function refresh() {
    info = await window.api.modLinesInfo(clean(), userDe());
    for (const x of extra) { const n = (info.extra || []).find(y => y.en === x.en); if (n) x.have = n.have; }
    for (const x of count) { const n = (info.count || []).find(y => y.en === x.en); if (n) { x.haveEn = n.haveEn; x.haveDe = n.haveDe; } }
    await readRest();
    draw(true);
  }
  const statusOf = (k, i, lang) => { const idx = (cur[k] || []).map((s, j) => [String(s).trim(), j]).filter(x => x[0]).map(x => x[1]).indexOf(i); const e = idx >= 0 && info && info.kinds[k] ? info.kinds[k][idx] : null; return !e ? null : lang === 'de' ? e.de : e; };
  function stateSpan(st, lang) {
    const e = document.createElement('span'); e.style.cssText = 'min-width:150px;font-size:12px';
    if (!st) return e;
    if (lang === 'de' && !st.tpl) { e.textContent = 'keine deutsche Fassung'; e.style.color = '#ffb56b'; }
    else if (st.err) { e.textContent = 'Fehler: ' + st.err; e.style.color = '#ff8a5a'; }
    else if (!st.missing) { e.textContent = '✔ aufgenommen'; e.style.color = '#4fd37a'; }
    else { e.textContent = st.missing + ' von ' + st.pieces.length + ' Teilen fehlen'; e.style.color = '#ffb56b'; e.title = 'Fehlt: ' + st.pieces.filter(p => !p.have).map(p => '„' + p.t + '“').join(', '); }
    return e;
  }
  function playButton(text, lang) {
    const b = document.createElement('button'); b.className = 'sec'; b.textContent = '▶ Anhören'; b.style.padding = '3px 8px';
    b.onclick = async () => {
      const t = norm(text()); if (!t) return; msg('Spiele …');
      const r = await window.api.modPreview(t, voice(lang), lang);
      if (!r || !r.ok) { msg(r && r.error === 'missing' ? 'Dieser Satz ist noch nicht ganz aufgenommen: erst „Fehlende Teile aufnehmen“.' : r && r.error === 'nokey' ? 'Es ist kein Inworld-Schlüssel gespeichert.' : 'Geht nicht: ' + ((r && r.error) || 'Fehler')); return; }
      msg(''); const a = new Audio(URL.createObjectURL(new Blob([r.audio], { type: 'audio/wav' }))); a.play().catch(() => msg('Abspielen nicht möglich.')); refresh();
    };
    return b;
  }
  const why = e => (!e ? 'unbekannt' : e === 'nokey' ? 'kein Inworld-Schlüssel' : e === 'limit' ? 'Tagesgrenze erreicht' : /429/.test(e) ? 'Inworld: zu viele Anfragen auf einmal (' + e + ')' : e);
  function redoButton(pieces, lang) {      // this sentence once more (same voice): the new sound replaces the old one
    const b = document.createElement('button'); b.className = 'sec'; b.textContent = '↻ Neu'; b.title = 'Diese Aufnahme neu machen (kostet ein paar Zeichen)'; b.style.padding = '3px 8px';
    b.onclick = async () => {
      if (dirty) { msg('Erst „Änderungen übernehmen“.'); return; }
      const t = pieces().filter(Boolean); if (!t.length) return; b.disabled = true; msg('Nehme neu auf …');
      const r = await window.api.nvRedo(t, lang); b.disabled = false;
      msg(r && r.ok ? 'Neu aufgenommen. „Anhören“ spielt die neue Fassung.' : 'Nicht geklappt: ' + why(r && r.error) + '. Die alte Aufnahme bleibt.'); refresh();
    };
    return b;
  }
  function inputRow(tag, value, at, onInput, st, lang, del, fixed) {
    const row = document.createElement('div'); row.className = 'row'; row.style.cssText = 'gap:6px;flex-wrap:nowrap;align-items:center;margin:2px 0';
    const t = document.createElement('span'); t.textContent = tag; t.style.cssText = 'width:24px;font-size:11px;font-weight:800;color:' + (lang === 'de' ? '#ffd34d' : '#8fb4ff');
    const inp = document.createElement('input'); inp.type = 'text'; inp.value = value; inp.maxLength = 160; inp.lang = lang; inp.style.cssText = 'flex:1;min-width:200px'; inp.dataset.at = at;
    if (fixed) inp.readOnly = true; else inp.oninput = () => { onInput(inp.value); dirty = true; saveDraft(); clearTimeout(tm); tm = setTimeout(refresh, 600); };
    row.append(t, inp, stateSpan(st, lang), playButton(() => inp.value, lang), redoButton(() => ((st && st.pieces) || []).map(p => p.t), lang)); if (del) row.append(del); else { const gap = document.createElement('span'); gap.style.width = '30px'; row.append(gap); }
    return row;
  }
  function boxFor(label, ph) {
    const box = document.createElement('div'); box.style.cssText = 'margin:10px 0;padding:8px;border:1px solid var(--line);border-radius:8px';
    const hd = document.createElement('b'); hd.textContent = label; const sm = document.createElement('span'); sm.className = 'hint'; sm.textContent = '  (' + ph + ')'; box.append(hd, sm); return box;
  }
  function draw(keepFocus) {
    const act = keepFocus && document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.at : '';
    list.textContent = '';
    if (count.length) {
      const box = boxFor('Countdown (Zahlen)', 'kurze Rufe in den letzten Sekunden');
      const one = (t, have) => ({ tpl: t, err: '', pieces: [{ t, have }], missing: have ? 0 : 1 });
      count.forEach((x, i) => {
        const pair = document.createElement('div'); pair.style.cssText = 'margin:6px 0;padding-bottom:4px;border-bottom:1px solid #ffffff14';
        pair.append(inputRow('EN', x.en, 'c:' + i, () => {}, one(x.en, x.haveEn), 'en', null, true), inputRow('DE', x.de, 'c:' + i + ':de', v => { x.de = v; }, one(x.de || x.standard, x.haveDe), 'de')); box.appendChild(pair);
      });
      list.appendChild(box);
    }
    for (const [k, label, ph] of KINDS) {
      const box = boxFor(label, ph);
      (cur[k] || []).forEach((tpl, i) => {
        const pair = document.createElement('div'); pair.style.cssText = 'margin:6px 0;padding-bottom:4px;border-bottom:1px solid #ffffff14';
        const del = document.createElement('button'); del.className = 'sec'; del.textContent = '✕'; del.title = 'Satz löschen (beide Sprachen)'; del.style.cssText = 'padding:3px 8px;width:30px'; del.disabled = (cur[k] || []).length <= 1;
        del.onclick = () => { cur[k].splice(i, 1); (deRows[k] || []).splice(i, 1); dirty = true; saveDraft(); refresh(); };
        const rows = deRows[k] || (deRows[k] = []), r = rows[i] || (rows[i] = { de: '', standard: '' });
        pair.append(inputRow('EN', tpl, k + ':' + i, v => { cur[k][i] = v; r.standard = ''; /* the German text now belongs to the changed sentence and is saved with it */ }, statusOf(k, i, 'en'), 'en', del), inputRow('DE', r.de, k + ':' + i + ':de', v => { r.de = v; }, statusOf(k, i, 'de'), 'de'));
        box.appendChild(pair);
      });
      const add = document.createElement('button'); add.className = 'sec'; add.textContent = '+ Satz hinzufügen'; add.disabled = (cur[k] || []).length >= 12; add.style.marginTop = '4px';
      add.onclick = () => { cur[k].push(''); (deRows[k] || (deRows[k] = []))[cur[k].length - 1] = { de: '', standard: '' }; dirty = true; draw(); const e = list.querySelector('[data-at="' + k + ':' + (cur[k].length - 1) + '"]'); if (e) e.focus(); };
      box.appendChild(add); list.appendChild(box);
    }
    if (extra.length) {
      const box = boxFor('Begrüßungen und Länder-Einleitungen', 'die englischen Sätze änderst du wie bisher in den Sprachbausteinen');
      extra.forEach((x, i) => {
        const pair = document.createElement('div'); pair.style.cssText = 'margin:6px 0;padding-bottom:4px;border-bottom:1px solid #ffffff14';
        const en = document.createElement('div'); en.style.cssText = 'font-size:13px;margin-left:30px;color:#8fb4ff'; en.textContent = x.en;
        const st = { tpl: x.de, err: '', pieces: [{ t: x.de, have: x.have }], missing: x.have ? 0 : 1 };
        pair.append(en, inputRow('DE', x.de, 'x:' + i, v => { x.de = v; }, st, 'de')); box.appendChild(pair);
      });
      list.appendChild(box);
    }
    if (act) { const e = list.querySelector('[data-at="' + act + '"]'); if (e) { e.focus(); try { e.setSelectionRange(e.value.length, e.value.length); } catch (x) { /* optional */ } } }
    if (info) {
      const part = (name, t) => name + ': ' + (t.all - t.missing) + ' von ' + t.all + ' aufgenommen' + (t.missing ? ', ' + t.missing + ' fehlen (' + t.chars + ' Zeichen)' : '');
      $('mlSummary').textContent = part('Englisch', info.totals.en) + '  ·  ' + part('Deutsch', info.totals.de) + (rest ? '  ·  Länder, Hauptstädte, Begrüßungen, Namen fehlen: Englisch ' + rest.en + ', Deutsch ' + rest.de : '') + (dirty ? '  ·  noch nicht übernommen' : '') + '  ·  Stimme ' + (info.voice === info.voiceDe ? info.voice : info.voice + ' / Deutsch ' + info.voiceDe);
    }
  }
  $('mlApply').onclick = async () => {
    const o = clean(), de = userDe(); info = await window.api.modLinesInfo(o, de); const bad = [];
    for (const [k, label] of KINDS) (info.kinds[k] || []).forEach(x => { if (x.err) bad.push(label + ': „' + x.tpl.slice(0, 40) + '“ – ' + x.err); if (x.de.err) bad.push(label + ' (Deutsch): „' + x.de.tpl.slice(0, 40) + '“ – ' + x.de.err); });
    if (bad.length) { msg('Nicht übernommen. ' + bad.join(' | ')); draw(true); return; }
    const f = field(), d = deField(); d.value = JSON.stringify(de); d.dispatchEvent(new Event('change', { bubbles: true })); f.value = JSON.stringify(o); f.dispatchEvent(new Event('change', { bubbles: true })); dirty = false; dropDraft(); msg('Übernommen. Der Moderator benutzt jetzt diese Sätze.'); setTimeout(load, 300);
  };
  $('mlReset').onclick = async () => { if (!confirm('Alle Moderator-Sätze (Englisch und Deutsch) wieder auf die Standardsätze setzen? Aufnahmen bleiben gespeichert.')) return; dropDraft(); for (const f of [field(), deField()]) { f.value = ''; f.dispatchEvent(new Event('change', { bubbles: true })); } msg('Auf Standard zurückgesetzt.'); setTimeout(load, 300); };
  async function record(lang, button, redo) {
    if (dirty) { msg('Erst „Änderungen übernehmen“.'); return; }
    const p = await window.api.nvPlan(lang); if (!p || p.running) return;
    const g = (p.groups || []).filter(x => ALL.includes(x.id) && (redo || x.todo));
    if (!g.length) { msg('Alles aufgenommen.'); refresh(); return; }
    const go = redo && p.resume, n = redo ? (p.resume || p.all) : p.todo, c = redo ? (p.resume ? p.resumeChars : p.allChars) : p.chars;
    const what = (lang === 'de' ? 'auf Deutsch' : 'auf Englisch') + ' (Sätze, Zahlen, Länder, Hauptstädte, Begrüßungen, Bot-Namen)';
    if (!confirm(redo ? (go ? 'Den abgebrochenen Durchlauf fortsetzen: noch ' + n + ' von ' + p.all + ' Teilen ' : 'Alle ' + n + ' Teile ') + what + ' mit der Stimme ' + p.voice + ' NEU aufnehmen? Die bisherigen Aufnahmen dieser Stimme werden ersetzt. Das kostet Geld (' + c + ' Zeichen).' : n + ' Teile ' + what + ' (' + c + ' Zeichen) einmal bei Inworld aufnehmen? Das kann Geld kosten.')) return;
    button.disabled = true; msg('Aufnahme läuft … Programm dabei offen lassen.'); const t = setInterval(async () => { const s = await window.api.nvState(); if (s && s.running) msg('Aufnahme läuft: ' + s.done + ' von ' + s.total + (s.error ? ' (neuer Versuch: ' + why(s.error) + ')' : '') + ' … Programm offen lassen.'); }, 2000);
    try {
      const r = await window.api.nvMake(g.map(x => x.id), lang, !!redo); clearInterval(t);
      msg(r && r.ok ? 'Fertig: ' + r.done + ' Teile aufgenommen.' : 'ABGEBROCHEN: nur ' + ((r && r.done) || 0) + ' von ' + ((r && r.total) || 0) + ' aufgenommen. Grund: ' + why(r && r.error) + '. Denselben Knopf noch einmal drücken, er macht dort weiter' + (redo ? ' (solange das Programm offen bleibt).' : '.'));
    } finally { clearInterval(t); button.disabled = false; refresh(); }
  }
  $('mlRec').onclick = () => record('en', $('mlRec'));
  $('mlRecDe').onclick = () => record('de', $('mlRecDe'));
  $('mlRedo').onclick = () => record('en', $('mlRedo'), true);
  $('mlRedoDe').onclick = () => record('de', $('mlRedoDe'), true);
  setTimeout(load, 1800); document.addEventListener('change', e => { if (e.target && e.target.dataset && ['modVoice', 'modVoiceDe'].includes(e.target.dataset.xo)) setTimeout(() => { if (!dirty) load(); }, 800); });
})();
