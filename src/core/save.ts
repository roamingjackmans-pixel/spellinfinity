// The save: plain JSON in this browser. A save that cannot be read is kept aside, never wiped.
import { BOSSES } from '../data/bosses';
import { DEFAULT_GEAR, GEAR_BY_ID, ITEM, type Loadout } from '../data/gear';
import { PRESETS, TOWN_PRESETS } from '../data/presets';
import { CARD, TOWN_SKILLS, type CardId, type TownSkill } from '../data/cards';
import { cleanSpell, elementOf, helps, jobsOf, problems, type Cards, type Spell } from './spell';
import { newTown, type Town } from './town';

/** 2: a running town spell keeps its own copy of the spell. 3: a card has one effect, so six skills were split in two. */
export const SAVE_VERSION = 3;
export const SAVE_KEY = 'spellinfinity.save';
const KEY = SAVE_KEY;

export interface Settings {
  sound: number;
  speed: 1 | 2 | 4;
  calm: boolean;
  log: boolean;
}
export interface Save {
  v: number;
  spells: [Spell, Spell, Spell];
  town: [Spell, Spell, Spell];
  library: Spell[];
  gear: Loadout;
  bag: Record<string, number>;
  packed: string[];
  gold: number;
  wins: Record<string, { n: number; rounds: number }>;
  tries: Record<string, number>;
  place: Town;
  dummy: { armor: number; res: number; con: number; attacks: boolean };
  settings: Settings;
  seenHelp: boolean;
}

export function freshSave(seed = Math.floor(Date.now() % 1e9)): Save {
  const p = PRESETS[0]!;
  return {
    v: SAVE_VERSION, spells: structuredClone(p.spells), town: structuredClone(TOWN_PRESETS), library: [], gear: { ...DEFAULT_GEAR }, bag: { draught: 1 }, packed: ['draught'], gold: 40, wins: {}, tries: {}, place: newTown(seed),
    dummy: { armor: 10, res: 0, con: 3, attacks: false }, settings: { sound: 0.5, speed: 1, calm: false, log: true }, seenHelp: false,
  };
}

