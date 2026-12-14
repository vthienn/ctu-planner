import { useMemo, useRef, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  ChevronRight,
  Image as ImageIcon,
  Layers,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  computeTimetableMetrics,
  detectConflicts,
  formatPeriodsRange,
  formatWeeksRange,
  optimizeTimetable,
  weekdayLabel,
} from '@ctu-planner/domain';
import { hashCourseColor } from '@ctu-planner/ui-tokens';
import { formatTermLabel, type Section, type Weekday } from '@ctu-planner/schema';
import { usePlannerStore } from '../store';
import { TRANSITION_CLASSES } from '../motion';
import { EASE_OUT, MotionHighlightPill, SPRING_GENTLE, SPRING_SNAPPY, SlidingNumber } from '../components/animate-ui/primitives';
import { emitParticlesAroundElement } from '../components/animate-ui/particles';
import { BorderBeam, SpotlightCard, useActionFeedback } from '../components/animate-ui/effects';
import { PeriodStrip } from '../components/PeriodStrip';
import { ShareTimetableModal } from '../components/ShareTimetableModal';

const WEEKDAYS: Weekday[] = [2, 3, 4, 5, 6, 7, 8];
const PERIODS = Array.from({ length: 13 }, (_, i) => i + 1);

const PERIOD_HOURS: Record<number, { start: string; end: string }> = {
  1: { start: '07:00', end: '07:50' },
  2: { start: '07:50', end: '08:40' },
  3: { start: '08:50', end: '09:40' },
  4: { start: '09:40', end: '10:30' },
  5: { start: '10:40', end: '11:30' },
  6: { start: '13:30', end: '14:20' },
  7: { start: '14:20', end: '15:10' },
  8: { start: '15:20', end: '16:10' },
  9: { start: '16:10', end: '17:00' },
  10: { start: '17:45', end: '18:35' },
  11: { start: '18:35', end: '19:25' },
  12: { start: '19:30', end: '20:20' },
  13: { start: '20:20', end: '21:10' },
};

interface GridBlock {
  key: string;
  slotId: string;
  courseCode: string;
  courseName: string;
  groupCode: string;
  instructor?: string;
  room: string;
  weekday: Weekday;
  startPeriod: number;
  span: number;
  timeRange: string;
  weeksLabel: string;
  isPreview: boolean;
  isConflicted: boolean;
}

function splitContiguous(periods: number[]): Array<{ start: number; len: number }> {
  const sorted = [...new Set(periods)].sort((a, b) => a - b);
  if (sorted.length === 0) return [];
  const runs: Array<{ start: number; len: number }> = [];
  let start = sorted[0]!;
  let len = 1;
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] === start + len) {
      len++;
    } else {
      runs.push({ start, len });
      start = sorted[i]!;
      len = 1;
    }
  }
  runs.push({ start, len });
  return runs;
}

