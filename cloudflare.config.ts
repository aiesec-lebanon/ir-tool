import { bindings, defineConfig, exports, triggers } from 'cf/config';
import * as entrypoint from './src/worker/index.ts' with { type: 'cf-worker' };
import { FAKE } from './test/fake-expa/expa.ts';

// `pnpm demo` and the tests live in an invented AIESEC. Everything else signs in at the real one.
const AIESEC = {
  real: { auth: 'https://auth.aiesec.org/oauth', gis: 'https://gis-api.aiesec.org/graphql' },
  fake: { auth: 'http://localhost:4300/oauth', gis: 'http://localhost:4300/graphql' },
};

export default defineConfig(({ mode }) => {
  const invented = mode === 'demo' || mode === 'test';
  const aiesec = invented ? AIESEC.fake : AIESEC.real;
  const secret = (made: string) => (invented ? bindings.text(made) : bindings.secret());
  return {
    worker: {
      name: mode === 'production' ? 'aiesec-ir' : `aiesec-ir-${mode}`,
      compatibilityDate: '2026-12-17',
      entrypoint,
      assets: { notFoundHandling: 'single-page-application', runWorkerFirst: ['/api/*'] },
      // Cloudflare makes the DNS record and the certificate. The workers.dev address stays on next to it.
      domains: mode === 'production' ? ['ir.aieseclb.org'] : [],
      workersDev: true,
      observability: { enabled: true },
      // Checks the health of the tool. The one at 00:15 brings the office list instead.
      triggers: [triggers.scheduled({ schedule: '*/15 * * * *' })],
      env: {
        DIRECTORY: bindings.kv(),
        VERSION: bindings.versionMetadata(),
        // MCs that may use the tool, separated by commas. Empty opens all.
        OPEN_TO: bindings.text(invented ? '' : 'Lebanon'),
        // The MC that runs the tool. Its MCP, MCVP oGX and IM team get the bug reports.
        RUN_BY: bindings.text('Lebanon'),
        // Never change this once an office in Europe has signed in. The local runtime has no EU.
        EU_STORAGE: bindings.text(mode === 'staging' || mode === 'production' ? 'on' : 'off'),
        AIESEC_AUTH_URL: bindings.text(aiesec.auth),
        GIS_GRAPHQL_URL: bindings.text(aiesec.gis),
        AIESEC_CLIENT_ID: secret(FAKE.clientId),
        AIESEC_CLIENT_SECRET: secret(FAKE.clientSecret),
        GIS_SERVICE_TOKEN: secret(FAKE.serviceToken),
        SESSION_SECRET: secret('only-for-the-invented-aiesec-on-localhost'),
      },
      exports: { OfficeStore: exports.durableObject({ storage: 'sqlite' }) },
    },
  };
});
