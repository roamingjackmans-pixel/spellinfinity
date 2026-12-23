// The spell workshop: pick cards on the left, lay them out in the middle, choose the element and read the result on the right.
import { CARD, CARDS, CONDS, TOWN_SKILLS, type CardId, type Cat, type TownSkill, type Where } from '../data/cards';
import { BASES, combine, ELEMENT, ELEMENTS, elementText, type Base, type ElId } from '../data/elements';
import { B } from '../data/balance';
import { BOSSES } from '../data/bosses';
import { PRESETS, TOWN_BOOK } from '../data/presets';
import { LOVES, PLACE, TOWN_WORD } from '../data/town';
import { trial } from '../core/trial';
import { randomSpell } from '../sim/builds';
import { chance, int, pick } from '../core/rng';
import { autoName, carrierOf, costOf, describe, describeTown, elementOf, emptySpell, helps, jobsOf, mendOf, nameOf, opensChain, problems, worksIn, type Spell } from '../core/spell';
import { sfx } from '../audio/audio';
import { gearStats } from '../data/gear';
import { TOWN_MANA } from '../core/town';
import type { App } from './app';
import { btn, dialog, h, put, toast, type Child } from './dom';
import { CAT_COLOR, CAT_NAME, cardIcon, gem, spellCard, whereTag, whereText } from './parts';

const CATS: Record<Where, Cat[]> = { fight: ['carrier', 'modifier', 'skill', 'counter', 'binding'], town: ['everyday', 'carrier', 'modifier', 'counter', 'binding'] };
const HINT: Record<Cat, string> = { carrier: 'Where it goes. Pick one per section.', modifier: 'How it behaves.', skill: 'What it improves in a fight.', everyday: 'What it helps with. One kind per spell.', counter: 'Against other magic.', binding: 'When it runs.' };
let kind: 'spells' | 'town' = 'spells';
const here = (): Where => (kind === 'town' ? 'town' : 'fight');
let slot = 0;
let sec = 0;

export function openBuilder(app: App, k: 'spells' | 'town', i: number): void {
  kind = k;
  slot = i;
  sec = 0;
  app.go('spells');
}

