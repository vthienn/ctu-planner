import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  HelpCircle,
  List,
  Network,
  SlidersHorizontal,
  Upload,
  X,
} from 'lucide-react';
import { buildRoadmap, type RoadmapCourseSuggestion } from '@ctu-planner/domain';
import { formatTermLabel, type Curriculum, type PlanEntry } from '@ctu-planner/schema';
import { usePlannerStore } from '../store';
import { parseStudyPlanPdf } from '../pdfPlanParser';
import { ErrorBanner, InfoBanner } from '../components/StateBlocks';
import {
  AnimatedModal,
  AnimatedProgress,
  EASE_OUT,
  SPRING_SNAPPY,
  StaggerContainer,
  StaggerItem,
} from '../components/animate-ui/primitives';
import { PlanEditorView } from './PlanEditorView';
import { PrerequisiteBlueprint } from '../components/PrerequisiteBlueprint';
import { GlidePillTabs } from '../components/CreativeAcademicWidgets';

interface PendingPdfDiff {
  parsedPlan: PlanEntry[];
  parsedCurriculum: Curriculum;
  totalCreditsRequired: number;
  termDiffs: Array<{
    courseCode: string;
    courseName: string;
    currentTermLabel: string;
    pdfTermLabel: string;
  }>;
  onlyInPdfCount: number;
  onlyInPersonalCount: number;
}

