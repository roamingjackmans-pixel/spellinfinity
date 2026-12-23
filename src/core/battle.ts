// The fight: starting it, your actions, the foes' turn and the end of each round.
import { B } from '../data/balance';
import { BOSS, HELPERS, MOVES, type BossDef, type DmgType, type FoeDef, type Move } from '../data/bosses';
import type { CondId } from '../data/cards';
import { ELEMENT } from '../data/elements';
import { GEAR_BY_ID, gearStats, ITEM, type Loadout, type PerkId } from '../data/gear';
import { alliesAct, answer, answerOnce, landHit, makeCast, makeUnit, resolve, scatter, strike } from './cast';
import { param, toll, endVolley } from './ops';
import { chance, hash, pick, rand } from './rng';
import { bindingOf, carrierOf, costOf, elementOf, isHarmful, n, nameOf, problems, type Spell, skillsOf } from './spell';
import type { Action, Battle, Unit } from './types';
import { addFx, addShield, boss, cleanse, damage, ev, evaOf, field, foes, gainMana, has, heal, hero, mightOf, strip, sum, unit, groupOf, isBad, wardOff } from './units';

export interface Setup {
  bossId: string;
  gear: Loadout;
  spells: Spell[];
  items?: string[];
  seed: number;
  quiet?: boolean;
  dummy?: { armor: number; res: number; con: number; attacks: boolean };
}

export function foeUnit(b: Battle, d: FoeDef, kind: 'boss' | 'helper'): Unit {
  const u = makeUnit(b, kind, d.name, d.id, d.hp, 999);
  Object.assign(u, { side: 1, armor: d.armor, res: d.res, resT: d.resT, con: d.con, eva: d.eva, far: !!d.far, tough: d.tough });
  return u;
}

export function newBattle(s: Setup): Battle {
  const st = gearStats(s.gear);
  const perks = [s.gear.main, s.gear.off, s.gear.outfit].map((g) => GEAR_BY_ID[g]?.perk ?? 'none').filter((p) => p !== 'none') as PerkId[];
  const w = GEAR_BY_ID[s.gear.main]?.strike ?? { hits: 1, dmg: 20 };
  const b: Battle = {
    v: 1, seed: s.seed, rng: hash(`${s.seed}/${s.bossId}`), bossId: s.bossId, gear: s.gear, stats: st, perks, strike: { hits: w.hits, dmg: w.dmg, far: !!w.far },
    spells: s.spells, costs: s.spells.map((x) => costOf(x).total), items: [...(s.items ?? [])], round: 0, mana: 0, nextId: 1, units: [], focus: 2, struck: 0, casts: s.spells.map(() => 0), castsThisTurn: 0,
    heals: 0, combo: 0, exposed: 0, bonusMana: 0, timeMana: 0, lostMana: 0, locked: {}, charges: s.spells.map(() => 0), armed: [], later: [], falling: [], lifted: [], awake: [], growth: 0, decoys: 0,
    ambushed: [], touches: 0, sworn: 0, shown: 0, scanned: false, lastEl: null, lastTypes: [], gold: 0, over: '', log: [], quiet: !!s.quiet, dealt: 0, taken: 0, best: 0, bySlot: s.spells.map(() => 0), depth: 0, busy: false,
  };
  const me = makeUnit(b, 'hero', 'You', 'hero', st.hp, 999);
  Object.assign(me, { armor: st.armor, res: st.res, con: st.con, eva: st.eva, crit: st.crit });
  b.units.push(me);
  const def = BOSS[s.bossId]!;
  const bo = foeUnit(b, def, 'boss');
  if (s.dummy) Object.assign(bo, { armor: s.dummy.armor, res: s.dummy.res, con: s.dummy.con, phase: s.dummy.attacks ? 0 : -1 });
  b.units.push(bo);
  startTurn(b);
  return b;
}

export const maxMana = (b: Battle): number => Math.max(0, b.stats.mana + Math.round(sum(hero(b), 'mana')) - Object.values(b.locked).reduce((a, c) => a + c, 0));

/** What casting a spell costs right now, with every discount. */
export function costNow(b: Battle, slot: number): number {
  let c = b.costs[slot] ?? 0;
  const pour = param(elementOf(b.spells[slot]!), 'pour');
  if (pour && (b.casts[slot] ?? 0) > 0) c *= 1 - pour.off!;
  if (b.perks.includes('firstCheap') && b.castsThisTurn === 0) c -= 8;
  return Math.max(1, Math.ceil(c - 1e-9));
}

