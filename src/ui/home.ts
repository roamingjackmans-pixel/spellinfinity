// The first screen: choose a boss, check your spells, gear and supplies, and go.
import { BOSS, BOSSES, type BossDef } from '../data/bosses';
import { GEAR, gearStats, ITEM, ITEMS, type Slot, type Stats } from '../data/gear';
import { problems } from '../core/spell';
import { drawFoe, drawHero, FOE_SIZE } from '../render/figures';
import { at, box, mix, oval, poly } from '../render/shapes';
import { sfx } from '../audio/audio';
import type { App } from './app';
import { openBuilder } from './builder';
import { again, btn, h, pic } from './dom';
import { spellCard } from './parts';

const portraits = new Map<string, HTMLCanvasElement>();
/** A boss on its own ground. Painted once, then reused. */
function portrait(d: BossDef, w: number, hh: number): HTMLCanvasElement {
  const key = `${d.id}/${w}`;
  let c = portraits.get(key);
  if (!c) {
    c = pic(w, hh, (g) => {
      box(g, d.sky[1], 0, 0, w, hh);
      poly(g, d.hills, 0, hh * 0.55, w * 0.3, hh * 0.35, w * 0.55, hh * 0.52, w * 0.8, hh * 0.3, w, hh * 0.5, w, hh, 0, hh);
      box(g, d.ground[0], 0, hh * 0.78, w, hh);
      box(g, d.ground[1], 0, hh * 0.92, w, hh);
      const k = (hh * 0.86) / (FOE_SIZE[d.id]! + 40);
      oval(g, 'rgba(10,14,30,.3)', w * 0.52, hh * 0.92, 120 * k, 16 * k);
      at(g, w * (d.id === 'kilnheart' ? 0.5 : 0.53), hh * 0.92, () => drawFoe(g, d.id, 0.6, 0), 0, k);
    }, 'portrait', false);
    portraits.set(key, c);
  }
  return c;
}

const STAT: [keyof Stats, string, (v: number) => string, string][] = [
  ['hp', 'Health', String, 'Reach zero and the fight is over.'],
  ['mana', 'Mana', String, 'Refills every turn. Cast as much as you can pay for.'],
  ['armor', 'Armor', String, 'Taken off every hit, before resistance.'],
  ['con', 'Constitution', (v) => `${v} hits`, 'Hits a round your armor blocks in full. After that it is down 60%.'],
  ['res', 'Resistance', (v) => `${Math.round(v * 100)}%`, 'Percent less damage, after armor.'],
  ['eva', 'Dodge', (v) => `${Math.round(v * 100)}%`, 'Chance to avoid a hit completely.'],
  ['crit', 'Critical', (v) => `${Math.round(v * 100)}%`, 'Chance for a hit to land much harder.'],
];

