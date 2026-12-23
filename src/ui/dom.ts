// Small DOM helpers: an element builder, buttons, canvases, one shared tooltip, dialogs and toasts.
import type { G } from '../render/shapes';

export type Child = Node | string | number | null | undefined | false | Child[];
type Attrs = Record<string, unknown>;

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs?: Attrs | null, ...kids: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs ?? {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'on') for (const [e, fn] of Object.entries(v as Record<string, (e: Event) => void>)) el.addEventListener(e, fn);
    else if (k === 'class') el.className = String(v);
    else if (k === 'tip') el.dataset.tip = String(v);
    else if (k in el && typeof v !== 'string') (el as unknown as Attrs)[k] = v;
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  put(el, ...kids);
  return el;
}
export function put(el: Node, ...kids: Child[]): void {
  for (const k of kids) {
    if (k === null || k === undefined || k === false) continue;
    if (Array.isArray(k)) put(el, ...k);
    else el.appendChild(typeof k === 'string' || typeof k === 'number' ? document.createTextNode(String(k)) : k);
  }
}
export function btn(label: Child, fn: () => void, cls = '', attrs: Attrs = {}): HTMLButtonElement {
  return h('button', { type: 'button', class: `btn ${cls}`, ...attrs, on: { click: fn } }, label);
}

/** A crisp little canvas. The painter works in a w by h space with the origin in the middle or top left. */
export function pic(w: number, hh: number, paint: (g: G) => void, cls = '', centered = true): HTMLCanvasElement {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const c = h('canvas', { class: cls, 'aria-hidden': 'true' });
  c.width = Math.round(w * dpr);
  c.height = Math.round(hh * dpr);
  c.style.width = `${w}px`;
  c.style.height = `${hh}px`;
  const g = c.getContext('2d')!;
  g.scale(dpr, dpr);
  if (centered) g.translate(w / 2, hh / 2);
  paint(g);
  return c;
}

const shelf = new Map<string, HTMLCanvasElement[]>();
const lent = new Set<HTMLCanvasElement>();
/**
 * A picture that was drawn before and has since left the page, or a new one. A screen redraws on every click, and making
 * canvases is most of that cost. The key must name everything the picture depends on.
 */
export function again(key: string, make: () => HTMLCanvasElement): HTMLCanvasElement {
  const id = `${key}@${window.devicePixelRatio}`;
  const list = shelf.get(id) ?? [];
  if (!list.length) shelf.set(id, list);
  let c = list.find((x) => !x.isConnected && !lent.has(x));
  if (!c) {
    c = make();
    if (list.length < 16) list.push(c);
  }
  // a screen is built and put on the page in one go, so whatever is still loose afterwards is free again
  if (!lent.size) queueMicrotask(tidy);
  lent.add(c);
  return c;
}

function tidy(): void {
  lent.clear();
  // a picture still tied to a closed screen would keep that whole screen in memory
  for (const list of shelf.values()) for (const c of list) if (!c.isConnected) c.remove();
}

let tip: HTMLElement | null = null;
/** One tooltip for everything with a data-tip, on hover and on keyboard focus. */
export function installTips(): void {
  tip = h('div', { class: 'tip', role: 'tooltip' });
  document.body.appendChild(tip);
  const show = (e: Event): void => {
    const t = (e.target as Element | null)?.closest?.('[data-tip]') as HTMLElement | null;
    if (!t || !t.dataset.tip) return hideTip();
    const r = t.getBoundingClientRect();
    showTip(t.dataset.tip, r.left + r.width / 2, r.top, r.bottom);
  };
  document.addEventListener('pointerover', show);
  document.addEventListener('focusin', (e) => (e.target as Element | null)?.matches?.(':focus-visible') && show(e));
  document.addEventListener('focusout', hideTip);
  document.addEventListener('pointerdown', hideTip);
}
/** Shows the bubble centered on x, above top if there is room and otherwise below bottom. */
export function showTip(text: string, x: number, top: number, bottom = top): void {
  if (!tip) return;
  tip.textContent = text;
  tip.classList.add('on');
  const m = tip.getBoundingClientRect();
  const above = top - m.height - 8;
  tip.style.transform = `translate(${Math.round(Math.max(8, Math.min(innerWidth - m.width - 8, x - m.width / 2)))}px, ${Math.round(above > 8 ? above : Math.min(innerHeight - m.height - 8, bottom + 8))}px)`;
}
export function hideTip(): void {
  tip?.classList.remove('on');
}

export function toast(text: string, bad = false): void {
  const old = document.querySelectorAll('.toast');
  if (old.length > 2) old[0]!.remove();
  const t = h('div', { class: `toast ${bad ? 'bad' : ''}`, role: 'status' }, text);
  // an open dialog covers the page, so the note goes inside it
  const host = [...document.querySelectorAll('dialog[open]')].pop() ?? document.body;
  let wrap = host.querySelector(':scope > .toasts');
  if (!wrap) host.appendChild((wrap = h('div', { class: 'toasts' })));
  wrap.appendChild(t);
  setTimeout(() => t.remove(), 2600);
}

/** A dialog. Escape or the close button shuts it, and focus goes back where it was. One that is not closable needs an answer. */
export function dialog(title: string, body: Child[], actions: Child[] = [], cls = '', closable = true, onClose?: () => void): () => void {
  const back = document.activeElement as HTMLElement | null;
  const d = h('dialog', { class: `dialog ${cls}`, 'aria-label': title }, h('div', { class: 'dialog-head' }, h('h2', { tabindex: '-1' }, title), closable && btn('Close', () => close(), 'quiet')), h('div', { class: 'dialog-body' }, body), actions.length > 0 && h('div', { class: 'dialog-foot' }, actions));
  let done = false;
  const close = (): void => {
    if (!d.isConnected) return;
    done = true;
    d.close();
    d.remove();
    back?.focus?.();
    onClose?.();
  };
  d.addEventListener('cancel', (e) => {
    e.preventDefault();
    if (closable) close();
  });
  // browsers let a second Escape through whatever we say
  d.addEventListener('close', () => {
    if (done) return;
    if (closable) close();
    else d.showModal();
  });
  document.body.appendChild(d);
  d.showModal();
  // a hasty Space or Enter must not press the first button of a result
  if (!closable) d.querySelector('h2')!.focus();
  return close;
}
