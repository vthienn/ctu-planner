import { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, CheckCircle2, HelpCircle, SlidersHorizontal, Upload, X } from 'lucide-react';
import { buildRoadmap, type RoadmapCourseSuggestion } from '@ctu-planner/domain';
import { formatTermLabel, type Curriculum, type PlanEntry } from '@ctu-planner/schema';
import { usePlannerStore } from '../store';
import { parseStudyPlanPdf } from '../pdfPlanParser';
import { ErrorBanner, InfoBanner } from '../components/StateBlocks';
import {
  AnimatedModal,
  EASE_OUT,
  SPRING_SNAPPY,
  StaggerContainer,
  StaggerItem,
} from '../components/animate-ui/primitives';
import { emitParticlesAroundElement } from '../components/animate-ui/particles';
import { BorderBeam, SpotlightCard, useActionFeedback } from '../components/animate-ui/effects';
import { PlanEditorView } from './PlanEditorView';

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
  const { bundle, importStudyPlan } = usePlannerStore();
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccess, setImportSuccess] = useState<string | null>(null);
  const [parsing, setParsing] = useState(false);
  const [draggingPdf, setDraggingPdf] = useState(false);
  const [editingPlan, setEditingPlan] = useState(false);
  const [inspectedCourse, setInspectedCourse] = useState<RoadmapCourseSuggestion | null>(null);
  const [pendingPdfDiff, setPendingPdfDiff] = useState<PendingPdfDiff | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const dropzoneRef = useRef<HTMLDivElement>(null);
  const pdfFeedback = useActionFeedback();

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
        ? `Đã áp dụng toàn bộ lộ trình từ PDF cố vấn (${parsedPlan.length} học phần, ${totalCreditsRequired} TC, kèm môn tiên quyết).`
        : `Đã gộp thông minh: giữ nguyên lịch cá nhân, bổ sung môn còn thiếu và tiên quyết từ PDF (${nextPlan.length} học phần, ${totalCreditsRequired} TC).`
    );
    pdfFeedback.triggerDone();
    emitParticlesAroundElement(dropzoneRef.current, 'success');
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
        `Đã nhập kế hoạch học tập PDF: ${parsed.plan.length} học phần (${parsed.totalCreditsRequired} TC, kèm môn tiên quyết).`
      );
      pdfFeedback.triggerDone();
      emitParticlesAroundElement(dropzoneRef.current, 'success');
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : 'Không đọc được file PDF kế hoạch học tập.'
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
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 16 }}
          transition={{ duration: 0.22, ease: EASE_OUT }}
        >
          <PlanEditorView
            initialPlan={bundle?.plan ?? []}
            terms={bundle?.terms ?? []}
            onSave={async (nextPlan) => {
              await importStudyPlan(nextPlan, bundle?.curriculum);
            }}
            onBack={() => setEditingPlan(false)}
          />
        </motion.div>
      ) : (
        <motion.div
          key="roadmap-list"
          initial={{ opacity: 0, x: -16 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -12 }}
          transition={{ duration: 0.22, ease: EASE_OUT }}
          className="space-y-5"
        >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[18px] font-medium text-[var(--text-primary)]">Lộ trình các học kỳ tới</h2>
          <p className="text-[13px] text-[var(--text-secondary)]">
            Sắp xếp theo từng học kỳ (3 học kỳ/năm), kiểm tra học phần tiên quyết và song hành
          </p>
        </div>

        <button
          type="button"
          onClick={() => setEditingPlan(true)}
          className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border px-3.5 text-[13px] font-medium text-[var(--text-primary)]"
          style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline-strong)' }}
        >
          <SlidersHorizontal className="h-4 w-4 text-[var(--text-secondary)]" strokeWidth={1.5} />
          Điều chỉnh kế hoạch học tập
        </button>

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

      {/* Drag-and-drop PDF upload zone */}
      <SpotlightCard className="rounded-[12px]">
      <div
        ref={dropzoneRef}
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
            setImportError('Chỉ hỗ trợ file kế hoạch học tập định dạng .pdf.');
          }
        }}
        className="relative flex cursor-pointer flex-wrap items-center justify-between gap-3 overflow-hidden rounded-[12px] border border-dashed px-5 py-4 transition-colors"
        style={{
          backgroundColor: draggingPdf ? 'var(--accent-soft)' : 'var(--bg-card)',
          borderColor: draggingPdf ? 'var(--accent)' : 'var(--hairline-strong)',
        }}
      >
        <BorderBeam triggerKey={pdfFeedback.doneKey} color="var(--positive)" softWash radius={12} />
        <div className="flex items-center gap-3">
          <motion.div
            animate={draggingPdf ? { y: [-2, 2, -2], scale: 1.06 } : { y: 0, scale: 1 }}
            transition={draggingPdf ? { duration: 0.7, repeat: Infinity } : SPRING_SNAPPY}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px]"
            style={{ backgroundColor: draggingPdf ? 'var(--accent-soft)' : 'var(--bg-raised)' }}
          >
            <Upload
              className="h-4 w-4"
              style={{ color: draggingPdf ? 'var(--accent)' : 'var(--text-secondary)' }}
              strokeWidth={1.5}
            />
          </motion.div>
          <div>
            <div className="text-[14px] font-medium text-[var(--text-primary)]">
              {parsing ? 'Đang đọc file kế hoạch học tập' : 'Kéo thả file PDF kế hoạch học tập vào đây'}
            </div>
            <div className="text-[12px] text-[var(--text-muted)]">
              Hoặc bấm để chọn file .pdf từ cố vấn học tập (tự trích xuất học kỳ, tín chỉ và môn tiên quyết)
            </div>
          </div>
        </div>
        <span
          className="inline-flex h-8 items-center rounded-[8px] border px-3 text-[12px] font-medium text-[var(--text-primary)]"
          style={{ backgroundColor: 'var(--bg-page)', borderColor: 'var(--hairline-strong)' }}
        >
          Nhập kế hoạch học tập
        </span>
      </div>
      </SpotlightCard>

      {!bundle?.curriculum ? (
        <InfoBanner>
          Chưa có dữ liệu môn tiên quyết/song hành. Bấm <strong>Nhập kế hoạch học tập</strong> (file PDF của cố vấn) để hiển thị đầy đủ điều kiện đăng ký.
        </InfoBanner>
      ) : null}

      {importError ? <ErrorBanner message={importError} /> : null}
      {importSuccess ? (
        <div
          className="rounded-[12px] border px-4 py-2.5 text-[13px]"
          style={{ backgroundColor: 'var(--positive-soft)', borderColor: 'var(--positive)', color: 'var(--positive)' }}
        >
          {importSuccess}
        </div>
      ) : null}

      {/* Vertical semester tables (no horizontal scrolling) */}
      {columns.length === 0 ? (
        <div
          className="rounded-[12px] border p-6 text-[13px] text-[var(--text-secondary)]"
          style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline)' }}
        >
          Không còn học phần chưa học trong kế hoạch học tập hiện tại.
        </div>
      ) : (
        <StaggerContainer className="space-y-4">
          {columns.map((col) => (
            <StaggerItem
              key={col.termKey}
              className="overflow-hidden rounded-[12px] border"
              style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline)' }}
            >
              <div
                className="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-3"
                style={{ borderColor: 'var(--hairline)', backgroundColor: 'var(--bg-page)' }}
              >
                <h3 className="text-[14px] font-medium text-[var(--text-primary)]">
                  {formatTermLabel(col.termRef)}
                </h3>
                <span
                  className="font-mono-num rounded-[6px] px-2.5 py-0.5 text-[12px] font-medium"
                  style={
                    col.creditStatus === 'ok'
                      ? { backgroundColor: 'var(--bg-raised)', color: 'var(--text-primary)' }
                      : { backgroundColor: 'var(--warning-soft)', color: 'var(--warning)' }
                  }
                >
                  {col.totalCredits}
                  {col.maxCredits ? ` / ${col.minCredits ?? 12}–${col.maxCredits}` : ''} TC
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-[13px]">
                  <thead>
                    <tr
                      className="border-b text-[12px] text-[var(--text-muted)]"
                      style={{ borderColor: 'var(--hairline)' }}
                    >
                      <th className="w-[110px] px-5 py-2 text-left font-normal">Mã HP</th>
                      <th className="px-3 py-2 text-left font-normal">Tên học phần</th>
                      <th className="w-[70px] px-3 py-2 text-right font-normal">Tín chỉ</th>
                      <th className="w-[150px] px-3 py-2 text-left font-normal">Nguồn</th>
                      <th className="w-[220px] px-5 py-2 text-right font-normal">Điều kiện đăng ký</th>
                    </tr>
                  </thead>
                  <tbody>
                    {col.courses.map((c) => (
                      <tr
                        key={c.courseCode}
                        className="border-b last:border-b-0 hover:bg-[var(--bg-raised)]"
                        style={{ borderColor: 'var(--hairline)' }}
                      >
                        <td className="font-mono-num px-5 py-2.5 font-medium text-[var(--text-primary)]">
                          {c.courseCode}
                        </td>
                        <td className="px-3 py-2.5 text-[var(--text-primary)]">{c.courseName}</td>
                        <td className="font-mono-num px-3 py-2.5 text-right text-[var(--text-secondary)]">
                          {c.credits}
                        </td>
                        <td className="px-3 py-2.5 text-[12px] text-[var(--text-muted)]">{c.reasonLabel}</td>
                        <td className="px-5 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => setInspectedCourse(c)}
                            className="inline-flex items-center gap-1.5 rounded-[6px] px-2 py-1 text-[12px] transition-colors hover:bg-[var(--bg-page)]"
                            style={{
                              color:
                                c.eligibility.status === 'eligible'
                                  ? 'var(--positive)'
                                  : c.eligibility.status === 'missing-prereq'
                                  ? 'var(--negative)'
                                  : c.eligibility.status === 'missing-coreq'
                                  ? 'var(--warning)'
                                  : 'var(--text-muted)',
                            }}
                          >
                            {c.eligibility.status === 'eligible' ? (
                              <>
                                <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                                <span>Đủ điều kiện</span>
                              </>
                            ) : c.eligibility.status === 'missing-prereq' ? (
                              <>
                                <AlertTriangle className="h-3.5 w-3.5" strokeWidth={1.5} />
                                <span className="font-mono-num">Thiếu: {c.eligibility.missingPrereqs.join(', ')}</span>
                              </>
                            ) : c.eligibility.status === 'missing-coreq' ? (
                              <>
                                <AlertTriangle className="h-3.5 w-3.5" strokeWidth={1.5} />
                                <span className="font-mono-num">Song hành: {c.eligibility.missingCoreqs.join(', ')}</span>
                              </>
                            ) : (
                              <>
                                <HelpCircle className="h-3.5 w-3.5" strokeWidth={1.5} />
                                <span>Không rõ tiên quyết</span>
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
          ))}
        </StaggerContainer>
      )}

      {/* Prerequisite / corequisite inspector spring modal */}
      <AnimatedModal
        open={Boolean(inspectedCourse)}
        onClose={() => setInspectedCourse(null)}
        ariaLabel="Chi tiết điều kiện đăng ký"
        maxWidth={440}
      >
        {inspectedCourse ? (
          <>
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="font-mono-num text-[12px] text-[var(--text-muted)]">
                  {inspectedCourse.courseCode}
                </span>
                <h3 className="text-[16px] font-medium text-[var(--text-primary)]">
                  {inspectedCourse.courseName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInspectedCourse(null)}
                aria-label="Đóng"
                className="rounded-[8px] p-1 text-[var(--text-muted)] hover:bg-[var(--bg-raised)]"
              >
                <X className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-[13px]">
              {inspectedCourse.eligibility.status === 'unknown' ? (
                <p className="text-[var(--text-secondary)]">
                  Học phần này chưa có dữ liệu tiên quyết/song hành trong khung CTĐT hiện tại. Hãy bấm{' '}
                  <strong>Nhập kế hoạch học tập</strong> (file PDF của cố vấn) để cập nhật danh sách tiên quyết.
                </p>
              ) : (
                <>
                  <div>
                    <div className="text-[12px] text-[var(--text-muted)]">Học phần tiên quyết</div>
                    {(courseLookup.get(inspectedCourse.courseCode)?.prerequisites?.length ?? 0) === 0 ? (
                      <p className="mt-1 text-[var(--text-secondary)]">Không yêu cầu môn tiên quyết</p>
                    ) : (
                      <ul className="mt-1 space-y-1">
                        {courseLookup.get(inspectedCourse.courseCode)!.prerequisites!.map((pre) => {
                          const missing = inspectedCourse.eligibility.missingPrereqs.includes(pre);
                          const inProg = inspectedCourse.eligibility.inProgressPrereqs.includes(pre);
                          return (
                            <li key={pre} className="flex items-center justify-between gap-2">
                              <span className="font-mono-num text-[var(--text-primary)]">
                                {pre} {courseLookup.get(pre)?.name ? `— ${courseLookup.get(pre)!.name}` : ''}
                              </span>
                              <span
                                className="shrink-0"
                                style={{
                                  color: missing
                                    ? 'var(--negative)'
                                    : inProg
                                    ? 'var(--warning)'
                                    : 'var(--positive)',
                                }}
                              >
                                {missing ? 'Chưa đạt' : inProg ? 'Đang học' : 'Đã đạt'}
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>

                  <div>
                    <div className="text-[12px] text-[var(--text-muted)]">Học phần song hành</div>
                    {(courseLookup.get(inspectedCourse.courseCode)?.corequisites?.length ?? 0) === 0 ? (
                      <p className="mt-1 text-[var(--text-secondary)]">Không yêu cầu môn song hành</p>
                    ) : (
                      <ul className="mt-1 space-y-1">
                        {courseLookup.get(inspectedCourse.courseCode)!.corequisites!.map((co) => {
                          const missing = inspectedCourse.eligibility.missingCoreqs.includes(co);
                          return (
                            <li key={co} className="flex items-center justify-between">
                              <span className="font-mono-num text-[var(--text-primary)]">
                                {co} {courseLookup.get(co)?.name ? `— ${courseLookup.get(co)!.name}` : ''}
                              </span>
                              <span style={{ color: missing ? 'var(--warning)' : 'var(--positive)' }}>
                                {missing ? 'Chưa chọn cùng kỳ' : 'Hợp lệ'}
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
        ariaLabel="Xác nhận điều chỉnh kế hoạch học tập từ PDF"
        maxWidth={560}
      >
        {pendingPdfDiff ? (
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-[16px] font-bold text-[var(--text-primary)]">
                  Phát hiện khác biệt với KHHT hiện tại
                </h3>
                <p className="mt-0.5 text-[12.5px] text-[var(--text-secondary)]">
                  Kế hoạch học tập cá nhân của bạn có một số điểm khác với file PDF của giảng viên cố vấn. Hãy chọn cách áp dụng phù hợp:
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPendingPdfDiff(null)}
                aria-label="Đóng"
                className="rounded-[8px] p-1 text-[var(--text-muted)] hover:bg-[var(--bg-raised)]"
              >
                <X className="h-4 w-4" strokeWidth={1.6} />
              </button>
            </div>

            <div className="flex flex-wrap gap-2 text-[12px]">
              {pendingPdfDiff.termDiffs.length > 0 ? (
                <span
                  className="tabular-nums rounded-full border px-2.5 py-0.5 font-semibold"
                  style={{
                    backgroundColor: 'var(--warning-soft)',
                    borderColor: 'var(--warning-border)',
                    color: 'var(--warning)',
                  }}
                >
                  {pendingPdfDiff.termDiffs.length} môn khác học kỳ dự kiến
                </span>
              ) : null}
              {pendingPdfDiff.onlyInPdfCount > 0 ? (
                <span
                  className="tabular-nums rounded-full border px-2.5 py-0.5 font-semibold"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    borderColor: 'rgba(29, 78, 216, 0.25)',
                    color: 'var(--accent)',
                  }}
                >
                  +{pendingPdfDiff.onlyInPdfCount} môn mới từ PDF cố vấn
                </span>
              ) : null}
              {pendingPdfDiff.onlyInPersonalCount > 0 ? (
                <span
                  className="tabular-nums rounded-full border px-2.5 py-0.5 font-semibold"
                  style={{
                    backgroundColor: 'var(--bg-raised)',
                    borderColor: 'var(--hairline-strong)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  {pendingPdfDiff.onlyInPersonalCount} môn riêng trong KHHT cá nhân
                </span>
              ) : null}
            </div>

            {pendingPdfDiff.termDiffs.length > 0 ? (
              <div
                className="max-h-[190px] overflow-y-auto rounded-[12px] border p-3 text-[12px]"
                style={{ backgroundColor: 'var(--bg-page)', borderColor: 'var(--hairline)' }}
              >
                <div className="mb-1.5 font-semibold text-[var(--text-muted)]">
                  Một số học phần khác học kỳ dự kiến:
                </div>
                <ul className="space-y-1.5">
                  {pendingPdfDiff.termDiffs.slice(0, 8).map((d) => (
                    <li key={d.courseCode} className="flex items-center justify-between gap-2">
                      <span className="truncate text-[var(--text-primary)]">
                        <strong className="tabular-nums">{d.courseCode}</strong> · {d.courseName}
                      </span>
                      <span className="tabular-nums shrink-0 text-[11px] text-[var(--text-muted)]">
                        {d.currentTermLabel} → <strong className="text-[var(--accent)]">{d.pdfTermLabel}</strong>
                      </span>
                    </li>
                  ))}
                  {pendingPdfDiff.termDiffs.length > 8 ? (
                    <li className="text-[11px] text-[var(--text-muted)]">
                      …và {pendingPdfDiff.termDiffs.length - 8} học phần khác
                    </li>
                  ) : null}
                </ul>
              </div>
            ) : null}

            <div className="flex flex-col gap-2 pt-1">
              <button
                type="button"
                onClick={() => applyPdfResolution('merge')}
                className="flex h-10 w-full items-center justify-center rounded-[10px] px-4 text-[13px] font-semibold text-white transition-opacity hover:opacity-95"
                style={{ background: 'linear-gradient(90deg, #1D4ED8, #2563EB)' }}
              >
                Gộp thông minh (Giữ lịch cá nhân + bổ sung môn & tiên quyết từ PDF)
              </button>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => applyPdfResolution('merge-and-edit')}
                  className="flex h-9 items-center justify-center rounded-[10px] border px-3 text-[12.5px] font-semibold text-[var(--accent)] transition-colors hover:bg-[var(--accent-soft)]"
                  style={{ borderColor: 'var(--accent)', backgroundColor: 'var(--bg-card)' }}
                >
                  Gộp & mở trang Điều chỉnh
                </button>
                <button
                  type="button"
                  onClick={() => applyPdfResolution('replace')}
                  className="flex h-9 items-center justify-center rounded-[10px] border px-3 text-[12.5px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
                  style={{ borderColor: 'var(--hairline-strong)', backgroundColor: 'var(--bg-card)' }}
                >
                  Áp dụng toàn bộ theo PDF cố vấn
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
