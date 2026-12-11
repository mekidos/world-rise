// Sound: synthesized effects + background music. The game window's audio is what LIVE Studio captures.
// Taken over from the ChatFlap test program: limiter, soft clipper and music ducking keep loud
// effects (and many at once) from distorting the music.

const actx = new AudioContext();

function buildBus(c) {
  const musicGain = c.createGain(), duckGain = c.createGain(), sfxGain = c.createGain(), master = c.createGain();
  const comp = c.createDynamicsCompressor(), shaper = c.createWaveShaper();
  musicGain.connect(duckGain); duckGain.connect(master); sfxGain.connect(master);
  master.gain.value = 0.85;
  master.connect(comp); comp.connect(shaper);
  comp.threshold.value = -10; comp.knee.value = 4; comp.ratio.value = 20; comp.attack.value = 0.002; comp.release.value = 0.15;
  const curve = new Float32Array(2048);
  for (let i = 0; i < curve.length; i++) {
    const x = i / (curve.length - 1) * 2 - 1, a = Math.abs(x);
    curve[i] = a < 0.85 ? x : Math.sign(x) * (0.85 + 0.15 * Math.tanh((a - 0.85) / 0.15));
  }
  shaper.curve = curve; shaper.oversample = '2x';
  function duck(depth, hold, release) {
    const g = duckGain.gain, t = c.currentTime;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(1 - depth, t, 0.008);
    g.setTargetAtTime(1, t + hold, release / 3);
  }
  return { musicGain, sfxGain, master, out: shaper, duck };
}

const bus = buildBus(actx);
const analyser = actx.createAnalyser();
analyser.fftSize = 1024;
bus.out.connect(actx.destination); bus.out.connect(analyser);
bus.musicGain.gain.value = 0; bus.sfxGain.gain.value = 0;      // silent until the saved volumes arrive: at 0 % nothing may be heard, not even for a moment at the start

const levelBuf = new Float32Array(analyser.fftSize);
export function currentLevel() {
  analyser.getFloatTimeDomainData(levelBuf);
  let sum = 0; for (let i = 0; i < levelBuf.length; i++) sum += levelBuf[i] * levelBuf[i];
  return Math.min(1, Math.sqrt(sum / levelBuf.length) * 3.5);
}
export const audioState = () => actx.state;

