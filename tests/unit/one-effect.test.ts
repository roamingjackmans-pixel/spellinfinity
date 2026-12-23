// The owner's rule: a spell does something in a fight, or in town, or the same thing in both. Never two different things.
import { describe, expect, it } from 'vitest';
import { act, newBattle } from '../../src/core/battle';
import { readSave, freshSave } from '../../src/core/save';
import { describe as tell, describeTown, helps, jobsOf, problems, worksIn, type Cards, type Spell } from '../../src/core/spell';
import { auraOf, contest, newTown, patients, sleep, townCast, treat } from '../../src/core/town';
import { boss, hero } from '../../src/core/units';
import { CARD, CARDS, CARRIERS, TOWN_SKILLS, type CardId } from '../../src/data/cards';
import { ELEMENTS, type Base } from '../../src/data/elements';
import { DEFAULT_GEAR } from '../../src/data/gear';
import { PRESETS, sp, TOWN_BOOK } from '../../src/data/presets';
import { LOVES, PLACE, PLACES } from '../../src/data/town';
import { int, pick } from '../../src/core/rng';
import { randomSpell } from '../../src/sim/builds';

const one = (cards: Cards, els: Base[] = [], whole: Cards = {}): Spell => sp('', els, [cards], whole);
const who = (level: number, o = {}) => ({ name: 'Rival', level, read: 0, guard: 0, charm: 0, pay: 10, note: '', ...o });

describe('one effect per card', () => {
  it('fight cards are refused in town and everyday cards are refused in a fight', () => {
    for (const c of CARDS) {
      const s: Spell = c.whole ? one({ self: 1, armor: 1 }, [], { [c.id]: 1 }) : one({ self: 1, [c.id]: 1 });
      if (c.where === 'fight') expect(problems(s, 'town')[0], c.id).toMatch(/not in town/);
      if (c.where === 'town') expect(problems(s, 'fight')[0], c.id).toMatch(/not in a fight/);
    }
    expect(problems(one({ self: 1, craft: 2, damage: 1 }), 'town')[0]).toMatch(/Damage only works in a fight/);
  });
  it('any mix of cards that works in both places uses only cards that work in both', () => {
    const r = { rng: 9 };
    let both = 0;
    for (let i = 0; i < 60000; i++) {
      const cards: Cards = { [pick(r, CARRIERS)]: 1 + int(r, 2) };
      for (let k = 0; k < 1 + int(r, 3); k++) {
        const c = pick(r, CARDS);
        if (!c.whole) cards[c.id] = 1 + int(r, 2);
      }
      const s = one(cards, [], int(r, 6) ? {} : { hush: 1 });
      const w = worksIn(s);
      if (w.includes('town')) expect(jobsOf(s).length).toBe(1);
      if (w.length < 2) continue;
      both++;
      for (const id of Object.keys(cards) as CardId[]) expect(CARD[id].where).toBe('both');
    }
    expect(both).toBeGreaterThan(50);
  });
  it('the random fight spells and ready-made sets never hold an everyday card', () => {
    const r = { rng: 3 };
    for (let i = 0; i < 500; i++) expect(worksIn(randomSpell(r))).toContain('fight');
    for (const p of PRESETS) for (const s of p.spells) expect(worksIn(s), s.name).toContain('fight');
  });
});

describe('an everyday spell only does its job', () => {
  it('no skill and no element helps anywhere but at its own place', () => {
    for (const skill of TOWN_SKILLS)
      for (const e of ELEMENTS) {
        const s = one({ self: 1, [skill]: 2 }, [...e.of]);
        const fits = PLACE[LOVES[e.id][0]].skill === skill;
        expect(!problems(s, 'town').length, `${skill} ${e.id}`).toBe(fits);
        if (!fits) continue;
        const t = newTown(4);
        expect(townCast(t, [s], 0)).toBe('');
        for (const p of PLACES) expect(contest(t, p.id, who(3)).mine, `${skill} ${e.id} at ${p.id}`).toBe(p.skill === skill ? 2 + LOVES[e.id][1] : 0);
        expect(auraOf(t)).toMatchObject({ read: false, brk: 0 });
      }
  });
  it('every skill has elements that help it', () => {
    for (const k of TOWN_SKILLS) expect(ELEMENTS.filter((e) => helps(e.id, k)).length).toBeGreaterThan(3);
  });
  it('two jobs in one spell are refused', () => {
    for (const c of [{ self: 2, voice: 1, craft: 1 }, { self: 1, craft: 1, read: 1 }, { touch: 1, protection: 1, break: 1 }, { touch: 1, read: 1, break: 1 }] as Cards[]) expect(problems(one(c), 'town').join(), JSON.stringify(c)).toMatch(/one thing/);
  });
  it('Break ends spells and leaves plain skill alone', () => {
    const t = newTown(4);
    townCast(t, [one({ touch: 1, break: 1 })], 0);
    expect(contest(t, 'docks', who(4)).theirs).toBe(4);
    expect(contest(t, 'tower', who(2, { charm: 2 })).theirs).toBe(2);
    expect(contest(t, 'market', who(2, { read: 2, guard: 2 })).theirs).toBe(2);
    expect(contest(t, 'market', who(2, { read: 2, guard: 2, charm: 1 })).theirs).toBe(4);
  });
  it('says one job in one line', () => {
    for (const s of TOWN_BOOK) expect(describeTown(s)[0], s.name).toMatch(/^(\+\d+ \w+ for |Heals |Shows |Ends )/);
    expect(describeTown(one({ self: 1, craft: 3 }, ['fire', 'water', 'earth']))[0]).toBe('+5 Craft for lockpicking at the Locked Tower. 3 from the cards, 2 from Quicksilver.');
  });
});

