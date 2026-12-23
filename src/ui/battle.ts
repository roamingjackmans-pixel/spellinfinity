// The fight screen: the stage, the plates for you and the boss, your spells, and what just happened.
import { act, costNow, forecast, maxMana, newBattle, whyNoStrike, whyNot, type Setup } from '../core/battle';
import type { Action, Battle, Ev, Fx, Unit } from '../core/types';
import { bindingOf, describe, elementOf, nameOf } from '../core/spell';
import { armorOf, boss, conOf, evaOf, foes, fxName, hero, isBad, needFor, resOf, sum, unit } from '../core/units';
import { BOSS } from '../data/bosses';
import { ELEMENT } from '../data/elements';
import { ITEM } from '../data/gear';
import { preview } from '../core/trial';
import { Stage } from '../render/stage';
import { sfx } from '../audio/audio';
import type { App } from './app';
import { btn, dialog, h, hideTip, put, toast, type Child } from './dom';
import { gem, spellCard } from './parts';

const pc = (v: number): string => `${Math.round(v * 100)}%`;

export class BattleView {
  readonly el: HTMLElement;
  readonly b: Battle;
  readonly stage: Stage;
  private log = h('div', { class: 'log-lines', role: 'log', 'aria-label': 'What happened' });
  private bars = h('div', { class: 'hud' });
  private bossBox = h('div', { class: 'plate bossplate' });
  private banner = h('div', { class: 'banner', role: 'status' });
  /** Health as the picture shows it, which trails the rules while events play. */
  private seen: Record<number, { hp: number; shield: number; used: number }> = {};
  private ended = false;
  private drawAt = 0;
  private endedAt = 0;
  private round = 1;
  private coach: HTMLElement | null = null;
  private step = 0;
  private aim = -1;
  private ghost = 0;
  private spent = 0;
  private dealt = 0;
  private spentBefore = 0;
  private sums: { dealt: number; spent: number }[] = [];

  constructor(
    private app: App,
    private setup: Setup,
  ) {
    this.b = newBattle(setup);
    const canvas = h('canvas', { class: 'stage', 'aria-label': 'The battlefield. Press Tab to change target.' });
    const s = app.save.settings;
    this.el = h('main', { class: 'battle' }, canvas, h('div', { class: 'b-corner' }, btn('Menu', () => this.menu(), 'quiet', { 'aria-keyshortcuts': 'Escape' }), btn(`Speed x${s.speed}`, () => this.speed(), 'quiet speed'), btn(s.log ? 'Hide log' : 'Show log', () => this.toggleLog(), 'quiet logbtn')), this.bossBox, h('aside', { class: `log ${s.log ? '' : 'off'}` }, this.log), this.banner, this.bars);
    document.body.classList.add('fighting');
    app.root.replaceChildren(this.el);
    for (const u of this.b.units) this.seen[u.id] = { hp: u.hp, shield: u.shield, used: 0 };
    this.stage = new Stage(canvas, this.b);
    this.stage.speed = s.speed;
    this.stage.calm = s.calm;
    this.stage.onEvent = (e) => this.onEvent(e);
    this.stage.onIdle = () => this.idle();
    canvas.addEventListener('click', (e) => this.target(this.stage.pick(e.clientX, e.clientY)));
    canvas.addEventListener('pointermove', (e) => {
      const id = this.stage.pick(e.clientX, e.clientY);
      if (id === this.stage.hover) return;
      this.stage.hover = id;
      canvas.style.cursor = id && unit(this.b, id)?.side === 1 ? 'pointer' : 'default';
      const u = unit(this.b, id);
      canvas.dataset.tip = u && u.kind !== 'hero' && u.kind !== 'boss' ? this.about(u) : '';
      hideTip();
    });
    this.stage.feed();
    this.stage.start();
    this.paint();
    if (!app.save.seenHelp) this.teach(0);
  }
  /** Four short tips during the very first fight, each shown when it becomes useful. */
  private teach(step: number): void {
    const s = this.app.save;
    if (s.seenHelp || step < this.step) return;
    this.step = step + 1;
    this.coach?.remove();
    const text = COACH[step];
    if (!text) {
      this.coach = null;
      s.seenHelp = true;
      this.app.persist();
      return;
    }
    const last = step === COACH.length - 1;
    this.coach = h('div', { class: 'coach', role: 'status' }, h('p', null, text), btn(last ? 'Got it' : 'Skip tips', () => this.teach(COACH.length), 'tiny'));
    this.el.appendChild(this.coach);
  }
  destroy(): void {
    this.stage.stop();
    document.body.classList.remove('fighting');
  }
  resize(): void {
    this.stage.resize();
  }

