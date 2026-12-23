// The five bosses, their helpers and their moves. Moves are lists of steps; bosses follow a loop you can learn.
import type { Base } from './elements';

export type DmgType = Base | 'plain';
export type MoveKind = 'melee' | 'ranged' | 'magic' | 'shout' | 'self';
export type Step =
  | { do: 'hit'; n: number; dmg: number; type?: DmgType; all?: boolean }
  | { do: 'fx'; on: 'self' | 'hero' | 'side'; k: string; n: number; r: number }
  | { do: 'heal'; n: number; side?: boolean }
  | { do: 'shield'; n: number; side?: boolean }
  | { do: 'spawn'; key: string; n: number }
  | { do: 'strip'; n: number }
  | { do: 'mana'; n: number }
  | { do: 'row'; far: boolean };
export interface Move {
  name: string;
  kind: MoveKind;
  steps: Step[];
  /** Log line; {who} is the attacker. */
  say: string;
}

export interface FoeDef {
  id: string;
  name: string;
  hp: number;
  armor: number;
  res: number;
  resT: Partial<Record<DmgType, number>>;
  con: number;
  eva: number;
  tough: number;
  far?: boolean;
  basic: string;
  loop: string[];
}
export interface BossDef extends FoeDef {
  title: string;
  level: number;
  blurb: string;
  tips: string[];
  helpers: string;
  gold: number;
  phases: { at: number; loop: string[]; acts: number; say?: string }[];
  /** Reactions checked before the loop, each with a cooldown. */
  rules: { if: 'heroBuffs' | 'heroArmor' | 'alone' | 'field'; n: number; move: string; cd: number }[];
  sky: [string, string];
  ground: [string, string];
  hills: string;
}

