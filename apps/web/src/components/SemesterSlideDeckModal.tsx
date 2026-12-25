import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'motion/react';
import { toPng } from 'html-to-image';
import {
  Award,
  ChevronLeft,
  ChevronRight,
  Compass,
  Download,
  GraduationCap,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  computeEarnedLetterCreditSummary,
  computeGpaReport,
  computeProgressReport,
  forecastGraduation,
} from '@ctu-planner/domain';
import { formatTermLabel } from '@ctu-planner/schema';
import { usePlannerStore } from '../store';
import { DUR_BASE, DUR_MODAL_ENTER, DUR_MODAL_EXIT, EASE_OUT } from './animate-ui/primitives';

interface SemesterSlideDeckModalProps {
  open: boolean;
  onClose: () => void;
}

export function SemesterSlideDeckModal({ open, onClose }: SemesterSlideDeckModalProps) {
  const { t } = useTranslation();
  const { bundle, whatIf, manualTotalCredits, lang } = usePlannerStore();
  const [slideIdx, setSlideIdx] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1);
  const [exporting, setExporting] = useState(false);
  const slideCaptureRef = useRef<HTMLDivElement>(null);

  const TOTAL_SLIDES = 5;

  useEffect(() => {
    if (open) setSlideIdx(0);
  }, [open]);

  const go = useCallback(
    (next: number) => {
      const clamped = (next + TOTAL_SLIDES) % TOTAL_SLIDES;
      setDir(next >= slideIdx ? 1 : -1);
      setSlideIdx(clamped);
    },
    [slideIdx]
  );

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        go(slideIdx + 1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        go(slideIdx - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, slideIdx, go, onClose]);

  const gpa = useMemo(
    () => computeGpaReport(bundle?.terms ?? [], { whatIf }),
    [bundle?.terms, whatIf]
  );

  const progress = useMemo(
    () =>
      computeProgressReport({
        terms: bundle?.terms ?? [],
        plan: bundle?.plan,
        curriculum: bundle?.curriculum,
        manualTotalCredits: manualTotalCredits ?? 168,
      }),
    [bundle?.terms, bundle?.plan, bundle?.curriculum, manualTotalCredits]
  );

  const letterSummary = useMemo(
    () => computeEarnedLetterCreditSummary(bundle?.terms ?? []),
    [bundle?.terms]
  );

  const latestTerm = gpa.terms[gpa.terms.length - 1];
  const prevTerm = gpa.terms.length >= 2 ? gpa.terms[gpa.terms.length - 2] : undefined;
  const gpaDelta =
    latestTerm && prevTerm ? Number((latestTerm.cumulativeGpa4 - prevTerm.cumulativeGpa4).toFixed(2)) : 0;

  const forecast = useMemo(() => {
    const curRef = latestTerm
      ? { academicYear: latestTerm.academicYear, term: latestTerm.term }
      : { academicYear: 2026, term: 1 as const };
    return forecastGraduation({
      earnedCredits: progress.earnedCredits,
      requiredCredits: progress.requiredCredits || 168,
      creditsPerTerm: 15,
      currentTerm: curRef,
    });
  }, [progress.earnedCredits, progress.requiredCredits, latestTerm]);

  const handleExportSlide = async () => {
    if (!slideCaptureRef.current || exporting) return;
    setExporting(true);
    try {
      const dataUrl = await toPng(slideCaptureRef.current, {
        pixelRatio: 2,
        cacheBust: true,
      });
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `ctu-planner-slide-${slideIdx + 1}.png`;
      a.click();
    } catch {
      // Ignore export error
    } finally {
      setExporting(false);
    }
  };

  if (!bundle) return null;

  const classLabel =
    lang === 'en' ? gpa.classification.nameEn : gpa.classification.name;
  const totalScoredCredits = Math.max(
    1,
    letterSummary.reduce((s, r) => s + r.earnedCredits, 0)
  );
  const topGradesCredits = letterSummary
    .filter((r) => r.letter === 'A' || r.letter === 'B+')
    .reduce((s, r) => s + r.earnedCredits, 0);
  const topGradesPct = Math.round((topGradesCredits / totalScoredCredits) * 100);

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          key="slides-backdrop"
          data-lenis-prevent
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: DUR_MODAL_EXIT, ease: EASE_OUT } }}
          transition={{ duration: DUR_MODAL_ENTER, ease: EASE_OUT }}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 backdrop-blur-[4px]"
          style={{ backgroundColor: 'var(--bg-overlay)' }}
          role="dialog"
          aria-modal="true"
          aria-label={t('slides.modalAria')}
          onClick={onClose}
        >
          <motion.div
            key="slides-shell"
            data-lenis-prevent
            initial={{ opacity: 0, scale: 0.98, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{
              opacity: 0,
              scale: 0.98,
              y: 4,
              transition: { duration: DUR_MODAL_EXIT, ease: EASE_OUT },
            }}
            transition={{ duration: DUR_MODAL_ENTER, ease: EASE_OUT }}
            className="flex w-full max-w-[880px] flex-col overflow-hidden rounded-[22px] border"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--hairline-strong)',
              boxShadow: 'var(--shadow-float)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top Progress Bar */}
            <div className="grid grid-cols-5 gap-1.5 px-5 pt-4">
              {Array.from({ length: TOTAL_SLIDES }, (_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => go(idx)}
                  aria-label={`Slide ${idx + 1}`}
                  className="h-1.5 overflow-hidden rounded-full transition-colors"
                  style={{
                    backgroundColor:
                      idx <= slideIdx ? 'var(--accent)' : 'var(--bg-raised)',
                    opacity: idx === slideIdx ? 1 : idx < slideIdx ? 0.55 : 1,
                  }}
                />
              ))}
            </div>

            {/* Header Controls */}
            <div className="flex items-center justify-between px-5 pt-3 pb-1">
              <span className="font-mono-num text-[12px] font-medium text-[var(--text-muted)]">
                {t('slides.slideOf', { current: slideIdx + 1, total: TOTAL_SLIDES })}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportSlide}
                  disabled={exporting}
                  className="inline-flex h-8 items-center gap-1.5 rounded-[9px] border px-3 text-[12px] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
                  style={{ borderColor: 'var(--hairline)' }}
                >
                  <Download className="h-3.5 w-3.5" strokeWidth={1.7} />
                  {exporting ? t('slides.exporting') : t('slides.exportSlide')}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label={t('slides.close')}
                  className="flex h-8 w-8 items-center justify-center rounded-[9px] text-[var(--text-muted)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
                >
                  <X className="h-4 w-4" strokeWidth={1.8} />
                </button>
              </div>
            </div>

            {/* Slide Stage (16:10 presentation frame) */}
            <div className="px-4 py-3 sm:px-6">
              <div
                ref={slideCaptureRef}
                className="relative flex min-h-[390px] flex-col justify-between overflow-hidden rounded-[18px] border p-6 sm:min-h-[430px] sm:p-9"
                style={{
                  backgroundColor: 'var(--bg-card-subtle)',
                  borderColor: 'var(--hairline)',
                }}
              >
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={slideIdx}
                    initial={{ opacity: 0, x: dir * 16 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -dir * 12 }}
                    transition={{ duration: DUR_BASE, ease: EASE_OUT }}
                    className="flex flex-1 flex-col justify-between"
                  >
                    {slideIdx === 0 && (
                      <div className="flex flex-1 flex-col justify-center">
                        <div className="inline-flex w-fit items-center gap-2 rounded-full border px-3 py-1 text-[11.5px] font-semibold"
                          style={{
                            backgroundColor: 'var(--accent-subtle)',
                            borderColor: 'var(--accent-border)',
                            color: 'var(--accent)',
                          }}
                        >
                          <Award className="h-3.5 w-3.5" strokeWidth={1.8} />
                          {t('slides.s1Eyebrow')}
                        </div>
                        <h2 className="mt-4 text-[26px] font-bold tracking-[-0.025em] text-[var(--text-primary)] sm:text-[34px]">
                          {bundle.student?.fullName ?? 'Sinh viên CTU'}
                        </h2>
                        <p className="mt-1 text-[14px] text-[var(--text-secondary)]">
                          {bundle.student?.studentId} • {bundle.student?.major} • {t('slides.s1Sub')}
                        </p>

                        <div className="mt-7 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                          <div
                            className="rounded-[14px] border p-4"
                            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline)' }}
                          >
                            <div className="text-[12px] font-medium text-[var(--text-muted)]">
                              {lang === 'en' ? 'Cumulative GPA' : 'GPA tích lũy'}
                            </div>
                            <div className="font-mono-num mt-1.5 flex items-baseline gap-1.5">
                              <span className="text-[32px] font-extrabold text-[var(--accent)]">
                                {gpa.cumulativeGpa4.toFixed(2)}
                              </span>
                              <span className="text-[13px] text-[var(--text-muted)]">/ 4.00</span>
                            </div>
                            {gpaDelta !== 0 ? (
                              <span
                                className="font-mono-num mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold"
                                style={{
                                  backgroundColor: gpaDelta > 0 ? 'var(--positive-soft)' : 'var(--warning-soft)',
                                  color: gpaDelta > 0 ? 'var(--positive)' : 'var(--warning)',
                                }}
                              >
                                {gpaDelta > 0 ? `+${gpaDelta.toFixed(2)}` : gpaDelta.toFixed(2)} {lang === 'en' ? 'vs prev term' : 'so với kỳ trước'}
                              </span>
                            ) : null}
                          </div>

                          <div
                            className="rounded-[14px] border p-4"
                            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline)' }}
                          >
                            <div className="text-[12px] font-medium text-[var(--text-muted)]">
                              {lang === 'en' ? 'Earned Credits' : 'Tín chỉ tích lũy'}
                            </div>
                            <div className="font-mono-num mt-1.5 flex items-baseline gap-1.5">
                              <span className="text-[32px] font-extrabold text-[var(--text-primary)]">
                                {progress.earnedCredits}
                              </span>
                              <span className="text-[13px] text-[var(--text-muted)]">
                                / {progress.requiredCredits} TC ({progress.percent}%)
                              </span>
                            </div>
                          </div>

                          <div
                            className="rounded-[14px] border p-4"
                            style={{
                              backgroundColor: 'var(--highlight-bg)',
                              borderColor: 'var(--highlight-border)',
                            }}
                          >
                            <div className="text-[12px] font-medium" style={{ color: 'var(--highlight-ink)' }}>
                              {lang === 'en' ? 'Academic Standing' : 'Xếp loại học lực'}
                            </div>
                            <div className="mt-1.5 text-[28px] font-extrabold" style={{ color: 'var(--highlight-ink)' }}>
                              {classLabel}
                            </div>
                            <div className="font-mono-num mt-1 text-[11.5px]" style={{ color: 'var(--highlight-ink)' }}>
                              {lang === 'en' ? 'Threshold' : 'Ngưỡng'} ≥ {gpa.classification.minGpa4.toFixed(2)}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {slideIdx === 1 && (
                      <div className="flex flex-1 flex-col justify-center">
                        <div className="inline-flex w-fit items-center gap-2 text-[12px] font-semibold uppercase tracking-wider text-[var(--accent)]">
                          <TrendingUp className="h-4 w-4" strokeWidth={1.8} />
                          {t('slides.s2Eyebrow')}
                        </div>
                        <h2 className="mt-1.5 text-[24px] font-bold tracking-[-0.02em] text-[var(--text-primary)] sm:text-[28px]">
                          {t('slides.s2Title')}
                        </h2>

                        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
                          {gpa.terms.slice(-8).map((tr) => {
                            const barPct = Math.round((tr.termGpa4 / 4) * 100);
                            return (
                              <div
                                key={tr.termKey}
                                className="flex flex-col justify-between rounded-[14px] border p-3.5"
                                style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline)' }}
                              >
                                <div className="text-[11.5px] font-semibold text-[var(--text-secondary)]">
                                  HK{tr.term} • {tr.academicYear}–{String(tr.academicYear + 1).slice(2)}
                                </div>
                                <div className="my-3">
                                  <div className="font-mono-num text-[24px] font-extrabold text-[var(--text-primary)]">
                                    {tr.termGpa4.toFixed(2)}
                                  </div>
                                  <div className="font-mono-num text-[11px] text-[var(--text-muted)]">
                                    {lang === 'en' ? 'Cum:' : 'Tích lũy:'} {tr.cumulativeGpa4.toFixed(2)}
                                  </div>
                                </div>
                                <div
                                  className="h-1.5 w-full overflow-hidden rounded-full"
                                  style={{ backgroundColor: 'var(--bg-raised)' }}
                                >
                                  <div
                                    className="h-full rounded-full"
                                    style={{ width: `${barPct}%`, backgroundColor: 'var(--accent)' }}
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {slideIdx === 2 && (
                      <div className="flex flex-1 flex-col justify-center">
                        <div className="text-[12px] font-semibold uppercase tracking-wider text-[var(--positive)]">
                          {t('slides.s3Eyebrow')}
                        </div>
                        <h2 className="mt-1.5 text-[24px] font-bold tracking-[-0.02em] text-[var(--text-primary)] sm:text-[28px]">
                          {t('slides.s3Title')} — {topGradesPct}% {lang === 'en' ? 'in A & B+ band' : 'đạt mức A & B+'}
                        </h2>

                        <div className="mt-6 space-y-2.5">
                          {letterSummary
                            .filter((r) => r.earnedCredits > 0 || ['A', 'B+', 'B', 'C+'].includes(r.letter))
                            .slice(0, 6)
                            .map((row) => {
                              const pct = Math.round((row.earnedCredits / totalScoredCredits) * 100);
                              return (
                                <div
                                  key={row.letter}
                                  className="flex items-center gap-3.5 rounded-[12px] border px-4 py-2.5"
                                  style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline)' }}
                                >
                                  <span
                                    className="font-mono-num inline-flex w-10 items-center justify-center rounded-[7px] py-0.5 text-[12.5px] font-bold"
                                    style={{
                                      backgroundColor:
                                        row.letter === 'A'
                                          ? 'var(--grade-a-bg)'
                                          : row.letter.startsWith('B')
                                          ? 'var(--grade-b-bg)'
                                          : 'var(--grade-c-bg)',
                                      color:
                                        row.letter === 'A'
                                          ? 'var(--grade-a-fg)'
                                          : row.letter.startsWith('B')
                                          ? 'var(--grade-b-fg)'
                                          : 'var(--grade-c-fg)',
                                    }}
                                  >
                                    {row.letter}
                                  </span>
                                  <div className="flex-1">
                                    <div
                                      className="h-2.5 w-full overflow-hidden rounded-full"
                                      style={{ backgroundColor: 'var(--bg-raised)' }}
                                    >
                                      <div
                                        className="h-full rounded-full transition-all"
                                        style={{
                                          width: `${Math.max(pct, row.earnedCredits > 0 ? 4 : 0)}%`,
                                          backgroundColor:
                                            row.letter === 'A' ? 'var(--positive)' : 'var(--accent)',
                                        }}
                                      />
                                    </div>
                                  </div>
                                  <span className="font-mono-num w-28 text-right text-[12.5px] font-semibold text-[var(--text-primary)]">
                                    {row.earnedCredits} TC ({pct}%)
                                  </span>
                                </div>
                              );
                            })}
                        </div>
                      </div>
                    )}

                    {slideIdx === 3 && (
                      <div className="flex flex-1 flex-col justify-center">
                        <div className="inline-flex w-fit items-center gap-2 text-[12px] font-semibold uppercase tracking-wider text-[var(--accent)]">
                          <GraduationCap className="h-4 w-4" strokeWidth={1.8} />
                          {t('slides.s4Eyebrow')}
                        </div>
                        <h2 className="mt-1.5 text-[24px] font-bold tracking-[-0.02em] text-[var(--text-primary)] sm:text-[28px]">
                          {t('slides.s4Title')}
                        </h2>

                        <div
                          className="mt-6 rounded-[16px] border p-5"
                          style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline)' }}
                        >
                          <div className="flex items-baseline justify-between">
                            <span className="font-mono-num text-[28px] font-extrabold text-[var(--text-primary)]">
                              {progress.earnedCredits} / {progress.requiredCredits} TC
                            </span>
                            <span
                              className="font-mono-num rounded-full px-3 py-1 text-[13px] font-bold"
                              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                            >
                              {progress.percent}%
                            </span>
                          </div>
                          <div
                            className="mt-3 h-3 w-full overflow-hidden rounded-full"
                            style={{ backgroundColor: 'var(--bg-raised)' }}
                          >
                            <div
                              className="h-full rounded-full"
                              style={{ width: `${progress.percent}%`, background: 'var(--nav-active-bg)' }}
                            />
                          </div>

                          <div className="mt-5 grid grid-cols-3 gap-3 text-center">
                            <div className="rounded-[12px] p-3" style={{ backgroundColor: 'var(--bg-raised)' }}>
                              <div className="font-mono-num text-[20px] font-bold text-[var(--positive)]">
                                {progress.byStatus.passed.length}
                              </div>
                              <div className="text-[11.5px] text-[var(--text-secondary)]">
                                {lang === 'en' ? 'Passed Courses' : 'Học phần đã đạt'}
                              </div>
                            </div>
                            <div className="rounded-[12px] p-3" style={{ backgroundColor: 'var(--bg-raised)' }}>
                              <div className="font-mono-num text-[20px] font-bold text-[var(--accent)]">
                                {progress.byStatus['in-progress'].length}
                              </div>
                              <div className="text-[11.5px] text-[var(--text-secondary)]">
                                {lang === 'en' ? 'In Progress' : 'Đang theo học'}
                              </div>
                            </div>
                            <div className="rounded-[12px] p-3" style={{ backgroundColor: 'var(--bg-raised)' }}>
                              <div className="font-mono-num text-[20px] font-bold text-[var(--text-primary)]">
                                {Math.max(0, progress.requiredCredits - progress.earnedCredits)} TC
                              </div>
                              <div className="text-[11.5px] text-[var(--text-secondary)]">
                                {lang === 'en' ? 'Remaining' : 'Tín chỉ còn lại'}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {slideIdx === 4 && (
                      <div className="flex flex-1 flex-col justify-center">
                        <div className="inline-flex w-fit items-center gap-2 text-[12px] font-semibold uppercase tracking-wider text-[var(--accent)]">
                          <Compass className="h-4 w-4" strokeWidth={1.8} />
                          {t('slides.s5Eyebrow')}
                        </div>
                        <h2 className="mt-1.5 text-[24px] font-bold tracking-[-0.02em] text-[var(--text-primary)] sm:text-[28px]">
                          {t('slides.s5Title')}
                        </h2>

                        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
                          <div
                            className="rounded-[16px] border p-5"
                            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline)' }}
                          >
                            <div className="text-[12px] font-medium text-[var(--text-muted)]">
                              {lang === 'en' ? 'Projected Graduation Term (15 cr/term)' : 'Dự kiến hoàn thành (tốc độ 15 TC/kỳ)'}
                            </div>
                            <div className="mt-2 text-[22px] font-bold text-[var(--accent)]">
                              {formatTermLabel(forecast.estimatedGraduationTerm, lang)}
                            </div>
                            <div className="font-mono-num mt-1 text-[12.5px] text-[var(--text-secondary)]">
                              {lang === 'en'
                                ? `${forecast.termsNeeded} semesters remaining (3 terms/year)`
                                : `Còn khoảng ${forecast.termsNeeded} học kỳ (chu kỳ 3 học kỳ/năm của CTU)`}
                            </div>
                          </div>

                          <div
                            className="rounded-[16px] border p-5"
                            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline)' }}
                          >
                            <div className="text-[12px] font-medium text-[var(--text-muted)]">
                              {lang === 'en' ? 'Next Milestone Target' : 'Ngưỡng xếp loại tiếp theo'}
                            </div>
                            <div className="mt-2 text-[22px] font-bold text-[var(--text-primary)]">
                              {gpa.cumulativeGpa4 >= 3.6
                                ? lang === 'en'
                                  ? 'Maintain High Distinction (≥ 3.60)'
                                  : 'Giữ vững Xuất sắc (≥ 3.60)'
                                : gpa.cumulativeGpa4 >= 3.2
                                ? lang === 'en'
                                  ? 'Reach High Distinction (3.60)'
                                  : 'Hướng tới Xuất sắc (3.60)'
                                : lang === 'en'
                                ? 'Reach Distinction (3.20)'
                                : 'Hướng tới Giỏi (3.20)'}
                            </div>
                            <div className="mt-1 text-[12.5px] text-[var(--text-secondary)]">
                              {lang === 'en'
                                ? 'Use Target GPA & Load Balancer to lock in your next term.'
                                : 'Mở mục Điểm mục tiêu & Cân bằng tải để lên lộ trình chi tiết.'}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Slide Brand Watermark Footer */}
                    <div
                      className="mt-6 flex items-center justify-between border-t pt-3 text-[11px] text-[var(--text-muted)]"
                      style={{ borderColor: 'var(--hairline)' }}
                    >
                      <span className="font-semibold text-[var(--text-secondary)]">
                        CTU Planner • ctu-planner.pages.dev
                      </span>
                      <span>{t('unofficial')}</span>
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>

            {/* Bottom Navigation */}
            <div
              className="flex items-center justify-between border-t px-5 py-3.5"
              style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline)' }}
            >
              <button
                type="button"
                onClick={() => go(slideIdx - 1)}
                className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border px-3.5 text-[13px] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
                style={{ borderColor: 'var(--hairline)' }}
              >
                <ChevronLeft className="h-4 w-4" strokeWidth={1.8} />
                {t('slides.prev')}
              </button>

              <div className="hidden text-[11.5px] text-[var(--text-muted)] sm:block">
                <kbd className="font-mono-num rounded border px-1.5 py-0.5" style={{ borderColor: 'var(--hairline)' }}>←</kbd>{' '}
                <kbd className="font-mono-num rounded border px-1.5 py-0.5" style={{ borderColor: 'var(--hairline)' }}>→</kbd>{' '}
                {lang === 'en' ? 'to flip slides' : 'để chuyển slide'}
              </div>

              <button
                type="button"
                onClick={() => go(slideIdx + 1)}
                className="inline-flex h-9 items-center gap-1.5 rounded-[10px] px-4 text-[13px] font-semibold text-white"
                style={{
                  background: 'var(--btn-primary-bg)',
                  boxShadow: 'var(--btn-primary-shadow)',
                }}
              >
                {t('slides.next')}
                <ChevronRight className="h-4 w-4" strokeWidth={1.8} />
              </button>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