  // ---- actions
  do(a: Action): void {
    if (this.ended) return;
    // while the foes act, any button skips ahead instead (but a double click on End turn does not)
    if (this.b.busyShown) {
      if (performance.now() - this.endedAt > 450) this.stage.finish();
      return;
    }
    const cost = a.a === 'cast' ? costNow(this.b, a.slot) : 0;
    const why = act(this.b, a);
    if (why) {
      sfx.no();
      toast(why, true);
      return;
    }
    if (a.a === 'end') {
      this.b.busyShown = true;
      this.endedAt = performance.now();
      this.spentBefore = this.spent;
      this.spent = 0;
    }
    this.spent += cost;
    this.aim = -1;
    this.ghost = 0;
    if (a.a === 'cast' && this.step === 1) this.teach(1);
    else if (this.step === 2 && (a.a === 'strike' || this.b.spells.every((_s, i) => whyNot(this.b, i)))) this.teach(2);
    this.stage.feed();
    this.paint();
  }
  private target(id: number): void {
    const u = unit(this.b, id);
    if (u && u.side === 1 && u.hp > 0) this.do({ a: 'focus', to: id }), sfx.click();
  }
  key(e: KeyboardEvent): boolean {
    if (document.querySelector('dialog[open]')) return false;
    const k = e.key.toLowerCase();
    if (k === 'escape') return this.menu(), true;
    if (k === ' ' && this.stage.busy) return this.stage.finish(), true;
    if (k >= '1' && k <= '3') return this.slot(Number(k) - 1, e.shiftKey), true;
    if (k === 's') return this.do({ a: 'strike' }), true;
    if (k === 'e') return this.do({ a: 'end' }), true;
    if (k === 'tab') {
      const f = foes(this.b);
      if (f.length > 1) this.target(f[(f.findIndex((x) => x.id === this.b.focus) + 1) % f.length]!.id);
      return f.length > 1;
    }
    return false;
  }
  private slot(i: number, gemFirst = false): void {
    if ((gemFirst || whyNot(this.b, i)) && this.b.charges[i]) this.do({ a: 'release', slot: i });
    else if (this.b.locked[i] !== undefined) this.do({ a: 'drop', slot: i });
    else this.do({ a: 'cast', slot: i });
  }
  private speed(): void {
    const s = this.app.save.settings;
    s.speed = s.speed === 1 ? 2 : s.speed === 2 ? 4 : 1;
    this.stage.speed = s.speed;
    this.app.persist();
    this.el.querySelector('.speed')!.textContent = `Speed x${s.speed}`;
  }
  private toggleLog(): void {
    const s = this.app.save.settings;
    s.log = !s.log;
    this.app.persist();
    this.el.querySelector('.log')!.classList.toggle('off', !s.log);
    this.el.querySelector('.logbtn')!.textContent = s.log ? 'Hide log' : 'Show log';
  }
  private menu(): void {
    const close = dialog('Paused', [h('p', null, 'Keys: 1, 2, 3 cast. S strikes. E ends your turn. Tab changes target. Space skips ahead.')], [btn('Keep fighting', () => close()), btn('Start over', () => (close(), this.app.fight(this.setup)), 'quiet'), btn('Leave the fight', () => (close(), this.app.leaveFight()), 'quiet')]);
  }

