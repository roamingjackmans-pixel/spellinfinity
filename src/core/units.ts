// Units: effective stats, effects, damage and healing. The damage order is the owner's rule: armor first (whole while
// constitution lasts, 40% after), then resistance.
import { B } from '../data/balance';
import type { DmgType } from '../data/bosses';
import { ELEMENT, type ElId, type OpId } from '../data/elements';
import { died, onHurt, poke } from './battle';
import { chance, rand } from './rng';
import type { Battle, Ev, Fx, FxKey, Unit } from './types';

const BAD = new Set<FxKey>(['burn', 'weak', 'brittle', 'frail', 'slowed', 'pushed', 'marked', 'blind', 'silenced', 'asleep', 'stone', 'charmed', 'linked', 'sworn', 'gilded', 'lifted', 'wisp', 'worn', 'stun', 'hushed', 'clumsy']);
export const isBad = (k: FxKey): boolean => BAD.has(k);
/** Effects that count as a strength Void, Break and bosses can strip. */
const STRIP = new Set<FxKey>(['might', 'fort', 'resist', 'typeres', 'regen', 'focus', 'keen', 'evade', 'thorns', 'weapon', 'con', 'mana', 'lead', 'craft', 'steady', 'charge', 'hidden', 'hook', 'imbue', 'phase', 'temper', 'parry', 'deflect', 'aura', 'toll', 'float', 'adapt']);

export const canStrip = (k: FxKey): boolean => STRIP.has(k);

export const ev = (b: Battle, e: Ev): void => {
  if (!b.quiet) b.log.push(e);
};
export const unit = (b: Battle, id: number): Unit | undefined => b.units.find((u) => u.id === id);
export const hero = (b: Battle): Unit => b.units[0]!;
export const foes = (b: Battle): Unit[] => b.units.filter((u) => u.side === 1 && u.hp > 0);
export const boss = (b: Battle): Unit => b.units[1]!;
export const field = (b: Battle): Unit[] => b.units.filter((u) => u.side === 0 && u.kind !== 'hero' && u.hp > 0);
export const sum = (u: Unit, k: FxKey): number => {
  let t = 0;
  for (const f of u.fx) if (f.k === k) t += f.n;
  return t;
};
export const has = (u: Unit, k: FxKey): boolean => u.fx.some((f) => f.k === k);
export const getOp = (el: ElId | null, op: OpId): Record<string, number> | undefined => (el ? (ELEMENT[el].ops.find((o) => o.op === op) as Record<string, number> | undefined) : undefined);

export const armorOf = (u: Unit): number => Math.max(0, u.armor + sum(u, 'fort') - sum(u, 'brittle'));
export const conOf = (u: Unit): number => Math.max(0, u.con + Math.round(sum(u, 'con') - sum(u, 'worn')));
export const resOf = (u: Unit): number => Math.min(B.resCap, u.res + sum(u, 'resist') - sum(u, 'frail'));
export const evaOf = (u: Unit): number => (has(u, 'asleep') || has(u, 'stone') || has(u, 'stun') ? 0 : Math.max(0, Math.min(B.evaCap, (u.eva + sum(u, 'evade') + sum(u, 'hidden') - sum(u, 'clumsy')) * (has(u, 'slowed') ? 0.5 : 1))));
export const mightOf = (u: Unit): number => Math.max(0.3, 1 + sum(u, 'might') - Math.min(0.6, sum(u, 'weak')));
export function typeRes(u: Unit, types: DmgType[]): number {
  let t = 0;
  for (const ty of types) {
    t += u.resT[ty] ?? 0;
    for (const f of u.fx) if ((f.k === 'typeres' || f.k === 'temper') && f.d?.type === ty) t += f.n;
  }
  return t / (types.length || 1);
}

const FX_NAME: Partial<Record<FxKey, string>> = {
  might: 'stronger', fort: 'more armor', resist: 'resistance', typeres: 'hardened', regen: 'regrowth', focus: 'sharp eye', evade: 'nimble', thorns: 'thorns', weapon: 'sharp weapon', con: 'more constitution', mana: 'more mana',
  lead: 'commanding', craft: 'master builder', steady: 'steady', ward: 'warded', hidden: 'hidden', imbue: 'enchanted', phase: 'ghostly', temper: 'tempered', float: 'floating', burn: 'burning', weak: 'weakened', brittle: 'armor cracked',
  frail: 'frail', slowed: 'slowed', pushed: 'pushed back', marked: 'marked', blind: 'blinded', silenced: 'silenced', asleep: 'asleep', stone: 'petrified', charmed: 'charmed', linked: 'linked', sworn: 'sworn', gilded: 'gilded', lifted: 'lifted',
  wisp: 'haunted by a wisp', worn: 'worn down', stun: 'staggered', clumsy: 'clumsy', hushed: 'muffled', aura: 'blazing', toll: 'ringing', parry: 'parrying', deflect: 'deflecting', charge: 'charging', foresight: 'foresight', keen: 'keen', adapt: 'adapting', hook: 'primed',
};
export const fxName = (k: FxKey): string => FX_NAME[k] ?? k;

