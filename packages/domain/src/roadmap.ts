import { compareTermRef, termKey, type Curriculum, type PlanEntry, type TermRef, type TermResult } from '@ctu-planner/schema';
import { DEFAULT_REGULATIONS, type RegulationsConfig } from '@ctu-planner/regulations';
import { checkPrerequisites, type PrereqCheckResult } from './prereq.js';

export interface RoadmapCourseSuggestion {
  courseCode: string;
  courseName: string;
  credits: number;
  reason: 'khht' | 'retake' | 'missing-core';
  reasonLabel: string;
  eligibility: PrereqCheckResult;
}

export interface RoadmapTermColumn {
  termRef: TermRef;
  termKey: string;
  courses: RoadmapCourseSuggestion[];
  totalCredits: number;
  minCredits: number | null;
  maxCredits: number | null;
  creditStatus: 'ok' | 'under-min' | 'over-max';
}

export function buildRoadmap(params: {
  terms: TermResult[];
  plan: PlanEntry[];
  curriculum?: Curriculum;
  nextTerm?: TermRef;
  config?: RegulationsConfig;
}): RoadmapTermColumn[] {
  const { terms, plan, curriculum, config = DEFAULT_REGULATIONS } = params;

  const passed = new Set<string>();
  const inProgress = new Set<string>();
  const failed = new Map<string, { courseName: string; credits: number }>();

  for (const t of [...terms].sort(compareTermRef)) {
    for (const e of t.enrollments) {
      if (e.credits === 0) continue;
      if (e.specialGrade === 'M') {
        passed.add(e.courseCode);
        failed.delete(e.courseCode);
        inProgress.delete(e.courseCode);
      } else if (e.specialGrade === 'W') {
        inProgress.delete(e.courseCode);
      } else if (!e.letter) {
        inProgress.add(e.courseCode);
      } else if (e.letter === 'F') {
        failed.set(e.courseCode, { courseName: e.courseName, credits: e.credits });
      } else {
        passed.add(e.courseCode);
        failed.delete(e.courseCode);
        inProgress.delete(e.courseCode);
      }
    }
  }

  // Group future/unfinished plan entries by term
  const byTerm = new Map<string, { ref: TermRef; entries: PlanEntry[] }>();
  for (const entry of plan) {
    if (entry.credits === 0) continue;
    if (passed.has(entry.courseCode) || inProgress.has(entry.courseCode)) continue;
    const key = termKey(entry);
    if (!byTerm.has(key)) {
      byTerm.set(key, { ref: { academicYear: entry.academicYear, term: entry.term }, entries: [] });
    }
    byTerm.get(key)!.entries.push(entry);
  }

  // Ensure nextTerm exists if there are failed courses to retake
  const sortedTermCols = [...byTerm.values()].sort((a, b) => compareTermRef(a.ref, b.ref));
  const targetFirstRef: TermRef =
    params.nextTerm ??
    sortedTermCols[0]?.ref ?? { academicYear: new Date().getFullYear(), term: 2 };

  if (failed.size > 0 && sortedTermCols.length === 0) {
    sortedTermCols.push({ ref: targetFirstRef, entries: [] });
  }

  const simulatedPassed = new Set(passed);
  const columns: RoadmapTermColumn[] = [];

  for (let idx = 0; idx < sortedTermCols.length; idx++) {
    const col = sortedTermCols[idx]!;
    const selectedCodes = new Set(col.entries.map((e) => e.courseCode));
    const suggestions: RoadmapCourseSuggestion[] = [];

    // Add failed courses to the first upcoming term
    if (idx === 0) {
      for (const [code, info] of failed.entries()) {
        if (selectedCodes.has(code)) continue;
        selectedCodes.add(code);
        const eligibility = checkPrerequisites({
          courseCode: code,
          curriculum,
          passedCourses: simulatedPassed,
          inProgressCourses: inProgress,
          selectedInSameTerm: selectedCodes,
          allowInProgressPrereq: true,
        });
        suggestions.push({
          courseCode: code,
          courseName: info.courseName,
          credits: info.credits,
          reason: 'retake',
          reasonLabel: 'Học lại (điểm F)',
          eligibility,
        });
      }
    }

    for (const entry of col.entries) {
      const eligibility = checkPrerequisites({
        courseCode: entry.courseCode,
        curriculum,
        passedCourses: simulatedPassed,
        inProgressCourses: inProgress,
        selectedInSameTerm: selectedCodes,
        allowInProgressPrereq: true,
      });
      suggestions.push({
        courseCode: entry.courseCode,
        courseName: entry.courseName,
        credits: entry.credits,
        reason: 'khht',
        reasonLabel: 'Có trong KHHT',
        eligibility,
      });
    }

    // Mark eligible courses as passed for subsequent terms' prereq checks
    for (const s of suggestions) {
      if (s.eligibility.status === 'eligible' || s.eligibility.status === 'unknown') {
        simulatedPassed.add(s.courseCode);
      }
    }

    const totalCredits = suggestions.reduce((sum, s) => sum + s.credits, 0);
    const maxCredits = config.creditLimits.max;
    const minCredits = config.creditLimits.min;

    let creditStatus: 'ok' | 'under-min' | 'over-max' = 'ok';
    if (maxCredits !== null && totalCredits > maxCredits) creditStatus = 'over-max';
    else if (minCredits !== null && totalCredits > 0 && totalCredits < minCredits) creditStatus = 'under-min';

    columns.push({
      termRef: col.ref,
      termKey: termKey(col.ref),
      courses: suggestions,
      totalCredits,
      minCredits,
      maxCredits,
      creditStatus,
    });
  }

  return columns;
}
