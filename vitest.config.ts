import { cloudflareTest } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';
import { FAKE } from './test/fake-expa/expa.ts';

const secrets = {
  SESSION_SECRET: 'test-secret-at-least-32-characters-long',
  EXPA_CLIENT_ID: FAKE.clientId,
  EXPA_CLIENT_SECRET: FAKE.clientSecret,
  EXPA_SERVICE_TOKEN: FAKE.serviceToken,
};

export default defineConfig({
  test: {
    projects: [
      { test: { name: 'unit', include: ['test/unit/**/*.test.ts'] } },
      {
        plugins: [cloudflareTest({ config: true, miniflare: { bindings: { ...secrets, OPEN_TO: 'Lebanon' } } })],
        test: {
          name: 'worker',
          include: ['test/worker/**/*.test.ts'],
          setupFiles: ['test/worker/setup.ts'],
          testTimeout: 20_000,
        },
      },
    ],
  },
});
