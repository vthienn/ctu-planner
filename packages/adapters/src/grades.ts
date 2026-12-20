import type {
  Enrollment,
  LetterGrade,
  OfficialSummary,
  SpecialGrade,
  TermNumber,
  TermResult,
} from '@ctu-planner/schema';
import { isConditionByName } from '@ctu-planner/regulations';
import {
  cleanText,
  isLoginPageHtml,
  parseDocument,
  parseNonNegIntLoose,
  parseNumberLoose,
  parseScore10Loose,
} from './dom.js';

export const GRADES_ADAPTER_VERSION = '1.0.1';

const VALID_LETTERS = new Set<LetterGrade>(['A', 'B+', 'B', 'C+', 'C', 'D+', 'D', 'F']);
const VALID_SPECIAL = new Set<SpecialGrade>(['M', 'I', 'W']);

function asLetter(raw: string): LetterGrade | undefined {
  const up = cleanText(raw).toUpperCase() as LetterGrade;
  return VALID_LETTERS.has(up) ? up : undefined;
}

function asSpecialGrade(raw: string): SpecialGrade | undefined {
  const up = cleanText(raw).toUpperCase();
  if (up === 'BL') return 'M';
  return VALID_SPECIAL.has(up as SpecialGrade) ? (up as SpecialGrade) : undefined;
}

export function parseGradesTermHtml(html: string): TermResult {
  if (isLoginPageHtml(html)) {
    throw new Error('AUTH_REQUIRED');
  }
  const doc = parseDocument(html);
  const fullText = cleanText(doc.documentElement?.textContent || html);

  // Match "Xem Điểm Học Kỳ 1 Năm Học 2026 - 2027" or "Xem Điểm Học Kỳ Hè Năm Học 2025 - 2026"
  const headingMatch = fullText.match(/Học\s*Kỳ\s*(Hè|[123])\s*Năm\s*Học\s*(\d{4})\s*-\s*(\d{4})/i);
  if (!headingMatch) {
    throw new Error('GRADES_PARSE_FAILED: Không tìm thấy tiêu đề học kỳ');
  }
  const term: TermNumber = headingMatch[1]!.toLowerCase() === 'hè' ? 3 : (Number(headingMatch[1]) as TermNumber);
  const academicYear = Number(headingMatch[2]);

  const enrollments: Enrollment[] = [];
  const rows = Array.from(doc.querySelectorAll('tr'));

  let registeredCredits: number | undefined;
  let termGpa4: number | undefined;
  let earnedTermCredits: number | undefined;
  let cumulativeGpa4: number | undefined;
  let totalEarnedCredits: number | undefined;
  let trainingScore: number | undefined;

  for (const tr of rows) {
    const cells = Array.from(tr.querySelectorAll('td')).map((td) => cleanText(td.textContent));
    // Data row: Stt | Mã HP | Tên HP | Điều kiện | Nhóm | Tín chỉ | Điểm chữ | Điểm số | Tích lũy
    if (cells.length >= 9 && /^\d+$/.test(cells[0]!)) {
      const courseCode = cells[1]!.toUpperCase();
      const courseName = cells[2]! || courseCode;
      const condCell = cells[3]!.toLowerCase();
      const groupCode = cells[4]!;
      const credits = parseNonNegIntLoose(cells[5]);
      const letter = asLetter(cells[6]!);
      const specialGrade = !letter ? asSpecialGrade(cells[6]!) : undefined;
      const score10 = parseScore10Loose(cells[7]);
      const counted = cells[8]!.includes('*') ? true : undefined;

      if (!courseCode || credits === undefined) continue;
      enrollments.push({
        courseCode,
        courseName,
        credits,
        groupCode,
        isCondition: condCell === 'x' || isConditionByName(courseName),
        ...(letter ? { letter } : {}),
        ...(specialGrade ? { specialGrade } : {}),
        ...(score10 !== undefined ? { score10 } : {}),
        ...(counted ? { counted } : {}),
        source: 'term-page',
      });
      continue;
    }

    // Summary rows: scan pairs in row
    for (let i = 0; i < cells.length - 1; i++) {
      const label = cells[i]!.toLowerCase();
      const val = parseNumberLoose(cells[i + 1]!);
      if (val === undefined) continue;
      if (label.includes('tổng số tín chỉ đăng ký') && val >= 0) registeredCredits = Math.round(val);
      else if (
        (label.includes('điểm trung bình học kỳ') ||
          label.includes('điểm trung bình học kì') ||
          label.includes('điểm trung bình chung học kỳ')) &&
        val <= 4
      )
        termGpa4 = Math.max(0, val);
      else if (label.includes('tổng số tín chỉ tích lũy học kỳ') && val >= 0)
        earnedTermCredits = Math.round(val);
      else if (label.includes('điểm trung bình tích lũy') && val <= 4)
        cumulativeGpa4 = Math.max(0, val);
      else if (label === 'tổng số tín chỉ tích lũy' && val >= 0) totalEarnedCredits = Math.round(val);
      else if (label.includes('điểm rèn luyện') && val >= 0 && val <= 100) trainingScore = val;
    }
    // Also handle weird Đ character (U+00D0 vs U+0110)
    const rowNorm = cleanText(tr.textContent).replace(/\u00d0/g, 'Đ');
    if (rowNorm.includes('Điểm trung bình học kỳ')) {
      for (let i = 0; i < cells.length - 1; i++) {
        const l = cells[i]!.replace(/\u00d0/g, 'Đ').toLowerCase();
        const v = parseNumberLoose(cells[i + 1]!);
        if (v === undefined) continue;
        if (l.includes('điểm trung bình học kỳ') && v <= 4) termGpa4 = Math.max(0, v);
        if (l.includes('điểm trung bình tích lũy') && v <= 4) cumulativeGpa4 = Math.max(0, v);
        if (l.includes('điểm rèn luyện') && v >= 0 && v <= 100) trainingScore = v;
      }
    }
  }

  let official: OfficialSummary | undefined;
  if (
    registeredCredits !== undefined &&
    termGpa4 !== undefined &&
    earnedTermCredits !== undefined &&
    cumulativeGpa4 !== undefined &&
    totalEarnedCredits !== undefined
  ) {
    official = {
      registeredCredits,
      termGpa4,
      earnedTermCredits,
      cumulativeGpa4,
      totalEarnedCredits,
      ...(trainingScore !== undefined ? { trainingScore } : {}),
    };
  }

  return {
    academicYear,
    term,
    enrollments,
    ...(official ? { official } : {}),
  };
}
