import { z } from 'zod';

export const LetterGradeSchema = z.enum(['A', 'B+', 'B', 'C+', 'C', 'D+', 'D', 'F']);
export type LetterGrade = z.infer<typeof LetterGradeSchema>;

export const SpecialGradeSchema = z.enum(['M', 'I', 'W']);
export type SpecialGrade = z.infer<typeof SpecialGradeSchema>;

export const TermNumberSchema = z.union([z.literal(1), z.literal(2), z.literal(3)]);
export type TermNumber = z.infer<typeof TermNumberSchema>;

export const TermRefSchema = z.object({
  academicYear: z.number().int().min(1990).max(2100),
  term: TermNumberSchema,
});
export type TermRef = z.infer<typeof TermRefSchema>;

export const StudentSchema = z.object({
  studentId: z.string().min(1),
  fullName: z.string().min(1),
  classCode: z.string(),
  major: z.string(),
  programName: z.string().optional(),
  cohort: z.string(),
  faculty: z.string(),
  advisorName: z.string().optional(),
});
export type Student = z.infer<typeof StudentSchema>;

export const PlanEntrySchema = TermRefSchema.extend({
  courseCode: z.string().min(1),
  courseName: z.string().min(1),
  credits: z.number().int().min(0),
  isCondition: z.boolean(),
});
export type PlanEntry = z.infer<typeof PlanEntrySchema>;

export const CourseSchema = z.object({
  code: z.string().min(1),
  name: z.string().min(1),
  credits: z.number().int().min(0),
  isCondition: z.boolean(),
  category: z.string().optional(),
  prerequisites: z.array(z.string()).optional(),
  corequisites: z.array(z.string()).optional(),
});
export type Course = z.infer<typeof CourseSchema>;

export const EnrollmentSchema = z.object({
  courseCode: z.string().min(1),
  courseName: z.string().min(1),
  credits: z.number().int().min(0),
  groupCode: z.string(),
  isCondition: z.boolean(),
  letter: LetterGradeSchema.optional(),
  specialGrade: SpecialGradeSchema.optional(),
  examScore: z.number().min(0).max(10).optional(),
  resitScore: z.number().min(0).max(10).optional(),
  score10: z.number().min(0).max(10).optional(),
  inProgram: z.boolean().optional(),
  counted: z.boolean().optional(),
  source: z.enum(['transcript', 'term-page']).optional(),
});
export type Enrollment = z.infer<typeof EnrollmentSchema>;

export const OfficialSummarySchema = z.object({
  registeredCredits: z.number().int().min(0),
  termGpa4: z.number().min(0).max(4),
  earnedTermCredits: z.number().int().min(0),
  cumulativeGpa4: z.number().min(0).max(4),
  totalEarnedCredits: z.number().int().min(0),
  trainingScore: z.number().min(0).max(100).optional(),
  trainingLabel: z.string().optional(),
});
export type OfficialSummary = z.infer<typeof OfficialSummarySchema>;

export const TermResultSchema = TermRefSchema.extend({
  classCode: z.string().optional(),
  enrollments: z.array(EnrollmentSchema),
  official: OfficialSummarySchema.optional(),
});
export type TermResult = z.infer<typeof TermResultSchema>;

export const WeekdaySchema = z.union([
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal(5),
  z.literal(6),
  z.literal(7),
  z.literal(8),
]);
export type Weekday = z.infer<typeof WeekdaySchema>;

export const MeetingTimeSchema = z.object({
  weekday: WeekdaySchema,
  periods: z.array(z.number().int().min(1).max(20)),
  room: z.string(),
  weeks: z.array(z.number().int().min(1).max(53)),
});
export type MeetingTime = z.infer<typeof MeetingTimeSchema>;

export const SectionSchema = TermRefSchema.extend({
  courseCode: z.string().min(1),
  courseName: z.string().min(1),
  credits: z.number().int().min(0),
  groupCode: z.string(),
  instructor: z.string().optional(),
  meetings: z.array(MeetingTimeSchema),
  capacity: z.number().int().min(0).optional(),
  enrolled: z.number().int().min(0).optional(),
  remainingSeats: z.number().int().min(0).optional(),
  status: z.enum(['registered', 'pending', 'demand', 'open']).optional(),
});
export type Section = z.infer<typeof SectionSchema>;

