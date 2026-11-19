import { useSettingsStore } from "@/store/settingsStore";

/**
 * Sound effects synthesised with Web Audio – no audio files, nothing to load.
 * Every call is a no-op when sound is off, the volume is zero or the browser
 * has no AudioContext (tests, old browsers). Times are seconds from now.
 */

type Ctx = { ctx: AudioContext; out: GainNode };
let shared: Ctx | null = null;

function audio(): Ctx | null {
  const { sound, volume } = useSettingsStore.getState();
  if (!sound || volume <= 0 || typeof window === "undefined") return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  try {
    if (!shared) {
      const ctx = new Ctor();
      const out = ctx.createGain();
      out.connect(ctx.destination);
      shared = { ctx, out };
    }
    if (shared.ctx.state === "suspended") void shared.ctx.resume();
    shared.out.gain.value = volume * 0.5;
    return shared;
  } catch {
    return null;
  }
}

interface ToneSpec {
  freq: number;
  /** Glide to this frequency over the note. */
  to?: number;
  type?: OscillatorType;
  duration: number;
  gain?: number;
  delay?: number;
}

function tone({ freq, to, type = "triangle", duration, gain = 0.3, delay = 0 }: ToneSpec) {
  const a = audio();
  if (!a) return;
  const t = a.ctx.currentTime + delay;
  const osc = a.ctx.createOscillator();
  const env = a.ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t + duration);
  env.gain.setValueAtTime(0.0001, t);
  env.gain.exponentialRampToValueAtTime(gain, t + 0.012);
  env.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(env).connect(a.out);
  osc.start(t);
  osc.stop(t + duration + 0.02);
}

/** Short filtered noise burst – the "pock" of a padel ball. */
function pock(delay = 0, gain = 0.5) {
  const a = audio();
  if (!a) return;
  const t = a.ctx.currentTime + delay;
  const length = Math.floor(a.ctx.sampleRate * 0.06);
  const buffer = a.ctx.createBuffer(1, length, a.ctx.sampleRate);
  const data = buffer.getChannelData(0);
  // Deterministic pseudo-noise (no Math.random in the app's hot paths).
  let s = 22222;
  for (let i = 0; i < length; i++) {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    data[i] = ((s / 0x7fffffff) * 2 - 1) * (1 - i / length) ** 3;
  }
  const src = a.ctx.createBufferSource();
  src.buffer = buffer;
  const band = a.ctx.createBiquadFilter();
  band.type = "bandpass";
  band.frequency.value = 1800;
  band.Q.value = 1.2;
  const env = a.ctx.createGain();
  env.gain.value = gain;
  src.connect(band).connect(env).connect(a.out);
  src.start(t);
  tone({ freq: 420, to: 260, type: "sine", duration: 0.07, gain: gain * 0.5, delay });
}

const notes = (freqs: number[], step: number, spec: Omit<ToneSpec, "freq">) =>
  freqs.forEach((freq, i) => tone({ ...spec, freq, delay: (spec.delay ?? 0) + i * step }));

export const sfx = {
  /** A card is played. */
  card: () => tone({ freq: 620, to: 900, type: "triangle", duration: 0.09, gain: 0.18 }),
  /** UI confirmation (reward picked, settings). */
  click: () => tone({ freq: 1200, type: "sine", duration: 0.04, gain: 0.12 }),
  /** Ball contact. */
  hit: (delay = 0) => pock(delay),
  pointWon: (delay = 0) => notes([523, 659, 784], 0.07, { type: "triangle", duration: 0.22, gain: 0.22, delay }),
  pointLost: (delay = 0) => tone({ freq: 300, to: 150, type: "sawtooth", duration: 0.32, gain: 0.12, delay }),
  /** A big point is dealt (game/break/set/match point). */
  bigPoint: () => notes([392, 587], 0.11, { type: "square", duration: 0.16, gain: 0.08 }),
  matchWon: () => notes([523, 659, 784, 1047], 0.12, { type: "triangle", duration: 0.35, gain: 0.25 }),
  matchLost: () => notes([392, 330, 262], 0.16, { type: "triangle", duration: 0.4, gain: 0.2 }),
};
