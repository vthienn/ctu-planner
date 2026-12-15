import type { LetterGrade } from '@ctu-planner/schema';
import { DEFAULT_REGULATIONS, score10ToBand, type RegulationsConfig } from '@ctu-planner/regulations';

export interface ScoreComponent {
  id: string;
  name: string;
  weight: number; // percentage 0..100
  score?: number; // 0..10, undefined means not yet taken (e.g. final exam)
  isFinal?: boolean;
}

export const COMPONENT_PRESETS: ReadonlyArray<{
  id: string;
  label: string;
  components: Array<{ id: string; name: string; weight: number; isFinal?: boolean }>;
}> = [
  {
    id: '30-70',
    label: '30% Quá trình / 70% Cuối kỳ',
    components: [
      { id: 'mid', name: 'Quá trình / Giữa kỳ', weight: 30 },
      { id: 'final', name: 'Cuối kỳ', weight: 70, isFinal: true },
    ],
  },
  {
    id: '50-50',
    label: '50% Quá trình / 50% Cuối kỳ',
    components: [
      { id: 'mid', name: 'Quá trình / Giữa kỳ', weight: 50 },
      { id: 'final', name: 'Cuối kỳ', weight: 50, isFinal: true },
    ],
  },
  {
    id: '20-20-60',
    label: '20% Chuyên cần / 20% Giữa kỳ / 60% Cuối kỳ',
    components: [
      { id: 'att', name: 'Chuyên cần', weight: 20 },
      { id: 'mid', name: 'Giữa kỳ', weight: 20 },
      { id: 'final', name: 'Cuối kỳ', weight: 60, isFinal: true },
    ],
  },
  {
    id: '10-30-60',
    label: '10% Chuyên cần / 30% Giữa kỳ / 60% Cuối kỳ',
    components: [
      { id: 'att', name: 'Chuyên cần', weight: 10 },
      { id: 'mid', name: 'Giữa kỳ', weight: 30 },
      { id: 'final', name: 'Cuối kỳ', weight: 60, isFinal: true },
    ],
  },
];

export interface ComponentCalculation {
  validWeights: boolean;
  totalWeight: number;
  earnedWeightedScore: number;
  remainingWeight: number;
  maxPossibleScore10: number;
  currentProjectedLetter?: LetterGrade;
  targets: Array<{
    letter: LetterGrade;
    minScore10: number;
    requiredRemainingScore: number;
    feasible: boolean;
  }>;
}

export function calculateComponentScores(
  components: ScoreComponent[],
  config: RegulationsConfig = DEFAULT_REGULATIONS
): ComponentCalculation {
  const totalWeight = components.reduce((s, c) => s + c.weight, 0);
  const validWeights = Math.abs(totalWeight - 100) < 0.01;

  let earnedWeightedScore = 0;
  let remainingWeight = 0;

  for (const c of components) {
    if (typeof c.score === 'number' && Number.isFinite(c.score)) {
      earnedWeightedScore += (Math.max(0, Math.min(10, c.score)) * c.weight) / 100;
    } else {
      remainingWeight += c.weight;
    }
  }

  const maxPossibleScore10 = Math.round((earnedWeightedScore + (10 * remainingWeight) / 100) * 10) / 10;
  const currentProjectedLetter =
    remainingWeight === 0 && validWeights ? score10ToBand(earnedWeightedScore, config).letter : undefined;

  const targets = config.grading
    .filter((b) => b.letter !== 'F')
    .map((band) => {
      if (remainingWeight <= 0) {
        return {
          letter: band.letter,
          minScore10: band.min,
          requiredRemainingScore: 0,
          feasible: earnedWeightedScore + 1e-9 >= band.min,
        };
      }
      const raw = ((band.min - earnedWeightedScore) * 100) / remainingWeight;
      const clamped = Math.max(0, Math.ceil(raw * 10 - 1e-9) / 10);
      return {
        letter: band.letter,
        minScore10: band.min,
        requiredRemainingScore: clamped,
        feasible: raw <= 10 + 1e-9,
      };
    });

  return {
    validWeights,
    totalWeight,
    earnedWeightedScore: Math.round(earnedWeightedScore * 100) / 100,
    remainingWeight,
    maxPossibleScore10,
    currentProjectedLetter,
    targets,
  };
}
