import { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Check, GraduationCap, Upload } from 'lucide-react';
import { computeGpaReport, computeProgressReport, type CourseStatus } from '@ctu-planner/domain';
import { isConditionByName, isPhysicalEducation } from '@ctu-planner/regulations';
import { CurriculumSchema, type LetterGrade } from '@ctu-planner/schema';
import { usePlannerStore } from '../store';
import { ErrorBanner, InfoBanner } from '../components/StateBlocks';
import {
  AnimatedProgress,
  EASE_OUT,
  SPRING_GENTLE,
  SlidingNumber,
} from '../components/animate-ui/primitives';
import { DegreePartitionBar, GlidePillTabs } from '../components/CreativeAcademicWidgets';

const STATUS_LABELS: Record<CourseStatus, string> = {
  missing: 'Còn thiếu',
  'in-progress': 'Đang học',
  passed: 'Đã đạt',
  failed: 'Cần học lại',
};

const LETTER_BAR_COLORS: Record<string, string> = {
  A: '#10B981',
  'B+': '#3B82F6',
  B: '#1D4ED8',
  'C+': '#F59E0B',
  C: '#D97706',
  'D+': '#EF4444',
  D: '#DC2626',
  F: '#B91C1C',
};

function getGradeBadgeStyle(letter?: LetterGrade | string): { bg: string; color: string } {
  switch (letter) {
    case 'A':
    case 'M':
      return { bg: 'var(--grade-a-bg)', color: 'var(--grade-a-fg)' };
    case 'B+':
      return { bg: 'var(--grade-bp-bg)', color: 'var(--grade-bp-fg)' };
    case 'B':
      return { bg: 'var(--grade-b-bg)', color: 'var(--grade-b-fg)' };
    case 'C+':
    case 'C':
      return { bg: 'var(--grade-c-bg)', color: 'var(--grade-c-fg)' };
    case 'D+':
    case 'D':
      return { bg: 'var(--grade-d-bg)', color: 'var(--grade-d-fg)' };
    case 'F':
      return { bg: 'var(--grade-f-bg)', color: 'var(--grade-f-fg)' };
    default:
      return { bg: 'var(--bg-raised)', color: 'var(--text-muted)' };
  }
}