// Near-silent noise keeps WorldRise.exe listed as an active audio app in LIVE Studio (switchable in the settings: it can be heard as a faint hiss, and it ignores the volume).
let keepSrc = null;
export function setKeepAlive(on) {
  if (!on) { if (keepSrc) { try { keepSrc.stop(); } catch (e) { /* already stopped */ } keepSrc = null; } return; }
  if (keepSrc) return;
  const len = actx.sampleRate * 2, b = actx.createBuffer(1, len, actx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * 0.0006;
  keepSrc = actx.createBufferSource(); keepSrc.buffer = b; keepSrc.loop = true; keepSrc.connect(actx.destination); keepSrc.start();
}

// ---- Effects (synthesized, no files needed) ----
const SR = 44100;
function render(seconds, f) {
  const n = Math.floor(SR * seconds), buf = actx.createBuffer(1, n, SR), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.max(-1, Math.min(1, f(i / SR)));
  return buf;
}
const TAU = Math.PI * 2;
const buffers = {
  // a country gets points: short bright "pop" that rises
  point: render(0.16, t => Math.sin(TAU * (520 + 900 * t) * t) * Math.exp(-t * 26) * 0.55),
  // camera flies to a country: soft whoosh
  whoosh: render(0.45, t => (Math.random() * 2 - 1) * Math.sin(Math.PI * t / 0.45) ** 2 * 0.22 * (0.4 + 0.6 * Math.sin(TAU * 3 * t) ** 2)),
  // a new country takes the lead: two-tone fanfare
  lead: render(0.55, t => {
    let v = 0;
    [[659.3, 0], [987.8, 0.13]].forEach(([fr, s]) => { const u = t - s; if (u > 0) v += (Math.sin(TAU * fr * u) + 0.35 * Math.sin(TAU * 2 * fr * u)) * Math.exp(-u * 7) * 0.32; });
    return v;
  }),
  // round over: bright chime arpeggio
  win: render(1.6, t => {
    let v = 0;
    [523.3, 659.3, 784, 1046.5, 1318.5].forEach((fr, k) => { const u = t - k * 0.12; if (u > 0) v += (Math.sin(TAU * fr * u) + 0.3 * Math.sin(TAU * 2 * fr * u)) * Math.exp(-u * 3.2) * 0.22; });
    return v;
  }),
  // result screen: a crowd cheers (roar + whoops + clapping), synthesized
  cheer: (() => {
    const len = 5.2, n = Math.floor(SR * len), buf = actx.createBuffer(1, n, SR), d = buf.getChannelData(0);
    let seed = 1234567; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    // roar: noise through a few moving band-passes (many voices at once)
    let lp1 = 0, lp2 = 0, lp3 = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR, w = rnd() * 2 - 1;
      lp1 += (w - lp1) * 0.22; lp2 += (w - lp2) * 0.07; lp3 += (w - lp3) * 0.018;
      const band = (lp1 - lp2) * 1.1 + (lp2 - lp3) * 1.6;                 // roughly 400 Hz - 3 kHz
      const swell = Math.min(1, t / 0.35) * Math.min(1, (len - t) / 1.6) * (0.75 + 0.25 * Math.sin(t * 2.3) * Math.sin(t * 0.9 + 1));
      d[i] = band * swell * 0.55;
    }
    // whoops and whistles: gliding tones with vibrato
    for (let k = 0; k < 16; k++) {
      const t0 = 0.1 + rnd() * 3.6, dur = 0.35 + rnd() * 0.55, f0 = 500 + rnd() * 700, rise = 1.3 + rnd() * 1.1, whistle = k % 4 === 0;
      const amp = whistle ? 0.045 : 0.07; let ph = 0;
      for (let i = 0; i < dur * SR; i++) {
        const u = i / (dur * SR), idx = Math.floor(t0 * SR) + i; if (idx >= n) break;
        const f = (whistle ? f0 * 2.4 : f0) * (1 + (rise - 1) * Math.sin(Math.PI * u * 0.75)) * (1 + 0.025 * Math.sin(u * dur * 38));
        ph += TAU * f / SR;
        d[idx] += (Math.sin(ph) + (whistle ? 0 : 0.45 * Math.sin(2 * ph) + 0.2 * Math.sin(3 * ph))) * Math.sin(Math.PI * u) ** 1.5 * amp;
      }
    }
    // clapping: many short noise bursts
    for (let k = 0; k < 260; k++) {
      const idx0 = Math.floor((0.15 + rnd() * 4.2) * SR), a = 0.05 + rnd() * 0.09;
      for (let i = 0; i < 0.012 * SR && idx0 + i < n; i++) d[idx0 + i] += (rnd() * 2 - 1) * a * Math.exp(-i / (0.0035 * SR));
    }
    for (let i = 0; i < n; i++) d[i] = Math.max(-1, Math.min(1, d[i]));
    return buf;
  })(),
  // a weapon charges: a hum that climbs and trembles faster and faster
  charge: (() => { let ph = 0, lp = 0; return render(3.0, t => { const u = t / 3.0; ph += TAU * (55 + 520 * u * u) / SR; lp += ((Math.random() * 2 - 1) - lp) * 0.08;
    return (Math.sin(ph) * 0.5 + Math.sin(ph * 2.01) * 0.25 + Math.sin(ph * 0.5) * 0.3 + lp * 0.8 * u) * (0.25 + 0.75 * u) * (0.75 + 0.25 * Math.sin(TAU * (5 + 22 * u) * t)) * Math.min(1, t * 8) * Math.min(1, (3.0 - t) * 14) * 0.42; }); })(),
  // the beam: a hard zap that falls, with a roar underneath
  laser: (() => { let ph = 0, lp = 0; return render(0.95, t => { ph += TAU * (2300 * Math.exp(-t * 3.2) + 130) / SR; lp += ((Math.random() * 2 - 1) - lp) * 0.25;
    return ((ph / TAU % 1) * 2 - 1) * 0.3 * Math.exp(-t * 1.6) + Math.sin(ph * 0.5) * 0.3 * Math.exp(-t * 2) + lp * 0.7 * Math.min(1, t * 30) * Math.exp(-t * 2.2); }); })(),
  // a planet bursts: deep thump, long rumble, crackle
  boom: (() => { let lp = 0, lp2 = 0, ph = 0; return render(3.0, t => { const w = Math.random() * 2 - 1; lp += (w - lp) * 0.035; lp2 += (w - lp2) * 0.3; ph += TAU * (30 + 70 * Math.exp(-t * 5)) / SR;
    return Math.sin(ph) * 0.85 * Math.exp(-t * 2.4) + lp * 5.5 * Math.exp(-t * 1.5) + lp2 * 0.5 * Math.exp(-t * 7) + (Math.random() < 0.004 ? w * 0.5 * Math.exp(-t * 1.2) : 0); }); })(),
  // the pieces rush together and a new world locks into place: swelling rush, rising chord, bright bell at the end
  rebuild: (() => { let lp = 0, ph = 0; return render(3.6, t => { const u = Math.min(1, t / 2.4), w = Math.random() * 2 - 1; lp += (w - lp) * (0.02 + 0.2 * u * u); ph += TAU * (70 + 260 * u * u * u) / SR;
    let v = lp * 2.2 * u * u * (t < 2.4 ? 1 : Math.exp(-(t - 2.4) * 9)) + (Math.sin(ph) + 0.5 * Math.sin(ph * 1.5) + 0.35 * Math.sin(ph * 2)) * 0.2 * u * (t < 2.4 ? 1 : Math.exp(-(t - 2.4) * 6));
    const b = t - 2.4; if (b > 0) { [392, 523.3, 659.3, 784, 1046.5].forEach(fr => { v += (Math.sin(TAU * fr * b) + 0.3 * Math.sin(TAU * 2 * fr * b)) * Math.exp(-b * 2.6) * 0.11; }); v += Math.sin(TAU * 48 * b) * Math.exp(-b * 5) * 0.6; }
    return v; }); })(),
  // a giant gong: dull thump of the paw, then a deep, loud, shimmering tone that fades slowly
  gong: (() => {
    const P = [[52, 1.0, 0.9], [52.4, 0.55, 0.85], [77, 0.55, 1.2], [104.5, 0.45, 1.5], [137, 0.38, 1.9], [168, 0.3, 2.4], [219, 0.22, 3.0], [281, 0.16, 3.8], [347, 0.1, 4.6]];
    let lp = 0;
    return render(6.0, t => {
      let v = 0;
      // the tone swells a little after the hit (typical for a big gong) and beats slowly
      for (const [f, a, d] of P) v += Math.sin(TAU * f * t * (1 + 0.004 * Math.exp(-t * 3))) * a * Math.exp(-t * d * 0.55) * (1 - Math.exp(-t * 40)) * (0.85 + 0.15 * Math.sin(t * 2.1 + f));
      lp += ((Math.random() * 2 - 1) - lp) * 0.06;
      v += lp * 3.2 * Math.exp(-t * 9);                                    // the dull blow
      v += Math.sin(TAU * 38 * t) * 0.9 * Math.exp(-t * 6);               // body thump
      return Math.tanh(v * 0.55) * 0.95;
    });
  })(),
  // the monsters
  roar: (() => { let a = 0, b = 0, ph = 0; return render(1.8, t => { const w = Math.random() * 2 - 1; a += (w - a) * 0.05; b += (a - b) * 0.08; ph += TAU * (62 - 18 * t) / SR;
    const env = Math.min(1, t * 5) * Math.exp(-Math.max(0, t - 0.9) * 3.2) * (0.7 + 0.3 * Math.sin(TAU * 9 * t)); return Math.tanh((b * 9 + Math.sin(ph) * 0.6 + Math.sin(ph * 2.01) * 0.3) * env * 1.4) * 0.8; }); })(),
  punch: (() => { let lp = 0, ph = 0; return render(1.7, t => { ph += TAU * (34 + 90 * Math.exp(-t * 14)) / SR; lp += ((Math.random() * 2 - 1) - lp) * 0.1;
    return Math.tanh((Math.sin(ph) * 1.6 * Math.exp(-t * 2.6) + lp * 4 * Math.exp(-t * 11) + Math.sin(ph * 0.5) * 0.7 * Math.exp(-t * 1.6)) * 1.3) * 0.95; }); })(),
  squeeze: (() => { let ph = 0; return render(2.2, t => { ph += TAU * (70 - 12 * t + 6 * Math.sin(t * 13)) / SR; const saw = (ph / TAU % 1) * 2 - 1;
    return saw * 0.32 * Math.min(1, t * 3) * Math.min(1, (2.2 - t) * 4) * (0.6 + 0.4 * Math.sin(TAU * 7 * t)); }); })(),
  crack: render(1.6, t => (Math.random() < 0.0016 + 0.006 * t ? (Math.random() * 2 - 1) * 0.9 : 0) + (Math.random() * 2 - 1) * 0.05 * t),
  drill: (() => { let ph = 0, lp = 0; return render(2.6, t => { ph += TAU * (150 - 55 * t / 2.6) / SR; lp += ((Math.random() * 2 - 1) - lp) * 0.3;
    return (((ph / TAU) % 1) * 2 - 1) * 0.28 * (0.6 + 0.4 * Math.sin(TAU * 31 * t)) * Math.min(1, t * 4) * Math.min(1, (2.6 - t) * 3) + lp * 0.35 * Math.min(1, t * 2); }); })(),
  suck: (() => { let lp = 0, ph = 0; return render(1.8, t => { const u = t / 1.8; lp += ((Math.random() * 2 - 1) - lp) * (0.02 + 0.3 * u); ph += TAU * (60 + 340 * u * u) / SR;
    return (lp * 1.6 + Math.sin(ph) * 0.35) * u * Math.min(1, (1.8 - t) * 6) * 0.9; }); })(),
  chomp: (() => { let lp = 0; return render(0.35, t => { lp += ((Math.random() * 2 - 1) - lp) * 0.2; return (lp * 2.2 * Math.exp(-t * 18) + Math.sin(TAU * 90 * t) * 0.6 * Math.exp(-t * 14)); }); })(),
  freeze: (() => { const P = Array.from({ length: 14 }, () => [2200 + Math.random() * 4800, Math.random() * 1.6, 0.04 + Math.random() * 0.05]); let lp = 0; return render(2.2, t => { lp += ((Math.random() * 2 - 1) - lp) * 0.6;
    let v = lp * 0.12 * Math.min(1, t * 3) * Math.min(1, (2.2 - t) * 2); for (const [f, s, a] of P) { const u = t - s; if (u > 0) v += Math.sin(TAU * f * u) * a * Math.exp(-u * 4); } return v; }); })(),
  beam: (() => { let ph = 0; return render(1.1, t => { ph += TAU * (300 + 1800 * t) / SR; return Math.sin(ph) * 0.22 * Math.sin(Math.PI * t / 1.1) * (0.6 + 0.4 * Math.sin(TAU * 26 * t)); }); })(),
  // a big wet kiss: a soft smack with a short rising squeak
  kiss: (() => { let lp = 0; return render(0.5, t => { lp += ((Math.random() * 2 - 1) - lp) * 0.2; return (lp * 1.6 * Math.exp(-t * 55) + Math.sin(TAU * (520 + 900 * t * 3) * t) * 0.3 * Math.exp(-t * 14) * Math.min(1, t * 90)) * 0.9; }); })(),
  // a shock wave: a deep sweep downwards with a rumble
  wave: (() => { let ph = 0, lp = 0; return render(1.4, t => { ph += TAU * (160 * Math.exp(-t * 2.4) + 28) / SR; lp += ((Math.random() * 2 - 1) - lp) * 0.04; return Math.tanh((Math.sin(ph) * 1.2 + lp * 3) * Math.exp(-t * 1.9) * 1.5) * 0.9; }); })(),
  // the roar of the maw (the real sound is loaded from assets/sounds/maw_roar.mp3; until then: silence)
  mawroar: render(0.05, () => 0),
  // the whole destruction by the battle station as one sound (loaded from assets/sounds/station.mp3)
  stationsnd: render(0.05, () => 0),
  // the eerie sound that announces a threat (monsters, hero, cat): loaded from assets/sounds/monwarn.mp3
  monwarn: render(0.05, () => 0),
  // the cow drop of the mother ship (loaded from assets/sounds/cows.mp3) and, synthesized, its flight into the picture: a wobbly friendly "wee-oo-wee" with bubbly pings
  cowsnd: render(0.05, () => 0),
  // Santa's sleigh: bells, hooves and "Ho ho ho" (loaded from assets/sounds/santa.mp3 once the file exists)
  santasnd: render(0.05, () => 0),
  catsnd: render(0.05, () => 0),
  ufofly: (() => { let ph = 0, ph2 = 0; const pings = [0.35, 0.7, 1.05, 1.4, 1.75]; return render(2.4, t => {
    const f = 430 + 210 * Math.sin(TAU * 1.25 * t) + 38 * Math.sin(TAU * 7.5 * t), a = Math.min(1, t / 0.25) * Math.min(1, (2.4 - t) / 0.6);
    ph += TAU * f / SR; ph2 += TAU * f * 1.502 / SR;
    let v = (Math.sin(ph) * 0.26 + Math.sin(ph2) * 0.09 + Math.sin(ph * 0.5) * 0.08) * a;
    for (const p of pings) { const u = t - p; if (u > 0) v += Math.sin(TAU * (900 + 700 * Math.min(1, u * 8)) * u) * 0.16 * Math.exp(-u * 16); }
    return v; }); })(),
  // last ten seconds
  tick: render(0.06, t => Math.sin(TAU * 1400 * t) * Math.exp(-t * 70) * 0.4)
};

