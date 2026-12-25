import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const outDir = path.join(rootDir, 'dist-pages');
const landingDir = path.join(rootDir, 'apps/landing');
const webDistDir = path.join(rootDir, 'apps/web/dist');

function run(cmd, env = {}) {
  execSync(cmd, {
    cwd: rootDir,
    stdio: 'inherit',
    env: { ...process.env, ...env },
  });
}

// 0. Sync unified 3-layer tokens & Lenis vendor bundle into apps/landing/vendor/
const landingVendorDir = path.join(landingDir, 'vendor');
fs.mkdirSync(landingVendorDir, { recursive: true });
fs.copyFileSync(
  path.join(rootDir, 'packages/ui-tokens/tokens.css'),
  path.join(landingVendorDir, 'tokens.css')
);
const lenisDist = path.join(rootDir, 'apps/web/node_modules/lenis/dist');
if (fs.existsSync(lenisDist)) {
  fs.copyFileSync(path.join(lenisDist, 'lenis.css'), path.join(landingVendorDir, 'lenis.css'));
  fs.copyFileSync(path.join(lenisDist, 'lenis.min.js'), path.join(landingVendorDir, 'lenis.min.js'));
}

// 1. Build workspace packages & web app with base=/app/
run('pnpm -r --filter "./packages/*" build');
run('pnpm --filter @ctu-planner/web build', { VITE_BASE: '/app/' });

// 2. Assemble unified static directory for Cloudflare Pages
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

// Copy landing site to root (/)
fs.cpSync(landingDir, outDir, { recursive: true });

// Copy web app build to /app/
fs.cpSync(webDistDir, path.join(outDir, 'app'), { recursive: true });

// Write Cloudflare Pages _redirects
const redirects = [
  '# Serve clean /privacy URL',
  '# SPA fallback for /app',
  '/app/* /app/index.html 200',
  '',
].join('\n');

// Write Cloudflare Pages _headers to prevent stale index.html referencing old hashed JS chunks after deploy
const headers = [
  '/',
  '  Cache-Control: no-cache, no-store, must-revalidate',
  '/index.html',
  '  Cache-Control: no-cache, no-store, must-revalidate',
  '/privacy',
  '  Cache-Control: no-cache, no-store, must-revalidate',
  '/privacy.html',
  '  Cache-Control: no-cache, no-store, must-revalidate',
  '/app/',
  '  Cache-Control: no-cache, no-store, must-revalidate',
  '/app/index.html',
  '  Cache-Control: no-cache, no-store, must-revalidate',
  '/app/assets/*',
  '  Cache-Control: public, max-age=31536000, immutable',
  '',
].join('\n');

fs.writeFileSync(path.join(outDir, '_redirects'), redirects, 'utf8');
fs.writeFileSync(path.join(outDir, '_headers'), headers, 'utf8');
console.log('Built unified Cloudflare Pages output to dist-pages/ (/, /privacy, /app)');
