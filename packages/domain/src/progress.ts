import type { Curriculum, Enrollment, PlanEntry, TermResult } from '@ctu-planner/schema';
import { isConditionByName } from '@ctu-planner/regulations';

export type CourseStatus = 'passed' | 'in-progress' | 'failed' | 'missing';

export interface CourseProgressItem {
  courseCode: string;
  courseName: string;
  credits: number;
  isCondition: boolean;
  category?: string;
  status: CourseStatus;
  latestLetter?: string;
}

export interface GroupProgress {
  id: string;
  name: string;
  earnedCredits: number;
  requiredCredits: number;
  percent: number;
  courses: CourseProgressItem[];
}

export interface ProgressReport {
  mode: 'curriculum' | 'khht-fallback';
  earnedCredits: number;
  requiredCredits: number;
  percent: number;
  groups: GroupProgress[];
  conditionCourses: CourseProgressItem[];
  byStatus: Record<CourseStatus, CourseProgressItem[]>;
}

export function computeProgressReport(params: {
  terms: TermResult[];
  plan?: PlanEntry[];
  curriculum?: Curriculum;
  manualTotalCredits?: number;
}): ProgressReport {
  const { terms, plan = [], curriculum, manualTotalCredits } = params;

  // Map latest enrollment per courseCode (ignore withdrawn 'W' if a prior passed attempt exists)
  const latestByCode = new Map<string, Enrollment>();
  for (const t of terms) {
    for (const e of t.enrollments) {
      if (e.credits === 0) continue;
      if (e.specialGrade === 'W' && latestByCode.has(e.courseCode)) continue;
      latestByCode.set(e.courseCode, e);
    }
  }

  const resolveStatus = (code: string): { status: CourseStatus; latestLetter?: string } => {
    const e = latestByCode.get(code);
    if (!e) return { status: 'missing' };
    if (e.specialGrade === 'M') return { status: 'passed', latestLetter: 'M' };
    if (e.specialGrade === 'W') return { status: 'missing' };
    if (!e.letter) return { status: 'in-progress' };
    if (e.letter === 'F') return { status: 'failed', latestLetter: 'F' };
    return { status: 'passed', latestLetter: e.letter };
  };

  let earnedCredits = 0;
  for (const e of latestByCode.values()) {
    if ((e.letter && e.letter !== 'F') || e.specialGrade === 'M') {
      earnedCredits += e.credits;
    }
  }

  const itemsByCode = new Map<string, CourseProgressItem>();

  if (curriculum) {
    for (const c of curriculum.courses) {
      const st = resolveStatus(c.code);
      itemsByCode.set(c.code, {
        courseCode: c.code,
        courseName: c.name,
        credits: c.credits,
        isCondition: c.isCondition || isConditionByName(c.name),
        category: c.category,
        status: st.status,
        latestLetter: st.latestLetter,
      });
    }
  } else {
    for (const p of plan) {
      if (p.credits === 0) continue;
      const st = resolveStatus(p.courseCode);
      itemsByCode.set(p.courseCode, {
        courseCode: p.courseCode,
        courseName: p.courseName,
        credits: p.credits,
        isCondition: p.isCondition || isConditionByName(p.courseName),
        status: st.status,
        latestLetter: st.latestLetter,
      });
    }
  }

  // Also include any taken courses not in plan/curriculum
  for (const e of latestByCode.values()) {
    if (!itemsByCode.has(e.courseCode)) {
      const st = resolveStatus(e.courseCode);
      itemsByCode.set(e.courseCode, {
        courseCode: e.courseCode,
        courseName: e.courseName,
        credits: e.credits,
        isCondition: e.isCondition || isConditionByName(e.courseName),
        status: st.status,
        latestLetter: st.latestLetter,
      });
    }
  }

  const allItems = [...itemsByCode.values()];
  const conditionCourses = allItems.filter((i) => i.isCondition);

  const byStatus: Record<CourseStatus, CourseProgressItem[]> = {
    passed: allItems.filter((i) => i.status === 'passed'),
    'in-progress': allItems.filter((i) => i.status === 'in-progress'),
    failed: allItems.filter((i) => i.status === 'failed'),
    missing: allItems.filter((i) => i.status === 'missing'),
  };

  let groups: GroupProgress[] = [];
  let requiredCredits = 0;

  if (curriculum) {
    requiredCredits = curriculum.totalCreditsRequired;
    groups = curriculum.groups.map((g) => {
      const courses = g.courseCodes
        .map((code) => itemsByCode.get(code))
        .filter((x): x is CourseProgressItem => Boolean(x));
      const groupEarned = courses
        .filter((c) => c.status === 'passed')
        .reduce((s, c) => s + c.credits, 0);
      return {
        id: g.id,
        name: g.name,
        earnedCredits: groupEarned,
        requiredCredits: g.requiredCredits,
        percent: g.requiredCredits > 0 ? Math.min(100, Math.round((groupEarned / g.requiredCredits) * 100)) : 0,
        courses,
      };
    });
  } else {
    const khhtTotal = plan.reduce((s, p) => s + p.credits, 0);
    requiredCredits = manualTotalCredits && manualTotalCredits > 0 ? manualTotalCredits : Math.max(khhtTotal, earnedCredits);
    const nonCond = allItems.filter((i) => !i.isCondition);
    const nonCondEarned = nonCond.filter((i) => i.status === 'passed').reduce((s, c) => s + c.credits, 0);
    const nonCondReq = nonCond.reduce((s, c) => s + c.credits, 0);
    groups = [
      {
        id: 'khht-core',
        name: 'Học phần theo KHHT (tính điểm tích lũy)',
        earnedCredits: nonCondEarned,
        requiredCredits: nonCondReq,
        percent: nonCondReq > 0 ? Math.min(100, Math.round((nonCondEarned / nonCondReq) * 100)) : 0,
        courses: nonCond,
      },
    ];
  }

  return {
    mode: curriculum ? 'curriculum' : 'khht-fallback',
    earnedCredits,
    requiredCredits,
    percent: requiredCredits > 0 ? Math.min(100, Math.round((earnedCredits / requiredCredits) * 100)) : 0,
    groups,
    conditionCourses,
    byStatus,
  };
}
