// Pieces used on several screens: gems, card icons, spell cards.
import { drawCardIcon, drawGem } from '../render/glyph';
import { box } from '../render/shapes';
import { CARD, type CardId, type Cat, type Where } from '../data/cards';
import type { ElId } from '../data/elements';
import { carrierOf, costOf, elementOf, nameOf, problems, worksIn, type Spell } from '../core/spell';
import { again, h, pic, type Child } from './dom';

export const CAT_COLOR: Record<Cat, string> = { carrier: '#3370c4', skill: '#26805a', everyday: '#a83f6f', modifier: '#b85420', counter: '#8a4fc0', binding: '#8a6410' };
export const CAT_NAME: Record<Cat, string> = { carrier: 'Carrier', skill: 'Skill', everyday: 'Everyday', modifier: 'Modifier', counter: 'Counter', binding: 'Binding' };

/** Where a spell or card can be used, in plain words. */
export const whereText = (w: readonly Where[]): string => (w.length > 1 ? 'Fights and town' : w[0] === 'fight' ? 'Fights only' : w[0] === 'town' ? 'Town only' : 'Not finished');
export const whereTag = (sp: Spell): HTMLElement => {
  const w = worksIn(sp);
  return h('span', { class: `where ${w.length > 1 ? 'both' : (w[0] ?? 'none')}` }, whereText(w));
};

export const gem = (el: ElId | null, size = 32, cls = 'gem'): HTMLCanvasElement => again(`gem/${el}/${size}/${cls}`, () => pic(size, size, (g) => drawGem(g, el, size / 2 - 0.5), cls));
export const cardIcon = (id: CardId, size = 36): HTMLCanvasElement =>
  again(`card/${id}/${size}`, () => pic(size, size, (g) => {
    box(g, CAT_COLOR[CARD[id].cat], 0, 0, size, size, size * 0.22);
    g.scale(size / 48, size / 48);
    drawCardIcon(g, id);
  }, 'cardicon', false));

/** "Missile, Damage x2, Spray" with small icons. */
export function cardRow(sp: Spell, size = 20): HTMLElement {
  const out: Child[] = [];
  sp.sections.forEach((s, i) => {
    if (i) out.push(h('span', { class: 'then' }, 'then'));
    for (const [id, k] of Object.entries(s.cards)) if (k) out.push(h('span', { class: 'mini', tip: `${CARD[id as CardId].name}${k > 1 ? ` x${k}` : ''}` }, cardIcon(id as CardId, size), k > 1 && h('b', null, k)));
  });
  for (const [id, k] of Object.entries(sp.whole)) if (k) out.push(h('span', { class: 'mini', tip: CARD[id as CardId].name }, cardIcon(id as CardId, size), k > 1 && h('b', null, k)));
  return h('span', { class: 'cardrow' }, out);
}

/** A spell as a card: gem, name, cards and mana cost. */
export function spellCard(sp: Spell, o: { onClick?: () => void; active?: boolean; key?: string; extra?: Child; where?: Where } = {}): HTMLElement {
  const bad = problems(sp, o.where), cost = costOf(sp).total;
  const inner: Child[] = [gem(elementOf(sp), 44), h('span', { class: 'sc-text' }, h('b', { class: 'sc-name' }, carrierOf(sp.sections[0]!) ? nameOf(sp) : 'Empty slot'), cardRow(sp)), h('span', { class: 'manacost', 'aria-label': `${cost} mana` }, cost), o.key && h('kbd', null, o.key), o.extra];
  const cls = `spellcard ${o.active ? 'active' : ''} ${bad.length ? 'broken' : ''}`;
  return o.onClick ? h('button', { type: 'button', class: cls, 'aria-pressed': String(!!o.active), on: { click: o.onClick } }, inner) : h('div', { class: cls }, inner);
}
