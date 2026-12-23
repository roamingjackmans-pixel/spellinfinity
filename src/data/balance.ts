// Every tuned number that is not part of one element, boss or piece of gear. `npm run balance` checks them with bots.
export const B = {
  power: 50, // damage or healing of one Damage or Protection copy
  copies: [0, 1, 2.5, 4.5, 7, 10], // cost of n copies of one card
  sprayCost: [1, 2, 3.5, 5.5, 8, 11],
  ricochetCost: [1, 1.5, 2.25, 3.25, 4.5, 6],
  chainCost: [1, 1.25, 1.5],
  thrift: [0, 0.2, 0.4],
  elementCost: [0, 4, 7, 10], // per spell, by number of elements

  worn: 0.4, // armor left once constitution runs out for the round
  resCap: 0.85,
  evaCap: 0.75,
  crit: 1.6,
  exposed: 0.08, // extra damage taken per Touch cast at a foe this round
  exposedMax: 0.32,
  healFade: 0.8, // each further heal on the same target in one turn
  enrageFrom: 12, // round from which bosses gain might every round
  enrage: 0.12,

  shotShare: 0.6, // one Spray shot
  bounceShare: 0.5,
  bounceSolo: 0.4,
  dotShare: 0.5, // Damage + Time: per round
  dotRounds: 3,
  hotShare: 0.5,
  areaShare: 0.5,
  areaMore: 0.1,
  areaHeal: 0.65,

  rounds: 3, // Skill cards, summons, turrets, altars, traps
  zoneRounds: 2, // walls
  timeRounds: 3,

  skill: { weapon: 0.3, armor: 14, stamina: 1, wellspring: 9, command: 0.3, precision: 0.12, reinforce: 0.2, dodge: 0.09 },
  hinder: { weapon: 0.12, armor: 12, stamina: 1, wellspring: 0.08, command: 0.16, precision: 0.12, reinforce: 14, dodge: 0.12 },
  weaponDamage: 22, // extra per Strike hit, per Damage copy
  thorns: 0.3, // Armor + Damage
  reflect: 0.45, // Damage + Protection + Time
  keen: 0.3, // Precision + Damage: critical damage
  resist: 0.14, // Protection + Time
  bodyRegen: 16,
  steady: 0.2, // Command + Protection: less from special moves
  charge: 35, // Dodge + Damage: next Strike
  hindrance: 0.12, // Time alone on a foe
  breakShield: 90, // shield points one Break removes

  wall: 55,
  wallProtection: 60,
  wallDamage: 0.6,
  trapDamage: 1.2,
  turretShots: 2,
  turretDamage: 0.27,
  turretFaster: 0.25,
  turretHeal: 0.2,
  altarUses: 2,
  summonHp: 65,
  summonAtk: 23,
  summonDamage: 0.5,
  fieldMax: 4, // things you can have standing at once

  castsMax: 40, // safety stop per turn
  strikeCasts: 1,
};
