import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { bossRow } from '../../src/sim/report';

it('boss 1', () => {
  writeFileSync('docs/balance/.boss1.json', JSON.stringify(bossRow(1, Number(process.env.SETS ?? 200)), null, 1));
});
