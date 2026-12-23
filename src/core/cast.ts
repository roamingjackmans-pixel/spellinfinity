// Turning cards into effects: shots, buffs, walls, traps, turrets, altars and creatures.
import { B } from '../data/balance';
import type { DmgType } from '../data/bosses';
import type { Skill } from '../data/cards';
import { ELEMENT, type ElId, type Split } from '../data/elements';
import { blastAll, blessAlly, castOps, endVolley, growth, opsOf, param, scatter, stagger, toll, type Hit } from './ops';
import { ended, poke } from './battle';
import { chance, int, pick } from './rng';
import { carrierOf, elementOf, isHarmful, n, nameOf, skillsOf, type Section } from './spell';
import type { Battle, Cast, Fx, FxKey, Persist, Unit, UnitKind } from './types';
import { addFx, addShield, cleanse, damage, ev, evaOf, field, foes, groupOf, has, heal, hero, mightOf, strip, sum, unit } from './units';

export const typesOf = (el: ElId | null): DmgType[] => (el ? [...ELEMENT[el].of] : ['plain']);

export function makeCast(b: Battle, slot: number, el: ElId | null, o: Partial<Cast> = {}): Cast {
  return { slot, el, pow: b.perks.includes('power') ? 1.12 : 1, hush: 0, from: 1, copy: false, lasting: false, next: [], idx: 0, blasts: [], once: [], pierce: 0, sure: false, wave: false, crit: 0, leech: 0, speed: 1, ...o };
}

export function makeUnit(b: Battle, kind: UnitKind, name: string, key: string, hp: number, ttl: number, p?: Persist): Unit {
  const h = Math.round(hp);
  return { id: b.nextId++, side: 0, kind, key, name, hp: h, max: h, shield: 0, armor: 0, res: 0, resT: {}, con: 1, used: 0, eva: 0, crit: 0, far: false, tough: 60, fx: [], build: {}, times: {}, ttl, ...(p ? { p } : {}), loopAt: 0, phase: 0, cd: {}, next: null, lastType: null };
}

interface LandOpt {
  bounces?: number;
  sure?: boolean;
  /** Already fell from the sky. */
  fell?: boolean;
  /** Damage over this many rounds instead of now. */
  dot?: number;
  /** Close enough for the foe's spikes to reach you. */
  melee?: boolean;
  /** Carries touch effects at this share without damage. */
  soft?: boolean;
  sec?: Section;
}

export function landHit(b: Battle, c: Cast, t: Unit, share: number, o: LandOpt = {}): void {
  if (t.hp <= 0 || b.over || b.depth > 24) return;
  if (param(c.el, 'meteor') && !o.fell && !o.soft && share > 0) {
    // Break, Read and penalties ride on the first rock only
    const first = !c.once.includes(-t.id);
    if (first) c.once.push(-t.id);
    b.falling.push({ c: { ...c, blasts: [], once: [] }, to: t.id, share, meteor: true, ...(first && o.sec ? { sec: o.sec } : {}), ...(o.dot ? { dot: o.dot } : {}) });
    c.next = [];
    return;
  }
  b.depth++;
  const me = hero(b);
  const h: Hit = { c, t, share, mult: 1, types: typesOf(c.el), pierce: c.pierce, worn: false, ignoreShield: false, sure: c.sure || !!o.sure || !!o.fell, crit: me.crit + sum(me, 'focus') + c.crit, bounces: o.bounces ?? 0, wasMarked: has(t, 'marked'), dealt: 0, raw: 0 };
  const ops = opsOf(c.el);
  for (const { def, p } of ops) def.pre?.(b, h, p);
  if (!h.sure && chance(b, evaOf(t) * 0.5 ** (c.speed - 1))) {
    ev(b, { t: 'miss', to: t.id, why: 'dodged' });
    b.depth--;
    return;
  }
  h.raw = share * B.power * c.pow * h.mult * mightOf(me);
  if (o.dot) addFx(b, t, { k: 'burn', n: h.raw * B.dotShare, r: o.dot, el: c.el, d: { slot: c.slot } });
  else if (!o.soft && h.raw > 0) h.dealt = damage(b, t, h.raw, { types: h.types, el: c.el, from: me, slot: c.slot, pierce: h.pierce, worn: h.worn, ignoreShield: h.ignoreShield, crit: h.crit, critMul: sum(me, 'keen') }).dealt;
  if (o.sec) sectionTouch(b, c, t, o.sec);
  const killed = t.hp <= 0 && h.dealt > 0;
  if (t.hp > 0 || killed) for (const { def, p } of ops) def.touch?.(b, h, p);
  if (killed && t.kind !== 'boss') for (const { def, p } of ops) def.kill?.(b, h, p);
  const spikes = o.melee ? sum(t, 'thorns') : 0;
  if (spikes && h.dealt) damage(b, me, h.dealt * spikes, { types: ['plain'], plain: true, from: t });
  if (c.leech && h.dealt) heal(b, me, h.dealt * c.leech, false);
  if (c.next.length) {
    const [nx, ...rest] = c.next;
    c.next = [];
    resolve(b, { ...c, el: c.nextEl !== undefined ? c.nextEl : c.el, pow: c.nextPow ?? c.pow, nextEl: undefined, nextPow: undefined, next: [], blasts: [], once: [], copy: false, lasting: false, pierce: 0, sure: false, wave: false, speed: 1, idx: c.idx + 1 }, nx!, rest, t.hp > 0 ? t : null, true);
  }
  b.depth--;
}

