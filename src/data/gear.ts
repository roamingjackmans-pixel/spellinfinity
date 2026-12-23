// What you wear and hold. Everything is open from the start; each piece shifts your stats and brings one perk.
export interface Stats {
  hp: number;
  armor: number;
  res: number;
  mana: number;
  con: number;
  eva: number;
  crit: number;
}
export type Slot = 'main' | 'off' | 'outfit';
export type PerkId = 'zap' | 'lead' | 'power' | 'riposte' | 'firstCheap' | 'mender' | 'heavyhand' | 'none';
export interface GearDef {
  id: string;
  slot: Slot;
  name: string;
  text: string;
  add: Partial<Stats>;
  /** Main hand: how your free Strike lands each turn. */
  strike?: { hits: number; dmg: number; far?: boolean };
  perk: PerkId;
  perkText: string;
}

export const BASE_STATS: Stats = { hp: 420, armor: 10, res: 0, mana: 100, con: 2, eva: 0.05, crit: 0.05 };

export const GEAR: GearDef[] = [
  { id: 'sword', slot: 'main', name: 'Sword', text: 'Two clean cuts a turn.', add: { con: 1 }, strike: { hits: 2, dmg: 38 }, perk: 'none', perkText: 'Steady: +1 constitution.' },
  { id: 'daggers', slot: 'main', name: 'Twin Daggers', text: 'Four quick stabs that wear armor down.', add: { eva: 0.07 }, strike: { hits: 4, dmg: 19 }, perk: 'none', perkText: 'Light on your feet: +7% dodge.' },
  { id: 'hammer', slot: 'main', name: 'Warhammer', text: 'One enormous swing.', add: { mana: -10 }, strike: { hits: 1, dmg: 92 }, perk: 'heavyhand', perkText: 'Your Strike staggers foes.' },
  { id: 'wand', slot: 'main', name: 'Wand', text: 'One zap from any distance.', add: { mana: 20 }, strike: { hits: 1, dmg: 32, far: true }, perk: 'zap', perkText: 'The zap carries the element of the last spell you cast.' },
  { id: 'staff', slot: 'main', name: 'Staff', text: 'More mana, weaker swings.', add: { mana: 30 }, strike: { hits: 1, dmg: 26 }, perk: 'lead', perkText: 'Your creatures and turrets hit 20% harder.' },

  { id: 'shield', slot: 'off', name: 'Tower Shield', text: 'Hide behind it.', add: { armor: 16, con: 2, mana: -10 }, perk: 'none', perkText: '+16 armor and +2 constitution.' },
  { id: 'orb', slot: 'off', name: 'Crystal Orb', text: 'It hums when you lie.', add: {}, perk: 'power', perkText: 'Your spells are 12% stronger.' },
  { id: 'spellbook', slot: 'off', name: 'Spellbook', text: 'Dog-eared and slightly singed.', add: { mana: 15 }, perk: 'firstCheap', perkText: 'The first spell each turn costs 8 less.' },
  { id: 'parry', slot: 'off', name: 'Parrying Blade', text: 'For people who like being swung at.', add: { armor: 5 }, perk: 'riposte', perkText: 'Attackers take 20 back for every melee hit.' },

  { id: 'robe', slot: 'outfit', name: 'Star Robe', text: 'All pockets, no protection.', add: { mana: 25, res: 0.08, hp: -40 }, perk: 'none', perkText: '+25 mana and 8% resistance.' },
  { id: 'leathers', slot: 'outfit', name: 'Traveler Leathers', text: 'Broken in on three continents.', add: { hp: 50, eva: 0.08, armor: 5, con: 1 }, perk: 'none', perkText: 'A bit of everything.' },
  { id: 'plate', slot: 'outfit', name: 'Plate Armor', text: 'You clank.', add: { armor: 26, con: 1, mana: -20, eva: -0.05 }, perk: 'none', perkText: '+26 armor, but heavy.' },
  { id: 'mantle', slot: 'outfit', name: 'Druid Mantle', text: 'Something lives in the hood.', add: { hp: 30, mana: 10, res: 0.05 }, perk: 'mender', perkText: 'Your healing and shields are 25% stronger.' },
];

export const GEAR_BY_ID: Record<string, GearDef> = Object.fromEntries(GEAR.map((g) => [g.id, g]));

export interface Loadout {
  main: string;
  off: string;
  outfit: string;
}
export const DEFAULT_GEAR: Loadout = { main: 'sword', off: 'shield', outfit: 'leathers' };

export function gearStats(g: Loadout): Stats {
  const s = { ...BASE_STATS };
  for (const id of [g.main, g.off, g.outfit]) for (const [k, v] of Object.entries(GEAR_BY_ID[id]?.add ?? {})) s[k as keyof Stats] += v;
  s.eva = Math.max(0, s.eva);
  return s;
}

/** One-fight supplies bought in town. Up to three come along; each works once and costs no mana. */
export interface ItemDef {
  id: string;
  name: string;
  price: number;
  text: string;
  glyph: string;
  color: string;
  heal?: number;
  mana?: number;
  fx?: { k: string; n: number; r: number; foe?: boolean };
  charge?: boolean;
}
export const ITEMS: ItemDef[] = [
  { id: 'draught', name: 'Healing Draught', price: 40, text: 'Heals 140.', glyph: '+', color: '#e8506a', heal: 140 },
  { id: 'phial', name: 'Mana Phial', price: 45, text: '+45 mana this turn.', glyph: '~', color: '#4a86ff', mana: 45 },
  { id: 'smoke', name: 'Smoke Pot', price: 35, text: '50% dodge until your next turn.', glyph: 'o', color: '#93a0bd', fx: { k: 'evade', n: 0.5, r: 1 } },
  { id: 'whetstone', name: 'Whetstone', price: 30, text: 'Strikes hit 60% harder for 4 rounds.', glyph: '/', color: '#c9d2e2', fx: { k: 'weapon', n: 0.6, r: 4 } },
  { id: 'acid', name: 'Flask of Acid', price: 50, text: 'A foe loses 25 armor for 4 rounds.', glyph: 'v', color: '#9bd13f', fx: { k: 'brittle', n: 25, r: 4, foe: true } },
  { id: 'gem', name: 'Charged Gem', price: 70, text: 'Release your first spell for free.', glyph: '*', color: '#c79bff', charge: true },
];
export const ITEM: Record<string, ItemDef> = Object.fromEntries(ITEMS.map((i) => [i.id, i]));
