// What the cards and elements promise, measured. Each case was once a promise the engine broke.
import { describe, expect, it } from 'vitest';
import { act, forecast, newBattle, whyNot } from '../../src/core/battle';
import { problems, type Cards, type Spell } from '../../src/core/spell';
import type { Battle, FxKey, Unit } from '../../src/core/types';
import { boss, field, hero, sum } from '../../src/core/units';
import { HELPERS } from '../../src/data/bosses';
import { ELEMENT, type Base } from '../../src/data/elements';
import { DEFAULT_GEAR } from '../../src/data/gear';
import { sp } from '../../src/data/presets';
import { foeUnit } from '../../src/core/battle';

const one = (cards: Cards, els: Base[] = [], whole: Cards = {}): Spell => sp('', els, [cards], whole);
/** A dummy with no armor and nothing random about you. */
function lab(...spells: Spell[]): Battle {
  const pad = one({ missile: 1, damage: 1 });
  const b = newBattle({ bossId: 'dummy', gear: DEFAULT_GEAR, spells: [spells[0] ?? pad, spells[1] ?? pad, spells[2] ?? pad], seed: 11, dummy: { armor: 0, res: 0, con: 3, attacks: true } });
  for (const u of b.units) (u.crit = 0), (u.eva = 0);
  hero(b).hp = hero(b).max = 1e6;
  boss(b).hp = boss(b).max = 1e6;
  b.mana = 1e5;
  return b;
}
const cast = (b: Battle, slot = 0): string => act(b, { a: 'cast', slot });
const end = (b: Battle): void => void (act(b, { a: 'end' }), (b.mana = 1e5));
const gained = (cards: Cards, els: Base[], k: FxKey): number => {
  const b = lab(one(cards, els));
  expect(cast(b)).toBe('');
  return sum(hero(b), k);
};
function helper(b: Battle, hp: number): Unit {
  const u = foeUnit(b, HELPERS.toadling!, 'helper');
  Object.assign(u, { hp, max: hp, resT: {} });
  b.units.push(u);
  return u;
}

describe('buffs add up', () => {
  it.each<[string, Cards, Base[], FxKey]>([
    ['air + Dodge', { self: 1, dodge: 3 }, ['air'], 'evade'], ['light + Precision', { self: 1, precision: 3 }, ['light'], 'focus'], ['siren + Command', { self: 1, command: 2 }, ['water', 'air', 'void'], 'lead'],
    ['gold + Wellspring', { self: 1, wellspring: 2 }, ['fire', 'earth', 'light'], 'mana'], ['gravity + Stamina', { self: 1, stamina: 3 }, ['earth', 'void'], 'con'], ['meteor + Armor', { self: 1, armor: 2 }, ['fire', 'earth', 'void'], 'fort'],
    ['oath + Armor and Damage', { self: 1, armor: 2, damage: 2 }, ['fire', 'water', 'void'], 'thorns'],
  ])('%s gives more than the cards alone', (_n, cards, els, k) => expect(gained(cards, els, k)).toBeGreaterThan(gained(cards, [], k)));
  it('two Skill cards in one spell both count', () => {
    expect(gained({ self: 2, weapon: 3, stamina: 1, damage: 1 }, [], 'weapon')).toBeCloseTo(0.9);
    expect(gained({ self: 1, wellspring: 1, protection: 2, ward: 1 }, [], 'ward')).toBe(3);
    const b = lab(one({ missile: 1, armor: 3, reinforce: 1, damage: 1 }));
    cast(b);
    expect(sum(boss(b), 'brittle')).toBe(36 + 7);
  });
  it('casting again refreshes and never stacks', () => {
    const b = lab(one({ self: 1, armor: 2 }, ['fire', 'earth', 'void']));
    cast(b);
    const was = sum(hero(b), 'fort');
    cast(b), cast(b);
    expect(sum(hero(b), 'fort')).toBe(was);
  });
});