describe('healing is the same in a fight and in town', () => {
  it.each<[string, Cards, Base[]]>([
    ['touch', { touch: 1, protection: 1 }, []], ['touch x2', { touch: 1, protection: 2 }, []], ['missile', { missile: 1, protection: 3 }, []], ['area', { area: 1, protection: 2 }, []], ['water touch', { touch: 1, protection: 1 }, ['water']], ['water area', { area: 1, protection: 3 }, ['water']],
  ])('%s', (_n, cards, els) => {
    const s = one(cards, els), job = jobsOf(s)[0]!;
    expect(worksIn(s)).toEqual(['fight', 'town']);
    const b = newBattle({ bossId: 'dummy', gear: { ...DEFAULT_GEAR, off: 'shield' }, spells: [s, s, s], seed: 2, dummy: { armor: 0, res: 0, con: 3, attacks: false } });
    b.mana = 999;
    hero(b).max = 1e4;
    hero(b).hp = 1000;
    expect(act(b, { a: 'cast', slot: 0 })).toBe('');
    expect(boss(b).hp).toBe(boss(b).max);
    expect(job.k).toBe('heal');
    if (job.k === 'heal') expect(Math.abs(hero(b).hp - 1000 - job.each)).toBeLessThanOrEqual(1);
    expect(tell(s)[0]).toMatch(/Heals/);
  });
  it('closes wounds, reaches as many people as the Carrier does, pays once, and starts over tomorrow', () => {
    const t = newTown(8), kind = one({ touch: 2, protection: 2 }), all = one({ area: 1, protection: 1 });
    const [a, b, c] = patients(t) as [ReturnType<typeof patients>[0], ReturnType<typeof patients>[0], ReturnType<typeof patients>[0]];
    const r = treat(t, [kind, all], 0, 0);
    expect(r).toMatchObject({ why: '', cured: [a.name, ...(b.full <= 100 ? [b.name] : [])] });
    expect(patients(t)[0]!.hurt).toBe(0);
    expect(patients(t)[2]!.hurt).toBe(c.full);
    expect(treat(t, [kind, all], 0, 0).why).toMatch(/Nothing left/);
    t.mana = 100;
    treat(t, [kind, all], 1, 2);
    expect(patients(t)[2]!.hurt).toBe(c.full - 33);
    t.mana = 3;
    expect(treat(t, [kind, all], 1, 2).why).toMatch(/Needs/);
    sleep(t);
    expect(patients(t).every((p) => p.hurt === p.full)).toBe(true);
    expect(townCast(t, [kind], 0)).toMatch(/Infirmary/);
  });
});

describe('older saves', () => {
  const v2 = (): any => ({ ...JSON.parse(JSON.stringify(freshSave(5))), v: 2 });
  it('fight spells take the fight half, town spells keep their one strongest skill', () => {
    const o = v2();
    o.spells[0] = sp('Rally', [], [{ self: 2, voice: 2, craft: 1 } as Cards], { sustain: 1 });
    o.town = [sp('Quiet Haggler', ['fire', 'earth', 'light'], [{ self: 2, voice: 2, mind: 1 }], { hush: 1 }), sp('Odd', ['fire'], [{ self: 1, craft: 2, time: 1 }], { thrift: 1 }), sp('Dull', [], [{ touch: 1, body: 2, damage: 1 }])];
    o.place = { ...o.place, healed: undefined, fx: [{ slot: 0, left: 999, sp: o.town[0] }, { slot: 1, left: 1, sp: sp('Bolt', [], [{ missile: 1, damage: 1 }]) }] };
    const s = readSave(JSON.stringify(o));
    expect(s.v).toBe(3);
    expect(s.spells[0]!.sections[0]!.cards).toEqual({ self: 2, command: 2, reinforce: 1 });
    expect(s.spells.map((x) => problems(x))).toEqual([[], [], []]);
    expect(s.town.map((x) => [x.name, x.sections[0]!.cards, x.els.length])).toEqual([['Quiet Haggler', { self: 1, voice: 2 }, 3], ['Odd', { self: 1, craft: 2, time: 1 }, 0], ['Dull', { self: 1, body: 2 }, 0]]);
    expect(s.town.map((x) => problems(x, 'town'))).toEqual([[], [], []]);
    expect(s.place.fx.map((f) => [f.slot, f.left])).toEqual([[0, 999]]);
    expect(s.place.healed).toEqual([0, 0, 0]);
    expect(readSave(JSON.stringify(s))).toEqual(s);
  });
  it('saved copies that could be either keep both halves', () => {
    const o = v2();
    o.library = [sp('Either', [], [{ self: 1, voice: 2 }]), sp('Fight', [], [{ self: 1, stride: 2, damage: 1 }]), sp('Bolt', ['fire'], [{ missile: 1, damage: 1 }])];
    const lib = readSave(JSON.stringify(o)).library;
    expect(lib.map((x) => x.sections[0]!.cards)).toEqual([{ self: 1, voice: 2 }, { self: 1, dodge: 2, damage: 1 }, { missile: 1, damage: 1 }, { self: 1, command: 2 }]);
    expect(lib.every((x) => worksIn(x).length > 0)).toBe(true);
  });
});
