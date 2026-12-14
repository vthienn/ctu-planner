import { formatTermLabel, type TermRef } from '@ctu-planner/schema';

export interface ForecastInput {
  earnedCredits: number;
  requiredCredits: number;
  creditsPerTerm: number;
  currentTerm: TermRef;
}

export interface ForecastResult {
  remainingCredits: number;
  termsNeeded: number;
  estimatedGraduationTerm: TermRef;
  estimatedLabel: string;
  assumptions: string[];
}

/**
 * CTU runs 3 regular semesters per academic year (HK1 -> HK2 -> HK3 -> HK1 next year).
 */
function advanceTerm(ref: TermRef): TermRef {
  if (ref.term === 1) return { academicYear: ref.academicYear, term: 2 };
  if (ref.term === 2) return { academicYear: ref.academicYear, term: 3 };
  return { academicYear: ref.academicYear + 1, term: 1 };
}

export function forecastGraduation(input: ForecastInput): ForecastResult {
  const remainingCredits = Math.max(0, input.requiredCredits - input.earnedCredits);
  const pace = Math.max(1, input.creditsPerTerm);

  if (remainingCredits === 0) {
    return {
      remainingCredits: 0,
      termsNeeded: 0,
      estimatedGraduationTerm: input.currentTerm,
      estimatedLabel: formatTermLabel(input.currentTerm),
      assumptions: ['Đã hoàn thành đủ số tín chỉ yêu cầu.'],
    };
  }

  let cursor = input.currentTerm;
  let left = remainingCredits;
  let termsNeeded = 0;

  while (left > 0 && termsNeeded < 40) {
    cursor = advanceTerm(cursor);
    termsNeeded++;
    left -= pace;
  }

  const assumptions = [
    `Tốc độ giả định: ${pace} tín chỉ mỗi học kỳ (3 học kỳ/năm)`,
    'Giả định không rớt môn và các học phần mở đúng kế hoạch',
  ];

  return {
    remainingCredits,
    termsNeeded,
    estimatedGraduationTerm: cursor,
    estimatedLabel: formatTermLabel(cursor),
    assumptions,
  };
}
