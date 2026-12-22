// The stylized globe: ocean, countries as raisable 3D plates, borders, atmosphere, camera flights.
import * as THREE from 'three';
import { createBoomFx } from './boomfx.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';

const RENDER_W = 1080, RENDER_H = 1920;      // internal picture size (sharp on the stream)
const OCEAN_R = 0.9985, LAND_R = 1.0;
const FOV = 32, OVERVIEW_H = 6.4;
const SAFE_SHIFT = 0.0;                       // move the picture up: TikTok covers more at the bottom than at the top
const PALETTE = ['#ffd166', '#ef8354', '#3ddc97', '#4ea8de', '#c77dff', '#ff6b9d', '#a4de5a', '#f4a261', '#5ec4c8'];

const DEG = Math.PI / 180;
export function unit(lng, lat, r = 1) { // same convention as the pre-computed geometry
  const la = lat * DEG, lo = lng * DEG;
  return new THREE.Vector3(r * Math.cos(la) * Math.sin(lo), r * Math.sin(la), r * Math.cos(la) * Math.cos(lo));
}

// ---------- shaders ----------
const GLSL_COMMON = /* glsl */`
  uniform vec3 lightDir;
  varying vec3 vDir;
  varying vec3 vWorldPos;
  vec2 dirToUv(vec3 d) {
    return vec2(atan(d.x, d.z) / 6.28318530718 + 0.5, asin(clamp(d.y, -1.0, 1.0)) / 3.14159265359 + 0.5);
  }
  // equirectangular lookup without the seam at the date line
  vec4 sampleEq(sampler2D t, vec3 d) {
    vec2 uv = dirToUv(d);
    vec2 alt = vec2(fract(uv.x + 0.5) - 0.5, uv.y);
    vec2 dx = dFdx(uv), dy = dFdy(uv), dx2 = dFdx(alt), dy2 = dFdy(alt);
    if (abs(dx2.x) + abs(dy2.x) < abs(dx.x) + abs(dy.x)) { dx = dx2; dy = dy2; }
    return textureGrad(t, uv, dx, dy);
  }
  // stepped ("toon") light with soft band edges
  float toon(vec3 n) {
    float nl = dot(n, lightDir);
    return 0.66 + 0.19 * smoothstep(-0.20, -0.14, nl) + 0.15 * smoothstep(0.34, 0.40, nl);
  }
  vec3 rim(vec3 c, vec3 n, float amount) {
    float f = 1.0 - max(dot(normalize(cameraPosition - vWorldPos), n), 0.0);
    return mix(c, vec3(0.55, 0.78, 1.0), pow(f, 3.2) * amount);
  }
`;
const GLSL_NOISE = /* glsl */`
  float hash3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float vnoise(vec3 x) {
    vec3 i = floor(x), f = fract(x); f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    return mix(mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
  // every layer is turned a little, so the layers never line up to a grid
  float fbm(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = vec3(0.80 * p.x - 0.60 * p.z, p.y, 0.60 * p.x + 0.80 * p.z) * 2.03 + 7.1; a *= 0.5; } return s / 0.9375; }
`;
const VERT = /* glsl */`
  varying vec3 vDir;
  varying vec3 vWorldPos;
  void main() {
    vDir = normalize(position);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;
const FRAG_LAND = /* glsl */`
  uniform sampler2D map;
  uniform sampler2D relief;  // crisp mountain shading, 0.5 = flat
  uniform sampler2D water;   // rivers and lakes
  uniform vec3 tint;
  uniform float politic;     // 0 = natural landscape colours, 1 = one colour per country
  uniform float landSat;     // colour saturation of the land (1 = as it was)
  uniform float glow;
  uniform vec3 special;      // own colour of fun countries (Atlantis, Wakanda)
  uniform float specialAmt;
  uniform float rimAmt;
  uniform sampler2D flagTex;
  uniform float flagAmt;
  uniform vec3 flagE;
  uniform vec3 flagN;
  uniform vec2 flagExt;
  uniform vec2 flagOff;
  uniform float lite;        // 1 = light mode (the game was too slow): no extra ground detail
  uniform float grain;       // > 0: fine hills drawn by the shader (for the big 3D model of small countries)
  uniform vec3 nightSun;     // direction to the sun; the other half of the globe is in the night
  uniform float nightAmt;
  uniform sampler2D cityTex;
  ${GLSL_COMMON}
  ${GLSL_NOISE}
  void main() {
    vec3 n = normalize(vDir);
    vec3 c = sampleEq(map, n).rgb;
    float l = dot(c, vec3(0.299, 0.587, 0.114));
    c = mix(vec3(l), c, 1.9);                      // stronger colours
    c = (c - 0.5) * 1.16 + 0.47;                   // more contrast
    vec3 q = floor(c * 8.0 + 0.5) / 8.0;           // lightly stepped colour tones
    c = clamp(mix(c, q, 0.35), 0.0, 1.0);
    float sh = clamp((sampleEq(relief, n).r - 0.5) * 2.4, -1.0, 1.0);     // mountains: dark slopes, bright ridges
    c *= 1.0 + sh * (sh < 0.0 ? 0.8 : 0.5);
    c = clamp(c, 0.0, 1.0);
    float lum = dot(c, vec3(0.299, 0.587, 0.114));
    float sat = max(max(c.r, c.g), c.b) - min(min(c.r, c.g), c.b);
    float ice = smoothstep(0.84, 0.95, lum) * (1.0 - smoothstep(0.06, 0.18, sat));   // keep ice and snow white
    vec3 nat = mix(c, tint * (0.45 + 0.8 * lum), 0.07);
    vec3 pol = mix(mix(tint * (0.42 + 0.62 * lum), c, 0.22), c, ice);
    c = mix(nat, pol, politic);
    float snow = smoothstep(0.74, 0.90, lum) * (1.0 - smoothstep(0.04, 0.13, sat));     // ice caps and glaciers shine white
    c = mix(c, vec3(1.0), snow * 0.72);
    float wt = smoothstep(0.12, 0.55, sampleEq(water, n).r);              // rivers and lakes
    c = mix(c, vec3(0.13, 0.50, 0.88), wt * 0.9);
    c = mix(c, special * (0.55 + 0.6 * lum), specialAmt);
    c = clamp(mix(vec3(dot(c, vec3(0.299, 0.587, 0.114))), c, landSat), 0.0, 1.0);
    if (flagAmt > 0.002) {    // the flag lies on the land like a cloth; mountains still show through
      vec2 fuv = (vec2(dot(n, flagE), dot(n, flagN)) - flagOff) / flagExt * 0.5 + 0.5;
      vec3 fc = texture2D(flagTex, clamp(fuv, 0.0, 1.0)).rgb;
      c = mix(c, fc * (0.60 + 0.58 * lum), flagAmt * 0.9);
    }
    {   // the picture of the earth is only 8192 px wide: when it is magnified (camera close, or a small country grown up),
        // fine hills and grain are added by the shader, sized by what one screen pixel covers, so the ground never looks smeared
      float fp = max(length(fwidth(n)), 1e-6), cl = clamp(log2(0.0007 / fp) * 0.6, 0.0, 1.0) * (1.0 - lite);
      if (cl > 0.002) {
        float L = clamp(log2(1.0 / fp) - 1.6, 8.0, 13.5), fl = floor(L), fr = L - fl, f1 = exp2(fl), f2 = f1 * 2.0;
        float d1 = mix(fbm(n * f1), fbm(n * f2), fr), d2 = vnoise(n * f1 * 0.25);      // (kept cheap: two noise sums and one single noise; the hill shading comes from the screen derivatives)
        float lit = clamp((dFdx(d1) + dFdy(d1)) * 14.0, -0.22, 0.22);
        c *= 1.0 + cl * ((d1 - 0.5) * 0.40 + (d2 - 0.5) * 0.30 + lit);
      }
    }
    if (grain > 0.0) {
      vec3 gp = n * grain;
      float g0 = fbm(gp), g1 = fbm(gp + lightDir * 0.45);
      c *= 1.0 + clamp((g0 - g1) * 2.6, -0.3, 0.3);          // small hills, lit from the side
      c *= 0.93 + 0.14 * vnoise(gp * 6.0);                   // fine grain
    }
    c *= toon(n);
    c += snow * vec3(0.10, 0.13, 0.16);
    c = mix(c, c * 1.12 + vec3(0.22, 0.17, 0.02), glow);     // warm light while points flow in
    if (nightAmt > 0.001) {
      float nf = nightAmt * smoothstep(0.28, -0.38, dot(n, nightSun)) * (1.0 - smoothstep(0.0, 0.05, glow));     // the country in focus stays bright
      c = mix(c, c * vec3(0.20, 0.25, 0.42), nf);
      c += sampleEq(cityTex, n).rgb * nf * 1.7;
    }
    { float lm = dot(c, vec3(0.299, 0.587, 0.114)); float gr = clamp((c.g - max(c.r, c.b)) * 5.0, 0.0, 1.0); c = mix(vec3(lm), c, 1.12 + 0.75 * gr); c = mix(c, c * vec3(0.94, 1.08, 0.92), gr * 0.5); }      // livelier colours, the green land areas most of all
    c = rim(c, n, rimAmt);
    gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
  }
`;
const FRAG_SIDE = /* glsl */`
  uniform vec3 tint;
  uniform float topR;
  uniform float politic;
  uniform float glow;
  ${GLSL_COMMON}
  void main() {
    vec3 n = normalize(cross(dFdx(vWorldPos), dFdy(vWorldPos)));
    float r = length(vWorldPos);
    float k = smoothstep(${OCEAN_R.toFixed(3)}, max(topR, ${(OCEAN_R + 0.002).toFixed(3)}), r);
    vec3 rock = mix(vec3(0.22, 0.13, 0.09), vec3(0.80, 0.60, 0.36), k);          // layered rock
    vec3 c = mix(mix(rock, tint * (0.5 + 0.5 * k), 0.12), mix(tint * 0.38, tint * 0.95, k), politic);
    c *= 0.8 + 0.2 * step(0.0, dot(n, lightDir));
    c *= 0.92 + 0.08 * step(0.5, fract(r * 260.0));   // fine horizontal layers
    c = mix(c, vec3(1.0, 0.78, 0.18) * (0.55 + 0.6 * k), glow * 0.75);           // golden wall while points flow in
    gl_FragColor = vec4(c, 1.0);
  }
`;
const FRAG_OCEAN = /* glsl */`
  #define FLOOR_LO 0.10
  #define FLOOR_MID 0.50
  #define FLOOR_HI 0.84
  uniform sampler2D coast;
  uniform sampler2D seafloor;   // bright = shallow
  uniform float time;
  uniform vec3 nightSun;
  uniform float nightAmt;
  uniform float sparkle;
  ${GLSL_COMMON}
  ${GLSL_NOISE}
  void main() {
    vec3 n = normalize(vDir);
    vec3 m = sampleEq(coast, n).rgb;                 // g: near-coast blur, b: wide blur
    m.r = sampleEq(seafloor, n).r;
    vec3 deep = vec3(0.03, 0.11, 0.36), mid = vec3(0.05, 0.30, 0.66), shelf = vec3(0.10, 0.58, 0.82), shallow = vec3(0.30, 0.80, 0.88);
    vec3 c = mix(deep, mid, smoothstep(FLOOR_LO, FLOOR_MID, m.r));
    c = mix(c, shelf, smoothstep(FLOOR_MID, FLOOR_HI, m.r));
    c = mix(c, shallow, smoothstep(0.20, 0.75, m.g) * 0.75);
    float ring = step(0.55, fract(m.b * 7.0 - time * 0.06));      // comic-style wave rings around the coasts
    c += ring * 0.035 * smoothstep(0.03, 0.2, m.b) * (1.0 - smoothstep(0.5, 0.9, m.g));
    c = mix(c, vec3(0.75, 0.9, 1.0), smoothstep(0.80, 0.97, abs(n.y)) * 0.55);   // pale polar water
    #ifndef WEAK
    {   // crisp waves at every zoom level: the pattern is drawn by the shader, two neighbouring sizes are blended by the camera distance
      float dist = length(cameraPosition - vWorldPos);
      float lv = log2(6.0 / max(dist, 0.02)), fl = floor(lv), fr = lv - fl;
      float f1 = 26.0 * exp2(fl), f2 = f1 * 2.0;
      vec3 flow = vec3(time * 0.9, 0.0, time * 0.7);
      float w1 = fbm(n * f1 + flow * 0.05), w2 = fbm(n * f2 + flow * 0.05);
      float crest = mix(smoothstep(0.03, 0.0, abs(w1 - 0.52)), smoothstep(0.03, 0.0, abs(w2 - 0.52)), fr);
      float open = 1.0 - smoothstep(0.5, 0.9, m.g);
      c *= 1.0 + (mix(w1, w2, fr) - 0.5) * 0.17;
      c += crest * 0.085 * open;
      // sharp bright line of surf along the coasts
      float surf = smoothstep(0.02, 0.0, abs(m.g - 0.62 - 0.05 * sin(time * 0.8 + w1 * 12.0)));
      c += surf * 0.10;
    }
    #else
    c *= 1.0 + (vnoise(n * 40.0 + time * 0.03) - 0.5) * 0.10;                       // weak phones: one soft pattern and the surf line
    c += smoothstep(0.02, 0.0, abs(m.g - 0.62 - 0.05 * sin(time * 0.8))) * 0.10;
    #endif
    if (sparkle > 0.001) {      // sunlight glitters on the waves
      vec3 sp = n * 240.0; float h = hash3(floor(sp));
      float tw = pow(max(0.0, sin(time * (1.5 + h * 3.0) + h * 50.0)), 14.0);
      c += sparkle * tw * step(0.86, h) * smoothstep(0.45, 0.05, length(fract(sp) - 0.5)) * (1.0 - smoothstep(0.3, 0.7, m.g)) * 0.85;
    }
    c *= toon(n);
    if (nightAmt > 0.001) c = mix(c, c * vec3(0.16, 0.22, 0.42), nightAmt * smoothstep(0.28, -0.38, dot(n, nightSun)));
    c = rim(c, n, 0.6);
    gl_FragColor = vec4(c, 1.0);
  }
`;
// thin veil clouds: drawn by the shader, so they drift and change shape all the time
const FRAG_CLOUD = /* glsl */`
  uniform float time;
  uniform float seed;
  uniform float amount;
  uniform float kind;        // 1 = veils, 2 = puffy heap clouds, 3 = storm spirals, 4 = mixed
  uniform vec3 clearDir;     // around this point the sky stays clear (the country the camera looks at)
  uniform float clearR;
  uniform float clearAmt;
  ${GLSL_COMMON}
  ${GLSL_NOISE}
  float veil(vec3 p) {
    vec3 q = p * vec3(3.0, 7.2, 3.0) + seed;                             // stretched east-west, smaller veils
    float w1 = fbm(q * 0.8 + vec3(0.0, time * 0.012, 0.0)), w2 = fbm(q * 0.8 + vec3(5.2, 1.3 - time * 0.009, 2.8));
    float d = fbm(q + vec3(w1, w2 * 0.35, w2) * 1.9 + time * 0.004);
    float big = vnoise(p * 1.25 + seed * 0.37 + time * 0.003);           // wide areas stay free of clouds
    float cov = smoothstep(0.58, 0.78, d + (big - 0.5) * 0.9);
    float streak = vnoise(q * vec3(3.0, 10.0, 3.0) + vec3(w1, w2, w1) * 3.0);
    return cov * (0.5 + 0.5 * streak);
  }
  // small round clouds in loose fields, bright on the sunny side, grey underneath
  vec2 heap(vec3 p) {
    vec3 q = p * 5.2 + seed + vec3(time * 0.006, 0.0, time * 0.004);
    q += 0.45 * vec3(fbm(q * 0.9), fbm(q * 0.9 + 4.1), fbm(q * 0.9 + 8.3));      // bent, so the clouds get round, irregular edges
    float d = fbm(q) + 0.14 * fbm(q * 3.1);
    float big = vnoise(p * 1.7 + seed * 0.53 + time * 0.003);
    float m = d + (big - 0.5) * 0.75;
    float cov = smoothstep(0.66, 0.84, m);
    float lit = smoothstep(-0.05, 0.08, d - fbm(q + vec3(0.14, 0.20, 0.10)));      // always lit from the same side
    return vec2(cov, lit);
  }
  void main() {
    vec3 n = normalize(vDir);
    float ang = time * 0.011, cs = cos(ang), sn = sin(ang);
    vec3 p = vec3(n.x * cs - n.z * sn, n.y, n.x * sn + n.z * cs);        // slow drift to the east
    float a = 0.0, lit = 1.0;
    if (kind < 1.5) a = veil(p);
    else if (kind < 2.5) { vec2 h = heap(p); a = h.x; lit = h.y; }
    else { vec2 h = heap(p); float v = veil(p) * 0.8; a = max(v, h.x); lit = mix(1.0, h.y, step(v, h.x)); }
    a *= amount;
    float away = acos(clamp(dot(n, clearDir), -1.0, 1.0));
    a *= 1.0 - clearAmt * (1.0 - smoothstep(clearR * 0.25, clearR * 1.15, away));      // wide, soft edge: no hard ring while the camera zooms
    a *= smoothstep(0.02, 0.30, dot(n, normalize(cameraPosition - vWorldPos)));      // no grey rim against the black sky
    vec3 c = mix(vec3(0.70, 0.79, 0.95), vec3(1.0), smoothstep(0.66, 1.0, toon(n)));
    c *= mix(0.70, 1.0, lit);
    gl_FragColor = vec4(c, a * 0.84);
  }
