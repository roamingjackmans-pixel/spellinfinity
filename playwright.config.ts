import { defineConfig, devices } from '@playwright/test';

const PORT = 5201;

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  fullyParallel: true,
  workers: 4,
  retries: 0,
  reporter: [['list']],
  use: { baseURL: `http://localhost:${PORT}/games/spellinfinity/`, trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 768 } } },
    { name: 'small', use: { ...devices['Desktop Chrome'], viewport: { width: 1024, height: 640 } } },
  ],
  webServer: {
    command: `npx vite --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/games/spellinfinity/`,
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