/** Skill penalties, Break and Read when a harmful spell lands. */
function sectionTouch(b: Battle, c: Cast, t: Unit, s: Section): void {
  // several shots of one spell still break only once per foe
  const brk = c.once.includes(-t.id) ? 0 : n(s, 'break');
  if (brk) c.once.push(-t.id), strip(b, t, brk, B.breakShield);
  if (n(s, 'read')) reveal(b, n(s, 'read'));
  if (!n(s, 'damage')) {
    if (n(s, 'time') && !n(s, 'protection')) addFx(b, t, { k: 'weak', n: B.hindrance * n(s, 'time'), r: B.rounds });
    return;
  }
  const r = B.rounds + n(s, 'time') * B.timeRounds + (param(c.el, 'tough')?.r ?? 0);
  const H = B.hinder;
  for (const sk of skillsOf(s)) {
    const put = (k: FxKey, v: number): void => void addFx(b, t, { k, n: v, r, g: `foe${c.slot}.${sk}` });
    const q = n(s, sk);
    if (sk === 'weapon') put('weak', H.weapon * q);
    else if (sk === 'command') put('hushed', H.command * q);
    else if (sk === 'armor') put('brittle', H.armor * q);
    else if (sk === 'stamina') put('worn', H.stamina * q);
    else if (sk === 'wellspring') put('frail', H.wellspring * q);
    else if (sk === 'precision') put('blind', H.precision * q);
    else if (sk === 'reinforce') {
      t.shield = Math.max(0, t.shield - H.reinforce * q * 3);
      ev(b, { t: 'shield', to: t.id, n: 0, shield: t.shield });
      put('brittle', H.reinforce * q * 0.5);
    } else {
      put('clumsy', H.dodge * q);
      put('slowed', 1);
    }
  }
}
export function reveal(b: Battle, copies: number): void {
  // read while the foes are already moving, it tells you about the round after
  b.shown = Math.max(b.shown, b.round + copies - 1 + (b.busy ? 1 : 0));
  b.scanned = true;
  ev(b, { t: 'say', text: 'You read the foe: its next move is clear.' });
}

function another(b: Battle, t: Unit): Unit | null {
  const o = foes(b).filter((x) => x !== t);
  return o.length ? pick(b, o) : null;
}

/** Fires a list of shots one by one, with Ricochet bounces. Shots at the fallen find someone else. */
export function fireShots(b: Battle, c: Cast, list: { t: number; share: number }[], target: Unit, ric = 0, o: LandOpt = {}): void {
  for (const s of list) {
    let t = unit(b, s.t);
    if (!t || t.hp <= 0) t = target.hp > 0 ? target : foes(b)[0];
    if (!t || b.over) return;
    ev(b, { t: 'shot', from: c.from, to: t.id, el: c.el, form: 'missile', w: s.share });
    landHit(b, c, t, s.share, o);
    let cur = t;
    let share = s.share;
    for (let i = 0; i < ric; i++) {
      const x = another(b, cur);
      share *= x ? B.bounceShare : B.bounceSolo;
      const to = x ?? cur;
      if (to.hp <= 0) break;
      ev(b, { t: 'shot', from: cur.id, to: to.id, el: c.el, form: 'missile', w: share });
      landHit(b, c, to, share, { ...o, sure: true, bounces: 5 });
      cur = to;
    }
  }
}