export const RegistrationSchema = TermRefSchema.extend({
  registeredCredits: z.number().int().min(0),
  limitCredits: z.number().int().min(0).optional(),
  mode: z.enum(['registration-open', 'locked']).optional(),
  registrationWindow: z.string().optional(),
  sections: z.array(SectionSchema),
});
export type Registration = z.infer<typeof RegistrationSchema>;

export const CurriculumGroupSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  requiredCredits: z.number().int().min(0),
  courseCodes: z.array(z.string()),
  electiveRule: z.string().optional(),
});
export type CurriculumGroup = z.infer<typeof CurriculumGroupSchema>;

export const CurriculumSchema = z.object({
  program: z.string().min(1),
  totalCreditsRequired: z.number().int().min(1),
  groups: z.array(CurriculumGroupSchema),
  courses: z.array(CourseSchema),
});
export type Curriculum = z.infer<typeof CurriculumSchema>;

export const ExamSchema = TermRefSchema.extend({
  courseCode: z.string().min(1),
  courseName: z.string().optional(),
  groupCode: z.string().optional(),
  date: z.string().min(1),
  startPeriod: z.number().int().min(1).max(20).optional(),
  periodCount: z.number().int().min(1).max(20).optional(),
  durationMinutes: z.number().int().min(0).optional(),
  time: z.string().optional(),
  room: z.string().optional(),
});
export type Exam = z.infer<typeof ExamSchema>;

export const TuitionSummarySchema = z.object({
  academicYear: z.number().int().min(1990).max(2100).optional(),
  term: TermNumberSchema.optional(),
  totalCredits: z.number().min(0).optional(),
  totalAmountText: z.string().optional(),
  payableAmountText: z.string().optional(),
  paidAmountText: z.string().optional(),
  debtAmountText: z.string().optional(),
  officialPublishNote: z.string().optional(),
});
export type TuitionSummary = z.infer<typeof TuitionSummarySchema>;

export const SyncWarningSchema = z.object({
  step: z.string(),
  message: z.string(),
});
export type SyncWarning = z.infer<typeof SyncWarningSchema>;

export const SUPPORTED_SCHEMA_MAJOR = 1;

export const SyncBundleSchema = z
  .object({
    schemaVersion: z.string().regex(/^\d+\.\d+$/, 'schemaVersion must be major.minor'),
    source: z.enum(['ctu-sync', 'import', 'manual']),
    adapterVersions: z.record(z.string(), z.string()),
    fetchedAt: z.string().min(1),
    student: StudentSchema.optional(),
    plan: z.array(PlanEntrySchema).optional(),
    terms: z.array(TermResultSchema).optional(),
    registration: RegistrationSchema.optional(),
    openSections: z.array(SectionSchema).optional(),
    curriculum: CurriculumSchema.optional(),
    exams: z.array(ExamSchema).optional(),
    tuition: TuitionSummarySchema.optional(),
    warnings: z.array(SyncWarningSchema).optional(),
  })
  .refine(
    (b) => Number(b.schemaVersion.split('.')[0]) === SUPPORTED_SCHEMA_MAJOR,
    {
      message: `Unsupported schema major version. Expected ${SUPPORTED_SCHEMA_MAJOR}.x`,
      path: ['schemaVersion'],
    }
  );

export type SyncBundle = z.infer<typeof SyncBundleSchema>;

export function termKey(ref: TermRef): string {
  return `${ref.academicYear}-T${ref.term}`;
}

export function compareTermRef(a: TermRef, b: TermRef): number {
  if (a.academicYear !== b.academicYear) return a.academicYear - b.academicYear;
  return a.term - b.term;
}

export function formatTermLabel(ref: TermRef, lang: 'vi' | 'en' = 'vi'): string {
  const next = ref.academicYear + 1;
  if (lang === 'en') {
    return `Semester ${ref.term}, ${ref.academicYear}–${next}`;
  }
  return `Học kỳ ${ref.term}, ${ref.academicYear}–${next}`;
}

export function parseSyncBundle(input: unknown): { ok: true; data: SyncBundle } | { ok: false; error: string } {
  const parsed = SyncBundleSchema.safeParse(input);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return {
      ok: false,
      error: first ? `${first.path.join('.') || 'bundle'}: ${first.message}` : 'Invalid SyncBundle',
    };
  }
  return { ok: true, data: parsed.data };
}
