import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const iconsDir = path.join(rootDir, 'apps/extension/icons');
const svgPath = path.join(iconsDir, 'icon.svg');
const svgContent = fs.readFileSync(svgPath, 'utf8');

const browserExe =
  [
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  ].find((p) => fs.existsSync(p)) ?? undefined;

const sizes = [16, 32, 48, 128, 300];
const browser = await chromium.launch({
  executablePath: browserExe,
  headless: true,
});

try {
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  for (const size of sizes) {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(
      `<!doctype html><html><body style="margin:0;padding:0;background:transparent;overflow:hidden;width:${size}px;height:${size}px;">${svgContent.replace(
        'width="128" height="128"',
        `width="${size}" height="${size}"`
      )}</body></html>`
    );
    const outPath = path.join(iconsDir, `icon-${size}.png`);
    await page.screenshot({ path: outPath, omitBackground: true });
    console.log(`Generated ${path.relative(rootDir, outPath)}`);
  }

  // Copy favicon SVG & 32px PNG to apps/web/public and apps/landing
  const webPublic = path.join(rootDir, 'apps/web/public');
  fs.mkdirSync(webPublic, { recursive: true });
  fs.copyFileSync(svgPath, path.join(webPublic, 'favicon.svg'));
  fs.copyFileSync(path.join(iconsDir, 'icon-32.png'), path.join(webPublic, 'favicon-32.png'));

  const landingDir = path.join(rootDir, 'apps/landing');
  fs.copyFileSync(svgPath, path.join(landingDir, 'favicon.svg'));
  fs.copyFileSync(path.join(iconsDir, 'icon-32.png'), path.join(landingDir, 'favicon-32.png'));
  console.log('Copied favicons to apps/web/public and apps/landing');
} finally {
  await browser.close();
}