/** What an element's way of splitting adds to every shot. Once per volley. */
function splitPerks(c: Cast): void {
  const sp = c.el ? ELEMENT[c.el].split : PLAIN;
  if (sp.sure) c.sure = true;
  c.crit += sp.crit ?? 0;
  c.pierce = Math.max(c.pierce, sp.pierce ?? 0);
  c.leech += sp.heal ?? 0;
}

const PLAIN: Split = { name: 'Shots', text: '', w: [1], to: 'focus' };
export function splitShots(b: Battle, c: Cast, share: number, copies: number, target: Unit): { now: { t: number; share: number }[]; late: { t: number; share: number }[] } {
  const sp = c.el ? ELEMENT[c.el].split : PLAIN;
  const count = 1 + 2 * copies + (sp.extra ?? 0);
  const fs = foes(b);
  const start = Math.max(0, fs.indexOf(target));
  const shots = Array.from({ length: count }, (_v, i) => {
    const w = sp.w[i % sp.w.length]!;
    const t = sp.to === 'focus' ? target : sp.to === 'fan' ? fs[(start + i) % fs.length]! : fs[int(b, fs.length)]!;
    return { t: t.id, share: share * B.shotShare * w };
  });
  const cut = sp.late ? Math.ceil(count / 2) : count;
  return { now: shots.slice(0, cut), late: shots.slice(cut) };
}

/** Plays one section of a spell. */
export function resolve(b: Battle, c: Cast, s: Section, rest: Section[], target: Unit | null, chained: boolean): void {
  if (b.over || b.depth > 24) return;
  c.next = rest;
  const kind = carrierOf(s);
  if (!kind) return;
  if (kind === 'self') return selfCast(b, c, s, hero(b), chained ? 'chain' : 'self');
  if (kind === 'wall' || kind === 'trap' || kind === 'summon' || kind === 'altar' || kind === 'turret') return place(b, c, s, kind);
  if (!isHarmful(s)) {
    const next = c.next;
    c.next = [];
    if (kind === 'area') {
      selfCast(b, c, s, hero(b), 'area');
      for (const f of field(b)) allyBuff(b, f, s);
    } else selfCast(b, c, s, hero(b), 'self');
    if (next.length) resolve(b, { ...c, idx: c.idx + 1, blasts: [], once: [] }, next[0]!, next.slice(1), target, true);
    return;
  }
  const d = n(s, 'damage'), t = n(s, 'time'), k = n(s, kind);
  const reach = !!param(c.el, 'reach') || chained || kind === 'missile' || (kind === 'area' && k > 1);
  const can = foes(b).filter((f) => reach || !f.far);
  const main = target && can.includes(target) ? target : can[0];
  if (!main) {
    ev(b, { t: 'say', text: 'It reaches nobody.' });
    return;
  }
  const area = kind === 'area';
  if (kind === 'touch' && !param(c.el, 'reach') && !chained && !c.copy) b.exposed += B.exposed;
  if (area) c.sure = true;
  if (kind === 'missile') c.speed = k;
  if (n(s, 'homing')) c.sure = true;
  const skills = skillsOf(s).length > 0;
  const hurts = d > 0 && !skills;
  let share = hurts ? d * (area ? B.areaShare * (1 + B.areaMore * (k - 1)) : 1) : 0.4 + 0.1 * d;
  if (d && n(s, 'protection')) c.leech += 0.5;
  let targets = area ? can : kind === 'touch' ? [main, ...can.filter((f) => f !== main)].slice(0, k) : [main];
  if (c.wave && !area) {
    targets = [main, ...foes(b).filter((f) => f !== main)];
    if (targets.length > 1) share *= 0.6;
  }
  if (n(s, 'spray')) splitPerks(c);
  const o: LandOpt = { sec: s, ...(kind === 'touch' && !param(c.el, 'reach') ? { melee: true } : {}), ...(hurts ? (t && !n(s, 'protection') ? { dot: B.dotRounds * t } : {}) : { soft: true }) };
  castOps(b, c, hurts ? share * B.power * c.pow : 0);
  const all: { t: number; share: number }[] = [];
  const late: { t: number; share: number }[] = [];
  for (const x of targets) {
    if (n(s, 'spray')) {
      const sp = splitShots(b, c, share, n(s, 'spray'), x);
      all.push(...sp.now);
      late.push(...sp.late);
    } else all.push({ t: x.id, share });
  }
  if (area) {
    for (const x of all) {
      const u = unit(b, x.t);
      if (u) ev(b, { t: 'shot', from: chained ? main.id : c.from, to: u.id, el: c.el, form: 'area', w: x.share }), landHit(b, c, u, x.share, o);
    }
  } else fireShots(b, c, all, main, n(s, 'ricochet'), o);
  for (const x of late) b.falling.push({ c: { ...c, next: [], blasts: [], once: [...c.once] }, to: x.t, share: x.share, meteor: false, sec: s, ...(o.dot ? { dot: o.dot } : {}), ...(o.soft ? { soft: true } : {}) });
  if (hurts) endVolley(b, c, main, all);
}

