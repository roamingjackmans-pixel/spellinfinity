// The town screen: a street of places, your everyday spells, and one small contest in each place per day.
import { auraOf, contest, crossed, patients, priceAt, riddle, rivals, sleep, stock, strangers, townCast, townDrop, townSpend, townWhyNot, treat, type Contest, type Rival } from '../core/town';
import { costOf, describeTown, jobsOf, nameOf } from '../core/spell';
import { chance, hash } from '../core/rng';
import { ITEM } from '../data/gear';
import { PLACE, PLACES, type PlaceId } from '../data/town';
import { drawHero } from '../render/figures';
import { at, box, line, mix, oval, poly, type G } from '../render/shapes';
import { sfx } from '../audio/audio';
import type { App } from './app';
import { openBuilder } from './builder';
import { again, btn, h, pic, put, toast, type Child } from './dom';
import { spellCard } from './parts';

type Door = PlaceId | 'inn' | 'infirmary';
let open: Door | null = null;
let result: { text: string; good: boolean } | null = null;
let picked = -1;
export const resetTown = (): void => {
  open = result = null;
  picked = -1;
};

const HOUSES: Record<Door | 'yard', { x: number; w: number; h: number; wall: string; roof: string; name: string }> = {
  road: { x: 16, w: 110, h: 96, wall: '#c98f5a', roof: '#7a4a2f', name: 'Post Road' },
  market: { x: 146, w: 140, h: 92, wall: '#e6cfa0', roof: '#d0533f', name: 'Market' },
  tower: { x: 312, w: 80, h: 168, wall: '#8e9bb8', roof: '#4b5677', name: 'Locked Tower' },
  library: { x: 412, w: 144, h: 130, wall: '#d9c7a8', roof: '#3f6b78', name: 'Old Library' },
  inn: { x: 578, w: 124, h: 116, wall: '#e0b07c', roof: '#8a4f3a', name: 'Inn' },
  infirmary: { x: 724, w: 124, h: 96, wall: '#eef0e6', roof: '#4f8f8a', name: 'Infirmary' },
  tavern: { x: 868, w: 126, h: 108, wall: '#b8805a', roof: '#4f7a4a', name: 'The Tipsy Newt' },
  docks: { x: 1014, w: 112, h: 84, wall: '#9fb4c4', roof: '#5a6f86', name: 'The Docks' },
  yard: { x: 1158, w: 118, h: 70, wall: '#a67c4e', roof: '#c9a66b', name: 'Practice Yard' },
};
/** The street never changes, so it is painted once. Only you move. */
function street(app: App): HTMLCanvasElement {
  const c = again('street', () => pic(1280, 314, () => {}, 'street-pic', false));
  const g = c.getContext('2d')!, k = c.width / 1280;
  g.setTransform(k, 0, 0, k, 0, 0);
  if (houses?.width !== c.width) houses = pic(1280, 314, (b) => (b.translate(0, -68), paintHouses(b)), '', false);
  g.drawImage(houses, 0, 0, 1280, 314);
  const spot = open ? HOUSES[open] : HOUSES.inn;
  at(g, spot.x + spot.w / 2 + (open ? -34 : 80), 274, () => drawHero(g, 1, app.save.gear), 0, 0.5);
  return c;
}
let houses: HTMLCanvasElement | null = null;
function paintHouses(g: G): void {
  const W = 1280, G0 = 300;
  box(g, '#5b9fd0', 0, 0, W, 400), oval(g, '#fff3c0', 1090, 122, 30);
  for (const [x, y, s] of [[190, 116, 1], [560, 104, 1.1], [880, 128, 0.9]] as const) at(g, x, y, () => (oval(g, '#eaf6ff', 0, 0, 44, 15), oval(g, '#eaf6ff', 24, -10, 28, 17), oval(g, '#eaf6ff', -20, -7, 22, 13)), 0, s);
  poly(g, '#7fb6d4', 0, 230, 200, 130, 420, 220, 640, 110, 900, 215, 1120, 140, W, 210, W, 320, 0, 320), poly(g, '#6fae72', 0, 250, 260, 210, 560, 250, 900, 205, W, 245, W, 330, 0, 330);
  box(g, '#7bb068', 0, G0 - 20, W, 140), box(g, '#d8c093', 0, G0 + 12, W, 44, 0), box(g, '#69a05a', 0, G0 + 56, W, 60);
  for (let i = 0; i < 34; i++) box(g, '#c6ab7c', (i * 173) % W, G0 + 18 + ((i * 37) % 32), 20, 4, 2);
  for (const [id, b] of Object.entries(HOUSES)) {
    const { x, w, h: hh, wall, roof } = b, y = G0 + 6;
    if (id === 'market') {
      box(g, '#8a6a42', x + 6, y - 90, 8, 90), box(g, '#8a6a42', x + w - 14, y - 90, 8, 90), box(g, '#a67c4e', x, y - 34, w, 34, 3);
      for (let i = 0; i < 6; i++) poly(g, i % 2 ? '#f6ead0' : roof, x - 6 + i * 27, y - 96, x + 21 + i * 27, y - 96, x + 21 + i * 27, y - 66, x + 7.5 + i * 27, y - 58, x - 6 + i * 27, y - 66);
      for (const [dx, c] of [[24, '#e8503c'], [44, '#ffd35c'], [64, '#4fae4a'], [90, '#7b4bd6'], [114, '#ff9e4a']] as const) oval(g, c, x + dx, y - 40, 9);
    } else if (id === 'tower') {
      box(g, wall, x, y - hh, w, hh, 3), box(g, mix(wall, '#ffffff', 0.15), x, y - hh, w * 0.35, hh, 3), poly(g, roof, x - 12, y - hh, x + w + 12, y - hh, x + w / 2, y - hh - 54);
      box(g, '#2b3350', x + 30, y - 136, 24, 34, 12), box(g, '#5a4030', x + 22, y - 56, 42, 56, 18), oval(g, '#ffd35c', x + 43, y - 28, 6), box(g, '#ffd35c', x + 41, y - 28, 4, 12);
    } else if (id === 'yard') {
      for (let i = 0; i < 5; i++) box(g, wall, x + i * 26, y - 54, 14, 54, 3);
      box(g, roof, x, y - 42, w, 7), box(g, roof, x, y - 22, w, 7), box(g, '#7a5232', x + 56, y - 116, 8, 100), oval(g, '#e6cfa0', x + 60, y - 112, 17), box(g, '#c9a66b', x + 38, y - 96, 44, 46, 12), oval(g, '#e8503c', x + 60, y - 72, 12), oval(g, '#fff', x + 60, y - 72, 6);
    } else if (id === 'docks') {
      box(g, '#3f7fb8', x - 6, y - 10, w + 26, 60), box(g, '#8a6a42', x - 6, y - 14, w + 10, 10), box(g, wall, x + 16, y - 14 - hh, w - 40, hh, 3), poly(g, roof, x + 6, y - 14 - hh, x + w - 14, y - 14 - hh, x + w - 34, y - 50 - hh, x + 26, y - 50 - hh), box(g, '#5a4030', x + 48, y - 60, 28, 46, 3), line(g, '#8a6a42', 6, x + w, y - 6, x + w, y - 120), poly(g, '#f6ead0', x + w + 3, y - 116, x + w + 3, y - 44, x + w + 34, y - 50);
    } else if (id === 'road') {
      box(g, '#8a6a42', x + 50, y - 120, 9, 120), poly(g, '#e6cfa0', x + 10, y - 114, x + 92, y - 114, x + 108, y - 101, x + 92, y - 88, x + 10, y - 88), poly(g, '#e6cfa0', x + 104, y - 80, x + 26, y - 80, x + 10, y - 68, x + 26, y - 56, x + 104, y - 56), box(g, '#c8632f', x + 74, y - 30, 40, 30, 3), line(g, '#f6ead0', 4, x + 94, y - 30, x + 94, y), line(g, '#f6ead0', 4, x + 74, y - 15, x + 114, y - 15);
    } else {
      box(g, wall, x, y - hh, w, hh, 3), box(g, mix(wall, '#ffffff', 0.18), x, y - hh, w * 0.3, hh, 3), poly(g, roof, x - 14, y - hh, x + w + 14, y - hh, x + w - 12, y - hh - 52, x + 12, y - hh - 52);
      box(g, '#5a4030', x + w / 2 - 17, y - 54, 34, 54, id === 'library' ? 16 : 4);
      for (const dx of [18, w - 44]) box(g, '#ffe9a8', x + dx, y - hh + 26, 26, 28, 4), box(g, '#5a4030', x + dx + 12, y - hh + 26, 2.5, 28);
      if (id === 'library') for (const dx of [6, w - 18]) box(g, '#f1e4cb', x + dx, y - hh, 12, hh);
      if (id === 'inn') oval(g, '#2b3350', x + w / 2, y - hh - 24, 14), oval(g, '#ffe27a', x + w / 2, y - hh - 24, 10), oval(g, '#2b3350', x + w / 2 + 5, y - hh - 27, 8);
      if (id === 'infirmary') oval(g, '#ffffff', x + w / 2, y - hh - 24, 17), box(g, '#3f9a5c', x + w / 2 - 4, y - hh - 35, 8, 22, 2), box(g, '#3f9a5c', x + w / 2 - 11, y - hh - 28, 22, 8, 2);
      if (id === 'tavern') box(g, '#f6ead0', x + w - 8, y - hh + 8, 40, 30, 5), oval(g, '#4fae4a', x + w + 12, y - hh + 23, 9, 6);
    }
  }
}

