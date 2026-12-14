import type { LetterGrade, TermResult } from '@ctu-planner/schema';
import {
  DEFAULT_REGULATIONS,
  isConditionByName,
  isPhysicalEducation,
  roundHalfUp2,
  type RegulationsConfig,
} from '@ctu-planner/regulations';

export interface TargetGpaInput {
  currentGpa4: number;
  currentGpaCredits: number;
  remainingGpaCredits: number;
  targetGpa4: number;
  remainingCourses?: Array<{ courseCode: string; courseName: string; credits: number }>;
  config?: RegulationsConfig;
}

export interface TargetCourseSuggestion {
  courseCode: string;
  courseName: string;
  credits: number;
  suggestedLetter: LetterGrade;
  suggestedGpa4: number;
}

export interface TargetGpaResult {
  feasible: boolean;
  requiredGpa4: number;
  maxPossibleGpa4: number;
  currentPoints: number;
  totalCreditsAfter: number;
  suggestions: TargetCourseSuggestion[];
}

export function computeTargetGpa(input: TargetGpaInput): TargetGpaResult {
  const config = input.config ?? DEFAULT_REGULATIONS;
  const currentPoints = input.currentGpa4 * input.currentGpaCredits;
  const totalCreditsAfter = input.currentGpaCredits + input.remainingGpaCredits;

  if (input.remainingGpaCredits <= 0) {
    const feasible = input.currentGpa4 >= input.targetGpa4;
    return {
      feasible,
      requiredGpa4: 0,
      maxPossibleGpa4: roundHalfUp2(input.currentGpa4),
      currentPoints,
      totalCreditsAfter,
      suggestions: [],
    };
  }

  const maxPossibleGpa4 = roundHalfUp2((currentPoints + input.remainingGpaCredits * 4.0) / totalCreditsAfter);
  const neededPoints = input.targetGpa4 * totalCreditsAfter - currentPoints;
  const rawRequired = neededPoints / input.remainingGpaCredits;
  const requiredGpa4 = Math.max(0, roundHalfUp2(rawRequired));
  const feasible = rawRequired <= 4.0 + 1e-9;

  // Suggest grade distribution across remainingCourses (minimal grades meeting neededPoints)
  const suggestions: TargetCourseSuggestion[] = [];
  if (input.remainingCourses && input.remainingCourses.length > 0) {
    const ascendingBands = [...config.grading].sort((a, b) => a.gpa4 - b.gpa4);
    const passingBands = ascendingBands.filter((b) => b.gpa4 >= 1.0);
    // Pick base band >= rawRequired
    const baseBand =
      passingBands.find((b) => b.gpa4 >= rawRequired) ?? passingBands[passingBands.length - 1]!;

    // Start everyone at baseBand, then try stepping down lower-credit courses if still >= target
    const working = input.remainingCourses.map((c) => ({
      ...c,
      bandIndex: passingBands.findIndex((b) => b.letter === baseBand.letter),
    }));

    if (feasible) {
      for (let i = 0; i < working.length; i++) {
        const item = working[i]!;
        while (item.bandIndex > 0) {
          const nextIdx = item.bandIndex - 1;
          const totalSimulatedPoints =
            currentPoints +
            working.reduce((acc, w, idx) => {
              const b = passingBands[idx === i ? nextIdx : w.bandIndex]!;
              return acc + b.gpa4 * w.credits;
            }, 0);
          if (roundHalfUp2(totalSimulatedPoints / totalCreditsAfter) >= input.targetGpa4) {
            item.bandIndex = nextIdx;
          } else {
            break;
          }
        }
      }
    }

    for (const w of working) {
      const band = passingBands[w.bandIndex]!;
      suggestions.push({
        courseCode: w.courseCode,
        courseName: w.courseName,
        credits: w.credits,
        suggestedLetter: band.letter,
        suggestedGpa4: band.gpa4,
      });
    }
  }

  return {
    feasible,
    requiredGpa4,
    maxPossibleGpa4,
    currentPoints,
    totalCreditsAfter,
    suggestions,
  };
}

export interface LetterCreditRow {
  letter: LetterGrade;
  gpa4: number;
  earnedCredits: number;
  courseCount: number;
}

/**
 * Summarizes earned credits per letter grade, strictly excluding (*) condition courses and GDTC.
 */