/** A buff on one of your creatures or buildings. */
function allyBuff(b: Battle, u: Unit, s: Section): void {
  const r = B.rounds + n(s, 'time') * B.timeRounds;
  const p = n(s, 'protection'), t = n(s, 'time');
  if (p && t && !skillsOf(s).length) addFx(b, u, n(s, 'damage') ? { k: 'thorns', n: B.reflect * n(s, 'damage'), r } : { k: 'resist', n: B.resist * p, r });
  else if (p) heal(b, u, p * B.power * 0.6);
  if (n(s, 'weapon')) addFx(b, u, { k: 'might', n: B.skill.weapon * n(s, 'weapon'), r });
  if (n(s, 'armor')) addFx(b, u, { k: 'fort', n: B.skill.armor * n(s, 'armor'), r });
  if (n(s, 'dodge')) addFx(b, u, { k: 'evade', n: B.skill.dodge * n(s, 'dodge'), r });
}

export function selfCast(b: Battle, c: Cast, s: Section, u: Unit, how: 'self' | 'area' | 'chain' | 'altar'): void {
  const sp = b.spells[c.slot];
  const sustain = !!sp?.whole.sustain;
  const g = `${c.slot}.${c.idx}`;
  const d = n(s, 'damage'), p = n(s, 'protection'), t = n(s, 'time');
  const grow = param(c.el, 'grow');
  const mir = param(c.el, 'mirror');
  const full = (grow ? growth(b, grow) : 1) * (mir ? 1 + mir.buff! : 1);
  const m = full * (how === 'area' ? 0.9 : 1);
  const r = sustain ? 999 : B.rounds + t * B.timeRounds + (param(c.el, 'tough')?.r ?? 0);
  const name = sp ? nameOf(sp) : 'a spell';
  const skills = skillsOf(s);
  u.fx = u.fx.filter((f) => !f.g || groupOf(f.g) !== g);
  // every Skill card keeps its own effect, so two cards that share one add up
  let from = '';
  const put = (k: FxKey, v: number, d2?: Fx['d']): void => void addFx(b, u, { k, n: v, r, g: `${g}${from}`, name, el: c.el, hush: c.hush, ...(d2 ? { d: d2 } : {}) });
  const S = B.skill;
  let power = 0;
  for (const k of skills) {
    const q = n(s, k) * m;
    power += n(s, k) * 14;
    from = `.${k}`;
    applySkill(k, q);
  }
  from = '';
  function applySkill(k: Skill, q: number): void {
    const foe = unit(b, b.focus) ?? foes(b)[0];
    if (k === 'weapon') {
      put('weapon', S.weapon * q, { extra: d * B.weaponDamage * 2 * m * c.pow, spray: n(s, 'spray'), ric: n(s, 'ricochet'), homing: n(s, 'homing'), next: c.next, slot: c.slot, from: c.idx });
      c.next = [];
      if (p) put('parry', p);
    } else if (k === 'armor') {
      put('fort', S.armor * q);
      if (d) put('thorns', B.thorns * d * m);
      if (p) addShield(b, u, p * B.power * m * c.pow);
      if (n(s, 'ricochet')) put('deflect', Math.min(0.9, 0.3 * n(s, 'ricochet')));
      if (c.next.length) put('hook', 1, { next: c.next, slot: c.slot, from: c.idx });
      c.next = [];
    } else if (k === 'stamina') {
      put('con', Math.max(1, Math.round(S.stamina * q)));
      if (d) put('weapon', 0, { extra: d * B.weaponDamage * 2 * m * c.pow, slot: c.slot });
      if (p) put('regen', B.bodyRegen * p * m);
    } else if (k === 'wellspring') {
      put('mana', Math.round(S.wellspring * q));
      if (d && foe) stagger(b, foe, 45 * d);
      if (p) addFx(b, u, { k: 'ward', n: p, r, g: `${g}.wellspring`, name, hush: c.hush });
    } else if (k === 'command') {
      put('lead', S.command * q);
      if (d) for (const f of foes(b)) addFx(b, f, { k: 'weak', n: 0.08 * d, r: B.rounds, g: `command${c.slot}` });
      if (p) put('steady', Math.min(0.6, B.steady * p));
    } else if (k === 'precision') {
      put('focus', S.precision * q);
      if (d) put('keen', B.keen * d * m);
      if (p) put('foresight', 1), reveal(b, 1);
    } else if (k === 'reinforce') {
      put('craft', S.reinforce * q);
      if (d && foe) addFx(b, foe, { k: 'brittle', n: 10 * d, r: B.rounds, g: `reinforce${c.slot}` });
      if (p) for (const f of field(b)) heal(b, f, f.max * 0.4 * p);
    } else {
      put('evade', S.dodge * q);
      if (d) put('charge', B.charge * d * m);
      if (p) put('resist', 0.06 * p);
    }
  }
  if (!skills.length) {
    if (d && p && t) put('thorns', B.reflect * d * m), (power += 25 * d);
    else if (p && t) put('resist', B.resist * p * m), (power += 25 * p);
    else if (p) {
      const v = p * B.power * full * c.pow * (how === 'area' ? B.areaHeal : 1);
      power += v;
      heal(b, u, v);
      const ag = param(c.el, 'again');
      if (ag && !c.copy) heal(b, u, v * ag.pct!);
      const aw = param(c.el, 'awaken');
      if (aw && !c.copy && b.awake.length < aw.max!) b.awake.push({ c: { ...c, copy: true, next: [], blasts: [], once: [] }, shots: [], to: 0, heal: v * aw.pct!, r: aw.r! });
    } else if (t) put('might', B.hindrance * t * m), (power += 10 * t);
  }
  if (n(s, 'ward')) addFx(b, u, { k: 'ward', n: n(s, 'ward'), r, g: `${g}.ward`, name, hush: c.hush }), (power += 10);
  if (n(s, 'read')) reveal(b, n(s, 'read'));
  if (n(s, 'break')) cleanse(b, u, n(s, 'break'));
  if (c.el) {
    const er = skills.length || t ? r : 2;
    const share = Math.min(1.2, 0.35 + power / 120);
    put('imbue', share, { arm: n(s, 'armor') > 0 || (!skills.length && p > 0) });
    u.fx[u.fx.length - 1]!.r = er;
    blessAlly(b, c, u, power, er, g);
    castOps(b, c, power * 0.6);
  }
  if (c.next.length) {
    const [nx, ...rest] = c.next;
    resolve(b, { ...c, next: [], idx: c.idx + 1, blasts: [], once: [] }, nx!, rest, null, true);
  }
}

