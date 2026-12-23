// Random but legal spells and three-spell sets, for fuzz tests and the balance reports.
import { BASES, ELEMENTS, type Base } from '../data/elements';
import { CONDS, type CardId } from '../data/cards';
import { GEAR, type Loadout } from '../data/gear';
import { chance, int, pick, rand } from '../core/rng';
import { costOf, problems, type Cards, type Spell } from '../core/spell';

type R = { rng: number };
const some = (r: R, a: CardId[]): CardId => pick(r, a);

/** Any legal spell at all, however silly. */
export function randomSpell(r: R, els?: Base[]): Spell {
  for (let tries = 0; tries < 200; tries++) {
    const k = 1 + (chance(r, 0.3) ? 1 : 0) + (chance(r, 0.1) ? 1 : 0);
    const sections = Array.from({ length: k }, () => {
      const c: Cards = {};
      c[some(r, ['self', 'touch', 'missile', 'area', 'wall', 'trap', 'summon', 'altar', 'turret'])] = 1 + int(r, 2);
      const m = 1 + int(r, 3);
      for (let i = 0; i < m; i++) c[some(r, ['damage', 'damage', 'damage', 'protection', 'time', 'homing', 'ricochet', 'spray', 'weapon', 'armor', 'stamina', 'wellspring', 'command', 'precision', 'reinforce', 'dodge', 'read', 'ward', 'break'])] = 1 + int(r, 3);
      return { cards: c };
    });
    const whole: Cards = {};
    if (chance(r, 0.3)) whole[some(r, ['hush', 'thrift', 'sustain', 'trigger', 'vessel'])] = 1;
    const sp: Spell = { name: '', els: els ?? shuffle(r, BASES).slice(0, int(r, 4)), sections, whole, cond: pick(r, CONDS).id };
    if (sp.sections.some((s) => (s.cards.homing ?? 0) > 1)) continue;
    if (!problems(sp).length && costOf(sp).total <= 150) return sp;
  }
  return { name: '', els: els ?? [], sections: [{ cards: { missile: 1, damage: 1 } }], whole: {} };
}
function shuffle<T>(r: R, a: readonly T[]): T[] {
  return [...a].map((x) => ({ x, k: rand(r) })).sort((p, q) => p.k - q.k).map((o) => o.x);
}

/** What a new player who read the cards might bring: an attack, a second attack or helper, and something to stay alive. */
export function sensibleSet(r: R): Spell[] {
  const el = (): Base[] => [...pick(r, ELEMENTS).of];
  const attack = (): Spell => ({ name: '', els: el(), whole: {}, sections: [{ cards: pick(r, [{ missile: 1, damage: 1 }, { missile: 1, damage: 2 }, { missile: 1, damage: 3 }, { missile: 1, damage: 2, spray: 1 }, { area: 1, damage: 2 }, { touch: 1, damage: 2 }, { missile: 1, damage: 2, time: 1 }, { missile: 1, damage: 1, spray: 1 }]) }] });
  const second = (): Spell => ({ name: '', els: el(), whole: {}, sections: [{ cards: pick(r, [{ turret: 1, damage: 2 }, { summon: 1, damage: 1 }, { summon: 1, protection: 1 }, { self: 1, weapon: 2, damage: 1 }, { missile: 1, armor: 2, damage: 1 }, { trap: 1, damage: 2 }, { missile: 1, damage: 3 }]) }] });
  const guard = (): Spell => ({ name: '', els: el(), whole: {}, sections: [{ cards: pick(r, [{ self: 1, protection: 1 }, { self: 1, protection: 2 }, { self: 1, armor: 1, protection: 1 }, { self: 1, armor: 2, protection: 1 }, { self: 1, protection: 1, time: 1 }, { wall: 1, protection: 1 }]) }] });
  return [attack(), second(), guard()];
}
export function randomGear(r: R): Loadout {
  const of = (slot: string): string => pick(r, GEAR.filter((g) => g.slot === slot)).id;
  return { main: of('main'), off: of('off'), outfit: of('outfit') };
}
