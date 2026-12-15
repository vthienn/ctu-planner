import { useMemo, useRef, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Check,
  ChevronRight,
  Columns2,
  ImageDown,
  Laptop,
  Lightbulb,
  Lock,
  MapPin,
  Plus,
  Search,
  Settings,
  Sigma,
  Sparkles,
  Unlock,
  Users,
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
import { hashCourseColorIndex } from '@ctu-planner/ui-tokens';
import { formatTermLabel, type Section, type Weekday } from '@ctu-planner/schema';
import { usePlannerStore } from '../store';
import {
  EASE_OUT,
  MotionHighlightPill,
  SPRING_GENTLE,
  SPRING_SNAPPY,
} from '../components/animate-ui/primitives';
import { emitParticlesAroundElement } from '../components/animate-ui/particles';
import { BorderBeam, useActionFeedback } from '../components/animate-ui/effects';
import { PeriodStrip } from '../components/PeriodStrip';
import { ShareTimetableModal } from '../components/ShareTimetableModal';

const WEEKDAYS: Weekday[] = [2, 3, 4, 5, 6, 7, 8];
const PERIODS = Array.from({ length: 13 }, (_, i) => i + 1);

const PERIOD_HOURS: Record<number, { start: string; end: string }> = {
  1: { start: '07:00', end: '07:50' },
  2: { start: '07:55', end: '08:45' },
  3: { start: '08:50', end: '09:40' },
  4: { start: '09:45', end: '10:35' },
  5: { start: '10:40', end: '11:30' },
  6: { start: '13:30', end: '14:20' },
  7: { start: '14:25', end: '15:15' },
  8: { start: '15:20', end: '16:10' },
  9: { start: '16:15', end: '17:05' },
  10: { start: '17:45', end: '18:35' },
  11: { start: '18:35', end: '19:25' },
  12: { start: '19:30', end: '20:20' },
  13: { start: '20:20', end: '21:10' },
};

interface CoursePastelTheme {
  bg: string;
  border: string;
  text: string;
  subText: string;
  accent: string;
}

const PASTEL_PRESETS: Record<string, { light: CoursePastelTheme; dark: CoursePastelTheme }> = {
  emerald: {
    light: { bg: '#ECFDF5', border: '#A7F3D0', text: '#065F46', subText: '#047857', accent: '#10B981' },
    dark: { bg: 'rgba(16, 185, 129, 0.16)', border: 'rgba(52, 211, 153, 0.35)', text: '#A7F3D0', subText: '#6EE7B7', accent: '#34D399' },
  },
  lavender: {
    light: { bg: '#EDE9FE', border: '#DDD6FE', text: '#4C1D95', subText: '#5B21B6', accent: '#8B5CF6' },
    dark: { bg: 'rgba(139, 92, 246, 0.18)', border: 'rgba(167, 139, 250, 0.35)', text: '#DDD6FE', subText: '#C4B5FD', accent: '#A78BFA' },
  },
  amber: {
    light: { bg: '#FFEDD5', border: '#FED7AA', text: '#7C2D12', subText: '#9A3412', accent: '#F59E0B' },
    dark: { bg: 'rgba(245, 158, 11, 0.16)', border: 'rgba(251, 191, 36, 0.35)', text: '#FDE68A', subText: '#FCD34D', accent: '#FBBF24' },
  },
  rose: {
    light: { bg: '#FFE4E6', border: '#FECDD3', text: '#881337', subText: '#9F1239', accent: '#F43F5E' },
    dark: { bg: 'rgba(244, 63, 94, 0.16)', border: 'rgba(251, 113, 133, 0.35)', text: '#FECDD3', subText: '#FDA4AF', accent: '#FB7185' },
  },
  slate: {
    light: { bg: '#F1F5F9', border: '#CBD5E1', text: '#334155', subText: '#475569', accent: '#64748B' },
    dark: { bg: 'rgba(100, 116, 139, 0.22)', border: 'rgba(148, 163, 184, 0.32)', text: '#E2E8F0', subText: '#CBD5E1', accent: '#94A3B8' },
  },
  sky: {
    light: { bg: '#E0F2FE', border: '#BAE6FD', text: '#0C4A6E', subText: '#0369A1', accent: '#0EA5E9' },
    dark: { bg: 'rgba(14, 165, 233, 0.16)', border: 'rgba(56, 189, 248, 0.35)', text: '#BAE6FD', subText: '#7DD3FC', accent: '#38BDF8' },
  },
};

const FALLBACK_KEYS = ['sky', 'emerald', 'lavender', 'amber', 'rose'] as const;

function getCoursePastel(courseCode: string, isDark: boolean): CoursePastelTheme {
  const code = courseCode.trim().toUpperCase();
  let key: keyof typeof PASTEL_PRESETS;
  if (code === 'CT101H') key = 'emerald';
  else if (code === 'CT104H') key = 'lavender';
  else if (code === 'CT108H') key = 'amber';
  else if (code.startsWith('ML')) key = 'rose';
  else if (code === 'SHCVHT') key = 'slate';
  else key = FALLBACK_KEYS[hashCourseColorIndex(code) % FALLBACK_KEYS.length]!;
  return isDark ? PASTEL_PRESETS[key]!.dark : PASTEL_PRESETS[key]!.light;
}

function getCourseIcon(courseCode: string) {
  const code = courseCode.trim().toUpperCase();
  if (code === 'CT104H') return Settings;
  if (code === 'CT101H') return Sigma;
  if (code === 'CT108H' || code === 'CT114H' || code.startsWith('CT')) return Laptop;
  if (code === 'SHCVHT') return Users;
  return BookOpen;
}

interface GridBlock {
  key: string;
  slotId: string;
  courseCode: string;
  courseName: string;
  groupCode: string;
  credits: number;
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
  const [draftOverride, setDraftOverride] = useState(false);
  const [groupQuery, setGroupQuery] = useState('');
  const [hoveredPreview, setHoveredPreview] = useState<{ courseCode: string; groupCode: string } | null>(null);
  const [hoveredCourseCard, setHoveredCourseCard] = useState<string | null>(null);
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

  const regMode = bundle?.registration?.mode;
  const isOfficialLocked = regMode === 'locked' && !draftOverride;
  const isRegistrationOpenMode = regMode === 'registration-open';
  const missingTtPermission = Boolean(
    bundle?.warnings?.some((w) => w.step === 'timetable-permission')
  );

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
  const freeDaysCount = Math.max(0, 6 - metrics.daysOnCampus);
  const optimizationScore = useMemo(() => {
    if (metrics.conflictCount > 0) return Math.max(20, 65 - metrics.conflictCount * 20);
    let score = 98;
    if (avoidEarly) score -= metrics.earlyPeriodsCount * 2;
    if (minimizeDays && metrics.daysOnCampus > 4) score -= (metrics.daysOnCampus - 4) * 2;
    return Math.max(70, Math.min(99, score));
  }, [metrics, avoidEarly, minimizeDays]);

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
            credits: sec.credits,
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
    const bestPicks = best.sections.map((s) => ({ courseCode: s.courseCode, groupCode: s.groupCode }));
    const sig = (picks: Array<{ courseCode: string; groupCode: string }>) =>
      [...picks]
        .map((p) => `${p.courseCode}:${p.groupCode}`)
        .sort()
        .join('|');
    const bestSig = sig(bestPicks);
    const duplicate = scenarios.find((sc) => sig(sc.picks) === bestSig);
    if (duplicate) {
      setActiveScenarioId(duplicate.id);
      setActiveTopTab('scenario');
      optFeedback.triggerDone();
      return;
    }
    await saveScenario({
      id: `opt-${Date.now()}`,
      name: `Đề xuất tối ưu (${best.metrics.daysOnCampus} ngày)`,
      termRef,
      picks: bestPicks,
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
      {/* 3. Action Toolbar */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border px-3.5 py-2.5"
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--hairline)',
          boxShadow: 'var(--shadow-sm)',
        }}
      >
        <LayoutGroup id="timetable-tabs">
          <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Các phương án thời khóa biểu">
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
                    className="relative inline-flex h-9 items-center gap-1.5 rounded-[10px] border px-3 text-[13px] transition-colors"
                    style={{
                      borderColor: isSelected ? 'transparent' : 'var(--hairline)',
                      color: isSelected ? '#FFFFFF' : 'var(--text-secondary)',
                      fontWeight: isSelected ? 600 : 500,
                      backgroundColor: isSelected ? 'transparent' : 'var(--bg-card)',
                    }}
                  >
                    {isSelected ? (
                      <MotionHighlightPill
                        layoutId="tt-browser-tab-active"
                        className="rounded-[10px]"
                        style={{
                          background: 'linear-gradient(90deg, #2563EB, #3B82F6)',
                          boxShadow: '0 2px 8px rgba(37, 99, 235, 0.25)',
                        }}
                      />
                    ) : null}
                    <button
                      type="button"
                      onClick={() => {
                        setActiveScenarioId(sc.id);
                        setActiveTopTab('scenario');
                      }}
                      className="relative z-10 max-w-[190px] truncate text-left"
                    >
                      {sc.name}
                    </button>
                    {scenarios.length > 1 ? (
                      <button
                        type="button"
                        aria-label={`Đóng ${sc.name}`}
                        onClick={() => deleteScenario(sc.id)}
                        className="relative z-10 rounded p-0.5 opacity-80 hover:opacity-100"
                      >
                        <X className="h-3.5 w-3.5" strokeWidth={1.8} />
                      </button>
                    ) : null}
                  </motion.div>
                );
              })}
            </AnimatePresence>

            {isOfficialLocked ? (
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border px-3 text-[12.5px] font-semibold"
                  style={{
                    backgroundColor: 'var(--positive-soft)',
                    borderColor: 'rgba(21, 128, 61, 0.25)',
                    color: 'var(--positive)',
                  }}
                >
                  <Lock className="h-3.5 w-3.5" strokeWidth={1.8} />
                  Chính thức (đã chốt)
                </span>
                <button
                  type="button"
                  onClick={() => setDraftOverride(true)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border px-3 text-[12.5px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-page)] hover:text-[var(--text-primary)]"
                  style={{ borderColor: 'var(--hairline)', backgroundColor: 'var(--bg-card)' }}
                >
                  <Unlock className="h-3.5 w-3.5" strokeWidth={1.7} />
                  Mở chế độ xếp nháp
                </button>
              </div>
            ) : (
              <>
                {regMode === 'locked' && draftOverride ? (
                  <button
                    type="button"
                    onClick={() => {
                      setDraftOverride(false);
                      setExpandedCourseCode(null);
                      setActiveTopTab('scenario');
                    }}
                    className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border px-3 text-[12.5px] font-semibold"
                    style={{
                      backgroundColor: 'var(--positive-soft)',
                      borderColor: 'rgba(21, 128, 61, 0.25)',
                      color: 'var(--positive)',
                    }}
                  >
                    <Lock className="h-3.5 w-3.5" strokeWidth={1.8} />
                    Quay lại TKB cố định
                  </button>
                ) : null}

                {isRegistrationOpenMode ? (
                  <span
                    title={bundle?.registration?.registrationWindow}
                    className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border px-3 text-[12px] font-semibold"
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      borderColor: 'rgba(29, 78, 216, 0.22)',
                      color: 'var(--accent)',
                    }}
                  >
                    Đang mở ĐKHP
                  </span>
                ) : null}

                <motion.button
                  layout
                  transition={{ layout: SPRING_SNAPPY }}
                  whileTap={{ scale: 0.96 }}
                  type="button"
                  onClick={duplicateCurrent}
                  className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border px-3 text-[13px] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-page)] hover:text-[var(--text-primary)]"
                  style={{ borderColor: 'var(--hairline)', backgroundColor: 'var(--bg-card)' }}
                >
                  <Plus className="h-3.5 w-3.5" strokeWidth={1.8} />
                  Thêm phương án
                </motion.button>

                <motion.div
                  layout
                  transition={{ layout: SPRING_SNAPPY }}
                  role="tab"
                  aria-selected={activeTopTab === 'compare'}
                  className="relative inline-flex h-9 items-center gap-1.5 rounded-[10px] border px-3 text-[13px] transition-colors"
                  style={{
                    borderColor: activeTopTab === 'compare' ? 'transparent' : 'var(--hairline)',
                    color: activeTopTab === 'compare' ? '#FFFFFF' : 'var(--text-secondary)',
                    fontWeight: activeTopTab === 'compare' ? 600 : 500,
                    backgroundColor: activeTopTab === 'compare' ? 'transparent' : 'var(--bg-card)',
                  }}
                >
                  {activeTopTab === 'compare' ? (
                    <MotionHighlightPill
                      layoutId="tt-browser-tab-active"
                      className="rounded-[10px]"
                      style={{
                        background: 'linear-gradient(90deg, #2563EB, #3B82F6)',
                        boxShadow: '0 2px 8px rgba(37, 99, 235, 0.25)',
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
                    <Columns2 className="h-3.5 w-3.5" strokeWidth={1.7} />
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
                        className="relative z-10 overflow-hidden rounded p-0.5 opacity-80 hover:opacity-100"
                      >
                        <X className="h-3.5 w-3.5" strokeWidth={1.8} />
                      </motion.button>
                    ) : null}
                  </AnimatePresence>
                </motion.div>
              </>
            )}
          </div>
        </LayoutGroup>

        {/* Right: Unified Stat Chip + Export CTA */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div
            className="tabular-nums inline-flex flex-wrap items-center gap-1.5 rounded-[12px] border px-3 py-1.5 text-[12px] font-medium leading-normal"
            style={{
              backgroundColor: metrics.conflictCount > 0 ? 'var(--negative-soft)' : 'var(--bg-raised)',
              borderColor: metrics.conflictCount > 0 ? 'var(--negative)' : 'var(--hairline)',
              color: metrics.conflictCount > 0 ? 'var(--negative)' : 'var(--text-secondary)',
            }}
          >
            <span>{metrics.totalCredits} TC</span>
            <span>•</span>
            <span>{metrics.daysOnCampus} ngày học</span>
            <span>•</span>
            <span>{metrics.conflictCount} trùng lịch</span>
            <span>•</span>
            <span>{freeDaysCount} ngày trống</span>
            {hoveredPreview ? <span className="font-semibold text-[var(--accent)]">(xem trước)</span> : null}
          </div>

          <button
            type="button"
            onClick={() => setShareOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-[10px] px-3.5 text-[13px] font-semibold text-white transition-opacity hover:opacity-95"
            style={{
              background: 'linear-gradient(90deg, #1D4ED8, #2563EB)',
              boxShadow: '0 2px 8px rgba(29, 78, 216, 0.24)',
            }}
          >
            <ImageDown className="h-4 w-4" strokeWidth={1.8} />
            Xuất ảnh TKB
          </button>
        </div>
      </div>

      {/* Compare Tab OR 2-Column Main Workspace */}
      <AnimatePresence mode="wait" initial={false}>
        {activeTopTab === 'compare' ? (
          <motion.section
            key="compare-panel"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: EASE_OUT }}
            className="overflow-x-auto rounded-[16px] border"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--hairline)',
              boxShadow: 'var(--shadow-sm)',
            }}
          >
            <div
              className="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-3.5"
              style={{ borderColor: 'var(--hairline)' }}
            >
              <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">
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
                  <th className="px-5 py-2.5 text-left font-medium">Phương án</th>
                  <th className="px-3 py-2.5 text-right font-medium">Tổng TC</th>
                  <th className="px-3 py-2.5 text-right font-medium">Số ngày đến trường</th>
                  <th className="px-3 py-2.5 text-right font-medium">Tiết sáng sớm (1–2)</th>
                  <th className="px-3 py-2.5 text-right font-medium">Tiết tối (10–13)</th>
                  <th className="px-3 py-2.5 text-right font-medium">Xung đột</th>
                  <th className="px-5 py-2.5 text-left font-medium">Khu / nhà học</th>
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
                      className="border-b last:border-b-0 hover:bg-[var(--bg-page)]"
                      style={{ borderColor: 'var(--hairline)' }}
                    >
                      <td className="px-5 py-3 font-semibold">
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
                      <td className="tabular-nums px-3 py-3 text-right">{m.totalCredits}</td>
                      <td className="tabular-nums px-3 py-3 text-right">{m.daysOnCampus}</td>
                      <td className="tabular-nums px-3 py-3 text-right">{m.earlyPeriodsCount}</td>
                      <td className="tabular-nums px-3 py-3 text-right">{m.latePeriodsCount}</td>
                      <td
                        className="tabular-nums px-3 py-3 text-right font-semibold"
                        style={{ color: m.conflictCount > 0 ? 'var(--negative)' : 'var(--positive)' }}
                      >
                        {m.conflictCount}
                      </td>
                      <td className="font-mono-num px-5 py-3 text-[12px] text-[var(--text-secondary)]">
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
            className="grid grid-cols-1 gap-5 xl:grid-cols-[324px_1fr]"
          >
            {/* LEFT COLUMN: Aurora AI Card + Pastel Course Cards / Group Drawer */}
            <aside className="space-y-4">
              {/* Pre-semester notice when open groups exist but no registered schedule yet */}
              {selectedSections.length === 0 && allSections.length > 0 ? (
                <div
                  className="rounded-[14px] border p-3.5 text-[12px] leading-relaxed"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    borderColor: 'rgba(29, 78, 216, 0.22)',
                    color: 'var(--accent)',
                  }}
                >
                  Học kỳ mới chưa bắt đầu (HK2 2026–2027 bắt đầu từ <strong>04/01/2027</strong>) hoặc chưa có lịch cố định. Bạn có thể bấm chọn trước các nhóm lớp mở bên dưới hoặc dùng <strong>AI Xếp lịch tự động</strong>.
                </div>
              ) : null}

              {/* Optional Permission Hint Banner when no timetable data yet */}
              {allSections.length === 0 && missingTtPermission ? (
                <div
                  className="rounded-[16px] border p-4 text-[12.5px] leading-relaxed"
                  style={{
                    backgroundColor: 'var(--warning-soft)',
                    borderColor: 'var(--warning-border)',
                    color: 'var(--warning)',
                  }}
                >
                  <div className="font-bold">Chưa bật đồng bộ Thời khóa biểu (dkmhfe)</div>
                  <p className="mt-1">
                    Mở biểu tượng tiện ích <strong>Sổ Điểm Sync</strong> trên thanh trình duyệt và bấm{' '}
                    <strong>Bật đồng bộ Thời khóa biểu</strong> để lấy lịch học và danh sách nhóm lớp mở từ CTU.
                  </p>
                </div>
              ) : null}

              {/* Aurora Pastel AI Optimizer Card (hidden in official locked mode) */}
              {!isOfficialLocked ? (
                <div
                  className="rounded-[16px] border p-4 space-y-3.5"
                  style={{
                    background: isDark
                      ? 'linear-gradient(135deg, rgba(49, 46, 129, 0.35), rgba(14, 116, 144, 0.22), rgba(15, 118, 110, 0.2))'
                      : 'linear-gradient(135deg, rgba(238, 242, 255, 0.92), rgba(240, 249, 255, 0.85), rgba(240, 253, 250, 0.78))',
                    borderColor: isDark ? 'rgba(99, 102, 241, 0.32)' : 'rgba(191, 219, 254, 0.85)',
                    boxShadow: 'var(--shadow-sm)',
                  }}
                >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-indigo-500" strokeWidth={2} />
                    <span className="text-[13.5px] font-bold text-[var(--text-primary)]">
                      AI Xếp lịch tự động
                    </span>
                  </div>
                  <button
                    ref={optimizerBtnRef}
                    type="button"
                    onClick={runOptimizer}
                    className="relative inline-flex h-8 items-center gap-1.5 overflow-hidden rounded-[9px] px-3 text-[12px] font-semibold text-white transition-opacity hover:opacity-95"
                    style={{
                      background: optFeedback.done
                        ? 'var(--positive)'
                        : 'linear-gradient(90deg, #2563EB, #4F46E5)',
                      boxShadow: '0 2px 8px rgba(79, 70, 229, 0.25)',
                    }}
                  >
                    <BorderBeam triggerKey={optFeedback.doneKey} color="#ffffff" radius={9} />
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
                          <Check className="h-3.5 w-3.5" strokeWidth={2.2} />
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
                          <Sparkles className="h-3.5 w-3.5" strokeWidth={1.8} />
                        </motion.span>
                      )}
                    </AnimatePresence>
                    {optFeedback.done ? 'Đã tạo' : 'Tìm phương án'}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[12px] text-[var(--text-secondary)]">
                  <label className="flex cursor-pointer items-center gap-1.5 font-medium">
                    <input
                      type="checkbox"
                      checked={minimizeDays}
                      onChange={(e) => setMinimizeDays(e.target.checked)}
                      className="h-3.5 w-3.5 accent-indigo-600"
                    />
                    Ít ngày đến trường
                  </label>
                  <label className="flex cursor-pointer items-center gap-1.5 font-medium">
                    <input
                      type="checkbox"
                      checked={avoidEarly}
                      onChange={(e) => setAvoidEarly(e.target.checked)}
                      className="h-3.5 w-3.5 accent-indigo-600"
                    />
                    Tránh tiết 1–2
                  </label>
                  <label className="flex items-center gap-1.5 font-medium">
                    <span>Nghỉ</span>
                    <select
                      value={freeDay}
                      onChange={(e) => setFreeDay(e.target.value ? (Number(e.target.value) as Weekday) : '')}
                      className="h-7 rounded-full border px-2.5 text-[12px] text-[var(--text-primary)]"
                      style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline)' }}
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

                {/* Optimization Score Pill */}
                <div
                  className="tabular-nums inline-flex w-full items-center justify-center gap-1.5 rounded-full border px-3 py-1 text-[11.5px] font-semibold"
                  style={
                    metrics.conflictCount > 0
                      ? {
                          backgroundColor: 'var(--negative-soft)',
                          borderColor: 'rgba(185, 28, 28, 0.25)',
                          color: 'var(--negative)',
                        }
                      : {
                          backgroundColor: isDark ? 'rgba(16, 185, 129, 0.16)' : 'rgba(236, 253, 245, 0.92)',
                          borderColor: isDark ? 'rgba(52, 211, 153, 0.3)' : 'rgba(167, 243, 208, 0.9)',
                          color: isDark ? '#6EE7B7' : '#065F46',
                        }
                  }
                >
                  Độ tối ưu: {optimizationScore}% • {freeDaysCount} ngày trống • {metrics.conflictCount} trùng
                </div>
                </div>
              ) : null}

              {/* Course Cards OR Expanded Group Drawer */}
              <AnimatePresence mode="wait" initial={false}>
                {expandedCourseCode ? (
                  <motion.div
                    key={`groups-${expandedCourseCode}`}
                    initial={{ opacity: 0, x: 14 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 10 }}
                    transition={{ duration: 0.2, ease: EASE_OUT }}
                    className="rounded-[16px] border p-4 space-y-3"
                    style={{
                      backgroundColor: 'var(--bg-card)',
                      borderColor: 'var(--hairline)',
                      boxShadow: 'var(--shadow-sm)',
                    }}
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
                        className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[var(--accent)] hover:underline"
                      >
                        <ArrowLeft className="h-4 w-4" strokeWidth={1.8} />
                        Danh sách học phần
                      </button>
                      <span className="tabular-nums text-[12px] text-[var(--text-muted)]">
                        {expandedGroups.length} nhóm
                      </span>
                    </div>

                    <div>
                      <div className="tabular-nums text-[14px] font-bold text-[var(--text-primary)]">
                        {expandedCourseCode}
                      </div>
                      <div className="text-[13px] text-[var(--text-secondary)]">
                        {sectionsByCourse.get(expandedCourseCode)?.[0]?.courseName}
                      </div>
                      <p className="mt-1 text-[11.5px] text-[var(--text-muted)]">
                        Di chuột vào nhóm để xem trước dạng nét đứt trên lịch, bấm để chốt chọn
                      </p>
                    </div>

                    {(sectionsByCourse.get(expandedCourseCode)?.length ?? 0) > 4 ? (
                      <div className="relative">
                        <Search
                          className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-[var(--text-muted)]"
                          strokeWidth={1.6}
                        />
                        <input
                          type="text"
                          placeholder="Lọc mã nhóm, giảng viên, phòng"
                          value={groupQuery}
                          onChange={(e) => setGroupQuery(e.target.value)}
                          className="h-9 w-full rounded-[10px] border pl-8 pr-3 text-[13px]"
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
                          const pastel = getCoursePastel(g.courseCode, isDark);

                          return (
                            <motion.button
                              key={`${g.courseCode}:${g.groupCode}`}
                              type="button"
                              whileTap={{ scale: 0.985 }}
                              onMouseEnter={() =>
                                setHoveredPreview({ courseCode: g.courseCode, groupCode: g.groupCode })
                              }
                              onFocus={() =>
                                setHoveredPreview({ courseCode: g.courseCode, groupCode: g.groupCode })
                              }
                              onClick={() => pickGroup(g.courseCode, g.groupCode)}
                              className="relative w-full rounded-[12px] border p-3 text-left transition-colors"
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
                                  className="rounded-[12px]"
                                  style={{
                                    backgroundColor: 'var(--accent-soft)',
                                    border: '1px solid var(--accent)',
                                  }}
                                />
                              ) : null}
                              {isHovering && !isPicked ? (
                                <MotionHighlightPill
                                  layoutId="tt-group-hover-highlight"
                                  className="rounded-[12px]"
                                  style={{ backgroundColor: 'var(--bg-raised)' }}
                                />
                              ) : null}
                              <div className="relative z-10">
                                <div className="flex items-center justify-between gap-2 text-[12px]">
                                  <span className="tabular-nums inline-flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
                                    <span>Nhóm {g.groupCode}</span>
                                    {isPicked ? (
                                      <span
                                        className="inline-flex items-center gap-0.5 text-[11px]"
                                        style={{ color: 'var(--accent)' }}
                                      >
                                        <Check className="h-3 w-3" strokeWidth={2.2} />
                                        đang chọn
                                      </span>
                                    ) : null}
                                  </span>
                                  <div className="flex items-center gap-1.5">
                                    {g.remainingSeats !== undefined ? (
                                      <span
                                        className="tabular-nums rounded-full px-2 py-0.5 text-[10.5px] font-semibold"
                                        style={{
                                          backgroundColor:
                                            g.remainingSeats === 0 ? 'var(--negative-soft)' : 'var(--bg-raised)',
                                          color:
                                            g.remainingSeats === 0 ? 'var(--negative)' : 'var(--text-secondary)',
                                        }}
                                      >
                                        Còn {g.remainingSeats}
                                        {g.capacity ? `/${g.capacity}` : ''}
                                      </span>
                                    ) : null}
                                    {conflictCount > 0 ? (
                                      <span className="tabular-nums text-[11px] font-semibold" style={{ color: 'var(--negative)' }}>
                                        Trùng ({conflictCount})
                                      </span>
                                    ) : (
                                      <span className="text-[11px] font-semibold" style={{ color: 'var(--positive)' }}>
                                        Không trùng
                                      </span>
                                    )}
                                  </div>
                                </div>
                                {g.instructor ? (
                                  <div className="mt-0.5 truncate text-[12px] text-[var(--text-muted)]">
                                    {g.instructor}
                                  </div>
                                ) : null}
                                <div className="mt-2 space-y-1">
                                  {g.meetings.map((m, idx) => (
                                    <PeriodStrip
                                      key={idx}
                                      courseCode={g.courseCode}
                                      weekday={m.weekday}
                                      periods={m.periods}
                                      room={m.room}
                                      isDark={isDark}
                                      accentColor={pastel.accent}
                                    />
                                  ))}
                                </div>
                              </div>
                            </motion.button>
                          );
                        })}
                      </div>
                    </LayoutGroup>
                  </motion.div>
                ) : (
                  <motion.div
                    key="course-list"
                    initial={{ opacity: 0, x: -14 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    transition={{ duration: 0.2, ease: EASE_OUT }}
                    className="space-y-2.5"
                  >
                    {[...sectionsByCourse.entries()].map(([courseCode, groups]) => {
                      const first = groups[0]!;
                      const picked = selectedSections.find((s) => s.courseCode === courseCode);
                      const pastel = getCoursePastel(courseCode, isDark);
                      const isCardHovered = hoveredCourseCard === courseCode;

                      return (
                        <button
                          key={courseCode}
                          type="button"
                          onMouseEnter={() => setHoveredCourseCard(courseCode)}
                          onMouseLeave={() => setHoveredCourseCard((c) => (c === courseCode ? null : c))}
                          onClick={() => {
                            if (!isOfficialLocked) setExpandedCourseCode(courseCode);
                          }}
                          className={`w-full rounded-[14px] border p-3.5 text-left transition-all ${
                            isOfficialLocked ? 'cursor-default' : 'hover:shadow-sm'
                          }`}
                          style={{
                            backgroundColor: 'var(--bg-card)',
                            borderColor: isCardHovered ? pastel.accent : 'var(--hairline)',
                            borderLeftWidth: 4,
                            borderLeftColor: pastel.accent,
                            boxShadow: 'var(--shadow-sm)',
                          }}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="tabular-nums text-[13.5px] font-bold text-[var(--text-primary)]">
                                {courseCode}
                              </span>
                              <span className="tabular-nums text-[12px] text-[var(--text-muted)]">
                                • {first.credits} TC
                              </span>
                            </div>
                            {!isOfficialLocked ? (
                              <ChevronRight className="h-4 w-4 shrink-0 text-[var(--text-muted)]" strokeWidth={1.7} />
                            ) : null}
                          </div>

                          <div className="mt-0.5 truncate text-[13px] font-medium text-[var(--text-secondary)]">
                            {first.courseName}
                          </div>

                          <div className="mt-2 flex items-center justify-between text-[12px]">
                            <span className="tabular-nums font-medium text-[var(--text-primary)]">
                              {picked ? `Nhóm ${picked.groupCode}` : 'Chưa chọn nhóm'}
                            </span>
                            <span className="text-[var(--text-muted)]">
                              {isOfficialLocked ? 'Chính thức' : `${groups.length} nhóm mở`}
                            </span>
                          </div>

                          {picked ? (
                            <div className="mt-2 space-y-1.5 border-t pt-2" style={{ borderColor: 'var(--hairline)' }}>
                              {picked.meetings.map((m, idx) => (
                                <PeriodStrip
                                  key={idx}
                                  courseCode={picked.courseCode}
                                  weekday={m.weekday}
                                  periods={m.periods}
                                  room={m.room}
                                  isDark={isDark}
                                  accentColor={pastel.accent}
                                />
                              ))}
                            </div>
                          ) : null}
                        </button>
                      );
                    })}
                  </motion.div>
                )}
              </AnimatePresence>
            </aside>

            {/* RIGHT COLUMN: Full Pastel Timetable Grid */}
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
                      className="rounded-[16px] border p-4"
                      style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline)' }}
                    >
                      <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">{weekdayLabel(day)}</h3>
                      <div className="mt-2 space-y-2">
                        {items.map(({ sec, meeting }, idx) => {
                          const pastel = getCoursePastel(sec.courseCode, isDark);
                          return (
                            <div
                              key={idx}
                              className="rounded-[12px] border p-3"
                              style={{
                                backgroundColor: pastel.bg,
                                borderColor: pastel.border,
                                color: pastel.text,
                              }}
                            >
                              <div className="tabular-nums text-[12px] font-bold">
                                {sec.courseCode} • {sec.groupCode}
                              </div>
                              <div className="text-[13px] font-medium">{sec.courseName}</div>
                              <div className="tabular-nums mt-1 text-[11px] opacity-85">
                                Tiết {formatPeriodsRange(meeting.periods)} · {meeting.room}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Full Pastel Timetable Grid (>= 768px) */}
              <div
                className="hidden overflow-x-auto rounded-[16px] border md:block"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  borderColor: 'var(--hairline)',
                  boxShadow: 'var(--shadow-sm)',
                }}
              >
                <div
                  className="min-w-[740px]"
                  style={{
                    display: 'grid',
                    gridTemplateColumns: `84px repeat(${WEEKDAYS.length}, minmax(0, 1fr))`,
                    gridTemplateRows: `40px repeat(${PERIODS.length}, 50px)`,
                  }}
                >
                  {/* Header corner */}
                  <div
                    className="flex items-center justify-center border-b border-r text-[12px] font-semibold text-[var(--text-muted)]"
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
                      className="flex items-center justify-center border-b text-[12.5px] font-semibold text-[var(--text-secondary)]"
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

                  {/* Period Time-Axis & Background Gridlines (with Sáng/Chiều & Chiều/Tối dividers) */}
                  {PERIODS.map((p, pIdx) => {
                    const hrs = PERIOD_HOURS[p];
                    const isSessionBreak = p === 5 || p === 9;
                    const bottomBorder =
                      p < 13
                        ? isSessionBreak
                          ? '2px solid var(--hairline-strong)'
                          : '1px solid var(--hairline)'
                        : undefined;

                    return (
                      <div key={`r-${p}`} className="contents">
                        <div
                          className="tabular-nums flex flex-col items-center justify-center border-r px-1.5 leading-tight"
                          style={{
                            gridColumn: 1,
                            gridRow: pIdx + 2,
                            borderRightColor: 'var(--hairline)',
                            borderBottom: bottomBorder,
                            backgroundColor: 'var(--bg-page)',
                          }}
                        >
                          <span className="text-[12px] font-bold text-[var(--text-primary)]">{p}</span>
                          {hrs ? (
                            <span className="mt-0.5 text-[9.5px] text-[var(--text-muted)]">
                              {hrs.start}–{hrs.end}
                            </span>
                          ) : null}
                        </div>
                        {WEEKDAYS.map((day, dIdx) => (
                          <div
                            key={`cell-${day}-${p}`}
                            style={{
                              gridColumn: dIdx + 2,
                              gridRow: pIdx + 2,
                              borderBottom: bottomBorder,
                              borderLeft: dIdx > 0 ? '1px solid var(--hairline)' : undefined,
                            }}
                          />
                        ))}
                      </div>
                    );
                  })}

                  {/* Full Pastel Course Blocks with shared layoutId glide, bidirectional card highlight, & Rich Popover */}
                  <AnimatePresence initial={false}>
                    {mergedBlocks.map((b) => {
                      const colIdx = WEEKDAYS.indexOf(b.weekday);
                      if (colIdx < 0) return null;
                      const pastel = getCoursePastel(b.courseCode, isDark);
                      const SubjectIcon = getCourseIcon(b.courseCode);
                      const isTooltipOpen = hoveredBlock?.key === b.key;
                      const isHighlightedFromCard = hoveredCourseCard === b.courseCode;
                      const isCompactSingle = b.span === 1;

                      return (
                        <motion.div
                          key={b.slotId}
                          layout
                          layoutId={`tt-block-${b.slotId}`}
                          initial={{ opacity: 0, scale: 0.95 }}
                          animate={
                            b.isConflicted
                              ? { opacity: 1, scale: 1, x: [0, -4, 4, -2, 2, 0] }
                              : { opacity: b.isPreview ? 0.82 : 1, scale: 1, x: 0 }
                          }
                          exit={{ opacity: 0, scale: 0.94 }}
                          transition={
                            b.isConflicted
                              ? { layout: SPRING_GENTLE, x: { duration: 0.34, ease: 'easeInOut' }, duration: 0.18 }
                              : { layout: SPRING_GENTLE, duration: 0.2, ease: EASE_OUT }
                          }
                          onMouseEnter={() => setHoveredBlock(b)}
                          onMouseLeave={() => setHoveredBlock((cur) => (cur?.key === b.key ? null : cur))}
                          onClick={() => setExpandedCourseCode(b.courseCode)}
                          className={`relative m-[4px] flex cursor-pointer flex-col justify-between rounded-[12px] border transition-shadow hover:shadow-md ${
                            isCompactSingle ? 'px-2 py-1' : 'p-2.5'
                          } ${b.isPreview ? 'border-dashed' : ''} ${b.isConflicted ? 'conflict-hatch' : ''}`}
                          style={{
                            gridColumn: colIdx + 2,
                            gridRow: `${b.startPeriod + 1} / span ${b.span}`,
                            backgroundColor: b.isConflicted ? 'var(--negative-soft)' : pastel.bg,
                            borderColor: b.isConflicted
                              ? 'var(--negative)'
                              : b.isPreview
                              ? 'var(--accent)'
                              : isHighlightedFromCard
                              ? pastel.accent
                              : pastel.border,
                            color: b.isConflicted ? 'var(--negative)' : pastel.text,
                            boxShadow: isHighlightedFromCard
                              ? `0 0 0 2px ${pastel.accent}`
                              : '0 1px 2px rgba(15, 23, 42, 0.04)',
                            zIndex: isTooltipOpen ? 30 : b.isPreview ? 20 : isHighlightedFromCard ? 15 : 10,
                          }}
                        >
                          {pickedPulse.courseCode === b.courseCode && !b.isPreview ? (
                            <BorderBeam
                              triggerKey={pickedPulse.key}
                              color={b.isConflicted ? 'var(--negative)' : pastel.accent}
                              radius={12}
                            />
                          ) : null}

                          {/* Rich Hover Popover — auto-flips below for top rows & clamps horizontal edges so it NEVER clips */}
                          <AnimatePresence>
                            {isTooltipOpen ? (
                              <motion.div
                                key="floating-tooltip"
                                initial={{ opacity: 0, y: b.startPeriod <= 3 ? -4 : 4, scale: 0.96 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                exit={{ opacity: 0, y: b.startPeriod <= 3 ? -2 : 2, scale: 0.97 }}
                                transition={{ duration: 0.15, ease: EASE_OUT }}
                                className={`pointer-events-none absolute z-50 w-[250px] rounded-[12px] border p-3 text-[12px] ${
                                  b.startPeriod <= 3 ? 'top-full mt-2' : 'bottom-full mb-2'
                                } ${
                                  colIdx === 0
                                    ? 'left-0'
                                    : colIdx >= WEEKDAYS.length - 2
                                    ? 'right-0'
                                    : 'left-1/2 -translate-x-1/2'
                                }`}
                                style={{
                                  backgroundColor: 'var(--bg-card)',
                                  borderColor: 'var(--hairline)',
                                  color: 'var(--text-primary)',
                                  boxShadow: 'var(--shadow-float)',
                                }}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span
                                    className="tabular-nums rounded-[6px] px-2 py-0.5 text-[11px] font-bold"
                                    style={{ backgroundColor: pastel.bg, color: pastel.text }}
                                  >
                                    {b.courseCode} • {b.groupCode}
                                  </span>
                                  <span className="tabular-nums text-[11px] font-medium text-[var(--text-muted)]">
                                    {b.credits} TC
                                  </span>
                                </div>
                                <div className="mt-1.5 font-semibold leading-snug text-[var(--text-primary)]">
                                  {b.courseName}
                                </div>
                                {b.instructor ? (
                                  <div className="mt-1 text-[11.5px] text-[var(--text-secondary)]">
                                    GV: {b.instructor}
                                  </div>
                                ) : null}
                                <div className="tabular-nums mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[var(--text-muted)]">
                                  <span className="inline-flex items-center gap-1">
                                    <MapPin className="h-3 w-3" strokeWidth={1.8} />
                                    {b.room}
                                  </span>
                                  <span>• {b.timeRange}</span>
                                  {b.weeksLabel ? <span>• {b.weeksLabel}</span> : null}
                                </div>
                              </motion.div>
                            ) : null}
                          </AnimatePresence>

                          {isCompactSingle ? (
                            /* Compact 1-period layout (e.g. SHCVHT period 9) so it never overflows */
                            <div className="flex h-full flex-col justify-between overflow-hidden">
                              <div className="flex items-center justify-between gap-1">
                                <span className="tabular-nums truncate text-[11px] font-bold leading-none">
                                  {b.courseCode} • {b.groupCode}
                                </span>
                                <SubjectIcon className="h-3 w-3 shrink-0 opacity-70" strokeWidth={1.8} />
                              </div>
                              <div className="tabular-nums flex items-center gap-1 truncate text-[10px] opacity-85">
                                <MapPin className="h-2.5 w-2.5 shrink-0" strokeWidth={1.8} />
                                <span className="truncate">
                                  {b.room} · {b.timeRange}
                                </span>
                              </div>
                            </div>
                          ) : (
                            /* Standard multi-period Pastel Card */
                            <>
                              <div className="min-w-0 overflow-hidden">
                                <div className="flex items-center justify-between gap-1">
                                  <span className="tabular-nums truncate text-[11px] font-bold leading-tight">
                                    {b.courseCode} • {b.groupCode}
                                  </span>
                                  <SubjectIcon className="h-3.5 w-3.5 shrink-0 opacity-70" strokeWidth={1.8} />
                                </div>
                                <div
                                  className="mt-1 text-[11.5px] font-medium leading-snug"
                                  style={{
                                    color: b.isConflicted ? 'var(--negative)' : pastel.subText,
                                    display: '-webkit-box',
                                    WebkitLineClamp: b.span >= 3 ? 2 : 1,
                                    WebkitBoxOrient: 'vertical',
                                    overflow: 'hidden',
                                  }}
                                >
                                  {b.courseName}
                                </div>
                              </div>

                              <div className="tabular-nums mt-1.5 space-y-0.5 overflow-hidden text-[10.5px] leading-tight opacity-90">
                                <div className="flex items-center gap-1 truncate font-semibold">
                                  <MapPin className="h-3 w-3 shrink-0" strokeWidth={1.8} />
                                  <span className="truncate">
                                    {b.isConflicted ? 'Trùng lịch · ' : ''}
                                    {b.room}
                                  </span>
                                </div>
                                <div className="opacity-85">{b.timeRange}</div>
                              </div>
                            </>
                          )}
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </div>

                {/* Footer Hint Bar */}
                <div
                  className="flex min-h-[40px] flex-wrap items-center justify-between gap-2 border-t px-4 py-2 text-[12px]"
                  style={{ borderColor: 'var(--hairline)', backgroundColor: 'var(--bg-page)' }}
                >
                  {hoveredBlock ? (
                    <>
                      <div className="flex flex-wrap items-center gap-2 text-[var(--text-primary)]">
                        <span className="tabular-nums font-semibold">
                          {hoveredBlock.courseCode} ({hoveredBlock.groupCode})
                        </span>
                        <span>{hoveredBlock.courseName}</span>
                        {hoveredBlock.instructor ? (
                          <span className="text-[var(--text-muted)]">· {hoveredBlock.instructor}</span>
                        ) : null}
                      </div>
                      <span className="tabular-nums text-[var(--text-muted)]">
                        {hoveredBlock.room} · {hoveredBlock.timeRange}
                        {hoveredBlock.weeksLabel ? ` · ${hoveredBlock.weeksLabel}` : ''}
                      </span>
                    </>
                  ) : (
                    <span className="inline-flex items-center gap-2 text-[var(--text-muted)]">
                      <Lightbulb className="h-3.5 w-3.5 shrink-0 text-amber-500" strokeWidth={1.8} />
                      Di chuột vào một học phần trên lịch để xem đầy đủ tên học phần, giảng viên và tuần học
                    </span>
                  )}
                </div>
              </div>

              {/* Conflict details BELOW timetable grid (zero layout-shift loop) */}
              {conflicts.length > 0 ? (
                <div
                  role="alert"
                  className="rounded-[14px] border px-4 py-3 text-[13px]"
                  style={{
                    backgroundColor: 'var(--negative-soft)',
                    borderColor: 'var(--negative)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <div className="flex items-center gap-2 font-semibold" style={{ color: 'var(--negative)' }}>
                    <AlertTriangle className="h-4 w-4" strokeWidth={1.8} />
                    Phát hiện {conflicts.length} trùng lịch (đã xét tuần học)
                    {hoveredPreview ? ' khi xem trước nhóm đang trỏ chuột' : ''}
                  </div>
                  <ul className="mt-1.5 space-y-1 text-[12px]">
                    {conflicts.map((c, i) => (
                      <li key={i} className="tabular-nums">
                        {c.sectionA.courseCode} ({c.sectionA.groupCode}) trùng với {c.sectionB.courseCode} (
                        {c.sectionB.groupCode}) — {weekdayLabel(c.weekday)}, tiết{' '}
                        {formatPeriodsRange(c.overlappingPeriods)}, tuần {formatWeeksRange(c.overlappingWeeks)}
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
