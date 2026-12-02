// On-screen effects above the globe: the viewer's profile picture floats over the country
// and coins drip out of it into the country.

const CSS = `
  .fx-layer { position:absolute; inset:0; overflow:hidden; z-index:1; }      /* (its own layer: the Top Countries list (z-index 10) is always in front of the pictures and texts) */
  .fx-avatar { position:absolute; left:0; top:0; width:calc(15.3vw * var(--as, 1)); height:calc(15.3vw * var(--as, 1)); margin:calc(-7.65vw * var(--as, 1)) 0 0 calc(-7.65vw * var(--as, 1)); border-radius:50%;
    border:calc(var(--abw, 0.9vw) * var(--as, 1)) solid var(--ac, #ff8a00); box-shadow:0 0 calc(0.9vw * var(--ag, 1)) var(--ac, #ff8a00), 0 0 calc(2.4vw * var(--ag, 1)) color-mix(in srgb, var(--ac, #ff8a00) 60%, transparent), 0 0.8vw 2vw #0009; background:#223 center/cover no-repeat; will-change:transform; }
  .fx-flame { position:absolute; right:-2.4vw; bottom:-1.2vw; display:flex; align-items:center; gap:0.2vw; padding:0.1vw 1vw 0.1vw 0.6vw; border-radius:3vw; background:#2a0a00ee; border:0.35vw solid #ff9d2e; font:900 4.2vw/1.1 "Segoe UI",sans-serif; color:#ffe14a; box-shadow:0 0 2vw #ff6a00; animation:fx-flame .5s ease-in-out infinite alternate; }
  .fx-flame span { font-size:5.2vw; }
  @keyframes fx-flame { from { transform:scale(1) rotate(-3deg); } to { transform:scale(1.12) rotate(3deg); } }
  .fx-crown { position:absolute; left:50%; top:-7.2vw; font-size:8vw; line-height:1; transform:translateX(-50%) rotate(-8deg); filter:drop-shadow(0 0.4vw 0.6vw #000a);
    animation:fx-crown 1.2s ease-in-out infinite alternate; }
  @keyframes fx-crown { from { transform:translateX(-50%) rotate(-10deg); } to { transform:translateX(-50%) rotate(8deg) scale(1.1); } }
  .fx-pill { position:absolute; left:0; top:0; transform:translate(-50%,-50%); white-space:nowrap; font:700 3.5vw "Segoe UI",sans-serif;
    padding:0.5vw 2.2vw; border-radius:5vw; background:#0b1026e6; color:#fff; border:0.35vw solid #ffffff30; will-change:transform; text-shadow:0 0.2vw 0.4vw #000; }
  .fx-pill.country { font-size:4.4vw; background:#ffcf33; color:#231a00; border-color:#fff3; text-shadow:none; }
  .fx-pill.country b { font-weight:800; margin-left:1.4vw; }
  .fx-pill.country small { font-size:.62em; font-weight:800; margin-left:1vw; padding:0.1em 0.5em; border-radius:0.6em; background:#231a0022; letter-spacing:.06em; }
  .fx-pill.country small:empty { display:none; }
  .fx-coin { position:absolute; left:0; top:0; width:6vw; height:6vw; margin:-3vw 0 0 -3vw; border-radius:50%;
    background:#223 center/cover no-repeat; border:0.55vw solid #ffd84a;
    box-shadow:0 0 1.8vw #ffc400cc, 0 0.3vw 0.8vw #0008; will-change:transform; }
  .fx-splash { position:absolute; left:0; top:0; width:7vw; height:7vw; margin:-3.5vw 0 0 -3.5vw; border-radius:50%;
    border:0.7vw solid #ffe066; animation:fx-splash .5s ease-out forwards; }
  @keyframes fx-splash { from { transform:var(--p) scale(.2); opacity:1; } to { transform:var(--p) scale(1.7); opacity:0; } }
  .fx-name { position:absolute; left:0; top:0; white-space:nowrap; font:900 9vw "Segoe UI",sans-serif; text-transform:uppercase; letter-spacing:.04em;
    color:#fff; -webkit-text-stroke:0.35vw #1a1200; paint-order:stroke fill;
    text-shadow:0 0 2.5vw #ffb300, 0 0 5vw #ff7a00, 0 0.6vw 1.2vw #000; animation:fx-name 2.2s cubic-bezier(.2,1.5,.4,1) forwards; }
  .fx-name.long { font-size:6.4vw; } .fx-name.xlong { font-size:4.6vw; }
  @keyframes fx-name { 0% { transform:var(--p) translate(-50%,-50%) scale(.1) rotate(-8deg); opacity:0; letter-spacing:.6em; }
    14% { transform:var(--p) translate(-50%,-50%) scale(1.18) rotate(2deg); opacity:1; letter-spacing:.04em; }
    22% { transform:var(--p) translate(-50%,-50%) scale(1) rotate(0); }
    78% { transform:var(--p) translate(-50%,-50%) scale(1); opacity:1; }
    100% { transform:var(--p) translate(-50%,-90%) scale(1.25); opacity:0; } }
  .fx-plus { position:absolute; left:0; top:0; font:800 7vw "Segoe UI",sans-serif; color:#fff27a; white-space:nowrap;
    text-shadow:0 0 1.5vw #ff9d00, 0 0.4vw 0.8vw #000, 0 0 0.6vw #000; animation:fx-plus 1.1s ease-out forwards; }
  @keyframes fx-plus { from { transform:var(--p) translate(-50%,-50%) scale(.6); opacity:0; } 15% { opacity:1; transform:var(--p) translate(-50%,-80%) scale(1.15); }
    to { transform:var(--p) translate(-50%,-320%) scale(1); opacity:0; } }
`;