export function townScreen(app: App): HTMLElement {
  const t = app.save.place, spells = app.save.town;
  const go = (id: Door): void => {
    open = id;
    result = null;
    picked = -1;
    sfx.click();
    app.render();
  };
  const scene = h('div', { class: 'street' }, street(app), Object.entries(HOUSES).map(([id, b]) => h('button', { type: 'button', class: `house ${open === id ? 'on' : ''}`, 'data-place': id, style: `left:${(b.x / 1280) * 100}%;width:${(b.w / 1280) * 100}%`, on: { click: () => (id === 'yard' ? app.yard() : go(id as Door)) } }, h('span', null, b.name, (id === 'infirmary' ? patients(t).every((p) => !p.hurt) : t.done[id as PlaceId] && id !== 'market') && h('small', null, 'done today')))));

  const mySpells = h('section', { class: 'town-spells' }, h('div', { class: 'ts-head' }, h('b', null, `Day ${t.day}`), h('span', { class: 'manabar', role: 'meter', 'aria-valuenow': t.mana, 'aria-valuemax': 100, 'aria-label': 'Mana for today' }, h('i', { style: `width:${t.mana}%` }), h('span', null, `${t.mana} mana left today`)), h('span', { class: 'gold' }, `${app.save.gold} gold`)),
    spells.map((sp, i) => {
      const f = t.fx.find((x) => x.slot === i), why = townWhyNot(t, spells, i);
      return h('div', { class: 'ts-row' }, spellCard(sp, { active: !!f, where: 'town' }), jobsOf(sp)[0]?.k === 'heal' && !why ? btn('Heal', () => go('infirmary'), '', { tip: describeTown(sp).join(' ') }) : f ? btn(f.left > 900 ? 'Let go' : `Active: ${f.left} job${f.left === 1 ? '' : 's'}`, () => (f.left > 900 ? (townDrop(t, i), app.persist(), app.render()) : undefined), 'quiet', { disabled: f.left < 900 }) : btn('Cast', () => {
        const e = townCast(t, spells, i);
        if (e) return sfx.no(), toast(e, true);
        sfx.cast(null);
        app.persist();
        app.render();
      }, '', { disabled: !!why, tip: why || `${costOf(sp).total} mana. ${describeTown(sp).join(' ')}` }), btn('Edit', () => openBuilder(app, 'town', i), 'quiet'), f && JSON.stringify(f.sp) !== JSON.stringify(sp) && h('small', { class: 'still' }, `You changed this slot. ${nameOf(f.sp)} is still running as you cast it.`));
    }));

  return h('main', { class: 'screen town' }, scene, h('div', { class: 'town-main' }, mySpells, h('section', { class: 'place' }, open === null ? h('div', null, h('h2', null, 'A small town with a troll problem'), h('p', null, 'Out here, spells are for living. Each one helps with one thing. Cast it on the left, then walk into the place it is for.'), h('p', null, 'Only the gap counts: your copies minus theirs. Gold buys supplies for your next fight.')) : open === 'inn' ? inn(app) : open === 'infirmary' ? infirmary(app) : place(app, open))));
}