// The rose has an independent sound slot, initially using the same built-in point sound.
buffers.rose = buffers.point;
buffers.serverready = render(0.23, t => 0.12 * Math.sin(2 * Math.PI * 240 * t) * Math.min(1,t*25) * Math.min(1,(0.23-t)*12));
buffers.gameover = render(0.05, () => 0);

// own sound files (chosen in the settings window) replace the built-in sounds
const builtIn = { ...buffers };
for (const [nm, file] of [['mawroar', 'maw_roar'], ['stationsnd', 'station'], ['monwarn', 'monwarn'], ['cowsnd', 'cows'], ['ufofly', 'ufofly'], ['santasnd', 'santa'], ['catsnd', 'miau'], ['cheer', 'cheer']]) { const x = new XMLHttpRequest(); x.open('GET', 'assets/sounds/' + file + '.mp3'); x.responseType = 'arraybuffer';
  x.onload = () => { if (x.status !== 0 && x.status >= 400) return; actx.decodeAudioData(x.response).then(b => { if (buffers[nm] === builtIn[nm]) buffers[nm] = b; builtIn[nm] = b; }).catch(() => {}); };
  x.send(); }
export async function setCustomSound(name, bytes) {
  if (!(name in builtIn)) return;
  if (!bytes) { buffers[name] = builtIn[name]; return; }
  try { buffers[name] = await actx.decodeAudioData(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)); }
  catch (e) { console.error('Sound decode failed', e); buffers[name] = builtIn[name]; }
}

