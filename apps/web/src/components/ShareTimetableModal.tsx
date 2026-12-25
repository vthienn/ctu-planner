import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'motion/react';
import { toPng } from 'html-to-image';
import { Check, Download, X } from 'lucide-react';
import { hashCourseColorIndex } from '@ctu-planner/ui-tokens';
import type { Section, Weekday } from '@ctu-planner/schema';
import {
  AnimatedModal,
  DUR_FAST,
  EASE_OUT,
  MotionHighlightPill,
  useActionFeedback,
  useEffectiveReducedMotion,
} from './animate-ui/primitives';

type ExportThemePreset = 'minimal' | 'carbon' | 'paper';

interface PastelStyle {
  bg: string;
  border: string;
  text: string;
  subText: string;
}

const SHARE_PASTEL: Record<string, { light: PastelStyle; dark: PastelStyle; paper: PastelStyle }> = {
  emerald: {
    light: { bg: '#ECFDF5', border: '#A7F3D0', text: '#065F46', subText: '#047857' },
    dark: { bg: 'rgba(16,185,129,0.18)', border: 'rgba(52,211,153,0.36)', text: '#A7F3D0', subText: '#6EE7B7' },
    paper: { bg: '#E6F4EC', border: '#95CBB0', text: '#0D4A33', subText: '#145D41' },
  },
  teal: {
    light: { bg: '#F0FDFA', border: '#99F6E4', text: '#115E59', subText: '#0F766E' },
    dark: { bg: 'rgba(20,184,166,0.18)', border: 'rgba(45,212,191,0.36)', text: '#99F6E4', subText: '#5EEAD4' },
    paper: { bg: '#E4F3F0', border: '#97CCC2', text: '#104E49', subText: '#135E58' },
  },
  amber: {
    light: { bg: '#FFF7ED', border: '#FED7AA', text: '#7C2D12', subText: '#9A3412' },
    dark: { bg: 'rgba(245,158,11,0.18)', border: 'rgba(251,191,36,0.36)', text: '#FDE68A', subText: '#FCD34D' },
    paper: { bg: '#FBF0DC', border: '#E7C288', text: '#6D330A', subText: '#874110' },
  },
  rose: {
    light: { bg: '#FFF1F2', border: '#FECDD3', text: '#881337', subText: '#9F1239' },
    dark: { bg: 'rgba(244,63,94,0.18)', border: 'rgba(251,113,133,0.36)', text: '#FECDD3', subText: '#FDA4AF' },
    paper: { bg: '#FAE8EA', border: '#E6B2BA', text: '#7A1634', subText: '#912042' },
  },
  slate: {
    light: { bg: '#F1F5F9', border: '#CBD5E1', text: '#334155', subText: '#475569' },
    dark: { bg: 'rgba(148,163,184,0.18)', border: 'rgba(148,163,184,0.32)', text: '#E2E8F0', subText: '#CBD5E1' },
    paper: { bg: '#ECEAE4', border: '#C9C5BA', text: '#292524', subText: '#44403C' },
  },
  sky: {
    light: { bg: '#EFF6FF', border: '#BFDBFE', text: '#1E40AF', subText: '#1D4ED8' },
    dark: { bg: 'rgba(59,130,246,0.18)', border: 'rgba(96,165,250,0.36)', text: '#BFDBFE', subText: '#93C5FD' },
    paper: { bg: '#E7EFFB', border: '#ACC5EE', text: '#1A3A8A', subText: '#1E46A8' },
  },
};

const SHARE_FALLBACKS = ['sky', 'emerald', 'teal', 'amber', 'rose'] as const;