/** The section of a spell an effect came from: "1.0.armor" and "1.0.el" belong together. */
export const groupOf = (g: string): string => /^\d+\.\d+/.exec(g)?.[0] ?? g;

/** A Ward on you takes the next harmful effect. Returns true when it did. */
export function wardOff(b: Battle, u: Unit): boolean {
  const w = u.side === 0 ? u.fx.find((x) => x.k === 'ward' && x.n > 0) : undefined;
  if (!w) return false;
  w.n--;
  if (w.n <= 0) u.fx.splice(u.fx.indexOf(w), 1);
  ev(b, { t: 'say', text: 'Your ward blocks it.' });
  return true;
}

/** Puts an effect on a unit. Wards block harmful ones on you. Same spell or same source refreshes instead of stacking. */
export function addFx(b: Battle, u: Unit, f: Fx, quietly = false): boolean {
  if (u.hp <= 0) return false;
  if (isBad(f.k) && wardOff(b, u)) return false;
  if (f.k === 'burn' || f.k === 'wisp') {
    const same = u.fx.find((x) => x.k === f.k && x.r === f.r && (x.el ?? null) === (f.el ?? null));
    if (same && f.k === 'burn') same.n += f.n;
    else if (same) same.n = Math.max(same.n, f.n);
    else u.fx.push(f);
  } else {
    const i = u.fx.findIndex((x) => x.k === f.k && (f.g ? x.g === f.g : !x.g) && x.d?.type === f.d?.type);
    if (i >= 0) {
      const old = u.fx[i]!;
      u.fx[i] = f.g ? f : { ...f, n: Math.max(old.n, f.n), r: Math.max(old.r, f.r) };
    } else u.fx.push(f);
  }
  if (!quietly) ev(b, { t: 'fx', to: u.id, k: f.k, n: f.n, r: f.r, good: !isBad(f.k), text: fxName(f.k) });
  return true;
}
export function dropFx(u: Unit, k: FxKey): void {
  u.fx = u.fx.filter((f) => f.k !== k);
}

/** Ends n strengths on a unit (whole spells at once), newest first; shields count as one. Returns how many ended. */
export function strip(b: Battle, u: Unit, count: number, shieldPts: number): number {
  let done = 0;
  while (done < count) {
    if (u.shield > 0) {
      const cut = Math.min(u.shield, shieldPts);
      u.shield -= cut;
      ev(b, { t: 'shield', to: u.id, n: -cut, shield: u.shield });
      done++;
      continue;
    }
    if (wardOff(b, u)) {
      done++;
      continue;
    }
    const f = [...u.fx].reverse().find((x) => STRIP.has(x.k) && !(x.hush && u.side === 0));
    if (!f) break;
    const slot = f.g?.split('.')[0] ?? '';
    // a sustained spell ends as a whole and gives its mana back; anything else loses the section that was hit
    const whole = u.kind === 'hero' && b.locked[slot] !== undefined;
    u.fx = u.fx.filter((x) => (whole ? !x.g?.startsWith(`${slot}.`) : f.g ? !x.g || groupOf(x.g) !== groupOf(f.g) : x !== f));
    if (whole) delete b.locked[slot];
    ev(b, { t: 'say', text: `${u.kind === 'hero' ? 'You lose' : `${u.name} loses`} ${f.name ?? fxName(f.k)}.` });
    done++;
  }
  return done;
}
export function cleanse(b: Battle, u: Unit, count: number): number {
  let done = 0;
  for (; done < count; done++) {
    const i = u.fx.findIndex((f) => isBad(f.k));
    if (i < 0) break;
    ev(b, { t: 'say', text: `You are no longer ${fxName(u.fx[i]!.k)}.` });
    u.fx.splice(i, 1);
  }
  return done;
}

export function heal(b: Battle, u: Unit, amount: number, fades = true): number {
  if (u.hp <= 0) return 0;
  let v = amount;
  if (u.kind === 'hero') {
    if (b.perks.includes('mender')) v *= 1.25;
    if (fades) v *= B.healFade ** b.heals++;
  }
  v = Math.min(u.max - u.hp, Math.round(v));
  if (v <= 0) return 0;
  u.hp += v;
  ev(b, { t: 'heal', to: u.id, n: v, hp: u.hp });
  return v;
}
export function addShield(b: Battle, u: Unit, amount: number): void {
  let v = Math.round(u.kind === 'hero' && b.perks.includes('mender') ? amount * 1.25 : amount);
  if (u.kind === 'hero') v = Math.min(v, Math.max(0, Math.round(u.max * 0.6) - u.shield));
  if (v <= 0 || u.hp <= 0) return;
  u.shield += v;
  ev(b, { t: 'shield', to: u.id, n: v, shield: u.shield });
}

export function gainMana(b: Battle, v: number): void {
  if (b.busy) b.bonusMana += v;
  else b.mana += v;
  ev(b, { t: 'mana', mana: b.mana, n: v });
}

