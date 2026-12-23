# Design as built

Numbers live in `src/data/*` (cards, elements, bosses, gear, town) and `src/data/balance.ts` (everything else). This
page explains them. If it disagrees with the code, the code is right and this page needs fixing.

## A turn
1. Mana refills. Anything held back until your turn lands (altars, Thrift).
2. You act: cast any of your three spells as often as your mana allows, use supplies, and Strike once for free.
   Keys: 1-3 cast, 4-6 supplies, S strike, Q next target, E end turn. A supply leaves your bag only when it is used.
3. End turn. Your creatures and turrets act, then the boss and its helpers.
4. The round closes: falling and delayed hits land, lifted foes drop, burns and healing tick, timers run down.

## A hit, in order
1. Critical or marked: multiplied first (x1.6).
2. **Armor** takes a flat amount off. It holds in full for as many hits a round as the target has **constitution**, then
   only 40% of it counts until the next round.
3. **Resistance** takes a percentage off what is left (general resistance plus the element's own; a mixed element uses
   the average over its base elements).
4. A shield soaks what remains, then health.

100 armor, 2 constitution, four hits of 120: 20 + 20 + 80 + 80 = 200. A unit test holds this example.

## Spells
A spell has one use. Every card says where it works: fights only, town only, or both, and then it does the same in both.

| Fights only | Town only | Both |
|---|---|---|
| Wall, Trap, Summon, Altar, Turret | Body, Mind, Voice, Senses, Craft, Stride | Self, Touch, Missile, Area |
| Weapon, Armor, Stamina, Wellspring, Command, Precision, Reinforce, Dodge | | Protection, Time, Hush, Sustain |
| Damage, Homing, Ricochet, Spray, Thrift, Ward, Trigger, Vessel | | Read, Break |

A spell is one to three sections (one in town). Each section has one Carrier plus any other cards. Hush, Thrift and the Binding cards
apply to the whole spell.

Cost of a section = (sum of card cost x copies) x Spray x Ricochet x place in the chain.

| Copies | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| Cost of one card | x1 | x2.5 | x4.5 | x7 | x10 |
| Spray | x2 | x3.5 | x5.5 | x8 | x11 |
| Ricochet | x1.5 | x2.25 | x3.25 | x4.5 | x6 |

The second section costs x1.25 and the third x1.5. An element adds a flat 4, 7 or 10 for one, two or three bases.

- Damage is 50 power a copy, Protection heals 50 a copy.
- With Time, 50% lands each round for 3 rounds.
- Spray: 3 shots (then +2) at 60% each. Every element splits its own way.
- Area is half power to everyone near. Touch at a foe adds 8% damage taken that round, up to 32%.
- Skills on yourself improve you; with Damage and a foe they hinder that foe instead. Both last 3 rounds. Every card and
  the element keep an effect of their own, so they add up. Casting the same spell again refreshes it and never stacks.
- Read shows foes' next moves. Ward blocks harmful effects. Break ends effects or 90 points of shield.
- Cards that would do nothing are refused in the workshop with the reason: Ward on something harmful, Read or Break on a
  Wall or Summon, Spray, Ricochet or Homing on healing, a Trap or Turret with nothing to give, Thrift with Trigger or Vessel.
- Sustain stays on and locks its mana, and gives it back when nothing of the spell is left. Trigger waits for a condition. Vessel stores up to three charges.

## Elements
Six bases, 15 pairs, 20 triples: 41. Each has its own trick, creature, way of splitting, look and use in town. See the
Codex in the game, or `src/data/elements.ts`. Control effects (stagger, silence, charm, sleep, stone, delay) fill a meter;
each boss needs more every time, so nothing can be locked down forever. A control effect always costs the foe one whole
turn, whether it lands before or after the foe has acted.

## Gear
One main hand, one off hand, one outfit. Each shifts stats and has one perk. The main hand sets the free Strike.

## Bosses
| | Health | Armor | Con. | Resist. | What it tests |
|---|---|---|---|---|---|
| Mossback | 950 | 8 | 2 | 0% | Nothing much: any set wins |
| Mother Skitter | 1650 | 14 | 3 | 0% | Many small bites, a brood to clear, dodging |
| Sir Hollowplate | 1700 | 38 | 5 | 5% | Getting through or around heavy armor |
| Vesper Pale | 1840 | 14 | 3 | 24% | Reach, magic, and having your buffs taken away |
| Kilnheart | 2700 | 30 | 4 | 12% | Three phases, a breath to prepare for, scales that learn your element |

Their next move is hidden unless you read it. After round 12 a boss hits 12% harder every round.

## Town
Three separate town spells, 100 mana a day. Each does one job: one everyday skill, healing, Read or Break. Only the gap
counts: your copies of the skill minus theirs.

| Place | Skill | What happens |
|---|---|---|
| Market Stall | Voice | 10% off (or on) per copy of gap; sells supplies for fights |
| Locked Tower | Craft | Three chests, harder ones pay more |
| Post Road | Stride | Three deliveries; two copies over the distance pays double |
| Old Library | Mind | A riddle; each copy of gap crosses out a wrong answer |
| The Tipsy Newt | Senses | Find the thief; each copy of gap clears an innocent |
| The Docks | Body | Arm-wrestle one of three rivals |
| Infirmary | healing | Three wounds of 40 to 200 health. Heals land for what they do in a fight; people pay when whole |

An element helps one skill, by one copy (single base) or two (mixed), and is refused on any other. Read shows real numbers.
Break ends one spell: the enchantment on a better chest, or a rival bracing against you. If someone reads better than your spell is hushed, they
notice and brace. Spells last one job, two more per Time card, or stay on with Sustain. Each place has work once a day;
sleeping at the inn starts the next one. The Practice Yard has a dummy whose armor, constitution and resistance you set.

## Balance targets
Random but sensible three-spell sets, played by a bot: boss 1 about 100%, boss 2 about 95%, boss 3 about 65%, boss 4
about 40%, boss 5 about 10%. At least two ready-made sets beat every boss. No element is far above or below the rest.