const num = (v: unknown, d: number, lo: number, hi: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

/** Before version 3 these six worked in fights and in town. Their fight half is a card of its own now. */
const FIGHT_HALF: Record<TownSkill, CardId> = { body: 'stamina', mind: 'wellspring', voice: 'command', senses: 'precision', craft: 'reinforce', stride: 'dodge' };
function fightHalf(x: unknown): Spell {
  const sp = cleanSpell(x);
  for (const s of sp.sections) s.cards = Object.fromEntries(Object.entries(s.cards).map(([k, v]) => [FIGHT_HALF[k as TownSkill] ?? k, v])) as Cards;
  return sp;
}
/** An old town spell keeps its strongest everyday skill, and its element if that helps the same skill. */
function townHalf(x: unknown): Spell {
  const sp = cleanSpell(x);
  const sum = (k: CardId): number => sp.sections.reduce((a, s) => a + (s.cards[k] ?? 0), 0);
  const best = [...TOWN_SKILLS].sort((a, b) => sum(b) - sum(a))[0]!;
  if (!sum(best)) return sp;
  const { hush, sustain } = sp.whole, time = sustain ? 0 : Math.min(5, sum('time'));
  return { name: sp.name, els: helps(elementOf(sp), best) ? sp.els : [], sections: [{ cards: { self: 1, [best]: Math.min(5, sum(best)), ...(time ? { time } : {}) } }], whole: { ...(hush ? { hush } : {}), ...(sustain ? { sustain } : {}) } };
}
/** A saved copy could have been meant for either place. If the cards do not tell, both halves are kept. */
function bothHalves(x: unknown): Spell[] {
  const sp = cleanSpell(x), used = sp.sections.flatMap((s) => Object.keys(s.cards)) as CardId[];
  if (!used.some((k) => k in FIGHT_HALF)) return [sp];
  if (sp.sections.length > 1 || used.some((k) => CARD[k].where === 'fight')) return [fightHalf(x)];
  return [townHalf(x), fightHalf(x)];
}

/** Reads any stored save of this or an older version. Throws if it is not a save at all. */
export function readSave(text: string): Save {
  const raw = JSON.parse(text) as unknown;
  const o = obj(raw);
  if (typeof o.v !== 'number' || !Array.isArray(o.spells) || o.spells.length !== 3) throw new Error('not a Spell Infinity save');
  const f = freshSave();
  const split = o.v < 3;
  const three = (v: unknown, d: [Spell, Spell, Spell], read: (x: unknown) => Spell): [Spell, Spell, Spell] => [0, 1, 2].map((i) => (Array.isArray(v) && v[i] ? read(v[i]) : d[i]!)) as [Spell, Spell, Spell];
  const fightSpell = split ? fightHalf : cleanSpell, townSpell = split ? townHalf : cleanSpell;
  const town = three(o.town, f.town, townSpell);
  // both halves of a split copy go at the end, so nothing that was saved falls off the shelf
  const shelf = (Array.isArray(o.library) ? o.library : []).slice(0, 60).map((x) => (split ? bothHalves(x) : [cleanSpell(x)]));
  const library = [...shelf.map((x) => x[0]!), ...shelf.flatMap((x) => x.slice(1))].slice(0, 60);
  const g = obj(o.gear);
  const slot = (k: keyof Loadout): string => (typeof g[k] === 'string' && GEAR_BY_ID[g[k] as string]?.slot === k ? (g[k] as string) : f.gear[k]);
  const s = obj(o.settings), d = obj(o.dummy), pl = obj(o.place);
  const bag: Record<string, number> = {};
  for (const [k, v] of Object.entries(obj(o.bag))) if (ITEM[k]) bag[k] = Math.floor(num(v, 0, 0, 99));
  const wins: Save['wins'] = {};
  for (const b of BOSSES) {
    const w = obj(obj(o.wins)[b.id]);
    if (w.n) wins[b.id] = { n: num(w.n, 1, 1, 1e6), rounds: num(w.rounds, 99, 1, 999) };
  }
  const tries: Record<string, number> = {};
  for (const b of BOSSES) tries[b.id] = num(obj(o.tries)[b.id], 0, 0, 1e6);
  return {
    v: SAVE_VERSION, spells: three(o.spells, f.spells, fightSpell), town, library, gear: { main: slot('main'), off: slot('off'), outfit: slot('outfit') }, bag,
    packed: (Array.isArray(o.packed) ? o.packed : []).filter((x): x is string => typeof x === 'string' && !!ITEM[x]).slice(0, 3), gold: Math.floor(num(o.gold, 0, 0, 1e9)), wins, tries,
    place: { day: Math.floor(num(pl.day, 1, 1, 1e6)), seed: num(pl.seed, f.place.seed, -1e12, 1e12), mana: num(pl.mana, 100, 0, 100), fx: (Array.isArray(pl.fx) ? pl.fx : []).map(obj).filter((x) => [0, 1, 2].includes(x.slot as number)).map((x) => ({ slot: x.slot as number, left: num(x.left, 1, 1, 999), sp: x.sp ? townSpell(x.sp) : town[x.slot as 0] })).filter((x) => !problems(x.sp, 'town').length && jobsOf(x.sp)[0]?.k !== 'heal'), done: obj(pl.done) as Town['done'], healed: [0, 1, 2].map((i) => num(Array.isArray(pl.healed) ? pl.healed[i] : 0, 0, 0, 1e4)) },
    dummy: { armor: num(d.armor, 10, 0, 200), res: num(d.res, 0, -0.5, 0.8), con: num(d.con, 3, 0, 20), attacks: !!d.attacks },
    settings: { sound: num(s.sound, 0.5, 0, 1), speed: s.speed === 2 || s.speed === 4 ? s.speed : 1, calm: !!s.calm, log: s.log !== false }, seenHelp: !!o.seenHelp,
  };
}

export function loadSave(store: Storage | null): { save: Save; note: string } {
  let text: string | null = null;
  try {
    text = store?.getItem(KEY) ?? null;
  } catch {
    return { save: freshSave(), note: 'This browser blocks saving, so progress lasts until you close the page.' };
  }
  if (!text) return { save: freshSave(), note: '' };
  try {
    return { save: readSave(text), note: '' };
  } catch {
    try {
      store?.setItem(`${KEY}.unreadable.${Date.now()}`, text);
    } catch {
      /* no room to keep it twice: the original stays until the next save */
    }
    return { save: freshSave(), note: 'Your save could not be read. A copy was kept in this browser.' };
  }
}
export function writeSave(store: Storage | null, s: Save): boolean {
  try {
    store?.setItem(KEY, JSON.stringify(s));
    return !!store;
  } catch {
    return false;
  }
}
