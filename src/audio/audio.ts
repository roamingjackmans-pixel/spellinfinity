// Small synthesized sounds. Nothing is loaded; the audio starts on the first click.
import type { ElId } from '../data/elements';
import { ELEMENT } from '../data/elements';

let ctx: AudioContext | null = null;
let out: GainNode | null = null;
let level = 0.5;
let lastAt = 0;

export function setVolume(v: number): void {
  level = v;
  if (out && ctx) out.gain.setTargetAtTime(v * 0.5, ctx.currentTime, 0.02);
}
let waking = 0;
/** Starting audio takes a moment, so it happens right after the first press has been dealt with, never before it. */
export function wake(): void {
  if (level <= 0 || waking || ctx?.state === 'running') return;
  waking = window.setTimeout(() => ((waking = 0), start()));
}
function start(): void {
  if (!ctx) {
    try {
      ctx = new AudioContext();
      out = ctx.createGain();
      out.gain.value = level * 0.5;
      out.connect(ctx.destination);
    } catch {
      ctx = null;
    }
  }
  if (ctx?.state === 'suspended') void ctx.resume().catch(() => {});
}
function tone(type: OscillatorType, f0: number, f1: number, dur: number, vol: number, delay = 0): void {
  if (!ctx || !out || level <= 0 || ctx.state !== 'running') return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + dur + 0.02);
}
const BASE_F: Record<string, number> = { fire: 220, water: 330, air: 520, earth: 130, void: 98, light: 660 };
export const sfx = {
  click: (): void => tone('triangle', 520, 640, 0.05, 0.16),
  cast(el: ElId | null): void {
    const of = el ? ELEMENT[el].of : ['air'];
    of.forEach((b, i) => tone(b === 'earth' || b === 'void' ? 'sawtooth' : 'triangle', BASE_F[b]!, BASE_F[b]! * 1.9, 0.2, 0.16, i * 0.05));
  },
  hit(n: number, crit: boolean): void {
    const now = performance.now();
    if (now - lastAt < 35) return;
    lastAt = now;
    tone('square', 190 - Math.min(110, n * 0.5), 50, 0.1 + Math.min(0.15, n / 900), 0.2);
    if (crit) tone('triangle', 880, 1320, 0.12, 0.18);
  },
  block: (): void => tone('triangle', 900, 500, 0.06, 0.14),
  heal: (): void => (tone('sine', 440, 660, 0.14, 0.18), tone('sine', 660, 880, 0.16, 0.14, 0.07)),
  spawn: (): void => tone('triangle', 160, 420, 0.18, 0.18),
  boom: (): void => tone('sawtooth', 110, 30, 0.3, 0.26),
  foe: (): void => tone('sawtooth', 120, 80, 0.16, 0.12),
  no: (): void => tone('square', 160, 120, 0.09, 0.1),
  coin: (): void => (tone('triangle', 990, 990, 0.06, 0.16), tone('triangle', 1320, 1320, 0.14, 0.16, 0.06)),
  win: (): void => [392, 494, 587, 784].forEach((f, i) => tone('triangle', f, f, 0.26, 0.2, i * 0.13)),
  lose: (): void => [330, 294, 247, 196].forEach((f, i) => tone('triangle', f, f * 0.98, 0.32, 0.18, i * 0.18)),
};