export function computeEarnedLetterCreditSummary(
  terms: TermResult[],
  config: RegulationsConfig = DEFAULT_REGULATIONS
): LetterCreditRow[] {
  const latestByCode = new Map<string, { letter: LetterGrade; credits: number }>();
  for (const t of terms) {
    for (const e of t.enrollments) {
      if (e.credits <= 0 || !e.letter) continue;
      const isCond = e.isCondition || isConditionByName(e.courseName);
      if (isCond || isPhysicalEducation(e.courseCode, config)) continue;
      latestByCode.set(e.courseCode, { letter: e.letter, credits: e.credits });
    }
  }

  return config.grading.map((band) => {
    let earnedCredits = 0;
    let courseCount = 0;
    for (const entry of latestByCode.values()) {
      if (entry.letter === band.letter) {
        earnedCredits += entry.credits;
        courseCount++;
      }
    }
    return {
      letter: band.letter,
      gpa4: band.gpa4,
      earnedCredits,
      courseCount,
    };
  });
}

export interface CreditMixOption {
  id: string;
  label: string;
  breakdown: Partial<Record<LetterGrade, number>>; // letter -> credits needed
  projectedGpa4: number;
  summaryText: string;
}

/**
 * Computes 2-3 clean credit-mix plans (e.g. A + B+, A + B, or custom A credits slider)
 * to reach targetGpa4 over remainingGpaCredits.
 */
