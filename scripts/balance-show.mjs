// Prints the raw balance numbers written by `npm run balance`, and writes docs/balance/report.md.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
const dir = 'docs/balance';
const read = (k) => readdirSync(dir).filter((f) => f.startsWith(`.${k}`)).sort().map((f) => JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')));
const pc = (v) => `${Math.round(v * 100)}%`;
const bosses = read('boss');
const names = Object.keys(bosses[0].presets);
let out = '# Balance report\n\nBots (src/sim/bot.ts) play every fight. Regenerate with `npm run balance`.\n\n## Win rate by boss\n\n';
out += `| Boss | Sensible random sets | Plain bolts only | ${names.join(' | ')} | Rounds |\n|${'---|'.repeat(names.length + 4)}\n`;
for (const b of bosses) out += `| ${b.boss} | ${pc(b.sensible)} | ${pc(b.lazy)} | ${names.map((n) => pc(b.presets[n])).join(' | ')} | ${b.rounds.toFixed(1)} |\n`;
const els = read('elements').flat();
const cols = Object.keys(els[0][1]);
const mean = (o) => cols.reduce((a, c) => a + o[c], 0) / cols.length;
els.sort((a, b) => mean(b[1]) - mean(a[1]));
out += `\n## Elements on the same spell\n\nHigher is better: about 1 or more is a win, below 1 is the share of the boss that was beaten. Averaged over bosses 2 to 4.\n\n| Element | Average | ${cols.join(' | ')} |\n|${'---|'.repeat(cols.length + 2)}\n`;
for (const [id, o] of els) out += `| ${id} | ${mean(o).toFixed(2)} | ${cols.map((c) => o[c].toFixed(2)).join(' | ')} |\n`;
writeFileSync(`${dir}/report.md`, out);
console.log(out);
if (process.argv.includes('--best')) for (const b of bosses) console.log(b.boss, b.best);
