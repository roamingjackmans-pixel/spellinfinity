import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { bossRow } from '../../src/sim/report';

it('boss 0', () => {
  writeFileSync('docs/balance/.boss0.json', JSON.stringify(bossRow(0, Number(process.env.SETS ?? 200)), null, 1));
});
