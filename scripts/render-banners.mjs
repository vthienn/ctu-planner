import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const pjsFilesDir = path.join(
  rootDir,
  'apps/web/node_modules/@fontsource-variable/plus-jakarta-sans/files'
);
const jbmFilesDir = path.join(
  rootDir,
  'apps/web/node_modules/@fontsource/jetbrains-mono/files'
);

const toUrl = (dir, file) => pathToFileURL(path.join(dir, file)).href;

const fontFaceCss = `
@font-face {
  font-family: 'Plus Jakarta Sans Variable';
  font-style: normal;
  font-weight: 200 800;
  src: url('${toUrl(pjsFilesDir, 'plus-jakarta-sans-vietnamese-wght-normal.woff2')}') format('woff2-variations');
  unicode-range: U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB;
}
@font-face {
  font-family: 'Plus Jakarta Sans Variable';
  font-style: normal;
  font-weight: 200 800;
  src: url('${toUrl(pjsFilesDir, 'plus-jakarta-sans-latin-ext-wght-normal.woff2')}') format('woff2-variations');
  unicode-range: U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF;
}
@font-face {
  font-family: 'Plus Jakarta Sans Variable';
  font-style: normal;
  font-weight: 200 800;
  src: url('${toUrl(pjsFilesDir, 'plus-jakarta-sans-latin-wght-normal.woff2')}') format('woff2-variations');
  unicode-range: U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD;
}
@font-face {
  font-family: 'JetBrains Mono';
  font-style: normal;
  font-weight: 500;
  src: url('${toUrl(jbmFilesDir, 'jetbrains-mono-vietnamese-500-normal.woff2')}') format('woff2');
  unicode-range: U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB;
}
@font-face {
  font-family: 'JetBrains Mono';
  font-style: normal;
  font-weight: 500;
  src: url('${toUrl(jbmFilesDir, 'jetbrains-mono-latin-ext-500-normal.woff2')}') format('woff2');
  unicode-range: U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF;
}
@font-face {
  font-family: 'JetBrains Mono';
  font-style: normal;
  font-weight: 500;
  src: url('${toUrl(jbmFilesDir, 'jetbrains-mono-latin-500-normal.woff2')}') format('woff2');
  unicode-range: U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD;
}
@font-face {
  font-family: 'JetBrains Mono';
  font-style: normal;
  font-weight: 600;
  src: url('${toUrl(jbmFilesDir, 'jetbrains-mono-vietnamese-600-normal.woff2')}') format('woff2');
  unicode-range: U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB;
}
@font-face {
  font-family: 'JetBrains Mono';
  font-style: normal;
  font-weight: 600;
  src: url('${toUrl(jbmFilesDir, 'jetbrains-mono-latin-ext-600-normal.woff2')}') format('woff2');
  unicode-range: U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF;
}
@font-face {
  font-family: 'JetBrains Mono';
  font-style: normal;
  font-weight: 600;
  src: url('${toUrl(jbmFilesDir, 'jetbrains-mono-latin-600-normal.woff2')}') format('woff2');
  unicode-range: U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD;
}
`;