function place(b: Battle, c: Cast, s: Section, kind: 'wall' | 'trap' | 'summon' | 'altar' | 'turret'): void {
  const me = hero(b);
  const d = n(s, 'damage'), p = n(s, 'protection'), t = n(s, 'time'), k = n(s, kind);
  const tough = param(c.el, 'tough');
  const craft = kind === 'summon' ? 0 : sum(me, 'craft');
  const sp = b.spells[c.slot];
  const sustain = !!sp?.whole.sustain && c.idx === 0;
  const el = c.el ? ELEMENT[c.el] : null;
  const ttl = sustain ? 999 : (kind === 'wall' ? B.zoneRounds : B.rounds) + t * B.timeRounds + (tough?.r ?? 0) + (kind === 'altar' ? B.altarUses * (k - 1) : 0);
  const hpMul = (1 + (tough?.hp ?? 0)) * (1 + craft) * c.pow;
  const per: Persist = { slot: c.slot, el: c.el, share: 0, shots: 1, heal: 0, sec: s, next: c.next, uses: 1, pow: c.pow * (1 + craft), hush: c.hush, guard: false, lvl: k, age: 0, lives: param(c.el, 'again') || param(c.el, 'pour') ? 1 : 0, grown: 0, acc: 0 };
  c.next = [];
  let hp = 45;
  let name = `${el ? `${el.name} ` : ''}${kind[0]!.toUpperCase()}${kind.slice(1)}`;
  if (kind === 'summon') {
    const def = el?.summon ?? { name: 'Plain Imp', trait: undefined, hp: 1, atk: 1 };
    name = def.name;
    hp = B.summonHp * k * def.hp * (1 + 0.5 * p);
    per.share = (B.summonAtk * k * def.atk * (1 + B.summonDamage * d)) / B.power;
    per.guard = p > 0 || def.trait === 'guard';
    if (def.trait) per.trait = def.trait;
  } else if (kind === 'turret') {
    per.shots = B.turretShots * (1 + B.turretFaster * (k - 1));
    per.share = d * B.turretDamage;
    per.heal = p * B.turretHeal * 2 * B.power;
  } else if (kind === 'wall') {
    hp = B.wall * k + B.wallProtection * p;
    per.share = d * B.wallDamage;
    per.guard = p > 0;
  } else if (kind === 'trap') {
    per.uses = k;
    per.share = d * B.trapDamage;
    per.heal = p * B.power * 0.6;
  } else per.uses = B.altarUses * k;
  for (let mine = field(b); mine.length >= B.fieldMax; mine = field(b)) ended(b, mine.find((f) => f.p?.small) ?? mine.find((f) => f.ttl < 900) ?? mine[0]!, true, true);
  const u = makeUnit(b, kind, name, c.el ?? 'plain', hp * hpMul, ttl, per);
  if (kind === 'summon') {
    if (n(s, 'armor')) u.armor += B.skill.armor * n(s, 'armor');
    if (n(s, 'dodge')) u.eva += B.skill.dodge * n(s, 'dodge');
    if (n(s, 'stamina')) u.max = u.hp = Math.round(u.hp * (1 + 0.3 * n(s, 'stamina')));
    if (n(s, 'weapon')) per.share *= 1 + B.skill.weapon * n(s, 'weapon');
    if (n(s, 'precision')) u.crit += B.skill.precision * n(s, 'precision');
    if (n(s, 'command')) per.share *= 1 + 0.15 * n(s, 'command');
    if (n(s, 'wellspring')) per.shots += 0.25 * n(s, 'wellspring');
    if (n(s, 'reinforce')) per.heal += 6 * n(s, 'reinforce');
  }
  if (param(c.el, 'ambush')) u.fx.push({ k: 'hidden', n: 0.6, r: 999 });
  const air = param(c.el, 'push');
  if (air) u.eva += air.eva!;
  if (param(c.el, 'phase')) u.fx.push({ k: 'phase', n: 0.5, r: 999 });
  b.units.push(u);
  ev(b, { t: 'spawn', unit: b.quiet ? u : structuredClone(u) });
  castOps(b, { ...c, lasting: true, copy: false }, per.share * B.power * 0.5);
  if (param(c.el, 'decoy') && b.decoys < 3) b.decoys++;
  const rib = param(c.el, 'ribbon');
  if (rib) addShield(b, me, 20 * rib.pct! * 2);
}

