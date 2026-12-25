import { Fragment, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeftRight,
  BarChart3,
  Filter,
  GraduationCap,
  RotateCcw,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  computeEarnedLetterCreditSummary,
  computeGpaReport,
  computeTargetCreditMixOptions,
  computeTargetGpa,
} from '@ctu-planner/domain';
import { DEFAULT_REGULATIONS, score10ToLetter } from '@ctu-planner/regulations';
import { formatTermLabel, type LetterGrade } from '@ctu-planner/schema';
import { usePlannerStore } from '../store';
import { ComponentScoreDrawer } from '../components/ComponentScoreDrawer';
import { InlineCourseMorphCalculator } from '../components/InlineCourseMorphCalculator';
import {
  GlidePillTabs,
  GpaBandMeter,
  MechanicalOdometer,
} from '../components/CreativeAcademicWidgets';
import {
  DUR_BASE,
  EASE_OUT,
  MotionHighlightPill,
  SlidingNumber,
  SPRING_SNAPPY,
} from '../components/animate-ui/primitives';

function getGradeBadgeStyle(letter?: LetterGrade): { bg: string; color: string } {
  switch (letter) {
    case 'A':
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

function getClassBadgeStyle(name: string): { bg: string; color: string } {
  const lower = name.toLowerCase();
  if (lower.includes('xuất sắc')) return { bg: 'var(--teal-soft)', color: 'var(--teal)' };
  if (lower.includes('giỏi')) return { bg: 'var(--accent-soft)', color: 'var(--accent)' };
  if (lower.includes('khá')) return { bg: 'var(--warning-soft)', color: 'var(--warning)' };
  return { bg: 'var(--bg-raised)', color: 'var(--text-secondary)' };
}

export function GradesView() {
  const {
    bundle,
    whatIf,
    courseComponents,
    manualTotalCredits,
    setWhatIfGrade,
    resetWhatIf,
    setCourseComponents,
  } = usePlannerStore();

  const [subTab, setSubTab] = useState<'ledger' | 'target'>('ledger');
  const [termFilter, setTermFilter] = useState<string>('all');
  const [inlineMorphKey, setInlineMorphKey] = useState<string | null>(null);
  const [drawerCourse, setDrawerCourse] = useState<{
    termKey: string;
    courseCode: string;
    courseName: string;
  } | null>(null);

  // Target GPA controls
  const [targetGpa, setTargetGpa] = useState(3.6);
  const [remainingCreditsInput, setRemainingCreditsInput] = useState<number | null>(null);
  const [selectedMixId, setSelectedMixId] = useState<string>('a-bplus');
  const [customACredits, setCustomACredits] = useState<number | null>(null);

  const baseGpa = useMemo(() => computeGpaReport(bundle?.terms ?? []), [bundle?.terms]);
  const simGpa = useMemo(
    () => computeGpaReport(bundle?.terms ?? [], { whatIf }),
    [bundle?.terms, whatIf]
  );

  const delta = Math.round((simGpa.cumulativeGpa4 - baseGpa.cumulativeGpa4) * 100) / 100;

  const reversedTerms = useMemo(() => [...simGpa.terms].reverse(), [simGpa.terms]);
  const visibleTerms = useMemo(
    () => (termFilter === 'all' ? reversedTerms : reversedTerms.filter((t) => t.termKey === termFilter)),
    [reversedTerms, termFilter]
  );

  const ungradedCourses = useMemo(() => {
    const out: Array<{ courseCode: string; courseName: string; credits: number }> = [];
    for (const t of bundle?.terms ?? []) {
      for (const e of t.enrollments) {
        if (e.credits > 0 && !e.letter && e.specialGrade !== 'M' && e.specialGrade !== 'W' && !e.isCondition) {
          out.push({ courseCode: e.courseCode, courseName: e.courseName, credits: e.credits });
        }
      }
    }
    return out;
  }, [bundle?.terms]);

  const defaultRemaining = Math.max(
    1,
    (bundle?.curriculum?.totalCreditsRequired ?? manualTotalCredits ?? 168) - baseGpa.totalEarnedCredits
  );
  const effectiveRemaining = remainingCreditsInput ?? defaultRemaining;

  const targetResult = useMemo(
    () =>
      computeTargetGpa({
        currentGpa4: baseGpa.cumulativeGpa4,
        currentGpaCredits: baseGpa.cumulativeGpaCredits,
        remainingGpaCredits: effectiveRemaining,
        targetGpa4: targetGpa,
        remainingCourses: ungradedCourses,
      }),
    [baseGpa.cumulativeGpa4, baseGpa.cumulativeGpaCredits, effectiveRemaining, targetGpa, ungradedCourses]
  );

  const earnedLetterSummary = useMemo(
    () => computeEarnedLetterCreditSummary(bundle?.terms ?? []),
    [bundle?.terms]
  );

  const creditMix = useMemo(
    () =>
      computeTargetCreditMixOptions({
        currentGpa4: baseGpa.cumulativeGpa4,
        currentGpaCredits: baseGpa.cumulativeGpaCredits,
        remainingGpaCredits: effectiveRemaining,
        targetGpa4: targetGpa,
        customACredits: customACredits ?? undefined,
      }),
    [baseGpa.cumulativeGpa4, baseGpa.cumulativeGpaCredits, effectiveRemaining, targetGpa, customACredits]
  );

  const activeMixPlan =
    selectedMixId === 'custom' && creditMix.customPlan
      ? creditMix.customPlan
      : creditMix.options.find((o) => o.id === selectedMixId) ?? creditMix.options[0];

  const baseClassStyle = getClassBadgeStyle(baseGpa.classification.name);
  const simClassStyle = getClassBadgeStyle(simGpa.classification.name);

  return (
    <div className="space-y-5">
      {/* 3. Sub-header Row: Dual-Layer Glide Pill Tabs + Term Filter Dropdown */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <GlidePillTabs
          groupId="grades-subtab"
          ariaLabel="Chế độ xem Điểm và GPA"
          value={subTab}
          onChange={setSubTab}
          options={[
            { id: 'ledger', label: 'Bảng điểm & mô phỏng' },
            { id: 'target', label: 'Điểm mục tiêu' },
          ]}
        />

        {subTab === 'ledger' ? (
          <div className="relative inline-flex items-center">
            <Filter
              className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[var(--text-muted)]"
              strokeWidth={1.7}
            />
            <select
              value={termFilter}
              onChange={(e) => setTermFilter(e.target.value)}
              aria-label="Lọc theo học kỳ"
              className="h-9 cursor-pointer rounded-[10px] border pl-8 pr-8 text-[13px] font-medium text-[var(--text-primary)]"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--hairline)',
                boxShadow: 'var(--shadow-sm)',
              }}
            >
              <option value="all">Tất cả học kỳ ({reversedTerms.length})</option>
              {reversedTerms.map((t) => (
                <option key={t.termKey} value={t.termKey}>
                  {formatTermLabel({ academicYear: t.academicYear, term: t.term })}
                </option>
              ))}
            </select>
          </div>
        ) : null}
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {subTab === 'ledger' ? (
          /* 4. Main 2-Column Layout: Left 8/12 Ledger Tables, Right 4/12 Sticky Simulation Panel */
          <motion.div
            key="grades-ledger"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: DUR_BASE, ease: EASE_OUT }}
            className="grid grid-cols-1 gap-5 xl:grid-cols-12"
          >
            {/* Left 8/12: Semester Tables */}
            <div className="space-y-5 xl:col-span-8">
              {visibleTerms.map((term, termIdx) => (
                <motion.section
                  key={term.termKey}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: termIdx * 0.06, ease: EASE_OUT }}
                  className="overflow-hidden rounded-[16px] border"
                  style={{
                    backgroundColor: 'var(--bg-card)',
                    borderColor: 'var(--hairline)',
                    boxShadow: 'var(--shadow-sm)',
                  }}
                >
                  {/* Semester Header + Status Pill */}
                  <div
                    className="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-4"
                    style={{ borderColor: 'var(--hairline)' }}
                  >
                    <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">
                      {formatTermLabel({ academicYear: term.academicYear, term: term.term })}
                    </h2>
                    <span
                      className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
                      style={
                        term.isOfficialFinalized
                          ? {
                              backgroundColor: 'var(--positive-soft)',
                              color: 'var(--positive)',
                              borderColor: 'rgba(21, 128, 61, 0.22)',
                            }
                          : {
                              backgroundColor: 'var(--warning-soft)',
                              color: 'var(--warning)',
                              borderColor: 'var(--warning-border)',
                            }
                      }
                    >
                      {term.isOfficialFinalized ? 'Đã chốt' : 'Chưa chốt (tạm tính)'}
                    </span>
                  </div>

                  {term.discrepancies.length > 0 ? (
                    <div
                      className="flex items-start gap-2 border-b px-5 py-2.5 text-[12px]"
                      style={{
                        backgroundColor: 'var(--warning-soft)',
                        borderColor: 'var(--hairline)',
                        color: 'var(--warning)',
                      }}
                    >
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.7} />
                      <div>
                        {term.discrepancies.map((d) => (
                          <div key={d.field}>
                            Tự tính ({d.computed.toFixed(2)}) lệch {d.diff.toFixed(2)} so với số của trường (
                            {d.official.toFixed(2)}). {d.reasonHint}
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {/* Mobile Compact Course Cards (< 768px) — zero horizontal scrolling */}
                  <div className="divide-y md:hidden" style={{ borderColor: 'var(--hairline)' }}>
                    {term.items.map((item) => {
                      const key = `${term.termKey}:${item.courseCode}`;
                      const canSimulate =
                        item.credits > 0 &&
                        (!item.letter || item.isSimulated) &&
                        item.specialGrade !== 'M' &&
                        item.specialGrade !== 'W';
                      const gradeStyle = getGradeBadgeStyle(item.letter);

                      return (
                        <div
                          key={`mob-${key}`}
                          className="p-4 space-y-2.5"
                          style={{
                            backgroundColor: item.isSimulated ? 'var(--warning-soft)' : undefined,
                          }}
                        >
                          <div className="flex items-start justify-between gap-2.5">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-mono-num text-[12.5px] font-bold text-[var(--accent)]">
                                  {item.courseCode}
                                </span>
                                <span className="font-mono-num text-[11.5px] text-[var(--text-muted)]">
                                  {item.credits} TC
                                </span>
                                {item.isSimulated ? (
                                  <span
                                    className="rounded-full px-2 py-0.5 text-[10px] font-bold"
                                    style={{ backgroundColor: 'var(--highlight-pill-bg)', color: 'var(--warning)' }}
                                  >
                                    Dự kiến
                                  </span>
                                ) : null}
                              </div>
                              <div className="mt-0.5 text-[13.5px] font-semibold leading-snug text-[var(--text-primary)]">
                                {item.courseName}
                              </div>
                              {item.isCondition ? (
                                <span className="text-[11px] text-[var(--text-muted)]">
                                  Không tính vào TB tích lũy
                                </span>
                              ) : null}
                            </div>

                            <div className="flex shrink-0 items-center gap-2">
                              {item.score10 !== undefined && !canSimulate ? (
                                <span className="font-mono-num text-[13px] font-semibold text-[var(--text-secondary)]">
                                  {item.score10.toFixed(1)}
                                </span>
                              ) : null}
                              {item.letter ? (
                                <span
                                  className="font-mono-num inline-flex min-w-[34px] items-center justify-center rounded-[7px] px-2 py-0.5 text-[12px] font-bold"
                                  style={{ backgroundColor: gradeStyle.bg, color: gradeStyle.color }}
                                >
                                  {item.letter}
                                </span>
                              ) : item.specialGrade ? (
                                <span
                                  className="font-mono-num inline-flex min-w-[34px] items-center justify-center rounded-[7px] px-2 py-0.5 text-[12px] font-bold"
                                  style={
                                    item.specialGrade === 'M'
                                      ? { backgroundColor: 'var(--grade-a-bg)', color: 'var(--grade-a-fg)' }
                                      : { backgroundColor: 'var(--bg-raised)', color: 'var(--text-secondary)' }
                                  }
                                >
                                  {item.specialGrade}
                                </span>
                              ) : null}
                            </div>
                          </div>

                          {(canSimulate || item.credits > 0) ? (
                            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                              {canSimulate ? (
                                <div className="flex flex-wrap items-center gap-1">
                                  {(['A', 'B+', 'B', 'C+', 'C'] as const).map((lg) => {
                                    const picked = item.isSimulated && item.letter === lg;
                                    return (
                                      <button
                                        key={lg}
                                        type="button"
                                        onClick={() =>
                                          setWhatIfGrade(key, picked ? null : { letter: lg })
                                        }
                                        className="font-mono-num min-h-[34px] min-w-[36px] rounded-[8px] border px-2 text-[12px] font-bold transition-colors"
                                        style={
                                          picked
                                            ? {
                                                backgroundColor: 'var(--accent)',
                                                borderColor: 'var(--accent)',
                                                color: '#FFFFFF',
                                              }
                                            : {
                                                backgroundColor: 'var(--bg-card)',
                                                borderColor: 'var(--hairline-strong)',
                                                color: 'var(--text-secondary)',
                                              }
                                        }
                                      >
                                        {lg}
                                      </button>
                                    );
                                  })}
                                </div>
                              ) : (
                                <span className="font-mono-num text-[12px] text-[var(--text-muted)]">
                                  Thang 4: {item.gpa4 !== undefined ? item.gpa4.toFixed(1) : '--'}
                                </span>
                              )}

                              {item.credits > 0 ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (canSimulate) {
                                      setInlineMorphKey((cur) => (cur === key ? null : key));
                                    } else {
                                      setDrawerCourse({
                                        termKey: term.termKey,
                                        courseCode: item.courseCode,
                                        courseName: item.courseName,
                                      });
                                    }
                                  }}
                                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[9px] border px-3 text-[12px] font-semibold"
                                  style={{
                                    borderColor: inlineMorphKey === key ? 'var(--accent)' : 'var(--hairline-strong)',
                                    backgroundColor: inlineMorphKey === key ? 'var(--accent-soft)' : 'var(--bg-card)',
                                    color: inlineMorphKey === key ? 'var(--accent)' : 'var(--text-primary)',
                                  }}
                                >
                                  <ArrowLeftRight className="h-3.5 w-3.5 text-[var(--accent)]" strokeWidth={1.75} />
                                  {inlineMorphKey === key ? 'Thu gọn' : 'Tính điểm thi'}
                                </button>
                              ) : null}
                            </div>
                          ) : null}

                          <AnimatePresence initial={false}>
                            {inlineMorphKey === key ? (
                              <InlineCourseMorphCalculator
                                key={`mob-morph-${key}`}
                                courseCode={item.courseCode}
                                courseName={item.courseName}
                                initialComponents={courseComponents[item.courseCode]}
                                onSaveComponents={setCourseComponents}
                                onApplyWhatIf={(score10, letter) => setWhatIfGrade(key, { score10, letter })}
                                onOpenFullDrawer={() => {
                                  setInlineMorphKey(null);
                                  setDrawerCourse({
                                    termKey: term.termKey,
                                    courseCode: item.courseCode,
                                    courseName: item.courseName,
                                  });
                                }}
                                onClose={() => setInlineMorphKey(null)}
                              />
                            ) : null}
                          </AnimatePresence>
                        </div>
                      );
                    })}
                  </div>

                  {/* Desktop 7-Column Precision Table (>= 768px) */}
                  <div className="hidden overflow-x-auto md:block">
                    <table className="w-full min-w-[660px] text-[13px]">
                      <thead>
                        <tr
                          className="border-b text-[12px] text-[var(--text-muted)]"
                          style={{ borderColor: 'var(--hairline)', backgroundColor: 'var(--bg-page)' }}
                        >
                          <th className="px-5 py-2.5 text-left font-medium">Mã HP</th>
                          <th className="px-3 py-2.5 text-left font-medium">Tên học phần</th>
                          <th className="px-3 py-2.5 text-right font-medium">TC</th>
                          <th className="px-3 py-2.5 text-right font-medium">T.Hợp</th>
                          <th className="px-3 py-2.5 text-center font-medium">Chữ</th>
                          <th className="px-3 py-2.5 text-right font-medium">Thang 4</th>
                          <th className="px-5 py-2.5 text-right font-medium">Thành phần</th>
                        </tr>
                      </thead>
                      <tbody>
                        {term.items.map((item) => {
                          const key = `${term.termKey}:${item.courseCode}`;
                          const canSimulate =
                            item.credits > 0 &&
                            (!item.letter || item.isSimulated) &&
                            item.specialGrade !== 'M' &&
                            item.specialGrade !== 'W';
                          const simVal = whatIf[key];
                          const gradeStyle = getGradeBadgeStyle(item.letter);
                          const isInlineOpen = inlineMorphKey === key;

                          return (
                            <Fragment key={key}>
                              <tr
                                className="border-b transition-colors last:border-b-0 hover:bg-[var(--bg-page)]"
                                style={{
                                  borderColor: 'var(--hairline)',
                                  backgroundColor: item.isSimulated ? 'var(--warning-soft)' : undefined,
                                }}
                              >
                                <td className="tabular-nums px-5 py-3 font-semibold text-[var(--text-primary)]">
                                  {item.courseCode}
                                </td>
                                <td className="px-3 py-3 text-[var(--text-primary)]">
                                  <div className="font-medium leading-snug">{item.courseName}</div>
                                  {item.isCondition ? (
                                    <span className="mt-0.5 block text-[11px] text-[var(--text-muted)]">
                                      Không tính vào TB tích lũy
                                    </span>
                                  ) : null}
                                </td>
                                <td className="tabular-nums px-3 py-3 text-right text-[var(--text-secondary)]">
                                  {item.credits}
                                </td>
                                <td className="tabular-nums px-3 py-3 text-right">
                                  {canSimulate ? (
                                    <div className="inline-flex flex-col items-end">
                                      <input
                                        type="number"
                                        step="0.1"
                                        min={0}
                                        max={10}
                                        placeholder="--"
                                        aria-label={`Điểm dự kiến cho ${item.courseCode}`}
                                        value={simVal?.score10 ?? ''}
                                        onChange={(e) => {
                                          const raw = e.target.value;
                                          if (raw === '') {
                                            setWhatIfGrade(key, null);
                                          } else {
                                            const num = Math.max(0, Math.min(10, Number(raw)));
                                            setWhatIfGrade(key, {
                                              score10: num,
                                              letter: score10ToLetter(num),
                                            });
                                          }
                                        }}
                                        className="tabular-nums h-8 w-[68px] rounded-[8px] border border-dashed px-2 text-right text-[13px] font-semibold"
                                        style={
                                          item.isSimulated
                                            ? {
                                                borderColor: '#F59E0B',
                                                color: 'var(--warning)',
                                                backgroundColor: 'var(--highlight-pill-bg)',
                                              }
                                            : {
                                                borderColor: 'var(--hairline-strong)',
                                                color: 'var(--text-primary)',
                                                backgroundColor: 'var(--bg-page)',
                                              }
                                        }
                                      />
                                      {item.isSimulated ? (
                                        <span
                                          className="mt-0.5 text-[10px] font-semibold"
                                          style={{ color: 'var(--warning)' }}
                                        >
                                          Dự kiến
                                        </span>
                                      ) : null}
                                    </div>
                                  ) : item.score10 !== undefined ? (
                                    <span className="font-medium text-[var(--text-primary)]">
                                      {item.score10.toFixed(1)}
                                    </span>
                                  ) : (
                                    <span className="text-[var(--text-muted)]">--</span>
                                  )}
                                </td>
                                <td className="px-3 py-3 text-center">
                                  {item.letter ? (
                                    <span
                                      className="tabular-nums inline-flex min-w-[34px] items-center justify-center rounded-[7px] px-2 py-0.5 text-[12px] font-bold"
                                      style={{ backgroundColor: gradeStyle.bg, color: gradeStyle.color }}
                                    >
                                      {item.letter}
                                    </span>
                                  ) : item.specialGrade ? (
                                    <span
                                      className="tabular-nums inline-flex min-w-[34px] items-center justify-center rounded-[7px] px-2 py-0.5 text-[12px] font-bold"
                                      style={
                                        item.specialGrade === 'M'
                                          ? { backgroundColor: 'var(--grade-a-bg)', color: 'var(--grade-a-fg)' }
                                          : { backgroundColor: 'var(--bg-raised)', color: 'var(--text-secondary)' }
                                      }
                                      title={
                                        item.specialGrade === 'M'
                                          ? 'Miễn học phần'
                                          : item.specialGrade === 'I'
                                          ? 'Hoãn thi'
                                          : 'Rút học phần'
                                      }
                                    >
                                      {item.specialGrade}
                                    </span>
                                  ) : (
                                    <span className="text-[var(--text-muted)]">--</span>
                                  )}
                                </td>
                                <td className="tabular-nums px-3 py-3 text-right font-medium text-[var(--text-secondary)]">
                                  {item.gpa4 !== undefined ? item.gpa4.toFixed(1) : '--'}
                                </td>
                                <td className="px-5 py-3 text-right">
                                  {item.credits > 0 ? (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (canSimulate) {
                                          setInlineMorphKey((cur) => (cur === key ? null : key));
                                        } else {
                                          setDrawerCourse({
                                            termKey: term.termKey,
                                            courseCode: item.courseCode,
                                            courseName: item.courseName,
                                          });
                                        }
                                      }}
                                      className="inline-flex h-8 items-center gap-1.5 rounded-[8px] border px-2.5 text-[12px] font-medium transition-colors"
                                      style={
                                        isInlineOpen
                                          ? {
                                              borderColor: 'var(--accent)',
                                              backgroundColor: 'var(--accent-soft)',
                                              color: 'var(--accent)',
                                            }
                                          : item.isSimulated
                                          ? {
                                              borderColor: '#F59E0B',
                                              backgroundColor: 'var(--bg-card)',
                                              color: 'var(--warning)',
                                            }
                                          : {
                                              borderColor: 'var(--hairline)',
                                              backgroundColor: 'var(--bg-card)',
                                              color: 'var(--text-secondary)',
                                            }
                                      }
                                    >
                                      <ArrowLeftRight className="h-3 w-3" strokeWidth={1.7} />
                                      {isInlineOpen ? 'Đóng' : 'Tính'}
                                    </button>
                                  ) : null}
                                </td>
                              </tr>
                              <tr
                                className={isInlineOpen ? 'border-b last:border-b-0' : ''}
                                style={{
                                  borderColor: 'var(--hairline)',
                                  backgroundColor: isInlineOpen ? 'var(--bg-card-subtle)' : undefined,
                                }}
                              >
                                <td colSpan={7} className={isInlineOpen ? 'px-5 py-3' : 'p-0'}>
                                  <AnimatePresence initial={false}>
                                    {isInlineOpen ? (
                                      <InlineCourseMorphCalculator
                                        key={`desk-morph-${key}`}
                                        courseCode={item.courseCode}
                                        courseName={item.courseName}
                                        initialComponents={courseComponents[item.courseCode]}
                                        onSaveComponents={setCourseComponents}
                                        onApplyWhatIf={(score10, letter) =>
                                          setWhatIfGrade(key, { score10, letter })
                                        }
                                        onOpenFullDrawer={() => {
                                          setInlineMorphKey(null);
                                          setDrawerCourse({
                                            termKey: term.termKey,
                                            courseCode: item.courseCode,
                                            courseName: item.courseName,
                                          });
                                        }}
                                        onClose={() => setInlineMorphKey(null)}
                                      />
                                    ) : null}
                                  </AnimatePresence>
                                </td>
                              </tr>
                            </Fragment>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Semester Summary Pill Bar */}
                  <div
                    className="flex flex-wrap items-center justify-between gap-2 border-t px-5 py-3 text-[12px]"
                    style={{ borderColor: 'var(--hairline)', backgroundColor: 'var(--bg-page)' }}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="tabular-nums inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-medium text-[var(--text-secondary)]"
                        style={{ backgroundColor: 'var(--bg-raised)' }}
                      >
                        <BarChart3 className="h-3.5 w-3.5 text-[var(--accent)]" strokeWidth={1.7} />
                        ĐTB học kỳ: <strong className="text-[var(--text-primary)]">{term.termGpa4.toFixed(2)}</strong>
                      </span>
                      <span
                        className="tabular-nums inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-medium text-[var(--text-secondary)]"
                        style={{ backgroundColor: 'var(--bg-raised)' }}
                      >
                        <TrendingUp className="h-3.5 w-3.5 text-[var(--positive)]" strokeWidth={1.7} />
                        ĐTB tích lũy:{' '}
                        <strong className="text-[var(--text-primary)]">{term.cumulativeGpa4.toFixed(2)}</strong>
                      </span>
                      <span
                        className="tabular-nums inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-medium text-[var(--text-secondary)]"
                        style={{ backgroundColor: 'var(--bg-raised)' }}
                      >
                        <GraduationCap className="h-3.5 w-3.5 text-[var(--teal)]" strokeWidth={1.7} />
                        TC tích lũy: <strong className="text-[var(--text-primary)]">{term.totalEarnedCredits}</strong>
                      </span>
                    </div>

                    {term.official?.trainingScore !== undefined ? (
                      <span className="tabular-nums text-[var(--text-muted)]">
                        Rèn luyện: <strong className="text-[var(--text-primary)]">{term.official.trainingScore}</strong>
                        {term.official.trainingLabel ? ` (${term.official.trainingLabel})` : ''}
                      </span>
                    ) : null}
                  </div>
                </motion.section>
              ))}
            </div>

            {/* Right 4/12: Sticky Simulation Panel */}
            <aside className="xl:col-span-4 xl:sticky xl:top-[84px] xl:self-start">
              <div
                className="relative overflow-hidden rounded-[16px] border p-5"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  borderColor: 'var(--hairline)',
                  boxShadow: 'var(--shadow-sm)',
                }}
              >

                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">
                    GPA nếu đạt như dự kiến
                  </h2>
                  <span
                    className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                    style={{ backgroundColor: 'var(--warning-soft)', color: 'var(--warning)' }}
                  >
                    Ước tính
                  </span>
                </div>

                {/* Main GPA (Per-Digit Mechanical Odometer) + Clean GPA Classification Band Meter */}
                <div className="mt-4">
                  <div className="flex items-baseline gap-1.5">
                    <span
                      className="tabular-nums text-[36px] font-bold leading-none transition-colors"
                      style={{ color: 'var(--accent)' }}
                    >
                      <MechanicalOdometer value={simGpa.cumulativeGpa4} decimals={2} />
                    </span>
                    <span className="tabular-nums text-[14px] font-medium text-[var(--text-muted)]">/ 4.00</span>
                  </div>

                  {/* Delta Badge */}
                  <div className="mt-2.5">
                    {delta === 0 ? (
                      <span className="tabular-nums text-[12px] text-[var(--text-muted)]">
                        Chưa đổi so với hiện tại ({baseGpa.cumulativeGpa4.toFixed(2)})
                      </span>
                    ) : (
                      <motion.span
                        key={delta}
                        initial={{ opacity: 0.4, scale: 0.94 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={SPRING_SNAPPY}
                        className="tabular-nums inline-flex items-center gap-1 rounded-[8px] border px-2.5 py-1 text-[12px] font-semibold"
                        style={
                          delta > 0
                            ? {
                                backgroundColor: 'var(--positive-soft)',
                                color: 'var(--positive)',
                                borderColor: 'rgba(21, 128, 61, 0.18)',
                              }
                            : {
                                backgroundColor: 'var(--negative-soft)',
                                color: 'var(--negative)',
                                borderColor: 'rgba(185, 28, 28, 0.18)',
                              }
                        }
                      >
                        {delta > 0 ? (
                          <TrendingUp className="h-3.5 w-3.5" strokeWidth={2} />
                        ) : (
                          <TrendingDown className="h-3.5 w-3.5" strokeWidth={2} />
                        )}
                        {delta > 0 ? `+${delta.toFixed(2)}` : `−${Math.abs(delta).toFixed(2)}`} so với hiện tại (
                        {baseGpa.cumulativeGpa4.toFixed(2)})
                      </motion.span>
                    )}
                  </div>

                  <GpaBandMeter
                    value={simGpa.cumulativeGpa4}
                    baseValue={baseGpa.cumulativeGpa4}
                    hasSimulation={simGpa.hasSimulation}
                  />
                </div>

                {/* Comparison Box: Current vs Projected */}
                <div
                  className="mt-4 divide-y rounded-[10px] border text-[13px]"
                  style={{ backgroundColor: 'var(--bg-page)', borderColor: 'var(--hairline)' }}
                >
                  <div className="flex items-center justify-between px-3.5 py-2.5">
                    <span className="text-[var(--text-secondary)]">Hiện tại:</span>
                    <div className="flex items-center gap-2">
                      <span className="tabular-nums font-bold text-[var(--text-primary)]">
                        {baseGpa.cumulativeGpa4.toFixed(2)}
                      </span>
                      <span
                        className="rounded-full px-2 py-0.5 text-[11px] font-semibold"
                        style={{ backgroundColor: baseClassStyle.bg, color: baseClassStyle.color }}
                      >
                        {baseGpa.classification.name}
                      </span>
                    </div>
                  </div>
                  <div
                    className="flex items-center justify-between px-3.5 py-2.5"
                    style={{ borderColor: 'var(--hairline)' }}
                  >
                    <span className="text-[var(--text-secondary)]">Dự kiến:</span>
                    <div className="flex items-center gap-2">
                      <span className="tabular-nums font-bold text-[var(--text-primary)]">
                        {simGpa.cumulativeGpa4.toFixed(2)}
                      </span>
                      <span
                        className="rounded-full px-2 py-0.5 text-[11px] font-semibold"
                        style={{ backgroundColor: simClassStyle.bg, color: simClassStyle.color }}
                      >
                        {simGpa.classification.name}
                      </span>
                    </div>
                  </div>
                </div>

                <p className="mt-3.5 text-[12px] leading-relaxed text-[var(--text-muted)]">
                  {simGpa.hasSimulation
                    ? `Đang áp dụng ${simGpa.simulatedCount} học phần dự kiến. Xếp loại dự kiến: ${simGpa.classification.name}.`
                    : 'Nhập điểm hệ 10 trực tiếp vào các ô viền đứt nét của môn chưa có điểm để xem GPA thay đổi tức thì.'}
                </p>

                <button
                  type="button"
                  disabled={!simGpa.hasSimulation}
                  onClick={() => resetWhatIf()}
                  className="mt-4 inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-[10px] border text-[13px] font-semibold transition-colors hover:bg-[var(--bg-raised)] disabled:cursor-not-allowed disabled:opacity-45"
                  style={{
                    backgroundColor: 'var(--bg-card)',
                    borderColor: 'var(--hairline-strong)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.8} />
                  Đặt lại giả định
                </button>
              </div>
            </aside>
          </motion.div>
        ) : (
          /* Target GPA sub-tab (Modern SaaS styled) */
          <motion.div
            key="grades-target"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: DUR_BASE, ease: EASE_OUT }}
            className="space-y-5"
          >
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <motion.section
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0, ease: EASE_OUT }}
                className="rounded-[16px] border p-5 space-y-4"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  borderColor: 'var(--hairline)',
                  boxShadow: 'var(--shadow-sm)',
                }}
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">Chọn mục tiêu GPA</h2>
                  <span
                    className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                    style={{ backgroundColor: 'var(--warning-soft)', color: 'var(--warning)' }}
                  >
                    Ước tính
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  {DEFAULT_REGULATIONS.classification.slice(0, 3).map((band) => {
                    const active = Math.abs(targetGpa - band.minGpa4) < 0.01;
                    return (
                      <motion.button
                        key={band.name}
                        type="button"
                        whileTap={{ scale: 0.97 }}
                        onClick={() => {
                          setTargetGpa(band.minGpa4);
                          setCustomACredits(null);
                        }}
                        className="relative h-9 rounded-[10px] border px-3.5 text-[13px] font-semibold transition-colors"
                        style={{
                          color: active ? '#FFFFFF' : 'var(--text-primary)',
                          backgroundColor: active ? 'transparent' : 'var(--bg-page)',
                          borderColor: active ? 'transparent' : 'var(--hairline)',
                        }}
                      >
                        {active ? (
                          <MotionHighlightPill
                            layoutId="target-band-pill"
                            className="rounded-[10px]"
                            style={{
                              background: 'var(--nav-active-bg)',
                            }}
                          />
                        ) : null}
                        <span className="relative z-10">
                          {band.name} (≥ {band.minGpa4.toFixed(2)})
                        </span>
                      </motion.button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="block space-y-1.5 text-[13px]">
                    <span className="font-medium text-[var(--text-secondary)]">GPA mục tiêu (thang 4)</span>
                    <input
                      type="number"
                      step="0.05"
                      min={2.0}
                      max={4.0}
                      value={targetGpa}
                      onChange={(e) => {
                        const raw = e.target.value.trim();
                        if (raw === '') {
                          setTargetGpa(0);
                        } else {
                          const parsed = Number(raw);
                          setTargetGpa(Number.isFinite(parsed) ? Math.max(0, Math.min(4, parsed)) : 0);
                        }
                        setCustomACredits(null);
                      }}
                      className="tabular-nums h-9 w-full rounded-[10px] border px-3 text-[var(--text-primary)]"
                      style={{ backgroundColor: 'var(--bg-page)', borderColor: 'var(--hairline-strong)' }}
                    />
                  </label>

                  <label className="block space-y-1.5 text-[13px]">
                    <span className="font-medium text-[var(--text-secondary)]">Số tín chỉ tính điểm còn lại</span>
                    <input
                      type="number"
                      min={1}
                      max={200}
                      value={effectiveRemaining}
                      onChange={(e) => {
                        setRemainingCreditsInput(Math.max(1, Number(e.target.value) || 1));
                        setCustomACredits(null);
                      }}
                      className="tabular-nums h-9 w-full rounded-[10px] border px-3 text-[var(--text-primary)]"
                      style={{ backgroundColor: 'var(--bg-page)', borderColor: 'var(--hairline-strong)' }}
                    />
                  </label>
                </div>

                <motion.div
                  layout
                  className="rounded-[12px] border p-4 transition-colors"
                  style={{
                    backgroundColor: targetResult.feasible ? 'var(--bg-page)' : 'var(--negative-soft)',
                    borderColor: targetResult.feasible ? 'var(--hairline)' : 'var(--negative)',
                  }}
                >
                  {targetResult.feasible ? (
                    <>
                      <div className="text-[13px] text-[var(--text-secondary)]">
                        GPA trung bình cần đạt cho {effectiveRemaining} tín chỉ còn lại
                      </div>
                      <div className="mt-1.5 text-[32px] font-bold" style={{ color: 'var(--accent)' }}>
                        <MechanicalOdometer value={targetResult.requiredGpa4} decimals={2} />
                      </div>
                      <p className="mt-1 text-[12px] text-[var(--text-muted)]">
                        GPA tối đa có thể đạt nếu toàn bộ học phần còn lại đạt A: {targetResult.maxPossibleGpa4.toFixed(2)}
                      </p>
                    </>
                  ) : (
                    <>
                      <div className="text-[14px] font-semibold" style={{ color: 'var(--negative)' }}>
                        Không thể đạt {targetGpa.toFixed(2)} với {effectiveRemaining} tín chỉ còn lại
                      </div>
                      <p className="mt-1 text-[13px] text-[var(--text-primary)]">
                        GPA tối đa có thể đạt là{' '}
                        <span className="tabular-nums font-semibold">{targetResult.maxPossibleGpa4.toFixed(2)}</span> nếu đạt A tất cả học phần còn lại.
                      </p>
                    </>
                  )}
                </motion.div>
              </motion.section>

              <motion.section
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0.06, ease: EASE_OUT }}
                className="rounded-[16px] border p-5"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  borderColor: 'var(--hairline)',
                  boxShadow: 'var(--shadow-sm)',
                }}
              >
                <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
                  Gợi ý điểm cho các môn đang học
                </h2>
                {targetResult.suggestions.length === 0 ? (
                  <p className="mt-3 text-[13px] text-[var(--text-muted)]">
                    Không có học phần đang học chưa có điểm để phân bổ.
                  </p>
                ) : (
                  <table className="mt-3 w-full text-[13px]">
                    <thead>
                      <tr className="border-b text-[12px] text-[var(--text-muted)]" style={{ borderColor: 'var(--hairline)' }}>
                        <th className="py-2 text-left font-medium">Mã HP</th>
                        <th className="py-2 text-left font-medium">Tên học phần</th>
                        <th className="py-2 text-right font-medium">TC</th>
                        <th className="py-2 text-right font-medium">Mức gợi ý</th>
                      </tr>
                    </thead>
                    <tbody>
                      {targetResult.suggestions.map((s) => (
                        <tr key={s.courseCode} className="border-b last:border-b-0" style={{ borderColor: 'var(--hairline)' }}>
                          <td className="tabular-nums py-2.5 font-semibold">{s.courseCode}</td>
                          <td className="py-2.5 text-[var(--text-primary)]">{s.courseName}</td>
                          <td className="tabular-nums py-2.5 text-right text-[var(--text-secondary)]">{s.credits}</td>
                          <td className="tabular-nums py-2.5 text-right font-semibold text-[var(--accent)]">
                            {s.suggestedLetter} ({s.suggestedGpa4.toFixed(1)})
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </motion.section>
            </div>

            {/* Credit-mix table & plans */}
            <motion.section
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.12, ease: EASE_OUT }}
              className="rounded-[16px] border p-5 space-y-5"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--hairline)',
                boxShadow: 'var(--shadow-sm)',
              }}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
                    Bảng phân bố điểm chữ &amp; số tín chỉ cần đạt
                  </h2>
                  <p className="mt-1 text-[13px] text-[var(--text-muted)]">
                    Chỉ thống kê các học phần tính vào GPA tích lũy (không tính học phần điều kiện có dấu (*) và GDTC)
                  </p>
                </div>
                <span
                  className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                  style={{ backgroundColor: 'var(--warning-soft)', color: 'var(--warning)' }}
                >
                  Ước tính
                </span>
              </div>

              {creditMix.feasible ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                    {creditMix.options.map((opt) => {
                      const active = selectedMixId === opt.id;
                      return (
                        <div key={opt.id} className="interactive-card rounded-[12px]">
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.98 }}
                            onClick={() => setSelectedMixId(opt.id)}
                            className="relative h-full w-full rounded-[12px] border p-3.5 text-left transition-colors"
                            style={{
                              backgroundColor: active ? 'transparent' : 'var(--bg-page)',
                              borderColor: active ? 'transparent' : 'var(--hairline)',
                            }}
                          >
                            {active ? (
                              <MotionHighlightPill
                                layoutId="credit-mix-pill"
                                className="rounded-[12px]"
                                style={{
                                  backgroundColor: 'var(--accent-soft)',
                                  border: '1px solid var(--accent)',
                                }}
                              />
                            ) : null}
                            <div className="relative z-10">
                              <div className="text-[12px] font-medium text-[var(--text-secondary)]">{opt.label}</div>
                              <div className="mt-1 text-[13px] font-semibold text-[var(--text-primary)]">
                                {opt.summaryText}
                              </div>
                            </div>
                          </motion.button>
                        </div>
                      );
                    })}
                  </div>

                  <div
                    className="rounded-[12px] border p-4 space-y-2.5"
                    style={{ backgroundColor: 'var(--bg-page)', borderColor: 'var(--hairline)' }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
                      <span className="text-[var(--text-secondary)]">
                        Tự chỉnh số tín chỉ đạt điểm A trong {effectiveRemaining} TC còn lại
                      </span>
                      <span className="tabular-nums font-semibold text-[var(--accent)]">
                        <SlidingNumber value={customACredits ?? creditMix.minACreditsWithBPlus} /> / {effectiveRemaining} TC A
                      </span>
                    </div>
                    <div className="relative pt-1 pb-4">
                      <input
                        type="range"
                        min={0}
                        max={effectiveRemaining}
                        value={customACredits ?? creditMix.minACreditsWithBPlus}
                        onChange={(e) => {
                          setCustomACredits(Number(e.target.value));
                          setSelectedMixId('custom');
                        }}
                        className="w-full accent-[var(--accent)]"
                        aria-label="Kéo chỉnh số tín chỉ đạt điểm A"
                      />
                      {/* [A8] Effort Slider Recommended Balance Marker */}
                      {(() => {
                        const recommendedA = Math.min(
                          effectiveRemaining,
                          Math.max(creditMix.minACreditsWithBPlus, Math.round(creditMix.minACreditsWithBPlus + 6))
                        );
                        const recPct = Math.max(6, Math.min(92, (recommendedA / Math.max(1, effectiveRemaining)) * 100));
                        return (
                          <button
                            type="button"
                            onClick={() => {
                              setCustomACredits(recommendedA);
                              setSelectedMixId('custom');
                            }}
                            style={{ left: `${recPct}%` }}
                            className="font-mono-num absolute bottom-0 -translate-x-1/2 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-semibold transition-colors hover:border-[var(--accent)]"
                            title="Mức cân bằng khuyên dùng (dự phòng an toàn +6 TC A so với ngưỡng tối thiểu)"
                          >
                            <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: 'var(--teal)' }} />
                            <span style={{ color: 'var(--teal)' }}>Khuyên dùng: {recommendedA} TC A</span>
                          </button>
                        );
                      })()}
                    </div>
                    {creditMix.customPlan ? (
                      (() => {
                        const belowTarget = creditMix.customPlan.projectedGpa4 + 1e-6 < targetGpa;
                        const entries = Object.entries(creditMix.customPlan.breakdown).filter(
                          ([, creds]) => (creds ?? 0) > 0
                        );
                        return (
                          <motion.div
                            layout
                            className="relative mt-2 flex flex-wrap items-center justify-between gap-3 overflow-hidden rounded-[10px] border px-3.5 py-2.5 transition-colors"
                            style={{
                              backgroundColor: belowTarget ? 'var(--warning-soft)' : 'var(--bg-card)',
                              borderColor: belowTarget ? 'var(--warning)' : 'var(--hairline)',
                            }}
                          >
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                {entries.map(([letter, creds]) => (
                                  <span
                                    key={letter}
                                    className="tabular-nums inline-flex items-center rounded-[7px] border px-2.5 py-0.5 text-[12px] font-semibold text-[var(--text-primary)]"
                                    style={{
                                      backgroundColor: 'var(--bg-page)',
                                      borderColor: 'var(--hairline-strong)',
                                    }}
                                  >
                                    {creds} TC {letter}
                                  </span>
                                ))}
                              </div>
                              <AnimatePresence initial={false}>
                                {belowTarget ? (
                                  <motion.div
                                    key="below-target-msg"
                                    initial={{ opacity: 0, y: -4, height: 0 }}
                                    animate={{ opacity: 1, y: 0, height: 'auto' }}
                                    exit={{ opacity: 0, y: -4, height: 0 }}
                                    transition={{ duration: 0.18, ease: EASE_OUT }}
                                    className="flex items-center gap-1.5 overflow-hidden text-[12px]"
                                    style={{ color: 'var(--warning)' }}
                                  >
                                    <AlertCircle className="h-3.5 w-3.5 shrink-0" strokeWidth={1.8} />
                                    <span>
                                      Chưa đạt mục tiêu {targetGpa.toFixed(2)} (cần tối thiểu {creditMix.minACreditsWithBPlus} TC A)
                                    </span>
                                  </motion.div>
                                ) : null}
                              </AnimatePresence>
                            </div>

                            <div className="flex items-center gap-2 text-right">
                              <AnimatePresence initial={false}>
                                {belowTarget ? (
                                  <motion.span
                                    key="below-target-icon"
                                    initial={{ opacity: 0, scale: 0.65, rotate: -12 }}
                                    animate={{ opacity: 1, scale: 1, rotate: [0, -8, 8, -4, 0] }}
                                    exit={{ opacity: 0, scale: 0.7 }}
                                    transition={{ duration: 0.34, ease: EASE_OUT }}
                                    className="inline-flex shrink-0"
                                  >
                                    <AlertCircle
                                      className="h-5 w-5"
                                      style={{ color: 'var(--warning)' }}
                                      strokeWidth={1.8}
                                      aria-label="GPA dự kiến thấp hơn mục tiêu"
                                    />
                                  </motion.span>
                                ) : null}
                              </AnimatePresence>
                              <div>
                                <div className="text-[11px] text-[var(--text-muted)]">GPA dự kiến</div>
                                <div
                                  className="text-[22px] font-bold leading-none transition-colors"
                                  style={{ color: belowTarget ? 'var(--warning)' : 'var(--accent)' }}
                                >
                                  <SlidingNumber value={creditMix.customPlan.projectedGpa4} decimals={2} animateOnMount />
                                </div>
                              </div>
                            </div>
                          </motion.div>
                        );
                      })()
                    ) : null}
                  </div>
                </div>
              ) : null}

              <div className="overflow-x-auto">
                <table className="w-full text-[13px]">
                  <thead>
                    <tr
                      className="border-b text-[12px] text-[var(--text-muted)]"
                      style={{ borderColor: 'var(--hairline)', backgroundColor: 'var(--bg-page)' }}
                    >
                      <th className="px-4 py-2.5 text-left font-medium">Điểm chữ</th>
                      <th className="px-3 py-2.5 text-right font-medium">Thang 4</th>
                      <th className="px-3 py-2.5 text-right font-medium">Số môn đã đạt</th>
                      <th className="px-3 py-2.5 text-right font-medium">TC đã đạt</th>
                      <th className="px-4 py-2.5 text-right font-medium">TC cần thêm (theo phương án chọn)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {earnedLetterSummary.map((row) => {
                      const needed = activeMixPlan?.breakdown[row.letter] ?? 0;
                      const badge = getGradeBadgeStyle(row.letter);
                      return (
                        <tr key={row.letter} className="border-b last:border-b-0" style={{ borderColor: 'var(--hairline)' }}>
                          <td className="px-4 py-2.5">
                            <span
                              className="tabular-nums inline-flex min-w-[32px] items-center justify-center rounded-[7px] px-2 py-0.5 text-[12px] font-bold"
                              style={{ backgroundColor: badge.bg, color: badge.color }}
                            >
                              {row.letter}
                            </span>
                          </td>
                          <td className="tabular-nums px-3 py-2.5 text-right text-[var(--text-secondary)]">
                            {row.gpa4.toFixed(1)}
                          </td>
                          <td className="tabular-nums px-3 py-2.5 text-right text-[var(--text-secondary)]">
                            {row.courseCount}
                          </td>
                          <td className="tabular-nums px-3 py-2.5 text-right font-medium text-[var(--text-primary)]">
                            {row.earnedCredits} TC
                          </td>
                          <td
                            className="tabular-nums px-4 py-2.5 text-right font-semibold transition-colors"
                            style={{ color: needed > 0 ? 'var(--accent)' : 'var(--text-muted)' }}
                          >
                            {needed > 0 ? <SlidingNumber value={needed} prefix="+" suffix=" TC" /> : '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </motion.section>
          </motion.div>
        )}
      </AnimatePresence>

      <ComponentScoreDrawer
        courseCode={drawerCourse?.courseCode ?? null}
        courseName={drawerCourse?.courseName ?? ''}
        initialComponents={drawerCourse ? courseComponents[drawerCourse.courseCode] : undefined}
        onSave={setCourseComponents}
        onApplyToWhatIf={(score10) => {
          if (!drawerCourse) return;
          const letter: LetterGrade = score10ToLetter(score10);
          setWhatIfGrade(`${drawerCourse.termKey}:${drawerCourse.courseCode}`, { score10, letter });
        }}
        onClose={() => setDrawerCourse(null)}
      />
    </div>
  );
}