const brandMarkSvg = (size = 44) => `
<svg width="${size}" height="${size}" viewBox="0 0 128 128" fill="none" xmlns="http://www.w3.org/2000/svg">
  <rect width="128" height="128" rx="28" fill="#1D4ED8"/>
  <rect x="26" y="30" width="76" height="12" rx="6" fill="#FFFFFF"/>
  <rect x="26" y="54" width="76" height="12" rx="6" fill="#FFFFFF" fill-opacity="0.9"/>
  <rect x="26" y="78" width="44" height="12" rx="6" fill="#FFFFFF" fill-opacity="0.82"/>
  <rect x="78" y="74" width="24" height="24" rx="7" fill="#FFFFFF"/>
  <path d="M84.5 86.2L88.5 90.2L96 82.2" stroke="#1D4ED8" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

const sharedResetCss = `
${fontFaceCss}
* { box-sizing: border-box; margin: 0; padding: 0; }
body {
  font-family: 'Plus Jakarta Sans Variable', system-ui, sans-serif;
  -webkit-font-smoothing: antialiased;
  overflow: hidden;
}
.mono {
  font-family: 'JetBrains Mono', monospace;
  font-variant-numeric: tabular-nums;
}
.tabular {
  font-variant-numeric: tabular-nums;
}
`;

// 1. OpenGraph Social Preview Card (1200x630) — Crisp Academic Slate + Elevated Mini Dashboard
const ogBannerHtml = `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8" />
<style>
${sharedResetCss}
body {
  width: 1200px;
  height: 630px;
  background: #F8FAFC;
  color: #0F172A;
  position: relative;
}
.grid-bg {
  position: absolute;
  inset: 0;
  background-image:
    linear-gradient(to right, rgba(148, 163, 184, 0.14) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(148, 163, 184, 0.14) 1px, transparent 1px);
  background-size: 40px 40px;
  mask-image: radial-gradient(ellipse 85% 80% at 60% 45%, #000 35%, transparent 100%);
}
.wrap {
  position: relative;
  z-index: 2;
  width: 100%;
  height: 100%;
  padding: 54px 64px 44px;
  display: grid;
  grid-template-columns: 1.06fr 0.94fr;
  gap: 44px;
  align-items: center;
}
.left {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  height: 100%;
}
.brand-row {
  display: flex;
  align-items: center;
  gap: 14px;
}
.brand-title {
  font-size: 22px;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: #0F172A;
}
.pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 13px;
  border-radius: 999px;
  background: #EFF6FF;
  border: 1px solid #BFDBFE;
  color: #1D4ED8;
  font-size: 13px;
  font-weight: 700;
}
.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #10B981;
}
h1 {
  font-size: 50px;
  line-height: 1.1;
  font-weight: 800;
  letter-spacing: -0.03em;
  color: #0F172A;
  margin-top: 16px;
}
h1 span {
  display: block;
  color: #1D4ED8;
}
.lead {
  margin-top: 16px;
  font-size: 18px;
  line-height: 1.52;
  color: #475569;
  font-weight: 500;
  max-width: 540px;
}
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 22px;
}
.chip {
  padding: 8px 14px;
  border-radius: 10px;
  background: #FFFFFF;
  border: 1px solid #E2E8F0;
  font-size: 13.5px;
  font-weight: 650;
  color: #1E293B;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.03);
}
.footer-note {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding-top: 14px;
  border-top: 1px solid #E2E8F0;
  font-size: 12px;
  color: #64748B;
  font-weight: 500;
}
.url-tag {
  color: #1D4ED8;
  font-weight: 700;
  white-space: nowrap;
  flex-shrink: 0;
}
.stage {
  background: #FFFFFF;
  border: 1px solid #CBD5E1;
  border-radius: 22px;
  padding: 22px;
  box-shadow: 0 24px 52px -12px rgba(15, 23, 42, 0.12), 0 4px 12px rgba(15, 23, 42, 0.04);
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.stage-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 12px;
  border-bottom: 1px solid #F1F5F9;
}
.win-dots {
  display: flex;
  gap: 6px;
}
.win-dots i {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: #CBD5E1;
  display: block;
}
.stage-badge {
  font-size: 12px;
  font-weight: 700;
  color: #15803D;
  background: #DCFCE7;
  padding: 4px 10px;
  border-radius: 999px;
}
.kpi-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}
.card {
  background: #F8FAFC;
  border: 1px solid #E2E8F0;
  border-radius: 15px;
  padding: 15px 16px;
}
.card-label {
  font-size: 12px;
  font-weight: 650;
  color: #64748B;
}
.gpa-row {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin-top: 6px;
}
.gpa-val {
  font-size: 36px;
  font-weight: 800;
  color: #1D4ED8;
  letter-spacing: -0.03em;
}
.gpa-max {
  font-size: 14px;
  color: #64748B;
  font-weight: 600;
}
.delta {
  display: inline-block;
  margin-top: 8px;
  padding: 3px 9px;
  border-radius: 999px;
  background: #DCFCE7;
  color: #15803D;
  font-size: 12px;
  font-weight: 700;
}
.bar-track {
  margin-top: 12px;
  height: 9px;
  border-radius: 999px;
  background: #E2E8F0;
  overflow: hidden;
}
.bar-fill {
  width: 68%;
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #1D4ED8, #2563EB);
}
.course-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.course-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 13px;
  border-radius: 12px;
  border: 1px solid #E2E8F0;
  background: #FFFFFF;
}
.course-left {
  display: flex;
  align-items: center;
  gap: 10px;
}
.accent-bar {
  width: 4px;
  height: 28px;
  border-radius: 99px;
}
.c-code {
  font-size: 12.5px;
  font-weight: 700;
  color: #0F172A;
}
.c-name {
  font-size: 12px;
  color: #64748B;
  font-weight: 500;
}
.grade-pill {
  padding: 4px 10px;
  border-radius: 8px;
  font-size: 12px;
  font-weight: 700;
}
</style>
</head>
<body>
  <div class="grid-bg"></div>
  <div class="wrap">
    <div class="left">
      <div>
        <div class="brand-row">
          ${brandMarkSvg(42)}
          <span class="brand-title">CTU Planner</span>
          <span class="pill"><span class="dot"></span>Sổ Điểm Sync v0.2.2</span>
        </div>
        <h1>
          Bảng điểm, lộ trình
          <span>và TKB CTU</span>
        </h1>
        <p class="lead">
          Đồng bộ 1 bấm từ hệ thống đào tạo. Mô phỏng điểm cuối kỳ thang 4.00, kéo-thả KHHT 168 tín chỉ và xếp lịch không trùng tiết.
        </p>
        <div class="chips">
          <span class="chip">Tính điểm thi cuối kỳ</span>
          <span class="chip">Kanban KHHT 168 TC</span>
          <span class="chip">100% lưu cục bộ trên máy</span>
        </div>
      </div>
      <div class="footer-note">
        <span>Dự án sinh viên phi lợi nhuận · Không thuộc hệ thống chính thức của ĐH Cần Thơ</span>
        <span class="mono url-tag">ctu-planner.pages.dev</span>
      </div>
    </div>

    <div class="stage">
      <div class="stage-top">
        <div class="win-dots"><i></i><i></i><i></i></div>
        <span class="mono" style="font-size:12px;color:#64748B;font-weight:600;">HK1 2026–2027 · Mô phỏng điểm</span>
        <span class="stage-badge">Lưu cục bộ</span>
      </div>

      <div class="kpi-grid">
        <div class="card">
          <div class="card-label">GPA tích lũy dự kiến</div>
          <div class="gpa-row tabular">
            <span class="gpa-val">3.64</span>
            <span class="gpa-max">/ 4.00</span>
          </div>
          <span class="delta tabular">+0.12 · Xuất sắc</span>
        </div>
        <div class="card">
          <div class="card-label">Tiến độ tín chỉ tốt nghiệp</div>
          <div class="gpa-row tabular">
            <span class="gpa-val" style="color:#0F172A;">114</span>
            <span class="gpa-max">/ 168 TC (68%)</span>
          </div>
          <div class="bar-track"><div class="bar-fill"></div></div>
        </div>
      </div>

      <div class="course-list">
        <div class="course-item" style="background:#ECFDF5;border-color:#A7F3D0;">
          <div class="course-left">
            <span class="accent-bar" style="background:#10B981;"></span>
            <div>
              <div class="c-code mono">CT177H · 3 TC</div>
              <div class="c-name" style="color:#065F46;">Cấu trúc dữ liệu · Cần ≥ 7.8 cuối kỳ</div>
            </div>
          </div>
          <span class="grade-pill mono" style="background:#DCFCE7;color:#15803D;">Mục tiêu A (4.0)</span>
        </div>

        <div class="course-item" style="background:#F5F3FF;border-color:#DDD6FE;">
          <div class="course-left">
            <span class="accent-bar" style="background:#8B5CF6;"></span>
            <div>
              <div class="c-code mono">CT104H · 3 TC</div>
              <div class="c-name" style="color:#4C1D95;">Nguyên lý hệ điều hành · T2 Tiết 1–5</div>
            </div>
          </div>
          <span class="grade-pill mono" style="background:#EDE9FE;color:#5B21B6;">0 trùng tiết</span>
        </div>

        <div class="course-item" style="background:#FFF7ED;border-color:#FED7AA;">
          <div class="course-left">
            <span class="accent-bar" style="background:#F59E0B;"></span>
            <div>
              <div class="c-code mono">CT108H · 3 TC</div>
              <div class="c-name" style="color:#9A3412;">Lập trình hướng đối tượng · Đủ tiên quyết</div>
            </div>
          </div>
          <span class="grade-pill mono" style="background:#E0F2FE;color:#0369A1;">B+ (3.5)</span>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;

