import { execFileSync } from 'node:child_process';
import { APP } from '../../playwright.config.ts';

export default () => {
  execFileSync(process.execPath, ['scripts/seed.ts'], { env: { ...process.env, APP }, stdio: 'inherit' });
};
