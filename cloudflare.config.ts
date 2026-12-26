import { bindings, defineConfig, exports, triggers } from 'cf/config';
import * as entrypoint from './src/worker/index.ts' with { type: 'cf-worker' };

// Only a deploy reaches the real EXPA.
const EXPA = {
  real: { auth: 'https://auth.aiesec.org', api: 'https://gis-api.aiesec.org/graphql' },
  fake: { auth: 'http://localhost:4300', api: 'http://localhost:4300/graphql' },
};

export default defineConfig(({ mode }) => {
  const staging = mode === 'staging';
  const deployed = staging || mode === 'production';
  const expa = deployed ? EXPA.real : EXPA.fake;
  return {
    worker: {
      name: staging ? 'aiesec-ir-staging' : 'aiesec-ir',
      compatibilityDate: '2026-12-17',
      entrypoint,
      assets: { notFoundHandling: 'single-page-application', runWorkerFirst: ['/api/*', '/auth/*'] },
      observability: { enabled: true },
      triggers: [triggers.scheduled({ schedule: '17 0 * * *' })],
      env: {
        DIRECTORY: bindings.kv(),
        VERSION: bindings.versionMetadata(),
        // MCs that may use the tool, separated by commas. Empty opens all.
        OPEN_TO: bindings.text(deployed ? 'Lebanon' : ''),
        // Never change this once an office in Europe has signed in.
        EU_STORAGE: bindings.text(deployed ? 'on' : 'off'),
        EXPA_AUTH_URL: bindings.text(expa.auth),
        EXPA_API_URL: bindings.text(expa.api),
        EXPA_CLIENT_ID: bindings.secret(),
        EXPA_CLIENT_SECRET: bindings.secret(),
        EXPA_SERVICE_TOKEN: bindings.secret(),
        SESSION_SECRET: bindings.secret(),
      },
      exports: { OfficeStore: exports.durableObject({ storage: 'sqlite' }) },
    },
  };
});
