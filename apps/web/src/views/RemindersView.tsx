import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'motion/react';
import {
  Calendar,
  CalendarCheck,
  CalendarPlus,
  Check,
  Clock,
  CreditCard,
  Download,
  FileText,
  Trash2,
} from 'lucide-react';
import { usePlannerStore } from '../store';
import type { ReminderItem } from '../db';
import { EASE_OUT, useActionFeedback } from '../components/animate-ui/primitives';

function computeDaysDiff(isoDate: string): number {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3) return 0;
  const target = new Date(parts[0]!, parts[1]! - 1, parts[2]!).getTime();
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return Math.round((target - today) / 86_400_000);
}

function formatDateDisplay(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function RemindersView() {
  const { i18n } = useTranslation();
  const isEn = i18n.language === 'en';
  const { bundle, reminders, addReminder, deleteReminder } = usePlannerStore();

  const [filter, setFilter] = useState<'all' | ReminderItem['kind']>('all');
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('2027-01-15');
  const [kind, setKind] = useState<ReminderItem['kind']>('exam');
  const [note, setNote] = useState('');
  const addFeedback = useActionFeedback();

  const kindMeta = useMemo(
    () => ({
      exam: {
        label: isEn ? 'Exam' : 'Lịch thi',
        icon: FileText,
        bg: 'var(--negative-soft)',
        fg: 'var(--negative)',
      },
      registration: {
        label: isEn ? 'Registration' : 'Đăng ký học phần',
        icon: CalendarCheck,
        bg: 'var(--teal-soft)',
        fg: 'var(--teal)',
      },
      tuition: {
        label: isEn ? 'Tuition' : 'Học phí',
        icon: CreditCard,
        bg: 'var(--warning-soft)',
        fg: 'var(--warning)',
      },
      other: {
        label: isEn ? 'Other' : 'Mốc khác',
        icon: Calendar,
        bg: 'var(--accent-soft)',
        fg: 'var(--accent)',
      },
    }),
    [isEn]
  );

  const visibleReminders = useMemo(
    () => (filter === 'all' ? reminders : reminders.filter((r) => r.kind === filter)),
    [reminders, filter]
  );

  const syncedExamsAvailable = (bundle?.exams ?? []).length > 0;

  const handleImportSyncedExams = async () => {
    const existingTitles = new Set(reminders.map((r) => `${r.date}:${r.title}`));
    for (const ex of bundle?.exams ?? []) {
      const t = `${isEn ? 'Exam' : 'Thi'} ${ex.courseCode}${ex.courseName ? ` — ${ex.courseName}` : ''}`;
      const key = `${ex.date}:${t}`;
      if (existingTitles.has(key)) continue;
      const details = [
        ex.time ? `${isEn ? 'Time' : 'Giờ'}: ${ex.time}` : '',
        ex.room ? `${isEn ? 'Room' : 'Phòng'}: ${ex.room}` : '',
        ex.durationMinutes ? `${ex.durationMinutes}p` : '',
      ]
        .filter(Boolean)
        .join(' • ');
      await addReminder({
        id: `exam-manual-${ex.courseCode}-${ex.date}`,
        title: t,
        date: ex.date,
        kind: 'exam',
        note: details || undefined,
      });
    }
  };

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
    addFeedback.triggerDone();
    setTitle('');
    setNote('');
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Left 8 cols: Academic Milestone Timeline */}
      <section
        className="rounded-[18px] border p-5 lg:col-span-8"
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--hairline)',
          boxShadow: 'var(--shadow-sm)',
        }}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-[17px] font-bold tracking-[-0.015em] text-[var(--text-primary)]">
              {isEn ? 'Academic Milestones & Exam Schedule' : 'Mốc thời gian & nhắc lịch học vụ'}
            </h2>
            <p className="mt-0.5 text-[13px] text-[var(--text-secondary)]">
              {isEn
                ? 'Track final exams, tuition deadlines, and course registration windows locally.'
                : 'Theo dõi lịch thi cuối kỳ, hạn nộp học phí và đợt đăng ký học phần lưu riêng trên máy.'}
            </p>
          </div>

          {syncedExamsAvailable ? (
            <button
              type="button"
              onClick={handleImportSyncedExams}
              className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border px-3 text-[12.5px] font-semibold transition-colors hover:bg-[var(--bg-raised)]"
              style={{
                backgroundColor: 'var(--accent-subtle)',
                borderColor: 'var(--accent-border)',
                color: 'var(--accent)',
              }}
            >
              <Download className="h-3.5 w-3.5" strokeWidth={1.8} />
              {isEn
                ? `Import ${bundle?.exams?.length} synced exams`
                : `Nạp ${bundle?.exams?.length} lịch thi đã đồng bộ`}
            </button>
          ) : null}
        </div>

        {/* Category Filter Pills */}
        <div className="mt-4 flex flex-wrap gap-1.5">
          {(
            [
              { id: 'all', label: isEn ? 'All' : 'Tất cả' },
              { id: 'exam', label: kindMeta.exam.label },
              { id: 'registration', label: kindMeta.registration.label },
              { id: 'tuition', label: kindMeta.tuition.label },
              { id: 'other', label: kindMeta.other.label },
            ] as const
          ).map((f) => {
            const active = filter === f.id;
            const count = f.id === 'all' ? reminders.length : reminders.filter((r) => r.kind === f.id).length;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className="inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[12px] font-semibold transition-colors"
                style={
                  active
                    ? {
                        backgroundColor: 'var(--accent-soft)',
                        borderColor: 'var(--accent-border)',
                        color: 'var(--accent)',
                      }
                    : {
                        backgroundColor: 'var(--bg-card-subtle)',
                        borderColor: 'var(--hairline)',
                        color: 'var(--text-secondary)',
                      }
                }
              >
                <span>{f.label}</span>
                <span className="font-mono-num opacity-75">({count})</span>
              </button>
            );
          })}
        </div>

        {/* Timeline List */}
        <div className="mt-5">
          <AnimatePresence initial={false} mode="popLayout">
            {visibleReminders.length === 0 ? (
              <motion.div
                key="empty-reminders"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16, ease: EASE_OUT }}
                className="flex flex-col items-center justify-center rounded-[14px] border border-dashed px-6 py-11 text-center"
                style={{ borderColor: 'var(--hairline-strong)', backgroundColor: 'var(--bg-card-subtle)' }}
              >
                <Clock className="h-8 w-8 text-[var(--text-muted)]" strokeWidth={1.5} />
                <div className="mt-2.5 text-[14px] font-semibold text-[var(--text-primary)]">
                  {isEn ? 'No milestones scheduled' : 'Chưa có mốc nhắc lịch nào'}
                </div>
                <p className="mt-1 max-w-[44ch] text-[12.5px] text-[var(--text-muted)]">
                  {isEn
                    ? 'Add your exam dates, tuition fee deadlines, or registration slots using the form on the right.'
                    : 'Danh sách được giữ trống mặc định để tránh dữ liệu thừa. Hãy thêm ngày thi hoặc hạn học phí ở khung bên phải.'}
                </p>
              </motion.div>
            ) : (
              <ul className="space-y-2.5">
                {visibleReminders.map((r) => {
                  const meta = kindMeta[r.kind];
                  const Icon = meta.icon;
                  const diff = computeDaysDiff(r.date);
                  const countdownLabel =
                    diff === 0
                      ? isEn
                        ? 'Today'
                        : 'Hôm nay'
                      : diff > 0
                      ? isEn
                        ? `In ${diff}d`
                        : `Còn ${diff} ngày`
                      : isEn
                      ? `${Math.abs(diff)}d ago`
                      : `Đã qua ${Math.abs(diff)} ngày`;

                  return (
                    <motion.li
                      key={r.id}
                      layout
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.98 }}
                      transition={{ duration: 0.18, ease: EASE_OUT }}
                      className="flex items-start justify-between gap-3 rounded-[14px] border p-4 transition-colors hover:border-[var(--hairline-strong)]"
                      style={{
                        backgroundColor: 'var(--bg-card-subtle)',
                        borderColor: 'var(--hairline)',
                        opacity: diff < 0 ? 0.68 : 1,
                      }}
                    >
                      <div className="flex min-w-0 items-start gap-3.5">
                        <span
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[11px]"
                          style={{ backgroundColor: meta.bg, color: meta.fg }}
                        >
                          <Icon className="h-4.5 w-4.5" strokeWidth={1.75} />
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono-num text-[12.5px] font-bold text-[var(--text-primary)]">
                              {formatDateDisplay(r.date)}
                            </span>
                            <span
                              className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                              style={{ backgroundColor: meta.bg, color: meta.fg }}
                            >
                              {meta.label}
                            </span>
                            <span
                              className="font-mono-num rounded-full px-2 py-0.5 text-[11px] font-semibold"
                              style={
                                diff >= 0 && diff <= 5
                                  ? { backgroundColor: 'var(--warning-soft)', color: 'var(--warning)' }
                                  : { backgroundColor: 'var(--bg-raised)', color: 'var(--text-secondary)' }
                              }
                            >
                              {countdownLabel}
                            </span>
                          </div>
                          <div className="mt-1 text-[14px] font-semibold text-[var(--text-primary)]">
                            {r.title}
                          </div>
                          {r.note ? (
                            <div className="mt-0.5 text-[12.5px] text-[var(--text-secondary)]">{r.note}</div>
                          ) : null}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteReminder(r.id)}
                        aria-label={isEn ? 'Delete milestone' : 'Xóa mốc nhắc lịch'}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] text-[var(--text-muted)] hover:bg-[var(--negative-soft)] hover:text-[var(--negative)]"
                      >
                        <Trash2 className="h-4 w-4" strokeWidth={1.7} />
                      </button>
                    </motion.li>
                  );
                })}
              </ul>
            )}
          </AnimatePresence>
        </div>
      </section>

      {/* Right 4 cols: Clean Add Milestone Card */}
      <aside className="lg:col-span-4">
        <div
          className="rounded-[18px] border p-5"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--hairline)',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <form onSubmit={handleAdd} className="space-y-4">
            <div>
              <h3 className="text-[16px] font-bold tracking-[-0.015em] text-[var(--text-primary)]">
                {isEn ? 'Add Milestone' : 'Thêm mốc thủ công'}
              </h3>
              <p className="mt-0.5 text-[12.5px] text-[var(--text-muted)]">
                {isEn ? 'Saved in IndexedDB on this browser.' : 'Lưu trực tiếp trên trình duyệt của bạn.'}
              </p>
            </div>

            <label className="block space-y-1.5 text-[13px]">
              <span className="font-medium text-[var(--text-secondary)]">
                {isEn ? 'Title' : 'Tiêu đề mốc lịch'}
              </span>
              <input
                type="text"
                required
                placeholder={isEn ? 'e.g. Final Exam CT177H / Tuition HK2' : 'Ví dụ: Thi cuối kỳ CT177H / Học phí HK2'}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="h-10 w-full rounded-[10px] border px-3 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                style={{ backgroundColor: 'var(--bg-card-subtle)', borderColor: 'var(--hairline-strong)' }}
              />
            </label>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              <label className="block space-y-1.5 text-[13px]">
                <span className="font-medium text-[var(--text-secondary)]">{isEn ? 'Date' : 'Ngày'}</span>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="font-mono-num h-10 w-full rounded-[10px] border px-3 text-[13px] text-[var(--text-primary)] focus:outline-none"
                  style={{ backgroundColor: 'var(--bg-card-subtle)', borderColor: 'var(--hairline-strong)' }}
                />
              </label>

              <label className="block space-y-1.5 text-[13px]">
                <span className="font-medium text-[var(--text-secondary)]">{isEn ? 'Category' : 'Phân loại'}</span>
                <select
                  value={kind}
                  onChange={(e) => setKind(e.target.value as ReminderItem['kind'])}
                  className="h-10 w-full rounded-[10px] border px-2.5 text-[13px] text-[var(--text-primary)] focus:outline-none"
                  style={{ backgroundColor: 'var(--bg-card-subtle)', borderColor: 'var(--hairline-strong)' }}
                >
                  <option value="exam">{kindMeta.exam.label}</option>
                  <option value="registration">{kindMeta.registration.label}</option>
                  <option value="tuition">{kindMeta.tuition.label}</option>
                  <option value="other">{kindMeta.other.label}</option>
                </select>
              </label>
            </div>

            <label className="block space-y-1.5 text-[13px]">
              <span className="font-medium text-[var(--text-secondary)]">
                {isEn ? 'Room / Note (optional)' : 'Phòng thi / Ghi chú'}
              </span>
              <input
                type="text"
                placeholder={isEn ? 'e.g. 07:30 • Room 204/DI' : 'Ví dụ: 07:30 • Phòng 204/DI'}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="h-10 w-full rounded-[10px] border px-3 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                style={{ backgroundColor: 'var(--bg-card-subtle)', borderColor: 'var(--hairline-strong)' }}
              />
            </label>

            <button
              type="submit"
              className="inline-flex h-10.5 w-full items-center justify-center gap-2 rounded-[11px] px-4 text-[13.5px] font-semibold text-white transition-opacity hover:opacity-95"
              style={{
                background: addFeedback.done ? 'var(--positive)' : 'var(--btn-primary-bg)',
                boxShadow: addFeedback.done ? 'none' : 'var(--btn-primary-shadow)',
              }}
            >
              {addFeedback.done ? (
                <>
                  <Check className="h-4 w-4" strokeWidth={2.2} />
                  {isEn ? 'Saved Milestone' : 'Đã lưu mốc lịch'}
                </>
              ) : (
                <>
                  <CalendarPlus className="h-4 w-4" strokeWidth={1.8} />
                  {isEn ? 'Add Milestone' : 'Thêm mốc nhắc lịch'}
                </>
              )}
            </button>
          </form>
        </div>
      </aside>
    </div>
  );
}
