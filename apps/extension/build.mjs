import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.join(__dirname, 'dist');

const isProd = process.argv.includes('--prod') || process.env.EXT_ENV === 'prod';
const prodOrigin = (process.env.PROD_ORIGIN || 'https://ctu-planner.pages.dev').replace(/\/+$/, '');

const allowedOrigins = isProd
  ? [prodOrigin]
  : [
      'http://localhost:5173',
      'http://127.0.0.1:5173',
      'http://localhost:4173',
      'http://127.0.0.1:4173',
    ];

const webAppUrl = isProd ? `${prodOrigin}/app/` : 'http://localhost:5173/';

fs.rmSync(distDir, { recursive: true, force: true });
fs.mkdirSync(distDir, { recursive: true });

await esbuild.build({
  entryPoints: {
    background: path.join(__dirname, 'src/background.ts'),
    popup: path.join(__dirname, 'src/popup.ts'),
  },
  outdir: distDir,
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: ['chrome114'],
  sourcemap: !isProd,
  minify: isProd,
  define: {
    __EXT_ALLOWED_ORIGINS__: JSON.stringify(allowedOrigins),
    __EXT_WEB_APP_URL__: JSON.stringify(webAppUrl),
  },
});

// Build manifest dynamically for dev vs prod
const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, 'manifest.json'), 'utf8'));
manifest.externally_connectable = {
  matches: allowedOrigins.map((origin) => `${origin}/*`),
};

if (isProd) {
  // Store submission MUST NOT include a hardcoded key field
  delete manifest.key;
} else {
  // Optional stable dev key loaded from env or %USERPROFILE%\.so-diem-sync-keys\public.key (never committed)
  let devKey = (process.env.EXT_DEV_PUBLIC_KEY || '').trim();
  if (!devKey) {
    const keyFile = path.join(os.homedir(), '.so-diem-sync-keys', 'public.key');
    if (fs.existsSync(keyFile)) {
      devKey = fs.readFileSync(keyFile, 'utf8').trim();
    }
  }
  if (devKey) {
    manifest.key = devKey;
  } else {
    delete manifest.key;
  }
}

fs.writeFileSync(path.join(distDir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');
fs.copyFileSync(path.join(__dirname, 'popup.html'), path.join(distDir, 'popup.html'));
const tokensCss = fs
  .readFileSync(path.resolve(__dirname, '../../packages/ui-tokens/tokens.css'), 'utf8')
  .replace(/CTU Planner/g, 'Sổ Điểm Sync');
fs.writeFileSync(path.join(distDir, 'tokens.css'), tokensCss, 'utf8');

// Copy manifest icons into dist/icons
const srcIconsDir = path.join(__dirname, 'icons');
const distIconsDir = path.join(distDir, 'icons');
fs.mkdirSync(distIconsDir, { recursive: true });
for (const file of ['icon-16.png', 'icon-32.png', 'icon-48.png', 'icon-128.png', 'icon.svg']) {
  const src = path.join(srcIconsDir, file);
  if (fs.existsSync(src)) {
    fs.copyFileSync(src, path.join(distIconsDir, file));
  }
}

console.log(
  `Built Sổ Điểm Sync (${isProd ? 'PROD' : 'DEV'}) to apps/extension/dist [origins: ${allowedOrigins.join(', ')}]`
);