// 2. Facebook Landscape Campaign Banner (1200x630) — Duarte Contrast & Exam Season Utility
const minimalLandscapeHtml = `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8" />
<style>
${sharedResetCss}
body {
  width: 1200px;
  height: 630px;
  background: #F8FAFC;
  color: #0F172A;
  padding: 52px 60px 42px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  position: relative;
}
.top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.brand {
  display: flex;
  align-items: center;
  gap: 12px;
}
.brand-name {
  font-size: 21px;
  font-weight: 800;
  letter-spacing: -0.02em;
}
.edge-badge {
  padding: 7px 14px;
  border-radius: 999px;
  background: #FFFFFF;
  border: 1px solid #CBD5E1;
  font-size: 13px;
  font-weight: 700;
  color: #1D4ED8;
}
.main-grid {
  display: grid;
  grid-template-columns: 1.05fr 0.95fr;
  gap: 36px;
  align-items: center;
}
.eyebrow {
  font-size: 13px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: #1D4ED8;
}
h1 {
  margin-top: 10px;
  font-size: 44px;
  line-height: 1.13;
  font-weight: 800;
  letter-spacing: -0.03em;
}
h1 span {
  color: #1D4ED8;
}
.sub {
  margin-top: 14px;
  font-size: 17px;
  line-height: 1.52;
  color: #475569;
  font-weight: 500;
}
.cta-row {
  margin-top: 22px;
  display: flex;
  align-items: center;
  gap: 14px;
}
.cta-btn {
  padding: 12px 20px;
  border-radius: 12px;
  background: linear-gradient(180deg, #2563EB 0%, #1D4ED8 100%);
  color: #FFFFFF;
  font-size: 14.5px;
  font-weight: 700;
  white-space: nowrap;
  flex-shrink: 0;
  box-shadow: 0 4px 14px rgba(29, 78, 216, 0.25);
}
.cta-meta {
  font-size: 13.5px;
  color: #475569;
  font-weight: 600;
}
.compare-stack {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.old-box {
  background: #F1F5F9;
  border: 1px dashed #CBD5E1;
  border-radius: 16px;
  padding: 16px 18px;
}
.box-tag {
  font-size: 11.5px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: #64748B;
}
.old-list {
  margin-top: 8px;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  font-size: 13px;
  color: #475569;
  font-weight: 500;
}
.new-box {
  background: #FFFFFF;
  border: 1.5px solid #93C5FD;
  border-radius: 18px;
  padding: 18px 20px;
  box-shadow: 0 16px 36px -10px rgba(29, 78, 216, 0.14);
}
.new-tag {
  font-size: 11.5px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: #1D4ED8;
}
.feature-rows {
  margin-top: 12px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.f-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 9px 12px;
  border-radius: 10px;
  background: #F8FAFC;
  border: 1px solid #E2E8F0;
}
.f-title {
  font-size: 13.5px;
  font-weight: 700;
  color: #0F172A;
}
.f-val {
  font-size: 12.5px;
  font-weight: 700;
  padding: 3px 9px;
  border-radius: 7px;
}
.bottom-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-top: 14px;
  border-top: 1px solid #E2E8F0;
  font-size: 12.5px;
  color: #64748B;
}
</style>
</head>
<body>
  <div class="top-bar">
    <div class="brand">
      ${brandMarkSvg(38)}
      <span class="brand-name">CTU Planner</span>
    </div>
    <span class="edge-badge">Tiện ích Sổ Điểm Sync có sẵn trên Microsoft Edge Add-ons</span>
  </div>

  <div class="main-grid">
    <div>
      <div class="eyebrow">Mùa thi cuối kỳ & chuẩn bị học kỳ mới</div>
      <h1>
        Thay 5 tab rời rạc bằng
        <span>1 sổ điểm trực quan</span>
      </h1>
      <p class="sub">
        Biết chính xác cần bao nhiêu điểm thi cuối kỳ để đạt A/B+, kiểm tra học phần điều kiện (*) và xem trước lịch học HK2 trong vài giây.
      </p>
      <div class="cta-row">
        <span class="cta-btn mono">ctu-planner.pages.dev</span>
        <span class="cta-meta">Miễn phí · Không cần tài khoản · Không thu thập mật khẩu</span>
      </div>
    </div>

    <div class="compare-stack">
      <div class="old-box">
        <div class="box-tag">Cách tra cứu thủ công trước đây</div>
        <div class="old-list">
          <span>• Mở riêng bảng điểm D5050A0</span>
          <span>• Tự trừ môn điều kiện (*), GDTC</span>
          <span>• Dò file PDF cố vấn từng kỳ</span>
          <span>• Lập bảng Excel nháp tính GPA</span>
        </div>
      </div>

      <div class="new-box">
        <div class="new-tag">Sau 1 bấm Đồng bộ với CTU Planner</div>
        <div class="feature-rows">
          <div class="f-row">
            <span class="f-title">Mô phỏng GPA & điểm cuối kỳ tối thiểu</span>
            <span class="f-val mono" style="background:#DCFCE7;color:#15803D;">3.64 / 4.00</span>
          </div>
          <div class="f-row">
            <span class="f-title">Kéo-thả lộ trình KHHT & cân bằng tải</span>
            <span class="f-val mono" style="background:#EFF6FF;color:#1D4ED8;">114 / 168 TC</span>
          </div>
          <div class="f-row">
            <span class="f-title">Lịch học HK2 & xuất Slide tổng kết kỳ</span>
            <span class="f-val mono" style="background:#F5F3FF;color:#5B21B6;">PNG sắc nét</span>
          </div>
        </div>
      </div>
    </div>
  </div>

  <div class="bottom-bar">
    <span>Không phải sản phẩm chính thức của Trường Đại học Cần Thơ · Dữ liệu lưu 100% trong IndexedDB trình duyệt của bạn</span>
    <span class="mono" style="color:#0F172A;font-weight:700;">Local-First Architecture</span>
  </div>
</body>
</html>`;

