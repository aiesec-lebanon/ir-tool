import { bindings, defineConfig, exports, triggers } from 'cf/config';
import * as entrypoint from './src/worker/index.ts' with { type: 'cf-worker' };
import { FAKE } from './test/fake-expa/expa.ts';

// `pnpm demo` and the tests live in an invented AIESEC. Everything else signs in at the real one.
const EXPA = {
  real: { auth: 'https://auth.aiesec.org', api: 'https://gis-api.aiesec.org/graphql' },
  fake: { auth: 'http://localhost:4300', api: 'http://localhost:4300/graphql' },
};

export default defineConfig(({ mode }) => {
  const invented = mode === 'demo' || mode === 'test';
  const expa = invented ? EXPA.fake : EXPA.real;
  const secret = (made: string) => (invented ? bindings.text(made) : bindings.secret());
  return {
    worker: {
      name: mode === 'production' ? 'aiesec-ir' : `aiesec-ir-${mode}`,
      compatibilityDate: '2026-12-17',
      entrypoint,
      assets: { notFoundHandling: 'single-page-application', runWorkerFirst: ['/api/*', '/auth/*'] },
      observability: { enabled: true },
      triggers: [triggers.scheduled({ schedule: '17 0 * * *' })],
      env: {
        DIRECTORY: bindings.kv(),
        VERSION: bindings.versionMetadata(),
        // MCs that may use the tool, separated by commas. Empty opens all.
        OPEN_TO: bindings.text(invented ? '' : 'Lebanon'),
        // Never change this once an office in Europe has signed in. The local runtime has no EU.
        EU_STORAGE: bindings.text(mode === 'staging' || mode === 'production' ? 'on' : 'off'),
        EXPA_AUTH_URL: bindings.text(expa.auth),
        EXPA_API_URL: bindings.text(expa.api),
        EXPA_CLIENT_ID: secret(FAKE.clientId),
        EXPA_CLIENT_SECRET: secret(FAKE.clientSecret),
        EXPA_SERVICE_TOKEN: secret(FAKE.serviceToken),
        SESSION_SECRET: secret('only-for-the-invented-aiesec-on-localhost'),
      },
      exports: { OfficeStore: exports.durableObject({ storage: 'sqlite' }) },
    },
  };
});
