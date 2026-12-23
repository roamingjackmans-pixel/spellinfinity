// The fight screen: the stage, the plates for you and the boss, your spells, and what just happened.
import { act, costNow, forecast, maxMana, newBattle, whyNoStrike, whyNot, type Setup } from '../core/battle';
import type { Action, Battle, Ev, Fx, Unit } from '../core/types';
import { bindingOf, describe, elementOf, isHarmful, nameOf } from '../core/spell';
import { armorOf, boss, conOf, evaOf, foes, fxName, hero, isBad, needFor, resOf, sum, unit } from '../core/units';
import { BOSS } from '../data/bosses';
import { ELEMENT } from '../data/elements';
import { ITEM } from '../data/gear';
import { preview } from '../core/trial';
import { Stage } from '../render/stage';
import { sfx } from '../audio/audio';
import type { App } from './app';
import { btn, dialog, h, hideTip, put, showTip, toast, type Child } from './dom';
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
  private live: { me: { bar?: HTMLElement; pips?: HTMLElement }; boss: { bar?: HTMLElement; pips?: HTMLElement }; round?: HTMLElement; sums?: HTMLElement } = { me: {}, boss: {} };
  private logDirty = false;
  private keepKey = '';
  private seen: Record<number, { hp: number; shield: number; used: number }> = {};
  private ended = false;
  private endedAt = 0;
  private round = 1;
  private coach: HTMLElement | null = null;
  private step = 0;
  private aim = -1;
  private held = false;
  private stale = false;
  private turnAt = -1e4;
  private castAt = [-1e4, -1e4, -1e4];
  private fit: ResizeObserver;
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
    const canvas = h('canvas', { class: 'stage', 'aria-label': 'The battlefield. Press Q to change target.' });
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
      const u = unit(this.b, id), at = this.stage.where(id);
      if (u && at && u.kind !== 'hero' && u.kind !== 'boss') showTip(this.about(u), at.x, at.y - 40, at.y + 40);
      else hideTip();
    });
    canvas.addEventListener('pointerleave', () => ((this.stage.hover = 0), hideTip()));
    // a repaint between pressing and letting go would swallow the click
    this.bars.addEventListener('pointerdown', () => (this.held = true));
    addEventListener('pointerup', this.letGo);
    addEventListener('pointercancel', this.letGo);
    this.fit = new ResizeObserver(() => {
      this.el.style.setProperty('--hud', `${this.bars.offsetHeight}px`);
      // the side plates grow and shrink with effects, so only the spell panel moves the ground
      const px = (this.bars.querySelector<HTMLElement>('.casts')?.offsetHeight ?? 0) + 20;
      if (px === this.stage.floor) return;
      this.stage.floor = px;
      this.stage.resize();
    });
    this.fit.observe(this.bars);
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
  private letGo = (): void => {
    this.held = false;
    if (this.stale) setTimeout(() => this.stale && !this.held && this.paint());
  };
  destroy(): void {
    this.stage.stop();
    this.fit.disconnect();
    removeEventListener('pointerup', this.letGo);
    removeEventListener('pointercancel', this.letGo);
    document.body.classList.remove('fighting');
  }
  resize(): void {
    this.stage.resize();
  }

  // ---- actions
  do(a: Action): void {
    if (this.ended) return;
    if (this.b.over) return this.stage.finish();
    // while the foes act, any button skips ahead instead (but a double click on End turn does not)
    if (this.b.busyShown) {
      if (performance.now() - this.endedAt > 450) this.stage.finish();
      return;
    }
    // the second half of a double click on Skip must not end the new turn too
    if (a.a === 'end' && performance.now() - this.turnAt < TURN_GUARD) return;
    if (a.a === 'drop' && performance.now() - this.castAt[a.slot]! < 500) return;
    const cost = a.a === 'cast' ? costNow(this.b, a.slot) : 0;
    const item = a.a === 'item' ? this.b.items[a.i] : undefined;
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
    if (item) this.app.used(this.b, item);
    if (a.a === 'cast') this.castAt[a.slot] = performance.now();
    this.spent += cost;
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
    // holding a key down is one press
    if (e.repeat) return /^[1-6seq ]$/.test(k);
    if (k === 'escape') return this.menu(), true;
    if (k === ' ' && this.stage.busy) return this.stage.finish(), true;
    if (k >= '1' && k <= '3') return this.slot(Number(k) - 1, e.shiftKey), true;
    if (k === 's') return this.do({ a: 'strike' }), true;
    if (k === 'e') return this.do({ a: 'end' }), true;
    if (k >= '4' && k <= '6') return this.b.items[Number(k) - 4] !== undefined && this.do({ a: 'item', i: Number(k) - 4 }), true;
    if (k === 'q') {
      const f = foes(this.b);
      if (f.length > 1) this.target(f[(f.findIndex((x) => x.id === this.b.focus) + 1) % f.length]!.id);
      return true;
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
    // the last blow has landed: show how it ended instead of letting it slip away
    if (this.ended) return;
    if (this.b.over) return this.stage.finish();
    this.stage.paused = true;
    const close = dialog('Paused', [h('p', null, 'Keys: 1, 2, 3 cast. S strikes. E ends your turn. Q changes target. 4, 5, 6 use supplies. Space skips ahead.')], [btn('Keep fighting', () => close()), btn('Start over', () => (close(), this.app.fight(this.setup)), 'quiet'), btn('Leave the fight', () => (close(), this.app.leaveFight()), 'quiet')], '', true, () => (this.stage.paused = false));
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
      if (this.logDirty) return;
      this.logDirty = true;
      requestAnimationFrame(() => ((this.logDirty = false), (this.log.scrollTop = 1e6)));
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
      case 'miss': say(missTell(e.why, e.to === 1 ? '' : this.name(e.to))); break;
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
    this.lite();
  }
  private shout(text: string): void {
    this.banner.textContent = text;
    this.banner.classList.remove('on');
    void this.banner.offsetWidth;
    this.banner.classList.add('on');
  }
  private idle(): void {
    if (this.b.busyShown) {
      this.turnAt = performance.now();
      setTimeout(() => this.bars.querySelector('.end')?.removeAttribute('aria-disabled'), TURN_GUARD);
    }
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
      h('p', { class: 'big' }, won ? `${b.round} round${b.round === 1 ? '' : 's'}, ${Math.max(0, hero(b).hp)} health left.${coins ? ` You earn ${coins} gold.` : ''}` : `You got ${def.name} down to ${pc(Math.max(0, boss(b).hp) / boss(b).max)} in ${b.round} round${b.round === 1 ? '' : 's'}.`),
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
      if (e) (e.n += f.n), (e.f = { ...(f.r > e.f.r ? f : e.f), d: { ...e.f.d, ...f.d, extra: (e.f.d?.extra ?? 0) + (f.d?.extra ?? 0) } });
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
    const c = conOf(u);
    const el = h('span', { class: 'pips', tip: `Constitution: armor holds in full for ${c} hits a round, then drops to 40%.` }, Array.from({ length: Math.min(10, c) }, () => h('i')));
    this.live[u.kind === 'boss' ? 'boss' : 'me'].pips = el;
    this.setPips(u, el);
    return el;
  }
  /** Pointing at a spell shows about how much it would take off the boss. */
  private point(slot: number, card?: HTMLElement): void {
    if (this.aim === slot) return;
    this.aim = slot;
    const p = slot < 0 || this.b.busyShown || this.b.over || this.b.locked[slot] !== undefined ? null : preview(this.b, slot);
    this.ghost = p?.boss ?? 0;
    if (p && card) {
      const parts = [p.boss > 0 ? `about ${p.boss} to ${BOSS[this.b.bossId]!.name}` : '', p.others > 0 ? `about ${p.others} to its helpers` : '', p.heal > 0 ? `heals you ${p.heal}` : ''].filter(Boolean);
      const harms = isHarmful(this.b.spells[slot]!.sections[0]!);
      card.dataset.tip = `${parts.length ? `Right now: ${parts.join(', ')}.\n` : harms ? 'Nothing lands right away. It works later.\n' : ''}${card.dataset.base ?? ''}`;
    }
    if (this.live.boss.bar) this.setBar(boss(this.b), this.live.boss.bar);
  }
  private bar(u: Unit, cls: string): HTMLElement {
    const el = h('div', { class: `bar ${cls}`, role: 'meter', 'aria-valuemax': u.max, 'aria-label': `${u.name} health` }, h('i', null, u.kind === 'boss' && h('u', { class: 'ghost' })), h('em'), h('span'));
    this.live[u.kind === 'boss' ? 'boss' : 'me'].bar = el;
    this.setBar(u, el);
    return el;
  }
  private setBar(u: Unit, el: HTMLElement): void {
    const s = this.seen[u.id] ?? u;
    const hp = Math.max(0, Math.round(s.hp));
    const [fill, shield, text] = el.children as unknown as [HTMLElement, HTMLElement, HTMLElement];
    el.setAttribute('aria-valuenow', String(hp));
    fill.style.transform = `scaleX(${hp / u.max})`;
    shield.style.transform = `scaleX(${Math.min(1, s.shield / u.max)})`;
    text.textContent = `${hp} / ${u.max}${s.shield > 0 ? ` +${Math.round(s.shield)}` : ''}`;
    const g = fill.firstElementChild as HTMLElement | null;
    if (g) g.style.width = `${hp ? (Math.min(this.ghost, hp) / hp) * 100 : 0}%`;
  }
  private setPips(u: Unit, el: HTMLElement): void {
    const c = conOf(u), used = this.seen[u.id]?.used ?? 0;
    [...el.children].forEach((x, i) => x.classList.toggle('on', i < c - used));
  }
  /** The cheap update between full repaints: health, shields, pips, the round and the practice sums. */
  private lite(): void {
    const me = hero(this.b), bo = boss(this.b);
    if (this.live.me.bar) this.setBar(me, this.live.me.bar);
    if (this.live.boss.bar) this.setBar(bo, this.live.boss.bar);
    if (this.live.me.pips) this.setPips(me, this.live.me.pips);
    if (this.live.boss.pips) this.setPips(bo, this.live.boss.pips);
    if (this.live.round) this.live.round.textContent = `Round ${this.round}`;
    if (this.live.sums) {
      const next = this.tallyNow();
      this.live.sums.replaceWith(next);
      this.live.sums = next;
    }
  }
  paint(): void {
    if (this.held) return void (this.stale = true);
    this.stale = false;
    this.aim = -1;
    this.ghost = 0;
    const b = this.b, me = hero(b), bo = boss(b), def = BOSS[b.bossId]!;
    const at = document.activeElement as HTMLElement | null;
    if (at && this.bars.contains(at)) this.keepKey = at.dataset.k ?? '';
    else if (at && at !== document.body) this.keepKey = '';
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
      ...(b.bossId === 'dummy' ? [(this.live.sums = this.tallyNow())] : []),
      ...(next && !lock ? [h('div', { class: 'next' }, h('b', null, 'Next: '), next.map((x, i) => `${i ? ', ' : ''}${next.length > 1 ? `${unit(b, x.u)?.name} ` : ''}${x.move ? `${x.move.name}${moveTell(x.move, unit(b, x.u))}` : `nothing, it is ${x.why}`}`))] : []),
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
      card.dataset.tip = card.dataset.base = `${on ? 'Click to let go. ' : waiting ? 'Waiting for its trigger. ' : why ? `${why} ` : ''}${describe(sp).join(' ')}`;
      card.dataset.slot = card.dataset.k = String(i);
      card.addEventListener('pointerover', () => this.point(i, card));
      card.addEventListener('focus', () => this.point(i, card));
      card.addEventListener('blur', () => this.point(-1));
      card.addEventListener('pointerleave', () => this.point(-1));
      return h('div', { class: 'slotwrap' }, card, bind === 'vessel' && btn(['Release ', h('b', null, `${b.charges[i]}/3`)], () => this.do({ a: 'release', slot: i }), 'tiny gemrel', { 'data-k': `g${i}`, disabled: lock || !b.charges[i] }));
    });
    const whyS = whyNoStrike(b);
    this.bars.replaceChildren(
      h('div', { class: 'plate meplate' }, h('div', { class: 'plate-top' }, h('b', null, 'You'), (this.live.round = h('small', null, `Round ${this.round}`))), this.bar(me, 'mine') as Node, h('div', { class: 'statline' }, h('span', { tip: 'Taken off every hit, before resistance.' }, 'Armor ', h('b', null, armorOf(me))), this.pips(me) as Node, h('span', { tip: 'Percent less damage, after armor.' }, 'Resist ', h('b', null, pc(resOf(me)))), h('span', { tip: 'Chance to dodge a hit.' }, 'Dodge ', h('b', null, pc(evaOf(me))))), b.exposed > 0 ? h('div', { class: 'exposed' }, `Exposed: ${pc(Math.min(0.32, b.exposed))} more damage taken this round`) : null, this.chips(me)),
      h('div', { class: 'casts' }, h('div', { class: 'manarow' }, h('div', { class: 'manabar', role: 'meter', 'aria-valuenow': b.mana, 'aria-valuemax': max, 'aria-label': 'Mana' }, h('i', { style: `width:${Math.min(100, (b.mana / Math.max(1, max)) * 100)}%` }), h('span', null, `${b.mana} / ${max} mana${Object.keys(b.locked).length ? ` (${Object.values(b.locked).reduce((a, c) => a + c, 0)} locked)` : ''}`)), b.items.map((id, i) => btn([ITEM[id]!.name, h('kbd', null, i + 4)], () => this.do({ a: 'item', i }), 'tiny item', { 'data-k': `i${i}`, disabled: lock, tip: ITEM[id]!.text }))), h('div', { class: 'spellrow' }, spells)),
      h('div', { class: 'turnbtns' }, btn(['Strike', h('kbd', null, 'S')], () => this.do({ a: 'strike' }), 'strike', { 'data-k': 's', disabled: lock || !!whyS, tip: whyS || `Free, once a turn: ${b.strike.hits > 1 ? `${b.strike.hits} hits of ` : ''}${Math.round(b.strike.dmg * (1 + sum(me, 'weapon')))}` }), btn(lock && !this.ended ? ['Skip', h('kbd', null, 'Space')] : ['End turn', h('kbd', null, 'E')], () => this.do({ a: 'end' }), 'main end', { 'data-k': 'e', 'aria-disabled': performance.now() - this.turnAt < TURN_GUARD ? 'true' : false })),
    );
    if (this.keepKey) this.bars.querySelector<HTMLElement>(`[data-k="${this.keepKey}"]`)?.focus({ preventScroll: true });
    // the mouse may still be resting on a spell
    const under = this.bars.querySelector<HTMLElement>('.spellcard:hover');
    if (under) this.point(Number(under.dataset.slot), under);
  }
}
/** How long End turn is deaf after the foes finish, in ms. */
const TURN_GUARD = 350;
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
function missTell(why: string, who: string): string {
  if (why === 'dodged') return who ? `${who} dodges.` : 'You dodge.';
  if (why === 'parried') return 'You parry.';
  if (why === 'bounced it back') return who ? `${who} sends it back.` : 'You send it back.';
  if (why === 'a false you') return 'It hits a false copy of you.';
  return `It misses ${who || 'you'}.`;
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
    charge: `Next Strike deals ${r} more.`, hook: 'The next hit you take sets off a spell.', foresight: 'You see what foes will do.', slowed: 'Attacks land one hit fewer.', pushed: `Next melee attack is ${p} weaker.`, marked: 'The next hit is a critical.', blind: `Misses ${p} of its hits.`, hushed: `Its magic and shouts are ${p} weaker.`, silenced: 'Cannot use magic, shouts or special moves.',
    asleep: `Asleep. ${r} damage is waiting for it to wake.`, stone: 'Petrified. The next hit shatters it.', charmed: 'Its next attack turns on its own side.', linked: 'Shares damage with everyone linked.', sworn: `Burns for ${r} whenever it acts.`, gilded: 'Pays you mana as it loses health.', lifted: 'Falls at the end of the round.', wisp: 'A wisp will leave it and hunt.', stun: 'Loses its next turn.', adapt: 'Adapting.',
  };
  return T[f.k] ?? fxName(f.k);
}
