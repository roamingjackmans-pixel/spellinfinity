// The reference book: how fighting works, every card, and all 41 elements.
import { CARD, CARDS, type Cat } from '../data/cards';
import { ELEMENTS, elementText, TRAITS } from '../data/elements';
import { LOVES, PLACE } from '../data/town';
import { drawSummon } from '../render/figures';
import { at } from '../render/shapes';
import type { App } from './app';
import { again, h, pic, put } from './dom';
import { CAT_NAME, cardIcon, gem, whereText } from './parts';

let page: 'rules' | 'cards' | 'elements' = 'rules';
let find = '';

const RULES: [string, string][] = [
  ['Your turn', 'Your mana refills every turn. Cast your three spells in any order, as many times as you can pay for, and Strike once with your weapon for free. Then end the turn: your creatures and turrets act, then the boss does.'],
  ['Armor, then resistance', 'Armor takes a flat amount off every hit. Resistance then takes a percentage off what is left. A shield soaks what remains, and health takes the rest. A critical hit is stronger before armor gets a say.'],
  ['Constitution', 'Armor only holds in full for as many hits a round as you have constitution. After that it is down 60% until the next round. With 100 armor and 2 constitution, four hits of 120 do 20, 20, 80 and 80. The same is true for the boss, so many small hits crack open a thick shell.'],
  ['Building a spell', 'Every section needs one Carrier: it says where the magic goes. Add Skills to improve or, with Damage, to hurt that skill. Stack the same card for more, up to its limit. Costs climb with every copy.'],
  ['Fight magic and everyday magic', 'A spell has one use. Most only work in a fight. Everyday cards such as Craft and Voice only work in town, and an everyday spell does one thing. A few work in both, and then they do the same in both: healing heals 50 whether you are facing a dragon or a bee sting.'],
  ['Chains', 'A Missile, Area, Trap, Summon or Turret can carry a second section, which goes off where the first one lands.'],
  ['Elements', 'Use one element, or mix two or three into a new one. Fire, Water, Air, Earth, Void and Light make 41 in all, each with its own trick, summon and way of splitting.'],
  ['Binding cards', 'Sustain keeps a spell running and locks its mana. Trigger waits for the moment you choose. Vessel stores a cast in a gem to release later for free.'],
  ['Hidden moves', 'You cannot see what a boss will do next. Read cards, or Precision with Protection, show you.'],
  ['Fights do not last forever', 'After round 12 the boss hits harder every round. Healing over and over in one turn fades, too.'],
];

export function codexScreen(app: App): HTMLElement {
  const list = h('div', { class: 'codex-list' });
  const fill = (): void => {
    list.textContent = '';
    const q = find.trim().toLowerCase();
    const hit = (...t: string[]): boolean => !q || t.some((x) => x.toLowerCase().includes(q));
    if (page === 'rules') put(list, RULES.filter(([a, b]) => hit(a, b)).map(([a, b]) => h('article', { class: 'rule' }, h('h3', null, a), h('p', null, b))));
    else if (page === 'cards') put(list, CARDS.filter((c) => hit(c.name, c.text, CAT_NAME[c.cat as Cat], whereText(c.where === 'both' ? ['fight', 'town'] : [c.where]))).map((c) => h('article', { class: 'entry' }, cardIcon(c.id, 46), h('div', null, h('h3', null, c.name, h('small', null, `${CAT_NAME[c.cat]}, ${whereText(c.where === 'both' ? ['fight', 'town'] : [c.where]).toLowerCase()}, stacks to ${c.max}`)), h('p', null, c.text), c.more && h('p', { class: 'soft' }, `Extra copies: ${c.more}`)))));
    else put(list, ELEMENTS.filter((e) => hit(e.name, e.lore, elementText(e.id), e.of.join(' '), e.summon.name)).map((e) => h('article', { class: 'entry el' }, h('div', { class: 'elart' }, gem(e.id, 52), again(`summon/${e.id}`, () => pic(120, 104, (g) => at(g, 58, 98, () => drawSummon(g, e.id, 0.7, 0), 0, 0.82), '', false))), h('div', null, h('h3', null, e.name, h('small', null, e.of.length > 1 ? e.of.join(' + ') : 'base element')), h('p', null, elementText(e.id)), h('p', { class: 'soft' }, `Summons ${/^[AEIOU]/.test(e.summon.name) ? 'an' : 'a'} ${e.summon.name}: ${TRAITS[e.summon.trait]}.`), h('p', { class: 'soft' }, `Split up: ${e.split.text}.`), h('p', { class: 'soft' }, `On an everyday spell: +${LOVES[e.id][1]} ${CARD[PLACE[LOVES[e.id][0]].skill].name}, nothing else. ${e.outside}`)))));
    if (!list.childElementCount) put(list, h('p', { class: 'hint' }, 'Nothing by that name.'));
  };
  fill();
  return h('main', { class: 'screen codex' }, h('div', { class: 'codex-top' }, h('div', { class: 'seg', role: 'tablist', 'aria-label': 'Codex pages' }, ([['rules', 'How to play'], ['cards', 'Cards'], ['elements', '41 elements']] as const).map(([id, name]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(page === id), on: { click: () => ((page = id), app.render()) } }, name))), h('input', { type: 'search', value: find, placeholder: 'Search', 'aria-label': 'Search the codex', on: { input: (e: Event) => ((find = (e.target as HTMLInputElement).value), fill()) } })), list);
}
