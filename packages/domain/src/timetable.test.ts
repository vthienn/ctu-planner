import { describe, expect, it } from 'vitest';
import type { Section } from '@ctu-planner/schema';
import {
  computeTimetableMetrics,
  detectConflicts,
  formatPeriodsRange,
  optimizeTimetable,
  parsePeriodString,
} from './timetable.js';

describe('domain/timetable', () => {
  it('parses CTU 13-char period strings accurately', () => {
    expect(parsePeriodString('123----------')).toEqual([1, 2, 3]);
    expect(parsePeriodString('-----678-----')).toEqual([6, 7, 8]);
    expect(parsePeriodString('-----6789----')).toEqual([6, 7, 8, 9]);
    expect(parsePeriodString('---45--------')).toEqual([4, 5]);
    expect(parsePeriodString('--------9----')).toEqual([9]);
    expect(formatPeriodsRange([1, 2, 3, 6, 7, 8])).toBe('1–3, 6–8');
  });

  it('performs week-aware conflict detection (same period, different weeks = no conflict)', () => {
    const secA: Section = {
      academicYear: 2026,
      term: 2,
      courseCode: 'CT101H',
      courseName: 'Toán cho KHMT',
      credits: 4,
      groupCode: 'M05',
      meetings: [{ weekday: 5, periods: [1, 2, 3], room: '304ATL', weeks: [1, 2, 3, 4] }],
    };
    const secBNoOverlapWeeks: Section = {
      academicYear: 2026,
      term: 2,
      courseCode: 'CT104H',
      courseName: 'Hệ điều hành',
      credits: 3,
      groupCode: 'M02',
      meetings: [{ weekday: 5, periods: [1, 2, 3], room: 'LAB3', weeks: [5, 6, 7, 8] }],
    };
    const secCOverlapWeeks: Section = {
      academicYear: 2026,
      term: 2,
      courseCode: 'CT108H',
      courseName: 'LTHĐT',
      credits: 3,
      groupCode: 'M03',
      meetings: [{ weekday: 5, periods: [2, 3, 4], room: '220/DI', weeks: [3, 4, 5] }],
    };

    expect(detectConflicts([secA, secBNoOverlapWeeks])).toHaveLength(0);
    const conflicts = detectConflicts([secA, secCOverlapWeeks]);
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0]!.overlappingPeriods).toEqual([2, 3]);
    expect(conflicts[0]!.overlappingWeeks).toEqual([3, 4]);
  });

  it('optimizes conflict-free schedules according to preferences', () => {
    const c1g1: Section = {
      academicYear: 2026,
      term: 2,
      courseCode: 'CT101H',
      courseName: 'Toán',
      credits: 4,
      groupCode: 'M01',
      meetings: [{ weekday: 2, periods: [1, 2, 3], room: '304ATL', weeks: [1, 2, 3] }],
    };
    const c1g2: Section = {
      ...c1g1,
      groupCode: 'M02',
      meetings: [{ weekday: 3, periods: [6, 7, 8], room: '304ATL', weeks: [1, 2, 3] }],
    };
    const c2g1: Section = {
      academicYear: 2026,
      term: 2,
      courseCode: 'CT104H',
      courseName: 'HDH',
      credits: 3,
      groupCode: 'M01',
      meetings: [{ weekday: 3, periods: [1, 2, 3], room: 'LAB3', weeks: [1, 2, 3] }],
    };

    const ranked = optimizeTimetable([[c1g1, c1g2], [c2g1]], { minimizeDays: true, avoidEarly: true });
    expect(ranked.length).toBe(2);
    // c1g2 + c2g1 puts both on Tuesday (1 day on campus) and avoids extra early periods
    expect(ranked[0]!.metrics.daysOnCampus).toBe(1);
    expect(computeTimetableMetrics(ranked[0]!.sections).conflictCount).toBe(0);
  });
});