const inReach = (b: Battle, sp: Spell): boolean => {
  const s = sp.sections[0]!;
  const c = carrierOf(s);
  if (!isHarmful(s) || (c !== 'touch' && c !== 'area') || (c === 'area' && n(s, 'area') > 1) || param(elementOf(sp), 'reach')) return true;
  return foes(b).some((f) => !f.far);
};

/** Why a spell cannot be cast now, or '' when it can. */
export function whyNot(b: Battle, slot: number): string {
  const sp = b.spells[slot];
  if (!sp) return 'No spell here.';
  if (b.over) return 'The fight is over.';
  const p = problems(sp);
  if (p.length) return p[0]!;
  const bind = bindingOf(sp);
  if (bind === 'sustain' && b.locked[slot] !== undefined) return 'Already sustained.';
  if (bind === 'sustain' && b.later.some((l) => l.slot === slot)) return 'Already brewing.';
  if (bind === 'trigger' && b.armed.some((a) => a.slot === slot)) return 'Already waiting for its trigger.';
  if (bind === 'vessel' && (b.charges[slot] ?? 0) >= 3) return 'The gem is full.';
  if (b.castsThisTurn >= B.castsMax) return 'That is enough for one turn.';
  const cost = costNow(b, slot);
  if (cost > b.mana) return `Needs ${cost} mana.`;
  if (bind !== 'vessel' && bind !== 'trigger' && !inReach(b, sp)) return 'Out of reach. Try a Missile, or something that flies.';
  return '';
}
export function whyNoStrike(b: Battle, to?: number): string {
  if (b.struck >= B.strikeCasts) return 'You already struck this turn.';
  const t = targetOf(b, to);
  if (!t) return 'Nothing to strike.';
  if (t.far && !canReach(b)) return 'Out of reach.';
  return '';
}
const canReach = (b: Battle): boolean => b.strike.far || hero(b).fx.some((f) => f.k === 'imbue' && param(f.el ?? null, 'reach')) || has(hero(b), 'float');

function targetOf(b: Battle, to?: number): Unit | undefined {
  const t = to !== undefined ? unit(b, to) : undefined;
  if (t && t.side === 1 && t.hp > 0) return t;
  const f = unit(b, b.focus);
  return f && f.side === 1 && f.hp > 0 ? f : foes(b)[0];
}

/** Does one action. Returns '' or the reason it did not happen. */
export function act(b: Battle, a: Action): string {
  if (b.over) return 'The fight is over.';
  if (a.a === 'focus') {
    if (unit(b, a.to)?.side === 1) b.focus = a.to;
    return '';
  }
  if (a.a === 'end') {
    endTurn(b);
    return '';
  }
  if ('to' in a && a.to !== undefined && unit(b, a.to)?.side === 1) b.focus = a.to;
  if (a.a === 'strike') {
    const why = whyNoStrike(b, a.to);
    if (why) return why;
    b.struck++;
    strike(b, targetOf(b, a.to)!);
  } else if (a.a === 'cast') {
    const why = whyNot(b, a.slot);
    if (why) return why;
    const cost = costNow(b, a.slot);
    const sp = b.spells[a.slot]!;
    const bind = bindingOf(sp);
    b.mana -= cost;
    b.casts[a.slot]!++;
    b.castsThisTurn++;
    ev(b, { t: 'mana', mana: b.mana, n: -cost });
    if (bind === 'vessel') {
      b.charges[a.slot]!++;
      ev(b, { t: 'say', text: `${nameOf(sp)} is stored in a gem (${b.charges[a.slot]}/3).`, el: elementOf(sp) });
    } else if (bind === 'trigger') {
      b.armed.push({ slot: a.slot, cond: sp.cond! });
      ev(b, { t: 'say', text: `${nameOf(sp)} waits for its moment.`, el: elementOf(sp) });
    } else if (sp.whole.thrift) {
      b.later.push({ at: b.round + sp.whole.thrift, slot: a.slot, to: b.focus });
      ev(b, { t: 'say', text: `${nameOf(sp)} is brewing. It lands in ${sp.whole.thrift === 1 ? 'your next turn' : 'two turns'}.`, el: elementOf(sp) });
    } else {
      release(b, a.slot, targetOf(b, a.to), true);
    }
  } else if (a.a === 'release') {
    if (!b.charges[a.slot]) return 'The gem is empty.';
    if (!inReach(b, b.spells[a.slot]!)) return 'Out of reach.';
    b.charges[a.slot]!--;
    release(b, a.slot, targetOf(b, a.to));
  } else if (a.a === 'drop') {
    if (b.locked[a.slot] === undefined) return 'It is not on.';
    delete b.locked[a.slot];
    const me = hero(b);
    me.fx = me.fx.filter((f) => !f.g?.startsWith(`${a.slot}.`));
    for (const u of field(b)) if (u.p?.slot === a.slot && u.ttl > 900) ended(b, u, true);
    ev(b, { t: 'say', text: `You let go of ${nameOf(b.spells[a.slot]!)}.` });
  } else {
    const id = b.items[a.i];
    const it = id ? ITEM[id] : undefined;
    if (!it) return 'Nothing there.';
    if (it.charge) {
      const first = b.spells[0]!;
      const no = problems(first)[0] ?? (b.locked[0] !== undefined || (first.whole.sustain && b.later.some((l) => l.slot === 0)) ? 'Your first spell is already on.' : inReach(b, first) ? '' : 'Out of reach for your first spell.');
      if (no) return no;
    }
    const me = hero(b);
    b.items.splice(a.i, 1);
    ev(b, { t: 'say', text: `You use the ${it.name}.` });
    if (it.heal) heal(b, me, it.heal, false);
    if (it.mana) (b.mana += it.mana), ev(b, { t: 'mana', mana: b.mana, n: it.mana });
    if (it.fx) {
      const t = it.fx.foe ? targetOf(b, a.to) : me;
      if (t) addFx(b, t, { k: it.fx.k as never, n: it.fx.n, r: it.fx.r, g: `item.${it.id}`, name: it.name });
    }
    if (it.charge && b.spells[0]) release(b, 0, targetOf(b, a.to));
  }
  settleLocks(b);
  checkOver(b);
  return '';
}
/** A sustained spell with nothing left standing gives its mana back. */
function settleLocks(b: Battle): void {
  for (const slot of Object.keys(b.locked)) if (!hero(b).fx.some((f) => f.r > 900 && f.g?.startsWith(`${slot}.`)) && !field(b).some((u) => u.ttl > 900 && u.p?.slot === Number(slot))) delete b.locked[slot];
}

