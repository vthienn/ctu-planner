import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { Course, Curriculum, PlanEntry, TermNumber } from '@ctu-planner/schema';
import { isConditionByName } from '@ctu-planner/regulations';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface ParsedPdfStudyPlan {
  programName: string;
  totalCreditsRequired: number;
  plan: PlanEntry[];
  curriculum: Curriculum;
}

const ROMAN_TO_TERM: Record<string, TermNumber> = {
  I: 1,
  II: 2,
  III: 3,
  '1': 1,
  '2': 2,
  '3': 3,
};

/**
 * Parses a CTU advisor study plan PDF ("KẾ HOẠCH HỌC TẬP KHÓA ...") into PlanEntry[] + Curriculum
 * including prerequisites and corequisites.
 */
export async function parseStudyPlanPdf(
  file: File,
  cohortStartYear = 2025
): Promise<ParsedPdfStudyPlan> {
  const buf = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(buf) }).promise;

  // Group text items into visual lines per page using Y coordinate
  const allLines: string[] = [];
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    const rows = new Map<number, Array<{ x: number; str: string }>>();

    for (const item of content.items) {
      if (!('str' in item) || !item.str.trim()) continue;
      const y = Math.round((item.transform?.[5] ?? 0) / 4) * 4;
      const x = item.transform?.[4] ?? 0;
      if (!rows.has(y)) rows.set(y, []);
      rows.get(y)!.push({ x, str: item.str.trim() });
    }

    const sortedYs = [...rows.keys()].sort((a, b) => b - a);
    for (const y of sortedYs) {
      const line = rows
        .get(y)!
        .sort((a, b) => a.x - b.x)
        .map((c) => c.str)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (line) allLines.push(line);
    }
  }

  let programName = 'Chương trình đào tạo (nhập từ PDF)';
  let totalCreditsRequired = 0;
  let currentYearOffset = 0;
  let currentTerm: TermNumber = 1;

  const plan: PlanEntry[] = [];
  const coursesMap = new Map<string, Course>();

  for (const line of allLines) {
    const progMatch = line.match(/Ngành:\s*([^M]+?)(?:\s+Mã ngành|$)/i);
    if (progMatch) {
      programName = progMatch[1]!.trim();
    }

    const totalMatch = line.match(/TỔNG\s+CỘNG:\s*(\d+)\s*TC/i);
    if (totalMatch) {
      totalCreditsRequired = Number(totalMatch[1]);
    }

    const termHeading = line.match(/Học\s*kỳ\s*(III|II|I|[123])\s*[-–]\s*Năm\s*thứ\s*(\d+)/i);
    if (termHeading) {
      currentTerm = ROMAN_TO_TERM[termHeading[1]!.toUpperCase()] ?? 1;
      currentYearOffset = Math.max(0, Number(termHeading[2]) - 1);
      continue;
    }

    // Normalize split suffix in course code from PDF OCR/text extraction (e.g. "CT055H E " -> "CT055HE ")
    const normalizedLine = line.replace(/\b([A-Z]{2}\d{3}H)\s+(E)\b/g, '$1$2');

    // Match course code row, e.g. "1 CT177H Cấu trúc dữ liệu 3 3 30 30 CT054H"
    const codeMatch = normalizedLine.match(/^(?:\d+\s+)?([A-Z]{2}\d{3}[A-Z0-9]*)\s+(.+)$/);
    if (!codeMatch) continue;

    const code = codeMatch[1]!;
    const rest = codeMatch[2]!;

    // Skip wrapped prerequisite lines (e.g. "CT109H," or lines without real course title letters)
    if (rest.startsWith(',')) continue;

    // Handle "Giáo dục thể chất 1/2/3" where the trailing 1/2/3 is part of the title, not credits
    let courseName = '';
    let credits = 0;
    let tail = '';
    const peMatch = rest.match(/^(Giáo\s+dục\s+thể\s+chất\s+[123])\s+(\d{1,2})\b(.*)$/i);
    if (peMatch) {
      courseName = peMatch[1]!.trim();
      credits = Number(peMatch[2]);
      tail = peMatch[3] ?? '';
    } else {
      // Split name before first standalone credit digit (1..15)
      const splitMatch = rest.match(/^(.+?)\s+(\d{1,2})\b(.*)$/);
      if (!splitMatch) continue;
      courseName = splitMatch[1]!.trim();
      credits = Number(splitMatch[2]);
      tail = splitMatch[3] ?? '';
    }

    // Reject bogus rows whose parsed name has no real letters (e.g. "1")
    if (!/[A-Za-zÀ-ỹ]{2,}/.test(courseName)) continue;
    if (!Number.isFinite(credits) || credits < 0 || credits > 20) continue;

    // Extract prerequisite/corequisite course codes or >=120TC from tail
    const relatedCodes = [...tail.matchAll(/\b([A-Z]{2}\d{3}[A-Z0-9]*)\b/g)].map((m) => m[1]!);
    const creditGate = tail.match(/≥\s*\d+\s*TC/i)?.[0];
    const prereqs = [...relatedCodes, ...(creditGate ? [creditGate.replace(/\s+/g, '')] : [])];

    const academicYear = cohortStartYear + currentYearOffset;
    const isCondition = isConditionByName(courseName);

    plan.push({
      academicYear,
      term: currentTerm,
      courseCode: code,
      courseName,
      credits,
      isCondition,
    });

    if (!coursesMap.has(code)) {
      coursesMap.set(code, {
        code,
        name: courseName,
        credits,
        isCondition,
        ...(prereqs.length > 0 ? { prerequisites: prereqs } : {}),
      });
    }
  }

  if (plan.length === 0) {
    throw new Error('Không trích xuất được học phần nào từ file PDF. Kiểm tra lại file PDF kế hoạch học tập CTU.');
  }

  const courses = [...coursesMap.values()];
  const computedTotal = totalCreditsRequired || plan.reduce((s, p) => s + p.credits, 0);

  return {
    programName,
    totalCreditsRequired: computedTotal,
    plan,
    curriculum: {
      program: programName,
      totalCreditsRequired: computedTotal,
      groups: [
        {
          id: 'all-pdf',
          name: 'Toàn bộ học phần theo Kế hoạch học tập PDF',
          requiredCredits: computedTotal,
          courseCodes: courses.map((c) => c.code),
        },
      ],
      courses,
    },
  };
}
