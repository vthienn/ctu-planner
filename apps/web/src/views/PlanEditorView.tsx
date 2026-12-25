import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  GripVertical,
  Info,
  Kanban,
  List,
  Network,
  Plus,
  RotateCcw,
  Save,
  Search,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import {
  compareTermRef,
  type Curriculum,
  type PlanEntry,
  type TermNumber,
  type TermRef,
  type TermResult,
} from '@ctu-planner/schema';
import { isConditionByName, isPhysicalEducation } from '@ctu-planner/regulations';
import { EASE_OUT } from '../components/animate-ui/primitives';
import { GlidePillTabs } from '../components/CreativeAcademicWidgets';
import { PrerequisiteBlueprint } from '../components/PrerequisiteBlueprint';

interface PlanEditorViewProps {
  initialPlan: PlanEntry[];
  terms?: TermResult[];
  curriculum?: Curriculum;
  onSave: (nextPlan: PlanEntry[]) => Promise<void>;
  onBack: () => void;
}

interface DraftCourseItem extends PlanEntry {
  uid: string;
}

type FilterCategory = 'all' | 'major' | 'general' | 'condition';

const YEAR_OPTIONS = [2024, 2025, 2026, 2027, 2028, 2029, 2030, 2031];
const MAX_TERM_CREDITS = 20;

function nextTermRef(ref: TermRef): TermRef {
  if (ref.term === 1) return { academicYear: ref.academicYear, term: 2 };
  if (ref.term === 2) return { academicYear: ref.academicYear, term: 3 };
  return { academicYear: ref.academicYear + 1, term: 1 };
}

function getNextUpcomingTerm(terms: TermResult[]): TermRef {
  if (terms.length > 0) {
    const latest = [...terms].sort(compareTermRef)[terms.length - 1]!;
    return nextTermRef({ academicYear: latest.academicYear, term: latest.term });
  }
  return { academicYear: new Date().getFullYear(), term: 2 };
}

function getCompletedOrActiveCodes(terms: TermResult[]): Set<string> {
  const done = new Set<string>();
  const inProgress = new Set<string>();
  for (const t of [...terms].sort(compareTermRef)) {
    for (const e of t.enrollments) {
      if (e.credits === 0) continue;
      if (e.specialGrade === 'M') {
        done.add(e.courseCode);
        inProgress.delete(e.courseCode);
      } else if (e.specialGrade === 'W') {
        inProgress.delete(e.courseCode);
      } else if (!e.letter) {
        inProgress.add(e.courseCode);
      } else if (e.letter === 'F') {
        done.delete(e.courseCode);
        inProgress.delete(e.courseCode);
      } else {
        done.add(e.courseCode);
        inProgress.delete(e.courseCode);
      }
    }
  }
  return new Set([...done, ...inProgress]);
}

function makeTermKey(academicYear: number, term: TermNumber): string {
  return `${academicYear}-T${term}`;
}

function parseTermKey(key: string): { academicYear: number; term: TermNumber } | null {
  const m = key.match(/^(\d{4})-T([123])$/);
  if (!m) return null;
  return { academicYear: Number(m[1]), term: Number(m[2]) as TermNumber };
}

function getCourseGroupCategory(entry: PlanEntry): Exclude<FilterCategory, 'all'> {
  const code = entry.courseCode.trim().toUpperCase();
  if (entry.isCondition || isConditionByName(entry.courseName) || code.startsWith('QP') || isPhysicalEducation(code)) {
    return 'condition';
  }
  if (code.startsWith('CT')) return 'major';
  return 'general';
}

function getCourseGroupColors(entry: PlanEntry): { accent: string; pillBg: string; pillText: string } {
  const code = entry.courseCode.trim().toUpperCase();
  if (code.startsWith('QP') || isPhysicalEducation(code) || entry.isCondition || isConditionByName(entry.courseName)) {
    return {
      accent: 'var(--pastel-emerald-accent)',
      pillBg: 'var(--pastel-emerald-bg)',
      pillText: 'var(--pastel-emerald-fg)',
    };
  }
  if (code.startsWith('FL') || code.startsWith('KN')) {
    return {
      accent: 'var(--pastel-teal-accent)',
      pillBg: 'var(--pastel-teal-bg)',
      pillText: 'var(--pastel-teal-fg)',
    };
  }
  if (code.startsWith('CT')) {
    return {
      accent: 'var(--pastel-sky-accent)',
      pillBg: 'var(--pastel-sky-bg)',
      pillText: 'var(--pastel-sky-fg)',
    };
  }
  // ML*, KL*, XH*, general politics/humanities
  return {
    accent: 'var(--pastel-rose-accent)',
    pillBg: 'var(--pastel-rose-bg)',
    pillText: 'var(--pastel-rose-fg)',
  };
}

