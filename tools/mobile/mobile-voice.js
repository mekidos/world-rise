// Speech on the phone: there is no speech server, only the recordings that came along from the PC (voice/manifest.json, see tools/pack-voice.js).
// Same order as voice.js on the PC: introduction + name + closing sentence; country introduction + country name. What has no recording stays silent.
window.mobileVoice = function ({ cfg, saveCfg, toGame }) {
  let man = null;
  try { const r = new XMLHttpRequest(); r.open('GET', 'voice/manifest.json', false); r.send(); if (r.status === 200) man = JSON.parse(r.responseText); } catch (e) { man = null; }
  const o = () => cfg().xopts || {};
  if (man && !cfg().voiceSeeded) { cfg().xopts = { ...o(), ...man.switches }; cfg().voiceSeeded = true; saveCfg(); }      // (once: the speech switches as they were on the PC)
  if (man && man.texts) { cfg().xopts = { ...o(), ...man.texts }; saveCfg(); }      // (language and sentences come from the PC; taken at every start of the app)
  const clean = n => { const s = String(n || '').normalize('NFKC').replace(/_/g, ' ').replace(/[^A-Za-z0-9À-ſ .'-]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 20).trim(); return /[A-Za-zÀ-ſ]/.test(s) ? s : ''; };
  const slug = n => n.toLowerCase().replace(/[^a-z0-9À-ſ]+/g, '_').replace(/[^A-Za-z0-9_-]/g, '_');
  const any = l => l[Math.floor(Math.random() * l.length)];
  const weighted = l => { let r = Math.random() * l.reduce((s, x) => s + x.weight, 0); for (const x of l) { r -= x.weight; if (r < 0) return x; } return l[l.length - 1]; };
  const libOn = l => o().voiceIntroOn !== false && l.length > 0;
  async function speak(files, kind, countryToken) {
    const list = files.filter(Boolean); if (!list.length) return false;
    try {
      const parts = await Promise.all(list.map(async f => new Uint8Array(await (await fetch('voice/' + f)).arrayBuffer())));
      const pcm = new Uint8Array(parts.reduce((s, p) => s + p.length, 0)); let at = 0; for (const p of parts) { pcm.set(p, at); at += p.length; }
      toGame({ type: 'voice', kind, mark: null, countryToken, pcm, rate: 24000, vol: Math.max(0, Math.min(1.5, (o().voiceVol ?? 80) / 100)) });
      return true;
    } catch (e) { return false; }
  }
  const tail = () => (libOn(man.outro) ? any(man.outro).f : man.tail);
  /** the parts of a greeting; null = there is no recording of this name */
  function greeting(n, nameFile, fullFile) {
    const intro = o().voicePartIntro !== false && libOn(man.greet) ? any(man.greet).f : null;
    const short = o().voicePartIntro === false || libOn(man.greet), name = short ? nameFile : fullFile || nameFile;
    return name ? [intro, name, o().voicePartOutro !== false ? tail() : null] : null;
  }
  const greeted = new Set(), botSeen = new Set(), thanked = new Set();
  function hello(raw) {
    const n = clean(raw); if (!man || !o().voiceFollow || !n || greeted.has(slug(n))) return; greeted.add(slug(n));
    const rec = man.names[slug(n)], parts = rec && greeting(n, rec.name, rec.full);
    speak(parts || [man.friend], 'greet');      // (an unknown name: the general greeting, like on the PC without live generation)
  }
  function followThanks(bot, name) {
    if (!man || o().voiceIntroOn === false || !man.follow.length || (!bot && o().voiceThanksFollow === false)) return false;
    speak([bot && name ? man.botVariants[slug(clean(name))] : null, any(man.follow).f], bot ? 'botThanks' : 'greet'); return true;
  }
  function botName(raw, isBot) {
    if (!man || (isBot && !o().botsOn)) return false; const n = clean(raw); if (!n) return false; const k = slug(n);
    if (isBot && o().voiceBotThanks && !thanked.has(k) && followThanks(true, n)) thanked.add(k);
    if (!o().voiceBots || !o().voiceBotsSpeak || botSeen.has(k)) return false;
    const parts = greeting(n, man.bots[k] || man.botVariants[k], null); if (!parts) return false;
    botSeen.add(k); speak(parts, 'botGreeting'); return true;
  }
  function country(id, bot, token, scene, short) {
    if (!man || !o().voiceCountries) return false;
    const c = man.countries[id]; if (!c) return false;
    const tour = scene === 'tour'; if (tour && (o().voicePartCountry === false || !libOn(man.tour))) return false;
    const rows = tour ? man.tour : man.intro, prefix = !short && c.name && o().voicePartCountry !== false && libOn(rows) ? weighted(rows).f : null;
    speak([prefix, c.name || c.sentence], bot ? 'botCountry' : 'country', token); return true;
  }
  // ---- the AI moderator: saved pieces only (same file names as on the PC: sha1 of the text, lower case, first 20 characters)
  const modHave = new Set((man && man.mod && man.mod.files) || []);
  const norm = t => String(t || '').replace(/\s+/g, ' ').trim().toLowerCase();
  async function sha20(t) { const d = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(norm(t))); return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 20); }
  async function modSayParts(parts) {
    try {
      if (!man || !Array.isArray(parts) || !parts.length || parts.length > 12) return { ok: false, error: 'parts' };
      const pcms = [];
      for (const p of parts) {
        const t = String(p && p.t || '').slice(0, 80); if (!t) return { ok: false, error: 'parts' };
        const h = await sha20(t); if (!modHave.has(h)) return { ok: false, error: 'missing' };
        let b = new Uint8Array(await (await fetch('voice/inworld/' + h + '.pcm')).arrayBuffer());
        if (p.trim) { const v = new DataView(b.buffer, b.byteOffset, b.byteLength); let e = (b.length >> 1) - 1; while (e > 0 && Math.abs(v.getInt16(e * 2, true)) < 700) e--; b = b.subarray(0, Math.min(b.length, (e + 1 + 2400) * 2)); }
        pcms.push(b);
      }
      const gap = 24000 * 2 * 0.12, total = pcms.reduce((s, b) => s + b.length, 0) + gap * (pcms.length - 1), out = new Uint8Array(44 + total), dv = new DataView(out.buffer);
      const w = (o, s) => { for (let i = 0; i < s.length; i++) out[o + i] = s.charCodeAt(i); };
      w(0, 'RIFF'); dv.setUint32(4, 36 + total, true); w(8, 'WAVEfmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true); dv.setUint32(24, 24000, true); dv.setUint32(28, 48000, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true); w(36, 'data'); dv.setUint32(40, total, true);
      let at = 44; pcms.forEach((b, i) => { if (i) at += gap; out.set(b, at); at += b.length; });
      return { ok: true, audio: out, saved: true };
    } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
  }
  return {
    api: {
      modSayParts,
      voiceSay: async (text, key, kind, bot, token, scene, short) => (kind === 'country' ? country(String(key || ''), !!bot, token, scene, !!short) : false),
      voiceBot: async (name, bot) => botName(name, !!bot),
      voiceHello: name => { hello(name); }
    }
  };
};
