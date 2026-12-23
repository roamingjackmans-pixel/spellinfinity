// Town rules: a day of mana, your active everyday spells, one contest per place per day, and people to heal.
import { ITEMS } from '../data/gear';
import { PARCELS, PATIENTS, PLACE, RIDDLES, RIVALS, STRANGERS, type PlaceId } from '../data/town';
import { TOWN_SKILLS, type TownSkill } from '../data/cards';
import { ELEMENT } from '../data/elements';
import { chance, hash, int, pick } from './rng';
import { costOf, elementOf, helps, jobsOf, n, problems, type Job, type Spell } from './spell';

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
  /** How much of each patient's wound you have closed today. */
  healed: number[];
}
export const TOWN_MANA = 100;
export const newTown = (seed: number): Town => ({ day: 1, seed, mana: TOWN_MANA, fx: [], done: {}, healed: [0, 0, 0] });

/** What your active spells are worth. Each of them adds to exactly one of these. */
export interface Aura {
  skill: Record<TownSkill, number>;
  /** What elements add to the skill of their own spell. */
  extra: Record<TownSkill, { name: string; n: number }[]>;
  read: boolean;
  brk: number;
  /** The most visible spell decides what others notice. 99 when nothing is active. */
  hush: number;
}
export function auraOf(t: Town): Aura {
  const each = <T>(v: () => T): Record<TownSkill, T> => Object.fromEntries(TOWN_SKILLS.map((s) => [s, v()])) as Record<TownSkill, T>;
  const a: Aura = { skill: each(() => 0), extra: each(() => []), read: false, brk: 0, hush: 99 };
  for (const { sp } of t.fx) {
    a.hush = Math.min(a.hush, sp.whole.hush ?? 0);
    const job = jobsOf(sp)[0], el = elementOf(sp);
    if (job?.k === 'skill') {
      a.skill[job.skill] += job.n;
      const more = helps(el, job.skill);
      if (el && more) a.extra[job.skill].push({ name: ELEMENT[el].name, n: more });
    } else if (job?.k === 'read') a.read = true;
    else if (job?.k === 'break') a.brk += job.n;
  }
  return a;
}

export interface Rival {
  name: string;
  level: number;
  /** How well they notice magic, and how many copies they add when they do. */
  read: number;
  guard: number;
  /** An enchantment that is always there, like the one on a chest. Break ends it. */
  charm: number;
  pay: number;
  note: string;
}
const rngFor = (t: Town, place: string): { rng: number } => ({ rng: hash(`${t.seed}/${t.day}/${place}`) });

/** Who you meet at a place today. Same all day, different tomorrow. */
export function rivals(t: Town, place: PlaceId): Rival[] {
  const r = rngFor(t, place);
  const one = (name: string, level: number, pay: number, note = ''): Rival => ({ name, level, read: int(r, 3), guard: 1 + int(r, 2), charm: 0, pay, note });
  if (place === 'market') return [one(PLACE.market.who, 1 + int(r, 3), 0)];
  if (place === 'library') return [one(PLACE.library.who, 1 + int(r, 3), 45)];
  if (place === 'tavern') return [one('Their sleight of hand', 1 + int(r, 3), 45)];
  if (place === 'tower') return [1, 3, 5].map((lv, i) => {
    // the better the chest, the more of its lock is magic
    const c = one(['Rusty chest', 'Iron chest', 'Whispering chest'][i]!, lv - (chance(r, 0.4) ? 1 : 0) - i, [25, 60, 110][i]!);
    return { ...c, read: 0, guard: 0, charm: i };
  });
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
  for (const x of a.extra[k]) add(`${x.name} helps`, x.n, true);
  let theirs = who.level;
  add(`${who.name}`, who.level, false);
  const noticed = who.guard > 0 && t.fx.length > 0 && who.read > a.hush;
  const spells: { text: string; n: number; hidden?: boolean }[] = [];
  if (who.charm) spells.push({ text: 'An enchantment holds it shut', n: who.charm });
  if (noticed) spells.push({ text: 'Notices your magic and braces', n: who.guard, hidden: true });
  spells.forEach((s, i) => {
    lines.push({ ...s, mine: false });
    if (i < a.brk) lines.push({ text: 'Your Break ends that', n: -s.n, mine: false, ...(s.hidden ? { hidden: true } : {}) });
    else theirs += s.n;
  });
  const mine = lines.filter((l) => l.mine).reduce((s, l) => s + l.n, 0);
  return { mine, theirs, gap: mine - theirs, lines, noticed };
}

export function townWhyNot(t: Town, spells: Spell[], slot: number): string {
  const sp = spells[slot];
  if (!sp) return 'No spell here.';
  const p = problems(sp, 'town')[0];
  if (p) return p;
  if (t.fx.some((f) => f.slot === slot)) return 'Already active.';
  const c = costOf(sp).total;
  return c > t.mana ? `Needs ${c} mana. You have ${t.mana}. Sleep at the inn to refill.` : '';
}
/** Casts an everyday spell. It lasts for the next job, plus two for each Time card. Healing is `treat` instead. */
export function townCast(t: Town, spells: Spell[], slot: number): string {
  const why = townWhyNot(t, spells, slot);
  if (why) return why;
  const sp = spells[slot]!;
  if (jobsOf(sp)[0]?.k === 'heal') return 'Someone has to be hurt first. Take it to the Infirmary.';
  t.mana -= costOf(sp).total;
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
  t.healed = [0, 0, 0];
  t.fx = t.fx.filter((f) => f.left > 900);
  t.mana = Math.max(0, TOWN_MANA - t.fx.reduce((a, f) => a + costOf(f.sp).total, 0));
}

export interface Patient {
  name: string;
  what: string;
  /** Health still missing. */
  hurt: number;
  full: number;
  pay: number;
}
/** Today's patients. A wound is health, the same health a fight takes. */
export function patients(t: Town): Patient[] {
  const r = rngFor(t, 'infirmary');
  const pool = [...PATIENTS];
  return [40 + 10 * int(r, 3), 90 + 10 * int(r, 4), 150 + 10 * int(r, 6)].map((full, i) => {
    const [name, what] = pool.splice(int(r, pool.length), 1)[0]!;
    return { name, what, full, hurt: Math.max(0, full - (t.healed[i] ?? 0)), pay: [20, 40, 70][i]! };
  });
}
/** Casts a healing spell at patient i and whoever else it reaches. Says what went wrong, or who is well again and what they pay. */
export function treat(t: Town, spells: Spell[], slot: number, i: number): { why: string; cured: string[]; gold: number } {
  const no = (why: string): ReturnType<typeof treat> => ({ why, cured: [], gold: 0 });
  const why = townWhyNot(t, spells, slot);
  if (why) return no(why);
  const job = jobsOf(spells[slot]!)[0] as Job;
  if (job.k !== 'heal') return no('That spell does not heal.');
  const all = patients(t);
  if (!all[i]?.hurt) return no('Nothing left to heal there.');
  t.mana -= costOf(spells[slot]!).total;
  const reach = [i, ...all.map((_p, j) => j).filter((j) => j !== i && all[j]!.hurt > 0)].slice(0, job.targets);
  const cured: string[] = [];
  let gold = 0;
  for (const j of reach) {
    t.healed[j] = (t.healed[j] ?? 0) + Math.min(all[j]!.hurt, job.each);
    if (all[j]!.hurt <= job.each) cured.push(all[j]!.name), (gold += all[j]!.pay);
  }
  return { why: '', cured, gold };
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
