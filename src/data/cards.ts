// The spell cards: carriers, skills, everyday skills, modifiers, counters and bindings. Costs and copy rules follow the
// owner's notes. A card has one effect: in fights, in town, or the same one in both (`where`).
export type Cat = 'carrier' | 'skill' | 'everyday' | 'modifier' | 'counter' | 'binding';
export type Carrier = 'self' | 'touch' | 'missile' | 'area' | 'wall' | 'trap' | 'summon' | 'altar' | 'turret';
/** Skills for fights. */
export type Skill = 'weapon' | 'armor' | 'stamina' | 'wellspring' | 'command' | 'precision' | 'reinforce' | 'dodge';
/** Skills for everyday life. They do nothing in a fight. */
export type TownSkill = 'body' | 'mind' | 'voice' | 'senses' | 'craft' | 'stride';
export type Where = 'fight' | 'town';
export type Modifier = 'damage' | 'protection' | 'time' | 'homing' | 'ricochet' | 'spray' | 'hush' | 'thrift';
export type Counter = 'read' | 'ward' | 'break';
export type Binding = 'sustain' | 'trigger' | 'vessel';
export type CardId = Carrier | Skill | TownSkill | Modifier | Counter | Binding;

export interface CardDef {
  id: CardId;
  name: string;
  cat: Cat;
  /** Mana for the first copy. Spray and Ricochet multiply instead. */
  cost: number;
  max: number;
  /** Belongs to the whole spell, not to one section. */
  whole?: boolean;
  where: Where | 'both';
  /** The one thing it does. */
  text: string;
  /** What each extra copy does. */
  more: string;
}