export function builderScreen(app: App): HTMLElement {
  const sp = app.save[kind][slot]!;
  sec = Math.min(sec, sp.sections.length - 1);
  const redo = (): void => {
    app.persist();
    app.render();
  };
  const set = (next: Spell): void => {
    app.save[kind][slot] = next;
    sec = 0;
    redo();
  };
  const add = (id: CardId, at = sec): void => {
    const def = CARD[id];
    const bag = def.whole ? sp.whole : sp.sections[at]!.cards;
    if (def.cat === 'carrier') {
      const had = carrierOf(sp.sections[at]!);
      if (had && had !== id) delete sp.sections[at]!.cards[had];
    }
    // an everyday spell does one thing, so a new skill takes the place of the old one
    if (def.cat === 'everyday') for (const k of TOWN_SKILLS) if (k !== id) delete sp.sections[at]!.cards[k];
    if (def.cat === 'binding') for (const b of ['sustain', 'trigger', 'vessel'] as const) if (b !== id) delete sp.whole[b];
    if ((bag[id] ?? 0) >= def.max) {
      if (def.max === 1) delete bag[id];
      else return sfx.no(), toast(`${def.name} stacks up to ${def.max}.`);
    } else bag[id] = (bag[id] ?? 0) + 1;
    if (id === 'trigger' && !sp.cond) sp.cond = 'half';
    sfx.click();
    redo();
  };
  const take = (bag: Partial<Record<CardId, number>>, id: CardId): void => {
    if ((bag[id] ?? 0) > 1) bag[id]!--;
    else delete bag[id];
    sfx.click();
    redo();
  };

  // ---- top: which spell
  const top = h('div', { class: 'b-top' },
    h('div', { class: 'seg', role: 'tablist', 'aria-label': 'Spell set' }, (['spells', 'town'] as const).map((k) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(kind === k), on: { click: () => ((kind = k), (slot = 0), (sec = 0), app.render()) } }, k === 'spells' ? 'Battle' : 'Town'))),
    app.save[kind].map((s, i) => spellCard(s, { where: here(), active: i === slot, onClick: () => ((slot = i), (sec = 0), app.render()) })),
    h('div', { class: 'b-tools' }, btn(kind === 'town' ? 'Ready-made spells' : 'Ready-made sets', () => (kind === 'town' ? townBook(set) : presets(app)), 'quiet'), btn('Saved spells', () => library(app, set), 'quiet')),
  );

  // ---- left: the cards
  const palette = h('section', { class: 'palette', 'aria-label': 'Cards' }, CATS[here()].map((c) => h('div', { class: 'pal-group' }, h('h3', null, CAT_NAME[c], h('small', null, HINT[c])), h('div', { class: 'pal-cards' }, CARDS.filter((d) => d.cat === c && (d.where === 'both' || d.where === here())).map((d) => {
    const have = (d.whole ? sp.whole : sp.sections[sec]!.cards)[d.id] ?? 0;
    const mult = d.id === 'spray' ? B.sprayCost : d.id === 'ricochet' ? B.ricochetCost : null;
    const cost = mult ? `x${+((mult[Math.min(have + 1, d.max)] ?? 1) / (mult[Math.min(have, d.max - 1)] ?? 1)).toFixed(2)}` : d.id === 'thrift' ? '-20%' : String(d.cost);
    return h('button', { type: 'button', class: `pal ${have ? 'have' : ''}`, style: `--c:${CAT_COLOR[c]}`, 'data-card': d.id, tip: `${d.name}: ${d.text}${d.more ? ` Each extra copy: ${d.more[0]!.toLowerCase()}${d.more.slice(1)}` : ''}${d.where === 'both' ? ' Works in fights and in town.' : ''}`, on: { click: () => add(d.id), contextmenu: (e: Event) => (e.preventDefault(), have && take(d.whole ? sp.whole : sp.sections[sec]!.cards, d.id)) } }, cardIcon(d.id, 38), h('span', { class: 'pal-name' }, d.name), h('span', { class: 'pal-cost' }, cost), have > 0 && h('b', { class: 'pal-have' }, have));
  })))));

  // ---- middle: the spell on the table
  const stack = (bag: Partial<Record<CardId, number>>, id: CardId, k: number, at = 0): HTMLElement => h('div', { class: 'stack', style: `--c:${CAT_COLOR[CARD[id].cat]};--k:${k}` }, h('div', { class: 'stack-card' }, cardIcon(id, 46), h('b', null, CARD[id].name), h('span', { class: 'stack-k' }, k > 1 ? `x${k}` : '')), h('div', { class: 'stack-btns' }, btn('-', () => take(bag, id), 'tiny', { 'aria-label': `Remove one ${CARD[id].name}` }), btn('+', () => add(id, at), 'tiny', { 'aria-label': `Add one ${CARD[id].name}`, disabled: k >= CARD[id].max })));
  const sections = sp.sections.map((s, i) => h('div', { class: `section ${i === sec ? 'on' : ''}`, on: { click: (e: Event) => { if (i !== sec && !(e.target as Element).closest('button')) (sec = i), app.render(); } } },
    h('div', { class: 'section-head' }, h('b', null, i === 0 ? 'Section 1' : `Then section ${i + 1}`), i !== sec && btn('Edit', () => ((sec = i), app.render()), 'tiny'), sp.sections.length > 1 && btn('Remove', () => (sp.sections.splice(i, 1), (sec = 0), redo()), 'tiny')),
    h('div', { class: 'stacks' }, Object.entries(s.cards).filter(([, k]) => k).map(([id, k]) => stack(s.cards, id as CardId, k!, i)), !Object.values(s.cards).some(Boolean) && h('p', { class: 'hint' }, i === 0 ? 'Start with a Carrier card, then add what it should do.' : 'What happens when the section before it hits?'))));
  const last = sp.sections[sp.sections.length - 1]!;
  const whole = Object.entries(sp.whole).filter(([, k]) => k);
  const table = h('section', { class: 'table', 'aria-label': 'Your spell' }, sections,
    kind === 'spells' && sp.sections.length < 3 && opensChain(last) && btn('Chain another section', () => (sp.sections.push({ cards: carrierOf(last) === 'altar' ? { self: 1 } : {} }), (sec = sp.sections.length - 1), redo()), 'wide'),
    whole.length > 0 && h('div', { class: 'section whole' }, h('div', { class: 'section-head' }, h('b', null, 'Whole spell')), h('div', { class: 'stacks' }, whole.map(([id, k]) => stack(sp.whole, id as CardId, k!))), !!sp.whole.trigger && h('label', { class: 'cond' }, 'Casts itself ', h('select', { on: { change: (e: Event) => ((sp.cond = (e.target as HTMLSelectElement).value as never), redo()) } }, CONDS.map((c) => h('option', { value: c.id, selected: c.id === sp.cond }, c.text))))));

  // ---- right: element and result
  const el = elementOf(sp);
  // in town an element only counts when it helps the skill the spell is for
  const job = kind === 'town' ? jobsOf(sp)[0] : undefined, skill = job?.k === 'skill' ? job.skill : null;
  const townTip = (e: ElId): string => (kind === 'town' ? ` (${skill && !helps(e, skill) ? `nothing for ${CARD[skill].name}` : helpText(e)})` : '');
  const toggle = (b: Base): void => {
    if (sp.els.includes(b)) sp.els = sp.els.filter((x) => x !== b);
    else if (sp.els.length >= 3) return sfx.no(), toast('Up to three elements. Take one out first.');
    else sp.els = [...sp.els, b];
    sfx.click();
    redo();
  };
  const wheel = h('div', { class: 'wheel' }, BASES.map((b, i) => {
    const on = sp.els.includes(b);
    const mix = !on && sp.els.length < 3 ? combine([...sp.els, b]) : null;
    const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
    return h('button', { type: 'button', class: `orb ${on ? 'on' : ''}`, style: `left:${50 + Math.cos(a) * 38}%;top:${50 + Math.sin(a) * 38}%`, 'aria-pressed': String(on), 'data-el': b, tip: on ? `Take out ${ELEMENT[b].name}` : mix && sp.els.length ? `Add ${ELEMENT[b].name} to make ${ELEMENT[mix].name}${townTip(mix)}` : `${ELEMENT[b].name}${townTip(b)}`, on: { click: () => toggle(b) } }, gem(b, 46), h('span', null, ELEMENT[b].name));
  }), h('div', { class: 'wheel-mid' }, gem(el, 74), h('b', null, el ? ELEMENT[el].name : 'No element')), btn(skill ? 'Helpful' : 'All 41', () => allElements(sp, skill, redo), 'tiny quiet all41'));
  const { total, lines } = costOf(sp);
  const bad = problems(sp, here());
  const max = kind === 'spells' ? gearStats(app.save.gear).mana : TOWN_MANA;
  const est = kind === 'spells' && !bad.length ? trial(sp, app.save.gear, app.bossId) : null;
  const result = h('section', { class: 'result', 'aria-label': 'Result' }, wheel,
    h('div', { class: 'r-head' }, h('input', { class: 'r-name', value: sp.name, placeholder: autoName(sp), maxlength: 28, 'aria-label': 'Spell name', on: { input: (e: Event) => {
      // no redraw while typing: it would swallow the next click and lose the cursor
      sp.name = (e.target as HTMLInputElement).value;
      const shown = top.querySelector('.spellcard.active .sc-name');
      if (shown) shown.textContent = nameOf(sp);
      app.persist();
    } } }), h('span', { class: 'manacost big', tip: `${lines.map((l) => `${l.label}: ${l.value}`).join('\n')}\nTotal: ${total}` }, total)),
    bad.length ? h('ul', { class: 'problems' }, bad.map((p) => h('li', null, p))) : h('p', { class: 'castable' }, total > max ? `Too expensive for your ${max} mana.` : kind === 'spells' ? `Castable ${Math.floor(max / Math.max(1, total))} time${Math.floor(max / Math.max(1, total)) === 1 ? '' : 's'} a turn with your ${max} mana.` : `Castable ${Math.floor(max / Math.max(1, total))} time${Math.floor(max / Math.max(1, total)) === 1 ? '' : 's'} a day with your ${max} mana.`),
    !bad.length && h('div', { class: 'tells' }, whereTag(sp), (kind === 'town' ? describeTown(sp) : describe(sp)).map((l) => h('p', null, l))),
    est && (est.later > 0 || est.why) && h('div', { class: 'est' }, h('label', null, 'One cast at ', h('select', { 'aria-label': 'Boss to measure against', on: { change: (e: Event) => ((app.bossId = (e.target as HTMLSelectElement).value), app.render()) } }, BOSSES.map((b) => h('option', { value: b.id, selected: b.id === app.bossId }, b.name)))), h('p', { tip: 'An average of a few practice casts with your gear, after armor, constitution and resistance.' }, est.why || (est.now > 0 && est.later <= est.now * 1.03 ? h('span', null, h('b', null, est.now), ` damage, ${(est.now / Math.max(1, total)).toFixed(1)} per mana`) : h('span', null, est.now > 0 ? [h('b', null, est.now), ' now, '] : null, h('b', null, est.later), ` within 3 rounds, ${(est.later / Math.max(1, total)).toFixed(1)} per mana`)))),
    el && h('p', { class: 'eltext' }, h('b', null, `${ELEMENT[el].name}. `), kind === 'spells' ? elementText(el) : skill || !job ? `H${helpText(el).slice(1)}. ${ELEMENT[el].outside}` : job.k === 'heal' && mendOf(el) ? `Heals ${Math.round(mendOf(el) * 100)}% more, in fights and in town.` : 'Adds nothing to this spell in town.', ' ', h('i', null, ELEMENT[el].lore)),
    h('div', { class: 'r-foot' }, btn('Try it on the dummy', () => app.practice(kind === 'spells' ? slot : -1), '', { disabled: kind !== 'spells' || bad.length > 0 }), btn('Save a copy', () => {
      if (app.save.library.length >= 60) return toast('Your spell shelf is full.', true);
      app.save.library.push(structuredClone(sp));
      app.persist();
      toast(`${nameOf(sp)} saved.`);
    }, 'quiet'), btn('Surprise me', () => set(surprise(max)), 'quiet', { tip: 'Fills this slot with a random spell you can afford.' }), btn('Clear', () => set(emptySpell()), 'quiet')));

  return h('main', { class: 'screen builder' }, top, h('div', { class: 'b-main' }, palette, table, result));
}

