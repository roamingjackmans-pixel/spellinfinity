import { defineConfig } from 'vitest/config';

// Bot battles (tests/sim): `npm run balance` -> docs/balance/*.md. One file per boss, so they run in parallel.
export default defineConfig({
  define: { __GAME_VERSION__: JSON.stringify('sim') },
  test: { include: ['tests/sim/**/*.sim.ts'], environment: 'node', testTimeout: 600_000 },
});
