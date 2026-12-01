import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export function construirEntornoEmulador(envBase = process.env) {
  return {
    ...envBase,
    NODE_ENV: envBase.NODE_ENV || 'test',
    FIRESTORE_EMULATOR_HOST: envBase.FIRESTORE_EMULATOR_HOST || 'localhost:8080',
    FB_PROJECT_ID: envBase.FB_PROJECT_ID || 'demo-tp-prog4',
    JWT_SECRET: envBase.JWT_SECRET || 'cambiar_en_produccion',
  };
}

const esEjecucionDirecta =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (esEjecucionDirecta) {
  const res = spawnSync(process.execPath, ['--test', 'tests/**/*.js'], {
    stdio: 'inherit',
    env: construirEntornoEmulador(),
  });
  process.exit(res.status ?? 1);
}