/** A random legal spell. This is only a menu button, so the clock may seed it. */
function surprise(max: number): Spell {
  const r = { rng: (Date.now() ^ (performance.now() * 1000)) | 0 };
  if (kind === 'town') {
    const skill = pick(r, TOWN_SKILLS), el = pick(r, ELEMENTS.filter((e) => helps(e.id, skill)));
    return { name: '', els: [...el.of], sections: [{ cards: { self: 1, [skill]: 1 + int(r, 3) } }], whole: chance(r, 0.3) ? { hush: 1 } : {} };
  }
  for (let i = 0; i < 60; i++) {
    const s = randomSpell(r);
    delete s.cond;
    if (s.whole.trigger) s.cond = 'half';
    if (costOf(s).total <= max) return s;
  }
  return randomSpell(r);
}
/** "helps Voice, +2" */
const helpText = (e: ElId): string => `helps ${CARD[PLACE[LOVES[e][0]].skill].name} in town, +${LOVES[e][1]}`;

/** All 41, or in town only the ones that help what the spell is for. */
function allElements(sp: Spell, skill: TownSkill | null, redo: () => void): void {
  const now = elementOf(sp), list = skill ? ELEMENTS.filter((e) => helps(e.id, skill)) : ELEMENTS;
  const close = dialog(skill ? `Elements that help with ${TOWN_WORD[skill]}` : 'All 41 elements', [h('div', { class: 'all' }, list.map((e) => h('button', { type: 'button', class: `preset one ${e.id === now ? 'have' : ''}`, on: { click: () => ((sp.els = [...e.of]), close(), redo()) } }, h('b', null, gem(e.id, 34), e.name), h('small', null, e.of.length > 1 ? e.of.join(' + ') : 'base'), h('span', null, kind === 'town' ? `H${helpText(e.id).slice(1)}. ${e.outside}` : elementText(e.id))))), sp.els.length > 0 && btn('No element', () => ((sp.els = []), close(), redo()), 'quiet')], [], 'wide');
}

