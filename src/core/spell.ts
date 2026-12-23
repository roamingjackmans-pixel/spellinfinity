// A spell as cards: what is allowed, what it costs, what it is called and what it says it does.
import { B } from '../data/balance';
import { BINDINGS, CARD, CARRIERS, CONDS, SKILLS, TOWN_SKILLS, type CardId, type Carrier, type CondId, type Skill, type TownSkill, type Where } from '../data/cards';
import { combine, ELEMENT, ELEMENTS, type Base, type ElId } from '../data/elements';
import { LOVES, PLACE, SKILL_AT, TOWN_WORD } from '../data/town';

export type Cards = Partial<Record<CardId, number>>;
export interface Section {
  cards: Cards;
}
export interface Spell {
  name: string;
  els: Base[];
  sections: Section[];
  /** Cards that belong to the whole spell: Hush, Thrift and the bindings. */
  whole: Cards;
  cond?: CondId;
}

export const n = (s: Section | undefined, id: CardId): number => s?.cards[id] ?? 0;
export const carrierOf = (s: Section): Carrier | null => CARRIERS.find((c) => n(s, c) > 0) ?? null;
export const skillsOf = (s: Section): Skill[] => SKILLS.filter((c) => n(s, c) > 0);
export const elementOf = (s: Spell): ElId | null => (s.els.length ? combine(s.els) : null);
export const bindingOf = (s: Spell): CardId | null => BINDINGS.find((b) => (s.whole[b] ?? 0) > 0) ?? null;
const cardCount = (s: Section): number => Object.values(s.cards).reduce((a, b) => a + (b ?? 0), 0);

export const emptySpell = (): Spell => ({ name: '', els: [], sections: [{ cards: {} }], whole: {} });

export function opensChain(s: Section): boolean {
  const c = carrierOf(s);
  if (c === 'self') return n(s, 'weapon') > 0 || n(s, 'armor') > 0;
  return c === 'missile' || c === 'trap' || c === 'altar' || c === 'turret';
}

/** Does this section act on foes (true) or on you and your side (false)? */
export function isHarmful(s: Section): boolean {
  const c = carrierOf(s);
  if (c === 'self') return false;
  const d = n(s, 'damage'), p = n(s, 'protection'), t = n(s, 'time');
  if (d && p && t) return false;
  if (d) return true;
  if (n(s, 'break') || n(s, 'read')) return true;
  if (p || n(s, 'ward') || skillsOf(s).length) return false;
  return true;
}

const cardsIn = (sp: Spell): CardId[] => [...new Set([...sp.sections.flatMap((s) => Object.entries(s.cards)), ...Object.entries(sp.whole)].filter(([, k]) => k).map(([id]) => id as CardId))];
const listed = (a: string[], and = 'and'): string => (a.length > 1 ? `${a.slice(0, -1).join(', ')} ${and} ${a[a.length - 1]}` : (a[0] ?? ''));

/** Everything wrong with a spell in a fight or in town, in plain words. Empty when it can be cast there. */
export function problems(sp: Spell, where: Where = 'fight'): string[] {
  const lost = cardsIn(sp).filter((id) => CARD[id].where !== 'both' && CARD[id].where !== where).map((id) => CARD[id].name);
  if (lost.length) return [`${listed(lost)} only work${lost.length > 1 ? '' : 's'} ${where === 'fight' ? 'in town, not in a fight' : 'in a fight, not in town'}.`];
  return where === 'fight' ? fightProblems(sp) : townProblems(sp);
}
/** Where a spell can be cast. A spell that works in both does the same thing in both. */
export const worksIn = (sp: Spell): Where[] => (['fight', 'town'] as const).filter((w) => !problems(sp, w).length);

/** How much more an element heals. */
export const mendOf = (el: ElId | null): number => Number((el && ELEMENT[el].ops.find((o) => o.op === 'mend')?.pct) || 0);