/** Casts a spell for real, with no cost: after paying, from a gem, a trigger or a slow brew. */
function release(b: Battle, slot: number, t: Unit | undefined, paid = false): void {
  const sp = b.spells[slot]!;
  const el = elementOf(sp);
  if (sp.whole.sustain) b.locked[slot] = b.costs[slot]!;
  const c = makeCast(b, slot, el, { hush: sp.whole.hush ?? 0 });
  const [first, ...rest] = sp.sections;
  if (param(el, 'pour') && paid) {
    const k = (b.casts[slot]! - 1) % 4;
    if (k === 1) (c.pierce = 0.5), ev(b, { t: 'say', text: 'It pours into a blade.', el });
    else if (k === 2) (c.sure = true), (c.crit += 0.25), ev(b, { t: 'say', text: 'It pours into a lance.', el });
    else if (k === 3) (c.wave = true), (c.sure = true), ev(b, { t: 'say', text: 'It pours into a wave.', el });
  }
  ev(b, { t: 'cast', u: 1, name: nameOf(sp), el, form: carrierOf(first!) ?? 'self', slot, to: t?.id ?? 2 });
  resolve(b, c, first!, rest, t ?? null, false);
  b.lastEl = el;
  b.lastTypes = el ? [...ELEMENT[el].of] : ['plain'];
  if (isHarmful(first!)) {
    const me = hero(b);
    me.fx = me.fx.filter((f) => f.k !== 'hidden' || (f.g && groupOf(f.g) === `${slot}.0`));
  }
}

/** Something happened that a Trigger may be waiting for. */
export function poke(b: Battle, cond: CondId): void {
  if (b.over || b.depth > 6) return;
  const i = b.armed.findIndex((a) => a.cond === cond);
  if (i < 0) return;
  const { slot } = b.armed[i]!;
  b.armed.splice(i, 1);
  ev(b, { t: 'say', text: `The trigger goes off: ${nameOf(b.spells[slot]!)}!` });
  b.depth++;
  release(b, slot, targetOf(b));
  b.depth--;
}

export function died(b: Battle, u: Unit): void {
  if (u.kind === 'hero') {
    if (!b.over) b.over = 'lost';
    ev(b, { t: 'gone', u: u.id, why: 'dead' });
    return;
  }
  ev(b, { t: 'gone', u: u.id, why: 'dead' });
  if (u.kind === 'boss') {
    if (!b.over) b.over = 'won';
    return;
  }
  if (u.side === 1) {
    const gild = u.fx.find((f) => f.k === 'gilded');
    if (gild) payout(b, param('gold', 'gold')?.kill ?? 20, 6);
    const w = u.fx.find((f) => f.k === 'wisp');
    if (w) wisp(b, w.n, w.d?.slot ?? -1);
  } else ended(b, u, false);
  if (u.kind !== 'helper') b.units = b.units.filter((x) => x !== u || x.hp > 0);
  else b.units = b.units.filter((x) => x !== u);
}
export function wisp(b: Battle, dmg: number, slot: number): void {
  const fs = foes(b);
  if (!fs.length || b.depth > 8) return;
  const t = pick(b, fs);
  ev(b, { t: 'say', text: 'A wisp drifts out and goes hunting.', el: 'wisp' });
  ev(b, { t: 'shot', from: 1, to: t.id, el: 'wisp', form: 'missile', w: 1 });
  b.depth++;
  damage(b, t, dmg, { types: ['fire', 'air', 'void'], el: 'wisp', slot, pierce: 0.5 });
  b.depth--;
}
export function payout(b: Battle, mana: number, coin: number): void {
  b.gold += coin;
  gainMana(b, mana);
}

