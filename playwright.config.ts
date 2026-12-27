import { defineConfig } from '@playwright/test';

export const APP = 'http://localhost:4173';
const STATE = '.cloudflare/e2e';

// The build, because `pnpm dev` does not send the security policy of public/_headers.
const serve = [
  `node -e "fs.rmSync('${STATE}', { recursive: true, force: true })"`,
  'pnpm build --mode development',
  'pnpm exec vite preview --mode development --port 4173 --strictPort',
].join(' && ');

export default defineConfig({
  testDir: 'test/e2e',
  globalSetup: './test/e2e/seed.ts',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  use: { baseURL: APP, contextOptions: { reducedMotion: 'reduce' }, trace: 'retain-on-failure' },
  webServer: [
    { command: 'node test/fake-expa/server.ts', port: 4300, reuseExistingServer: true },
    { command: serve, url: `${APP}/api/health`, env: { STATE }, timeout: 120_000 },
  ],
});