export const CARDS: CardDef[] = [
  { id: 'self', name: 'Self', cat: 'carrier', where: 'both', cost: 5, max: 5, text: 'Affects only you. Skill and Everyday cards live here.', more: 'Holds one more different Skill card.' },
  { id: 'touch', name: 'Touch', cat: 'carrier', where: 'both', cost: 5, max: 5, text: 'One target within reach. Cheap, but each cast at a foe leaves you exposed for the round.', more: 'Reaches one more target.' },
  { id: 'missile', name: 'Missile', cat: 'carrier', where: 'both', cost: 10, max: 5, text: 'One target at any range. Nimble foes can dodge it.', more: 'Flies faster, so it is dodged half as often.' },
  { id: 'area', name: 'Area', cat: 'carrier', where: 'both', cost: 15, max: 5, text: 'Everyone near you at half power. Cannot be dodged.', more: 'Reaches far foes too, and hits 10% harder.' },
  { id: 'wall', name: 'Wall', cat: 'carrier', where: 'fight', cost: 15, max: 5, text: 'A barrier that soaks melee hits for 2 rounds.', more: 'A bigger wall that soaks more.' },
  { id: 'trap', name: 'Trap', cat: 'carrier', where: 'fight', cost: 10, max: 5, text: 'Waits 3 rounds and springs on the next foe that acts. Cannot be dodged.', more: 'Springs one more time.' },
  { id: 'summon', name: 'Summon', cat: 'carrier', where: 'fight', cost: 30, max: 5, text: 'Calls a level 1 creature for 3 rounds. Every element calls a different one.', more: 'One creature level.' },
  { id: 'altar', name: 'Altar', cat: 'carrier', where: 'fight', cost: 20, max: 5, text: 'Stands for 3 rounds and gives its next section to you at the start of your turn, twice.', more: 'Two more uses, and it stands two rounds longer.' },
  { id: 'turret', name: 'Turret', cat: 'carrier', where: 'fight', cost: 20, max: 5, text: 'Fires twice a round at your target for 3 rounds.', more: 'Fires 25% faster.' },

  { id: 'weapon', name: 'Weapon', cat: 'skill', where: 'fight', cost: 10, max: 5, text: 'Your Strikes hit harder.', more: 'The same again.' },
  { id: 'armor', name: 'Armor', cat: 'skill', where: 'fight', cost: 10, max: 5, text: 'Extra armor against every hit.', more: 'The same again.' },
  { id: 'stamina', name: 'Stamina', cat: 'skill', where: 'fight', cost: 10, max: 5, text: 'More constitution, so your armor holds for more hits.', more: 'The same again.' },
  { id: 'wellspring', name: 'Wellspring', cat: 'skill', where: 'fight', cost: 10, max: 5, text: 'More mana every turn while it lasts.', more: 'The same again.' },
  { id: 'command', name: 'Command', cat: 'skill', where: 'fight', cost: 10, max: 5, text: 'Your creatures and turrets hit harder.', more: 'The same again.' },
  { id: 'precision', name: 'Precision', cat: 'skill', where: 'fight', cost: 5, max: 5, text: 'More critical hits.', more: 'The same again.' },
  { id: 'reinforce', name: 'Reinforce', cat: 'skill', where: 'fight', cost: 5, max: 5, text: 'Turrets, walls, traps and altars you make are stronger.', more: 'The same again.' },
  { id: 'dodge', name: 'Dodge', cat: 'skill', where: 'fight', cost: 5, max: 5, text: 'You dodge more often.', more: 'The same again.' },

  { id: 'body', name: 'Body', cat: 'everyday', where: 'town', cost: 10, max: 5, text: 'Strength. Wins at arm-wrestling.', more: 'The same again.' },
  { id: 'mind', name: 'Mind', cat: 'everyday', where: 'town', cost: 10, max: 5, text: 'Wits. Rules out wrong answers to riddles.', more: 'The same again.' },
  { id: 'voice', name: 'Voice', cat: 'everyday', where: 'town', cost: 10, max: 5, text: 'Haggling. Gets you better prices.', more: 'The same again.' },
  { id: 'senses', name: 'Senses', cat: 'everyday', where: 'town', cost: 5, max: 5, text: 'Spotting. Shows who is not the thief.', more: 'The same again.' },
  { id: 'craft', name: 'Craft', cat: 'everyday', where: 'town', cost: 5, max: 5, text: 'Lockpicking. Opens harder locks.', more: 'The same again.' },
  { id: 'stride', name: 'Stride', cat: 'everyday', where: 'town', cost: 5, max: 5, text: 'Travel. Gets you down long roads in time.', more: 'The same again.' },

  { id: 'damage', name: 'Damage', cat: 'modifier', where: 'fight', cost: 10, max: 5, text: 'Turns the spell harmful: 50 power.', more: '50 more power.' },
  { id: 'protection', name: 'Protection', cat: 'modifier', where: 'both', cost: 10, max: 5, text: 'Turns the spell helpful: heals 50.', more: '50 more healing.' },
  { id: 'time', name: 'Time', cat: 'modifier', where: 'both', cost: 10, max: 5, text: 'Makes the spell last longer: 3 rounds in a fight, 2 jobs in town. Damage is spread out for more in total.', more: 'The same again.' },
  { id: 'homing', name: 'Homing', cat: 'modifier', where: 'fight', cost: 5, max: 1, text: 'Shots and Strikes cannot be dodged.', more: '' },
  { id: 'ricochet', name: 'Ricochet', cat: 'modifier', where: 'fight', cost: 0, max: 5, text: 'Bounces to another target at half power, or back at 40% if there is nobody else. Multiplies the section cost.', more: 'One more bounce.' },
  { id: 'spray', name: 'Spray', cat: 'modifier', where: 'fight', cost: 0, max: 5, text: 'Splits into 3 shots at 60% power each. Every element splits its own way. Multiplies the section cost.', more: 'Two more shots.' },
  { id: 'hush', name: 'Hush', cat: 'modifier', where: 'both', cost: 5, max: 5, whole: true, text: 'Nobody can notice this spell, so nobody can strip it, aim at it or brace against it.', more: 'One level harder to detect.' },
  { id: 'thrift', name: 'Thrift', cat: 'modifier', where: 'fight', cost: 0, max: 2, whole: true, text: '20% cheaper, but it lands at the start of your next turn.', more: '40% cheaper, two turns later.' },

  { id: 'read', name: 'Read', cat: 'counter', where: 'both', cost: 5, max: 5, text: 'Shows what others are hiding: what they are about to do, and their real numbers.', more: 'One more round of warning.' },
  { id: 'ward', name: 'Ward', cat: 'counter', where: 'fight', cost: 10, max: 5, text: 'Blocks the next harmful effect put on you.', more: 'Blocks one more.' },
  { id: 'break', name: 'Break', cat: 'counter', where: 'both', cost: 15, max: 5, text: 'Ends one spell on the target. A shield is a spell too, and loses 90.', more: 'The same again.' },

  { id: 'sustain', name: 'Sustain', cat: 'binding', where: 'both', cost: 0, max: 1, whole: true, text: 'Stays on until you drop it. Its cost is locked out of your maximum mana. Self and Summon only.', more: '' },
  { id: 'trigger', name: 'Trigger', cat: 'binding', where: 'fight', cost: 10, max: 1, whole: true, text: 'Waits for a condition you choose, then casts itself.', more: '' },
  { id: 'vessel', name: 'Vessel', cat: 'binding', where: 'fight', cost: 20, max: 1, whole: true, text: 'Stores the spell in a gem. Hold up to 3 charges and release them for free on any turn.', more: '' },
];

export const CARD: Record<CardId, CardDef> = Object.fromEntries(CARDS.map((c) => [c.id, c])) as Record<CardId, CardDef>;
export const CARRIERS = CARDS.filter((c) => c.cat === 'carrier').map((c) => c.id as Carrier);
export const SKILLS = CARDS.filter((c) => c.cat === 'skill').map((c) => c.id as Skill);
export const TOWN_SKILLS = CARDS.filter((c) => c.cat === 'everyday').map((c) => c.id as TownSkill);
export const COUNTERS = CARDS.filter((c) => c.cat === 'counter').map((c) => c.id as Counter);
export const BINDINGS = CARDS.filter((c) => c.cat === 'binding').map((c) => c.id as Binding);

export type CondId = 'half' | 'hurt' | 'stagger' | 'helper' | 'buff' | 'low';
export const CONDS: { id: CondId; text: string }[] = [
  { id: 'half', text: 'when I drop below half health' },
  { id: 'low', text: 'when I drop below a quarter health' },
  { id: 'hurt', text: 'when one attack takes 60 or more from me' },
  { id: 'stagger', text: 'when a foe loses its turn' },
  { id: 'helper', text: 'when a helper joins the fight' },
  { id: 'buff', text: 'when a foe strengthens or shields itself' },
];