function getSharePastel(courseCode: string, preset: ExportThemePreset): PastelStyle {
  const code = courseCode.trim().toUpperCase();
  let key: keyof typeof SHARE_PASTEL;
  if (code === 'CT101H') key = 'emerald';
  else if (code === 'CT104H') key = 'teal';
  else if (code === 'CT108H') key = 'amber';
  else if (code.startsWith('ML')) key = 'rose';
  else if (code === 'SHCVHT') key = 'slate';
  else key = SHARE_FALLBACKS[hashCourseColorIndex(code) % SHARE_FALLBACKS.length]!;
  if (preset === 'carbon') return SHARE_PASTEL[key]!.dark;
  if (preset === 'paper') return SHARE_PASTEL[key]!.paper;
  return SHARE_PASTEL[key]!.light;
}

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
  const { i18n } = useTranslation();
  const isEn = i18n.language === 'en';
  const reduced = useEffectiveReducedMotion();
  const [ratio, setRatio] = useState<'4:5' | '9:16'>('4:5');
  const [preset, setPreset] = useState<ExportThemePreset>('minimal');
  const [showIdentity, setShowIdentity] = useState(false);
  const [exporting, setExporting] = useState(false);
  const exportStageRef = useRef<HTMLDivElement>(null);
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

  // Exact integer/half-integer scale factors to 1080x1350 (2.5x of 432x540) and 1080x1920 (3x of 360x640)
  const previewW = ratio === '4:5' ? 432 : 360;
  const previewH = ratio === '4:5' ? 540 : 640;
  const rowHeight = Math.floor((previewH - 138) / maxPeriod);

  const handleDownload = async () => {
    if (!exportStageRef.current) return;
    setExporting(true);
    try {
      const pixelRatio = 1080 / previewW;
      const dataUrl = await toPng(exportStageRef.current, {
        pixelRatio,
        cacheBust: true,
      });
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `tkb-ctu-${preset}-${ratio.replace(':', 'x')}.png`;
      a.click();
      dlFeedback.triggerDone();
    } finally {
      setExporting(false);
    }
  };

  const palette =
    preset === 'carbon'
      ? {
          bgPage: '#090C12',
          bgCard: '#121722',
          hairline: 'rgba(255,255,255,0.075)',
          hairlineStrong: 'rgba(255,255,255,0.14)',
          textPrimary: '#F1F5F9',
          textSecondary: '#94A3B8',
          textMuted: '#64748B',
          accentBadgeBg: 'rgba(59,130,246,0.16)',
          accentBadgeFg: '#93C5FD',
        }
      : preset === 'paper'
      ? {
          bgPage: '#F6F3EC',
          bgCard: '#FCFBF7',
          hairline: '#E6E1D6',
          hairlineStrong: '#D4CEC0',
          textPrimary: '#1C1917',
          textSecondary: '#44403C',
          textMuted: '#78716C',
          accentBadgeBg: '#E7EFFB',
          accentBadgeFg: '#1D4ED8',
        }
      : {
          bgPage: '#F8FAFC',
          bgCard: '#FFFFFF',
          hairline: '#E2E8F0',
          hairlineStrong: '#CBD5E1',
          textPrimary: '#0F172A',
          textSecondary: '#475569',
          textMuted: '#64748B',
          accentBadgeBg: '#EFF6FF',
          accentBadgeFg: '#1D4ED8',
        };

  return (
    <AnimatedModal
      open={open}
      onClose={onClose}
      ariaLabel={isEn ? 'Export Timetable Image' : 'Xuất ảnh thời khóa biểu'}
      maxWidth={880}
    >
      <div className="flex items-center justify-between border-b pb-3.5" style={{ borderColor: 'var(--hairline)' }}>
        <div>
          <h2 className="text-[17px] font-bold tracking-[-0.015em] text-[var(--text-primary)]">
            {isEn ? 'Export Timetable Image' : 'Xuất ảnh thời khóa biểu'}
          </h2>
          <p className="mt-0.5 text-[12px] text-[var(--text-muted)]">
            {isEn
              ? 'Customize ratio & theme on the left — high-resolution 1080p PNG export'
              : 'Tùy chỉnh khung tỷ lệ và chủ đề bên trái · Xuất ảnh PNG 1080p sắc nét'}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={isEn ? 'Close' : 'Đóng'}
          className="rounded-[9px] p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-raised)]"
        >
          <X className="h-4 w-4" strokeWidth={1.7} />
        </button>
      </div>

      {/* 2-Column Layout: Left Controls + Actions (never cut off on vertical monitors) | Right Scrollable Preview */}
      <div className="mt-4 grid grid-cols-1 gap-5 md:grid-cols-[256px_1fr]">
        {/* Left Sidebar Controls */}
        <div className="flex flex-col justify-between gap-4">
          <div className="space-y-4 text-[12.5px]">
            {/* Aspect Ratio */}
            <div className="space-y-1.5">
              <div className="text-[11.5px] font-semibold text-[var(--text-secondary)]">
                {isEn ? 'Aspect Ratio' : 'Tỷ lệ khung hình'}
              </div>
              <div className="grid grid-cols-1 gap-1.5">
                {(['4:5', '9:16'] as const).map((r) => {
                  const active = ratio === r;
                  return (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRatio(r)}
                      className="relative flex h-9 items-center justify-between rounded-[10px] border px-3 font-semibold"
                      style={{
                        color: active ? '#FFFFFF' : 'var(--text-secondary)',
                        borderColor: active ? 'transparent' : 'var(--hairline)',
                        backgroundColor: active ? 'transparent' : 'var(--bg-card-subtle)',
                      }}
                    >
                      {active ? (
                        <MotionHighlightPill
                          layoutId="share-ratio-pill"
                          className="rounded-[10px]"
                          style={{ background: 'var(--nav-active-bg)' }}
                        />
                      ) : null}
                      <span className="relative z-10">
                        {r === '4:5'
                          ? isEn
                            ? 'Post 4:5'
                            : 'Bài đăng 4:5'
                          : isEn
                          ? 'Lockscreen 9:16'
                          : 'Màn hình khóa 9:16'}
                      </span>
                      <span
                        className="font-mono-num relative z-10 text-[11px]"
                        style={{ opacity: active ? 0.9 : 0.7 }}
                      >
                        {r === '4:5' ? '1080×1350' : '1080×1920'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3 Art-Direction Presets */}
            <div className="space-y-1.5">
              <div className="text-[11.5px] font-semibold text-[var(--text-secondary)]">
                {isEn ? 'Theme Preset' : 'Phong cách nền'}
              </div>
              <div className="grid grid-cols-1 gap-1.5">
                {(
                  [
                    { id: 'minimal', label: 'Minimal Clean', sub: isEn ? 'Crisp Slate' : 'Sáng thanh lịch' },
                    { id: 'carbon', label: 'Carbon Dark', sub: isEn ? 'Obsidian Dark' : 'Tối dịu mắt' },
                    { id: 'paper', label: 'Paper Grid', sub: isEn ? 'Warm Ledger' : 'Giấy sổ điểm' },
                  ] as const
                ).map((p) => {
                  const active = preset === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setPreset(p.id)}
                      className="relative flex h-9 items-center justify-between rounded-[10px] border px-3 font-semibold"
                      style={{
                        color: active ? 'var(--accent)' : 'var(--text-secondary)',
                        borderColor: active ? 'var(--accent-border)' : 'var(--hairline)',
                        backgroundColor: active ? 'var(--accent-subtle)' : 'var(--bg-card-subtle)',
                      }}
                    >
                      <span>{p.label}</span>
                      <span className="text-[11px] font-normal text-[var(--text-muted)]">{p.sub}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Student Identity Checkbox */}
            <label
              className="flex cursor-pointer items-center gap-2.5 rounded-[10px] border px-3 py-2.5 font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              style={{
                borderColor: showIdentity ? 'var(--accent-border)' : 'var(--hairline)',
                backgroundColor: showIdentity ? 'var(--accent-subtle)' : 'var(--bg-card-subtle)',
              }}
            >
              <input
                type="checkbox"
                checked={showIdentity}
                onChange={(e) => setShowIdentity(e.target.checked)}
                className="h-3.5 w-3.5 accent-[var(--accent)]"
              />
              <span>{isEn ? 'Show full name & ID' : 'Hiện họ tên và MSSV'}</span>
            </label>
          </div>

          {/* Primary Download & Close Buttons Always Reachable on Left */}
          <div className="space-y-2 border-t pt-3.5" style={{ borderColor: 'var(--hairline)' }}>
            <button
              type="button"
              disabled={exporting}
              onClick={handleDownload}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-[10px] px-4 text-[13px] font-semibold text-white"
              style={{
                background: dlFeedback.done ? 'var(--positive)' : 'var(--btn-primary-bg)',
                boxShadow: dlFeedback.done ? 'none' : 'var(--btn-primary-shadow)',
              }}
            >
              {dlFeedback.done ? (
                <Check className="h-4 w-4" strokeWidth={2.1} />
              ) : (
                <Download className="h-4 w-4" strokeWidth={1.75} />
              )}
              {exporting
                ? isEn
                  ? 'Rendering PNG...'
                  : 'Đang tạo ảnh...'
                : dlFeedback.done
                ? isEn
                  ? 'Downloaded PNG'
                  : 'Đã tải ảnh PNG'
                : isEn
                ? 'Download PNG (1080p)'
                : 'Tải ảnh PNG (1080p)'}
            </button>

            <button
              type="button"
              onClick={onClose}
              className="h-9 w-full rounded-[10px] border px-4 text-[12.5px] font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
              style={{ borderColor: 'var(--hairline-strong)' }}
            >
              {isEn ? 'Close' : 'Đóng'}
            </button>
          </div>
        </div>

        {/* Right Preview Stage (scrollable inside max-h-[72vh] so modal never overflows screen) */}
        <div
          data-lenis-prevent
          className="flex max-h-[72vh] items-start justify-center overflow-auto rounded-[16px] border p-4"
          style={{ backgroundColor: 'var(--bg-card-subtle)', borderColor: 'var(--hairline)' }}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={`${ratio}-${preset}`}
              ref={exportStageRef}
              initial={reduced ? false : { opacity: 0.72, scale: 0.985 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={reduced ? undefined : { opacity: 0.72, scale: 0.985 }}
              transition={{ duration: reduced ? 0 : DUR_FAST, ease: EASE_OUT }}
              style={{
                width: previewW,
                height: previewH,
                flexShrink: 0,
                backgroundColor: palette.bgPage,
                color: palette.textPrimary,
                borderColor: palette.hairlineStrong,
                borderRadius: 16,
                borderWidth: 1,
                borderStyle: 'solid',
                padding: 18,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                fontFamily: 'var(--font-sans)',
              }}
            >
              {/* Card Header */}
              <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 10 }}>
                <div>
                  <div
                    style={{
                      display: 'inline-block',
                      fontSize: 9.5,
                      fontWeight: 700,
                      letterSpacing: '0.04em',
                      textTransform: 'uppercase',
                      padding: '2px 8px',
                      borderRadius: 999,
                      backgroundColor: palette.accentBadgeBg,
                      color: palette.accentBadgeFg,
                      marginBottom: 3,
                    }}
                  >
                    {isEn ? 'CTU Timetable' : 'Thời khóa biểu'}
                  </div>
                  <div style={{ fontSize: 16, fontWeight: 800, letterSpacing: '-0.02em', lineHeight: 1.2 }}>
                    {termLabel}
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  {showIdentity && studentName ? (
                    <div
                      className="font-mono-num"
                      style={{ fontSize: 10.5, fontWeight: 600, color: palette.textSecondary }}
                    >
                      {studentName} • {studentId}
                    </div>
                  ) : null}
                  <div className="font-mono-num" style={{ fontSize: 10.5, fontWeight: 600, color: palette.textMuted }}>
                    {sections.filter((s) => s.credits > 0).length} {isEn ? 'courses' : 'học phần'} • {totalCredits} TC
                  </div>
                </div>
              </div>

              {/* Grid */}
              <div
                style={{
                  flex: 1,
                  marginTop: 12,
                  marginBottom: 10,
                  backgroundColor: palette.bgCard,
                  border: `1px solid ${palette.hairlineStrong}`,
                  borderRadius: 12,
                  overflow: 'hidden',
                  display: 'grid',
                  gridTemplateColumns: `30px repeat(${days.length}, minmax(0, 1fr))`,
                  gridTemplateRows: `26px repeat(${maxPeriod}, ${rowHeight}px)`,
                }}
              >
                <div
                  style={{
                    gridColumn: 1,
                    gridRow: 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 9.5,
                    fontWeight: 600,
                    color: palette.textMuted,
                    borderBottom: `1px solid ${palette.hairline}`,
                    borderRight: `1px solid ${palette.hairline}`,
                  }}
                >
                  {isEn ? 'P' : 'Tiết'}
                </div>

                {days.map((d, dIdx) => (
                  <div
                    key={`h-${d}`}
                    style={{
                      gridColumn: dIdx + 2,
                      gridRow: 1,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 10.5,
                      fontWeight: 700,
                      color: palette.textSecondary,
                      borderBottom: `1px solid ${palette.hairline}`,
                      borderLeft: dIdx > 0 ? `1px solid ${palette.hairline}` : undefined,
                    }}
                  >
                    {d === 8 ? (isEn ? 'Sun' : 'CN') : isEn ? `D${d}` : `T${d}`}
                  </div>
                ))}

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
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: 9.5,
                          fontWeight: 600,
                          color: palette.textMuted,
                          borderBottom: p < maxPeriod ? `1px solid ${palette.hairline}` : undefined,
                          borderRight: `1px solid ${palette.hairline}`,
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
                            borderBottom: p < maxPeriod ? `1px solid ${palette.hairline}` : undefined,
                            borderLeft: dIdx > 0 ? `1px solid ${palette.hairline}` : undefined,
                          }}
                        />
                      ))}
                    </div>
                  );
                })}

                {blocks.map((b) => {
                  const colIdx = days.indexOf(b.weekday);
                  if (colIdx < 0) return null;
                  const pastel = getSharePastel(b.courseCode, preset);
                  return (
                    <div
                      key={b.key}
                      style={{
                        gridColumn: colIdx + 2,
                        gridRow: `${b.startPeriod + 1} / span ${b.span}`,
                        margin: 2.5,
                        padding: b.span === 1 ? '2px 5px' : '5px 6px',
                        borderRadius: 8,
                        backgroundColor: pastel.bg,
                        border: `1px solid ${pastel.border}`,
                        color: pastel.text,
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        overflow: 'hidden',
                        zIndex: 2,
                      }}
                    >
                      <div>
                        <div
                          className="tabular-nums"
                          style={{
                            fontSize: 9,
                            fontWeight: 800,
                            color: pastel.text,
                            lineHeight: 1.2,
                          }}
                        >
                          {b.courseCode} • {b.groupCode}
                        </div>
                        {b.span >= 2 ? (
                          <div
                            style={{
                              fontSize: 8.5,
                              fontWeight: 600,
                              color: pastel.subText,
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
                        className="tabular-nums"
                        style={{
                          fontSize: 8,
                          color: pastel.subText,
                          lineHeight: 1.2,
                          marginTop: 2,
                        }}
                      >
                        <div style={{ fontWeight: 700 }}>{b.room}</div>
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
                  fontSize: 9.5,
                  fontWeight: 600,
                  color: palette.textMuted,
                }}
              >
                <span>CTU Planner • ctu-planner.pages.dev</span>
                <span>{isEn ? 'Unofficial student tool' : 'Không chính thức'}</span>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </AnimatedModal>
  );
}