function countPlanDiffs(initial: PlanEntry[], current: DraftCourseItem[]): number {
  const initMap = new Map<string, string>();
  initial.forEach((p, idx) => {
    initMap.set(`${p.courseCode}#${idx}`, `${p.academicYear}-T${p.term}:${p.credits}:${p.courseName}`);
  });
  const initByCode = new Map<string, string[]>();
  for (const p of initial) {
    const arr = initByCode.get(p.courseCode) ?? [];
    arr.push(`${p.academicYear}-T${p.term}:${p.credits}`);
    initByCode.set(p.courseCode, arr);
  }
  let diffs = 0;
  const remaining = new Map<string, string[]>();
  for (const [k, v] of initByCode.entries()) remaining.set(k, [...v]);

  for (const cur of current) {
    const sig = `${cur.academicYear}-T${cur.term}:${cur.credits}`;
    const list = remaining.get(cur.courseCode);
    if (!list || list.length === 0) {
      diffs++;
    } else {
      const idx = list.indexOf(sig);
      if (idx >= 0) {
        list.splice(idx, 1);
      } else {
        list.shift();
        diffs++;
      }
    }
  }
  for (const list of remaining.values()) {
    diffs += list.length;
  }
  return diffs;
}

/** Static card markup reused by both draggable items and DragOverlay */
function CourseCardBody({
  item,
  onRemove,
  isOverlay = false,
}: {
  item: DraftCourseItem;
  onRemove?: () => void;
  isOverlay?: boolean;
}) {
  const colors = getCourseGroupColors(item);
  return (
    <div
      className={`group flex items-center gap-2.5 rounded-[12px] border p-3 transition-shadow ${
        isOverlay ? 'scale-[1.02] cursor-grabbing shadow-xl ring-2 ring-blue-500/40' : 'hover:shadow-sm'
      }`}
      style={{
        backgroundColor: 'var(--bg-card)',
        borderColor: isOverlay ? 'var(--accent)' : 'var(--hairline)',
        borderLeftWidth: 4,
        borderLeftColor: colors.accent,
      }}
    >
      <span
        className={`shrink-0 text-[var(--text-muted)] ${isOverlay ? 'cursor-grabbing' : 'cursor-grab'}`}
        aria-hidden="true"
      >
        <GripVertical className="h-4 w-4" strokeWidth={1.7} />
      </span>

      <div className="min-w-0 flex-1">
        <div className="tabular-nums text-[12.5px] font-bold leading-tight text-[var(--text-primary)]">
          {item.courseCode}
        </div>
        <div className="mt-0.5 line-clamp-2 text-[12.5px] leading-snug text-[var(--text-secondary)]">
          {item.courseName}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        <span
          className="tabular-nums inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-bold"
          style={{ backgroundColor: colors.pillBg, color: colors.pillText }}
        >
          {item.credits} TC
        </span>
        {onRemove ? (
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onRemove();
            }}
            aria-label={`Xóa ${item.courseCode}`}
            className="rounded-[7px] p-1 text-[var(--text-muted)] opacity-70 transition-colors hover:bg-[var(--negative-soft)] hover:text-[var(--negative)] hover:opacity-100"
          >
            <Trash2 className="h-3.5 w-3.5" strokeWidth={1.7} />
          </button>
        ) : null}
      </div>
    </div>
  );
}

function DraggableCourseCard({
  item,
  onRemove,
}: {
  item: DraftCourseItem;
  onRemove: () => void;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: item.uid,
    data: { item },
  });

  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      className={`touch-none transition-opacity ${isDragging ? 'opacity-35' : 'opacity-100'}`}
    >
      <div className={isDragging ? 'rounded-[12px] border border-dashed border-blue-400' : ''}>
        <CourseCardBody item={item} onRemove={onRemove} />
      </div>
    </div>
  );
}