  // ---- events
  private name(id: number): string {
    return id === 1 ? 'You' : (unit(this.b, id)?.name ?? this.names[id] ?? 'It');
  }
  private names: Record<number, string> = {};
  private onEvent(e: Ev): void {
    const say = (text: string, cls = ''): void => {
      put(this.log, h('p', { class: cls }, text));
      while (this.log.childElementCount > 90) this.log.firstElementChild!.remove();
      this.log.scrollTop = this.log.scrollHeight;
    };
    for (const u of this.b.units) this.names[u.id] = u.name;
    const s = (id: number): { hp: number; shield: number; used: number } => (this.seen[id] ??= { hp: 1, shield: 0, used: 0 });
    switch (e.t) {
      case 'round':
        for (const k of Object.values(this.seen)) k.used = 0;
        this.round = e.round;
        if (e.round > 1) this.sums.push({ dealt: this.dealt, spent: this.spentBefore }), (this.dealt = 0);
        if (e.round === 2 && this.step > 0) this.teach(3);
        if (e.round === 4 && this.step > 0) this.teach(4);
        say(`Round ${e.round}`, 'round');
        break;
      case 'cast': sfx.cast(e.el), say(`You cast ${e.name}.`, 'you'); break;
      case 'strike': say(`${this.name(e.u)} strike${e.u === 1 ? '' : 's'}.`, 'you'); break;
      case 'move': sfx.foe(), say(`${e.say}. (${e.name})`, 'foe'); break;
      case 'skip': say(e.why, 'good'); break;
      case 'say': say(e.text); break;
      case 'phase': say(e.text, 'phase'), this.shout(e.text); break;
      case 'miss': say(`${this.name(e.to)}: ${e.why}.`); break;
      case 'heal': (s(e.to).hp = e.hp), sfx.heal(), say(`${this.name(e.to)} heal${e.to === 1 ? '' : 's'} ${e.n}.`); break;
      case 'shield': s(e.to).shield = e.shield; break;
      case 'hit': {
        Object.assign(s(e.to), { hp: e.hp, shield: e.shield, used: e.used });
        if (e.to !== 1 && this.b.units.find((u) => u.id === e.to)?.side === 1) this.dealt += e.n;
        if (e.n) sfx.hit(e.n, e.crit);
        else sfx.block();
        const block = e.blocked > 0 ? `, ${e.blocked} blocked` : '';
        say(`${this.name(e.to)} take${e.to === 1 ? '' : 's'} ${e.n}${e.crit ? ' (critical)' : ''}${e.dot ? ` from ${e.el ? ELEMENT[e.el].name.toLowerCase() : 'an effect'}` : block}.`, e.to === 1 ? 'hurt' : '');
        break;
      }
      case 'spawn': (this.seen[e.unit.id] = { hp: e.unit.hp, shield: e.unit.shield, used: 0 }), (this.names[e.unit.id] = e.unit.name), sfx.spawn(), say(`${e.unit.name} appears.`); break;
      case 'boom': sfx.boom(); break;
      case 'gone': if (e.why === 'dead' && e.u !== 1) say(`${this.name(e.u)} is gone.`); break;
      default: break;
    }
    // panels follow the picture, but never more than about 20 times a second
    const now = performance.now();
    if (now - this.drawAt > 50) this.paint();
  }
  private shout(text: string): void {
    this.banner.textContent = text;
    this.banner.classList.remove('on');
    void this.banner.offsetWidth;
    this.banner.classList.add('on');
  }
  private idle(): void {
    this.b.busyShown = false;
    this.round = this.b.round;
    for (const u of this.b.units) this.seen[u.id] = { hp: u.hp, shield: u.shield, used: u.used };
    this.paint();
    if (this.b.over && !this.ended) {
      this.ended = true;
      this.finish();
    }
  }
  private finish(): void {
    const b = this.b, won = b.over === 'won';
    (won ? sfx.win : sfx.lose)();
    const def = BOSS[b.bossId]!;
    const coins = this.app.reward(b);
    const total = Math.max(1, b.bySlot.reduce((a, c) => a + c, 0));
    const tipText = def.tips[(this.app.save.tries[def.id] ?? 0) % Math.max(1, def.tips.length)];
    const close = dialog(won ? `${def.name} is beaten` : `${def.name} wins this one`, [
      h('p', { class: 'big' }, won ? `${b.round} round${b.round === 1 ? '' : 's'}, ${Math.max(0, hero(b).hp)} health left.${coins ? ` You earn ${coins} gold.` : ''}` : `You got ${def.name} down to ${pc(Math.max(0, boss(b).hp) / boss(b).max)} in ${b.round} rounds.`),
      !won && tipText && h('p', { class: 'tipline' }, `Tip: ${tipText}`),
      h('div', { class: 'tally' }, b.spells.map((sp, i) => h('div', { class: 'tally-row' }, gem(elementOf(sp), 26), h('span', null, nameOf(sp)), h('span', { class: 'tally-bar' }, h('i', { style: `width:${((b.bySlot[i] ?? 0) / total) * 100}%` })), h('b', null, Math.round(b.bySlot[i] ?? 0))))),
      h('p', { class: 'soft' }, `Biggest hit ${b.best}. Damage dealt ${Math.round(b.dealt)}, taken ${Math.round(b.taken)}.`),
    ], [btn('Fight again', () => (close(), this.app.fight({ ...this.setup, seed: this.setup.seed + 1 })), 'main'), btn('Change spells', () => (close(), this.app.leaveFight('spells'))), btn('Choose a boss', () => (close(), this.app.leaveFight('home')))], '', false);
  }

