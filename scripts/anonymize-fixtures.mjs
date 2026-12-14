import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const fixturesRoot = path.join(repoRoot, 'fixtures');

const downloadsDir = 'C:\\Users\\Admin\\Downloads';
const samplesDir = path.join(downloadsDir, 'daihoichidoan');

const SOURCES = [
  {
    findIn: samplesDir,
    match: '1：45：09',
    out: 'profile/2026-12.html',
  },
  {
    findIn: samplesDir,
    match: '1：45：38',
    out: 'plan/2026-12.html',
  },
  {
    findIn: samplesDir,
    match: '1：46：59',
    out: 'grades/2026-12-hk1-current.html',
  },
  {
    findIn: samplesDir,
    match: '1：47：24',
    out: 'grades/2026-12-hk3.html',
  },
  {
    findIn: samplesDir,
    match: 'Đăng ký học phần',
    out: 'registration/2026-12.html',
  },
  {
    findIn: samplesDir,
    match: '7：44：14',
    out: 'transcript/2026-12-hk1-current.html',
  },
  {
    findIn: downloadsDir,
    match: '8：09：36',
    out: 'transcript/2026-12-all.html',
  },
];

// Personal data replacements — strip all real PII
const REPLACEMENTS = [
  [/Phạm Văn Thiện/gi, 'Nguyễn Văn An'],
  [/B2505072/gi, 'B2500001'],
  [/13\/02\/2007/g, '01/01/2007'],
  [/Phạm Văn Hương/gi, 'Nguyễn Văn Bình'],
  [/Nguyễn Kim Phượng/gi, 'Trần Thị Cúc'],
  [/15, tổ 4, khu vực\/ấp Tà Keo Vàm, Phường Vĩnh Thông, Tỉnh An Giang/gi, 'Phường Xuân Khánh, Quận Ninh Kiều, TP. Cần Thơ'],
  [/Phường Vĩnh Thông, Tỉnh An Giang/gi, 'Quận Ninh Kiều, TP. Cần Thơ'],
  [/Mỹ Lâm, Hòn Đất, tỉnh Kiên Giang/gi, 'TP. Cần Thơ'],
  [/0942571742/g, '0900000000'],
  [/Nguyễn Thanh Khoa/gi, 'Trần Minh Tâm'],
  [/002995/g, '000101'],
  [/ntkhoa@ctu\.edu\.vn/gi, 'advisor@example.edu.vn'],
  [/0769734281/g, '0900000001'],
  [/DI2596F2/g, 'DI2596A1'],
];

// Also strip inline base64 data URIs from SingleFile saves to keep fixtures compact & clean
function anonymizeHtml(html) {
  let out = html;
  // Remove huge inline data URIs (images/fonts from SingleFile)
  out = out.replace(/data:(image|font|application)\/[^"'()\s>]+/gi, 'data:text/plain;base64,');
  // Remove inline <style> blocks over 2KB to keep fixtures lean
  out = out.replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, (m) => (m.length > 2000 ? '<style>/* stripped */</style>' : m));
  // Remove <script> blocks
  out = out.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
  for (const [pattern, replacement] of REPLACEMENTS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

const PII_CHECK = [
  'Phạm Văn Thiện',
  'B2505072',
  '13/02/2007',
  'Phạm Văn Hương',
  'Nguyễn Kim Phượng',
  'Tà Keo Vàm',
  '0942571742',
  '0769734281',
  'ntkhoa@ctu.edu.vn',
];

let count = 0;
for (const src of SOURCES) {
  const files = fs.readdirSync(src.findIn);
  const hit = files.find((f) => f.endsWith('.html') && f.includes(src.match));
  if (!hit) {
    console.error(`Missing source for ${src.out} (match: ${src.match})`);
    process.exitCode = 1;
    continue;
  }
  const raw = fs.readFileSync(path.join(src.findIn, hit), 'utf8');
  const clean = anonymizeHtml(raw);
  const outPath = path.join(fixturesRoot, src.out);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, clean, 'utf8');

  for (const forbidden of PII_CHECK) {
    if (clean.toLowerCase().includes(forbidden.toLowerCase())) {
      console.error(`PII leak detected (${forbidden}) in ${src.out}!`);
      process.exit(1);
    }
  }
  console.log(`OK ${src.out} (${raw.length} -> ${clean.length} bytes)`);
  count++;
}
console.log(`Anonymized ${count} fixtures with 0 PII leaks.`);