function KanbanSemesterColumn({
  termKey,
  academicYear,
  term,
  items,
  totalCredits,
  isRecentlyEdited,
  activeDragItem,
  onRemoveItem,
}: {
  termKey: string;
  academicYear: number;
  term: TermNumber;
  items: DraftCourseItem[];
  totalCredits: number;
  isRecentlyEdited: boolean;
  activeDragItem: DraftCourseItem | null;
  onRemoveItem: (uid: string) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: termKey });

  const isIncomingFromOther = Boolean(
    isOver && activeDragItem && makeTermKey(activeDragItem.academicYear, activeDragItem.term) !== termKey
  );
  const projectedCredits = isIncomingFromOther
    ? totalCredits + (activeDragItem?.credits ?? 0)
    : totalCredits;

  const isOverload = projectedCredits > MAX_TERM_CREDITS;
  const isNearLimit = projectedCredits >= 17 && projectedCredits <= MAX_TERM_CREDITS;

  const pillStyle = isOverload
    ? { backgroundColor: 'var(--negative-soft)', color: 'var(--negative)', borderColor: 'rgba(185, 28, 28, 0.25)' }
    : isNearLimit
    ? { backgroundColor: 'var(--warning-soft)', color: 'var(--warning)', borderColor: 'var(--warning-border)' }
    : { backgroundColor: 'var(--positive-soft)', color: 'var(--positive)', borderColor: 'rgba(21, 128, 61, 0.22)' };

  const barColor = isOverload ? '#DC2626' : isNearLimit ? '#F59E0B' : '#2563EB';
  const fillPct = Math.min(100, Math.round((projectedCredits / MAX_TERM_CREDITS) * 100));

  return (
    <div
      ref={setNodeRef}
      className="flex min-w-[340px] max-w-[380px] flex-1 flex-col rounded-[16px] border p-4 transition-colors"
      style={{
        backgroundColor: isOver ? 'var(--accent-soft)' : 'var(--bg-card)',
        borderColor: isOver
          ? 'var(--accent)'
          : isRecentlyEdited
          ? '#93C5FD'
          : 'var(--hairline)',
        boxShadow: 'var(--shadow-sm)',
      }}
    >
      {/* Column Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <h3 className="tabular-nums text-[14px] font-bold text-[var(--text-primary)]">
              {academicYear}–{academicYear + 1} • Học kỳ {term}
            </h3>
            {isRecentlyEdited ? (
              <span
                className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
              >
                Đang điều chỉnh
              </span>
            ) : null}
          </div>
          <div className="tabular-nums mt-0.5 text-[11.5px] text-[var(--text-muted)]">
            {items.length} học phần
          </div>
        </div>

        <span
          className="tabular-nums shrink-0 rounded-full border px-2.5 py-0.5 text-[11.5px] font-bold transition-colors"
          style={pillStyle}
        >
          {isIncomingFromOther
            ? `${totalCredits} + ${activeDragItem!.credits} = ${projectedCredits} / ${MAX_TERM_CREDITS} TC${
                isOverload ? ' (Quá tải)' : ''
              }`
            : `${totalCredits} / ${MAX_TERM_CREDITS} TC`}
        </span>
      </div>

      {/* Thin Credit Load Bar */}
      <div
        className="mt-3 h-1.5 w-full overflow-hidden rounded-full"
        style={{ backgroundColor: 'var(--bg-raised)' }}
      >
        <div
          className="h-full rounded-full transition-all duration-200"
          style={{ width: `${fillPct}%`, backgroundColor: barColor }}
        />
      </div>

      {/* Draggable Course Cards List */}
      <div className="mt-3.5 flex-1 space-y-2.5">
        {items.map((item) => (
          <DraggableCourseCard
            key={item.uid}
            item={item}
            onRemove={() => onRemoveItem(item.uid)}
          />
        ))}
      </div>

      {/* Bottom Drop Hint Zone */}
      <div
        className="mt-3.5 flex h-11 items-center justify-center rounded-[10px] border border-dashed text-[12px] font-medium transition-colors"
        style={
          isOver
            ? {
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--accent)',
                color: 'var(--accent)',
              }
            : {
                backgroundColor: 'var(--bg-page)',
                borderColor: 'var(--hairline-strong)',
                color: 'var(--text-muted)',
              }
        }
      >
        + Kéo thả học phần vào học kỳ này
      </div>
    </div>
  );
}

