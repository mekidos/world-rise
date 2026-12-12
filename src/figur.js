// MASKOT CHAT – Figuren-Renderer (gemeinsam für Bühne und Editor)
// Zeichnet ein Figurpaket (figur.json + Bildteile) als 2D-Puppe mit Hierarchie,
// Drehpunkten, Ausdrücken, Varianten, Aktionen (Schlüsselbilder), Blinzeln,
// Atmen, Blickbewegung und Lippensynchronisation nach Rhubarb-Mundformen.
(function () {
  'use strict';
  const MOUTH_FALLBACK = { X: ['A'], A: ['X'], B: ['C', 'D', 'X'], C: ['B', 'D', 'X'], D: ['C', 'B', 'X'], E: ['C', 'D', 'B', 'X'], F: ['E', 'A', 'X'], G: ['B', 'C', 'X'], H: ['C', 'B', 'X'] };
  const ease = t => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  const PROPS = ['dx', 'dy', 'rotation', 'scale', 'opacity'];
  const DEFAULTS = { dx: 0, dy: 0, rotation: 0, scale: 1, opacity: 1 };

  class FigureRenderer {
    constructor() {
      this.doc = null; this.base = ''; this.images = new Map(); this.tinted = new Map();
      this.variants = {}; this.actions = []; this.expression = null; this.speech = null;
      this.blink = { next: 0, until: 0 }; this.look = { x: 0, y: 0, tx: 0, ty: 0, next: 0 };
      this.clips = new Map(); this.overlay = null; this.forcedStates = {}; this.paused = false;
      this.highlight = null; this.liveMouth = null; this.lastWorld = new Map(); this.lastVis = new Map(); this.lastSrc = new Map();
    }

    // Lädt eine Figur; base = URL-Präfix für relative Bildpfade.
    async load(doc, base, keepVariants) {
      const urls = new Set();
      for (const p of doc.parts || []) {
        if (p.src) urls.add(p.src);
        for (const s of Object.values(p.states || {})) if (s) urls.add(s);
      }
      await Promise.all([...urls].map(u => this.image(base, u)));
      this.doc = doc; this.base = base;
      if (!keepVariants) {
        this.variants = {};
        for (const [g, v] of Object.entries(doc.variants || {})) if (v.default) this.variants[g] = v.default;
      }
      this.actions = []; this.expression = null;
      this.tinted.clear();
    }

    image(base, src) {
      const key = base + src;
      if (this.images.has(key)) return this.images.get(key).ready;
      const img = new Image();
      const entry = { img, ok: false };
      entry.ready = new Promise(res => {
        img.onload = () => { entry.ok = true; res(); };
        img.onerror = () => { entry.ok = false; res(); };
      });
      img.src = base + src.split('/').map(encodeURIComponent).join('/');
      this.images.set(key, entry);
      return entry.ready;
    }

    part(id) { return this.doc && this.doc.parts.find(p => p.id === id); }
    roleParts(role) { return this.doc ? this.doc.parts.filter(p => p.role === role) : []; }

    setVariant(group, option) {
      if (!this.doc || !this.doc.variants || !this.doc.variants[group]) return false;
      if (!this.doc.variants[group].options[option]) return false;
      this.variants[group] = option; this.tinted.clear(); return true;
    }

    // Aktion (Schlüsselbilder) oder Ausdruck abspielen.
    play(name, now) {
      if (!this.doc) return false;
      const a = (this.doc.actions || {})[name] || this.aliasAction(name);
      if (a) {
        const def = a;
        this.actions = this.actions.filter(x => x.def !== def);
        this.actions.push({ name, def, start: now });
        if (def.clip && def.clip.src && this.overlay) this.startClip(name, def, now);
        return true;
      }
      if ((this.doc.expressions || {})[name]) { this.setExpression(name, now, 4); return true; }
      return false;
    }

    // Welcher Hut gilt für einen Lauf dieser Aktion? Zufällig aus ihrer Auswahl; ohne Auswahl ihr eigener ('eigen') oder keiner (null).
    pickHat(def) {
      const hats = this.doc && this.doc.variants && this.doc.variants.hut, own = !!(def.tracks && def.tracks.ereignis_hut);
      const list = (def.hats || []).filter(h => (h === 'eigen' && own) || (hats && hats.options[h]));
      if (list.length) return list[Math.floor(Math.random() * list.length)];
      return own ? 'eigen' : null;
    }

    aliasAction(name) {
      for (const [n, a] of Object.entries(this.doc.actions || {})) if ((a.aliases || []).includes(name)) return a;
      return null;
    }

    setExpression(name, now, seconds) {
      if (!this.doc || !(this.doc.expressions || {})[name]) return;
      this.expression = { name, until: now + seconds };
    }

    // cues: [{start,end,value}] in Sekunden, beginnend bei now.
    speak(cues, duration, now) { this.speech = { cues: cues || [], duration: duration || 0, start: now }; }
    stopSpeaking() { this.speech = null; }
    get speaking() { return !!this.speech; }

    startClip(name, def, now) {
      const old = this.clips.get(name); if (old) old.el.remove();
      const v = document.createElement('video');
      v.src = this.base + def.clip.src; v.playsInline = true; v.autoplay = true;
      v.style.position = 'absolute'; v.style.pointerEvents = 'none';
      v.onended = () => { v.remove(); this.clips.delete(name); };
      v.play().catch(() => { v.muted = true; v.play().catch(() => { }); });
      this.overlay.appendChild(v);
      this.clips.set(name, { el: v, def, start: now });
    }

    mouthState(t) {
      if (this.liveMouth) return this.liveMouth;      // direkt gesetzter Mund (zum Beispiel aus der Lautstärke), geht vor der Lippensynchronisation
      if (!this.speech) return 'X';
      const e = t - this.speech.start;
      if (e > this.speech.duration + 0.3) { this.speech = null; return 'X'; }
      for (const c of this.speech.cues) if (e >= c.start && e < c.end) return c.value;
      return 'X';
    }

    resolveState(p, wanted) {
      const st = p.states || {};
      if (wanted && st[wanted]) return wanted;
      if (p.role === 'mund' && wanted) for (const f of (MOUTH_FALLBACK[wanted] || [])) if (st[f]) return f;
      return null;
    }

    // Schlüsselbild-Werte einer Aktion für ein Teil zur Zeit e.
    sample(frames, e, duration) {
      const out = {}; let state = null;
      for (const prop of PROPS) {
        const pts = frames.filter(k => k[prop] !== undefined && k[prop] !== null).map(k => ({ t: k.t, v: k[prop] }));
        if (!pts.length) continue;
        if (pts[0].t > 0) pts.unshift({ t: 0, v: DEFAULTS[prop] });
        if (pts[pts.length - 1].t < duration) pts.push({ t: duration, v: DEFAULTS[prop] });
        let v = pts[pts.length - 1].v;
        for (let i = 0; i < pts.length - 1; i++) {
          const a = pts[i], b = pts[i + 1];
          if (e >= a.t && e <= b.t) { const k = b.t > a.t ? ease((e - a.t) / (b.t - a.t)) : 1; v = a.v + (b.v - a.v) * k; break; }
        }
        out[prop] = v;
      }
      for (const k of frames) if (k.state && k.t <= e) state = k.state;
      if (state) out.state = state;
      return out;
    }

    // Berechnet pro Teil Zustand und Versatz.
    compute(now) {
      const doc = this.doc; const res = new Map();
      for (const p of doc.parts) res.set(p.id, { dx: 0, dy: 0, rotation: 0, scale: 1, sx: 1, sy: 1, opacity: 1, state: null, visible: p.visible !== false, tint: p.tint || null });
      // Hut einer laufenden Aktion: Hat die Aktion eine Auswahl, wird beim Start einer davon gewürfelt. Ein eigener Hut der Aktion
      // (Party, Weihnachtsmann, Krone) lässt den sonst getragenen zurücktreten.
      this.actions = this.actions.filter(a => now - a.start <= a.def.duration);
      let hat = null;
      for (const a of this.actions) { if (a.hat === undefined) a.hat = this.pickHat(a.def); if (a.hat !== null) hat = a.hat; }
      const variants = { ...this.variants };
      if (hat !== null && doc.variants && doc.variants.hut) variants.hut = hat === 'eigen' ? 'ohne' : hat;
      // Varianten
      for (const [g, opt] of Object.entries(variants)) {
        const o = doc.variants && doc.variants[g] && doc.variants[g].options[opt];
        if (!o) continue;
        for (const [pid, ov] of Object.entries(o.parts || {})) {
          const r = res.get(pid); if (!r) continue;
          if (ov.visible !== undefined && ov.visible !== null) r.visible = ov.visible;
          if (ov.tint) r.tint = ov.tint;
          if (ov.state) r.state = ov.state;
        }
      }
      // Ausdruck (direkt oder über eine laufende Aktion)
      let expr = this.expression && this.expression.until > now ? this.expression.name : null;
      for (const a of this.actions) if (a.def.expression) expr = a.def.expression;
      if (expr && doc.expressions[expr]) {
        const ex = doc.expressions[expr];
        for (const [pid, st] of Object.entries(ex.states || {})) { const r = res.get(pid); if (r) r.state = st; }
        for (const [pid, o] of Object.entries(ex.offsets || {})) {
          const r = res.get(pid); if (!r) continue;
          r.dx += o.dx || 0; r.dy += o.dy || 0; r.rotation += o.rotation || 0; r.scale *= (o.scale || 1);
        }
      }
      // Automatik
      const idle = doc.idle || {}; const k = idle.intensity === undefined ? 1 : idle.intensity;
      const talking = !!this.speech || !!this.liveMouth;
      if (!this.paused) {
        if (idle.breathing !== false) for (const p of this.roleParts('koerper')) { const r = res.get(p.id); r.sy *= 1 + 0.012 * k * Math.sin(now * 2 * Math.PI / 4); r.sx *= 1 - 0.004 * k * Math.sin(now * 2 * Math.PI / 4); }
        for (const p of this.roleParts('kopf')) {
          const r = res.get(p.id);
          if (idle.headSway !== false) { r.rotation += 2.2 * k * Math.sin(now * 0.7) + 0.8 * k * Math.sin(now * 1.9); r.dx += 3 * k * Math.sin(now * 0.45); }
          if (talking && idle.talkBob !== false) { r.dy -= 5 * k * Math.abs(Math.sin(now * 7.5)); r.rotation += 1.5 * k * Math.sin(now * 4.3); }
        }
        if (idle.lookAround !== false) {
          if (now > this.look.next) { this.look.tx = (Math.random() * 2 - 1) * 7; this.look.ty = (Math.random() * 2 - 1) * 4; if (Math.random() < 0.45) { this.look.tx = 0; this.look.ty = 0; } this.look.next = now + 1.2 + Math.random() * 3; }
          this.look.x += (this.look.tx - this.look.x) * 0.15; this.look.y += (this.look.ty - this.look.y) * 0.15;
          for (const p of this.roleParts('pupillen')) { const r = res.get(p.id); r.dx += this.look.x * k; r.dy += this.look.y * k; }
        }
      }
      // Aktionen
      for (const a of this.actions) {
        const e = now - a.start;
        for (const [pid, frames] of Object.entries(a.def.tracks || {})) {
          const r = res.get(pid); if (!r || !frames.length) continue;
          const s = this.sample(frames, e, a.def.duration);
          if (s.dx !== undefined) r.dx += s.dx; if (s.dy !== undefined) r.dy += s.dy;
          if (s.rotation !== undefined) r.rotation += s.rotation; if (s.scale !== undefined) r.scale *= s.scale;
          if (s.opacity !== undefined) r.opacity *= s.opacity; if (s.state) r.state = s.state;
        }
      }
      // Was die Aktion für sich ausblendet oder auf eine andere Ebene legt
      for (const a of this.actions) {
        for (const pid of a.def.hidden || []) { const r = res.get(pid); if (r) r.cut = true; }
        for (const [pid, z] of Object.entries(a.def.layers || {})) { const r = res.get(pid); if (r) r.z = z; }
      }
      // Ein gewählter Hut ersetzt den der Aktion
      if (hat !== null && hat !== 'eigen') { const r = res.get('ereignis_hut'); if (r) r.visible = false; }
      // Blinzeln
      if (idle.blink !== false && !this.paused) {
        if (now > this.blink.next) { this.blink.until = now + 0.12; this.blink.next = now + 2.2 + Math.random() * 4; if (Math.random() < 0.15) this.blink.next = now + 0.35; }
      }
      const closed = now < this.blink.until;
      for (const p of this.roleParts('augen')) { const r = res.get(p.id); if (closed && !r.state) r.state = 'zu'; }
      // Mund
      const m = this.mouthState(now);
      for (const p of this.roleParts('mund')) { const r = res.get(p.id); if (talking || !r.state) r.state = talking ? m : (r.state || 'X'); }
      // Erzwungene Zustände (Editor-Vorschau)
      for (const [pid, st] of Object.entries(this.forcedStates)) { const r = res.get(pid); if (r && st) r.state = st; }
      // Pupillen nur bei offenen Augen zeigen
      for (const p of this.roleParts('pupillen')) {
        const parent = p.parent && this.part(p.parent);
        const ps = parent && parent.role === 'augen' ? res.get(parent.id).state : null;
        if (ps && ps !== 'offen') res.get(p.id).visible = false;
      }
      return res;
    }

    tintedImage(entry, tint) {
      const key = entry.img.src + '|' + tint;
      let c = this.tinted.get(key);
      if (c) return c;
      const w = entry.img.naturalWidth || entry.img.width, h = entry.img.naturalHeight || entry.img.height;
      c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h);
      const g = c.getContext('2d');
      g.drawImage(entry.img, 0, 0, w, h);
      g.globalCompositeOperation = 'multiply'; g.fillStyle = tint; g.fillRect(0, 0, w, h);
      g.globalCompositeOperation = 'destination-in'; g.drawImage(entry.img, 0, 0, w, h);
      this.tinted.set(key, c);
      return c;
    }

    srcFor(p, r) {
      const st = this.resolveState(p, r.state);
      if (st) return p.states[st];
      if (p.role === 'augen' && r.state === 'zu') return p.src; // keine geschlossenen Augen vorhanden
      return p.src;
    }

    // Zeichnet die Figur; Box-Unterkante-Mitte liegt bei (x,y) im Canvas, Maßstab scale.
    draw(ctx, x, y, scale, now) {
      if (!this.doc) return;
      const doc = this.doc;
      const res = this.compute(now);
      const base = new DOMMatrix().translate(x - doc.width / 2 * scale, y - doc.height * scale).scale(scale);
      this.figureMatrix = base;
      const world = new Map(); const alpha = new Map(); const vis = new Map();
      const byId = new Map(doc.parts.map(p => [p.id, p]));
      const calc = p => {
        if (world.has(p.id)) return;
        let pw = new DOMMatrix(), pa = 1, pv = true;
        if (p.parent && byId.has(p.parent)) { const par = byId.get(p.parent); calc(par); pw = world.get(par.id); pa = alpha.get(par.id); pv = vis.get(par.id); }
        const r = res.get(p.id);
        const s = (p.scale || 1) * r.scale;
        const m = pw.translate((p.x || 0) + r.dx, (p.y || 0) + r.dy).rotate((p.rotation || 0) + r.rotation).scale(s * r.sx * (p.flipX ? -1 : 1), s * r.sy);
        world.set(p.id, m); alpha.set(p.id, pa * (p.opacity === undefined ? 1 : p.opacity) * r.opacity); vis.set(p.id, pv && r.visible);
      };
      doc.parts.forEach(calc);
      const z = this.lastZ = new Map(doc.parts.map(p => [p.id, res.get(p.id).z ?? p.z ?? 0]));
      for (const p of doc.parts) if (res.get(p.id).cut) vis.set(p.id, false);      // nur dieses Teil, nicht was daran hängt
      this.lastWorld = world; this.lastVis = vis; this.lastSrc = new Map();
      const order = doc.parts.map((p, i) => ({ p, i })).sort((a, b) => z.get(a.p.id) - z.get(b.p.id) || a.i - b.i);
      ctx.save();
      const hidden = [...this.clips.values()].some(c => c.def.clip.hideFigure);
      for (const { p } of order) {
        if (!vis.get(p.id) || hidden) continue;
        const r = res.get(p.id);
        const src = this.srcFor(p, r); if (!src) continue;
        this.lastSrc.set(p.id, src);
        const entry = this.images.get(this.base + src); if (!entry || !entry.ok) continue;
        const w = entry.img.naturalWidth || entry.img.width, h = entry.img.naturalHeight || entry.img.height;
        const m = base.multiply(world.get(p.id));
        ctx.setTransform(m);
        ctx.globalAlpha = Math.max(0, Math.min(1, alpha.get(p.id)));
        const img = r.tint ? this.tintedImage(entry, r.tint) : entry.img;
        ctx.drawImage(img, -(p.pivotX ?? 0.5) * w, -(p.pivotY ?? 0.5) * h, w, h);
        if (this.highlight === p.id) {
          ctx.globalAlpha = 1; ctx.lineWidth = 2 / Math.max(0.01, Math.hypot(m.a, m.b)); ctx.strokeStyle = '#ff7a1a'; ctx.setLineDash([6 / scale, 4 / scale]);
          ctx.strokeRect(-(p.pivotX ?? 0.5) * w, -(p.pivotY ?? 0.5) * h, w, h); ctx.setLineDash([]);
          ctx.fillStyle = '#ff7a1a'; ctx.beginPath(); ctx.arc(0, 0, 7 / Math.max(0.01, Math.hypot(m.a, m.b)), 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.restore();
      // Clips über der Figurbox positionieren
      for (const c of this.clips.values()) {
        const cl = c.def.clip; const el = c.el;
        el.style.left = (x - doc.width / 2 * scale + cl.x * doc.width * scale) + 'px';
        el.style.top = (y - doc.height * scale + cl.y * doc.height * scale) + 'px';
        el.style.width = (cl.w * doc.width * scale) + 'px'; el.style.height = (cl.h * doc.height * scale) + 'px';
      }
    }

    // Für den Editor: oberstes sichtbares Teil unter einem Punkt (Canvas-Koordinaten).
    // Durchsichtige Bildbereiche zählen nicht als Treffer.
    hitTest(ctx, px, py) {
      if (!this.doc || !this.figureMatrix) return null;
      const z = p => (this.lastZ && this.lastZ.get(p.id)) ?? p.z ?? 0;
      const order = this.doc.parts.map((p, i) => ({ p, i })).sort((a, b) => z(b.p) - z(a.p) || b.i - a.i);
      for (const { p } of order) {
        const wm = this.lastWorld.get(p.id); if (!wm || this.lastVis.get(p.id) === false) continue;
        const src = this.lastSrc.get(p.id); if (!src) continue;
        const entry = this.images.get(this.base + src); if (!entry || !entry.ok) continue;
        const inv = this.figureMatrix.multiply(wm).inverse();
        const pt = inv.transformPoint(new DOMPoint(px, py));
        const w = entry.img.naturalWidth, h = entry.img.naturalHeight;
        const lx = pt.x + (p.pivotX ?? 0.5) * w, ly = pt.y + (p.pivotY ?? 0.5) * h;
        if (lx >= 0 && ly >= 0 && lx <= w && ly <= h && this.alphaAt(entry, lx, ly) > 60) return p.id;   // (zartes Glas vor dem Gesicht zählt nicht)
      }
      return null;
    }

    // Liegt der Punkt im Bildrechteck des Teils (auch über durchsichtigen Stellen)? Der Editor nutzt das,
    // damit ein ausgewähltes Teil mit feinen Linien (Mund) auch dort gezogen werden kann, wo es durchsichtig ist.
    insideImage(id, px, py) {
      if (!this.doc || !this.figureMatrix) return false;
      const p = this.doc.parts.find(q => q.id === id); if (!p) return false;
      const wm = this.lastWorld.get(id); if (!wm || this.lastVis.get(id) === false) return false;
      const src = this.lastSrc.get(id); if (!src) return false;
      const entry = this.images.get(this.base + src); if (!entry || !entry.ok) return false;
      const pt = this.figureMatrix.multiply(wm).inverse().transformPoint(new DOMPoint(px, py));
      const w = entry.img.naturalWidth, h = entry.img.naturalHeight;
      const lx = pt.x + (p.pivotX ?? 0.5) * w, ly = pt.y + (p.pivotY ?? 0.5) * h;
      return lx >= 0 && ly >= 0 && lx <= w && ly <= h;
    }

    alphaAt(entry, x, y) {
      try {
        if (!entry.alpha) {
          const w = entry.img.naturalWidth, h = entry.img.naturalHeight, k = Math.min(1, 512 / Math.max(w, h, 1));
          const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
          const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(entry.img, 0, 0, c.width, c.height);
          entry.alpha = { data: g.getImageData(0, 0, c.width, c.height).data, w: c.width, h: c.height, k };
        }
        const a = entry.alpha, ix = Math.floor(x * a.k), iy = Math.floor(y * a.k);
        if (ix < 0 || iy < 0 || ix >= a.w || iy >= a.h) return 0;
        return a.data[(iy * a.w + ix) * 4 + 3];
      } catch (e) { return 255; }
    }

    // Matrix des Elternteils (Figurenraum) – für Ziehen im Editor.
    parentMatrix(id) {
      const p = this.part(id); if (!p || !p.parent) return this.figureMatrix;
      return this.figureMatrix.multiply(this.lastWorld.get(p.parent));
    }

    imageSize(src) { const e = this.images.get(this.base + src); return e && e.ok ? { w: e.img.naturalWidth, h: e.img.naturalHeight } : null; }

    // ---------- Zeichenfläche: PixiJS (WebGL) mit 2D-Rückfall ----------
    // attach(canvas) wählt PixiJS, wenn WebGL verfügbar ist; sonst zeichnet die Figur wie bisher mit Canvas 2D.
    async attach(canvas) {
      this.canvas = canvas;
      const webgl = (() => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } })();
      if (window.PIXI && webgl) {
        try {
          const app = new PIXI.Application();
          await app.init({ canvas, width: canvas.width || 1, height: canvas.height || 1, backgroundAlpha: 0, antialias: true, autoStart: false, autoDensity: false, resolution: 1, preference: 'webgl' });
          app.ticker.stop();
          this.app = app;
          this.layers = { bg: new PIXI.Container(), guide: new PIXI.Graphics(), figure: new PIXI.Container(), marks: new PIXI.Graphics() };
          this.layers.figure.sortableChildren = true;
          app.stage.addChild(this.layers.bg, this.layers.guide, this.layers.figure, this.layers.marks);
          this.sprites = new Map(); this.textures = new Map(); this.bgSprite = null; this.bgSource = null;
          this.mode = 'pixi';
          return this.mode;
        } catch (e) { console.warn('PixiJS nicht verfügbar, zeichne mit Canvas 2D', e); this.app = null; }
      }
      this.ctx = canvas.getContext('2d');
      this.mode = '2d';
      return this.mode;
    }

    // Größe der Zeichenfläche in Gerätepixeln.
    resize(w, h) {
      w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
      if (this.app) { if (this.app.renderer.width !== w || this.app.renderer.height !== h) this.app.renderer.resize(w, h); }
      else if (this.canvas && (this.canvas.width !== w || this.canvas.height !== h)) { this.canvas.width = w; this.canvas.height = h; }
    }

    // Hintergrundbild (füllend, mittig) oder null.
    setBackground(img) { this.bgImage = img || null; }

    texture(entry) {
      let t = this.textures.get(entry.img.src);
      if (!t) { t = PIXI.Texture.from(entry.img); this.textures.set(entry.img.src, t); }
      return t;
    }

    // Ein Bild: Hintergrund, optionaler Rahmen (guide), Figur mit Box-Unterkante-Mitte bei (x,y).
    frame(x, y, scale, now, opts) {
      opts = opts || {};
      const W = this.canvas.width, H = this.canvas.height;
      if (!this.app) {
        const ctx = this.ctx; if (!ctx) return;
        ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H);
        const bg = this.bgImage;
        if (bg && bg.complete && bg.naturalWidth) { const k = Math.max(W / bg.naturalWidth, H / bg.naturalHeight); ctx.drawImage(bg, (W - bg.naturalWidth * k) / 2, (H - bg.naturalHeight * k) / 2, bg.naturalWidth * k, bg.naturalHeight * k); }
        if (opts.guide && this.doc) { ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.setLineDash([8, 6]); ctx.lineWidth = 1; ctx.strokeRect(x - this.doc.width * scale / 2, y - this.doc.height * scale, this.doc.width * scale, this.doc.height * scale); ctx.restore(); }
        this.draw(ctx, x, y, scale, now);
        return;
      }
      this.drawPixi(x, y, scale, now, opts);
      this.app.renderer.render(this.app.stage);
    }

    drawPixi(x, y, scale, now, opts) {
      const L = this.layers, W = this.app.renderer.width, H = this.app.renderer.height;
      // Hintergrund
      const bg = this.bgImage && this.bgImage.complete && this.bgImage.naturalWidth ? this.bgImage : null;
      if (bg !== this.bgSource) {
        L.bg.removeChildren().forEach(c => c.destroy());
        this.bgSprite = bg ? new PIXI.Sprite(PIXI.Texture.from(bg)) : null;
        if (this.bgSprite) L.bg.addChild(this.bgSprite);
        this.bgSource = bg;
      }
      if (this.bgSprite) { const k = Math.max(W / bg.naturalWidth, H / bg.naturalHeight); this.bgSprite.scale.set(k); this.bgSprite.position.set((W - bg.naturalWidth * k) / 2, (H - bg.naturalHeight * k) / 2); }
      L.guide.clear(); L.marks.clear();
      if (!this.doc) { L.figure.visible = false; return; }
      L.figure.visible = true;
      const doc = this.doc;
      if (opts.guide) L.guide.rect(x - doc.width * scale / 2, y - doc.height * scale, doc.width * scale, doc.height * scale).stroke({ width: 1, color: 0xffffff, alpha: 0.35 });
      // Gleiche Berechnung wie beim 2D-Zeichnen: Weltmatrizen je Teil.
      const res = this.compute(now);
      const base = new DOMMatrix().translate(x - doc.width / 2 * scale, y - doc.height * scale).scale(scale);
      this.figureMatrix = base;
      const world = new Map(), alpha = new Map(), vis = new Map();
      const byId = new Map(doc.parts.map(p => [p.id, p]));
      const calc = p => {
        if (world.has(p.id)) return;
        let pw = new DOMMatrix(), pa = 1, pv = true;
        if (p.parent && byId.has(p.parent)) { const par = byId.get(p.parent); calc(par); pw = world.get(par.id); pa = alpha.get(par.id); pv = vis.get(par.id); }
        const r = res.get(p.id);
        const s = (p.scale || 1) * r.scale;
        const m = pw.translate((p.x || 0) + r.dx, (p.y || 0) + r.dy).rotate((p.rotation || 0) + r.rotation).scale(s * r.sx * (p.flipX ? -1 : 1), s * r.sy);
        world.set(p.id, m); alpha.set(p.id, pa * (p.opacity === undefined ? 1 : p.opacity) * r.opacity); vis.set(p.id, pv && r.visible);
      };
      doc.parts.forEach(calc);
      const z = this.lastZ = new Map(doc.parts.map(p => [p.id, res.get(p.id).z ?? p.z ?? 0]));
      for (const p of doc.parts) if (res.get(p.id).cut) vis.set(p.id, false);      // nur dieses Teil, nicht was daran hängt
      this.lastWorld = world; this.lastVis = vis; this.lastSrc = new Map();
      const hidden = [...this.clips.values()].some(c => c.def.clip.hideFigure);
      const seen = new Set();
      doc.parts.forEach((p, i) => {
        seen.add(p.id);
        let sp = this.sprites.get(p.id);
        const r = res.get(p.id);
        const src = this.srcFor(p, r);
        const entry = src ? this.images.get(this.base + src) : null;
        if (src) this.lastSrc.set(p.id, src);
        if (!vis.get(p.id) || hidden || !entry || !entry.ok) { if (sp) sp.visible = false; return; }
        if (!sp) { sp = new PIXI.Sprite(); this.sprites.set(p.id, sp); L.figure.addChild(sp); }
        const tex = this.texture(entry);
        if (sp.texture !== tex) sp.texture = tex;
        sp.visible = true;
        sp.anchor.set(p.pivotX ?? 0.5, p.pivotY ?? 0.5);
        const m = base.multiply(world.get(p.id));
        sp.setFromMatrix(new PIXI.Matrix(m.a, m.b, m.c, m.d, m.e, m.f));
        sp.alpha = Math.max(0, Math.min(1, alpha.get(p.id)));
        sp.tint = r.tint || 0xffffff;
        sp.zIndex = z.get(p.id) * 10000 + i;
        if (this.highlight === p.id) {
          const w = entry.img.naturalWidth || entry.img.width, h = entry.img.naturalHeight || entry.img.height;
          const k = Math.max(0.01, Math.hypot(m.a, m.b));
          L.marks.setFromMatrix(new PIXI.Matrix(m.a, m.b, m.c, m.d, m.e, m.f));
          L.marks.rect(-(p.pivotX ?? 0.5) * w, -(p.pivotY ?? 0.5) * h, w, h).stroke({ width: 2 / k, color: 0xff7a1a });
          L.marks.circle(0, 0, 7 / k).fill(0xff7a1a);
        }
      });
      if (!this.highlight) L.marks.setFromMatrix(new PIXI.Matrix());
      // Teile, die es nicht mehr gibt, entfernen
      for (const [id, sp] of this.sprites) if (!seen.has(id)) { sp.destroy(); this.sprites.delete(id); }
      for (const c of this.clips.values()) {
        const cl = c.def.clip, el = c.el;
        el.style.left = (x - doc.width / 2 * scale + cl.x * doc.width * scale) + 'px';
        el.style.top = (y - doc.height * scale + cl.y * doc.height * scale) + 'px';
        el.style.width = (cl.w * doc.width * scale) + 'px'; el.style.height = (cl.h * doc.height * scale) + 'px';
      }
    }
  }

  window.MaskotFigure = FigureRenderer;
})();
