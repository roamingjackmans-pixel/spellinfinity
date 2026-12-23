import { describe, expect, it } from 'vitest';
import { act, newBattle, whyNot } from '../../src/core/battle';
import { rand } from '../../src/core/rng';
import { describe as tell, problems, type Cards } from '../../src/core/spell';
import type { Action, Battle } from '../../src/core/types';
import { boss, foes, hero } from '../../src/core/units';
import { BOSSES } from '../../src/data/bosses';
import { ELEMENTS } from '../../src/data/elements';
import { DEFAULT_GEAR } from '../../src/data/gear';
import { sp } from '../../src/data/presets';
import { randomGear, randomSpell } from '../../src/sim/builds';

const FORMS: Record<string, Cards[]> = {
  touch: [{ touch: 2, damage: 2 }], missile: [{ missile: 1, damage: 2 }], spray: [{ missile: 1, damage: 1, spray: 1 }], ricochet: [{ missile: 1, damage: 1, ricochet: 1 }], area: [{ area: 2, damage: 2 }],
  dot: [{ missile: 1, damage: 1, time: 1 }], drain: [{ missile: 1, damage: 1, protection: 1 }], wall: [{ wall: 1, damage: 1, protection: 1 }], trap: [{ trap: 1, damage: 1 }], summon: [{ summon: 1, damage: 1 }], turret: [{ turret: 1, damage: 1 }],
  altar: [{ altar: 1 }, { self: 1, stamina: 1, protection: 1 }], heal: [{ self: 1, protection: 1 }], ward: [{ self: 1, protection: 1, time: 1 }], weapon: [{ self: 1, weapon: 1, damage: 1 }], armor: [{ self: 1, armor: 1, protection: 1 }],
  hinder: [{ missile: 1, armor: 1, damage: 1 }], chain: [{ missile: 1 }, { area: 1, damage: 1 }], blade: [{ self: 1, weapon: 1 }, { area: 1, damage: 1 }], guard: [{ self: 1, armor: 1 }, { missile: 1, damage: 1 }],
};
const sane = (b: Battle): void => {
  const s = JSON.stringify({ ...b, log: [] });
  expect(s).not.toMatch(/null(?=,"hp|,"max)|NaN|Infinity/);
  for (const u of b.units) {
    expect(Number.isFinite(u.hp) && Number.isFinite(u.shield) && u.shield >= 0, u.name).toBe(true);
    expect(u.hp).toBeLessThanOrEqual(u.max);
    for (const f of u.fx) expect(Number.isFinite(f.n) && Number.isFinite(f.r), f.k).toBe(true);
  }
  expect(Number.isFinite(b.mana) && b.mana >= 0).toBe(true);
};

describe('every element works in every form', () => {
  for (const e of ELEMENTS)
    it(e.name, () => {
      for (const [form, secs] of Object.entries(FORMS)) {
        const spell = sp('', [...e.of], secs);
        expect(problems(spell), form).toEqual([]);
        const b = newBattle({ bossId: 'skitter', gear: { main: 'sword', off: 'orb', outfit: 'robe' }, spells: [spell, spell, spell], seed: 5 });
        for (let r = 0; r < 4 && !b.over; r++) {
          for (let k = 0; k < 3 && !b.over; k++) if (!whyNot(b, k)) expect(act(b, { a: 'cast', slot: k })).toBe('');
          if (!b.over) act(b, { a: 'strike' });
          if (!b.over) act(b, { a: 'end' });
          sane(b);
        }
        const helps = ['heal', 'ward', 'armor', 'wall', 'altar', 'hinder'].includes(form);
        if (!helps) expect(boss(b).hp, `${e.name} ${form}`).toBeLessThan(boss(b).max);
      }
    });
});

