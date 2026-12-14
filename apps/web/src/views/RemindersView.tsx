import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CalendarPlus, Trash2 } from 'lucide-react';
import { usePlannerStore } from '../store';
import type { ReminderItem } from '../db';
import { EASE_OUT } from '../components/animate-ui/primitives';

const KIND_LABELS: Record<ReminderItem['kind'], string> = {
  exam: 'Lịch thi',
  registration: 'Đăng ký học phần',
  tuition: 'Học phí',
  other: 'Mốc khác',
};

export function RemindersView() {
  const { reminders, addReminder, deleteReminder } = usePlannerStore();

  const [title, setTitle] = useState('');
  const [date, setDate] = useState('2027-01-15');
  const [kind, setKind] = useState<ReminderItem['kind']>('registration');
  const [note, setNote] = useState('');

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !date) return;
    await addReminder({
      id: `rem-${Date.now()}`,
      title: title.trim(),
      date,
      kind,
      note: note.trim() || undefined,
    });
    setTitle('');
    setNote('');
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_340px]">
      <section
        className="rounded-[12px] border p-5"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline)' }}
      >
        <div>
          <h2 className="text-[16px] font-medium text-[var(--text-primary)]">Mốc thời gian & nhắc lịch</h2>
          <p className="text-[13px] text-[var(--text-secondary)]">
            Theo dõi hạn đăng ký học phần, hạn nộp học phí và lịch thi trong học kỳ
          </p>
        </div>

        <ul className="mt-5 divide-y" style={{ borderColor: 'var(--hairline)' }}>
          <AnimatePresence initial={false}>
            {reminders.length === 0 ? (
              <motion.li
                key="empty-reminders"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18, ease: EASE_OUT }}
                className="py-6 text-[13px] text-[var(--text-muted)]"
              >
                Chưa có mốc nhắc lịch nào. Thêm hạn đăng ký, học phí hoặc lịch thi ở khung bên cạnh.
              </motion.li>
            ) : (
              reminders.map((r) => (
                <motion.li
                  key={r.id}
                  layout
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, height: 0, paddingTop: 0, paddingBottom: 0, overflow: 'hidden' }}
                  transition={{ duration: 0.2, ease: EASE_OUT }}
                  className="flex items-start justify-between gap-3 py-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono-num text-[13px] font-medium text-[var(--text-primary)]">
                        {r.date}
                      </span>
                      <span
                        className="rounded-[6px] px-2 py-0.5 text-[11px] text-[var(--text-secondary)]"
                        style={{ backgroundColor: 'var(--bg-raised)' }}
                      >
                        {KIND_LABELS[r.kind]}
                      </span>
                    </div>
                    <div className="mt-1 text-[14px] text-[var(--text-primary)]">{r.title}</div>
                    {r.note ? <div className="text-[12px] text-[var(--text-muted)]">{r.note}</div> : null}
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteReminder(r.id)}
                    aria-label="Xóa mốc nhắc lịch"
                    className="rounded-[8px] p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-raised)] hover:text-[var(--negative)]"
                  >
                    <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                  </button>
                </motion.li>
              ))
            )}
          </AnimatePresence>
        </ul>
      </section>

      <aside>
        <form
          onSubmit={handleAdd}
          className="rounded-[12px] border p-5 space-y-3.5"
          style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline)' }}
        >
          <h3 className="text-[15px] font-medium text-[var(--text-primary)]">Thêm mốc thủ công</h3>
          <label className="block space-y-1 text-[13px]">
            <span className="text-[var(--text-secondary)]">Tiêu đề</span>
            <input
              type="text"
              required
              placeholder="Ví dụ: Hạn nộp học phí HK2"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="h-9 w-full rounded-[8px] border px-3 text-[var(--text-primary)]"
              style={{ backgroundColor: 'var(--bg-page)', borderColor: 'var(--hairline-strong)' }}
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1 text-[13px]">
              <span className="text-[var(--text-secondary)]">Ngày</span>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="font-mono-num h-9 w-full rounded-[8px] border px-2.5 text-[var(--text-primary)]"
                style={{ backgroundColor: 'var(--bg-page)', borderColor: 'var(--hairline-strong)' }}
              />
            </label>
            <label className="block space-y-1 text-[13px]">
              <span className="text-[var(--text-secondary)]">Loại</span>
              <select
                value={kind}
                onChange={(e) => setKind(e.target.value as ReminderItem['kind'])}
                className="h-9 w-full rounded-[8px] border px-2 text-[var(--text-primary)]"
                style={{ backgroundColor: 'var(--bg-page)', borderColor: 'var(--hairline-strong)' }}
              >
                <option value="registration">Đăng ký học phần</option>
                <option value="exam">Lịch thi</option>
                <option value="tuition">Học phí</option>
                <option value="other">Mốc khác</option>
              </select>
            </label>
          </div>
          <label className="block space-y-1 text-[13px]">
            <span className="text-[var(--text-secondary)]">Ghi chú</span>
            <input
              type="text"
              placeholder="Tùy chọn"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="h-9 w-full rounded-[8px] border px-3 text-[var(--text-primary)]"
              style={{ backgroundColor: 'var(--bg-page)', borderColor: 'var(--hairline-strong)' }}
            />
          </label>
          <button
            type="submit"
            className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-[8px] font-medium text-[13px]"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
          >
            <CalendarPlus className="h-4 w-4" strokeWidth={1.5} />
            Thêm mốc nhắc lịch
          </button>
        </form>
      </aside>
    </div>
  );
}