/** The one thing a spell does in town. */
export type Job = { k: 'skill'; skill: TownSkill; n: number } | { k: 'heal'; each: number; targets: number } | { k: 'read' } | { k: 'break'; n: number };
/** Every everyday effect in a spell. More than one is one too many. */
export function jobsOf(sp: Spell): Job[] {
  const s = sp.sections[0];
  if (!s) return [];
  const c = carrierOf(s), p = n(s, 'protection');
  const out: Job[] = TOWN_SKILLS.filter((k) => n(s, k) > 0).map((skill) => ({ k: 'skill', skill, n: n(s, skill) }));
  // the same numbers as in a fight
  if (p) out.push({ k: 'heal', each: Math.round(p * B.power * (c === 'area' ? B.areaHeal : 1) * (1 + mendOf(elementOf(sp)))), targets: c === 'area' ? 99 : c === 'touch' ? n(s, 'touch') : 1 });
  if (n(s, 'read')) out.push({ k: 'read' });
  if (n(s, 'break')) out.push({ k: 'break', n: n(s, 'break') });
  return out;
}
/** Copies an element adds to an everyday skill: only when it suits that skill, otherwise nothing at all. */
export const helps = (el: ElId | null, k: TownSkill): number => (el && PLACE[LOVES[el][0]].skill === k ? LOVES[el][1] : 0);

function townProblems(sp: Spell): string[] {
  const out: string[] = [];
  const s = sp.sections[0]!, kinds = CARRIERS.filter((c) => n(s, c) > 0), c = kinds[0];
  if (sp.sections.length > 1) out.push('An everyday spell has one section. Take out the others.');
  if (!c) out.push('Add a Carrier, so the spell knows where to go.');
  if (kinds.length > 1) out.push('Only one kind of Carrier fits.');
  const jobs = jobsOf(sp), job = jobs[0];
  const word = (j: Job): string => (j.k === 'skill' ? CARD[j.skill].name : j.k === 'heal' ? 'Protection' : j.k === 'read' ? 'Read' : 'Break');
  if (!job) out.push('Choose what it does: one Everyday card, or Protection, Read or Break.');
  if (jobs.length > 1) out.push(`An everyday spell does one thing. Keep ${listed(jobs.map(word), 'or')}.`);
  if (out.length || !job || !c) return out;
  if (job.k === 'skill') {
    const el = elementOf(sp);
    if (c !== 'self') out.push(`${CARD[job.skill].name} improves you, so it needs Self.`);
    if (el && !helps(el, job.skill)) out.push(`${ELEMENT[el].name} does nothing for ${TOWN_WORD[job.skill]}. ${listed(ELEMENTS.filter((e) => helps(e.id, job.skill)).map((e) => e.name), 'or')} would.`);
  }
  if (job.k === 'heal') {
    if (c === 'self') out.push('Self heals only you, and nobody hurts you in town. Use Touch, Missile or Area.');
    if (n(s, 'time') || sp.whole.hush) out.push('Healing is over at once, so Time and Hush have nothing to do here.');
  }
  if (job.k === 'break' && c === 'self') out.push('Break needs to reach someone. Use Touch, Missile or Area.');
  if (c === 'self' && n(s, 'self') > 1) out.push('One Self is enough here.');
  if (sp.whole.sustain && c !== 'self') out.push('Sustain only works on Self and Summon.');
  if (sp.whole.sustain && n(s, 'time')) out.push('Sustain already lasts. Take out Time.');
  return out;
}