  // ---- panels
  private about(u: Unit): string {
    const parts = [u.name, `${Math.max(0, Math.round(u.hp))} of ${u.max} health`];
    if (u.side === 1 && armorOf(u)) parts.push(`${armorOf(u)} armor for ${conOf(u)} hit${conOf(u) === 1 ? '' : 's'}`);
    if (u.fx.length) parts.push(u.fx.map((f) => fxName(f.k)).join(', '));
    if (u.p && u.ttl < 900) parts.push(`${u.ttl} round${u.ttl === 1 ? '' : 's'} left`);
    return parts.join('. ');
  }
  private chips(u: Unit): Child {
    const seen = new Map<string, { f: Fx; n: number }>();
    for (const f of u.fx) {
      if (f.k === 'hook' && !f.d?.next?.length) continue;
      const e = seen.get(f.k);
      if (e) (e.n += f.n), (e.f = f.r > e.f.r ? f : e.f);
      else seen.set(f.k, { f, n: f.n });
    }
    return h('div', { class: 'chips' }, [...seen.values()].map(({ f, n }) => h('span', { class: `chip ${isBad(f.k) ? 'bad' : ''}`, tip: `${f.name ? `${f.name}: ` : ''}${fxTell(f, n, u)}${f.r < 900 ? ` ${f.r} round${f.r === 1 ? '' : 's'} left.` : ''}` }, fxName(f.k), f.r < 900 && h('i', null, f.r))));
  }
  /** In the practice yard: what this round and the last one added up to. */
  private tallyNow(): HTMLElement {
    const per = (d: number, m: number): string => (m ? `, ${(d / m).toFixed(1)} per mana` : '');
    const last = this.sums[this.sums.length - 1], all = this.sums.reduce((a, s) => a + s.dealt, 0);
    return h('div', { class: 'practice' }, h('p', null, 'This round ', h('b', null, this.dealt), ` for ${this.spent} mana${per(this.dealt, this.spent)}`), last && h('p', null, 'Last round ', h('b', null, last.dealt), ` for ${last.spent} mana${per(last.dealt, last.spent)}`), last && h('p', null, `Average ${Math.round(all / this.sums.length)} a round`));
  }
  private pips(u: Unit): Child {
    const c = conOf(u), used = this.seen[u.id]?.used ?? 0;
    return h('span', { class: 'pips', tip: `Constitution: armor holds in full for ${c} hits a round, then drops to 40%.` }, Array.from({ length: Math.min(10, c) }, (_v, i) => h('i', { class: i < c - used ? 'on' : '' })));
  }
  /** Pointing at a spell shows about how much it would take off the boss. */
  private point(slot: number, card?: HTMLElement): void {
    if (this.aim === slot) return;
    this.aim = slot;
    const p = slot < 0 || this.b.busyShown || this.b.over ? null : preview(this.b, slot);
    this.ghost = p?.boss ?? 0;
    if (p && card) {
      const parts = [p.boss > 0 ? `about ${p.boss} to ${BOSS[this.b.bossId]!.name}` : '', p.others > 0 ? `about ${p.others} to its helpers` : '', p.heal > 0 ? `heals you ${p.heal}` : ''].filter(Boolean);
      if (parts.length) card.dataset.tip = `Right now: ${parts.join(', ')}.\n${card.dataset.tip ?? ''}`;
    }
    const g = this.bossBox.querySelector<HTMLElement>('.ghost');
    if (g) g.style.width = `${(Math.min(this.ghost, boss(this.b).hp) / Math.max(1, boss(this.b).hp)) * 100}%`;
  }
  private bar(u: Unit, cls: string): Child {
    const s = this.seen[u.id] ?? u;
    const hp = Math.max(0, Math.round(s.hp));
    return h('div', { class: `bar ${cls}`, role: 'meter', 'aria-valuenow': hp, 'aria-valuemax': u.max, 'aria-label': `${u.name} health` }, h('i', { style: `width:${(hp / u.max) * 100}%` }, u.kind === 'boss' && h('u', { class: 'ghost', style: `width:${hp ? (Math.min(this.ghost, hp) / hp) * 100 : 0}%` })), s.shield > 0 && h('em', { style: `width:${Math.min(100, (s.shield / u.max) * 100)}%` }), h('span', null, `${hp} / ${u.max}${s.shield > 0 ? ` +${Math.round(s.shield)}` : ''}`));
  }
  paint(): void {
    this.drawAt = performance.now();
    const b = this.b, me = hero(b), bo = boss(b), def = BOSS[b.bossId]!;
    const lock = b.busyShown || this.ended || !!b.over;
    const known = b.scanned || b.bossId === 'dummy';
    const next = forecast(b);
    const meters = Object.entries(bo.build).filter(([, v]) => v > 0);
    this.bossBox.replaceChildren(
      h('div', { class: 'plate-top' }, h('b', null, def.name), h('small', null, def.title)),
      this.bar(bo, 'foe') as Node,
      h('div', { class: 'statline' }, h('span', { tip: 'Taken off every hit, before resistance.' }, 'Armor ', h('b', null, armorOf(bo))), this.pips(bo), h('span', { tip: known ? resTell(bo) : 'Cast a spell with Read to see its weaknesses.' }, 'Resist ', h('b', null, pc(resOf(bo))), known ? '' : ' ?'), evaOf(bo) > 0 && h('span', { tip: 'Chance to dodge a plain shot.' }, 'Dodge ', h('b', null, pc(evaOf(bo)))), bo.far && h('span', { class: 'far', tip: 'Touch, plain Area and most weapons cannot reach it.' }, 'Out of reach')),
      ...(known ? [h('div', { class: 'weak' }, Object.entries(bo.resT).filter(([, v]) => v).map(([k, v]) => h('span', { class: v! < 0 ? 'w' : 'r' }, `${k === 'plain' ? 'Plain' : ELEMENT[k as 'fire'].name} ${v! < 0 ? '+' : '-'}${pc(Math.abs(v!))}`)))] : []),
      ...(meters.length ? [h('div', { class: 'meters' }, meters.map(([k, v]) => h('span', { class: 'meter', tip: `${METER[k] ?? k}: fills at ${Math.round(needFor(bo, k))}. Harder to fill each time.` }, METER[k] ?? k, h('i', null, h('u', { style: `width:${Math.min(100, (v / needFor(bo, k)) * 100)}%` })))))] : []),
      this.chips(bo) as Node,
      ...(b.bossId === 'dummy' ? [this.tallyNow()] : []),
      ...(next && !lock ? [h('div', { class: 'next' }, h('b', null, 'Next: '), next.map((x, i) => `${i ? ', ' : ''}${next.length > 1 ? `${unit(b, x.u)?.name} ` : ''}${x.move.name}${moveTell(x.move, unit(b, x.u))}`))] : []),
    );
    const max = maxMana(b);
    const spells = b.spells.map((sp, i) => {
      const why = whyNot(b, i);
      const cost = costNow(b, i);
      const bind = bindingOf(sp);
      const on = b.locked[i] !== undefined;
      const waiting = b.armed.some((a) => a.slot === i);
      const card = spellCard(sp, { key: String(i + 1), onClick: () => this.slot(i), active: on });
      const c = card.querySelector('.manacost')!;
      c.textContent = on ? 'on' : String(cost);
      card.classList.toggle('cant', !on && (!!why || lock) && !(b.charges[i] ?? 0));
      card.dataset.tip = `${on ? 'Click to let go. ' : waiting ? 'Waiting for its trigger. ' : why ? `${why} ` : ''}${describe(sp).join(' ')}`;
      card.dataset.slot = String(i);
      card.addEventListener('pointerenter', () => this.point(i, card));
      card.addEventListener('pointerleave', () => this.point(-1));
      return h('div', { class: 'slotwrap' }, card, bind === 'vessel' && btn(['Release ', h('b', null, `${b.charges[i]}/3`)], () => this.do({ a: 'release', slot: i }), 'tiny gemrel', { disabled: lock || !b.charges[i] }));
    });
    const whyS = whyNoStrike(b);
    this.bars.replaceChildren(
      h('div', { class: 'plate meplate' }, h('div', { class: 'plate-top' }, h('b', null, 'You'), h('small', null, `Round ${this.round}`)), this.bar(me, 'mine') as Node, h('div', { class: 'statline' }, h('span', { tip: 'Taken off every hit, before resistance.' }, 'Armor ', h('b', null, armorOf(me))), this.pips(me) as Node, h('span', { tip: 'Percent less damage, after armor.' }, 'Resist ', h('b', null, pc(resOf(me)))), h('span', { tip: 'Chance to dodge a hit.' }, 'Dodge ', h('b', null, pc(evaOf(me))))), b.exposed > 0 ? h('div', { class: 'exposed' }, `Exposed: ${pc(Math.min(0.32, b.exposed))} more damage taken this round`) : null, this.chips(me)),
      h('div', { class: 'casts' }, h('div', { class: 'manabar', role: 'meter', 'aria-valuenow': b.mana, 'aria-valuemax': max, 'aria-label': 'Mana' }, h('i', { style: `width:${Math.min(100, (b.mana / Math.max(1, max)) * 100)}%` }), h('span', null, `${b.mana} / ${max} mana${Object.keys(b.locked).length ? ` (${Object.values(b.locked).reduce((a, c) => a + c, 0)} locked)` : ''}`)), h('div', { class: 'spellrow' }, spells)),
      h('div', { class: 'turnbtns' }, btn(['Strike', h('kbd', null, 'S')], () => this.do({ a: 'strike' }), 'strike', { disabled: lock || !!whyS, tip: whyS || `Free, once a turn: ${b.strike.hits > 1 ? `${b.strike.hits} hits of ` : ''}${Math.round(b.strike.dmg * (1 + sum(me, 'weapon')))}` }), btn(lock && !this.ended ? ['Skip', h('kbd', null, 'Space')] : ['End turn', h('kbd', null, 'E')], () => this.do({ a: 'end' }), 'main end', {})),
      h('div', { class: 'items' }, b.items.map((id, i) => btn(ITEM[id]!.name, () => this.do({ a: 'item', i }), 'tiny', { disabled: lock, tip: ITEM[id]!.text }))),
    );
  }
}
const COACH = [
  'These are your three spells. Click one, or press 1, 2 or 3. The blue number is what it costs in mana.',
  'Mana refills every turn, so spend it. Then Strike: it is free once a turn.',
  'Nothing left to spend? End your turn and brace yourself.',
  'Armor takes a flat bite out of every hit, but only for as many hits a round as you have shield pips. After that it is down 60%.',
];
const METER: Record<string, string> = { stagger: 'Stagger', silence: 'Silence', charm: 'Charm', stone: 'Stone', sleep: 'Sleep', delay: 'Delay' };
function resTell(u: Unit): string {
  const t = Object.entries(u.resT).filter(([, v]) => v);
  return t.length ? t.map(([k, v]) => `${k === 'plain' ? 'Plain' : ELEMENT[k as 'fire'].name}: takes ${pc(Math.abs(v!))} ${v! < 0 ? 'more' : 'less'}`).join('. ') : 'No weaknesses.';
}
function moveTell(m: { steps: { do: string }[] }, f?: Unit): string {
  const hit = (m.steps as { do: string; n: number; dmg?: number }[]).find((s) => s.do === 'hit');
  if (!hit) return '';
  const d = Math.round((hit.dmg ?? 0) * (f ? Math.max(0.3, 1 + sum(f, 'might') - Math.min(0.6, sum(f, 'weak'))) : 1));
  return ` (${hit.n > 1 ? `${hit.n} hits of ${d}` : `${d}`})`;
}
function fxTell(f: Fx, n: number, u: Unit): string {
  const p = pc(n), r = Math.round(n);
  const T: Partial<Record<Fx['k'], string>> = {
    might: `Deals ${p} more damage.`, weak: `Deals ${p} less damage.`, fort: `+${r} armor.`, brittle: `${r} less armor.`, resist: `+${p} resistance.`, frail: `${p} less resistance.`, typeres: `${p} resistance to ${f.d?.type}.`, temper: `${p} resistance to ${f.d?.type}.`,
    regen: `Heals ${r} each round.`, burn: `Takes ${r} each round, ignoring armor.`, focus: `+${p} critical chance.`, keen: `Criticals hit ${p} harder.`, evade: `+${p} dodge.`, clumsy: `${p} less dodge.`, hidden: `+${p} dodge until ${u.kind === 'hero' ? 'you attack' : 'it attacks'}.`, float: `+${p} dodge against melee.`,
    thorns: `Attackers take ${p} back.`, weapon: `Strikes hit ${p} harder${f.d?.extra ? ` and for ${Math.round(f.d.extra)} more` : ''}.`, con: `Armor holds for ${r} more hit${r === 1 ? '' : 's'} a round.`, worn: `Armor holds for ${r} fewer hits.`, mana: `+${r} mana each turn.`, lead: `Your creatures and turrets hit ${p} harder.`, craft: `What you build is ${p} stronger.`,
    steady: `Magic and shouts hurt ${p} less.`, ward: `Blocks the next ${r} harmful effect${r === 1 ? '' : 's'}.`, imbue: `Strikes carry ${f.el ? ELEMENT[f.el].name : 'an element'}.`, phase: `Melee hurts ${p} less.`, parry: `Parries the first ${r} melee hit${r === 1 ? '' : 's'} each round.`, deflect: `${p} of ranged hits bounce back.`, aura: `Burns every foe for ${r} each round.`, toll: 'The bell tolls when you are struck.',
    charge: `Next Strike deals ${r} more.`, hook: 'The next hit you take sets off a spell.', foresight: 'You see what foes will do.', slowed: 'Attacks land one hit fewer.', pushed: `Next melee attack is ${p} weaker.`, marked: 'The next hit is a critical.', blind: `Misses ${p} of its hits.`, silenced: 'Cannot use magic, shouts or special moves.',
    asleep: `Asleep. ${r} damage is waiting for it to wake.`, stone: 'Petrified. The next hit shatters it.', charmed: 'Its next attack turns on its own side.', linked: 'Shares damage with everyone linked.', sworn: `Burns for ${r} whenever it acts.`, gilded: 'Pays you mana as it loses health.', lifted: 'Falls at the end of the round.', wisp: 'A wisp will leave it and hunt.', stun: 'Loses its next turn.', adapt: 'Adapting.',
  };
  return T[f.k] ?? fxName(f.k);
}
