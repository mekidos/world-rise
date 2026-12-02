// Lip-sync for the mascot: how loud the voice is right now (0..1), measured with Web Audio AnalyserNodes (src/audio.js):
// the AI moderator's own channel, and (when useOld() says so) the old speech output as well. Fast up, slower down, so the
// mouth moves smoothly and does not flicker.
import { modAnalyser, modSpeaking, voiceAnalyser, voiceSpeaking } from './audio.js';

export function createMascotAudio(useOld = () => false) {
  const an = modAnalyser(), van = voiceAnalyser(), buf = new Float32Array(an.fftSize), vbuf = new Float32Array(van.fftSize);
  const rmsOf = (a, b) => { a.getFloatTimeDomainData(b); let sum = 0; for (let i = 0; i < b.length; i++) sum += b[i] * b[i]; return Math.sqrt(sum / b.length); };
  const oldTalking = () => useOld() && voiceSpeaking();
  let level = 0;
  return {
    /** threshold 0..1 (settings: sensitivity): below it the mouth stays shut; dt in seconds */
    level(threshold = 0.1, dt = 1 / 60) {
      let target = 0, rms = 0;
      if (modSpeaking()) rms = rmsOf(an, buf);
      if (oldTalking()) rms = Math.max(rms, rmsOf(van, vbuf));
      if (rms > 0) {
        const th = Math.max(0, Math.min(0.9, threshold)) * 0.12;      // (speech RMS is about 0.02..0.25)
        target = Math.max(0, Math.min(1, (rms - th) / 0.16));
      }
      const k = 1 - Math.exp(-dt * (target > level ? 28 : 11));      // open quickly, close a bit slower
      level += (target - level) * k; if (level < 0.003) level = 0;
      return level;
    },
    speaking: () => modSpeaking() || oldTalking(),
  };
}
