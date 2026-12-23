import { describe, expect, it } from 'vitest';
import { contest, crossed, newTown, priceAt, riddle, rivals, sleep, stock, strangers, townCast, townDrop, townPrice, townSpend, townWhyNot, TOWN_MANA } from '../../src/core/town';
import { costOf, emptySpell, problems, type Spell } from '../../src/core/spell';
import { PLACES } from '../../src/data/town';
import { sp, TOWN_PRESETS } from '../../src/data/presets';

const set = (...s: Spell[]): Spell[] => [...s, ...Array.from({ length: 3 - s.length }, emptySpell)];
const who = (level: number, read = 0, guard = 0) => ({ name: 'Rival', level, read, guard, pay: 10, note: '' });

describe('town', () => {
  it('ready-made town spells are valid and affordable', () => {
    for (const s of TOWN_PRESETS) {
      expect(problems(s)).toEqual([]);
      expect(costOf(s).total).toBeLessThanOrEqual(TOWN_MANA);
    }
  });
  it('only the gap counts, and the element suits one place', () => {
    const t = newTown(5);
    const spells = set(sp('', [], [{ self: 1, voice: 3 }]), sp('', ['light', 'fire'], [{ self: 1, voice: 1 }]));
    expect(contest(t, 'market', who(2)).gap).toBe(-2);
    expect(townCast(t, spells, 0)).toBe('');
    expect(contest(t, 'market', who(2)).gap).toBe(1);
    expect(contest(t, 'docks', who(2)).mine).toBe(0);
  });
  it('Read above your Hush makes them brace; Hush hides it', () => {
    const loud = newTown(5), quiet = newTown(5);
    townCast(loud, set(sp('', [], [{ self: 1, voice: 2 }])), 0);
    townCast(quiet, set(sp('', [], [{ self: 1, voice: 2 }], { hush: 1 })), 0);
    expect(contest(loud, 'market', who(1, 1, 2)).theirs).toBe(3);
    expect(contest(quiet, 'market', who(1, 1, 2)).theirs).toBe(1);
  });
  it('rewriting a slot does not change the spell already running, and Thrift saves nothing', () => {
    const t = newTown(5);
    const spells = set(sp('', [], [{ self: 1, voice: 1 }], { sustain: 1 }));
    townCast(t, spells, 0);
    spells[0]!.sections[0]!.cards.voice = 5;
    expect(contest(t, 'market', who(2)).mine).toBe(1);
    const cheap = sp('', [], [{ self: 1, voice: 3 }], { thrift: 2 });
    expect(townPrice(cheap).total).toBe(costOf(sp('', [], [{ self: 1, voice: 3 }])).total);
  });
  it('spells pay mana, last one job, longer with Time, and stay with Sustain', () => {
    const t = newTown(5);
    const spells = set(sp('', [], [{ self: 1, voice: 1 }]), sp('', [], [{ self: 1, craft: 1, time: 1 }]), sp('', [], [{ self: 1, body: 1 }], { sustain: 1 }));
    for (const i of [0, 1, 2]) expect(townCast(t, spells, i)).toBe('');
    expect(t.mana).toBe(TOWN_MANA - spells.reduce((a, s) => a + costOf(s).total, 0));
    expect(townWhyNot(t, spells, 0)).toMatch(/active/);
    townSpend(t, 'market');
    expect(t.fx.map((f) => f.slot)).toEqual([1, 2]);
    townSpend(t, 'docks'), townSpend(t, 'road');
    expect(t.fx.map((f) => f.slot)).toEqual([2]);
    sleep(t);
    expect(t.done).toEqual({});
    expect(t.mana).toBe(TOWN_MANA - costOf(spells[2]!).total);
    townDrop(t, 2);
    expect(t.fx).toEqual([]);
  });
  it('every day at every place is well formed and repeats exactly', () => {
    for (let day = 1; day < 120; day++) {
      const t = { ...newTown(77), day };
      for (const p of PLACES) {
        const r = rivals(t, p.id);
        expect(r).toEqual(rivals(t, p.id));
        for (const x of r) expect(x.level).toBeGreaterThanOrEqual(0);
      }
      const q = riddle(t), s = strangers(t);
      expect(new Set(q.answers).size).toBe(4);
      expect(new Set(s.names).size).toBe(4);
      expect(stock(t).length).toBeGreaterThan(3);
      for (let k = 0; k < 6; k++) {
        const c = crossed(t, 'library', k, q.right, 4);
        expect(c).not.toContain(q.right);
        expect(c.length).toBe(Math.min(k, 3));
      }
    }
  });
  it('prices never go free or wild', () => {
    expect(priceAt(40, 0)).toBe(40);
    expect(priceAt(40, 3)).toBe(28);
    expect(priceAt(40, 99)).toBe(16);
    expect(priceAt(40, -99)).toBe(60);
  });
});