describe('fuzz', () => {
  it('300 fights with random spells, gear and choices never break and always replay the same', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const r = { rng: seed * 101 };
      const spells = [randomSpell(r), randomSpell(r), randomSpell(r)];
      const setup = { bossId: BOSSES[seed % 5]!.id, gear: randomGear(r), spells, items: ['draught', 'acid', 'gem'], seed };
      const b = newBattle(setup);
      const done: Action[] = [];
      for (let i = 0; i < 90 && !b.over; i++) {
        const k = rand(r);
        const a: Action = k < 0.55 ? { a: 'cast', slot: Math.floor(rand(r) * 3), to: foes(b)[Math.floor(rand(r) * foes(b).length)]!.id } : k < 0.65 ? { a: 'strike' } : k < 0.7 ? { a: 'release', slot: Math.floor(rand(r) * 3) } : k < 0.73 ? { a: 'item', i: 0 } : k < 0.76 ? { a: 'drop', slot: Math.floor(rand(r) * 3) } : { a: 'end' };
        done.push(a);
        act(b, a);
        sane(b);
      }
      for (const s of spells) expect(tell(s).join(' '), JSON.stringify(s)).not.toMatch(/NaN|undefined/);
      if (seed % 10 === 0) {
        const again = newBattle({ ...setup, quiet: true });
        for (const a of done) act(again, a);
        expect(again.rng).toBe(b.rng);
        expect(hero(again).hp).toBe(hero(b).hp);
        expect(boss(again).hp).toBe(boss(b).hp);
      }
      expect(JSON.parse(JSON.stringify(b))).toEqual(b);
    }
  });
});

describe('turns', () => {
  const start = (secs: Cards[], whole: Cards = {}, cond?: 'half'): Battle => newBattle({ bossId: 'mossback', gear: DEFAULT_GEAR, spells: [sp('', [], secs, whole, cond), sp('', [], [{ missile: 1, damage: 1 }]), sp('', [], [{ self: 1, protection: 1 }])], seed: 3 });
  it('mana buys as many casts as it can and refills every turn', () => {
    const b = start([{ missile: 1, damage: 1 }]);
    const full = b.mana;
    let k = 0;
    while (!act(b, { a: 'cast', slot: 0 })) k++;
    expect(k).toBe(Math.floor(full / 20));
    act(b, { a: 'end' });
    expect(b.mana).toBe(full);
  });
  it('strikes once a turn', () => {
    const b = start([{ missile: 1, damage: 1 }]);
    expect(act(b, { a: 'strike' })).toBe('');
    expect(act(b, { a: 'strike' })).not.toBe('');
  });
  it('Sustain locks mana until dropped', () => {
    const b = start([{ self: 1, armor: 1 }], { sustain: 1 });
    const full = b.mana;
    act(b, { a: 'cast', slot: 0 });
    for (let i = 0; i < 4; i++) act(b, { a: 'end' });
    expect(b.mana).toBe(full - 15);
    expect(hero(b).fx.some((f) => f.k === 'fort')).toBe(true);
    act(b, { a: 'drop', slot: 0 });
    expect(hero(b).fx.some((f) => f.k === 'fort')).toBe(false);
  });
  it('Vessel stores up to three charges and releases them for free', () => {
    const b = start([{ missile: 1, damage: 1 }], { vessel: 1 });
    act(b, { a: 'cast', slot: 0 });
    act(b, { a: 'cast', slot: 0 });
    const m = b.mana, hp = boss(b).hp;
    expect(b.charges[0]).toBe(2);
    act(b, { a: 'release', slot: 0 });
    expect(b.mana).toBe(m);
    expect(boss(b).hp).toBeLessThan(hp);
  });
  it('Trigger waits for its condition', () => {
    const b = start([{ self: 1, protection: 3 }], { trigger: 1 }, 'half');
    act(b, { a: 'cast', slot: 0 });
    expect(b.armed).toHaveLength(1);
    hero(b).hp = Math.floor(hero(b).max * 0.52);
    for (let i = 0; i < 6 && b.armed.length; i++) act(b, { a: 'end' });
    expect(b.armed).toHaveLength(0);
  });
  it('Thrift lands a turn later', () => {
    const b = start([{ missile: 1, damage: 2 }], { thrift: 1 });
    const hp = boss(b).hp;
    act(b, { a: 'cast', slot: 0 });
    expect(boss(b).hp).toBe(hp);
    act(b, { a: 'end' });
    expect(boss(b).hp).toBeLessThan(hp);
  });
});
