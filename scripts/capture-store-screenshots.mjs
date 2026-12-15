import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const pagesDir = path.join(rootDir, 'dist-pages');
const extDir = path.join(rootDir, 'apps/extension');
const shotsDir = path.join(rootDir, 'store/screenshots');

fs.mkdirSync(shotsDir, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
};

function startStaticServer(dir) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0];
      let filePath = path.join(dir, urlPath === '/' ? 'index.html' : urlPath);
      if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
        filePath = path.join(filePath, 'index.html');
      }
      if (!fs.existsSync(filePath)) {
        // SPA fallback for /app/*
        if (urlPath.startsWith('/app')) {
          filePath = path.join(dir, 'app/index.html');
        } else {
          res.writeHead(404);
          res.end('Not found');
          return;
        }
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, port: addr.port });
    });
  });
}

const browserExe =
  [
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  ].find((p) => fs.existsSync(p)) ?? undefined;

const { server, port } = await startStaticServer(pagesDir);
const browser = await chromium.launch({
  executablePath: browserExe,
  headless: true,
});

try {
  // 1. Capture 01-popup-extension.png (1280x800 flat Graphite showcase framing real popup.html)
  {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
    const tokensCss = fs.readFileSync(path.join(rootDir, 'packages/ui-tokens/tokens.css'), 'utf8');
    const popupHtml = fs.readFileSync(path.join(extDir, 'popup.html'), 'utf8');
    const iconSvg = fs.readFileSync(path.join(extDir, 'icons/icon.svg'), 'utf8');

    // Extract popup body & style
    const styleMatch = popupHtml.match(/<style>([\s\S]*?)<\/style>/);
    const bodyMatch = popupHtml.match(/<body>([\s\S]*?)<script/);
    const popupStyle = (styleMatch?.[1] || '').replace(/body\s*\{/, '.popup-shell {');
    const popupBody = (bodyMatch?.[1] || '')
      .replace('Đang kiểm tra', 'Đã đăng nhập')
      .replace('class="value" id="ctu-status"', 'class="value ok" id="ctu-status"')
      .replace('Chưa đồng bộ', '15/12/2026 22:30')
      .replace('Đang kiểm tra', 'Đã bật')
      .replace('class="value" id="tt-perm-status"', 'class="value ok" id="tt-perm-status"')
      .replace('id="btn-export" type="button" hidden', 'id="btn-export" type="button"');

    await page.setContent(`<!doctype html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <style>
    ${tokensCss}
    body {
      margin: 0;
      width: 1280px;
      height: 800px;
      background: #ecece7;
      color: #1a1a18;
      font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 64px;
      box-sizing: border-box;
    }
    .stage {
      width: 100%;
      max-width: 1080px;
      display: grid;
      grid-template-columns: 1fr 390px;
      gap: 64px;
      align-items: center;
    }
    .brand-row {
      display: flex;
      align-items: center;
      gap: 16px;
      margin-bottom: 24px;
    }
    .brand-icon {
      width: 52px;
      height: 52px;
      flex-shrink: 0;
    }
    .brand-icon svg {
      width: 52px;
      height: 52px;
      display: block;
    }
    h1 {
      font-size: 40px;
      font-weight: 600;
      line-height: 1.15;
      margin: 0 0 16px;
      color: #1a1a18;
    }
    .lead {
      font-size: 18px;
      line-height: 1.6;
      color: #4e4e4a;
      margin: 0 0 28px;
    }
    .bullets {
      list-style: none;
      padding: 0;
      margin: 0 0 28px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .bullets li {
      display: flex;
      align-items: center;
      gap: 10px;
      font-size: 15px;
      color: #1a1a18;
    }
    .dot {
      width: 8px;
      height: 8px;
      border-radius: 2px;
      background: #1d5fc2;
      flex-shrink: 0;
    }
    .disclaimer {
      font-size: 13px;
      color: #6e6e68;
      border-top: 1px solid rgba(24,24,22,0.12);
      padding-top: 16px;
    }
    .popup-frame {
      background: #f5f5f1;
      border: 1px solid rgba(24,24,22,0.16);
      border-radius: 16px;
      overflow: hidden;
      box-shadow: 0 8px 24px rgba(0,0,0,0.06);
      width: 360px;
    }
    ${popupStyle}
    .popup-shell {
      width: 360px;
      min-height: 410px;
    }
  </style>
</head>
<body>
  <div class="stage">
    <div>
      <div class="brand-row">
        <div class="brand-icon">${iconSvg}</div>
        <div>
          <div style="font-size:22px;font-weight:600;color:#1a1a18">Sổ Điểm Sync</div>
          <div style="font-size:13px;color:#6e6e68">Tiện ích đồng bộ chỉ đọc · Manifest V3</div>
        </div>
      </div>
      <h1>Đồng bộ bảng điểm và kế hoạch học tập trong một lần bấm</h1>
      <p class="lead">Đọc bảng điểm cá nhân (mẫu D5050A0) và KHHT từ phiên đăng nhập sẵn có, lưu hoàn toàn cục bộ trên máy bạn để phân tích trên ứng dụng web đi kèm.</p>
      <ul class="bullets">
        <li><span class="dot"></span>Chỉ đọc dữ liệu học vụ, không bao giờ hỏi hay lưu mật khẩu</li>
        <li><span class="dot"></span>Không máy chủ lưu điểm, không theo dõi, không quảng cáo</li>
        <li><span class="dot"></span>Xuất file JSON dự phòng trực tiếp từ popup bất kỳ lúc nào</li>
      </ul>
      <div class="disclaimer">Không phải sản phẩm chính thức của Trường Đại học Cần Thơ.</div>
    </div>
    <div class="popup-frame">
      <div class="popup-shell">${popupBody}</div>
    </div>
  </div>
</body>
</html>`);
    await page.screenshot({ path: path.join(shotsDir, '01-popup-extension.png') });
    await page.close();
    console.log('Captured store/screenshots/01-popup-extension.png');
  }

  // 2. Capture promo-small-440x280.png (440x280 flat Graphite + #1D5FC2, zero gradient/glow/violet/emoji/!)
  {
    const page = await browser.newPage({ viewport: { width: 440, height: 280 }, deviceScaleFactor: 1 });
    const iconSvg = fs.readFileSync(path.join(extDir, 'icons/icon.svg'), 'utf8');
    await page.setContent(`<!doctype html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <style>
    body {
      margin: 0;
      width: 440px;
      height: 280px;
      background: #141415;
      color: #ededed;
      font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      padding: 28px 30px;
      box-sizing: border-box;
      border: 1px solid rgba(237,237,237,0.08);
    }
    .top {
      display: flex;
      align-items: center;
      gap: 14px;
    }
    .icon svg {
      width: 48px;
      height: 48px;
      display: block;
    }
    .title {
      font-size: 24px;
      font-weight: 600;
      line-height: 1.15;
      color: #ededed;
    }
    .sub {
      font-size: 12px;
      color: #a1a1a6;
      margin-top: 2px;
    }
    .desc {
      font-size: 14px;
      line-height: 1.5;
      color: #d4d4d8;
      margin: 0;
    }
    .strip {
      display: flex;
      gap: 4px;
      margin-top: 12px;
    }
    .cell {
      width: 16px;
      height: 10px;
      border-radius: 3px;
      background: #232325;
      border: 1px solid rgba(237,237,237,0.08);
    }
    .cell.on {
      background: #7ab0ff;
      border-color: #7ab0ff;
    }
    .foot {
      font-size: 11px;
      color: #85858b;
      border-top: 1px solid rgba(237,237,237,0.08);
      padding-top: 10px;
      display: flex;
      justify-content: space-between;
    }
  </style>
</head>
<body>
  <div class="top">
    <div class="icon">${iconSvg}</div>
    <div>
      <div class="title">Sổ Điểm Sync</div>
      <div class="sub">Chỉ đọc · Lưu cục bộ · Không lưu mật khẩu</div>
    </div>
  </div>
  <div>
    <p class="desc">Đồng bộ bảng điểm và kế hoạch học tập sang ứng dụng web đi kèm để tính GPA và xếp thời khóa biểu.</p>
    <div class="strip" aria-hidden="true">
      <span class="cell on"></span><span class="cell on"></span><span class="cell on"></span>
      <span class="cell"></span><span class="cell"></span>
      <span class="cell on"></span><span class="cell on"></span><span class="cell on"></span>
      <span class="cell"></span><span class="cell"></span><span class="cell"></span><span class="cell"></span><span class="cell"></span>
    </div>
  </div>
  <div class="foot">
    <span>So Diem Sync</span>
    <span>Không chính thức</span>
  </div>
</body>
</html>`);
    await page.screenshot({ path: path.join(shotsDir, 'promo-small-440x280.png') });
    await page.close();
    console.log('Captured store/screenshots/promo-small-440x280.png');
  }

  // 3. Capture 4 companion web app screenshots (1280x800) with anonymized sample data & zero "CTU Planner" text
  {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
    await page.goto(`http://127.0.0.1:${port}/app/`, { waitUntil: 'networkidle' });

    // Click "Dùng dữ liệu mẫu ẩn danh (KTPM K51)" on onboarding screen
    const demoBtn = page.getByRole('button', { name: /Dùng dữ liệu mẫu ẩn danh/i });
    if (await demoBtn.isVisible({ timeout: 4000 }).catch(() => false)) {
      await demoBtn.click();
    }

    // Wait for dashboard to render
    await page.waitForSelector('aside', { timeout: 8000 });
    await page.waitForTimeout(800);

    // Collapse sidebar so the "CTU Planner" brand wordmark is hidden cleanly (leaving clean icon rail + wide main view)
    const collapseBtn = page.locator('button[aria-label="Thu gọn thanh điều hướng"]');
    if (await collapseBtn.isVisible().catch(() => false)) {
      await collapseBtn.click();
      await page.waitForTimeout(450);
    }

    // Verify no "CTU Planner" text appears anywhere on screen
    const verifyClean = async (label) => {
      const text = await page.locator('body').innerText();
      if (text.includes('CTU Planner')) {
        throw new Error(`Screenshot ${label} still contains visible text "CTU Planner"`);
      }
    };

    // 02-overview.png
    await page.waitForTimeout(500);
    await verifyClean('02-overview');
    await page.screenshot({ path: path.join(shotsDir, '02-overview.png') });
    console.log('Captured store/screenshots/02-overview.png');

    // 03-grades-target.png (Modern SaaS Grades + GPA Simulation Donut)
    await page.locator('button[aria-label="Điểm & GPA"]').click();
    await page.waitForTimeout(1800);
    await verifyClean('03-grades-target');
    await page.screenshot({ path: path.join(shotsDir, '03-grades-target.png') });
    console.log('Captured store/screenshots/03-grades-target.png');

    // 04-roadmap.png (Modern SaaS Kanban Drag & Drop Plan Editor)
    await page.locator('button[aria-label="Kế hoạch học tập"]').click();
    await page.waitForTimeout(500);
    const editPlanBtn = page.getByRole('button', { name: /Điều chỉnh kế hoạch học tập/i });
    if (await editPlanBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await editPlanBtn.click();
      await page.waitForTimeout(700);
    }
    await verifyClean('04-roadmap');
    await page.screenshot({ path: path.join(shotsDir, '04-roadmap.png') });
    console.log('Captured store/screenshots/04-roadmap.png');

    // 05-timetable.png
    await page.locator('button[aria-label="Thời khóa biểu"]').click();
    await page.waitForTimeout(700);
    await verifyClean('05-timetable');
    await page.screenshot({ path: path.join(shotsDir, '05-timetable.png') });
    console.log('Captured store/screenshots/05-timetable.png');

    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}