describe('Sustain', () => {
  it('locks its mana even when Thrift brews it, and lets go cleanly', () => {
    const b = lab(one({ self: 1, armor: 3 }, ['air'], { sustain: 1, thrift: 1 }));
    cast(b);
    expect(whyNot(b, 0)).toMatch(/brewing/);
    end(b);
    expect(b.locked[0]).toBeGreaterThan(0);
    for (let i = 0; i < 6; i++) end(b);
    expect(sum(hero(b), 'fort')).toBe(42);
    expect(act(b, { a: 'drop', slot: 0 })).toBe('');
    expect(hero(b).fx).toEqual([]);
  });
  it('gives the mana back when what it held is gone', () => {
    const b = lab(one({ summon: 1, damage: 1 }, ['fire', 'void'], { sustain: 1 }));
    cast(b);
    const pet = field(b)[0]!;
    pet.hp = 1;
    pet.ttl = 999;
    b.units[1]!.next = 'tail';
    for (let i = 0; i < 6; i++) end(b);
    if (!field(b).some((u) => u.ttl > 900)) expect(b.locked).toEqual({});
  });
  it('a gem cannot switch it on for free twice', () => {
    const b = lab(one({ self: 1, armor: 1 }, [], { sustain: 1 }));
    b.items = ['gem', 'gem'];
    expect(act(b, { a: 'item', i: 0 })).toBe('');
    expect(b.locked[0]).toBeGreaterThan(0);
    expect(act(b, { a: 'item', i: 0 })).toMatch(/already on/);
    expect(b.items.length).toBe(1);
  });
});

describe('elements keep their word', () => {
  const missile = { missile: 1, damage: 2 };
  const splash = (els: Base[], hp: number): number => {
    const b = lab(one(missile, els));
    const h = helper(b, hp);
    b.focus = h.id;
    act(b, { a: 'cast', slot: 0, to: h.id });
    return 1e6 - boss(b).hp;
  };
  it.each<[string, Base[]]>([['thunder', ['fire', 'air']], ['echo', ['air', 'earth']], ['gravity', ['earth', 'void']]])('%s still reaches the others when its target falls', (_n, els) => {
    expect(splash(els, 5000)).toBeGreaterThan(0);
    expect(splash(els, 40)).toBeGreaterThan(0);
  });
  it('gold pays and a wisp leaves for a foe that falls to the first touch', () => {
    const b = lab(one(missile, ['fire', 'earth', 'light']));
    const g = helper(b, 40), was = b.mana - b.costs[0]!;
    act(b, { a: 'cast', slot: 0, to: g.id });
    expect(b.mana - was).toBe(30);
    expect(splash(['fire', 'air', 'void'], 40)).toBeGreaterThan(80);
  });
  it('elixir heals from damage over time', () => {
    const b = lab(one({ missile: 1, damage: 2, time: 1 }, ['fire', 'water']));
    hero(b).hp = 1000;
    b.units[1]!.next = null;
    cast(b), end(b);
    expect(b.log.concat().some((e) => e.t === 'heal' && e.n > 20)).toBe(true);
  });
  it('meteor brings Time, Break and Read down with it', () => {
    const b = lab(one({ missile: 1, damage: 1, time: 1, read: 1 }, ['fire', 'earth', 'void']));
    boss(b).next = null;
    cast(b), end(b);
    expect(b.scanned).toBe(true);
    expect(boss(b).fx.some((f) => f.k === 'burn')).toBe(true);
  });
  it('a petrified foe loses exactly one turn, shattered or not', () => {
    for (const hit of [true, false]) {
      const b = lab(one(missile));
      boss(b).fx.push({ k: 'stone', n: 1, r: 2 });
      if (hit) cast(b);
      let skips = 0;
      for (let i = 0; i < 4; i++) b.log = [], end(b), (skips += b.log.filter((e) => e.t === 'skip').length);
      expect(skips, String(hit)).toBe(1);
    }
  });
  it('dream damage meets resistance once', () => {
    const b = lab(one(missile));
    boss(b).res = 0.5;
    boss(b).fx.push({ k: 'asleep', n: 0, r: 1 });
    cast(b), end(b);
    expect(1e6 - boss(b).hp).toBe(Math.round(50 * (1 + Number(ELEMENT.dream.ops[0]!.pct))));
  });
  it('a trap carries what a shot would', () => {
    const b = lab(one({ trap: 1, damage: 1 }, ['fire', 'air']));
    cast(b), end(b);
    expect(1e6 - boss(b).hp).toBeGreaterThan(75);
  });
});

