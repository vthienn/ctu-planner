import Dexie, { type Table } from 'dexie';
import type { Exam, SyncBundle, TermRef } from '@ctu-planner/schema';
import type { ScoreComponent, WhatIfMap } from '@ctu-planner/domain';

export interface MetaRecord {
  key: string;
  value: unknown;
}

export interface TimetableScenario {
  id: string;
  name: string;
  termRef: TermRef;
  picks: Array<{ courseCode: string; groupCode: string }>;
  isActive?: boolean;
  createdAt: string;
}

export interface ReminderItem {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  kind: 'exam' | 'registration' | 'tuition' | 'other';
  note?: string;
}

export interface CourseComponentsRecord {
  courseCode: string;
  components: ScoreComponent[];
}

export class PlannerDatabase extends Dexie {
  meta!: Table<MetaRecord, string>;
  bundles!: Table<{ id: string; bundle: SyncBundle }, string>;
  whatIf!: Table<{ id: string; map: WhatIfMap }, string>;
  courseComponents!: Table<CourseComponentsRecord, string>;
  scenarios!: Table<TimetableScenario, string>;
  reminders!: Table<ReminderItem, string>;
  exams!: Table<Exam & { id: string }, string>;

  constructor() {
    super('ctu-planner-local-v1');
    this.version(1).stores({
      meta: 'key',
      bundles: 'id',
      whatIf: 'id',
      courseComponents: 'courseCode',
      scenarios: 'id, createdAt',
      reminders: 'id, date, kind',
      exams: 'id, date, courseCode',
    });
  }
}

export const db = new PlannerDatabase();
