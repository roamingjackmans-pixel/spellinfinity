// The spell cards: carriers, skills, modifiers, counters and bindings. Costs and copy rules follow the owner's notes.
export type Cat = 'carrier' | 'skill' | 'modifier' | 'counter' | 'binding';
export type Carrier = 'self' | 'touch' | 'missile' | 'area' | 'wall' | 'trap' | 'summon' | 'altar' | 'turret';
export type Skill = 'weapon' | 'armor' | 'body' | 'mind' | 'voice' | 'senses' | 'craft' | 'stride';
export type Modifier = 'damage' | 'protection' | 'time' | 'homing' | 'ricochet' | 'spray' | 'hush' | 'thrift';
export type Counter = 'read' | 'ward' | 'break';
export type Binding = 'sustain' | 'trigger' | 'vessel';
export type CardId = Carrier | Skill | Modifier | Counter | Binding;

export interface CardDef {
  id: CardId;
  name: string;
  cat: Cat;
  /** Mana for the first copy. Spray and Ricochet multiply instead. */
  cost: number;
  max: number;
  /** Belongs to the whole spell, not to one section. */
  whole?: boolean;
  /** What it does in a fight. */
  text: string;
  /** What each extra copy does. */
  more: string;
  /** What it is for outside a fight. */
  outside?: string;
}