`;
const VERT_ATMO = /* glsl */`
  varying vec3 vN;
  void main() { vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
const FRAG_ATMO = /* glsl */`
  varying vec3 vN;
  void main() {
    float i = pow(clamp(0.72 - dot(vN, vec3(0.0, 0.0, 1.0)), 0.0, 1.0), 4.0);
    gl_FragColor = vec4(0.22, 0.50, 1.0, 1.0) * i * 0.85;
  }
`;

function loadTexture(url, opts = {}) {
  return new Promise((resolve, reject) => {
    new THREE.TextureLoader().load(url, t => {
      t.colorSpace = THREE.NoColorSpace;       // shaders work directly in display colours
      t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping;
      t.anisotropy = opts.anisotropy || 1;
      if (opts.red) t.format = THREE.RedFormat;   // one channel only: a quarter of the graphics memory
      t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
      resolve(t);
    }, undefined, reject);
  });
}

const easeInOut = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
// pulse shape: quick rise, short hold, soft fall back to rest
const RISE = 0.4, HOLD = 1.3, PULSE_LEN = 2.9;
let pulseMode = 'pulse';      // how a country rises when it scores
function pulseEnv(t) {
  if (t < 0 || t >= PULSE_LEN) return 0;
  const rise = Math.min(1, t / RISE), up = 1 - (1 - rise) * (1 - rise);
  if (pulseMode === 'slam') return t < 0.14 ? 1 - (1 - t / 0.14) * (1 - t / 0.14) : Math.exp(-1.7 * (t - 0.14));      // shoots up at once, sinks slowly
  if (t < RISE) return up;
  const u = (t - RISE) / (PULSE_LEN - RISE);
  switch (pulseMode) {
    case 'bounce': return Math.exp(-2.4 * u) * (0.5 + 0.5 * Math.cos(Math.PI * 4 * u)) + 0.0;      // two bounces
    case 'heartbeat': return Math.max(0, (0.62 + 0.38 * Math.cos(Math.PI * 2 * u)) * (1 - u * u));   // twice
    case 'tower': return t < 2.15 ? 1 : 0.5 + 0.5 * Math.cos(Math.PI * (t - 2.15) / (PULSE_LEN - 2.15));      // stays up for a long time, then drops
    case 'rocket': return 0.5 + 0.5 * Math.cos(Math.PI * u);      // long, gentle fall (the game raises the height as well)
    default: if (t < HOLD) return 1; return 0.5 + 0.5 * Math.cos(Math.PI * (t - HOLD) / (PULSE_LEN - HOLD));
  }
}
// restart a pulse from its current height, so a new hit never makes it jump
const retrigger = t => RISE * (1 - Math.sqrt(1 - Math.min(1, pulseEnv(t))));

/**
 * @param geo {index, f32: Float32Array, u32: Uint32Array} pre-computed shapes from tools/build_geometry.mjs
 */
export async function createGlobe(canvas, countries, geo, frontCanvas) {
  // picture quality: 1 = full 1080 x 1920 (PC); the phone / tablet version renders smaller (window.WR_Q or ?q=0.6 in the address) and gets faster
  const Q = Math.max(0.3, Math.min(1, +(window.WR_Q || new URLSearchParams(location.search).get('q')) || 1));
  // weak = 1: saving mode for weak phones (little memory, slow graphics chip): smaller earth pictures, no veil clouds, simple sea, fewer stars, flat border lines
  const WEAK = new URLSearchParams(location.search).get('weak') === '1', PIC = WEAK ? 'assets/klein/' : 'assets/';
  let selectedScale = 1;
  let bandTop = 0, bandBottom = 0, bandShift = 0, smallRender = false;
  let renderTop = 0, renderHeight = 1;
  let RW = Math.round(RENDER_W * Q), RH = Math.round(RENDER_H * Q);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: Q > 0.85, alpha: true, powerPreference: 'high-performance' });
  frontCanvas.width = RW; frontCanvas.height = RH;
  const frontCtx = frontCanvas.getContext('2d');
  let frontDirty = false;
  renderer.setPixelRatio(1);
  renderer.setSize(RW, RH, false);
  renderer.setClearColor(0x05060f, 1);
  const scene = new THREE.Scene();
  scene.matrixAutoUpdate = false; // the world origin never moves
  const camera = new THREE.PerspectiveCamera(FOV, RENDER_W / RENDER_H, 0.012, 160);
  camera.setViewOffset(RW, RH, 0, RH * (SAFE_SHIFT - bandShift), RW, RH);

  const lightDir = { value: new THREE.Vector3(0, 0, 1) };
  const politic = { value: 0 }, satU = { value: 1 };
  let liteLevel = 0;      // 0 = normal, 1 = light mode, 2 = lighter still (smaller picture)
  const timeU = { value: 0 }, liteU = { value: WEAK ? 1 : 0 };      // liteU: light mode (adaptive quality; always on in the saving mode for weak phones)
  const nightSun = { value: new THREE.Vector3(1, 0.25, 0).normalize() }, nightAmt = { value: 0 }, sparkleU = { value: 0 };
  const extras = { night: false, moon: false, sats: false, sun: false };
  const aniso = renderer.capabilities.getMaxAnisotropy();
  const [earthTex, coastTex, reliefTex, waterTex, floorTex] = await Promise.all([
    loadTexture(PIC + 'earth.jpg', { anisotropy: aniso }),
    loadTexture(PIC + 'coast.png', { anisotropy: 4 }),
    loadTexture(PIC + 'relief.jpg', { anisotropy: aniso, red: true }),
    loadTexture(PIC + 'water.png', { anisotropy: aniso, red: true }),
    loadTexture(PIC + 'seafloor.jpg', { anisotropy: 8, red: true })
  ]);
  // phones need seconds to hand the big pictures to the graphics chip: that is done now, behind the loading picture, not in the middle of the first round
  if (Q < 1) for (const t of [earthTex, coastTex, reliefTex, waterTex, floorTex]) { renderer.initTexture(t); await new Promise(r => setTimeout(r, 0)); }

  // stars: many small ones, some bright ones with a sparkle, all twinkling
  {
    const n = WEAK ? 7000 : 26000, pos = new Float32Array(n * 3), size = new Float32Array(n), phase = new Float32Array(n), col = new Float32Array(n * 3);
    const tints = [[0.80, 0.87, 1.0], [1.0, 1.0, 1.0], [1.0, 0.93, 0.78], [0.72, 0.82, 1.0], [1.0, 0.82, 0.72]];
    for (let i = 0; i < n; i++) {
      const v = new THREE.Vector3().randomDirection().multiplyScalar(80);
      pos.set([v.x, v.y, v.z], i * 3);
      const r = Math.random();
      size[i] = r < 0.78 ? 2.6 + Math.random() * 2.4 : r < 0.965 ? 5.0 + Math.random() * 3.0 : 12.0 + Math.random() * 10.0;
      phase[i] = Math.random();
      col.set(tints[Math.floor(Math.random() * tints.length)], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    g.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1)); g.setAttribute('aCol', new THREE.BufferAttribute(col, 3));
    scene.add(new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: { time: timeU }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute float aSize; attribute float aPhase; attribute vec3 aCol; uniform float time; varying vec3 vC; varying float vBig;
        void main() {
          float tw = 0.62 + 0.38 * sin(time * (0.9 + fract(aPhase * 7.3) * 3.6) + aPhase * 40.0);     // slow breathing
          tw *= 0.86 + 0.14 * sin(time * (7.0 + fract(aPhase * 3.1) * 6.0) + aPhase * 91.0);          // quick glitter
          vBig = step(10.0, aSize);
          vC = aCol * tw * (0.75 + 0.25 * vBig);
          gl_PointSize = aSize * (0.82 + 0.3 * tw);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `varying vec3 vC; varying float vBig;
        void main() {
          vec2 d = gl_PointCoord - 0.5;
          float r = length(d) * 2.0, core = pow(max(0.0, 1.0 - r), 2.0);
          float star = max(0.0, 1.0 - abs(d.x) * 22.0) * max(0.0, 1.0 - abs(d.y) * 2.0) + max(0.0, 1.0 - abs(d.y) * 22.0) * max(0.0, 1.0 - abs(d.x) * 2.0);
          gl_FragColor = vec4(vC * (mix(core * 2.4, pow(max(0.0, 1.0 - r * 2.6), 2.0) * 3.0 + star * 1.1, vBig)), 1.0);
        }`
    })));
  }
  // a small shooting star now and then, far behind the globe
  const meteorMat = new THREE.ShaderMaterial({
    uniforms: { power: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true,      // (one pass: a flat sheet looks the same, and two passes made three.js look up the program again in every picture)
   
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float power; varying vec2 vUv;
      void main() {
        float w = 1.0 - abs(vUv.y - 0.5) * 2.0;
        float tail = pow(vUv.x, 2.2) * pow(w, 1.5), head = exp(-pow((1.0 - vUv.x) * 26.0, 2.0)) * pow(w, 0.6) * 1.6;
        gl_FragColor = vec4(vec3(0.82, 0.92, 1.0) * (tail + head) * power, 1.0);
      }`
  });
  const meteor = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), meteorMat); meteor.visible = false; meteor.frustumCulled = false;
  const met = { wait: 3 + Math.random() * 4, t: 0, dur: 1, x0: 0, y0: 0, dx: 0, dy: 0 };
  function updateMeteor(dt) {
    const Z = 60, halfH = Math.tan(FOV / 2 * DEG) * Z, halfW = halfH * RENDER_W / RENDER_H;
    if (!meteor.visible) {
      if ((met.wait -= dt) > 0) return;
      const dirX = Math.random() < 0.5 ? -1 : 1, ang = (22 + Math.random() * 40) * DEG, len = halfH * (0.22 + Math.random() * 0.2);
      met.dx = Math.cos(ang) * len * dirX; met.dy = -Math.sin(ang) * len;
      met.x0 = (Math.random() * 1.7 - 0.85) * halfW - met.dx / 2; met.y0 = (Math.random() * 1.5 - 0.6) * halfH - met.dy / 2;
      met.t = 0; met.dur = 0.55 + Math.random() * 0.4;
      meteor.rotation.z = Math.atan2(met.dy, met.dx);
      meteor.scale.set(halfH * (0.075 + Math.random() * 0.05), halfH * 0.0065, 1);
      if (met.big) {      // a comet: bigger, slower, with a long tail
        met.big = false; met.dur = 3.2; met.dx *= 1.5; met.dy *= 1.5; meteor.scale.set(halfH * 0.42, halfH * 0.022, 1);
      }
      meteor.visible = true;
    }
    const u = (met.t += dt) / met.dur;
    if (u >= 1) { meteor.visible = false; met.wait = 5 + Math.random() * 9; return; }
    meteor.position.set(met.x0 + met.dx * u, met.y0 + met.dy * u, -Z);
    meteorMat.uniforms.power.value = Math.sin(Math.PI * Math.min(1, u * 1.15)) * 0.95;
  }
  // ocean
  const globeRoot = new THREE.Group(); globeRoot.matrixAutoUpdate = false; scene.add(globeRoot);      // everything that belongs to the planet itself (it can wobble alone)
  // A lookAt() of any child clears the 'has moved' flag of the planet, also in steps that are not drawn (warm-up): the resting layers would then keep an old place. This mark shows what was really passed on.
  const rootMark = new THREE.Object3D(); rootMark.matrixAutoUpdate = false; globeRoot.add(rootMark);
  const passRootOn = () => { if (!rootMark.matrixWorld.equals(globeRoot.matrix)) globeRoot.matrixWorldNeedsUpdate = true; };
  globeRoot.add(new THREE.Mesh(new THREE.SphereGeometry(OCEAN_R, 128, 96), new THREE.ShaderMaterial({
    defines: WEAK ? { WEAK: 1 } : {}, uniforms: { coast: { value: coastTex }, seafloor: { value: floorTex }, time: timeU, lightDir, nightSun, nightAmt, sparkle: sparkleU }, vertexShader: VERT, fragmentShader: FRAG_OCEAN
  })));
  // lights of the cities for the night side: one glow per big city, with a sprinkle of smaller lights around it
  const cityTex = (() => {
    const cv = document.createElement('canvas'); cv.width = 4096; cv.height = 2048;
    const g = cv.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, cv.width, cv.height);
    g.globalCompositeOperation = 'lighter';
    let seed = 99; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    const dot = (lng, lat, r, a) => {
      const x = (lng + 180) / 360 * cv.width, y = (90 - lat) / 180 * cv.height, rx = r / Math.max(0.25, Math.cos(lat * DEG));
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, r); gr.addColorStop(0, `rgba(255,236,190,${a})`); gr.addColorStop(0.45, `rgba(255,200,110,${a * 0.45})`); gr.addColorStop(1, 'rgba(255,170,60,0)');
      g.save(); g.translate(x, y); g.scale(rx / r, 1); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.restore();
    };
    for (const [lng, lat, pop] of (geo.cities || [])) {
      const k = Math.min(1, Math.log10(Math.max(pop, 1e4)) / 7.3);
      dot(lng, lat, 2.0 + 2.4 * k, 1.0);
      // many tiny lights around it, dense in the middle and thinning out: a city with suburbs and roads
      for (let i = 0, nn = Math.round(14 + 90 * k * k); i < nn; i++) { const a = rnd() * 7, d = rnd() * rnd() * (1.5 + 4.5 * k); dot(lng + Math.cos(a) * d, lat + Math.sin(a) * d * 0.8, 0.8 + rnd() * 0.9, 0.55 + rnd() * 0.45); }
    }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.NoColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4;
    return t;
  })();
  // clouds
  const cloudU = { time: timeU, seed: { value: Math.random() * 60 }, amount: { value: 1 }, kind: { value: 1 }, clearDir: { value: new THREE.Vector3(0, 0, 1) }, clearR: { value: 0.5 }, clearAmt: { value: 0 }, lightDir };
  const clouds = new THREE.Mesh(new THREE.SphereGeometry(1.013, 96, 64), new THREE.ShaderMaterial({
    uniforms: cloudU, vertexShader: VERT, fragmentShader: FRAG_CLOUD, transparent: true, depthWrite: false }));
  clouds.renderOrder = 4;
  globeRoot.add(clouds);

  // ---------- countries ----------
  const res = new THREE.Vector2(RW, RH);
  const lineMat = new LineMaterial({ color: 0xffc800, linewidth: 1.5, resolution: res });      // the borders of all countries: a thin yellow line
  const lineMatHot = new LineMaterial({ color: 0xfff27a, linewidth: 2.4, resolution: res });
  const lineMatGlow = new LineMaterial({ color: 0xffc21a, linewidth: 9, resolution: res, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false });
  const whiteTex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); whiteTex.needsUpdate = true;
  const baseGlowMat = new LineMaterial({ color: 0xffc800, linewidth: 4, resolution: res, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const leadMat = new LineMaterial({ color: 0xffd23c, linewidth: 3.4, resolution: res });      // the golden line round the country in first place
  const leadGlow = new LineMaterial({ color: 0xff9a00, linewidth: 8, resolution: res, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false });
  let leaderId = null;
  for (const m of [lineMat, lineMatHot, lineMatGlow, baseGlowMat, leadMat, leadGlow]) { m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -40; }
  // light for the few normally shaded models (Atlantis)
  const sun = new THREE.DirectionalLight(0xfff4dc, 2.4);
  scene.add(new THREE.AmbientLight(0xbfd8ff, 1.5), sun);

  /** Atlantis as Plato describes it: rings of land and water, towers, and a temple in the middle */
  function buildCity() {
    const g = new THREE.Group(), TAU = Math.PI * 2;
    const mat = c => new THREE.MeshLambertMaterial({ color: c, flatShading: true });
    const M = { sand: mat(0xcdb98a), water: mat(0x1fb5c9), marble: mat(0xf2ecd9), gold: mat(0xf0b830), roof: mat(0xc8553d), teal: mat(0x2aa7a0) };
    const add = (geo, m, x, y, z) => { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); g.add(me); return me; };
    const cyl = (r, h, seg = 40) => new THREE.CylinderGeometry(r, r * 1.04, h, seg);
    [[0.062, 0.010, M.sand], [0.052, 0.0108, M.water], [0.044, 0.017, M.marble], [0.033, 0.0178, M.water], [0.025, 0.025, M.marble], [0.013, 0.031, M.marble]]
      .forEach(([r, h, m]) => add(cyl(r, h), m, 0, h / 2, 0));
    for (let i = 0; i < 12; i++) {            // towers on the outer ring
      const a = i / 12 * TAU, x = Math.cos(a) * 0.057, z = Math.sin(a) * 0.057;
      add(cyl(0.0032, 0.014, 8), M.marble, x, 0.017, z);
      add(new THREE.ConeGeometry(0.0048, 0.008, 8), M.roof, x, 0.028, z);
    }
    for (let i = 0; i < 8; i++) {             // obelisks on the middle ring
      const a = (i + 0.5) / 8 * TAU, x = Math.cos(a) * 0.0385, z = Math.sin(a) * 0.0385;
      add(new THREE.BoxGeometry(0.003, 0.018, 0.003), M.marble, x, 0.026, z);
      add(new THREE.ConeGeometry(0.0028, 0.005, 4), M.gold, x, 0.0375, z);
    }
    for (let i = 0; i < 4; i++) {             // bridges over the water rings
      const a = i * Math.PI / 2 + 0.4;
      add(new THREE.BoxGeometry(0.05, 0.0012, 0.005), M.marble, Math.cos(a) * 0.037, 0.0186, Math.sin(a) * 0.037).rotation.y = -a;
    }
    for (let i = 0; i < 8; i++) {             // temple: columns, dome, golden roof and spire
      const a = i / 8 * TAU;
      add(cyl(0.0012, 0.012, 6), M.marble, Math.cos(a) * 0.0095, 0.037, Math.sin(a) * 0.0095);
    }
    add(new THREE.SphereGeometry(0.0055, 12, 8), M.teal, 0, 0.035, 0);
    add(new THREE.ConeGeometry(0.0135, 0.009, 8), M.gold, 0, 0.0475, 0);
    add(cyl(0.0006, 0.012, 5), M.gold, 0, 0.058, 0);
    return g;
  }
  const CITY_DEPTH = 0.07;

  /** flag of a country as a texture (drawn from the flag file; fun countries get an invented flag) */
  const flagCache = new Map(), hiFlags = [];      // hiFlags: the keys of the big (winner) flags in the order they were made
  const HI_FLAGS_KEEP = 6;      // of the big flags (about 4 MB each) only the last ones stay; older ones are given back (the small flags of the globe stay)
  function flagTexture(c, w = 256) {
    const key = c.id + ':' + w;
    if (flagCache.has(key)) return flagCache.get(key);
    const p = new Promise(resolve => {
      const cv = document.createElement('canvas'); cv.width = w; cv.height = Math.round(w * 0.75);
      const g = cv.getContext('2d');
      const done = () => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; resolve(t); };
      if (c.fun) {
        const gr = g.createLinearGradient(0, 0, cv.width, cv.height);
        const [a, b, sign] = c.id === 'XAT' ? ['#0a6a8a', '#2fd0c8', '\u{1F531}'] : ['#1b0b33', '#7a2cff', '\u{1F43E}'];
        gr.addColorStop(0, a); gr.addColorStop(1, b); g.fillStyle = gr; g.fillRect(0, 0, cv.width, cv.height);
        g.font = Math.round(cv.height * 0.6) + 'px "Segoe UI Emoji"'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(sign, cv.width / 2, cv.height * 0.54);
        done();
      } else if (c.iso2) {
        const img = new Image();
        img.onload = () => { try { g.filter = 'saturate(1.9) contrast(1.18) brightness(1.04)'; } catch (e) { /* the colours stay as they are */ } g.drawImage(img, 0, 0, cv.width, cv.height); try { g.filter = 'none'; } catch (e) { /* */ } done(); };
        img.onerror = () => resolve(null);
        img.src = 'node_modules/flag-icons/flags/4x3/' + c.iso2.toLowerCase() + '.svg';
      } else resolve(null);
    });
    flagCache.set(key, p);
    if (w >= 1024) { hiFlags.push(key); while (hiFlags.length > HI_FLAGS_KEEP) { const old = hiFlags.shift(), pr = flagCache.get(old); flagCache.delete(old); if (pr) pr.then(t => { try { if (t) t.dispose(); } catch (e) { /* already gone */ } }); } }
    return p;
  }
  /** Fits the flag to where the land really is (not to the outer box), so every stripe gets a fair share of the country. */
  function fitFlag(e) {
    if (e.flagFit) return;
    e.flagFit = true;
    const pos = e.top.geometry.attributes.position.array, idx = e.top.geometry.index.array;
    const E = e.uTop.flagE.value, N = e.uTop.flagN.value, C = e.dir, hw = Math.max(e.c.ext[0], 1e-4), hh = Math.max(e.c.ext[1], 1e-4);
    let A = 0, su = 0, sv = 0, suu = 0, svv = 0;
    for (let i = 0; i < idx.length; i += 3) {
      const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
      let x = pos[a] + pos[b] + pos[c], y = pos[a + 1] + pos[b + 1] + pos[c + 1], z = pos[a + 2] + pos[b + 2] + pos[c + 2];
      const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
      if (x * C.x + y * C.y + z * C.z < 0.2) continue;
      const u = x * E.x + y * E.y + z * E.z, v = x * N.x + y * N.y + z * N.z;
      if (Math.abs(u) > hw * 1.08 || Math.abs(v) > hh * 1.08) continue;          // far-away islands do not count
      const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
      const ar = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
      A += ar; su += ar * u; sv += ar * v; suu += ar * u * u; svv += ar * v * v;
    }
    if (A <= 0) return;
    const mu = su / A, mv = sv / A, K = 1.75;      // a filled rectangle has its edge at 1.73 standard deviations
    const ex = Math.min(hw, Math.max(hw * 0.5, K * Math.sqrt(Math.max(0, suu / A - mu * mu))));
    const ey = Math.min(hh, Math.max(hh * 0.5, K * Math.sqrt(Math.max(0, svv / A - mv * mv))));
    e.uTop.flagExt.value.set(ex, ey);
    e.uTop.flagOff.value.set(Math.max(ex - hw, Math.min(hw - ex, mu)), Math.max(ey - hh, Math.min(hh - ey, mv)));
  }
  function ensureFlag(e) {
    if (e.flagAsked) return;
    e.flagAsked = true;
    fitFlag(e);
    flagTexture(e.c).then(t => { if (t) { e.uTop.flagTex.value = t; e.flagReady = true; } });
  }

  const byId = new Map(), IDENT = new THREE.Matrix4();
  // Country meshes never move relative to their group. Keep their local matrices.
  const fixedLocalMatrix = mesh => { mesh.updateMatrix(); mesh.matrixAutoUpdate = false; };
  const sub = (arr, [start, len]) => arr.slice(start, start + len);

  for (const c of countries) {
    const g = geo.index[c.id];
    if (!g) continue;
    const mk = (p, i) => {
      const bg = new THREE.BufferGeometry();
      bg.setAttribute('position', new THREE.BufferAttribute(sub(geo.f32, p), 3));
      bg.setIndex(new THREE.BufferAttribute(sub(geo.u32, i), 1));
      return bg;
    };
    const tint = new THREE.Color(PALETTE[(c.color - 1) % PALETTE.length]);
    const fun = c.fun || null;
    const uTop = { nightSun, nightAmt, cityTex: { value: cityTex }, map: { value: earthTex }, relief: { value: reliefTex }, water: { value: waterTex }, tint: { value: tint }, politic, landSat: satU, glow: { value: 0 }, lightDir,
      special: { value: new THREE.Color(...(fun ? fun.tint : [1, 1, 1])) }, specialAmt: { value: fun ? fun.amt : 0 }, rimAmt: { value: 0.32 },
      flagTex: { value: whiteTex }, flagAmt: { value: 0 }, flagOff: { value: new THREE.Vector2() }, grain: { value: 0 }, lite: liteU, flagExt: { value: new THREE.Vector2(Math.max(c.ext[0], 1e-4), Math.max(c.ext[1], 1e-4)) },
      flagE: { value: new THREE.Vector3(0, 1, 0).cross(unit(c.center[0], c.center[1])).normalize() }, flagN: { value: new THREE.Vector3() } };
    uTop.flagN.value.copy(unit(c.center[0], c.center[1])).cross(uTop.flagE.value).normalize();
    const uSide = { tint: { value: tint }, topR: { value: LAND_R }, politic, glow: uTop.glow, lightDir };
    const group = new THREE.Group();
    const top = new THREE.Mesh(mk(g.tp, g.ti), new THREE.ShaderMaterial({ uniforms: uTop, vertexShader: VERT, fragmentShader: FRAG_LAND }));
    const side = new THREE.Mesh(mk(g.sp, g.si), new THREE.ShaderMaterial({ uniforms: uSide, vertexShader: VERT, fragmentShader: FRAG_SIDE, side: THREE.BackSide }));      // (BackSide = the outside of the walls; the inside is never seen and cost a lot close up)
    const lg = new LineSegmentsGeometry(); lg.setPositions(sub(geo.f32, g.ln));
    const line = new LineSegments2(lg, lineMat);
    const halo = new LineSegments2(lg, lineMatGlow); halo.visible = false; halo.renderOrder = 3;
    line.scale.setScalar(0.99885); halo.scale.setScalar(0.99885);   // the border lies exactly on the land, so it never floats above small countries
    group.add(side, top, line, halo);
    let halo2 = null; if (baseGlowMat.opacity > 0) { halo2 = new LineSegments2(lg, baseGlowMat); halo2.scale.setScalar(0.99885); halo2.renderOrder = 1; halo2.frustumCulled = false; group.add(halo2); }      // (glow of the normal border, when switched on)
    group.matrixAutoUpdate = false;
    for (const mesh of group.children) fixedLocalMatrix(mesh);
    globeRoot.add(group);
    byId.set(c.id, {
      c, group, line, halo, halo2, top, side, uTop, uSide,
      base: fun ? fun.base : 0,       // fun countries: slightly raised, or hidden under the sea (negative)
      dir: unit(c.center[0], c.center[1]), flagReady: false, flagAsked: false, city: null,
      rest: 0, restNow: 0,            // lasting height above the surface
      pulseT: PULSE_LEN, pulseAmp: 0, // short rise while points flow in
      focus: false, scale: 1, hot: false, flagFit: false,
      hi: null, hiIndex: g.hi || null, mk
    });
    if (fun) { const e = byId.get(c.id); e.scale = 1 + e.base; group.scale.setScalar(e.scale); group.updateMatrix(); }
    if (c.id === 'XAT') {     // Atlantis is a sunken city, not a plate of land
      const e = byId.get(c.id);
      group.visible = false;
      e.city = buildCity();
      e.city.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), e.dir);
      e.foam = new THREE.Mesh(new THREE.TorusGeometry(0.066, 0.0028, 6, 56), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
      e.foam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), e.dir);
      e.foam.position.copy(e.dir).multiplyScalar(OCEAN_R + 0.0006);
      {
        const cv = document.createElement('canvas'); cv.width = cv.height = 256;
        const g2 = cv.getContext('2d'); g2.font = '900 220px "Segoe UI"'; g2.textAlign = 'center'; g2.textBaseline = 'middle';
        g2.shadowColor = '#7ff6ff'; g2.shadowBlur = 26; g2.fillStyle = '#eaffff'; g2.fillText('?', 128, 138);
        const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.NoColorSpace;
        e.mark = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.11), new THREE.MeshBasicMaterial({ map: tx, transparent: true, opacity: 0.8, depthWrite: false }));
        const east = new THREE.Vector3(0, 1, 0).cross(e.dir).normalize(), nrt = e.dir.clone().cross(east).normalize();
        e.mark.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(east, nrt, e.dir));
        e.mark.position.copy(e.dir).multiplyScalar(OCEAN_R + 0.0015); e.mark.renderOrder = 2;
        globeRoot.add(e.mark);
      }
      globeRoot.add(e.city, e.foam);
    }
  }

  // ---------- resting countries, drawn in a few regions instead of one by one ----------
  // Drawing every country on its own costs over 700 draw calls per picture. Countries at rest (no pulse, no flag, no focus) are drawn
  // together, one call per region and part. A small table (stateTex, one texel per country) holds the height of each one; 0 = not drawn here,
  // because the country is active and draws itself (or it left the globe as the winner model).
  const batch = (() => {
    const list = [...byId.values()].filter(e => !e.city), N = list.length, REGIONS = 48;
    const state = new Float32Array(N * 4), stateTex = new THREE.DataTexture(state, N, 1, THREE.RGBAFormat, THREE.FloatType);
    stateTex.needsUpdate = true;
    const stateU = { value: stateTex };
    const flatten = src => src.replace('uniform float glow;', 'const float glow = 0.0;').replace(/uniform (vec3 tint|vec3 special|float specialAmt|float topR);/g, 'flat varying $1;');
    const vert = extra => `attribute float country; uniform sampler2D stateTex; uniform vec3 tints[${PALETTE.length}];
      varying vec3 vDir; varying vec3 vWorldPos; flat varying vec3 tint; ${extra.decl}
      void main() {
        int id = int(country + 0.5);
        vec4 st = texelFetch(stateTex, ivec2(id, 0), 0);
        if (st.x == 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        tint = tints[int(st.y + 0.5)]; ${extra.code}
        vDir = normalize(position);
        vec4 wp = modelMatrix * vec4(${extra.pos || 'position * st.x'}, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`;
    const tints = { value: PALETTE.map(p => new THREE.Color(p)) };
    const topMat = new THREE.ShaderMaterial({
      uniforms: { stateTex: stateU, tints, nightSun, nightAmt, cityTex: { value: cityTex }, map: { value: earthTex }, relief: { value: reliefTex }, water: { value: waterTex }, politic, landSat: satU, lightDir, rimAmt: { value: 0.32 }, lite: liteU },
      vertexShader: vert({ decl: '', code: '' }),
      fragmentShader: flatten(FRAG_LAND).replace(/flat varying (vec3 special|float specialAmt);/g, (_m, d) => d === 'vec3 special' ? 'const vec3 special = vec3(1.0);' : 'const float specialAmt = 0.0;')
        .replace('uniform float flagAmt;', 'const float flagAmt = 0.0;').replace('uniform float grain;', 'const float grain = 0.0;') });
    const sideMat = new THREE.ShaderMaterial({ uniforms: { stateTex: stateU, tints, politic, lightDir }, side: THREE.BackSide,      // (the outside of a wall; its inside is always covered by the land above it)
      vertexShader: vert({ decl: 'flat varying float topR;', code: `topR = st.x * ${LAND_R.toFixed(1)};`,
        pos: 'length(position) < 0.9 ? normalize(position) * 0.99 : position * st.x' }), fragmentShader: flatten(FRAG_SIDE) });
    const lineBatchMat = src => {      // the same line, with the height from the table; width, colour and opacity are shared with the single lines
      const m = new LineMaterial({ transparent: src.transparent, blending: src.blending, depthWrite: src.depthWrite });
      m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -40;
      for (const k of ['diffuse', 'linewidth', 'opacity']) m.uniforms[k] = src.uniforms[k];
      m.uniforms.stateTex = stateU;
      m.vertexShader = m.vertexShader.replace('attribute vec3 instanceStart;', 'attribute vec3 instanceStart; attribute float country; uniform sampler2D stateTex;')
        .replace('vec4 start = modelViewMatrix * vec4( instanceStart, 1.0 );', 'float lift = texelFetch(stateTex, ivec2(int(country + 0.5), 0), 0).x; if (lift == 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }\n vec4 start = modelViewMatrix * vec4( instanceStart * lift, 1.0 );')
        .replace('vec4 end = modelViewMatrix * vec4( instanceEnd, 1.0 );', 'vec4 end = modelViewMatrix * vec4( instanceEnd * lift, 1.0 );');
      return m;
    };
    const borderMat = lineBatchMat(lineMat); let glowMat = null;
    // regions: 48 points spread evenly over the globe, every country belongs to the nearest one
    const seeds = Array.from({ length: REGIONS }, (_, i) => { const y = 1 - 2 * (i + 0.5) / REGIONS, r = Math.sqrt(1 - y * y), a = i * 2.399963; return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r); });
    const parts = seeds.map(() => []);
    // countries with an own colour or height (fun countries) keep drawing themselves
    list.forEach((e, i) => { e.slot = i; state[i * 4 + 1] = (e.c.color - 1) % PALETTE.length; if (e.c.fun) return; let b = 0; seeds.forEach((q, k) => { if (q.dot(e.dir) > seeds[b].dot(e.dir)) b = k; }); parts[b].push(e); });
    const join = (es, get) => {
      let nv = 0, ni = 0; for (const e of es) { nv += get(e).attributes.position.count; ni += get(e).index.count; }
      const pos = new Float32Array(nv * 3), own = new Float32Array(nv), idx = new Uint32Array(ni); let v = 0, k = 0;
      for (const e of es) { const g = get(e), n = g.attributes.position.count, src = g.index.array; pos.set(g.attributes.position.array, v * 3); own.fill(e.slot, v, v + n); for (let i = 0; i < src.length; i++) idx[k++] = src[i] + v; v += n; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('country', new THREE.BufferAttribute(own, 1)); g.setIndex(new THREE.BufferAttribute(idx, 1)); return g;
    };
    const regions = parts.filter(p => p.length).map(es => {
      const top = join(es, e => e.top.geometry), side = join(es, e => e.side.geometry), lineOf = e => e.line.geometry.attributes.instanceStart;
      let n = 0; for (const e of es) n += lineOf(e).count;
      const seg = new Float32Array(n * 6), own = new Float32Array(n); let k = 0;
      for (const e of es) { const c = lineOf(e).count; seg.set(lineOf(e).data.array.subarray(0, c * 6), k * 6); own.fill(e.slot, k, k + c); k += c; }
      const line = new LineSegmentsGeometry(); line.setPositions(seg); line.setAttribute('country', new THREE.InstancedBufferAttribute(own, 1));
      side.computeBoundingSphere(); top.computeBoundingSphere();
      const ball = side.boundingSphere.clone().union(top.boundingSphere), r0 = ball.radius;
      top.boundingSphere = side.boundingSphere = line.boundingSphere = ball;      // (one ball for all parts: it grows with the highest country)
      const dir = ball.center.clone().normalize(), p = side.attributes.position.array; let low = 1;
      for (let i = 0; i < p.length; i += 3) low = Math.min(low, (p[i] * dir.x + p[i + 1] * dir.y + p[i + 2] * dir.z) / Math.hypot(p[i], p[i + 1], p[i + 2]));
      const g = new THREE.Group(); g.matrixAutoUpdate = false;
      if (WEAK) line.setDrawRange(6, 6);      // only the two triangles of the line itself, without its round ends (a third of the work)
      const border = new LineSegments2(line, borderMat); border.scale.setScalar(0.99885);
      const land = new THREE.Mesh(top, topMat); land.renderOrder = -0.5;      // the land first: walls and sea behind it need no work any more
      g.add(new THREE.Mesh(side, sideMat), land, border);
      for (const m of g.children) fixedLocalMatrix(m);
      globeRoot.add(g);
      return { es, g, line, ball, r0, dir, reach: Math.acos(Math.max(-1, low)), high: 1, glow: null };
    });
    let on = true;
    return {
      /** hands countries over: at rest -> drawn with their region, active -> drawn on their own */
      sync() {
        let changed = false;
        for (const R of regions) {
          let touched = false;
          for (const e of R.es) {
            const rest = on && e.settled === true && !e.gone, h = rest ? e.scale : 0, k = e.slot * 4;
            if (Math.fround(h) !== state[k]) { state[k] = h; touched = true; }
            if (e.resting !== rest) { e.resting = rest; e.top.visible = e.side.visible = e.line.visible = !rest; if (e.halo2) e.halo2.visible = !rest && baseGlowMat.opacity > 0; }
            e.group.visible = !e.gone && (!rest || !!(e.gold && e.gold[0].visible));
          }
          if (!touched) continue;
          changed = true; R.high = 0;
          for (const e of R.es) R.high = Math.max(R.high, state[e.slot * 4]);
          R.ball.radius = R.r0 + Math.abs(R.high - 1);
        }
        if (changed) stateTex.needsUpdate = true;
        // regions behind the horizon are left out (only while the globe stands still in the middle)
        const still = globeRoot.matrix.equals(IDENT), d = camera.position.length(), cap = Math.acos(Math.min(1, OCEAN_R / d));
        for (const R of regions) R.g.visible = R.high > 0 && !(still && Math.acos(Math.max(-1, Math.min(1, R.dir.dot(camera.position) / d))) > cap + Math.acos(Math.min(1, OCEAN_R / Math.max(1, R.high))) + R.reach + 0.01);
      },
      /** the soft glow of all borders (setting): made when it is switched on for the first time */
      glow(show) {
        if (show && !glowMat) { glowMat = lineBatchMat(baseGlowMat); for (const R of regions) { const m = R.glow = new LineSegments2(R.line, glowMat); m.scale.setScalar(0.99885); m.renderOrder = 1; fixedLocalMatrix(m); R.g.add(m); } }
        for (const R of regions) if (R.glow) R.glow.visible = show;
      },
      /** for comparisons: false = every country is drawn on its own, as before */
      use(v) { on = !!v; }
    };
  })();

  // ---------- camera ----------
  const cam = { T: unit(10, 20), h: OVERVIEW_H, tilt: 0 };
  let spinBoost = 0, spinOver = null, fly = null, idleSpin = true, punchT = PULSE_LEN, punchAmt = 0, shakeLeft = 0, shakeAmp = 0;
  const north = new THREE.Vector3(), back = new THREE.Vector3(), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
  function applyCamera() {
    const T = cam.T;
    north.set(0, 1, 0).addScaledVector(T, -T.y);
    if (north.lengthSq() < 1e-6) north.set(0, 0, -1); else north.normalize();
    back.copy(T).multiplyScalar(Math.cos(cam.tilt)).addScaledVector(north, -Math.sin(cam.tilt)).normalize();
    const h = cam.h * (1 - punchAmt * pulseEnv(punchT));   // small zoom-in while a country pulses
    camera.position.copy(T).addScaledVector(back, h);
    camera.up.copy(north);
    camera.lookAt(T);
    if (shakeLeft > 0) {      // earthquake: the picture jolts, strong at first, then fading
      const k = shakeAmp * Math.min(1, shakeLeft / 0.6);
      camera.rotateZ((Math.random() - 0.5) * k * 1.4); camera.rotateX((Math.random() - 0.5) * k); camera.rotateY((Math.random() - 0.5) * k);
    }
    // light comes from the upper left of the viewer, so the visible side is always lit
    tmp.set(-0.45, 0.55, 0.7).normalize().transformDirection(camera.matrixWorld);
    lightDir.value.copy(tmp);
    sun.position.copy(tmp);
  }
  function slerp(a, b, t, out) {
    const ang = a.angleTo(b);
    if (ang < 1e-4) return out.copy(b);
    const s = Math.sin(ang);
    return out.copy(a).multiplyScalar(Math.sin((1 - t) * ang) / s).addScaledVector(b, Math.sin(t * ang) / s).normalize();
  }
  function flyToPoint(lng, lat, h, tilt, dur) {
    const T1 = unit(lng, Math.max(-78, Math.min(78, lat)));
    const ang = cam.T.angleTo(T1);
    const hop = Math.max(0, Math.min(OVERVIEW_H, ang * 2.4) - Math.max(cam.h, h));   // zoom out in the middle of long flights
    fly = { T0: cam.T.clone(), T1, h0: cam.h, h1: h, tilt0: cam.tilt, tilt1: tilt, hop, t: 0, dur: dur ?? (1.7 + ang * 0.75) };
    idleSpin = false;
  }
  let preloading = false;
  const HALF_W = Math.tan(FOV / 2 * DEG) * (RENDER_W / RENDER_H), HALF_H = Math.tan(FOV / 2 * DEG);
  const MIN_H = 0.085, _bm = new THREE.Matrix4(), _bp = new THREE.Vector3();
  /** camera height at which the whole country fits into the free middle band of the picture */
  function fitHeight(c, tilt) {
    const [hw, hh] = c.ext;
    const needW = hw / (HALF_W * 0.78);                       // left/right margin
    const needH = hh * Math.cos(tilt) / (HALF_H * 0.27);      // only ~57 % of the height is free, and the picture needs room above
    return Math.max(MIN_H, needW, needH);     // small countries: go very close, so they can still be seen rising
  }

  // ---------- winner trophy: the winning country as a golden 3D model in front of the camera ----------
  scene.add(camera);
  // The result screen's 3D parts (dark veil, winner model, flag) live in their own layer in front of everything:
  // it is drawn after the globe with a fresh depth buffer, so the globe can never cover them, however close the camera is.
  const front = new THREE.Scene();      // winner model and flag: copied to the canvas that lies above the texts
  { const l = new THREE.DirectionalLight(0xfff4dc, 2.4); l.position.set(-0.45, 0.55, 0.7); front.add(new THREE.AmbientLight(0xbfd8ff, 1.5), l); }
  const overlay = new THREE.Scene(), ovCam = new THREE.PerspectiveCamera(FOV, RENDER_W / RENDER_H, 0.012, 160);
  { const l = new THREE.DirectionalLight(0xfff4dc, 2.4); l.position.set(-0.45, 0.55, 0.7); overlay.add(new THREE.AmbientLight(0xbfd8ff, 1.5), l); }
  const dimMat = new THREE.MeshBasicMaterial({ color: 0x03040c, transparent: true, opacity: 0, depthWrite: false });
  const dim = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), dimMat); dim.position.z = -0.5; dim.renderOrder = 10; dim.visible = false; overlay.add(dim);
  const raysMat = new THREE.ShaderMaterial({
    uniforms: { time: timeU, power: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv - 0.5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float time; uniform float power; varying vec2 vUv;
      void main() {
        float r = length(vUv) * 2.0, a = atan(vUv.y, vUv.x);
        float rays = pow(abs(sin(a * 7.0 + time * 0.5)), 5.0) * 0.6 + pow(abs(sin(a * 11.0 - time * 0.35)), 9.0) * 0.5;
        float fall = (1.0 - smoothstep(0.12, 1.0, r));
        float core = exp(-r * r * 9.0);
        gl_FragColor = vec4(vec3(1.0, 0.78, 0.25) * (rays * fall + core * 0.9) * power, 1.0);
      }`
  });
  const rays = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), raysMat); rays.renderOrder = 11; rays.visible = false; overlay.add(rays);
  const FRAG_GOLD = /* glsl */`
    varying vec3 vWorldPos;
    void main() {
      vec3 n = normalize(cross(dFdx(vWorldPos), dFdy(vWorldPos)));
      float f = abs(dot(n, normalize(cameraPosition - vWorldPos)));
      vec3 c = mix(vec3(0.45, 0.25, 0.02), vec3(1.0, 0.82, 0.25), smoothstep(0.0, 0.9, f));
      gl_FragColor = vec4(c, 1.0);
    }`;
  let trophy = null, winFlag = null, winToken = 0;
  const TROPHY_LIFT = 0.6, TROPHY_FLY = 1.35;
  const trophyEuler = new THREE.Euler(), trophyQuat = new THREE.Quaternion();
  camera.add(meteor);
  const outBack = t => { const c = 1.70158; t -= 1; return 1 + (c + 1) * t * t * t + c * t * t; };
  const camPos = (xScreen, yScreen, D) => {
    const halfH = Math.tan(FOV / 2 * DEG) * D;
    return { x: (xScreen - 0.5) * 2 * halfH * (RENDER_W / RENDER_H), y: -(yScreen - (0.5 - SAFE_SHIFT)) * 2 * halfH, halfH };
  };
  let leaving = -1;
  /** animated: model and flag spin away and the dark veil lifts, instead of just disappearing */
  function hideTrophy(animated) {
    if (animated === true && (trophy || winFlag)) { if (leaving < 0) leaving = 0; return; }
    leaving = -1;
    winToken++;
    for (const o of [trophy, winFlag]) if (o) { front.remove(o.root); o.dispose.forEach(d => d.dispose()); }
    if (trophy && trophy.hidden) { trophy.hidden.gone = false; trophy.hidden.group.visible = true; }      // the country is back in its place on the globe
    trophy = winFlag = null; dim.visible = false; rays.visible = false; dimMat.opacity = 0;
  }
  /** detailed shape of a small country (only built when it is needed) */
  function hiShape(e) {
    if (!e.hiIndex) return null;
    if (!e.hi) {
      const lg = new LineSegmentsGeometry(); lg.setPositions(sub(geo.f32, e.hiIndex.ln));
      e.hi = { top: e.mk(e.hiIndex.tp, e.hiIndex.ti), side: e.mk(e.hiIndex.sp, e.hiIndex.si), line: lg };
    }
    return e.hi;
  }
  /** the winning country as a golden 3D model. Positions are fractions of the picture (0 = top/left, 1 = bottom/right). */
  function showTrophy(id, yScreen = 0.655, sizeOnScreen = 0.105, xScreen = 0.5) {
    hideTrophy();
    const e = byId.get(id); if (!e) return false;
    const inner = new THREE.Group(), dispose = [], token = winToken;
    // island groups: the model is the main island with its neighbours (centre and size come from the map data)
    const main = e.c.hic && e.c.his && e.hiIndex && !e.city;
    const cdir = main ? unit(e.c.hic[0], e.c.hic[1]) : e.dir.clone();
    const east = new THREE.Vector3(0, 1, 0).cross(cdir).normalize(), nrt = cdir.clone().cross(east).normalize();
    let size, startR = LAND_R * e.scale, hidden = null, topMat = null, lineMat2 = null;
    if (e.city) {                       // Atlantis: the city itself is the trophy
      const city = e.city.clone(); city.visible = true; city.position.set(0, 0, 0); city.quaternion.identity(); city.rotation.x = Math.PI / 2;
      city.traverse(m => { if (m.isMesh) { m.material = m.material.clone(); m.material.transparent = true; m.renderOrder = 12; dispose.push(m.material); } });
      inner.add(city); size = 0.066; startR = OCEAN_R;
    } else {
      size = main ? Math.max(e.c.his, 0.0012) : Math.max(e.c.ext[0], e.c.ext[1], 0.002);
      const shape = hiShape(e) || { top: e.top.geometry, side: e.side.geometry, line: e.line.geometry };
      // slab instead of the deep plug that is used on the globe
      const slabR = 1 - Math.max(0.0005, Math.min(0.05, size * 0.24));
      const slab = shape.side.clone(), pos = slab.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), r = Math.hypot(x, y, z);
        if (r < 0.9) pos.setXYZ(i, x / r * slabR, y / r * slabR, z / r * slabR);
      }
      fitFlag(e);
      // "transparent" only so that the model is drawn after the dark veil: it stays bright while it flies out of the globe
      topMat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG_LAND, transparent: true,
        uniforms: { ...e.uTop, glow: { value: 0.05 }, nightAmt: { value: 0 }, rimAmt: { value: 0 }, flagAmt: { value: 0 }, flagTex: { value: whiteTex }, grain: { value: 7 / size },
          lightDir: { value: cdir.clone().addScaledVector(nrt, 0.35).addScaledVector(east, -0.35).normalize() } } });
      const sideMat = new THREE.ShaderMaterial({ uniforms: { time: timeU, glitter: { value: 1 } }, vertexShader: VERT_PLAIN, fragmentShader: FRAG_LUXGOLD, side: THREE.DoubleSide, transparent: true });
      lineMat2 = new LineMaterial({ color: 0xfff27a, linewidth: 3.2, resolution: res, transparent: true });
      lineMat2.polygonOffset = true; lineMat2.polygonOffsetFactor = -1; lineMat2.polygonOffsetUnits = -40;
      const line = new LineSegments2(shape.line, lineMat2); line.scale.setScalar(0.99885);     // exactly on the surface
      const meshes = [new THREE.Mesh(slab, sideMat), new THREE.Mesh(shape.top, topMat), line];
      meshes.forEach((m, i) => { m.renderOrder = 12 + i; m.frustumCulled = false; });
      inner.add(...meshes);
      // turn the country so that it faces the viewer with north at the top, and move its surface to the origin
      inner.matrixAutoUpdate = false;
      inner.matrix.copy(new THREE.Matrix4().makeTranslation(0, 0, -1).multiply(new THREE.Matrix4().makeBasis(east, nrt, cdir).transpose()));
      dispose.push(slab, topMat, sideMat, lineMat2);
      hidden = e; e.gone = true; e.group.visible = false;        // the real country leaves the globe: a hole stays behind
    }
    const tilt = new THREE.Group(); tilt.add(inner);
    if (!e.city) { const cf = capitalFlag(e.c, size, dispose); if (cf) tilt.add(cf); }
    const root = new THREE.Group(); root.add(tilt);
    const D = 1.85, p = camPos(xScreen, yScreen, D);
    // start exactly where the country sits on the globe (seen from the camera) ...
    camera.updateMatrixWorld();
    const inv = new THREE.Matrix4().copy(camera.matrixWorld).invert();
    const qCam = new THREE.Quaternion().setFromRotationMatrix(inv);
    const P0 = cdir.clone().multiplyScalar(startR).applyMatrix4(inv);
    const N0 = cdir.clone().applyQuaternion(qCam);
    const q0 = qCam.clone().multiply(new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(east, nrt, cdir)));
    root.position.copy(P0); tilt.quaternion.copy(q0);
    rays.position.set(p.x, p.y, -D - 0.4); rays.visible = true; dim.visible = true; raysMat.uniforms.power.value = 0;
    front.add(root);
    // ... and end in front of the camera
    trophy = { root, tilt, dispose, hidden, topMat, lineMat2, P0, N0, q0, PF: new THREE.Vector3(p.x, p.y, -D), lift: P0.length() * 0.07,
      scale: sizeOnScreen * 2 * p.halfH / size, baseSize: size, t: 0, flagAt: -1 };
    updateTrophy(0);
    return true;
  }

  // ---------- the winner's flag: real cloth that waves in the wind, on a golden pole ----------
  const VERT_FLAG = /* glsl */`
    uniform float time;
    varying vec2 vUv;
    varying vec3 vView;
    void main() {
      vUv = uv;
      vec3 p = position;
      float x = uv.x, y = uv.y, t = time, a = x * (0.30 + 0.70 * x);      // fixed at the pole, moves more and more towards the free end
      float gust = 0.72 + 0.28 * sin(t * 0.8) * sin(t * 0.31 + 1.0) + 0.10 * sin(t * 2.3);
      float w = sin(x * 7.5 - t * 5.4 + y * 1.8) + 0.45 * sin(x * 13.0 - t * 8.3 - y * 3.1) + 0.75 * sin(x * 3.1 - t * 2.4 + y * 0.9)
              + 0.20 * x * sin(x * 21.0 - t * 12.5 + y * 5.0) + 0.30 * sin((x + y) * 9.0 - t * 6.5);
      p.z += w * 0.056 * a * gust;
      p.z += sin(y * 16.0 - t * 15.0) * 0.022 * pow(x, 4.0) * gust;                         // the free edge flutters
      p.y += sin(x * 5.5 - t * 3.4) * 0.018 * a - x * x * 0.06 * (1.0 - 0.55 * gust) + sin(x * 11.0 - t * 7.0 + y * 4.0) * 0.006 * a;
      p.x -= a * 0.04 * (1.0 + 0.5 * sin(x * 7.5 - t * 5.4)) + x * 0.03 * (1.0 - gust);      // folds pull the cloth together
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      vView = mv.xyz;
      gl_Position = projectionMatrix * mv;
    }`;
  const FRAG_FLAG = /* glsl */`
    uniform sampler2D map;
    uniform float time;
    varying vec2 vUv;
    varying vec3 vView;
    void main() {
      vec3 c = texture2D(map, vUv).rgb;
      // richly worked golden border: braid, bead lines and small gems
      float dx = min(vUv.x, 1.0 - vUv.x), dy = min(vUv.y, 1.0 - vUv.y) * 0.75, d = min(dx, dy);
      float along = dx < dy ? vUv.y * 0.75 : vUv.x, shine = 0.0;
      if (d < 0.052) {
        float braid = 0.5 + 0.5 * sin(along * 150.0 + sin(d * 130.0) * 2.2);
        vec3 gold = mix(vec3(0.50, 0.29, 0.03), vec3(1.0, 0.83, 0.30), braid);
        gold = mix(gold, vec3(1.0, 0.96, 0.72), smoothstep(0.005, 0.0, abs(d - 0.006)) + smoothstep(0.004, 0.0, abs(d - 0.047)));
        float gem = smoothstep(0.011, 0.007, length(vec2((fract(along * 9.0) - 0.5) / 9.0, d - 0.026)));
        float tw = 0.75 + 0.6 * pow(0.5 + 0.5 * sin(time * 5.0 + floor(along * 9.0) * 2.4), 4.0);
        c = mix(gold, vec3(0.70, 0.93, 1.0) * tw, gem);
        shine = 0.5;
      }
      // light: the real shape of the folds decides what is bright and what lies in shadow
      vec3 n = normalize(cross(dFdx(vView), dFdy(vView)));
      if (n.z < 0.0) n = -n;
      vec3 L = normalize(vec3(-0.45, 0.55, 0.70)), V = normalize(-vView);
      float diff = dot(n, L);
      c *= 0.42 + 0.80 * smoothstep(-0.25, 0.95, diff);
      c += pow(max(dot(reflect(-L, n), V), 0.0), 22.0) * (0.16 + shine);          // silky highlight
      c *= 0.93 + 0.07 * sin(vUv.x * 900.0) * sin(vUv.y * 680.0);                 // weave of the fabric
      c *= 0.97 + 0.03 * sin(vUv.y * 160.0 + vUv.x * 30.0);                       // fine ribs
      c *= gl_FrontFacing ? 1.0 : 0.80;
      gl_FragColor = vec4(c, 1.0);
    }`;
  const VERT_PLAIN = 'varying vec2 vUv; varying vec3 vView; void main() { vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vView = mv.xyz; gl_Position = projectionMatrix * mv; }';
  const FRAG_LUXGOLD = /* glsl */`
    uniform float time;
    uniform float glitter;
    varying vec3 vView;
    void main() {
      vec3 n = normalize(cross(dFdx(vView), dFdy(vView))), V = normalize(-vView);
      float f = abs(dot(n, V));
      vec3 c = mix(vec3(0.36, 0.19, 0.01), vec3(1.0, 0.80, 0.24), smoothstep(0.0, 0.85, f));
      if (glitter > 0.0) {      // like gold in an advert: a band of light sweeps over it and single points flash
        float sweep = smoothstep(0.80, 1.0, sin(vView.x * 5.0 - vView.y * 3.0 - time * 2.6));
        float stars = pow(max(0.0, sin(vView.x * 61.0 + time * 4.1) * sin(vView.y * 67.0 - time * 3.3) * sin(vView.z * 53.0 + time * 2.7)), 5.0);
        c = c * (1.0 + 0.25 * sin(time * 3.0 + vView.x * 8.0)) + vec3(1.0, 0.93, 0.70) * (sweep * 0.75 + stars * 2.6);
      }
      c += vec3(1.0, 0.95, 0.75) * pow(f, 14.0) * 0.55;                                  // polished highlight
      c += vec3(1.0, 0.9, 0.6) * smoothstep(0.93, 1.0, sin(vView.y * 9.0 + vView.x * 4.0 - time * 2.2)) * 0.45;   // a glint runs along the staff
      gl_FragColor = vec4(c, 1.0);
    }`;
  const FRAG_GEM = /* glsl */`
    uniform float time; uniform float seed;
    varying vec3 vView;
    void main() {
      vec3 n = normalize(cross(dFdx(vView), dFdy(vView))), V = normalize(-vView);
      float f = abs(dot(n, V));
      float fire = pow(0.5 + 0.5 * sin(time * 5.5 + seed * 7.0 + dot(n, vec3(12.9, 78.2, 37.7))), 6.0);      // every facet flashes on its own
      vec3 c = mix(vec3(0.25, 0.62, 1.0), vec3(1.0), pow(f, 2.5)) + fire * vec3(1.0, 0.95, 1.0);
      c += 0.25 * vec3(sin(seed + n.x * 9.0), sin(seed + n.y * 9.0 + 2.0), sin(seed + n.z * 9.0 + 4.0));       // rainbow fire
      gl_FragColor = vec4(c, 1.0);
    }`;
  const FRAG_GLINT = /* glsl */`
    uniform float time; uniform float seed;
    varying vec2 vUv;
    void main() {
      vec2 d = vUv - 0.5;
      float star = max(0.0, 1.0 - abs(d.x) * 34.0) * max(0.0, 1.0 - abs(d.y) * 2.1) + max(0.0, 1.0 - abs(d.y) * 34.0) * max(0.0, 1.0 - abs(d.x) * 2.1);
      float core = pow(max(0.0, 1.0 - length(d) * 5.0), 2.0);
      float tw = pow(max(0.0, sin(time * (2.2 + fract(seed) * 2.0) + seed * 9.0)), 10.0);
      gl_FragColor = vec4(vec3(0.9, 0.97, 1.0), clamp((star + core) * tw, 0.0, 1.0));     // alpha carries the brightness: nothing is drawn where the glint is dark
    }`;
  /** a precious staff: turned gold with rings, a spiral ornament, diamonds that sparkle and a big diamond on top */
  function buildPole(dispose) {
    const g = new THREE.Group(), X = -0.018;
    const gold = new THREE.ShaderMaterial({ uniforms: { time: timeU, glitter: { value: 0 } }, vertexShader: VERT_PLAIN, fragmentShader: FRAG_LUXGOLD, transparent: true });
    dispose.push(gold);
    const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); dispose.push(geo); return m; };
    const prof = [[0, -0.985], [0.050, -0.985], [0.056, -0.955], [0.034, -0.935], [0.040, -0.915], [0.020, -0.895]];
    const rings = [];
    for (let y = -0.80; y < 0.40; y += 0.172) { rings.push(y); prof.push([0.0155, y - 0.028], [0.022, y - 0.02], [0.029, y - 0.008], [0.029, y + 0.008], [0.022, y + 0.02], [0.0155, y + 0.028]); }
    prof.push([0.0155, 0.40], [0.030, 0.415], [0.036, 0.432], [0.024, 0.448], [0.030, 0.462], [0.012, 0.476], [0, 0.476]);
    add(new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 28), gold, X, 0, 0);
    class Helix extends THREE.Curve { getPoint(t, o = new THREE.Vector3()) { const a = t * Math.PI * 2 * 11; return o.set(Math.cos(a) * 0.0195, -0.88 + t * 1.27, Math.sin(a) * 0.0195); } }
    add(new THREE.TubeGeometry(new Helix(), 360, 0.0042, 5, false), gold, X, 0, 0);                      // spiral ornament
    add(new THREE.SphereGeometry(0.043, 22, 14), gold, X, 0.515, 0);                                    // golden ball
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; add(new THREE.ConeGeometry(0.009, 0.05, 6), gold, X + Math.cos(a) * 0.03, 0.56, Math.sin(a) * 0.03).rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5); }   // little crown
    const gems = [], glints = [];
    const gem = (size, x, y, z, seed) => {
      const mat = new THREE.ShaderMaterial({ uniforms: { time: timeU, seed: { value: seed } }, vertexShader: VERT_PLAIN, fragmentShader: FRAG_GEM, transparent: true });
      const m = add(new THREE.OctahedronGeometry(size, 0), mat, x, y, z); m.scale.y = 1.35; gems.push(m); dispose.push(mat);
      const gm = new THREE.ShaderMaterial({ uniforms: { time: timeU, seed: { value: seed * 1.37 + 0.3 } }, vertexShader: VERT_PLAIN, fragmentShader: FRAG_GLINT, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false });
      const gl = add(new THREE.PlaneGeometry(size * 9, size * 9), gm, x, y, z + size * 1.5); gl.renderOrder = 20; glints.push(gl); dispose.push(gm);
    };
    rings.forEach((y, i) => { gem(0.0135, X, y, 0.031, i + 1); gem(0.0135, X, y, -0.031, i + 11); });
    gem(0.05, X, 0.625, 0, 42);        // the big diamond on top
    gem(0.02, X, -0.945, 0.05, 77);
    return { group: g, gems };
  }
  /** a small flag on the winner model that carries the name of the capital; it stands on the country and waves */
  function capitalFlag(c, size, dispose) {
    const name = String(c.capital || '').replace(/\s+/g, ' ').trim().toUpperCase();
    if (!name) return null;
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 768; const g2 = cv.getContext('2d');
    const gr = g2.createLinearGradient(0, 0, 0, 768); gr.addColorStop(0, '#1c2c66'); gr.addColorStop(1, '#0a1233'); g2.fillStyle = gr; g2.fillRect(0, 0, 1024, 768);
    g2.strokeStyle = '#ffd84a'; g2.lineWidth = 30; g2.strokeRect(15, 15, 994, 738); g2.strokeStyle = '#b77400'; g2.lineWidth = 8; g2.strokeRect(46, 46, 932, 676);
    g2.textAlign = 'center'; g2.textBaseline = 'middle'; g2.fillStyle = '#ffd84a'; g2.font = '800 86px "Segoe UI"'; g2.fillText('\u2605  CAPITAL  \u2605', 512, 200);
    let fs = 240; const fit = () => { g2.font = `900 ${fs}px "Segoe UI"`; }; fit(); while (g2.measureText(name).width > 880 && fs > 60) { fs -= 8; fit(); }
    g2.lineJoin = 'round'; g2.lineWidth = Math.max(8, fs * 0.09); g2.strokeStyle = '#000000'; g2.strokeText(name, 512, 470); g2.fillStyle = '#ffffff'; g2.fillText(name, 512, 470);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.NoColorSpace; tex.anisotropy = 8;
    const geo = new THREE.PlaneGeometry(1, 0.75, 60, 30); geo.translate(0.5, 0, 0);
    const mat = new THREE.ShaderMaterial({ uniforms: { map: { value: tex }, time: timeU }, vertexShader: VERT_FLAG, fragmentShader: FRAG_FLAG, side: THREE.DoubleSide, transparent: true });
    const gold = new THREE.ShaderMaterial({ uniforms: { time: timeU, glitter: { value: 1 } }, vertexShader: VERT_PLAIN, fragmentShader: FRAG_LUXGOLD, transparent: true });
    const poleGeo = new THREE.CylinderGeometry(0.022, 0.03, 1.36, 12), ballGeo = new THREE.SphereGeometry(0.05, 14, 10);
    dispose.push(tex, geo, mat, gold, poleGeo, ballGeo);
    const grp = new THREE.Group(), cloth = new THREE.Mesh(geo, mat), pole = new THREE.Mesh(poleGeo, gold), ball = new THREE.Mesh(ballGeo, gold);
    cloth.position.y = 1.3 - 0.375; pole.position.y = 0.68; ball.position.y = 1.39;
    for (const m of [cloth, pole, ball]) { m.renderOrder = 16; m.frustumCulled = false; grp.add(m); }
    grp.rotation.x = Math.PI / 2;          // stands up on the country (its normal is +z here)
    grp.scale.setScalar(size * 0.72);
    return grp;
  }
  /** xScreen = position of the pole, yScreen = middle of the cloth, widthScreen = cloth width as a fraction of the picture HEIGHT */
  function showFlag(id, xScreen = 0.09, yScreen = 0.655, widthScreen = 0.21) {
    const e = byId.get(id); if (!e) return;
    const token = winToken;
    flagTexture(e.c, 1024).then(tex => {
      if (!tex || token !== winToken) return;     // the result screen is already gone
      const dispose = [];
      const geo = new THREE.PlaneGeometry(1, 0.75, 110, 56); geo.translate(0.5, 0, 0);
      const mat = new THREE.ShaderMaterial({ uniforms: { map: { value: tex }, time: timeU }, vertexShader: VERT_FLAG, fragmentShader: FRAG_FLAG, side: THREE.DoubleSide, transparent: true });
      dispose.push(geo, mat);
      const pole = buildPole(dispose);
      const root = new THREE.Group(); root.add(pole.group, new THREE.Mesh(geo, mat));
      const D = 2.0, p = camPos(xScreen, yScreen, D);
      root.position.set(p.x, p.y, -D);
      front.add(root);
      winFlag = { root, dispose, gems: pole.gems, scale: widthScreen * 2 * p.halfH, t: 0 };
    });
  }
  function updateTrophy(dt) {
    const sm = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
    let gone = 0;
    if (leaving >= 0) { leaving += dt; gone = sm(leaving / 0.7); if (leaving >= 0.7) { hideTrophy(); return; } }
    const shrink = (1 - gone) * (1 - gone);
    if (winFlag) {
      const t = (winFlag.t += dt), appear = t < 0.8 ? outBack(Math.min(1, t / 0.8)) : 1;
      winFlag.root.scale.setScalar(winFlag.scale * Math.max(0.001, appear * shrink));
      winFlag.root.rotation.z = 0.018 * Math.sin(t * 1.1) - gone * 1.2;
      for (const g of winFlag.gems) g.rotation.y += dt * 1.6;
    }
    if (!trophy) { dimMat.opacity *= 1 - gone; return; }
    // 1. the country lifts out of the globe, 2. it flies to its place and grows, 3. it floats there
    const T = trophy, t = (T.t += dt);
    const lift = sm(t / TROPHY_LIFT), e = easeInOut(Math.max(0, Math.min(1, (t - TROPHY_LIFT * 0.75) / TROPHY_FLY)));
    tmp.copy(T.P0).addScaledVector(T.N0, T.lift * lift);
    T.root.position.lerpVectors(tmp, T.PF, e);
    T.root.position.y += 0.012 * Math.sin(t * 2.1) * e;
    T.root.scale.setScalar(Math.exp(Math.log(1 + 0.12 * lift) * (1 - e) + Math.log(T.scale) * e) * Math.max(0.001, shrink));
    trophyEuler.set(-0.85 + 0.07 * Math.sin(t * 1.3), Math.sin(t * 0.7) * 0.5 + gone * 7, 0);
    T.tilt.quaternion.copy(T.q0).slerp(trophyQuat.setFromEuler(trophyEuler), e);
    if (T.lineMat2) T.lineMat2.color.setHSL((timeU.value * 0.3) % 1, 1, 0.66);
    dimMat.opacity = 0.80 * sm((t - 0.25) / 0.9) * (1 - gone);
    raysMat.uniforms.power.value = sm((t - TROPHY_LIFT - TROPHY_FLY * 0.6) / 0.7) * (0.85 + 0.15 * Math.sin(t * 3.0)) * (1 - gone);
  }

  // ---------- country names on the globe: flag + English name in the middle of each country ----------
  // A name is shown as soon as the country is big enough in the picture to hold it.
  const LBL_H = 0.0105;     // height of a label as a fraction of the picture (about 1.8 %)
  let labelsOn = true, labelHide = false;      // labelHide: the names stay away while the globe is sucked in
  function makeLabel(e) {
    const c = e.c, cv = document.createElement('canvas'), g = cv.getContext('2d'), FONT = '800 44px "Segoe UI"';
    g.font = FONT;
    cv.width = Math.ceil(g.measureText(c.name).width) + 92; cv.height = 64;
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.NoColorSpace; tex.anisotropy = 4;
    const draw = img => {
      g.clearRect(0, 0, cv.width, cv.height);
      if (img) { g.fillStyle = '#081022'; g.fillRect(4, 9, 64, 46); try { g.filter = 'saturate(1.9) contrast(1.18)'; } catch (e) { /* */ } g.drawImage(img, 7, 12, 58, 40); try { g.filter = 'none'; } catch (e) { /* */ } }
      else if (c.fun) { g.font = '40px "Segoe UI Emoji"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(c.id === 'XAT' ? '\u{1F531}' : '\u{1F43E}', 36, 34); }
      g.font = FONT; g.textAlign = 'left'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      g.lineWidth = 9; g.strokeStyle = '#081022'; g.strokeText(c.name, 78, 34);
      g.fillStyle = '#ffffff'; g.fillText(c.name, 78, 34);
      tex.needsUpdate = true;
    };
    draw(null);
    if (c.iso2 && !c.fun) { const img = new Image(); img.onload = () => draw(img); img.src = 'node_modules/flag-icons/flags/4x3/' + c.iso2.toLowerCase() + '.svg'; }
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0, depthTest: false, depthWrite: false, sizeAttenuation: false });
    const sp = new THREE.Sprite(mat); sp.renderOrder = 3; sp.visible = false;      // the names stick to the ground: everything above the ground (clouds, monsters, satellites ...) is drawn over them
    sp.scale.set(LBL_H * cv.width / cv.height, LBL_H, 1);
    const lp = c.label && !c.fun ? c.label : c.center;
    scene.add(sp);
    return { sp, mat, dir: unit(lp[0], lp[1]), w: LBL_H * cv.width / cv.height };
  }
  const FOCUS_SIZE = 3.0, lbA = new THREE.Vector3(), lbB = new THREE.Vector3();
  function updateLabels(dt) {
    const k = 1 - Math.exp(-dt * 7), camLen = camera.position.length();
    for (const e of byId.values()) {
      let want = 0, size = 1;
      if (!trophy && !labelHide && (labelsOn || e.focus)) {
        const lp = e.c.label && !e.c.fun ? e.c.label : e.c.center;
        const d = e.labelDir || (e.labelDir = unit(lp[0], lp[1]));
        const facing = (camera.position.x * d.x + camera.position.y * d.y + camera.position.z * d.z) / camLen;
        if (facing > 0.45) {
          if (e.focus) { want = 1; size = FOCUS_SIZE; }
          else if (!e.city) {
            const dist = tmp2.copy(d).multiplyScalar(e.scale).distanceTo(camera.position);
            const w = e.label ? e.label.w : LBL_H * (e.c.name.length * 0.42 + 1.5);
            if (2 * e.c.ext[0] / dist > w * 0.9 && 2 * e.c.ext[1] / dist > LBL_H * 1.6) want = 0.96;
          }
        }
      }
      if (!e.label) { if (!want) continue; e.label = makeLabel(e); e.label.s = 1; e.label.v = 0; }
      const L = e.label, o = L.mat.opacity + (want - L.mat.opacity) * k;
      L.mat.opacity = o; L.sp.visible = o > 0.02;
      if (!L.sp.visible) { L.s = 1; L.v = 0; continue; }
      // a little spring: the name jumps out, overshoots and settles; while in focus it keeps swaying
      size = Math.min(size, 0.25 / L.w);
      L.v += (size - L.s) * 120 * dt; L.v *= Math.exp(-11 * dt); L.s += L.v * dt;
      const big = Math.max(0, Math.min(1, (L.s - 1) / (FOCUS_SIZE - 1))), t = timeU.value;
      const s = Math.max(0.2, L.s) * (1 + big * 0.045 * Math.sin(t * 3.1));
      L.sp.scale.set(L.w * s, LBL_H * s, 1);
      L.mat.rotation = big * 0.035 * Math.sin(t * 2.3);
      L.sp.renderOrder = e.focus ? 7 : 6;
      L.sp.position.copy(L.dir).multiplyScalar(e.scale + 0.002);
      if (big > 0.01) L.sp.position.addScaledVector(camera.up, big * 0.004 * cam.h * Math.sin(t * 2.0));
    }
  }

  // ---------- clouds in the shape of animals and symbols ----------
  let shapeCloudsOn = false;
  const shapeTex = (() => {
    const draw = {
      heart: g => { g.moveTo(128, 214); g.bezierCurveTo(20, 130, 36, 40, 100, 52); g.bezierCurveTo(116, 56, 124, 66, 128, 78); g.bezierCurveTo(132, 66, 140, 56, 156, 52); g.bezierCurveTo(220, 40, 236, 130, 128, 214); },
      star: g => { for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 52 : 112; g.lineTo(128 + Math.cos(a) * r, 132 + Math.sin(a) * r); } g.closePath(); },
      cat: g => { g.arc(128, 150, 72, 0, 6.3); g.moveTo(64, 120); g.lineTo(60, 44); g.lineTo(112, 88); g.moveTo(192, 120); g.lineTo(196, 44); g.lineTo(144, 88); },
      rabbit: g => { g.ellipse(128, 168, 66, 58, 0, 0, 6.3); g.moveTo(92, 130); g.ellipse(96, 66, 20, 62, -0.12, 0, 6.3); g.moveTo(160, 130); g.ellipse(160, 66, 20, 62, 0.12, 0, 6.3); },
      fish: g => { g.ellipse(112, 128, 84, 50, 0, 0, 6.3); g.moveTo(180, 128); g.lineTo(240, 78); g.lineTo(240, 178); g.closePath(); },
      smiley: g => { g.arc(128, 128, 98, 0, 6.3); },
      moon: g => { g.arc(128, 128, 98, 0.6, 5.7); g.arc(168, 118, 78, 5.2, 1.0, true); g.closePath(); },
      paw: g => { g.ellipse(128, 168, 56, 46, 0, 0, 6.3); for (const [x, y] of [[62, 108], [102, 70], [154, 70], [194, 108]]) { g.moveTo(x + 24, y); g.ellipse(x, y, 24, 32, 0, 0, 6.3); } }
    };
    const out = [];
    for (const [name, fn] of Object.entries(draw)) {
      const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d');
      const path = new Path2D(); fn(path);
      // puffs inside the shape, so that the edge gets bumpy like a cloud
      for (let i = 0; i < 260; i++) {
        const x = 20 + Math.random() * 216, y = 20 + Math.random() * 216;
        if (!g.isPointInPath(path, x, y)) continue;
        const r = 12 + Math.random() * 16, gr = g.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill();
      }
      g.globalCompositeOperation = 'destination-out';      // faces: eyes and mouth are holes
      if (name === 'smiley') { for (const x of [92, 164]) { g.beginPath(); g.ellipse(x, 100, 13, 20, 0, 0, 6.3); g.fill(); } g.lineWidth = 14; g.lineCap = 'round'; g.beginPath(); g.arc(128, 128, 56, 0.35, Math.PI - 0.35); g.stroke(); }
      if (name === 'cat') { for (const x of [104, 152]) { g.beginPath(); g.ellipse(x, 142, 8, 13, 0, 0, 6.3); g.fill(); } }
      g.globalCompositeOperation = 'source-over';
      const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.NoColorSpace; out.push(tx);
    }
    return out;
  })();
  // the cloud pictures: every file cloud_<name>.png of the extras folder is one cloud (the user can change, delete and add them in the picture editor). Every cloud exists exactly once on the globe.
  // Until the pictures are loaded (or when there is no list), the eight drawn clouds above are used.
  const DEFAULT_CLOUDS = ['heart', 'star', 'cat', 'rabbit', 'fish', 'smiley', 'moon', 'paw'];
  const shapeClouds = [], cloudOffSet = new Set(); let cloudScale = {}, shapeActive = 4, cloudMul = 1, cloudLoadNo = 0;
  async function loadCloudPics() {
    const no = ++cloudLoadNo; let names = DEFAULT_CLOUDS.slice(), real = false;
    if (window.api && window.api.cloudList) { try { const l = await window.api.cloudList(); if (Array.isArray(l)) { names = l; real = true; } } catch (e) { /* the default list stays */ } }
    const items = [];
    for (let i = 0; i < names.length && i < 30; i++) {
      const name = names[i]; let tex = null, asp = 1;
      try {
        const u = window.api && window.api.extraGet ? await window.api.extraGet('cloud_' + name) : null;
        if (u) { const im = new Image(); im.src = u; await im.decode(); const c = document.createElement('canvas'), k = Math.min(1, 512 / Math.max(im.naturalWidth, im.naturalHeight)); c.width = Math.max(8, Math.round(im.naturalWidth * k)); c.height = Math.max(8, Math.round(im.naturalHeight * k)); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); tex = new THREE.CanvasTexture(c); asp = c.width / c.height; }
      } catch (e) { /* the drawn cloud stays */ }
      if (!tex) { const di = DEFAULT_CLOUDS.indexOf(name); if (di < 0) continue; tex = shapeTex[di]; }
      items.push({ name, tex, asp });
    }
    if (no !== cloudLoadNo) return;
    for (const c of shapeClouds) { globeRoot.remove(c.m); c.m.material.dispose(); if (c.own) c.m.material.map && c.m.material.map.dispose(); }
    shapeClouds.length = 0;
    items.forEach((it, i) => {
      it.tex.colorSpace = THREE.NoColorSpace;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: it.tex, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, color: 0xf2f7ff }));
      m.renderOrder = 4; m.visible = false; globeRoot.add(m);
      // the places are spread by the golden angle: whatever number of clouds is shown, they stand far apart (all of them drift east at the same speed, so the distances stay)
      shapeClouds.push({ m, name: it.name, asp: it.asp, own: DEFAULT_CLOUDS.indexOf(it.name) < 0, lng: 0, lat: 0, jit: (Math.random() - 0.5) * 14, jlat: (Math.random() - 0.5) * 8, base: 0.34 + Math.random() * 0.08, rot: (Math.random() - 0.5) * 0.7, t: Math.random() * 20 });
    });
  }
  function setCloudOff(list) { cloudOffSet.clear(); for (const n of list || []) cloudOffSet.add(String(n).replace(/^cloud_/, '')); }
  function setCloudScales(map) { cloudScale = {}; for (const [k, v] of Object.entries(map || {})) if (/^cloud_/.test(k)) cloudScale[k.slice(6)] = +v || 1; }
  loadCloudPics();
  const upN = new THREE.Vector3(0, 1, 0), CLOUD_LATS = [-18, 26, -4, 36, -32];
  let cloudMaster = Math.random() * 360;
  function updateShapeClouds(dt) {
    const zoom = Math.max(0, Math.min(1, (cam.h - 2.0) / 2.5));
    cloudMaster += dt * 1.6;      // slow drift to the east (all clouds together, so their distances stay)
    // at most five clouds at the same time, evenly spread round the globe (at least 72 degrees apart) and on different latitudes
    const act = shapeClouds.filter(c => !cloudOffSet.has(c.name)).slice(0, Math.min(shapeActive, 5));
    act.forEach((c, i) => { c.lng = cloudMaster + (i / act.length) * 360 + c.jit; c.lat = CLOUD_LATS[i % CLOUD_LATS.length] + c.jlat; });
    for (const c of shapeClouds) {
      if (!act.includes(c)) { c.m.visible = false; continue; }
      c.t += dt;
      const dir = unit(c.lng, c.lat), facing = dir.dot(tmp.copy(camera.position).normalize());
      const vis = shapeCloudsOn && zoom > 0.02 && facing > 0.25;
      c.m.visible = vis; if (!vis) continue;
      c.m.position.copy(dir).multiplyScalar(1.028);
      tmp2.copy(upN).addScaledVector(dir, -dir.y).normalize();
      c.m.up.copy(tmp2); c.m.lookAt(tmp.copy(dir).multiplyScalar(2)); c.m.rotateZ(c.rot);
      { const as = c.asp || 1, sz = c.base * (cloudScale[c.name] || 1); c.m.scale.set(sz * (as >= 1 ? 1 : as), sz * (as >= 1 ? 1 / as : 1), 1); }
      c.m.material.opacity = 0.82 * Math.min(1, (facing - 0.25) * 4) * zoom * (0.9 + 0.1 * Math.sin(c.t));
    }
  }
  // ---------- things that make the world livelier (switched on in the settings) ----------
  // moon
  const moon = new THREE.Mesh(new THREE.SphereGeometry(0.15, 40, 28), new THREE.ShaderMaterial({ uniforms: { lightDir }, vertexShader: VERT,
    fragmentShader: `${GLSL_COMMON} ${GLSL_NOISE}
      void main() { vec3 n = normalize(vDir); float cr = fbm(n * 5.0) * 0.6 + fbm(n * 14.0) * 0.4;
        vec3 c = mix(vec3(0.52, 0.53, 0.58), vec3(0.93, 0.92, 0.88), smoothstep(0.35, 0.65, cr)); c *= 0.9 - 0.25 * smoothstep(0.62, 0.7, fbm(n * 3.0 + 9.0));
        gl_FragColor = vec4(c * toon(normalize(vWorldPos - cameraPosition * 0.0 + vDir)), 1.0); }` }));
  moon.visible = false; scene.add(moon);
  // planes and satellites: each one circles the globe on its own tilted orbit
  const orbiters = [];
  const trailMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec2 vUv; void main() { gl_FragColor = vec4(1.0, 1.0, 1.0, (1.0 - vUv.x) * (1.0 - abs(vUv.y - 0.5) * 2.0) * 0.75); }' });
  const planeMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  function makePlane(R = 1.125, sz = 0.011, tLen = 0.2, tW = 0.0022) {      // high above everything: a country that rises can never get over a plane
    const g = new THREE.Group();
    const body = new THREE.BufferGeometry();     // small arrow with wings, lying flat above the ground, nose towards -Z
    body.setAttribute('position', new THREE.Float32BufferAttribute([R, 0, -sz, R, sz * 0.16, sz, R, -sz * 0.16, sz,   R, 0, -sz * 0.15, R, sz * 0.9, sz * 0.45, R, -sz * 0.9, sz * 0.45,   R, 0, sz * 0.55, R, sz * 0.4, sz, R, -sz * 0.4, sz], 3));
    const N = 26, pos = [], uv = [], idx = [];
    for (let i = 0; i <= N; i++) { const b = i / N * tLen, w = tW * (1 + i / N * 2.5); pos.push(R * Math.cos(b), w, R * Math.sin(b) + sz, R * Math.cos(b), -w, R * Math.sin(b) + sz); uv.push(i / N, 0, i / N, 1); if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    const trail = new THREE.BufferGeometry(); trail.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); trail.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); trail.setIndex(idx);
    g.add(new THREE.Mesh(trail, trailMat), new THREE.Mesh(body, planeMat));
    return g;
  }
  // satellites: the picture "satellite" (changeable in the settings) as a little sprite that always faces the camera
  let satTex = null, satAsp = 2; const satSprites = [];
  async function loadSat() {
    try {
      const u = window.api && window.api.extraGet ? await window.api.extraGet('satellite') : null; if (!u) return;
      const im = new Image(); im.src = u; await im.decode(); const c = document.createElement('canvas'); c.height = 256; c.width = Math.max(64, Math.round(256 * im.naturalWidth / Math.max(1, im.naturalHeight))); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      satAsp = c.width / c.height; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; satTex = t;
      for (const s of satSprites) { s.material.map = t; s.material.needsUpdate = true; s.scale.set(0.085 * satAsp / 2 * 2, 0.085, 1); s.visible = true; }
    } catch (e) { /* no picture: the satellites stay invisible */ }
  }
  loadSat();
  function makeSat() {
    const g = new THREE.Group(), R = 1.13 + Math.random() * 0.13, m = new THREE.Group();
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: satTex, transparent: true, depthWrite: false })); sp.scale.set(0.085 * satAsp, 0.085, 1); sp.visible = !!satTex; satSprites.push(sp); m.add(sp);
    m.position.x = R; g.add(m);
    return g;
  }
  function setOrbiters(kind, on, count, make, speed) {
    const have = orbiters.filter(o => o.kind === kind);
    if (on && !have.length) for (let i = 0; i < count; i++) {
      const g = make(), q0 = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.random() * 6.3, Math.random() * 6.3, Math.random() * 6.3));
      g.traverse(m => { if (m.material) { for (const mt of [].concat(m.material)) mt.transparent = true; } m.renderOrder = 30; });      // drawn after the country names: a name never shines through a plane, ship or satellite
      scene.add(g); orbiters.push({ kind, on: true, g, q0, a: Math.random() * 6.3, sp: speed * (0.7 + Math.random() * 0.6) * (Math.random() < 0.5 ? 1 : 1) });
    }
    for (const o of orbiters) if (o.kind === kind) o.on = on;
  }
  const qy = new THREE.Quaternion(), YAX = new THREE.Vector3(0, 1, 0);
  // the moon's orbit (one place for it: the moon and the Death Star that is made out of it both use it)
  let stageClear = false;      // the maw is a big head in front of the globe: planes, satellites and the moon are switched off at once (the game calls this while the screen is black) and stay off until the maw is gone
  let moonAng = 0, moonSpeed = 1, moonWait = null, fleetActive = false;      // fleetActive: the satellites stand around the globe for the Death Star
  const moonPos = (out, a = moonAng) => out.set(Math.cos(a) * 1.4, 0.8 + 0.22 * Math.sin(a * 0.6), Math.sin(a) * 1.9);
  const mvA = new THREE.Vector3(), mvB = new THREE.Vector3(), mvC = new THREE.Vector3();
  /** is the moon on the screen and not behind the globe? */
  function moonInView() {
    if (!extras.moon || cam.h <= 5.6) return false;
    moonPos(mvA); mvB.copy(camera.position).normalize(); const dot = mvA.dot(mvB), perp2 = mvA.lengthSq() - dot * dot;
    if (dot < 0 && perp2 < 1.25) return false;      // behind the globe
    mvC.copy(mvA).project(camera); return Math.abs(mvC.x) < 0.85 && Math.abs(mvC.y) < 0.85;
  }
  // polar lights: two glowing curtains around the poles
  const auroras = [1, -1].map(sgn => {
    const lat = 69 * DEG, geoA = new THREE.CylinderGeometry(Math.cos(lat - 0.03) * 1.075, Math.cos(lat) * 1.012, 0.1, 120, 1, true);
    const m = new THREE.Mesh(geoA, new THREE.ShaderMaterial({ uniforms: { time: timeU, flip: { value: sgn } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true,
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float time; uniform float flip; varying vec2 vUv;
        void main() {
          float x = vUv.x * 6.28318, y = flip > 0.0 ? vUv.y : 1.0 - vUv.y;
          float cur = 0.5 + 0.5 * sin(x * 9.0 + time * 0.7 + sin(x * 3.0 - time * 0.4) * 2.0);
          cur *= 0.55 + 0.45 * sin(x * 31.0 - time * 1.9 + sin(x * 5.0) * 3.0);
          float rays = 0.7 + 0.3 * sin(x * 170.0 + time * 3.0);
          float a = pow(max(cur, 0.0), 1.6) * rays * smoothstep(0.0, 0.12, y) * pow(1.0 - y, 1.3);
          vec3 c = mix(vec3(0.15, 1.0, 0.45), vec3(0.65, 0.25, 1.0), smoothstep(0.25, 0.95, y));
          gl_FragColor = vec4(c * a * 1.25, 1.0);
        }` }));
    if (sgn < 0) m.rotation.x = Math.PI;
    m.position.y = sgn * Math.sin(lat) * 1.045; m.visible = false; m.renderOrder = 2; scene.add(m);
    return m;
  });
  let nightOn = false, nightWait = 50 + Math.random() * 50, nightAng = 0;
  // the sun, far away in the sky
  const sunDisc = (() => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g2 = cv.getContext('2d');
    const gr = g2.createRadialGradient(128, 128, 0, 128, 128, 128);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.10, '#fff6c8'); gr.addColorStop(0.22, 'rgba(255,200,90,0.75)'); gr.addColorStop(0.5, 'rgba(255,150,40,0.22)'); gr.addColorStop(1, 'rgba(255,120,20,0)');
    g2.fillStyle = gr; g2.fillRect(0, 0, 256, 256);
    g2.globalCompositeOperation = 'lighter'; g2.strokeStyle = 'rgba(255,230,160,0.35)'; g2.lineWidth = 2;
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, r1 = i % 2 ? 100 : 124; g2.beginPath(); g2.moveTo(128 + Math.cos(a) * 26, 128 + Math.sin(a) * 26); g2.lineTo(128 + Math.cos(a) * r1, 128 + Math.sin(a) * r1); g2.stroke(); }
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.NoColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    sp.position.set(-2.95, 4.35, -30); sp.scale.set(5.2, 5.2, 1); sp.visible = false; camera.add(sp);
    return sp;
  })();
  for (const o of [moon, sunDisc]) o.traverse(m => { if (m.material) { for (const mt of [].concat(m.material)) mt.transparent = true; } m.renderOrder = 30; });      // moon and sun too
  // a comet: the head glows like fire, a long white tail follows and sparks fall behind
  const glowSprite = (draw, w, h, add = true) => {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'));
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.NoColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: false }));
    sp.visible = false; sp.renderOrder = 5;
    return sp;
  };
  const radial = (g2, x, y, r, stops) => { const gr = g2.createRadialGradient(x, y, 0, x, y, r); stops.forEach(([o, c]) => gr.addColorStop(o, c)); g2.fillStyle = gr; g2.fillRect(x - r, y - r, r * 2, r * 2); };
  const cometTail = glowSprite(g2 => {
    for (let y = 0; y < 128; y++) {       // wider and fainter away from the head (the head sits at the right end)
      const v = (y - 64) / 64, gr = g2.createLinearGradient(0, 0, 512, 0), a = Math.exp(-v * v * 7);
      gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.4, `rgba(225,238,255,${0.22 * a})`); gr.addColorStop(0.8, `rgba(255,250,235,${0.5 * Math.exp(-v * v * 14)})`); gr.addColorStop(0.97, `rgba(255,235,190,${0.7 * Math.exp(-v * v * 40)})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g2.fillStyle = gr; g2.fillRect(0, y, 512, 1);
    }
    g2.globalCompositeOperation = 'lighter';      // fine streaks, so the tail does not look like a smooth stripe
    for (let i = 0; i < 26; i++) { const y = 64 + (Math.random() - 0.5) * 70, x0 = Math.random() * 260, gr = g2.createLinearGradient(x0, 0, 500, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, `rgba(255,245,220,${0.1 + Math.random() * 0.25})`); g2.strokeStyle = gr; g2.lineWidth = 1 + Math.random() * 2; g2.beginPath(); g2.moveTo(x0, y); g2.lineTo(500, 64 + (y - 64) * 0.25); g2.stroke(); }
  }, 512, 128);
  cometTail.center.set(0.975, 0.5); scene.add(cometTail);
  const cometFire = glowSprite(g2 => {      // the mantle of flames around and behind the head
    g2.save(); g2.translate(130, 64); g2.scale(2.1, 1);
    radial(g2, 0, 0, 58, [[0, 'rgba(255,200,70,0.95)'], [0.3, 'rgba(255,120,20,0.8)'], [0.65, 'rgba(240,50,10,0.4)'], [1, 'rgba(200,20,0,0)']]);
    g2.restore();
    radial(g2, 196, 64, 60, [[0, 'rgba(255,240,170,1)'], [0.3, 'rgba(255,170,40,0.95)'], [0.6, 'rgba(250,80,10,0.6)'], [1, 'rgba(200,20,0,0)']]);
  }, 256, 128, false);
  cometFire.center.set(196 / 256, 0.5); scene.add(cometFire);
  const cometHead = glowSprite(g2 => radial(g2, 64, 64, 64, [[0, '#ffffff'], [0.3, 'rgba(255,250,215,0.95)'], [0.6, 'rgba(255,215,120,0.45)'], [1, 'rgba(255,170,60,0)']]), 128, 128, false);
  cometHead.renderOrder = 6; scene.add(cometHead);
  // sparks that break off the head
  const SPK = 140, spkPos = new Float32Array(SPK * 3), spkCol = new Float32Array(SPK * 3), spk = Array.from({ length: SPK }, () => ({ life: 0, age: 1, v: new THREE.Vector3(), c: [1, 1, 1] }));
  const spkGeo = new THREE.BufferGeometry(); spkGeo.setAttribute('position', new THREE.BufferAttribute(spkPos, 3)); spkGeo.setAttribute('color', new THREE.BufferAttribute(spkCol, 3));
  const sparkDot = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 32; radial(cv.getContext('2d'), 16, 16, 16, [[0, '#ffffff'], [0.4, 'rgba(255,255,255,0.6)'], [1, 'rgba(255,255,255,0)']]); return new THREE.CanvasTexture(cv); })();
  const cometSparks = new THREE.Points(spkGeo, new THREE.PointsMaterial({ size: 0.075, map: sparkDot, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  cometSparks.frustumCulled = false; cometSparks.visible = false; cometSparks.renderOrder = 6; scene.add(cometSparks);
  const comet = { t: -1, dur: 8, a: new THREE.Vector3(), b: new THREE.Vector3(), dir: new THREE.Vector3(), emit: 0, next: 0 };
  function startComet() {
    // the path is laid out in the picture: from one side to the other, a little slanted, nearer or farther than the globe
    camera.updateMatrixWorld();
    const front = Math.random() < 0.6, depth = camera.position.length() + (front ? -1.5 : 1.7);
    const hh = Math.tan(FOV / 2 * DEG) * depth, hw = hh * RENDER_W / RENDER_H, side = Math.random() < 0.5 ? -1 : 1;
    const y0 = (0.1 + Math.random() * 0.3) * hh, y1 = y0 - (0.14 + Math.random() * 0.22) * hh;
    comet.a.set(-side * (hw + 1.6), y0, -depth).applyMatrix4(camera.matrixWorld);
    comet.b.set(side * (hw + 0.5), y1, -depth).applyMatrix4(camera.matrixWorld);
    comet.dir.copy(comet.b).sub(comet.a).normalize();
    comet.t = 0; comet.emit = 0; for (const q of spk) q.age = q.life = 1;
    cometTail.visible = cometHead.visible = cometFire.visible = cometSparks.visible = true;
  }
  function updateComet(dt) {
    if (comet.t < 0) return;
    comet.t += dt;
    const u = comet.t / comet.dur;
    if (u >= 1.12) { comet.t = -1; cometTail.visible = cometHead.visible = cometFire.visible = cometSparks.visible = false; return; }
    const on = u < 1;
    cometHead.position.lerpVectors(comet.a, comet.b, Math.min(1, u)); cometTail.position.copy(cometHead.position); cometFire.position.copy(cometHead.position);
    // turn tail and flames so that they point back along the path, as seen in the picture
    const p0 = tmp.copy(comet.a).project(camera), x0 = p0.x, y0 = p0.y, p1 = tmp.copy(comet.b).project(camera);
    cometTail.material.rotation = cometFire.material.rotation = Math.atan2((p1.y - y0) * RENDER_H, (p1.x - x0) * RENDER_W);
    const T = timeU.value, flick = 0.86 + 0.09 * Math.sin(T * 31) + 0.05 * Math.sin(T * 67), fade = on ? Math.min(1, u * 6, (1 - u) * 6) : 0;
    cometTail.scale.set(2.7, 0.4 * (0.94 + 0.06 * Math.sin(T * 9)), 1); cometTail.material.opacity = fade * 0.9;
    cometFire.scale.set(0.78 * flick, 0.36 * (1.9 - flick), 1); cometFire.material.opacity = fade;
    cometHead.scale.setScalar(0.13 * flick); cometHead.material.opacity = fade;
    // sparks: they start at the head, lag behind and die out from white over yellow to red
    if (on) { comet.emit += dt * 85; }
    while (comet.emit >= 1) {
      comet.emit -= 1;
      const q = spk[comet.next]; comet.next = (comet.next + 1) % SPK;
      q.age = 0; q.life = 0.5 + Math.random() * 0.9;
      q.v.randomDirection().multiplyScalar(0.05 + Math.random() * 0.2).addScaledVector(comet.dir, 0.1 + Math.random() * 0.25);
      const k = Math.random(); q.c = k < 0.3 ? [1, 1, 1] : k < 0.7 ? [1, 0.82, 0.3] : [1, 0.45, 0.1];
      spkPos.set([cometHead.position.x, cometHead.position.y, cometHead.position.z], (comet.next ? comet.next - 1 : SPK - 1) * 3);
    }
    for (let i = 0; i < SPK; i++) {
      const q = spk[i]; q.age += dt;
      const w = q.age < q.life ? Math.pow(1 - q.age / q.life, 1.4) * (0.6 + 0.4 * Math.sin(T * 50 + i)) : 0;
      spkPos[i * 3] += q.v.x * dt; spkPos[i * 3 + 1] += q.v.y * dt; spkPos[i * 3 + 2] += q.v.z * dt;
      spkCol[i * 3] = q.c[0] * w; spkCol[i * 3 + 1] = q.c[1] * w * w; spkCol[i * 3 + 2] = q.c[2] * w * w;
    }
    spkGeo.attributes.position.needsUpdate = spkGeo.attributes.color.needsUpdate = true;
  }

  // ---------- the battle station: an armoured moon with a cannon; it stays at one place of the picture ----------
  const stationU = { charge: { value: 0 }, lightDir, time: timeU };
  const station = new THREE.Mesh(new THREE.SphereGeometry(0.2, 56, 40), new THREE.ShaderMaterial({ uniforms: stationU,
    vertexShader: 'varying vec3 vP; varying vec3 vN; void main() { vP = position; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float charge; uniform vec3 lightDir; uniform float time; varying vec3 vP; varying vec3 vN;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() {
        vec3 p = normalize(vP);
        float lat = asin(clamp(p.y, -1.0, 1.0)), lng = atan(p.x, -p.z);      // the seam of the map lies behind the cannon's opposite side
        vec2 g = vec2(lng * 7.0, lat * 11.0); vec2 id = floor(g), f = fract(g);
        float plate = 0.72 + 0.26 * hash(id);
        float seam = smoothstep(0.0, 0.05, f.x) * smoothstep(0.0, 0.08, f.y);
        vec3 c = vec3(0.60, 0.63, 0.72) * plate * (0.55 + 0.45 * seam);
        vec2 wq = g * 5.0, wf = fract(wq);
        float lit = step(0.9, hash(floor(wq) + 3.0)) * step(0.3, wf.x) * step(wf.x, 0.7) * step(0.3, wf.y) * step(wf.y, 0.7);
        float tr = 1.0 - smoothstep(0.02, 0.05, abs(lat));                 // trench around the middle, with running lights
        float run = tr * step(0.82, fract(lng * 5.0 - time * 0.7));
        float ring = 1.0 - smoothstep(0.012, 0.03, abs(abs(lat) - 0.78));  // red rings near the poles
        float a = acos(clamp(p.z, -1.0, 1.0));                             // the cannon looks along +Z
        float dish = 1.0 - smoothstep(0.42, 0.45, a);
        float rim = smoothstep(0.37, 0.43, a) * dish;
        float l = max(dot(normalize(vN), lightDir), 0.0); l = 0.5 + 0.6 * smoothstep(0.0, 0.6, l);
        vec3 col = mix(c, vec3(0.07, 0.08, 0.11), tr) * l;
        col = mix(col, vec3(0.05, 0.05, 0.08) + vec3(0.10, 0.11, 0.14) * a * 2.2 * l, dish);
        col += vec3(0.55, 0.58, 0.68) * rim * l;
        col += (vec3(1.0, 0.86, 0.5) * lit * 0.9 + vec3(0.9, 0.12, 0.1) * ring * 0.8) * (1.0 - dish) * (1.0 - tr) + vec3(1.0, 0.3, 0.15) * run;
        float ang = atan(p.y, p.x);
        float spokes = dish * pow(0.5 + 0.5 * cos(ang * 8.0), 10.0) * (0.45 + 0.55 * sin(a * 70.0 + time * 16.0));      // energy runs to the middle
        float core = exp(-a * a * 80.0), bowl = dish * (1.0 - a / 0.45);
        col += charge * (vec3(1.0, 0.25, 0.3) * bowl * 0.8 + vec3(1.0, 0.55, 0.35) * spokes * 0.9 + vec3(1.0, 0.9, 0.85) * core * 2.5);
        gl_FragColor = vec4(col, 1.0);
      }` }));
  station.visible = false; station.layers.enable(1); camera.add(station);
  // the second destroyer: a giant evil eye. It looks along +Z, blinks now and then, and its pupil narrows when it concentrates
  const eyeU = { charge: { value: 0 }, blink: { value: 0 }, style: { value: 0 }, lightDir, time: timeU };
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.23, 64, 48), new THREE.ShaderMaterial({ uniforms: eyeU,
    vertexShader: 'varying vec3 vP; varying vec3 vN; void main() { vP = position; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float charge; uniform float blink; uniform float style; uniform vec3 lightDir; uniform float time; varying vec3 vP; varying vec3 vN;
      float hash(vec2 q) { return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
      void main() {
        vec3 p = normalize(vP);
        float a = acos(clamp(p.z, -1.0, 1.0)), ang = atan(p.y, p.x);
        float veins = pow(abs(sin(ang * 7.0 + sin(a * 9.0 + ang * 3.0) * 1.3)), 20.0) * smoothstep(0.6, 1.3, a);
        veins += pow(abs(sin(ang * 13.0 + 1.7 + sin(a * 13.0) * 1.1)), 28.0) * smoothstep(0.75, 1.5, a) * 0.8;
        vec3 col = mix(vec3(0.96, 0.9, 0.8), vec3(0.72, 0.03, 0.04), clamp(veins, 0.0, 1.0));
        col = mix(col, vec3(0.75, 0.2, 0.16), smoothstep(1.0, 1.9, a) * 0.7);
        float ir = 0.66, r = a / ir, iris = 1.0 - smoothstep(ir - 0.03, ir, a);
        float fib = 0.5 + 0.5 * sin(ang * 44.0 + sin(r * 9.0) * 2.2);
        vec3 ic = mix(vec3(1.0, 0.86, 0.08), vec3(0.82, 0.1, 0.0), smoothstep(0.2, 0.95, r)) * (0.62 + 0.55 * fib);
        ic = mix(ic, vec3(0.12, 0.0, 0.0), smoothstep(0.84, 1.0, r));
        ic += vec3(1.0, 0.45, 0.15) * charge * (0.5 + 0.5 * sin(time * 34.0 - r * 16.0)) * 0.8;
        col = mix(col, ic, iris);
        vec2 q = vec2(sin(a) * cos(ang), sin(a) * sin(ang));
        float pu = (1.0 - smoothstep(0.86, 1.0, length(q / vec2(mix(0.2, 0.05, charge), 0.52)))) * step(a, 1.5);      // slit pupil
        col = mix(col, vec3(0.0), pu);
        col += vec3(1.0, 0.12, 0.2) * pu * charge * charge * 1.8;
        float l = max(dot(normalize(vN), lightDir), 0.0); l = 0.6 + 0.5 * smoothstep(0.0, 0.6, l);
        col *= l;
        col += vec3(1.0) * (1.0 - smoothstep(0.05, 0.085, length(q - vec2(-0.22, 0.26)))) * 0.75;                    // wet shine
        float open = 1.0 - blink;
        float up = 0.64 * open + 0.03 - 0.3 * p.x * open, low = -0.82 * open - 0.03;                               // the upper lid hangs slanted: an angry look
        float lid = max(smoothstep(up - 0.02, up + 0.02, p.y), 1.0 - smoothstep(low - 0.02, low + 0.02, p.y));
        if (style < -0.5) lid = 0.0;      // a whole eye without a lid (the kraken)
        vec3 skin = vec3(0.26, 0.07, 0.14) * (0.55 + 0.7 * l) + vec3(0.2, 0.02, 0.05) * pow(abs(sin(ang * 5.0 + a * 4.0)), 8.0);
        float edge = lid * (1.0 - lid) * 4.0;
        if (style > 0.5 && style < 1.5) {            // 1: dragon lid of dark green scales
          vec2 g = vec2(p.x * 9.0, p.y * 12.0); g.x += 0.5 * mod(floor(g.y), 2.0); vec2 f = fract(g) - vec2(0.5, 0.35);
          float sc = smoothstep(0.62, 0.42, length(f * vec2(1.0, 1.25)));
          skin = mix(vec3(0.02, 0.06, 0.03), vec3(0.10, 0.36, 0.14) * (0.7 + 0.5 * hash(floor(g))), sc) * (0.5 + 0.8 * l) + vec3(0.35, 0.5, 0.2) * sc * pow(max(f.y + 0.2, 0.0), 2.0) * l;
        } else if (style < 2.5 && style > 1.5) {     // 2: iron shutter with rivets
          float seg = smoothstep(0.0, 0.08, abs(fract(p.y * 7.0) - 0.5) * 2.0);
          vec2 rv = fract(vec2(p.x * 8.0, p.y * 7.0)) - 0.5;
          skin = vec3(0.30, 0.31, 0.35) * (0.45 + 0.55 * seg) * (0.5 + 0.9 * l) + vec3(0.5) * smoothstep(0.16, 0.08, length(rv)) * l * 0.5 + vec3(1.0, 0.2, 0.1) * charge * (1.0 - seg) * 0.9;
        } else if (style < 3.5 && style > 2.5) {     // 3: wet flesh with folds
          float fold = 0.5 + 0.5 * sin(p.y * 26.0 + sin(p.x * 9.0 + time * 1.5) * 1.6);
          skin = mix(vec3(0.30, 0.02, 0.05), vec3(0.70, 0.16, 0.20), fold) * (0.5 + 0.8 * l) + vec3(1.0, 0.7, 0.7) * pow(fold, 12.0) * 0.25;
        } else if (style < 4.5 && style > 3.5) {     // 4: dark leathery skin between the bone spikes
          skin = vec3(0.10, 0.07, 0.07) * (0.6 + 0.6 * hash(floor(p.xy * 40.0))) * (0.5 + 0.9 * l);
        } else if (style > 4.5) {                    // 5: black smoke with a glowing rim
          float sm = 0.5 + 0.5 * sin(p.x * 11.0 + time * 2.0 + sin(p.y * 13.0 - time * 1.3) * 2.0);
          skin = vec3(0.02, 0.015, 0.02) + vec3(0.10, 0.02, 0.02) * sm; skin += vec3(1.0, 0.25, 0.05) * edge * 1.6;
        }
        gl_FragColor = vec4(mix(col, skin, lid), 1.0);
      }` }));
  eye.visible = false; eye.layers.enable(1); camera.add(eye);
  // what surrounds the eye: five versions to choose from (0 = only the lid); each is a group of extra parts on the eye
  const ER = 0.23, eyeParts = [null, new THREE.Group(), new THREE.Group(), new THREE.Group(), new THREE.Group(), new THREE.Group()];
  const eyeAnim = { spikes: [], tent: [], smoke: [], ring: null, metal: null };
  {
    const lam = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });
    const at = (m, x, y, z) => { m.position.set(x, y, z); return m; };
    const tube = (pts, r) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(q => new THREE.Vector3(...q))), 18, r, 7);
    const cone = (r, h) => { const g = new THREE.ConeGeometry(r, h, 8); g.translate(0, h / 2, 0); return g; };      // stands on its base
    const aim = (m, dir) => m.quaternion.setFromUnitVectors(YAX, tmp.set(...dir).normalize());
    // 1 dragon: horns along the upper lid and a row of small ones below
    const horn = lam(0x2a2418);
    for (let i = 0; i < 6; i++) { const x = -0.62 + i * 0.25, y = 0.68 - 0.3 * x, z = Math.sqrt(Math.max(0.02, 1 - x * x - y * y)); const m = new THREE.Mesh(cone(0.02, 0.085 - Math.abs(i - 2.5) * 0.008), horn); m.position.set(x * ER, y * ER, z * ER); aim(m, [x * 0.6, y + 0.5, z * 0.9]); eyeParts[1].add(m); }
    for (let i = 0; i < 5; i++) { const x = -0.5 + i * 0.25, y = -0.84, z = Math.sqrt(Math.max(0.02, 1 - x * x - y * y)); const m = new THREE.Mesh(cone(0.014, 0.04), horn); m.position.set(x * ER, y * ER, z * ER); aim(m, [x * 0.5, y - 0.3, z]); eyeParts[1].add(m); }
    // 2 iron setting: a ring around the eye and four claws that hold it like a jewel
    eyeAnim.metal = new THREE.MeshPhongMaterial({ color: 0x3a3c44, specular: 0x9a9caa, shininess: 60, emissive: 0x000000 });
    eyeParts[2].add(at(new THREE.Mesh(new THREE.TorusGeometry(0.212, 0.026, 10, 44), eyeAnim.metal), 0, 0, 0.09));
    for (let i = 0; i < 4; i++) {
      const g = new THREE.Group(), pts = []; for (let k = 0; k <= 8; k++) { const th = -1.45 + k * 0.29; pts.push([Math.cos(th) * 0.262, 0, Math.sin(th) * 0.262]); }
      g.add(new THREE.Mesh(tube(pts, 0.021), eyeAnim.metal));
      const tip = new THREE.Mesh(cone(0.024, 0.085), eyeAnim.metal), e = pts[8]; tip.position.set(e[0], 0, e[2]); aim(tip, [-0.9, 0, 0.35]); g.add(tip);
      g.rotation.z = Math.PI / 4 + i * Math.PI / 2; eyeParts[2].add(g);
    }
    eyeParts[2].add(at(new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), eyeAnim.metal), 0, 0, -0.25));
    // 3 flesh: a thick pulsing ring and tentacles at the back
    const flesh = lam(0x8a1a26);
    eyeAnim.ring = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.042, 12, 44), flesh); eyeAnim.ring.position.z = 0.1; eyeParts[3].add(eyeAnim.ring);
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * 6.283, g = new THREE.Group(), pts = []; for (let k = 0; k <= 6; k++) pts.push([Math.sin(k * 1.1 + i) * 0.03, Math.cos(k * 0.9 + i) * 0.03, -k * 0.06]);
      const m = new THREE.Mesh(tube(pts, 0.022), flesh); g.add(m); const end = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), lam(0x5a0f1a)); end.position.set(...pts[6]); g.add(end);
      g.position.set(Math.cos(a) * 0.12, Math.sin(a) * 0.12, -0.17); g.userData.a = a; eyeParts[3].add(g); eyeAnim.tent.push(g);
    }
    // 4 bone: a crown of spikes around the eye; they fold forward when it concentrates
    const bone = lam(0xe9e2cc);
    for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283, m = new THREE.Mesh(cone(0.024, i % 2 ? 0.15 : 0.11), bone); m.position.set(Math.cos(a) * 0.212, Math.sin(a) * 0.212, 0.07); m.userData.a = a; eyeParts[4].add(m); eyeAnim.spikes.push(m); }
    eyeParts[4].add(at(new THREE.Mesh(new THREE.TorusGeometry(0.212, 0.03, 8, 40), lam(0x1c1414)), 0, 0, 0.07));
    // 5 smoke: dark clouds with a glowing edge drift around the eye
    const puff = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g2 = cv.getContext('2d'); radial(g2, 64, 64, 64, [[0, 'rgba(8,6,8,0.95)'], [0.5, 'rgba(14,8,10,0.8)'], [0.78, 'rgba(120,20,10,0.35)'], [1, 'rgba(255,60,0,0)']]); return new THREE.CanvasTexture(cv); })();
    for (let i = 0; i < 16; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, transparent: true, depthWrite: false })); sp.userData = { a: i / 16 * 6.283, r: 0.2 + Math.random() * 0.06, z: -0.1 + Math.random() * 0.22, s: 0.13 + Math.random() * 0.09, w: 0.6 + Math.random() }; eyeParts[5].add(sp); eyeAnim.smoke.push(sp); }
    for (let i = 1; i <= 5; i++) { eyeParts[i].visible = false; eyeParts[i].traverse(o => o.layers.enable(1)); eye.add(eyeParts[i]); }
  }
  let eyeStyle = 0, eyeMix = 0, eyeNow = 0;
  function updateEyeParts(charge) {
    const T = timeU.value;
    if (eyeNow === 2) eyeAnim.metal.emissive.setRGB(charge * charge * 0.45, charge * charge * 0.05, 0);      // glows dark red only when the weapon is almost charged
    if (eyeNow === 3) { const k = 1 + 0.05 * Math.sin(T * 5) + charge * 0.06 * Math.sin(T * 30); eyeAnim.ring.scale.set(k, k, 1 + 0.25 * Math.sin(T * 5)); for (const g of eyeAnim.tent) { g.rotation.x = Math.sin(T * 2.2 + g.userData.a) * 0.45; g.rotation.y = Math.cos(T * 1.7 + g.userData.a * 2) * 0.45; } }
    if (eyeNow === 4) for (const m of eyeAnim.spikes) { const a = m.userData.a, f = 0.15 + charge * 1.5 + 0.06 * Math.sin(T * 3 + a * 3); m.quaternion.setFromUnitVectors(YAX, tmp2.set(Math.cos(a), Math.sin(a), f).normalize()); }
    if (eyeNow === 5) for (const sp of eyeAnim.smoke) { const u = sp.userData, a = u.a + T * 0.5 * u.w, r = u.r * (1 + 0.12 * Math.sin(T * 2 * u.w + u.a)); sp.position.set(Math.cos(a) * r, Math.sin(a) * r, u.z + 0.03 * Math.sin(T * 1.3 + u.a)); sp.scale.setScalar(u.s * (1 + 0.25 * Math.sin(T * 3 * u.w + u.a) + charge * 0.3)); }
  }
  const stGlow = glowSprite(g2 => radial(g2, 64, 64, 64, [[0, '#ffffff'], [0.18, 'rgba(255,190,200,0.95)'], [0.45, 'rgba(255,50,90,0.5)'], [1, 'rgba(255,0,60,0)']]), 128, 128);
  stGlow.visible = true; stGlow.position.set(0, 0, 0.215); stGlow.layers.enable(1); station.add(stGlow);
  // the beam and the place where it hits
  const beam = new THREE.Group();
  {
    const cyl = new THREE.CylinderGeometry(1, 1, 1, 14, 1, true); cyl.translate(0, 0.5, 0);
    const m = (col, op) => new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const inner = new THREE.Mesh(cyl, m(0xffffff, 1)), mid = new THREE.Mesh(cyl, m(0xff4a7a, 0.75)), outer = new THREE.Mesh(cyl, m(0xff1f55, 0.3));
    inner.scale.set(0.014, 1, 0.014); mid.scale.set(0.034, 1, 0.034); outer.scale.set(0.075, 1, 0.075);
    beam.add(outer, mid, inner); beam.visible = false; scene.add(beam);
  }
  const hit = glowSprite(g2 => radial(g2, 64, 64, 64, [[0, '#ffffff'], [0.2, 'rgba(255,220,200,0.95)'], [0.5, 'rgba(255,70,90,0.5)'], [1, 'rgba(255,0,40,0)']]), 128, 128);
  scene.add(hit);
  const ST = { mode: '', kind: 'station', t: 0, done: false, blinkAt: 2, blinkT: 9 };
  const teleCol = glowSprite(g2 => {      // the column of light
    for (let x = 0; x < 64; x++) { const v = (x - 32) / 32, gr = g2.createLinearGradient(0, 0, 0, 256), a = Math.exp(-v * v * 6); gr.addColorStop(0, 'rgba(120,220,255,0)'); gr.addColorStop(0.2, `rgba(150,235,255,${0.8 * a})`); gr.addColorStop(0.5, `rgba(255,255,255,${a})`); gr.addColorStop(0.8, `rgba(150,235,255,${0.8 * a})`); gr.addColorStop(1, 'rgba(120,220,255,0)'); g2.fillStyle = gr; g2.fillRect(x, 0, 1, 256); }
    g2.globalCompositeOperation = 'lighter'; for (let i = 0; i < 40; i++) { g2.fillStyle = `rgba(255,255,255,${0.3 + Math.random() * 0.6})`; g2.fillRect(8 + Math.random() * 48, Math.random() * 256, 2, 3 + Math.random() * 10); }
  }, 64, 256);
  const teleRing = glowSprite(g2 => radial(g2, 64, 64, 64, [[0, 'rgba(255,255,255,0)'], [0.7, 'rgba(160,235,255,0)'], [0.86, 'rgba(210,245,255,0.95)'], [1, 'rgba(120,200,255,0)']]), 128, 128);
  teleCol.renderOrder = teleRing.renderOrder = 9; camera.add(teleCol, teleRing);
  function updateStation(dt) {
    if (!ST.mode) return;
    ST.t += dt;
    const fire = ST.mode === 'fire', tin = fire ? 1.4 : 1.6, isEye = ST.kind === 'eye', body = isEye ? eye : station;
    if (!fire && cam.h < 5.6 && ST.t < 6.0) ST.t = 6.0;       // the camera leaves for a country: the station leaves too
    const t = ST.t, D = camera.position.length() - 0.95, hh = Math.tan(FOV / 2 * DEG) * D, hw = hh * RENDER_W / RENDER_H;
    const sx = -0.36 * hw, sy = 0.5 * hh, e = 1 - Math.pow(1 - Math.min(1, t / tin), 3);
    let x = -hw - 0.45 + (sx + hw + 0.45) * e, y = sy + 0.3 * (1 - e), charge;
    if (fire) charge = t < tin ? 0 : t < 3.25 ? Math.min(1, (t - tin) / 1.1) : Math.max(0, 1 - (t - 3.3) / 0.9);
    else {
      charge = t < tin ? 0 : t < 4.6 ? Math.min(1, (t - tin) / 3.0) : t < 5.4 ? 1 : Math.max(0, 1 - (t - 5.4) / 0.6);
      if (t > 6.0) {      // beams itself away
        const o = Math.min(1, (t - 6.0) / 1.25), sq = Math.pow(Math.max(0, (o - 0.25) / 0.6), 2);
        const w = Math.max(0, 1 - sq), px = isEye ? -x : x;
        body.scale.set(w, 1 + sq * 2.2, w); body.visible = o < 0.85 && (o < 0.3 || Math.sin(t * 70) > -0.45);      // gets thin and tall, flickers
        teleCol.visible = teleRing.visible = true;
        teleCol.position.set(px, y, -D + 0.01); teleCol.scale.set(0.5 * Math.sin(Math.PI * Math.min(1, o * 1.15)) * (0.75 + 0.25 * Math.sin(t * 50)) + 0.02, 0.62 + o * 0.5, 1); teleCol.material.opacity = Math.sin(Math.PI * o);
        const ro = Math.max(0, (o - 0.7) / 0.3); teleRing.position.set(px, y, -D + 0.02); teleRing.scale.setScalar(0.1 + ro * 0.75); teleRing.material.opacity = ro > 0 ? 1 - ro : 0;
        if (o >= 1) { ST.mode = ''; body.visible = teleCol.visible = teleRing.visible = false; body.scale.set(1, 1, 1); return; }
      }
    }
    if (isEye) {      // the eye comes from the upper right, trembles while it concentrates and blinks now and then
      x = -x; const sh = charge * charge * 0.014; x += (Math.random() - 0.5) * sh; y += (Math.random() - 0.5) * sh;
      ST.blinkT += dt; if (t > ST.blinkAt && charge < 0.5) { ST.blinkT = 0; ST.blinkAt = t + 1.2 + Math.random() * 2.2; }
      eyeU.blink.value = ST.blinkT < 0.22 ? Math.sin(Math.PI * ST.blinkT / 0.22) : 0;
      updateEyeParts(charge);
    }
    body.position.set(x, y + Math.sin(timeU.value * 0.9) * 0.012, -D);
    tmp.copy(camera.position).multiplyScalar(0.3).addScaledVector(camera.up, -0.9); body.lookAt(tmp);      // the cannon points down at the earth, turned so far towards the viewer that one looks into it
    const fl = charge >= 0.999 ? 0.82 + 0.18 * Math.sin(timeU.value * 43) : 1;
    stationU.charge.value = eyeU.charge.value = charge * fl;
    stGlow.scale.setScalar((0.03 + charge * 0.36 * fl) * (isEye ? 0.7 : 1)); stGlow.material.opacity = Math.min(1, charge * 1.5);
    const shoot = fire && t >= 2.6 && t < 3.32;
    beam.visible = hit.visible = shoot;
    if (shoot) {
      body.getWorldPosition(tmp); body.getWorldDirection(tmp2); tmp.addScaledVector(tmp2, 0.2);      // the mouth of the cannon
      beam.position.copy(tmp); tmp2.copy(tmp).normalize().multiplyScalar(1.0).sub(tmp);                     // from there to the nearest place on the earth
      const len = tmp2.length(); beam.quaternion.setFromUnitVectors(YAX, tmp2.normalize());
      const w = 0.8 + 0.35 * Math.sin(timeU.value * 60);
      beam.scale.set(w, len * Math.min(1, (t - 2.6) / 0.1), w);
      hit.position.copy(tmp).normalize().multiplyScalar(1.01); hit.scale.setScalar(0.25 + (t - 2.6) * 2.6); hit.material.opacity = 1;
    }
    if (fire && t >= 3.25 && !ST.done) { ST.done = true; explode(); }
  }
  // ---------- a superhero circles the globe, faster and faster, and the globe turns with him ----------
  const hero = glowSprite(g2 => {      // flies to the right: fist ahead, cape behind
    const ln = '#1a1030'; g2.lineJoin = g2.lineCap = 'round'; g2.lineWidth = 5; g2.strokeStyle = ln;
    const shape = (pts, fill) => { g2.beginPath(); pts.forEach((q, i) => (i ? g2.lineTo(q[0], q[1]) : g2.moveTo(q[0], q[1]))); g2.closePath(); g2.fillStyle = fill; g2.fill(); g2.stroke(); };
    const blob = (x, y, rx, ry, fill, rot = 0) => { g2.beginPath(); g2.ellipse(x, y, rx, ry, rot, 0, 6.3); g2.fillStyle = fill; g2.fill(); g2.stroke(); };
    shape([[150, 50], [20, 22], [44, 52], [8, 62], [40, 76], [16, 100], [150, 78]], '#e3262e');      // cape
    shape([[110, 66], [36, 78], [34, 92], [112, 88]], '#1f55d8'); blob(34, 85, 15, 9, '#e3262e');      // legs and boots
    blob(140, 68, 44, 21, '#2463eb', -0.06);                                                            // body
    g2.fillStyle = '#ffd21f'; g2.fillRect(108, 58, 9, 24); g2.strokeRect(108, 58, 9, 24);                // belt
    g2.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - 1.57, r = i % 2 ? 5 : 12; g2.lineTo(146 + Math.cos(a) * r, 67 + Math.sin(a) * r); } g2.closePath(); g2.fillStyle = '#ffd21f'; g2.fill();      // star on the chest
    shape([[166, 60], [222, 50], [224, 64], [170, 76]], '#2463eb'); blob(232, 56, 13, 12, '#f2c9a0');      // arm and fist
    blob(190, 42, 19, 18, '#f2c9a0'); shape([[172, 40], [178, 22], [198, 20], [208, 32], [192, 30], [180, 44]], '#3a2412');      // head and hair
    g2.fillStyle = '#e3262e'; g2.fillRect(186, 37, 22, 7); g2.strokeRect(186, 37, 22, 7); g2.fillStyle = '#fff'; g2.fillRect(197, 38, 6, 5);      // mask
  }, 256, 128, false);
  hero.renderOrder = 8; scene.add(hero);
  // the user's own picture for the superhero (flying to the right, fist ahead); without a file the drawn one stays
  const heroMap0 = hero.material.map; let heroAsp = 2, heroSize = 1;
  async function loadHero() {
    try {
      const u = window.api && window.api.extraGet ? await window.api.extraGet('hero') : null;
      if (!u) { hero.material.map = heroMap0; heroAsp = 2; hero.material.needsUpdate = true; return; }
      const im = new Image(); im.src = u; await im.decode(); const c = document.createElement('canvas'); c.height = 256; c.width = Math.max(64, Math.round(256 * im.naturalWidth / Math.max(1, im.naturalHeight))); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; heroAsp = c.width / c.height; hero.material.map = t; hero.material.needsUpdate = true;
    } catch (e) { /* the drawn hero stays */ }
  }
  loadHero();
  for (const o of [station, eye]) o.traverse(m => { if (m.material) { for (const mt of [].concat(m.material)) mt.transparent = true; } m.renderOrder = 30; });      // battle station and eye: in front of the country names
  const heroTrail = glowSprite(g2 => { for (let y = 0; y < 64; y++) { const v = (y - 32) / 32, gr = g2.createLinearGradient(0, 0, 256, 0); gr.addColorStop(0, 'rgba(120,180,255,0)'); gr.addColorStop(1, `rgba(200,225,255,${0.85 * Math.exp(-v * v * 5)})`); g2.fillStyle = gr; g2.fillRect(0, y, 256, 1); } }, 256, 64);
  heroTrail.center.set(1, 0.5); heroTrail.renderOrder = 7; scene.add(heroTrail);
  const HERO = { t: -1, phi: 0, destroy: false, done: false, px: 0, dir: -1 }, hRight = new THREE.Vector3(), hTo = new THREE.Vector3();
  function endHero() { HERO.t = -1; hero.visible = heroTrail.visible = false; spinOver = null; }
  function updateHero(dt) {
    if (HERO.t < 0) return;
    if (!idleSpin && !HERO.done) { endHero(); return; }       // the camera leaves for a country
    const t = (HERO.t += dt), d = HERO.destroy;
    // two rounds in three seconds while the globe slows down and stops; then the globe turns with him, faster and faster
    const om = t < 3 ? 1.6 + 1.75 * t : 6.85 + (d ? 5 : 1.2) * (t - 3);
    HERO.phi -= om * dt;
    if (!HERO.done) spinOver = t < 3 ? 0.07 + 0.12 * t : 0.43 + (d ? 0.5 * (t - 3) + 2.4 * (t - 3) * (t - 3) : 3.2 * Math.sin(Math.PI * Math.min(1, (t - 3) / 3.6)));
    const leave = d ? 0 : Math.max(0, t - 6.4), R = 1.28 + 1.5 * Math.pow(Math.max(0, 1 - t / 0.8), 2) + leave * leave * 6;
    hRight.setFromMatrixColumn(camera.matrixWorld, 0); hTo.copy(camera.position).normalize();
    const sn = Math.sin(HERO.phi), cs = Math.cos(HERO.phi);
    hero.position.copy(hRight).multiplyScalar(sn * R).addScaledVector(hTo, cs * R).addScaledVector(camera.up, 0.16 * Math.sin(HERO.phi * 0.5 + 0.6));
    // he looks where he really moves in the picture
    const sx2 = tmp.copy(hero.position).project(camera).x; if (Math.abs(sx2 - HERO.px) > 1e-4) HERO.dir = sx2 > HERO.px ? 1 : -1; HERO.px = sx2;
    const dir = HERO.dir, sz = 0.62 * heroSize;
    hero.scale.set(sz * heroAsp / 2, sz * 0.5, 1); hero.material.map.repeat.x = dir; hero.material.map.offset.x = dir < 0 ? 1 : 0;      // mirrored picture when he flies to the left (a sprite ignores a negative size)
    heroTrail.position.copy(hero.position).addScaledVector(hRight, -dir * 0.12);
    heroTrail.material.rotation = dir > 0 ? 0 : Math.PI; heroTrail.scale.set(0.25 + om * 0.11, 0.1, 1); heroTrail.material.opacity = Math.min(0.9, om / 9);
    if (d && t >= 5 && !HERO.done) { HERO.done = true; const sp = spinOver; spinOver = null; spinBoost = sp; explode(); hero.visible = heroTrail.visible = false; }
    if ((!d && t > 7.2) || (d && t > 5.1)) { if (!d || HERO.done) { const keep = spinBoost; endHero(); spinBoost = keep; } }
  }
  // ---------- the planet alone wobbles (not the stars, the moon or the monster) ----------
  let wobAmp = 0; const suckOff = new THREE.Vector3(); let suckScale = 1;
  // Reversible squash-and-rebound: all globe layers share the same transform.
  let golemStrength = 0.5, golemImpact = -1, golemApplied = false;
  const impactAxis = new THREE.Vector3(), impactQuat = new THREE.Quaternion(), impactInv = new THREE.Quaternion();
  const impactRot = new THREE.Matrix4(), impactScale = new THREE.Matrix4(), impactBack = new THREE.Matrix4();
  function golemHit(sa, ca) { if (golemStrength <= 0) return; impactAxis.set(sa, ca, 0).applyQuaternion(camera.quaternion).normalize(); golemImpact = 0; }
  const wob = a => { wobAmp = Math.max(wobAmp, a); };
  function updateWobble(dt) {
    const shaking = wobAmp > 0.0004;
    if (!shaking && golemImpact < 0 && !golemApplied && globeRoot.position.equals(suckOff) && globeRoot.scale.x === suckScale && globeRoot.rotation.x === 0 && globeRoot.rotation.y === 0 && globeRoot.rotation.z === 0) { wobAmp = 0; return; }
    globeRoot.position.copy(suckOff); globeRoot.scale.setScalar(suckScale);
    if (wobAmp > 0.0004) { const a = wobAmp; globeRoot.position.x += (Math.random() - 0.5) * a * 2; globeRoot.position.y += (Math.random() - 0.5) * a * 2; globeRoot.position.z += (Math.random() - 0.5) * a; globeRoot.rotation.set((Math.random() - 0.5) * a * 1.4, (Math.random() - 0.5) * a * 1.4, (Math.random() - 0.5) * a * 1.4); wobAmp *= Math.exp(-dt * 7); }
    else { wobAmp = 0; globeRoot.rotation.set(0, 0, 0); }
    globeRoot.updateMatrix();
    golemApplied = false;
    if (golemImpact >= 0) {
      golemImpact += dt;
      const t = golemImpact;
      if (t >= 1.35 || golemStrength <= 0) golemImpact = -1;
      else {
        const press = Math.sin(t * 13) * Math.exp(-t * 3.2) * golemStrength * 0.15;
        impactQuat.setFromUnitVectors(YAX, impactAxis); impactInv.copy(impactQuat).invert();
        impactRot.makeRotationFromQuaternion(impactQuat);
        impactBack.makeRotationFromQuaternion(impactInv);
        impactScale.makeScale(1 + press * 0.5, 1 - press, 1 + press * 0.5);
        globeRoot.matrix.multiply(impactRot).multiply(impactScale).multiply(impactBack);
        globeRoot.matrixWorldNeedsUpdate = true; golemApplied = true;
      }
    }
  }
  // ---------- five big monsters: each comes, shows off, and (when nobody played) destroys the globe in its own way ----------
  // Everything is laid out in camera space (x right, y up, z towards the viewer); the globe's centre there is gL.
  const gL = new THREE.Vector3(), mA = new THREE.Vector3(), mB = new THREE.Vector3(), mC = new THREE.Vector3(), mD = new THREE.Vector3();
  const phong = (c, o = {}) => new THREE.MeshPhongMaterial({ color: c, shininess: 30, ...o });
  const put3 = (geo, mat, parent, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
  const ease3 = u => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
  const rockGeo = (r, detail, rough, seed) => {      // a lumpy stone
    const g = new THREE.IcosahedronGeometry(r, detail), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 1 + rough * (Math.sin(x * 31 + seed) * Math.sin(y * 27 + seed * 2) * Math.sin(z * 23 + seed * 3)); p.setXYZ(i, x * n, y * n, z * n); }
    g.computeVertexNormals(); return g;
  };
  // glowing cracks that run over the globe (used by several monsters)
  const crackU = { amt: { value: 0 }, time: timeU, col: { value: new THREE.Color(1, 0.4, 0.06) }, seed: { value: 0 } };
  const crackShell = new THREE.Mesh(new THREE.SphereGeometry(1.0065, 128, 96), new THREE.ShaderMaterial({ uniforms: crackU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 vN; void main() { vN = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `${GLSL_NOISE} uniform float amt; uniform float time; uniform vec3 col; uniform float seed; varying vec3 vN;
      void main() {
        vec3 n = vN * 2.6 + seed;
        float f = fbm(n), g = fbm(n * 2.2 + 7.0);
        float w = 0.003 + 0.03 * amt;
        float c = (1.0 - smoothstep(0.0, w, abs(f - 0.5))) * smoothstep(0.0, 0.12, amt) + (1.0 - smoothstep(0.0, w * 0.8, abs(g - 0.5))) * smoothstep(0.4, 0.7, amt);
        float flick = 0.7 + 0.3 * sin(time * 23.0 + f * 40.0);
        gl_FragColor = vec4(mix(col, vec3(1.0, 0.97, 0.85), min(1.0, c * amt)) * min(c, 1.0) * flick * (0.7 + 1.6 * amt), 1.0);
      }` }));
  crackShell.visible = false; crackShell.renderOrder = 3; globeRoot.add(crackShell);
  let bfx = null;      // the extra effects of the burst (src/boomfx.js), made further down
  const setCracks = (a, col) => { crackU.amt.value = bfx ? bfx.cracks(a) : a; crackShell.visible = a > 0.001; if (col) crackU.col.value.set(col); };
  // a burning hole in the globe (the worm drills in there)
  const holes = [0, 1, 2].map(() => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g2 = cv.getContext('2d');
    radial(g2, 128, 128, 128, [[0, 'rgba(0,0,0,1)'], [0.45, 'rgba(10,2,0,1)'], [0.6, 'rgba(255,120,20,1)'], [0.72, 'rgba(255,200,80,0.9)'], [0.86, 'rgba(120,40,10,0.6)'], [1, 'rgba(60,20,0,0)']]);
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.NoColorSpace;
    const m = new THREE.Mesh(new THREE.CircleGeometry(0.17, 40), new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
    m.visible = false; m.renderOrder = 4; globeRoot.add(m); return m;
  });
  // a shell of ice that grows over the globe (frost monster)
  const iceU = { amt: { value: 0 }, dirs: { value: Array.from({ length: 6 }, () => new THREE.Vector3(0, 0, 1)) }, nd: { value: 1 }, crack: { value: 0 }, time: timeU };
  const iceShell = new THREE.Mesh(new THREE.SphereGeometry(1.012, 128, 96), new THREE.ShaderMaterial({ uniforms: iceU, transparent: true, depthWrite: false,
    vertexShader: 'varying vec3 vN; varying vec3 vW; void main() { vN = normalize(position); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `${GLSL_NOISE} uniform float amt; uniform vec3 dirs[6]; uniform int nd; uniform float crack; uniform float time; varying vec3 vN; varying vec3 vW;
      void main() {
        float ang = 9.0;
        for (int i = 0; i < 6; i++) { if (i < nd) ang = min(ang, acos(clamp(dot(vN, normalize(dirs[i])), -1.0, 1.0))); }
        float edge = amt * 2.3 + (fbm(vN * 6.0) - 0.5) * 0.5;
        float cover = smoothstep(edge, edge - 0.12, ang);
        if (cover < 0.01) discard;
        float crys = fbm(vN * 14.0), fine = fbm(vN * 40.0);
        vec3 c = mix(vec3(0.62, 0.86, 1.0), vec3(0.95, 0.99, 1.0), smoothstep(0.35, 0.7, crys)) * (0.85 + 0.25 * fine);
        float rim = pow(1.0 - abs(dot(normalize(cameraPosition - vW), vN)), 2.0);
        c += vec3(0.6, 0.85, 1.0) * rim * 0.6;
        float fr = 1.0 - smoothstep(0.0, 0.012 + 0.02 * crack, abs(fbm(vN * 3.0 + 4.0) - 0.5));
        c = mix(c, vec3(0.2, 0.5, 1.0) + vec3(0.8) * (0.5 + 0.5 * sin(time * 30.0)), fr * crack);
        float front = smoothstep(edge - 0.02, edge - 0.12, ang) * (1.0 - smoothstep(edge - 0.3, edge - 0.12, ang));
        gl_FragColor = vec4(c + vec3(0.8, 0.95, 1.0) * front * 0.7, cover * (0.78 + 0.2 * crys));
      }` }));
  iceShell.visible = false; iceShell.renderOrder = 4; globeRoot.add(iceShell);
  const impact = glowSprite(g2 => radial(g2, 64, 64, 64, [[0, '#ffffff'], [0.2, 'rgba(255,230,170,0.95)'], [0.5, 'rgba(255,120,30,0.5)'], [1, 'rgba(255,40,0,0)']]), 128, 128);
  impact.renderOrder = 9; scene.add(impact);
  let impactT = 9;
  function flashAt(localPos, size = 0.6) { impact.position.copy(localPos).applyMatrix4(camera.matrixWorld); impact.userData.size = size; impactT = 0; impact.visible = true; }

  const MON = { kind: '', mode: '', t: 0, done: false, cue: null, side: 1, g: null, D: 5, hw: 1, hh: 1 };
  const cue = n => { if (MON.cue) MON.cue(n); };
  const monsters = {};
  let stDelay = 0;      // the sound file of the battle station starts this many seconds after the start of the transformation
  let mawLead = 0.4;      // the roar sound of the maw starts this many seconds before the shock wave leaves its mouth (can be negative: after it)
  let mawReload = null;      // set by the maw: loads its head film again (after the user changed it in the editor)
  function hover(t, tin = 1.2, x = 0.32, y = 0.5) {       // comes in from the upper side and floats at its place
    const s = MON.side, e = 1 - Math.pow(1 - Math.min(1, t / tin), 3);
    const x0 = s * (MON.hw + 0.7), y0 = MON.hh + 0.6, x1 = s * x * MON.hw, y1 = y * MON.hh;
    return mA.set(x0 + (x1 - x0) * e, y0 + (y1 - y0) * e + Math.sin(timeU.value * 1.1) * 0.02, -MON.D);
  }
  /** the monster beams itself away (u 0..1); returns true when it is gone */
  function beamAway(g, u) {
    const sq = Math.pow(Math.max(0, (u - 0.25) / 0.6), 2), w = Math.max(0, 1 - sq);
    g.scale.set(w, 1 + sq * 2.2, w); g.visible = u < 0.85 && (u < 0.3 || Math.sin(timeU.value * 70) > -0.45);
    teleCol.visible = teleRing.visible = true;
    teleCol.position.set(g.position.x, g.position.y, g.position.z + 0.2); teleCol.scale.set(0.75 * Math.sin(Math.PI * Math.min(1, u * 1.15)) * (0.75 + 0.25 * Math.sin(timeU.value * 50)) + 0.02, 0.9 + u * 0.6, 1); teleCol.material.opacity = Math.sin(Math.PI * u);
    const ro = Math.max(0, (u - 0.7) / 0.3); teleRing.position.copy(teleCol.position); teleRing.scale.setScalar(0.1 + ro); teleRing.material.opacity = ro > 0 ? 1 - ro : 0;
    if (u >= 1) { teleCol.visible = teleRing.visible = false; g.scale.set(1, 1, 1); return true; }
    if (u > 0.05 && !g.userData.beamed) { g.userData.beamed = true; cue('beam'); }
    return false;
  }
  const leaveBy = (g, e) => { const L = (MON.hw + MON.hh) * 1.3; g.position.x += MON.ex * e * e * L; g.position.y += MON.ey * e * e * L; };
  const toGlobe = (from, r = 1, out = mB) => out.copy(from).sub(gL).normalize().multiplyScalar(r).add(gL);      // the place on the globe below "from"

  // ----- 1. KRAKEN: a whole eye in an iron cage, eight huge tentacles grab the globe and squeeze it until it breaks -----
  class SubCurve extends THREE.Curve { constructor() { super(); this.c = null; this.r = 1; } getPoint(u, o = new THREE.Vector3()) { return this.c.getPoint(u * this.r, o); } }
  const subC = new SubCurve();
  function tentacleGeo(points, reach, rad, center, segs = 26, tint = null) {
    // the curve is sampled and every sample is pushed out of the globe (radius 1 plus the thickness of the tentacle plus a little air)
    const base = new THREE.CatmullRomCurve3(points), samp = base.getSpacedPoints(48), RMIN = 1.0 + rad * 0.55 + 0.01;
    for (const q of samp) { const dx = q.x - center.x, dy = q.y - center.y, dz = q.z - center.z, d = Math.hypot(dx, dy, dz); if (d < RMIN) { const k = RMIN / Math.max(d, 1e-4); q.set(center.x + dx * k, center.y + dy * k, center.z + dz * k); } }
    subC.c = new THREE.CatmullRomCurve3(samp); subC.r = Math.max(0.03, reach);
    const geo = new THREE.TubeGeometry(subC, segs, rad, 6, false), pos = geo.attributes.position, R = 7, col = new Float32Array(pos.count * 3);
    for (let i = 0; i <= segs; i++) {
      let cx = 0, cy = 0, cz = 0; for (let j = 0; j < R; j++) { const k = i * R + j; cx += pos.getX(k); cy += pos.getY(k); cz += pos.getZ(k); } cx /= R; cy /= R; cz /= R;
      const f = 1 - 0.84 * i / segs, band = i % 5 < 3 ? 1 : 0.55;
      for (let j = 0; j < R; j++) {
        const k = i * R + j, under = j > 1 && j < 5 ? 1 : 0;      // a paler side with suckers
        pos.setXYZ(k, cx + (pos.getX(k) - cx) * f, cy + (pos.getY(k) - cy) * f, cz + (pos.getZ(k) - cz) * f);
        if (tint) { col[k * 3] = (tint[0] + under * (tint[3] - tint[0])) * band; col[k * 3 + 1] = (tint[1] + under * (tint[4] - tint[1])) * band; col[k * 3 + 2] = (tint[2] + under * (tint[5] - tint[2])) * band; continue; }
        col[k * 3] = (0.42 + under * 0.4) * band; col[k * 3 + 1] = (0.07 + under * 0.22) * band; col[k * 3 + 2] = (0.2 + under * 0.15) * band;
      }
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals();
    return geo;
  }
  monsters.kraken = (() => {
    const g = new THREE.Group();
    const eyeMat = new THREE.ShaderMaterial({ uniforms: { charge: { value: 0 }, blink: { value: 0 }, style: { value: -1 }, lightDir, time: timeU }, vertexShader: eye.material.vertexShader, fragmentShader: eye.material.fragmentShader });
    const ball = put3(new THREE.SphereGeometry(0.21, 64, 48), eyeMat, g);
    const iron = phong(0x2c2e36, { specular: 0x9aa0b0, shininess: 70 });
    put3(new THREE.TorusGeometry(0.222, 0.026, 12, 56), iron, g, 0, 0, 0.02);
    for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; put3(new THREE.SphereGeometry(0.011, 8, 6), iron, g, Math.cos(a) * 0.222, Math.sin(a) * 0.222, 0.05); }
    for (let i = 0; i < 6; i++) {      // claws that hold the eye from behind
      const cg = new THREE.Group(), pts = []; for (let k = 0; k <= 9; k++) { const th = -1.6 + k * 0.27; pts.push(new THREE.Vector3(Math.cos(th) * 0.27, 0, Math.sin(th) * 0.27)); }
      cg.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.019, 8), iron));
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.09, 8), iron); tip.position.copy(pts[9]); tip.rotation.z = Math.PI / 2 + 0.6; cg.add(tip);
      cg.rotation.z = i / 6 * 6.283 + 0.5; g.add(cg);
    }
    const back = put3(rockGeo(0.13, 2, 0.1, 3), phong(0x3a0c22, { flatShading: true }), g, 0, 0, -0.17);
    back.scale.set(1.3, 1.3, 0.9);
    const tentMat = new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0x553344, shininess: 40 });
    const tents = []; for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(new THREE.BufferGeometry(), tentMat); m.frustumCulled = false; g.add(m); tents.push(m); }
    let lastDir = null;
    return { g, reset() {
      g.rotation.z = 0; g.scale.set(1, 1, 1); tents.forEach(m => { m.visible = true; });
      // every time it hovers somewhere else in front of the side of the globe that we see (from the rim to the middle, all round); never behind the globe
      let ph, th; do { ph = Math.random() * Math.PI * 2; th = 0.15 + Math.random() * 0.8; } while (lastDir && Math.hypot(Math.sin(th) * Math.cos(ph) - lastDir[0], Math.sin(th) * Math.sin(ph) - lastDir[1]) < 0.45);
      lastDir = [Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph)]; MON.kd = new THREE.Vector3(Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph), Math.cos(th));
    }, update(t, dt, fire) {
      const kd = MON.kd || tV3.set(0.4, 0.6, 0.7).normalize(), ek = 1 - Math.pow(1 - Math.min(1, t / 1.2), 3), out = Math.hypot(kd.x, kd.y) || 1, far = MON.hw + MON.hh + 1.2;
      const P = mA.set(gL.x + kd.x * 1.5 + (kd.x / out) * far * (1 - ek), gL.y + kd.y * 1.5 + (kd.y / out) * far * (1 - ek), gL.z + kd.z * 1.5);      // it flies in from outside along its own direction and stops at its place
      tents.forEach(m => { m.visible = fire; }); g.position.copy(P);
      ball.rotation.set(Math.sin(t * 0.9) * 0.15, Math.sin(t * 0.7) * 0.25, 0);
      eyeMat.uniforms.blink.value = (t % 3.1) < 0.2 ? Math.sin(Math.PI * (t % 3.1) / 0.2) : 0;
      let reach, squeeze = 0;
      if (fire) {
        reach = ease3((t - 1.0) / 1.5); squeeze = ease3((t - 2.6) / 1.8);
        if (t > 1.0 && !MON.c1) { MON.c1 = 1; cue('roar'); }
        if (t > 2.6 && !MON.c2) { MON.c2 = 1; cue('squeeze'); }
        if (t > 3.3 && !MON.c3) { MON.c3 = 1; cue('crack'); }
        if (!MON.done) { setCracks(squeeze); wob(0.006 + 0.03 * squeeze); }
        if (t > 4.5 && !MON.done) { MON.done = true; setCracks(0); explode(); cue('boom'); breakApart(g, 1.8, 0.8); g.visible = false; }      // the kraken is torn apart with the globe
        if (MON.done) reach = 1 - 0.6 * ease3((t - 4.6) / 1.2);
        eyeMat.uniforms.charge.value = squeeze;
      } else {
        reach = 0.03;      // a harmless visit: it only looks, the arms stay in
        if (t > 1.1 && !MON.c1) { MON.c1 = 1; cue('roar'); }
        eyeMat.uniforms.charge.value = 0.5 + 0.5 * Math.sin(t * 3);
      }
      // the tentacles: from the back of the monster, around the limb of the globe and behind it
      const cg = mC.copy(gL).sub(P);      // centre of the globe in the monster's frame
      MON.odd = !MON.odd;
      for (let i = MON.odd ? 0 : 1; fire && i < 8; i += 2) {
        const a = i / 8 * 6.283 + 0.3, th = a + (MON.side > 0 ? 0.15 : -0.15), wr = Math.sin(t * 2.2 + i * 1.7) * (1 - squeeze) * 0.12;
        // every tentacle runs down to the globe below the eye and then winds around it on its own great circle, close to the surface
        const R = 1.06 - squeeze * 0.04 + wr * 0.2, d0 = tV1.copy(P).sub(gL).normalize().clone(), ref = Math.abs(d0.y) < 0.9 ? YAX : tV2.set(1, 0, 0);
        const t1 = new THREE.Vector3().crossVectors(d0, ref).normalize(), t2 = new THREE.Vector3().crossVectors(d0, t1), tau = i / 8 * Math.PI, sgn = i % 2 ? -1 : 1;
        const tang = t1.multiplyScalar(Math.cos(tau)).addScaledVector(t2, Math.sin(tau)).multiplyScalar(sgn);
        const pts = [new THREE.Vector3(Math.cos(a) * 0.12, Math.sin(a) * 0.12, -0.16), new THREE.Vector3(Math.cos(a) * 0.3, Math.sin(a) * 0.3 - 0.06, 0.05), cg.clone().addScaledVector(d0, 1.16)];
        for (let k = 0; k <= 12; k++) { const ph = 0.25 + k * 0.4; pts.push(cg.clone().addScaledVector(d0, Math.cos(ph) * R).addScaledVector(tang, Math.sin(ph) * R)); }
        const old = tents[i].geometry; tents[i].geometry = tentacleGeo(pts, reach, 0.036, cg); old.dispose();
      }
      if (!fire && t > 3.8) { const e = (t - 3.8) / 1.5; leaveBy(g, e); return e >= 1; }      // it leaves the picture
      return false;
    } };
  })();

  // ----- helpers for the new monsters: limbs with two joints, pieces that fly apart -----
  const tV1 = new THREE.Vector3(), tV2 = new THREE.Vector3(), tV3 = new THREE.Vector3(), tM1 = new THREE.Matrix4(), tM2 = new THREE.Matrix4();
  /** puts a stretched stone between two points (in the space of its parent) */
  function limb(m, A, B, thick) { tV1.copy(B).sub(A); const len = tV1.length() || 1e-4; m.position.copy(A).addScaledVector(tV1, 0.5); m.quaternion.setFromUnitVectors(YAX, tV1.divideScalar(len)); m.scale.set(thick, len, thick); }
  /** the middle joint of a two-part limb from S to T; pole = the direction in which the joint bends out */
  function ik2(S, T, l1, l2, pole, out) {
    tV1.copy(T).sub(S); const d = Math.max(1e-4, Math.min(tV1.length(), l1 + l2 - 1e-3)); tV1.normalize();
    const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    tV2.copy(pole).addScaledVector(tV1, -pole.dot(tV1)); if (tV2.lengthSq() < 1e-6) tV2.set(0, 0, 1); tV2.normalize();
    return out.copy(S).addScaledVector(tV1, a).addScaledVector(tV2, h);
  }
  const debris = new THREE.Group(); camera.add(debris); const debrisList = []; let debrisT = -1, debrisLife = 1.8;
  const visibleDeep = o => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
  /** the monster bursts: every piece of it becomes a loose stone / crystal that floats away */
  function breakApart(root, power = 1, life = 1.8) {
    debrisLife = life;
    camera.updateMatrixWorld(); root.updateWorldMatrix(true, true); tM1.copy(camera.matrixWorld).invert();
    root.traverse(o => {
      if (!o.isMesh || !visibleDeep(o)) return;
      const m = new THREE.Mesh(o.geometry, o.material); o.updateWorldMatrix(true, false);
      tM2.multiplyMatrices(tM1, o.matrixWorld).decompose(m.position, m.quaternion, m.scale);
      m.layers.enable(1); m.renderOrder = 8; debris.add(m);
      const dir = tV3.copy(m.position).sub(gL); if (dir.lengthSq() < 1e-4) dir.randomDirection(); dir.normalize().add(new THREE.Vector3().randomDirection().multiplyScalar(0.7)).normalize();
      debrisList.push({ m, v: dir.multiplyScalar((0.9 + Math.random() * 1.8) * power), ax: new THREE.Vector3().randomDirection(), sp: 1 + Math.random() * 4, s0: m.scale.clone() });
    });
    debrisT = 0;
  }
  function updateDebris(dt) {
    if (debrisT < 0) return;
    debrisT += dt; const k = Math.exp(-0.3 * dt), fade = debrisT > debrisLife * 0.55 ? Math.max(0, 1 - (debrisT - debrisLife * 0.55) / (debrisLife * 0.45)) : 1;
    for (const d of debrisList) { d.m.position.addScaledVector(d.v, dt); d.v.multiplyScalar(k); d.m.rotateOnAxis(d.ax, d.sp * dt); d.m.scale.copy(d.s0).multiplyScalar(fade); }
    if (debrisT > debrisLife) clearDebris();
  }
  function clearDebris() { for (const d of debrisList) debris.remove(d.m); debrisList.length = 0; debrisT = -1; }
  /** a burning hole in the globe at a point of the camera's space (it is part of the globe, so it stays where it is) */
  function placeHole(i, pCam, nCam, sc) { const h = holes[i]; h.visible = true; h.position.copy(pCam).addScaledVector(nCam, 0.003).applyMatrix4(camera.matrixWorld); h.lookAt(tV3.copy(nCam).transformDirection(camera.matrixWorld).add(h.position)); h.scale.setScalar(sc); h.userData.born = MON.t; }
  const poleOut = [new THREE.Vector3(-1, -0.3, 0), new THREE.Vector3(1, -0.3, 0)], poleFwd = new THREE.Vector3(0, 0, 1);

  // ----- 2. STONE GOLEM: lands on top of the globe with both feet, then lifts its arms and smashes the globe three times -----
  monsters.golem = (() => {
    const g = new THREE.Group(), rig = new THREE.Group(); g.add(rig); rig.scale.setScalar(1.0);
    const stone = phong(0x6d6258, { flatShading: true, specular: 0x222222 }), dark = phong(0x3a332d, { flatShading: true }), lava = new THREE.MeshBasicMaterial({ color: 0xff7a1a });
    const body = new THREE.Group(); body.position.y = 0.17; rig.add(body);      // turns around the hip
    const torso = put3(rockGeo(0.5, 2, 0.18, 5), stone, body, 0, 0.1, 0); torso.scale.set(0.23, 0.2, 0.15);
    const pelvisOld = put3(rockGeo(0.5, 1, 0.16, 6), dark, rig, 0, 0.175, 0); pelvisOld.scale.set(0.17, 0.08, 0.11);
    const head = new THREE.Group(); head.position.set(0, 0.245, 0.012); body.add(head);
    put3(rockGeo(0.5, 2, 0.14, 8), stone, head).scale.set(0.12, 0.105, 0.11);
    put3(new THREE.BoxGeometry(0.1, 0.02, 0.05), dark, head, 0, 0.024, 0.05).rotation.x = 0.35;
    const eyes = [-1, 1].map(s => put3(new THREE.SphereGeometry(0.014, 10, 8), lava, head, s * 0.03, 0.008, 0.053));
    put3(new THREE.BoxGeometry(0.05, 0.01, 0.02), lava, head, 0, -0.03, 0.052);
    for (let i = 0; i < 5; i++) put3(new THREE.ConeGeometry(0.012, 0.035, 5), dark, head, -0.04 + i * 0.02, 0.056, -0.01).rotation.z = (i - 2) * 0.22;
    put3(new THREE.BoxGeometry(0.07, 0.012, 0.01), lava, body, 0, 0.12, 0.074).rotation.z = 0.5;      // glowing crack in the chest
    const mk = (mat, seed, p) => { const m = new THREE.Mesh(rockGeo(0.5, 1, 0.18, seed), mat); (p || rig).add(m); return m; };
    const arms = [-1, 1].map(s => {
      const sh = put3(rockGeo(0.5, 1, 0.16, 50 + s), stone, body, s * 0.13, 0.175, 0); sh.scale.set(0.09, 0.075, 0.09);
      const fist = put3(rockGeo(0.5, 1, 0.14, 40 + s), stone, rig); fist.scale.set(0.09, 0.08, 0.09);
      return { s, sh, up: mk(stone, 20 + s), low: mk(dark, 30 + s), fist, S: new THREE.Vector3(), E: new THREE.Vector3(), H: new THREE.Vector3() };
    });
    const legs = [-1, 1].map(s => { const foot = put3(rockGeo(0.5, 1, 0.12, 80 + s), dark, rig); foot.scale.set(0.095, 0.04, 0.14); return { s, up: mk(stone, 60 + s), low: mk(dark, 70 + s), foot, K: new THREE.Vector3(), Hp: new THREE.Vector3(), Fp: new THREE.Vector3() }; });
    // the figure made in Blender (assets/models/golem.glb, tools/blender/build_golem.py): a stone gorilla. Only the looks are swapped: the animation below (pose, arms and legs with two joints, the three blows ...) stays as it was.
    // Until the model is loaded (or when it cannot be loaded) the old stone figure is used.
    let thick = { up: 0.085, low: 0.072, lup: 0.095, llow: 0.08 }, stoneOn = false;
    (async () => {
      try {
        const gltf = await new GLTFLoader().loadAsync('assets/models/golem.glb'), m = gltf.scene, by = n => m.getObjectByName(n);
        const stoneV = stone.clone(), darkV = dark.clone(); for (const mt of [stoneV, darkV]) { mt.vertexColors = true; mt.color.setHex(0xffffff); }      // the colours (grain, crevices, moss) are painted into the model
        const mats = n => /lava|^Eye|Mouth/i.test(n) ? lava : /dark|Pelvis/i.test(n) ? dark === undefined ? stoneV : darkV : stoneV;
        m.traverse(o => { if (o.isMesh) { o.frustumCulled = false; o.material = mats(o.name); } });
        body.traverse(o => { if (o.isMesh) o.visible = false; }); pelvisOld.visible = false;      // the old torso, head and shoulder stones go (the shoulder stones stay as invisible anchors for the arms)
        const torsoN = by('Torso'), headN = by('Head'), pel = by('Pelvis_dark'), shs = by('Shoulder_stone'), shd = by('Shoulder_dark');
        torsoN.position.set(0, 0.1, 0); torsoN.parent && torsoN.parent.remove(torsoN); body.add(torsoN);
        headN.position.set(0, 0, 0); headN.parent && headN.parent.remove(headN); headN.scale.setScalar(1.15); head.add(headN);
        eyes.length = 0; eyes.push(headN.getObjectByName('EyeL'), headN.getObjectByName('EyeR'));
        pel.position.set(0, 0.175, 0); pel.parent && pel.parent.remove(pel); rig.add(pel);
        for (const a of arms) { for (const src of [shs, shd]) { const c = src.clone(); c.position.copy(a.sh.position); c.scale.set(1.12 * a.s, 1.12, 1.12); body.add(c); } }
        const gUp = by('LimbUp').geometry, gLow = by('LimbLow').geometry, gFist = by('Fist').geometry, gFoot = by('Foot').geometry;
        for (const a of arms) { a.up.geometry = gUp; a.low.geometry = gLow; a.fist.geometry = gFist; a.fist.scale.set(0.15, 0.135, 0.14); a.up.material = stoneV; a.low.material = darkV; a.fist.material = stoneV; }
        for (const l of legs) { l.up.geometry = gUp; l.low.geometry = gLow; l.foot.geometry = gFoot; l.foot.scale.set(0.115, 0.06, 0.17); l.up.material = stoneV; l.low.material = darkV; l.foot.material = darkV; }
        thick = { up: 0.118, low: 0.1, lup: 0.12, llow: 0.1 }; stoneOn = true;
      } catch (e) { /* the old stone figure stays */ }
    })();
    const idle = (s, t) => new THREE.Vector3(s * 0.185, 0.2 + Math.sin(t * 1.7 + s) * 0.006, 0.05);
    const raised = s => new THREE.Vector3(s * 0.085, 0.64, 0.0), strike = s => new THREE.Vector3(s * 0.055, 0.0, 0.1), chestPt = s => new THREE.Vector3(s * 0.04, 0.33, 0.1);
    const lerp3 = (a, b, k, out) => out.copy(a).lerp(b, k);
    const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();
    /** hands: [left, right] points in the rig's space; lean: the body bends forward (+) or back (-) */
    function pose(hands, lean, crouch) {
      body.rotation.x = lean + (stoneOn ? 0.1 : 0); body.position.y = 0.17 - crouch * 0.045; body.updateMatrix();      // (the gorilla stands a little hunched forward)
      for (let i = 0; i < 2; i++) {
        const a = arms[i]; a.S.copy(a.sh.position).applyMatrix4(body.matrix);
        const H = tmpA.copy(hands[i]), reach = 0.31, d = H.distanceTo(a.S);
        if (d > reach) H.copy(a.S).lerp(hands[i], reach / d);
        ik2(a.S, H, 0.155, 0.155, poleOut[i], a.E); limb(a.up, a.S, a.E, thick.up); limb(a.low, a.E, H, thick.low); a.fist.position.copy(H);
      }
      for (const l of legs) {
        l.Hp.set(l.s * 0.065, 0.17 - crouch * 0.045, 0); l.Fp.set(l.s * 0.065, 0.02, 0.012);
        ik2(l.Hp, l.Fp, 0.085, 0.085, poleFwd, l.K); limb(l.up, l.Hp, l.K, thick.lup); limb(l.low, l.K, l.Fp, thick.llow); l.foot.position.set(l.Fp.x, 0.02, 0.03);
      }
    }
    const F = new THREE.Vector3(), hit = new THREE.Vector3();
    let lastAng = null;
    return { g, reset() {
      rig.scale.set(1.0, 1.0, 1.0); g.rotation.z = 0;
      // every time it lands somewhere else on the side of the globe that we see: at any angle round the globe (also from below, where it stands upside down), on the rim or a little way inside the picture of the globe. Never on the far side.
      let a; do { a = Math.random() * Math.PI * 2; } while (lastAng !== null && Math.abs(Math.atan2(Math.sin(a - lastAng), Math.cos(a - lastAng))) < 0.9);
      lastAng = a; MON.ang = a; MON.rho = 0.62 + Math.random() * 0.38;
    }, update(t, dt, fire) {
      const sa = Math.sin(MON.ang), ca = Math.cos(MON.ang), rho = MON.rho || 1; g.rotation.z = -MON.ang;
      F.copy(gL).add(tV3.set(sa * rho, ca * rho, rho < 0.999 ? Math.sqrt(1 - rho * rho) + 0.02 : 0));
      const u = Math.max(0, Math.min(1, (t - 0.2) / 0.7));                 // lands: falls from outside, faster and faster
      g.position.copy(F); g.position.x += sa * 0.95 * (1 - u * u); g.position.y += ca * 0.95 * (1 - u * u);
      if (u >= 1 && !MON.land) { MON.land = true; wob(0.05); golemHit(sa, ca); cue('punch'); hit.copy(F); flashAt(hit.set(F.x, F.y - 0.02, F.z + 0.05), 0.5); }
      const sq = MON.land ? Math.exp(-(t - 0.9) * 8) : 0;                  // squashes a little when the feet touch
      rig.scale.set(1.0 * (1 + 0.1 * sq), 1.0 * (1 - 0.16 * sq), 1.0 * (1 + 0.1 * sq));
      let lean = 0, crouch = 0.5 * sq, H = [idle(-1, t), idle(1, t)];
      if (t > 1.3 && !MON.c1) { MON.c1 = 1; cue('roar'); }
      if (fire) {
        const T0 = 2.0, SP = 1.05;
        for (let k = 0; k < 3; k++) {
          const uu = t - (T0 + k * SP);
          if (uu > -0.5 && uu < 0.95) {
            // before the first blow the arms go up; between the blows they are raised again
            const up = uu < 0 ? (k === 0 ? ease3((uu + 0.5) / 0.5) : 1) : 1;
            let f = 0, back = 0;
            if (uu >= 0 && uu < 0.18) f = Math.pow(uu / 0.18, 2); else if (uu >= 0.18 && uu < 0.5) f = 1; else if (uu >= 0.5) f = 1 - ease3((uu - 0.5) / 0.45);
            for (let i = 0; i < 2; i++) { const s = i ? 1 : -1; H[i] = lerp3(k === 0 ? idle(s, t) : raised(s), raised(s), up, new THREE.Vector3()); lerp3(H[i], strike(s), f, H[i]); }
            lean = -0.22 * up * (1 - f) + 0.55 * f; crouch = 0.35 * f;
            if (uu >= 0.18 && MON.hit !== k) {
              MON.hit = k; cue('punch'); wob(0.06 + 0.02 * k); golemHit(sa, ca); flashAt(hit.set(F.x, F.y - 0.01, F.z + 0.13), 0.9);
              if (k < 2) setCracks(0.35 + 0.33 * k); else { MON.done = true; setCracks(0); explode(); cue('boom'); MON.breakAt = t + 0.12; }
            }
            if (uu >= 0.18 && uu < 0.4 && k < 2) wob(0.03);
          }
        }
        if (MON.done && MON.breakAt && t >= MON.breakAt) { MON.breakAt = 0; pose(H, lean, crouch); breakApart(g, 1.2); g.visible = false; return false; }
        if (!MON.done && t > 1.9 && t < 2.5 && !MON.c2) { MON.c2 = 1; }
      } else {
        // harmless visit: beats its chest twice, then beams itself away
        const pound = t > 1.6 && t < 3.2 ? Math.abs(Math.sin((t - 1.6) * 5.2)) : 0;
        for (let i = 0; i < 2; i++) { const s = i ? 1 : -1; H[i] = lerp3(idle(s, t), chestPt(s), pound * (((Math.floor((t - 1.6) * 5.2 / Math.PI) + i) % 2) ? 1 : 0.15), new THREE.Vector3()); }
        if (pound > 0.95 && !MON.hit) { MON.hit = 1; cue('punch'); wob(0.02); } else if (pound < 0.3) MON.hit = 0;
        if (t > 3.6) { const e = (t - 3.6) / 1.1; pose(H, 0, 0.6 * Math.min(1, e * 5)); g.position.x += sa * (3.0 * e * e + 0.2 * Math.min(1, e * 6)); g.position.y += ca * (3.0 * e * e + 0.2 * Math.min(1, e * 6)); rig.scale.multiplyScalar(Math.max(0.05, 1 - 0.9 * e)); return e >= 1; }      // it jumps off into space
      }
      pose(H, lean, crouch);
      for (const e of eyes) e.scale.setScalar(0.85 + 0.35 * (fire ? 1 : 0.5 + 0.5 * Math.sin(t * 4)));
      return false;
    } };
  })();

  // ----- 3. DRILL WORM: spiky giant worm; it bores through the globe, comes out, dives in again and the globe bursts, the worm with it -----
  monsters.worm = (() => {
    const g = new THREE.Group(), skin = phong(0x7c5a38, { specular: 0x332211 }), ring = phong(0x3b2614, { flatShading: true }), bone = phong(0xe8dfc8, { shininess: 60 }), N = 20, SP = 0.105;
    const segs = [];
    for (let i = 0; i < N; i++) {
      const sg = new THREE.Group(), f = i / (N - 1), r = 0.09 * (1 - f * 0.5);
      put3(new THREE.SphereGeometry(r, 18, 12), skin, sg).scale.set(1, 1, 0.85); put3(new THREE.TorusGeometry(r * 0.98, r * 0.18, 8, 22), ring, sg);
      const L = 0.04 + f * 0.1, rad = r * 0.2 + f * 0.01;
      for (const [dx, dy, rot] of [[1, 0, -Math.PI / 2], [-1, 0, Math.PI / 2], [0, 1, 0]].concat(i > N - 9 ? [[0, -1, Math.PI]] : [])) put3(new THREE.ConeGeometry(rad, L, 6), bone, sg, dx * r * 0.95, dy * r * 0.95, 0).rotation.z = rot;
      g.add(sg); segs.push(sg);
    }
    { const tail = segs[N - 1]; put3(new THREE.ConeGeometry(0.05, 0.26, 6), bone, tail, 0, 0, -0.17).rotation.x = -Math.PI / 2;      // blade at the end of the tail
      for (const s of [-1, 1]) { const p = put3(new THREE.ConeGeometry(0.028, 0.18, 6), bone, tail, s * 0.05, 0, -0.1); p.rotation.set(-Math.PI / 2, 0, 0); p.rotateOnWorldAxis(YAX, -s * 0.5); } }
    const head = new THREE.Group(); g.add(head);
    const stripe = (() => { const cv = document.createElement('canvas'); cv.width = 128; cv.height = 128; const g2 = cv.getContext('2d'); g2.fillStyle = '#4a4f5a'; g2.fillRect(0, 0, 128, 128); g2.fillStyle = '#c9cfdb'; for (let k = -2; k < 6; k++) { g2.beginPath(); g2.moveTo(k * 32, 0); g2.lineTo(k * 32 + 22, 0); g2.lineTo(k * 32 + 86, 128); g2.lineTo(k * 32 + 64, 128); g2.fill(); } const tx = new THREE.CanvasTexture(cv); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; return tx; })();
    const drill = new THREE.Group(); head.add(drill); drill.position.z = 0.13;
    const cone = put3(new THREE.ConeGeometry(0.085, 0.26, 24, 1), new THREE.MeshPhongMaterial({ map: stripe, specular: 0xffffff, shininess: 90 }), drill); cone.rotation.x = Math.PI / 2;
    for (let k = 0; k < 3; k++) {      // three metal ridges wind around the cone: they show the turning
      const pts = []; for (let i = 0; i <= 28; i++) { const u = i / 28, rr = 0.088 * (1 - u) + 0.006, a = u * Math.PI * 2 * 2.5 + k * Math.PI * 2 / 3; pts.push(new THREE.Vector3(Math.cos(a) * rr, Math.sin(a) * rr, -0.13 + u * 0.26)); }
      put3(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 56, 0.011, 6), phong(0xdfe5f0, { specular: 0xffffff, shininess: 100 }), drill);
    }
    put3(new THREE.TorusGeometry(0.095, 0.024, 10, 26), ring, head);
    const mouthGlow = put3(new THREE.CircleGeometry(0.088, 24), new THREE.MeshBasicMaterial({ color: 0xff5a1a }), head, 0, 0, -0.006);
    for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283; put3(new THREE.ConeGeometry(0.014, 0.075, 5), phong(0xf2ead2), head, Math.cos(a) * 0.105, Math.sin(a) * 0.105, 0.03).rotation.x = Math.PI / 2; }
    let path = null, pts = null, L = 1, dA = 0, dB = 0, dC = 0, tEnd = 5, holesMade = [false, false, false];
    const holeAtPoint = (p, n, i) => { const h = holes[i]; h.visible = true; h.position.copy(p).addScaledVector(n, 0.003).applyMatrix4(camera.matrixWorld); h.lookAt(tV3.copy(n).transformDirection(camera.matrixWorld).add(h.position)); h.scale.setScalar(0.01); h.userData.born = MON.t; };
    const distTo = p => { let best = 0, bd = 1e9; for (let i = 0; i < pts.length; i++) { const d = pts[i].distanceToSquared(p); if (d < bd) { bd = d; best = i; } } return best / (pts.length - 1) * L; };
    const nrm = (x, y, z, r) => new THREE.Vector3(x, y, z).normalize().multiplyScalar(r).add(gL);
    const normals = [];
    function makePath(fire) {
      const s = MON.side, hw = MON.hw, hh = MON.hh, z0 = gL.z, P = (x, y, z) => new THREE.Vector3(x, y, z), ph = MON.wphi || 0, ZAX_ = new THREE.Vector3(0, 0, 1), turn = v => v.sub(gL).applyAxisAngle(ZAX_, ph).add(gL);
      if (fire) {
        const nA = P(-s * 0.15, 0.40, 0.9).normalize().applyAxisAngle(ZAX_, ph), nB = P(s * 0.98, 0.35, 0.15).normalize().applyAxisAngle(ZAX_, ph), nC = P(-s * 0.45, 0.15, 0.95).normalize().applyAxisAngle(ZAX_, ph);
        normals.length = 0; normals.push(nA, nB, nC);
        const w = [P(s * (hw + 1.0), hh * 0.95, z0 + 0.9), P(s * hw * 0.35, hh * 0.98, z0 + 0.8), nrm(-s * 0.15, 0.55, 0.82, 1.4), nrm(nA.x, nA.y, nA.z, 1.0), nrm(s * 0.35, 0.05, 0.45, 0.55), nrm(nB.x, nB.y, nB.z, 1.0),
          nrm(s * 1.25, 0.7, 0.2, 1.5), P(s * hw * 0.25, hh * 0.9, z0 + 0.9), nrm(-s * 0.5, 0.5, 1.0, 1.45), nrm(nC.x, nC.y, nC.z, 1.0), nrm(-s * 0.1, -0.05, 0.4, 0.5), gL.clone()];
        for (const i of [0, 1, 2, 4, 6, 7, 8, 10]) turn(w[i]);      // (3, 5 and 9 are made from the turned normals nA, nB, nC; 11 is the middle of the globe)
        path = new THREE.CatmullRomCurve3(w, false, 'centripetal'); L = path.getLength(); pts = path.getSpacedPoints(900);
        dA = distTo(w[3]); dB = distTo(w[5]); dC = distTo(w[9]);
        const speedAt = t => 2.3 * t + 0.1 * t * t; let tt = 0; while (speedAt(tt) < L + N * SP * 0.55) tt += 0.02; tEnd = tt;
      } else {
        path = new THREE.CatmullRomCurve3([P(s * (hw + 1.2), hh * 0.85, z0 + 0.8), P(s * hw * 0.35, hh * 0.98, z0 + 0.9), P(-s * hw * 0.1, hh * 0.5, z0 + 1.0), P(-s * hw * 0.55, hh * 0.85, z0 + 0.8), P(-s * (hw + 1.6), hh * 0.7, z0 + 0.5)].map(turn), false, 'centripetal');
        L = path.getLength();
      }
    }
    let lastPhi = null;
    return { g, reset() {
      path = null; for (const h of holes) h.visible = false; holesMade = [false, false, false]; g.visible = true; drill.rotation.z = 0;
      // the whole performance (entrance, the three holes, exit) is turned by a random angle round the globe: it starts and bores in somewhere else every time (always on the side we see)
      let a; do { a = Math.random() * Math.PI * 2; } while (lastPhi !== null && Math.abs(Math.atan2(Math.sin(a - lastPhi), Math.cos(a - lastPhi))) < 1.0); lastPhi = a; MON.wphi = a;
    }, update(t, dt, fire) {
      if (!path) makePath(fire);
      const travel = fire ? tEnd : 5.8, d = fire ? 2.3 * t + 0.1 * t * t : L * Math.min(1, t / travel) * 1.0 + (fire ? 0 : N * SP * 0 );
      const sHead = fire ? d : (L + N * SP) * Math.min(1, t / travel);
      const at = (sv, out) => path.getPointAt(Math.max(0, Math.min(1, sv / L)), out);
      at(sHead, head.position); at(sHead + 0.03, tV1); head.lookAt(tV2.copy(tV1).applyMatrix4(camera.matrixWorld));
      drill.rotation.z += dt * 17; stripe.offset.x -= dt * 2.2;
      for (let i = 0; i < N; i++) { const sv = sHead - (i + 1) * SP; at(sv, segs[i].position); at(sv + 0.03, tV1); segs[i].lookAt(tV2.copy(tV1).applyMatrix4(camera.matrixWorld)); segs[i].rotateZ(Math.sin(t * 5 + i * 0.7) * 0.15); segs[i].visible = sv > -0.03; }
      if (t > 0.6 && !MON.c1) { MON.c1 = 1; cue('roar'); }
      if (fire) {
        // the holes stay where the worm bored: they belong to the globe, not to the picture
        [[dA, 0], [dB, 1], [dC, 2]].forEach(([dd, i]) => { if (!holesMade[i] && sHead >= dd - 0.05) { holesMade[i] = true; holeAtPoint(tV1.copy(normals[i]).add(gL), normals[i], i); cue(i === 0 ? 'drill' : 'crack'); wob(0.025); } });
        for (const h of holes) if (h.visible) h.scale.setScalar(Math.min(1, 0.05 + (MON.t - h.userData.born) * 3.5));
        if (sHead > dA && sHead < dC + 0.3) wob(0.012);
        const inside = ease3((t - (tEnd - 0.2)) / 0.9);
        if (!MON.done && t > tEnd - 0.2) { setCracks(inside); wob(0.012 + 0.05 * inside); if (!MON.c3) { MON.c3 = 1; cue('crack'); } }
        if (!MON.done && t > tEnd + 0.75) { MON.done = true; setCracks(0); for (const h of holes) h.visible = false; explode(); cue('boom'); g.visible = false; }      // the worm is blown up with the globe: nothing of it is left
        mouthGlow.material.color.setHSL(0.05, 1, 0.5 + 0.2 * Math.sin(t * 20));
        return false;
      }
      return t >= travel;
    } };
  })();

  // ----- 4. MAW: a creature of many eyes and one big red kiss-mouth. One kiss, a huge shock wave shakes the globe until it bursts, the mouth sucks the pieces in, swells, shakes and bursts itself -----
  monsters.maw = (() => {
    const g = new THREE.Group(), rig = new THREE.Group(); g.add(rig);
    const bodyM = phong(0x2d0e36, { specular: 0x664477, shininess: 30 });
    put3(rockGeo(0.5, 3, 0.05, 9), bodyM, rig).scale.set(0.58, 0.52, 0.46);
    for (let i = 0; i < 11; i++) { const a = i / 10 * 3.3 - 0.08; put3(new THREE.ConeGeometry(0.03, 0.14, 6), phong(0x170718), rig, Math.cos(a) * 0.28, Math.sin(a) * 0.26 + 0.04, -0.13).rotation.z = a - Math.PI / 2; }
    const eyeM = new THREE.MeshBasicMaterial({ color: 0xffe14a }), pupM = new THREE.MeshBasicMaterial({ color: 0x000000 }), eyes = [];
    for (let i = 0; i < 11; i++) { const a = 0.32 + i / 10 * 2.5, r = 0.215, e = put3(new THREE.SphereGeometry(0.03 + (i % 3) * 0.004, 14, 10), eyeM, rig, Math.cos(a) * r * 1.08, Math.sin(a) * r * 0.95 + 0.04, 0.17); put3(new THREE.SphereGeometry(0.013, 8, 6), pupM, e, 0, -0.003, 0.024); eyes.push(e); }
    const mouth = new THREE.Group(); rig.add(mouth);
    const lipMat = phong(0xc4102e, { specular: 0xffb0b8, shininess: 90 });
    const lipGeo = sh => new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.01, bevelSegments: 3, curveSegments: 16 });
    const upShape = new THREE.Shape(); upShape.moveTo(-0.15, 0); upShape.quadraticCurveTo(-0.1, 0.06, -0.035, 0.055); upShape.quadraticCurveTo(0, 0.033, 0.035, 0.055); upShape.quadraticCurveTo(0.1, 0.06, 0.15, 0); upShape.quadraticCurveTo(0, -0.012, -0.15, 0);
    const loShape = new THREE.Shape(); loShape.moveTo(-0.15, 0); loShape.quadraticCurveTo(0, -0.012, 0.15, 0); loShape.quadraticCurveTo(0.11, -0.095, 0, -0.1); loShape.quadraticCurveTo(-0.11, -0.095, -0.15, 0);
    const lipG = new THREE.Group(); mouth.add(lipG);
    const upper = new THREE.Mesh(lipGeo(upShape), lipMat), lower = new THREE.Mesh(lipGeo(loShape), lipMat); lipG.add(upper, lower);
    const inner = put3(new THREE.CircleGeometry(0.13, 32), new THREE.MeshBasicMaterial({ color: 0x1a0006 }), mouth, 0, 0, -0.005);
    const vortexU = { time: timeU, spin: { value: 1 } };
    const vortex = put3(new THREE.CircleGeometry(0.13, 40), new THREE.ShaderMaterial({ uniforms: vortexU, transparent: true,
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float time; uniform float spin; varying vec2 vUv;
        void main() { vec2 d = vUv - 0.5; float r = length(d) * 2.0, a = atan(d.y, d.x);
          float sw = sin(a * 5.0 + log(r + 0.02) * 9.0 - time * spin * 6.0) * 0.5 + 0.5;
          vec3 c = mix(vec3(0.0), vec3(0.7, 0.1, 0.4), sw * smoothstep(0.0, 0.9, r)) + vec3(1.0, 0.4, 0.8) * pow(sw, 8.0) * r * spin * 0.25;
          gl_FragColor = vec4(c * (1.0 - smoothstep(0.92, 1.0, r)), 1.0); }` }), mouth, 0, 0, -0.002);
    mouth.scale.setScalar(1.25);
    const ringTex = g2 => radial(g2, 64, 64, 64, [[0, 'rgba(255,160,220,0)'], [0.66, 'rgba(255,170,230,0)'], [0.82, 'rgba(255,225,248,1)'], [0.92, 'rgba(255,120,210,0.7)'], [1, 'rgba(255,100,200,0)']]);
    const waves = [glowSprite(ringTex, 128, 128), glowSprite(ringTex, 128, 128), glowSprite(ringTex, 128, 128)];
    for (const w of waves) { w.renderOrder = 50; camera.add(w); }
    const mw = new THREE.Vector3(), mw2 = new THREE.Vector3(), P0 = new THREE.Vector3(), origin = new THREE.Vector3();
    /** kiss: 0 = relaxed, 1 = puckered. open: 0 = closed, 1 = wide open */
    function lips(kiss, open) {
      const w = 1 - 0.5 * kiss; lipG.scale.set(w, 1 + 0.25 * kiss, 1 + 0.9 * kiss); lipG.position.z = 0.03 * kiss;
      upper.position.y = 0.004 + 0.04 * open; lower.position.y = -0.004 - 0.1 * open;
      inner.scale.set(w * 1.05, 0.12 + open * 1.05, 1); vortex.scale.set(w * 1.05, 0.12 + open * 1.05, 1); vortex.visible = !modelOn && open > 0.3;
    }
    // the new model made in Blender (assets/models/maw.glb, built by tools/blender/build_maw.py): big crimson body, toothy mouth with a tongue, seven eyes, eight curled tentacles.
    // Until it is loaded (or when it cannot be loaded) the old drawn monster is used.
    // the arms are not part of the model: they are calculated every frame, so that they really run down to the globe and wind round it (like the kraken's)
    const mawTentMat = new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0x553038, shininess: 35 }), mawTents = [];
    for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(new THREE.BufferGeometry(), mawTentMat); m.frustumCulled = false; m.visible = false; g.add(m); mawTents.push(m); }
    // the head is a film: 59 pictures (assets/models/maw_head.webp: 8 x 8 sheet of 512 px pictures, made in Moho / by the user) on a plane that always faces the camera
    let lastOpen = 0, lastKiss = 0, modelOn = false, headM = null, clipNow = 'lauern', clipT0 = 0;
    const HEAD_S = 0.95;      // the picture is HEAD_S big in the world (the globe is 2 big)
    // three films (sheets of pictures, 7 x 6 of 384 px): lauern = quiet loop, fauchen = roars once (ends with the mouth wide open), saugen = loop while it sucks the globe in. The user can replace each one in the editor.
    const CLIPS = { lauern: { url: 'assets/models/maw_head.webp', n: 40, cols: 7, rows: 6, fps: 20, loop: true }, fauchen: { url: 'assets/models/maw_fauchen.webp', n: 40, cols: 7, rows: 6, fps: 20, loop: false }, saugen: { url: 'assets/models/maw_saugen.webp', n: 40, cols: 7, rows: 6, fps: 20, loop: true } };
    async function loadClip(name) {
      const c = CLIPS[name]; let url = c.url, meta = { n: c.n, cols: c.cols, rows: c.rows, fps: c.fps };
      try {
        const own = window.api && window.api.mawGet ? await window.api.mawGet(name) : null; if (own && own.url) { url = own.url; meta = own; }
        const tex = await new THREE.TextureLoader().loadAsync(url);
        tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter;
        const old = c.tex; Object.assign(c, { tex, n: meta.n, cols: meta.cols, rows: meta.rows, fps: meta.fps || 20, fa: (tex.image.width / meta.cols) / (tex.image.height / meta.rows) });
        if (old && old !== tex) { if (headM && headM.material.map === old) headM.material.map = tex; old.dispose(); }
        return true;
      } catch (e) { return false; }
    }
    async function loadHead() {
      const ok = await loadClip('lauern'); loadClip('fauchen'); loadClip('saugen');
      if (!ok || headM) { if (headM && CLIPS.lauern.tex) headM.userData.fa = CLIPS.lauern.fa; return; }
      const c = CLIPS.lauern, fa = c.fa;
      // drawn after everything that flies around (satellites, moon ...), so they pass BEHIND the head and never through it
      headM = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: c.tex, transparent: true, depthTest: false, depthWrite: false, alphaTest: 0.02 }));
      headM.position.set(0, -0.02, 0.2); headM.frustumCulled = false; headM.renderOrder = 45;
      headM.userData.base = fa >= 1 ? [HEAD_S, HEAD_S / fa] : [HEAD_S * fa, HEAD_S];
      for (const ch of rig.children.slice()) if (ch !== mouth) ch.visible = false;
      lipG.visible = false; inner.visible = false; vortex.visible = false;
      headM.layers.enable(1);      // (the layer that stays when the globe bursts: without it the head would vanish exactly when it sucks)
      rig.add(headM); modelOn = true;
    }
    mawReload = loadHead; loadHead();
    // the suction: a pink whirl of light arms and rings that run into the mouth, drawn over the head and over the flying pieces
    const suckU = { time: timeU, amt: { value: 0 } };
    const suckFx = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms: suckU, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float time; uniform float amt; varying vec2 vUv;
        void main() { vec2 d = (vUv - 0.5) * 2.0; float r = length(d), a = atan(d.y, d.x);
          float arms = pow(max(sin(a * 3.0 + log(r + 0.04) * 6.0 + time * 9.0), 0.0), 3.0), ring = pow(max(sin(r * 14.0 + time * 14.0), 0.0), 4.0) * 0.5;
          float fall = smoothstep(1.0, 0.25, r) * smoothstep(0.0, 0.22, r);
          vec3 col = mix(vec3(1.0, 0.35, 0.7), vec3(1.0, 0.92, 1.0), arms);
          gl_FragColor = vec4(col * (arms * 0.85 + ring * 0.45) * fall * amt, 1.0); }` }));
    suckFx.renderOrder = 48; suckFx.layers.enable(1); suckFx.frustumCulled = false; suckFx.visible = false; suckFx.position.set(-0.02, -0.04, 0.22); suckFx.scale.setScalar(1.7); rig.add(suckFx);
    /** which film runs now: t = time of the monster, fire = it destroys the globe */
    function headFrame(t, fire) {
      let name = 'lauern', t0 = 0;
      if (fire && MON.burst) { name = 'saugen'; t0 = MON.burstT || 0; }
      else if (fire && t >= 1.3) { name = 'fauchen'; t0 = 1.3; }
      if (!CLIPS[name].tex) name = 'lauern';
      const c = CLIPS[name]; if (name !== clipNow) { clipNow = name; headM.material.map = c.tex; headM.material.needsUpdate = true; }
      const u = Math.max(0, (name === 'lauern' && fire ? timeU.value : name === 'lauern' ? t : t - t0)) * c.fps, fi = c.loop ? Math.floor(u) % c.n : Math.min(c.n - 1, Math.floor(u));
      c.tex.repeat.set(1 / c.cols, 1 / c.rows); c.tex.offset.set((fi % c.cols) / c.cols, 1 - (Math.floor(fi / c.cols) + 1) / c.rows);
      const bs = headM.userData.base, k = c.fa ? CLIPS.lauern.fa / c.fa : 1; return bs;
    }
    return { g, reset() { g.visible = true; rig.scale.setScalar(1); rig.rotation.z = 0; suckFx.visible = false; for (const m of mawTents) m.visible = false; for (const w of waves) w.visible = false; }, update(t, dt, fire) {
      P0.copy(hover(t, 1.2, 0.32, 0.5)); g.position.copy(P0);
      mouth.lookAt(mw.copy(gL).add(tV3.set(0, 0, 3)).applyMatrix4(camera.matrixWorld)); mouth.position.set(modelOn ? -0.02 : 0, modelOn ? -0.04 : -0.06, modelOn ? 0.2 : 0.19);
      let kiss = 0, open = 0;
      const k0 = 1.5, u = (t - k0) / 0.6;      // one single kiss, no smacking
      if (u > 0 && u < 1) kiss = Math.sin(Math.PI * Math.min(1, u * 1.1)); if (t >= k0 && t - dt < k0) cue('kiss');
      if (fire) {
        // the shock wave leaves the mouth, three rings one behind the other, and hits the globe
        const W0 = 2.15, WD = 0.75;
        waves.forEach((w, i) => {
          const uu = (t - W0 - i * 0.12) / WD;
          if (uu > 0 && uu < 1.15) { w.visible = true; mw.copy(mouth.getWorldPosition(mw2)).applyMatrix4(tM1.copy(camera.matrixWorld).invert()); w.position.copy(mw).lerp(gL, Math.min(1, uu)); w.scale.setScalar(0.3 + uu * 3.6); w.material.opacity = uu < 1 ? 1 : Math.max(0, 1 - (uu - 1) * 6); } else w.visible = false;
        });
        if (t >= W0 && t - dt < W0) cue('wave');
        { const R0 = Math.max(0.05, W0 - mawLead); if (t >= R0 && t - dt < R0) cue('mawroar'); }
        const hitT = W0 + WD;
        if (t > hitT - 0.05 && !MON.done && !MON.burst) {                       // the globe shakes and cracks
          const s = Math.min(1, (t - hitT) / 1.0); setCracks(ease3(s) * 0.95, 0xff8ad0); wob(0.05 + 0.07 * s);
          if (!MON.c2) { MON.c2 = 1; cue('crack'); }
        }
        if (t > hitT + 1.0 && !MON.burst) {                                      // the globe bursts, its pieces are pulled into the mouth
          MON.burst = true; MON.burstT = t; setCracks(0); explode({ pull: mouth }); cue('bang'); cue('suck');      // (the end of the globe is only reported with the second burst, when the pieces are set free)
        }
        if (MON.burst) {
          const s = ease3((t - (hitT + 1.0)) / 2.0); open = Math.max(open, ease3((t - (hitT + 0.85)) / 0.4));
          rig.scale.setScalar(1 + 0.9 * s); rig.scale.multiplyScalar(1 + 0.035 * Math.sin(t * 17) * Math.min(1, s * 3));      // the more it swallows, the fatter it gets (and it throbs)
          suckFx.visible = !MON.done; suckU.amt.value = ease3((t - MON.burstT) / 0.5) * (1 - ease3((t - (hitT + 3.0)) / 0.2)); suckFx.rotation.z = 0;
          const v = ease3((t - (hitT + 2.4)) / 0.8); if (v > 0) { rig.scale.multiplyScalar(1 + 0.06 * Math.sin(t * 70) * v); g.position.x += (Math.random() - 0.5) * 0.04 * v; g.position.y += (Math.random() - 0.5) * 0.04 * v; if (!MON.c1b) { MON.c1b = 1; cue('squeeze'); } }
          if (t > hitT + 3.2 && !MON.done) { MON.done = true; origin.copy(g.getWorldPosition(mw2)); releasePieces(origin); cue('boom'); g.visible = false; breakApart(g, 1.6, 0.9); }      // it bursts like the globe did (only its own pieces; the globe is destroyed just once)
        }
        lips(Math.max(0, kiss * (1 - open)), open); lastOpen = open; lastKiss = kiss * (1 - open);
      } else {
        lips(kiss, 0); lastOpen = 0; lastKiss = kiss;
        if (t > 1.3 && !MON.c1) { MON.c1 = 1; cue('roar'); }
        { const u = Math.min(1, t / 6.0); P0.set((MON.hw + 0.9) * Math.cos(u * Math.PI), gL.y + 0.12 + 0.05 * Math.sin(u * Math.PI * 3), -MON.D); g.position.copy(P0); if (u >= 1) return true; }      // a harmless visit (preview): only the head, no arms; it floats once over the globe from the right to the left and is gone
      }
      for (let i = 0; i < eyes.length; i++) eyes[i].scale.set(1, (t * 0.9 + i * 0.37) % 2.4 < 0.12 ? 0.12 : 1, 1);
      if (modelOn) {      // the film runs (the last picture equals the first one, so it is left out), the head swells with the open mouth
        const tt = timeU.value, bs = headFrame(t, fire) || [HEAD_S, HEAD_S];
        headM.scale.set(bs[0], bs[1], 1);
        if (!fire) { headM.rotation.z = 0.07 * Math.sin(t * 2.3); headM.position.y = -0.02 + 0.02 * Math.sin(t * 3.1); } else { headM.rotation.z = 0; headM.position.y = -0.02; }      // (preview: it also sways and bobs a little, so it is clearly alive)
        // eight arms: out of the sides of the body, down to the globe, then each one winds round it on its own great circle; while the globe cracks they tighten
        const hitT = 2.9, rel = fire && MON.burst ? ease3((t - (hitT + 1.0)) / 0.7) : 0;
        const reach = Math.max(0.04, (fire ? ease3((t - 0.5) / 1.5) : 0.6 * ease3((t - 0.9) / 1.6)) * (1 - 0.95 * rel)), squeeze = fire ? ease3((t - 1.8) / 1.2) * (1 - rel) : 0;
        const cg = mC.copy(gL).sub(P0), dG = tV3.copy(cg).normalize().clone(), d0 = tV1.copy(P0).sub(gL).normalize().clone(), ref = Math.abs(d0.y) < 0.9 ? YAX : tV2.set(1, 0, 0);
        const t1 = new THREE.Vector3().crossVectors(d0, ref).normalize(), t2 = new THREE.Vector3().crossVectors(d0, t1);
        MON.odd = !MON.odd;
        if (!fire) for (const m of mawTents) m.visible = false;
        for (let i = MON.odd ? 0 : 1; fire && i < 8; i += 2) {
          mawTents[i].visible = true;
          const a = i / 8 * 6.283 + 0.4, sgn = i % 2 ? -1 : 1, tau = i / 8 * Math.PI, wr = Math.sin(tt * 2.2 + i * 1.7) * (1 - squeeze) * 0.1;
          const R = 1.05 - squeeze * 0.035 + wr * 0.2, tang = t1.clone().multiplyScalar(Math.cos(tau)).addScaledVector(t2, Math.sin(tau)).multiplyScalar(sgn);
          const r0 = new THREE.Vector3(Math.cos(a) * 0.13, -0.12 + Math.sin(a) * 0.05, 0.0);      // the arms start in the middle of the head (it is drawn over them), so no thick stumps stick out beside it
          const pts = [r0.clone(), r0.clone().addScaledVector(dG, 0.18).add(new THREE.Vector3(Math.cos(a) * 0.1, 0, 0.04)), r0.clone().lerp(cg.clone().addScaledVector(d0, 1.16), 0.55).add(new THREE.Vector3(Math.cos(a) * 0.12, 0, 0.05)), cg.clone().addScaledVector(d0, 1.14)];
          for (let k = 0; k <= 12; k++) { const ph = 0.25 + k * 0.4; pts.push(cg.clone().addScaledVector(d0, Math.cos(ph) * R).addScaledVector(tang, Math.sin(ph) * R)); }
          const old = mawTents[i].geometry; mawTents[i].geometry = tentacleGeo(pts, reach, 0.085, cg, 26, [0.42, 0.02, 0.07, 0.72, 0.16, 0.26]); old.dispose();
        }
      }
      return false;
    } };
  })();

  // ----- 5. FROST CRYSTALS: five small crystals fly in from different sides and settle at different places of the globe; the ice spreads from them until the globe bursts -----
  monsters.frost = (() => {
    const g = new THREE.Group();
    // A transparent 2D illustration, kept behind the globe while real 3D crystals fly forward.
    const frostTexture = new THREE.TextureLoader().load('assets/frost-guardian.png');
    frostTexture.colorSpace = THREE.SRGBColorSpace;
    const frostSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: frostTexture, transparent: true, depthWrite: false, opacity: 0 }));
    frostSprite.renderOrder = 3; g.add(frostSprite);
    const mistBase = glowSprite(ctx => radial(ctx, 64, 64, 63, [[0,'rgba(210,245,255,.7)'],[.35,'rgba(120,210,255,.35)'],[1,'rgba(90,175,255,0)']]),128,128,false);
    const mist = Array.from({length:5}, () => { const sp=mistBase.clone(); sp.material=mistBase.material.clone(); sp.visible=true; sp.renderOrder=4; g.add(sp); return sp; });
    const sparkleBase = glowSprite(ctx => { radial(ctx,64,64,62,[[0,'rgba(255,255,255,1)'],[.12,'rgba(220,250,255,.9)'],[.5,'rgba(100,200,255,.25)'],[1,'rgba(0,100,255,0)']]); ctx.fillStyle='rgba(255,255,255,.9)'; ctx.fillRect(62,12,4,104); ctx.fillRect(12,62,104,4); },128,128);
    const glints = Array.from({length:13}, () => { const sp=sparkleBase.clone(); sp.material=sparkleBase.material.clone(); sp.visible=true; sp.renderOrder=5; g.add(sp); return sp; });
    const crys = new THREE.MeshPhongMaterial({ color: 0xbfeaff, emissive: 0x1d5c7a, specular: 0xffffff, shininess: 110, flatShading: true, transparent: true, opacity: 0.92 });
    const N_ = [new THREE.Vector3(-0.55, 0.45, 0.7), new THREE.Vector3(0.55, 0.45, 0.7), new THREE.Vector3(0, 0.0, 1), new THREE.Vector3(-0.72, -0.45, 0.52), new THREE.Vector3(0.72, -0.45, 0.52)].map(v => v.normalize());
    const SRC = [[-1, 0.85], [1, 0.85], [0, 1.35], [-1, -0.7], [1, -0.7]];
    const gem = glowSprite(g2 => radial(g2, 64, 64, 64, [[0, '#ffffff'], [0.25, 'rgba(160,230,255,0.9)'], [0.6, 'rgba(60,160,255,0.35)'], [1, 'rgba(0,80,255,0)']]), 128, 128);
    const cr = N_.map(() => {
      const c = new THREE.Group(); g.add(c);
      const main = put3(new THREE.OctahedronGeometry(1, 0), crys, c); main.scale.set(0.05, 0.2, 0.05); main.position.y = 0.08;
      for (let i = 0; i < 5; i++) { const m = put3(new THREE.OctahedronGeometry(1, 0), crys, c); const a = i / 5 * 6.283; m.scale.set(0.03, 0.1 + (i % 2) * 0.05, 0.03); m.position.set(Math.cos(a) * 0.045, 0.03, Math.sin(a) * 0.045); m.rotation.set(Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6); }
      const glow = gem.clone(); glow.material = gem.material.clone(); glow.visible = true; glow.scale.setScalar(0.28); glow.position.y = 0.06; c.add(glow);
      c.visible = false; return c;
    });
    const start = N_.map(() => new THREE.Vector3()), land = N_.map(() => new THREE.Vector3()), tmp = new THREE.Vector3(), qq = new THREE.Quaternion(), qs = new THREE.Quaternion();
    let ready = false, startHeight = 0;
    return { g, reset() { ready = false; startHeight = cam.h; frostSprite.material.opacity = 0; frostSprite.visible = true; g.visible = true; for (const c of cr) { c.visible = false; c.scale.setScalar(1); } }, update(t, dt, fire) {
      g.position.set(0, 0, 0);
      const zoomIn = ease3(Math.min(1, t / 1.4));
      const zoomOut = MON.done ? ease3(Math.min(1, Math.max(0, t - MON.breakAt) / 1.0)) : 0;
      cam.h = startHeight + 2.4 * zoomIn * (1 - zoomOut);
      const appear = ease3(Math.min(1, t / 1.1)), vanish = MON.done ? 1 - zoomOut : 1;
      frostSprite.position.set(gL.x, gL.y + MON.hh * (1.05 + 0.012 * Math.sin(t * 2)), gL.z - 1.4);
      const breathing = 1 + 0.012 * Math.sin(t * 2.7);
      frostSprite.scale.set(MON.hw * 2.9 * appear * breathing, MON.hw * 1.63 * appear * breathing, 1);
      frostSprite.material.opacity = appear * vanish;
      frostSprite.material.rotation = 0.008 * Math.sin(t * 1.7) + (MON.done ? zoomOut * 0.25 : 0);
      const fw=frostSprite.scale.x, fh=frostSprite.scale.y;
      mist.forEach((sp,i)=>{ const u=(t*.075+i*.21)%1; sp.position.set(frostSprite.position.x+(u-.5)*fw*.95, frostSprite.position.y-fh*.30+Math.sin(t*.8+i)*fh*.05, frostSprite.position.z+.08); sp.scale.set(fw*.36,fh*.28,1); sp.material.opacity=appear*vanish*.18*(.65+.35*Math.sin(Math.PI*u)); });
      glints.forEach((sp,i)=>{ const x=(((i*47)%97)/96-.5)*.76, y=(((i*37+13)%89)/88-.5)*.60, flash=Math.pow(Math.max(0,Math.sin(t*(1.4+(i%3)*.25)+i*2.2)),9); sp.position.set(frostSprite.position.x+x*fw,frostSprite.position.y+y*fh,frostSprite.position.z+.1); sp.scale.setScalar(fw*(.025+.025*flash)); sp.material.opacity=appear*vanish*flash*.9; });
      if (!MON.c1 && t > .15) { MON.c1 = 1; cue('freeze'); }
      if (!ready) {
        ready = true;
        N_.forEach((n, i) => { start[i].set(SRC[i][0] * MON.hw * 0.65, MON.hh * 0.35, gL.z + 0.5); land[i].copy(n).multiplyScalar(fire ? 1.06 : 1.5).add(gL); });
      }
      const fl = 1.3;
      cr.forEach((c, i) => {
        if (fire) land[i].copy(N_[i]).multiplyScalar(1.06).add(gL);
        if (!fire) { const a = t * 1.3 + i * 1.256; land[i].set(Math.cos(a) * 1.5, 0.15 + Math.sin(a * 1.7 + i) * 0.4, Math.sin(a) * 1.3).add(gL); }      // harmless visit: the target is the moving place on its own orbit, so the way in runs into the orbit without a jump
        const t0 = 1.5 + i * 0.18, f = Math.max(0, Math.min(1, (t - t0) / fl)), e = ease3(f); c.visible = t > t0;
        c.position.lerpVectors(start[i], land[i], e); c.position.y += 0.35 * Math.sin(Math.PI * f) * (1 - e);
        qs.setFromUnitVectors(YAX, tmp.copy(land[i]).sub(gL).normalize());                         // when it lands it stands on the globe
        if (f < 1) { qq.setFromAxisAngle(tV3.copy(land[i]).sub(start[i]).normalize(), t * 9 + i); c.quaternion.copy(qq).slerp(qs, e); } else c.quaternion.copy(qs);
        c.children[c.children.length - 1].material.opacity = 0.7 + 0.3 * Math.sin(t * 8 + i);
      });
      const landed = 1.5 + 4 * 0.18 + fl;
      if (fire) {
        if (t >= landed && !MON.split) {
          MON.split = true; wob(0.03);
          iceU.nd.value = N_.length; N_.forEach((n, i) => iceU.dirs.value[i].copy(n).transformDirection(camera.matrixWorld)); iceShell.visible = true;
        }
        if (MON.split && !MON.done) {
          iceU.amt.value = ease3((t - landed) / 2.4); iceU.crack.value = ease3((t - landed - 2.4) / 0.7);
          if (t > landed + 2.4 && !MON.c3) { MON.c3 = 1; cue('crack'); }
          if (t > landed + 2.4) wob(0.015 + 0.05 * iceU.crack.value);
          if (t > landed + 3.1) { MON.done = true; MON.breakAt = t; iceShell.visible = false; cr.forEach(c => c.visible = false); explode({ ice: true }); cue('boom'); }      // globe and crystals burst, no crystal is left
        }
        return false;
      }
      // harmless visit: the crystals circle above the globe, then they shatter
      if (t > 4.2) { const e = (t - 4.2) / 1.5; frostSprite.material.opacity = Math.max(0, 1-e); cam.h = startHeight + 2.4 * (1-Math.min(1,e)); cr.forEach(c => { c.position.x += MON.ex * e * e * (MON.hw + MON.hh) * 1.3; c.position.y += MON.ey * e * e * (MON.hw + MON.hh) * 1.3; }); return e >= 1; }      // they leave the picture
    } };
  })();

  // ----- 6. METEOR: a huge burning rock comes in from the side and hits the globe, leaves a giant crater, the planet trembles and bursts -----
  monsters.meteor = (() => {
    const g = new THREE.Group(), tgt = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), nrm = new THREE.Vector3(), p0 = new THREE.Vector3(), p1 = new THREE.Vector3();
    const FL0 = 0.5, FL = 0.95;
    let lastM = null;
    return { g, reset() {
      if (MON.mode === 'fire') cometTail.visible = cometHead.visible = cometFire.visible = false; MON.mset = false;
      // the meteor hits a different place of the visible side each time and comes from outside, from the direction of that place (somewhat to the side)
      let ph, th; do { ph = Math.random() * Math.PI * 2; th = 0.15 + Math.random() * 0.85; } while (lastM && Math.hypot(Math.sin(th) * Math.cos(ph) - lastM[0], Math.sin(th) * Math.sin(ph) - lastM[1]) < 0.45);
      lastM = [Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph)]; MON.mn = new THREE.Vector3(Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph), Math.cos(th)); MON.mpsi = ph + (Math.random() - 0.5) * 1.1;
    }, update(t, dt, fire) {
      if (!fire) { if (!MON.c1) { MON.c1 = 1; startComet(); } return t > 0.2; }      // a harmless visit: the comet with its tail passes by
      if (!MON.mset) {
        MON.mset = true; MON.hit = 0; const s = MON.side;
        nrm.copy(MON.mn || tV3.set(s * 0.55, 0.18, 0.82).normalize()); tgt.copy(nrm).add(gL);
        { const far = MON.hw + MON.hh + 2.2, psi = MON.mpsi == null ? 0 : MON.mpsi; a.set(tgt.x + Math.cos(psi) * far, tgt.y + Math.sin(psi) * far, gL.z + 1.0); }
        for (const sp of [cometTail, cometHead, cometFire]) sp.visible = false;
      }
      // the flight: faster and faster, tail and fire point backwards
      const u = Math.max(0, Math.min(1, (t - FL0) / FL));
      if (t > 0.25 && !MON.c1) { MON.c1 = 1; cue('roar'); }
      if (u > 0 && !MON.hit) {
        const e = u * u; b.lerpVectors(a, tgt, e); b.applyMatrix4(camera.matrixWorld);
        p0.copy(a).project(camera); p1.copy(tgt).project(camera);
        const rot = Math.atan2((p1.y - p0.y) * RENDER_H, (p1.x - p0.x) * RENDER_W), flick = 0.86 + 0.09 * Math.sin(timeU.value * 31);
        for (const sp of [cometTail, cometFire]) { sp.position.copy(b); sp.material.rotation = rot; sp.visible = true; } cometHead.position.copy(b); cometHead.visible = true;
        cometTail.scale.set(4.6, 0.75, 1); cometTail.material.opacity = 0.95; cometFire.scale.set(1.5 * flick, 0.7, 1); cometFire.material.opacity = 1; cometHead.scale.setScalar(0.42 * flick); cometHead.material.opacity = 1;
      }
      if (u >= 1 && !MON.hit) {                                                    // impact: flash, giant crater, the planet trembles
        MON.hit = 1; for (const sp of [cometTail, cometHead, cometFire]) sp.visible = false;
        cue('punch'); flashAt(tgt, 2.2); wob(0.16);
        placeHole(0, tgt, nrm, 2.0);
      }
      if (MON.hit && !MON.done) {
        const s = Math.min(1, (t - FL0 - FL) / 2.2); wob(0.06 + 0.08 * s); setCracks(ease3(s) * 0.9); holes[0].scale.setScalar(Math.min(2.0, 0.4 + (t - FL0 - FL) * 4));
        if (t > FL0 + FL + 0.35 && !MON.c2) { MON.c2 = 1; cue('crack'); }
        if (t > FL0 + FL + 2.3) { MON.done = true; setCracks(0); holes[0].visible = false; explode(); cue('boom'); }
      }
      return false;
    } };
  })();
  // ----- 7. BATTLE STATION: the moon turns into it, it flies up in front of the globe (we see its back with the engines) and fires a hard laser beam -----
  monsters.station = (() => {
    const g = new THREE.Group(), U = { charge: { value: 0 }, lightDir, time: timeU };
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.18, 64, 48), new THREE.ShaderMaterial({ uniforms: U,
      vertexShader: 'varying vec3 vP; varying vec3 vN; void main() { vP = position; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float charge; uniform vec3 lightDir; uniform float time; varying vec3 vP; varying vec3 vN;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        void main() {
          vec3 p = normalize(vP);
          float lat = asin(clamp(p.y, -1.0, 1.0)), lng = atan(p.x, -p.z);
          vec2 g = vec2(lng * 7.0, lat * 11.0); vec2 id = floor(g), f = fract(g);
          float plate = 0.72 + 0.26 * hash(id), seam = smoothstep(0.0, 0.05, f.x) * smoothstep(0.0, 0.08, f.y);
          vec3 c = vec3(0.60, 0.63, 0.72) * plate * (0.55 + 0.45 * seam);
          vec2 wq = g * 5.0, wf = fract(wq);
          float lit = step(0.9, hash(floor(wq) + 3.0)) * step(0.3, wf.x) * step(wf.x, 0.7) * step(0.3, wf.y) * step(wf.y, 0.7);
          float tr = 1.0 - smoothstep(0.02, 0.05, abs(lat));
          float run = tr * step(0.82, fract(lng * 5.0 - time * 0.7));
          float a = acos(clamp(p.z, -1.0, 1.0)), bk = acos(clamp(-p.z, -1.0, 1.0));
          float dish = 1.0 - smoothstep(0.42, 0.45, a);
          float l = max(dot(normalize(vN), lightDir), 0.0); l = 0.5 + 0.6 * smoothstep(0.0, 0.6, l);
          vec3 col = mix(c, vec3(0.07, 0.08, 0.11), tr) * l;
          col = mix(col, vec3(0.05, 0.05, 0.08) + vec3(0.10, 0.11, 0.14) * a * 2.2 * l, dish);
          col += vec3(1.0, 0.86, 0.5) * lit * 0.9 * (1.0 - dish) * (1.0 - tr) + vec3(1.0, 0.3, 0.15) * run;
          // the back: a sunk engine bay with six nozzles around a big one
          float bay = 1.0 - smoothstep(0.50, 0.55, bk);
          vec2 q = p.xy; float eng = 0.0;
          for (int k = 0; k < 6; k++) { float an = 6.2831853 * float(k) / 6.0 + 0.3; vec2 cc = vec2(cos(an), sin(an)) * 0.33; eng = max(eng, 1.0 - smoothstep(0.066, 0.088, length(q - cc))); }
          eng = max(eng, 1.0 - smoothstep(0.12, 0.15, length(q)));
          float rimB = 1.0 - smoothstep(0.012, 0.03, abs(bk - 0.52)), ringC = 1.0 - smoothstep(0.010, 0.026, abs(bk - 0.22));
          col = mix(col, vec3(0.04, 0.05, 0.07) * (0.6 + l), bay * 0.85);
          col += vec3(0.75, 0.8, 0.9) * rimB * l * 0.7 + vec3(1.0, 0.25, 0.2) * ringC * bay * 0.6;
          vec3 engCol = vec3(0.35, 0.72, 1.0) * (1.5 + 0.5 * sin(time * 38.0 + bk * 22.0)) + vec3(0.5) * charge;
          col = mix(col, engCol, eng * bay);
          gl_FragColor = vec4(col, 1.0);
        }` }));
    g.add(body);
    const eng = glowSprite(g2 => radial(g2, 64, 64, 64, [[0, 'rgba(210,235,255,1)'], [0.25, 'rgba(120,190,255,0.8)'], [0.6, 'rgba(60,120,255,0.25)'], [1, 'rgba(0,60,255,0)']]), 128, 128);
    eng.visible = true; eng.position.set(0, 0, -0.24); g.add(eng);
    // the laser: three layers, hard white core, a strong green glow around it
    const beamG = new THREE.Group(); camera.add(beamG); beamG.visible = false;
    const cyl = new THREE.CylinderGeometry(1, 1, 1, 14, 1, true); cyl.translate(0, 0.5, 0);
    const bm = (col, op) => new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const layers = [new THREE.Mesh(cyl, bm(0x20ff60, 0.28)), new THREE.Mesh(cyl, bm(0x7dffa0, 0.6)), new THREE.Mesh(cyl, bm(0xffffff, 1.0))];
    for (const m of layers) { m.layers.enable(1); m.renderOrder = 9; m.frustumCulled = false; beamG.add(m); }
    // the satellites join the Death Star: they place themselves around the globe and fire the same green laser at the same spot
    const FN = 6, fleet = [], fbeams = [], dirS = new THREE.Vector3(), posS = new THREE.Vector3();
    for (let i = 0; i < FN; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: satTex, transparent: true })); sp.renderOrder = 11; sp.visible = false; camera.add(sp); fleet.push(sp);
      const bg = new THREE.Group(); bg.visible = false; camera.add(bg);
      const ms = [bm(0x20ff60, 0.28), bm(0x7dffa0, 0.6), bm(0xffffff, 1.0)].map(mat => { const m = new THREE.Mesh(cyl, mat); m.layers.enable(1); m.renderOrder = 9; m.frustumCulled = false; bg.add(m); return m; });
      fbeams.push({ bg, ms });
    }
    let fleetStart = null;
    function fleetHide() { fleetActive = false; fleetStart = null; for (const s of fleet) s.visible = false; for (const b of fbeams) b.bg.visible = false; }
    function fleetUpdate(t, A, tBeam) {
      const sats = orbiters.filter(o => o.kind === 'sat' && o.on);
      if (!extras.sats || !sats.length || MON.done) { if (fleetActive) fleetHide(); return; }
      const n = Math.min(FN, sats.length);
      if (!fleetStart) {      // the satellites that are flying around the globe right now: remember where each one is
        fleetStart = [];
        for (let i = 0; i < n; i++) { const sp = sats[i].g.children[0] && sats[i].g.children[0].children[0]; if (sp) sp.getWorldPosition(posS); else posS.set(0, 0, 0); camera.worldToLocal(posS); fleetStart.push(posS.clone()); }
      }
      // they speed up and fly from where they are to their place on a ring around the globe (the top stays free for the station); at the latest at the shot they stand there
      const fu = Math.max(0, Math.min(1, (t - 0.1) / 2.7)), fe = fu * fu * (3 - 2 * fu); fleetActive = t >= 0.1;
      const grow = Math.min(1, Math.max(0, (t - tBeam) / 0.14)), s = Math.min(1, Math.max(0, (t - tBeam) / 1.6)), w = 0.004 + 0.12 * Math.pow(s, 1.6) * 0.45, fl = 0.85 + 0.15 * Math.sin(t * 90);
      for (let i = 0; i < FN; i++) {
        const sp = fleet[i], fb = fbeams[i];
        if (i >= n) { sp.visible = false; fb.bg.visible = false; continue; }
        // they hover on a cap round the place where the beam hits (about 40 degrees away from its normal, 1.6 from the middle of the globe): from there every beam runs freely down onto the surface, none of them goes through the globe
        const nn = tV1.copy(A).sub(gL).normalize(), e1 = tV2.copy(nn).cross(YAX).normalize(), e2 = tV3.crossVectors(nn, e1), ph = i / Math.max(1, n) * Math.PI * 2 + 0.5;
        mvA.copy(gL).addScaledVector(nn, 1.62 * Math.cos(0.7)).addScaledVector(e1, 1.62 * Math.sin(0.7) * Math.cos(ph)).addScaledVector(e2, 1.62 * Math.sin(0.7) * Math.sin(ph));
        if (satTex && sp.material.map !== satTex) { sp.material.map = satTex; sp.material.needsUpdate = true; }
        posS.copy(fleetStart[i]).lerp(mvA, fe); sp.position.copy(posS); sp.visible = t >= 0.1; sp.scale.set(0.085 * satAsp * (1 + 0.9 * fe), 0.085 * (1 + 0.9 * fe), 1);
        if (t >= tBeam) {
          dirS.copy(A).sub(posS); const len = dirS.length() * grow; dirS.normalize();
          fb.bg.visible = true; fb.bg.position.copy(posS); fb.bg.quaternion.setFromUnitVectors(YAX, dirS);
          fb.ms[0].scale.set(w * 3.2 * fl, len, w * 3.2 * fl); fb.ms[1].scale.set(w * 1.7, len, w * 1.7); fb.ms[2].scale.set(w * 0.7, len, w * 0.7);
        } else fb.bg.visible = false;
      }
    }
    const spot = glowSprite(g2 => radial(g2, 64, 64, 64, [[0, '#ffffff'], [0.2, 'rgba(190,255,205,0.95)'], [0.5, 'rgba(60,255,110,0.5)'], [1, 'rgba(0,255,60,0)']]), 128, 128);
    spot.renderOrder = 10; spot.visible = false; camera.add(spot);
    const M = new THREE.Vector3(), L = new THREE.Vector3(), A = new THREE.Vector3(), dir = new THREE.Vector3(), mo = new THREE.Vector3(), tmpP = new THREE.Vector3();
    return { g, reset() { fleetHide(); beamG.visible = false; spot.visible = false; U.charge.value = 0; body.scale.setScalar(1); g.visible = true; MON.stset = false; moon.scale.setScalar(1); }, update(t, dt, fire) {
      if (!MON.stset) {
        MON.stset = true; const s = MON.side; MON.hadMoon = moon.visible;
        if (moon.visible) camera.worldToLocal(M.copy(moon.position)); else M.set(s * MON.hw * 0.45, MON.hh * 0.32, gL.z + 0.4);      // no moon in the picture: it comes into it right here
        L.set(gL.x + s * 0.12, gL.y + 1.08, gL.z + 2.0); A.copy(gL).add(tmpP.set(0, 0.5, 0.86).normalize());
        cue('whoosh');
      }
      if (!fire && MON.hadMoon) { moonPos(M); camera.worldToLocal(M); }      // it stays on the track of the moon (the same orbit as the moon itself)
      // 1. the moon is transformed: it shrinks, the battle station grows out of it
      if (fire && !MON.cs && t >= stDelay) { MON.cs = 1; cue('stationsnd'); }
      const u = Math.min(1, t / 1.5), e = ease3(u);
      moon.position.copy(M).applyMatrix4(camera.matrixWorld); moon.scale.setScalar(Math.max(0.01, 1 - 0.45 * e)); moon.visible = t < 1.2;
      if (t > 0.55 && !MON.c1) { MON.c1 = 1; flashAt(M, 1.4); cue('lead'); }
      const stScale = 0.1 + 0.9 * ease3((t - 0.4) / 1.1); body.scale.setScalar(Math.max(0.01, stScale)); if (!MON.done) g.visible = t > 0.4;
      let P = M;
      if (fire && t > 1.5) { P = tmpP.lerpVectors(M, L, ease3((t - 1.5) / 1.7)); }
      g.position.copy(P);
      g.lookAt(dir.copy(A).applyMatrix4(camera.matrixWorld));
      // engines and the weapon
      const chargeU = fire ? Math.max(0, Math.min(1, (t - 3.2) / 1.2)) : Math.max(0, Math.min(1, (t - 2.0) / 1.6));
      U.charge.value = chargeU; eng.scale.setScalar(0.3 + 0.08 * Math.sin(t * 30) + chargeU * 0.3);
      if (fire && t > 3.2 && !MON.c2) { MON.c2 = 1; cue('charge'); }
      if (fire && t > 3.2 && t < 4.4) { P.x += (Math.random() - 0.5) * 0.006 * chargeU; P.y += (Math.random() - 0.5) * 0.006 * chargeU; g.position.copy(P); }
      if (!fire) {
        if (t > 2.0 && !MON.c2) { MON.c2 = 1; cue('charge'); }
        if (t > 4.2) {
          if (!MON.hadMoon) return beamAway(g, (t - 4.2) / 1.25);
          const u2 = Math.min(1, (t - 4.2) / 1.5), e2 = ease3(u2);      // it does not beam away: it turns back into the moon and floats on around the globe
          body.scale.setScalar(Math.max(0.01, 1 - 0.9 * e2)); g.visible = u2 < 0.85; eng.scale.setScalar(0.05);
          moon.visible = u2 > 0.15; moon.scale.setScalar(0.55 + 0.45 * e2); moon.position.copy(M).applyMatrix4(camera.matrixWorld);
          if (u2 > 0.3 && !MON.c4) { MON.c4 = 1; flashAt(M, 1.4); cue('lead'); }
          if (u2 >= 1) { g.scale.set(1, 1, 1); moon.scale.setScalar(1); return true; }
        }
        return false;
      }
      // 2. the beam: first thin, then thicker, until it is wide enough to destroy the earth
      const T_BEAM = 4.4;
      if (fire) fleetUpdate(t, A, T_BEAM);      // the satellites build up around the globe and shoot with it
      if (t >= T_BEAM && !MON.done) {
        if (!MON.c3) { MON.c3 = 1; cue('laser'); }
        if (!MON.ck && t > T_BEAM + 0.3) { MON.ck = 1; cue('crack'); }      // the globe starts to wobble and crack
        const s = Math.min(1, (t - T_BEAM) / 1.6), w = 0.004 + 0.12 * Math.pow(s, 1.6), grow = Math.min(1, (t - T_BEAM) / 0.14);
        dir.copy(A).sub(g.position).normalize(); mo.copy(g.position).addScaledVector(dir, 0.19);
        const len = mo.distanceTo(A) * grow;
        beamG.visible = true; beamG.position.copy(mo); beamG.quaternion.setFromUnitVectors(YAX, dir);
        const fl = 0.85 + 0.15 * Math.sin(t * 90);
        layers[0].scale.set(w * 3.2 * fl, len, w * 3.2 * fl); layers[1].scale.set(w * 1.7, len, w * 1.7); layers[2].scale.set(w * 0.7, len, w * 0.7);
        spot.visible = grow >= 1; spot.position.copy(A); spot.scale.setScalar(0.25 + 1.6 * s * fl);
        wob(0.02 + 0.1 * s); setCracks(0.15 + 0.8 * s, 0x66ff88);
        if (t > T_BEAM + 1.7) { MON.done = true; beamG.visible = false; spot.visible = false; setCracks(0); fleetHide(); explode(); cue('boom'); MON.beamedAway = true; }
      }
      if (MON.done && t > T_BEAM + 2.2) { if (beamAway(g, (t - T_BEAM - 2.2) / 1.25)) g.visible = false; }      // it beams itself away after the explosion
      return false;
    } };
  })();

  for (const m of Object.values(monsters)) { m.g.visible = false; m.g.traverse(o => { o.layers.enable(1); if (o.isMesh) { o.renderOrder = Math.max(o.renderOrder, 8); for (const mt of [].concat(o.material || [])) mt.transparent = true; } }); camera.add(m.g); }
  function startMonster(kind, mode, cueFn) {
    if (!monsters[kind] || MON.kind || boom.t >= 0) return false;
    camera.updateMatrixWorld();
    Object.assign(MON, { kind, mode, t: 0, done: false, cue: cueFn || null, side: kind === 'maw' ? 1 : Math.random() < 0.5 ? -1 : 1, ang: [-1.0, -0.7, -0.35, 0, 0.35, 0.7, 1.0][Math.floor(Math.random() * 7)], ex: 0, ey: 0, hit: -1, cs: 0, ck: 0, c1: 0, c1b: 0, c2: 0, c3: 0, c4: 0, land: false, split: false, breakAt: 0, burst: false, shat: false, mset: false, stset: false, beamedAway: false, k: 0 });
    { const q = Math.random() * 2 - 1, n = Math.hypot(0.5 + Math.random() * 0.5, q); MON.ex = -MON.side * (0.5 + Math.random() * 0.5) / n; MON.ey = q / n; }      // a harmless monster leaves the picture in a direction of its own
    clearDebris();
    MON.D = camera.position.length() - 0.95; MON.hh = Math.tan(FOV / 2 * DEG) * MON.D; MON.hw = MON.hh * RENDER_W / RENDER_H;
    const m = monsters[kind]; m.g.visible = true; m.g.scale.set(1, 1, 1); m.g.userData.beamed = false; if (m.reset) m.reset();
    return true;
  }
  function endMonster() {
    stageClear = false; moon.scale.setScalar(1);
    if (MON.kind) { const m = monsters[MON.kind]; if (m.reset) m.reset(); m.g.visible = false; m.g.scale.set(1, 1, 1); } MON.k = 0;      // (reset first: it switches the monster on, the hiding must come last)
    MON.kind = ''; teleCol.visible = teleRing.visible = false;
    setCracks(0); for (const h of holes) h.visible = false; iceShell.visible = false; iceU.amt.value = iceU.crack.value = 0;
    suckOff.set(0, 0, 0); suckScale = 1; labelHide = false;
  }
  function updateMonster(dt) {
    if (impactT < 0.5) { impactT += dt; impact.scale.setScalar(impact.userData.size * (0.3 + impactT * 3)); impact.material.opacity = 1 - impactT / 0.5; } else impact.visible = false;
    if (!MON.kind) return;
    const fire = MON.mode === 'fire';
    if (!fire && cam.h < 5.6) { endMonster(); return; }       // the camera leaves for a country
    camera.updateMatrixWorld(); gL.set(0, 0, 0); camera.worldToLocal(gL);
    MON.t += dt;
    const mm = monsters[MON.kind];
    if (MON.k) { mm.g.scale.divideScalar(MON.k); MON.k = 0; }      // (the stages below are taken off again first: the monster's own animation works on its real size)
    if (mm.update(MON.t, dt, fire)) { endMonster(); return; }
    // two extra stages for every monster: it pops into the picture (grows quickly, overshoots a little and settles, in the first
    // 0.5 s) and it breathes slowly while it is there (+-1.2 %), so it never stands completely still
    const u = Math.min(1, MON.t / 0.5), pop = u < 1 ? 0.55 + 0.45 * (1 + 2.2 * Math.pow(u - 1, 3) + 1.2 * Math.pow(u - 1, 2)) : 1;
    const k = pop * (1 + 0.012 * Math.sin(MON.t * 3.4));
    if (Math.abs(k - 1) > 1e-4) { mm.g.scale.multiplyScalar(k); MON.k = k; }
  }

  const mE = new THREE.Vector3(), mF = new THREE.Vector3(), mG = new THREE.Vector3();
  // ---------- the globe bursts into a thousand pieces ----------
  const FR = 1000, NG = 400, NM = 290, NR = FR - NG - NM;      // platinum (rock mesh), diamonds and gems (gem mesh), gold (metal mesh)
  const shiny = (spec, sh) => new THREE.MeshPhongMaterial({ flatShading: true, specular: spec, shininess: sh, emissive: 0x151515 });
  const gemMat = shiny(0xffffff, 220), metalMat = shiny(0xfff0b0, 160), platMat = shiny(0xffffff, 190);
  const fragRock = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), platMat, NR);
  const fragGem = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), gemMat, NG), fragMetal = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), metalMat, NM);
  const fragMeshes = [fragRock, fragGem, fragMetal], frag = new THREE.Group();      // frag: the whole cloud of pieces (moves as one when the explosion is not in the middle)
  for (const m of fragMeshes) { m.frustumCulled = false; m.layers.set(1); frag.add(m); }
  frag.visible = false; scene.add(frag);
  const touchFrags = () => { for (const m of fragMeshes) m.instanceMatrix.needsUpdate = true; };
  // little stars that flash on some of the pieces: they glitter
  const NGL = 170, glPos = new Float32Array(NGL * 3), glCol = new Float32Array(NGL * 3), glIdx = Array.from({ length: NGL }, () => 0), glPh = Array.from({ length: NGL }, () => Math.random());
  const glGeo = new THREE.BufferGeometry(); glGeo.setAttribute('position', new THREE.BufferAttribute(glPos, 3)); glGeo.setAttribute('color', new THREE.BufferAttribute(glCol, 3));
  const starTex = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g2 = cv.getContext('2d'); radial(g2, 32, 32, 14, [[0, '#ffffff'], [1, 'rgba(255,255,255,0)']]);
    g2.fillStyle = '#ffffff'; g2.fillRect(31, 4, 2, 56); g2.fillRect(4, 31, 56, 2); const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.NoColorSpace; return tx; })();
  const glints = new THREE.Points(glGeo, new THREE.PointsMaterial({ size: 0.17, map: starTex, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  glints.frustumCulled = false; glints.layers.set(1); glints.renderOrder = 41; frag.add(glints);
  function updateGlints() {
    const T = timeU.value;
    for (let k = 0; k < NGL; k++) {
      const q = fr[glIdx[k]], w = Math.pow(Math.max(0, Math.sin(T * (5 + glPh[k] * 6) + glPh[k] * 40)), 10) * q.k;
      glPos[k * 3] = q.p.x; glPos[k * 3 + 1] = q.p.y; glPos[k * 3 + 2] = q.p.z; glCol[k * 3] = glCol[k * 3 + 1] = glCol[k * 3 + 2] = w;
    }
    glGeo.attributes.position.needsUpdate = glGeo.attributes.color.needsUpdate = true;
  }
  const fr = Array.from({ length: FR }, (_, i) => ({ m: i < NR ? fragRock : i < NR + NG ? fragGem : fragMetal, j: i < NR ? i : i < NR + NG ? i - NR : i - NR - NG, p: new THREE.Vector3(), p0: new THREE.Vector3(), p1: new THREE.Vector3(), v: new THREE.Vector3(), ax: new THREE.Vector3(), sp: 0, s: new THREE.Vector3() }));
  const boomSprites = [
    glowSprite(g2 => radial(g2, 64, 64, 64, [[0, '#ffffff'], [0.3, 'rgba(255,245,210,0.9)'], [0.6, 'rgba(255,170,60,0.4)'], [1, 'rgba(255,90,0,0)']]), 128, 128),      // flash
    glowSprite(g2 => radial(g2, 128, 128, 128, [[0, 'rgba(255,255,255,0)'], [0.78, 'rgba(255,200,140,0)'], [0.9, 'rgba(255,230,190,0.9)'], [1, 'rgba(255,120,40,0)']]), 256, 256),      // shock wave
    glowSprite(g2 => radial(g2, 64, 64, 64, [[0, 'rgba(255,210,120,0.9)'], [0.4, 'rgba(255,100,20,0.45)'], [1, 'rgba(255,30,0,0)']]), 128, 128)      // glowing core that fades
  ];
  for (const b of boomSprites) { b.layers.enable(1); b.renderOrder = 40; scene.add(b); }
  bfx = createBoomFx({ scene, camera, starTex, glowSprite, radial, flagFor: id => { const e = byId.get(id); return e ? flagTexture(e.c) : null; } });
  const boom = { t: -1, re: -1, post: -1 }, fq = new THREE.Quaternion(), fm = new THREE.Matrix4(), fc = new THREE.Color();
  const GEMS = [0xf4fbff, 0xf4fbff, 0xe6f6ff, 0xfff2fb, 0xe0243c, 0x2a66ff, 0x2ee06a], GOLD = [0xffd24a, 0xffc21a, 0xffdc6a, 0xe8b02a], PLAT = [0xeef2f8, 0xdfe5ee, 0xf7f9fc];
  /** the maw bursts: the pieces it has swallowed fly out of it again in all directions, with a new flash and shock wave */
  function releasePieces(from) {
    boom.pull = null; boom.t = 0.05;
    tV3.copy(from).sub(frag.position);
    for (let i = 0; i < FR; i++) {
      const q = fr[i]; q.k = 1; q.p.copy(tV3).add(mF.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(0.15));
      q.v.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(1.6 + Math.random() * 3.4);
    }
    for (const bb of boomSprites) { bb.position.copy(from); bb.visible = true; }      // flash, shock wave and glow start again at the maw
  }
  function explode(o = {}) {
    boom.pull = o.pull || null; for (const m of fragMeshes) { m.renderOrder = o.pull ? 46 : 0; const mt = m.material; if (mt.transparent !== !!o.pull) { mt.transparent = !!o.pull; mt.needsUpdate = true; } }      // (while the maw sucks them in they are drawn over its head, so you see them fly into the mouth)
    const org = o.origin || tV3.set(0, 0, 0); frag.position.copy(org); for (const bb of boomSprites) bb.position.copy(org);
    for (let i = 0; i < FR; i++) {
      const q = fr[i], kind = i < NR ? 0 : i < NR + NG ? 1 : 2, d = tmp.randomDirection();
      q.p.copy(d).multiplyScalar(1.0 + Math.random() * 0.03); q.p0.copy(q.p);      // the pieces start on the surface of the globe: they are the globe, and when they fly back they form it again (a shell of stones), then the real globe appears
      q.v.randomDirection().multiplyScalar(0.25).addScaledVector(d, 0.2 + Math.random() * 0.95);      // spread over the whole picture, but slow enough to stay in it
      q.ax.randomDirection(); q.sp = 1 + Math.random() * 6; q.k = 1;
      let sz;
      if (kind === 1) { sz = 0.022 + Math.random() * Math.random() * 0.05; q.s.set(sz, sz * 1.5, sz); }                              // diamonds and gems
      else if (kind === 2) { sz = 0.026 + Math.random() * Math.random() * 0.08; q.s.set(sz, sz * 0.85, sz * 1.1); }                    // gold nuggets
      else { sz = 0.03 + Math.random() * Math.random() * 0.085; q.s.set(sz, sz * 0.7, sz * 0.9); }                                    // platinum nuggets
      if (o.ice) fc.setHSL(0.54 + Math.random() * 0.05, 0.5 + Math.random() * 0.4, 0.78 + Math.random() * 0.2);                       // frozen: pale ice crystals
      else if (kind === 1) fc.set(GEMS[Math.floor(Math.random() * GEMS.length)]);
      else if (kind === 2) fc.set(GOLD[Math.floor(Math.random() * GOLD.length)]);
      else fc.set(PLAT[Math.floor(Math.random() * PLAT.length)]);
      q.m.setColorAt(q.j, fc);
    }
    for (let k = 0; k < NGL; k++) glIdx[k] = NR + Math.floor(Math.random() * (NG + NM));      // the stars sit on diamonds and gold
    for (const m of fragMeshes) m.instanceColor.needsUpdate = true;
    boom.t = 0; boom.re = boom.post = -1; frag.visible = true; for (const b of boomSprites) b.visible = true;
    camera.layers.set(1);       // from now on only stars, pieces and the station are drawn
    shakeAmp = 0.07; shakeLeft = 1.6;
    bfx.burst(frag.position);
  }
  function updateBoom(dt) {
    const [flash, wave, core] = boomSprites;
    if (boom.post >= 0) {      // the new globe stands: a flash and a ring of light run out
      const t = (boom.post += dt);
      flash.visible = t < 0.9; flash.scale.setScalar(3.2 + t * 7); flash.material.opacity = Math.max(0, 1 - t / 0.9);
      wave.visible = t < 1.5; wave.scale.setScalar(2.2 + t * 7); wave.material.opacity = Math.max(0, 1 - t / 1.5) * 0.9;
      if (t >= 1.5) boom.post = -1;
      return;
    }
    if (boom.t < 0) return;
    boom.t += dt;
    if (boom.re >= 0) {        // the pieces rush back in a whirl and lock into place, the hot core lights up
      const u = Math.min(1, (boom.re += dt) / 2.4), e = u * u * u * (u * (6 * u - 15) + 10), near = e * e;
      for (let i = 0; i < FR; i++) {
        const q = fr[i], sw = (1 - e) * (2.2 + (i % 5) * 0.5);
        q.p.lerpVectors(q.p1, q.p0, i % 3 ? e : near).applyAxisAngle(YAX, sw);
        fm.compose(q.p, fq.setFromAxisAngle(q.ax, q.sp * (1 - e) * 3), q.s); q.m.setMatrixAt(q.j, fm);
      }
      touchFrags(); updateGlints();
      bfx.update(dt, u);
      core.visible = true; core.scale.setScalar(0.6 + e * 2.6 + 0.15 * Math.sin(timeU.value * 30)); core.material.opacity = Math.min(1, u * 1.6) * (bfx.hole ? 0.35 : 1);
      flash.visible = u > 0.8; flash.scale.setScalar(0.5 + (u - 0.8) * 16); flash.material.opacity = Math.min(1, (u - 0.8) * 6);
      wave.visible = false;
      if (u >= 1) { api.restore(); boom.post = 0; flash.visible = wave.visible = true; }
      return;
    }
    const t = boom.t, k = Math.exp(-0.8 * dt), pw = boom.pull ? boom.pull.getWorldPosition(mE).sub(frag.position) : null, kp = Math.exp(-2.2 * dt);
    for (let i = 0; i < FR; i++) {
      const q = fr[i];
      if (pw && t > 0.3) { mF.copy(pw).sub(q.p); const d = mF.length(); mF.normalize(); q.v.multiplyScalar(kp).addScaledVector(mF, dt * (4 + t * 7)); q.v.x -= mF.y * dt * 2.6 / (d + 0.3); q.v.y += mF.x * dt * 2.6 / (d + 0.3); q.k = Math.min(q.k, Math.max(0, (d - 0.04) / 0.55)); }      // they spiral into the mouth and shrink on the way      // swallowed
      else q.v.multiplyScalar(k);      // no force back to the middle: the pieces only slow down by themselves and drift apart
      q.p.addScaledVector(q.v, dt);
      fm.compose(q.p, fq.setFromAxisAngle(q.ax, q.sp * t * (0.3 + 0.7 * k)), mG.copy(q.s).multiplyScalar(q.k)); q.m.setMatrixAt(q.j, fm);
    }
    touchFrags(); updateGlints(); bfx.update(dt, -1); const pl = 0.04 + 0.16 * Math.abs(Math.sin(timeU.value * 7)), ht = bfx.heat(); gemMat.emissive.setRGB(pl + ht, pl + ht * 0.3, pl + ht * 0.05); metalMat.emissive.setRGB(pl * 0.9 + ht, pl * 0.7 + ht * 0.3, pl * 0.2 + ht * 0.05); platMat.emissive.setRGB(pl * 0.7 + ht, pl * 0.7 + ht * 0.3, pl * 0.7 + ht * 0.05);      // (heat: they start glowing hot and cool down)      // the pieces glint
    flash.scale.setScalar(1.5 + t * 11); flash.material.opacity = Math.max(0, 1 - t / 0.75); flash.visible = t < 0.75;
    wave.scale.setScalar(1.6 + t * 6.5); wave.material.opacity = Math.max(0, 1 - t / 1.6) * 0.85; wave.visible = t < 1.6;
    core.scale.setScalar(2.4 + t * 0.4); core.material.opacity = Math.max(0, 1 - t / 4) * 0.75; core.visible = t < 4;
  }
  function updateExtras(dt) {
    const t = timeU.value;
    // night comes only now and then: it creeps slowly over the globe, stays for a while and leaves again
    if (!extras.night) { nightOn = false; nightWait = 40 + Math.random() * 60; }
    else if ((nightWait -= dt) < 0) {
      nightOn = !nightOn; nightWait = nightOn ? 50 : 150 + Math.random() * 150;
      if (nightOn) { nightAng = Math.atan2(-cam.T.z, -cam.T.x) + 1.0; }      // the sun starts behind the side we look at
    }
    nightAmt.value += ((nightOn ? 1 : 0) - nightAmt.value) * Math.min(1, dt * 0.22);
    if (nightAmt.value > 0.001) { nightAng += dt * 0.012; nightSun.value.set(Math.cos(nightAng), 0.22, Math.sin(nightAng)).normalize(); }
    sparkleU.value = extras.sparkle ? 1 : 0;
    const far = cam.h > 5.6;        // moon, planes, satellites and the sun belong to the wide view only: they vanish the moment the camera starts to zoom
    moon.visible = extras.moon && far;
    sunDisc.visible = extras.sun && far;
    moonAng += dt * 0.06 * moonSpeed;
    if (moonWait) {      // a Death Star is called but the moon is out of sight: the moon runs faster until it is in the picture, then it turns into the station
      moonWait.t += dt;
      if (cam.h <= 5.6) { moonWait = null; moonSpeed = 1; }
      else if (moonInView() || moonWait.t > 2.5) { const w = moonWait; moonWait = null; moonSpeed = 1; startMonster(w.kind, w.mode, w.cueFn); }
    }
    if (moon.visible && !stageClear) { moonPos(moon.position); moon.rotation.y = -moonAng; }      // an orbit closer to the middle of the picture: the moon stays longer and more often in view      // an even circle, a little tilted
    for (const o of orbiters) {
      o.a += o.sp * dt;
      let vis = o.on && far;
      o.g.visible = vis && !(fleetActive && o.kind === 'sat');
      if (vis) o.g.quaternion.copy(o.q0).multiply(qy.setFromAxisAngle(YAX, o.a));
      if (vis && (MON.kind || HERO.t >= 0)) {      // satellites and planes never cross a monster: the ones in FRONT of it are not drawn (the ones behind it are hidden by the monster itself)
        o.g.updateMatrixWorld(true); (o.g.children[0] || o.g).getWorldPosition(mvA); mvB.copy(camera.position).normalize();
        if (mvA.dot(mvB) > 0.9) o.g.visible = false;
      }
    }
    if (stageClear) { for (const o of orbiters) o.g.visible = false; moon.visible = false; }
    updateComet(dt); updateStation(dt); updateHero(dt); updateMonster(dt); updateBoom(dt); updateShapeClouds(dt); updateWobble(dt); updateDebris(dt);
  }
  let meteorsOn = true;
  const tiltFor = hh => { const u = Math.max(0, Math.min(1, (hh - 1.2) / 1.4)); return 0.5 - 0.38 * u * u * (3 - 2 * u); };

  const api = {
    renderer, scene, camera, byId, batchCountries: v => batch.use(v),
    /** 0 = no clouds, 1 = veils, 2 = heap clouds, 3 = storm spirals, 4 = mixed */
    /** kind: 0 none, 1 veils, 2 heaps, 3 storm spirals, 4 mixed; shapes: shape clouds on; amount 0.1..1 (how much sky is covered); n: how many shape clouds (1..12) */
    setClouds(kind, shapes = false, amount = 1, n = 4) { cloudU.kind.value = kind; shapeCloudsOn = !!shapes; cloudMul = Math.max(0.05, Math.min(1.2, amount)); shapeActive = Math.max(0, Math.min(12, Math.round(n))); },
    setPulseMode(m) { pulseMode = m; },
    setLabels(on) { labelsOn = !!on; },
    setSaturation(v) { const n = +v; satU.value = Number.isFinite(n) && v !== '' && v != null ? Math.max(0, Math.min(2.5, n / 100)) : 1; },
    /** the country in first place gets a shining golden line round its border (only while it leads); id = null removes it */
    setLeader(id) {
      id = id || null; if (id === leaderId) return;
      const old = leaderId && byId.get(leaderId); if (old && old.gold) for (const l of old.gold) l.visible = false;
      leaderId = id; const e = id && byId.get(id); if (!e || !e.line) return;
      if (!e.gold) { const mk = (m, ro) => { const l = new LineSegments2(e.line.geometry, m); l.scale.setScalar(0.99885); l.renderOrder = ro; l.frustumCulled = false; e.group.add(l); return l; }; e.gold = [mk(leadGlow, 3), mk(leadMat, 5)]; }
      for (const l of e.gold) l.visible = true;
    },
    /** the borders of the countries: w = line width, color, glow = strength of the glow (0 = none, 100 = strong) */
    /** numbers for the FPS display: draw calls, triangles and how many textures / geometries live in the graphics memory (growing numbers = a leak) */
    stats() { const i = renderer.info; return { calls: i.render.calls, tris: i.render.triangles, tex: i.memory.textures, geo: i.memory.geometries }; },
    setBorder(o) {
      o = o || {}; const w = Math.max(0.2, Math.min(8, +o.w || 1.5)), glow = Math.max(0, Math.min(100, +o.glow || 0));
      lineMat.linewidth = w; lineMatHot.linewidth = w + 0.9;
      try { lineMat.color.set(o.color || '#ffc800'); } catch { lineMat.color.set(0xffc800); }
      baseGlowMat.color.copy(lineMat.color); baseGlowMat.linewidth = w + 2 + glow * 0.12; baseGlowMat.opacity = Math.min(0.9, glow / 100 * 0.9);
      for (const e of byId.values()) {
        if (glow > 0 && !e.halo2 && e.line && e.group) { const h = new LineSegments2(e.line.geometry, baseGlowMat); h.scale.setScalar(0.99885); h.renderOrder = 1; h.frustumCulled = false; e.group.add(h); e.halo2 = h; }
        if (e.halo2) e.halo2.visible = glow > 0 && !e.resting;
      }
      batch.glow(glow > 0);
    },
    setMeteors(on) { meteorsOn = !!on; },
    /** o: { night, moon, planes, sats, aurora, sparkle, comet } */
    setExtras(o) {
      Object.assign(extras, o);
      setOrbiters('sat', extras.sats, 6, makeSat, 0.2);
      if (o.planes != null) setOrbiters('plane', !!o.planes, 24, makePlane, 0.045);
    },
    /** a comet flies past the earth */
    comet() { if (comet.t < 0) startComet(); },
    /** a destroyer comes: kind 'station' (from the upper left) or 'eye' (from the upper right); mode 'charge' = it only warms up and leaves, 'fire' = it destroys the globe */
    station(mode, kind = 'station') {
      if (ST.mode === 'fire' || boom.t >= 0 || MON.kind) return;
      ST.mode = mode; ST.kind = kind; ST.t = 0; ST.done = false; ST.blinkAt = 1.2; ST.blinkT = 9; station.scale.set(1, 1, 1); eye.scale.set(1, 1, 1);
      station.visible = kind !== 'eye'; eye.visible = kind === 'eye'; (kind === 'eye' ? eye : station).add(stGlow);
      if (kind === 'eye') { eyeNow = eyeStyle < 0 ? [3, 4, 5][eyeMix++ % 3] : eyeStyle; eyeU.style.value = eyeNow; for (let i = 1; i <= 5; i++) eyeParts[i].visible = i === eyeNow; }
    },
    /** what surrounds the giant eye: 0 = only the lid, 1 dragon, 2 iron claws, 3 flesh and tentacles, 4 bone spikes, 5 smoke, -1 = another one each time */
    setEyeStyle(n) { eyeStyle = n === 1 || n === 2 ? -1 : n; },      // versions 1 and 2 were removed
    /** move the winner model / the flag of the result screen while it is shown */
    moveTrophy(x, y, s) { if (!trophy) return; const D = 1.85, p = camPos(x, y, D); trophy.PF.set(p.x, p.y, -D); trophy.scale = s * 2 * p.halfH / trophy.baseSize; },
    moveFlag(x, y, w) { if (!winFlag) return; const D = 2.0, p = camPos(x, y, D); winFlag.root.position.set(p.x, p.y, -D); winFlag.scale = w * 2 * p.halfH; },
    /** the superhero circles the globe; destroy = the globe ends up spinning so fast that it flies apart */
    /** a big monster: kraken, golem, worm, maw or frost. mode 'charge' = it shows off and leaves, 'fire' = it destroys the globe. cue(name) is called for its sounds. */
    monster(kind, mode, cueFn) {
      if (ST.mode || HERO.t >= 0) return false;
      if (kind === 'station' && !moonWait && !MON.kind && boom.t < 0 && extras.moon && cam.h > 5.6 && !moonInView()) { moonWait = { kind, mode, cueFn, t: 0 }; moonSpeed = 14; return true; }      // the real moon is out of sight: it speeds up first
      return startMonster(kind, mode, cueFn);
    },
    /** on = the stage is cleared (planes, satellites and the moon off) because the maw will come; off = they come back */
    setStationDelay(s) { stDelay = Math.max(0, Math.min(3, +s || 0)); },
    setMawLead(s) { mawLead = Math.max(-1.5, Math.min(2.0, +s || 0)); },
    clearStage(on) { /* the maw does not destroy the globe: nothing is switched off any more (the moon passes behind the head anyway) */ },
    hero(destroy = false) { if (HERO.t >= 0 || boom.t >= 0 || MON.kind) return; HERO.t = 0; HERO.phi = Math.PI / 2; HERO.px = 9; HERO.dir = -1; HERO.destroy = destroy; HERO.done = false; hero.visible = heroTrail.visible = true; },
    /** after the globe was destroyed: the pieces fly back together (about 2.4 s). Returns false when there is nothing to rebuild. */
    rebuild() {
      if (boom.t < 0 || boom.re >= 0) return boom.re >= 0;
      ST.mode = ''; station.visible = eye.visible = teleCol.visible = teleRing.visible = false; beam.visible = hit.visible = false; endHero(); endMonster(); boom.pull = null; clearDebris();
      for (const q of fr) { q.p.add(frag.position); q.p1.copy(q.p); q.k = 1; }      // the globe always builds up in the middle, even when the explosion was somewhere else
      frag.position.set(0, 0, 0); for (const bb of boomSprites) bb.position.set(0, 0, 0);
      boom.re = 0; return true;
    },
    /** puts the globe back at once */
    restore() { frag.position.set(0, 0, 0); for (const bb of boomSprites) bb.position.set(0, 0, 0); ST.mode = ''; station.visible = eye.visible = teleCol.visible = teleRing.visible = false; beam.visible = hit.visible = false; endHero(); endMonster(); boom.pull = null; clearDebris(); boom.t = boom.re = -1; frag.visible = false; for (const b of boomSprites) b.visible = false; bfx.end(); camera.layers.set(0); },
    /** a push: the globe spins fast for a moment (only in the wide view) */
    spin(v = 2.5) { spinBoost = v; },
    camHeight: () => cam.h,
    /** light mode: no clouds and no extra ground detail (switched on by the game when the frame rate drops) */
    setRenderScale(value, force = false) {
      selectedScale = +value === 75 ? 0.75 : 1;
      const q = Q * selectedScale * (liteLevel === 2 ? 0.64 : liteLevel === 1 ? 0.8 : 1);      // adaptive quality: step 1 = 80 %, step 2 = 64 % of the chosen resolution
      const width = Math.round(RENDER_W * q), height = Math.round(RENDER_H * q);
      if (!force && width === RW && height === RH) return false;
      RW = width; RH = height;
      const cropTop = smallRender ? Math.round(RH * bandTop) : 0;
      const cropBottom = smallRender ? Math.round(RH * bandBottom) : 0;
      const cropHeight = RH - cropTop - cropBottom;
      renderTop = cropTop / RH; renderHeight = cropHeight / RH;
      renderer.setSize(RW, cropHeight, false);
      canvas.style.position = smallRender ? 'absolute' : '';
      canvas.style.top = smallRender ? (renderTop * 100) + '%' : '';
      canvas.style.height = smallRender ? (renderHeight * 100) + '%' : '';
      frontCanvas.width = RW; frontCanvas.height = RH; frontDirty = false;
      res.set(RW, cropHeight);
      camera.setViewOffset(RW, RH, 0, cropTop + RH * (SAFE_SHIFT - bandShift), RW, cropHeight);
      return true;
    },
    setSceneBands(top, bottom, shift, smaller) {
      const nextTop = Math.max(0, Math.min(0.35, Number(top) || 0));
      const nextBottom = Math.max(0, Math.min(0.35, Number(bottom) || 0));
      const nextShift = Math.max(-0.25, Math.min(0.25, Number(shift) || 0));
      const nextSmall = !!smaller && nextTop + nextBottom > 0;
      if (bandTop === nextTop && bandBottom === nextBottom && bandShift === nextShift && smallRender === nextSmall) return;
      bandTop = nextTop; bandBottom = nextBottom; bandShift = nextShift; smallRender = nextSmall;
      this.setRenderScale(selectedScale * 100, true);
    },
    setGolemSquash(value) { const n = Number(value); golemStrength = Number.isFinite(n) ? Math.max(0, Math.min(100, n)) / 100 : 0.5; },
    /** level: 0 / false = normal, 1 / true = light mode (no clouds, no extra ground detail, 80 % resolution), 2 = additionally 64 % resolution */
    setLite(level) { liteLevel = level === true ? 1 : level === false ? 0 : Math.max(0, Math.min(2, (+level) | 0)); liteU.value = WEAK || liteLevel > 0 ? 1 : 0; this.setRenderScale(selectedScale * 100); },
    liteLevel: () => liteLevel,
    isLite: () => liteU.value === 1,
    /** loads the flags of all countries in the background (a little at a time, never during a flight), so the first approach to a country does not stutter */
    /** compiles the programs of all hidden objects (monsters, stations, explosion ...) and draws them once, so nothing has to be prepared when they appear for the first time */
    warmShaders() {
      const hidden = [], show = o => { if (o && o.visible === false) { o.visible = true; hidden.push(o); } };
      try {
        for (const m of Object.values(monsters)) show(m.g);
        for (const o of [station, eye, hero, heroTrail, cometHead, cometSparks, teleCol, teleRing, beam, hit, crackShell, iceShell, impact, frag, ...boomSprites]) show(o);
        renderer.compile(scene, camera); passRootOn(); renderer.render(scene, camera);
      } catch (e) { /* warming up is only an extra */ }
      hidden.forEach(o => { o.visible = false; });
    },
    /** loads all flags at once (one after the other, with room for the screen in between); progress(done, total) */
    async preloadFlagsNow(progress) {
      const list = [...byId.values()]; let i = 0;
      for (const e of list) {
        try { const t = await flagTexture(e.c); if (t && renderer.initTexture) renderer.initTexture(t); } catch (x) { /* next */ }
        i++; if (progress) progress(i, list.length); if (i % 5 === 0) await new Promise(r => setTimeout(r, 0));
      }
    },
    preloadFlags() {
      if (preloading) return; preloading = true;
      const list = [...byId.values()]; let i = 0;
      const step = () => {
        if (i >= list.length) return;
        if (fly || MON.kind || boom.t >= 0) { setTimeout(step, 600); return; }
        const e = list[i++]; flagTexture(e.c).then(t => { try { if (t && renderer.initTexture) renderer.initTexture(t); } catch (x) { /* later */ } }).catch(() => {});
        setTimeout(step, 140);
      };
      step();
    },
    reloadSat: () => { loadSat(); loadHero(); loadCloudPics(); if (mawReload) mawReload(); },
    setCloudOff, setCloudScales,
    setHeroScale(s) { heroSize = Math.max(0.2, Math.min(3, +s || 1)); },
    spinNow: () => (spinOver ?? (0.07 + spinBoost)),
    /** the globe bursts into pieces right now (e.g. after the paw of the cat) */
    blast(o) { explode(o || {}); },
    /** the extra effects of the burst: { dust, wave, cracks, fire, flags, nebula, hole, top: () => ids of the leading countries } */
    setBoomFx(o) { bfx.set(o || {}); },
    /** earthquake: the camera jolts for dur seconds */
    shake(amp = 0.03, dur = 1.2) { shakeAmp = amp; shakeLeft = dur; },
    /** screen position (0..1) of a point on the surface */
    project(lng, lat) {
      const d = unit(lng, lat), facing = tmp2.copy(camera.position).sub(d).normalize().dot(d);
      const q = d.project(camera);
      return { x: (q.x + 1) / 2, y: renderTop + renderHeight * (1 - q.y) / 2, visible: facing > 0.12 && Math.abs(q.x) < 0.95 && Math.abs(q.y) < 0.95 };
    },
    /** camera flies to the country and stays there (result screen: the winner leaves the globe from here) */
    showcase(id, dur = 1.1) {
      const e = byId.get(id); if (!e) return false;
      const h = Math.min(4.6, Math.max(0.16, fitHeight(e.c, 0.3) * 2.4));
      flyToPoint(e.c.center[0], e.c.center[1], h, tiltFor(h) * 0.5, dur);
      return true;
    },
    /** the main colours of a country's flag (for confetti) */
    flagColors(id) {
      const e = byId.get(id); if (!e) return Promise.resolve([]);
      return flagTexture(e.c).then(t => {
        if (!t) return [];
        const cv = t.image, d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data, seen = new Map();
        for (let y = 0; y < 6; y++) for (let x = 0; x < 8; x++) {
          const o = (Math.floor((y + 0.5) / 6 * cv.height) * cv.width + Math.floor((x + 0.5) / 8 * cv.width)) * 4;
          const key = (d[o] >> 5) + ',' + (d[o + 1] >> 5) + ',' + (d[o + 2] >> 5);
          const s = seen.get(key) || { n: 0, c: `rgb(${d[o]},${d[o + 1]},${d[o + 2]})` }; s.n++; seen.set(key, s);
        }
        return [...seen.values()].sort((a, b) => b.n - a.n).slice(0, 4).map(s => s.c);
      });
    },
    /** mode 'country': the whole country fills the picture. mode 'region': wider view, the country stands out. */
    flyTo(id, mode = 'country', dur) {
      const e = byId.get(id); if (!e) return false;
      // close views look at the country from an angle (shows the height); wide views look from above
      let h = fitHeight(e.c, 0.3), tilt = tiltFor(h);
      h = fitHeight(e.c, tilt);
      // small countries and islands: the camera stays farther away, the country itself grows (up to 3x), so the picture keeps its sharpness
      for (const o of byId.values()) o.boostT = 1;
      const K = Math.max(1, Math.min(3, 0.55 / h)); e.boostT = K; e.settled = false; h *= K;
      if (mode === 'region') { h = Math.max(Math.min(1.9, h * 5.5), Math.min(4.2, h * 2.3)); tilt = tiltFor(h); }   // wider view; for small countries still close enough
      h = Math.min(OVERVIEW_H, h);
      flyToPoint(e.c.center[0], e.c.center[1], h, tilt, dur);
      return h;
    },
    overview(dur = 1.6) {
      for (const o of byId.values()) o.boostT = 1;
      const lat = Math.asin(cam.T.y) / DEG, lng = Math.atan2(cam.T.x, cam.T.z) / DEG;
      flyToPoint(lng, Math.max(-25, Math.min(35, lat)), OVERVIEW_H, 0, dur);
      fly.then = () => { idleSpin = true; };
    },
    isFlying: () => !!fly,
    /** 0 = natural landscape colours, 1 = one colour per country */
    setStyle(v) { politic.value = v; },
    /** lasting height above the surface (globe radius = 1) */
    setRest(id, h) { const e = byId.get(id); if (e) { const rest = Math.max(0, h); if (rest !== e.rest) { e.rest = rest; e.settled = false; } } },
    resetHeights() { for (const e of byId.values()) if (e.rest !== 0) { e.rest = 0; e.settled = false; } },
    /** short rise + glowing border; punch = small camera zoom-in at the same time */
    pulse(id, amp = 0.03, punch = 0) {
      const e = byId.get(id); if (!e) return;
      ensureFlag(e);
      e.pulseT = retrigger(e.pulseT); e.pulseAmp = amp; e.settled = false;
      if (punch) { punchT = retrigger(punchT); punchAmt = punch; }
    },
    /** the outer rim of a country flashes up a few times (a bright additive line along the border) */
    rimBlink(id) {
      const e = byId.get(id); if (!e || !e.halo) return;
      if (!e.blink) {
        const m = new LineMaterial({ color: 0xffe08a, linewidth: 12, resolution: res, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
        m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -40;
        const l = new LineSegments2(e.halo.geometry, m); l.scale.setScalar(0.99885); l.renderOrder = 4; l.frustumCulled = false; e.group.add(l); e.blink = l;
      }
      e.blinkT = 0; e.blink.visible = true; e.settled = false;
    },
    breathe(id) { const e = byId.get(id); if (e) { e.breatheT = 0; e.settled = false; } },
    focus(id) { for (const [k, e] of byId) { const focus = k === id; if (focus !== e.focus) { e.focus = focus; e.settled = false; } } },
    /** short camera jolt (zoom in and back) */
    punch(amt = 0.08) { punchT = retrigger(punchT); punchAmt = amt; },
    showTrophy, hideTrophy, showFlag,
    /** screen position (0..1) of a country's centre on its current top surface */
    /** where the name label of a country is on the screen: centre (0..1), height (fraction of the picture height) - for the little profile pictures below it */
    exploding: () => boom.t >= 0 || boom.re >= 0 || boom.post >= 0,
    monsterKind: () => MON.kind || (ST.mode ? 'station' : '') || (HERO.t >= 0 ? 'hero' : ''),
    monsterActive: () => !!MON.kind || !!ST.mode || HERO.t >= 0 || !!moonWait,
    labelBox(id) {
      const e = byId.get(id); if (!e || labelHide || trophy || boom.t >= 0 || boom.post >= 0 || MON.kind) return null;
      const lp = e.c.label && !e.c.fun ? e.c.label : e.c.center, d = e.labelDir || (e.labelDir = unit(lp[0], lp[1]));
      const facing = (camera.position.x * d.x + camera.position.y * d.y + camera.position.z * d.z) / camera.position.length();
      lbA.copy(d).multiplyScalar(e.scale + 0.002);
      const hh = LBL_H * (e.label ? Math.max(0.2, e.label.s) : 1), dist = camera.position.distanceTo(lbA);
      lbB.copy(lbA).addScaledVector(camera.up, hh * dist);
      lbA.project(camera); lbB.project(camera);
      return { x: (lbA.x + 1) / 2, y: renderTop + renderHeight * (1 - lbA.y) / 2, h: renderHeight * Math.abs(lbB.y - lbA.y) / 2, visible: facing > 0.2 && Math.abs(lbA.x) < 1.05 && Math.abs(lbA.y) < 1.05 };
    },
    /** n points on the outline of a country (camera side only): screen position 0..1 plus the direction that points away from the middle of the country */
    outline(id, n = 40) {
      const e = byId.get(id); if (!e || !e.line) return [];
      const at = e.line.geometry.attributes.instanceStart; if (!at || !at.count) return [];
      const cen = unit(e.c.center[0], e.c.center[1]).multiplyScalar(e.scale * LAND_R).project(camera), out = [], cp = camera.position, cl = cp.length();
      for (let k = 0; k < n * 3 && out.length < n; k++) {
        const i = Math.floor(Math.random() * at.count);
        tmp.set(at.getX(i), at.getY(i), at.getZ(i)).multiplyScalar(0.99885 * e.scale);
        if (tmp.dot(cp) / (tmp.length() * cl) < 0.12) continue;
        const p = tmp.project(camera), dx = p.x - cen.x, dy = cen.y - p.y, l = Math.hypot(dx, dy) || 1;
        out.push({ x: (p.x + 1) / 2, y: renderTop + renderHeight * (1 - p.y) / 2, ox: dx / l, oy: dy / l });
      }
      return out;
    },
    screenPos(id) {
      const e = byId.get(id); if (!e) return null;
      const dir = unit(e.c.center[0], e.c.center[1]);
      const facing = tmp2.copy(camera.position).sub(dir).normalize().dot(dir);
      const p = dir.multiplyScalar(e.scale * LAND_R).project(camera);
      // northern edge of the country, so the profile picture can float above it
      const a = Math.asin(Math.min(0.98, e.c.ext[1]));
      const cdir = unit(e.c.center[0], e.c.center[1]);
      tmp.set(0, 1, 0).addScaledVector(cdir, -cdir.y).normalize();
      const topP = cdir.multiplyScalar(Math.cos(a)).addScaledVector(tmp, Math.sin(a)).multiplyScalar(e.scale * LAND_R).project(camera);
      return { x: (p.x + 1) / 2, y: renderTop + renderHeight * (1 - p.y) / 2, topY: renderTop + renderHeight * (1 - topP.y) / 2, visible: facing > 0.05 && Math.abs(p.x) < 1.05 && Math.abs(p.y) < 1.05 };
    },
    update(dt, draw = true) {
      timeU.value += dt;
      punchT += dt;
      if (fly) {
        fly.t = Math.min(1, fly.t + dt / fly.dur);
        const e = easeInOut(fly.t);
        slerp(fly.T0, fly.T1, e, cam.T);
        cam.h = fly.h0 + (fly.h1 - fly.h0) * e + fly.hop * Math.sin(Math.PI * e);
        cam.tilt = fly.tilt0 + (fly.tilt1 - fly.tilt0) * e;
        if (fly.t >= 1) { const then = fly.then; fly = null; then && then(); }
      } else if (idleSpin && !(MON.kind && MON.mode !== 'charge')) {      // the globe keeps turning while a monster only shows off; it stands still when the monster destroys it
        cam.T.applyAxisAngle(tmp.set(0, 1, 0), dt * (spinOver ?? (0.07 + spinBoost))); spinBoost *= Math.exp(-dt * 1.1);
      }
      applyCamera();
      // clouds: full from far away, a clear window around the place the camera looks at, none in close-ups
      const sm = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
      cloudU.amount.value = sm(0.45, 1.5, cam.h) * cloudMul * (1 - liteU.value);
      clouds.visible = cloudU.amount.value > 0.002 && cloudU.kind.value > 0.5;
      cloudU.clearDir.value.copy(cam.T); cloudU.clearR.value = 0.10 + 0.14 * cam.h; cloudU.clearAmt.value = 1 - sm(4.6, 6.2, cam.h);
      if (meteorsOn || meteor.visible || met.big) updateMeteor(dt);
      updateExtras(dt);
      if (shakeLeft > 0) shakeLeft -= dt;
      updateLabels(dt);
      const k = 1 - Math.exp(-dt * 5);
      for (const e of byId.values()) {
        if (e.settled) continue;
        e.pulseT += dt;
        const env = pulseEnv(e.pulseT);
        if (Math.abs(e.rest - e.restNow) > 1e-5) e.restNow += (e.rest - e.restNow) * k;
        let br = 0; if (e.breatheT >= 0) { e.breatheT += dt; if (e.breatheT >= 1.8) e.breatheT = -1; else br = 0.012 * Math.sin(e.breatheT / 1.8 * Math.PI * 4) * (1 - e.breatheT / 1.8); }      // "breathing": the country swells twice
        const s = 1 + e.base * (1 - Math.min(1, env * 1.6)) + e.restNow + e.pulseAmp * env + br;
        if (Math.abs(s - e.scale) > 1e-6) {
          e.scale = s;
          e.group.scale.setScalar(s);
          e.group.updateMatrix();
          e.uSide.topR.value = s * LAND_R;
        }
        if ((e.boostT || 1) !== 1 || (e.boost || 1) !== 1) {      // growing small country: magnified around its own centre
          const bt = e.boostT || 1; let bo = e.boost || 1; bo += (bt - bo) * k; if (Math.abs(bo - bt) < 0.003) bo = bt; e.boost = bo;
          const gq = e.group;
          if (bo === 1) { gq.scale.setScalar(s); gq.updateMatrix(); }
          else { _bp.copy(e.dir).multiplyScalar(LAND_R * s); gq.matrix.makeTranslation(_bp.x, _bp.y, _bp.z).multiply(_bm.makeScale(bo, bo, bo)).multiply(_bm.makeTranslation(-_bp.x, -_bp.y, -_bp.z)).multiply(_bm.makeScale(s, s, s)); gq.matrixWorldNeedsUpdate = true; }
        }
        if (e.city) {      // Atlantis rises out of the sea and sinks again
          const k = Math.min(1, env * 1.2), ks = k * k * (3 - 2 * k);
          const lift = -CITY_DEPTH + (CITY_DEPTH - 0.004) * ks + e.restNow;
          e.city.position.copy(e.dir).multiplyScalar(OCEAN_R + lift);
          e.city.visible = lift > -CITY_DEPTH + 0.0005;
          e.foam.material.opacity = Math.min(1, ks * (1 - ks) * 5) * 0.85; e.foam.visible = e.foam.material.opacity > 0.01;
          e.foam.scale.setScalar(0.9 + 0.25 * ks);
          e.mark.material.opacity = (1 - ks) * (0.62 + 0.22 * Math.sin(timeU.value * 2.2)); e.mark.visible = ks < 0.98;
          e.mark.scale.setScalar(1 + 0.06 * Math.sin(timeU.value * 1.4));
          continue;
        }
        const fa = e.flagReady ? env : 0;
        if (Math.abs(fa - e.uTop.flagAmt.value) > 1e-3) e.uTop.flagAmt.value = fa;
        const glow = Math.max(env, e.focus ? 0.16 : 0) * (e.flagReady ? 0.35 : 1);
        if (Math.abs(glow - e.uTop.glow.value) > 1e-3) e.uTop.glow.value = glow;
        const hot = env > 0.02 || e.focus;
        if (hot !== e.hot) {
          e.hot = hot;
          e.line.material = hot ? lineMatHot : lineMat;
          e.line.renderOrder = hot ? 2 : 0;
        }
        e.halo.visible = env > 0.02;
        // Leave idle land alone until an input changes its height, focus or animation.
        e.settled = e.pulseT >= PULSE_LEN && !e.focus && !(e.breatheT >= 0) && !(e.blinkT >= 0) &&
          !(e.boostT > 1) && !(e.boost > 1) && Math.abs(e.rest - e.restNow) <= 1e-5;
        if (e.blinkT >= 0 && e.blink) {      // the rim flashes: three quick flashes that fade
          e.blinkT += dt; const u = e.blinkT / 1.7;
          if (u >= 1) { e.blink.visible = false; e.blinkT = -1; }
          else { const on = Math.sin(u * Math.PI * 6) > 0 ? 1 : 0.12; e.blink.material.opacity = on * (1 - 0.55 * u); e.blink.material.linewidth = 9 + 7 * on; }
        }
      }
      batch.sync();
      // neon border: the colour runs through the neon colours, the glow breathes
      const hue = (timeU.value * 0.3) % 1;
      lineMatHot.color.setHSL(hue, 1, 0.66); lineMatGlow.color.setHSL(hue, 1, 0.5);
      lineMatGlow.opacity = 0.42 + 0.2 * Math.sin(timeU.value * 9);
      lineMatGlow.linewidth = 8 + 3 * Math.sin(timeU.value * 9);
      leadMat.color.setHSL(0.122, 1, 0.5 + 0.1 * Math.sin(timeU.value * 4)); leadGlow.opacity = 0.45 + 0.2 * Math.sin(timeU.value * 4 + 1);      // gold shimmer
      updateTrophy(dt);
      if (!draw) return;
      // winner model and flag are drawn first, alone, and copied to the canvas above the texts; then the normal picture follows
      if (trophy || winFlag) {
        if (smallRender) renderer.setSize(RW, RH, false);
        renderer.setClearColor(0x000000, 0); renderer.render(front, ovCam);
        frontCtx.clearRect(0, 0, RW, RH); frontCtx.drawImage(renderer.domElement, 0, 0); frontDirty = true;
        renderer.setClearColor(0x05060f, 1);
        if (smallRender) renderer.setSize(RW, Math.round(RH * renderHeight), false);
      } else if (frontDirty) { frontCtx.clearRect(0, 0, RW, RH); frontDirty = false; }
      if (!smallRender && (bandTop || bandBottom)) {
        const bottom = Math.round(RH * bandBottom), top = Math.round(RH * bandTop);
        renderer.setScissor(0, bottom, RW, RH - bottom - top);
        renderer.setScissorTest(true);
      }
      passRootOn(); renderer.render(scene, camera);
      renderer.setScissorTest(false);
      if (trophy) {
        if (smallRender) ovCam.setViewOffset(RW, RH, 0, Math.round(RH * renderTop), RW, Math.round(RH * renderHeight));
        renderer.autoClear = false; renderer.clearDepth(); renderer.render(overlay, ovCam); renderer.autoClear = true;
        if (smallRender) ovCam.clearViewOffset();
      }
    }
  };
  scene.traverse(o => { if (o.isLight || o.isPoints) o.layers.enable(1); });      // stars and light stay when the globe is gone
  setOrbiters('plane', true, 24, makePlane, 0.045);      // planes with vapour trails always belong to the world
  applyCamera();
  return api;
}
