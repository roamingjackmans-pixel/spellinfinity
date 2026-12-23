# CLAUDE.md - Spell Infinity

A solo, desktop, turn-based spell lab (README.md): build three spells from cards and 41 elements, beat five bosses, and
use the same magic in a small town. It exists to test the magic system for a later 3D game. Browser game: Vite +
TypeScript, canvas 2D for the fight, DOM for everything else, no framework, no account, no server. Game id `si`. Hosted at
`https://josephjackman.com/games/spellinfinity/` (the games repo publishes this repo's `ready` branch).

## Source of truth (read in this order)
1. `docs/DESIGN.md` - rules and numbers as built
2. `docs/DECISIONS.md` - why (D1 onward)
3. `docs/balance/report.md` - bot results, rewritten by `npm run balance`
4. `Base Info/` and `spell-infinity-build-brief.md` are the owner's private notes: git-ignored, never commit or publish.

## Rules that are easy to break
- No `Math.random()` in `src/core`, `src/data` or `src/sim`: use `src/core/rng.ts`. `src/render` may use it for sparks.
- A battle (`src/core/types.ts`) and the save (`src/core/save.ts`) stay plain JSON. Change the save shape: bump
  `SAVE_VERSION` and upgrade old saves in `readSave`. Never wipe a save that failed to load.
- Content is data (`src/data/*`). Element behavior is an op in `src/core/ops.ts` with numbers from `elements.ts`; systems
  never check for an element, boss or gear id.
- Shared numbers live in `src/data/balance.ts`. After changing any number run `npm run balance` and check the targets at
  the end of `docs/DESIGN.md`.
- The engine changes the battle at once and writes events; `src/render/stage.ts` plays them. The screen may lag behind the
  rules, so panels read `seen` health while events play.
- An effect's group is `slot.section.card` (`groupOf`). Give every new effect its own, or it replaces another one.
- One effect per card (D28): `where` in `cards.ts` is fight, town or both, and "both" means the same thing in both. A
  spell for town does one job (`jobsOf`). `tests/unit/one-effect.test.ts` guards it. Call `problems(sp, where)`.
- Texts are promises: a changed card or element text needs a case in `tests/unit/claims.test.ts`.
- Armor, constitution, then resistance: the owner's 200-damage example is a unit test. Do not reorder.
- Canvas: no `filter` or `shadowBlur`, no per-frame gradients, backdrops are painted once.
- Buttons are at least 44 px high. Calm picture and reduced motion remove shaking.

## Commands
```powershell
npm run dev                  # Vite on :5200, open /games/spellinfinity/ (launch config "spellinfinity-dev")
npm run typecheck; npm test  # types and unit tests
npm run test:e2e             # Playwright at 1366x768 and 1024x640, port 5201
npm run balance              # bots against every boss and element -> docs/balance/report.md (about 10 s)
npm run build; npm run preview  # dist/, preview on :4200
```
Dev tools: `?boss=kilnheart` starts a fight right away, `?speed=4` plays it fast. `window.__si` is a handle on the app:
`__si.app.save`, `__si.app.view.b` (the running battle), `__si.app.start('vesper')`, `__si.PRESETS`.

## Shipping
Push `main` -> `.github/workflows/ready.yml` checks, builds and force-pushes `site/` to the `ready` branch -> the games
repo (`C:\dev\GamesSite`) picks it up within 10 minutes, or right away with
`gh workflow run deploy.yml -R roamingjackmans-pixel/games`. The games-page clip recipe is
`C:\dev\GamesSite\deploy\previews\recipes\spellinfinity.mjs`.