/** an extra sound (of a picture): any name, played with sfx(name) */
export async function setExtraSound(key, bytes) {
  if (!bytes) { delete buffers[key]; return; }
  try { buffers[key] = await actx.decodeAudioData(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)); } catch (e) { console.error('Extra sound decode failed', e); }
}

let soundLevels = {};
export function setSoundLevels(levels) { soundLevels = levels && typeof levels === 'object' ? { ...levels } : {}; }
let activeVoices = 0; const lastPlayed = {};
const MAX_VOICES = 12;
const MIN_GAP = { chomp: 0.15, point: 0.05, whoosh: 0.25, lead: 0.8, tick: 0.2 };
const DUCK = { catsnd: 0.4, santasnd: 0.35, cowsnd: 0.4, ufofly: 0.3, monwarn: 0.4, stationsnd: 0.5, mawroar: 0.6, kiss: 0.2, wave: 0.55, roar: 0.5, punch: 0.65, squeeze: 0.4, crack: 0.3, drill: 0.45, suck: 0.45, chomp: 0.3, freeze: 0.35, beam: 0.3, gong: 0.65, charge: 0.45, laser: 0.5, boom: 0.6, rebuild: 0.5, cheer: 0.5, win: 0.55, lead: 0.4, point: 0.2, whoosh: 0.1, tick: 0.1 };
const livePlays = {};      // the long effects (sleigh, mothership) can be stopped when their picture has left the screen
export function stopSfx(name, fade = 0.25) {
  const l = livePlays[name]; if (!l) return; delete livePlays[name];
  for (const { src, g } of l) { try { const t = actx.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + fade); src.stop(t + fade + 0.02); } catch (e) { /* already over */ } }
}
export function sfx(name, rate = 1) {
  const now = actx.currentTime;
  if (!buffers[name] || activeVoices >= MAX_VOICES || now - (lastPlayed[name] ?? -9) < (MIN_GAP[name] ?? 0.02)) return;
  lastPlayed[name] = now;
  bus.duck(DUCK[name] ?? 0.25, 0.09, 0.25); if (modSrc && (DUCK[name] ?? 0.25) >= 0.4) modDuck(0.3, 0.35);      // (a loud effect while the moderator talks: his voice gets a little quieter for a moment)
  const src = actx.createBufferSource(); src.buffer = buffers[name]; src.playbackRate.value = rate; const g = actx.createGain(); const level = Number(soundLevels[name]); g.gain.value = Number.isFinite(level) ? Math.max(0, Math.min(2, level / 100)) : 1; src.connect(g); g.connect(bus.sfxGain);
  activeVoices++; src.onended = () => { activeVoices--; const l = livePlays[name]; if (l) { const i = l.findIndex(x => x.src === src); if (i >= 0) l.splice(i, 1); } };
  if (name === 'santasnd' || name === 'cowsnd' || name === 'ufofly') (livePlays[name] || (livePlays[name] = [])).push({ src, g });
  src.start();
}

