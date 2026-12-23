import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { bossRow } from '../../src/sim/report';

it('boss 3', () => {
  writeFileSync('docs/balance/.boss3.json', JSON.stringify(bossRow(3, Number(process.env.SETS ?? 200)), null, 1));
});
