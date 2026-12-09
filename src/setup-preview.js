// Existing Render service invokes this entry point. Keep the free service and URL.
import {spawnSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {createRequire} from 'node:module';
  // The legacy service's build command only syntax-checks this file.
  // Install pinned runtime dependency once per fresh instance if absent.
  const require=createRequire(import.meta.url);
  try{require.resolve('pg');}catch{
    const args=[existsSync('package-lock.json')?'ci':'install','--ignore-scripts','--omit=dev','--no-audit','--no-fund'];
    const install=spawnSync('npm',args,{stdio:'inherit',timeout:90000});
    if(install.status!==0)throw Error('PostgreSQL dependency installation failed');
  }
  const check=spawnSync('npm',['test'],{stdio:'inherit',timeout:90000});
  if(check.status!==0)throw Error('Application compatibility tests failed');
if(process.env.DATABASE_URL && (process.env.BETA_ACCESS_PASSWORD || process.env.BETA_AUTH_HASH)){
  await import('./render-server.js');
}else{
  await import('./unconfigured-preview.js');
}
