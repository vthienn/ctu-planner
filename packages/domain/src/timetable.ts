import type { MeetingTime, Section, Weekday } from '@ctu-planner/schema';

/**
 * Parse CTU 13-character period string, e.g. "123----------" -> [1,2,3], "-----6789----" -> [6,7,8,9].
 */
export function parsePeriodString(raw: string): number[] {
  const clean = raw.trim();
  const periods: number[] = [];
  for (let i = 0; i < Math.min(clean.length, 13); i++) {
    const ch = clean[i];
    if (ch && ch !== '-' && ch !== ' ' && ch !== '_') {
      periods.push(i + 1);
    }
  }
  return periods;
}

/**
 * Format periods [1,2,3] -> "1–3", [1,2,3,6,7] -> "1–3, 6–7".
 */
export function formatPeriodsRange(periods: number[]): string {
  if (periods.length === 0) return '';
  const sorted = [...new Set(periods)].sort((a, b) => a - b);
  const ranges: string[] = [];
  let start = sorted[0]!;
  let prev = start;
  for (let i = 1; i < sorted.length; i++) {
    const cur = sorted[i]!;
    if (cur === prev + 1) {
      prev = cur;
    } else {
      ranges.push(start === prev ? `${start}` : `${start}–${prev}`);
      start = cur;
      prev = cur;
    }
  }
  ranges.push(start === prev ? `${start}` : `${start}–${prev}`);
  return ranges.join(', ');
}

export function formatWeeksRange(weeks: number[]): string {
  return formatPeriodsRange(weeks);
}

export function weekdayLabel(day: Weekday, lang: 'vi' | 'en' = 'vi'): string {
  if (lang === 'en') {
    const map: Record<Weekday, string> = { 2: 'Mon', 3: 'Tue', 4: 'Wed', 5: 'Thu', 6: 'Fri', 7: 'Sat', 8: 'Sun' };
    return map[day];
  }
  return day === 8 ? 'Chủ nhật' : `Thứ ${day}`;
}

export interface ScheduleConflict {
  sectionA: { courseCode: string; groupCode: string };
  sectionB: { courseCode: string; groupCode: string };
  weekday: Weekday;
  overlappingPeriods: number[];
  overlappingWeeks: number[];
}

export function meetingsOverlap(a: MeetingTime, b: MeetingTime): { periods: number[]; weeks: number[] } | null {
  if (a.weekday !== b.weekday) return null;
  const setPeriodsB = new Set(b.periods);
  const overlappingPeriods = a.periods.filter((p) => setPeriodsB.has(p));
  if (overlappingPeriods.length === 0) return null;

  // Week-aware: if both specify weeks, they must share at least one week
  if (a.weeks.length > 0 && b.weeks.length > 0) {
    const setWeeksB = new Set(b.weeks);
    const overlappingWeeks = a.weeks.filter((w) => setWeeksB.has(w));
    if (overlappingWeeks.length === 0) return null;
    return { periods: overlappingPeriods, weeks: overlappingWeeks };
  }
  return { periods: overlappingPeriods, weeks: a.weeks.length > 0 ? a.weeks : b.weeks };
}

export function detectConflicts(sections: Section[]): ScheduleConflict[] {
  const conflicts: ScheduleConflict[] = [];
  for (let i = 0; i < sections.length; i++) {
    for (let j = i + 1; j < sections.length; j++) {
      const a = sections[i]!;
      const b = sections[j]!;
      for (const ma of a.meetings) {
        for (const mb of b.meetings) {
          const ov = meetingsOverlap(ma, mb);
          if (ov) {
            conflicts.push({
              sectionA: { courseCode: a.courseCode, groupCode: a.groupCode },
              sectionB: { courseCode: b.courseCode, groupCode: b.groupCode },
              weekday: ma.weekday,
              overlappingPeriods: ov.periods,
              overlappingWeeks: ov.weeks,
            });
          }
        }
      }
    }
  }
  return conflicts;
}

export interface TimetableMetrics {
  totalCredits: number;
  daysOnCampus: number;
  earlyPeriodsCount: number; // period 1-2
  latePeriodsCount: number; // period 10-13
  conflictCount: number;
  buildings: string[];
}

export function extractBuilding(room: string): string {
  const clean = room.trim().toUpperCase();
  if (clean.includes('/')) return clean.split('/')[1] || clean;
  const match = clean.match(/[A-Z]+$/);
  return match ? match[0] : clean;
}

export function computeTimetableMetrics(sections: Section[]): TimetableMetrics {
  const days = new Set<Weekday>();
  const buildings = new Set<string>();
  let early = 0;
  let late = 0;
  let totalCredits = 0;

  for (const s of sections) {
    totalCredits += s.credits;
    for (const m of s.meetings) {
      days.add(m.weekday);
      if (m.room) buildings.add(extractBuilding(m.room));
      for (const p of m.periods) {
        if (p <= 2) early++;
        if (p >= 10) late++;
      }
    }
  }

  return {
    totalCredits,
    daysOnCampus: days.size,
    earlyPeriodsCount: early,
    latePeriodsCount: late,
    conflictCount: detectConflicts(sections).length,
    buildings: [...buildings].sort(),
  };
}

export interface OptimizerPreferences {
  minimizeDays?: boolean;
  avoidEarly?: boolean;
  avoidLate?: boolean;
  freeDays?: Weekday[];
  maxResults?: number;
}

export interface RankedSchedule {
  sections: Section[];
  metrics: TimetableMetrics;
  score: number;
}

/**
 * Finds conflict-free combinations across course groups using backtracking with pruning.
 */
export function optimizeTimetable(
  sectionsByCourse: Section[][],
  prefs: OptimizerPreferences = {}
): RankedSchedule[] {
  const maxResults = prefs.maxResults ?? 10;
  const freeDaySet = new Set(prefs.freeDays ?? []);
  const results: RankedSchedule[] = [];
  const chosen: Section[] = [];

  // Filter out empty course lists
  const groups = sectionsByCourse.filter((g) => g.length > 0);
  if (groups.length === 0) return [];

  const hasConflictWithChosen = (candidate: Section): boolean => {
    for (const existing of chosen) {
      for (const ma of existing.meetings) {
        for (const mb of candidate.meetings) {
          if (meetingsOverlap(ma, mb)) return true;
        }
      }
    }
    return false;
  };

  const scoreSchedule = (metrics: TimetableMetrics, secs: Section[]): number => {
    let score = 100;
    if (prefs.minimizeDays) score -= metrics.daysOnCampus * 12;
    if (prefs.avoidEarly) score -= metrics.earlyPeriodsCount * 4;
    if (prefs.avoidLate) score -= metrics.latePeriodsCount * 5;
    if (freeDaySet.size > 0) {
      for (const s of secs) {
        for (const m of s.meetings) {
          if (freeDaySet.has(m.weekday)) score -= 30;
        }
      }
    }
    score -= metrics.buildings.length * 2;
    return score;
  };

  const MAX_EXPLORE = 5000;
  let explored = 0;

  const backtrack = (idx: number) => {
    if (explored >= MAX_EXPLORE) return;
    if (idx === groups.length) {
      explored++;
      const snap = [...chosen];
      const metrics = computeTimetableMetrics(snap);
      results.push({ sections: snap, metrics, score: scoreSchedule(metrics, snap) });
      return;
    }
    for (const candidate of groups[idx]!) {
      if (hasConflictWithChosen(candidate)) continue;
      chosen.push(candidate);
      backtrack(idx + 1);
      chosen.pop();
    }
  };

  backtrack(0);
  results.sort((a, b) => b.score - a.score);
  return results.slice(0, maxResults);
}
