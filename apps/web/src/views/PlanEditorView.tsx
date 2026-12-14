import { useMemo, useState } from 'react';
import { ArrowLeft, Plus, Save, Search, Trash2 } from 'lucide-react';
import { compareTermRef, type PlanEntry, type TermNumber } from '@ctu-planner/schema';
import { isConditionByName } from '@ctu-planner/regulations';

interface PlanEditorViewProps {
  initialPlan: PlanEntry[];
  onSave: (nextPlan: PlanEntry[]) => Promise<void>;
  onBack: () => void;
}

const YEAR_OPTIONS = [2024, 2025, 2026, 2027, 2028, 2029, 2030, 2031];

export function PlanEditorView({ initialPlan, onSave, onBack }: PlanEditorViewProps) {
  const [draft, setDraft] = useState<PlanEntry[]>(() =>
    [...initialPlan].sort((a, b) => compareTermRef(a, b) || a.courseCode.localeCompare(b.courseCode))
  );
  const [query, setQuery] = useState('');
  const [saving, setSaving] = useState(false);

  // Add new course form state
  const [newCode, setNewCode] = useState('');
  const [newName, setNewName] = useState('');
  const [newCredits, setNewCredits] = useState(3);
  const [newYear, setNewYear] = useState(2026);
  const [newTerm, setNewTerm] = useState<TermNumber>(2);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return draft
      .map((entry, index) => ({ entry, index }))
      .filter(
        ({ entry }) =>
          !q ||
          entry.courseCode.toLowerCase().includes(q) ||
          entry.courseName.toLowerCase().includes(q)
      );
  }, [draft, query]);

  const updateRow = (index: number, patch: Partial<PlanEntry>) => {
    setDraft((prev) => prev.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  };

  const removeRow = (index: number) => {
    setDraft((prev) => prev.filter((_, i) => i !== index));
  };

  const addCourse = (e: React.FormEvent) => {
    e.preventDefault();
    const code = newCode.trim().toUpperCase();
    const name = newName.trim();
    if (!code || !name) return;
    setDraft((prev) => [
      {
        courseCode: code,
        courseName: name,
        credits: Math.max(0, Math.min(20, newCredits)),
        academicYear: newYear,
        term: newTerm,
        isCondition: isConditionByName(name),
      },
      ...prev,
    ]);
    setNewCode('');
    setNewName('');
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const sorted = [...draft].sort(
        (a, b) => compareTermRef(a, b) || a.courseCode.localeCompare(b.courseCode)
      );
      await onSave(sorted);
      onBack();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border px-3 text-[13px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline-strong)' }}
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
            Quay lại lộ trình
          </button>
          <div>
            <h2 className="text-[18px] font-medium text-[var(--text-primary)]">
              Điều chỉnh kế hoạch học tập
            </h2>
            <p className="text-[13px] text-[var(--text-secondary)]">
              Chọn lại năm học và học kỳ cho từng học phần, hoặc thêm/bớt môn theo kế hoạch cá nhân
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className="inline-flex h-9 items-center gap-1.5 rounded-[8px] px-4 text-[13px] font-medium disabled:opacity-60"
          style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
        >
          <Save className="h-4 w-4" strokeWidth={1.5} />
          {saving ? 'Đang lưu' : 'Lưu kế hoạch'}
        </button>
      </div>

      {/* Quick add course bar */}
      <form
        onSubmit={addCourse}
        className="grid grid-cols-1 gap-2.5 rounded-[12px] border p-4 sm:grid-cols-[110px_1fr_72px_130px_100px_auto]"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline)' }}
      >
        <input
          type="text"
          required
          placeholder="Mã HP"
          aria-label="Mã học phần mới"
          value={newCode}
          onChange={(e) => setNewCode(e.target.value)}
          className="font-mono-num h-9 rounded-[8px] border px-2.5 text-[13px]"
          style={{ backgroundColor: 'var(--bg-page)', borderColor: 'var(--hairline-strong)' }}
        />
        <input
          type="text"
          required
          placeholder="Tên học phần mới"
          aria-label="Tên học phần mới"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          className="h-9 rounded-[8px] border px-2.5 text-[13px]"
          style={{ backgroundColor: 'var(--bg-page)', borderColor: 'var(--hairline-strong)' }}
        />
        <input
          type="number"
          min={0}
          max={15}
          aria-label="Số tín chỉ"
          value={newCredits}
          onChange={(e) => setNewCredits(Number(e.target.value) || 0)}
          className="font-mono-num h-9 rounded-[8px] border px-2 text-right text-[13px]"
          style={{ backgroundColor: 'var(--bg-page)', borderColor: 'var(--hairline-strong)' }}
        />
        <select
          aria-label="Năm học mới"
          value={newYear}
          onChange={(e) => setNewYear(Number(e.target.value))}
          className="font-mono-num h-9 rounded-[8px] border px-2 text-[13px]"
          style={{ backgroundColor: 'var(--bg-page)', borderColor: 'var(--hairline-strong)' }}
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
          className="h-9 rounded-[8px] border px-2 text-[13px]"
          style={{ backgroundColor: 'var(--bg-page)', borderColor: 'var(--hairline-strong)' }}
        >
          <option value={1}>Học kỳ 1</option>
          <option value={2}>Học kỳ 2</option>
          <option value={3}>Học kỳ 3</option>
        </select>
        <button
          type="submit"
          className="inline-flex h-9 items-center justify-center gap-1.5 rounded-[8px] border px-3 text-[13px] font-medium"
          style={{ borderColor: 'var(--hairline-strong)', backgroundColor: 'var(--bg-raised)' }}
        >
          <Plus className="h-4 w-4" strokeWidth={1.5} />
          Thêm
        </button>
      </form>

      {/* Search & editable table */}
      <section
        className="overflow-hidden rounded-[12px] border"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline)' }}
      >
        <div
          className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3"
          style={{ borderColor: 'var(--hairline)', backgroundColor: 'var(--bg-page)' }}
        >
          <div className="relative w-full max-w-[320px]">
            <Search
              className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-[var(--text-muted)]"
              strokeWidth={1.5}
            />
            <input
              type="text"
              placeholder="Tìm mã hoặc tên học phần"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="h-9 w-full rounded-[8px] border pl-8 pr-3 text-[13px]"
              style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline-strong)' }}
            />
          </div>
          <span className="font-mono-num text-[12px] text-[var(--text-muted)]">
            {filtered.length} / {draft.length} học phần
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-[13px]">
            <thead>
              <tr
                className="border-b text-[12px] text-[var(--text-muted)]"
                style={{ borderColor: 'var(--hairline)' }}
              >
                <th className="w-[110px] px-4 py-2 text-left font-normal">Mã HP</th>
                <th className="px-3 py-2 text-left font-normal">Tên học phần</th>
                <th className="w-[70px] px-3 py-2 text-right font-normal">TC</th>
                <th className="w-[150px] px-3 py-2 text-left font-normal">Năm học</th>
                <th className="w-[130px] px-3 py-2 text-left font-normal">Học kỳ</th>
                <th className="w-[48px] px-3 py-2 text-right font-normal" />
              </tr>
            </thead>
            <tbody>
              {filtered.map(({ entry, index }) => (
                <tr
                  key={`${entry.courseCode}-${index}`}
                  className="border-b last:border-b-0 hover:bg-[var(--bg-raised)]"
                  style={{ borderColor: 'var(--hairline)' }}
                >
                  <td className="font-mono-num px-4 py-2 font-medium text-[var(--text-primary)]">
                    {entry.courseCode}
                  </td>
                  <td className="px-3 py-2 text-[var(--text-primary)]">{entry.courseName}</td>
                  <td className="font-mono-num px-3 py-2 text-right text-[var(--text-secondary)]">
                    {entry.credits}
                  </td>
                  <td className="px-3 py-2">
                    <select
                      aria-label={`Năm học cho ${entry.courseCode}`}
                      value={entry.academicYear}
                      onChange={(e) => updateRow(index, { academicYear: Number(e.target.value) })}
                      className="font-mono-num h-8 w-full rounded-[6px] border px-2 text-[12px]"
                      style={{ backgroundColor: 'var(--bg-page)', borderColor: 'var(--hairline-strong)' }}
                    >
                      {YEAR_OPTIONS.map((y) => (
                        <option key={y} value={y}>
                          {y}–{y + 1}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-3 py-2">
                    <select
                      aria-label={`Học kỳ cho ${entry.courseCode}`}
                      value={entry.term}
                      onChange={(e) => updateRow(index, { term: Number(e.target.value) as TermNumber })}
                      className="h-8 w-full rounded-[6px] border px-2 text-[12px]"
                      style={{ backgroundColor: 'var(--bg-page)', borderColor: 'var(--hairline-strong)' }}
                    >
                      <option value={1}>Học kỳ 1</option>
                      <option value={2}>Học kỳ 2</option>
                      <option value={3}>Học kỳ 3</option>
                    </select>
                  </td>
                  <td className="px-3 py-2 text-right">
                    <button
                      type="button"
                      onClick={() => removeRow(index)}
                      aria-label={`Xóa ${entry.courseCode}`}
                      className="rounded-[6px] p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-page)] hover:text-[var(--negative)]"
                    >
                      <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
