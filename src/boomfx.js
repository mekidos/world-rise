// Extra effects for the moment the globe bursts (src/globe.js explode / rebuild). Each one can be switched off in tab 1
// (opts.x: boomDust, boomWave, boomCracks, boomFire, boomFlags, boomNebula, boomHole; all on by default).
//  dust:   star dust that flies out, drifts and twinkles while the globe is gone
//  wave:   a big ring of light that races to the edge of the picture (two rings)
//  cracks: the cracks before the burst glow hotter, red light comes out of the globe; the pieces start glowing hot and cool down
//  fire:   burning pieces with a tail of fire, some of them fly straight at the viewer
//  flags:  the flags of the leading countries whirl through space
//  nebula: a coloured cloud stays where the globe was and slowly fades
//  hole:   when the globe comes back, a black hole with a whirl of light pulls the pieces in
// Everything is made of sprites and points (cheap), on layer 1 like the pieces of the globe.
import * as THREE from 'three';

export function createBoomFx({ scene, camera, starTex, glowSprite, radial, flagFor }) {
  const on = { dust: true, wave: true, cracks: true, fire: true, flags: true, nebula: true, hole: true };
  let topIds = () => [];
  const L1 = o => { o.layers.enable(1); o.frustumCulled = false; scene.add(o); return o; };
  const origin = new THREE.Vector3(), camW = new THREE.Vector3(), v = new THREE.Vector3();
  let t = -1, heat = 0;

  // ---- 1. star dust ----
  const ND = 700, dPos = new Float32Array(ND * 3), dCol = new Float32Array(ND * 3), dBase = new Float32Array(ND * 3), dVel = new Float32Array(ND * 3), dPh = new Float32Array(ND), dHome = new Float32Array(ND * 3);
  const dGeo = new THREE.BufferGeometry(); dGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3)); dGeo.setAttribute('color', new THREE.BufferAttribute(dCol, 3));
  const dust = L1(new THREE.Points(dGeo, new THREE.PointsMaterial({ size: 0.075, map: starTex, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })));
  dust.visible = false; dust.renderOrder = 42;
  const DCOL = [[1, 0.86, 0.4], [1, 1, 1], [0.6, 0.85, 1], [1, 0.6, 0.9], [0.75, 0.6, 1]];

  // ---- 3. shock wave rings ----
  const ringSprite = (inner, edge) => glowSprite(g2 => radial(g2, 256, 256, 256, [[0, 'rgba(0,0,0,0)'], [0.82, 'rgba(0,0,0,0)'], [0.92, inner], [0.955, edge], [1, 'rgba(0,0,0,0)']]), 512, 512);
  const rings = [ringSprite('rgba(140,220,255,0.7)', 'rgba(255,255,255,1)'), ringSprite('rgba(255,140,40,0.6)', 'rgba(255,230,160,1)')];
  for (const r of rings) { L1(r); r.renderOrder = 43; }

  // ---- 4. red light from the cracks ----
  const halo = glowSprite(g2 => radial(g2, 128, 128, 128, [[0, 'rgba(255,60,20,0)'], [0.36, 'rgba(255,60,20,0)'], [0.42, 'rgba(255,70,20,0.9)'], [0.62, 'rgba(255,30,0,0.35)'], [1, 'rgba(255,0,0,0)']]), 256, 256);
  scene.add(halo); halo.renderOrder = 4;

  // ---- 7. burning pieces ----
  const NF = 34, TR = 10, fHead = new Float32Array(NF * 3), fHeadC = new Float32Array(NF * 3), fTail = new Float32Array(NF * TR * 3), fTailC = new Float32Array(NF * TR * 3);
  const fire = Array.from({ length: NF }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), life: 0, hist: [], at: 0 }));
  const fireTex = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; radial(cv.getContext('2d'), 32, 32, 32, [[0, '#ffffff'], [0.35, 'rgba(255,255,255,0.8)'], [1, 'rgba(255,255,255,0)']]); const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.NoColorSpace; return tx; })();
  const pts = (pos, col, size) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const p = L1(new THREE.Points(g, new THREE.PointsMaterial({ size, map: fireTex, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }))); p.visible = false; p.renderOrder = 44; return p; };
  const heads = pts(fHead, fHeadC, 0.3), tails = pts(fTail, fTailC, 0.17);

  // ---- 8. flags ----
  const NFL = 8, flags = Array.from({ length: NFL }, () => {
    const s = L1(new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false })));
    s.visible = false; s.renderOrder = 45; return { s, p: new THREE.Vector3(), v: new THREE.Vector3(), spin: 0, flip: 0, home: new THREE.Vector3() };
  });

  // ---- 9. nebula ----
  const cloud = (cols, seed) => glowSprite(g2 => {
    let r = seed; const rnd = () => (r = (r * 9301 + 49297) % 233280) / 233280;
    for (let i = 0; i < 26; i++) { const a = rnd() * Math.PI * 2, d = rnd() * 70, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, rr = 30 + rnd() * 60, c = cols[i % cols.length];
      radial(g2, x, y, rr, [[0, 'rgba(' + c + ',0.1)'], [1, 'rgba(' + c + ',0)']]); }
  }, 256, 256);
  const nebula = [cloud(['150,60,255', '90,40,200'], 11), cloud(['40,120,255', '30,200,255'], 23), cloud(['255,120,30', '255,60,90'], 37), cloud(['255,60,200', '160,60,255'], 51), cloud(['60,220,200', '40,120,255'], 71)];
  for (const n of nebula) { L1(n); n.renderOrder = 6; }

  // ---- 10. black hole ----
  const disk = glowSprite(g2 => radial(g2, 128, 128, 128, [[0, 'rgba(0,0,0,1)'], [0.55, 'rgba(0,0,0,1)'], [0.7, 'rgba(10,0,20,0.85)'], [1, 'rgba(0,0,0,0)']]), 256, 256, false);
  const swirl = glowSprite(g2 => {
    radial(g2, 256, 256, 256, [[0, 'rgba(0,0,0,0)'], [0.3, 'rgba(0,0,0,0)'], [0.36, 'rgba(255,220,160,0.9)'], [0.5, 'rgba(255,120,40,0.35)'], [1, 'rgba(0,0,0,0)']]);
    g2.lineCap = 'round';
    for (let arm = 0; arm < 4; arm++) for (let i = 0; i < 60; i++) {
      const u = i / 60, a = arm * Math.PI / 2 + u * 4.2, r = 80 + u * 170, x = 256 + Math.cos(a) * r, y = 256 + Math.sin(a) * r;
      g2.fillStyle = 'rgba(' + (arm % 2 ? '190,110,255' : '255,160,70') + ',' + (0.55 * (1 - u)).toFixed(2) + ')'; g2.beginPath(); g2.arc(x, y, 10 * (1 - u) + 2, 0, Math.PI * 2); g2.fill();
    }
  }, 512, 512);
  L1(disk); disk.renderOrder = 38; L1(swirl); swirl.renderOrder = 39;

  const hideAll = () => { dust.visible = heads.visible = tails.visible = disk.visible = swirl.visible = false; for (const r of rings) r.visible = false; for (const n of nebula) n.visible = false; for (const f of flags) f.s.visible = false; };

  function burst(org) {
    origin.copy(org); t = 0; heat = on.cracks ? 1 : 0; halo.visible = false;
    camera.getWorldPosition(camW);
    if (on.dust) {
      for (let i = 0; i < ND; i++) {
        v.randomDirection(); const r = 0.95 + Math.random() * 0.1;
        dPos[i * 3] = origin.x + v.x * r; dPos[i * 3 + 1] = origin.y + v.y * r; dPos[i * 3 + 2] = origin.z + v.z * r;
        const sp = 0.3 + Math.pow(Math.random(), 1.6) * 2.6; dVel[i * 3] = v.x * sp; dVel[i * 3 + 1] = v.y * sp; dVel[i * 3 + 2] = v.z * sp;
        const c = DCOL[Math.floor(Math.random() * DCOL.length)]; dBase.set(c, i * 3); dPh[i] = Math.random() * 40;
      }
      dust.visible = true;
    }
    if (on.wave) for (const r of rings) { r.position.copy(origin); r.visible = true; r.scale.setScalar(0.1); }
    if (on.fire) {
      fire.forEach((f, i) => {
        f.p.copy(origin).add(v.randomDirection().multiplyScalar(0.9));
        if (i % 3 === 0) f.v.copy(camW).sub(origin).normalize().multiplyScalar(0.85).add(v.randomDirection().multiplyScalar(0.45)).normalize().multiplyScalar(2.2 + Math.random() * 1.4);      // towards the viewer
        else f.v.copy(f.p).sub(origin).normalize().add(v.randomDirection().multiplyScalar(0.3)).normalize().multiplyScalar(1.3 + Math.random() * 1.8);
        f.life = 2.6 + Math.random() * 1.6; f.at = 0; f.hist = Array.from({ length: TR }, () => f.p.clone());
      });
      heads.visible = tails.visible = true;
    }
    if (on.flags) {
      const ids = (topIds() || []).slice(0, NFL);
      flags.forEach((f, i) => {
        f.s.visible = false; const id = ids[i]; if (id == null) return;
        const tex = flagFor(id); if (!tex) return;
        Promise.resolve(tex).then(tx => { if (!tx || t < 0) return; f.s.material.map = tx; f.s.material.needsUpdate = true; f.s.visible = true; });
        f.p.copy(origin).add(v.randomDirection().multiplyScalar(0.7)); f.home.copy(f.p);
        f.v.copy(f.p).sub(origin).normalize().multiplyScalar(0.9 + Math.random() * 0.9); f.spin = (Math.random() - 0.5) * 5; f.flip = Math.random() * 6; f.s.material.rotation = Math.random() * 6; f.s.material.opacity = 0;
        f.s.position.copy(f.p); f.s.scale.set(0.001, 0.001, 1);
      });
    }
    if (on.nebula) nebula.forEach((n, i) => { n.position.copy(origin).add(v.set(Math.sin(i * 2.4), Math.cos(i * 1.7), Math.sin(i * 3.1)).multiplyScalar(0.35)); n.visible = true; n.material.opacity = 0; n.scale.setScalar(1); n.material.rotation = i; });
  }

  /** dt; re = how far the pieces have come back (0..1) or -1 while they still fly apart */
  function update(dt, re) {
    if (t < 0) return;
    t += dt; heat = Math.max(0, heat - dt / 2.2);
    const T = performance.now() / 1000, gone = re >= 0 ? re : 0, back = gone * gone;      // back: how strongly everything is pulled to the middle
    if (dust.visible) {
      const k = Math.exp(-0.55 * dt), fade = Math.min(1, t * 4) * (0.55 + 0.45 * Math.exp(-t / 3)) * (1 - gone);
      for (let i = 0; i < ND; i++) {
        const j = i * 3;
        if (re >= 0) for (let a = 0; a < 3; a++) dPos[j + a] += (origin.getComponent(a) - dPos[j + a]) * Math.min(1, dt * 3.5 * back);
        else for (let a = 0; a < 3; a++) { dPos[j + a] += dVel[j + a] * dt; dVel[j + a] *= k; }
        const tw = 0.3 + 0.7 * Math.pow(Math.max(0, Math.sin(T * (2 + (dPh[i] % 5)) + dPh[i])), 3);
        dCol[j] = dBase[j] * tw * fade; dCol[j + 1] = dBase[j + 1] * tw * fade; dCol[j + 2] = dBase[j + 2] * tw * fade;
      }
      dGeo.attributes.position.needsUpdate = dGeo.attributes.color.needsUpdate = true;
      if (gone >= 1) dust.visible = false;
    }
    rings.forEach((r, i) => {
      if (!r.visible) return;
      const u = (t - i * 0.18) / 1.25; if (u < 0) { r.material.opacity = 0; return; }
      if (u >= 1) { r.visible = false; return; }
      r.scale.setScalar(0.5 + (1 - Math.pow(1 - u, 3)) * 9); r.material.opacity = (1 - u) * (1 - u);
    });
    if (heads.visible) {
      camera.getWorldPosition(camW); let any = false;
      fire.forEach((f, i) => {
        f.at += dt; const alive = f.at < f.life && f.p.distanceTo(camW) > 1.1;
        if (alive) { f.p.addScaledVector(f.v, dt); f.v.multiplyScalar(Math.exp(-0.15 * dt)); f.hist.unshift(f.hist.pop().copy(f.p)); any = true; }
        const fade = alive ? Math.min(1, f.at * 5) * Math.min(1, (f.life - f.at) / 0.6) : 0, fl = 0.8 + 0.2 * Math.sin(T * 40 + i);
        fHead.set([f.p.x, f.p.y, f.p.z], i * 3); fHeadC.set([fade * fl, fade * 0.85 * fl, fade * 0.5 * fl], i * 3);
        for (let k = 0; k < TR; k++) { const q = f.hist[Math.min(TR - 1, k)], w = fade * (1 - k / TR), j = (i * TR + k) * 3; fTail[j] = q.x; fTail[j + 1] = q.y; fTail[j + 2] = q.z; fTailC[j] = w; fTailC[j + 1] = w * (0.55 - 0.45 * k / TR); fTailC[j + 2] = w * 0.08; }
      });
      heads.geometry.attributes.position.needsUpdate = heads.geometry.attributes.color.needsUpdate = true;
      tails.geometry.attributes.position.needsUpdate = tails.geometry.attributes.color.needsUpdate = true;
      if (!any) heads.visible = tails.visible = false;
    }
    for (const f of flags) {
      if (!f.s.visible) continue;
      if (re >= 0) f.p.lerp(origin, Math.min(1, dt * 4 * back)); else { f.p.addScaledVector(f.v, dt); f.v.multiplyScalar(Math.exp(-0.45 * dt)); }
      f.flip += dt * 2.2; f.s.material.rotation += f.spin * dt * (re >= 0 ? 3 : 1);
      const w = 0.42 * Math.min(1, t * 2) * (1 - gone);
      f.s.position.copy(f.p); f.s.scale.set(Math.max(0.02, Math.abs(Math.cos(f.flip))) * w, w * 0.75, 1); f.s.material.opacity = Math.min(1, t * 2) * (1 - gone);
    }
    nebula.forEach((n, i) => {
      if (!n.visible) return;
      const u = Math.min(1, t / 7), e = 1 - Math.pow(1 - u, 3);
      n.scale.setScalar((1.6 + e * (2.4 + i * 0.45)) * (1 - back * 0.8)); n.material.rotation += dt * (0.04 + i * 0.015) * (i % 2 ? 1 : -1);
      n.material.opacity = Math.min(1, t / 1.5) * (0.45 - 0.15 * u) * (1 - gone);
      if (gone >= 1) n.visible = false;
    });
    if (on.hole && re >= 0) {
      disk.position.copy(origin); swirl.position.copy(origin); disk.visible = swirl.visible = re < 1;
      const grow = Math.min(1, re / 0.25), shrink = re > 0.7 ? 1 - (re - 0.7) / 0.3 : 1, s = (0.3 + grow * 2.4) * (0.35 + 0.65 * shrink);
      disk.scale.setScalar(s); swirl.scale.setScalar(s * 2.4); swirl.material.rotation -= dt * (3 + re * 9);
      disk.material.opacity = Math.min(1, re * 6) * shrink; swirl.material.opacity = Math.min(1, re * 5) * (0.4 + 0.6 * shrink);
    }
  }

  return {
    set(o) { for (const k of Object.keys(on)) if (o[k] != null) on[k] = !!o[k]; if (o.top) topIds = o.top; },
    get hole() { return on.hole; },
    burst,
    update,
    /** how hot the pieces still glow (0..1) */
    heat: () => heat,
    /** the cracks before the burst: red light comes out of the globe (a = 0..1) */
    cracks(a, center) {
      if (!on.cracks || !(a > 0.001) || t >= 0) { halo.visible = false; return a; }
      halo.visible = true; halo.position.copy(center || origin.set(0, 0, 0)); halo.scale.setScalar(2.55 + a * 0.5 + 0.08 * Math.sin(performance.now() / 70));
      halo.material.opacity = Math.min(1, a * 1.2) * (0.75 + 0.25 * Math.sin(performance.now() / 55));
      return Math.min(1, a * 1.3);
    },
    end() { t = -1; heat = 0; hideAll(); halo.visible = false; },
  };
}