function townBook(use: (s: Spell) => void): void {
  const close = dialog('Ready-made town spells', [h('p', null, 'Each one does one job. It replaces the spell in this slot.'), h('div', { class: 'presets' }, TOWN_BOOK.map((s) => h('button', { type: 'button', class: 'preset', on: { click: () => (close(), use(structuredClone(s))) } }, spellCard(s, { where: 'town' }), h('span', null, describeTown(s)[0]))))], [], 'wide');
}
function presets(app: App): void {
  const close = dialog('Ready-made sets', [h('p', null, 'Each one replaces your three battle spells and your gear.'), h('div', { class: 'presets' }, PRESETS.map((p) => h('button', { type: 'button', class: 'preset', on: { click: () => {
    app.save.spells = structuredClone(p.spells);
    app.save.gear = { ...p.gear };
    kind = 'spells';
    slot = sec = 0;
    app.persist();
    close();
    app.render();
    toast(`${p.name} is ready.`);
  } } }, h('b', null, p.name), h('span', null, p.text), p.spells.map((s) => spellCard(s)))))], [], 'wide');
}
function library(app: App, use: (s: Spell) => void): void {
  const body = h('div', { class: 'presets' });
  const fill = (): void => {
    body.textContent = '';
    if (!app.save.library.length) put(body, h('p', { class: 'hint' }, 'Nothing here yet. "Save a copy" keeps a spell for later.'));
    app.save.library.forEach((s, i) => put(body, h('div', { class: 'lib' }, spellCard(s, { where: worksIn(s)[0] }), btn('Use', () => (close(), use(structuredClone(s))), '', problems(s, here()).length ? { disabled: true, tip: whereText(worksIn(s)) } : {}), btn('Delete', () => (app.save.library.splice(i, 1), app.persist(), fill()), 'quiet'))));
  };
  fill();
  const close = dialog('Saved spells', [body], [], 'wide');
}
export const elementCount = ELEMENTS.length;
export type { Child };
