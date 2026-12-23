// The 41 elements: 6 single, 15 pairs, 20 triples. Each one is a list of effect ops with numbers (the rules for each op
// live in core/ops.ts), plus how it splits, what it summons and what it looks like. Nothing here is special-cased.
export type Base = 'fire' | 'water' | 'air' | 'earth' | 'void' | 'light';
export const BASES: Base[] = ['fire', 'water', 'air', 'earth', 'void', 'light'];

export type ElId =
  | Base
  | 'elixir' | 'thunder' | 'steel' | 'ghostflame' | 'star' | 'breath' | 'clay' | 'ink' | 'mirror' | 'echo' | 'silence' | 'aurora' | 'gravity' | 'seed' | 'shadow'
  | 'tempest' | 'quicksilver' | 'oath' | 'mirage' | 'bell' | 'wisp' | 'wish' | 'meteor' | 'gold' | 'eclipse' | 'awakening' | 'siren' | 'glowtide' | 'fossil'
  | 'wildwood' | 'dream' | 'levity' | 'dandelion' | 'haunt' | 'time';

export type OpId =
  | 'burn' | 'slow' | 'mend' | 'reach' | 'push' | 'stagger' | 'tough' | 'strip' | 'mark' | 'drain' | 'blast' | 'pierce' | 'again' | 'aura' | 'breath' | 'adapt'
  | 'blind' | 'mirror' | 'echo' | 'silence' | 'ribbon' | 'pull' | 'grow' | 'ambush' | 'combo' | 'pour' | 'oath' | 'decoy' | 'toll' | 'wisp' | 'wish' | 'meteor'
  | 'gold' | 'flip' | 'awaken' | 'charm' | 'link' | 'fossil' | 'sprout' | 'dream' | 'lift' | 'seeds' | 'phase' | 'delay';

export interface Op {
  op: OpId;
  [param: string]: number | string;
}

/** How Spray splits: shot weights (repeated if there are more shots), where they go, and an optional twist. */
export interface Split {
  name: string;
  text: string;
  w: number[];
  to: 'focus' | 'fan' | 'random';
  sure?: boolean;
  late?: boolean;
  crit?: number;
  pierce?: number;
  heal?: number;
  extra?: number;
}

export type SummonBody = 'blob' | 'beast' | 'bird' | 'golem' | 'ghost' | 'snake' | 'bug' | 'plant' | 'knight' | 'fish';
export type Trait = 'guard' | 'swift' | 'flying' | 'healer' | 'bomb' | 'thorny' | 'leech' | 'heavy' | 'mana' | 'lucky';
export interface SummonDef {
  name: string;
  body: SummonBody;
  trait: Trait;
  hp: number;
  atk: number;
}

export type Shape = 'orb' | 'shard' | 'wave' | 'star' | 'ring' | 'petal' | 'skull' | 'bell' | 'coin' | 'leaf' | 'feather' | 'drop' | 'bolt' | 'moon' | 'cube' | 'flame' | 'eye' | 'note' | 'seed' | 'rock';

export interface ElementDef {
  id: ElId;
  name: string;
  of: Base[];
  lore: string;
  /** What it does in a fight. {op.param} and {op.param%} are filled from the ops. */
  text: string;
  /** What it brings outside a fight. */
  outside: string;
  ops: Op[];
  split: Split;
  summon: SummonDef;
  look: { a: string; b: string; shape: Shape };
}

export const TRAITS: Record<Trait, string> = {
  guard: 'takes hits for you',
  swift: 'attacks twice for less',
  flying: 'cannot be hit by melee',
  healer: 'heals you a little each round',
  bomb: 'bursts when it falls',
  thorny: 'hurts whatever strikes it',
  leech: 'heals itself with every bite',
  heavy: 'hits hard and staggers',
  mana: 'brings you 8 mana each turn',
  lucky: 'often lands critical hits',
};

const E = (d: ElementDef): ElementDef => d;