/** Something of yours fell or ran out: rebuild, burst, scatter. Pushed out by a fifth, it only bursts. */
export function ended(b: Battle, u: Unit, natural: boolean, crowded = false): void {
  const p = u.p;
  if (!p) return;
  if (p.lives > 0 && !crowded && !(natural && u.ttl > 900)) {
    p.lives--;
    u.hp = Math.max(1, Math.round(u.max * 0.5));
    u.ttl = 2;
    p.uses = Math.max(1, p.uses);
    if (p.el === 'quicksilver' && u.kind !== 'summon') {
      u.kind = 'summon';
      u.name = 'Living Quicksilver';
      p.share = Math.max(0.35, p.share * 0.8);
      p.shots = 1;
    }
    ev(b, { t: 'say', text: `${u.name} pulls itself back together.`, el: p.el });
    ev(b, { t: 'gone', u: u.id, why: 'ended' });
    u.id = b.nextId++;
    if (!b.units.includes(u)) b.units.push(u);
    ev(b, { t: 'spawn', unit: b.quiet ? u : structuredClone(u) });
    return;
  }
  u.hp = 0;
  b.units = b.units.filter((x) => x !== u);
  if (natural) ev(b, { t: 'gone', u: u.id, why: 'ended' });
  if (p.trait === 'bomb' && !b.over) {
    for (const f of foes(b)) {
      ev(b, { t: 'boom', to: f.id, el: p.el, big: false });
      damage(b, f, 32 * p.lvl * (p.small ? 0.4 : 1), { types: p.el ? ELEMENT[p.el].of : ['plain'], el: p.el, slot: p.slot });
    }
  }
  if (!crowded) scatter(b, u);
  if (b.locked[p.slot] !== undefined && u.ttl > 900) delete b.locked[p.slot];
}

export function onHurt(b: Battle, u: Unit, lost: number): void {
  if (u.side !== 1) return;
  const gild = u.fx.find((f) => f.k === 'gilded');
  if (gild?.d) {
    const now = Math.ceil((u.hp / u.max) * 10);
    const steps = (gild.d.from ?? now) - now;
    if (steps > 0) {
      gild.d.from = now;
      payout(b, Math.round(gild.n * steps * (u.kind === 'boss' ? 1 : 0.4)), steps);
    }
  }
  const w = u.kind === 'boss' ? u.fx.find((f) => f.k === 'wisp') : undefined;
  if (w?.d && (w.d.from ?? 0) - u.hp >= u.max * 0.125) {
    w.d.from = u.hp;
    wisp(b, w.n, w.d.slot ?? -1);
  }
  if (u.kind !== 'boss' || u.phase < 0) return;
  const def = BOSS[u.key]!;
  while (u.phase + 1 < def.phases.length && u.hp <= u.max * def.phases[u.phase + 1]!.at) {
    u.phase++;
    u.loopAt = 0;
    land(b, u);
    const say = def.phases[u.phase]!.say;
    if (say) ev(b, { t: 'phase', u: u.id, text: say });
  }
  void lost;
}

/** Back within reach, unless it always floats. */
function land(b: Battle, u: Unit): void {
  if (!u.far || BOSS[u.key]?.far || HELPERS[u.key]?.far) return;
  u.far = false;
  ev(b, { t: 'row', u: u.id, far: false });
}

function checkOver(b: Battle): void {
  if (b.over && !b.log.some((e) => e.t === 'over')) ev(b, { t: 'over', won: b.over === 'won' });
}

// ---- Rounds ----------------------------------------------------------------------------------------------------------

