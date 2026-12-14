import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.join(__dirname, 'dist');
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
  sourcemap: true,
});

fs.copyFileSync(path.join(__dirname, 'manifest.json'), path.join(distDir, 'manifest.json'));
fs.copyFileSync(path.join(__dirname, 'popup.html'), path.join(distDir, 'popup.html'));
fs.copyFileSync(
  path.resolve(__dirname, '../../packages/ui-tokens/tokens.css'),
  path.join(distDir, 'tokens.css')
);

console.log('Built Chromium MV3 extension to apps/extension/dist');
