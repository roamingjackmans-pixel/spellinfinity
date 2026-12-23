// What each element effect does, by op. Elements (data/elements.ts) are lists of these with numbers.
import { B } from '../data/balance';
import type { DmgType } from '../data/bosses';
import { ELEMENT, type ElId, type OpId } from '../data/elements';
import { fireShots, landHit, makeUnit } from './cast';
import { chance, int, pick } from './rng';
import { nameOf } from './spell';
import { payout, wisp } from './battle';
import type { Battle, Cast, Fx, FxKey, Unit } from './types';
import { addFx, addShield, armorOf, boss, buildUp, canStrip, cleanse, damage, dropFx, ev, field, foes, gainMana, has, heal, hero, isBad, resOf, strip, typeRes } from './units';

export interface Hit {
  c: Cast;
  t: Unit;
  /** 1 = one Damage copy. */
  share: number;
  mult: number;
  types: DmgType[];
  pierce: number;
  worn: boolean;
  ignoreShield: boolean;
  sure: boolean;
  crit: number;
  bounces: number;
  /** It was marked before this hit, so this hit spent the mark. */
  wasMarked: boolean;
  dealt: number;
  /** Damage before armor, for effects sized by the hit. */
  raw: number;
}
type P = Record<string, number>;

interface OpDef {
  /** Before a hit lands: change it. */
  pre?: (b: Battle, h: Hit, p: P) => void;
  /** After a hit lands on a foe. */
  touch?: (b: Battle, h: Hit, p: P) => void;
  /** After the hit that kills a foe. */
  kill?: (b: Battle, h: Hit, p: P) => void;
  /** Once per cast of anything harmful or helpful. */
  cast?: (b: Battle, c: Cast, p: P, power: number) => void;
  /** When a buff or heal lands on you. */
  ally?: (b: Battle, c: Cast, u: Unit, p: P, power: number, r: number, g: string) => void;
}

const SPECIAL_FLIP: Partial<Record<FxKey, FxKey>> = { might: 'weak', weak: 'might', fort: 'brittle', brittle: 'fort', resist: 'frail', frail: 'resist', regen: 'burn', burn: 'regen', evade: 'clumsy', clumsy: 'evade', temper: 'frail', blind: 'focus', focus: 'blind', slowed: 'evade', thorns: 'marked' };
function flipFx(b: Battle, u: Unit, bad: boolean): number {
  let k = 0;
  for (const f of u.fx) {
    const to = SPECIAL_FLIP[f.k];
    if (!to || isBad(f.k) !== bad) continue;
    const v: Fx = { k: to, n: to === 'evade' ? 0.15 : to === 'marked' ? B.crit : to === 'focus' ? 0.2 : f.n, r: Math.max(2, Math.min(f.r, 4)), el: 'eclipse' };
    Object.assign(f, { g: undefined, d: undefined }, v);
    ev(b, { t: 'fx', to: u.id, k: to, n: v.n, r: v.r, good: !isBad(to), text: `flipped: ${to}` });
    k++;
  }
  return k;
}

const raw = (h: Hit): number => h.raw;
/** Rounds an effect needs to reach this foe's next turn. */
const thisTurn = (t: Unit): number => (t.cd.acted ? 2 : 1);

