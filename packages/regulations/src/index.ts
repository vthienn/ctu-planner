import type { LetterGrade } from '@ctu-planner/schema';
import defaultRegulationsJson from './regulations.v1.json' with { type: 'json' };

export interface GradeBand {
  min: number;
  letter: LetterGrade;
  gpa4: number;
}

export interface ClassificationBand {
  minGpa4: number;
  name: string;
  nameEn: string;
}

export interface GpaRules {
  excludePrefixes: string[];
  includeConditionCoursesInTermGpa: boolean;
  includeConditionCoursesInCumulativeGpa: boolean;
  conditionMarker: string;
  rounding: 'half-up-2dp';
  retakePolicy: 'latest' | 'highest';
  allowInProgressPrereq: boolean;
}

export interface CreditLimits {
  min: number | null;
  max: number | null;
  summerMax: number | null;
}

export interface RegulationsConfig {
  version: string;
  verified: boolean;
  grading: GradeBand[];
  passMin10: number;
  classification: ClassificationBand[];
  gpaRules: GpaRules;
  creditLimits: CreditLimits;
}

export const DEFAULT_REGULATIONS: RegulationsConfig = defaultRegulationsJson as RegulationsConfig;

/**
 * Half-up rounding to 2 decimal places avoiding IEEE 754 binary precision errors (e.g. 3.375 -> 3.38, 1.005 -> 1.01).
 */
export function roundHalfUp2(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.floor(value * 100 + 0.5 + 1e-9) / 100;
}

export function score10ToBand(score10: number, config: RegulationsConfig = DEFAULT_REGULATIONS): GradeBand {
  const clamped = Math.max(0, Math.min(10, Math.round(score10 * 10) / 10));
  for (const band of config.grading) {
    if (clamped >= band.min) return band;
  }
  return config.grading[config.grading.length - 1]!;
}

export function score10ToLetter(score10: number, config: RegulationsConfig = DEFAULT_REGULATIONS): LetterGrade {
  return score10ToBand(score10, config).letter;
}

export function letterToGpa4(letter: LetterGrade, config: RegulationsConfig = DEFAULT_REGULATIONS): number {
  const band = config.grading.find((b) => b.letter === letter);
  return band ? band.gpa4 : 0;
}

export function classifyGpa4(
  gpa4: number,
  config: RegulationsConfig = DEFAULT_REGULATIONS
): ClassificationBand {
  const rounded = roundHalfUp2(gpa4);
  for (const band of config.classification) {
    if (rounded >= band.minGpa4) return band;
  }
  return config.classification[config.classification.length - 1]!;
}

export function isPhysicalEducation(courseCode: string, config: RegulationsConfig = DEFAULT_REGULATIONS): boolean {
  const upper = courseCode.trim().toUpperCase();
  return config.gpaRules.excludePrefixes.some((prefix) => upper.startsWith(prefix.toUpperCase()));
}

export function isConditionByName(courseName: string): boolean {
  return /\(\*\)\s*$/.test(courseName.trim());
}

export function mergeRegulations(
  override?: Partial<RegulationsConfig>
): RegulationsConfig {
  if (!override) return DEFAULT_REGULATIONS;
  return {
    ...DEFAULT_REGULATIONS,
    ...override,
    gpaRules: { ...DEFAULT_REGULATIONS.gpaRules, ...(override.gpaRules ?? {}) },
    creditLimits: { ...DEFAULT_REGULATIONS.creditLimits, ...(override.creditLimits ?? {}) },
  };
}