/** A cast made by something standing on the field. */
export function castFrom(b: Battle, u: Unit): Cast {
  const p = u.p!;
  const me = hero(b);
  const lead = 1 + sum(me, 'lead') + (b.perks.includes('lead') ? 0.2 : 0);
  const grow = param(p.el, 'grow');
  const older = grow ? growth(b, grow, p.age) / growth(b, grow) : 1;
  return makeCast(b, p.slot, p.el, { pow: p.pow * (u.kind === 'summon' || u.kind === 'turret' ? lead : 1) * older * mightOf(u), from: u.id, lasting: true, next: p.next, crit: u.crit + (p.trait === 'lucky' ? 0.3 : 0), speed: 2, idx: 0 });
}

/** Turrets fire, creatures attack, awakened spells repeat themselves. */
export function alliesAct(b: Battle): void {
  for (const u of [...field(b)]) {
    if (b.over || u.hp <= 0 || !u.p) continue;
    const p = u.p;
    p.age++;
    const fs = foes(b);
    if (!fs.length) return;
    const focus = unit(b, b.focus);
    const target = focus && focus.hp > 0 && focus.side === 1 ? focus : fs[0]!;
    if (u.kind !== 'turret' && u.kind !== 'summon') {
      if (p.el && param(p.el, 'aura')) castOps(b, castFrom(b, u), 25);
      continue;
    }
    const c = castFrom(b, u);
    const before = b.dealt;
    if (u.kind === 'turret') {
      p.acc += p.shots;
      const k = Math.floor(p.acc + 1e-9);
      p.acc -= k;
      const list: { t: number; share: number }[] = [];
      const spray = n(p.sec, 'spray');
      if (spray) splitPerks(c);
      if (n(p.sec, 'homing')) c.sure = true;
      for (let i = 0; i < k; i++) list.push(...(spray ? ((x) => [...x.now, ...x.late])(splitShots(b, c, p.share, spray, target)) : [{ t: target.id, share: p.share }]));
      castOps(b, c, p.share * B.power * k * 0.6);
      if (p.share > 0 || p.next.length || c.el) fireShots(b, c, list, target, n(p.sec, 'ricochet'), p.share > 0 ? {} : { soft: true });
      p.next = c.next;
      endVolley(b, c, target, list);
      if (p.heal) for (let i = 0; i < k; i++) heal(b, hero(b), p.heal * c.pow, false);
      if (n(p.sec, 'break')) strip(b, target, n(p.sec, 'break'), B.breakShield);
      if (n(p.sec, 'read')) reveal(b, 1);
    } else {
      const twice = p.trait === 'swift';
      const list = Array.from({ length: twice ? 2 : 1 }, () => ({ t: target.id, share: p.share * p.shots * (twice ? 0.6 : 1) }));
      castOps(b, c, p.share * B.power * 0.6);
      ev(b, { t: 'strike', u: u.id, to: target.id, el: p.el });
      for (const s of list) {
        const t = unit(b, s.t);
        if (t && t.hp > 0) landHit(b, c, t, s.share);
      }
      endVolley(b, c, target, list);
      if (p.trait === 'heavy') stagger(b, target, 22 * p.lvl);
      if (p.trait === 'healer') heal(b, hero(b), 10 * p.lvl, false);
      if (p.trait === 'mana') b.bonusMana += 8;
      if (p.trait === 'leech') heal(b, u, (b.dealt - before) * 0.6, false);
      if (p.heal) heal(b, hero(b), p.heal, false);
      if (param(p.el, 'awaken') && !p.small) {
        const others = b.spells.map((_s, i) => i).filter((i) => i !== p.slot && b.spells[i]!.sections[0] && isHarmful(b.spells[i]!.sections[0]!) && ['missile', 'area', 'touch'].includes(carrierOf(b.spells[i]!.sections[0]!) ?? ''));
        if (others.length) {
          const i = others[p.age % others.length]!;
          const sp = b.spells[i]!;
          ev(b, { t: 'say', text: `${u.name} tries your ${nameOf(sp)}.`, el: 'awakening' });
          resolve(b, makeCast(b, i, elementOf(sp), { pow: 0.4, from: u.id, copy: true }), sp.sections[0]!, [], target, true);
        }
      }
    }
    dropHidden(u);
    if (param(p.el, 'breath') && b.dealt > before && p.grown < 3 && u.ttl < 900) p.grown++, u.ttl++;
  }
  for (const a of [...b.awake]) {
    if (b.over) return;
    if (a.heal) heal(b, hero(b), a.heal, false);
    const t = unit(b, a.to);
    const target = t && t.hp > 0 ? t : foes(b)[0];
    if (!target) return;
    if (a.shots.length) fireShots(b, { ...a.c, blasts: [], once: [] }, a.shots.map((share) => ({ t: target.id, share })), target, 0, { sure: true });
    a.r--;
  }
  b.awake = b.awake.filter((a) => a.r > 0);
}
const dropHidden = (u: Unit): void => {
  if (u.fx.some((f) => f.k === 'hidden')) u.fx = u.fx.filter((f) => f.k !== 'hidden');
};

