import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  updateSnapshots: 'none',
  snapshotPathTemplate: '{testDir}/baselines/{arg}-{projectName}{ext}',
  workers: 1,
  forbidOnly: true,
  failOnFlakyTests: true,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: 'http://127.0.0.1:4173/fishing-game/',
    trace: 'retain-on-failure',
    launchOptions: {
      executablePath: process.env.CHROMIUM_PATH,
      args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
    },
  },
  webServer: [
    {
      command: 'vite preview --host 127.0.0.1 --port 4173 --strictPort',
      url: 'http://127.0.0.1:4173/fishing-game/',
    },
    {
      command:
        'vite build e2e/fixture --base /fishing-game/ && vite preview e2e/fixture --base /fishing-game/ --host 127.0.0.1 --port 4187 --strictPort',
      url: 'http://127.0.0.1:4187/fishing-game/',
      timeout: 120_000,
    },
    {
      command:
        'vite build e2e/scene-fixture --base /fishing-game/ && vite preview e2e/scene-fixture --base /fishing-game/ --host 127.0.0.1 --port 4188 --strictPort',
      url: 'http://127.0.0.1:4188/fishing-game/',
      timeout: 120_000,
    },
  ],
  projects: [
    {
      name: 'portrait',
      use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
    },
    {
      name: 'landscape',
      use: { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true },
    },
    { name: 'desktop', use: { viewport: { width: 1280, height: 720 } } },
  ],
});
