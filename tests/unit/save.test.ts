import { describe, expect, it } from 'vitest';
import { freshSave, loadSave, readSave, writeSave } from '../../src/core/save';
import { problems } from '../../src/core/spell';

function store(init: Record<string, string> = {}): Storage {
  const m = { ...init };
  return { getItem: (k: string) => m[k] ?? null, setItem: (k: string, v: string) => void (m[k] = v), removeItem: (k: string) => void delete m[k], clear: () => {}, key: () => null, get length() { return Object.keys(m).length; }, all: m } as unknown as Storage;
}
describe('save', () => {
  it('comes back exactly as it was written', () => {
    const s = freshSave(9), st = store();
    s.gold = 123;
    s.wins.mossback = { n: 2, rounds: 4 };
    s.library.push(structuredClone(s.spells[0]));
    expect(writeSave(st, s)).toBe(true);
    const back = loadSave(st);
    expect(back.note).toBe('');
    expect(back.save).toEqual({ ...s, tries: back.save.tries });
  });
  it('keeps a copy of a save it cannot read', () => {
    const st = store({ 'spellinfinity.save': '{"v":1,"spells":' });
    const { save, note } = loadSave(st);
    expect(note).toMatch(/could not be read/);
    expect(save.gold).toBe(freshSave().gold);
    const kept = Object.entries((st as unknown as { all: Record<string, string> }).all).filter(([k]) => k.includes('unreadable'));
    expect(kept.map(([, v]) => v)).toEqual(['{"v":1,"spells":']);
  });
  it('survives nonsense inside a readable save', () => {
    const s = readSave(JSON.stringify({ v: 1, spells: [{ els: ['fire', 'cheese', 'fire'], sections: [{ cards: { missile: 99, damage: -4, nope: 3 } }], whole: { hush: 'x' } }, null, 7], gear: { main: 'shield', off: 12 }, gold: 'lots', packed: ['draught', 'cake', 'draught', 'gem', 'gem'], bag: { cake: 3, gem: 2.7 }, place: { fx: [{ slot: 9 }, 'x'] }, settings: { speed: 77, sound: 9 }, wins: { mossback: 4 } }));
    expect(s.gear.main).toBe('sword');
    expect(s.gold).toBe(0);
    expect(s.packed).toEqual(['draught', 'draught', 'gem']);
    expect(s.bag).toEqual({ gem: 2 });
    expect(s.settings).toMatchObject({ speed: 1, sound: 1 });
    expect(s.place.fx).toEqual([]);
    for (const x of s.spells) expect(Array.isArray(problems(x))).toBe(true);
  });
  it('refuses text that is not a save', () => {
    for (const t of ['7', '{}', '[]', 'null', '{"v":"1"}']) expect(() => readSave(t)).toThrow();
  });
});
