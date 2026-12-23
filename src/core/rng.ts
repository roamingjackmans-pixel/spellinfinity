// Seeded randomness (mulberry32). Rules never call Math.random(): the state is a plain number inside the battle.
export interface HasRng {
  rng: number;
}
export function rand(s: HasRng): number {
  s.rng = (s.rng + 0x6d2b79f5) | 0;
  let t = Math.imul(s.rng ^ (s.rng >>> 15), 1 | s.rng);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const chance = (s: HasRng, p: number): boolean => rand(s) < p;
export const int = (s: HasRng, n: number): number => Math.floor(rand(s) * n);
export const pick = <T>(s: HasRng, a: readonly T[]): T => a[int(s, a.length)]!;
export function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h | 0;
}