function startTurn(b: Battle): void {
  b.round++;
  const me = hero(b);
  for (const u of b.units) u.used = 0;
  b.struck = 0;
  b.casts = b.casts.map(() => 0);
  b.castsThisTurn = 0;
  b.heals = 0;
  b.exposed = 0;
  b.ambushed = [];
  b.combo = Math.floor(b.combo / 2);
  settleLocks(b);
  b.mana = Math.max(0, maxMana(b) + b.bonusMana + b.timeMana - b.lostMana);
  b.bonusMana = b.timeMana = b.lostMana = 0;
  ev(b, { t: 'round', round: b.round });
  ev(b, { t: 'mana', mana: b.mana, n: 0 });
  if (has(me, 'foresight')) (b.shown = Math.max(b.shown, b.round)), (b.scanned = true);
  planFoes(b);
  for (const u of [...field(b)]) {
    const p = u.p!;
    if (u.kind !== 'altar' || p.uses <= 0 || !p.next.length || p.age === 0) continue;
    p.uses--;
    ev(b, { t: 'say', text: `${u.name} blesses you.`, el: p.el });
    const [nx, ...rest] = p.next;
    resolve(b, makeCast(b, p.slot, p.el, { pow: p.pow, from: u.id, idx: 1, hush: p.hush }), nx!, rest, null, true);
    if (p.uses <= 0) ended(b, u, true);
  }
  const due = b.later.filter((l) => l.at <= b.round);
  b.later = b.later.filter((l) => l.at > b.round);
  for (const l of due) if (!b.over) release(b, l.slot, unit(b, l.to));
}

function planFoes(b: Battle): void {
  const me = hero(b);
  for (const f of foes(b)) {
    for (const k of Object.keys(f.cd)) if (f.cd[k]! > 0) f.cd[k]!--;
    if (f.phase < 0) {
      f.next = null;
      continue;
    }
    if (f.kind === 'boss') {
      const def: BossDef = BOSS[f.key]!;
      const loop = def.phases[f.phase]!.loop;
      let mv = '';
      const buffs = new Set(me.fx.filter((x) => x.g && !isBad(x.k) && !x.hush && x.r > 1 && !x.g.startsWith('item')).map((x) => x.g!.split('.')[0])).size;
      for (const r of def.rules) {
        if ((f.cd[r.move] ?? 0) > 0 || b.round < 2) continue;
        const v = r.if === 'heroBuffs' ? buffs : r.if === 'heroArmor' ? me.armor + sum(me, 'fort') : r.if === 'field' ? field(b).filter((u) => !u.p?.hush).length : foes(b).length === 1 && b.round >= r.n ? 99 : 0;
        if (v >= r.n) {
          mv = r.move;
          f.cd[r.move] = r.cd + 1;
          break;
        }
      }
      if (!mv) {
        mv = loop[f.loopAt % loop.length]!;
        // calling more helpers than fit is a wasted turn, so move on instead
        if (MOVES[mv]!.steps.some((s) => s.do === 'spawn') && foes(b).length >= 3) f.loopAt++, (mv = loop[f.loopAt % loop.length]!);
        f.loopAt++;
      }
      f.next = mv;
    } else {
      const loop = HELPERS[f.key]!.loop;
      f.next = loop[f.loopAt++ % loop.length]!;
    }
  }
}

function endTurn(b: Battle): void {
  b.busy = true;
  alliesAct(b);
  if (!b.over) for (const f of [...foes(b)]) if (!b.over && f.hp > 0) foeAct(b, f);
  if (!b.over) endRound(b);
  b.busy = false;
  if (!b.over) startTurn(b);
  checkOver(b);
}

function foeAct(b: Battle, f: Unit): void {
  if (!f.next) return;
  f.cd.acted = 1;
  for (const [k, why] of [['stun', 'reels and loses its turn'], ['asleep', 'sleeps through its turn'], ['stone', 'is solid stone']] as const) {
    if (!has(f, k)) continue;
    if (k === 'stun') f.fx = f.fx.filter((x) => x.k !== 'stun');
    if (k === 'stone') {
      // one turn lost, then it breaks out by itself
      const st = f.fx.find((x) => x.k === 'stone')!;
      if (st.d?.from) {
        f.fx = f.fx.filter((x) => x !== st);
        continue;
      }
      st.d = { from: 1 };
    }
    land(b, f);
    ev(b, { t: 'skip', u: f.id, why: `${f.name} ${why}.` });
    poke(b, 'stagger');
    return;
  }
  for (const u of [...field(b)]) {
    if (u.kind !== 'trap' || u.p!.uses <= 0 || f.hp <= 0) continue;
    spring(b, u, f);
    break;
  }
  if (f.hp <= 0 || b.over) return;
  if (has(f, 'stun')) return foeAct(b, f);
  let mv = MOVES[f.next]!;
  const def = f.kind === 'boss' ? BOSS[f.key]! : HELPERS[f.key]!;
  if (has(f, 'silenced') && SPOKEN.has(mv.kind)) {
    ev(b, { t: 'say', text: `${f.name} opens its mouth. Nothing comes out.`, el: 'silence' });
    mv = MOVES[def.basic]!;
    if (mv.kind === 'magic' || mv.kind === 'shout') return;
  }
  const sworn = f.fx.find((x) => x.k === 'sworn');
  if (sworn) damage(b, f, sworn.n, { types: ['fire'], dot: true, el: 'oath' });
  if (f.hp <= 0 || b.over) return;
  ev(b, { t: 'move', u: f.id, name: mv.name, kind: mv.kind, say: mv.say.replace('{who}', f.name) });
  doMove(b, f, mv);
}

