// Settings window, second part: search with fixed numbers, favourites, start page, check before the stream, list of the last changes, short help texts.
// Everything works on the real fields of the blocks (list: einstellungen-liste.js): a "copy" of a setting (in the search or on the start page) only passes
// its value on to the real field and shows what stands there. So nothing is stored twice.
(() => {
  const E = window.EINST, PHONE = !!window.MOBILE, mk = (t, c, txt) => { const e = document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; return e; };
  const fire = (el, ...ev) => { for (const n of ev) el.dispatchEvent(new Event(n, { bubbles: true })); };
  const btn = (c, txt, fn, title) => { const b = mk('button', c, txt); b.type = 'button'; if (title) b.title = title; b.onclick = fn; return b; };

  // ---------- the fields behind the numbers ----------
  const feld = e => { if (e.istBlock) return blockEls.get(e.block) || null; if (e.el && e.el.isConnected) return e.el; e.el = document.querySelector(e.sel); return e.el; };
  const blockOf = e => { if (e.istBlock) return e.block; const f = feld(e), b = f && f.closest('.blk'); return b ? b.dataset.blk : ''; };
  const zeileVon = f => f.closest('label.sw') || f.closest('.wfx, .dm, .row, .snd') || f;
  /** false for settings that do not exist here: blocks missing in the phone version, parts only for the phone or only for the PC, effects the user removed */
  const da = e => {
    const f = feld(e); if (!f) return false; const b = blockOf(e); if (b && (HIDE.has(b) || !tabOf(b))) return false; if (e.istBlock) return true;
    if (f.closest('.mobOnly') && !PHONE) return false; if (PHONE && (f.closest('.pcOnly, .modPc, .ord, #winBox') || /voiceBack|voicePrefetch|voiceIdleFill/.test(e.sel))) return false;
    const z = zeileVon(f); if ((z.tagName === 'LABEL' || z.classList.contains('wfx')) && z.style.display === 'none') return false;
    if (PHONE && e.sel[0] === '#' && f.closest('header') && getComputedStyle(f).display === 'none') return false;
    if (PHONE && b === 'moderator' && /mod(On|Voice|Vol|Mute)|igOn|modKey|modTest|modLangQuick|modVoiceDeSel/.test(e.sel)) return false;
    return true;
  };
  const ortVon = e => { const b = blockOf(e); if (!b) return e.sel && /^#(seite|alt)/.test(e.sel) ? (e.sel === '#altStimme' ? 'Ton und Stimme' : 'Start') : 'Ganz oben im Fenster'; const t = tabOf(b); return t ? t.name + (e.istBlock ? '' : ' › ' + blockEls.get(b).dataset.title) : ''; };
  const nameVon = e => e.istBlock ? blockEls.get(e.block).dataset.title : e.name;

  // ---------- reading and setting a value, whatever kind of field it is ----------
  const art = f => f.classList.contains('choice') || f.id === 'botMode' ? 'wahl' : f.tagName === 'SELECT' ? 'liste' : f.tagName === 'TEXTAREA' ? 'text' : f.tagName === 'INPUT' ? ({ checkbox: 'schalter', range: 'regler', number: 'zahl', color: 'farbe', button: 'knopf', password: 'geheim', hidden: 'versteckt' }[f.type] || 'text') : f.tagName === 'BUTTON' ? 'knopf' : 'teil';
  const wert = f => { const a = art(f); if (a === 'schalter') return f.checked; if (a === 'wahl') { const b = f.querySelector('button.on'); return b ? b.textContent : ''; } return 'value' in f ? f.value : ''; };
  const anzeige = (f, v) => { const a = art(f); if (a === 'schalter') return v ? 'an' : 'aus'; if (a === 'liste') { const o = [...f.options].find(x => x.value === String(v)); return o ? o.textContent.trim() : String(v); } if (a === 'regler') return +f.max <= 1 ? Math.round(v * 100) + ' %' : String(v).replace('.', ','); return v === '' ? 'leer' : String(v); };
  const setze = (f, v, ende = true) => {
    const a = art(f);
    if (a === 'schalter') { f.checked = !!v; fire(f, 'change'); return; }
    if (a === 'wahl') { const b = [...f.querySelectorAll('button')].find(x => x.textContent === v); if (b) b.click(); return; }
    f.value = v; if (ende) fire(f, 'input', 'change'); else fire(f, 'input');
  };
  const spiegel = new Set();
  setInterval(() => { for (const s of spiegel) if (!s.w.isConnected) spiegel.delete(s); else s.sync(); }, 500);
  /** a copy of a setting: works on the real field and always shows its value */
  function kopie(e) {
    const f = feld(e), w = mk('div', 'akt'); if (!f || e.istBlock) return w; const a = art(f); let i, o = null, tun = false;
    if (a === 'schalter') { const l = mk('label', 'mini'); i = mk('input'); i.type = 'checkbox'; l.append(i, mk('i')); w.appendChild(l); i.onchange = () => setze(f, i.checked); }
    else if (a === 'regler') { i = mk('input'); i.type = 'range'; i.min = f.min; i.max = f.max; i.step = f.step || 1; o = mk('output'); w.append(i, o); i.oninput = () => { tun = true; setze(f, i.value, false); o.textContent = anzeige(f, i.value); }; i.onchange = () => { tun = false; setze(f, i.value); }; }
    else if (a === 'zahl') { i = mk('input'); i.type = 'number'; i.min = f.min; i.max = f.max; i.step = f.step || 1; w.appendChild(i); i.onchange = () => { if (i.value !== '') setze(f, i.value); }; i.onkeydown = ev => { if (ev.key === 'Enter') i.blur(); }; }
    else if (a === 'liste') { i = mk('select'); w.appendChild(i); i.onchange = () => setze(f, i.value); }
    else if (a === 'wahl') { i = mk('select'); w.appendChild(i); i.onchange = () => setze(f, i.value); }
    else if (a === 'knopf' && E.sofort.has(e.nr)) { w.appendChild(btn('kl', e.nr === '802' || e.nr === '117' || e.nr === '907' ? 'An / Aus' : 'Ausführen', () => { f.click(); toast('Ausgeführt: ' + nameVon(e)); })); return w; }
    else return w;
    i.setAttribute('aria-label', nameVon(e));
    const sync = () => {
      if (tun || (document.activeElement === i && a !== 'schalter' && a !== 'regler')) return; const v = wert(f);
      if (a === 'schalter') { i.checked = v; return; }
      if (a === 'liste' || a === 'wahl') { const opts = a === 'liste' ? [...f.options].map(x => [x.value, x.textContent]) : [...f.querySelectorAll('button')].map(b => [b.textContent, b.textContent]), key = JSON.stringify(opts); if (i.dataset.key !== key) { i.dataset.key = key; i.textContent = ''; for (const [val, t] of opts) i.add(new Option(t, val)); } }
      i.value = v; if (o) o.textContent = anzeige(f, v);
    };
    spiegel.add({ w, sync }); sync(); return w;
  }

  // ---------- going to a setting ----------
  const zeig = f => { f.scrollIntoView({ block: 'center' }); flash(f); };
  function hin(e) {
    if (!e || !da(e)) { toast('Diese Einstellung gibt es hier nicht.', true); return false; }
    zuErg(); const f = feld(e), b = blockOf(e);
    if (!b) {
      if (/^#seite/.test(e.sel)) { showTab(START); setTimeout(() => zeig(f), 40); }
      else if (e.sel === '#altStimme') { const p = f.closest('.pane'); if (p) showTab(p.dataset.tab); f.open = true; setTimeout(() => { f.scrollIntoView({ block: 'start' }); flash(f); }, 40); }
      else { if (f.closest('#mehrMenu')) { $('mehrWrap').classList.add('auf'); mehrLage(); } flash(f); }
      return true;
    }
    openBlock(b, false); let n = f; while (n && !n.classList.contains('blk')) { if (n.tagName === 'DETAILS') n.open = true; n = n.parentElement; }
    setTimeout(() => { if (e.istBlock) { f.scrollIntoView({ block: 'start' }); flash(f); return; } const z = zeileVon(f); zeig(z.offsetParent ? z : blockEls.get(b)); if (!z.offsetParent) toast('„' + nameVon(e) + '“ ist gerade ausgeblendet: Es erscheint, wenn du in diesem Block die passende Auswahl triffst.'); if (/^(INPUT|SELECT|TEXTAREA)$/.test(f.tagName) && f.type !== 'checkbox' && f.type !== 'color' && f.offsetParent) f.focus({ preventScroll: true }); }, 60);
    return true;
  }
  window.__einNr = n => hin(E.nr.get(String(n)));

  // ---------- search ----------
  const norm = s => String(s).toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const worte = s => norm(s).split(' ').filter(Boolean), EGAL = new Set(worte(E.egal));
  const stamm = w => w.length > 4 ? w.replace(/(ern|en|er|es|em|e|n|s)$/, '') : w;
  function index(e) {      // the words of a setting: its name, the everyday words, its block and what stands in the window
    if (e.ix) return e.ix; const b = blockOf(e), bl = b && E.block[b], f = feld(e); let txt = '';
    if (f && !e.istBlock) { const z = zeileVon(f); txt = (z !== f ? z.textContent : '') + ' ' + (f.title || '') + ' ' + (z.__hilfe ? z.__hilfe.textContent : ''); }
    return e.ix = { n: worte(nameVon(e)), w: worte(e.worte + ' ' + (e.was || '')), b: bl && !e.istBlock ? worte(blockEls.get(b).dataset.title + ' ' + bl.worte) : [], t: worte(txt).filter(x => x.length > 3) };
  }
  function trifft(q, list, k) {      // how well a word fits a list of words (0 = not at all): the same, its beginning, the end of a compound word ("rad" fits "Gluecksrad", not "gerade")
    let best = 0; const s = stamm(q);
    for (const w of list) {
      let p = 0;
      if (w === q) p = 10; else if (stamm(w) === s && s.length > 2) p = 9; else if (q.length > 2 && w.startsWith(q)) p = 8 - Math.min(2, (w.length - q.length) / 6); else if (s.length > 3 && w.startsWith(s)) p = 6.5; else if (q.length > 2 && w.length > q.length + 2 && (w.endsWith(q) || (s.length > 3 && stamm(w).endsWith(s)))) p = 7; else if (q.length > 4 && w.includes(q)) p = 5; else if (w.length > 4 && q.startsWith(w)) p = 4;
      if (p > best) best = p;
    }
    return best * k;
  }
  const abstand = (a, b, max) => { if (Math.abs(a.length - b.length) > max) return 99; let r = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { const n = [i]; for (let j = 1; j <= b.length; j++) n[j] = Math.min(r[j] + 1, n[j - 1] + 1, r[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); r = n; } return r[b.length]; };
  const ALT = new Set(E.bereiche.flatMap(b => (b.alt && b.alt.blocks) || []));      // (the old voice stands behind the settings in use)
  function punkte(e, q, tipp) {
    const x = index(e), one = (w, f) => Math.max(trifft(w, x.n, 1) + (trifft(w, x.n, 1) ? 0.8 / x.n.length + (trifft(w, x.n.slice(0, 1), 1) ? 0.3 : 0) : 0), trifft(w, x.w, 0.7), trifft(w, x.b, 0.35), trifft(w, x.t, 0.25)) * f;
    let p = one(q, 1); const g = Object.hasOwn(E.gleich, q) ? E.gleich[q] : Object.hasOwn(E.gleich, stamm(q)) ? E.gleich[stamm(q)] : ''; for (const s of g.split(' ')) if (s) p = Math.max(p, one(s, 0.85));
    if (!p && tipp && q.length > 3) { const m = q.length > 7 ? 2 : 1; for (const w of [...x.n, ...x.w]) if (abstand(q, w, m) <= m) { p = Math.max(p, x.n.includes(w) ? 4 : 3); } }
    return p;
  }
  /** the hits for a text, best first; a number of three digits is always exactly that setting */
  function suche(text) {
    const alle = E.liste.filter(da), z = norm(text).match(/(?:^| )(\d{1,3})(?: |$)/), nr = z && z[1].length === 3 ? E.nr.get(z[1]) : null;
    if (nr) return da(nr) ? [nr, ...(nr.istBlock ? alle.filter(e => !e.istBlock && blockOf(e) === nr.block) : [])] : [];
    let q = worte(text); const um = q.some(w => /^(ein|aus|an|ab)(schalten|machen)?$/.test(w)); { const k = q.filter(w => !EGAL.has(w)); if (k.length) q = k; } if (!q.length) return [];
    const lauf = tipp => { const r = []; for (const e of alle) { const p = q.map(w => punkte(e, w, tipp)); r.push({ e, n: p.filter(Boolean).length, s: p.reduce((a, b) => a + b, 0) + (e.istBlock ? 0.6 : 0) + (um && !e.istBlock && (feld(e).type === 'checkbox' || e.nr === '701') ? (e.nr === '701' || e.nr === '631' ? 4 : 2.5) : 0) }); if (ALT.has(blockOf(e)) || blockOf(e) === 'voice_bots') r.at(-1).s *= 0.75; } return r.filter(x => x.n); };
    let r = lauf(false); if (!r.some(x => x.n === q.length)) r = lauf(true);
    const max = r.reduce((m, x) => Math.max(m, x.n), 0); r = r.filter(x => x.n === max).sort((a, b) => b.s - a.s || a.e.nr - b.e.nr);
    const best = r.length ? r[0].s : 0; return r.filter(x => x.s >= best * 0.3).slice(0, 30).map(x => x.e);
  }
  window.__einSuche = t => suche(t).map(e => e.nr + ' ' + nameVon(e));
  const S = $('suche'), F = $('search'), R = $('suchErg'); let wahl = 0, treffer = [];
  const zuErg = () => S.classList.remove('auf');
  const markiere = () => { [...R.querySelectorAll('.treffer')].forEach((x, i) => x.classList.toggle('wahl', i === wahl)); const w = R.querySelector('.wahl'); if (w) w.scrollIntoView({ block: 'nearest' }); };
  function zeichne() {
    const t = F.value.trim(); S.classList.toggle('voll', !!F.value); R.textContent = ''; wahl = 0; if (!t) { zuErg(); treffer = []; return; }
    treffer = suche(t); S.classList.add('auf');
    if (!treffer.length) { R.appendChild(mk('div', 'leer', 'Nichts gefunden zu „' + t + '“. Versuch ein anderes Wort, zum Beispiel „Ton“, „Bots“ oder „Runde“, oder eine Nummer.')); return; }
    for (const e of treffer) {
      const z = mk('div', 'treffer'), tt = mk('div', 'tt'); tt.append(mk('div', 'tn', nameVon(e)), mk('div', 'to', ortVon(e) + (e.was ? ' · ' + e.was : '')));
      tt.onclick = () => hin(e); z.append(stern(e), tt, kopie(e), btn('hin', 'Hingehen', () => hin(e))); R.appendChild(z);
    }
    markiere(); R.scrollTop = 0;
  }
  F.addEventListener('input', zeichne); F.addEventListener('focus', () => { if (F.value.trim()) zeichne(); });
  F.addEventListener('keydown', ev => {
    if (ev.key === 'Escape') { if (S.classList.contains('auf')) zuErg(); else { F.value = ''; zeichne(); } } else if (ev.key === 'Enter') { if (treffer[wahl]) { hin(treffer[wahl]); F.blur(); } }
    else if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') { ev.preventDefault(); if (treffer.length) { wahl = (wahl + (ev.key === 'ArrowDown' ? 1 : treffer.length - 1)) % treffer.length; markiere(); } }
  });
  $('searchX').onclick = () => { F.value = ''; zeichne(); F.focus(); };
  document.addEventListener('pointerdown', ev => { if (!S.contains(ev.target)) zuErg(); });
  document.addEventListener('keydown', ev => { if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'f') { ev.preventDefault(); F.focus(); F.select(); } });

  // ---------- numbers and stars (favourites) ----------
  let fav = [];
  function stern(e) {      // the number of a setting; a click puts it on the start page (star) or takes it away
    const b = btn('nr' + (fav.includes(e.nr) ? ' fav' : ''), e.nr, ev => {
      ev.preventDefault(); ev.stopPropagation(); const on = !fav.includes(e.nr); fav = on ? [...fav, e.nr] : fav.filter(n => n !== e.nr); api.saveConfig({ favoriten: fav });
      document.querySelectorAll('.nr[data-n="' + e.nr + '"]').forEach(x => x.classList.toggle('fav', on)); favoriten(); toast(on ? '„' + nameVon(e) + '“ steht jetzt auf der Startseite.' : '„' + nameVon(e) + '“ ist von der Startseite entfernt.');
    }, 'Nummer für die Suche. Klick: auf die Startseite legen oder wegnehmen'); b.dataset.n = e.nr; return b;
  }
  const neuMarke = () => mk('span', 'neu', 'Neu');
  /** where the number of a setting stands: at its label, else directly at the field */
  function setzeNummer(e) {
    const f = feld(e); if (!f || !da(e)) return; const s = stern(e);
    if (e.istBlock) { const h = f.querySelector('.bh'); h.insertBefore(s, h.querySelector('.wohin')); return; }
    const sw = f.closest('label.sw'); if (sw) { sw.appendChild(s); return; }
    if (f.closest('header')) return;
    if (f.tagName === 'DETAILS') { f.querySelector('summary').appendChild(s); return; }
    if (f.id === 'altStimme' || f.closest('#startSeite')) return;
    if (f.tagName === 'BUTTON') { f.after(s); return; }
    const row = f.closest('.row, .snd'), span = row && [...row.children].slice(0, [...row.children].findIndex(c => c.contains(f))).reverse().find(c => /^(SPAN|LABEL|B)$/.test(c.tagName) && c.textContent.trim().length > 2);
    if (span) { span.appendChild(s); return; }
    const p = (row || f).previousElementSibling; if (p && /^(LABEL|B)$/.test(p.tagName) && !p.classList.contains('sw')) { p.appendChild(s); return; }
    (row || f).before(s);
  }

  // ---------- short texts: long explanations wait behind a small question mark ----------
  function hilfeAn(ziel, hint) {      // ziel: the line that gets the question mark, hint: the text that opens
    hint.classList.add('hilfe'); ziel.__hilfe = hint;
    const b = btn('fz1', '?', ev => { ev.preventDefault(); ev.stopPropagation(); b.setAttribute('aria-expanded', String(hint.classList.toggle('auf'))); b.classList.toggle('auf', hint.classList.contains('auf')); }, 'Erklärung zeigen oder verstecken'); b.setAttribute('aria-expanded', 'false'); ziel.appendChild(b);
  }
  function kuerzen() {
    for (const e of E.liste) {      // long switch texts become short names, the whole sentence stands behind the question mark
      const f = !e.istBlock && feld(e), l = f && f.closest('label.sw'), em = l && l.querySelector('em'); if (!em || em.children.length || em.textContent.length < 58) continue;
      const h = mk('p', 'hint', em.textContent.trim()); em.textContent = e.name; l.after(h); l.__kurz = h;
    }
    for (const l of document.querySelectorAll('.blk label.sw')) if (l.__kurz) hilfeAn(l, l.__kurz);
    for (const h of document.querySelectorAll('.blk .bb p.hint')) {
      if (h.id || h.classList.contains('hilfe') || [...h.children].some(c => c.id || !/^(B|I|EM|STRONG|BR)$/.test(c.tagName)) || h.style.display === 'none' || h.textContent.trim().length < 110) continue;
      let v = h.previousElementSibling; if (v && v.classList.contains('hilfe')) v = v.previousElementSibling;
      if (v && !v.__hilfe && (v.matches('label, b.eh') || (v.matches('.row') && v.children.length < 6))) hilfeAn(v, h);
      else { const z = mk('div', 'hzeile'); const b = btn('hmehr', 'Erklärung lesen', () => { b.textContent = h.classList.toggle('auf') ? 'Erklärung schließen' : 'Erklärung lesen'; }); z.appendChild(b); h.before(z); h.classList.add('hilfe'); }
    }
  }

  // ---------- start page ----------
  const karte = (icon, titel, id) => { const k = mk('div', 'skarte'), h = mk('h3'); h.innerHTML = E.icon(icon); h.appendChild(mk('span', '', titel)); k.appendChild(h); if (id) k.id = id; return k; };
  const N = n => E.nr.get(n), geht = n => da(N(n));
  const reglerZeile = (n, name) => { const r = mk('div', 'regler'), k = kopie(N(n)); r.append(mk('span', '', name), ...k.childNodes); r.__k = k; const s = [...spiegel].pop(); s.w = r; return r; };
  const zeile = (e, extra) => { const z = mk('div', 'zeile'), nm = mk('div', 'nm'); nm.append(mk('div', '', nameVon(e)), mk('div', 'wo', ortVon(e))); nm.title = 'Zur Einstellung gehen'; nm.onclick = () => hin(e); const k = kopie(e); if (!k.children.length) k.appendChild(btn('kl', 'Hingehen', () => hin(e))); z.append(nm, k, extra); return z; };
  let favBox = null, logBox = null, ampBox = null;
  function startseite() {
    startSeite.textContent = '';
    ampBox = mk('div'); ampBox.id = 'seiteAmpel'; startSeite.appendChild(ampBox);
    const s = mk('div'); s.id = 'schnell'; startSeite.appendChild(s);
    if (geht('101')) {
      const k = karte('chat', 'TikTok verbinden'), row = mk('div', 'row'), i = mk('input'), u = $('user'), b = btn('', '', () => { if (i.value.trim() !== u.value.trim()) { u.value = i.value.trim(); } $('chatBtn').click(); }), st = mk('div', 'wo'); i.type = 'text'; i.placeholder = 'dein TikTok-Name'; i.setAttribute('aria-label', 'TikTok-Nutzername'); b.style.margin = '0';
      i.onkeydown = ev => { if (ev.key === 'Enter') i.blur(); }; i.onchange = () => { if (i.value.trim() !== u.value.trim()) { u.value = i.value.trim(); fire(u, 'change'); } };
      row.append(i, b); k.append(row, st); s.appendChild(k);
      spiegel.add({ w: k, sync: () => { if (document.activeElement !== i) i.value = u.value; b.textContent = $('chatBtn').textContent.replace('Chat ', '').replace(/^./, c => c.toUpperCase()); st.textContent = $('chatStatus').textContent; } });
    }
    if (geht('111')) {
      const k = karte('uhr', 'Rundendauer'), row = mk('div', 'row'), m = $('roundMin'), sk = $('roundSecs'), im = mk('input'), is = mk('input'), pre = mk('div', 'row'), jetzt = () => (+m.value || 0) * 60 + (+sk.value || 0), setz = sec => { setRoundFields(sec); saveOpts(); fire(m, 'change'); };
      for (const [x, max, l] of [[im, 120, 'Minuten'], [is, 59, 'Sekunden']]) { x.type = 'number'; x.min = 0; x.max = max; x.style.width = '64px'; x.setAttribute('aria-label', l); x.onchange = () => setz(Math.max(10, (+im.value || 0) * 60 + (+is.value || 0))); x.onkeydown = ev => { if (ev.key === 'Enter') x.blur(); }; }
      row.append(im, mk('span', '', 'Min'), is, mk('span', '', 'Sek')); const ps = [3, 5, 8, 10].map(n => { const b = btn('sec', n + ' Min', () => setz(n * 60)); b.dataset.s = n * 60; return b; }); pre.append(...ps);
      k.append(row, pre, mk('div', 'wo', 'Gilt ab der nächsten Runde.')); s.appendChild(k);
      spiegel.add({ w: k, sync: () => { if (!k.contains(document.activeElement) || document.activeElement.tagName !== 'INPUT') { im.value = m.value; is.value = sk.value; } for (const b of ps) b.classList.toggle('an', +b.dataset.s === jetzt()); } });
    }
    if (geht('701')) {
      const k = karte('bot', 'Bots'), w = mk('div', 'wahl3'), org = [...document.querySelectorAll('#botMode button')], st = mk('div', 'wo'), bs = org.map(o => { const b = btn('', o.textContent, () => { o.click(); sync(); }); b.dataset.m = o.dataset.m; return b; }); w.append(...bs);
      const sync = () => { org.forEach((o, i) => bs[i].classList.toggle('on', o.classList.contains('on'))); st.textContent = $('botModeHint') ? $('botModeHint').textContent : ''; };
      const t = mk('div', 'regler zwei'); t.append(mk('span', '', 'Tempo'), kopie(N('711'))); k.append(w, st, t); s.appendChild(k); spiegel.add({ w: k, sync });
    }
    { const k = karte('ton', 'Lautstärke'); for (const [n, t] of [['601', 'Musik'], ['602', 'Effekte'], ['638', 'Moderator']]) if (geht(n)) k.appendChild(reglerZeile(n, t)); s.appendChild(k); }
    if (geht('631')) {
      const k = karte('sprecher', 'Moderator'), z = (n, t) => { const r = mk('div', 'regler zwei'); r.append(mk('span', '', t), kopie(N(n))); return r; };
      k.append(z('631', 'Einschalten'), z('639', 'Stumm'), z('634', 'Sprache')); const t = btn('kl', 'Moderator testen', () => $('modTest').click()); t.className = 'sec'; k.appendChild(t); s.appendChild(k);
    }
    favBox = karte('stern', 'Meine Favoriten', 'seiteFav'); startSeite.appendChild(favBox); logBox = karte('zurueck', 'Zuletzt geändert', 'seiteLog'); startSeite.appendChild(logBox);
    favoriten(); logListe(); ampel(); for (const x of spiegel) x.sync();
  }
  function favoriten() {
    if (!favBox) return; while (favBox.children.length > 1) favBox.lastChild.remove(); const l = fav.map(n => E.nr.get(n)).filter(e => e && da(e));
    if (!l.length) favBox.appendChild(mk('div', 'wo', 'Noch leer. Klick bei einer Einstellung auf den Stern ☆ neben der Nummer, dann steht sie hier.'));
    for (const e of l) favBox.appendChild(zeile(e, stern(e)));
  }
  // the check before the stream: green = ready, yellow = look at it, red = does not work, grey = switched off
  const msL = [];      // (the last seconds: a single short stop is no alarm)
  let modS = null; const modAbruf = async () => { try { modS = await api.modStatus(); } catch (e) { modS = null; } };
  function ampel() {
    if (!ampBox) return; const v = n => { const f = feld(N(n)); return f ? wert(f) : null; }, l = [], runs = Date.now() - lastStatusAt < 2500 && lastStatus;
    if (geht('101')) { const n = $('user').value.trim(); l.push(chatOn ? ['gut', 'TikTok', 'verbunden', '101'] : connecting ? ['gelb', 'TikTok', 'verbindet …', '101'] : !n ? ['rot', 'TikTok', 'Name fehlt', '101'] : ['rot', 'TikTok', 'nicht verbunden', '102']); }
    { const m = Math.round(100 * +$('musicVol').value), s = Math.round(100 * +$('sfxVol').value); l.push(runs && lastStatus.audio !== 'running' ? ['rot', 'Ton', 'Ton-System steht', '620'] : !m && !s ? ['rot', 'Ton', 'ganz aus', '601'] : ['m', 'Ton', 'Musik ' + (m ? m + ' %' : 'aus') + ', Effekte ' + (s ? s + ' %' : 'aus'), '601']); if (l.at(-1)[0] === 'm') l.at(-1)[0] = m && s ? 'gut' : 'gelb'; }
    if (geht('631')) {
      const on = v('631'), old = v('632'), srv = window.__voiceServerState;
      l.push(on ? (!modS ? ['gelb', 'Stimme', 'wird geprüft', '631'] : !modS.hasKey ? ['rot', 'Stimme', 'Inworld-Schlüssel fehlt', '633'] : v('639') ? ['gelb', 'Stimme', 'stumm geschaltet', '639'] : !+v('638') ? ['rot', 'Stimme', 'Lautstärke steht auf 0', '638'] : modS.left <= 0 ? ['rot', 'Stimme', 'Tagesgrenze erreicht', '631'] : modS.status === 'error' ? ['rot', 'Stimme', 'letzter Satz schlug fehl', '631'] : ['gut', 'Stimme', 'Moderator ist an', '631'])
        : old ? (srv === 'on' ? ['gut', 'Stimme', 'alte Stimme läuft', '679'] : ['gelb', 'Stimme', 'alte Stimme, Server aus', '679']) : ['', 'Stimme', 'aus', '631']);
    }
    if (geht('701')) { const m = (document.querySelector('#botMode button.on') || { dataset: {} }).dataset.m; l.push(m === 'off' ? ['', 'Bots', 'aus', '701'] : m === 'live' ? ['gut', 'Bots', 'nur im Live', '701'] : ['gut', 'Bots', 'immer an', '701']); }
    { if (runs && lastStatus.ms > 0) { msL.push(lastStatus.ms); if (msL.length > 8) msL.shift(); } else msL.length = 0; const f = msL.length > 3 ? Math.round(1000 * msL.length / msL.reduce((a, b) => a + b, 0)) : 0; l.push(!runs ? ['rot', 'Spiel', 'keine Daten vom Spiel', '900'] : [f >= 40 ? 'gut' : f >= 25 ? 'gelb' : 'rot', 'Spiel', f + ' Bilder pro Sekunde', '900']); if (runs && !f) l.at(-1).splice(0, 3, 'gelb', 'Spiel', 'wird gemessen'); }
    const k = JSON.stringify(l); if (ampBox.dataset.k === k) return; ampBox.dataset.k = k; ampBox.textContent = '';
    for (const [c, n, t, nr] of l) { const b = btn('amp ' + c, null, () => hin(E.nr.get(nr)), 'Zur passenden Einstellung gehen'); b.append(mk('i'), mk('b', '', n), mk('span', '', t)); ampBox.appendChild(b); }
  }

  // ---------- list of the last changes, each can be taken back ----------
  const OHNE = '#modKey, #testMsg, #winW, #winH, #gwW, #gwH, #search, #demoSpeed, #freeVoiceText, [type=password], [type=file], [type=search], [data-hs], [data-xo-dup]';
  let felder = [], stand = new Map(), log = [], wannNutzer = 0, stumm = false, tDiff = null, alleZeigen = false;
  function sammeln() {
    const m = new Map(), add = (k, f, e) => { if (f && !m.has(k) && !f.matches(OHNE)) m.set(k, { k, f, e }); };
    for (const e of E.liste) if (!e.istBlock) { const f = feld(e); if (f && f.matches('input, select, textarea')) add(e.wo, f, e); }
    for (const f of document.querySelectorAll('.blk [data-xo]')) add('x:' + f.dataset.xo, f, null); for (const f of document.querySelectorAll('.blk input.flag[data-flag]')) add('f:' + f.dataset.flag, f, null); add('#roundSecs', $('roundSecs'), null);
    felder = [...m.values()]; for (const x of felder) if (!x.e) { const g = document.querySelector('.choice[data-for="' + (x.f.dataset.xo || '-') + '"]'); if (g) { x.e = E.liste.find(q => q.sel === '[data-for="' + x.f.dataset.xo + '"]') || null; x.g = g; } }
  }
  const lesen = () => { for (const x of felder) if (x.f !== document.activeElement || x.f.type === 'checkbox') stand.set(x.k, wert(x.f)); };
  const titelVon = x => x.e ? nameVon(x.e) : x.k === '#roundSecs' ? 'Dauer einer Runde (Sekunden)' : (() => { const l = x.f.closest('label.sw'), r = x.f.closest('.row'), p = (r || x.f).previousElementSibling, t = l ? l.querySelector('em') : r && r.querySelector('span') ? r.querySelector('span') : p; const s = ((t && t.firstChild && t.firstChild.textContent) || '').trim(), b = x.f.closest('.blk'); return s ? s.slice(0, 60) : b ? 'Einstellung in „' + b.dataset.title + '“' : 'Einstellung'; })();
  const text = (x, v) => { if (x.g) { const b = [...x.g.querySelectorAll('button')].find(q => q.dataset.v === String(v)); if (b) return b.textContent; } return anzeige(x.f, v).slice(0, 60); };
  function vergleich() {
    if (stumm) return; const ch = [];
    for (const x of felder) { const v = wert(x.f), a = stand.get(x.k); if (a !== undefined && a !== v) { stand.set(x.k, v); if (String(a).length < 2000 && String(v).length < 2000) ch.push({ k: x.k, n: titelVon(x), a, b: v, ta: text(x, a), tb: text(x, v), nr: x.e ? x.e.nr : '' }); } }
    if (!ch.length || Date.now() - wannNutzer > 6000) return; ch.sort((p, q) => (q.nr ? 1 : 0) - (p.nr ? 1 : 0));
    const l = log[0]; if (l && ch.length === l.ch.length && Date.now() - l.t < 60000 && ch.every((c, i) => c.k === l.ch[i].k)) { l.ch.forEach((c, i) => { c.b = ch[i].b; c.tb = ch[i].tb; }); l.t = Date.now(); if (l.ch.every(c => c.a === c.b)) log.shift(); } else log.unshift({ t: Date.now(), ch });
    log = log.slice(0, 30); api.saveConfig({ aenderungen: log }); logListe();
  }
  function zurueck(l) {
    stumm = true; let n = 0; for (const c of [...l.ch].reverse()) { const x = felder.find(q => q.k === c.k); if (x) { setze(x.f, c.a); n++; } }
    log = log.filter(q => q !== l); api.saveConfig({ aenderungen: log }); setTimeout(() => { lesen(); stumm = false; }, 250); logListe(); toast(n ? 'Zurückgenommen: ' + l.ch[0].n + ' steht wieder auf „' + l.ch[0].ta + '“' : 'Diese Einstellung gibt es nicht mehr.', !n);
  }
  function logListe() {
    if (!logBox) return; while (logBox.children.length > 1) logBox.lastChild.remove(); if (!log.length) { logBox.appendChild(mk('div', 'wo', 'Hier steht, was du zuletzt verstellt hast. Jede Änderung kannst du mit einem Klick zurücknehmen.')); return; }
    const heute = new Date().toDateString(), p = n => String(n).padStart(2, '0');
    for (const l of alleZeigen ? log : log.slice(0, 5)) {
      const d = new Date(l.t), c = l.ch[0], z = mk('div', 'zeile'), nm = mk('div', 'nm'); nm.append(mk('div', '', c.n + (l.ch.length > 1 ? ' und ' + (l.ch.length - 1) + ' weitere' : '')), mk('div', 'wo', (d.toDateString() === heute ? '' : p(d.getDate()) + '.' + p(d.getMonth() + 1) + '. ') + p(d.getHours()) + ':' + p(d.getMinutes()) + ' · ' + c.ta + ' → ' + c.tb));
      if (c.nr) { nm.title = 'Zur Einstellung gehen'; nm.onclick = () => hin(E.nr.get(c.nr)); } z.append(nm, mk('span'), btn('kl', 'Zurücknehmen', () => zurueck(l))); logBox.appendChild(z);
    }
    if (log.length > 5) logBox.appendChild(btn('hmehr', alleZeigen ? 'Weniger zeigen' : 'Alle ' + log.length + ' zeigen', () => { alleZeigen = !alleZeigen; logListe(); }));
  }
  const nutzer = ev => { if (ev.isTrusted) wannNutzer = Date.now(); };
  for (const n of ['pointerdown', 'pointerup', 'keydown', 'keyup']) document.addEventListener(n, ev => { nutzer(ev); if (n === 'pointerdown' && !tDiff && stand.size && !stumm) lesen(); }, true);
  document.addEventListener('change', () => { if (!stand.size) return; clearTimeout(tDiff); tDiff = setTimeout(() => { tDiff = null; vergleich(); }, 200); }, true);
  document.addEventListener('click', ev => { if (!stand.size || !ev.target.closest('.blk button')) return; clearTimeout(tDiff); tDiff = setTimeout(() => { tDiff = null; vergleich(); }, 200); });      // (buttons that set several fields at once)

  // ---------- "Neu": new settings are marked until they were on the screen once ----------
  let gesehen = {};
  function neues() {
    const l = E.liste.filter(e => e.neu && !gesehen[e.nr] && da(e)); if (!l.length) return; const io = new IntersectionObserver(es => { let n = 0; for (const x of es) if (x.isIntersecting && !gesehen[x.target.__nr]) { gesehen[x.target.__nr] = true; n++; } if (n) api.saveConfig({ neuGesehen: gesehen }); }, { threshold: 0.6 });
    for (const e of l) {
      const f = feld(e), z = /^#seite/.test(e.sel) ? (f.querySelector('h3') || null) : f.closest('label.sw') || (f.closest('header') ? null : zeileVon(f)); if (z) z.appendChild(neuMarke()); f.__nr = e.nr; io.observe(z || f);
      const b = blockOf(e); if (b) { const h = blockEls.get(b).querySelector('.bh'); if (!h.querySelector('.neu')) h.insertBefore(neuMarke(), h.querySelector('.nr')); }
    }
  }

  // ---------- after the blocks were drawn anew ----------
  window.__einDraw = () => { const a = $('altStimme'); if (a && !a.querySelector('.nr')) { const s = a.querySelector('summary'); s.insertBefore(stern(E.nr.get('669')), s.querySelector('.pf')); } for (const e of E.liste) e.ix = null; };
  kuerzen(); for (const e of E.liste) setzeNummer(e); window.__einDraw();
  cfgReady.then(c => {
    fav = (Array.isArray(c.favoriten) ? c.favoriten : []).map(String).filter(n => E.nr.has(n)); gesehen = { ...(c.neuGesehen || {}) }; log = Array.isArray(c.aenderungen) ? c.aenderungen.filter(l => l && Array.isArray(l.ch) && l.ch.length) : [];
    for (const n of fav) document.querySelectorAll('.nr[data-n="' + n + '"]').forEach(x => x.classList.add('fav'));
    setTimeout(() => { startseite(); neues(); modAbruf().then(ampel); sammeln(); }, 60); setTimeout(lesen, 1800);
    setInterval(ampel, 1000); setInterval(modAbruf, 8000);
  });
})();