function fightProblems(sp: Spell): string[] {
  const out: string[] = [];
  const secs = sp.sections;
  if (secs.length > 3) out.push('A spell can have up to 3 sections.');
  secs.forEach((s, i) => {
    const at = secs.length > 1 ? `Section ${i + 1}: ` : '';
    const kinds = CARRIERS.filter((c) => n(s, c) > 0);
    const c = kinds[0];
    if (!c) return void out.push(`${at}add a Carrier, so the spell knows where to go.`);
    if (kinds.length > 1) out.push(`${at}only one kind of Carrier fits.`);
    const next = secs[i + 1];
    const others = cardCount(s) - n(s, c);
    if (!others && !(next && c !== 'self' && opensChain(s))) out.push(`${at}${CARD[c].name} needs at least one other card.`);
    const skills = skillsOf(s);
    if (c === 'self') {
      if (skills.length > n(s, 'self')) out.push(`${at}each copy of Self holds one kind of Skill card. Add ${skills.length - n(s, 'self')} more Self.`);
      if (n(s, 'damage') && !skills.length && !(n(s, 'protection') && n(s, 'time'))) out.push(`${at}Damage on yourself has nowhere to go. Add a Skill card, or Protection and Time.`);
    }
    if ((c === 'wall' || c === 'turret') && skills.length) out.push(`${at}a ${CARD[c].name} has no body to improve. Take out the Skill cards.`);
    // cards that would cost mana and then do nothing
    const fires = c === 'turret' || c === 'trap';
    if (n(s, 'ward') && (fires || c === 'wall' || c === 'summon' || isHarmful(s))) out.push(`${at}Ward protects you, so it needs Self or a helpful Touch, Missile or Area.`);
    if ((c === 'wall' || c === 'summon') && (n(s, 'read') || n(s, 'break'))) out.push(`${at}Read and Break need something that reaches a foe. A ${CARD[c].name} does not carry them.`);
    if (c === 'trap' && skills.length && !n(s, 'damage')) out.push(`${at}a Trap only catches foes. Add Damage, and its Skill cards weaken whoever steps in.`);
    else if (fires && !n(s, 'damage') && !n(s, 'protection') && !n(s, 'read') && !n(s, 'break') && !next) out.push(`${at}this ${CARD[c].name} has nothing to give. Add Damage, Protection, a Counter or another section.`);
    if (c === 'missile' && others && !next && !sp.els.length && !['damage', 'protection', 'time', 'read', 'break', 'ward', ...skills].some((x) => n(s, x as CardId))) out.push(`${at}nothing happens when it hits. Add Damage, Protection, an element or another section.`);
    if ((c === 'missile' && !isHarmful(s)) || (c === 'turret' && !n(s, 'damage') && n(s, 'protection'))) for (const k of ['spray', 'ricochet', 'homing'] as const) if (n(s, k)) out.push(`${at}${CARD[k].name} is for shots that hurt. Healing always lands whole.`);
    const blade = c === 'self' && n(s, 'weapon') > 0;
    const shoots = c === 'missile' || c === 'turret' || blade;
    if (n(s, 'homing') && !shoots) out.push(`${at}Homing only works on Missile, Turret or Weapon.`);
    if (n(s, 'spray') && !shoots) out.push(`${at}Spray only works on Missile, Turret or Weapon.`);
    if (n(s, 'ricochet') && !shoots && !(c === 'self' && n(s, 'armor'))) out.push(`${at}Ricochet only works on Missile, Turret, Weapon or Armor.`);
    if (next && !opensChain(s)) out.push(`${at}this cannot set off another section. Missile, Trap, Altar, Turret, Self + Weapon or Self + Armor can.`);
    if (c === 'altar') {
      if (!next) out.push(`${at}an Altar needs a second section to give you.`);
      else if (carrierOf(next) !== 'self') out.push(`${at}an Altar's next section must use Self.`);
    }
    for (const [id, k] of Object.entries(s.cards)) if ((k ?? 0) > CARD[id as CardId].max) out.push(`${at}${CARD[id as CardId].name} stacks up to ${CARD[id as CardId].max}.`);
  });
  if (sp.whole.thrift && (sp.whole.trigger || sp.whole.vessel)) out.push('Thrift makes a spell wait, but a Trigger or Vessel already waits. Take one out.');
  if (BINDINGS.filter((b) => sp.whole[b]).length > 1) out.push('A spell can hold only one Binding card.');
  if (sp.whole.sustain) {
    const c = secs[0] && carrierOf(secs[0]);
    if (c && c !== 'self' && c !== 'summon') out.push('Sustain only works on Self and Summon.');
    if (secs.some((s) => n(s, 'time'))) out.push('Sustain already lasts. Take out Time.');
    if (secs[0] && c === 'self' && !skillsOf(secs[0]).length && !n(secs[0], 'ward')) out.push('Sustain needs something that lasts, like a Skill card.');
  }
  if (sp.whole.trigger && !sp.cond) out.push('Choose when the Trigger goes off.');
  if (sp.els.length > 3) out.push('A spell can hold up to 3 different elements.');
  return out;
}

