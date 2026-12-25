import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Check, SlidersHorizontal, X } from 'lucide-react';
import {
  COMPONENT_PRESETS,
  calculateComponentScores,
  type ScoreComponent,
} from '@ctu-planner/domain';
import type { LetterGrade } from '@ctu-planner/schema';
import { EASE_OUT, useEffectiveReducedMotion } from './animate-ui/primitives';

interface InlineCourseMorphCalculatorProps {
  courseCode: string;
  courseName: string;
  initialComponents?: ScoreComponent[];
  onSaveComponents: (courseCode: string, components: ScoreComponent[]) => void;
  onApplyWhatIf: (score10: number, letter: LetterGrade) => void;
  onOpenFullDrawer: () => void;
  onClose: () => void;
}

/**
 * [A2] Single-Spring Inline Course Morph Calculator (inspired by 21st.dev Top Today #20 Reading Morph Card)
 * Expands directly underneath an ungraded course row without obscuring the right-hand GPA simulation panel.
 * Clicking any target grade chip immediately feeds that total score into the real-time What-If GPA store.
 */
export function InlineCourseMorphCalculator({
  courseCode,
  courseName,
  initialComponents,
  onSaveComponents,
  onApplyWhatIf,
  onOpenFullDrawer,
  onClose,
}: InlineCourseMorphCalculatorProps) {
  const reduced = useEffectiveReducedMotion();
  const [items, setItems] = useState<ScoreComponent[]>(() =>
    initialComponents && initialComponents.length > 0
      ? initialComponents.map((c) => ({ ...c }))
      : COMPONENT_PRESETS[0]!.components.map((c) => ({ ...c }))
  );
  const [appliedTarget, setAppliedTarget] = useState<string | null>(null);

  useEffect(() => {
    if (initialComponents && initialComponents.length > 0) {
      setItems(initialComponents.map((c) => ({ ...c })));
    }
  }, [courseCode, initialComponents]);

  const calc = calculateComponentScores(items);

  const applyPreset = (presetId: string) => {
    const preset = COMPONENT_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    const next = preset.components.map((c, idx) => ({
      ...c,
      score: idx < items.length - 1 ? items[idx]?.score : undefined,
    }));
    setItems(next);
    onSaveComponents(courseCode, next);
  };

  const updateScore = (idx: number, raw: string) => {
    const next = items.map((it, i) => {
      if (i !== idx) return it;
      if (raw === '') return { ...it, score: undefined };
      const num = Math.max(0, Math.min(10, Number(raw)));
      return { ...it, score: Number.isFinite(num) ? num : undefined };
    });
    setItems(next);
    onSaveComponents(courseCode, next);
  };

  // Non-final components (all except last row) are editable inline so the final exam threshold updates live
  const editableComponents = items.length >= 2 ? items.slice(0, -1) : items;
  const finalExamComp = items.length >= 2 ? items[items.length - 1] : null;
  const targetBands = calc.targets.filter((t) =>
    ['A', 'B+', 'B', 'C+', 'C', 'D'].includes(t.letter)
  );

  return (
    <motion.div
      initial={reduced ? false : { opacity: 0, height: 0, y: -6 }}
      animate={{ opacity: 1, height: 'auto', y: 0 }}
      exit={reduced ? { opacity: 0 } : { opacity: 0, height: 0, y: -4 }}
      transition={reduced ? { duration: 0 } : { duration: 0.24, ease: EASE_OUT }}
      className="overflow-hidden"
    >
      <div
        className="rounded-[13px] border p-3.5 text-left"
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--accent-border)',
          boxShadow: 'var(--shadow-sm)',
        }}
      >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className="font-mono-num rounded-[6px] px-2 py-0.5 text-[11px] font-bold"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
          >
            {courseCode}
          </span>
          <span className="text-[12.5px] font-semibold text-[var(--text-primary)]">
            Tính nhanh điểm thi cuối kỳ • {courseName}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {COMPONENT_PRESETS.map((p) => {
            const active =
              items.length === p.components.length &&
              items.every((it, idx) => it.weight === p.components[idx]?.weight);
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => applyPreset(p.id)}
                className="font-mono-num rounded-[7px] border px-2 py-0.5 text-[11px] font-semibold transition-colors"
                style={
                  active
                    ? {
                        backgroundColor: 'var(--nav-active-bg)',
                        borderColor: 'var(--nav-active-bg)',
                        color: '#FFFFFF',
                      }
                    : {
                        backgroundColor: 'var(--bg-page)',
                        borderColor: 'var(--hairline)',
                        color: 'var(--text-secondary)',
                      }
                }
              >
                {p.id}
              </button>
            );
          })}

          <button
            type="button"
            onClick={onOpenFullDrawer}
            title="Mở bảng tùy chỉnh trọng số đầy đủ"
            className="inline-flex h-7 items-center gap-1 rounded-[7px] border px-2 text-[11px] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
            style={{ borderColor: 'var(--hairline)' }}
          >
            <SlidersHorizontal className="h-3 w-3" strokeWidth={1.75} />
            Chi tiết
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Thu gọn bàn tính nhanh"
            className="inline-flex h-8 items-center gap-1 rounded-[8px] border px-2.5 text-[12px] font-semibold transition-colors hover:border-[var(--negative)] hover:bg-[var(--negative-soft)] hover:text-[var(--negative)]"
            style={{
              backgroundColor: 'var(--bg-raised)',
              borderColor: 'var(--hairline-strong)',
              color: 'var(--text-primary)',
            }}
          >
            <X className="h-3.5 w-3.5" strokeWidth={2.1} />
            Đóng
          </button>
        </div>
      </div>

      {/* Process Component Inputs + Final Exam Threshold Chips */}
      <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-[auto_1fr] lg:items-center">
        <div className="flex flex-wrap items-center gap-2.5">
          {editableComponents.map((comp, idx) => (
            <label
              key={comp.id}
              className="flex items-center gap-1.5 rounded-[9px] border px-2.5 py-1.5 text-[12px]"
              style={{ backgroundColor: 'var(--bg-page)', borderColor: 'var(--hairline)' }}
            >
              <span className="font-medium text-[var(--text-secondary)]">
                {comp.name} ({comp.weight}%):
              </span>
              <input
                type="number"
                step="0.1"
                min={0}
                max={10}
                placeholder="0–10"
                value={comp.score ?? ''}
                onChange={(e) => updateScore(idx, e.target.value)}
                className="font-mono-num h-7 w-[58px] rounded-[6px] border px-1.5 text-right text-[12.5px] font-bold text-[var(--text-primary)]"
                style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline-strong)' }}
              />
            </label>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[11.5px] font-medium text-[var(--text-muted)]">
            {finalExamComp ? `Thi cuối kỳ (${finalExamComp.weight}%) cần:` : 'Mức cần đạt:'}
          </span>
          {targetBands.map((band) => {
            const isPicked = appliedTarget === band.letter;
            return (
              <button
                key={band.letter}
                type="button"
                disabled={!band.feasible}
                onClick={() => {
                  const targetTotal = Math.max(band.minScore10, Math.round(calc.earnedWeightedScore * 10) / 10);
                  onApplyWhatIf(targetTotal, band.letter);
                  setAppliedTarget(band.letter);
                }}
                title={
                  band.feasible
                    ? `Bấm để nạp mức ${band.letter} (${band.minScore10.toFixed(1)}) vào GPA mô phỏng`
                    : `Không thể đạt ${band.letter} với điểm thành phần hiện tại`
                }
                className="font-mono-num inline-flex h-7.5 items-center gap-1 rounded-[8px] border px-2.5 text-[11.5px] font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-40"
                style={
                  isPicked
                    ? {
                        backgroundColor: 'var(--positive)',
                        borderColor: 'var(--positive)',
                        color: '#FFFFFF',
                      }
                    : {
                        backgroundColor: 'var(--bg-page)',
                        borderColor: 'var(--hairline-strong)',
                        color: 'var(--text-primary)',
                      }
                }
              >
                {isPicked ? <Check className="h-3 w-3" strokeWidth={2.2} /> : null}
                <span className="font-bold text-[var(--accent)]" style={isPicked ? { color: '#FFFFFF' } : undefined}>
                  {band.letter}
                </span>
                <span>
                  {band.feasible
                    ? band.requiredRemainingScore <= 0
                      ? 'Đã đủ'
                      : `≥ ${band.requiredRemainingScore.toFixed(1)}`
                    : 'Quá trần'}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.16, ease: EASE_OUT }}
        className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]"
      >
        <span className="font-mono-num">
          Đã tích lũy: <strong className="text-[var(--text-primary)]">{calc.earnedWeightedScore.toFixed(2)}</strong> / 10.0 • Tối đa khả dĩ:{' '}
          <strong className="text-[var(--text-primary)]">{calc.maxPossibleScore10.toFixed(1)}</strong>
        </span>
        <span>Bấm vào một mức điểm bên trên để áp thẳng vào GPA dự kiến</span>
      </motion.div>
      </div>
    </motion.div>
  );
}
