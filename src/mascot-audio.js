// Lip-sync for the mascot: how loud the AI moderator is right now (0..1), measured with a Web Audio AnalyserNode
// on the moderator's own channel (src/audio.js). Fast up, slower down, so the mouth moves smoothly and does not flicker.
import { modAnalyser, modSpeaking } from './audio.js';

export function createMascotAudio() {
  const an = modAnalyser(), buf = new Float32Array(an.fftSize);
  let level = 0;
  return {
    /** threshold 0..1 (settings: sensitivity): below it the mouth stays shut; dt in seconds */
    level(threshold = 0.1, dt = 1 / 60) {
      let target = 0;
      if (modSpeaking()) {
        an.getFloatTimeDomainData(buf);
        let sum = 0; for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
        const rms = Math.sqrt(sum / buf.length), th = Math.max(0, Math.min(0.9, threshold)) * 0.12;      // (speech RMS is about 0.02..0.25)
        target = Math.max(0, Math.min(1, (rms - th) / 0.16));
      }
      const k = 1 - Math.exp(-dt * (target > level ? 28 : 11));      // open quickly, close a bit slower
      level += (target - level) * k; if (level < 0.003) level = 0;
      return level;
    },
    speaking: () => modSpeaking(),
  };
}
