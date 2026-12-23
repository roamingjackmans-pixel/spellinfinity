import { describe, expect, it } from 'vitest';
import { newBattle } from '../../src/core/battle';
import { preview, trial } from '../../src/core/trial';
import { DEFAULT_GEAR } from '../../src/data/gear';
import { BOSSES } from '../../src/data/bosses';
import { PRESETS, sp } from '../../src/data/presets';

describe('estimates', () => {
  it('give a number for every ready-made spell against every boss', () => {
    for (const p of PRESETS) for (const s of p.spells) for (const b of BOSSES) {
      const t = trial(s, p.gear, b.id, 2)!;
      expect(Number.isFinite(t.now) && Number.isFinite(t.later)).toBe(true);
      expect(t.later).toBeGreaterThanOrEqual(t.now);
    }
  });
  it('a plain bolt matches the sum by hand, and unreachable spells say so', () => {
    const bolt = sp('', [], [{ missile: 1, damage: 2, homing: 1 }]);
    const t = trial(bolt, { ...DEFAULT_GEAR }, 'hollowplate', 40)!;
    // 100 minus 38 armor, less 5% and 10% resistance, with a few criticals on top
    expect(t.now).toBeGreaterThanOrEqual(52);
    expect(t.now).toBeLessThan(62);
    expect(trial(sp('', [], [{ touch: 1, damage: 2 }]), DEFAULT_GEAR, 'vesper')!.why).toMatch(/reach/);
    expect(trial(sp('', [], [{ damage: 1 }]), DEFAULT_GEAR, 'vesper')).toBeNull();
  });
  it('a preview never changes the fight', () => {
    const b = newBattle({ bossId: 'skitter', gear: DEFAULT_GEAR, spells: PRESETS[0]!.spells, seed: 3 });
    const before = JSON.stringify(b);
    const p = preview(b, 0)!;
    expect(p.boss).toBeGreaterThan(0);
    expect(JSON.stringify(b)).toBe(before);
  });
});