export const MOVES: Record<string, Move> = {
  // Mossback
  slam: { name: 'Club Slam', kind: 'melee', steps: [{ do: 'hit', n: 1, dmg: 95 }], say: '{who} brings the club down' },
  flail: { name: 'Flail About', kind: 'melee', steps: [{ do: 'hit', n: 3, dmg: 46 }], say: '{who} flails in every direction' },
  boulder: { name: 'Boulder Toss', kind: 'ranged', steps: [{ do: 'hit', n: 1, dmg: 74, type: 'earth' }], say: '{who} throws part of the bridge' },
  nap: { name: 'Moss Nap', kind: 'self', steps: [{ do: 'heal', n: 60 }, { do: 'fx', on: 'self', k: 'fort', n: 8, r: 2 }], say: '{who} takes a very short nap' },
  stomp: { name: 'Angry Stomp', kind: 'shout', steps: [{ do: 'fx', on: 'self', k: 'might', n: 0.25, r: 2 }, { do: 'hit', n: 1, dmg: 45 }], say: '{who} stomps itself into a temper' },
  calltoad: { name: 'Call a Toadling', kind: 'shout', steps: [{ do: 'spawn', key: 'toadling', n: 1 }], say: '{who} whistles, and something wet answers' },
  toadlick: { name: 'Lick', kind: 'melee', steps: [{ do: 'hit', n: 1, dmg: 30 }], say: '{who} licks you' },

  // Mother Skitter
  bites: { name: 'Biting Flurry', kind: 'melee', steps: [{ do: 'hit', n: 5, dmg: 42 }], say: '{who} bites and bites and bites' },
  pounce: { name: 'Pounce', kind: 'melee', steps: [{ do: 'row', far: false }, { do: 'hit', n: 1, dmg: 145 }], say: '{who} drops from above' },
  venom: { name: 'Venom Spit', kind: 'ranged', steps: [{ do: 'hit', n: 1, dmg: 64, type: 'void' }, { do: 'fx', on: 'hero', k: 'burn', n: 22, r: 3 }], say: '{who} spits something green' },
  web: { name: 'Sticky Web', kind: 'ranged', steps: [{ do: 'hit', n: 1, dmg: 40 }, { do: 'mana', n: 25 }, { do: 'fx', on: 'hero', k: 'weak', n: 0.15, r: 2 }], say: '{who} wraps you in web' },
  eggs: { name: 'Hatch Eggs', kind: 'self', steps: [{ do: 'spawn', key: 'spiderling', n: 2 }], say: 'Eggs crack open under {who}' },
  scurry: { name: 'Climb Away', kind: 'self', steps: [{ do: 'row', far: true }, { do: 'fx', on: 'self', k: 'evade', n: 0.2, r: 1 }, { do: 'shield', n: 60 }], say: '{who} scuttles up out of reach' },
  nip: { name: 'Nip', kind: 'melee', steps: [{ do: 'hit', n: 2, dmg: 24 }], say: '{who} nips your ankles' },

  // Sir Hollowplate
  cleave: { name: 'Great Cleave', kind: 'melee', steps: [{ do: 'hit', n: 2, dmg: 92 }], say: '{who} swings twice, slowly and surely' },
  sunder: { name: 'Sunder', kind: 'melee', steps: [{ do: 'hit', n: 1, dmg: 66 }, { do: 'fx', on: 'hero', k: 'brittle', n: 18, r: 3 }], say: '{who} cracks your armor' },
  lance: { name: 'Lance Charge', kind: 'melee', steps: [{ do: 'hit', n: 1, dmg: 165 }], say: '{who} lowers the lance and charges' },
  guard: { name: 'Iron Stance', kind: 'self', steps: [{ do: 'shield', n: 110 }, { do: 'fx', on: 'self', k: 'thorns', n: 0.25, r: 1 }], say: '{who} raises a shield covered in spikes' },
  squires: { name: 'Call the Squires', kind: 'shout', steps: [{ do: 'spawn', key: 'squire', n: 2 }], say: '{who} bangs on the breastplate. Two squires come running' },
  bash: { name: 'Shield Bash', kind: 'melee', steps: [{ do: 'hit', n: 1, dmg: 85 }, { do: 'mana', n: 15 }], say: '{who} hits you with the whole shield' },
  rally: { name: 'Rally', kind: 'shout', steps: [{ do: 'fx', on: 'side', k: 'might', n: 0.2, r: 3 }, { do: 'hit', n: 1, dmg: 70 }], say: '{who} roars from inside the helmet' },
  polish: { name: 'Mend Plate', kind: 'self', steps: [{ do: 'shield', n: 50, side: true }], say: '{who} hammers the dents out' },
  jab: { name: 'Jab', kind: 'melee', steps: [{ do: 'hit', n: 1, dmg: 40 }], say: '{who} jabs at you nervously' },

  // Vesper Pale
  soulbolt: { name: 'Soul Bolts', kind: 'magic', steps: [{ do: 'hit', n: 3, dmg: 66, type: 'void' }], say: '{who} opens a hand full of cold light' },
  hex: { name: 'Withering Hex', kind: 'magic', steps: [{ do: 'fx', on: 'hero', k: 'weak', n: 0.25, r: 2 }, { do: 'hit', n: 1, dmg: 85, type: 'void' }], say: '{who} says your name wrong on purpose' },
  dispel: { name: 'Unravel', kind: 'magic', steps: [{ do: 'strip', n: 2 }, { do: 'hit', n: 1, dmg: 70, type: 'void' }], say: '{who} pulls the threads out of your magic' },
  manaburn: { name: 'Drink Mana', kind: 'magic', steps: [{ do: 'mana', n: 35 }, { do: 'heal', n: 90 }, { do: 'hit', n: 1, dmg: 60, type: 'light' }], say: '{who} drinks from your mana' },
  bones: { name: 'Raise the Dead', kind: 'magic', steps: [{ do: 'spawn', key: 'skeleton', n: 2 }], say: '{who} asks the floor for help' },
  graveward: { name: 'Grave Ward', kind: 'magic', steps: [{ do: 'shield', n: 170 }, { do: 'fx', on: 'self', k: 'resist', n: 0.15, r: 2 }], say: '{who} folds the dark around itself' },
  deathbell: { name: "Death's Toll", kind: 'magic', steps: [{ do: 'hit', n: 1, dmg: 205, type: 'void' }], say: '{who} rings a bell that is not there' },
  frostfan: { name: 'Fan of Frost', kind: 'magic', steps: [{ do: 'hit', n: 5, dmg: 42, type: 'water', all: true }], say: '{who} spreads frost over everything' },
  touch: { name: 'Cold Touch', kind: 'melee', steps: [{ do: 'hit', n: 1, dmg: 75 }], say: '{who} reaches out, almost gently' },
  bonk: { name: 'Bone Bonk', kind: 'melee', steps: [{ do: 'hit', n: 2, dmg: 30 }], say: '{who} hits you with its own arm' },

  // Kilnheart
  claws: { name: 'Raking Claws', kind: 'melee', steps: [{ do: 'hit', n: 4, dmg: 66 }], say: '{who} rakes with both claws' },
  tail: { name: 'Tail Sweep', kind: 'melee', steps: [{ do: 'hit', n: 2, dmg: 96, all: true }], say: '{who} sweeps the whole field with its tail' },
  inhale: { name: 'Deep Breath', kind: 'self', steps: [{ do: 'fx', on: 'self', k: 'might', n: 0.2, r: 2 }, { do: 'shield', n: 90 }], say: '{who} breathes in. And in. And in' },
  firebreath: { name: 'Kiln Breath', kind: 'ranged', steps: [{ do: 'hit', n: 1, dmg: 235, type: 'fire', all: true }, { do: 'fx', on: 'hero', k: 'burn', n: 25, r: 2 }], say: '{who} breathes out' },
  takeoff: { name: 'Take Wing', kind: 'self', steps: [{ do: 'row', far: true }, { do: 'fx', on: 'self', k: 'evade', n: 0.15, r: 2 }, { do: 'hit', n: 1, dmg: 80, type: 'air' }], say: '{who} takes to the air' },
  dive: { name: 'Falling Dive', kind: 'melee', steps: [{ do: 'row', far: false }, { do: 'hit', n: 1, dmg: 210 }], say: '{who} folds its wings and falls on you' },
  whelps: { name: 'Call the Whelps', kind: 'shout', steps: [{ do: 'spawn', key: 'whelp', n: 2 }], say: '{who} calls, and two small voices answer' },
  scales: { name: 'Temper Scales', kind: 'self', steps: [{ do: 'fx', on: 'self', k: 'fort', n: 15, r: 3 }, { do: 'fx', on: 'self', k: 'temper', n: 0.25, r: 3 }], say: "{who}'s scales take the color of your last spell" },
  roar: { name: 'Old Roar', kind: 'shout', steps: [{ do: 'strip', n: 1 }, { do: 'fx', on: 'side', k: 'might', n: 0.2, r: 3 }, { do: 'hit', n: 1, dmg: 95, type: 'air', all: true }], say: '{who} roars, and your buttons come off' },
  spark: { name: 'Spark Cough', kind: 'ranged', steps: [{ do: 'hit', n: 2, dmg: 34, type: 'fire' }], say: '{who} coughs sparks at you' },

  thwack: { name: 'Thwack', kind: 'melee', steps: [{ do: 'hit', n: 1, dmg: 60 }], say: '{who} swings its padded arm' },
};

