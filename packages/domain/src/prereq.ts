import type { Course, Curriculum } from '@ctu-planner/schema';

export type EligibilityStatus = 'eligible' | 'missing-prereq' | 'missing-coreq' | 'unknown';

export interface PrereqCheckResult {
  courseCode: string;
  status: EligibilityStatus;
  missingPrereqs: string[];
  missingCoreqs: string[];
  inProgressPrereqs: string[];
}

export function checkPrerequisites(params: {
  courseCode: string;
  curriculum?: Curriculum;
  passedCourses: Set<string>;
  inProgressCourses: Set<string>;
  selectedInSameTerm: Set<string>;
  allowInProgressPrereq?: boolean;
}): PrereqCheckResult {
  const {
    courseCode,
    curriculum,
    passedCourses,
    inProgressCourses,
    selectedInSameTerm,
    allowInProgressPrereq = false,
  } = params;

  if (!curriculum) {
    return {
      courseCode,
      status: 'unknown',
      missingPrereqs: [],
      missingCoreqs: [],
      inProgressPrereqs: [],
    };
  }

  const course = curriculum.courses.find((c) => c.code === courseCode);
  if (!course) {
    return {
      courseCode,
      status: 'unknown',
      missingPrereqs: [],
      missingCoreqs: [],
      inProgressPrereqs: [],
    };
  }

  const prereqs = course.prerequisites ?? [];
  const coreqs = course.corequisites ?? [];

  const missingPrereqs: string[] = [];
  const inProgressPrereqs: string[] = [];

  for (const pre of prereqs) {
    if (passedCourses.has(pre)) continue;
    if (inProgressCourses.has(pre)) {
      inProgressPrereqs.push(pre);
      if (!allowInProgressPrereq) {
        missingPrereqs.push(pre);
      }
    } else {
      missingPrereqs.push(pre);
    }
  }

  const missingCoreqs: string[] = [];
  for (const co of coreqs) {
    if (!passedCourses.has(co) && !inProgressCourses.has(co) && !selectedInSameTerm.has(co)) {
      missingCoreqs.push(co);
    }
  }

  let status: EligibilityStatus = 'eligible';
  if (missingPrereqs.length > 0) status = 'missing-prereq';
  else if (missingCoreqs.length > 0) status = 'missing-coreq';

  return {
    courseCode,
    status,
    missingPrereqs,
    missingCoreqs,
    inProgressPrereqs,
  };
}

/**
 * Detects cycles in prerequisite graph (returns list of cycle paths if any).
 */
export function detectPrereqCycles(courses: Course[]): string[][] {
  const adj = new Map<string, string[]>();
  for (const c of courses) {
    adj.set(c.code, c.prerequisites ?? []);
  }
  const visited = new Set<string>();
  const stack = new Set<string>();
  const cycles: string[][] = [];

  const dfs = (node: string, path: string[]) => {
    visited.add(node);
    stack.add(node);
    for (const next of adj.get(node) ?? []) {
      if (!visited.has(next)) {
        dfs(next, [...path, next]);
      } else if (stack.has(next)) {
        const idx = path.indexOf(next);
        cycles.push(idx >= 0 ? [...path.slice(idx), next] : [node, next]);
      }
    }
    stack.delete(node);
  };

  for (const c of courses) {
    if (!visited.has(c.code)) dfs(c.code, [c.code]);
  }
  return cycles;
}
