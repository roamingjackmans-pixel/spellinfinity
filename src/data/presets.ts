// Ready-made spells and three-spell sets, for a quick start and for the bots that check the bosses' difficulty.
import type { CondId } from './cards';
import type { Base } from './elements';
import type { Cards, Spell } from '../core/spell';
import type { Loadout } from './gear';

export const sp = (name: string, els: Base[], sections: Cards[], whole: Cards = {}, cond?: CondId): Spell => ({ name, els, sections: sections.map((cards) => ({ cards })), whole, ...(cond ? { cond } : {}) });

export interface Preset {
  id: string;
  name: string;
  text: string;
  gear: Loadout;
  spells: [Spell, Spell, Spell];
}

export const PRESETS: Preset[] = [
  {
    id: 'apprentice', name: "Apprentice's Kit", text: 'A bolt, a shield and a heal. Simple and honest.', gear: { main: 'sword', off: 'shield', outfit: 'leathers' },
    spells: [sp('Fire Bolt', ['fire'], [{ missile: 1, damage: 1 }]), sp('Stone Guard', ['earth'], [{ self: 1, armor: 1, protection: 1 }]), sp('Mending', ['water'], [{ self: 1, protection: 2 }])],
  },
  {
    id: 'canyon', name: 'Canyon Choir', text: 'Volleys that wear out armor, then bounce between helpers.', gear: { main: 'staff', off: 'orb', outfit: 'robe' },
    spells: [sp('Echo Volley', ['air', 'earth'], [{ missile: 1, damage: 2, spray: 1 }]), sp('Gravity Lance', ['earth', 'void'], [{ missile: 1, damage: 3 }]), sp('Aurora Balm', ['air', 'light'], [{ self: 1, protection: 2 }])],
  },
  {
    id: 'tinker', name: "Tinker's Yard", text: 'Turrets and guards do the fighting while you repair and shout.', gear: { main: 'staff', off: 'spellbook', outfit: 'mantle' },
    spells: [sp('Seed Turret', ['earth', 'light'], [{ turret: 1, damage: 2 }]), sp('Boulderback', ['earth'], [{ summon: 1, protection: 1, damage: 1 }]), sp('Rally', [], [{ self: 2, command: 2, reinforce: 1 }], { sustain: 1 })],
  },
  {
    id: 'duelist', name: 'The Duelist', text: 'Enchant the blade, crack the armor, then swing.', gear: { main: 'daggers', off: 'parry', outfit: 'leathers' },
    spells: [sp('Steel Edge', ['fire', 'earth'], [{ self: 1, weapon: 2, damage: 2 }]), sp('Shadow Lance', ['void', 'light'], [{ missile: 1, damage: 3 }]), sp('Elixir Guard', ['fire', 'water'], [{ self: 1, armor: 2, protection: 1 }])],
  },
  {
    id: 'skyfall', name: 'Skyfall', text: 'Bury them under falling rocks and hope to be standing when they land.', gear: { main: 'wand', off: 'orb', outfit: 'robe' },
    spells: [sp('Meteor', ['fire', 'earth', 'void'], [{ missile: 1, damage: 3 }]), sp('Mirage', ['fire', 'water', 'light'], [{ self: 1, protection: 1 }]), sp('Dream Dart', ['water', 'void', 'light'], [{ missile: 1, damage: 2 }])],
  },
  {
    id: 'saboteur', name: 'The Saboteur', text: 'Take everything away from them, one piece at a time.', gear: { main: 'wand', off: 'spellbook', outfit: 'robe' },
    spells: [sp('Unmake', ['void'], [{ missile: 1, armor: 2, damage: 1 }]), sp('Siren Volley', ['water', 'air', 'void'], [{ missile: 1, damage: 2, spray: 1 }]), sp('Oath Lance', ['fire', 'water', 'void'], [{ missile: 1, damage: 2 }])],
  },
];

/** One ready-made spell for every job in town. */
export const TOWN_BOOK: Spell[] = [
  sp('Quiet Haggler', ['fire', 'earth', 'light'], [{ self: 1, voice: 2 }], { hush: 1 }),
  sp('Clever Fingers', ['fire', 'water', 'earth'], [{ self: 1, craft: 3 }]),
  sp('Long Stride', ['air'], [{ self: 1, stride: 3 }]),
  sp('Good Guess', ['earth', 'light'], [{ self: 1, mind: 2 }]),
  sp('Honest Eyes', ['light'], [{ self: 1, senses: 3 }]),
  sp('Stone Elbow', ['earth'], [{ self: 1, body: 2 }]),
  sp('Kind Hands', ['water'], [{ touch: 1, protection: 2 }]),
  sp('Plain Truth', [], [{ self: 1, read: 1, time: 1 }]),
  sp('Undo', [], [{ touch: 1, break: 1 }]),
];
/** The three you start with. */
export const TOWN_PRESETS = TOWN_BOOK.slice(0, 3) as [Spell, Spell, Spell];
