// Settings window: the live list of the player accounts and the test buttons (block "Spielerkonto" in tab 1)
(function () {
  const box = document.getElementById('kontoTop'); if (!box || !window.api) return;
  const api = window.api;
  window.__kontoTop = m => {
    const t = (m && m.top) || [];
    box.textContent = t.length ? t.map((x, i) => String(i + 1).padStart(2) + '. ' + String(x.n).padEnd(16).slice(0, 16) + String(x.pts).padStart(7) + ' Punkte' + (x.real === false ? '  (Bot/Test)' : '')).join(String.fromCharCode(10)) + String.fromCharCode(10) + (m.total || t.length) + ' Konten insgesamt' : 'Noch keine Punkte.';
  };
  const req = () => { try { api.ctl({ type: 'kontoReq' }); } catch (e) { /* optional */ } };
  setTimeout(req, 2500); setInterval(req, 20000);
  const b = id => document.getElementById(id);
  if (b('kontoBots')) b('kontoBots').onclick = () => { api.ctl({ type: 'kontoTest' }); setTimeout(req, 800); };
  if (b('kontoGive')) b('kontoGive').onclick = () => { api.ctl({ type: 'kontoGive', user: (b('kontoGiveName').value || 'Du').trim(), pts: 500 }); setTimeout(req, 800); };
  if (b('kontoClear')) b('kontoClear').onclick = () => { if (confirm('Alle Spielerkonten (alle Punkte) löschen?')) { api.ctl({ type: 'kontoClear' }); setTimeout(req, 800); } };
})();