function spring(b: Battle, u: Unit, f: Unit): void {
  const p = u.p!;
  p.uses--;
  ev(b, { t: 'say', text: `${f.name} walks into your ${u.name}.`, el: p.el });
  const c = makeCast(b, p.slot, p.el, { pow: p.pow, from: u.id, lasting: true, next: p.next, sure: true });
  if (p.uses > 0) c.next = [...p.next];
  const hurts = p.share > 0 && !skillsOf(p.sec).length;
  landHit(b, c, f, p.share, { sure: true, fell: true, sec: p.sec, ...(hurts ? {} : { soft: true }) });
  // what runs again by rebuilding itself must not also run backward
  if (hurts) endVolley(b, { ...c, lasting: !!param(p.el, 'again') }, f, [{ t: f.id, share: p.share }]);
  if (p.heal) heal(b, hero(b), p.heal * p.pow, false);
  if (p.uses <= 0) ended(b, u, true);
}

function doMove(b: Battle, f: Unit, mv: Move): void {
  const me = hero(b);
  const melee = mv.kind === 'melee';
  // charm waits for a real attack
  const charmed = mv.steps.some((s) => s.do === 'hit') ? f.fx.find((x) => x.k === 'charmed') : undefined;
  const had = me.hp + me.shield;
  let mult = mightOf(f) * (f.kind === 'boss' && b.round > B.enrageFrom ? 1 + B.enrage * (b.round - B.enrageFrom) : 1);
  if (melee) mult *= 1 - Math.min(0.7, sum(f, 'pushed'));
  let hitMe = false;
  for (const s of mv.steps) {
    if (b.over || f.hp <= 0) return;
    if (s.do === 'hit') {
      let hits = s.n;
      let dmg = s.dmg * mult;
      if (has(f, 'slowed')) hits > 1 ? hits-- : (dmg *= 0.75);
      const type: DmgType = s.type ?? 'plain';
      if (charmed) {
        const side = foes(b).filter((x) => x !== f);
        const t = side.length ? pick(b, side) : f;
        ev(b, { t: 'say', text: t === f ? `${f.name} is charmed and hits itself.` : `${f.name} is charmed and turns on ${t.name}.`, el: 'siren' });
        for (let i = 0; i < hits && t.hp > 0; i++) damage(b, t, dmg, { types: [type], from: f, el: 'siren' });
        continue;
      }
      if (mv.kind === 'magic' || mv.kind === 'shout') dmg *= (1 - Math.min(0.6, sum(me, 'steady'))) * (1 - Math.min(0.6, sum(f, 'hushed')));
      const targets: Unit[] = s.all ? [me, ...field(b).filter((u) => u.kind !== 'trap' && !u.p?.hush && !has(u, 'hidden'))] : [me];
      for (const t0 of targets) {
        for (let i = 0; i < hits; i++) {
          if (b.over || f.hp <= 0) break;
          if (t0.hp <= 0) break;
          if (foeHit(b, f, t0, dmg, type, mv, !!s.all) && t0 === me) hitMe = true;
        }
      }
    } else if (charmed) continue;
    else if (s.do === 'fx') {
      const on = s.on === 'hero' ? [me] : s.on === 'side' ? foes(b) : [f];
      for (const u of on) {
        if (s.on === 'hero' && !hitMe && mv.steps.some((x) => x.do === 'hit') && mv.steps[0]!.do === 'hit') continue;
        addFx(b, u, { k: s.k as never, n: s.n, r: s.on === 'hero' ? s.r : Math.max(2, s.r), g: `foe${f.id}.${s.k}`, name: mv.name, ...(s.k === 'temper' ? { d: { type: b.lastTypes.length ? b.lastTypes[Math.floor(rand(b) * b.lastTypes.length)]! : 'plain' } } : {}), ...(s.k === 'burn' ? { el: 'fire' as const } : {}) });
      }
      if (s.on !== 'hero') poke(b, 'buff');
    } else if (s.do === 'heal') heal(b, f, s.n);
    else if (s.do === 'shield') {
      for (const u of s.side ? foes(b) : [f]) addShield(b, u, s.n);
      poke(b, 'buff');
    } else if (s.do === 'spawn') {
      for (let i = 0; i < s.n && foes(b).length < 4; i++) {
        const u = foeUnit(b, HELPERS[s.key]!, 'helper');
        b.units.push(u);
        ev(b, { t: 'spawn', unit: b.quiet ? u : structuredClone(u) });
      }
      poke(b, 'helper');
    } else if (s.do === 'strip') strip(b, me, s.n, 120);
    else if (s.do === 'mana') {
      if (wardOff(b, me)) continue;
      b.lostMana += s.n;
      ev(b, { t: 'say', text: `You will have ${s.n} less mana next turn.` });
    } else if (s.do === 'row') {
      f.far = s.far;
      ev(b, { t: 'row', u: f.id, far: s.far });
    }
  }
  if (charmed) f.fx = f.fx.filter((x) => x !== charmed);
  if (hitMe) answerOnce(b, f);
  if (had - me.hp - me.shield >= 60) poke(b, 'hurt');
}

