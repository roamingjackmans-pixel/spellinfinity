import { describe, expect, it } from 'vitest';
import { newBattle } from '../../src/core/battle';
import { autoName, costOf, describe as tell, describeTown, problems, type Cards } from '../../src/core/spell';
import { damage, hero } from '../../src/core/units';
import { CARDS } from '../../src/data/cards';
import { BASES, combine, ELEMENTS, elementText, type Base } from '../../src/data/elements';
import { DEFAULT_GEAR } from '../../src/data/gear';
import { PRESETS, sp, TOWN_PRESETS } from '../../src/data/presets';

const bolt = sp('', [], [{ missile: 1, damage: 1 }]);
const fight = () => newBattle({ bossId: 'mossback', gear: DEFAULT_GEAR, spells: [bolt, bolt, bolt], seed: 1 });

describe('damage', () => {
  it("follows the owner's example: 4 hits of 120 against 100 armor and 2 constitution is 200", () => {
    const b = fight();
    const me = hero(b);
    Object.assign(me, { armor: 100, res: 0, con: 2, hp: 1000, max: 1000, eva: 0 });
    const got = [0, 0, 0, 0].map(() => damage(b, me, 120, { types: ['plain'] }).dealt);
    expect(got).toEqual([20, 20, 80, 80]);
    expect(1000 - me.hp).toBe(200);
  });
  it('takes armor off before resistance', () => {
    const b = fight();
    const me = hero(b);
    Object.assign(me, { armor: 20, res: 0.5, con: 3, hp: 1000, max: 1000 });
    expect(damage(b, me, 120, { types: ['plain'] }).dealt).toBe(50);
  });
});

describe('costs match the design notes', () => {
  const cases: [string, Cards[], Cards, number][] = [
    ['Bolt', [{ missile: 1, damage: 1 }], {}, 20],
    ['Heavy bolt', [{ missile: 1, damage: 3 }], {}, 55],
    ['Volley', [{ missile: 1, damage: 1, spray: 1 }], {}, 40],
    ['Bouncing volley', [{ missile: 1, damage: 1, spray: 1, ricochet: 1 }], {}, 60],
    ['Duelist', [{ self: 2, weapon: 2, armor: 1 }], {}, 48],
    ['Spellblade', [{ self: 1, weapon: 1 }, { area: 1, damage: 1 }], {}, 47],
    ['Barrage', [{ missile: 1 }, { area: 1, damage: 2, time: 1 }], {}, 73],
    ['Healing shrine', [{ altar: 1 }, { self: 1, stamina: 1, protection: 1 }], {}, 52],
    ['Quiet haggler', [{ self: 2, voice: 2, mind: 1 }], { hush: 1 }, 53],
    ['Patient haggler', [{ self: 2, voice: 2, mind: 1 }], { hush: 1, thrift: 1 }, 42],
  ];
  for (const [name, secs, whole, cost] of cases)
    it(`${name} costs ${cost}`, () => {
      const s = sp('', [], secs, whole);
      // the two hagglers do two jobs at once, which the one-effect rule (D28) no longer allows; their price still holds
      if (!name.includes('haggler')) expect(problems(s)).toEqual([]);
      expect(costOf(s).total).toBe(cost);
    });
});

describe('what does not work', () => {
  const bad: [string, Cards[], Cards?][] = [
    ['Self + Damage alone', [{ self: 1, damage: 1 }]],
    ['Spray on Area', [{ area: 1, damage: 1, spray: 1 }]],
    ['Homing on Touch', [{ touch: 1, damage: 1, homing: 1 }]],
    ['Ricochet on Area', [{ area: 1, damage: 1, ricochet: 1 }]],
    ['Skill on Wall', [{ wall: 1, armor: 1 }]],
    ['Skill on Turret', [{ turret: 1, armor: 1 }]],
    ['Sustain + Time', [{ self: 1, armor: 1, time: 1 }], { sustain: 1 }],
    ['Sustain on Missile', [{ missile: 1, damage: 1 }], { sustain: 1 }],
    ['two Skills on one Self', [{ self: 1, armor: 1, weapon: 1 }]],
    ['a Carrier alone', [{ missile: 1 }]],
    ['Area opening a chain', [{ area: 1, damage: 1 }, { missile: 1, damage: 1 }]],
    ['Altar without Self', [{ altar: 1 }, { missile: 1, damage: 1 }]],
    ['two bindings', [{ self: 1, armor: 1 }], { sustain: 1, vessel: 1 }],
  ];
  for (const [name, secs, whole] of bad) it(name, () => expect(problems(sp('', [], secs, whole)).length).toBeGreaterThan(0));
});

describe('elements', () => {
  it('are 41, and every mix of one to three gives exactly one', () => {
    expect(ELEMENTS).toHaveLength(41);
    const seen = new Set<string>();
    const go = (i: number, had: Base[]): void => {
      if (had.length && had.length <= 3) seen.add(combine([...had].reverse())!);
      for (let j = i; j < BASES.length && had.length < 3; j++) go(j + 1, [...had, BASES[j]!]);
    };
    go(0, []);
    expect(seen.has(null as never)).toBe(false);
    expect(seen.size).toBe(41);
  });
  it('each have their own summon, split, look and complete text', () => {
    expect(new Set(ELEMENTS.map((e) => e.summon.name)).size).toBe(41);
    expect(new Set(ELEMENTS.map((e) => e.split.name)).size).toBe(41);
    expect(new Set(ELEMENTS.map((e) => `${e.look.a}${e.look.shape}`)).size).toBe(41);
    for (const e of ELEMENTS) expect(elementText(e.id)).not.toMatch(/NaN|\{|undefined/);
  });
});

describe('presets', () => {
  it('are all legal, named and described', () => {
    for (const s of [...PRESETS.flatMap((p) => p.spells), ...TOWN_PRESETS]) {
      const town = TOWN_PRESETS.includes(s);
      expect(problems(s, town ? 'town' : 'fight'), s.name).toEqual([]);
      expect((town ? describeTown(s) : tell(s)).join(' ')).not.toMatch(/NaN|undefined/);
      expect(autoName(s).length).toBeGreaterThan(3);
    }
  });
  it('cards have text', () => {
    for (const c of CARDS) expect(c.text.length).toBeGreaterThan(5);
  });
});