const CSS_PIN = `
  .fx-pins { position:absolute; left:0; top:0; display:flex; align-items:flex-start; justify-content:center; gap:calc(var(--d) * 0.18); pointer-events:none; will-change:transform; }
  .fx-mini { position:relative; width:var(--d); height:var(--d); will-change:transform; }
  .fx-mini .pic { position:absolute; inset:0; z-index:1; border-radius:50%; background:#223 center/cover no-repeat; box-shadow:0 0 0 calc(var(--d) * 0.09) #ffd84a, 0 calc(var(--d) * 0.1) calc(var(--d) * 0.3) #0009; }
  .fx-hold { z-index:0; position:absolute; left:58%; bottom:62%; width:0; height:0; transform-origin:0 100%; animation:fx-swing 1.3s ease-in-out infinite alternate; }
  .fx-hold i { position:absolute; left:calc(var(--d) * -0.04); bottom:0; width:calc(var(--d) * 0.08); height:calc(var(--d) * 1.7); background:#f2f2f2; border-radius:99px; box-shadow:0 0 0 1px #0006; }
  .fx-hold img { position:absolute; left:calc(var(--d) * 0.04); bottom:calc(var(--d) * 0.95); width:calc(var(--d) * 1.05); height:calc(var(--d) * 0.78); object-fit:cover; border-radius:calc(var(--d) * 0.05); box-shadow:0 0 0 calc(var(--d) * 0.04) #fff9, 0 calc(var(--d) * 0.05) calc(var(--d) * 0.12) #0008; transform-origin:0 50%; animation:fx-flutter .45s ease-in-out infinite alternate; }
  .fx-mini .pc { position:absolute; z-index:2; left:50%; top:-70%; font-size:calc(var(--d) * 0.95); line-height:1; transform:translateX(-50%) rotate(-3deg); filter:drop-shadow(0 calc(var(--d) * 0.05) calc(var(--d) * 0.08) #000a); display:none; }
  .fx-pins.lead .pc { display:block; }
  @keyframes fx-swing { from { transform:rotate(-30deg); } to { transform:rotate(30deg); } }
  @keyframes fx-flutter { from { transform:skewY(-5deg) scaleX(1); } to { transform:skewY(6deg) scaleX(0.94); } }
`;
const COINS = 7, COIN_START = 0.45, COIN_GAP = 0.11, COIN_FALL = 0.6, LIFE = 3.6;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const outBack = t => { const c = 1.70158; t -= 1; return 1 + (c + 1) * t * t * t + c * t * t; };