export function RoadmapView() {
  const { i18n } = useTranslation();
  const isEn = i18n.language === 'en';
  const lang = isEn ? 'en' : 'vi';
  const { bundle, importStudyPlan } = usePlannerStore();

  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccess, setImportSuccess] = useState<string | null>(null);
  const [parsing, setParsing] = useState(false);
  const [draggingPdf, setDraggingPdf] = useState(false);
  const [editingPlan, setEditingPlan] = useState(false);
  const [roadmapTab, setRoadmapTab] = useState<'timeline' | 'blueprint'>('timeline');
  const [inspectedCourse, setInspectedCourse] = useState<RoadmapCourseSuggestion | null>(null);
  const [pendingPdfDiff, setPendingPdfDiff] = useState<PendingPdfDiff | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const columns = useMemo(
    () =>
      buildRoadmap({
        terms: bundle?.terms ?? [],
        plan: bundle?.plan ?? [],
        curriculum: bundle?.curriculum,
      }),
    [bundle?.terms, bundle?.plan, bundle?.curriculum]
  );

  const buildSmartMergedPlan = (existingPlan: PlanEntry[], pdfPlan: PlanEntry[]): PlanEntry[] => {
    const existingByCode = new Map<string, PlanEntry>();
    for (const p of existingPlan) {
      existingByCode.set(p.courseCode, p);
    }
    const merged: PlanEntry[] = [...existingPlan];
    for (const pdfEntry of pdfPlan) {
      if (!existingByCode.has(pdfEntry.courseCode)) {
        merged.push(pdfEntry);
      }
    }
    return merged;
  };

  const applyPdfResolution = async (mode: 'merge' | 'replace' | 'merge-and-edit') => {
    if (!pendingPdfDiff) return;
    const { parsedPlan, parsedCurriculum, totalCreditsRequired } = pendingPdfDiff;
    const existingPlan = bundle?.plan ?? [];
    const nextPlan =
      mode === 'replace' ? parsedPlan : buildSmartMergedPlan(existingPlan, parsedPlan);
    await importStudyPlan(nextPlan, parsedCurriculum);
    setPendingPdfDiff(null);
    setImportSuccess(
      mode === 'replace'
        ? isEn
          ? `Applied full advisor PDF study plan (${parsedPlan.length} courses, ${totalCreditsRequired} credits, with prerequisites).`
          : `Đã áp dụng toàn bộ lộ trình từ PDF cố vấn (${parsedPlan.length} học phần, ${totalCreditsRequired} TC, kèm môn tiên quyết).`
        : isEn
        ? `Smart merged: kept personal schedule and added missing courses & prerequisites from PDF (${nextPlan.length} courses, ${totalCreditsRequired} cr).`
        : `Đã gộp thông minh: giữ nguyên lịch cá nhân, bổ sung môn còn thiếu và tiên quyết từ PDF (${nextPlan.length} học phần, ${totalCreditsRequired} TC).`
    );
    if (mode === 'merge-and-edit') {
      setEditingPlan(true);
    }
  };

  const handlePdfFile = async (file: File) => {
    setImportError(null);
    setImportSuccess(null);
    setParsing(true);
    try {
      const cohortYear = bundle?.student?.cohort?.match(/\b(20\d{2})\b/)?.[1];
      const parsed = await parseStudyPlanPdf(file, cohortYear ? Number(cohortYear) : 2025);
      const existingPlan = bundle?.plan ?? [];

      if (existingPlan.length > 0) {
        const existingMap = new Map<string, PlanEntry>();
        for (const p of existingPlan) existingMap.set(p.courseCode, p);
        const pdfMap = new Map<string, PlanEntry>();
        for (const p of parsed.plan) pdfMap.set(p.courseCode, p);

        const termDiffs: PendingPdfDiff['termDiffs'] = [];
        let onlyInPdfCount = 0;
        let onlyInPersonalCount = 0;

        for (const pdfItem of parsed.plan) {
          const cur = existingMap.get(pdfItem.courseCode);
          if (!cur) {
            onlyInPdfCount++;
          } else if (cur.academicYear !== pdfItem.academicYear || cur.term !== pdfItem.term) {
            termDiffs.push({
              courseCode: pdfItem.courseCode,
              courseName: pdfItem.courseName,
              currentTermLabel: `HK${cur.term}, ${cur.academicYear}–${cur.academicYear + 1}`,
              pdfTermLabel: `HK${pdfItem.term}, ${pdfItem.academicYear}–${pdfItem.academicYear + 1}`,
            });
          }
        }
        for (const curItem of existingPlan) {
          if (!pdfMap.has(curItem.courseCode)) {
            onlyInPersonalCount++;
          }
        }

        if (termDiffs.length > 0 || onlyInPersonalCount > 0) {
          setPendingPdfDiff({
            parsedPlan: parsed.plan,
            parsedCurriculum: parsed.curriculum,
            totalCreditsRequired: parsed.totalCreditsRequired,
            termDiffs,
            onlyInPdfCount,
            onlyInPersonalCount,
          });
          return;
        }
      }

      await importStudyPlan(parsed.plan, parsed.curriculum);
      setImportSuccess(
        isEn
          ? `Imported advisor PDF study plan: ${parsed.plan.length} courses (${parsed.totalCreditsRequired} cr, with prerequisites).`
          : `Đã nhập kế hoạch học tập PDF: ${parsed.plan.length} học phần (${parsed.totalCreditsRequired} TC, kèm môn tiên quyết).`
      );
    } catch (err) {
      setImportError(
        err instanceof Error
          ? err.message
          : isEn
          ? 'Could not parse advisor PDF file.'
          : 'Không đọc được file PDF kế hoạch học tập.'
      );
    } finally {
      setParsing(false);
    }
  };

  const courseLookup = useMemo(() => {
    const map = new Map<string, { name: string; prerequisites?: string[]; corequisites?: string[] }>();
    for (const c of bundle?.curriculum?.courses ?? []) {
      map.set(c.code, { name: c.name, prerequisites: c.prerequisites, corequisites: c.corequisites });
    }
    return map;
  }, [bundle?.curriculum?.courses]);

  return (
    <AnimatePresence mode="wait" initial={false}>
      {editingPlan ? (
        <motion.div
          key="plan-editor"
          initial={{ opacity: 0, x: 18 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 14 }}
          transition={{ duration: 0.2, ease: EASE_OUT }}
        >
          <PlanEditorView
            initialPlan={bundle?.plan ?? []}
            terms={bundle?.terms ?? []}
            curriculum={bundle?.curriculum}
            onSave={async (nextPlan) => {
              await importStudyPlan(nextPlan, bundle?.curriculum);
            }}
            onBack={() => setEditingPlan(false)}
          />
        </motion.div>
      ) : (
        <motion.div
          key="roadmap-list"
          initial={{ opacity: 0, x: -14 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -10 }}
          transition={{ duration: 0.2, ease: EASE_OUT }}
          className="space-y-5"
        >
          {/* Header Row */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[18px] font-bold tracking-[-0.015em] text-[var(--text-primary)]">
                {isEn ? 'Upcoming Semester Roadmap' : 'Lộ trình các học kỳ tới'}
              </h2>
              <p className="mt-0.5 text-[13px] text-[var(--text-secondary)]">
                {isEn
                  ? '3 semesters per academic year • Prerequisite & corequisite verification'
                  : 'Sắp xếp theo chu kỳ 3 học kỳ/năm • Kiểm tra học phần tiên quyết và song hành'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <GlidePillTabs
                groupId="roadmap-mode-tabs"
                ariaLabel="Chế độ xem Kế hoạch học tập"
                value={roadmapTab}
                onChange={setRoadmapTab}
                options={[
                  {
                    id: 'timeline',
                    label: isEn ? 'Semester Timeline' : 'Lộ trình theo kỳ',
                    icon: <List className="h-3.5 w-3.5" strokeWidth={1.8} />,
                  },
                  {
                    id: 'blueprint',
                    label: isEn ? 'Prerequisite Blueprint' : 'Bản đồ tiên quyết',
                    icon: <Network className="h-3.5 w-3.5" strokeWidth={1.8} />,
                  },
                ]}
              />

              <button
                type="button"
                onClick={() => setEditingPlan(true)}
                className="inline-flex h-10 items-center gap-2 rounded-[11px] px-4 text-[13px] font-semibold text-white transition-opacity hover:opacity-95"
                style={{
                  background: 'var(--btn-primary-bg)',
                  boxShadow: 'var(--btn-primary-shadow)',
                }}
              >
                <SlidersHorizontal className="h-4 w-4" strokeWidth={1.8} />
                {isEn ? 'Edit Study Plan (Kanban)' : 'Điều chỉnh kế hoạch học tập'}
              </button>
            </div>

            <input
              ref={fileRef}
              type="file"
              accept=".pdf,application/pdf"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handlePdfFile(f);
                e.target.value = '';
              }}
            />
          </div>

          {/* Drag-and-drop Advisor PDF Dropzone */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => !parsing && fileRef.current?.click()}
            onKeyDown={(e) => {
              if ((e.key === 'Enter' || e.key === ' ') && !parsing) {
                e.preventDefault();
                fileRef.current?.click();
              }
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setDraggingPdf(true);
            }}
            onDragLeave={() => setDraggingPdf(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDraggingPdf(false);
              const f = e.dataTransfer.files?.[0];
              if (f && f.name.toLowerCase().endsWith('.pdf')) {
                handlePdfFile(f);
              } else if (f) {
                setImportError(
                  isEn
                    ? 'Only .pdf study plan files are supported.'
                    : 'Chỉ hỗ trợ file kế hoạch học tập định dạng .pdf.'
                );
              }
            }}
            className="flex cursor-pointer flex-wrap items-center justify-between gap-3 rounded-[18px] border border-dashed px-5 py-4 transition-colors hover:border-[var(--accent)]"
            style={{
              backgroundColor: draggingPdf ? 'var(--accent-subtle)' : 'var(--bg-card)',
              borderColor: draggingPdf ? 'var(--accent)' : 'var(--hairline-strong)',
              boxShadow: 'var(--shadow-xs)',
            }}
          >
            <div className="flex items-center gap-3.5">
              <motion.div
                animate={draggingPdf ? { y: [-2, 2, -2], scale: 1.05 } : { y: 0, scale: 1 }}
                transition={draggingPdf ? { duration: 0.7, repeat: Infinity } : SPRING_SNAPPY}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[11px]"
                style={{
                  backgroundColor: bundle?.curriculum ? 'var(--positive-soft)' : 'var(--accent-subtle)',
                  color: bundle?.curriculum ? 'var(--positive)' : 'var(--accent)',
                }}
              >
                {bundle?.curriculum ? (
                  <FileText className="h-4.5 w-4.5" strokeWidth={1.8} />
                ) : (
                  <Upload className="h-4.5 w-4.5" strokeWidth={1.8} />
                )}
              </motion.div>
              <div>
                <div className="text-[14px] font-bold text-[var(--text-primary)]">
                  {parsing
                    ? isEn
                      ? 'Parsing advisor PDF study plan...'
                      : 'Đang đọc file PDF kế hoạch học tập...'
                    : bundle?.curriculum
                    ? isEn
                      ? `Advisor PDF loaded (${bundle.curriculum.totalCreditsRequired} credits • prerequisites active)`
                      : `Đã nạp PDF cố vấn học tập (${bundle.curriculum.totalCreditsRequired} TC • đã kích hoạt kiểm tra tiên quyết)`
                    : isEn
                    ? 'Drop your Advisor Study Plan PDF here'
                    : 'Kéo thả file PDF kế hoạch học tập của cố vấn vào đây'}
                </div>
                <div className="mt-0.5 text-[12.5px] text-[var(--text-muted)]">
                  {isEn
                    ? 'Or click to browse .pdf — automatically extracts semesters, credits, and prerequisites'
                    : 'Hoặc bấm để chọn file .pdf — tự trích xuất học kỳ, tín chỉ và môn tiên quyết'}
                </div>
              </div>
            </div>
            <span
              className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border px-3.5 text-[12.5px] font-semibold text-[var(--text-primary)]"
              style={{ backgroundColor: 'var(--bg-card-subtle)', borderColor: 'var(--hairline-strong)' }}
            >
              <Upload className="h-3.5 w-3.5 text-[var(--accent)]" strokeWidth={1.8} />
              {isEn ? 'Import PDF' : 'Nhập kế hoạch học tập'}
            </span>
          </div>

          {!bundle?.curriculum ? (
            <InfoBanner>
              {isEn ? (
                <>
                  Prerequisite data not loaded yet. Import your advisor <strong>Study Plan PDF</strong> above to unlock full registration eligibility checks.
                </>
              ) : (
                <>
                  Chưa có dữ liệu môn tiên quyết/song hành. Bấm <strong>Nhập kế hoạch học tập</strong> (file PDF của cố vấn) để hiển thị đầy đủ điều kiện đăng ký.
                </>
              )}
            </InfoBanner>
          ) : null}

          {importError ? <ErrorBanner message={importError} /> : null}
          {importSuccess ? (
            <div
              className="rounded-[14px] border px-4 py-3 text-[13px] font-medium"
              style={{
                backgroundColor: 'var(--positive-soft)',
                borderColor: 'var(--positive-border)',
                color: 'var(--positive)',
              }}
            >
              {importSuccess}
            </div>
          ) : null}

          {/* [A1] Prerequisite Blueprint OR Vertical Semester Timeline Cards */}
          {roadmapTab === 'blueprint' ? (
            <PrerequisiteBlueprint
              plan={bundle?.plan ?? []}
              terms={bundle?.terms ?? []}
              curriculum={bundle?.curriculum}
            />
          ) : columns.length === 0 ? (
            <div
              className="rounded-[18px] border p-7 text-[13.5px] text-[var(--text-secondary)]"
              style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline)' }}
            >
              {isEn
                ? 'All planned courses in your study plan have been completed or are currently in progress.'
                : 'Không còn học phần chưa học trong kế hoạch học tập hiện tại.'}
            </div>
          ) : (
            <StaggerContainer className="space-y-4">
              {columns.map((col) => {
                const maxCr = col.maxCredits || 20;
                const loadPct = Math.min(100, Math.round((col.totalCredits / maxCr) * 100));
                const overLimit = col.totalCredits > maxCr;

                return (
                  <StaggerItem
                    key={col.termKey}
                    className="overflow-hidden rounded-[18px] border"
                    style={{
                      backgroundColor: 'var(--bg-card)',
                      borderColor: 'var(--hairline)',
                      boxShadow: 'var(--shadow-sm)',
                    }}
                  >
                    {/* Semester Header with Credit Load Bar */}
                    <div
                      className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3.5"
                      style={{ borderColor: 'var(--hairline)', backgroundColor: 'var(--bg-card-subtle)' }}
                    >
                      <div className="flex items-center gap-2.5">
                        <h3 className="text-[15px] font-bold tracking-[-0.01em] text-[var(--text-primary)]">
                          {formatTermLabel(col.termRef, lang)}
                        </h3>
                        <span className="font-mono-num text-[12px] text-[var(--text-muted)]">
                          • {col.courses.length} {isEn ? 'courses' : 'học phần'}
                        </span>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="hidden w-24 sm:block">
                          <AnimatedProgress
                            percent={loadPct}
                            height={8}
                            delay={0.05}
                            color={
                              overLimit
                                ? 'var(--negative)'
                                : col.creditStatus === 'ok'
                                ? 'var(--accent)'
                                : 'var(--warning)'
                            }
                            ariaLabel={formatTermLabel(col.termRef, lang)}
                          />
                        </div>
                        <span
                          className="font-mono-num rounded-full border px-2.5 py-0.5 text-[12px] font-bold"
                          style={
                            overLimit
                              ? {
                                  backgroundColor: 'var(--negative-soft)',
                                  borderColor: 'var(--negative-border)',
                                  color: 'var(--negative)',
                                }
                              : col.creditStatus === 'ok'
                              ? {
                                  backgroundColor: 'var(--accent-subtle)',
                                  borderColor: 'var(--accent-border)',
                                  color: 'var(--accent)',
                                }
                              : {
                                  backgroundColor: 'var(--warning-soft)',
                                  borderColor: 'var(--warning-border)',
                                  color: 'var(--warning)',
                                }
                          }
                        >
                          {col.totalCredits}
                          {col.maxCredits ? ` / ${col.minCredits ?? 12}–${col.maxCredits}` : ''} TC
                        </span>
                      </div>
                    </div>

                    {/* Mobile Compact Cards (< 768px) */}
                    <div className="divide-y md:hidden" style={{ borderColor: 'var(--hairline)' }}>
                      {col.courses.map((c) => (
                        <div key={`mob-${c.courseCode}`} className="p-4 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono-num text-[12.5px] font-bold text-[var(--accent)]">
                              {c.courseCode}
                            </span>
                            <span className="font-mono-num text-[12px] font-semibold text-[var(--text-secondary)]">
                              {c.credits} TC
                            </span>
                          </div>
                          <div className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                            {c.courseName}
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                            <span className="text-[11.5px] text-[var(--text-muted)]">{c.reasonLabel}</span>
                            <button
                              type="button"
                              onClick={() => setInspectedCourse(c)}
                              className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11.5px] font-semibold"
                              style={
                                c.eligibility.status === 'eligible'
                                  ? {
                                      backgroundColor: 'var(--positive-soft)',
                                      borderColor: 'var(--positive-border)',
                                      color: 'var(--positive)',
                                    }
                                  : c.eligibility.status === 'missing-prereq'
                                  ? {
                                      backgroundColor: 'var(--negative-soft)',
                                      borderColor: 'var(--negative-border)',
                                      color: 'var(--negative)',
                                    }
                                  : {
                                      backgroundColor: 'var(--bg-raised)',
                                      borderColor: 'var(--hairline)',
                                      color: 'var(--text-muted)',
                                    }
                              }
                            >
                              {c.eligibility.status === 'eligible' ? (
                                <>
                                  <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.8} />
                                  <span>{isEn ? 'Eligible' : 'Đủ điều kiện'}</span>
                                </>
                              ) : c.eligibility.status === 'missing-prereq' ? (
                                <>
                                  <AlertTriangle className="h-3.5 w-3.5" strokeWidth={1.8} />
                                  <span className="font-mono-num">
                                    {isEn ? 'Need:' : 'Thiếu:'} {c.eligibility.missingPrereqs.join(', ')}
                                  </span>
                                </>
                              ) : (
                                <>
                                  <HelpCircle className="h-3.5 w-3.5" strokeWidth={1.8} />
                                  <span>{isEn ? 'Unknown' : 'Chưa rõ'}</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Desktop Table (>= 768px) */}
                    <div className="hidden overflow-x-auto md:block">
                      <table className="w-full text-[13px]">
                        <thead>
                          <tr
                            className="border-b text-[12px] text-[var(--text-muted)]"
                            style={{ borderColor: 'var(--hairline)' }}
                          >
                            <th className="w-[114px] px-5 py-2.5 text-left font-semibold">
                              {isEn ? 'Code' : 'Mã HP'}
                            </th>
                            <th className="px-3 py-2.5 text-left font-semibold">
                              {isEn ? 'Course Name' : 'Tên học phần'}
                            </th>
                            <th className="w-[78px] px-3 py-2.5 text-right font-semibold">
                              {isEn ? 'Credits' : 'Tín chỉ'}
                            </th>
                            <th className="w-[155px] px-3 py-2.5 text-left font-semibold">
                              {isEn ? 'Source' : 'Nguồn'}
                            </th>
                            <th className="w-[230px] px-5 py-2.5 text-right font-semibold">
                              {isEn ? 'Eligibility' : 'Điều kiện đăng ký'}
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {col.courses.map((c) => (
                            <tr
                              key={c.courseCode}
                              className="border-b transition-colors last:border-b-0 hover:bg-[var(--bg-card-subtle)]"
                              style={{ borderColor: 'var(--hairline)' }}
                            >
                              <td className="font-mono-num px-5 py-3 font-bold text-[var(--text-primary)]">
                                {c.courseCode}
                              </td>
                              <td className="px-3 py-3 font-medium text-[var(--text-primary)]">{c.courseName}</td>
                              <td className="font-mono-num px-3 py-3 text-right font-semibold text-[var(--text-secondary)]">
                                {c.credits}
                              </td>
                              <td className="px-3 py-3 text-[12px] text-[var(--text-muted)]">{c.reasonLabel}</td>
                              <td className="px-5 py-3 text-right">
                                <button
                                  type="button"
                                  onClick={() => setInspectedCourse(c)}
                                  className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[12px] font-semibold transition-colors"
                                  style={
                                    c.eligibility.status === 'eligible'
                                      ? {
                                          backgroundColor: 'var(--positive-soft)',
                                          borderColor: 'var(--positive-border)',
                                          color: 'var(--positive)',
                                        }
                                      : c.eligibility.status === 'missing-prereq'
                                      ? {
                                          backgroundColor: 'var(--negative-soft)',
                                          borderColor: 'var(--negative-border)',
                                          color: 'var(--negative)',
                                        }
                                      : c.eligibility.status === 'missing-coreq'
                                      ? {
                                          backgroundColor: 'var(--warning-soft)',
                                          borderColor: 'var(--warning-border)',
                                          color: 'var(--warning)',
                                        }
                                      : {
                                          backgroundColor: 'var(--bg-raised)',
                                          borderColor: 'var(--hairline)',
                                          color: 'var(--text-muted)',
                                        }
                                  }
                                >
                                  {c.eligibility.status === 'eligible' ? (
                                    <>
                                      <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.8} />
                                      <span>{isEn ? 'Eligible' : 'Đủ điều kiện'}</span>
                                    </>
                                  ) : c.eligibility.status === 'missing-prereq' ? (
                                    <>
                                      <AlertTriangle className="h-3.5 w-3.5" strokeWidth={1.8} />
                                      <span className="font-mono-num">
                                        {isEn ? 'Need:' : 'Thiếu:'} {c.eligibility.missingPrereqs.join(', ')}
                                      </span>
                                    </>
                                  ) : c.eligibility.status === 'missing-coreq' ? (
                                    <>
                                      <AlertTriangle className="h-3.5 w-3.5" strokeWidth={1.8} />
                                      <span className="font-mono-num">
                                        {isEn ? 'Coreq:' : 'Song hành:'} {c.eligibility.missingCoreqs.join(', ')}
                                      </span>
                                    </>
                                  ) : (
                                    <>
                                      <HelpCircle className="h-3.5 w-3.5" strokeWidth={1.7} />
                                      <span>{isEn ? 'No PDF prereq' : 'Chưa rõ tiên quyết'}</span>
                                    </>
                                  )}
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </StaggerItem>
                );
              })}
            </StaggerContainer>
          )}

          {/* Prerequisite Inspector Modal */}
          <AnimatedModal
            open={Boolean(inspectedCourse)}
            onClose={() => setInspectedCourse(null)}
            ariaLabel={isEn ? 'Course prerequisite details' : 'Chi tiết điều kiện đăng ký'}
            maxWidth={450}
          >
            {inspectedCourse ? (
              <>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="font-mono-num text-[12px] font-bold text-[var(--accent)]">
                      {inspectedCourse.courseCode}
                    </span>
                    <h3 className="text-[16px] font-bold text-[var(--text-primary)]">
                      {inspectedCourse.courseName}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setInspectedCourse(null)}
                    aria-label={isEn ? 'Close' : 'Đóng'}
                    className="rounded-[8px] p-1 text-[var(--text-muted)] hover:bg-[var(--bg-raised)]"
                  >
                    <X className="h-4 w-4" strokeWidth={1.7} />
                  </button>
                </div>

                <div className="mt-4 space-y-3.5 text-[13px]">
                  {inspectedCourse.eligibility.status === 'unknown' ? (
                    <p className="leading-relaxed text-[var(--text-secondary)]">
                      {isEn
                        ? 'Import your advisor PDF study plan to view official prerequisite and corequisite chains for this course.'
                        : 'Học phần này chưa có dữ liệu tiên quyết trong khung hiện tại. Hãy nhập file PDF kế hoạch học tập của cố vấn để xem đầy đủ.'}
                    </p>
                  ) : (
                    <>
                      <div>
                        <div className="text-[12px] font-semibold text-[var(--text-muted)]">
                          {isEn ? 'Prerequisites' : 'Học phần tiên quyết'}
                        </div>
                        {(courseLookup.get(inspectedCourse.courseCode)?.prerequisites?.length ?? 0) === 0 ? (
                          <p className="mt-1 text-[var(--text-secondary)]">
                            {isEn ? 'None required' : 'Không yêu cầu môn tiên quyết'}
                          </p>
                        ) : (
                          <ul className="mt-1.5 space-y-1.5">
                            {courseLookup.get(inspectedCourse.courseCode)!.prerequisites!.map((pre) => {
                              const missing = inspectedCourse.eligibility.missingPrereqs.includes(pre);
                              const inProg = inspectedCourse.eligibility.inProgressPrereqs.includes(pre);
                              return (
                                <li
                                  key={pre}
                                  className="flex items-center justify-between gap-2 rounded-[9px] border px-3 py-1.5"
                                  style={{ borderColor: 'var(--hairline)', backgroundColor: 'var(--bg-card-subtle)' }}
                                >
                                  <span className="font-mono-num text-[var(--text-primary)]">
                                    <strong>{pre}</strong>{' '}
                                    {courseLookup.get(pre)?.name ? `— ${courseLookup.get(pre)!.name}` : ''}
                                  </span>
                                  <span
                                    className="shrink-0 text-[12px] font-semibold"
                                    style={{
                                      color: missing
                                        ? 'var(--negative)'
                                        : inProg
                                        ? 'var(--warning)'
                                        : 'var(--positive)',
                                    }}
                                  >
                                    {missing
                                      ? isEn
                                        ? 'Missing'
                                        : 'Chưa đạt'
                                      : inProg
                                      ? isEn
                                        ? 'In progress'
                                        : 'Đang học'
                                      : isEn
                                      ? 'Passed'
                                      : 'Đã đạt'}
                                  </span>
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </div>

                      <div>
                        <div className="text-[12px] font-semibold text-[var(--text-muted)]">
                          {isEn ? 'Corequisites' : 'Học phần song hành'}
                        </div>
                        {(courseLookup.get(inspectedCourse.courseCode)?.corequisites?.length ?? 0) === 0 ? (
                          <p className="mt-1 text-[var(--text-secondary)]">
                            {isEn ? 'None required' : 'Không yêu cầu môn song hành'}
                          </p>
                        ) : (
                          <ul className="mt-1.5 space-y-1.5">
                            {courseLookup.get(inspectedCourse.courseCode)!.corequisites!.map((co) => {
                              const missing = inspectedCourse.eligibility.missingCoreqs.includes(co);
                              return (
                                <li
                                  key={co}
                                  className="flex items-center justify-between rounded-[9px] border px-3 py-1.5"
                                  style={{ borderColor: 'var(--hairline)', backgroundColor: 'var(--bg-card-subtle)' }}
                                >
                                  <span className="font-mono-num text-[var(--text-primary)]">
                                    <strong>{co}</strong>{' '}
                                    {courseLookup.get(co)?.name ? `— ${courseLookup.get(co)!.name}` : ''}
                                  </span>
                                  <span
                                    className="text-[12px] font-semibold"
                                    style={{ color: missing ? 'var(--warning)' : 'var(--positive)' }}
                                  >
                                    {missing
                                      ? isEn
                                        ? 'Not in same term'
                                        : 'Chưa chọn cùng kỳ'
                                      : isEn
                                      ? 'Valid'
                                      : 'Hợp lệ'}
                                  </span>
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </>
            ) : null}
          </AnimatedModal>

          {/* PDF vs Personal KHHT Diff Confirmation Modal */}
          <AnimatedModal
            open={Boolean(pendingPdfDiff)}
            onClose={() => setPendingPdfDiff(null)}
            ariaLabel="Confirm PDF study plan merge"
            maxWidth={560}
          >
            {pendingPdfDiff ? (
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-[16.5px] font-bold text-[var(--text-primary)]">
                      {isEn
                        ? 'Differences Detected vs Current Study Plan'
                        : 'Phát hiện khác biệt với KHHT hiện tại'}
                    </h3>
                    <p className="mt-0.5 text-[12.5px] text-[var(--text-secondary)]">
                      {isEn
                        ? 'Your personal study plan differs slightly from the advisor PDF. Choose how to apply:'
                        : 'Kế hoạch học tập cá nhân của bạn có một số điểm khác với file PDF của cố vấn. Hãy chọn cách áp dụng:'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPendingPdfDiff(null)}
                    aria-label="Close"
                    className="rounded-[8px] p-1 text-[var(--text-muted)] hover:bg-[var(--bg-raised)]"
                  >
                    <X className="h-4 w-4" strokeWidth={1.7} />
                  </button>
                </div>

                <div className="flex flex-wrap gap-2 text-[12px]">
                  {pendingPdfDiff.termDiffs.length > 0 ? (
                    <span
                      className="font-mono-num rounded-full border px-2.5 py-0.5 font-semibold"
                      style={{
                        backgroundColor: 'var(--warning-soft)',
                        borderColor: 'var(--warning-border)',
                        color: 'var(--warning)',
                      }}
                    >
                      {pendingPdfDiff.termDiffs.length} {isEn ? 'courses in different term' : 'môn khác học kỳ'}
                    </span>
                  ) : null}
                  {pendingPdfDiff.onlyInPdfCount > 0 ? (
                    <span
                      className="font-mono-num rounded-full border px-2.5 py-0.5 font-semibold"
                      style={{
                        backgroundColor: 'var(--accent-subtle)',
                        borderColor: 'var(--accent-border)',
                        color: 'var(--accent)',
                      }}
                    >
                      +{pendingPdfDiff.onlyInPdfCount} {isEn ? 'new from PDF' : 'môn mới từ PDF'}
                    </span>
                  ) : null}
                  {pendingPdfDiff.onlyInPersonalCount > 0 ? (
                    <span
                      className="font-mono-num rounded-full border px-2.5 py-0.5 font-semibold"
                      style={{
                        backgroundColor: 'var(--bg-raised)',
                        borderColor: 'var(--hairline-strong)',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      {pendingPdfDiff.onlyInPersonalCount} {isEn ? 'personal-only' : 'môn riêng cá nhân'}
                    </span>
                  ) : null}
                </div>

                {pendingPdfDiff.termDiffs.length > 0 ? (
                  <div
                    className="max-h-[190px] overflow-y-auto rounded-[12px] border p-3 text-[12px]"
                    style={{ backgroundColor: 'var(--bg-card-subtle)', borderColor: 'var(--hairline)' }}
                  >
                    <ul className="space-y-1.5">
                      {pendingPdfDiff.termDiffs.slice(0, 8).map((d) => (
                        <li key={d.courseCode} className="flex items-center justify-between gap-2">
                          <span className="truncate text-[var(--text-primary)]">
                            <strong className="font-mono-num">{d.courseCode}</strong> • {d.courseName}
                          </span>
                          <span className="font-mono-num shrink-0 text-[11px] text-[var(--text-muted)]">
                            {d.currentTermLabel} → <strong className="text-[var(--accent)]">{d.pdfTermLabel}</strong>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                <div className="flex flex-col gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => applyPdfResolution('merge')}
                    className="flex h-10 w-full items-center justify-center rounded-[10px] px-4 text-[13px] font-semibold text-white"
                    style={{ background: 'var(--btn-primary-bg)', boxShadow: 'var(--btn-primary-shadow)' }}
                  >
                    {isEn
                      ? 'Smart Merge (Keep personal schedule + add PDF prerequisites)'
                      : 'Gộp thông minh (Giữ lịch cá nhân + bổ sung môn & tiên quyết từ PDF)'}
                  </button>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => applyPdfResolution('merge-and-edit')}
                      className="flex h-9.5 items-center justify-center rounded-[10px] border px-3 text-[12.5px] font-semibold text-[var(--accent)] hover:bg-[var(--accent-subtle)]"
                      style={{ borderColor: 'var(--accent-border)', backgroundColor: 'var(--bg-card)' }}
                    >
                      {isEn ? 'Merge & Open Kanban' : 'Gộp & mở trang Điều chỉnh'}
                    </button>
                    <button
                      type="button"
                      onClick={() => applyPdfResolution('replace')}
                      className="flex h-9.5 items-center justify-center rounded-[10px] border px-3 text-[12.5px] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-raised)]"
                      style={{ borderColor: 'var(--hairline-strong)', backgroundColor: 'var(--bg-card)' }}
                    >
                      {isEn ? 'Replace All with Advisor PDF' : 'Áp dụng toàn bộ theo PDF cố vấn'}
                    </button>
                  </div>
                </div>
              </div>
            ) : null}
          </AnimatedModal>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
