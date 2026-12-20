import {
  compareTermRef,
  termKey,
  type Enrollment,
  type LetterGrade,
  type SpecialGrade,
  type TermResult,
} from '@ctu-planner/schema';
import {
  DEFAULT_REGULATIONS,
  classifyGpa4,
  isConditionByName,
  isPhysicalEducation,
  letterToGpa4,
  roundHalfUp2,
  score10ToLetter,
  type RegulationsConfig,
} from '@ctu-planner/regulations';

export interface WhatIfOverride {
  letter?: LetterGrade;
  score10?: number;
}

export type WhatIfMap = Record<string, WhatIfOverride>; // key: `${termKey}:${courseCode}` or courseCode

export interface CourseGpaItem {
  courseCode: string;
  courseName: string;
  credits: number;
  isCondition: boolean;
  isPhysicalEd: boolean;
  letter?: LetterGrade;
  specialGrade?: SpecialGrade;
  score10?: number;
  gpa4?: number;
  isSimulated: boolean;
  includedInTermGpa: boolean;
  includedInCumulativeGpa: boolean;
  passed: boolean;
}

export interface DiscrepancyWarning {
  field: 'termGpa4' | 'cumulativeGpa4' | 'totalEarnedCredits';
  computed: number;
  official: number;
  diff: number;
  reasonHint: string;
}

export interface TermGpaReport {
  termKey: string;
  academicYear: number;
  term: 1 | 2 | 3;
  isOfficialFinalized: boolean;
  isProvisional: boolean;
  registeredCredits: number;
  termGpaCredits: number;
  termGpa4: number;
  earnedTermCredits: number;
  cumulativeGpaCredits: number;
  cumulativeGpa4: number;
  totalEarnedCredits: number;
  items: CourseGpaItem[];
  official?: TermResult['official'];
  discrepancies: DiscrepancyWarning[];
}

export interface GpaReport {
  terms: TermGpaReport[];
  cumulativeGpa4: number;
  cumulativeGpaCredits: number;
  totalEarnedCredits: number;
  classification: { name: string; nameEn: string; minGpa4: number };
  hasSimulation: boolean;
  simulatedCount: number;
  discrepancies: Array<{ termKey: string; warnings: DiscrepancyWarning[] }>;
}

function resolveEnrollmentGrade(
  e: Enrollment,
  tKey: string,
  whatIf: WhatIfMap | undefined,
  config: RegulationsConfig
): { letter?: LetterGrade; score10?: number; isSimulated: boolean } {
  if (e.letter) {
    return { letter: e.letter, score10: e.score10, isSimulated: false };
  }
  if (e.specialGrade === 'M' || e.specialGrade === 'W') {
    return { isSimulated: false };
  }
  if (typeof e.score10 === 'number') {
    return { letter: score10ToLetter(e.score10, config), score10: e.score10, isSimulated: false };
  }
  const sim = whatIf?.[`${tKey}:${e.courseCode}`] ?? whatIf?.[e.courseCode];
  if (sim) {
    if (sim.letter) {
      return { letter: sim.letter, score10: sim.score10, isSimulated: true };
    }
    if (typeof sim.score10 === 'number') {
      return { letter: score10ToLetter(sim.score10, config), score10: sim.score10, isSimulated: true };
    }
  }
  return { isSimulated: false };
}

