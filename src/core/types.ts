// The battle as plain JSON. The engine changes it in place and lists what happened as events for the screen to play.
import type { DmgType } from '../data/bosses';
import type { CondId } from '../data/cards';
import type { ElId, Trait } from '../data/elements';
import type { Loadout, PerkId, Stats } from '../data/gear';
import type { Section, Spell } from './spell';

export type FxKey =
  | 'might' | 'fort' | 'resist' | 'typeres' | 'regen' | 'focus' | 'keen' | 'evade' | 'thorns' | 'weapon' | 'con' | 'mana' | 'lead' | 'craft' | 'steady' | 'ward'
  | 'charge' | 'hidden' | 'hook' | 'imbue' | 'foresight' | 'phase' | 'temper' | 'parry' | 'deflect' | 'aura' | 'toll' | 'float' | 'adapt'
  | 'burn' | 'weak' | 'brittle' | 'frail' | 'slowed' | 'pushed' | 'marked' | 'blind' | 'silenced' | 'asleep' | 'stone' | 'charmed' | 'linked' | 'sworn' | 'gilded' | 'lifted'
  | 'wisp' | 'worn' | 'stun' | 'hushed' | 'clumsy';

export interface Fx {
  k: FxKey;
  n: number;
  /** Rounds left. 999 = until dropped. */
  r: number;
  /** Which spell put it there, so a recast replaces it and Break ends the whole spell. */
  g?: string;
  name?: string;
  el?: ElId | null;
  hush?: number;
  d?: { extra?: number; spray?: number; ric?: number; homing?: number; next?: Section[]; slot?: number; type?: DmgType; arm?: boolean; from?: number };
}

export type UnitKind = 'hero' | 'boss' | 'helper' | 'summon' | 'turret' | 'wall' | 'trap' | 'altar';

export interface Persist {
  slot: number;
  el: ElId | null;
  share: number;
  shots: number;
  heal: number;
  sec: Section;
  next: Section[];
  uses: number;
  pow: number;
  hush: number;
  trait?: Trait;
  guard: boolean;
  lvl: number;
  /** Rounds it has stood, for Seed. */
  age: number;
  /** Extra lives left (Ghostflame, Quicksilver) and rounds gained (Breath). */
  lives: number;
  grown: number;
  small?: boolean;
  acc: number;
}

export interface Unit {
  id: number;
  side: 0 | 1;
  kind: UnitKind;
  key: string;
  name: string;
  hp: number;
  max: number;
  shield: number;
  armor: number;
  res: number;
  resT: Partial<Record<DmgType, number>>;
  con: number;
  used: number;
  eva: number;
  crit: number;
  far: boolean;
  tough: number;
  fx: Fx[];
  build: Record<string, number>;
  times: Record<string, number>;
  ttl: number;
  p?: Persist;
  // foes
  loopAt: number;
  phase: number;
  cd: Record<string, number>;
  next: string | null;
  lastType: DmgType | null;
}

/** One casting of a spell while it plays out. */
export interface Cast {
  slot: number;
  el: ElId | null;
  pow: number;
  hush: number;
  from: number;
  /** Set on echoes, reflections and copies so they never copy themselves again. */
  copy: boolean;
  /** Set for things that fire again next round (turrets, creatures). */
  lasting: boolean;
  next: Section[];
  idx: number;
  blasts: { u: number; raw: number }[];
  /** Foes already stripped or flipped by this casting. */
  once: number[];
  pierce: number;
  sure: boolean;
  wave: boolean;
  crit: number;
  /** Share of damage that heals you. */
  leech: number;
  /** Extra Missile copies halve dodge. */
  speed: number;
  /** What the chained section uses instead, when a Strike carries it. */
  nextEl?: ElId | null;
  nextPow?: number;
}

export type Ev =
  | { t: 'cast'; u: number; name: string; el: ElId | null; form: string; slot: number; to: number }
  | { t: 'shot'; from: number; to: number; el: ElId | null; form: string; w: number }
  | { t: 'hit'; to: number; from: number; n: number; blocked: number; crit: boolean; el: ElId | null; hp: number; shield: number; used: number; dot?: boolean; soaked?: number }
  | { t: 'miss'; to: number; why: string }
  | { t: 'heal'; to: number; n: number; hp: number }
  | { t: 'shield'; to: number; n: number; shield: number }
  | { t: 'fx'; to: number; k: FxKey; n: number; r: number; good: boolean; text: string }
  | { t: 'spawn'; unit: Unit }
  | { t: 'gone'; u: number; why: 'dead' | 'ended' }
  | { t: 'move'; u: number; name: string; kind: string; say: string }
  | { t: 'skip'; u: number; why: string }
  | { t: 'row'; u: number; far: boolean }
  | { t: 'say'; text: string; el?: ElId | null }
  | { t: 'mana'; mana: number; n: number }
  | { t: 'round'; round: number }
  | { t: 'phase'; u: number; text: string }
  | { t: 'boom'; to: number; el: ElId | null; big: boolean }
  | { t: 'strike'; u: number; to: number; el: ElId | null }
  | { t: 'over'; won: boolean };

export interface Battle {
  v: 1;
  seed: number;
  rng: number;
  bossId: string;
  gear: Loadout;
  stats: Stats;
  perks: PerkId[];
  strike: { hits: number; dmg: number; far: boolean };
  spells: Spell[];
  costs: number[];
  items: string[];
  round: number;
  mana: number;
  nextId: number;
  units: Unit[];
  focus: number;
  struck: number;
  casts: number[];
  castsThisTurn: number;
  heals: number;
  combo: number;
  exposed: number;
  bonusMana: number;
  timeMana: number;
  lostMana: number;
  locked: Record<string, number>;
  charges: number[];
  armed: { slot: number; cond: CondId }[];
  later: { at: number; slot: number; to: number }[];
  /** Shots still in the air: Meteor falls, and splits that arrive late. */
  falling: { c: Cast; to: number; share: number; meteor: boolean; sec?: Section; dot?: number; soft?: boolean }[];
  lifted: { u: number; raw: number; el: ElId | null }[];
  awake: { c: Cast; shots: number[]; to: number; heal: number; r: number }[];
  growth: number;
  decoys: number;
  ambushed: number[];
  touches: number;
  sworn: number;
  shown: number;
  scanned: boolean;
  lastEl: ElId | null;
  lastTypes: DmgType[];
  gold: number;
  over: '' | 'won' | 'lost';
  log: Ev[];
  quiet: boolean;
  dealt: number;
  taken: number;
  best: number;
  bySlot: number[];
  depth: number;
  /** True while the foes act and the round ends: mana gained then counts for the next turn. */
  busy: boolean;
  /** The screen is still playing the foes' turn. */
  busyShown?: boolean;
}

export type Action =
  | { a: 'cast'; slot: number; to?: number }
  | { a: 'release'; slot: number; to?: number }
  | { a: 'drop'; slot: number }
  | { a: 'strike'; to?: number }
  | { a: 'item'; i: number; to?: number }
  | { a: 'focus'; to: number }
  | { a: 'end' };