export interface HitOpt {
  types: DmgType[];
  el?: ElId | null;
  from?: Unit;
  slot?: number;
  pierce?: number;
  ignoreShield?: boolean;
  worn?: boolean;
  crit?: number;
  critMul?: number;
  dot?: boolean;
  /** Already went through resistance once. */
  settled?: boolean;
  /** Skips sharing, sleep and other after-effects, so shared damage cannot loop. */
  plain?: boolean;
}

/** One hit: armor by constitution, then resistance, then shields, then health. */
export function damage(b: Battle, t: Unit, raw: number, o: HitOpt): { dealt: number; crit: boolean } {
  if (t.hp <= 0 || b.over) return { dealt: 0, crit: false };
  let v = raw;
  let crit = false;
  if (!o.dot && o.crit && chance(b, o.crit)) crit = true;
  if (!o.dot && !o.plain) {
    const i = t.fx.findIndex((f) => f.k === 'marked');
    if (i >= 0) {
      crit = true;
      v *= t.fx[i]!.n / B.crit;
      t.fx.splice(i, 1);
    }
  }
  if (crit) v *= B.crit + (o.critMul ?? 0);
  const before = v;
  if (!o.dot && !o.plain) {
    const a = armorOf(t) * (1 - (o.pierce ?? 0));
    const full = t.used < conOf(t) && !o.worn;
    v = Math.max(0, v - (full ? a : a * B.worn));
    t.used++;
  }
  const blocked = before - v;
  if (!o.settled) v *= 1 - Math.max(-1, Math.min(B.resCap, resOf(t) + typeRes(t, o.types)));
  const st = t.fx.findIndex((f) => f.k === 'stone');
  if (st >= 0 && !o.dot && !o.plain && v > 0) {
    const stone = t.fx[st]!;
    v *= 1 + stone.n;
    t.fx.splice(st, 1);
    // it still owes the turn it has not lost yet
    if (!stone.d?.from) addFx(b, t, { k: 'stun', n: 1, r: 2 });
    ev(b, { t: 'say', text: `${t.name} shatters!`, el: 'fossil' });
    ev(b, { t: 'boom', to: t.id, el: 'fossil', big: true });
  }
  if (!o.plain && t.side === 1 && has(t, 'linked') && foes(b).filter((x) => has(x, 'linked')).length < 2) v *= 1 + (getOp('glowtide', 'link')?.solo ?? 0);
  if (t.kind === 'hero') v *= 1 + Math.min(B.exposedMax, b.exposed);
  v = Math.round(v);
  const sleep = t.fx.find((f) => f.k === 'asleep');
  if (sleep && !o.plain) {
    sleep.n += v;
    ev(b, { t: 'hit', to: t.id, from: o.from?.id ?? 0, n: v, blocked: Math.round(blocked), crit, el: o.el ?? null, hp: t.hp, shield: t.shield, used: t.used, dot: !!o.dot, soaked: v });
    return { dealt: v, crit };
  }
  let soaked = 0;
  if (t.shield > 0 && !o.ignoreShield) {
    soaked = Math.min(t.shield, v);
    t.shield -= soaked;
  }
  const lost = Math.min(t.hp, v - soaked);
  t.hp -= lost;
  if (t.side === 1) {
    b.dealt += lost;
    if (v > b.best) b.best = v;
    if (o.slot !== undefined && o.slot >= 0) b.bySlot[o.slot] = (b.bySlot[o.slot] ?? 0) + lost;
  } else if (t.kind === 'hero') b.taken += lost;
  ev(b, { t: 'hit', to: t.id, from: o.from?.id ?? 0, n: v, blocked: Math.round(blocked), crit, el: o.el ?? null, hp: t.hp, shield: t.shield, used: t.used, dot: !!o.dot, soaked });
  if (!o.dot) t.lastType = o.types.length ? o.types[Math.floor(rand(b) * o.types.length)]! : 'plain';
  if (!o.plain && v > 0 && has(t, 'linked')) {
    const link = getOp('glowtide', 'link');
    for (const x of b.units) if (x !== t && x.side === t.side && x.hp > 0 && has(x, 'linked')) damage(b, x, v * (link?.pct ?? 0.5), { types: ['plain'], plain: true, el: 'glowtide', slot: o.slot });
  }
  if (t.hp <= 0) died(b, t);
  else onHurt(b, t, lost);
  if (t.kind === 'hero' && t.hp > 0) {
    if (t.hp < t.max / 2) poke(b, 'half');
    if (t.hp < t.max / 4) poke(b, 'low');
  }
  return { dealt: lost + soaked, crit };
}

/** Adds to a control meter (stagger, silence, charm, stone, sleep, delay). Fills at the foe's toughness, which grows. */
export function buildUp(b: Battle, t: Unit, k: string, amount: number): boolean {
  if (t.hp <= 0 || amount <= 0) return false;
  t.build[k] = (t.build[k] ?? 0) + amount;
  const need = needFor(t, k);
  if (t.build[k]! < need) return false;
  t.build[k] = 0;
  t.times[k] = (t.times[k] ?? 0) + 1;
  return true;
}
export function needFor(t: Unit, k: string): number {
  const any = Object.values(t.times).reduce((a, c) => a + c, 0);
  return t.tough * (1 + 0.45 * (t.times[k] ?? 0) + 0.2 * any);
}