export function computeGpaReport(
  terms: TermResult[],
  options?: {
    whatIf?: WhatIfMap;
    config?: RegulationsConfig;
  }
): GpaReport {
  const config = options?.config ?? DEFAULT_REGULATIONS;
  const whatIf = options?.whatIf;
  const sorted = [...terms].sort(compareTermRef);

  // Track latest (or highest) graded attempt per courseCode for cumulative GPA
  const cumulativeByCourse = new Map<
    string,
    {
      courseCode: string;
      credits: number;
      gpa4: number;
      letter?: LetterGrade;
      isExempted: boolean;
      isCondition: boolean;
      isPhysicalEd: boolean;
      passed: boolean;
    }
  >();

  let simulatedCount = 0;
  const termReports: TermGpaReport[] = [];
  const allDiscrepancies: Array<{ termKey: string; warnings: DiscrepancyWarning[] }> = [];

  for (const term of sorted) {
    const tKey = termKey(term);
    let registeredCredits = 0;
    let termWeightedSum = 0;
    let termGpaCredits = 0;
    let earnedTermCredits = 0;
    const items: CourseGpaItem[] = [];

    for (const e of term.enrollments) {
      const isCondition = e.isCondition || isConditionByName(e.courseName);
      const isPhysicalEd = isPhysicalEducation(e.courseCode, config);
      const resolved = resolveEnrollmentGrade(e, tKey, whatIf, config);
      if (resolved.isSimulated) simulatedCount++;

      const hasGrade = resolved.letter !== undefined;
      const isExempted = !hasGrade && e.specialGrade === 'M';
      const gpa4 = hasGrade ? letterToGpa4(resolved.letter!, config) : undefined;
      const passed = isExempted || (hasGrade && resolved.letter !== 'F');

      if (e.credits > 0 && e.specialGrade !== 'W') {
        registeredCredits += e.credits;
      }

      const includedInTermGpa =
        hasGrade &&
        e.credits > 0 &&
        !isPhysicalEd &&
        (config.gpaRules.includeConditionCoursesInTermGpa || !isCondition);

      const includedInCumulativeGpa =
        hasGrade &&
        passed &&
        e.credits > 0 &&
        !isPhysicalEd &&
        (config.gpaRules.includeConditionCoursesInCumulativeGpa || !isCondition);

      if (includedInTermGpa && gpa4 !== undefined) {
        termWeightedSum += gpa4 * e.credits;
        termGpaCredits += e.credits;
      }

      if (passed && e.credits > 0) {
        earnedTermCredits += e.credits;
      }

      if ((hasGrade || isExempted) && e.credits > 0) {
        const existing = cumulativeByCourse.get(e.courseCode);
        const candidate = {
          courseCode: e.courseCode,
          credits: e.credits,
          gpa4: gpa4 ?? 0,
          letter: resolved.letter,
          isExempted,
          isCondition,
          isPhysicalEd,
          passed,
        };
        if (!existing) {
          cumulativeByCourse.set(e.courseCode, candidate);
        } else if (isExempted && !existing.passed) {
          cumulativeByCourse.set(e.courseCode, candidate);
        } else if (!isExempted && existing.isExempted) {
          cumulativeByCourse.set(e.courseCode, candidate);
        } else if (config.gpaRules.retakePolicy === 'highest') {
          if (candidate.gpa4 >= existing.gpa4) {
            cumulativeByCourse.set(e.courseCode, candidate);
          }
        } else {
          // latest
          cumulativeByCourse.set(e.courseCode, candidate);
        }
      }

      items.push({
        courseCode: e.courseCode,
        courseName: e.courseName,
        credits: e.credits,
        isCondition,
        isPhysicalEd,
        letter: resolved.letter,
        specialGrade: e.specialGrade,
        score10: resolved.score10,
        gpa4,
        isSimulated: resolved.isSimulated,
        includedInTermGpa,
        includedInCumulativeGpa,
        passed,
      });
    }

    const termGpa4 = termGpaCredits > 0 ? roundHalfUp2(termWeightedSum / termGpaCredits) : 0;

    // Cumulative up to this term
    let cumWeightedSum = 0;
    let cumGpaCredits = 0;
    let totalEarnedCredits = 0;
    for (const entry of cumulativeByCourse.values()) {
      if (entry.passed) {
        totalEarnedCredits += entry.credits;
      }
      if (
        entry.passed &&
        !entry.isExempted &&
        !entry.isPhysicalEd &&
        (config.gpaRules.includeConditionCoursesInCumulativeGpa || !entry.isCondition)
      ) {
        cumWeightedSum += entry.gpa4 * entry.credits;
        cumGpaCredits += entry.credits;
      }
    }
    const cumulativeGpa4 = cumGpaCredits > 0 ? roundHalfUp2(cumWeightedSum / cumGpaCredits) : 0;

    const isOfficialFinalized = term.official !== undefined;
    const hasUngraded = items.some(
      (i) => i.credits > 0 && i.letter === undefined && i.specialGrade !== 'M' && i.specialGrade !== 'W'
    );
    const isProvisional = !isOfficialFinalized || hasUngraded || items.some((i) => i.isSimulated);

    const discrepancies: DiscrepancyWarning[] = [];
    if (term.official && !items.some((i) => i.isSimulated)) {
      const termDiff = Math.abs(termGpa4 - term.official.termGpa4);
      if (termDiff > 0.01) {
        discrepancies.push({
          field: 'termGpa4',
          computed: termGpa4,
          official: term.official.termGpa4,
          diff: roundHalfUp2(termDiff),
          reasonHint: 'Có thể do học phần điều kiện, GDTC hoặc quy tắc làm tròn khác.',
        });
      }
      const cumDiff = Math.abs(cumulativeGpa4 - term.official.cumulativeGpa4);
      if (cumDiff > 0.01) {
        discrepancies.push({
          field: 'cumulativeGpa4',
          computed: cumulativeGpa4,
          official: term.official.cumulativeGpa4,
          diff: roundHalfUp2(cumDiff),
          reasonHint: 'Có thể do học phần (*) hoặc môn học lại/cải thiện.',
        });
      }
      if (totalEarnedCredits !== term.official.totalEarnedCredits) {
        discrepancies.push({
          field: 'totalEarnedCredits',
          computed: totalEarnedCredits,
          official: term.official.totalEarnedCredits,
          diff: Math.abs(totalEarnedCredits - term.official.totalEarnedCredits),
          reasonHint: 'Số tín chỉ tích lũy khác số công bố của trường (kiểm tra học phần điều kiện hoặc miễn học).',
        });
      }
    }

    if (discrepancies.length > 0) {
      allDiscrepancies.push({ termKey: tKey, warnings: discrepancies });
    }

    termReports.push({
      termKey: tKey,
      academicYear: term.academicYear,
      term: term.term,
      isOfficialFinalized,
      isProvisional,
      registeredCredits,
      termGpaCredits,
      termGpa4,
      earnedTermCredits,
      cumulativeGpaCredits: cumGpaCredits,
      cumulativeGpa4,
      totalEarnedCredits,
      items,
      official: term.official,
      discrepancies,
    });
  }

  const last = termReports[termReports.length - 1];
  const finalCumGpa = last?.cumulativeGpa4 ?? 0;
  const finalCumCredits = last?.cumulativeGpaCredits ?? 0;
  const finalEarned = last?.totalEarnedCredits ?? 0;

  return {
    terms: termReports,
    cumulativeGpa4: finalCumGpa,
    cumulativeGpaCredits: finalCumCredits,
    totalEarnedCredits: finalEarned,
    classification: classifyGpa4(finalCumGpa, config),
    hasSimulation: simulatedCount > 0,
    simulatedCount,
    discrepancies: allDiscrepancies,
  };
}
