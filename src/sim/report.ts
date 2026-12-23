// The numbers behind the balance reports: how often bots win each boss with ready-made sets, sensible random sets and
// lazy sets, and how each element does when everything else about a spell stays the same.
import { BOSSES } from '../data/bosses';
import { ELEMENT, ELEMENTS, type Base } from '../data/elements';
import type { Cards } from '../core/spell';
import { PRESETS, sp } from '../data/presets';
import { DEFAULT_GEAR, type Loadout } from '../data/gear';
import { playOut } from './bot';
import { randomGear, sensibleSet } from './builds';

const pc = (v: number): string => `${Math.round(v * 100)}%`;
const avg = (a: number[]): number => a.reduce((x, y) => x + y, 0) / (a.length || 1);

export interface BossRow {
  boss: string;
  sensible: number;
  lazy: number;
  presets: Record<string, number>;
  rounds: number;
  best: string[];
}
export function bossRow(i: number, sets = 60, seeds = 5): BossRow {
  const def = BOSSES[i]!;
  const presets: Record<string, number> = {};
  for (const p of PRESETS) presets[p.name] = avg(Array.from({ length: seeds }, (_v, s) => Number(playOut({ bossId: def.id, gear: p.gear, spells: p.spells, seed: s + 1 }).won)));
  const lazySp = sp('', [], [{ missile: 1, damage: 1 }]);
  const lazy = avg(Array.from({ length: seeds }, (_v, s) => Number(playOut({ bossId: def.id, gear: DEFAULT_GEAR, spells: [lazySp, sp('', [], [{ self: 1, protection: 1 }]), lazySp], seed: s + 1 }).won)));
  const wins: number[] = [];
  const rounds: number[] = [];
  const best: string[] = [];
  for (let s = 0; s < sets; s++) {
    const r = { rng: s * 977 + 5 };
    const spells = sensibleSet(r);
    const gear = randomGear(r);
    const o = playOut({ bossId: def.id, gear, spells, seed: s + 1 });
    wins.push(Number(o.won));
    if (o.won) rounds.push(o.rounds), best.push(`${spells.map((x) => `${x.els.length ? ELEMENT_NAME(x.els) : 'Plain'} ${Object.entries(x.sections[0]!.cards).map(([k, v]) => `${k}${v}`).join('+')}`).join(' | ')} (${Object.values(gear).join(', ')}) in ${o.rounds}`);
  }
  return { boss: def.name, sensible: avg(wins), lazy, presets, rounds: avg(rounds), best: best.slice(0, 6) };
}
const ELEMENT_NAME = (els: Base[]): string => ELEMENTS.find((e) => e.of.length === els.length && e.of.every((x) => els.includes(x)))?.name ?? '?';

export const CHASSIS: Record<string, { cards: Cards; gear: Loadout }> = {
  bolt: { cards: { missile: 1, damage: 2 }, gear: { main: 'wand', off: 'orb', outfit: 'leathers' } },
  volley: { cards: { missile: 1, damage: 2, spray: 1 }, gear: { main: 'staff', off: 'orb', outfit: 'leathers' } },
  turret: { cards: { turret: 1, damage: 2 }, gear: { main: 'staff', off: 'orb', outfit: 'leathers' } },
  summon: { cards: { summon: 1, damage: 1 }, gear: { main: 'staff', off: 'orb', outfit: 'leathers' } },
  blade: { cards: { self: 1, weapon: 2, damage: 1 }, gear: { main: 'sword', off: 'shield', outfit: 'leathers' } },
  guard: { cards: { self: 1, armor: 1, protection: 1 }, gear: { main: 'sword', off: 'orb', outfit: 'leathers' } },
};
/** Score of one element on one chassis: boss health taken plus own health kept, averaged over three bosses. */
export function elementScore(id: string, chassis: string, seeds = 3): number {
  const ch = CHASSIS[chassis]!;
  const el = id === 'plain' ? [] : [...ELEMENT[id as keyof typeof ELEMENT].of];
  const mine = sp('', el, [ch.cards]);
  const bolt = sp('', [], [{ missile: 1, damage: 2 }]);
  const mend = sp('', [], [{ self: 1, protection: 2 }]);
  const out: number[] = [];
  for (const bi of [1, 2, 3]) for (let s = 0; s < seeds; s++) {
    const o = playOut({ bossId: BOSSES[bi]!.id, gear: ch.gear, spells: [mine, chassis === 'bolt' || chassis === 'volley' ? mend : bolt, mend], seed: s * 31 + bi }, { plans: 10 });
    out.push(o.won ? 1 + o.hp * 0.3 + Math.max(0, 14 - o.rounds) * 0.04 : (1 - o.bossHp) * 0.9);
  }
  return avg(out);
}
export { pc, avg };