export interface CostLine {
  label: string;
  value: string;
}
/** The full cost formula from the design notes, plus a flat charge for the element. */
export function costOf(sp: Spell): { total: number; lines: CostLine[] } {
  const lines: CostLine[] = [];
  let sum = 0;
  sp.sections.forEach((s, i) => {
    let base = 0;
    for (const [id, k] of Object.entries(s.cards)) if (k) base += CARD[id as CardId].cost * (B.copies[k] ?? 0);
    const spray = B.sprayCost[n(s, 'spray')] ?? 1;
    const ric = B.ricochetCost[n(s, 'ricochet')] ?? 1;
    const chain = B.chainCost[i] ?? 1.5;
    const v = base * spray * ric * chain;
    const parts = [`cards ${fmt(base)}`];
    if (spray > 1) parts.push(`Spray x${spray}`);
    if (ric > 1) parts.push(`Ricochet x${ric}`);
    if (chain > 1) parts.push(`section ${i + 1} x${chain}`);
    lines.push({ label: parts.join(', '), value: fmt(v) });
    sum += v;
  });
  for (const id of ['hush', 'trigger', 'vessel'] as const) {
    const k = sp.whole[id] ?? 0;
    if (k) {
      const v = CARD[id].cost * (B.copies[k] ?? 0);
      lines.push({ label: CARD[id].name, value: fmt(v) });
      sum += v;
    }
  }
  if (sp.els.length) {
    const v = B.elementCost[sp.els.length] ?? 0;
    const el = elementOf(sp);
    lines.push({ label: el ? ELEMENT[el].name : 'Element', value: fmt(v) });
    sum += v;
  }
  const th = B.thrift[sp.whole.thrift ?? 0] ?? 0;
  if (th) {
    lines.push({ label: 'Thrift', value: `-${Math.round(th * 100)}%` });
    sum *= 1 - th;
  }
  return { total: Math.ceil(sum - 1e-9), lines };
}
const fmt = (v: number): string => String(Math.round(v * 100) / 100);

const FORM: Record<Carrier, string> = { self: 'Charm', touch: 'Touch', missile: 'Bolt', area: 'Burst', wall: 'Wall', trap: 'Trap', summon: 'Call', altar: 'Altar', turret: 'Turret' };
const SELF_FORM: Record<Skill, string> = { weapon: 'Blade', armor: 'Guard', stamina: 'Vigor', wellspring: 'Font', command: 'Command', precision: 'Sight', reinforce: 'Brace', dodge: 'Step' };
const FOE_FORM: Record<Skill, string> = { weapon: 'Blunting', armor: 'Sundering', stamina: 'Withering', wellspring: 'Muddling', command: 'Hushing', precision: 'Dazzling', reinforce: 'Unmaking', dodge: 'Snaring' };
const TOWN_FORM: Record<TownSkill, string> = { body: 'Strength', mind: 'Wits', voice: 'Tongue', senses: 'Eyes', craft: 'Fingers', stride: 'Stride' };

