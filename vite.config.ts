import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

// Served at josephjackman.com/games/spellinfinity/ (published by the games repo from this repo's `ready` branch).
const BASE = '/games/spellinfinity/';

/** "0.1.12 (68c4b39)": package.json major.minor, commit count, commit. GAME_VERSION overrides it. */
function gameVersion(): string {
  if (process.env.GAME_VERSION) return process.env.GAME_VERSION;
  const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };
  const [major = '0', minor = '1'] = pkg.version.split('.');
  try {
    const git = (...args: string[]): string => execFileSync('git', args, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
    return `${major}.${minor}.${git('rev-list', '--count', 'HEAD')} (${git('rev-parse', '--short', 'HEAD')})`;
  } catch {
    return pkg.version;
  }
}

export default defineConfig({
  base: BASE,
  define: { __GAME_VERSION__: JSON.stringify(gameVersion()) },
  build: { target: 'es2022', outDir: 'dist', sourcemap: true },
  server: { port: 5200, strictPort: true },
  preview: { port: 4200, strictPort: true },
});
