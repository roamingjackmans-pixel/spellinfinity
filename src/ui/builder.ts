// The spell workshop: pick cards on the left, lay them out in the middle, choose the element and read the result on the right.
import { CARD, CARDS, CONDS, type CardId, type Cat } from '../data/cards';
import { BASES, combine, ELEMENT, ELEMENTS, elementText, type Base } from '../data/elements';
import { B } from '../data/balance';
import { BOSSES } from '../data/bosses';
import { PRESETS } from '../data/presets';
import { trial } from '../core/trial';
import { randomSpell } from '../sim/builds';
import { SKILLS } from '../data/cards';
import { autoName, carrierOf, costOf, describe, elementOf, emptySpell, nameOf, opensChain, outsideText, problems, type Spell } from '../core/spell';
import { sfx } from '../audio/audio';
import { gearStats } from '../data/gear';
import { TOWN_MANA, townPrice } from '../core/town';
import type { App } from './app';
import { btn, dialog, h, put, toast, type Child } from './dom';
import { CAT_COLOR, CAT_NAME, cardIcon, gem, spellCard } from './parts';

const CATS: Cat[] = ['carrier', 'modifier', 'skill', 'counter', 'binding'];
const HINT: Record<Cat, string> = { carrier: 'Where it goes. Pick one per section.', modifier: 'How it behaves.', skill: 'What it improves.', counter: 'Against other magic.', binding: 'When it runs.' };
let kind: 'spells' | 'town' = 'spells';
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
    app.save[kind].map((s, i) => spellCard(s, { cost: kind === 'town' ? townPrice(s).total : undefined, active: i === slot, onClick: () => ((slot = i), (sec = 0), app.render()) })),
    h('div', { class: 'b-tools' }, btn('Ready-made sets', () => presets(app), 'quiet'), btn('Saved spells', () => library(app, set), 'quiet')),
  );

  // ---- left: the cards
  const palette = h('section', { class: 'palette', 'aria-label': 'Cards' }, CATS.map((c) => h('div', { class: 'pal-group' }, h('h3', null, CAT_NAME[c], h('small', null, HINT[c])), h('div', { class: 'pal-cards' }, CARDS.filter((d) => d.cat === c).map((d) => {
    const have = (d.whole ? sp.whole : sp.sections[sec]!.cards)[d.id] ?? 0;
    const mult = d.id === 'spray' ? B.sprayCost : d.id === 'ricochet' ? B.ricochetCost : null;
    const cost = mult ? `x${+((mult[Math.min(have + 1, d.max)] ?? 1) / (mult[Math.min(have, d.max - 1)] ?? 1)).toFixed(2)}` : d.id === 'thrift' ? '-20%' : String(d.cost);
    return h('button', { type: 'button', class: `pal ${have ? 'have' : ''}`, style: `--c:${CAT_COLOR[c]}`, 'data-card': d.id, tip: `${d.name}: ${d.text}${d.more ? ` Each extra copy: ${d.more[0]!.toLowerCase()}${d.more.slice(1)}` : ''}${d.outside ? ` Outside fights: ${d.outside[0]!.toLowerCase()}${d.outside.slice(1)}.` : ''}`, on: { click: () => add(d.id), contextmenu: (e: Event) => (e.preventDefault(), have && take(d.whole ? sp.whole : sp.sections[sec]!.cards, d.id)) } }, cardIcon(d.id, 38), h('span', { class: 'pal-name' }, d.name), h('span', { class: 'pal-cost' }, cost), have > 0 && h('b', { class: 'pal-have' }, have));
  })))));

  // ---- middle: the spell on the table
  const stack = (bag: Partial<Record<CardId, number>>, id: CardId, k: number, at = 0): HTMLElement => h('div', { class: 'stack', style: `--c:${CAT_COLOR[CARD[id].cat]};--k:${k}` }, h('div', { class: 'stack-card' }, cardIcon(id, 46), h('b', null, CARD[id].name), h('span', { class: 'stack-k' }, k > 1 ? `x${k}` : '')), h('div', { class: 'stack-btns' }, btn('-', () => take(bag, id), 'tiny', { 'aria-label': `Remove one ${CARD[id].name}` }), btn('+', () => add(id, at), 'tiny', { 'aria-label': `Add one ${CARD[id].name}`, disabled: k >= CARD[id].max })));
  const sections = sp.sections.map((s, i) => h('div', { class: `section ${i === sec ? 'on' : ''}`, on: { click: (e: Event) => { if (i !== sec && !(e.target as Element).closest('button')) (sec = i), app.render(); } } },
    h('div', { class: 'section-head' }, h('b', null, i === 0 ? 'Section 1' : `Then section ${i + 1}`), i !== sec && btn('Edit', () => ((sec = i), app.render()), 'tiny'), sp.sections.length > 1 && btn('Remove', () => (sp.sections.splice(i, 1), (sec = 0), redo()), 'tiny')),
    h('div', { class: 'stacks' }, Object.entries(s.cards).filter(([, k]) => k).map(([id, k]) => stack(s.cards, id as CardId, k!, i)), !Object.values(s.cards).some(Boolean) && h('p', { class: 'hint' }, i === 0 ? 'Start with a Carrier card, then add what it should do.' : 'What happens when the section before it hits?'))));
  const last = sp.sections[sp.sections.length - 1]!;
  const whole = Object.entries(sp.whole).filter(([, k]) => k);
  const table = h('section', { class: 'table', 'aria-label': 'Your spell' }, sections,
    sp.sections.length < 3 && opensChain(last) && btn('Chain another section', () => (sp.sections.push({ cards: kind === 'town' || carrierOf(last) === 'altar' ? { self: 1 } : {} }), (sec = sp.sections.length - 1), redo()), 'wide'),
    whole.length > 0 && h('div', { class: 'section whole' }, h('div', { class: 'section-head' }, h('b', null, 'Whole spell')), h('div', { class: 'stacks' }, whole.map(([id, k]) => stack(sp.whole, id as CardId, k!))), !!sp.whole.trigger && h('label', { class: 'cond' }, 'Casts itself ', h('select', { on: { change: (e: Event) => ((sp.cond = (e.target as HTMLSelectElement).value as never), redo()) } }, CONDS.map((c) => h('option', { value: c.id, selected: c.id === sp.cond }, c.text))))));

  // ---- right: element and result
  const el = elementOf(sp);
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
    return h('button', { type: 'button', class: `orb ${on ? 'on' : ''}`, style: `left:${50 + Math.cos(a) * 38}%;top:${50 + Math.sin(a) * 38}%`, 'aria-pressed': String(on), 'data-el': b, tip: on ? `Take out ${ELEMENT[b].name}` : mix && sp.els.length ? `Add ${ELEMENT[b].name} to make ${ELEMENT[mix].name}` : ELEMENT[b].name, on: { click: () => toggle(b) } }, gem(b, 46), h('span', null, ELEMENT[b].name));
  }), h('div', { class: 'wheel-mid' }, gem(el, 74), h('b', null, el ? ELEMENT[el].name : 'No element')), btn('All 41', () => allElements(app, sp, redo), 'tiny quiet all41'));
  const { total, lines } = kind === 'town' ? townPrice(sp) : costOf(sp);
  const bad = problems(sp);
  const max = kind === 'spells' ? gearStats(app.save.gear).mana : TOWN_MANA;
  const out = outsideText(sp);
  const est = kind === 'spells' && !bad.length ? trial(sp, app.save.gear, app.bossId) : null;
  const result = h('section', { class: 'result', 'aria-label': 'Result' }, wheel,
    h('div', { class: 'r-head' }, h('input', { class: 'r-name', value: sp.name, placeholder: autoName(sp), maxlength: 28, 'aria-label': 'Spell name', on: { input: (e: Event) => {
      // no redraw while typing: it would swallow the next click and lose the cursor
      sp.name = (e.target as HTMLInputElement).value;
      const shown = top.querySelector('.spellcard.active .sc-name');
      if (shown) shown.textContent = nameOf(sp);
      app.persist();
    } } }), h('span', { class: 'manacost big', tip: `${lines.map((l) => `${l.label}: ${l.value}`).join('\n')}\nTotal: ${total}` }, total)),
    bad.length ? h('ul', { class: 'problems' }, bad.map((p) => h('li', null, p))) : h('p', { class: 'castable' }, total > max ? `Too expensive for your ${max} mana.` : kind === 'spells' ? `Castable ${Math.floor(max / Math.max(1, total))} time${Math.floor(max / Math.max(1, total)) === 1 ? '' : 's'} a turn with your ${max} mana.` : `Your town day has ${max} mana.${sp.whole.thrift ? ' Thrift saves nothing here: nobody is in a hurry.' : ''}`),
    !bad.length && h('div', { class: 'tells' }, describe(sp).map((l) => h('p', null, l))),
    est && (est.later > 0 || est.why) && h('div', { class: 'est' }, h('label', null, 'One cast at ', h('select', { 'aria-label': 'Boss to measure against', on: { change: (e: Event) => ((app.bossId = (e.target as HTMLSelectElement).value), app.render()) } }, BOSSES.map((b) => h('option', { value: b.id, selected: b.id === app.bossId }, b.name)))), h('p', { tip: 'An average of a few practice casts with your gear, after armor, constitution and resistance.' }, est.why || (est.now > 0 && est.later <= est.now * 1.03 ? h('span', null, h('b', null, est.now), ` damage, ${(est.now / Math.max(1, total)).toFixed(1)} per mana`) : h('span', null, est.now > 0 ? [h('b', null, est.now), ' now, '] : null, h('b', null, est.later), ` within 3 rounds, ${(est.later / Math.max(1, total)).toFixed(1)} per mana`)))),
    el && h('p', { class: 'eltext' }, h('b', null, `${ELEMENT[el].name}. `), elementText(el), ' ', h('i', null, ELEMENT[el].lore)),
    out.length > 0 && h('div', { class: 'outside' }, h('b', null, 'Outside a fight'), out.map((l) => h('p', null, l))),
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
    const at = (k: number): number => Math.abs(randomSpell(r).els.length * 7 + (r.rng >>> 3)) % k;
    const s: Spell = { name: '', els: randomSpell(r).els, sections: [{ cards: { self: 1, [SKILLS[at(SKILLS.length)]!]: 2 + at(2) } }], whole: at(3) === 0 ? { hush: 1 } : {} };
    return costOf(s).total <= max && !problems(s).length ? s : { ...s, els: [] };
  }
  for (let i = 0; i < 60; i++) {
    const s = randomSpell(r);
    delete s.cond;
    if (s.whole.trigger) s.cond = 'half';
    if (costOf(s).total <= max) return s;
  }
  return randomSpell(r);
}
function allElements(app: App, sp: Spell, redo: () => void): void {
  void app;
  const now = elementOf(sp);
  const close = dialog('All 41 elements', [h('div', { class: 'all' }, ELEMENTS.map((e) => h('button', { type: 'button', class: `preset one ${e.id === now ? 'have' : ''}`, on: { click: () => ((sp.els = [...e.of]), close(), redo()) } }, h('b', null, gem(e.id, 34), e.name), h('small', null, e.of.length > 1 ? e.of.join(' + ') : 'base'), h('span', null, elementText(e.id))))), sp.els.length > 0 && btn('No element', () => ((sp.els = []), close(), redo()), 'quiet')], [], 'wide');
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
    app.save.library.forEach((s, i) => put(body, h('div', { class: 'lib' }, spellCard(s), btn('Use', () => (close(), use(structuredClone(s)))), btn('Delete', () => (app.save.library.splice(i, 1), app.persist(), fill()), 'quiet'))));
  };
  fill();
  const close = dialog('Saved spells', [body], [], 'wide');
}
export const elementCount = ELEMENTS.length;
export type { Child };
