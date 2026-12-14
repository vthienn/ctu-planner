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
  '/privacy /privacy.html 200',
  '/privacy/ /privacy.html 200',
  '# SPA fallback for /app',
  '/app /app/index.html 200',
  '/app/* /app/index.html 200',
  '',
].join('\n');

fs.writeFileSync(path.join(outDir, '_redirects'), redirects, 'utf8');
console.log('Built unified Cloudflare Pages output to dist-pages/ (/, /privacy, /app)');
