import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  LabelList,
  Line,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  Calendar,
  CalendarCheck,
  CreditCard,
  FileText,
  Presentation,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  Zap,
} from 'lucide-react';
import {
  computeGpaReport,
  computeProgressReport,
} from '@ctu-planner/domain';
import { formatTermLabel } from '@ctu-planner/schema';
import { usePlannerStore } from '../store';
import type { ReminderItem } from '../db';
import {
  AnimatedProgress,
  SlidingNumber,
  StaggerContainer,
  StaggerItem,
  useEffectiveReducedMotion,
} from '../components/animate-ui/primitives';
import { GpaBandMeter, MechanicalOdometer } from '../components/CreativeAcademicWidgets';

function formatDateVi(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function getReminderVisual(kind: ReminderItem['kind'], isEn: boolean) {
  switch (kind) {
    case 'registration':
      return {
        icon: CalendarCheck,
        iconBg: 'var(--teal-soft)',
        iconColor: 'var(--teal)',
        badgeLabel: isEn ? 'Registration' : 'Đăng ký HP',
        badgeBg: 'var(--teal-soft)',
        badgeColor: 'var(--teal)',
      };
    case 'tuition':
      return {
        icon: CreditCard,
        iconBg: 'var(--warning-soft)',
        iconColor: 'var(--warning)',
        badgeLabel: isEn ? 'Tuition' : 'Học phí',
        badgeBg: 'var(--warning-soft)',
        badgeColor: 'var(--warning)',
      };
    case 'exam':
      return {
        icon: FileText,
        iconBg: 'var(--negative-soft)',
        iconColor: 'var(--negative)',
        badgeLabel: isEn ? 'Exam' : 'Lịch thi',
        badgeBg: 'var(--negative-soft)',
        badgeColor: 'var(--negative)',
      };
    default:
      return {
        icon: Calendar,
        iconBg: 'var(--accent-soft)',
        iconColor: 'var(--accent)',
        badgeLabel: isEn ? 'Milestone' : 'Mốc lịch',
        badgeBg: 'var(--accent-soft)',
        badgeColor: 'var(--accent)',
      };
  }
}

function MiniSparkline({ values }: { values: number[] }) {
  const pts = values.length >= 2 ? values : [3.2, 3.5, 3.79, 3.79];
  const w = 96;
  const h = 42;
  const padX = 6;
  const padY = 7;
  const min = Math.min(...pts, 2.0);
  const max = Math.max(...pts, 4.0);
  const span = Math.max(0.4, max - min);

  const coords = pts.map((v, i) => ({
    x: padX + (i / (pts.length - 1)) * (w - padX * 2),
    y: padY + (1 - (v - min) / span) * (h - padY * 2),
    v,
  }));

  let linePath = `M ${coords[0]!.x} ${coords[0]!.y}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[i]!;
    const p1 = coords[i + 1]!;
    const cx = (p0.x + p1.x) / 2;
    linePath += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
  }
  const last = coords[coords.length - 1]!;
  const first = coords[0]!;
  const areaPath = `${linePath} L ${last.x} ${h} L ${first.x} ${h} Z`;

  let peak = coords[0]!;
  for (const c of coords) {
    if (c.v >= peak.v) peak = c;
  }

  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="shrink-0 overflow-visible" aria-hidden="true">
      <path d={areaPath} fill="var(--accent)" fillOpacity="0.11" />
      <path d={linePath} fill="none" stroke="var(--accent)" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx={peak.x} cy={peak.y} r="3.8" fill="var(--accent)" stroke="var(--bg-card)" strokeWidth="2" />
    </svg>
  );
}

function TermGpaPillLabel(props: { x?: number | string; y?: number | string; value?: number | string }) {
  const x = Number(props.x);
  const y = Number(props.y);
  const val = Number(props.value);
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(val)) return null;
  const text = val.toFixed(2);
  const pillW = 36;
  const pillH = 20;
  const py = Math.max(4, y - 28);

  return (
    <g transform={`translate(${x - pillW / 2}, ${py})`}>
      <rect
        width={pillW}
        height={pillH}
        rx={6}
        fill="var(--bg-card)"
        stroke="var(--hairline-strong)"
        strokeWidth={1}
      />
      <text
        x={pillW / 2}
        y={13.5}
        textAnchor="middle"
        fill="var(--text-primary)"
        fontSize={10}
        fontWeight={700}
        fontFamily="var(--font-mono)"
      >
        {text}
      </text>
    </g>
  );
}

export function OverviewView({ onOpenSlides }: { onOpenSlides?: () => void }) {
  const { t, i18n } = useTranslation();
  const isEn = i18n.language === 'en';
  const lang = isEn ? 'en' : 'vi';
  const reducedMotion = useEffectiveReducedMotion();
  const { bundle, whatIf, manualTotalCredits, reminders, setActiveTab } = usePlannerStore();

  const baseGpa = useMemo(() => computeGpaReport(bundle?.terms ?? []), [bundle?.terms]);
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
        manualTotalCredits: manualTotalCredits ?? undefined,
      }),
    [bundle?.terms, bundle?.plan, bundle?.curriculum, manualTotalCredits]
  );

  const latestTerm = gpa.terms[gpa.terms.length - 1];
  const latestFinalized = [...gpa.terms].reverse().find((tr) => tr.isOfficialFinalized);

  const gpaTrendDelta = useMemo(() => {
    if (gpa.hasSimulation) {
      return Math.round((gpa.cumulativeGpa4 - baseGpa.cumulativeGpa4) * 100) / 100;
    }
    const gradedTerms = gpa.terms.filter((tr) => tr.cumulativeGpa4 > 0);
    if (gradedTerms.length >= 2) {
      const curr = gradedTerms[gradedTerms.length - 1]!.cumulativeGpa4;
      const prev = gradedTerms[gradedTerms.length - 2]!.cumulativeGpa4;
      return Math.round((curr - prev) * 100) / 100;
    }
    return 0;
  }, [gpa, baseGpa.cumulativeGpa4]);

  const chartData = gpa.terms.map((tr, i) => ({
    label: `HK${tr.term} ${String(tr.academicYear).slice(2)}-${String(tr.academicYear + 1).slice(2)}`,
    termGpa: tr.termGpa4,
    cumGpa: tr.cumulativeGpa4,
    isProvisional: !tr.isOfficialFinalized || tr.items.some((it) => it.isSimulated),
    isLatest: i === gpa.terms.length - 1,
  }));
  const firstProvisionalLabel = chartData.find((d) => d.isProvisional)?.label;
  const lastChartLabel = chartData[chartData.length - 1]?.label;

  const ungradedCount = (bundle?.terms ?? []).reduce(
    (sum, tr) =>
      sum +
      tr.enrollments.filter((e) => e.credits > 0 && !e.letter && e.specialGrade !== 'M' && e.specialGrade !== 'W')
        .length,
    0
  );
  const trainingTerms = gpa.terms.filter((tr) => tr.official?.trainingScore !== undefined);
  const remainingCredits = Math.max(0, progress.requiredCredits - progress.earnedCredits);
  const classLabel = isEn ? gpa.classification.nameEn : gpa.classification.name;

  return (
    <div className="space-y-5">
      {/* Top Status & Summary Slides Strip */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border px-4 py-2.5 text-[12.5px]"
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--hairline)',
          boxShadow: 'var(--shadow-xs)',
        }}
      >
        <div className="flex items-center gap-2 text-[var(--text-secondary)]">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--positive)]" strokeWidth={1.85} />
          <span>{t('warnings.draftRegulations')}</span>
        </div>
        {onOpenSlides ? (
          <button
            type="button"
            onClick={onOpenSlides}
            className="inline-flex h-8 items-center gap-1.5 rounded-[9px] border px-3 text-[12px] font-semibold transition-colors hover:bg-[var(--bg-raised)]"
            style={{
              backgroundColor: 'var(--accent-subtle)',
              borderColor: 'var(--accent-border)',
              color: 'var(--accent)',
            }}
          >
            <Presentation className="h-3.5 w-3.5" strokeWidth={1.8} />
            {t('slides.openBtn')}
            <ArrowRight className="h-3 w-3" strokeWidth={1.9} />
          </button>
        ) : null}
      </div>

      {/* 4-Column KPI Row */}
      <StaggerContainer className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* Card 1: Cumulative GPA */}
        <StaggerItem
          className="flex flex-col justify-between rounded-[18px] border p-5"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--hairline)',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[13px] font-semibold text-[var(--text-secondary)]">
                  {isEn ? 'Cumulative GPA' : 'GPA tích lũy'}
                </span>
                {gpa.hasSimulation ? (
                  <span
                    className="rounded-full border px-2 py-0.5 text-[10px] font-bold"
                    style={{
                      backgroundColor: 'var(--warning-soft)',
                      borderColor: 'var(--warning-border)',
                      color: 'var(--warning)',
                    }}
                  >
                    {isEn ? 'What-If' : 'Mô phỏng'}
                  </span>
                ) : null}
              </div>
              <div className="mt-2.5 flex flex-wrap items-baseline gap-1.5">
                <span className="tabular-nums text-[30px] font-extrabold leading-none" style={{ color: 'var(--accent)' }}>
                  <MechanicalOdometer value={gpa.cumulativeGpa4} decimals={2} />
                </span>
                <span className="font-mono-num text-[13px] font-medium text-[var(--text-muted)]">/ 4.00</span>
                {gpaTrendDelta !== 0 ? (
                  <span
                    className="font-mono-num ml-1 inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-bold"
                    style={
                      gpaTrendDelta > 0
                        ? { backgroundColor: 'var(--positive-soft)', color: 'var(--positive)' }
                        : { backgroundColor: 'var(--negative-soft)', color: 'var(--negative)' }
                    }
                  >
                    {gpaTrendDelta > 0 ? (
                      <TrendingUp className="h-3 w-3" strokeWidth={2.1} />
                    ) : (
                      <TrendingDown className="h-3 w-3" strokeWidth={2.1} />
                    )}
                    {gpaTrendDelta > 0 ? `+${gpaTrendDelta.toFixed(2)}` : gpaTrendDelta.toFixed(2)}
                  </span>
                ) : null}
              </div>
            </div>
            <GpaBandMeter
              value={gpa.cumulativeGpa4}
              baseValue={baseGpa.cumulativeGpa4}
              hasSimulation={gpa.hasSimulation}
            />
          </div>
          <div className="font-mono-num mt-3 text-[12px] text-[var(--text-muted)]">
            {isEn
              ? `${gpa.cumulativeGpaCredits} GPA-bearing credits`
              : `${gpa.cumulativeGpaCredits} tín chỉ tính điểm`}
          </div>
        </StaggerItem>

        {/* Card 2: Earned Credits */}
        <StaggerItem
          className="flex flex-col justify-between rounded-[18px] border p-5"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--hairline)',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <div>
            <span className="text-[13px] font-semibold text-[var(--text-secondary)]">
              {isEn ? 'Earned Credits' : 'Tín chỉ tích lũy'}
            </span>
            <div className="tabular-nums mt-2.5 flex items-baseline gap-1.5">
              <span className="text-[30px] font-extrabold leading-none text-[var(--text-primary)]">
                <SlidingNumber value={progress.earnedCredits} animateOnMount />
              </span>
              <span className="font-mono-num text-[14px] font-medium text-[var(--text-muted)]">
                / {progress.requiredCredits} TC
              </span>
            </div>
            <div className="mt-3">
              <AnimatedProgress
                percent={progress.percent}
                color="var(--nav-active-bg)"
                height={7}
                delay={0.14}
                ariaLabel={isEn ? 'Earned credits progress' : 'Tiến trình tín chỉ tích lũy'}
              />
            </div>
          </div>
          <div className="font-mono-num mt-3 flex items-center justify-between gap-2 text-[12px] text-[var(--text-muted)]">
            <span>{isEn ? `${progress.percent}% completed` : `${progress.percent}% chương trình`}</span>
            <span>{isEn ? `${remainingCredits} cr left` : `${remainingCredits} TC còn lại`}</span>
          </div>
        </StaggerItem>

        {/* Card 3: Latest Term GPA */}
        <StaggerItem
          className="flex flex-col justify-between rounded-[18px] border p-5"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--hairline)',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-[13px] font-semibold text-[var(--text-secondary)]">
                {isEn ? 'Latest Term GPA' : 'ĐTB học kỳ gần nhất'}
              </span>
              <div className="tabular-nums mt-2.5 text-[30px] font-extrabold leading-none text-[var(--text-primary)]">
                <SlidingNumber value={(latestFinalized ?? latestTerm)?.termGpa4 ?? 0} decimals={2} animateOnMount />
              </div>
            </div>
            <div className="mt-2.5">
              <MiniSparkline values={gpa.terms.map((tr) => tr.termGpa4)} />
            </div>
          </div>
          <div className="mt-3 text-[12px] text-[var(--text-muted)]">
            {latestFinalized
              ? formatTermLabel({ academicYear: latestFinalized.academicYear, term: latestFinalized.term }, lang)
              : isEn
              ? 'No finalized term yet'
              : 'Chưa có học kỳ chốt'}
          </div>
        </StaggerItem>

        {/* Card 4: Academic Standing Highlight Card */}
        <StaggerItem
          className="interactive-card flex flex-col justify-between rounded-[18px] border p-5"
          style={{
            backgroundColor: 'var(--highlight-bg)',
            borderColor: 'var(--highlight-border)',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <div>
            <span className="text-[13px] font-semibold" style={{ color: 'var(--highlight-ink)' }}>
              {isEn ? 'Academic Standing' : 'Xếp loại hiện tại'}
            </span>
            <div className="mt-2.5 flex items-center gap-2">
              <Award className="h-6 w-6 shrink-0" style={{ color: 'var(--warning)' }} strokeWidth={2} />
              <span
                className="text-[24px] font-extrabold uppercase tracking-tight leading-none"
                style={{ color: 'var(--highlight-ink)' }}
              >
                {classLabel}
              </span>
            </div>
          </div>
          <div className="mt-3">
            <span
              className="font-mono-num inline-flex items-center rounded-full px-2.5 py-0.5 text-[11.5px] font-bold"
              style={{ backgroundColor: 'var(--highlight-pill-bg)', color: 'var(--highlight-ink)' }}
            >
              {isEn ? 'Threshold' : 'Ngưỡng'} ≥ {gpa.classification.minGpa4.toFixed(2)}
            </span>
          </div>
        </StaggerItem>
      </StaggerContainer>

      {/* Middle Row: 8-Col GPA Chart + 4-Col Action & Milestones */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <section
          className="rounded-[18px] border p-5 lg:col-span-8"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--hairline)',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-[16px] font-bold tracking-[-0.015em] text-[var(--text-primary)]">
                {isEn ? 'GPA Trajectory Across Semesters' : 'GPA theo học kỳ'}
              </h2>
              <p className="mt-0.5 text-[12.5px] text-[var(--text-muted)]">
                {isEn
                  ? 'Blue curve: Term GPA • Slate curve: Cumulative GPA • Dashed lines: 3.20 / 3.60 thresholds'
                  : 'Đường xanh: ĐTB học kỳ • Đường xám: ĐTB tích lũy • Nét đứt: ngưỡng Giỏi (3.20) & Xuất sắc (3.60)'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {firstProvisionalLabel ? (
                <span
                  className="font-mono-num inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
                  style={{
                    backgroundColor: 'var(--warning-soft)',
                    borderColor: 'var(--warning-border)',
                    color: 'var(--warning)',
                  }}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-[3px] border"
                    style={{
                      borderColor: 'var(--warning)',
                      backgroundImage:
                        'repeating-linear-gradient(-45deg, rgba(245,158,11,0.4) 0px, rgba(245,158,11,0.4) 2px, transparent 2px, transparent 4px)',
                    }}
                  />
                  {isEn ? 'Striped: Provisional / What-If' : 'Vùng sọc: Tạm tính / Mô phỏng'}
                </span>
              ) : null}
              <span
                className="font-mono-num rounded-full border px-2.5 py-0.5 text-[11.5px] font-semibold text-[var(--text-secondary)]"
                style={{ backgroundColor: 'var(--bg-raised)', borderColor: 'var(--hairline)' }}
              >
                {isEn ? '4.00 Scale' : 'Thang 4.00'}
              </span>
            </div>
          </div>

          <div className="mt-4 h-[310px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chartData} margin={{ top: 28, right: 20, bottom: 4, left: -14 }}>
                <defs>
                  <pattern id="ctuForecastHatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                    <rect width="8" height="8" fill="var(--warning-soft)" fillOpacity="0.45" />
                    <line x1="0" y1="0" x2="0" y2="8" stroke="var(--warning)" strokeOpacity="0.28" strokeWidth="2.2" />
                  </pattern>
                </defs>
                <CartesianGrid stroke="var(--hairline)" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: 'var(--text-muted)', fontSize: 11.5 }}
                  axisLine={{ stroke: 'var(--hairline)' }}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 4]}
                  ticks={[0, 1, 2, 2.5, 3.2, 3.6, 4]}
                  tick={{ fill: 'var(--text-muted)', fontSize: 11.5 }}
                  axisLine={false}
                  tickLine={false}
                />
                {firstProvisionalLabel && lastChartLabel ? (
                  <ReferenceArea
                    x1={firstProvisionalLabel}
                    x2={lastChartLabel}
                    fill="url(#ctuForecastHatch)"
                    stroke="var(--warning-border)"
                    strokeDasharray="3 3"
                  />
                ) : null}
                <ReferenceLine y={3.6} stroke="var(--positive)" strokeDasharray="4 4" strokeOpacity={0.5} />
                <ReferenceLine y={3.2} stroke="var(--accent)" strokeDasharray="4 4" strokeOpacity={0.4} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--bg-card)',
                    borderColor: 'var(--hairline-strong)',
                    color: 'var(--text-primary)',
                    borderRadius: 12,
                    fontSize: 12,
                    boxShadow: 'var(--shadow-float)',
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="cumGpa"
                  name={isEn ? 'Cumulative GPA' : 'GPA tích lũy'}
                  stroke="var(--text-muted)"
                  strokeWidth={2}
                  isAnimationActive={!reducedMotion}
                  animationDuration={360}
                  animationEasing="ease-out"
                  dot={{ r: 4, fill: 'var(--text-muted)', stroke: 'var(--bg-card)', strokeWidth: 2 }}
                  activeDot={{ r: 5.5, fill: 'var(--text-muted)', stroke: 'var(--bg-card)', strokeWidth: 2 }}
                />
                <Area
                  type="monotone"
                  dataKey="termGpa"
                  name={isEn ? 'Term GPA' : 'ĐTB học kỳ'}
                  stroke="var(--accent)"
                  strokeWidth={2.5}
                  fill="var(--accent)"
                  fillOpacity={0.09}
                  isAnimationActive={!reducedMotion}
                  animationDuration={360}
                  animationEasing="ease-out"
                  dot={{ r: 5, fill: 'var(--accent)', stroke: 'var(--bg-card)', strokeWidth: 2 }}
                  activeDot={{ r: 6.5, fill: 'var(--accent)', stroke: 'var(--bg-card)', strokeWidth: 2 }}
                >
                  <LabelList dataKey="termGpa" content={<TermGpaPillLabel />} />
                </Area>
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Right 4 cols: Action Focus & Upcoming Milestones */}
        <section
          className="flex flex-col rounded-[18px] border p-5 lg:col-span-4"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--hairline)',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[16px] font-bold tracking-[-0.015em] text-[var(--text-primary)]">
              {isEn ? 'Focus & Milestones' : 'Cần chú ý'}
            </h2>
            <button
              type="button"
              onClick={() => setActiveTab('reminders')}
              className="text-[12px] font-semibold text-[var(--accent)] hover:underline"
            >
              {isEn ? 'Manage' : 'Quản lý'}
            </button>
          </div>

          <div className="mt-4 space-y-3">
            {ungradedCount > 0 ? (
              <button
                type="button"
                onClick={() => setActiveTab('grades')}
                className="flex w-full items-start gap-2.5 rounded-[13px] border p-3.5 text-left text-[13px] transition-colors hover:border-[var(--accent)]"
                style={{
                  backgroundColor: 'var(--bg-card-subtle)',
                  borderColor: 'var(--hairline)',
                }}
              >
                <Zap className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" strokeWidth={2} />
                <span className="leading-snug text-[var(--text-primary)]">
                  {isEn ? (
                    <>
                      <strong className="font-mono-num font-bold">{ungradedCount} active courses</strong> awaiting final grades — click to simulate GPA
                    </>
                  ) : (
                    <>
                      <strong className="font-mono-num font-bold">{ungradedCount} học phần</strong> đang học chưa có điểm — bấm để mô phỏng GPA
                    </>
                  )}
                </span>
              </button>
            ) : null}

            {gpa.discrepancies.length > 0 ? (
              <div
                className="flex items-start gap-2 rounded-[13px] border p-3 text-[12px]"
                style={{
                  backgroundColor: 'var(--negative-soft)',
                  borderColor: 'var(--negative-border)',
                  color: 'var(--negative)',
                }}
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.8} />
                <span>
                  {isEn
                    ? `Detected ${gpa.discrepancies.length} term(s) differing from official CTU figure`
                    : `Phát hiện ${gpa.discrepancies.length} học kỳ có số tự tính lệch số công bố của trường`}
                </span>
              </div>
            ) : null}
          </div>

          <div className="mt-4 flex-1">
            {reminders.length === 0 ? (
              <div
                className="flex flex-col items-start justify-center rounded-[13px] border border-dashed p-4 text-[12.5px] text-[var(--text-muted)]"
                style={{ borderColor: 'var(--hairline-strong)' }}
              >
                <p className="m-0 leading-relaxed">
                  {isEn
                    ? 'No milestones added yet. Pin exam dates, tuition deadlines, or registration windows.'
                    : 'Chưa có mốc nhắc lịch nào. Thêm ngày thi, hạn nộp học phí hoặc đợt ĐKHP để theo dõi tại đây.'}
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('reminders')}
                  className="mt-2.5 inline-flex items-center gap-1 text-[12px] font-semibold text-[var(--accent)] hover:underline"
                >
                  {isEn ? '+ Add milestone' : '+ Thêm mốc nhắc lịch'}
                </button>
              </div>
            ) : (
              <div className="relative space-y-3.5 pl-1">
                {reminders.length > 1 ? (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-5 left-[19px] top-5 w-[1.5px]"
                    style={{ backgroundColor: 'var(--hairline)' }}
                  />
                ) : null}

                {reminders.slice(0, 4).map((r) => {
                  const vis = getReminderVisual(r.kind, isEn);
                  const Icon = vis.icon;
                  return (
                    <div key={r.id} className="relative flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-start gap-3">
                        <span
                          className="relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px]"
                          style={{ backgroundColor: vis.iconBg, color: vis.iconColor }}
                        >
                          <Icon className="h-4 w-4" strokeWidth={1.8} />
                        </span>
                        <div className="min-w-0">
                          <div className="truncate text-[13px] font-semibold leading-snug text-[var(--text-primary)]">
                            {r.title}
                          </div>
                          <div className="font-mono-num mt-0.5 text-[11.5px] text-[var(--text-muted)]">
                            {formatDateVi(r.date)}
                          </div>
                        </div>
                      </div>
                      <span
                        className="mt-0.5 shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                        style={{ backgroundColor: vis.badgeBg, color: vis.badgeColor }}
                      >
                        {vis.badgeLabel}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Bottom Row: Conduct Scores (Graduation Forecast removed per user request) */}
      <section
        className="rounded-[18px] border p-5"
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--hairline)',
          boxShadow: 'var(--shadow-sm)',
        }}
      >
          <div className="flex items-center gap-2">
            <Award className="h-5 w-5" style={{ color: 'var(--warning)' }} strokeWidth={1.8} />
            <h2 className="text-[16px] font-bold tracking-[-0.015em] text-[var(--text-primary)]">
              {isEn ? 'Conduct & Training Scores' : 'Điểm rèn luyện theo học kỳ'}
            </h2>
          </div>
          {trainingTerms.length === 0 ? (
            <p className="mt-4 text-[13px] text-[var(--text-muted)]">
              {isEn ? 'No conduct score records found in transcript yet.' : 'Chưa có dữ liệu điểm rèn luyện từ bảng điểm.'}
            </p>
          ) : (
            <table className="mt-4 w-full text-[13px]">
              <thead>
                <tr
                  className="border-b text-[12px] text-[var(--text-muted)]"
                  style={{ borderColor: 'var(--hairline)' }}
                >
                  <th className="py-2.5 text-left font-semibold">{isEn ? 'Semester' : 'Học kỳ'}</th>
                  <th className="py-2.5 text-center font-semibold">{isEn ? 'Score' : 'Điểm'}</th>
                  <th className="py-2.5 text-right font-semibold">{isEn ? 'Standing' : 'Xếp loại'}</th>
                </tr>
              </thead>
              <tbody>
                {trainingTerms.map((tr) => {
                  const score = tr.official?.trainingScore ?? 0;
                  const label =
                    tr.official?.trainingLabel ??
                    (score >= 90
                      ? isEn
                        ? 'Excellent'
                        : 'Xuất sắc'
                      : score >= 80
                      ? isEn
                        ? 'Good'
                        : 'Tốt'
                      : isEn
                      ? 'Fair'
                      : 'Khá');
                  const isExcellent = label.toLowerCase().includes('xuất sắc') || score >= 90;
                  const isGood = label.toLowerCase().includes('tốt') || (score >= 80 && score < 90);
                  return (
                    <tr
                      key={tr.termKey}
                      className="border-b last:border-b-0"
                      style={{ borderColor: 'var(--hairline)' }}
                    >
                      <td className="py-3 font-medium text-[var(--text-primary)]">
                        {formatTermLabel({ academicYear: tr.academicYear, term: tr.term }, lang)}
                      </td>
                      <td className="font-mono-num py-3 text-center font-bold text-[var(--text-primary)]">
                        {score}
                      </td>
                      <td className="py-3 text-right">
                        <span
                          className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11.5px] font-bold"
                          style={
                            isExcellent
                              ? { backgroundColor: 'var(--teal-soft)', color: 'var(--teal)' }
                              : isGood
                              ? { backgroundColor: 'var(--positive-soft)', color: 'var(--positive)' }
                              : { backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }
                          }
                        >
                          {label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </section>
    </div>
  );
}