/** the voice: a block of PCM16 mono (little-endian) is played through the effects bus (the music gets quieter meanwhile); resolves when it has ended */
const activePcm = new Map();
// a measuring point on the old voice (before its volume): the mascot can move its mouth with it (setting "Maskottchen spricht mit der alten Stimme")
const pcmAn = actx.createAnalyser(); pcmAn.fftSize = 512; pcmAn.smoothingTimeConstant = 0; let pcmPlaying = 0;
export const voiceAnalyser = () => pcmAn;
export const voiceSpeaking = () => pcmPlaying > 0;
export function stopPcm(tag) { const src = activePcm.get(tag); if (src) { activePcm.delete(tag); try { src.stop(); } catch {} } }
export function playPcm(bytes, rate = 24000, vol = 0.8, tag = '') {
  return new Promise(res => {
    try {
      const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes), n = Math.floor(u8.byteLength / 2), dv = new DataView(u8.buffer, u8.byteOffset, n * 2);
      const buf = actx.createBuffer(1, n, rate), ch = buf.getChannelData(0); for (let i = 0; i < n; i++) ch[i] = dv.getInt16(i * 2, true) / 32768;
      const g = actx.createGain(); g.gain.value = vol; bus.duck(0.3, 0.09, buf.duration + 0.2);
      if (actx.state === 'suspended') actx.resume();
      const src = actx.createBufferSource(); src.buffer = buf; src.connect(g); g.connect(bus.sfxGain); src.connect(pcmAn); pcmPlaying++; if (tag) activePcm.set(tag, src); let done = false; const fin = () => { if (!done) { done = true; pcmPlaying = Math.max(0, pcmPlaying - 1); try { src.disconnect(pcmAn); } catch {} if (tag && activePcm.get(tag) === src) activePcm.delete(tag); res(); } }; src.onended = fin; src.start();
      setTimeout(fin, buf.duration * 1000 + 3000);      // (never hang: when 'ended' does not come, the next sentence goes on)
    } catch { res(); }
  });
}