export function TimetableView() {
  const {
    bundle,
    scenarios,
    activeScenarioId,
    theme,
    saveScenario,
    deleteScenario,
    setActiveScenarioId,
  } = usePlannerStore();

  const [compareTabOpen, setCompareTabOpen] = useState(false);
  const [activeTopTab, setActiveTopTab] = useState<'scenario' | 'compare'>('scenario');
  const [shareOpen, setShareOpen] = useState(false);
  const [avoidEarly, setAvoidEarly] = useState(false);
  const [minimizeDays, setMinimizeDays] = useState(true);
  const [freeDay, setFreeDay] = useState<Weekday | ''>('');

  const [expandedCourseCode, setExpandedCourseCode] = useState<string | null>(null);
  const [groupQuery, setGroupQuery] = useState('');
  const [hoveredPreview, setHoveredPreview] = useState<{ courseCode: string; groupCode: string } | null>(null);
  const [hoveredBlock, setHoveredBlock] = useState<GridBlock | null>(null);
  const [pickedPulse, setPickedPulse] = useState<{ courseCode: string; key: number }>({
    courseCode: '',
    key: 0,
  });
  const optimizerBtnRef = useRef<HTMLButtonElement>(null);
  const optFeedback = useActionFeedback();

  const isDark =
    theme === 'dark' ||
    (theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);

  const allSections = useMemo(() => {
    const map = new Map<string, Section>();
    for (const s of bundle?.registration?.sections ?? []) {
      map.set(`${s.courseCode}:${s.groupCode}`, s);
    }
    for (const s of bundle?.openSections ?? []) {
      const k = `${s.courseCode}:${s.groupCode}`;
      if (!map.has(k)) map.set(k, s);
    }
    return [...map.values()];
  }, [bundle?.registration?.sections, bundle?.openSections]);

  const sectionsByCourse = useMemo(() => {
    const map = new Map<string, Section[]>();
    for (const s of allSections) {
      if (!map.has(s.courseCode)) map.set(s.courseCode, []);
      map.get(s.courseCode)!.push(s);
    }
    return map;
  }, [allSections]);

  const activeScenario =
    scenarios.find((s) => s.id === activeScenarioId) ?? scenarios[0] ?? null;

  const selectedSections = useMemo(() => {
    if (!activeScenario) return bundle?.registration?.sections ?? [];
    return activeScenario.picks
      .map((p) => allSections.find((s) => s.courseCode === p.courseCode && s.groupCode === p.groupCode))
      .filter((x): x is Section => Boolean(x));
  }, [activeScenario, allSections, bundle?.registration?.sections]);

  const displayedSections = useMemo(() => {
    if (!hoveredPreview) return selectedSections;
    const previewSec = allSections.find(
      (s) => s.courseCode === hoveredPreview.courseCode && s.groupCode === hoveredPreview.groupCode
    );
    if (!previewSec) return selectedSections;
    return [
      ...selectedSections.filter((s) => s.courseCode !== hoveredPreview.courseCode),
      previewSec,
    ];
  }, [selectedSections, hoveredPreview, allSections]);

  const conflicts = useMemo(() => detectConflicts(displayedSections), [displayedSections]);
  const metrics = useMemo(() => computeTimetableMetrics(displayedSections), [displayedSections]);

  const conflictCourseSet = useMemo(() => {
    const s = new Set<string>();
    for (const c of conflicts) {
      s.add(c.sectionA.courseCode);
      s.add(c.sectionB.courseCode);
    }
    return s;
  }, [conflicts]);

  const mergedBlocks = useMemo<GridBlock[]>(() => {
    const out: GridBlock[] = [];
    for (const sec of displayedSections) {
      const isPreview =
        hoveredPreview?.courseCode === sec.courseCode && hoveredPreview?.groupCode === sec.groupCode;
      const isConflicted = conflictCourseSet.has(sec.courseCode);
      let slotIdx = 0;
      for (const m of sec.meetings) {
        const weeksLabel = m.weeks.length > 0 ? `Tuần ${formatWeeksRange(m.weeks)}` : '';
        for (const run of splitContiguous(m.periods)) {
          const endP = run.start + run.len - 1;
          const startH = PERIOD_HOURS[run.start]?.start ?? '';
          const endH = PERIOD_HOURS[endP]?.end ?? '';
          const slotId = `${sec.courseCode}-${slotIdx++}`;
          out.push({
            key: `${sec.courseCode}:${sec.groupCode}:${m.weekday}:${run.start}`,
            slotId,
            courseCode: sec.courseCode,
            courseName: sec.courseName,
            groupCode: sec.groupCode,
            instructor: sec.instructor,
            room: m.room,
            weekday: m.weekday,
            startPeriod: run.start,
            span: run.len,
            timeRange: startH && endH ? `${startH}–${endH}` : `T${run.start}–${endP}`,
            weeksLabel,
            isPreview,
            isConflicted,
          });
        }
      }
    }
    return out;
  }, [displayedSections, hoveredPreview, conflictCourseSet]);

  const termRef = activeScenario?.termRef ??
    (bundle?.registration
      ? { academicYear: bundle.registration.academicYear, term: bundle.registration.term }
      : { academicYear: 2026, term: 2 as const });

  const pickGroup = async (courseCode: string, groupCode: string) => {
    const base = activeScenario ?? {
      id: `sc-${Date.now()}`,
      name: 'Phương án 1',
      termRef,
      picks: selectedSections.map((s) => ({ courseCode: s.courseCode, groupCode: s.groupCode })),
      createdAt: new Date().toISOString(),
    };
    const exists = base.picks.find((p) => p.courseCode === courseCode && p.groupCode === groupCode);
    const nextPicks = exists
      ? base.picks.filter((p) => p.courseCode !== courseCode)
      : [...base.picks.filter((p) => p.courseCode !== courseCode), { courseCode, groupCode }];
    await saveScenario({ ...base, picks: nextPicks });
    if (!exists) {
      setPickedPulse((prev) => ({ courseCode, key: prev.key + 1 }));
    }
  };

  const duplicateCurrent = async () => {
    const nextNum = scenarios.length + 1;
    await saveScenario({
      id: `sc-${Date.now()}`,
      name: `Phương án ${nextNum}`,
      termRef,
      picks: selectedSections.map((s) => ({ courseCode: s.courseCode, groupCode: s.groupCode })),
      createdAt: new Date().toISOString(),
    });
    setActiveTopTab('scenario');
  };

  const runOptimizer = async () => {
    const courseLists = [...sectionsByCourse.values()].filter((g) => g.some((s) => s.credits > 0));
    const ranked = optimizeTimetable(courseLists, {
      minimizeDays,
      avoidEarly,
      freeDays: freeDay ? [freeDay] : [],
      maxResults: 3,
    });
    if (ranked.length === 0) return;
    const best = ranked[0]!;
    await saveScenario({
      id: `opt-${Date.now()}`,
      name: `Đề xuất tối ưu (${best.metrics.daysOnCampus} ngày)`,
      termRef,
      picks: best.sections.map((s) => ({ courseCode: s.courseCode, groupCode: s.groupCode })),
      createdAt: new Date().toISOString(),
    });
    setActiveTopTab('scenario');
    optFeedback.triggerDone();
    emitParticlesAroundElement(optimizerBtnRef.current, 'success');
  };

  const expandedGroups = useMemo(() => {
    if (!expandedCourseCode) return [];
    const list = sectionsByCourse.get(expandedCourseCode) ?? [];
    const q = groupQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (g) =>
        g.groupCode.toLowerCase().includes(q) ||
        (g.instructor ?? '').toLowerCase().includes(q) ||
        g.meetings.some((m) => m.room.toLowerCase().includes(q))
    );
  }, [expandedCourseCode, sectionsByCourse, groupQuery]);

  const countConflictsForCandidate = (candidate: Section): number => {
    const others = selectedSections.filter((s) => s.courseCode !== candidate.courseCode);
    return detectConflicts([...others, candidate]).length;
  };

  return (
    <div className="space-y-4">
      {/* Browser-style tab bar (fixed height — never shifts left column on hover!) */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border px-3 py-2"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline)' }}
      >
        <LayoutGroup id="timetable-tabs">
          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Các phương án thời khóa biểu">
            <AnimatePresence initial={false}>
              {scenarios.map((sc) => {
                const isSelected = activeTopTab === 'scenario' && activeScenario?.id === sc.id;
                return (
                  <motion.div
                    key={sc.id}
                    layout
                    initial={{ opacity: 0, scale: 0.94 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.92 }}
                    transition={{ layout: SPRING_SNAPPY, duration: 0.18, ease: EASE_OUT }}
                    role="tab"
                    aria-selected={isSelected}
                    className="relative inline-flex h-8 items-center gap-1 rounded-[8px] border px-2.5 text-[13px] transition-colors"
                    style={{
                      borderColor: isSelected ? 'transparent' : 'var(--hairline)',
                      color: isSelected ? 'var(--accent)' : 'var(--text-secondary)',
                      fontWeight: isSelected ? 500 : 400,
                      backgroundColor: isSelected ? 'transparent' : 'var(--bg-page)',
                    }}
                  >
                    {isSelected ? (
                      <MotionHighlightPill
                        layoutId="tt-browser-tab-active"
                        className="rounded-[8px]"
                        style={{
                          backgroundColor: 'var(--accent-soft)',
                          border: '1px solid var(--accent)',
                        }}
                      />
                    ) : null}
                    <button
                      type="button"
                      onClick={() => {
                        setActiveScenarioId(sc.id);
                        setActiveTopTab('scenario');
                      }}
                      className="relative z-10 max-w-[170px] truncate text-left"
                    >
                      {sc.name}
                    </button>
                    {scenarios.length > 1 ? (
                      <button
                        type="button"
                        aria-label={`Đóng ${sc.name}`}
                        onClick={() => deleteScenario(sc.id)}
                        className="relative z-10 rounded p-0.5 opacity-70 hover:bg-[var(--bg-raised)] hover:opacity-100"
                      >
                        <X className="h-3 w-3" strokeWidth={1.5} />
                      </button>
                    ) : null}
                  </motion.div>
                );
              })}
            </AnimatePresence>

            <motion.button
              layout
              transition={{ layout: SPRING_SNAPPY }}
              whileTap={{ scale: 0.92 }}
              type="button"
              onClick={duplicateCurrent}
              title="Nhân bản thành phương án mới"
              aria-label="Thêm phương án mới"
              className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border text-[var(--text-secondary)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
              style={{ borderColor: 'var(--hairline-strong)' }}
            >
              <Plus className="h-4 w-4" strokeWidth={1.5} />
            </motion.button>

            <motion.div
              layout
              transition={{ layout: SPRING_SNAPPY }}
              role="tab"
              aria-selected={activeTopTab === 'compare'}
              className="relative inline-flex h-8 items-center gap-1.5 rounded-[8px] border px-2.5 text-[13px] transition-colors"
              style={{
                borderColor: activeTopTab === 'compare' ? 'transparent' : 'var(--hairline-strong)',
                color: activeTopTab === 'compare' ? 'var(--accent)' : 'var(--text-secondary)',
                fontWeight: activeTopTab === 'compare' ? 500 : 400,
                backgroundColor: activeTopTab === 'compare' ? 'transparent' : 'var(--bg-page)',
              }}
            >
              {activeTopTab === 'compare' ? (
                <MotionHighlightPill
                  layoutId="tt-browser-tab-active"
                  className="rounded-[8px]"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    border: '1px solid var(--accent)',
                  }}
                />
              ) : null}
              <button
                type="button"
                onClick={() => {
                  setCompareTabOpen(true);
                  setActiveTopTab('compare');
                }}
                className="relative z-10 inline-flex items-center gap-1.5"
              >
                <Layers className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>So sánh ({scenarios.length})</span>
              </button>
              <AnimatePresence initial={false}>
                {compareTabOpen ? (
                  <motion.button
                    key="close-compare"
                    type="button"
                    initial={{ opacity: 0, width: 0, scale: 0.8 }}
                    animate={{ opacity: 1, width: 'auto', scale: 1 }}
                    exit={{ opacity: 0, width: 0, scale: 0.8 }}
                    transition={{ duration: 0.16, ease: EASE_OUT }}
                    aria-label="Đóng tab so sánh"
                    onClick={() => {
                      setCompareTabOpen(false);
                      setActiveTopTab('scenario');
                    }}
                    className="relative z-10 overflow-hidden rounded p-0.5 opacity-70 hover:bg-[var(--bg-raised)] hover:opacity-100"
                  >
                    <X className="h-3 w-3" strokeWidth={1.5} />
                  </motion.button>
                ) : null}
              </AnimatePresence>
            </motion.div>
          </div>
        </LayoutGroup>

        <div className="flex flex-wrap items-center gap-3 text-[12px]">
          <span
            className="font-mono-num inline-flex items-center gap-1"
            style={{ color: metrics.conflictCount > 0 ? 'var(--negative)' : 'var(--text-secondary)' }}
          >
            <SlidingNumber value={metrics.totalCredits} suffix=" TC" />
            <span>·</span>
            <SlidingNumber value={metrics.daysOnCampus} suffix=" ngày" />
            <span>·</span>
            <SlidingNumber value={metrics.conflictCount} suffix=" trùng" />
            {hoveredPreview ? <span>(xem trước)</span> : null}
          </span>
          <button
            type="button"
            onClick={() => setShareOpen(true)}
            className="inline-flex h-8 items-center gap-1.5 rounded-[8px] px-3 text-[13px] font-medium"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
          >
            <ImageIcon className="h-4 w-4" strokeWidth={1.5} />
            Xuất ảnh TKB
          </button>
        </div>
      </div>

      {/* Dedicated Compare tab panel OR active scenario split */}
      <AnimatePresence mode="wait" initial={false}>
      {activeTopTab === 'compare' ? (
        <motion.section
          key="compare-panel"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.18, ease: EASE_OUT }}
          data-motion-slot="timetable-compare-tab"
          className="overflow-x-auto rounded-[12px] border"
          style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline)' }}
        >
          <div
            className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3"
            style={{ borderColor: 'var(--hairline)' }}
          >
            <h2 className="text-[15px] font-medium text-[var(--text-primary)]">
              So sánh các phương án thời khóa biểu
            </h2>
            <span className="text-[12px] text-[var(--text-muted)]">
              Bấm vào tên phương án để mở trực tiếp lịch của phương án đó
            </span>
          </div>
          <table className="w-full text-[13px]">
            <thead>
              <tr
                className="border-b text-[12px] text-[var(--text-muted)]"
                style={{ borderColor: 'var(--hairline)', backgroundColor: 'var(--bg-page)' }}
              >
                <th className="px-4 py-2.5 text-left font-normal">Phương án</th>
                <th className="px-3 py-2.5 text-right font-normal">Tổng TC</th>
                <th className="px-3 py-2.5 text-right font-normal">Số ngày đến trường</th>
                <th className="px-3 py-2.5 text-right font-normal">Tiết sáng sớm (1–2)</th>
                <th className="px-3 py-2.5 text-right font-normal">Tiết tối (10–13)</th>
                <th className="px-3 py-2.5 text-right font-normal">Xung đột</th>
                <th className="px-4 py-2.5 text-left font-normal">Khu / nhà học</th>
              </tr>
            </thead>
            <tbody>
              {scenarios.map((sc) => {
                const secs = sc.picks
                  .map((p) => allSections.find((s) => s.courseCode === p.courseCode && s.groupCode === p.groupCode))
                  .filter((x): x is Section => Boolean(x));
                const m = computeTimetableMetrics(secs);
                return (
                  <tr
                    key={sc.id}
                    className="border-b last:border-b-0 hover:bg-[var(--bg-raised)]"
                    style={{ borderColor: 'var(--hairline)' }}
                  >
                    <td className="px-4 py-2.5 font-medium">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveScenarioId(sc.id);
                          setActiveTopTab('scenario');
                        }}
                        className="text-[var(--accent)] hover:underline"
                      >
                        {sc.name}
                      </button>
                    </td>
                    <td className="font-mono-num px-3 py-2.5 text-right">{m.totalCredits}</td>
                    <td className="font-mono-num px-3 py-2.5 text-right">{m.daysOnCampus}</td>
                    <td className="font-mono-num px-3 py-2.5 text-right">{m.earlyPeriodsCount}</td>
                    <td className="font-mono-num px-3 py-2.5 text-right">{m.latePeriodsCount}</td>
                    <td
                      className="font-mono-num px-3 py-2.5 text-right font-medium"
                      style={{ color: m.conflictCount > 0 ? 'var(--negative)' : 'var(--positive)' }}
                    >
                      {m.conflictCount}
                    </td>
                    <td className="font-mono-num px-4 py-2.5 text-[12px] text-[var(--text-secondary)]">
                      {m.buildings.join(', ') || '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </motion.section>
      ) : (
        <motion.div
          key="scenario-panel"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.18, ease: EASE_OUT }}
          className="grid grid-cols-1 gap-5 xl:grid-cols-[340px_1fr]"
        >
          {/* Left column: Optimizer + Non-blocking course/group picker (zero layout shift!) */}
          <aside className="space-y-4">
            <div
              className="rounded-[12px] border p-4 space-y-3"
              style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline)' }}
            >
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-medium text-[var(--text-primary)]">Đề xuất xếp lịch tự động</span>
                <button
                  ref={optimizerBtnRef}
                  type="button"
                  onClick={runOptimizer}
                  className="relative inline-flex h-8 items-center gap-1.5 overflow-hidden rounded-[8px] border px-2.5 text-[12px] font-medium"
                  style={{
                    borderColor: optFeedback.done ? 'var(--positive)' : 'var(--accent)',
                    color: optFeedback.done ? 'var(--positive)' : 'var(--accent)',
                  }}
                >
                  <BorderBeam triggerKey={optFeedback.doneKey} color="var(--positive)" radius={8} />
                  <AnimatePresence mode="wait" initial={false}>
                    {optFeedback.done ? (
                      <motion.span
                        key="opt-check"
                        initial={{ scale: 0.5, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0.6, opacity: 0 }}
                        transition={SPRING_SNAPPY}
                        className="inline-flex"
                      >
                        <Check className="h-3.5 w-3.5" strokeWidth={2} />
                      </motion.span>
                    ) : (
                      <motion.span
                        key="opt-sparkles"
                        initial={{ scale: 0.6, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0.6, opacity: 0 }}
                        transition={SPRING_SNAPPY}
                        className="inline-flex"
                      >
                        <Sparkles className="h-3.5 w-3.5" strokeWidth={1.5} />
                      </motion.span>
                    )}
                  </AnimatePresence>
                  {optFeedback.done ? 'Đã tạo' : 'Tìm phương án'}
                </button>
              </div>
              <div className="flex flex-wrap gap-3 text-[12px] text-[var(--text-secondary)]">
                <label className="flex cursor-pointer items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={minimizeDays}
                    onChange={(e) => setMinimizeDays(e.target.checked)}
                    className="accent-[var(--accent)]"
                  />
                  Ít ngày đến trường
                </label>
                <label className="flex cursor-pointer items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={avoidEarly}
                    onChange={(e) => setAvoidEarly(e.target.checked)}
                    className="accent-[var(--accent)]"
                  />
                  Tránh tiết 1–2
                </label>
                <label className="flex items-center gap-1.5">
                  <span>Nghỉ</span>
                  <select
                    value={freeDay}
                    onChange={(e) => setFreeDay(e.target.value ? (Number(e.target.value) as Weekday) : '')}
                    className="h-7 rounded-[6px] border px-1.5 text-[12px]"
                    style={{ backgroundColor: 'var(--bg-page)', borderColor: 'var(--hairline-strong)' }}
                  >
                    <option value="">Không cố định</option>
                    {[2, 3, 4, 5, 6, 7].map((d) => (
                      <option key={d} value={d}>
                        Thứ {d}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>

            <AnimatePresence mode="wait" initial={false}>
            {expandedCourseCode ? (
              <motion.div
                key={`groups-${expandedCourseCode}`}
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 12 }}
                transition={{ duration: 0.2, ease: EASE_OUT }}
                data-motion-slot="timetable-group-drawer"
                className="rounded-[12px] border p-4 space-y-3"
                style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline-strong)' }}
                onMouseLeave={() => setHoveredPreview(null)}
              >
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setExpandedCourseCode(null);
                      setHoveredPreview(null);
                      setGroupQuery('');
                    }}
                    className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--accent)] hover:underline"
                  >
                    <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
                    Danh sách học phần
                  </button>
                  <span className="font-mono-num text-[12px] text-[var(--text-muted)]">
                    {expandedGroups.length} nhóm
                  </span>
                </div>

                <div>
                  <div className="font-mono-num text-[14px] font-medium text-[var(--text-primary)]">
                    {expandedCourseCode}
                  </div>
                  <div className="text-[13px] text-[var(--text-secondary)]">
                    {sectionsByCourse.get(expandedCourseCode)?.[0]?.courseName}
                  </div>
                  <p className="mt-1 text-[12px] text-[var(--text-muted)]">
                    Di chuột vào nhóm để xem trước trên thời khóa biểu, bấm để chọn
                  </p>
                </div>

                {(sectionsByCourse.get(expandedCourseCode)?.length ?? 0) > 4 ? (
                  <div className="relative">
                    <Search
                      className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-[var(--text-muted)]"
                      strokeWidth={1.5}
                    />
                    <input
                      type="text"
                      placeholder="Lọc mã nhóm, giảng viên, phòng"
                      value={groupQuery}
                      onChange={(e) => setGroupQuery(e.target.value)}
                      className="h-9 w-full rounded-[8px] border pl-8 pr-3 text-[13px]"
                      style={{ backgroundColor: 'var(--bg-page)', borderColor: 'var(--hairline-strong)' }}
                    />
                  </div>
                ) : null}

                <LayoutGroup id="tt-group-options">
                <div className="max-h-[480px] space-y-2 overflow-y-auto pr-0.5">
                  {expandedGroups.map((g) => {
                    const isPicked = selectedSections.some(
                      (s) => s.courseCode === g.courseCode && s.groupCode === g.groupCode
                    );
                    const isHovering =
                      hoveredPreview?.courseCode === g.courseCode &&
                      hoveredPreview?.groupCode === g.groupCode;
                    const conflictCount = countConflictsForCandidate(g);

                    return (
                      <SpotlightCard key={`${g.courseCode}:${g.groupCode}`} className="rounded-[8px]">
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.985 }}
                          onMouseEnter={() =>
                            setHoveredPreview({ courseCode: g.courseCode, groupCode: g.groupCode })
                          }
                          onFocus={() =>
                            setHoveredPreview({ courseCode: g.courseCode, groupCode: g.groupCode })
                          }
                          onClick={() => pickGroup(g.courseCode, g.groupCode)}
                          className="relative w-full rounded-[8px] border p-2.5 text-left transition-colors"
                          style={{
                            backgroundColor: isPicked ? 'transparent' : 'var(--bg-page)',
                            borderColor: isPicked
                              ? 'transparent'
                              : isHovering
                              ? 'var(--hairline-strong)'
                              : 'var(--hairline)',
                          }}
                        >
                          {isPicked ? (
                            <MotionHighlightPill
                              layoutId="tt-group-picked-pill"
                              className="rounded-[8px]"
                              style={{
                                backgroundColor: 'var(--accent-soft)',
                                border: '1px solid var(--accent)',
                              }}
                            />
                          ) : null}
                          {isHovering && !isPicked ? (
                            <MotionHighlightPill
                              layoutId="tt-group-hover-highlight"
                              className="rounded-[8px]"
                              style={{ backgroundColor: 'var(--bg-raised)' }}
                            />
                          ) : null}
                          <div className="relative z-10">
                          <div className="flex items-center justify-between gap-2 text-[12px]">
                            <span className="font-mono-num inline-flex items-center gap-1.5 font-medium text-[var(--text-primary)]">
                              <span>Nhóm {g.groupCode}</span>
                              <AnimatePresence initial={false}>
                                {isPicked ? (
                                  <motion.span
                                    key="picked-badge"
                                    initial={{ opacity: 0, scale: 0.7 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    exit={{ opacity: 0, scale: 0.7 }}
                                    transition={SPRING_SNAPPY}
                                    className="inline-flex items-center gap-0.5 text-[11px]"
                                    style={{ color: 'var(--accent)' }}
                                  >
                                    <Check className="h-3 w-3" strokeWidth={2} />
                                    đang chọn
                                  </motion.span>
                                ) : null}
                              </AnimatePresence>
                            </span>
                            {conflictCount > 0 ? (
                              <span className="font-mono-num text-[11px]" style={{ color: 'var(--negative)' }}>
                                Trùng ({conflictCount})
                              </span>
                            ) : (
                              <span className="text-[11px]" style={{ color: 'var(--positive)' }}>
                                Không trùng
                              </span>
                            )}
                          </div>
                          {g.instructor ? (
                            <div className="mt-0.5 truncate text-[12px] text-[var(--text-muted)]">
                              {g.instructor}
                            </div>
                          ) : null}
                          <div className="mt-1.5 space-y-1">
                            {g.meetings.map((m, idx) => (
                              <PeriodStrip
                                key={idx}
                                courseCode={g.courseCode}
                                weekday={m.weekday}
                                periods={m.periods}
                                room={m.room}
                                isDark={isDark}
                              />
                            ))}
                          </div>
                          </div>
                        </motion.button>
                      </SpotlightCard>
                    );
                  })}
                </div>
                </LayoutGroup>
              </motion.div>
            ) : (
              <motion.div
                key="course-list"
                initial={{ opacity: 0, x: -16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -12 }}
                transition={{ duration: 0.2, ease: EASE_OUT }}
                data-motion-slot="timetable-course-list"
                className="space-y-2.5"
              >
                {[...sectionsByCourse.entries()].map(([courseCode, groups]) => {
                  const first = groups[0]!;
                  const picked = selectedSections.find((s) => s.courseCode === courseCode);
                  const col = hashCourseColor(courseCode);

                  return (
                    <SpotlightCard key={courseCode} className="rounded-[12px]">
                    <button
                      type="button"
                      onClick={() => setExpandedCourseCode(courseCode)}
                      className={`w-full rounded-[12px] border p-3.5 text-left hover:bg-[var(--bg-raised)] ${TRANSITION_CLASSES.surface}`}
                      style={{
                        backgroundColor: 'var(--bg-card)',
                        borderColor: 'var(--hairline)',
                        borderLeftWidth: 3,
                        borderLeftColor: isDark ? col.darkBorder : col.lightBorder,
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono-num text-[13px] font-medium text-[var(--text-primary)]">
                              {courseCode}
                            </span>
                            <span className="font-mono-num text-[12px] text-[var(--text-muted)]">
                              {first.credits} TC
                            </span>
                          </div>
                          <div className="truncate text-[13px] text-[var(--text-secondary)]">
                            {first.courseName}
                          </div>
                        </div>
                        <ChevronRight className="h-4 w-4 shrink-0 text-[var(--text-muted)]" strokeWidth={1.5} />
                      </div>

                      <div className="mt-2 flex items-center justify-between text-[12px]">
                        <span className="font-mono-num text-[var(--text-primary)]">
                          {picked ? `Đang chọn: Nhóm ${picked.groupCode}` : 'Chưa chọn nhóm'}
                        </span>
                        <span className="text-[var(--text-muted)]">{groups.length} nhóm mở</span>
                      </div>

                      {picked ? (
                        <div className="mt-1.5 space-y-1">
                          {picked.meetings.map((m, idx) => (
                            <PeriodStrip
                              key={idx}
                              courseCode={picked.courseCode}
                              weekday={m.weekday}
                              periods={m.periods}
                              room={m.room}
                              isDark={isDark}
                            />
                          ))}
                        </div>
                      ) : null}
                    </button>
                    </SpotlightCard>
                  );
                })}
              </motion.div>
            )}
            </AnimatePresence>
          </aside>

          {/* Right column: Unified merged-block timetable grid + detail bar + conflict footer */}
          <div className="space-y-3">
            {/* Mobile day-list view (< 768px) */}
            <div className="space-y-3 md:hidden">
              {WEEKDAYS.map((day) => {
                const items = displayedSections.flatMap((sec) =>
                  sec.meetings
                    .filter((m) => m.weekday === day)
                    .map((m) => ({ sec, meeting: m }))
                );
                if (items.length === 0) return null;
                items.sort((a, b) => (a.meeting.periods[0] ?? 0) - (b.meeting.periods[0] ?? 0));
                return (
                  <div
                    key={day}
                    className="rounded-[12px] border p-4"
                    style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline)' }}
                  >
                    <h3 className="text-[14px] font-medium text-[var(--text-primary)]">{weekdayLabel(day)}</h3>
                    <div className="mt-2 space-y-2">
                      {items.map(({ sec, meeting }, idx) => {
                        const col = hashCourseColor(sec.courseCode);
                        return (
                          <div
                            key={idx}
                            className="rounded-[8px] border p-2.5"
                            style={{
                              backgroundColor: 'var(--bg-page)',
                              borderColor: 'var(--hairline)',
                              borderLeftWidth: 3,
                              borderLeftColor: isDark ? col.darkBorder : col.lightBorder,
                            }}
                          >
                            <div className="flex justify-between text-[13px] font-medium">
                              <span className="font-mono-num">{sec.courseCode} ({sec.groupCode})</span>
                              <span className="font-mono-num text-[var(--text-muted)]">{meeting.room}</span>
                            </div>
                            <div className="text-[12px] text-[var(--text-secondary)]">{sec.courseName}</div>
                            <div className="mt-1">
                              <PeriodStrip
                                courseCode={sec.courseCode}
                                weekday={meeting.weekday}
                                periods={meeting.periods}
                                isDark={isDark}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop merged-block CSS Grid (synced with ShareTimetableModal design!) */}
            <div
              data-motion-slot="timetable-grid"
              className="hidden overflow-x-auto rounded-[12px] border md:block"
              style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline)' }}
            >
              <div
                className="min-w-[680px]"
                style={{
                  display: 'grid',
                  gridTemplateColumns: `48px repeat(${WEEKDAYS.length}, minmax(0, 1fr))`,
                  gridTemplateRows: `36px repeat(${PERIODS.length}, 46px)`,
                }}
              >
                {/* Header corner */}
                <div
                  className="flex items-center justify-center border-b border-r text-[12px] text-[var(--text-muted)]"
                  style={{
                    gridColumn: 1,
                    gridRow: 1,
                    borderColor: 'var(--hairline)',
                    backgroundColor: 'var(--bg-page)',
                  }}
                >
                  Tiết
                </div>

                {/* Weekday headers */}
                {WEEKDAYS.map((day, dIdx) => (
                  <div
                    key={`h-${day}`}
                    className="flex items-center justify-center border-b text-[12px] font-medium text-[var(--text-secondary)]"
                    style={{
                      gridColumn: dIdx + 2,
                      gridRow: 1,
                      borderColor: 'var(--hairline)',
                      borderLeft: dIdx > 0 ? '1px solid var(--hairline)' : undefined,
                      backgroundColor: 'var(--bg-page)',
                    }}
                  >
                    {weekdayLabel(day)}
                  </div>
                ))}

                {/* Period labels & background gridlines */}
                {PERIODS.map((p, pIdx) => (
                  <div key={`r-${p}`} className="contents">
                    <div
                      className="font-mono-num flex items-center justify-center border-r text-[12px] text-[var(--text-muted)]"
                      style={{
                        gridColumn: 1,
                        gridRow: pIdx + 2,
                        borderColor: 'var(--hairline)',
                        borderBottom: p < 13 ? '1px solid var(--hairline)' : undefined,
                      }}
                    >
                      {p}
                    </div>
                    {WEEKDAYS.map((day, dIdx) => (
                      <div
                        key={`cell-${day}-${p}`}
                        style={{
                          gridColumn: dIdx + 2,
                          gridRow: pIdx + 2,
                          borderBottom: p < 13 ? '1px solid var(--hairline)' : undefined,
                          borderLeft: dIdx > 0 ? '1px solid var(--hairline)' : undefined,
                        }}
                      />
                    ))}
                  </div>
                ))}

                {/* Merged continuous course blocks with layout animation + conflict single shake + floating Animated Tooltip */}
                <AnimatePresence initial={false}>
                {mergedBlocks.map((b) => {
                  const colIdx = WEEKDAYS.indexOf(b.weekday);
                  if (colIdx < 0) return null;
                  const col = hashCourseColor(b.courseCode);
                  const accentBar = b.isConflicted
                    ? 'var(--negative)'
                    : isDark
                    ? col.darkBorder
                    : col.lightBorder;
                  const isTooltipOpen = hoveredBlock?.key === b.key;

                  return (
                    <motion.div
                      key={b.slotId}
                      layout
                      layoutId={`tt-block-${b.slotId}`}
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={
                        b.isConflicted
                          ? { opacity: 1, scale: 1, x: [0, -4, 4, -2, 2, 0] }
                          : { opacity: b.isPreview ? 0.92 : 1, scale: 1, x: 0 }
                      }
                      exit={{ opacity: 0, scale: 0.94 }}
                      transition={
                        b.isConflicted
                          ? { layout: SPRING_GENTLE, x: { duration: 0.34, ease: 'easeInOut' }, duration: 0.18 }
                          : { layout: SPRING_GENTLE, duration: 0.2, ease: EASE_OUT }
                      }
                      onMouseEnter={() => setHoveredBlock(b)}
                      onMouseLeave={() => setHoveredBlock((cur) => (cur?.key === b.key ? null : cur))}
                      className={`relative z-10 m-[3px] flex flex-col justify-between rounded-[7px] border px-2 py-1.5 ${
                        b.isPreview ? 'border-dashed' : ''
                      } ${b.isConflicted ? 'conflict-hatch' : ''}`}
                      style={{
                        gridColumn: colIdx + 2,
                        gridRow: `${b.startPeriod + 1} / span ${b.span}`,
                        backgroundColor: b.isConflicted ? 'var(--negative-soft)' : 'var(--bg-raised)',
                        borderColor: b.isConflicted
                          ? 'var(--negative)'
                          : b.isPreview
                          ? 'var(--accent)'
                          : 'var(--hairline-strong)',
                        borderLeftWidth: 3,
                        borderLeftColor: accentBar,
                        zIndex: isTooltipOpen ? 30 : b.isPreview ? 20 : 10,
                      }}
                    >
                      {pickedPulse.courseCode === b.courseCode && !b.isPreview ? (
                        <BorderBeam
                          triggerKey={pickedPulse.key}
                          color={b.isConflicted ? 'var(--negative)' : 'var(--accent)'}
                          radius={7}
                        />
                      ) : null}
                      <AnimatePresence>
                        {isTooltipOpen ? (
                          <motion.div
                            key="floating-tooltip"
                            initial={{ opacity: 0, y: 4, scale: 0.96 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: 2, scale: 0.97 }}
                            transition={{ duration: 0.15, ease: EASE_OUT }}
                            className="pointer-events-none absolute bottom-full left-1/2 z-40 mb-2 w-[230px] -translate-x-1/2 rounded-[10px] border p-2.5 text-[12px]"
                            style={{
                              backgroundColor: 'var(--bg-card)',
                              borderColor: 'var(--hairline-strong)',
                              boxShadow: 'var(--shadow-float)',
                            }}
                          >
                            <div className="font-mono-num flex items-center justify-between gap-2 font-medium text-[var(--text-primary)]">
                              <span>{b.courseCode}</span>
                              <span className="text-[11px] text-[var(--text-muted)]">Nhóm {b.groupCode}</span>
                            </div>
                            <div className="mt-0.5 font-medium text-[var(--text-primary)] leading-snug">
                              {b.courseName}
                            </div>
                            {b.instructor ? (
                              <div className="mt-1 text-[11px] text-[var(--text-secondary)]">{b.instructor}</div>
                            ) : null}
                            <div className="font-mono-num mt-1 text-[11px] text-[var(--text-muted)]">
                              {b.room} · {b.timeRange}
                              {b.weeksLabel ? ` · ${b.weeksLabel}` : ''}
                            </div>
                          </motion.div>
                        ) : null}
                      </AnimatePresence>

                      <div className="min-w-0 overflow-hidden">
                        <div className="font-mono-num flex items-center justify-between gap-1 text-[11px] font-medium leading-tight text-[var(--text-primary)]">
                          <span className="truncate">{b.courseCode}</span>
                          <span className="shrink-0 text-[10px] text-[var(--text-muted)]">{b.groupCode}</span>
                        </div>
                        {b.span >= 2 ? (
                          <div
                            className="mt-0.5 text-[11px] leading-snug text-[var(--text-secondary)]"
                            style={{
                              display: '-webkit-box',
                              WebkitLineClamp: b.span >= 3 ? 2 : 1,
                              WebkitBoxOrient: 'vertical',
                              overflow: 'hidden',
                            }}
                          >
                            {b.courseName}
                          </div>
                        ) : null}
                      </div>

                      <div className="font-mono-num mt-1 overflow-hidden text-[10px] leading-tight text-[var(--text-muted)]">
                        <div className="truncate">
                          {b.isConflicted ? 'Trùng lịch · ' : ''}
                          {b.room}
                        </div>
                        {b.span >= 2 ? <div>{b.timeRange}</div> : null}
                      </div>
                    </motion.div>
                  );
                })}
                </AnimatePresence>
              </div>

              {/* Fixed-height hover detail strip inside bottom of grid (shows full course name on hover) */}
              <div
                className="flex min-h-[38px] flex-wrap items-center justify-between gap-2 border-t px-4 py-2 text-[12px]"
                style={{ borderColor: 'var(--hairline)', backgroundColor: 'var(--bg-page)' }}
              >
                {hoveredBlock ? (
                  <>
                    <div className="flex flex-wrap items-center gap-2 text-[var(--text-primary)]">
                      <span className="font-mono-num font-medium">
                        {hoveredBlock.courseCode} ({hoveredBlock.groupCode})
                      </span>
                      <span>{hoveredBlock.courseName}</span>
                      {hoveredBlock.instructor ? (
                        <span className="text-[var(--text-muted)]">· {hoveredBlock.instructor}</span>
                      ) : null}
                    </div>
                    <span className="font-mono-num text-[var(--text-secondary)]">
                      {hoveredBlock.room} · {hoveredBlock.timeRange}
                      {hoveredBlock.weeksLabel ? ` · ${hoveredBlock.weeksLabel}` : ''}
                    </span>
                  </>
                ) : (
                  <span className="text-[var(--text-muted)]">
                    Di chuột vào một học phần trên lịch để xem đầy đủ tên học phần, giảng viên và tuần học
                  </span>
                )}
              </div>
            </div>

            {/* Conflict details placed BELOW the timetable grid so hovering left-column groups NEVER shifts layout */}
            {conflicts.length > 0 ? (
              <div
                role="alert"
                className="rounded-[12px] border px-4 py-3 text-[13px]"
                style={{
                  backgroundColor: 'var(--negative-soft)',
                  borderColor: 'var(--negative)',
                  color: 'var(--text-primary)',
                }}
              >
                <div className="flex items-center gap-2 font-medium" style={{ color: 'var(--negative)' }}>
                  <AlertTriangle className="h-4 w-4" strokeWidth={1.5} />
                  Phát hiện {conflicts.length} trùng lịch (đã xét tuần học)
                  {hoveredPreview ? ' khi xem trước nhóm đang trỏ chuột' : ''}
                </div>
                <ul className="mt-1.5 space-y-1 text-[12px]">
                  {conflicts.map((c, i) => (
                    <li key={i} className="font-mono-num">
                      {c.sectionA.courseCode} ({c.sectionA.groupCode}) trùng với {c.sectionB.courseCode} ({c.sectionB.groupCode}) — {weekdayLabel(c.weekday)}, tiết {formatPeriodsRange(c.overlappingPeriods)}, tuần {formatWeeksRange(c.overlappingWeeks)}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        </motion.div>
      )}
      </AnimatePresence>

      <ShareTimetableModal
        open={shareOpen}
        termLabel={formatTermLabel(termRef)}
        studentName={bundle?.student?.fullName}
        studentId={bundle?.student?.studentId}
        sections={selectedSections}
        onClose={() => setShareOpen(false)}
      />
    </div>
  );
}