describe('fights', () => {
  it('a wall never makes an attack on everyone worse', () => {
    const lost = (wall: boolean): number => {
      const b = lab(one({ wall: 1, protection: 1 }));
      if (wall) cast(b);
      boss(b).next = 'firebreath';
      end(b);
      return 1e6 - hero(b).hp;
    };
    expect(lost(true)).toBe(lost(false));
  });
  it('bosses that climb or fly come back down', () => {
    for (const id of ['skitter', 'kilnheart']) {
      const b = newBattle({ bossId: id, gear: DEFAULT_GEAR, spells: [one({ missile: 1, damage: 1 }), one({ missile: 1, damage: 1 }), one({ missile: 1, damage: 1 })], seed: 4 });
      hero(b).hp = hero(b).max = 1e6;
      boss(b).hp = Math.round(boss(b).max * 0.52);
      let far = 0;
      for (let i = 0; i < 24; i++) act(b, { a: 'cast', slot: 0 }), act(b, { a: 'end' }), (far += boss(b).far ? 1 : 0);
      expect(far, id).toBeLessThan(16);
    }
  });
  it('extra Altar copies give extra blessings', () => {
    const times = (k: number): number => {
      const b = lab(sp('', [], [{ altar: k }, { self: 1, protection: 1 }]));
      hero(b).hp = 5e5;
      cast(b);
      let t = 0;
      for (let i = 0; i < 9; i++) (b.log = []), end(b), (t += b.log.filter((e) => e.t === 'say' && e.text.includes('blesses')).length);
      return t;
    };
    expect([times(1), times(2), times(3)]).toEqual([2, 4, 6]);
  });
  it('never more than four things stand on your side', () => {
    for (const els of [['fire', 'void'], ['fire', 'water', 'earth'], ['air', 'earth', 'light']] as Base[][]) {
      const b = lab(one({ summon: 1, damage: 1 }, els));
      for (let i = 0; i < 10; i++) cast(b), expect(field(b).length).toBeLessThanOrEqual(4);
      for (let i = 0; i < 5; i++) end(b), expect(field(b).length).toBeLessThanOrEqual(4);
    }
  });
  it('the forecast is what the foe then does, silence and stagger included', () => {
    const b = newBattle({ bossId: 'vesper', gear: DEFAULT_GEAR, spells: [one({ missile: 1, read: 1 }), one({ missile: 1, read: 1 }), one({ missile: 1, read: 1 })], seed: 9 });
    hero(b).hp = hero(b).max = 1e6;
    boss(b).eva = 0;
    for (let i = 0; i < 14; i++) {
      act(b, { a: 'cast', slot: 0 });
      if (i % 3 === 1) boss(b).fx.push({ k: 'silenced', n: 1, r: 1 });
      if (i % 5 === 2) boss(b).fx.push({ k: 'stun', n: 1, r: 1 });
      const said = forecast(b)!.find((x) => x.u === boss(b).id)!;
      b.log = [];
      act(b, { a: 'end' });
      const did = b.log.find((e) => (e.t === 'move' || e.t === 'skip') && e.u === boss(b).id);
      expect(did?.t === 'move' ? did.name : null).toBe(said.move?.name ?? null);
    }
  });
  it('a hit that a guard takes does not count as a hit on you', () => {
    const b = lab(one({ summon: 2, protection: 2 }, ['earth']));
    cast(b);
    boss(b).next = 'sunder';
    end(b);
    expect(sum(hero(b), 'brittle')).toBe(0);
  });
  it('"one attack takes 60 or more" counts the whole attack', () => {
    const b = lab(sp('', [], [{ self: 1, protection: 1 }], { trigger: 1 }));
    b.spells[0]!.cond = 'hurt';
    hero(b).armor = 0;
    cast(b);
    boss(b).next = 'flail';
    end(b);
    expect(b.armed).toEqual([]);
  });
});

describe('cards that would do nothing are refused', () => {
  it.each<[string, Cards, Base[]?, Cards?]>([
    ['Trap with only a Skill', { trap: 1, armor: 1 }], ['Ward on a Turret', { turret: 1, damage: 1, ward: 1 }], ['Ward on a harmful Missile', { missile: 1, damage: 1, ward: 1 }], ['Read on a Wall', { wall: 1, protection: 1, read: 1 }],
    ['healing with Spray', { missile: 1, protection: 1, spray: 1 }], ['a healing Turret with Homing', { turret: 1, protection: 1, homing: 1 }], ['a Missile with only Homing', { missile: 1, homing: 1 }], ['a Turret with only Time', { turret: 1, time: 1 }, ['fire']],
    ['Thrift with a Vessel', { missile: 1, damage: 1 }, [], { vessel: 1, thrift: 1 }],
  ])('%s', (_n, cards, els, whole) => expect(problems(one(cards, els, whole)).length).toBeGreaterThan(0));
  it('and useful ones are not', () => {
    for (const c of [{ trap: 1, armor: 1, damage: 1 }, { missile: 1, homing: 1, damage: 1 }, { turret: 1, protection: 1 }, { missile: 1, protection: 1, ward: 1 }, { missile: 1, break: 1 }, { trap: 1, break: 1 }] as Cards[]) expect(problems(one(c)), JSON.stringify(c)).toEqual([]);
  });
});