// 3. Carbon-Obsidian Dark Portrait Campaign Banner (1080x1350, 4:5 Social Feed)
const carbonDarkPortraitHtml = `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8" />
<style>
${sharedResetCss}
body {
  width: 1080px;
  height: 1350px;
  background: #090C12;
  color: #F1F5F9;
  padding: 68px 68px 56px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  position: relative;
}
.grid-bg {
  position: absolute;
  inset: 0;
  background-image:
    linear-gradient(to right, rgba(148, 163, 184, 0.07) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(148, 163, 184, 0.07) 1px, transparent 1px);
  background-size: 44px 44px;
  mask-image: radial-gradient(ellipse 80% 70% at 50% 35%, #000 30%, transparent 100%);
}
.z {
  position: relative;
  z-index: 2;
}
.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.brand {
  display: flex;
  align-items: center;
  gap: 16px;
}
.brand-text {
  font-size: 26px;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: #F8FAFC;
}
.version-pill {
  padding: 8px 16px;
  border-radius: 999px;
  background: rgba(59, 130, 246, 0.14);
  border: 1px solid rgba(96, 165, 250, 0.32);
  color: #93C5FD;
  font-size: 14px;
  font-weight: 700;
}
.hero-copy {
  margin-top: 42px;
}
.kicker {
  font-size: 14px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: #60A5FA;
}
h1 {
  margin-top: 14px;
  font-size: 58px;
  line-height: 1.08;
  font-weight: 800;
  letter-spacing: -0.03em;
  color: #F8FAFC;
}
h1 span {
  display: block;
  color: #60A5FA;
}
.desc {
  margin-top: 20px;
  font-size: 21px;
  line-height: 1.5;
  color: #94A3B8;
  font-weight: 500;
  max-width: 860px;
}
.bento {
  margin-top: 38px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.panel {
  background: #121722;
  border: 1px solid #1E2738;
  border-radius: 24px;
  padding: 26px 28px;
  box-shadow: 0 20px 44px -12px rgba(0, 0, 0, 0.55);
}
.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.panel-title {
  font-size: 16px;
  font-weight: 700;
  color: #CBD5E1;
}
.tag-green {
  padding: 5px 12px;
  border-radius: 999px;
  background: rgba(16, 185, 129, 0.16);
  border: 1px solid rgba(52, 211, 153, 0.3);
  color: #6EE7B7;
  font-size: 13px;
  font-weight: 700;
}
.metrics-row {
  margin-top: 18px;
  display: grid;
  grid-template-columns: 1fr 1fr 1fr;
  gap: 16px;
}
.metric-tile {
  background: #0D1119;
  border: 1px solid #1E2738;
  border-radius: 16px;
  padding: 18px 20px;
}
.m-label {
  font-size: 13px;
  color: #94A3B8;
  font-weight: 600;
}
.m-val {
  margin-top: 8px;
  font-size: 36px;
  font-weight: 800;
  letter-spacing: -0.03em;
  color: #F8FAFC;
}
.m-sub {
  margin-top: 6px;
  font-size: 13px;
  font-weight: 600;
  color: #60A5FA;
}
.two-cols {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20px;
}
.pastel-list {
  margin-top: 16px;
  display: flex;
  flex-direction: column;
  gap: 11px;
}
.p-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 15px;
  border-radius: 13px;
  border-left: 4px solid;
}
.p-emerald {
  background: rgba(16, 185, 129, 0.11);
  border-color: #10B981;
  color: #A7F3D0;
}
.p-violet {
  background: rgba(139, 92, 246, 0.12);
  border-color: #8B5CF6;
  color: #DDD6FE;
}
.p-amber {
  background: rgba(245, 158, 11, 0.11);
  border-color: #F59E0B;
  color: #FDE68A;
}
.steps-list {
  margin-top: 16px;
  display: flex;
  flex-direction: column;
  gap: 13px;
}
.step-row {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 12px 14px;
  border-radius: 13px;
  background: #0D1119;
  border: 1px solid #1E2738;
}
.step-num {
  width: 28px;
  height: 28px;
  border-radius: 8px;
  background: #1D4ED8;
  color: #FFFFFF;
  font-size: 13px;
  font-weight: 800;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.step-txt {
  font-size: 14.5px;
  color: #E2E8F0;
  font-weight: 600;
}
.cta-card {
  margin-top: 10px;
  background: linear-gradient(90deg, #1E3A8A 0%, #1D4ED8 55%, #2563EB 100%);
  border-radius: 20px;
  padding: 22px 28px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.cta-left-title {
  font-size: 20px;
  font-weight: 800;
  color: #FFFFFF;
}
.cta-left-sub {
  margin-top: 4px;
  font-size: 14px;
  color: #DBEAFE;
  font-weight: 500;
}
.cta-pill {
  padding: 12px 22px;
  border-radius: 12px;
  background: #FFFFFF;
  color: #1E3A8A;
  font-size: 16px;
  font-weight: 800;
}
.footer {
  padding-top: 20px;
  border-top: 1px solid #1E2738;
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 13.5px;
  color: #64748B;
}
</style>
</head>
<body>
  <div class="grid-bg"></div>

  <div class="z">
    <div class="header">
      <div class="brand">
        ${brandMarkSvg(48)}
        <span class="brand-text">CTU Planner</span>
      </div>
      <span class="version-pill mono">Carbon-Obsidian Dark · v0.2.2</span>
    </div>

    <div class="hero-copy">
      <div class="kicker">Công cụ học vụ cục bộ dành cho sinh viên ĐH Cần Thơ</div>
      <h1>
        Tính điểm mục tiêu,
        <span>kiểm soát 168 tín chỉ</span>
      </h1>
      <p class="desc">
        Tự động tách học phần điều kiện (*), mô phỏng GPA thang 4.00 trước kỳ thi, kéo-thả kế hoạch học tập và xuất Slide tổng kết học kỳ sắc nét.
      </p>
    </div>

    <div class="bento">
      <div class="panel">
        <div class="panel-head">
          <span class="panel-title">Bảng điều khiển học vụ thời gian thực</span>
          <span class="tag-green">100% lưu cục bộ trên trình duyệt</span>
        </div>
        <div class="metrics-row tabular">
          <div class="metric-tile">
            <div class="m-label">GPA tích lũy mô phỏng</div>
            <div class="m-val" style="color:#60A5FA;">3.64</div>
            <div class="m-sub" style="color:#34D399;">Ngưỡng Xuất sắc ≥ 3.60</div>
          </div>
          <div class="metric-tile">
            <div class="m-label">Tín chỉ hoàn thành</div>
            <div class="m-val">114 <span style="font-size:18px;color:#64748B;">/ 168</span></div>
            <div class="m-sub">Đã lọc môn (*) & GDTC</div>
          </div>
          <div class="metric-tile">
            <div class="m-label">Lịch học HK2 (04/01)</div>
            <div class="m-val">14 <span style="font-size:18px;color:#64748B;">TC</span></div>
            <div class="m-sub" style="color:#A78BFA;">0 trùng tiết · 3 mẫu ảnh</div>
          </div>
        </div>
      </div>

      <div class="two-cols">
        <div class="panel">
          <div class="panel-title">Mục tiêu điểm thi cuối kỳ</div>
          <div class="pastel-list">
            <div class="p-item p-emerald">
              <div>
                <div class="mono" style="font-size:14px;font-weight:700;">CT177H · Cấu trúc dữ liệu</div>
                <div style="font-size:12.5px;opacity:0.85;margin-top:2px;">Giữa kỳ 8.5 (40%) → Cuối kỳ ≥ 9.4</div>
              </div>
              <span class="mono" style="font-weight:800;font-size:14px;">Đạt A</span>
            </div>
            <div class="p-item p-violet">
              <div>
                <div class="mono" style="font-size:14px;font-weight:700;">CT104H · Nguyên lý HĐH</div>
                <div style="font-size:12.5px;opacity:0.85;margin-top:2px;">Giữa kỳ 8.0 (30%) → Cuối kỳ ≥ 8.0</div>
              </div>
              <span class="mono" style="font-weight:800;font-size:14px;">Đạt B+</span>
            </div>
            <div class="p-item p-amber">
              <div>
                <div class="mono" style="font-size:14px;font-weight:700;">ML018 · CNXH Khoa học</div>
                <div style="font-size:12.5px;opacity:0.85;margin-top:2px;">50–50 trọng số → Cuối kỳ ≥ 7.5</div>
              </div>
              <span class="mono" style="font-weight:800;font-size:14px;">Đạt B+</span>
            </div>
          </div>
        </div>

        <div class="panel">
          <div class="panel-title">3 bước bắt đầu trong 30 giây</div>
          <div class="steps-list">
            <div class="step-row">
              <span class="step-num mono">1</span>
              <span class="step-txt">Cài Sổ Điểm Sync từ Edge Add-ons</span>
            </div>
            <div class="step-row">
              <span class="step-num mono">2</span>
              <span class="step-txt">Đăng nhập cổng dkmh.ctu.edu.vn</span>
            </div>
            <div class="step-row">
              <span class="step-num mono">3</span>
              <span class="step-txt">Bấm Đồng bộ hoặc thử Dữ liệu mẫu</span>
            </div>
          </div>
        </div>
      </div>

      <div class="cta-card">
        <div>
          <div class="cta-left-title">Trải nghiệm ngay trên trình duyệt</div>
          <div class="cta-left-sub">Miễn phí · Không quảng cáo · Không gửi dữ liệu học tập lên máy chủ</div>
        </div>
        <span class="cta-pill mono">ctu-planner.pages.dev</span>
      </div>
    </div>
  </div>

  <div class="footer z">
    <span>Dự án sinh viên phi lợi nhuận · Không phải sản phẩm chính thức của Trường Đại học Cần Thơ</span>
    <span class="mono">Sổ Điểm Sync</span>
  </div>
</body>
</html>`;