export function ProgressView() {
  const { bundle, manualTotalCredits, setManualTotalCredits, importCurriculum } = usePlannerStore();
  const [filter, setFilter] = useState<Exclude<CourseStatus, 'missing'>>('in-progress');
  const [importError, setImportError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const progress = useMemo(
    () =>
      computeProgressReport({
        terms: bundle?.terms ?? [],
        plan: bundle?.plan,
        curriculum: bundle?.curriculum,
        manualTotalCredits: manualTotalCredits ?? undefined,
      }),
    [bundle?.terms, bundle?.plan, bundle?.curriculum, manualTotalCredits]
  );

  const gpaSummary = useMemo(() => computeGpaReport(bundle?.terms ?? []), [bundle?.terms]);

  const partitionSegments = useMemo(() => {
    const gpaCredits = gpaSummary.cumulativeGpaCredits;
    const condAndExemptCredits = Math.max(0, progress.earnedCredits - gpaCredits);
    const inProgressCredits = progress.byStatus['in-progress'].reduce((sum, c) => sum + c.credits, 0);
    const remainingCredits = Math.max(
      0,
      progress.requiredCredits - progress.earnedCredits - inProgressCredits
    );
    return [
      {
        id: 'gpa-earned',
        label: 'TC tính GPA đã đạt',
        credits: gpaCredits,
        color: 'var(--accent)',
      },
      {
        id: 'cond-exempt',
        label: 'Điều kiện (*) & Miễn (M)',
        credits: condAndExemptCredits,
        color: 'var(--teal)',
      },
      {
        id: 'in-progress',
        label: 'Đang học học kỳ này',
        credits: inProgressCredits,
        color: 'var(--warning)',
        striped: true,
      },
      {
        id: 'remaining',
        label: 'Còn lại chưa học',
        credits: remainingCredits,
        color: 'var(--hairline-strong)',
      },
    ];
  }, [gpaSummary.cumulativeGpaCredits, progress]);

  // Physical Education (GDTC) tracking
  const peSummary = useMemo(() => {
    const requiredCount = 4;
    const takenPe = new Map<string, { courseCode: string; courseName: string; letter?: string }>();
    for (const t of bundle?.terms ?? []) {
      for (const e of t.enrollments) {
        if (!isPhysicalEducation(e.courseCode)) continue;
        const effectiveLetter = e.letter ?? (e.specialGrade === 'M' ? 'M' : undefined);
        if (!e.courseName && !effectiveLetter) continue;
        takenPe.set(e.courseCode, {
          courseCode: e.courseCode,
          courseName: e.courseName,
          letter: effectiveLetter,
        });
      }
    }
    const items = [...takenPe.values()];
    const passedCount = items.filter((i) => i.letter && i.letter !== 'F').length;
    const missingCount = Math.max(0, requiredCount - passedCount);
    return { requiredCount, items, passedCount, missingCount };
  }, [bundle?.terms]);

  // Condition courses synced with study plan (KHHT) + taken (*) courses
  const syncedConditionCourses = useMemo(() => {
    const planCodes = new Set((bundle?.plan ?? []).map((p) => p.courseCode));
    return progress.conditionCourses.filter(
      (c) =>
        !isPhysicalEducation(c.courseCode) &&
        (planCodes.size === 0 || planCodes.has(c.courseCode) || c.status === 'passed' || c.status === 'in-progress')
    );
  }, [progress.conditionCourses, bundle?.plan]);

  // Letter grade distribution — strictly exclude (*) condition courses and GDTC
  const letterDist = useMemo(() => {
    const counts: Record<string, number> = { A: 0, 'B+': 0, B: 0, 'C+': 0, C: 0, 'D+': 0, D: 0, F: 0 };
    for (const t of bundle?.terms ?? []) {
      for (const e of t.enrollments) {
        if (!e.letter || e.credits <= 0) continue;
        if (e.isCondition || isConditionByName(e.courseName) || isPhysicalEducation(e.courseCode)) continue;
        if (counts[e.letter] !== undefined) {
          counts[e.letter] = (counts[e.letter] ?? 0) + 1;
        }
      }
    }
    return Object.entries(counts).map(([letter, count]) => ({ letter, count }));
  }, [bundle?.terms]);

  const maxBarCount = Math.max(4, ...letterDist.map((d) => d.count));

  const handleCurriculumFile = async (file: File) => {
    setImportError(null);
    try {
      const json = JSON.parse(await file.text());
      const parsed = CurriculumSchema.safeParse(json);
      if (!parsed.success) {
        setImportError('File CTĐT không đúng định dạng JSON chuẩn.');
        return;
      }
      await importCurriculum(parsed.data);
    } catch {
      setImportError('Không đọc được file JSON chương trình đào tạo.');
    }
  };

  return (
    <div className="space-y-5">
      {progress.mode === 'khht-fallback' ? (
        <InfoBanner>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>
              Đang tính theo KHHT ({bundle?.plan?.reduce((s, p) => s + p.credits, 0) ?? 0} tín chỉ), chưa có khung chương trình đào tạo đầy đủ.
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-1.5 text-[12px]">
                <span>Tổng TC yêu cầu</span>
                <input
                  type="number"
                  min={60}
                  max={220}
                  value={manualTotalCredits ?? 150}
                  onChange={(e) => setManualTotalCredits(Number(e.target.value) || 150)}
                  className="tabular-nums h-8 w-20 rounded-[8px] border px-2 text-right text-[var(--text-primary)]"
                  style={{ backgroundColor: 'var(--bg-page)', borderColor: 'var(--hairline-strong)' }}
                />
              </label>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex h-8 items-center gap-1.5 rounded-[8px] border px-3 text-[12px] font-medium text-[var(--text-primary)]"
                style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline-strong)' }}
              >
                <Upload className="h-3.5 w-3.5" strokeWidth={1.6} />
                Nhập CTĐT (JSON)
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".json"
                hidden
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleCurriculumFile(f);
                }}
              />
            </div>
          </div>
        </InfoBanner>
      ) : null}

      {importError ? <ErrorBanner message={importError} /> : null}

      {/* CARD 1: Top Full-Width Credit Progress Card */}
      <section
        className="rounded-[16px] border p-5"
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--hairline)',
          boxShadow: 'var(--shadow-sm)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <GraduationCap className="h-5 w-5 text-[var(--accent)]" strokeWidth={1.8} />
            <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
              Tiến trình tín chỉ tốt nghiệp
            </h2>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="tabular-nums inline-flex items-baseline gap-1 text-[14px] font-semibold text-[var(--text-primary)]">
              <SlidingNumber value={progress.earnedCredits} animateOnMount />
              <span className="text-[var(--text-muted)]">/ {progress.requiredCredits} tín chỉ</span>
            </span>
            <span
              className="tabular-nums inline-flex items-center rounded-full px-2.5 py-0.5 text-[12px] font-bold text-white"
              style={{ background: 'var(--btn-primary-bg)' }}
            >
              <SlidingNumber value={progress.percent} suffix="%" animateOnMount />
            </span>
          </div>
        </div>

        {/* [A4] 4-Segment True-Proportion Degree Partition Bar */}
        <div className="mt-3.5">
          <DegreePartitionBar
            segments={partitionSegments}
            totalRequired={progress.requiredCredits}
          />
        </div>

        {/* 2-Column Group Sub-cards */}
        <div className="mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-2">
          {progress.groups.map((g, gIdx) => {
            const hasCredits = g.earnedCredits > 0;
            return (
              <div
                key={g.id}
                className="rounded-[13px] border p-3.5"
                style={{
                  backgroundColor: hasCredits ? 'var(--accent-subtle)' : 'var(--bg-card-subtle)',
                  borderColor: hasCredits ? 'var(--accent-border)' : 'var(--hairline)',
                }}
              >
                <div className="flex items-center justify-between gap-2 text-[13px]">
                  <span className="font-medium text-[var(--text-primary)]">{g.name}</span>
                  <span
                    className="tabular-nums font-semibold"
                    style={{ color: hasCredits ? 'var(--accent)' : 'var(--text-muted)' }}
                  >
                    {g.earnedCredits} / {g.requiredCredits} TC ({g.percent}%)
                  </span>
                </div>
                <div className="mt-2.5">
                  <AnimatedProgress
                    percent={g.percent}
                    color={hasCredits ? 'var(--accent-mid)' : 'var(--hairline-strong)'}
                    height={7}
                    delay={0.14 + gIdx * 0.05}
                    ariaLabel={g.name}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Middle Row: 7/12 Condition Courses & GDTC + 5/12 Letter Grade Bar Chart */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* CARD 2: Left 7/12 — Học phần điều kiện (*) & GDTC */}
        <section
          className="rounded-[16px] border p-5 lg:col-span-7"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--hairline)',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <div>
            <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
              Học phần điều kiện (*) &amp; GDTC
            </h2>
            <p className="mt-0.5 text-[12px] text-[var(--text-muted)]">
              Đồng bộ theo kế hoạch học tập • Không tính vào ĐTB tích lũy
            </p>
          </div>

          <ul className="mt-4 divide-y text-[13px]" style={{ borderColor: 'var(--hairline)' }}>
            {syncedConditionCourses.map((c) => {
              const isPassed = c.status === 'passed';
              return (
                <li
                  key={c.courseCode}
                  className="flex items-center justify-between gap-3 py-2.5 first:pt-1 last:pb-1"
                >
                  <div className="min-w-0">
                    <span className="tabular-nums mr-2 font-semibold text-[var(--text-muted)]">
                      {c.courseCode}
                    </span>
                    <span className="font-medium text-[var(--text-primary)]">{c.courseName}</span>
                  </div>
                  {isPassed ? (
                    <span
                      className="inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-0.5 text-[12px] font-semibold"
                      style={{
                        backgroundColor: 'var(--positive-soft)',
                        color: 'var(--positive)',
                        borderColor: 'rgba(21, 128, 61, 0.2)',
                      }}
                    >
                      <Check className="h-3 w-3" strokeWidth={2.2} />
                      Đạt ({c.latestLetter})
                    </span>
                  ) : (
                    <span
                      className="inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-[12px] font-medium"
                      style={{ backgroundColor: 'var(--bg-raised)', color: 'var(--text-muted)' }}
                    >
                      {STATUS_LABELS[c.status]}
                    </span>
                  )}
                </li>
              );
            })}

            {/* Physical Education (GDTC) taken items */}
            {peSummary.items.map((pe) => {
              const passed = Boolean(pe.letter && pe.letter !== 'F');
              return (
                <li key={pe.courseCode} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <span className="tabular-nums mr-2 font-semibold text-[var(--text-muted)]">
                      {pe.courseCode}
                    </span>
                    <span className="font-medium text-[var(--text-primary)]">{pe.courseName}</span>
                  </div>
                  {passed ? (
                    <span
                      className="inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-0.5 text-[12px] font-semibold"
                      style={{
                        backgroundColor: 'var(--positive-soft)',
                        color: 'var(--positive)',
                        borderColor: 'rgba(21, 128, 61, 0.2)',
                      }}
                    >
                      <Check className="h-3 w-3" strokeWidth={2.2} />
                      Đạt ({pe.letter})
                    </span>
                  ) : (
                    <span
                      className="inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-[12px] font-medium"
                      style={{ backgroundColor: 'var(--bg-raised)', color: 'var(--text-muted)' }}
                    >
                      Đang học
                    </span>
                  )}
                </li>
              );
            })}

            {/* GDTC Summary Row */}
            <li className="flex items-center justify-between gap-3 pt-2.5">
              <div className="min-w-0">
                <span className="tabular-nums mr-2 font-semibold text-[var(--text-muted)]">GDTC</span>
                <span className="font-medium text-[var(--text-primary)]">
                  Giáo dục thể chất ({peSummary.passedCount}/{peSummary.requiredCount} học phần)
                </span>
              </div>
              {peSummary.missingCount === 0 ? (
                <span
                  className="inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-0.5 text-[12px] font-semibold"
                  style={{
                    backgroundColor: 'var(--positive-soft)',
                    color: 'var(--positive)',
                    borderColor: 'rgba(21, 128, 61, 0.2)',
                  }}
                >
                  <Check className="h-3 w-3" strokeWidth={2.2} />
                  Đã đủ
                </span>
              ) : (
                <span
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[12px] font-semibold"
                  style={{ backgroundColor: 'var(--warning-soft)', color: 'var(--warning)' }}
                >
                  <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: 'var(--warning)' }} />
                  Còn thiếu {peSummary.missingCount} học phần
                </span>
              )}
            </li>
          </ul>
        </section>

        {/* CARD 3: Right 5/12 — Phân bố điểm chữ (Multi-color Bar Chart) */}
        <section
          className="flex flex-col rounded-[16px] border p-5 lg:col-span-5"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--hairline)',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <div>
            <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">Phân bố điểm chữ</h2>
            <p className="mt-0.5 text-[12px] text-[var(--text-muted)]">
              Không tính các học phần điều kiện (*) và GDTC
            </p>
          </div>

          <div className="mt-4 min-h-[260px] flex-1 w-full">
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={letterDist} margin={{ top: 22, right: 8, bottom: 4, left: -20 }}>
                <CartesianGrid stroke="var(--hairline)" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="letter"
                  tick={{ fill: 'var(--text-muted)', fontSize: 12, fontWeight: 500 }}
                  axisLine={{ stroke: 'var(--hairline)' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  domain={[0, maxBarCount]}
                  tick={{ fill: 'var(--text-muted)', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: 'var(--accent-soft)', opacity: 0.45 }}
                  contentStyle={{
                    backgroundColor: 'var(--bg-card)',
                    borderColor: 'var(--hairline)',
                    borderRadius: 12,
                    fontSize: 12,
                    boxShadow: 'var(--shadow-float)',
                  }}
                />
                <Bar dataKey="count" name="Số học phần" radius={[6, 6, 0, 0]} maxBarSize={36}>
                  {letterDist.map((entry) => (
                    <Cell key={entry.letter} fill={LETTER_BAR_COLORS[entry.letter] ?? '#2563EB'} />
                  ))}
                  <LabelList
                    dataKey="count"
                    position="top"
                    offset={6}
                    style={{
                      fill: 'var(--text-secondary)',
                      fontSize: 11.5,
                      fontWeight: 600,
                    }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* CARD 4: Bottom Full-Width Filterable Course List */}
      <section
        className="overflow-hidden rounded-[16px] border"
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--hairline)',
          boxShadow: 'var(--shadow-sm)',
        }}
      >
        <div
          className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4"
          style={{ borderColor: 'var(--hairline)' }}
        >
          <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
            Danh sách học phần theo trạng thái
          </h2>
          <GlidePillTabs
            groupId="progress-status-tabs"
            ariaLabel="Lọc danh sách học phần theo trạng thái"
            size="sm"
            value={filter}
            onChange={setFilter}
            options={(['in-progress', 'passed', 'failed'] as Array<Exclude<CourseStatus, 'missing'>>).map(
              (st) => ({
                id: st,
                label: `${STATUS_LABELS[st]} (${progress.byStatus[st].length})`,
              })
            )}
          />
        </div>

        <motion.div layout transition={SPRING_GENTLE} className="overflow-x-auto">
          <AnimatePresence mode="wait" initial={false}>
            <motion.table
              key={filter}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: EASE_OUT }}
              className="w-full text-[13px]"
            >
              <thead>
                <tr
                  className="border-b text-[12px] text-[var(--text-muted)]"
                  style={{ borderColor: 'var(--hairline)', backgroundColor: 'var(--bg-page)' }}
                >
                  <th className="px-5 py-2.5 text-left font-medium">Mã HP</th>
                  <th className="px-3 py-2.5 text-left font-medium">Tên học phần</th>
                  <th className="px-3 py-2.5 text-right font-medium">Tín chỉ</th>
                  <th className="px-5 py-2.5 text-right font-medium">Kết quả</th>
                </tr>
              </thead>
              <tbody>
                {progress.byStatus[filter].length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-5 py-8 text-center text-[var(--text-muted)]">
                      Không có học phần nào trong nhóm này
                    </td>
                  </tr>
                ) : (
                  progress.byStatus[filter].map((c) => {
                    const gradeBadge = c.latestLetter ? getGradeBadgeStyle(c.latestLetter as LetterGrade) : null;
                    return (
                      <tr
                        key={c.courseCode}
                        className="border-b transition-colors last:border-b-0 hover:bg-[var(--bg-page)]"
                        style={{ borderColor: 'var(--hairline)' }}
                      >
                        <td className="tabular-nums px-5 py-3 font-semibold text-[var(--text-primary)]">
                          {c.courseCode}
                        </td>
                        <td className="px-3 py-3 font-medium text-[var(--text-primary)]">{c.courseName}</td>
                        <td className="tabular-nums px-3 py-3 text-right text-[var(--text-secondary)]">
                          {c.credits}
                        </td>
                        <td className="px-5 py-3 text-right">
                          {c.status === 'in-progress' ? (
                            <span
                              className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[12px] font-semibold"
                              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                            >
                              <span
                                className="h-1.5 w-1.5 rounded-full"
                                style={{ backgroundColor: 'var(--accent)' }}
                              />
                              Đang học
                            </span>
                          ) : gradeBadge && c.latestLetter ? (
                            <span
                              className="tabular-nums inline-flex min-w-[34px] items-center justify-center rounded-[7px] px-2 py-0.5 text-[12px] font-bold"
                              style={{ backgroundColor: gradeBadge.bg, color: gradeBadge.color }}
                            >
                              {c.latestLetter}
                            </span>
                          ) : (
                            <span
                              className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[12px] font-semibold"
                              style={{ backgroundColor: 'var(--negative-soft)', color: 'var(--negative)' }}
                            >
                              {STATUS_LABELS[c.status]}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </motion.table>
          </AnimatePresence>
        </motion.div>
      </section>
    </div>
  );
}
