import type { Exam, TermRef } from '@ctu-planner/schema';
import { cleanText, isLoginPageHtml, parseDocument } from './dom.js';

export const EXAMS_ADAPTER_VERSION = '1.0.0';

function parseVnDashDateToIso(raw: string): string | null {
  const m = raw.trim().match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (!m) return null;
  const dd = m[1]!.padStart(2, '0');
  const mm = m[2]!.padStart(2, '0');
  const yyyy = m[3]!;
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Parse https://dkmh.ctu.edu.vn/htql/sv/sinhvien/lichthi/xemlichthi HTML (table#tb_xemlichthi).
 * Data rows have Stt in <th> followed by 9 <td> cells:
 * [0] Mã HP, [1] Tên HP, [2] Nhóm, [3] Thời gian thi (phút),
 * [4] Giờ bắt đầu (HH:mm), [5] Ngày thi (DD-MM-YYYY),
 * [6] Tiết bắt đầu, [7] Số tiết, [8] Phòng thi
 */
export function parseExamScheduleHtml(html: string, fallbackTermRef: TermRef): Exam[] {
  if (isLoginPageHtml(html)) {
    throw new Error('AUTH_REQUIRED');
  }
  const doc = parseDocument(html);
  const table = doc.querySelector('table#tb_xemlichthi') ?? doc.querySelector('table.table-list');
  if (!table) return [];

  const rows = Array.from(table.querySelectorAll('tr'));
  const exams: Exam[] = [];

  for (const tr of rows) {
    const tds = Array.from(tr.querySelectorAll('td')).map((td) => cleanText(td.textContent));
    if (tds.length < 9) continue;

    // Handle both layouts: (th + 9 tds) or (10 tds where td[0] is Stt)
    const offset = tds.length >= 10 && /^\d+$/.test(tds[0]!) ? 1 : 0;
    const courseCode = tds[offset + 0] ?? '';
    const courseName = tds[offset + 1] ?? '';
    const groupCode = tds[offset + 2] ?? '';
    const durationRaw = Number(tds[offset + 3]);
    const time = tds[offset + 4] ?? '';
    const dateIso = parseVnDashDateToIso(tds[offset + 5] ?? '');
    const startPeriodRaw = Number(tds[offset + 6]);
    const periodCountRaw = Number(tds[offset + 7]);
    const room = tds[offset + 8] ?? '';

    if (!courseCode || !dateIso) continue;

    exams.push({
      academicYear: fallbackTermRef.academicYear,
      term: fallbackTermRef.term,
      courseCode,
      courseName: courseName || undefined,
      groupCode: groupCode || undefined,
      date: dateIso,
      time: time || undefined,
      durationMinutes: Number.isFinite(durationRaw) && durationRaw > 0 ? durationRaw : undefined,
      startPeriod:
        Number.isInteger(startPeriodRaw) && startPeriodRaw >= 1 && startPeriodRaw <= 13
          ? startPeriodRaw
          : undefined,
      periodCount:
        Number.isInteger(periodCountRaw) && periodCountRaw >= 1 && periodCountRaw <= 13
          ? periodCountRaw
          : undefined,
      room: room || undefined,
    });
  }

  return exams.sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? '').localeCompare(b.time ?? ''));
}
