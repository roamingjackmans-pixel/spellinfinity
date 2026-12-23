import './ui/style.css';
import { App } from './ui/app';
import { installTips } from './ui/dom';
import { freshSave } from './core/save';
import * as battle from './core/battle';
import * as spell from './core/spell';
import { PRESETS } from './data/presets';

if (matchMedia('(prefers-reduced-motion: reduce)').matches && !localStorageHas()) document.body.classList.add('calm');
function localStorageHas(): boolean {
  try {
    return !!localStorage.getItem('spellinfinity.save');
  } catch {
    return false;
  }
}

installTips();
const first = !localStorageHas();
const app = new App(document.getElementById('app')!);
if (first && matchMedia('(prefers-reduced-motion: reduce)').matches) (app.save.settings.calm = true), app.applySettings();
document.getElementById('boot')?.remove();

// the handle the tests, the clip and a curious console use
const q = new URLSearchParams(location.search);
(window as unknown as { __si: unknown }).__si = { app, battle, spell, PRESETS, freshSave };
if (q.has('speed')) (app.save.settings.speed = Number(q.get('speed')) as 1), app.applySettings();
if (q.get('boss')) app.fight(app.setup(q.get('boss')!));