export function homeScreen(app: App): HTMLElement {
  const s = app.save, d = BOSS[app.bossId]!;
  const row = h('div', { class: 'bosses', role: 'radiogroup', 'aria-label': 'Choose a boss' }, BOSSES.map((b) => {
    const w = s.wins[b.id];
    return h('button', { type: 'button', role: 'radio', 'aria-checked': String(b.id === d.id), class: `boss ${b.id === d.id ? 'on' : ''}`, 'data-boss': b.id, style: `--sky:${b.sky[1]}`, on: { click: () => ((app.bossId = b.id), sfx.click(), app.render()), dblclick: () => app.start(b.id) } }, portrait(b, 208, 122), h('span', { class: 'boss-name' }, b.name), h('span', { class: 'boss-sub' }, h('span', { class: 'level', 'aria-label': `Difficulty ${b.level} of 5` }, Array.from({ length: 5 }, (_v, i) => h('i', { class: i < b.level ? 'on' : '' }))), w ? h('span', { class: 'won' }, `Beaten, best ${w.rounds} round${w.rounds === 1 ? '' : 's'}`) : ''));
  }));

  const stats = gearStats(s.gear);
  const gearPick = (slot: Slot, name: string): HTMLElement => h('div', { class: 'gearrow' }, h('span', null, name), h('div', { class: 'gearopts', role: 'radiogroup', 'aria-label': name }, GEAR.filter((g) => g.slot === slot).map((g) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(s.gear[slot] === g.id), 'data-gear': g.id, class: `gear ${s.gear[slot] === g.id ? 'on' : ''}`, tip: `${g.text} ${g.strike ? `Strike: ${g.strike.hits > 1 ? `${g.strike.hits} hits of ` : ''}${g.strike.dmg}. ` : ''}${Object.entries(g.add).map(([k, v]) => { const f = STAT.find((x) => x[0] === k)!; return `${v! > 0 ? '+' : ''}${f[2](v!)} ${f[1].toLowerCase()}`; }).join(', ')}. ${g.perkText}`, on: { click: () => ((s.gear[slot] = g.id), app.persist(), sfx.click(), app.render()) } }, g.name))));

  const packed = (id: string): number => s.packed.filter((x) => x === id).length;
  const bag = ITEMS.filter((i) => (s.bag[i.id] ?? 0) > 0);
  const supplies = h('div', { class: 'supplies' }, bag.length ? bag.map((i) => h('button', { type: 'button', class: `gear ${packed(i.id) ? 'on' : ''}`, 'aria-pressed': String(packed(i.id) > 0), tip: `${i.text} Click to pack one. Up to three supplies a fight.`, on: { click: () => {
    const n = packed(i.id);
    if (n < s.bag[i.id]! && s.packed.length < 3) s.packed.push(i.id);
    else s.packed = s.packed.filter((x) => x !== i.id);
    app.persist();
    sfx.click();
    app.render();
  } } }, `${ITEM[i.id]!.name} ${packed(i.id)}/${s.bag[i.id]}`)) : h('span', { class: 'soft' }, 'None. The market in Town sells them.'));

  const ready = s.spells.filter((x) => !problems(x).length).length;
  return h('main', { class: 'screen home' }, row, h('div', { class: 'home-main' },
    h('section', { class: 'about', style: `--sky:${mix(d.sky[0], '#141b33', 0.35)}` }, h('h2', null, d.name, ' ', h('small', null, d.title)), h('p', null, d.blurb), h('div', { class: 'facts' }, h('span', null, h('b', null, d.hp), ' health'), h('span', null, h('b', null, d.armor), ' armor'), h('span', null, h('b', null, d.con), ' constitution'), h('span', null, h('b', null, `${Math.round(d.res * 100)}%`), ' resistance'), !!d.far && h('span', null, 'Fights from out of reach')), h('ul', null, d.tips.map((t) => h('li', null, t)), d.helpers && h('li', null, d.helpers)), h('div', { class: 'row' }, btn(`Fight ${d.name}`, () => app.start(d.id), 'main go', { disabled: !ready }), h('span', { class: 'soft' }, s.tries[d.id] ? `${s.tries[d.id]} ${s.tries[d.id] === 1 ? 'try' : 'tries'} so far. ` : '', `First win pays ${d.gold} gold.`))),
    h('section', { class: 'kit' }, h('h2', null, 'Your spells'), h('div', { class: 'kitspells' }, s.spells.map((sp, i) => spellCard(sp, { key: String(i + 1), onClick: () => openBuilder(app, 'spells', i) }))), h('h2', null, 'Supplies'), supplies),
    h('section', { class: 'wear' }, h('h2', null, 'Your gear'), h('div', { class: 'wearing' }, again(`hero/${Object.values(s.gear).join()}`, () => pic(150, 184, (g) => (oval(g, 'rgba(0,0,0,.25)', 74, 172, 42, 7), at(g, 68, 170, () => drawHero(g, 0.8, s.gear), 0, 0.72)), 'heropic', false)), h('dl', null, STAT.map(([k, name, f, tip]) => h('div', { tip }, h('dt', null, name), h('dd', null, f(stats[k])))))), gearPick('main', 'Main hand'), gearPick('off', 'Off hand'), gearPick('outfit', 'Outfit')),
  ));
}