/** Your free weapon attack, once a turn. */
export function strike(b: Battle, t: Unit): void {
  const me = hero(b);
  const w = b.strike;
  const ws = me.fx.filter((f) => f.k === 'weapon');
  const mult = 1 + ws.reduce((a, f) => a + f.n, 0);
  const extra = ws.reduce((a, f) => a + (f.d?.extra ?? 0), 0) + sum(me, 'charge');
  const imb = [...me.fx].reverse().find((f) => f.k === 'imbue');
  const el = imb?.el ?? (b.perks.includes('zap') ? b.lastEl : null);
  const spray = Math.max(0, ...ws.map((f) => f.d?.spray ?? 0));
  const ric = Math.max(0, ...ws.map((f) => f.d?.ric ?? 0));
  const hook = ws.find((f) => f.d?.next?.length);
  const c = makeCast(b, hook?.d?.slot ?? imb?.d?.slot ?? -1, el, { pow: 1, from: me.id, lasting: true, speed: 1 });
  c.slot = ws[0]?.d?.slot ?? -1;
  c.sure = ws.some((f) => f.d?.homing);
  if (spray) splitPerks(c);
  const share = (w.dmg * mult + extra / w.hits) / B.power;
  ev(b, { t: 'strike', u: me.id, to: t.id, el });
  const list: { t: number; share: number }[] = [];
  for (let i = 0; i < w.hits; i++) {
    if (spray) list.push(...((x) => [...x.now, ...x.late])(splitShots(b, c, share, spray, t)));
    else list.push({ t: t.id, share });
  }
  if (hook?.d?.next) {
    c.next = hook.d.next;
    c.slot = hook.d.slot ?? -1;
    c.idx = hook.d.from ?? 0;
    // the chained section belongs to the spell that primed the blade
    c.nextEl = hook.el ?? null;
    c.nextPow = b.perks.includes('power') ? 1.12 : 1;
    hook.d.next = [];
  }
  const meteor = param(el, 'meteor');
  for (const s of list) {
    let x = unit(b, s.t);
    if (!x || x.hp <= 0) x = foes(b)[0];
    if (!x) break;
    landHit(b, c, x, s.share, { melee: !w.far, ...(meteor ? { fell: true, sure: false } : {}) });
    let cur = x, sh = s.share;
    for (let i = 0; i < ric; i++) {
      const y = another(b, cur);
      sh *= y ? B.bounceShare : B.bounceSolo;
      cur = y ?? cur;
      if (cur.hp > 0) landHit(b, c, cur, sh, { sure: true, bounces: 5, fell: true });
    }
  }
  endVolley(b, c, t, list);
  if (b.perks.includes('heavyhand') && t.hp > 0) stagger(b, t, 45);
  me.fx = me.fx.filter((f) => f.k !== 'charge' && f.k !== 'hidden');
}

