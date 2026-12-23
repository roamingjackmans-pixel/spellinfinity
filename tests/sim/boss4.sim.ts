import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { bossRow } from '../../src/sim/report';

it('boss 4', () => {
  writeFileSync('docs/balance/.boss4.json', JSON.stringify(bossRow(4, Number(process.env.SETS ?? 200)), null, 1));
});
