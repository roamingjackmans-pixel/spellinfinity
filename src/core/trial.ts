// What one cast would do to a boss: a few quiet practice rounds against its numbers, averaged.
import { BOSS } from '../data/bosses';
import type { Loadout } from '../data/gear';
import { act, newBattle, whyNot } from './battle';
import type { Battle } from './types';
import { problems, type Spell } from './spell';

export interface Trial {
  /** Damage the moment it is cast. */
  now: number;
  /** Damage in total after three rounds, with nothing else going on. */
  later: number;
  why: string;
}
const HP = 1e6;
export function trial(sp: Spell, gear: Loadout, bossId: string, runs = 8): Trial | null {
  const d = BOSS[bossId];
  if (!d || problems(sp).length) return null;
  let now = 0, later = 0;
  for (let i = 0; i < runs; i++) {
    const b = newBattle({ bossId: 'dummy', gear, spells: [structuredClone(sp)], seed: 1000 + i, quiet: true, dummy: { armor: d.armor, res: d.res, con: d.con, attacks: true } });
    const me = b.units[0]!, foe = b.units[1]!;
    Object.assign(me, { hp: HP, max: HP });
    Object.assign(foe, { hp: HP, max: HP, resT: { ...d.resT }, eva: d.eva, far: !!d.far, tough: d.tough });
    b.mana = 999;
    const why = act(b, { a: 'cast', slot: 0 });
    if (why) return { now: 0, later: 0, why };
    now += b.dealt;
    for (let r = 0; r < 3; r++) act(b, { a: 'end' });
    later += b.dealt;
  }
  return { now: Math.round(now / runs), later: Math.round(later / runs), why: '' };
}

/** What casting this slot right now would take off each foe, averaged over a few copies of the fight. */
export function preview(b: Battle, slot: number, runs = 6): { boss: number; others: number; heal: number } | null {
  if (whyNot(b, slot)) return null;
  const base = JSON.stringify({ ...b, log: [], quiet: true });
  let bossHp = 0, others = 0, heal = 0;
  for (let i = 0; i < runs; i++) {
    const c = JSON.parse(base) as Battle;
    c.rng = (c.rng + 7919 * (i + 1)) | 0;
    act(c, { a: 'cast', slot });
    for (const u of b.units) {
      const now = Math.max(0, c.units.find((x) => x.id === u.id)?.hp ?? 0);
      if (u.side === 0) heal += u.kind === 'hero' ? now - u.hp : 0;
      else if (u.kind === 'boss') bossHp += u.hp - now;
      else others += Math.max(0, u.hp - now);
    }
  }
  return { boss: Math.round(bossHp / runs), others: Math.round(others / runs), heal: Math.round(heal / runs) };
}
