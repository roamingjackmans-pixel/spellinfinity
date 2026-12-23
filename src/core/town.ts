// Town rules: a day of mana, your active everyday spells, and one contest per place per day.
import { ITEMS } from '../data/gear';
import { LOVES, PARCELS, PLACE, RIDDLES, RIVALS, STRANGERS, type PlaceId } from '../data/town';
import { SKILLS, type Skill } from '../data/cards';
import { chance, hash, int, pick } from './rng';
import { carrierOf, costOf, elementOf, n, nameOf, problems, type Spell } from './spell';

export interface TownFx {
  slot: number;
  /** The spell as it was cast. Rewriting the slot afterwards changes nothing until the next cast. */
  sp: Spell;
  /** Jobs left. 999 = sustained. */
  left: number;
}
export interface Town {
  day: number;
  seed: number;
  mana: number;
  fx: TownFx[];
  done: Partial<Record<PlaceId, boolean>>;
}
export const TOWN_MANA = 100;
export const newTown = (seed: number): Town => ({ day: 1, seed, mana: TOWN_MANA, fx: [], done: {} });

/** What your active spells are worth: your copies, penalties you put on others, Ward, Read, Break and Hush. */
export interface Aura {
  skill: Record<Skill, number>;
  hinder: Record<Skill, number>;
  ward: number;
  read: number;
  brk: number;
  /** The most visible spell decides what others notice. 99 when nothing is active. */
  hush: number;
  els: { sp: Spell; el: NonNullable<ReturnType<typeof elementOf>> }[];
}
/** Town prices: there is no turn to wait for out here, so Thrift takes nothing off. */
export const townPrice = (sp: Spell): ReturnType<typeof costOf> => costOf({ ...sp, whole: { ...sp.whole, thrift: 0 } });
export function auraOf(t: Town): Aura {
  const zero = (): Record<Skill, number> => Object.fromEntries(SKILLS.map((s) => [s, 0])) as Record<Skill, number>;
  const a: Aura = { skill: zero(), hinder: zero(), ward: 0, read: 0, brk: 0, hush: 99, els: [] };
  for (const f of t.fx) {
    const sp = f.sp;
    a.hush = Math.min(a.hush, sp.whole.hush ?? 0);
    const el = elementOf(sp);
    if (el) a.els.push({ sp, el });
    for (const s of sp.sections) {
      const foe = carrierOf(s) !== 'self' && n(s, 'damage') > 0;
      for (const k of SKILLS) a[foe ? 'hinder' : 'skill'][k] += n(s, k);
      a.ward += n(s, 'ward');
      a.read += n(s, 'read');
      a.brk += n(s, 'break');
    }
  }
  return a;
}

export interface Rival {
  name: string;
  level: number;
  /** How well they notice magic, and how many copies they add when they do. */
  read: number;
  guard: number;
  pay: number;
  note: string;
}
const rngFor = (t: Town, place: string): { rng: number } => ({ rng: hash(`${t.seed}/${t.day}/${place}`) });

/** Who you meet at a place today. Same all day, different tomorrow. */
export function rivals(t: Town, place: PlaceId): Rival[] {
  const r = rngFor(t, place);
  const one = (name: string, level: number, pay: number, note = ''): Rival => ({ name, level, read: int(r, 3), guard: 1 + int(r, 2), pay, note });
  if (place === 'market') return [one(PLACE.market.who, 1 + int(r, 3), 0)];
  if (place === 'library') return [one(PLACE.library.who, 1 + int(r, 3), 45)];
  if (place === 'tavern') return [one('Their sleight of hand', 1 + int(r, 3), 45)];
  if (place === 'tower') return [1, 3, 5].map((lv, i) => ({ ...one(['Rusty chest', 'Iron chest', 'Whispering chest'][i]!, lv - (chance(r, 0.4) ? 1 : 0), [25, 60, 110][i]!), read: 0, guard: 0 }));
  if (place === 'road') {
    const start = int(r, PARCELS.length);
    return [1, 3, 5].map((lv, i) => {
      const [what, where] = PARCELS[(start + i * 3) % PARCELS.length]!;
      return { ...one(where, lv - (chance(r, 0.4) ? 1 : 0), [20, 45, 85][i]!, what), read: 0, guard: 0 };
    });
  }
  const start = int(r, RIVALS.length);
  return [1, 3, 5].map((lv, i) => one(RIVALS[(start + i) % RIVALS.length]!, lv - (chance(r, 0.4) ? 1 : 0), [20, 50, 95][i]!));
}