export const OPS: Record<OpId, OpDef> = {
  burn: { touch: (b, h, p) => void addFx(b, h.t, { k: 'burn', n: (raw(h) * p.pct!) / p.r!, r: p.r!, el: h.c.el, d: { slot: h.c.slot } }) },
  slow: { touch: (b, h, p) => void addFx(b, h.t, { k: 'slowed', n: 1, r: p.r! }) },
  mend: { ally: (b, _c, u, p, power) => void heal(b, u, power * p.pct!, false) },
  reach: {},
  push: {
    touch: (b, h, p) => void addFx(b, h.t, { k: 'pushed', n: p.n!, r: thisTurn(h.t) }),
    ally: (b, _c, u, p, _w, r, g) => void addFx(b, u, { k: 'evade', n: p.eva!, r, g }, true),
  },
  stagger: { touch: (b, h, p) => stagger(b, h.t, h.share * 100 * p.k!) },
  tough: {},
  strip: {
    pre: (_b, h, p) => {
      if (h.t.shield <= 0 && !h.t.fx.some((f) => canStrip(f.k))) h.mult *= 1 + p.bare!;
    },
    touch: (b, h, p) => {
      if (h.t.hp <= 0 || h.c.once.includes(h.t.id)) return;
      h.c.once.push(h.t.id);
      strip(b, h.t, p.n!, Math.max(40, raw(h) * p.shield!));
    },
    ally: (b, _c, u) => void cleanse(b, u, 1),
  },
  mark: {
    touch: (b, h, p) => {
      dropFx(h.t, 'hidden');
      if (!h.wasMarked) addFx(b, h.t, { k: 'marked', n: p.crit!, r: 3 }, true);
    },
    ally: (b, _c, u, _p, _w, r, g) => void addFx(b, u, { k: 'focus', n: 0.12, r, g }, true),
  },
  drain: { touch: (b, h, p) => void heal(b, hero(b), h.dealt * p.pct!, false) },
  blast: {
    touch: (_b, h, p) => {
      const e = h.c.blasts.find((x) => x.u === h.t.id);
      if (e) e.raw += raw(h) * p.pct!;
      else h.c.blasts.push({ u: h.t.id, raw: raw(h) * p.pct! });
    },
  },
  pierce: { pre: (_b, h, p) => void (h.pierce = Math.max(h.pierce, p.pct!)) },
  again: {},
  aura: {
    cast: (b, c, p, power) => {
      if (power > 0) for (const f of foes(b)) addFx(b, f, { k: 'burn', n: (power * p.pct!) / 2, r: 2, el: 'star', d: { slot: c.slot } }, true);
    },
    ally: (b, _c, u, p, power, r, g) => void addFx(b, u, { k: 'aura', n: Math.max(8, power * p.pct! * 0.5), r, g }, true),
  },
  breath: {
    touch: (b, h, p) => {
      if (h.bounces < 4 && chance(b, p.ch!)) landHit(b, h.c, h.t, h.share * p.pct!, { bounces: h.bounces + 1, sure: true });
    },
    ally: (b, _c, u, _p, power, _r, g) => void addFx(b, u, { k: 'regen', n: Math.max(5, power * 0.15), r: 3, g, el: 'breath' }, true),
  },
  adapt: {
    pre: (_b, h, p) => {
      const all: DmgType[] = ['fire', 'water', 'air', 'earth', 'void', 'light', 'plain'];
      h.types = [all.reduce((a, c) => (typeRes(h.t, [c]) < typeRes(h.t, [a]) ? c : a))];
      h.mult *= 1 + p.pct!;
    },
    ally: (b, _c, u, p, _w, r, g) => void addFx(b, u, { k: 'typeres', n: p.res!, r, g, d: { type: u.lastType ?? 'plain' } }, true),
  },
  blind: {
    touch: (b, h, p) => void addFx(b, h.t, { k: 'blind', n: p.n!, r: p.r! }),
    ally: (b, _c, u, _p, _w, r, g) => void addFx(b, u, { k: 'evade', n: 0.12, r, g }, true),
  },
  mirror: {},
  echo: {
    touch: (b, h, p) => {
      if (h.c.copy || h.bounces >= p.n!) return;
      const others = foes(b).filter((x) => x !== h.t);
      if (others.length) landHit(b, h.c, pick(b, others), h.share * p.pct!, { bounces: h.bounces + 1, sure: true });
      else if (!h.bounces && h.t.hp > 0) landHit(b, h.c, h.t, h.share * p.solo!, { bounces: 9, sure: true });
    },
    ally: (b, c, u, _p, power) => {
      if (power > 0 && !c.copy) for (const f of field(b)) heal(b, f, power * 0.6);
      void u;
    },
  },
  silence: {
    touch: (b, h, p) => {
      if (buildUp(b, h.t, 'silence', h.share * 100 * p.k!)) addFx(b, h.t, { k: 'silenced', n: 1, r: p.r! });
    },
    ally: (b, _c, u, _p, _w, r, g) => void addFx(b, u, { k: 'steady', n: 0.2, r, g }, true),
  },
  ribbon: {
    touch: (b, h, p) => addShield(b, hero(b), raw(h) * p.pct!),
    ally: (b, _c, u, p, power) => addShield(b, u, Math.max(12, power * p.pct!)),
  },
  pull: {
    pre: (b, h, p) => {
      if (foes(b).length < 2) h.mult *= 1 + p.solo!;
    },
    touch: (b, h, p) => {
      if (h.t.far) (h.t.far = false), ev(b, { t: 'row', u: h.t.id, far: false });
      for (const f of foes(b)) {
        if (f === h.t) continue;
        if (f.far) (f.far = false), ev(b, { t: 'row', u: f.id, far: false });
        damage(b, f, raw(h) * p.pct!, { types: h.types, el: h.c.el, slot: h.c.slot });
      }
    },
    ally: (b, _c, u, _p, _w, r, g) => void addFx(b, u, { k: 'con', n: 1, r, g }, true),
  },
  grow: { pre: (b, h, p) => void (h.mult *= growth(b, p)) },
  ambush: {
    pre: (b, h, p) => {
      if (!b.ambushed.includes(h.c.slot)) {
        b.ambushed.push(h.c.slot);
        h.mult *= 1 + p.pct!;
        h.sure = true;
      }
    },
    ally: (b, _c, u, p, _w, r, g) => void addFx(b, u, { k: 'hidden', n: p.eva!, r, g }, true),
  },
  combo: {
    pre: (b, h, p) => void (h.mult *= 1 + Math.min(p.cap!, b.combo * p.step!)),
    touch: (b) => void b.combo++,
    ally: (b, _c, u, p, _w, r, g) => void addFx(b, u, { k: 'might', n: Math.min(p.cap!, b.combo * p.step!) * 0.4 + 0.05, r, g }, true),
  },
  pour: {},
  oath: {
    pre: (b, h, p) => {
      if (!b.sworn || !b.units.some((u) => u.id === b.sworn && u.hp > 0)) {
        b.sworn = h.t.id;
        addFx(b, h.t, { k: 'sworn', n: B.power * h.share * p.burn!, r: 999 });
      }
      if (b.sworn === h.t.id) {
        h.mult *= 1 + p.up!;
        const f = h.t.fx.find((x) => x.k === 'sworn');
        if (f) f.n = Math.min(60, Math.max(f.n, B.power * h.share * p.burn! * 2.5));
      } else h.mult *= 1 - p.down!;
    },
    ally: (b, _c, u, _p, _w, r, g) => void addFx(b, u, { k: 'thorns', n: 0.2, r, g }, true),
  },
  decoy: {
    cast: (b, c, p) => {
      if (!c.copy && !c.lasting && b.decoys < p.max!) {
        b.decoys++;
        ev(b, { t: 'say', text: 'A false copy of you steps out of the heat.', el: 'mirage' });
      }
    },
  },
  toll: {
    touch: (b, h, p) => {
      if (++b.touches % p.every! === 0) toll(b, h.c.slot);
    },
    ally: (b, _c, u, _p, _w, r, g) => void addFx(b, u, { k: 'toll', n: 1, r, g }, true),
  },
  wisp: {
    touch: (b, h, p) => void addFx(b, h.t, { k: 'wisp', n: p.dmg! * Math.min(2, 0.6 + h.share * 0.4), r: p.r!, el: h.c.el, d: { slot: h.c.slot, from: h.t.hp } }, true),
    kill: (b, h, p) => {
      if (!has(h.t, 'wisp')) wisp(b, p.dmg! * Math.min(2, 0.6 + h.share * 0.4), h.c.slot);
    },
  },
  wish: {
    pre: (b, h, p) => {
      if (!chance(b, p.ch!)) return;
      const k = int(b, 10);
      if (k < 6) (h.mult *= 2), ev(b, { t: 'say', text: 'A wish comes true: double damage!', el: 'wish' });
      else if (k < 9) {
        const m = Math.min(25, Math.round((b.costs[h.c.slot] ?? 20) * 0.6));
        ev(b, { t: 'say', text: 'A wish comes true: your mana returns!', el: 'wish' });
        gainMana(b, m);
      } else {
        ev(b, { t: 'say', text: 'A wish comes true: you are healed!', el: 'wish' });
        heal(b, hero(b), hero(b).max * 0.4, false);
      }
    },
    ally: (b, _c, u, p, power) => {
      if (chance(b, p.ch! * 1.5)) heal(b, u, power + 20, false), ev(b, { t: 'say', text: 'A wish comes true: twice the healing!', el: 'wish' });
    },
  },
  meteor: { ally: (b, _c, u, _p, _w, r, g) => void addFx(b, u, { k: 'fort', n: 8, r, g }, true) },
  gold: {
    touch: (b, h, p) => {
      addFx(b, h.t, { k: 'gilded', n: p.mana!, r: p.r!, d: { from: Math.ceil((h.t.hp / h.t.max) * 10) } }, has(h.t, 'gilded'));
      b.gold += 1;
    },
    kill: (b, h, p) => {
      if (!has(h.t, 'gilded')) payout(b, p.kill!, 6);
    },
    ally: (b, _c, u, _p, _w, r, g) => void addFx(b, u, { k: 'mana', n: 5, r, g }, true),
  },
  flip: {
    touch: (b, h, p) => {
      if (h.t.hp <= 0 || h.c.once.includes(h.t.id)) return;
      h.c.once.push(h.t.id);
      if (!flipFx(b, h.t, false)) addFx(b, h.t, { k: 'weak', n: p.weak!, r: thisTurn(h.t) });
    },
    ally: (b, _c, u) => void flipFx(b, u, true),
  },
  awaken: {},
  charm: {
    touch: (b, h, p) => {
      if (buildUp(b, h.t, 'charm', h.share * 100 * p.k!)) addFx(b, h.t, { k: 'charmed', n: 1, r: 2 });
    },
    ally: (b, _c, u, _p, _w, r, g) => void addFx(b, u, { k: 'lead', n: 0.25, r, g }, true),
  },
  link: {
    touch: (b, h, p) => void addFx(b, h.t, { k: 'linked', n: 1, r: p.r! }, has(h.t, 'linked')),
    ally: (b, _c, _u, p, power) => {
      for (const f of field(b)) heal(b, f, Math.max(15, power * p.pct!));
    },
  },
  fossil: {
    touch: (b, h, p) => {
      if (!has(h.t, 'stone') && buildUp(b, h.t, 'stone', h.share * 100 * p.k!)) addFx(b, h.t, { k: 'stone', n: p.pct!, r: 2 });
    },
    ally: (b, _c, u, _p, _w, r, g) => void addFx(b, u, { k: 'fort', n: 10, r, g }, true),
  },
  sprout: {
    touch: (b, _h, p) => void (b.growth = Math.min(p.max!, b.growth + p.n!)),
    ally: (b, _c, _u, p) => void (b.growth = Math.min(p.max!, b.growth + p.n! * 2)),
  },
  dream: {
    touch: (b, h, p) => {
      if (!has(h.t, 'asleep') && buildUp(b, h.t, 'sleep', h.share * 100 * p.k!)) addFx(b, h.t, { k: 'asleep', n: 0, r: thisTurn(h.t) });
    },
    ally: (b, _c, u, _p, power, _r, g) => void addFx(b, u, { k: 'regen', n: Math.max(6, power * 0.15), r: 3, g, el: 'dream' }, true),
  },
  lift: {
    touch: (b, h, p) => {
      const e = b.lifted.find((x) => x.u === h.t.id);
      if (e) e.raw += raw(h) * p.pct!;
      else b.lifted.push({ u: h.t.id, raw: raw(h) * p.pct!, el: h.c.el }), addFx(b, h.t, { k: 'lifted', n: 1, r: 1 });
      stagger(b, h.t, h.share * 100 * p.k!);
    },
    ally: (b, _c, u, p, _w, r, g) => void addFx(b, u, { k: 'float', n: p.eva!, r, g }, true),
  },
  seeds: {
    ally: (b, _c, u, _p, power, _r, g) => {
      if (power > 0) addFx(b, u, { k: 'regen', n: power * 0.2, r: 2, g, el: 'dandelion' }, true);
    },
  },
  phase: {
    pre: (_b, h) => {
      h.worn = h.sure = h.ignoreShield = true;
    },
    ally: (b, _c, u, p, _w, r, g) => void addFx(b, u, { k: 'phase', n: p.melee!, r, g }, true),
  },
  delay: {
    cast: (b, c, p) => {
      // once per spell; what a turret or creature does later brings a little more
      if (!c.copy && !c.idx) b.timeMana = Math.min(p.cap!, b.timeMana + (c.from === 1 ? p.mana! : 2));
    },
    touch: (b, h, p) => {
      if (buildUp(b, h.t, 'delay', h.share * 100 * p.k!)) {
        addFx(b, h.t, { k: 'stun', n: 1, r: 2 });
        h.t.loopAt = Math.max(0, h.t.loopAt - 1);
        ev(b, { t: 'say', text: `${h.t.name} falls behind.`, el: 'time' });
      }
    },
  },
};