// ---- AI moderator: its own channel with its own volume (not the effects volume). Its speech ducks the music; loud effects during
// its speech duck it a little (modDuck), so the voice and the effects do not fight. Resolves when the sentence has ended.
const modPre = actx.createGain(), modGain = actx.createGain(), modDuckG = actx.createGain(); modPre.connect(modGain); modGain.connect(modDuckG); modDuckG.connect(bus.master);
const modAn = actx.createAnalyser(); modAn.fftSize = 512; modAn.smoothingTimeConstant = 0; modPre.connect(modAn);      // (the mascot reads the loudness of the moderator here: before his volume, so a quiet setting still moves the mouth)
export const modAnalyser = () => modAn;
export const modSpeaking = () => !!modSrc;
let modSrc = null;
export function modDuck(depth = 0.35, hold = 0.3) { const g = modDuckG.gain, t = actx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(1 - depth, t, 0.01); g.setTargetAtTime(1, t + hold, 0.15); }
/** the moderator volume changed while a sentence is playing: takes effect at once */
export function setModLevel(vol) { if (modSrc) modGain.gain.value = Math.max(0, Math.min(1.5, +vol || 0)); }
export function stopMod() { if (modSrc) { try { modSrc.stop(); } catch {} modSrc = null; } }
/** the recordings of the new voice (countries, bot names, greetings) on the moderator channel: its own volume, not the effects volume */
export function playModPcm(bytes, rate = 24000, vol = 0.8, tag = '') {
  return new Promise(res => {
    try {
      const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes), n = Math.floor(u8.byteLength / 2), dv = new DataView(u8.buffer, u8.byteOffset, n * 2);
      const buf = actx.createBuffer(1, n, rate), ch = buf.getChannelData(0); for (let i = 0; i < n; i++) ch[i] = dv.getInt16(i * 2, true) / 32768;
      if (actx.state === 'suspended') actx.resume();
      stopMod(); modGain.gain.value = Math.max(0, Math.min(1.5, +vol || 0)); bus.duck(0.45, 0.09, buf.duration + 0.25);
      const src = actx.createBufferSource(); src.buffer = buf; src.connect(modPre); modSrc = src; if (tag) activePcm.set(tag, src);
      let done = false; const fin = () => { if (done) return; done = true; if (modSrc === src) modSrc = null; if (tag && activePcm.get(tag) === src) activePcm.delete(tag); res(); };
      src.onended = fin; src.start(); setTimeout(fin, buf.duration * 1000 + 2500);
    } catch (e) { console.error('[moderator] pcm', e); res(); }
  });
}
export async function playMp3(bytes, vol = 0.8) {
  try {
    const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    const buf = await actx.decodeAudioData(u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength));
    if (actx.state === 'suspended') actx.resume();
    stopMod(); modGain.gain.value = Math.max(0, Math.min(1.5, +vol || 0));
    bus.duck(0.45, 0.09, buf.duration + 0.25);
    const src = actx.createBufferSource(); src.buffer = buf; src.connect(modPre); modSrc = src;
    await new Promise(res => { let done = false; const fin = () => { if (!done) { done = true; if (modSrc === src) modSrc = null; res(); } }; src.onended = fin; src.start(); setTimeout(fin, buf.duration * 1000 + 2000); });
    return true;
  } catch (e) { console.error('[moderator] audio', e); return false; }
}

