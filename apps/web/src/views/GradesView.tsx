import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, AlertTriangle, RotateCcw, SlidersHorizontal } from 'lucide-react';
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
import { EstimateBadge } from '../components/StateBlocks';
import {
  EASE_OUT,
  MotionHighlightPill,
  SlidingNumber,
  SPRING_SNAPPY,
} from '../components/animate-ui/primitives';
import { emitParticlesAroundElement } from '../components/animate-ui/particles';
import { BorderBeam, SpotlightCard } from '../components/animate-ui/effects';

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

  const ungradedCourses = useMemo(() => {
    const out: Array<{ courseCode: string; courseName: string; credits: number }> = [];
    for (const t of bundle?.terms ?? []) {
      for (const e of t.enrollments) {
        if (e.credits > 0 && !e.letter && !e.isCondition) {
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

  const simCardRef = useRef<HTMLDivElement>(null);
  const customCardRef = useRef<HTMLDivElement>(null);
  const [simCelebrateKey, setSimCelebrateKey] = useState(0);
  const [customCelebrateKey, setCustomCelebrateKey] = useState(0);
  const prevSimGpaRef = useRef(simGpa.cumulativeGpa4);
  const prevReachedTargetRef = useRef<boolean | null>(null);

  // Trigger BorderBeam + soft emerald wash + perimeter geometric particles when crossing Giỏi/Xuất sắc
  useEffect(() => {
    const prev = prevSimGpaRef.current;
    const cur = simGpa.cumulativeGpa4;
    prevSimGpaRef.current = cur;
    if (!simGpa.hasSimulation) return;
    if ((prev < 3.2 && cur >= 3.2) || (prev < 3.6 && cur >= 3.6)) {
      setSimCelebrateKey((k) => k + 1);
      emitParticlesAroundElement(simCardRef.current, 'milestone');
    }
  }, [simGpa.cumulativeGpa4, simGpa.hasSimulation]);

  // Trigger BorderBeam + soft wash + perimeter geometric particles when custom slider reaches target GPA
  const customReachedTarget = Boolean(
    creditMix.customPlan && creditMix.customPlan.projectedGpa4 + 1e-6 >= targetGpa
  );
  useEffect(() => {
    if (prevReachedTargetRef.current === false && customReachedTarget) {
      setCustomCelebrateKey((k) => k + 1);
      emitParticlesAroundElement(customCardRef.current, 'milestone');
    }
    prevReachedTargetRef.current = customReachedTarget;
  }, [customReachedTarget]);

  return (
    <div className="space-y-5">
      {/* Sub-tabs with sliding MotionHighlight */}
      <div className="flex items-center gap-2 border-b pb-3" style={{ borderColor: 'var(--hairline)' }}>
        {(
          [
            { id: 'ledger', label: 'Bảng điểm & mô phỏng' },
            { id: 'target', label: 'Điểm mục tiêu' },
          ] as const
        ).map((tab) => {
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className="relative h-9 rounded-[8px] px-3.5 text-[14px] font-medium"
              style={{ color: active ? 'var(--accent)' : 'var(--text-secondary)' }}
            >
              {active ? (
                <MotionHighlightPill
                  layoutId="grades-subtab-pill"
                  className="rounded-[8px]"
                  style={{ backgroundColor: 'var(--accent-soft)' }}
                />
              ) : null}
              <span className="relative z-10">{tab.label}</span>
            </button>
          );
        })}
      </div>

      <AnimatePresence mode="wait" initial={false}>
      {subTab === 'ledger' ? (
        <motion.div
          key="grades-ledger"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.2, ease: EASE_OUT }}
          className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_300px]"
        >
          <div className="space-y-6">
            {[...simGpa.terms].reverse().map((term, termIdx) => (
              <motion.section
                key={term.termKey}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.34, delay: termIdx * 0.07, ease: EASE_OUT }}
                className="overflow-hidden rounded-[12px] border"
                style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline)' }}
              >
                <div
                  className="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-3.5"
                  style={{ borderColor: 'var(--hairline)' }}
                >
                  <h2 className="text-[15px] font-medium text-[var(--text-primary)]">
                    {formatTermLabel({ academicYear: term.academicYear, term: term.term })}
                  </h2>
                  <span className="font-mono-num text-[12px] text-[var(--text-muted)]">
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
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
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

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[640px] text-[13px]">
                    <thead>
                      <tr
                        className="border-b text-[12px] text-[var(--text-muted)]"
                        style={{ borderColor: 'var(--hairline)', backgroundColor: 'var(--bg-page)' }}
                      >
                        <th className="px-4 py-2 text-left font-normal">Mã HP</th>
                        <th className="px-3 py-2 text-left font-normal">Tên học phần</th>
                        <th className="px-3 py-2 text-right font-normal">TC</th>
                        <th className="px-3 py-2 text-right font-normal">T.Hợp</th>
                        <th className="px-3 py-2 text-right font-normal">Chữ</th>
                        <th className="px-3 py-2 text-right font-normal">Thang 4</th>
                        <th className="px-4 py-2 text-right font-normal">Thành phần</th>
                      </tr>
                    </thead>
                    <tbody>
                      {term.items.map((item) => {
                        const key = `${term.termKey}:${item.courseCode}`;
                        const canSimulate = item.credits > 0 && (!item.letter || item.isSimulated);
                        const simVal = whatIf[key];

                        return (
                          <tr
                            key={key}
                            className="border-b transition-colors hover:bg-[var(--bg-raised)]"
                            style={{ borderColor: 'var(--hairline)' }}
                          >
                            <td className="font-mono-num px-4 py-2.5 text-[var(--text-primary)]">
                              {item.courseCode}
                            </td>
                            <td className="px-3 py-2.5 text-[var(--text-primary)]">
                              <div>{item.courseName}</div>
                              {item.isCondition ? (
                                <span className="text-[11px] text-[var(--text-muted)]">
                                  Không tính vào TB tích lũy
                                </span>
                              ) : null}
                            </td>
                            <td className="font-mono-num px-3 py-2.5 text-right text-[var(--text-secondary)]">
                              {item.credits}
                            </td>
                            <td className="font-mono-num px-3 py-2.5 text-right">
                              {canSimulate ? (
                                <div className="inline-flex flex-col items-end">
                                  <input
                                    type="number"
                                    step="0.1"
                                    min={0}
                                    max={10}
                                    placeholder="—"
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
                                    className="font-mono-num h-7 w-16 rounded-[6px] border border-dashed px-1.5 text-right text-[13px]"
                                    style={{
                                      borderColor: item.isSimulated ? 'var(--warning)' : 'var(--hairline-strong)',
                                      color: item.isSimulated ? 'var(--warning)' : 'var(--text-primary)',
                                      backgroundColor: 'var(--bg-page)',
                                    }}
                                  />
                                  {item.isSimulated ? (
                                    <span className="mt-0.5 text-[11px]" style={{ color: 'var(--warning)' }}>
                                      Dự kiến
                                    </span>
                                  ) : null}
                                </div>
                              ) : item.score10 !== undefined ? (
                                item.score10.toFixed(1)
                              ) : (
                                <span className="text-[var(--text-muted)]">—</span>
                              )}
                            </td>
                            <td
                              className="font-mono-num px-3 py-2.5 text-right font-medium"
                              style={{
                                color: item.isSimulated
                                  ? 'var(--warning)'
                                  : item.letter === 'F'
                                  ? 'var(--negative)'
                                  : 'var(--text-primary)',
                              }}
                            >
                              {item.letter ?? '—'}
                            </td>
                            <td className="font-mono-num px-3 py-2.5 text-right text-[var(--text-secondary)]">
                              {item.gpa4 !== undefined ? item.gpa4.toFixed(1) : '—'}
                            </td>
                            <td className="px-4 py-2.5 text-right">
                              {item.credits > 0 ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDrawerCourse({
                                      termKey: term.termKey,
                                      courseCode: item.courseCode,
                                      courseName: item.courseName,
                                    })
                                  }
                                  className="inline-flex h-7 items-center gap-1 rounded-[6px] border px-2 text-[12px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                                  style={{ borderColor: 'var(--hairline-strong)' }}
                                >
                                  <SlidersHorizontal className="h-3 w-3" strokeWidth={1.5} />
                                  Tính
                                </button>
                              ) : null}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Official / computed summary bar */}
                <div
                  className="flex flex-wrap items-center justify-between gap-4 px-5 py-3 text-[12px]"
                  style={{ backgroundColor: 'var(--bg-page)' }}
                >
                  <div className="flex flex-wrap gap-4 text-[var(--text-secondary)]">
                    <span>
                      ĐTB học kỳ:{' '}
                      <strong className="font-mono-num text-[var(--text-primary)]">
                        {term.termGpa4.toFixed(2)}
                      </strong>
                    </span>
                    <span>
                      ĐTB tích lũy:{' '}
                      <strong className="font-mono-num text-[var(--text-primary)]">
                        {term.cumulativeGpa4.toFixed(2)}
                      </strong>
                    </span>
                    <span>
                      TC tích lũy:{' '}
                      <strong className="font-mono-num text-[var(--text-primary)]">
                        {term.totalEarnedCredits}
                      </strong>
                    </span>
                  </div>
                  {term.official?.trainingScore !== undefined ? (
                    <span className="font-mono-num text-[var(--text-muted)]">
                      Rèn luyện: {term.official.trainingScore}
                      {term.official.trainingLabel ? ` (${term.official.trainingLabel})` : ''}
                    </span>
                  ) : null}
                </div>
              </motion.section>
            ))}
          </div>

          {/* Sticky right panel: what-if summary (design.md §5.2) */}
          <aside className="xl:sticky xl:top-6 xl:self-start">
            <SpotlightCard
              className="rounded-[12px] border"
              style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline)' }}
            >
              <div ref={simCardRef} className="relative overflow-hidden rounded-[12px] p-5">
                <BorderBeam triggerKey={simCelebrateKey} color="var(--positive)" softWash radius={12} />
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[15px] font-medium text-[var(--text-primary)]">
                  GPA nếu đạt như dự kiến
                </h2>
                <EstimateBadge />
              </div>

              <div
                className="mt-4 text-[36px] font-medium leading-none transition-colors"
                style={{ color: simGpa.hasSimulation ? 'var(--warning)' : 'var(--accent)' }}
              >
                <SlidingNumber value={simGpa.cumulativeGpa4} decimals={2} animateOnMount />
              </div>

              <div className="mt-2 text-[13px]">
                {delta === 0 ? (
                  <span className="text-[var(--text-muted)]">Chưa đổi so với hiện tại ({baseGpa.cumulativeGpa4.toFixed(2)})</span>
                ) : (
                  <motion.span
                    key={delta}
                    initial={{ opacity: 0.4, scale: 0.94 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={SPRING_SNAPPY}
                    className="font-mono-num inline-block font-medium"
                    style={{ color: delta > 0 ? 'var(--positive)' : 'var(--negative)' }}
                  >
                    {delta > 0 ? `+${delta.toFixed(2)}` : delta.toFixed(2)} so với hiện tại ({baseGpa.cumulativeGpa4.toFixed(2)})
                  </motion.span>
                )}
              </div>

              <p className="mt-3 text-[12px] text-[var(--text-secondary)]">
                {simGpa.hasSimulation
                  ? `Đang áp dụng ${simGpa.simulatedCount} học phần dự kiến. Xếp loại dự kiến: ${simGpa.classification.name}.`
                  : 'Nhập điểm hệ 10 vào các ô viền đứt nét của môn chưa có điểm để xem GPA thay đổi.'}
              </p>

              {simGpa.hasSimulation ? (
                <button
                  type="button"
                  onClick={() => resetWhatIf()}
                  className="mt-4 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-[8px] border text-[13px] font-medium"
                  style={{
                    backgroundColor: 'var(--bg-raised)',
                    borderColor: 'var(--hairline-strong)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
                  Đặt lại giả định
                </button>
              ) : null}
              </div>
            </SpotlightCard>
          </aside>
        </motion.div>
      ) : (
        /* Target GPA sub-tab (US-3) */
        <motion.div
          key="grades-target"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.2, ease: EASE_OUT }}
          className="space-y-6"
        >
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <motion.section
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.34, delay: 0, ease: EASE_OUT }}
              className="rounded-[12px] border p-5 space-y-4"
              style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline)' }}
            >
              <div className="flex items-center justify-between">
                <h2 className="text-[16px] font-medium text-[var(--text-primary)]">Chọn mục tiêu GPA</h2>
                <EstimateBadge />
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
                      className="relative h-9 rounded-[8px] border px-3 text-[13px] font-medium transition-colors"
                      style={{
                        color: active ? 'var(--accent-ink)' : 'var(--text-primary)',
                        backgroundColor: active ? 'transparent' : 'var(--bg-page)',
                        borderColor: active ? 'transparent' : 'var(--hairline-strong)',
                      }}
                    >
                      {active ? (
                        <MotionHighlightPill
                          layoutId="target-band-pill"
                          className="rounded-[8px]"
                          style={{
                            backgroundColor: 'var(--accent)',
                            border: '1px solid var(--accent)',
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
                  <span className="text-[var(--text-secondary)]">GPA mục tiêu (thang 4)</span>
                  <input
                    type="number"
                    step="0.05"
                    min={2.0}
                    max={4.0}
                    value={targetGpa}
                    onChange={(e) => {
                      setTargetGpa(Math.max(0, Math.min(4, Number(e.target.value) || 3.2)));
                      setCustomACredits(null);
                    }}
                    className="font-mono-num h-9 w-full rounded-[8px] border px-3 text-[var(--text-primary)]"
                    style={{ backgroundColor: 'var(--bg-page)', borderColor: 'var(--hairline-strong)' }}
                  />
                </label>

                <label className="block space-y-1.5 text-[13px]">
                  <span className="text-[var(--text-secondary)]">Số tín chỉ tính điểm còn lại</span>
                  <input
                    type="number"
                    min={1}
                    max={200}
                    value={effectiveRemaining}
                    onChange={(e) => {
                      setRemainingCreditsInput(Math.max(1, Number(e.target.value) || 1));
                      setCustomACredits(null);
                    }}
                    className="font-mono-num h-9 w-full rounded-[8px] border px-3 text-[var(--text-primary)]"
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
                    <div className="mt-1 text-[32px] font-medium" style={{ color: 'var(--accent)' }}>
                      <SlidingNumber value={targetResult.requiredGpa4} decimals={2} animateOnMount />
                    </div>
                    <p className="mt-1 text-[12px] text-[var(--text-muted)]">
                      GPA tối đa có thể đạt nếu toàn bộ học phần còn lại đạt A: {targetResult.maxPossibleGpa4.toFixed(2)}
                    </p>
                  </>
                ) : (
                  <>
                    <div className="text-[14px] font-medium" style={{ color: 'var(--negative)' }}>
                      Không thể đạt {targetGpa.toFixed(2)} với {effectiveRemaining} tín chỉ còn lại
                    </div>
                    <p className="mt-1 text-[13px] text-[var(--text-primary)]">
                      GPA tối đa có thể đạt là{' '}
                      <span className="font-mono-num font-medium">{targetResult.maxPossibleGpa4.toFixed(2)}</span> nếu đạt A tất cả học phần còn lại.
                    </p>
                  </>
                )}
              </motion.div>
            </motion.section>

            <motion.section
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.34, delay: 0.07, ease: EASE_OUT }}
              className="rounded-[12px] border p-5"
              style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline)' }}
            >
              <h2 className="text-[16px] font-medium text-[var(--text-primary)]">
                Gợi ý điểm cho các môn đang học
              </h2>
              {targetResult.suggestions.length === 0 ? (
                <p className="mt-3 text-[13px] text-[var(--text-muted)]">
                  Không có học phần đang học chưa có điểm để phân bổ.
                </p>
              ) : (
                <table className="mt-3 w-full text-[13px]">
                  <thead>
                    <tr className="border-b text-[var(--text-muted)]" style={{ borderColor: 'var(--hairline)' }}>
                      <th className="py-2 text-left font-normal">Mã HP</th>
                      <th className="py-2 text-left font-normal">Tên học phần</th>
                      <th className="py-2 text-right font-normal">TC</th>
                      <th className="py-2 text-right font-normal">Mức gợi ý</th>
                    </tr>
                  </thead>
                  <tbody>
                    {targetResult.suggestions.map((s) => (
                      <tr key={s.courseCode} className="border-b" style={{ borderColor: 'var(--hairline)' }}>
                        <td className="font-mono-num py-2">{s.courseCode}</td>
                        <td className="py-2 text-[var(--text-primary)]">{s.courseName}</td>
                        <td className="font-mono-num py-2 text-right text-[var(--text-secondary)]">{s.credits}</td>
                        <td className="font-mono-num py-2 text-right font-medium text-[var(--accent)]">
                          {s.suggestedLetter} ({s.suggestedGpa4.toFixed(1)})
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </motion.section>
          </div>

          {/* Credit-mix table & plans (excluding (*) condition courses) */}
          <motion.section
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.34, delay: 0.14, ease: EASE_OUT }}
            className="rounded-[12px] border p-5 space-y-5"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline)' }}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-[16px] font-medium text-[var(--text-primary)]">
                  Bảng phân bố điểm chữ & số tín chỉ cần đạt
                </h2>
                <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
                  Chỉ thống kê các học phần tính vào GPA tích lũy (không tính học phần điều kiện có dấu (*) và GDTC)
                </p>
              </div>
              <EstimateBadge />
            </div>

            {creditMix.feasible ? (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                  {creditMix.options.map((opt) => {
                    const active = selectedMixId === opt.id;
                    return (
                      <SpotlightCard key={opt.id} className="rounded-[10px]">
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.985 }}
                          onClick={() => setSelectedMixId(opt.id)}
                          className="relative h-full w-full rounded-[10px] border p-3.5 text-left transition-colors"
                          style={{
                            backgroundColor: active ? 'transparent' : 'var(--bg-page)',
                            borderColor: active ? 'transparent' : 'var(--hairline)',
                          }}
                        >
                          {active ? (
                            <MotionHighlightPill
                              layoutId="credit-mix-pill"
                              className="rounded-[10px]"
                              style={{
                                backgroundColor: 'var(--accent-soft)',
                                border: '1px solid var(--accent)',
                              }}
                            />
                          ) : null}
                          <div className="relative z-10">
                            <div className="text-[12px] font-medium text-[var(--text-secondary)]">{opt.label}</div>
                            <div className="mt-1 text-[13px] font-medium text-[var(--text-primary)]">
                              {opt.summaryText}
                            </div>
                          </div>
                        </motion.button>
                      </SpotlightCard>
                    );
                  })}
                </div>

                <div
                  className="rounded-[10px] border p-4 space-y-2"
                  style={{ backgroundColor: 'var(--bg-page)', borderColor: 'var(--hairline)' }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
                    <span className="text-[var(--text-secondary)]">
                      Tự chỉnh số tín chỉ đạt điểm A trong {effectiveRemaining} TC còn lại
                    </span>
                    <span className="font-mono-num font-medium text-[var(--accent)]">
                      <SlidingNumber value={customACredits ?? creditMix.minACreditsWithBPlus} /> / {effectiveRemaining} TC A
                    </span>
                  </div>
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
                  {creditMix.customPlan ? (
                    (() => {
                      const belowTarget = creditMix.customPlan.projectedGpa4 + 1e-6 < targetGpa;
                      const entries = Object.entries(creditMix.customPlan.breakdown).filter(
                        ([, creds]) => (creds ?? 0) > 0
                      );
                      return (
                        <motion.div
                          ref={customCardRef}
                          layout
                          className="relative mt-2 flex flex-wrap items-center justify-between gap-3 overflow-hidden rounded-[8px] border px-3.5 py-2.5 transition-colors"
                          style={{
                            backgroundColor: belowTarget ? 'var(--warning-soft)' : 'var(--bg-card)',
                            borderColor: belowTarget ? 'var(--warning)' : 'var(--hairline)',
                          }}
                        >
                          <BorderBeam triggerKey={customCelebrateKey} color="var(--positive)" softWash radius={8} />
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              {entries.map(([letter, creds]) => (
                                <span
                                  key={letter}
                                  className="font-mono-num inline-flex items-center rounded-[6px] border px-2 py-0.5 text-[12px] font-medium text-[var(--text-primary)]"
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
                                  <AlertCircle className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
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
                                    strokeWidth={1.75}
                                    aria-label="GPA dự kiến thấp hơn mục tiêu"
                                  />
                                </motion.span>
                              ) : null}
                            </AnimatePresence>
                            <div>
                              <div className="text-[11px] text-[var(--text-muted)]">GPA dự kiến</div>
                              <div
                                className="text-[22px] font-medium leading-none transition-colors"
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
                    <th className="px-4 py-2 text-left font-normal">Điểm chữ</th>
                    <th className="px-3 py-2 text-right font-normal">Thang 4</th>
                    <th className="px-3 py-2 text-right font-normal">Số môn đã đạt</th>
                    <th className="px-3 py-2 text-right font-normal">TC đã đạt</th>
                    <th className="px-4 py-2 text-right font-normal">TC cần thêm (theo phương án chọn)</th>
                  </tr>
                </thead>
                <tbody>
                  {earnedLetterSummary.map((row) => {
                    const needed = activeMixPlan?.breakdown[row.letter] ?? 0;
                    return (
                      <tr key={row.letter} className="border-b" style={{ borderColor: 'var(--hairline)' }}>
                        <td className="font-mono-num px-4 py-2 font-medium text-[var(--text-primary)]">
                          {row.letter}
                        </td>
                        <td className="font-mono-num px-3 py-2 text-right text-[var(--text-secondary)]">
                          {row.gpa4.toFixed(1)}
                        </td>
                        <td className="font-mono-num px-3 py-2 text-right text-[var(--text-secondary)]">
                          {row.courseCount}
                        </td>
                        <td className="font-mono-num px-3 py-2 text-right text-[var(--text-primary)]">
                          {row.earnedCredits} TC
                        </td>
                        <td
                          className="font-mono-num px-4 py-2 text-right font-medium transition-colors"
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