export function growth(b: Battle, p: P, extra = 0): number {
  return Math.min(p.cap!, p.base! + p.per! * (b.round - 1 + extra));
}
export function stagger(b: Battle, t: Unit, amount: number): void {
  if (buildUp(b, t, 'stagger', amount)) addFx(b, t, { k: 'stun', n: 1, r: 2 });
}
export function toll(b: Battle, slot: number): void {
  const p = ELEMENT.bell.ops[0] as unknown as P;
  ev(b, { t: 'say', text: 'The bell tolls.', el: 'bell' });
  for (const f of foes(b)) {
    ev(b, { t: 'boom', to: f.id, el: 'bell', big: false });
    damage(b, f, p.dmg!, { types: ['plain'], el: 'bell', slot, pierce: 0.5 });
    stagger(b, f, p.k!);
  }
}

export const opsOf = (el: ElId | null): { def: OpDef; p: P }[] => (el ? ELEMENT[el].ops.map((o) => ({ def: OPS[o.op], p: o as unknown as P })) : []);
export const param = (el: ElId | null, op: OpId): P | undefined => (el ? (ELEMENT[el].ops.find((o) => o.op === op) as unknown as P | undefined) : undefined);

/** Blessings an element adds to anything helpful you cast on yourself. */
export function blessAlly(b: Battle, c: Cast, u: Unit, power: number, r: number, g: string): void {
  // its own group, so it adds to the Skill cards instead of replacing them
  const own = `${g}.el`;
  for (const { def, p } of opsOf(c.el)) def.ally?.(b, c, u, p, power, r, own);
  const sp = b.spells[c.slot];
  for (const f of u.fx) if (f.g === own) (f.hush = c.hush), (f.name = sp ? nameOf(sp) : 'a spell'), (f.el ??= c.el);
}
export function castOps(b: Battle, c: Cast, power: number): void {
  for (const { def, p } of opsOf(c.el)) def.cast?.(b, c, p, power);
}