export function formName(s: Section): string {
  const c = carrierOf(s);
  if (!c) return 'Spell';
  const everyday = TOWN_SKILLS.find((k) => n(s, k) > 0);
  if (everyday) return TOWN_FORM[everyday];
  const sk = skillsOf(s)[0];
  if (c === 'self') {
    if (sk) return SELF_FORM[sk];
    if (n(s, 'protection')) return n(s, 'time') ? (n(s, 'damage') ? 'Thorns' : 'Ward') : 'Mending';
    if (n(s, 'ward')) return 'Ward';
    return FORM.self;
  }
  if (c === 'summon') return 'Summon';
  if (n(s, 'read') && !n(s, 'damage')) return 'Reading';
  if (n(s, 'break') && !n(s, 'damage')) return 'Breaker';
  if (sk && n(s, 'damage')) return FOE_FORM[sk];
  if (c === 'missile') {
    if (n(s, 'spray')) return 'Volley';
    if (n(s, 'damage') >= 3) return 'Lance';
    if (n(s, 'protection') && !n(s, 'damage')) return 'Balm';
  }
  if (c === 'area' && n(s, 'damage') && n(s, 'time')) return 'Storm';
  if (c === 'touch' && n(s, 'protection') && !n(s, 'damage')) return 'Mending';
  return FORM[c];
}
/** A default name such as "Fire Bolt and Burst". */
export function autoName(sp: Spell): string {
  const el = elementOf(sp);
  const forms = sp.sections.filter((s) => carrierOf(s)).map(formName);
  if (!forms.length) return 'Empty spell';
  return `${el ? `${ELEMENT[el].name} ` : 'Plain '}${forms.join(' and ')}`;
}
export const nameOf = (sp: Spell): string => sp.name.trim() || autoName(sp);

export const an = (w: string): string => (/^[aeiou]/i.test(w) ? `an ${w}` : `a ${w}`);
const rounds = (k: number): string => `${k} round${k === 1 ? '' : 's'}`;
const pc = (v: number): string => `${Math.round(v * 100)}%`;