export function computeTargetCreditMixOptions(params: {
  currentGpa4: number;
  currentGpaCredits: number;
  remainingGpaCredits: number;
  targetGpa4: number;
  customACredits?: number;
}): {
  feasible: boolean;
  minACreditsWithBPlus: number;
  options: CreditMixOption[];
  customPlan?: CreditMixOption;
} {
  const { currentGpa4, currentGpaCredits, remainingGpaCredits, targetGpa4, customACredits } = params;
  const currentPoints = currentGpa4 * currentGpaCredits;
  const totalCredits = currentGpaCredits + remainingGpaCredits;
  if (remainingGpaCredits <= 0) {
    return { feasible: currentGpa4 >= targetGpa4, minACreditsWithBPlus: 0, options: [] };
  }

  // Exact point threshold so roundHalfUp2((currentPoints + added) / totalCredits) >= targetGpa4
  const targetPoints = (targetGpa4 - 0.00499) * totalCredits;
  const neededPoints = Math.max(0, targetPoints - currentPoints);
  if (neededPoints > remainingGpaCredits * 4.0 + 1e-6) {
    return { feasible: false, minACreditsWithBPlus: remainingGpaCredits, options: [] };
  }

  const solveTwoGrade = (highGpa: number, lowGpa: number): { high: number; low: number } | null => {
    if (remainingGpaCredits * highGpa + 1e-6 < neededPoints) return null;
    if (remainingGpaCredits * lowGpa >= neededPoints - 1e-6) {
      return { high: 0, low: remainingGpaCredits };
    }
    const high = Math.min(
      remainingGpaCredits,
      Math.max(0, Math.ceil((neededPoints - remainingGpaCredits * lowGpa) / (highGpa - lowGpa) - 1e-9))
    );
    return { high, low: remainingGpaCredits - high };
  };

  const options: CreditMixOption[] = [];

  // Option 1: Minimal A + B+
  const abPlus = solveTwoGrade(4.0, 3.5);
  if (abPlus) {
    const gpa = roundHalfUp2((currentPoints + abPlus.high * 4.0 + abPlus.low * 3.5) / totalCredits);
    const parts: string[] = [];
    if (abPlus.high > 0) parts.push(`${abPlus.high} TC A`);
    if (abPlus.low > 0) parts.push(`${abPlus.low} TC B+`);
    options.push({
      id: 'a-bplus',
      label: 'Ít điểm A nhất (A & B+)',
      breakdown: { ...(abPlus.high > 0 ? { A: abPlus.high } : {}), ...(abPlus.low > 0 ? { 'B+': abPlus.low } : {}) },
      projectedGpa4: gpa,
      summaryText: `Cần ${parts.join(' và ')} để đạt ${gpa.toFixed(2)}`,
    });
  }

  // Option 2: A + B
  const ab = solveTwoGrade(4.0, 3.0);
  if (ab && ab.low > 0) {
    const gpa = roundHalfUp2((currentPoints + ab.high * 4.0 + ab.low * 3.0) / totalCredits);
    const parts: string[] = [];
    if (ab.high > 0) parts.push(`${ab.high} TC A`);
    if (ab.low > 0) parts.push(`${ab.low} TC B`);
    options.push({
      id: 'a-b',
      label: 'Cân bằng (A & B)',
      breakdown: { ...(ab.high > 0 ? { A: ab.high } : {}), ...(ab.low > 0 ? { B: ab.low } : {}) },
      projectedGpa4: gpa,
      summaryText: `Cần ${parts.join(' và ')} để đạt ${gpa.toFixed(2)}`,
    });
  }

  // Option 3: B+ + B (when target allows 0 A)
  const bPlusB = solveTwoGrade(3.5, 3.0);
  if (bPlusB && bPlusB.high < remainingGpaCredits) {
    const gpa = roundHalfUp2((currentPoints + bPlusB.high * 3.5 + bPlusB.low * 3.0) / totalCredits);
    const parts: string[] = [];
    if (bPlusB.high > 0) parts.push(`${bPlusB.high} TC B+`);
    if (bPlusB.low > 0) parts.push(`${bPlusB.low} TC B`);
    options.push({
      id: 'bplus-b',
      label: 'Không cần điểm A (B+ & B)',
      breakdown: { ...(bPlusB.high > 0 ? { 'B+': bPlusB.high } : {}), ...(bPlusB.low > 0 ? { B: bPlusB.low } : {}) },
      projectedGpa4: gpa,
      summaryText: `Cần ${parts.join(' và ')} để đạt ${gpa.toFixed(2)}`,
    });
  }

  // Custom slider: user chooses exact number of A credits -> compute minimal required grade for the rest
  let customPlan: CreditMixOption | undefined;
  if (typeof customACredits === 'number') {
    const aCreds = Math.max(0, Math.min(remainingGpaCredits, Math.round(customACredits)));
    const restCreds = remainingGpaCredits - aCreds;
    if (restCreds === 0) {
      const gpa = roundHalfUp2((currentPoints + aCreds * 4.0) / totalCredits);
      customPlan = {
        id: 'custom',
        label: 'Tùy chỉnh',
        breakdown: { A: aCreds },
        projectedGpa4: gpa,
        summaryText: `Toàn bộ ${aCreds} TC đạt A → GPA đạt ${gpa.toFixed(2)}`,
      };
    } else {
      const restNeeded = Math.max(0, neededPoints - aCreds * 4.0);
      const avgRest = restNeeded / restCreds;
      const pairs: Array<[LetterGrade, number, LetterGrade, number]> = [
        ['B+', 3.5, 'B', 3.0],
        ['B', 3.0, 'C+', 2.5],
        ['C+', 2.5, 'C', 2.0],
        ['C', 2.0, 'D+', 1.5],
        ['D+', 1.5, 'D', 1.0],
      ];
      if (avgRest > 3.5 + 1e-6) {
        // Not enough A credits — show shortfall
        const gpa = roundHalfUp2((currentPoints + aCreds * 4.0 + restCreds * 3.5) / totalCredits);
        customPlan = {
          id: 'custom',
          label: 'Tùy chỉnh',
          breakdown: { A: aCreds, 'B+': restCreds },
          projectedGpa4: gpa,
          summaryText: `${aCreds} TC A + ${restCreds} TC B+ chỉ đạt ${gpa.toFixed(2)} (cần tối thiểu ${abPlus?.high ?? remainingGpaCredits} TC A)`,
        };
      } else {
        let picked = pairs[pairs.length - 1]!;
        for (const p of pairs) {
          if (avgRest >= p[3] - 1e-6) {
            picked = p;
            break;
          }
        }
        const [hiL, hiV, loL, loV] = picked;
        const hiCount = Math.min(
          restCreds,
          Math.max(0, Math.ceil((restNeeded - restCreds * loV) / (hiV - loV) - 1e-9))
        );
        const loCount = restCreds - hiCount;
        const gpa = roundHalfUp2((currentPoints + aCreds * 4.0 + hiCount * hiV + loCount * loV) / totalCredits);
        const breakdown: Partial<Record<LetterGrade, number>> = {};
        if (aCreds > 0) breakdown.A = aCreds;
        if (hiCount > 0) breakdown[hiL] = hiCount;
        if (loCount > 0) breakdown[loL] = loCount;
        const parts = Object.entries(breakdown).map(([l, c]) => `${c} TC ${l}`);
        customPlan = {
          id: 'custom',
          label: 'Tùy chỉnh',
          breakdown,
          projectedGpa4: gpa,
          summaryText: `Cần ${parts.join(', ')} → GPA đạt ${gpa.toFixed(2)}`,
        };
      }
    }
  }

  return {
    feasible: true,
    minACreditsWithBPlus: abPlus?.high ?? 0,
    options,
    customPlan,
  };
}