export const ELEMENTS: ElementDef[] = [
  // ---- Tier 1
  E({ id: 'fire', name: 'Fire', of: ['fire'], lore: 'It only knows how to want more.',
    text: 'Sets foes burning for {burn.pct%} of the hit over {burn.r} rounds. Burning ignores armor.',
    outside: 'Warms, cooks, lights the way and makes a point in an argument.',
    ops: [{ op: 'burn', pct: 0.5, r: 3 }],
    split: { name: 'Sparks', text: 'each spark is hotter than the last', w: [0.7, 0.95, 1.35], to: 'focus' },
    summon: { name: 'Emberling', body: 'blob', trait: 'bomb', hp: 0.9, atk: 1.1 }, look: { a: '#ff6a2b', b: '#ffd36b', shape: 'flame' } }),
  E({ id: 'water', name: 'Water', of: ['water'], lore: 'Patient, and it always gets there.',
    text: 'Slows foes for {slow.r} rounds: their attacks land one hit fewer. Heals mend {mend.pct%} more.',
    outside: 'Wears down stubborn locks and stubborn people.',
    ops: [{ op: 'slow', r: 2 }, { op: 'mend', pct: 0.35 }],
    split: { name: 'Rain', text: 'the drops spread evenly over every foe', w: [1], to: 'fan' },
    summon: { name: 'Puddle Otter', body: 'beast', trait: 'healer', hp: 1.1, atk: 0.8 }, look: { a: '#3fa7ff', b: '#bfe6ff', shape: 'drop' } }),
  E({ id: 'air', name: 'Air', of: ['air'], lore: 'Never where you left it.',
    text: 'Reaches any distance and never leaves you exposed. Pushes foes back: their next melee attack is {push.n%} weaker. Buffs add {push.eva%} dodge.',
    outside: 'The fastest road between two towns.',
    ops: [{ op: 'reach', v: 1 }, { op: 'push', n: 0.4, eva: 0.12 }],
    split: { name: 'Gusts', text: 'the gusts cannot be dodged', w: [1.05], to: 'random', sure: true },
    summon: { name: 'Gale Finch', body: 'bird', trait: 'swift', hp: 0.7, atk: 1.15 }, look: { a: '#a9f0df', b: '#ffffff', shape: 'feather' } }),
  E({ id: 'earth', name: 'Earth', of: ['earth'], lore: 'Has all the time in the world.',
    text: 'Staggers foes until they lose a turn. Anything that lasts stays {tough.r} rounds longer and is {tough.hp%} sturdier.',
    outside: 'Work done with it lasts for generations.',
    ops: [{ op: 'stagger', k: 0.55 }, { op: 'tough', r: 2, hp: 0.5 }],
    split: { name: 'Shards', text: 'one boulder and a scatter of pebbles', w: [1.9, 0.6, 0.6], to: 'focus' },
    summon: { name: 'Boulderback', body: 'golem', trait: 'guard', hp: 1.6, atk: 0.8 }, look: { a: '#b08a4f', b: '#e6c98f', shape: 'rock' } }),
  E({ id: 'void', name: 'Void', of: ['void'], lore: 'The place where something used to be.',
    text: 'Strips one strength or shield from each foe it touches. A foe with none left takes {strip.bare%} more. Buffs and heals cleanse one harmful effect from you.',
    outside: 'Undoes locks, debts and enchantments.',
    ops: [{ op: 'strip', n: 1, shield: 2, bare: 0.2 }],
    split: { name: 'Gaps', text: 'half of it arrives after the foe has acted', w: [1.2], to: 'focus', late: true },
    summon: { name: 'Nulling', body: 'ghost', trait: 'mana', hp: 0.8, atk: 0.9 }, look: { a: '#7b4bd6', b: '#1b1030', shape: 'orb' } }),
  E({ id: 'light', name: 'Light', of: ['light'], lore: 'Nothing hides from it.',
    text: 'Reveals and marks foes. The next hit on a marked foe is a critical for {mark.crit%} damage.',
    outside: 'Shows lies, hidden doors and hidden prices.',
    ops: [{ op: 'mark', crit: 1.5 }],
    split: { name: 'Rays', text: 'every other ray strikes the mark the last one made', w: [0.95], to: 'focus', sure: true },
    summon: { name: 'Lantern Moth', body: 'bug', trait: 'lucky', hp: 0.7, atk: 1 }, look: { a: '#ffe27a', b: '#ffffff', shape: 'star' } }),

  // ---- Tier 2
  E({ id: 'elixir', name: 'Elixir', of: ['fire', 'water'], lore: 'Water that learned to burn.',
    text: 'You heal for {drain.pct%} of the damage it deals.',
    outside: 'A generous round of drinks. People like you more.',
    ops: [{ op: 'drain', pct: 0.75 }],
    split: { name: 'Droplets', text: 'fewer, richer drops that also mend you', w: [1.5], to: 'focus', heal: 0.1, extra: -1 },
    summon: { name: 'Bottle Imp', body: 'blob', trait: 'leech', hp: 1, atk: 1 }, look: { a: '#ff5fa2', b: '#ffd0e4', shape: 'drop' } }),
  E({ id: 'thunder', name: 'Thunder', of: ['fire', 'air'], lore: 'Air cracked open by heat.',
    text: 'A beat after the spell, a blast goes off on each foe it touched for {blast.pct%} of the hit, and half that on everyone else.',
    outside: 'Announces you a mile away.',
    ops: [{ op: 'blast', pct: 0.55 }],
    split: { name: 'Forks', text: 'one long fork, then smaller ones that jump around', w: [1.5, 0.75, 0.75], to: 'random' },
    summon: { name: 'Clapper Ram', body: 'beast', trait: 'heavy', hp: 1, atk: 1 }, look: { a: '#ffd23f', b: '#6b7bff', shape: 'bolt' } }),
  E({ id: 'steel', name: 'Steel', of: ['fire', 'earth'], lore: 'Rock that survived the fire and came out stubborn.',
    text: 'Ignores {pierce.pct%} of armor. Anything it makes is {tough.hp%} sturdier.',
    outside: 'Good tools, honest work, a firm no.',
    ops: [{ op: 'pierce', pct: 1 }, { op: 'tough', r: 0, hp: 0.4 }],
    split: { name: 'Nails', text: 'an even row of nails, plus one more', w: [0.85], to: 'focus', extra: 1 },
    summon: { name: 'Tin Sentinel', body: 'knight', trait: 'guard', hp: 1.4, atk: 0.8 }, look: { a: '#9fb2c8', b: '#ffffff', shape: 'shard' } }),
  E({ id: 'ghostflame', name: 'Ghostflame', of: ['fire', 'void'], lore: 'Burns cold and backward, turning ash into what it used to be.',
    text: 'When it ends, it runs once more in reverse at {again.pct%} strength. Lasting things rebuild themselves once.',
    outside: 'Unburns letters, unbreaks bridges.',
    ops: [{ op: 'again', pct: 0.6 }],
    split: { name: 'Cinders', text: 'they fly out weak and come back strong', w: [0.8, 1, 1.2], to: 'focus' },
    summon: { name: 'Ashen Hound', body: 'beast', trait: 'swift', hp: 0.8, atk: 1 }, look: { a: '#57e0c8', b: '#2b3a6b', shape: 'flame' } }),
  E({ id: 'star', name: 'Star', of: ['fire', 'light'], lore: 'A fire too proud to go out.',
    text: 'Burns every foe on the field for {aura.pct%} of its power as it passes, and every round while it lasts.',
    outside: 'You are the center of every room.',
    ops: [{ op: 'aura', pct: 0.3 }],
    split: { name: 'Starfall', text: 'scatters across the field', w: [1.1], to: 'fan', crit: 0.1 },
    summon: { name: 'Sunspot', body: 'blob', trait: 'thorny', hp: 1, atk: 1 }, look: { a: '#ffb52e', b: '#fff6c9', shape: 'star' } }),
  E({ id: 'breath', name: 'Breath', of: ['water', 'air'], lore: 'The warm, damp start of anything alive.',
    text: 'Each touch has a {breath.ch%} chance to swing again. Lasting things live a round longer each round they connect.',
    outside: 'A second wind on any long road.',
    ops: [{ op: 'breath', ch: 0.42, pct: 0.85 }],
    split: { name: 'Exhale', text: 'starts strong and trails off', w: [1.4, 1, 0.7], to: 'focus' },
    summon: { name: 'Mist Calf', body: 'beast', trait: 'healer', hp: 1.2, atk: 0.8 }, look: { a: '#9ad8ff', b: '#e9fff8', shape: 'wave' } }),
  E({ id: 'clay', name: 'Clay', of: ['water', 'earth'], lore: "Ground that's open to suggestions.",
    text: 'Strikes with whichever damage type the foe resists least, for {adapt.pct%} more. Buffs give {adapt.res%} resistance to whatever hit you last.',
    outside: 'Becomes any key, any part, any mask.',
    ops: [{ op: 'adapt', pct: 0.15, res: 0.25 }],
    split: { name: 'Pellets', text: 'soft pellets that all find the weak spot', w: [1.05], to: 'focus' },
    summon: { name: 'Mudling', body: 'golem', trait: 'guard', hp: 1.5, atk: 0.8 }, look: { a: '#c9825a', b: '#f0c6a4', shape: 'cube' } }),
  E({ id: 'ink', name: 'Ink', of: ['water', 'void'], lore: 'Water that swallowed the dark.',
    text: 'Foes it touches are blinded for {blind.r} rounds and miss {blind.n%} of their hits.',
    outside: 'Blots out names, prices and signatures.',
    ops: [{ op: 'blind', n: 0.6, r: 3 }],
    split: { name: 'Blots', text: 'splatters over everyone', w: [1], to: 'fan' },
    summon: { name: 'Inkfin', body: 'fish', trait: 'flying', hp: 0.8, atk: 0.9 }, look: { a: '#34305e', b: '#8d86d6', shape: 'drop' } }),
  E({ id: 'mirror', name: 'Mirror', of: ['water', 'light'], lore: 'A pool that stares back.',
    text: 'A reflection of the spell also strikes another foe at {mirror.pct%} strength (the same foe if it is alone). Buffs are {mirror.buff%} stronger.',
    outside: 'People agree with someone who looks like them.',
    ops: [{ op: 'mirror', pct: 0.45, buff: 0.3 }],
    split: { name: 'Facets', text: 'two equal halves and a bright sliver', w: [1.2, 1.2, 0.6], to: 'random' },
    summon: { name: 'Looking-Glass Swan', body: 'bird', trait: 'thorny', hp: 0.9, atk: 1 }, look: { a: '#8fe3ff', b: '#fff7d1', shape: 'shard' } }),
  E({ id: 'echo', name: 'Echo', of: ['air', 'earth'], lore: "The canyon's answer to the wind.",
    text: 'Each touch bounces to another foe at {echo.pct%} strength, then again, weaker each time. Against a lone foe it comes back once at {echo.solo%}.',
    outside: 'Say it once and the whole market has heard it.',
    ops: [{ op: 'echo', pct: 0.6, solo: 0.4, n: 2 }],
    split: { name: 'Repeats', text: 'the same shot, again and again', w: [1], to: 'focus' },
    summon: { name: 'Canyon Toad', body: 'beast', trait: 'heavy', hp: 1.1, atk: 0.95 }, look: { a: '#4fb7a5', b: '#d6fff4', shape: 'ring' } }),
  E({ id: 'silence', name: 'Silence', of: ['air', 'void'], lore: 'Air with the sound taken out.',
    text: 'Builds silence. When it takes hold, the foe cannot use magic, shouts or special moves for {silence.r} rounds.',
    outside: 'Nobody hears the door, the purse or the footsteps.',
    ops: [{ op: 'silence', k: 1.1, r: 2 }],
    split: { name: 'Hushes', text: 'small, quiet and never dodged', w: [0.95], to: 'focus', sure: true },
    summon: { name: 'Mute Owl', body: 'bird', trait: 'flying', hp: 0.8, atk: 0.95 }, look: { a: '#8a94b8', b: '#2a2f4a', shape: 'ring' } }),
  E({ id: 'aurora', name: 'Aurora', of: ['air', 'light'], lore: 'Wind you can see.',
    text: 'Leaves a ribbon of light: you gain a shield worth {ribbon.pct%} of its power.',
    outside: 'A lit path that makes the road feel short.',
    ops: [{ op: 'ribbon', pct: 0.4 }],
    split: { name: 'Ribbons', text: 'drifting ribbons that find anyone', w: [1.05], to: 'random', sure: true },
    summon: { name: 'Ribbon Drake', body: 'snake', trait: 'guard', hp: 1.3, atk: 0.8 }, look: { a: '#7dffb8', b: '#c79bff', shape: 'wave' } }),
  E({ id: 'gravity', name: 'Gravity', of: ['earth', 'void'], lore: 'A hollow that wants to be filled.',
    text: 'Drags every other foe into the target: they take {pull.pct%} of the hit and end up within reach. A lone foe is crushed for {pull.solo%} more.',
    outside: 'Things and people drift toward you.',
    ops: [{ op: 'pull', pct: 0.45, solo: 0.25 }],
    split: { name: 'Wells', text: 'each well pulls harder than the one before', w: [0.6, 1, 1.4], to: 'focus' },
    summon: { name: 'Sinkhole Crab', body: 'bug', trait: 'guard', hp: 1.4, atk: 0.8 }, look: { a: '#5a3f9e', b: '#c4a6ff', shape: 'orb' } }),
  E({ id: 'seed', name: 'Seed', of: ['earth', 'light'], lore: 'Sunlight buried long enough to get ideas.',
    text: 'Starts at {grow.base%} strength and grows {grow.per%} every round of the fight, up to {grow.cap%}. Lasting things grow faster.',
    outside: 'Slow to start, unbeatable by evening.',
    ops: [{ op: 'grow', base: 0.75, per: 0.1, cap: 1.75 }],
    split: { name: 'Sowing', text: 'a broad handful with one more seed', w: [0.9], to: 'fan', extra: 1 },
    summon: { name: 'Sprout Knight', body: 'plant', trait: 'healer', hp: 1.1, atk: 0.9 }, look: { a: '#c6d94a', b: '#7a5a2a', shape: 'seed' } }),
  E({ id: 'shadow', name: 'Shadow', of: ['void', 'light'], lore: 'The truce line between them.',
    text: 'The first touch of this spell each round is unseen and hits {ambush.pct%} harder. Buffs hide you ({ambush.eva%} dodge) until you next attack.',
    outside: 'You were never here.',
    ops: [{ op: 'ambush', pct: 0.75, eva: 0.35 }],
    split: { name: 'Slivers', text: 'one long knife and its shadows', w: [1.8, 0.6, 0.6], to: 'focus', crit: 0.05 },
    summon: { name: 'Dusk Cat', body: 'beast', trait: 'lucky', hp: 0.8, atk: 1.15 }, look: { a: '#4b4468', b: '#d9d2ff', shape: 'moon' } }),

  // ---- Tier 3
  E({ id: 'tempest', name: 'Tempest', of: ['fire', 'water', 'air'], lore: 'Thunder over the sea, growing teeth.',
    text: 'Each touch makes the next one this turn {combo.step%} stronger, up to {combo.cap%} more. Half of it carries into your next turn.',
    outside: 'Momentum. Once you start talking, nobody can stop you.',
    ops: [{ op: 'combo', step: 0.09, cap: 1.1 }],
    split: { name: 'Squall', text: 'many fast drops, one extra', w: [0.8], to: 'random', extra: 1 },
    summon: { name: 'Stormling', body: 'bird', trait: 'swift', hp: 0.8, atk: 1 }, look: { a: '#4f7bff', b: '#ffcf5a', shape: 'bolt' } }),
  E({ id: 'quicksilver', name: 'Quicksilver', of: ['fire', 'water', 'earth'], lore: 'Steel that refuses to hold a shape.',
    text: 'Each recast in a turn costs {pour.off%} less and pours into a new form: a blade that halves armor, a lance that never misses, a wave that hits everyone.',
    outside: 'Pours into any keyhole and out the other side.',
    ops: [{ op: 'pour', off: 0.4 }],
    split: { name: 'Beads', text: 'beads that slip half through armor', w: [0.9], to: 'random', pierce: 0.5 },
    summon: { name: 'Mercury Jack', body: 'blob', trait: 'thorny', hp: 1.2, atk: 1 }, look: { a: '#cfd8e6', b: '#ff9d6b', shape: 'drop' } }),
  E({ id: 'oath', name: 'Oath', of: ['fire', 'water', 'void'], lore: 'Ink that burns whoever breaks it.',
    text: 'The first foe it touches is sworn: this spell hits it {oath.up%} harder and everyone else {oath.down%} weaker, and the foe burns every time it acts.',
    outside: 'A promise nobody dares to break.',
    ops: [{ op: 'oath', up: 0.35, down: 0.4, burn: 0.12 }],
    split: { name: 'Vows', text: 'all of them for one foe', w: [1.05], to: 'focus', sure: true },
    summon: { name: 'Sworn Blade', body: 'knight', trait: 'heavy', hp: 1, atk: 1.05 }, look: { a: '#b3203c', b: '#2a1430', shape: 'eye' } }),
  E({ id: 'mirage', name: 'Mirage', of: ['fire', 'water', 'light'], lore: 'A Mirror made of heat, always one hill away.',
    text: 'Leaves a false copy of you (up to {decoy.max}). Each copy may take a hit meant for you, then bursts into flame.',
    outside: 'Three of you walk in. The merchant bargains with the wrong one.',
    ops: [{ op: 'decoy', max: 3, burn: 25 }],
    split: { name: 'Shimmer', text: 'false shots around a true one', w: [0.5, 2, 0.5], to: 'random' },
    summon: { name: 'Heat Haze Fox', body: 'beast', trait: 'bomb', hp: 0.8, atk: 1 }, look: { a: '#ff9e7a', b: '#9be8ff', shape: 'wave' } }),
  E({ id: 'bell', name: 'Bell', of: ['fire', 'air', 'earth'], lore: 'Steel that found its voice.',
    text: 'Every third touch tolls, striking all foes for {toll.dmg} and staggering them. Lasting things and armor toll when struck.',
    outside: 'Everyone stops and listens.',
    ops: [{ op: 'toll', every: 3, dmg: 30, k: 60 }],
    split: { name: 'Chimes', text: 'an even peal, so it tolls every time', w: [0.95], to: 'random' },
    summon: { name: 'Bellwether', body: 'golem', trait: 'heavy', hp: 1.2, atk: 0.9 }, look: { a: '#e0a13a', b: '#fff0b8', shape: 'bell' } }),
  E({ id: 'wisp', name: "Will-o'-Wisp", of: ['fire', 'air', 'void'], lore: "Ghostflame that drifts, hoping you'll follow.",
    text: 'When a touched foe dies, or a touched boss loses an eighth of its health, a wisp leaves it and hunts a foe for {wisp.dmg}.',
    outside: 'Leads you down the short road, or leads others down the long one.',
    ops: [{ op: 'wisp', dmg: 110, r: 4 }],
    split: { name: 'Flickers', text: 'they wander before they strike', w: [1.1], to: 'random', late: true },
    summon: { name: 'Lost Lantern', body: 'ghost', trait: 'flying', hp: 0.7, atk: 1 }, look: { a: '#7dffe0', b: '#6a4bd6', shape: 'flame' } }),
  E({ id: 'wish', name: 'Wish', of: ['fire', 'air', 'light'], lore: 'A Star that came down to hear you out.',
    text: 'Each touch has a {wish.ch%} chance to come true: double damage, up to 25 of your mana back, or a great heal.',
    outside: 'Sometimes the answer is just yes.',
    ops: [{ op: 'wish', ch: 0.26 }],
    split: { name: 'Hopes', text: 'more small chances', w: [0.8], to: 'focus', extra: 1 },
    summon: { name: 'Lucky Comet', body: 'bug', trait: 'lucky', hp: 0.8, atk: 1 }, look: { a: '#fff2a8', b: '#ff8bd0', shape: 'star' } }),
  E({ id: 'meteor', name: 'Meteor', of: ['fire', 'earth', 'void'], lore: 'Gravity with a grudge.',
    text: 'Falls from the sky after the foes have acted, striking everyone at {meteor.pct%} strength ({meteor.side%} away from the target). Nothing blocks or dodges it.',
    outside: 'Nobody argues with a crater.',
    ops: [{ op: 'meteor', pct: 1.45, side: 0.7 }],
    split: { name: 'Shower', text: 'one huge rock and falling scraps', w: [2, 0.5, 0.5], to: 'random' },
    summon: { name: 'Crater Brute', body: 'golem', trait: 'heavy', hp: 1.1, atk: 1.05 }, look: { a: '#a8412a', b: '#ffb35a', shape: 'rock' } }),
  E({ id: 'gold', name: 'Gold', of: ['fire', 'earth', 'light'], lore: 'Steel that fell in love with the sun.',
    text: 'Gilds foes for {gold.r} rounds. Gilded foes pay {gold.mana} mana for every tenth of their health they lose (less for helpers), {gold.kill} when they die, and extra coin after the fight.',
    outside: 'Opens doors, purses and minds.',
    ops: [{ op: 'gold', r: 3, mana: 20, kill: 30 }],
    split: { name: 'Coins', text: 'flipped coins, some lucky', w: [0.95], to: 'random', crit: 0.12 },
    summon: { name: 'Gilded Beetle', body: 'bug', trait: 'mana', hp: 1, atk: 0.9 }, look: { a: '#ffcc33', b: '#fff3bd', shape: 'coin' } }),
  E({ id: 'eclipse', name: 'Eclipse', of: ['fire', 'void', 'light'], lore: 'A Star wearing a Shadow as a mask.',
    text: "Flips effects: a foe's strengths become weaknesses, and your afflictions become strengths. A foe with nothing to flip is dimmed: {flip.weak%} weaker for a round.",
    outside: 'Turns an insult into a compliment.',
    ops: [{ op: 'flip', weak: 0.28 }],
    split: { name: 'Phases', text: 'waxes, then wanes', w: [0.8, 1.6, 0.8], to: 'focus' },
    summon: { name: 'Umbra Lion', body: 'beast', trait: 'thorny', hp: 1.1, atk: 1 }, look: { a: '#2c1c4a', b: '#ffc14d', shape: 'moon' } }),
  E({ id: 'awakening', name: 'Awakening', of: ['water', 'air', 'earth'], lore: 'Clay that was given Breath.',
    text: 'The spell gets up and repeats itself at {awaken.pct%} strength for {awaken.r} rounds (up to {awaken.max} at once). A creature learns one of your other spells.',
    outside: 'The broom sweeps, the cart rolls, the letter delivers itself.',
    ops: [{ op: 'awaken', pct: 0.4, r: 2, max: 3 }],
    split: { name: 'Litter', text: 'each one picks its own foe', w: [1], to: 'random' },
    summon: { name: 'Woken Statue', body: 'golem', trait: 'swift', hp: 1.2, atk: 0.9 }, look: { a: '#8fd18a', b: '#e3c9a0', shape: 'cube' } }),
  E({ id: 'siren', name: 'Siren Song', of: ['water', 'air', 'void'], lore: 'A lovely voice with nobody behind it.',
    text: 'Builds charm. A charmed foe turns its next attack on its own side, or on itself if it is alone.',
    outside: 'The best haggling voice there is. Slightly unfair.',
    ops: [{ op: 'charm', k: 0.65 }],
    split: { name: 'Verses', text: 'one verse for everyone', w: [1], to: 'fan', sure: true },
    summon: { name: 'Reef Singer', body: 'fish', trait: 'healer', hp: 0.9, atk: 0.9 }, look: { a: '#5ad1c9', b: '#d08bff', shape: 'note' } }),
  E({ id: 'glowtide', name: 'Glowtide', of: ['water', 'air', 'light'], lore: 'An Aurora that fell into the sea and came back as living threads.',
    text: 'Links every foe it touches for {link.r} rounds: they share {link.pct%} of all damage. A lone linked foe takes {link.solo%} more from everything.',
    outside: 'Ties a whole room together.',
    ops: [{ op: 'link', pct: 0.5, solo: 0.15, r: 2 }],
    split: { name: 'Threads', text: 'one thread to every foe', w: [1.05], to: 'fan' },
    summon: { name: 'Thread Jelly', body: 'fish', trait: 'healer', hp: 1, atk: 0.9 }, look: { a: '#58f0d0', b: '#f2ff9b', shape: 'ring' } }),
  E({ id: 'fossil', name: 'Fossil', of: ['water', 'earth', 'void'], lore: 'Clay holding the shape of something gone.',
    text: 'Builds stone. A petrified foe loses its turn, and the next hit shatters it for {fossil.pct%} more.',
    outside: 'Keeps things exactly as they are.',
    ops: [{ op: 'fossil', k: 0.8, pct: 1 }],
    split: { name: 'Bones', text: 'heavy to begin, light to end', w: [1.4, 1, 0.6], to: 'focus' },
    summon: { name: 'Bone Lizard', body: 'snake', trait: 'heavy', hp: 1.2, atk: 0.9 }, look: { a: '#cdbf9f', b: '#6d5b7a', shape: 'skull' } }),
  E({ id: 'wildwood', name: 'Wildwood', of: ['water', 'earth', 'light'], lore: 'One Seed, one rain, no supervision.',
    text: 'Every touch sprouts growth (up to {sprout.max}). Each round, every growth strikes a foe for {sprout.dmg}, mends you for {sprout.heal} and roots foes in place.',
    outside: 'By noon there is a shortcut through the hedge.',
    ops: [{ op: 'sprout', n: 1, dmg: 4, heal: 2, k: 5, max: 10 }],
    split: { name: 'Thicket', text: 'plants itself everywhere', w: [0.9], to: 'fan', extra: 1 },
    summon: { name: 'Bramble Bear', body: 'plant', trait: 'thorny', hp: 1.3, atk: 0.9 }, look: { a: '#4fae4a', b: '#ffe08a', shape: 'leaf' } }),
  E({ id: 'dream', name: 'Dream', of: ['water', 'void', 'light'], lore: "A Mirror showing a room you're not in.",
    text: 'Builds sleep. A sleeping foe loses its turn. Damage it takes is stored and lands all at once when it wakes, {dream.pct%} stronger.',
    outside: 'Tomorrow they will think it was their own idea.',
    ops: [{ op: 'dream', k: 0.5, pct: 0.35 }],
    split: { name: 'Lullabies', text: 'soft, and never dodged', w: [0.95], to: 'focus', sure: true },
    summon: { name: 'Pillow Ghost', body: 'ghost', trait: 'mana', hp: 0.9, atk: 0.8 }, look: { a: '#8a7bff', b: '#ffd9f4', shape: 'moon' } }),
  E({ id: 'levity', name: 'Levity', of: ['air', 'earth', 'void'], lore: 'Gravity that looked down and changed its mind.',
    text: 'Lifts foes, then drops them at the end of the round for {lift.pct%} of the hit, ignoring armor. Buffs float you above melee ({lift.eva%} dodge).',
    outside: 'Over the wall, over the river, over the queue.',
    ops: [{ op: 'lift', pct: 0.4, k: 0.2, eva: 0.2 }],
    split: { name: 'Bubbles', text: 'they float up and pop anywhere', w: [1], to: 'random' },
    summon: { name: 'Balloon Whale', body: 'fish', trait: 'flying', hp: 1.1, atk: 0.9 }, look: { a: '#c9b6ff', b: '#a8f0ff', shape: 'orb' } }),
  E({ id: 'dandelion', name: 'Dandelion', of: ['air', 'earth', 'light'], lore: 'A Seed with travel plans.',
    text: 'When it ends, it splits into {seeds.n} small copies at {seeds.pct%} strength that find their own targets. The copies do not split.',
    outside: 'One letter becomes a hundred.',
    ops: [{ op: 'seeds', n: 3, pct: 0.24 }],
    split: { name: 'Puff', text: 'a whole puff of tiny seeds', w: [0.65], to: 'fan', extra: 2 },
    summon: { name: 'Fluff Sprite', body: 'plant', trait: 'swift', hp: 0.7, atk: 0.9 }, look: { a: '#fdf6d8', b: '#9ccf6a', shape: 'seed' } }),
  E({ id: 'haunt', name: 'Haunt', of: ['air', 'void', 'light'], lore: 'A Shadow that lost its owner.',
    text: 'Passes through shields, walls and dodges, and treats armor as already worn down. Buffs make melee pass through you ({phase.melee%} less).',
    outside: 'Walks through the locked door.',
    ops: [{ op: 'phase', melee: 0.35 }],
    split: { name: 'Whispers', text: 'they come from behind', w: [1], to: 'random', crit: 0.08 },
    summon: { name: 'Coatless Shade', body: 'ghost', trait: 'leech', hp: 0.8, atk: 1.05 }, look: { a: '#d7e6ff', b: '#6e6aa6', shape: 'skull' } }),
  E({ id: 'time', name: 'Time', of: ['earth', 'void', 'light'], lore: 'A Shadow crossing stone, like a sundial.',
    text: "Builds delay. A delayed foe loses its turn and falls behind on its pattern. You gain {delay.mana} mana next turn for each cast, up to {delay.cap}.",
    outside: 'An hour that takes a minute.',
    ops: [{ op: 'delay', k: 0.45, mana: 6, cap: 24 }],
    split: { name: 'Seconds', text: 'half now, half later', w: [1.15], to: 'focus', late: true },
    summon: { name: 'Clock Heron', body: 'bird', trait: 'mana', hp: 0.9, atk: 0.9 }, look: { a: '#d8b36a', b: '#5b6fa8', shape: 'eye' } }),
];

export const ELEMENT: Record<ElId, ElementDef> = Object.fromEntries(ELEMENTS.map((e) => [e.id, e])) as Record<ElId, ElementDef>;

const KEY = new Map(ELEMENTS.map((e) => [[...e.of].sort().join('+'), e.id]));

/** The element made by one to three different base elements, in any order. */
export function combine(bases: Base[]): ElId | null {
  return KEY.get([...new Set(bases)].sort().join('+')) ?? null;
}

/** The element's fight text with its numbers filled in. */
export function elementText(id: ElId): string {
  const e = ELEMENT[id];
  return e.text.replace(/\{(\w+)\.(\w+)(%?)\}/g, (_m, op: string, key: string, pct: string) => {
    const v = Number(e.ops.find((o) => o.op === op)?.[key] ?? NaN);
    return pct ? `${Math.round(v * 100)}%` : String(v);
  });
}