export interface Contest {
  mine: number;
  theirs: number;
  gap: number;
  /** hidden: only Read shows that this line exists. */
  lines: { text: string; n: number; mine: boolean; hidden?: boolean }[];
  noticed: boolean;
}
/** The whole sum, line by line, so the player can see why. */
export function contest(t: Town, place: PlaceId, who: Rival): Contest {
  const a = auraOf(t);
  const k = PLACE[place].skill;
  const lines: Contest['lines'] = [];
  const add = (text: string, v: number, mine: boolean): void => {
    if (v) lines.push({ text, n: v, mine });
  };
  const label = k[0]!.toUpperCase() + k.slice(1);
  add(`Your ${label}`, a.skill[k], true);
  const best = a.els.filter((e) => LOVES[e.el][0] === place).sort((x, y) => LOVES[y.el][1] - LOVES[x.el][1])[0];
  if (best) add(`${nameOf(best.sp)} suits this place`, LOVES[best.el][1], true);
  let theirs = who.level;
  add(`${who.name}`, who.level, false);
  const noticed = who.guard > 0 && t.fx.length > 0 && who.read > a.hush;
  if (noticed) lines.push({ text: 'Notices your magic and braces', n: who.guard, mine: false, hidden: true }), (theirs += who.guard);
  const cut = (text: string, v: number): void => {
    const c = Math.min(theirs, v);
    if (c > 0) add(text, -c, false), (theirs -= c);
  };
  cut(`Your spell dulls their ${label}`, a.hinder[k]);
  cut('Your Ward cancels', a.ward);
  cut('Your Break undoes', a.brk);
  const mine = lines.filter((l) => l.mine).reduce((s, l) => s + l.n, 0);
  return { mine, theirs, gap: mine - theirs, lines, noticed };
}

export function townWhyNot(t: Town, spells: Spell[], slot: number): string {
  const sp = spells[slot];
  if (!sp) return 'No spell here.';
  const p = problems(sp)[0];
  if (p) return p;
  if (t.fx.some((f) => f.slot === slot)) return 'Already active.';
  const c = townPrice(sp).total;
  return c > t.mana ? `Needs ${c} mana. You have ${t.mana}. Sleep at the inn to refill.` : '';
}
/** Casts an everyday spell. It lasts for the next job, plus two for each Time card. */
export function townCast(t: Town, spells: Spell[], slot: number): string {
  const why = townWhyNot(t, spells, slot);
  if (why) return why;
  const sp = spells[slot]!;
  t.mana -= townPrice(sp).total;
  const time = sp.sections.reduce((a, s) => a + n(s, 'time'), 0);
  t.fx.push({ slot, sp: structuredClone(sp), left: sp.whole.sustain ? 999 : 1 + 2 * time });
  return '';
}
export function townDrop(t: Town, slot: number): void {
  t.fx = t.fx.filter((f) => f.slot !== slot);
}
/** A job was done: spells that do not last run out. */
export function townSpend(t: Town, place: PlaceId): void {
  t.done[place] = true;
  for (const f of t.fx) if (f.left < 900) f.left--;
  t.fx = t.fx.filter((f) => f.left > 0);
}
/** Sleep: a new day, new people, full mana minus what sustained spells lock. */
export function sleep(t: Town): void {
  t.day++;
  t.done = {};
  t.fx = t.fx.filter((f) => f.left > 900);
  t.mana = Math.max(0, TOWN_MANA - t.fx.reduce((a, f) => a + townPrice(f.sp).total, 0));
}

export const priceAt = (base: number, gap: number): number => Math.max(1, Math.round(base * (1 - 0.1 * Math.max(-5, Math.min(6, gap)))));
export const stock = (t: Town): string[] => {
  const r = rngFor(t, 'stock');
  const all = ITEMS.map((i) => i.id);
  all.splice(int(r, all.length), 1);
  return all;
};
export function riddle(t: Town): { q: string; answers: string[]; right: number } {
  const r = rngFor(t, 'riddle');
  const x = RIDDLES[(t.day * 5 + (Math.abs(t.seed) % RIDDLES.length)) % RIDDLES.length]!;
  const answers = [...x.no] as string[];
  const right = int(r, 4);
  answers.splice(right, 0, x.a);
  return { q: x.q, answers, right };
}
export function strangers(t: Town): { names: string[]; thief: number } {
  const r = rngFor(t, 'strangers');
  const pool = [...STRANGERS];
  const names = Array.from({ length: 4 }, () => pool.splice(int(r, pool.length), 1)[0]!);
  return { names, thief: int(r, 4) };
}
/** Which wrong options a gap crosses out, always the same for the same day. */
export function crossed(t: Town, place: PlaceId, count: number, right: number, options: number): number[] {
  const r = rngFor(t, `${place}/cross`);
  const wrong = Array.from({ length: options }, (_v, i) => i).filter((i) => i !== right);
  const out: number[] = [];
  while (wrong.length && out.length < Math.min(count, options - 1)) out.push(wrong.splice(int(r, wrong.length), 1)[0]!);
  return out;
}
export { pick };