export function PlanEditorView({ initialPlan, terms = [], curriculum, onSave, onBack }: PlanEditorViewProps) {
  const nextUpcomingTerm = useMemo(() => getNextUpcomingTerm(terms), [terms]);
  const completedOrActiveCodes = useMemo(() => getCompletedOrActiveCodes(terms), [terms]);

  // Separate already passed/in-progress courses (hidden in editor, preserved on save) from editable future courses
  const { lockedEntries, editableInitial } = useMemo(() => {
    const locked: PlanEntry[] = [];
    const editable: PlanEntry[] = [];
    for (const entry of initialPlan) {
      if (completedOrActiveCodes.has(entry.courseCode)) {
        locked.push(entry);
      } else {
        editable.push(entry);
      }
    }
    return { lockedEntries: locked, editableInitial: editable };
  }, [initialPlan, completedOrActiveCodes]);

  const syncedInitial = useMemo(
    () =>
      [...editableInitial]
        .map((entry, idx) => {
          // Sync any unpassed course left in a past semester forward to the upcoming semester
          const isPastTerm = compareTermRef(entry, nextUpcomingTerm) < 0;
          const syncedYear = isPastTerm ? nextUpcomingTerm.academicYear : entry.academicYear;
          const syncedTerm = isPastTerm ? nextUpcomingTerm.term : entry.term;
          return {
            ...entry,
            academicYear: syncedYear,
            term: syncedTerm,
            uid: `${entry.courseCode}-${idx}-${syncedYear}-${syncedTerm}`,
          };
        })
        .sort((a, b) => compareTermRef(a, b) || a.courseCode.localeCompare(b.courseCode)),
    [editableInitial, nextUpcomingTerm]
  );

  const [draft, setDraft] = useState<DraftCourseItem[]>(() => syncedInitial);
  const [history, setHistory] = useState<DraftCourseItem[][]>([]);
  const [viewMode, setViewMode] = useState<'kanban' | 'blueprint' | 'table'>('kanban');
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<FilterCategory>('all');
  const [saving, setSaving] = useState(false);
  const [lastEditedTermKey, setLastEditedTermKey] = useState<string | null>(null);
  const [activeDragId, setActiveDragId] = useState<string | null>(null);

  // Undo toast state (3.5s)
  const [undoToast, setUndoToast] = useState<{ message: string; canUndo: boolean } | null>(null);
  const undoTimerRef = useRef<number | null>(null);

  // Quick-add form state (synced to nextUpcomingTerm)
  const [newCode, setNewCode] = useState('');
  const [newName, setNewName] = useState('');
  const [newCredits, setNewCredits] = useState(3);
  const [newYear, setNewYear] = useState(nextUpcomingTerm.academicYear);
  const [newTerm, setNewTerm] = useState<TermNumber>(nextUpcomingTerm.term);

  useEffect(() => {
    return () => {
      if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
    };
  }, []);

  const showToast = (message: string, canUndo = true) => {
    if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
    setUndoToast({ message, canUndo });
    undoTimerRef.current = window.setTimeout(() => setUndoToast(null), 3500);
  };

  const commitDraft = (nextDraft: DraftCourseItem[], toastMessage?: string) => {
    setHistory((prev) => [...prev.slice(-29), draft]);
    setDraft(nextDraft);
    if (toastMessage) showToast(toastMessage, true);
  };

  const handleUndo = () => {
    setHistory((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1]!;
      setDraft(last);
      return prev.slice(0, -1);
    });
    setUndoToast(null);
    if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
  };

  // Support Ctrl+Z / Cmd+Z to undo edits
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        if (history.length > 0) {
          e.preventDefault();
          handleUndo();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [history.length]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor)
  );

  const diffCount = useMemo(() => countPlanDiffs(syncedInitial, draft), [syncedInitial, draft]);

  const categoryCounts = useMemo(() => {
    const counts = { all: draft.length, major: 0, general: 0, condition: 0 };
    for (const item of draft) {
      counts[getCourseGroupCategory(item)]++;
    }
    return counts;
  }, [draft]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return draft.filter((entry) => {
      if (categoryFilter !== 'all' && getCourseGroupCategory(entry) !== categoryFilter) return false;
      if (!q) return true;
      return (
        entry.courseCode.toLowerCase().includes(q) ||
        entry.courseName.toLowerCase().includes(q)
      );
    });
  }, [draft, query, categoryFilter]);

  // All semester columns present in draft (always keep all columns visible even when filtering so users can drop into any term)
  const columns = useMemo(() => {
    const termMap = new Map<
      string,
      { termKey: string; academicYear: number; term: TermNumber; allCredits: number; items: DraftCourseItem[] }
    >();

    for (const item of draft) {
      const k = makeTermKey(item.academicYear, item.term);
      if (!termMap.has(k)) {
        termMap.set(k, {
          termKey: k,
          academicYear: item.academicYear,
          term: item.term,
          allCredits: 0,
          items: [],
        });
      }
      termMap.get(k)!.allCredits += item.credits;
    }

    for (const item of filteredItems) {
      const k = makeTermKey(item.academicYear, item.term);
      termMap.get(k)?.items.push(item);
    }

    return [...termMap.values()].sort((a, b) => compareTermRef(a, b));
  }, [draft, filteredItems]);

  const activeDragItem = useMemo(
    () => (activeDragId ? draft.find((d) => d.uid === activeDragId) ?? null : null),
    [activeDragId, draft]
  );

  const handleDragStart = (event: DragStartEvent) => {
    setActiveDragId(String(event.active.id));
  };

  const handleDragOver = (_event: DragOverEvent) => {
    // Live drop preview handled reactively inside each KanbanSemesterColumn via useDroppable().isOver
  };

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveDragId(null);
    const { active, over } = event;
    if (!over) return;

    const target = parseTermKey(String(over.id));
    if (!target) return;

    const item = draft.find((d) => d.uid === String(active.id));
    if (!item) return;
    if (item.academicYear === target.academicYear && item.term === target.term) return;

    const nextDraft = draft.map((d) =>
      d.uid === item.uid ? { ...d, academicYear: target.academicYear, term: target.term } : d
    );
    const targetKey = makeTermKey(target.academicYear, target.term);
    setLastEditedTermKey(targetKey);
    commitDraft(
      nextDraft,
      `Đã chuyển ${item.courseCode} sang ${target.academicYear}–${target.academicYear + 1} • HK${target.term}`
    );
  };

  const updateRowByUid = (uid: string, patch: Partial<PlanEntry>) => {
    const nextDraft = draft.map((item) => (item.uid === uid ? { ...item, ...patch } : item));
    commitDraft(nextDraft);
  };

  const removeItemByUid = (uid: string) => {
    const target = draft.find((d) => d.uid === uid);
    if (!target) return;
    const nextDraft = draft.filter((item) => item.uid !== uid);
    commitDraft(nextDraft, `Đã xóa ${target.courseCode} khỏi kế hoạch`);
  };

  const addCourse = (e: React.FormEvent) => {
    e.preventDefault();
    const code = newCode.trim().toUpperCase();
    const name = newName.trim();
    if (!code || !name) return;
    const entry: DraftCourseItem = {
      uid: `${code}-${Date.now()}`,
      courseCode: code,
      courseName: name,
      credits: Math.max(0, Math.min(20, newCredits)),
      academicYear: newYear,
      term: newTerm,
      isCondition: isConditionByName(name),
    };
    commitDraft([entry, ...draft], `Đã thêm ${code} vào ${newYear}–${newYear + 1} • HK${newTerm}`);
    setLastEditedTermKey(makeTermKey(newYear, newTerm));
    setNewCode('');
    setNewName('');
  };

  /**
   * AI Load Balancer (idempotent & overflow-safe):
   * - Distributes all remaining courses across upcoming terms starting from nextUpcomingTerm
   * - Never drops columns or stacks into 1 semester on repeated clicks
   * - Automatically creates additional future semesters if needed so every term stays <= 20 TC
   */
  const handleAiBalanceLoad = () => {
    if (draft.length === 0) return;

    const capstones = draft.filter(
      (d) => d.credits >= 10 || /luận văn|tiểu luận tốt nghiệp/i.test(d.courseName)
    );
    const capstoneIds = new Set(capstones.map((c) => c.uid));
    const regular = draft
      .filter((d) => !capstoneIds.has(d.uid))
      .sort((a, b) => b.credits - a.credits || a.courseCode.localeCompare(b.courseCode));

    const totalRegularCredits = regular.reduce((s, r) => s + r.credits, 0);
    // Keep at least the number of current future columns (excluding capstone-only slot), or enough for ~15 TC/term
    const minNeededCols = Math.max(1, Math.ceil(totalRegularCredits / 15));
    const currentFutureCols = columns.filter((c) => compareTermRef(c, nextUpcomingTerm) >= 0).length;
    const desiredRegularCols = Math.max(
      minNeededCols,
      capstones.length > 0 ? Math.max(1, currentFutureCols - 1) : currentFutureCols
    );

    const slots: TermRef[] = [];
    let cursor: TermRef = { ...nextUpcomingTerm };
    for (let i = 0; i < desiredRegularCols; i++) {
      slots.push(cursor);
      cursor = nextTermRef(cursor);
    }

    const loads = slots.map(() => 0);
    const idealTarget = Math.min(18, Math.max(12, Math.ceil(totalRegularCredits / Math.max(1, slots.length))));
    const balanced: DraftCourseItem[] = [];

    for (const item of regular) {
      // Pick the lightest slot that stays within idealTarget, else lightest slot within MAX_TERM_CREDITS
      let bestIdx = -1;
      let bestLoad = Infinity;

      for (let i = 0; i < slots.length; i++) {
        if (loads[i]! + item.credits <= idealTarget && loads[i]! < bestLoad) {
          bestLoad = loads[i]!;
          bestIdx = i;
        }
      }
      if (bestIdx === -1) {
        for (let i = 0; i < slots.length; i++) {
          if (loads[i]! + item.credits <= MAX_TERM_CREDITS && loads[i]! < bestLoad) {
            bestLoad = loads[i]!;
            bestIdx = i;
          }
        }
      }
      // If still no slot fits <= 20 TC, append a new future semester automatically
      if (bestIdx === -1) {
        const nextSlot = nextTermRef(slots[slots.length - 1]!);
        slots.push(nextSlot);
        loads.push(0);
        bestIdx = slots.length - 1;
      }

      const chosen = slots[bestIdx]!;
      loads[bestIdx] = loads[bestIdx]! + item.credits;
      balanced.push({ ...item, academicYear: chosen.academicYear, term: chosen.term });
    }

    // Place capstones (thesis) in the semester right after the last occupied regular semester
    if (capstones.length > 0) {
      let lastUsedIdx = slots.length - 1;
      while (lastUsedIdx > 0 && loads[lastUsedIdx] === 0) lastUsedIdx--;
      const capstoneTerm =
        loads[lastUsedIdx] === 0 ? slots[lastUsedIdx]! : nextTermRef(slots[lastUsedIdx]!);
      for (const cap of capstones) {
        balanced.push({
          ...cap,
          academicYear: capstoneTerm.academicYear,
          term: capstoneTerm.term,
        });
      }
    }

    const sortedBalanced = balanced.sort(
      (a, b) => compareTermRef(a, b) || a.courseCode.localeCompare(b.courseCode)
    );

    // Check if anything actually changed (idempotency check)
    const changed =
      sortedBalanced.length !== draft.length ||
      sortedBalanced.some((item) => {
        const prev = draft.find((d) => d.uid === item.uid);
        return !prev || prev.academicYear !== item.academicYear || prev.term !== item.term;
      });

    if (!changed) {
      showToast('Kế hoạch học tập đã được cân bằng tối ưu (≤ 20 TC/kỳ)', false);
      return;
    }

    setLastEditedTermKey(null);
    commitDraft(sortedBalanced, 'Đã tự động cân bằng tải tín chỉ giữa các học kỳ (≤ 20 TC/kỳ)');
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const editableClean: PlanEntry[] = [...draft].map(({ uid: _uid, ...entry }) => entry);
      const merged: PlanEntry[] = [...lockedEntries, ...editableClean].sort(
        (a, b) => compareTermRef(a, b) || a.courseCode.localeCompare(b.courseCode)
      );
      await onSave(merged);
      onBack();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* 3. Action Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--hairline)',
              boxShadow: 'var(--shadow-sm)',
            }}
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.7} />
            Quay lại lộ trình
          </button>
          <div>
            <h2 className="text-[18px] font-bold text-[var(--text-primary)]">
              Điều chỉnh kế hoạch học tập
            </h2>
            <p className="text-[12.5px] text-[var(--text-muted)]">
              Kéo thả học phần giữa các học kỳ hoặc thêm/bớt môn để cân bằng tải tín chỉ
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* [A1 + A5] View Mode Dual-Layer Glide Pill Tabs */}
          <GlidePillTabs
            groupId="plan-editor-mode"
            ariaLabel="Chế độ xem điều chỉnh kế hoạch"
            size="sm"
            value={viewMode}
            onChange={setViewMode}
            options={[
              {
                id: 'kanban',
                label: 'Lộ trình kéo thả',
                icon: <Kanban className="h-3.5 w-3.5" strokeWidth={1.7} />,
              },
              {
                id: 'blueprint',
                label: 'Bản đồ tiên quyết',
                icon: <Network className="h-3.5 w-3.5" strokeWidth={1.7} />,
              },
              {
                id: 'table',
                label: 'Bảng danh sách',
                icon: <List className="h-3.5 w-3.5" strokeWidth={1.7} />,
              },
            ]}
          />

          {/* Persistent Undo Button */}
          <button
            type="button"
            disabled={history.length === 0}
            onClick={handleUndo}
            title="Hoàn tác thao tác gần nhất (Ctrl+Z)"
            className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border px-3 text-[13px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-raised)] disabled:cursor-not-allowed disabled:opacity-45"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--hairline-strong)',
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.8} />
            Hoàn tác
            {history.length > 0 ? (
              <span
                className="tabular-nums rounded-full px-1.5 py-0.5 text-[10.5px] font-bold"
                style={{ backgroundColor: 'var(--bg-raised)', color: 'var(--text-secondary)' }}
              >
                {history.length}
              </span>
            ) : null}
          </button>

          {/* Unsaved Diff Badge */}
          {diffCount > 0 ? (
            <span
              className="tabular-nums inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[12px] font-semibold"
              style={{
                backgroundColor: 'var(--warning-soft)',
                borderColor: 'var(--warning-border)',
                color: 'var(--warning)',
              }}
            >
              <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: 'var(--warning)' }} />
              {diffCount} thay đổi
            </span>
          ) : null}

          <button
            type="button"
            disabled={saving || diffCount === 0}
            onClick={handleSave}
            className="inline-flex h-9 items-center gap-1.5 rounded-[10px] px-4 text-[13px] font-semibold text-white transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-45"
            style={{
              background: 'var(--btn-primary-bg)',
              boxShadow: 'var(--btn-primary-shadow)',
            }}
          >
            <Save className="h-4 w-4" strokeWidth={1.8} />
            {saving ? 'Đang lưu' : 'Lưu kế hoạch'}
          </button>
        </div>
      </div>

      {/* 4. Quick-Add Toolbar + Cân bằng tải tín chỉ */}
      <form
        onSubmit={addCourse}
        className="flex flex-wrap items-center gap-2.5 rounded-[16px] border p-3.5"
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--hairline)',
          boxShadow: 'var(--shadow-sm)',
        }}
      >
        <input
          type="text"
          required
          placeholder="Mã HP"
          aria-label="Mã học phần mới"
          value={newCode}
          onChange={(e) => setNewCode(e.target.value)}
          className="tabular-nums h-9 w-[104px] rounded-[9px] border px-3 text-[13px] font-medium text-[var(--text-primary)]"
          style={{ backgroundColor: 'var(--bg-page)', borderColor: 'var(--hairline)' }}
        />
        <input
          type="text"
          required
          placeholder="Tên học phần mới"
          aria-label="Tên học phần mới"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          className="h-9 min-w-[200px] flex-1 rounded-[9px] border px-3 text-[13px] text-[var(--text-primary)]"
          style={{ backgroundColor: 'var(--bg-page)', borderColor: 'var(--hairline)' }}
        />
        <div
          className="flex h-9 items-center rounded-[9px] border px-2"
          style={{ backgroundColor: 'var(--bg-page)', borderColor: 'var(--hairline)' }}
        >
          <input
            type="number"
            min={0}
            max={15}
            aria-label="Số tín chỉ"
            value={newCredits}
            onChange={(e) => setNewCredits(Number(e.target.value) || 0)}
            className="tabular-nums w-10 bg-transparent text-right text-[13px] font-semibold text-[var(--text-primary)] focus:outline-none"
          />
          <span className="ml-1 text-[11.5px] font-medium text-[var(--text-muted)]">TC</span>
        </div>
        <select
          aria-label="Năm học mới"
          value={newYear}
          onChange={(e) => setNewYear(Number(e.target.value))}
          className="tabular-nums h-9 rounded-[9px] border px-2.5 text-[13px] text-[var(--text-primary)]"
          style={{ backgroundColor: 'var(--bg-page)', borderColor: 'var(--hairline)' }}
        >
          {YEAR_OPTIONS.map((y) => (
            <option key={y} value={y}>
              {y}–{y + 1}
            </option>
          ))}
        </select>
        <select
          aria-label="Học kỳ mới"
          value={newTerm}
          onChange={(e) => setNewTerm(Number(e.target.value) as TermNumber)}
          className="h-9 rounded-[9px] border px-2.5 text-[13px] text-[var(--text-primary)]"
          style={{ backgroundColor: 'var(--bg-page)', borderColor: 'var(--hairline)' }}
        >
          <option value={1}>Học kỳ 1</option>
          <option value={2}>Học kỳ 2</option>
          <option value={3}>Học kỳ 3</option>
        </select>
        <button
          type="submit"
          className="inline-flex h-9 items-center gap-1.5 rounded-[9px] border px-3.5 text-[13px] font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-raised)]"
          style={{ borderColor: 'var(--hairline-strong)', backgroundColor: 'var(--bg-card)' }}
        >
          <Plus className="h-4 w-4" strokeWidth={1.8} />
          Thêm
        </button>

        <button
          type="button"
          onClick={handleAiBalanceLoad}
          className="ml-auto inline-flex h-9 items-center gap-1.5 rounded-[10px] px-4 text-[13px] font-semibold text-white transition-opacity hover:opacity-95"
          style={{
            background: 'var(--btn-primary-bg)',
            boxShadow: 'var(--btn-primary-shadow)',
          }}
        >
          <SlidersHorizontal className="h-4 w-4" strokeWidth={1.85} />
          Cân bằng tải tín chỉ
        </button>
      </form>

      {/* 5. Filter Bar */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border px-4 py-3"
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--hairline)',
          boxShadow: 'var(--shadow-sm)',
        }}
      >
        <div className="relative w-full max-w-[280px]">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
            strokeWidth={1.7}
          />
          <input
            type="text"
            placeholder="Tìm mã hoặc tên học phần"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="h-9 w-full rounded-full border pl-9 pr-3 text-[13px] text-[var(--text-primary)]"
            style={{ backgroundColor: 'var(--bg-page)', borderColor: 'var(--hairline)' }}
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: 'Tất cả' },
              { id: 'major', label: 'Chuyên ngành' },
              { id: 'general', label: 'Đại cương' },
              { id: 'condition', label: 'Điều kiện (*)' },
            ] as const
          ).map((f) => {
            const active = categoryFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setCategoryFilter(f.id)}
                className="inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[12px] font-semibold transition-colors"
                style={
                  active
                    ? {
                        backgroundColor: 'var(--accent-soft)',
                        borderColor: 'var(--accent)',
                        color: 'var(--accent)',
                      }
                    : {
                        backgroundColor: 'var(--bg-page)',
                        borderColor: 'var(--hairline)',
                        color: 'var(--text-secondary)',
                      }
                }
              >
                <span>{f.label}</span>
                <span className="tabular-nums opacity-75">{categoryCounts[f.id]}</span>
              </button>
            );
          })}
        </div>

        <div className="tabular-nums inline-flex flex-wrap items-center gap-1.5 text-[12.5px] font-medium text-[var(--text-muted)]">
          <Info className="h-4 w-4 text-[var(--accent)]" strokeWidth={1.7} />
          Tổng: <strong className="text-[var(--text-primary)]">{filteredItems.length} học phần</strong>
          {lockedEntries.length > 0 ? (
            <span className="text-[11.5px] text-[var(--text-muted)]">
              • Đã ẩn {lockedEntries.length} môn đã/đang học
            </span>
          ) : null}
        </div>
      </div>

      {/* 6. Kanban Board OR Prerequisite Blueprint OR Fallback List Table */}
      <AnimatePresence mode="wait" initial={false}>
        {viewMode === 'blueprint' ? (
          <motion.div
            key="blueprint-view"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: EASE_OUT }}
          >
            <PrerequisiteBlueprint
              plan={[...lockedEntries, ...draft]}
              terms={terms}
              curriculum={curriculum}
            />
          </motion.div>
        ) : viewMode === 'kanban' ? (
          <motion.div
            key="kanban-view"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: EASE_OUT }}
          >
            <DndContext
              sensors={sensors}
              collisionDetection={closestCorners}
              onDragStart={handleDragStart}
              onDragOver={handleDragOver}
              onDragEnd={handleDragEnd}
            >
              <div className="flex gap-5 overflow-x-auto pb-4">
                {columns.map((col) => (
                  <KanbanSemesterColumn
                    key={col.termKey}
                    termKey={col.termKey}
                    academicYear={col.academicYear}
                    term={col.term}
                    items={col.items}
                    totalCredits={col.allCredits}
                    isRecentlyEdited={lastEditedTermKey === col.termKey}
                    activeDragItem={activeDragItem}
                    onRemoveItem={removeItemByUid}
                  />
                ))}
              </div>

              {typeof document !== 'undefined'
                ? createPortal(
                    <DragOverlay dropAnimation={{ duration: 180, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }}>
                      {activeDragItem ? <CourseCardBody item={activeDragItem} isOverlay /> : null}
                    </DragOverlay>,
                    document.body
                  )
                : null}
            </DndContext>
          </motion.div>
        ) : (
          <motion.section
            key="table-view"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: EASE_OUT }}
            className="overflow-hidden rounded-[16px] border"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--hairline)',
              boxShadow: 'var(--shadow-sm)',
            }}
          >
            <div className="overflow-x-auto">
              <table className="w-full text-[13px]">
                <thead>
                  <tr
                    className="border-b text-[12px] text-[var(--text-muted)]"
                    style={{ borderColor: 'var(--hairline)', backgroundColor: 'var(--bg-page)' }}
                  >
                    <th className="w-[115px] px-5 py-2.5 text-left font-medium">Mã HP</th>
                    <th className="px-3 py-2.5 text-left font-medium">Tên học phần</th>
                    <th className="w-[80px] px-3 py-2.5 text-right font-medium">Tín chỉ</th>
                    <th className="w-[155px] px-3 py-2.5 text-left font-medium">Năm học</th>
                    <th className="w-[135px] px-3 py-2.5 text-left font-medium">Học kỳ</th>
                    <th className="w-[52px] px-4 py-2.5 text-right font-medium" />
                  </tr>
                </thead>
                <tbody>
                  {filteredItems.map((entry) => {
                    const colors = getCourseGroupColors(entry);
                    return (
                      <tr
                        key={entry.uid}
                        className="border-b last:border-b-0 hover:bg-[var(--bg-page)]"
                        style={{ borderColor: 'var(--hairline)' }}
                      >
                        <td className="tabular-nums px-5 py-2.5 font-semibold text-[var(--text-primary)]">
                          {entry.courseCode}
                        </td>
                        <td className="px-3 py-2.5 font-medium text-[var(--text-primary)]">
                          {entry.courseName}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <span
                            className="tabular-nums inline-flex rounded-full px-2 py-0.5 text-[11px] font-bold"
                            style={{ backgroundColor: colors.pillBg, color: colors.pillText }}
                          >
                            {entry.credits} TC
                          </span>
                        </td>
                        <td className="px-3 py-2.5">
                          <select
                            aria-label={`Năm học cho ${entry.courseCode}`}
                            value={entry.academicYear}
                            onChange={(e) => updateRowByUid(entry.uid, { academicYear: Number(e.target.value) })}
                            className="tabular-nums h-8 w-full rounded-[8px] border px-2 text-[12px]"
                            style={{ backgroundColor: 'var(--bg-page)', borderColor: 'var(--hairline-strong)' }}
                          >
                            {YEAR_OPTIONS.map((y) => (
                              <option key={y} value={y}>
                                {y}–{y + 1}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-3 py-2.5">
                          <select
                            aria-label={`Học kỳ cho ${entry.courseCode}`}
                            value={entry.term}
                            onChange={(e) => updateRowByUid(entry.uid, { term: Number(e.target.value) as TermNumber })}
                            className="h-8 w-full rounded-[8px] border px-2 text-[12px]"
                            style={{ backgroundColor: 'var(--bg-page)', borderColor: 'var(--hairline-strong)' }}
                          >
                            <option value={1}>Học kỳ 1</option>
                            <option value={2}>Học kỳ 2</option>
                            <option value={3}>Học kỳ 3</option>
                          </select>
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => removeItemByUid(entry.uid)}
                            aria-label={`Xóa ${entry.courseCode}`}
                            className="rounded-[7px] p-1.5 text-[var(--text-muted)] hover:bg-[var(--negative-soft)] hover:text-[var(--negative)]"
                          >
                            <Trash2 className="h-4 w-4" strokeWidth={1.6} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* 3-Second Bottom Undo Toast */}
      <AnimatePresence>
        {undoToast ? (
          <motion.div
            key="undo-toast"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.2, ease: EASE_OUT }}
            className="fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-full border px-4 py-2.5 text-[13px] shadow-lg"
            style={{
              backgroundColor: 'var(--text-primary)',
              borderColor: 'var(--hairline-strong)',
              color: 'var(--bg-card)',
            }}
          >
            <span>{undoToast.message}</span>
            {undoToast.canUndo ? (
              <button
                type="button"
                onClick={handleUndo}
                className="inline-flex items-center gap-1 rounded-full bg-blue-600 px-3 py-1 text-[12px] font-semibold text-white hover:bg-blue-500"
              >
                <RotateCcw className="h-3 w-3" strokeWidth={2} />
                Hoàn tác
              </button>
            ) : null}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