/** Things that happen when someone on your side is struck by an attacker. */
export function answer(b: Battle, struck: Unit, by: Unit, melee: boolean, dealt: number): void {
  if (by.hp <= 0 || by.side === struck.side) return;
  const th = sum(struck, 'thorns');
  if (th && dealt > 0) damage(b, by, dealt * th, { types: ['plain'], plain: true, el: struck.fx.find((f) => f.k === 'thorns')?.el ?? null });
  if (struck.kind === 'hero') {
    if (melee && b.perks.includes('riposte')) damage(b, by, 20, { types: ['plain'], plain: true });
  } else if (struck.p?.trait === 'thorny' && melee) damage(b, by, 14 * struck.p.lvl, { types: typesOf(struck.p.el), plain: true, el: struck.p.el });
}
/** Once per attack on you: enchanted armor touches the attacker, primed armor sets off its spell. */
export function answerOnce(b: Battle, by: Unit): void {
  const me = hero(b);
  if (by.hp <= 0 || me.hp <= 0) return;
  const arm = [...me.fx].reverse().find((f) => f.k === 'imbue' && f.d?.arm);
  if (arm?.el) {
    const c = makeCast(b, Number(arm.g?.split('.')[0] ?? -1), arm.el, { lasting: true, copy: true, pow: 1 });
    landHit(b, c, by, arm.n * 0.45, { sure: true, fell: true });
    blastAll(b, c);
  }
  if (has(me, 'toll')) toll(b, -1);
  const hook = me.fx.find((f) => f.k === 'hook' && f.d?.next?.length);
  if (hook?.d?.next) {
    const [nx, ...rest] = hook.d.next;
    me.fx = me.fx.filter((f) => f !== hook);
    resolve(b, makeCast(b, hook.d.slot ?? -1, hook.el ?? null, { idx: (hook.d.from ?? 0) + 1 }), nx!, rest, by, true);
  }
}

export { poke, scatter };