function inn(app: App): Child {
  const t = app.save.place;
  return [h('h2', null, 'The Inn'), h('p', null, '"Bed, soup, and no questions about the scorch marks."'), h('p', null, 'Sleeping starts a new day. Your mana refills, everyone in town changes their mind, and every place has work again. Sustained spells stay on and keep their mana locked.'), btn('Sleep until tomorrow', () => {
    sleep(t);
    result = null;
    app.persist();
    app.render();
    toast(`Day ${t.day}. The soup was fine.`);
  }, 'main')];
}

/** The same healing as in a fight: health is health. */
function infirmary(app: App): Child {
  const t = app.save.place, spells = app.save.town, all = patients(t);
  const heals = spells.map((sp, i) => ({ sp, i, job: jobsOf(sp)[0], why: townWhyNot(t, spells, i) })).filter((x) => x.job?.k === 'heal' && (!x.why || x.why.startsWith('Needs')));
  return [h('h2', null, 'The Infirmary'), h('p', { class: 'who' }, '"Take a number. Not that one. That one is a rash."'), h('p', null, 'Healing does here what it does in a fight. Cast as often as your mana allows. People pay once they are whole again.'),
    result && h('p', { class: `outcome ${result.good ? 'good' : 'bad'}`, role: 'status' }, result.text),
    !heals.length && h('p', { class: 'soft' }, 'None of your town spells heal anyone else yet. Touch and Protection make one that does.'),
    !heals.length && btn('Open the workshop', () => openBuilder(app, 'town', 2)),
    h('div', { class: 'rivals' }, all.map((p, i) => h('div', { class: 'rival patient', 'data-i': i }, h('div', { class: 'rival-top' }, h('b', null, p.name), h('span', null, p.hurt ? `${p.hurt} to heal` : 'well again'), h('span', { class: 'gold' }, `${p.pay} gold`)), h('small', null, p.what),
      h('span', { class: 'wound', role: 'meter', 'aria-valuenow': p.full - p.hurt, 'aria-valuemax': p.full, 'aria-label': `${p.name}, healed so far` }, h('i', { style: `width:${((p.full - p.hurt) / p.full) * 100}%` })),
      p.hurt > 0 && heals.map((x) => btn(`${nameOf(x.sp)}: ${x.job?.k === 'heal' ? x.job.each : 0} for ${costOf(x.sp).total} mana`, () => {
        const r = treat(t, spells, x.i, i);
        if (r.why) return sfx.no(), toast(r.why, true);
        app.save.gold += r.gold;
        result = r.cured.length ? { text: `${r.cured.join(' and ')} ${r.cured.length > 1 ? 'are' : 'is'} well again. +${r.gold} gold.`, good: true } : { text: `${p.name} looks better already.`, good: true };
        (r.gold ? sfx.coin : sfx.heal)();
        app.persist();
        app.render();
      }, '', { disabled: !!x.why, tip: x.why || describeTown(x.sp).join(' ') })))))];
}

