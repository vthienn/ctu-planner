import { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { toPng } from 'html-to-image';
import { Check, Download, X } from 'lucide-react';
import { hashCourseColor } from '@ctu-planner/ui-tokens';
import type { Section, Weekday } from '@ctu-planner/schema';
import { AnimatedModal, EASE_OUT, MotionHighlightPill, SPRING_GENTLE, SPRING_SNAPPY } from './animate-ui/primitives';
import { emitParticlesAroundElement } from './animate-ui/particles';
import { BorderBeam, useActionFeedback } from './animate-ui/effects';

interface ShareTimetableModalProps {
  open: boolean;
  termLabel: string;
  studentName?: string;
  studentId?: string;
  sections: Section[];
  onClose: () => void;
}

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

interface MergedBlock {
  key: string;
  courseCode: string;
  courseName: string;
  groupCode: string;
  room: string;
  weekday: Weekday;
  startPeriod: number;
  span: number;
  timeRange: string;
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

export function ShareTimetableModal({
  open,
  termLabel,
  studentName,
  studentId,
  sections,
  onClose,
}: ShareTimetableModalProps) {
  const [ratio, setRatio] = useState<'4:5' | '9:16'>('4:5');
  const [darkCard, setDarkCard] = useState(false);
  const [showIdentity, setShowIdentity] = useState(false);
  const [exporting, setExporting] = useState(false);
  const canvasRef = useRef<HTMLDivElement>(null);
  const downloadBtnRef = useRef<HTMLButtonElement>(null);
  const dlFeedback = useActionFeedback();

  const { days, maxPeriod, blocks, totalCredits } = useMemo(() => {
    const hasSunday = sections.some((s) => s.meetings.some((m) => m.weekday === 8));
    const activeDays: Weekday[] = hasSunday ? [2, 3, 4, 5, 6, 7, 8] : [2, 3, 4, 5, 6, 7];
    let highest = 9;
    const merged: MergedBlock[] = [];

    for (const sec of sections) {
      for (const m of sec.meetings) {
        for (const p of m.periods) {
          if (p > highest) highest = p;
        }
        for (const run of splitContiguous(m.periods)) {
          const endP = run.start + run.len - 1;
          const startH = PERIOD_HOURS[run.start]?.start ?? '';
          const endH = PERIOD_HOURS[endP]?.end ?? '';
          merged.push({
            key: `${sec.courseCode}:${sec.groupCode}:${m.weekday}:${run.start}`,
            courseCode: sec.courseCode,
            courseName: sec.courseName,
            groupCode: sec.groupCode,
            room: m.room,
            weekday: m.weekday,
            startPeriod: run.start,
            span: run.len,
            timeRange: startH && endH ? `${startH}–${endH}` : `T${run.start}–${endP}`,
          });
        }
      }
    }

    const credits = sections.reduce((sum, s) => sum + s.credits, 0);
    return { days: activeDays, maxPeriod: Math.min(13, highest), blocks: merged, totalCredits: credits };
  }, [sections]);

  const handleDownload = async () => {
    if (!canvasRef.current) return;
    setExporting(true);
    try {
      const targetWidth = 1080;
      const targetHeight = ratio === '4:5' ? 1350 : 1920;
      const pixelRatio = targetWidth / canvasRef.current.offsetWidth;
      const dataUrl = await toPng(canvasRef.current, {
        pixelRatio,
        cacheBust: true,
        canvasWidth: targetWidth,
        canvasHeight: targetHeight,
      });
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `tkb-ctu-${ratio.replace(':', 'x')}.png`;
      a.click();
      dlFeedback.triggerDone();
      emitParticlesAroundElement(downloadBtnRef.current, 'success');
    } finally {
      setExporting(false);
    }
  };

  // Preview size scales cleanly to 1080x1350 (4:5) or 1080x1920 (9:16)
  const previewW = ratio === '4:5' ? 540 : 405;
  const previewH = ratio === '4:5' ? 675 : 720;
  const rowHeight = Math.floor((previewH - 148) / maxPeriod);

  const bgPage = darkCard ? '#141415' : '#ecece7';
  const bgCard = darkCard ? '#19191b' : '#f5f5f1';
  const bgBlock = darkCard ? '#232325' : '#e6e6e0';
  const hairline = darkCard ? 'rgba(237,237,237,0.08)' : 'rgba(23,23,23,0.08)';
  const hairlineStrong = darkCard ? 'rgba(237,237,237,0.14)' : 'rgba(23,23,23,0.13)';
  const textPrimary = darkCard ? '#ededed' : '#171717';
  const textSecondary = darkCard ? '#a1a1a6' : '#525252';
  const textMuted = darkCard ? '#85858b' : '#737373';

  return (
    <AnimatedModal open={open} onClose={onClose} ariaLabel="Xuất ảnh thời khóa biểu" maxWidth={820}>
        <div className="flex items-center justify-between">
          <h2 className="text-[18px] font-medium text-[var(--text-primary)]">Xuất ảnh thời khóa biểu</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="rounded-[8px] p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-raised)]"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-4 text-[13px]">
          <div
            className="inline-flex rounded-[10px] border p-0.5"
            style={{ backgroundColor: 'var(--bg-page)', borderColor: 'var(--hairline-strong)' }}
          >
            {(['4:5', '9:16'] as const).map((r) => {
              const active = ratio === r;
              return (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRatio(r)}
                  className="relative h-8 rounded-[8px] px-3 font-medium transition-colors"
                  style={{ color: active ? 'var(--accent-ink)' : 'var(--text-secondary)' }}
                >
                  {active ? (
                    <MotionHighlightPill
                      layoutId="share-ratio-pill"
                      className="rounded-[8px]"
                      style={{ backgroundColor: 'var(--accent)' }}
                    />
                  ) : null}
                  <span className="relative z-10">
                    {r === '4:5' ? 'Bài đăng 4:5 (1080×1350)' : 'Story 9:16 (1080×1920)'}
                  </span>
                </button>
              );
            })}
          </div>

          <motion.label
            whileTap={{ scale: 0.97 }}
            className="flex cursor-pointer items-center gap-2 rounded-[8px] border px-2.5 py-1.5 text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
            style={{
              borderColor: darkCard ? 'var(--accent)' : 'var(--hairline-strong)',
              backgroundColor: darkCard ? 'var(--accent-soft)' : 'transparent',
            }}
          >
            <input
              type="checkbox"
              checked={darkCard}
              onChange={(e) => setDarkCard(e.target.checked)}
              className="h-4 w-4 accent-[var(--accent)]"
            />
            <span>Nền tối</span>
          </motion.label>

          <motion.label
            whileTap={{ scale: 0.97 }}
            className="flex cursor-pointer items-center gap-2 rounded-[8px] border px-2.5 py-1.5 text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
            style={{
              borderColor: showIdentity ? 'var(--accent)' : 'var(--hairline-strong)',
              backgroundColor: showIdentity ? 'var(--accent-soft)' : 'transparent',
            }}
          >
            <input
              type="checkbox"
              checked={showIdentity}
              onChange={(e) => setShowIdentity(e.target.checked)}
              className="h-4 w-4 accent-[var(--accent)]"
            />
            <span>Hiện họ tên và MSSV</span>
          </motion.label>
        </div>

        {/* Redesigned merged-block timetable export canvas */}
        <div
          className="mt-4 flex justify-center overflow-auto rounded-[12px] p-4"
          style={{ backgroundColor: 'var(--bg-page)' }}
        >
          <motion.div
            ref={canvasRef}
            animate={{
              width: previewW,
              height: previewH,
              backgroundColor: bgPage,
              color: textPrimary,
              borderColor: hairlineStrong,
            }}
            transition={SPRING_GENTLE}
            style={{
              borderRadius: 16,
              borderWidth: 1,
              borderStyle: 'solid',
              padding: 20,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              fontFamily: 'var(--font-sans)',
            }}
          >
            {/* Card header */}
            <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
              <div>
                <div style={{ fontSize: 11, color: textMuted, marginBottom: 2 }}>Thời khóa biểu</div>
                <div style={{ fontSize: 18, fontWeight: 500, lineHeight: 1.2 }}>{termLabel}</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <AnimatePresence initial={false}>
                  {showIdentity && studentName ? (
                    <motion.div
                      key="student-identity"
                      initial={{ opacity: 0, y: -4, height: 0 }}
                      animate={{ opacity: 1, y: 0, height: 'auto' }}
                      exit={{ opacity: 0, y: -4, height: 0 }}
                      transition={{ duration: 0.18, ease: EASE_OUT }}
                      className="font-mono-num overflow-hidden"
                      style={{ fontSize: 11, color: textSecondary }}
                    >
                      {studentName} · {studentId}
                    </motion.div>
                  ) : null}
                </AnimatePresence>
                <div className="font-mono-num" style={{ fontSize: 11, color: textMuted }}>
                  {sections.filter((s) => s.credits > 0).length} học phần · {totalCredits} TC
                </div>
              </div>
            </div>

            {/* Unified CSS Grid with merged continuous period blocks */}
            <div
              style={{
                flex: 1,
                marginTop: 14,
                marginBottom: 12,
                backgroundColor: bgCard,
                border: `1px solid ${hairlineStrong}`,
                borderRadius: 12,
                overflow: 'hidden',
                display: 'grid',
                gridTemplateColumns: `34px repeat(${days.length}, minmax(0, 1fr))`,
                gridTemplateRows: `28px repeat(${maxPeriod}, ${rowHeight}px)`,
                transition: 'background-color 220ms ease, border-color 220ms ease',
              }}
            >
              {/* Top-left corner */}
              <div
                style={{
                  gridColumn: 1,
                  gridRow: 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 10,
                  color: textMuted,
                  borderBottom: `1px solid ${hairline}`,
                  borderRight: `1px solid ${hairline}`,
                }}
              >
                Tiết
              </div>

              {/* Day column headers */}
              {days.map((d, dIdx) => (
                <div
                  key={`h-${d}`}
                  style={{
                    gridColumn: dIdx + 2,
                    gridRow: 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 11,
                    fontWeight: 500,
                    color: textSecondary,
                    borderBottom: `1px solid ${hairline}`,
                    borderLeft: dIdx > 0 ? `1px solid ${hairline}` : undefined,
                  }}
                >
                  {d === 8 ? 'CN' : `Thứ ${d}`}
                </div>
              ))}

              {/* Period row labels & subtle background gridlines */}
              {Array.from({ length: maxPeriod }, (_, pIdx) => {
                const p = pIdx + 1;
                return (
                  <div key={`row-${p}`} className="contents">
                    <div
                      className="font-mono-num"
                      style={{
                        gridColumn: 1,
                        gridRow: pIdx + 2,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: 10,
                        color: textMuted,
                        borderBottom: p < maxPeriod ? `1px solid ${hairline}` : undefined,
                        borderRight: `1px solid ${hairline}`,
                      }}
                    >
                      <span>{p}</span>
                    </div>
                    {days.map((d, dIdx) => (
                      <div
                        key={`bg-${d}-${p}`}
                        style={{
                          gridColumn: dIdx + 2,
                          gridRow: pIdx + 2,
                          borderBottom: p < maxPeriod ? `1px solid ${hairline}` : undefined,
                          borderLeft: dIdx > 0 ? `1px solid ${hairline}` : undefined,
                        }}
                      />
                    ))}
                  </div>
                );
              })}

              {/* Merged continuous course blocks */}
              {blocks.map((b) => {
                const colIdx = days.indexOf(b.weekday);
                if (colIdx < 0) return null;
                const col = hashCourseColor(b.courseCode);
                const accentBar = darkCard ? col.darkBorder : col.lightBorder;
                return (
                  <div
                    key={b.key}
                    title={`${b.courseCode} (${b.groupCode}) — ${b.courseName} · ${b.room} (${b.timeRange})`}
                    style={{
                      gridColumn: colIdx + 2,
                      gridRow: `${b.startPeriod + 1} / span ${b.span}`,
                      margin: 3,
                      padding: '5px 6px',
                      borderRadius: 6,
                      backgroundColor: bgBlock,
                      border: `1px solid ${hairlineStrong}`,
                      borderLeft: `3px solid ${accentBar}`,
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      overflow: 'hidden',
                      zIndex: 2,
                    }}
                  >
                    <div>
                      <div
                        className="font-mono-num"
                        style={{
                          fontSize: 10,
                          fontWeight: 600,
                          color: textPrimary,
                          lineHeight: 1.2,
                        }}
                      >
                        {b.courseCode}
                      </div>
                      {b.span >= 2 ? (
                        <div
                          style={{
                            fontSize: 9.5,
                            color: textSecondary,
                            lineHeight: 1.25,
                            marginTop: 2,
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
                    <div
                      className="font-mono-num"
                      style={{
                        fontSize: 9,
                        color: textMuted,
                        lineHeight: 1.2,
                        marginTop: 2,
                      }}
                    >
                      <div>{b.room}</div>
                      {b.span >= 2 ? <div>{b.timeRange}</div> : null}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Footer */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontSize: 10,
                color: textMuted,
              }}
            >
              <span>CTU Planner</span>
              <span>Không chính thức</span>
            </div>
          </motion.div>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-[8px] border px-4 text-[13px]"
            style={{ borderColor: 'var(--hairline-strong)' }}
          >
            Đóng
          </button>
          <button
            ref={downloadBtnRef}
            type="button"
            disabled={exporting}
            onClick={handleDownload}
            className="relative inline-flex h-9 items-center gap-1.5 overflow-hidden rounded-[8px] px-4 text-[13px] font-medium"
            style={{
              backgroundColor: dlFeedback.done ? 'var(--positive)' : 'var(--accent)',
              color: 'var(--accent-ink)',
            }}
          >
            <BorderBeam triggerKey={dlFeedback.doneKey} color="#ffffff" radius={8} />
            <AnimatePresence mode="wait" initial={false}>
              {dlFeedback.done ? (
                <motion.span
                  key="dl-check"
                  initial={{ scale: 0.5, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.6, opacity: 0 }}
                  transition={SPRING_SNAPPY}
                  className="inline-flex"
                >
                  <Check className="h-4 w-4" strokeWidth={2} />
                </motion.span>
              ) : (
                <motion.span
                  key="dl-icon"
                  initial={{ scale: 0.6, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.6, opacity: 0 }}
                  transition={SPRING_SNAPPY}
                  className="inline-flex"
                >
                  <Download className="h-4 w-4" strokeWidth={1.5} />
                </motion.span>
              )}
            </AnimatePresence>
            {exporting ? 'Đang tạo ảnh' : dlFeedback.done ? 'Đã tải ảnh' : 'Tải ảnh PNG'}
          </button>
        </div>
    </AnimatedModal>
  );
}