/** What the spell does in a fight, one line per section. */
export function describe(sp: Spell): string[] {
  const el = elementOf(sp);
  const sustain = !!sp.whole.sustain;
  const out: string[] = [];
  sp.sections.forEach((s, i) => {
    const c = carrierOf(s);
    if (!c) return;
    const d = n(s, 'damage'), p = n(s, 'protection'), t = n(s, 'time'), k = n(s, c);
    const tough = Number(el ? (ELEMENT[el].ops.find((o) => o.op === 'tough')?.r ?? 0) : 0);
    const last = B.rounds + t * B.timeRounds + tough + (c === 'altar' ? B.altarUses * (k - 1) : 0);
    const dur = sustain ? 'until dropped' : `for ${rounds(last)}`;
    const bits: string[] = [];
    const lead = i === 0 ? '' : opensOn(sp.sections[i - 1]!);
    if (c === 'self') bits.push(...selfText(s, dur, last));
    else if (c === 'summon') {
      const cr = el ? ELEMENT[el].summon : null;
      bits.push(`Calls ${cr ? an(cr.name) : 'a plain Imp'} (level ${k}) ${dur}`);
      if (d) bits.push(`it hits ${pc(B.summonDamage * d)} harder`);
      if (p) bits.push('it takes hits for you');
      for (const sk of skillsOf(s)) bits.push(`it gains ${CARD[sk].name}`);
    } else if (c === 'wall') {
      bits.push(`Raises a wall that soaks ${B.wall * k + B.wallProtection * p} damage for ${rounds(B.zoneRounds + t * B.timeRounds + tough)}`);
      if (p) bits.push('it stops ranged attacks and magic bolts too');
      if (d) bits.push(`melee attackers take ${Math.round(B.wallDamage * d * B.power)}`);
    } else if (c === 'altar') bits.push(`Raises an altar for ${rounds(last)}. At the start of your turn, up to ${B.altarUses * k} times, it gives you:`);
    else {
      const share = d * B.power;
      const where = c === 'touch' ? (k > 1 ? `${k} targets within reach` : 'one target within reach') : c === 'missile' || c === 'turret' ? 'one target' : c === 'trap' ? 'the next foe that acts' : i > 0 || k > 1 ? 'everyone' : 'everyone within reach';
      const mul = c === 'area' ? B.areaShare * (1 + B.areaMore * (k - 1)) : c === 'trap' ? B.trapDamage : c === 'turret' ? B.turretDamage : 1;
      const skills = skillsOf(s);
      if (c === 'turret') bits.push(`Sets up a turret for ${rounds(last)} that fires ${Math.round(B.turretShots * (1 + B.turretFaster * (k - 1)) * 10) / 10} times a round`);
      if (c === 'trap') bits.push(`Sets a trap for ${rounds(last)}${k > 1 ? ` that springs ${k} times` : ''}`);
      if ((c === 'turret' || c === 'trap') && !(d && skills.length)) {
        const shot = c === 'turret' ? ' a shot' : '';
        if (d) bits.push(`hits ${where} for ${Math.round(share * mul)}${shot}`);
        if (p) bits.push(`heals you for ${Math.round(p * B.power * (c === 'turret' ? B.turretHeal * 2 : 0.6))}${shot}`);
      } else if (!isHarmful(s)) {
        if (d && p && t) bits.push(`Whoever attacks you takes ${pc(B.reflect * d)} of it back for ${rounds(last)}`);
        else if (skills.length) bits.push(`Gives your side ${skills.map((x) => `${CARD[x].name} x${n(s, x)}`).join(' and ')} ${dur}`);
        else if (p && t) bits.push(`Gives your side ${pc(B.resist * p)} resistance for ${rounds(last)}`);
        else if (p) bits.push(`Heals ${c === 'area' ? 'your whole side' : 'you'} for ${Math.round(p * B.power * (c === 'area' ? B.areaHeal : 1))}`);
        if (n(s, 'ward')) bits.push(`Blocks the next ${n(s, 'ward')} harmful effect${n(s, 'ward') > 1 ? 's' : ''} on you`);
      } else if (d && skills.length) bits.push(`Weakens ${where} ${dur}: ${skills.map((x) => hinderText(x, n(s, x))).join(', ')}. Deals no damage`);
      else if (d && t && c !== 'turret' && c !== 'trap') bits.push(`${where[0]!.toUpperCase()}${where.slice(1)} take${where.startsWith('every') || where.startsWith('one') ? 's' : ''} ${Math.round(share * mul * B.dotShare)} a round for ${rounds(B.dotRounds * t)}, ignoring armor`);
      else if (d) {
        bits.push(`Hits ${where} for ${Math.round(share * mul)}`);
        if (p) bits.push('you heal for half the damage');
      } else if (t && c !== 'turret' && c !== 'trap') bits.push(`Hinders ${where}: ${pc(B.hindrance * t)} less damage dealt for ${rounds(B.rounds)}`);
      else if (!n(s, 'read') && !n(s, 'break') && c !== 'turret' && c !== 'trap') bits.push(`Flies at ${where} and carries the next section`);
      if (n(s, 'break')) bits.push(`ends ${n(s, 'break')} of its strengths, or takes off ${B.breakShield} shield each`);
      if (n(s, 'read')) bits.push('shows what every foe will do next');
    }
    if (n(s, 'spray')) {
      const sp2 = el ? ELEMENT[el].split : null;
      const cnt = 1 + 2 * n(s, 'spray') + (sp2?.extra ?? 0);
      const w = sp2?.w ?? [1];
      const mean = Array.from({ length: cnt }, (_v, j) => w[j % w.length]!).reduce((a, x) => a + x, 0) / cnt;
      bits.push(`splits into ${cnt} ${sp2 ? `${sp2.name} (${sp2.text})` : 'shots'} at about ${pc(Math.round(B.shotShare * mean * 20) / 20)} power each`);
    }
    if (n(s, 'ricochet') && c !== 'self') bits.push(`bounces ${n(s, 'ricochet')} time${n(s, 'ricochet') > 1 ? 's' : ''} at half power`);
    if (n(s, 'homing')) bits.push('cannot be dodged');
    out.push(`${lead}${bits.join('; ')}${bits[bits.length - 1]?.endsWith(':') ? '' : '.'}`);
  });
  const w = sp.whole;
  if (w.hush) out.push('Hidden: foes cannot strip it or aim at it.');
  if (w.thrift) out.push(`Lands at the start of your turn ${w.thrift === 1 ? 'next round' : 'in two rounds'}.`);
  if (w.sustain) out.push('Stays on until you drop it. Its mana is locked while it is on.');
  if (w.trigger) out.push(`Waits, then casts itself ${CONDS.find((x) => x.id === sp.cond)?.text ?? 'when its condition is met'}.`);
  if (w.vessel) out.push('Stored in a gem: up to 3 charges, released for free on any turn.');
  return out;
}
function opensOn(prev: Section): string {
  const c = carrierOf(prev);
  if (c === 'altar') return '';
  if (c === 'self') return n(prev, 'weapon') ? 'Your next Strike sets off: ' : 'The next hit you take sets off: ';
  return 'The first hit sets off: ';
}
function hinderText(k: Skill, c: number): string {
  const h = B.hinder;
  return {
    weapon: `${pc(h.weapon * c)} less damage dealt`, armor: `${h.armor * c} less armor`, stamina: `${h.stamina * c} less constitution`, wellspring: `${pc(h.wellspring * c)} less resistance`,
    command: `${pc(h.command * c)} weaker magic and shouts`, precision: `${pc(h.precision * c)} of its hits miss`, reinforce: `${h.reinforce * c * 3} less shield and ${h.reinforce * c * 0.5} less armor`, dodge: `${pc(h.dodge * c)} less dodge, and it moves slower`,
  }[k];
}
function selfText(s: Section, dur: string, last: number): string[] {
  const d = n(s, 'damage'), p = n(s, 'protection'), t = n(s, 'time'), sk = B.skill;
  const out: string[] = [];
  for (const k of skillsOf(s)) {
    const c = n(s, k);
    if (k === 'weapon') {
      out.push(`Your Strikes hit ${pc(sk.weapon * c)} harder ${dur}`);
      if (d) out.push(`each Strike deals ${B.weaponDamage * 2 * d} more in total`);
      if (p) out.push(`you parry the first ${p} hit${p > 1 ? 's' : ''} each round`);
      if (n(s, 'ricochet')) out.push(`Strikes bounce ${n(s, 'ricochet')} time${n(s, 'ricochet') > 1 ? 's' : ''}`);
    } else if (k === 'armor') {
      out.push(`+${sk.armor * c} armor ${dur}`);
      if (d) out.push(`attackers take ${pc(B.thorns * d)} back`);
      if (p) out.push(`a shield absorbs ${p * B.power}`);
      if (n(s, 'ricochet')) out.push(`${pc(Math.min(0.9, 0.3 * n(s, 'ricochet')))} of ranged hits bounce back`);
    } else if (k === 'stamina') {
      out.push(`+${sk.stamina * c} constitution ${dur}`);
      if (d) out.push(`your Strike deals ${B.weaponDamage * 2 * d} more in total`);
      if (p) out.push(`heals ${B.bodyRegen * p} a round`);
    } else if (k === 'wellspring') {
      out.push(`+${sk.wellspring * c} mana every turn ${dur}`);
      if (d) out.push('your focus staggers your target');
      if (p) out.push(`blocks ${p} harmful effect${p > 1 ? 's' : ''}`);
    } else if (k === 'command') {
      out.push(`your creatures and turrets hit ${pc(sk.command * c)} harder ${dur}`);
      if (d) out.push(`every foe is ${pc(0.08 * d)} weaker`);
      if (p) out.push(`special moves hurt ${pc(Math.min(0.6, B.steady * p))} less`);
    } else if (k === 'precision') {
      out.push(`+${pc(sk.precision * c)} critical chance ${dur}`);
      if (d) out.push(`criticals hit ${pc(B.keen * d)} harder`);
      if (p) out.push('you see what every foe will do next');
    } else if (k === 'reinforce') {
      out.push(`things you build are ${pc(sk.reinforce * c)} stronger ${dur}`);
      if (d) out.push(`takes ${10 * d} armor off your target`);
      if (p) out.push(`repairs what you have built by ${pc(0.4 * p)}`);
    } else {
      out.push(`+${pc(sk.dodge * c)} dodge ${dur}`);
      if (d) out.push(`your next Strike charges in for ${B.charge * d} more`);
      if (p) out.push(`+${pc(0.06 * p)} resistance`);
    }
  }
  if (!skillsOf(s).length) {
    if (d && p && t) out.push(`Whoever attacks you takes ${pc(B.reflect * d)} of it back for ${rounds(last)}`);
    else if (p && t) out.push(`+${pc(B.resist * p)} resistance for ${rounds(last)}`);
    else if (p) out.push(`Heals you for ${p * B.power}`);
    else if (t) out.push(`You deal ${pc(B.hindrance * t)} more damage for ${rounds(last)}`);
  }
  if (n(s, 'ward')) out.push(`Blocks the next ${n(s, 'ward')} harmful effect${n(s, 'ward') > 1 ? 's' : ''}`);
  if (n(s, 'read')) out.push('Shows what every foe will do next');
  if (n(s, 'break')) out.push(`Clears ${n(s, 'break')} harmful effect${n(s, 'break') > 1 ? 's' : ''} from you`);
  return out;
}

