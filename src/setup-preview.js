// Keep the existing free Render service and URL. Missing credentials must not prevent the preview binding its port.
import {spawnSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {createRequire} from 'node:module';
if (!process.env.DATABASE_URL || !(process.env.BETA_ACCESS_PASSWORD || process.env.BETA_AUTH_HASH)) {
  await import('./unconfigured-preview.js');
} else {
  const require=createRequire(import.meta.url);
  try {require.resolve('pg');} catch {
    const args=[existsSync('package-lock.json')?'ci':'install','--ignore-scripts','--omit=dev','--no-audit','--no-fund'];
    const install=spawnSync('npm',args,{stdio:'inherit',timeout:90000});
    if(install.status!==0)throw Error('PostgreSQL dependency installation failed');
  }
  const check=spawnSync('npm',['test'],{stdio:'inherit',timeout:90000});
  if(check.status!==0)throw Error('Application compatibility tests failed');
  await import('./render-server.js');
}