export const CARDS: CardDef[] = [
  { id: 'self', name: 'Self', cat: 'carrier', cost: 5, max: 5, text: 'Affects only you. Weapon and Armor live here.', more: 'Holds one more different Skill card.' },
  { id: 'touch', name: 'Touch', cat: 'carrier', cost: 5, max: 5, text: 'One target within reach. Cheap, but each cast at a foe leaves you exposed for the round.', more: 'Reaches one more target.' },
  { id: 'missile', name: 'Missile', cat: 'carrier', cost: 10, max: 5, text: 'One target at any range. Nimble foes can dodge it.', more: 'Flies faster, so it is dodged half as often.' },
  { id: 'area', name: 'Area', cat: 'carrier', cost: 15, max: 5, text: 'Everyone near you at half power. Cannot be dodged.', more: 'Reaches far foes too, and hits 10% harder.' },
  { id: 'wall', name: 'Wall', cat: 'carrier', cost: 15, max: 5, text: 'A barrier that soaks melee hits for 2 rounds.', more: 'A bigger wall that soaks more.' },
  { id: 'trap', name: 'Trap', cat: 'carrier', cost: 10, max: 5, text: 'Waits 3 rounds and springs on the next foe that acts. Cannot be dodged.', more: 'Springs one more time.' },
  { id: 'summon', name: 'Summon', cat: 'carrier', cost: 30, max: 5, text: 'Calls a level 1 creature for 3 rounds. Every element calls a different one.', more: 'One creature level.' },
  { id: 'altar', name: 'Altar', cat: 'carrier', cost: 20, max: 5, text: 'Stands for 3 rounds and gives its next section to you at the start of your turn, twice.', more: 'Two more uses, and it stands two rounds longer.' },
  { id: 'turret', name: 'Turret', cat: 'carrier', cost: 20, max: 5, text: 'Fires twice a round at your target for 3 rounds.', more: 'Fires 25% faster.' },

  { id: 'weapon', name: 'Weapon', cat: 'skill', cost: 10, max: 5, text: 'Your Strikes hit harder.', more: 'The same again.', outside: 'Strike damage and accuracy, sparring, hunting' },
  { id: 'armor', name: 'Armor', cat: 'skill', cost: 10, max: 5, text: 'Extra armor against every hit.', more: 'The same again.', outside: 'Shrugging off knocks, falls and weather' },
  { id: 'body', name: 'Body', cat: 'skill', cost: 10, max: 5, text: 'More constitution, so your armor holds for more hits.', more: 'The same again.', outside: 'Strength, stamina, heavy lifting' },
  { id: 'mind', name: 'Mind', cat: 'skill', cost: 10, max: 5, text: 'More mana every turn while it lasts.', more: 'The same again.', outside: 'Learning, memory, reasoning' },
  { id: 'voice', name: 'Voice', cat: 'skill', cost: 10, max: 5, text: 'Your creatures and turrets hit harder.', more: 'The same again.', outside: 'Bartering, persuasion, leadership' },
  { id: 'senses', name: 'Senses', cat: 'skill', cost: 5, max: 5, text: 'More critical hits.', more: 'The same again.', outside: 'Sight, hearing, spotting lies' },
  { id: 'craft', name: 'Craft', cat: 'skill', cost: 5, max: 5, text: 'Turrets, walls, traps and altars you make are stronger.', more: 'The same again.', outside: 'Work speed, repairs, lockpicking' },
  { id: 'stride', name: 'Stride', cat: 'skill', cost: 5, max: 5, text: 'You dodge more often.', more: 'The same again.', outside: 'Running, climbing, fast travel' },

  { id: 'damage', name: 'Damage', cat: 'modifier', cost: 10, max: 5, text: 'Turns the spell harmful: 50 power.', more: '50 more power.' },
  { id: 'protection', name: 'Protection', cat: 'modifier', cost: 10, max: 5, text: 'Turns the spell helpful: heals 50.', more: '50 more healing.' },
  { id: 'time', name: 'Time', cat: 'modifier', cost: 10, max: 5, text: 'Makes the spell last 3 rounds longer. Damage or healing is spread out for more in total.', more: '3 more rounds.' },
  { id: 'homing', name: 'Homing', cat: 'modifier', cost: 5, max: 1, text: 'Shots and Strikes cannot be dodged.', more: '' },
  { id: 'ricochet', name: 'Ricochet', cat: 'modifier', cost: 0, max: 5, text: 'Bounces to another target at half power, or back at 40% if there is nobody else. Multiplies the section cost.', more: 'One more bounce.' },
  { id: 'spray', name: 'Spray', cat: 'modifier', cost: 0, max: 5, text: 'Splits into 3 shots at 60% power each. Every element splits its own way. Multiplies the section cost.', more: 'Two more shots.' },
  { id: 'hush', name: 'Hush', cat: 'modifier', cost: 5, max: 5, whole: true, text: 'Foes cannot see this spell, so they cannot strip it or aim at it.', more: 'One level harder to detect.', outside: 'Keeps people from noticing you are enchanted' },
  { id: 'thrift', name: 'Thrift', cat: 'modifier', cost: 0, max: 2, whole: true, text: '20% cheaper, but it lands at the start of your next turn.', more: '40% cheaper, two turns later.' },

  { id: 'read', name: 'Read', cat: 'counter', cost: 5, max: 5, text: 'Shows what every foe will do this round, and its full stats for the rest of the fight.', more: 'One more round of warning.', outside: 'Shows which spells someone is carrying' },
  { id: 'ward', name: 'Ward', cat: 'counter', cost: 10, max: 5, text: 'Blocks the next harmful effect put on you.', more: 'Blocks one more.', outside: "Cancels one copy of a Skill card used against you" },
  { id: 'break', name: 'Break', cat: 'counter', cost: 15, max: 5, text: 'Ends one spell on the target, or takes off 90 shield.', more: 'The same again.', outside: 'Ends enchantments on people and locks' },

  { id: 'sustain', name: 'Sustain', cat: 'binding', cost: 0, max: 1, whole: true, text: 'Stays on until you drop it. Its cost is locked out of your maximum mana. Self and Summon only.', more: '', outside: 'Everyday magic that never switches off' },
  { id: 'trigger', name: 'Trigger', cat: 'binding', cost: 10, max: 1, whole: true, text: 'Waits for a condition you choose, then casts itself.', more: '' },
  { id: 'vessel', name: 'Vessel', cat: 'binding', cost: 20, max: 1, whole: true, text: 'Stores the spell in a gem. Hold up to 3 charges and release them for free on any turn.', more: '', outside: 'Sell or lend a spell to anyone' },
];

export const CARD: Record<CardId, CardDef> = Object.fromEntries(CARDS.map((c) => [c.id, c])) as Record<CardId, CardDef>;
export const CARRIERS = CARDS.filter((c) => c.cat === 'carrier').map((c) => c.id as Carrier);
export const SKILLS = CARDS.filter((c) => c.cat === 'skill').map((c) => c.id as Skill);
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