/** What the spell does in town: one job, in one line, and how long it lasts. */
export function describeTown(sp: Spell): string[] {
  const s = sp.sections[0]!, job = jobsOf(sp)[0], el = elementOf(sp);
  if (!job) return [];
  const jobs = 1 + 2 * n(s, 'time');
  const lasts = sp.whole.sustain ? 'Stays on until you drop it. Its mana is locked while it is on.' : `Lasts ${jobs} job${jobs > 1 ? 's' : ''}.`;
  const hush = sp.whole.hush ? ['Hidden: people do not notice it, so they do not brace.'] : [];
  if (job.k === 'skill') {
    const more = helps(el, job.skill);
    return [`+${job.n + more} ${CARD[job.skill].name} for ${TOWN_WORD[job.skill]} at the ${SKILL_AT[job.skill].name.replace('The ', '')}.${more ? ` ${job.n} from the cards, ${more} from ${ELEMENT[el!].name}.` : ''}`, lasts, ...hush];
  }
  if (job.k === 'heal') return [`Heals ${job.targets > 9 ? 'everyone nearby' : job.targets > 1 ? `${job.targets} people` : 'one person'} for ${job.each}${job.targets > 1 ? ' each' : ''}.`];
  if (job.k === 'read') return ['Shows the real numbers of whoever you deal with.', lasts, ...hush];
  return [`Ends ${job.n > 1 ? `${job.n} spells` : 'one spell'} on whoever you deal with: an enchanted lock, or someone bracing against you.`, lasts, ...hush];
}

/** Keeps only what a stored spell should hold, so an edited or old save can never break the game. */
export function cleanSpell(x: unknown): Spell {
  const o = (x ?? {}) as Partial<Spell>;
  const cards = (c: unknown, whole: boolean): Cards => {
    const r: Cards = {};
    for (const [k, v] of Object.entries((c ?? {}) as Record<string, unknown>)) {
      const def = CARD[k as CardId];
      const q = Math.floor(Number(v));
      if (def && !!def.whole === whole && q > 0) r[k as CardId] = Math.min(def.max, q);
    }
    return r;
  };
  const els = Array.isArray(o.els) ? ([...new Set(o.els)].filter((e) => combine([e]) !== null).slice(0, 3) as Base[]) : [];
  const secs = Array.isArray(o.sections) ? o.sections.slice(0, 3).map((s) => ({ cards: cards((s as Section | null)?.cards, false) })) : [];
  const sp: Spell = { name: typeof o.name === 'string' ? o.name.slice(0, 28) : '', els, sections: secs.length ? secs : [{ cards: {} }], whole: cards(o.whole, true) };
  if (o.cond && CONDS.some((c) => c.id === o.cond)) sp.cond = o.cond;
  return sp;
}
