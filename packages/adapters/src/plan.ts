import type { PlanEntry, TermNumber } from '@ctu-planner/schema';
import { isConditionByName } from '@ctu-planner/regulations';
import { cleanText, isLoginPageHtml, parseDocument, parseNonNegIntLoose } from './dom.js';

export const PLAN_ADAPTER_VERSION = '1.0.1';

export function parsePlanHtml(html: string): PlanEntry[] {
  if (isLoginPageHtml(html)) {
    throw new Error('AUTH_REQUIRED');
  }
  const doc = parseDocument(html);
  const rows = Array.from(doc.querySelectorAll('tr'));
  const entries: PlanEntry[] = [];

  for (const tr of rows) {
    const cells = Array.from(tr.querySelectorAll('td')).map((td) => cleanText(td.textContent));
    if (cells.length < 6) continue;
    const stt = Number(cells[0]);
    if (!Number.isInteger(stt) || stt <= 0) continue;

    const courseCode = cells[1]!.toUpperCase();
    const courseName = cells[2]!;
    const credits = parseNonNegIntLoose(cells[3]);
    const yearMatch = cells[4]!.match(/(\d{4})\s*-\s*(\d{4})/);
    const termNum = Number(cells[5]);

    if (!courseCode || !courseName || credits === undefined || !yearMatch) continue;
    if (termNum !== 1 && termNum !== 2 && termNum !== 3) continue;

    entries.push({
      academicYear: Number(yearMatch[1]),
      term: termNum as TermNumber,
      courseCode,
      courseName,
      credits,
      isCondition: isConditionByName(courseName),
    });
  }

  if (entries.length === 0) {
    throw new Error('PLAN_PARSE_FAILED: Không tìm thấy bảng Kế hoạch học tập');
  }

  return entries;
}