/** Endings: blasts, the backward run, reflections, seeds and awakened copies, after a volley of shots. */
export function endVolley(b: Battle, c: Cast, target: Unit, shots: { t: number; share: number }[]): void {
  if (c.copy) return;
  const total = shots.reduce((a, s) => a + s.share, 0);
  if (!total) return;
  const copy = (): Cast => ({ ...c, copy: true, next: [], blasts: [], once: [] });
  const mir = param(c.el, 'mirror');
  if (mir) {
    const cc = copy();
    for (const s of shots) {
      const others = foes(b).filter((x) => x.id !== s.t);
      const t = others.length ? pick(b, others) : foes(b)[0];
      if (t) landHit(b, cc, t, s.share * mir.pct!, { sure: true });
    }
  }
  const again = param(c.el, 'again');
  if (again && !c.lasting) {
    const cc = copy();
    ev(b, { t: 'say', text: 'It runs backward.', el: 'ghostflame' });
    fireShots(b, cc, [...shots].reverse().map((s) => ({ t: s.t, share: s.share * again.pct! })), target);
  }
  const seeds = param(c.el, 'seeds');
  if (seeds && !c.lasting) {
    const cc = copy();
    for (let i = 0; i < seeds.n!; i++) {
      const fs = foes(b);
      if (fs.length) landHit(b, cc, pick(b, fs), total * seeds.pct!, { sure: true });
    }
  }
  const aw = param(c.el, 'awaken');
  if (aw && !c.lasting && b.awake.length < aw.max!) {
    b.awake.push({ c: copy(), shots: shots.map((s) => s.share * aw.pct!), to: target.id, heal: 0, r: aw.r! });
    ev(b, { t: 'say', text: 'The spell gets up and looks around.', el: 'awakening' });
  }
  blastAll(b, c);
}
/** The blasts a spell left on whoever it touched. One goes off even where the foe has already fallen. */
export function blastAll(b: Battle, c: Cast): void {
  const list = c.blasts.filter((x) => x.raw > 0);
  c.blasts = [];
  for (const x of list) {
    const at = foes(b).find((u) => u.id === x.u) ?? foes(b)[0];
    if (!at) return;
    ev(b, { t: 'boom', to: at.id, el: c.el, big: true });
    for (const f of foes(b)) damage(b, f, f.id === x.u ? x.raw : x.raw * 0.5, { types: ELEMENT[c.el!].of, el: c.el, slot: c.slot });
  }
}

/** Small extra creatures or turrets when something Dandelion-made ends. */
export function scatter(b: Battle, u: Unit): void {
  const p = param(u.p?.el ?? null, 'seeds');
  if (!p || !u.p || u.p.small || u.kind === 'trap' || u.kind === 'altar' || u.kind === 'wall') return;
  for (let i = 0; i < 2 && field(b).length < B.fieldMax; i++) {
    const x = makeUnit(b, u.kind, `Little ${u.name}`, u.key, Math.max(10, u.max * 0.25), 1, { ...u.p, small: true, share: u.p.share * 0.4, heal: u.p.heal * 0.4, next: [], lives: 0, age: 0, grown: 0 });
    b.units.push(x);
    ev(b, { t: 'spawn', unit: structuredClone(x) });
  }
}
export { armorOf, boss, resOf };
