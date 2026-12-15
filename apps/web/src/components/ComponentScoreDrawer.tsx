import { useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Plus, Trash2, X } from 'lucide-react';
import {
  COMPONENT_PRESETS,
  calculateComponentScores,
  type ScoreComponent,
} from '@ctu-planner/domain';
import { score10ToBand } from '@ctu-planner/regulations';
import { AnimatedDrawer } from './animate-ui/primitives';

interface ComponentScoreDrawerProps {
  courseCode: string | null;
  courseName: string;
  initialComponents?: ScoreComponent[];
  onSave: (courseCode: string, components: ScoreComponent[]) => void;
  onApplyToWhatIf: (score10: number) => void;
  onClose: () => void;
}

export function ComponentScoreDrawer({
  courseCode,
  courseName,
  initialComponents,
  onSave,
  onApplyToWhatIf,
  onClose,
}: ComponentScoreDrawerProps) {
  const [items, setItems] = useState<ScoreComponent[]>([]);
  const loadedCourseRef = useRef<string | null>(null);

  useEffect(() => {
    if (!courseCode) {
      loadedCourseRef.current = null;
      return;
    }
    if (loadedCourseRef.current === courseCode) return;
    loadedCourseRef.current = courseCode;

    if (initialComponents && initialComponents.length > 0) {
      setItems(initialComponents.map((c) => ({ ...c })));
    } else {
      setItems(COMPONENT_PRESETS[0]!.components.map((c) => ({ ...c })));
    }
  }, [courseCode, initialComponents]);

  const calc = calculateComponentScores(items);
  const finalBand = calc.remainingWeight === 0 && calc.validWeights ? score10ToBand(calc.earnedWeightedScore) : null;

  const updateItem = (idx: number, patch: Partial<ScoreComponent>) => {
    if (!courseCode) return;
    let next: ScoreComponent[];
    if (items.length === 2 && patch.weight !== undefined) {
      const clamped = Math.max(0, Math.min(100, patch.weight));
      const otherIdx = idx === 0 ? 1 : 0;
      next = items.map((it, i) =>
        i === idx
          ? { ...it, ...patch, weight: clamped }
          : i === otherIdx
          ? { ...it, weight: 100 - clamped }
          : it
      );
    } else {
      next = items.map((it, i) => (i === idx ? { ...it, ...patch } : it));
    }
    setItems(next);
    onSave(courseCode, next);
  };

  const applyPreset = (presetId: string) => {
    if (!courseCode) return;
    const preset = COMPONENT_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    const next = preset.components.map((c) => ({ ...c }));
    setItems(next);
    onSave(courseCode, next);
  };

  const addRow = () => {
    if (!courseCode) return;
    const next: ScoreComponent[] = [
      ...items,
      { id: `c-${Date.now()}`, name: 'Thành phần mới', weight: 0 },
    ];
    setItems(next);
    onSave(courseCode, next);
  };

  const removeRow = (idx: number) => {
    if (!courseCode) return;
    const next = items.filter((_, i) => i !== idx);
    setItems(next);
    onSave(courseCode, next);
  };

  return (
    <AnimatedDrawer open={Boolean(courseCode)} onClose={onClose} ariaLabel="Tính điểm thành phần" maxWidth={480}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <span
            className="font-mono-num inline-flex rounded-[6px] px-2 py-0.5 text-[11px] font-semibold"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
          >
            {courseCode}
          </span>
          <h2 className="mt-1.5 text-[17px] font-semibold leading-snug text-[var(--text-primary)]">
            {courseName}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng ngăn điểm thành phần"
          className="rounded-[8px] p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-raised)]"
        >
          <X className="h-4 w-4" strokeWidth={1.6} />
        </button>
      </div>

      {/* Presets */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="text-[12px] text-[var(--text-muted)]">Mẫu nhanh:</span>
        {COMPONENT_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => applyPreset(p.id)}
            className="rounded-[8px] border px-2.5 py-1 text-[12px] font-medium text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
            style={{ borderColor: 'var(--hairline)', backgroundColor: 'var(--bg-page)' }}
          >
            {p.id}
          </button>
        ))}
      </div>

      {/* Component Rows with Clear Headers */}
      <div className="mt-5 space-y-2">
        <div className="grid grid-cols-[1fr_78px_82px_32px] gap-2 px-1 text-[11px] font-semibold text-[var(--text-muted)]">
          <span>Thành phần</span>
          <span className="text-right">Trọng số</span>
          <span className="text-right">Điểm (0–10)</span>
          <span />
        </div>

        {items.map((item, idx) => (
          <div
            key={item.id}
            className="grid grid-cols-[1fr_78px_82px_32px] items-center gap-2"
          >
            <input
              type="text"
              aria-label="Tên thành phần"
              value={item.name}
              onChange={(e) => updateItem(idx, { name: e.target.value })}
              className="h-9 rounded-[8px] border px-2.5 text-[13px] text-[var(--text-primary)]"
              style={{ backgroundColor: 'var(--bg-page)', borderColor: 'var(--hairline-strong)' }}
            />
            <div className="relative">
              <input
                type="number"
                min={0}
                max={100}
                aria-label="Trọng số phần trăm"
                value={item.weight}
                onChange={(e) => {
                  const val = Math.max(0, Math.min(100, Number(e.target.value) || 0));
                  updateItem(idx, { weight: val });
                }}
                className="tabular-nums h-9 w-full rounded-[8px] border px-2 pr-6 text-right text-[13px] text-[var(--text-primary)]"
                style={{ backgroundColor: 'var(--bg-page)', borderColor: 'var(--hairline-strong)' }}
              />
              <span className="pointer-events-none absolute right-2 top-2 text-[12px] text-[var(--text-muted)]">%</span>
            </div>
            <input
              type="number"
              step="0.1"
              min={0}
              max={10}
              placeholder="Chưa có"
              aria-label="Điểm hệ 10"
              value={item.score ?? ''}
              onChange={(e) => {
                const raw = e.target.value;
                if (raw === '') {
                  updateItem(idx, { score: undefined });
                } else {
                  const num = Math.max(0, Math.min(10, Number(raw)));
                  updateItem(idx, { score: Number.isFinite(num) ? num : undefined });
                }
              }}
              className="tabular-nums h-9 w-full rounded-[8px] border px-2 text-right text-[13px] text-[var(--text-primary)]"
              style={{ backgroundColor: 'var(--bg-page)', borderColor: 'var(--hairline-strong)' }}
            />
            <button
              type="button"
              onClick={() => removeRow(idx)}
              aria-label="Xóa thành phần"
              className="flex h-9 w-8 items-center justify-center rounded-[8px] text-[var(--text-muted)] hover:bg-[var(--bg-raised)] hover:text-[var(--negative)]"
            >
              <Trash2 className="h-4 w-4" strokeWidth={1.6} />
            </button>
          </div>
        ))}

        <div className="flex items-center justify-between pt-1.5">
          <button
            type="button"
            onClick={addRow}
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--accent)] hover:underline"
          >
            <Plus className="h-4 w-4" strokeWidth={1.7} />
            Thêm thành phần
          </button>
          <span
            className="tabular-nums text-[12px] font-semibold"
            style={{ color: calc.validWeights ? 'var(--positive)' : 'var(--negative)' }}
          >
            Tổng trọng số: {calc.totalWeight}%
          </span>
        </div>
      </div>

      {/* Results Panel */}
      <div
        className="mt-5 rounded-[14px] border p-4"
        style={{ backgroundColor: 'var(--bg-page)', borderColor: 'var(--hairline)' }}
      >
        {!calc.validWeights ? (
          <div className="flex items-start gap-2.5 text-[13px]" style={{ color: 'var(--negative)' }}>
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.8} />
            <div>
              Tổng trọng số hiện là <strong>{calc.totalWeight}%</strong>. Hãy điều chỉnh sao cho tổng trọng số bằng đúng <strong>100%</strong> để tính điểm chính xác.
            </div>
          </div>
        ) : calc.remainingWeight === 0 && finalBand ? (
          /* All components entered -> clean final score summary (no confusing 0% remaining table) */
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[13px] font-semibold text-[var(--text-primary)]">
                <CheckCircle2 className="h-4 w-4" style={{ color: 'var(--positive)' }} strokeWidth={1.8} />
                Đã nhập đủ 100% thành phần
              </div>
              <span
                className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                style={{ backgroundColor: 'var(--warning-soft)', color: 'var(--warning)' }}
              >
                Ước tính
              </span>
            </div>

            <div
              className="flex items-center justify-between rounded-[10px] border p-3.5"
              style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline)' }}
            >
              <div>
                <div className="text-[12px] text-[var(--text-muted)]">Điểm tổng hợp dự kiến</div>
                <div className="tabular-nums mt-1 text-[28px] font-bold leading-none text-[var(--accent)]">
                  {calc.earnedWeightedScore.toFixed(1)}
                  <span className="ml-1 text-[13px] font-medium text-[var(--text-muted)]">/ 10</span>
                </div>
              </div>
              <div className="text-right">
                <span
                  className="inline-flex items-center rounded-full px-3 py-1 text-[14px] font-bold"
                  style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                >
                  {finalBand.letter} ({finalBand.gpa4.toFixed(1)})
                </span>
              </div>
            </div>

            <p className="text-[12px] text-[var(--text-muted)]">
              Mẹo: Xóa trống ô điểm <strong>Cuối kỳ</strong> nếu bạn muốn biết cần thi tối thiểu bao nhiêu điểm để đạt A, B+ hoặc qua môn.
            </p>

            <button
              type="button"
              onClick={() => {
                onApplyToWhatIf(Math.round(calc.earnedWeightedScore * 10) / 10);
                onClose();
              }}
              className="h-10 w-full rounded-[10px] text-[13px] font-semibold text-white"
              style={{ background: 'linear-gradient(90deg, #1D4ED8, #2563EB)' }}
            >
              Đưa điểm ({calc.earnedWeightedScore.toFixed(1)}) vào mô phỏng GPA
            </button>
          </div>
        ) : (
          /* Partial components entered -> calculate minimum score needed on remaining weight */
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-semibold text-[var(--text-primary)]">
                Điểm cần đạt cho phần còn lại ({calc.remainingWeight}%)
              </span>
              <span
                className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                style={{ backgroundColor: 'var(--warning-soft)', color: 'var(--warning)' }}
              >
                Ước tính
              </span>
            </div>
            <p className="tabular-nums mt-1 text-[12px] text-[var(--text-secondary)]">
              Điểm đã tích lũy: <strong>{calc.earnedWeightedScore.toFixed(2)}</strong> · Tối đa khả dĩ:{' '}
              <strong>{calc.maxPossibleScore10.toFixed(1)}</strong>
            </p>

            <table className="mt-3 w-full text-[13px]">
              <thead>
                <tr className="border-b text-[12px] text-[var(--text-muted)]" style={{ borderColor: 'var(--hairline)' }}>
                  <th className="py-1.5 text-left font-medium">Mục tiêu</th>
                  <th className="py-1.5 text-right font-medium">Tổng ≥</th>
                  <th className="py-1.5 text-right font-medium">Cần thi tối thiểu</th>
                </tr>
              </thead>
              <tbody>
                {calc.targets.map((t) => (
                  <tr key={t.letter} className="border-b last:border-b-0" style={{ borderColor: 'var(--hairline)' }}>
                    <td className="tabular-nums py-2 font-semibold text-[var(--text-primary)]">{t.letter}</td>
                    <td className="tabular-nums py-2 text-right text-[var(--text-secondary)]">
                      {t.minScore10.toFixed(1)}
                    </td>
                    <td className="tabular-nums py-2 text-right font-medium">
                      {t.feasible ? (
                        <span
                          className="rounded-full px-2 py-0.5 text-[12px] font-semibold"
                          style={{ backgroundColor: 'var(--positive-soft)', color: 'var(--positive)' }}
                        >
                          {t.requiredRemainingScore.toFixed(1)}
                        </span>
                      ) : (
                        <span className="text-[12px]" style={{ color: 'var(--negative)' }}>
                          Không thể đạt
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <button
              type="button"
              onClick={() => {
                onApplyToWhatIf(Math.round(calc.maxPossibleScore10 * 10) / 10);
                onClose();
              }}
              className="mt-4 h-10 w-full rounded-[10px] text-[13px] font-semibold text-white"
              style={{ background: 'linear-gradient(90deg, #1D4ED8, #2563EB)' }}
            >
              Đưa mức tối đa ({calc.maxPossibleScore10.toFixed(1)}) vào mô phỏng GPA
            </button>
          </div>
        )}
      </div>
    </AnimatedDrawer>
  );
}