const HELPER = (d: Partial<FoeDef> & Pick<FoeDef, 'id' | 'name' | 'hp' | 'basic'>): FoeDef => ({ armor: 0, res: 0, resT: {}, con: 1, eva: 0, tough: 55, loop: [d.basic], ...d });

export const HELPERS: Record<string, FoeDef> = {
  toadling: HELPER({ id: 'toadling', name: 'Toadling', hp: 90, basic: 'toadlick', resT: { fire: -0.25 } }),
  spiderling: HELPER({ id: 'spiderling', name: 'Spiderling', hp: 70, eva: 0.1, basic: 'nip', resT: { fire: -0.3 } }),
  squire: HELPER({ id: 'squire', name: 'Squire', hp: 150, armor: 15, con: 2, basic: 'jab', loop: ['jab', 'polish'] }),
  skeleton: HELPER({ id: 'skeleton', name: 'Skeleton', hp: 130, armor: 6, basic: 'bonk', resT: { light: -0.5, void: 0.4 } }),
  whelp: HELPER({ id: 'whelp', name: 'Whelp', hp: 170, armor: 10, eva: 0.12, far: true, basic: 'spark', resT: { fire: 0.6, water: -0.3 } }),
};

export const BOSSES: BossDef[] = [
  {
    id: 'mossback', name: 'Mossback', title: 'the Bridge Troll', level: 1, gold: 60,
    blurb: 'Big, slow, and a little hurt that nobody pays the toll.', helpers: 'Calls a Toadling when hurt.',
    tips: ['Hates fire, shrugs off earth.', 'Big single hits: armor works well.', 'Takes naps. Rude ones.'],
    hp: 950, armor: 8, res: 0, resT: { fire: -0.25, earth: 0.3 }, con: 2, eva: 0, tough: 110,
    basic: 'slam', loop: [], rules: [],
    phases: [{ at: 1, loop: ['slam', 'flail', 'boulder', 'nap'], acts: 1 }, { at: 0.5, loop: ['calltoad', 'stomp', 'flail', 'slam', 'boulder'], acts: 1, say: 'Mossback has decided to take this personally.' }],
    sky: ['#25345c', '#3d5a86'], ground: ['#3b8a70', '#2b6b5e'], hills: '#33477a',
  },
  {
    id: 'skitter', name: 'Mother Skitter', title: 'the Silk Queen', level: 2, gold: 90,
    blurb: 'Eight eyes, eight legs, several hundred children.', helpers: 'Hatches Spiderlings all fight long.',
    tips: ['Many small bites wear out constitution fast.', 'Hates fire and air. Dodges plain shots.', 'Hits that reach everyone clear the brood.'],
    hp: 1650, armor: 14, res: 0, resT: { fire: -0.2, air: -0.2, earth: 0.2 }, con: 3, eva: 0.15, tough: 150,
    basic: 'bites', loop: [], rules: [],
    phases: [{ at: 1, loop: ['eggs', 'bites', 'web', 'pounce', 'venom'], acts: 1 }, { at: 0.5, loop: ['scurry', 'eggs', 'pounce', 'bites', 'venom', 'bites'], acts: 1, say: 'Mother Skitter has run out of patience and into the rafters.' }],
    sky: ['#2b2140', '#54366b'], ground: ['#5a4a6e', '#3c3052'], hills: '#3a2b55',
  },
  {
    id: 'hollowplate', name: 'Sir Hollowplate', title: 'the Empty Knight', level: 3, gold: 130,
    blurb: 'A suit of armor that never noticed its knight had left.', helpers: 'Calls two Squires who patch the armor.',
    tips: ['Heavy armor that holds for five hits a round.', 'Wear out its constitution first, or go around the armor.', 'Water rusts it. Plain hits barely scratch it.'],
    hp: 1700, armor: 38, res: 0.05, resT: { plain: 0.1, water: -0.3, void: -0.1, fire: 0.15, earth: 0.15 }, con: 5, eva: 0, tough: 200,
    basic: 'cleave', loop: [], rules: [{ if: 'heroArmor', n: 45, move: 'sunder', cd: 3 }],
    phases: [{ at: 1, loop: ['cleave', 'guard', 'lance', 'bash', 'squires'], acts: 1 }, { at: 0.55, loop: ['rally', 'lance', 'cleave', 'guard', 'squires', 'bash'], acts: 1, say: 'The helmet falls off Sir Hollowplate. There is nothing under it.' }],
    sky: ['#3b4a63', '#8a9bb3'], ground: ['#7c8a72', '#5c6a56'], hills: '#56657f',
  },
  {
    id: 'vesper', name: 'Vesper Pale', title: 'the Polite Lich', level: 4, gold: 180,
    blurb: 'Died of boredom four hundred years ago. Still bored.', helpers: 'Raises Skeletons.',
    tips: ['Floats out of reach of Touch and plain Area.', 'Unravels your buffs unless they are hushed.', 'Everything special it does is magic. Silence hurts it.'],
    hp: 1840, armor: 14, res: 0.24, resT: { light: -0.35, fire: -0.15, void: 0.4, plain: 0.05 }, con: 3, eva: 0.08, tough: 250, far: true,
    basic: 'touch', loop: [], rules: [{ if: 'heroBuffs', n: 2, move: 'dispel', cd: 3 }, { if: 'alone', n: 4, move: 'bones', cd: 5 }],
    phases: [{ at: 1, loop: ['soulbolt', 'bones', 'hex', 'graveward', 'frostfan', 'manaburn'], acts: 1 }, { at: 0.5, loop: ['deathbell', 'soulbolt', 'graveward', 'frostfan', 'hex', 'manaburn', 'soulbolt'], acts: 1, say: '"Oh," says Vesper Pale. "You are actually trying."' }],
    sky: ['#101a2e', '#2c4a5c'], ground: ['#3a4a52', '#26343c'], hills: '#1f3140',
  },
  {
    id: 'kilnheart', name: 'Kilnheart', title: 'the Elder Dragon', level: 5, gold: 260,
    blurb: 'Older than the mountain it sleeps in. It built the mountain.', helpers: 'Calls two flying Whelps.',
    tips: ['A Deep Breath always comes before Kiln Breath. Be ready.', 'Its scales learn the element you used last. Mix them up.', 'Water and void bite deepest. Fire does almost nothing.'],
    hp: 2700, armor: 30, res: 0.12, resT: { fire: 0.6, water: -0.25, void: -0.15, earth: 0.1 }, con: 4, eva: 0.04, tough: 320,
    basic: 'claws', loop: [], rules: [{ if: 'field', n: 3, move: 'tail', cd: 3 }],
    phases: [
      { at: 1, loop: ['claws', 'scales', 'tail', 'inhale', 'firebreath'], acts: 1 },
      { at: 0.65, loop: ['takeoff', 'whelps', 'dive', 'scales', 'claws', 'inhale', 'firebreath'], acts: 1, say: 'Kilnheart opens its other eye.' },
      { at: 0.3, loop: ['roar', 'claws', 'inhale', 'firebreath', 'tail', 'claws'], acts: 1, say: 'The mountain begins to glow.' },
    ],
    sky: ['#3a1622', '#a8452c'], ground: ['#5c3630', '#3c2326'], hills: '#5a2430',
  },
];

/** The practice yard's dummy. Its armor, resistance and constitution can be set by hand. */
export const DUMMY: BossDef = {
  id: 'dummy', name: 'Padded Percival', title: 'the Practice Dummy', level: 0, gold: 0,
  blurb: 'Does not mind. Has never minded.', helpers: '', tips: [],
  hp: 5000, armor: 10, res: 0, resT: {}, con: 3, eva: 0, tough: 150,
  basic: 'thwack', loop: [], rules: [], phases: [{ at: 1, loop: ['thwack'], acts: 1 }],
  sky: ['#4a7fb0', '#a9d4e6'], ground: ['#7bb068', '#5a8f50'], hills: '#6a98b8',
};

export const BOSS: Record<string, BossDef> = Object.fromEntries([...BOSSES, DUMMY].map((b) => [b.id, b]));
