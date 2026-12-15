import { describe, expect, it } from 'vitest';
import { calculateComponentScores } from './components.js';
import { forecastGraduation } from './forecast.js';
import { generateIcsCalendar } from './ics.js';
import { checkPrerequisites, detectPrereqCycles } from './prereq.js';
import { buildRoadmap } from './roadmap.js';
import { computeProgressReport } from './progress.js';
import {
  computeEarnedLetterCreditSummary,
  computeTargetCreditMixOptions,
  computeTargetGpa,
} from './target.js';

describe('domain/target, components, prereq, progress, forecast, ics', () => {
  it('computes target GPA feasibility and max possible GPA', () => {
    const ok = computeTargetGpa({
      currentGpa4: 3.38,
      currentGpaCredits: 20,
      remainingGpaCredits: 30,
      targetGpa4: 3.6,
    });
    expect(ok.feasible).toBe(true);
    expect(ok.requiredGpa4).toBe(3.75);

    const impossible = computeTargetGpa({
      currentGpa4: 2.5,
      currentGpaCredits: 100,
      remainingGpaCredits: 20,
      targetGpa4: 3.6,
    });
    expect(impossible.feasible).toBe(false);
    expect(impossible.maxPossibleGpa4).toBe(2.75);

    const mix = computeTargetCreditMixOptions({
      currentGpa4: 3.38,
      currentGpaCredits: 20,
      remainingGpaCredits: 40,
      targetGpa4: 3.6,
      customACredits: 25,
    });
    expect(mix.feasible).toBe(true);
    expect(mix.options.length).toBeGreaterThanOrEqual(2);
    expect(mix.customPlan?.projectedGpa4).toBeGreaterThanOrEqual(3.6);

    const summary = computeEarnedLetterCreditSummary([
      {
        academicYear: 2025,
        term: 3,
        enrollments: [
          { courseCode: 'CT051H', courseName: 'Vi - Tích phân', credits: 4, groupCode: 'M02', isCondition: false, letter: 'A' },
          { courseCode: 'QP010E', courseName: 'GDQP 1 (*)', credits: 2, groupCode: 'A03', isCondition: true, letter: 'A' },
          { courseCode: 'TC100', courseName: 'Giáo dục thể chất 1', credits: 1, groupCode: '01', isCondition: false, letter: 'A' },
        ],
      },
    ]);
    // Only CT051H (4 TC) counted; QP010E (*) and TC100 excluded!
    expect(summary.find((r) => r.letter === 'A')?.earnedCredits).toBe(4);
    expect(summary.find((r) => r.letter === 'A')?.courseCount).toBe(1);
  });

  it('computes minimum final score from weighted components', () => {
    const calc = calculateComponentScores([
      { id: 'att', name: 'Chuyên cần', weight: 20, score: 9.0 },
      { id: 'mid', name: 'Giữa kỳ', weight: 20, score: 7.5 },
      { id: 'final', name: 'Cuối kỳ', weight: 60, isFinal: true },
    ]);
    expect(calc.validWeights).toBe(true);
    // Earned = 1.8 + 1.5 = 3.3. For A (9.0): need (9.0 - 3.3)/0.6 = 9.5
    const bandA = calc.targets.find((t) => t.letter === 'A')!;
    expect(bandA.feasible).toBe(true);
    expect(bandA.requiredRemainingScore).toBe(9.5);
  });

  it('checks prerequisites and detects cycles', () => {
    const curriculum = {
      program: 'KTPM',
      totalCreditsRequired: 150,
      groups: [],
      courses: [
        { code: 'CT054H', name: 'Lập trình căn bản A', credits: 4, isCondition: false },
        { code: 'CT177H', name: 'Cấu trúc dữ liệu', credits: 3, isCondition: false, prerequisites: ['CT054H'] },
      ],
    };
    const r1 = checkPrerequisites({
      courseCode: 'CT177H',
      curriculum,
      passedCourses: new Set(['CT054H']),
      inProgressCourses: new Set(),
      selectedInSameTerm: new Set(),
    });
    expect(r1.status).toBe('eligible');

    const r2 = checkPrerequisites({
      courseCode: 'CT177H',
      curriculum,
      passedCourses: new Set(),
      inProgressCourses: new Set(),
      selectedInSameTerm: new Set(),
    });
    expect(r2.status).toBe('missing-prereq');
    expect(r2.missingPrereqs).toEqual(['CT054H']);

    expect(
      detectPrereqCycles([
        { code: 'A', name: 'A', credits: 3, isCondition: false, prerequisites: ['B'] },
        { code: 'B', name: 'B', credits: 3, isCondition: false, prerequisites: ['A'] },
      ]).length
    ).toBeGreaterThan(0);

    // Roadmap: course in progress in current term (e.g. ML016) satisfies prereq for next term (ML018)
    const cols = buildRoadmap({
      terms: [
        {
          academicYear: 2026,
          term: 1,
          enrollments: [
            { courseCode: 'ML016', courseName: 'Kinh tế chính trị', credits: 2, groupCode: '07', isCondition: false },
          ],
        },
      ],
      plan: [
        { academicYear: 2026, term: 2, courseCode: 'ML018', courseName: 'CNXHKH', credits: 2, isCondition: false },
      ],
      curriculum: {
        program: 'KTPM',
        totalCreditsRequired: 168,
        groups: [],
        courses: [
          { code: 'ML016', name: 'Kinh tế chính trị', credits: 2, isCondition: false },
          { code: 'ML018', name: 'CNXHKH', credits: 2, isCondition: false, prerequisites: ['ML016'] },
        ],
      },
    });
    expect(cols[0]!.courses[0]!.eligibility.status).toBe('eligible');
    expect(cols[0]!.courses[0]!.eligibility.inProgressPrereqs).toEqual(['ML016']);
  });

  it('computes KHHT fallback progress and graduation forecast', () => {
    const prog = computeProgressReport({
      terms: [
        {
          academicYear: 2025,
          term: 2,
          enrollments: [
            { courseCode: 'CT005H', courseName: 'Nền tảng công nghệ số', credits: 4, groupCode: 'M05', isCondition: false, letter: 'C+' },
          ],
        },
      ],
      plan: [
        { academicYear: 2025, term: 2, courseCode: 'CT005H', courseName: 'Nền tảng công nghệ số', credits: 4, isCondition: false },
        { academicYear: 2026, term: 2, courseCode: 'CT101H', courseName: 'Toán KHMT', credits: 4, isCondition: false },
      ],
      manualTotalCredits: 150,
    });
    expect(prog.mode).toBe('khht-fallback');
    expect(prog.earnedCredits).toBe(4);
    expect(prog.requiredCredits).toBe(150);

    const fc = forecastGraduation({
      earnedCredits: 43,
      requiredCredits: 168,
      creditsPerTerm: 15,
      currentTerm: { academicYear: 2026, term: 1 },
    });
    expect(fc.remainingCredits).toBe(125);
    expect(fc.termsNeeded).toBe(9);
  });

  it('generates valid RFC 5545 .ics calendar', () => {
    const ics = generateIcsCalendar({
      semesterStartMonday: '2027-01-11',
      sections: [
        {
          academicYear: 2026,
          term: 2,
          courseCode: 'CT101H',
          courseName: 'Toán cho khoa học máy tính',
          credits: 4,
          groupCode: 'M05',
          instructor: 'TS. Lê Hoàng Nam',
          meetings: [{ weekday: 5, periods: [1, 2, 3], room: '304ATL', weeks: [1, 2] }],
        },
      ],
    });
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('SUMMARY:CT101H (M05) - Toán cho khoa học máy tính');
    expect(ics).toContain('LOCATION:304ATL');
    expect(ics).toContain('END:VCALENDAR');
  });
});