/** One hit from a foe, after decoys, guards, walls and dodges. Returns whether it connected with its target. */
function foeHit(b: Battle, f: Unit, t0: Unit, dmg: number, type: DmgType, mv: Move, all: boolean): boolean {
  const me = hero(b);
  const melee = mv.kind === 'melee';
  let t = t0;
  if (has(f, 'blind') && chance(b, Math.min(0.7, sum(f, 'blind')))) {
    ev(b, { t: 'miss', to: t.id, why: 'missed' });
    return false;
  }
  if (t === me && !all) {
    if (b.decoys > 0 && chance(b, b.decoys / (b.decoys + 1))) {
      b.decoys--;
      ev(b, { t: 'miss', to: me.id, why: 'a false you' });
      damage(b, f, param('mirage', 'decoy')?.burn ?? 20, { types: ['fire', 'light'], el: 'mirage', plain: true });
      return false;
    }
    const wall = field(b).find((u) => u.kind === 'wall' && (melee || u.p!.guard));
    const guard = field(b).find((u) => u.kind === 'summon' && u.p!.guard && !has(u, 'hidden') && !(melee && u.p!.trait === 'flying'));
    if (wall) t = wall;
    else if (guard) t = guard;
  }
  if (!melee) ev(b, { t: 'shot', from: f.id, to: t.id, el: type === 'plain' ? null : type, form: 'foe', w: Math.min(1.6, dmg / 90) });
  if (t.kind === 'wall') {
    const p = t.p!;
    if (melee && p.share > 0 && !t.cd.hit) {
      t.cd.hit = 1;
      landHit(b, makeCast(b, p.slot, p.el, { pow: p.pow, from: t.id, lasting: true, sure: true }), f, p.share, { sure: true, fell: true });
    }
    if (param(p.el, 'toll')) toll(b, p.slot);
    const over = dmg - t.hp;
    damage(b, t, dmg, { types: [type], from: f });
    // an attack on everyone has its own hit for you already
    if (over > 0 && !all && !b.over) damage(b, me, over, { types: [type], from: f });
    return over > 0 && !all;
  }
  let eva = evaOf(t);
  if (melee) eva = Math.min(B.evaCap, eva + sum(t, 'float'));
  if (melee && t.p?.trait === 'flying') eva = 1;
  const parry = t === me && melee ? me.fx.find((x) => x.k === 'parry') : undefined;
  if (parry && me.used < parry.n) {
    me.used++;
    ev(b, { t: 'miss', to: me.id, why: 'parried' });
    return false;
  }
  const deflect = mv.kind === 'ranged' || mv.kind === 'magic' ? sum(t, 'deflect') : 0;
  if (deflect && chance(b, deflect)) {
    ev(b, { t: 'miss', to: t.id, why: 'bounced it back' });
    damage(b, f, dmg * 0.6, { types: [type], plain: true });
    return false;
  }
  if (chance(b, eva)) {
    ev(b, { t: 'miss', to: t.id, why: t === me ? 'dodged' : 'missed' });
    return false;
  }
  if (melee) dmg *= 1 - Math.min(0.7, sum(t, 'phase'));
  const r = damage(b, t, dmg, { types: [type], from: f });
  if (t.p && param(t.p.el, 'toll')) toll(b, t.p.slot);
  answer(b, t, f, melee, r.dealt);
  return t === me;
}