function sums(c: Contest, unknown: boolean): Child {
  return h('div', { class: 'sums' }, h('div', null, h('b', null, 'You'), c.lines.filter((l) => l.mine).map((l) => h('p', null, l.text, h('i', null, `+${l.n}`))), !c.lines.some((l) => l.mine) && h('p', { class: 'soft' }, 'No magic that helps here.'), h('p', { class: 'total' }, 'Total', h('i', null, c.mine))), h('div', null, h('b', null, 'Them'), c.lines.filter((l) => !l.mine && !(unknown && l.hidden)).map((l) => h('p', null, l.text, h('i', null, unknown ? '?' : `${l.n > 0 ? '+' : ''}${l.n}`))), h('p', { class: 'total' }, 'Total', h('i', null, unknown ? '?' : c.theirs))));
}

function place(app: App, id: PlaceId): Child {
  const t = app.save.place, p = PLACE[id];
  const all = rivals(t, id);
  const done = !!t.done[id];
  // Read shows the numbers before you commit; locks and distances are plain to see
  const canRead = auraOf(t).read;
  const known = id === 'tower' || id === 'road' || canRead || done;
  const head = [h('h2', null, p.name), h('p', { class: 'who' }, p.hello), h('p', null, p.how), result && h('p', { class: `outcome ${result.good ? 'good' : 'bad'}`, role: 'status' }, result.text)];
  const finish = (text: string, good: boolean, gold: number): void => {
    result = { text: gold ? `${text} +${gold} gold.` : text, good };
    app.save.gold += gold;
    townSpend(t, id);
    (gold ? sfx.coin : sfx.no)();
    app.persist();
    app.render();
  };
  if (id === 'market') {
    const c = contest(t, id, all[0]!);
    const price = (i: string): number => priceAt(ITEM[i]!.price, c.gap);
    return [head, sums(c, false), h('p', { class: 'deal' }, c.gap > 0 ? `She gives you ${Math.min(60, c.gap * 10)}% off.` : c.gap < 0 ? `She talks you up by ${Math.min(50, -c.gap * 10)}%.` : 'The price stands.', c.noticed && ' She saw the magic on you and braced for it. Hush would hide it.'),
      h('div', { class: 'wares' }, stock(t).map((i) => h('div', { class: 'ware' }, h('b', null, ITEM[i]!.name), h('span', null, ITEM[i]!.text), h('small', null, `You have ${app.save.bag[i] ?? 0}`), btn([c.gap !== 0 && h('s', null, ITEM[i]!.price), ` ${price(i)} gold`], () => {
        if (app.save.gold < price(i)) return sfx.no(), toast('Not enough gold.', true);
        app.save.gold -= price(i);
        app.save.bag[i] = (app.save.bag[i] ?? 0) + 1;
        if (app.save.packed.length < 3) app.save.packed.push(i);
        sfx.coin();
        app.persist();
        app.render();
      }, '', { disabled: app.save.gold < price(i) }))))];
  }
  if (done) return [head, !result && h('p', { class: 'soft' }, 'You are done here for today. Sleep at the inn for a new day.')];
  const odds = (who: Rival, i: number, verb: string, go: (c: Contest) => void): Child => {
    const c = contest(t, id, who);
    return h('div', { class: 'rival' }, h('div', { class: 'rival-top' }, h('b', null, who.note ? `${who.note} to ${who.name}` : who.name), h('span', null, known ? `needs ${c.theirs}` : '?'), h('span', { class: 'gold' }, `${who.pay} gold`)), h('small', null, `You bring ${c.mine}${c.noticed && known ? '. They notice your magic and brace.' : ''}${who.charm ? `. Magic holds ${who.charm} of the lock${auraOf(t).brk ? ', and your Break ends it' : ''}.` : ''}`), btn(verb, () => go(c), '', { 'data-i': i }));
  };
  if (id === 'tower') return [head, h('div', { class: 'rivals' }, all.map((w, i) => odds(w, i, 'Pick the lock', (c) => (c.gap >= 0 ? finish(`${w.name} clicks open.`, true, w.pay + c.gap * 5) : c.gap === -1 && chance({ rng: hash(`${t.seed}${t.day}${i}`) }, 0.4) ? finish(`${w.name} gives in on the very last pin.`, true, w.pay) : finish(`Your pick snaps in ${w.name.toLowerCase()}. It needed ${c.theirs}, you had ${c.mine}.`, false, 0)))))];
  if (id === 'road') return [head, h('div', { class: 'rivals' }, all.map((w, i) => odds(w, i, 'Take the parcel', (c) => (c.gap >= 2 ? finish(`You are in ${w.name} before the ink dries. Double pay.`, true, w.pay * 2) : c.gap >= 0 ? finish(`${w.note} delivered to ${w.name}, right on time.`, true, w.pay) : c.gap === -1 ? finish(`A little late to ${w.name}. Half pay.`, true, Math.round(w.pay / 2)) : finish(`By the time you reach ${w.name}, nobody wants the ${w.note.toLowerCase()} anymore.`, false, 0)))))];
  if (id === 'docks') return [head, h('div', { class: 'rivals' }, all.map((w, i) => odds(w, i, 'Sit down', (c) => (c.gap >= 0 ? finish(`${w.name} hits the barrel. The table goes quiet, then loud.`, true, w.pay + c.gap * 4) : finish(`${w.name} puts your arm down gently. ${c.theirs} against your ${c.mine}.`, false, 0)))))];
  const c = contest(t, id, all[0]!);
  const cut = Math.max(0, c.gap);
  if (id === 'library') {
    const r = riddle(t);
    const gone = crossed(t, id, cut, r.right, 4);
    return [head, sums(c, !known), h('p', { class: 'riddle' }, r.q), h('div', { class: 'answers' }, r.answers.map((a, i) => btn(a, () => (i === r.right ? finish(`"${a}. Correct," sighs the scholar.`, true, 45 + cut * 5) : finish(`"${a}? No." The scholar looks pleased. It was: ${r.answers[r.right]!.toLowerCase()}.`, false, 0)), gone.includes(i) ? 'crossed' : '', { disabled: gone.includes(i) })))];
  }
  const s = strangers(t);
  const clear = crossed(t, id, cut, s.thief, 4);
  return [head, sums(c, !known), h('p', { class: 'riddle' }, 'Who has the purse?'), h('div', { class: 'answers' }, s.names.map((a, i) => btn(a, () => ((picked = i), i === s.thief ? finish(`${a} turns red and hands it over.`, true, 45 + cut * 5) : finish(`${a} is deeply offended. ${s.names[s.thief]} is already out of the window.`, false, 0)), clear.includes(i) ? 'crossed' : '', { disabled: clear.includes(i) })))];
}
export const pickedStranger = (): number => picked;
export { PLACES, put };
