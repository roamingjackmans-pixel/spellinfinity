// The town: one place for each kind of everyday magic, and an infirmary where the healing from fights works just the same.
// "Only the gap counts": your copies minus theirs, 10% each.
import type { TownSkill } from './cards';
import type { ElId } from './elements';

export type PlaceId = 'market' | 'tower' | 'road' | 'library' | 'tavern' | 'docks';
export interface PlaceDef {
  id: PlaceId;
  name: string;
  skill: TownSkill;
  who: string;
  hello: string;
  how: string;
}
export const PLACES: PlaceDef[] = [
  { id: 'market', name: 'Market Stall', skill: 'voice', who: 'Odile the Merchant', hello: '"Everything is a bargain, dear. Some of it is even for you."', how: 'Haggle with Voice. Every copy you have over hers is 10% off. Every copy she has over you is 10% on.' },
  { id: 'tower', name: 'Locked Tower', skill: 'craft', who: 'Three old locks', hello: 'Nobody has lived here for a century. The locks have not been told.', how: 'Open a chest with Craft. Match the lock and it opens. Harder locks hide more coin.' },
  { id: 'road', name: 'Post Road', skill: 'stride', who: 'Postmaster Finch', hello: '"Three parcels, one of you. How fast are you, exactly?"', how: 'Travel fast with Stride. Match the distance to arrive on time. Beat it for double pay.' },
  { id: 'library', name: 'Old Library', skill: 'mind', who: 'Scholar Wen', hello: '"One riddle. No books, no shouting, no turning the scholar into a frog."', how: 'Answer a riddle. Each copy of Mind you have over the scholar crosses out a wrong answer.' },
  { id: 'tavern', name: 'The Tipsy Newt', skill: 'senses', who: 'Three suspicious strangers', hello: 'One of them has your coin purse. All of them are whistling.', how: 'Find the thief. Each copy of Senses you have over their sleight of hand clears an innocent.' },
  { id: 'docks', name: 'The Docks', skill: 'body', who: 'The arm-wrestling table', hello: '"Elbows on the barrel. No biting this time."', how: 'Arm-wrestle with Body. Match your rival to win. Stronger rivals pay better.' },
];
export const PLACE: Record<PlaceId, PlaceDef> = Object.fromEntries(PLACES.map((p) => [p.id, p])) as Record<PlaceId, PlaceDef>;

export const SKILL_AT = Object.fromEntries(PLACES.map((p) => [p.skill, p])) as Record<TownSkill, PlaceDef>;
/** What each everyday skill is for, in a word. */
export const TOWN_WORD: Record<TownSkill, string> = { voice: 'haggling', craft: 'lockpicking', stride: 'travel', mind: 'riddles', senses: 'spotting thieves', body: 'arm-wrestling' };

/** The everyday skill each element helps, by its place, and by how many copies. It adds nothing to any other. */
export const LOVES: Record<ElId, [PlaceId, number]> = {
  fire: ['docks', 1], water: ['tower', 1], air: ['road', 1], earth: ['docks', 1], void: ['tower', 1], light: ['tavern', 1],
  elixir: ['market', 1], thunder: ['road', 1], steel: ['docks', 1], ghostflame: ['library', 1], star: ['market', 1], breath: ['road', 1], clay: ['tower', 1], ink: ['market', 1], mirror: ['market', 1],
  echo: ['market', 1], silence: ['tower', 1], aurora: ['road', 1], gravity: ['docks', 1], seed: ['library', 1], shadow: ['tavern', 1],
  tempest: ['road', 2], quicksilver: ['tower', 2], oath: ['tavern', 2], mirage: ['tavern', 2], bell: ['docks', 2], wisp: ['road', 2], wish: ['library', 2], meteor: ['docks', 2], gold: ['market', 2],
  eclipse: ['library', 2], awakening: ['docks', 2], siren: ['market', 2], glowtide: ['tavern', 2], fossil: ['docks', 2], wildwood: ['road', 2], dream: ['market', 2], levity: ['road', 2], dandelion: ['road', 2],
  haunt: ['tower', 2], time: ['library', 2],
};

export const RIDDLES: { q: string; a: string; no: [string, string, string] }[] = [
  { q: 'I have cities but no houses, rivers but no water. What am I?', a: 'A map', no: ['A dream', 'A dollhouse', 'A drought'] },
  { q: 'The more you take, the more you leave behind. What are they?', a: 'Footsteps', no: ['Coins', 'Secrets', 'Breaths'] },
  { q: 'I speak without a mouth and hear without ears. What am I?', a: 'An echo', no: ['A merchant', 'A book', 'A bell'] },
  { q: 'What gets wetter the more it dries?', a: 'A towel', no: ['A river', 'A sponge cake', 'A toad'] },
  { q: 'What has a neck but no head?', a: 'A bottle', no: ['A snake', 'A road', 'A ghost'] },
  { q: 'What can fill a room but takes up no space?', a: 'Light', no: ['Smoke', 'Gold', 'Relatives'] },
  { q: 'What breaks the moment you say its name?', a: 'Silence', no: ['A curse', 'Glass', 'A promise'] },
  { q: 'What goes up and never comes down?', a: 'Your age', no: ['A dragon', 'The moon', 'The rent'] },
  { q: 'What has teeth but cannot bite?', a: 'A comb', no: ['A troll', 'A trap', 'A skeleton'] },
  { q: 'What belongs to you, but others use it more?', a: 'Your name', no: ['Your sword', 'Your hat', 'Your mana'] },
  { q: 'What runs all day and never gets tired?', a: 'Water', no: ['A horse', 'A postmaster', 'A clock'] },
  { q: 'What has one eye and cannot see?', a: 'A needle', no: ['A cyclops', 'A storm', 'A potato'] },
  { q: 'What can you keep after giving it to someone?', a: 'Your word', no: ['A gift', 'A cold', 'A secret'] },
  { q: 'What is so light a feather weighs more, yet nobody holds it long?', a: 'Your breath', no: ['A cloud', 'A shadow', 'A spell'] },
];
/** Who turns up hurt, and how. */
export const PATIENTS = [
  ['Wilf', 'Lost a staring contest with a goose'], ['Auntie Brine', 'Bee stings, all of them'], ['The Baker', 'Grabbed the tray'], ['Little Moss', 'Fell out of the same tree twice'], ['A mime', 'Will not say'],
  ['Dockhand Bo', 'Elbow against barrel'], ['Sir Somebody', 'Tripped on his own cape'], ['The Night Watch', 'Walked into the day watch'], ['Nan Pepper', 'Danced on a table that was not there'],
] as const;
export const STRANGERS = ['Tall Pim', 'Old Marrow', 'Miss Quill', 'Barnaby Oats', 'The Twin', 'The Other Twin', 'Captain Suds', 'Nell Thimble'];
export const RIVALS = ['Dockhand Bo', 'Granny Anvil', 'The Ferryman', 'Bricks', 'Big Lottie', 'A very calm bear'];
export const PARCELS = [['Birthday cake', 'Mill Pond'], ['Love letter', 'Fernhollow'], ['Angry letter', 'Fernhollow'], ['Box of bees', 'High Pasture'], ['Sealed urn', 'Gravel Bay'], ['One left boot', 'Cloudgate'], ['Royal summons', 'Cloudgate'], ['Live lobster', 'Gravel Bay']] as const;
