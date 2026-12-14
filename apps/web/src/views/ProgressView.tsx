import { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Upload } from 'lucide-react';
import { computeProgressReport, type CourseStatus } from '@ctu-planner/domain';
import { isConditionByName, isPhysicalEducation } from '@ctu-planner/regulations';
import { CurriculumSchema } from '@ctu-planner/schema';
import { usePlannerStore } from '../store';
import { ErrorBanner, InfoBanner } from '../components/StateBlocks';
import {
  AnimatedProgress,
  EASE_OUT,
  MotionHighlightPill,
  SPRING_GENTLE,
  SlidingNumber,
} from '../components/animate-ui/primitives';
import { SpotlightCard } from '../components/animate-ui/effects';

const STATUS_LABELS: Record<CourseStatus, string> = {
  missing: 'Còn thiếu',
  'in-progress': 'Đang học',
  passed: 'Đã đạt',
  failed: 'Cần học lại',
};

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

  // Physical Education (GDTC) tracking: only list courses that have name/grade; otherwise summarize missing out of 4
  const peSummary = useMemo(() => {
    const requiredCount = 4;
    const takenPe = new Map<string, { courseCode: string; courseName: string; letter?: string }>();
    for (const t of bundle?.terms ?? []) {
      for (const e of t.enrollments) {
        if (!isPhysicalEducation(e.courseCode)) continue;
        if (!e.courseName && !e.letter) continue;
        takenPe.set(e.courseCode, {
          courseCode: e.courseCode,
          courseName: e.courseName,
          letter: e.letter,
        });
      }
    }
    const items = [...takenPe.values()];
    const passedCount = items.filter((i) => i.letter && i.letter !== 'F').length;
    const missingCount = Math.max(0, requiredCount - passedCount);
    return { requiredCount, items, passedCount, missingCount };
  }, [bundle?.terms]);

  // Condition courses synced strictly with study plan (KHHT) + taken (*) courses
  const syncedConditionCourses = useMemo(() => {
    const planCodes = new Set((bundle?.plan ?? []).map((p) => p.courseCode));
    return progress.conditionCourses.filter(
      (c) =>
        !isPhysicalEducation(c.courseCode) &&
        (planCodes.size === 0 || planCodes.has(c.courseCode) || c.status === 'passed' || c.status === 'in-progress')
    );
  }, [progress.conditionCourses, bundle?.plan]);
  // Letter grade distribution (US-9) — strictly exclude (*) condition courses and GDTC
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
    <div className="space-y-6">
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
                  className="font-mono-num h-8 w-20 rounded-[8px] border px-2 text-right text-[var(--text-primary)]"
                  style={{ backgroundColor: 'var(--bg-page)', borderColor: 'var(--hairline-strong)' }}
                />
              </label>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex h-8 items-center gap-1.5 rounded-[8px] border px-3 text-[12px] font-medium text-[var(--text-primary)]"
                style={{ backgroundColor: 'var(--bg-page)', borderColor: 'var(--hairline-strong)' }}
              >
                <Upload className="h-3.5 w-3.5" strokeWidth={1.5} />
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

      {/* Main total progress bar */}
      <SpotlightCard
        className="rounded-[12px] border p-5"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline)' }}
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-[16px] font-medium text-[var(--text-primary)]">Tiến trình tín chỉ tốt nghiệp</h2>
          <span className="font-mono-num inline-flex items-baseline gap-1 text-[15px] font-medium text-[var(--text-primary)]">
            <SlidingNumber value={progress.earnedCredits} animateOnMount />
            <span>/ {progress.requiredCredits} tín chỉ (</span>
            <SlidingNumber value={progress.percent} suffix="%" animateOnMount />
            <span>)</span>
          </span>
        </div>
        <div className="mt-3">
          <AnimatedProgress
            percent={progress.percent}
            color="var(--accent)"
            height={12}
            delay={0.22}
            ariaLabel="Tiến trình tín chỉ tốt nghiệp"
          />
        </div>

        {/* Group bars */}
        <div className="mt-5 space-y-3">
          {progress.groups.map((g, gIdx) => (
            <div key={g.id} className="space-y-1">
              <div className="flex items-center justify-between text-[13px]">
                <span className="text-[var(--text-primary)]">{g.name}</span>
                <span className="font-mono-num text-[var(--text-secondary)]">
                  {g.earnedCredits}/{g.requiredCredits} TC
                </span>
              </div>
              <AnimatedProgress
                percent={g.percent}
                color="var(--text-secondary)"
                height={6}
                delay={0.34 + gIdx * 0.08}
                ariaLabel={g.name}
              />
            </div>
          ))}
        </div>
      </SpotlightCard>

      {/* Condition courses + Grade distribution chart */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <SpotlightCard
          className="rounded-[12px] border p-5"
          style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline)' }}
        >
          <h2 className="text-[16px] font-medium text-[var(--text-primary)]">Học phần điều kiện (*) & GDTC</h2>
          <p className="mt-1 text-[12px] text-[var(--text-secondary)]">
            Đồng bộ theo kế hoạch học tập; không tính vào ĐTB tích lũy
          </p>
          <ul className="mt-3 divide-y text-[13px]" style={{ borderColor: 'var(--hairline)' }}>
            {syncedConditionCourses.map((c) => (
              <li key={c.courseCode} className="flex items-center justify-between gap-2 py-2">
                <div className="min-w-0">
                  <span className="font-mono-num mr-2 text-[var(--text-muted)]">{c.courseCode}</span>
                  <span className="text-[var(--text-primary)]">{c.courseName}</span>
                </div>
                <span
                  className="shrink-0 rounded-[6px] px-2 py-0.5 text-[12px] font-medium"
                  style={
                    c.status === 'passed'
                      ? { backgroundColor: 'var(--positive-soft)', color: 'var(--positive)' }
                      : { backgroundColor: 'var(--bg-raised)', color: 'var(--text-secondary)' }
                  }
                >
                  {c.status === 'passed' ? `Đạt (${c.latestLetter})` : STATUS_LABELS[c.status]}
                </span>
              </li>
            ))}

            {/* Physical Education (GDTC): list taken/graded ones, plus missing summary out of 4 */}
            {peSummary.items.map((pe) => (
              <li key={pe.courseCode} className="flex items-center justify-between gap-2 py-2">
                <div className="min-w-0">
                  <span className="font-mono-num mr-2 text-[var(--text-muted)]">{pe.courseCode}</span>
                  <span className="text-[var(--text-primary)]">{pe.courseName}</span>
                </div>
                <span
                  className="shrink-0 rounded-[6px] px-2 py-0.5 text-[12px] font-medium"
                  style={
                    pe.letter && pe.letter !== 'F'
                      ? { backgroundColor: 'var(--positive-soft)', color: 'var(--positive)' }
                      : { backgroundColor: 'var(--bg-raised)', color: 'var(--text-secondary)' }
                  }
                >
                  {pe.letter ? `Đạt (${pe.letter})` : 'Đang học'}
                </span>
              </li>
            ))}

            <li className="flex items-center justify-between gap-2 py-2">
              <div className="min-w-0">
                <span className="font-mono-num mr-2 text-[var(--text-muted)]">GDTC</span>
                <span className="text-[var(--text-primary)]">
                  Giáo dục thể chất ({peSummary.passedCount}/{peSummary.requiredCount} học phần)
                </span>
              </div>
              <span
                className="shrink-0 rounded-[6px] px-2 py-0.5 text-[12px] font-medium"
                style={
                  peSummary.missingCount === 0
                    ? { backgroundColor: 'var(--positive-soft)', color: 'var(--positive)' }
                    : { backgroundColor: 'var(--warning-soft)', color: 'var(--warning)' }
                }
              >
                {peSummary.missingCount === 0
                  ? 'Đã đủ'
                  : `Còn thiếu ${peSummary.missingCount} học phần`}
              </span>
            </li>
          </ul>
        </SpotlightCard>

        <SpotlightCard
          className="rounded-[12px] border p-5"
          style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline)' }}
        >
          <h2 className="text-[16px] font-medium text-[var(--text-primary)]">Phân bố điểm chữ</h2>
          <p className="mt-1 text-[12px] text-[var(--text-secondary)]">
            Không tính các học phần điều kiện (*) và GDTC
          </p>
          <div className="mt-3 h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={letterDist} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
                <CartesianGrid stroke="var(--hairline-strong)" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="letter"
                  tick={{ fill: 'var(--text-muted)', fontSize: 12, fontFamily: 'var(--font-mono)' }}
                  axisLine={{ stroke: 'var(--hairline-strong)' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: 'var(--text-muted)', fontSize: 12, fontFamily: 'var(--font-mono)' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--bg-card)',
                    borderColor: 'var(--hairline-strong)',
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="count" name="Số học phần" fill="var(--accent)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </SpotlightCard>
      </div>

      {/* Filterable course list */}
      <section
        className="overflow-hidden rounded-[12px] border"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline)' }}
      >
        <div
          className="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-3"
          style={{ borderColor: 'var(--hairline)' }}
        >
          <h2 className="text-[15px] font-medium text-[var(--text-primary)]">Danh sách học phần theo trạng thái</h2>
          <div className="flex flex-wrap gap-1.5">
            {(['in-progress', 'passed', 'failed'] as Array<Exclude<CourseStatus, 'missing'>>).map((st) => {
              const active = filter === st;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => setFilter(st)}
                  className="relative h-8 rounded-[8px] px-3 text-[12px] font-medium"
                  style={{ color: active ? 'var(--accent)' : 'var(--text-secondary)' }}
                >
                  {active ? (
                    <MotionHighlightPill
                      layoutId="progress-status-filter"
                      className="rounded-[8px]"
                      style={{ backgroundColor: 'var(--accent-soft)' }}
                    />
                  ) : null}
                  <span className="relative z-10">
                    {STATUS_LABELS[st]} ({progress.byStatus[st].length})
                  </span>
                </button>
              );
            })}
          </div>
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
                  <th className="px-5 py-2 text-left font-normal">Mã HP</th>
                  <th className="px-3 py-2 text-left font-normal">Tên học phần</th>
                  <th className="px-3 py-2 text-right font-normal">Tín chỉ</th>
                  <th className="px-5 py-2 text-right font-normal">Kết quả</th>
                </tr>
              </thead>
              <tbody>
                {progress.byStatus[filter].length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-5 py-6 text-center text-[var(--text-muted)]">
                      Không có học phần nào trong nhóm này
                    </td>
                  </tr>
                ) : (
                  progress.byStatus[filter].map((c) => (
                    <tr key={c.courseCode} className="border-b last:border-b-0" style={{ borderColor: 'var(--hairline)' }}>
                      <td className="font-mono-num px-5 py-2">{c.courseCode}</td>
                      <td className="px-3 py-2 text-[var(--text-primary)]">{c.courseName}</td>
                      <td className="font-mono-num px-3 py-2 text-right text-[var(--text-secondary)]">{c.credits}</td>
                      <td className="font-mono-num px-5 py-2 text-right text-[var(--text-secondary)]">
                        {c.latestLetter ?? STATUS_LABELS[c.status]}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </motion.table>
          </AnimatePresence>
        </motion.div>
      </section>
    </div>
  );
}