// ---- Music (real pause: continues where it stopped) ----
let musicBuf = null, musicSrc = null, musicOn = true, musicOffset = 0, musicStartedAt = 0, musicLoop = true, musicEnded = null;
function stopMusic() { if (musicSrc) { try { musicSrc.stop(); } catch {} musicSrc = null; } }
function playMusic(fromStart) {
  stopMusic();
  if (fromStart) musicOffset = 0;
  if (!musicBuf || !musicOn) return;
  const src = musicSrc = actx.createBufferSource(); src.buffer = musicBuf; src.loop = musicLoop;
  src.onended = () => { if (musicSrc === src && musicOn) { musicSrc = null; musicOffset = 0; musicEnded && musicEnded(); } };   // only when the title really played to its end
  musicSrc.connect(bus.musicGain);
  musicStartedAt = actx.currentTime - musicOffset;
  musicSrc.start(0, musicOffset);
}
export function toggleMusic() {
  if (musicOn) {
    musicOffset = musicBuf ? (actx.currentTime - musicStartedAt) % musicBuf.duration : 0;
    musicOn = false; stopMusic();
  } else { musicOn = true; playMusic(false); }
  return musicOn;
}
/** loop = repeat this title; otherwise onEnded is called when it is over (for playlists) */
export async function setMusic(bytes, loop = true, onEnded = null) {
  musicLoop = loop; musicEnded = onEnded;
  try {
    const ab = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
    musicBuf = await actx.decodeAudioData(ab);
    playMusic(true);
  } catch (e) { console.error('Music decode failed', e); }
}
export function setVolumes(music, effects) { const m = Math.max(0, Math.min(1, +music || 0)), e = Math.max(0, Math.min(1, +effects || 0)); bus.musicGain.gain.cancelScheduledValues(0); bus.sfxGain.gain.cancelScheduledValues(0); bus.musicGain.gain.value = m; bus.sfxGain.gain.value = e; }
