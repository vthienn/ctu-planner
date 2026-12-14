import { useEffect, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import {
  COMPONENT_PRESETS,
  calculateComponentScores,
  type ScoreComponent,
} from '@ctu-planner/domain';
import { EstimateBadge } from './StateBlocks';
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

  useEffect(() => {
    if (!courseCode) return;
    if (initialComponents && initialComponents.length > 0) {
      setItems(initialComponents);
    } else {
      setItems(COMPONENT_PRESETS[0]!.components.map((c) => ({ ...c })));
    }
  }, [courseCode, initialComponents]);

  const calc = calculateComponentScores(items);

  const updateItem = (idx: number, patch: Partial<ScoreComponent>) => {
    if (!courseCode) return;
    const next = items.map((it, i) => (i === idx ? { ...it, ...patch } : it));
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
    <AnimatedDrawer open={Boolean(courseCode)} onClose={onClose} ariaLabel="Tính điểm thành phần" maxWidth={460}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="font-mono-num text-[12px] text-[var(--text-muted)]">{courseCode}</span>
            <h2 className="text-[18px] font-medium text-[var(--text-primary)]">{courseName}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng ngăn điểm thành phần"
            className="rounded-[8px] p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-raised)]"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {COMPONENT_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => applyPreset(p.id)}
              className="rounded-[6px] border px-2.5 py-1 text-[12px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              style={{ borderColor: 'var(--hairline-strong)', backgroundColor: 'var(--bg-page)' }}
            >
              {p.id}
            </button>
          ))}
        </div>

        <div className="mt-5 space-y-2.5">
          {items.map((item, idx) => (
            <div
              key={item.id}
              className="grid grid-cols-[1fr_76px_76px_32px] items-center gap-2"
            >
              <input
                type="text"
                aria-label="Tên thành phần"
                value={item.name}
                onChange={(e) => updateItem(idx, { name: e.target.value })}
                className="h-9 rounded-[8px] border px-2.5 text-[13px]"
                style={{ backgroundColor: 'var(--bg-page)', borderColor: 'var(--hairline-strong)' }}
              />
              <div className="relative">
                <input
                  type="number"
                  min={0}
                  max={100}
                  aria-label="Trọng số phần trăm"
                  value={item.weight}
                  onChange={(e) => updateItem(idx, { weight: Number(e.target.value) || 0 })}
                  className="font-mono-num h-9 w-full rounded-[8px] border px-2 pr-5 text-right text-[13px]"
                  style={{ backgroundColor: 'var(--bg-page)', borderColor: 'var(--hairline-strong)' }}
                />
                <span className="pointer-events-none absolute right-2 top-2 text-[12px] text-[var(--text-muted)]">%</span>
              </div>
              <input
                type="number"
                step="0.1"
                min={0}
                max={10}
                placeholder="Trống"
                aria-label="Điểm hệ 10"
                value={item.score ?? ''}
                onChange={(e) =>
                  updateItem(idx, {
                    score: e.target.value === '' ? undefined : Number(e.target.value),
                  })
                }
                className="font-mono-num h-9 w-full rounded-[8px] border px-2 text-right text-[13px]"
                style={{ backgroundColor: 'var(--bg-page)', borderColor: 'var(--hairline-strong)' }}
              />
              <button
                type="button"
                onClick={() => removeRow(idx)}
                aria-label="Xóa thành phần"
                className="flex h-9 w-8 items-center justify-center rounded-[8px] text-[var(--text-muted)] hover:bg-[var(--bg-raised)]"
              >
                <Trash2 className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </div>
          ))}

          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              onClick={addRow}
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--accent)]"
            >
              <Plus className="h-4 w-4" strokeWidth={1.5} />
              Thêm thành phần
            </button>
            <span
              className="font-mono-num text-[12px]"
              style={{ color: calc.validWeights ? 'var(--positive)' : 'var(--negative)' }}
            >
              Tổng trọng số: {calc.totalWeight}%
            </span>
          </div>
        </div>

        <div
          className="mt-6 rounded-[12px] border p-4"
          style={{ backgroundColor: 'var(--bg-page)', borderColor: 'var(--hairline)' }}
        >
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-medium text-[var(--text-primary)]">
              Điểm cần đạt cho phần còn lại ({calc.remainingWeight}%)
            </span>
            <EstimateBadge />
          </div>
          <p className="mt-1 text-[12px] text-[var(--text-secondary)]">
            Điểm đã tích lũy: <span className="font-mono-num">{calc.earnedWeightedScore.toFixed(2)}</span> · Tối đa khả dĩ:{' '}
            <span className="font-mono-num">{calc.maxPossibleScore10.toFixed(1)}</span>
          </p>

          <table className="mt-3 w-full text-[13px]">
            <thead>
              <tr className="border-b text-[var(--text-muted)]" style={{ borderColor: 'var(--hairline)' }}>
                <th className="py-1.5 text-left font-normal">Mục tiêu</th>
                <th className="py-1.5 text-right font-normal">Tổng ≥</th>
                <th className="py-1.5 text-right font-normal">Cần đạt</th>
              </tr>
            </thead>
            <tbody>
              {calc.targets.map((t) => (
                <tr key={t.letter} className="border-b" style={{ borderColor: 'var(--hairline)' }}>
                  <td className="font-mono-num py-1.5 font-medium">{t.letter}</td>
                  <td className="font-mono-num py-1.5 text-right text-[var(--text-secondary)]">
                    {t.minScore10.toFixed(1)}
                  </td>
                  <td className="font-mono-num py-1.5 text-right">
                    {t.feasible ? (
                      <span className="text-[var(--text-primary)]">{t.requiredRemainingScore.toFixed(1)}</span>
                    ) : (
                      <span className="text-[var(--negative)]">Không thể đạt</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {calc.validWeights ? (
            <button
              type="button"
              onClick={() => {
                const scoreToApply =
                  calc.remainingWeight === 0 ? calc.earnedWeightedScore : calc.maxPossibleScore10;
                onApplyToWhatIf(Math.round(scoreToApply * 10) / 10);
                onClose();
              }}
              className="mt-4 h-9 w-full rounded-[8px] text-[13px] font-medium"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
            >
              Đưa điểm ({(calc.remainingWeight === 0 ? calc.earnedWeightedScore : calc.maxPossibleScore10).toFixed(1)}) vào mô phỏng GPA
            </button>
          ) : null}
        </div>
    </AnimatedDrawer>
  );
}
