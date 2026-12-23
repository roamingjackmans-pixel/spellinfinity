// A bot that plays fights the way a careful person might: it tries a handful of plans for the turn, imagines the next
// round or two, and goes with the best. Used by the balance reports and the tests, never by the game itself.
import { act, costNow, maxMana, newBattle, whyNoStrike, whyNot, type Setup } from '../core/battle';
import { rand } from '../core/rng';
import { bindingOf } from '../core/spell';
import type { Action, Battle } from '../core/types';
import { boss, foes, hero } from '../core/units';

export const cloneBattle = (b: Battle): Battle => {
  const log = b.log;
  b.log = [];
  const c = structuredClone(b);
  b.log = log;
  c.quiet = true;
  return c;
};

function score(b: Battle): number {
  if (b.over === 'won') return 10_000 - b.round * 50 + hero(b).hp;
  if (b.over === 'lost') return -10_000 + b.round * 50 - boss(b).hp;
  const me = hero(b);
  const bo = boss(b);
  let v = -(bo.hp + bo.shield * 0.7) - foes(b).slice(1).reduce((a, f) => a + 40 + f.hp * 0.45, 0);
  const frac = me.hp / me.max;
  v += (me.hp + me.shield * 0.7) * (frac < 0.35 ? 3.2 : frac < 0.6 ? 1.8 : 0.9);
  for (const u of b.units) if (u.side === 0 && u.p) v += Math.min(4, u.ttl) * (12 + u.p.share * 30);
  v += b.charges.reduce((a, c, i) => a + c * (b.costs[i] ?? 0) * 1.2, 0);
  v += b.awake.length * 15 + b.growth * 6;
  return v;
}

/** A random but sensible turn: strike somewhere in it, cast what is affordable, sometimes stop early. */
function randomPlan(b: Battle, r: { rng: number }, bias: number[]): Action[] {
  const plan: Action[] = [];
  const strikeAt = Math.floor(rand(r) * 4);
  for (let i = 0; i < 14 && !b.over; i++) {
    if (i === strikeAt && !whyNoStrike(b)) {
      const s: Action = { a: 'strike' };
      if (!act(b, s)) plan.push(s);
      continue;
    }
    const opts: Action[] = [];
    b.spells.forEach((sp, slot) => {
      if (!whyNot(b, slot)) opts.push({ a: 'cast', slot });
      if ((b.charges[slot] ?? 0) > 0 && bindingOf(sp) === 'vessel' && rand(r) < 0.5) opts.push({ a: 'release', slot });
    });
    if (!opts.length) {
      if (i > strikeAt) break;
      continue;
    }
    const w = opts.map((o) => ('slot' in o ? (bias[o.slot] ?? 1) : 1));
    let x = rand(r) * w.reduce((a, c) => a + c, 0);
    let k = 0;
    while (k < opts.length - 1 && (x -= w[k]!) > 0) k++;
    const o = opts[k]!;
    if (act(b, o)) break;
    plan.push(o);
  }
  if (!b.over && !whyNoStrike(b)) {
    act(b, { a: 'strike' });
    plan.push({ a: 'strike' });
  }
  return plan;
}

export interface BotOpts {
  plans?: number;
  depth?: number;
  maxRounds?: number;
}

export function botTurn(b: Battle, r: { rng: number }, o: BotOpts = {}): void {
  const plans = o.plans ?? 14;
  const depth = o.depth ?? 1;
  let best: Action[] = [];
  let bestV = -Infinity;
  for (let i = 0; i < plans; i++) {
    const c = cloneBattle(b);
    // the bot does not know the dice either
    c.rng = (c.rng ^ Math.floor(rand(r) * 2 ** 31)) | 0;
    const bias = b.spells.map(() => (rand(r) < 0.35 ? 0.15 : 0.5 + rand(r) * 2));
    // helpers first half the time
    const fs = foes(c);
    const focus: Action[] = fs.length > 1 && rand(r) < 0.5 ? [{ a: 'focus', to: fs[1 + Math.floor(rand(r) * (fs.length - 1))]!.id }] : [{ a: 'focus', to: 2 }];
    for (const f of focus) act(c, f);
    const plan = [...focus, ...randomPlan(c, r, bias)];
    if (!c.over) act(c, { a: 'end' });
    for (let d = 0; d < depth && !c.over; d++) {
      randomPlan(c, r, bias);
      if (!c.over) act(c, { a: 'end' });
    }
    const v = score(c);
    if (v > bestV) (bestV = v), (best = plan);
  }
  for (const a of best) if (!b.over) act(b, a);
  if (!b.over) act(b, { a: 'end' });
}

export interface Result {
  won: boolean;
  rounds: number;
  hp: number;
  bossHp: number;
  bySlot: number[];
}
export function playOut(s: Setup, o: BotOpts = {}): Result {
  const b = newBattle({ ...s, quiet: true });
  const r = { rng: s.seed * 7919 + 13 };
  const max = o.maxRounds ?? 40;
  while (!b.over && b.round < max) botTurn(b, r, o);
  return { won: b.over === 'won', rounds: b.round, hp: Math.max(0, hero(b).hp / hero(b).max), bossHp: Math.max(0, boss(b).hp / boss(b).max), bySlot: b.bySlot };
}
export { costNow, maxMana };