const outHtmlDir = path.join(rootDir, 'docs/banners/ctu-launch');
const landingAssetsDir = path.join(rootDir, 'apps/landing/assets');
const webPublicAssetsDir = path.join(rootDir, 'apps/web/public/assets');

fs.mkdirSync(outHtmlDir, { recursive: true });
fs.mkdirSync(landingAssetsDir, { recursive: true });
fs.mkdirSync(webPublicAssetsDir, { recursive: true });

const jobs = [
  {
    name: 'og-image',
    width: 1200,
    height: 630,
    html: ogBannerHtml,
    htmlPath: path.join(outHtmlDir, 'og-image-1200x630.html'),
    outputs: [
      path.join(landingAssetsDir, 'og-image.png'),
      path.join(webPublicAssetsDir, 'og-image.png'),
      path.join(outHtmlDir, 'og-image-1200x630.png'),
    ],
  },
  {
    name: 'facebook-landscape',
    width: 1200,
    height: 630,
    html: minimalLandscapeHtml,
    htmlPath: path.join(outHtmlDir, 'minimal-1200x630.html'),
    outputs: [path.join(outHtmlDir, 'minimal-1200x630.png')],
  },
  {
    name: 'facebook-portrait-dark',
    width: 1080,
    height: 1350,
    html: carbonDarkPortraitHtml,
    htmlPath: path.join(outHtmlDir, 'carbon-dark-1080x1350.html'),
    outputs: [path.join(outHtmlDir, 'carbon-dark-1080x1350.png')],
  },
];

for (const job of jobs) {
  fs.writeFileSync(job.htmlPath, job.html, 'utf8');
}

const browserExe =
  [
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  ].find((p) => fs.existsSync(p)) ?? undefined;

const browser = await chromium.launch({
  executablePath: browserExe,
  headless: true,
});

try {
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  for (const job of jobs) {
    await page.setViewportSize({ width: job.width, height: job.height });
    await page.goto(pathToFileURL(job.htmlPath).href, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    const buf = await page.screenshot({ type: 'png' });
    for (const out of job.outputs) {
      fs.writeFileSync(out, buf);
      console.log(`Rendered ${path.relative(rootDir, out)} (${job.width}x${job.height})`);
    }
  }
} finally {
  await browser.close();
}