function endRound(b: Battle): void {
  const me = hero(b);
  // what is still in the air comes down
  const fall = b.falling;
  b.falling = [];
  for (const m of fall) {
    if (b.over) return;
    let t = unit(b, m.to);
    if (!t || t.hp <= 0) t = foes(b)[0];
    if (!t) break;
    if (m.meteor) {
      const p = param('meteor', 'meteor')!;
      ev(b, { t: 'boom', to: t.id, el: 'meteor', big: true });
      const dot = m.dot ? { dot: m.dot } : {};
      landHit(b, m.c, t, m.share * p.pct!, { fell: true, ...dot, ...(m.sec ? { sec: m.sec } : {}) });
      for (const f of foes(b)) if (f !== t) landHit(b, { ...m.c, next: [], blasts: [], once: [] }, f, m.share * p.pct! * p.side!, { fell: true, ...dot });
    } else {
      ev(b, { t: 'shot', from: 1, to: t.id, el: m.c.el, form: 'missile', w: m.share });
      landHit(b, m.c, t, m.share, { ...(m.dot ? { dot: m.dot } : {}), ...(m.sec ? { sec: m.sec } : {}), ...(m.soft ? { soft: true } : {}) });
    }
  }
  for (const l of b.lifted) {
    const t = unit(b, l.u);
    if (t && t.hp > 0 && !b.over) {
      ev(b, { t: 'boom', to: t.id, el: 'levity', big: false });
      damage(b, t, l.raw, { types: ['plain'], el: l.el, pierce: 1 });
    }
  }
  b.lifted = [];
  if (b.growth > 0 && !b.over) {
    const p = param('wildwood', 'sprout')!;
    for (let i = 0; i < Math.min(3, b.growth); i++) {
      const fs = foes(b);
      if (!fs.length) break;
      damage(b, fs[i % fs.length]!, (p.dmg! * b.growth) / Math.min(3, b.growth), { types: ['earth', 'water'], dot: true, el: 'wildwood' });
    }
    heal(b, me, p.heal! * b.growth, false);
    for (const f of foes(b)) if ((f.build.stagger = (f.build.stagger ?? 0) + p.k! * b.growth) > f.tough * 1.5) (f.build.stagger = 0), addFx(b, f, { k: 'stun', n: 1, r: 2 });
    b.growth = Math.max(0, b.growth - 1);
  }
  for (const u of [...b.units]) {
    if (b.over) return;
    if (u.hp <= 0) continue;
    for (const f of [...u.fx]) {
      if (u.hp <= 0 || b.over) break;
      if (f.k === 'burn') {
        const { dealt } = damage(b, u, f.n, { types: f.el ? ELEMENT[f.el].of : ['fire'], dot: true, el: f.el ?? 'fire', slot: f.d?.slot });
        const drain = u.side === 1 ? param(f.el ?? null, 'drain') : undefined;
        if (drain && dealt) heal(b, me, dealt * drain.pct!, false);
      }
      else if (f.k === 'regen') heal(b, u, f.n, false);
      else if (f.k === 'aura') for (const x of foes(b)) damage(b, x, f.n, { types: ['fire', 'light'], dot: true, el: 'star' });
    }
    if (u.hp <= 0 || b.over) continue;
    const wake = u.fx.find((f) => f.k === 'asleep' && f.r <= 1);
    for (const f of u.fx) if (f.r < 900) f.r--;
    u.fx = u.fx.filter((f) => f.r > 0);
    if (wake && wake.n > 0) {
      ev(b, { t: 'say', text: `${u.name} wakes up, and it all lands at once.`, el: 'dream' });
      damage(b, u, wake.n * (1 + (param('dream', 'dream')?.pct ?? 0.3)), { types: [], plain: true, settled: true, el: 'dream' });
    }
    u.cd.hit = 0;
    if (u.p && u.ttl < 900 && u.hp > 0 && --u.ttl <= 0) ended(b, u, true);
  }
}

/** What foes will do this round, when you are allowed to know. No move means it will lose its turn, and why says how. */
export function forecast(b: Battle): { u: number; move: Move | null; why: string }[] | null {
  if (b.shown < b.round) return null;
  return foes(b).filter((f) => f.next).map((f) => {
    const why = has(f, 'stun') ? 'staggered' : has(f, 'asleep') ? 'asleep' : f.fx.some((x) => x.k === 'stone' && !x.d?.from) ? 'petrified' : '';
    let move: Move | null = MOVES[f.next!]!;
    if (!why && has(f, 'silenced') && SPOKEN.has(move.kind)) {
      move = MOVES[(BOSS[f.key] ?? HELPERS[f.key]!).basic]!;
      if (SPOKEN.has(move.kind) && move.kind !== 'self') return { u: f.id, move: null, why: 'silenced' };
    }
    return { u: f.id, move: why ? null : move, why };
  });
}
/** What a silenced foe cannot do. */
const SPOKEN = new Set(['magic', 'shout', 'self']);
export { boss, cleanse, foes, hero };
