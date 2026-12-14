import type { Student } from '@ctu-planner/schema';
import { cleanText, isLoginPageHtml, parseDocument } from './dom.js';

export const PROFILE_ADAPTER_VERSION = '1.0.0';

export function parseProfileHtml(html: string): Student {
  if (isLoginPageHtml(html)) {
    throw new Error('AUTH_REQUIRED');
  }
  const doc = parseDocument(html);
  const rows = Array.from(doc.querySelectorAll('tr'));

  let studentId = '';
  let fullName = '';
  let classCode = '';
  let major = '';
  let cohort = '';
  let faculty = '';
  let advisorName: string | undefined;
  let inAdvisorSection = false;

  for (const tr of rows) {
    const rowText = cleanText(tr.textContent);
    if (rowText.includes('Cố Vấn Học Tập')) {
      inAdvisorSection = true;
      continue;
    }
    const cells = Array.from(tr.querySelectorAll('td, th')).map((c) => cleanText(c.textContent));
    // Scan adjacent non-empty label/value pairs
    const nonEmpty = cells.filter(Boolean);
    if (nonEmpty.length < 2) continue;

    for (let i = 0; i < nonEmpty.length - 1; i++) {
      const label = nonEmpty[i]!;
      const value = nonEmpty[i + 1]!;
      if (inAdvisorSection) {
        if (label === 'Họ và tên' && !advisorName) {
          advisorName = value;
        }
        continue;
      }
      if (label === 'Mã SV' && !studentId) studentId = value;
      else if (label === 'Họ tên' && !fullName) fullName = value;
      else if (label === 'Lớp' && !classCode) classCode = value;
      else if (label === 'Ngành học' && !major) major = value;
      else if (label === 'Khóa học' && !cohort) cohort = value;
      else if (label === 'Khoa' && !faculty) faculty = value;
    }
  }

  if (!studentId || !fullName) {
    throw new Error('PROFILE_PARSE_FAILED: Không tìm thấy thông tin sinh viên');
  }

  // Strictly omit DOB, address, phone, family info (constitution #3)
  return {
    studentId,
    fullName,
    classCode,
    major,
    cohort,
    faculty,
    ...(advisorName ? { advisorName } : {}),
  };
}
