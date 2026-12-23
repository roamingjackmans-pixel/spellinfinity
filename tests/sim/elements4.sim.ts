import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { ELEMENTS } from '../../src/data/elements';
import { CHASSIS, elementScore } from '../../src/sim/report';

it('elements 4', () => {
  const ids = ['plain', ...ELEMENTS.map((e) => e.id)].filter((_v, i) => i % 12 === 4);
  const out = ids.map((id) => [id, Object.fromEntries(Object.keys(CHASSIS).map((c) => [c, elementScore(id, c, Number(process.env.SEEDS ?? 3))]))]);
  writeFileSync('docs/balance/.elements4.json', JSON.stringify(out));
});
