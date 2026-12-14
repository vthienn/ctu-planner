import type { MeetingTime, Registration, Section, TermNumber, Weekday } from '@ctu-planner/schema';
import { parsePeriodString } from '@ctu-planner/domain';
import { cleanText, parseDocument, parseNumberLoose } from './dom.js';

export const REGISTRATION_ADAPTER_VERSION = '1.0.0';

export function parseRegistrationHtml(html: string): Registration {
  const doc = parseDocument(html);
  const fullText = cleanText(doc.documentElement?.textContent || html);

  // "Đăng ký học phần Học kỳ: 2 - Năm học (2026 -2027)"
  const termMatch = fullText.match(/Học\s*kỳ:\s*([123])\s*-\s*Năm\s*học\s*\(?\s*(\d{4})\s*-\s*(\d{4})/i);
  const term: TermNumber = termMatch ? (Number(termMatch[1]) as TermNumber) : 1;
  const academicYear = termMatch ? Number(termMatch[2]) : new Date().getFullYear();

  const creditMatch = fullText.match(/Đã đăng ký được:\s*(\d+)\s*\/\s*(\d+)\s*tín chỉ/i);
  const registeredCredits = creditMatch ? Number(creditMatch[1]) : 0;
  const limitCredits = creditMatch ? Number(creditMatch[2]) : undefined;

  // Find timetable table (second ant-table: "Thời khóa biểu học phần chọn đăng ký")
  const tables = Array.from(doc.querySelectorAll('table'));
  const ttTable = tables.find((t) => {
    const txt = cleanText(t.textContent);
    return txt.includes('Thứ') && txt.includes('Tiết học') && txt.includes('Phòng') && txt.includes('Tuần học');
  });

  const sections: Section[] = [];
  if (ttTable) {
    const tbodyRows = Array.from(ttTable.querySelectorAll('tbody tr'));
    let activeSection: Section | null = null;

    for (const tr of tbodyRows) {
      const tds = Array.from(tr.querySelectorAll('td'));
      if (tds.length === 0) continue;

      // Full row has: Mã HP, Tên HP, Nhóm, Tín chỉ, Thứ, Tiết học, Phòng, 19 week cells, Cán bộ giảng dạy (total >= 26)
      // Continuation row (due to rowspan) starts at Thứ: Thứ, Tiết học, Phòng, 19 week cells, Cán bộ giảng dạy (total >= 22)
      const isFullRow = tds.length >= 26;
      const offset = isFullRow ? 4 : 0;

      if (isFullRow) {
        const courseCode = cleanText(tds[0]?.textContent);
        const courseName = cleanText(tds[1]?.textContent);
        const groupCode = cleanText(tds[2]?.textContent);
        const credits = parseNumberLoose(tds[3]?.textContent ?? '') ?? 0;
        const instructor = cleanText(tds[tds.length - 1]?.textContent) || undefined;

        activeSection = {
          academicYear,
          term,
          courseCode,
          courseName,
          credits,
          groupCode,
          ...(instructor ? { instructor } : {}),
          meetings: [],
          status: 'registered',
        };
        sections.push(activeSection);
      }

      if (!activeSection) continue;

      const weekdayNum = parseNumberLoose(tds[offset]?.textContent ?? '');
      const periodStr = cleanText(tds[offset + 1]?.textContent);
      const room = cleanText(tds[offset + 2]?.textContent);

      // 19 week columns follow room
      const weeks: number[] = [];
      for (let w = 0; w < 19; w++) {
        const cellText = cleanText(tds[offset + 3 + w]?.textContent).toLowerCase();
        if (cellText === 'x') weeks.push(w + 1);
      }

      if (weekdayNum && weekdayNum >= 2 && weekdayNum <= 8) {
        const meeting: MeetingTime = {
          weekday: weekdayNum as Weekday,
          periods: parsePeriodString(periodStr),
          room,
          weeks,
        };
        activeSection.meetings.push(meeting);
      }
    }
  }

  return {
    academicYear,
    term,
    registeredCredits,
    ...(limitCredits !== undefined ? { limitCredits } : {}),
    sections,
  };
}
