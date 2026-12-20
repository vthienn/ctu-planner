import { execFileSync, execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const extDir = path.join(rootDir, 'apps/extension');
const distDir = path.join(extDir, 'dist');
const storeDir = path.join(rootDir, 'store');
const zipPath = path.join(storeDir, 'so-diem-sync-prod.zip');

// 0. Ensure workspace packages (@ctu-planner/schema, adapters, etc.) are compiled fresh
execSync('pnpm -r --filter "./packages/*" build', {
  cwd: rootDir,
  stdio: 'inherit',
});

// 1. Run prod build of extension
execFileSync(process.execPath, [path.join(extDir, 'build.mjs'), '--prod'], {
  cwd: extDir,
  stdio: 'inherit',
  env: { ...process.env, EXT_ENV: 'prod' },
});

// 2. Ensure zero .map files exist in dist
for (const entry of fs.readdirSync(distDir, { recursive: true })) {
  if (String(entry).endsWith('.map')) {
    fs.rmSync(path.join(distDir, String(entry)), { force: true });
  }
}

// 3. Zip apps/extension/dist/* into store/so-diem-sync-prod.zip
fs.mkdirSync(storeDir, { recursive: true });
if (fs.existsSync(zipPath)) {
  fs.rmSync(zipPath, { force: true });
}

if (process.platform === 'win32') {
  const psCmd = `Compress-Archive -Path '${distDir.replace(/'/g, "''")}\\*' -DestinationPath '${zipPath.replace(/'/g, "''")}' -Force`;
  execFileSync('powershell.exe', ['-NoProfile', '-Command', psCmd], { stdio: 'inherit' });
} else {
  execFileSync('zip', ['-r', zipPath, '.'], { cwd: distDir, stdio: 'inherit' });
}

const stat = fs.statSync(zipPath);
console.log(`Packaged store/so-diem-sync-prod.zip (${(stat.size / 1024).toFixed(1)} KB)`);