const placeholders = new Map();
export function placeholderAvatar(name) {
  const key = String(name || '?');
  if (placeholders.has(key)) return placeholders.get(key);
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  let h = 0; for (const ch of key) h = (h * 31 + ch.codePointAt(0)) % 360;
  g.fillStyle = `hsl(${h} 65% 45%)`; g.fillRect(0, 0, 128, 128);
  g.fillStyle = `hsl(${(h + 40) % 360} 70% 62%)`; g.beginPath(); g.arc(64, 150, 70, 0, 7); g.fill();
  g.fillStyle = '#fff'; g.font = '700 70px "Segoe UI"'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(key.trim().charAt(0).toUpperCase() || '?', 64, 62);
  const url = c.toDataURL();
  placeholders.set(key, url);
  return url;
}

export function createFx(hud, globe) {
  const style = document.createElement('style'); style.textContent = CSS + CSS_PIN; document.head.appendChild(style);
  const layer = document.createElement('div'); layer.className = 'fx-layer'; hud.appendChild(layer);
  const drops = []; let scale = 1;
  const el = (cls, parent = layer) => { const e = document.createElement('div'); e.className = cls; parent.appendChild(e); return e; };
  const put = (e, x, y, extra = '') => { e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) ${extra}`; };

  function remove(d) {
    d.dead = true;
    for (const e of [d.avatar, d.userPill, d.countryPill, ...d.coins.map(c => c.el)]) e.remove();
  }

  /**
   * @param o {countryId, countryName, user, avatar (url or null), gainText, totalText(), onCoin(i), onFirst()}
   */
  function drop(o) {
    for (const d of drops) if (!d.dead && d.o.countryId === o.countryId) remove(d);   // one picture per country at a time
    const d = { o, t0: performance.now(), coins: [], first: false, dead: false };
    d.countryPill = el('fx-pill country');
    d.countryPill.innerHTML = '<span></span><small></small><b></b>';
    d.countryPill.firstChild.textContent = o.countryName;
    d.countryPill.children[1].textContent = o.code || '';      // short code: a hint that it can be typed instead of the name
    // long names get smaller letters, so the label never leaves the picture
    const len = String(o.countryName).length + (o.code ? 4 : 0);
    if (len > 17) d.countryPill.style.fontSize = (len > 30 ? 2.5 : len > 24 ? 3.0 : 3.6) + 'vw';
    d.countryPill.lastChild.textContent = o.totalText(false);
    d.avatar = el('fx-avatar');
    const pic = `url("${o.avatar || placeholderAvatar(o.user)}")`;
    d.avatar.style.backgroundImage = pic;
    if (o.captain) { const cr = document.createElement('span'); cr.className = 'fx-crown'; cr.textContent = '\u{1F451}'; d.avatar.appendChild(cr); }   // best player of this country
    if (o.streak) { const fl = document.createElement('div'); fl.className = 'fx-flame'; fl.innerHTML = '<span>\u{1F525}</span>' + o.streak; d.avatar.appendChild(fl); }      // taking part for many rounds in a row
    d.userPill = el('fx-pill'); d.userPill.textContent = String(o.user).slice(0, Math.max(1, +o.nameLen || 8));
    for (let i = 0; i < COINS; i++) {
      const c = { el: el('fx-coin'), start: COIN_START + i * COIN_GAP, dx: (Math.random() - 0.5) * 0.10, dy: (Math.random() - 0.5) * 0.035, sx: (Math.random() - 0.5) * 0.05, landed: false };
      c.el.style.opacity = '0';
      c.el.style.backgroundImage = pic;   // every coin is a small copy of the profile picture
      d.coins.push(c);
    }
    drops.push(d);
    return d;
  }

  // the size of the HUD is remembered and only read again when it changes: reading clientWidth in every frame made the
  // browser lay out the page again in the middle of a frame (after the styles had just been changed)
  let HW = 0, HH = 0;
  const hudSize = () => { if (!HW || !HH) { HW = hud.clientWidth; HH = hud.clientHeight; } return [HW, HH]; };
  try { new ResizeObserver(() => { HW = hud.clientWidth; HH = hud.clientHeight; }).observe(hud); } catch (e) { /* then it is read when needed */ }
  function update(now) {
    updatePins(now);
    const [W, H] = hudSize();
    for (let k = drops.length - 1; k >= 0; k--) {
      const d = drops[k];
      if (d.dead) { drops.splice(k, 1); continue; }
      const t = (now - d.t0) / 1000;
      if (t > LIFE) { remove(d); drops.splice(k, 1); continue; }
      const p = globe.screenPos(d.o.countryId);
      if (!p) continue;
      const x = p.x * W, y = p.y * H;
      // the picture floats above the country, inside the area TikTok leaves free
      const ax = clamp(x, 0.13 * W, 0.87 * W), ay = clamp(Math.min(p.topY * H - 0.075 * H, y - 0.16 * H), 0.35 * H, 0.62 * H);
      const pop = t < 0.25 ? outBack(t / 0.25) : 1, fade = t > LIFE - 0.3 ? (LIFE - t) / 0.3 : 1;
      const bob = Math.sin(t * 5) * 0.004 * H;
      const vis = p.visible ? fade : 0;
      d.avatar.style.opacity = d.userPill.style.opacity = d.countryPill.style.opacity = vis;
      put(d.avatar, ax, ay + bob, `scale(${pop.toFixed(3)})`);
      d.userPill.style.transform = `translate(${ax.toFixed(1)}px,${(ay + bob + 0.115 * W * scale).toFixed(1)}px) translate(-50%,-50%)`;
      d.countryPill.style.transform = `translate(${ax.toFixed(1)}px,${(ay + bob - 0.128 * W * scale).toFixed(1)}px) translate(-50%,-50%) scale(${pop.toFixed(3)})`;
      for (let i = 0; i < d.coins.length; i++) {
        const c = d.coins[i];
        if (c.landed) continue;
        const u = (t - c.start) / COIN_FALL;
        if (u < 0) continue;
        const tx = x + c.dx * W, ty = y + c.dy * H;
        if (u >= 1) {
          c.landed = true; c.el.style.opacity = '0';
          if (p.visible) {
            const s = el('fx-splash'); s.style.setProperty('--p', `translate(${tx.toFixed(1)}px,${ty.toFixed(1)}px)`);
            setTimeout(() => s.remove(), 520);
          }
          d.o.onCoin && d.o.onCoin(i);
          if (!d.first) {
            d.first = true;
            d.o.onFirst && d.o.onFirst();
            d.countryPill.lastChild.textContent = d.o.totalText(true);
            if (p.visible) {
              const plus = el('fx-plus'); plus.textContent = d.o.gainText;
              plus.style.setProperty('--p', `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`);
              setTimeout(() => plus.remove(), 1150);
            }
          }
          continue;
        }
        const sx = ax + c.sx * W, sy = ay + 0.07 * W * scale;
        c.el.style.opacity = vis;
        put(c.el, sx + (tx - sx) * u, sy + (ty - sy) * u * u, `scale(${(1.1 - 0.35 * u).toFixed(2)}) rotate(${(u * 200 * (i % 2 ? 1 : -1)).toFixed(0)}deg)`);   // u*u: falls faster and faster, like a drip
      }
    }
  }
  // ---- little profile pictures below the name of a country; they stay until the round is over, the last giver holds the flag ----
  const pins = new Map(), out = { leader: null };
  function pin(o) {
    let p = pins.get(o.countryId);
    if (!p) { p = { el: el('fx-pins'), users: new Map(), iso2: o.iso2 || '' }; pins.set(o.countryId, p); }
    let u = p.users.get(o.uid);
    if (!u) {
      u = { e: document.createElement('div'), ph: Math.random() * 6.3, hold: null }; u.e.className = 'fx-mini'; u.pic = document.createElement('div'); u.pic.className = 'pic'; u.e.appendChild(u.pic); p.el.appendChild(u.e); p.users.set(o.uid, u);
      if (p.users.size > 6) { const k = p.users.keys().next().value, old = p.users.get(k); old.e.remove(); p.users.delete(k); }
    }
    u.pic.style.backgroundImage = `url("${o.avatar || placeholderAvatar(o.name)}")`;
    for (const [k, q] of p.users) {      // the one who gave points last holds the flag of the country and stands first
      const has = k === o.uid;
      if (has && !q.hold && p.iso2) { const h = document.createElement('div'); h.className = 'fx-hold'; const pl = document.createElement('i'), fl = document.createElement('img'); fl.src = 'node_modules/flag-icons/flags/4x3/' + p.iso2.toLowerCase() + '.svg'; h.append(pl, fl); q.e.appendChild(h); q.hold = h; }
      else if (!has && q.hold) { q.hold.remove(); q.hold = null; }
      if (has && !q.crown) { const cr = document.createElement('b'); cr.className = 'pc'; cr.textContent = '\u{1F451}'; q.e.appendChild(cr); q.crown = cr; }
      else if (!has && q.crown) { q.crown.remove(); q.crown = null; }
    }
    p.el.prepend(p.users.get(o.uid).e);
  }
  /** the little player pictures under the country names. Only what really changed is written (each written style makes the
   *  browser recalculate that element); the size --d changes only in steps of half a pixel. */
  function updatePins(now) {
    const [W, H] = hudSize();
    for (const [id, p] of pins) {
      const b = globe.labelBox(id);
      if (!b || !b.visible) { if (p._op !== 0) { p._op = 0; p.el.style.opacity = 0; } continue; }
      const d = Math.max(5, Math.round(b.h * H * 0.56 * 2) / 2), t = now / 1000;      // smaller than the flag in the name label
      if (p._op !== 1) { p._op = 1; p.el.style.opacity = 1; }
      if (p._d !== d) { p._d = d; p.el.style.setProperty('--d', d + 'px'); }
      const lead = out.leader === id; if (p._lead !== lead) { p._lead = lead; p.el.classList.toggle('lead', lead); }
      const tr = `translate(${(b.x * W).toFixed(1)}px,${((b.y + b.h * 0.5) * H + d * 1.25).toFixed(1)}px) translate(-50%,0)`;
      if (p._tr !== tr) { p._tr = tr; p.el.style.transform = tr; }
      for (const u of p.users.values()) u.e.style.transform = `translateY(${(Math.sin(t * 3.2 + u.ph) * d * 0.22).toFixed(2)}px)`;
    }
  }
  /** big country name that pops up over the country when the camera arrives */
  function namePop(countryId, name) {
    const p = globe.screenPos(countryId);
    if (!p || !p.visible) return;
    const [W, H] = hudSize();
    const e = el('fx-name' + (name.length > 16 ? ' xlong' : name.length > 9 ? ' long' : ''));
    e.textContent = name;
    e.style.setProperty('--p', `translate(${(W / 2).toFixed(1)}px,${clamp(p.y * H + 0.10 * H, 0.42 * H, 0.70 * H).toFixed(1)}px)`);
    setTimeout(() => e.remove(), 2250);
  }
  Object.assign(out, { drop, pin, namePop, update, setScale(s) { layer.style.setProperty('--as', String(s)); scale = s; }, clear() { for (const p of pins.values()) p.el.remove(); pins.clear(); for (const d of drops) remove(d); layer.querySelectorAll('.fx-name').forEach(e => e.remove()); } });
  return out;
}
