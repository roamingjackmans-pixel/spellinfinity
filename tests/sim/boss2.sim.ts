import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { bossRow } from '../../src/sim/report';

it('boss 2', () => {
  writeFileSync('docs/balance/.boss2.json', JSON.stringify(bossRow(2, Number(process.env.SETS ?? 200)), null, 1));
});
