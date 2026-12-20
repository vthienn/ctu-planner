import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  LabelList,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  Award,
  Calendar,
  CalendarCheck,
  CreditCard,
  FileText,
  GraduationCap,
  Lightbulb,
  TrendingDown,
  TrendingUp,
  Zap,
} from 'lucide-react';
import {
  computeGpaReport,
  computeProgressReport,
  forecastGraduation,
} from '@ctu-planner/domain';
import { DEFAULT_REGULATIONS } from '@ctu-planner/regulations';
import { formatTermLabel } from '@ctu-planner/schema';
import { usePlannerStore } from '../store';
import type { ReminderItem } from '../db';
import {
  AnimatedProgress,
  PROGRESS_EASE,
  SlidingNumber,
  StaggerContainer,
  StaggerItem,
} from '../components/animate-ui/primitives';

function formatDateVi(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function getReminderVisual(kind: ReminderItem['kind']) {
  switch (kind) {
    case 'registration':
      return {
        icon: CalendarCheck,
        iconBg: 'var(--purple-soft)',
        iconColor: 'var(--purple)',
        badgeLabel: 'Hạn chót',
        badgeBg: 'var(--negative-soft)',
        badgeColor: 'var(--negative)',
      };
    case 'tuition':
      return {
        icon: CreditCard,
        iconBg: 'var(--warning-soft)',
        iconColor: 'var(--warning)',
        badgeLabel: 'Dự kiến',
        badgeBg: 'var(--warning-soft)',
        badgeColor: 'var(--warning)',
      };
    case 'exam':
      return {
        icon: FileText,
        iconBg: 'var(--negative-soft)',
        iconColor: 'var(--negative)',
        badgeLabel: 'Lịch thi',
        badgeBg: 'var(--negative-soft)',
        badgeColor: 'var(--negative)',
      };
    default:
      return {
        icon: Calendar,
        iconBg: 'var(--accent-soft)',
        iconColor: 'var(--accent)',
        badgeLabel: 'Sắp diễn ra',
        badgeBg: 'var(--warning-soft)',
        badgeColor: 'var(--warning)',
      };
  }
}

/** Mini Circular Progress Donut for GPA / 4.00 */
function MiniGpaDonut({ value }: { value: number }) {
  const ratio = Math.max(0, Math.min(1, value / 4));
  const size = 50;
  const stroke = 5.5;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const targetOffset = circumference * (1 - ratio);

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="shrink-0 -rotate-90" aria-hidden="true">
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="var(--bg-raised)"
        strokeWidth={stroke}
      />
      <motion.circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="var(--accent)"
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={circumference}
        initial={{ strokeDashoffset: circumference }}
        animate={{ strokeDashoffset: targetOffset }}
        transition={{ duration: 0.95, delay: 0.15, ease: PROGRESS_EASE }}
      />
    </svg>
  );
}

/** Smooth Mini Sparkline SVG for Latest Term GPA card */
function MiniSparkline({ values }: { values: number[] }) {
  const pts = values.length >= 2 ? values : [2.8, 3.1, 3.81, 3.4];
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

  // Build smooth quadratic/cubic path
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

  // Highlight highest point
  let peak = coords[0]!;
  for (const c of coords) {
    if (c.v >= peak.v) peak = c;
  }

  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="shrink-0 overflow-visible" aria-hidden="true">
      <defs>
        <linearGradient id="miniSparkFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2563EB" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#2563EB" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill="url(#miniSparkFill)" />
      <path d={linePath} fill="none" stroke="var(--accent)" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx={peak.x} cy={peak.y} r="3.8" fill="var(--accent)" stroke="var(--bg-card)" strokeWidth="2" />
    </svg>
  );
}

/** Custom white pill Data Label for the blue term GPA curve */
function TermGpaPillLabel(props: { x?: number | string; y?: number | string; value?: number | string }) {
  const x = Number(props.x);
  const y = Number(props.y);
  const val = Number(props.value);
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(val)) return null;
  const text = val.toFixed(2).replace(/0$/, '');
  const pillW = text.length > 3 ? 36 : 30;
  const pillH = 20;
  const py = Math.max(4, y - 28);

  return (
    <g transform={`translate(${x - pillW / 2}, ${py})`}>
      <rect
        width={pillW}
        height={pillH}
        rx={6}
        fill="var(--bg-card)"
        stroke="var(--hairline)"
        strokeWidth={1}
      />
      <text
        x={pillW / 2}
        y={13.5}
        textAnchor="middle"
        fill="var(--text-primary)"
        fontSize={10.5}
        fontWeight={600}
        fontFamily="var(--font-sans)"
      >
        {text}
      </text>
    </g>
  );
}

export function OverviewView() {
  const { bundle, whatIf, manualTotalCredits, reminders, setActiveTab } = usePlannerStore();
  const [pacePerTerm, setPacePerTerm] = useState(14);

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
  const latestFinalized = [...gpa.terms].reverse().find((t) => t.isOfficialFinalized);

  // Dynamic GPA trend badge: compare current cumulative GPA vs previous term with GPA (or vs base if simulating)
  const gpaTrendDelta = useMemo(() => {
    if (gpa.hasSimulation) {
      return Math.round((gpa.cumulativeGpa4 - baseGpa.cumulativeGpa4) * 100) / 100;
    }
    const gradedTerms = gpa.terms.filter((t) => t.cumulativeGpa4 > 0);
    if (gradedTerms.length >= 2) {
      const curr = gradedTerms[gradedTerms.length - 1]!.cumulativeGpa4;
      const prev = gradedTerms[gradedTerms.length - 2]!.cumulativeGpa4;
      return Math.round((curr - prev) * 100) / 100;
    }
    return 0;
  }, [gpa, baseGpa.cumulativeGpa4]);

  const forecast = useMemo(() => {
    const curRef = latestTerm
      ? { academicYear: latestTerm.academicYear, term: latestTerm.term }
      : { academicYear: 2026, term: 1 as const };
    return forecastGraduation({
      earnedCredits: progress.earnedCredits,
      requiredCredits: progress.requiredCredits || 168,
      creditsPerTerm: pacePerTerm,
      currentTerm: curRef,
    });
  }, [progress.earnedCredits, progress.requiredCredits, pacePerTerm, latestTerm]);

  const chartData = gpa.terms.map((t, i) => ({
    label: `HK${t.term} ${String(t.academicYear).slice(2)}-${String(t.academicYear + 1).slice(2)}`,
    termGpa: t.termGpa4,
    cumGpa: t.cumulativeGpa4,
    isLatest: i === gpa.terms.length - 1,
  }));

  const ungradedCount = (bundle?.terms ?? []).reduce(
    (sum, t) =>
      sum +
      t.enrollments.filter((e) => e.credits > 0 && !e.letter && e.specialGrade !== 'M' && e.specialGrade !== 'W')
        .length,
    0
  );
  const trainingTerms = gpa.terms.filter((t) => t.official?.trainingScore !== undefined);
  const remainingCredits = Math.max(0, progress.requiredCredits - progress.earnedCredits);

  return (
    <div className="space-y-5">
      {/* 4. Warm Cream Alert Box for Draft Regulations */}
      {!DEFAULT_REGULATIONS.verified ? (
        <div
          role="note"
          className="flex items-start gap-2.5 rounded-[12px] border px-4 py-3 text-[13px]"
          style={{
            backgroundColor: 'var(--warning-soft)',
            borderColor: 'var(--warning-border)',
            color: 'var(--warning-text)',
          }}
        >
          <Lightbulb className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--warning)' }} strokeWidth={1.8} />
          <p className="m-0 leading-relaxed">
            <strong className="font-semibold">Ước tính:</strong> Bảng quy chế đang dùng bản nháp (đã kiểm chứng khớp số liệu HK1–HK3 2025–2026), chưa đối chiếu văn bản quy chế mới nhất.
          </p>
        </div>
      ) : null}

      {/* 5. 4-Column KPI Row */}
      <StaggerContainer className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {/* Card 1: GPA tích lũy + Trend Badge + Mini Donut */}
        <StaggerItem
          className="flex flex-col justify-between rounded-[16px] border p-5"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--hairline)',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[13px] font-medium text-[var(--text-secondary)]">GPA tích lũy</span>
                {gpa.hasSimulation ? (
                  <span
                    className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                    style={{ backgroundColor: 'var(--warning-soft)', color: 'var(--warning)' }}
                  >
                    Mô phỏng
                  </span>
                ) : null}
              </div>
              <div className="mt-2.5 flex flex-wrap items-baseline gap-1.5">
                <span className="tabular-nums text-[30px] font-bold leading-none" style={{ color: 'var(--accent)' }}>
                  <SlidingNumber value={gpa.cumulativeGpa4} decimals={2} animateOnMount />
                </span>
                <span className="tabular-nums text-[13px] font-medium text-[var(--text-muted)]">/ 4.00</span>
                {gpaTrendDelta !== 0 ? (
                  <span
                    className="tabular-nums ml-1 inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-semibold"
                    style={
                      gpaTrendDelta > 0
                        ? { backgroundColor: 'var(--positive-soft)', color: 'var(--positive)' }
                        : { backgroundColor: 'var(--negative-soft)', color: 'var(--negative)' }
                    }
                  >
                    {gpaTrendDelta > 0 ? (
                      <TrendingUp className="h-3 w-3" strokeWidth={2} />
                    ) : (
                      <TrendingDown className="h-3 w-3" strokeWidth={2} />
                    )}
                    {gpaTrendDelta > 0 ? `+${gpaTrendDelta.toFixed(2)}` : gpaTrendDelta.toFixed(2)}
                  </span>
                ) : null}
              </div>
            </div>
            <MiniGpaDonut value={gpa.cumulativeGpa4} />
          </div>
          <div className="tabular-nums mt-3 text-[12px] text-[var(--text-muted)]">
            {gpa.cumulativeGpaCredits} tín chỉ tính điểm
          </div>
        </StaggerItem>

        {/* Card 2: Tín chỉ tích lũy + Linear Progress Bar */}
        <StaggerItem
          className="flex flex-col justify-between rounded-[16px] border p-5"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--hairline)',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <div>
            <span className="text-[13px] font-medium text-[var(--text-secondary)]">Tín chỉ tích lũy</span>
            <div className="tabular-nums mt-2.5 flex items-baseline gap-1.5">
              <span className="text-[30px] font-bold leading-none text-[var(--text-primary)]">
                <SlidingNumber value={progress.earnedCredits} animateOnMount />
              </span>
              <span className="text-[14px] font-medium text-[var(--text-muted)]">
                / {progress.requiredCredits} TC
              </span>
            </div>
            <div className="mt-3">
              <AnimatedProgress
                percent={progress.percent}
                color="var(--accent-mid)"
                height={7}
                delay={0.2}
                ariaLabel="Tiến trình tín chỉ tích lũy"
              />
            </div>
          </div>
          <div className="tabular-nums mt-3 flex items-center justify-between gap-2 text-[12px] text-[var(--text-muted)]">
            <span>{progress.percent}% chương trình</span>
            <span>{remainingCredits} TC còn lại</span>
          </div>
        </StaggerItem>

        {/* Card 3: ĐTB học kỳ gần nhất + Mini Sparkline */}
        <StaggerItem
          className="flex flex-col justify-between rounded-[16px] border p-5"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--hairline)',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-[13px] font-medium text-[var(--text-secondary)]">ĐTB học kỳ gần nhất</span>
              <div className="tabular-nums mt-2.5 text-[30px] font-bold leading-none text-[var(--text-primary)]">
                <SlidingNumber value={(latestFinalized ?? latestTerm)?.termGpa4 ?? 0} decimals={2} animateOnMount />
              </div>
            </div>
            <div className="mt-3">
              <MiniSparkline values={gpa.terms.map((t) => t.termGpa4)} />
            </div>
          </div>
          <div className="mt-3 text-[12px] text-[var(--text-muted)]">
            {latestFinalized
              ? formatTermLabel({ academicYear: latestFinalized.academicYear, term: latestFinalized.term })
              : 'Chưa có học kỳ chốt'}
          </div>
        </StaggerItem>

        {/* Card 4: Highlight Classification Card */}
        <StaggerItem
          className="flex flex-col justify-between rounded-[16px] border p-5"
          style={{
            background: 'linear-gradient(135deg, var(--highlight-bg-from), var(--highlight-bg-to))',
            borderColor: 'var(--highlight-border)',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <div>
            <span className="text-[13px] font-medium" style={{ color: 'var(--warning-text)' }}>
              Xếp loại hiện tại
            </span>
            <div className="mt-2.5 flex items-center gap-2">
              <Award className="h-6 w-6 shrink-0" style={{ color: 'var(--warning)' }} strokeWidth={2} />
              <span
                className="text-[26px] font-bold uppercase tracking-tight leading-none"
                style={{ color: 'var(--warning)' }}
              >
                {gpa.classification.name}
              </span>
            </div>
          </div>
          <div className="mt-3">
            <span
              className="tabular-nums inline-flex items-center rounded-full px-2.5 py-0.5 text-[12px] font-semibold"
              style={{ backgroundColor: 'var(--highlight-pill-bg)', color: 'var(--warning)' }}
            >
              Ngưỡng ≥ {gpa.classification.minGpa4.toFixed(2)}
            </span>
          </div>
        </StaggerItem>
      </StaggerContainer>

      {/* 6. Middle Row: 12-Col Grid (Left 8 cols Area-Line Chart, Right 4 cols Attention Timeline) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left 8 cols: GPA Area-Line Chart */}
        <section
          className="rounded-[16px] border p-5 lg:col-span-8"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--hairline)',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">GPA theo học kỳ</h2>
              <p className="mt-0.5 text-[13px] text-[var(--text-muted)]">
                Đường xanh là ĐTB học kỳ, đường xám là ĐTB tích lũy
              </p>
            </div>
            <span className="tabular-nums text-[12px] font-medium text-[var(--text-muted)]">Thang 4.00</span>
          </div>

          <div className="mt-4 h-[310px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chartData} margin={{ top: 28, right: 20, bottom: 4, left: -12 }}>
                <defs>
                  <linearGradient id="termGpaAreaFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#2563EB" stopOpacity={0.16} />
                    <stop offset="100%" stopColor="#2563EB" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="var(--hairline)" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: 'var(--text-muted)', fontSize: 12 }}
                  axisLine={{ stroke: 'var(--hairline)' }}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 4]}
                  ticks={[0, 1, 2, 2.5, 3.2, 3.6, 4]}
                  tick={{ fill: 'var(--text-muted)', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--bg-card)',
                    borderColor: 'var(--hairline)',
                    borderRadius: 12,
                    fontSize: 12,
                    boxShadow: 'var(--shadow-float)',
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="cumGpa"
                  name="GPA tích lũy"
                  stroke="#94A3B8"
                  strokeWidth={2}
                  dot={{ r: 4, fill: '#94A3B8', stroke: 'var(--bg-card)', strokeWidth: 2 }}
                  activeDot={{ r: 5.5, fill: '#94A3B8', stroke: 'var(--bg-card)', strokeWidth: 2 }}
                />
                <Area
                  type="monotone"
                  dataKey="termGpa"
                  name="ĐTB học kỳ"
                  stroke="var(--accent)"
                  strokeWidth={2.5}
                  fill="url(#termGpaAreaFill)"
                  dot={{ r: 5, fill: 'var(--accent)', stroke: 'var(--bg-card)', strokeWidth: 2 }}
                  activeDot={{ r: 6.5, fill: 'var(--accent)', stroke: 'var(--bg-card)', strokeWidth: 2 }}
                >
                  <LabelList dataKey="termGpa" content={<TermGpaPillLabel />} />
                </Area>
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Right 4 cols: Attention Callout + Vertical Timeline */}
        <section
          className="flex flex-col rounded-[16px] border p-5 lg:col-span-4"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--hairline)',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">Cần chú ý</h2>
            <span
              className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
              style={{ backgroundColor: 'var(--warning-soft)', color: 'var(--warning)' }}
            >
              Cần chú ý
            </span>
          </div>

          <div className="mt-4 space-y-3">
            {ungradedCount > 0 ? (
              <button
                type="button"
                onClick={() => setActiveTab('grades')}
                className="flex w-full items-start gap-2.5 rounded-[12px] border p-3.5 text-left text-[13px] transition-colors hover:border-[var(--accent)]"
                style={{
                  backgroundColor: 'var(--bg-page)',
                  borderColor: 'var(--hairline)',
                }}
              >
                <Zap className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" strokeWidth={2} />
                <span className="leading-snug text-[var(--text-primary)]">
                  <strong className="tabular-nums font-semibold">{ungradedCount} học phần</strong> đang học chưa có điểm – bấm để mô phỏng GPA
                </span>
              </button>
            ) : null}

            {gpa.discrepancies.length > 0 ? (
              <div
                className="flex items-start gap-2 rounded-[12px] border p-3 text-[12px]"
                style={{
                  backgroundColor: 'var(--negative-soft)',
                  borderColor: 'var(--negative)',
                  color: 'var(--negative)',
                }}
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.8} />
                <span>Phát hiện {gpa.discrepancies.length} học kỳ có số tự tính lệch số công bố của trường</span>
              </div>
            ) : null}
          </div>

          {/* Vertical Timeline */}
          <div className="mt-4 flex-1">
            {reminders.length === 0 ? (
              <p className="py-4 text-[13px] text-[var(--text-muted)]">
                Chưa có mốc nhắc lịch nào. Thêm ở mục Nhắc lịch để theo dõi tại đây.
              </p>
            ) : (
              <div className="relative space-y-4 pl-1">
                {/* Connecting vertical line */}
                {reminders.length > 1 ? (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-5 left-[19px] top-5 w-[1.5px]"
                    style={{ backgroundColor: 'var(--hairline)' }}
                  />
                ) : null}

                {reminders.slice(0, 4).map((r) => {
                  const vis = getReminderVisual(r.kind);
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
                          <div className="text-[13px] font-medium leading-snug text-[var(--text-primary)]">
                            {r.title}
                          </div>
                          <div className="tabular-nums mt-0.5 text-[12px] text-[var(--text-muted)]">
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

      {/* 7. Bottom Row: 2 Equal Columns (Graduation Forecast + Training Scores) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Left: Graduation Forecast with real-time Range Slider */}
        <section
          className="rounded-[16px] border p-5"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--hairline)',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <GraduationCap className="h-5 w-5" style={{ color: 'var(--purple)' }} strokeWidth={1.8} />
              <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">Dự báo tốt nghiệp</h2>
            </div>
            <span
              className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
              style={{ backgroundColor: 'var(--warning-soft)', color: 'var(--warning)' }}
            >
              Ước tính
            </span>
          </div>

          <div className="mt-4 flex flex-wrap items-baseline gap-2">
            <span className="text-[20px] font-bold text-[var(--text-primary)]">
              Dự kiến: {forecast.estimatedLabel}
            </span>
            <span className="tabular-nums text-[13px] text-[var(--text-muted)]">
              (còn {forecast.remainingCredits} TC • {forecast.termsNeeded} học kỳ)
            </span>
          </div>

          {/* Interactive Range Slider (1..20 TC) */}
          <div className="mt-4 space-y-2">
            <div className="flex items-center justify-between text-[13px]">
              <span className="text-[var(--text-secondary)]">
                Tốc độ mỗi học kỳ:{' '}
                <strong
                  className="tabular-nums inline-flex items-center rounded-[6px] border px-2 py-0.5 font-semibold text-[var(--text-primary)]"
                  style={{ backgroundColor: 'var(--bg-page)', borderColor: 'var(--hairline)' }}
                >
                  {pacePerTerm} TC
                </strong>
              </span>
              <span className="tabular-nums text-[12px] text-[var(--text-muted)]">(tối đa 20 TC)</span>
            </div>
            <input
              type="range"
              min={1}
              max={20}
              value={pacePerTerm}
              onChange={(e) => setPacePerTerm(Math.max(1, Math.min(20, Number(e.target.value) || 14)))}
              aria-label="Điều chỉnh tốc độ tín chỉ mỗi học kỳ"
              className="h-2 w-full cursor-pointer accent-[var(--accent)]"
            />
          </div>

          <ul className="mt-4 space-y-1.5 pl-4 text-[12px] text-[var(--text-muted)] list-disc">
            {forecast.assumptions.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        </section>

        {/* Right: Training Scores Table with Pill Badges */}
        <section
          className="rounded-[16px] border p-5"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--hairline)',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <div className="flex items-center gap-2">
            <Award className="h-5 w-5" style={{ color: 'var(--warning)' }} strokeWidth={1.8} />
            <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">Điểm rèn luyện theo học kỳ</h2>
          </div>
          {trainingTerms.length === 0 ? (
            <p className="mt-4 text-[13px] text-[var(--text-muted)]">
              Chưa có dữ liệu điểm rèn luyện từ bảng điểm.
            </p>
          ) : (
            <table className="mt-4 w-full text-[13px]">
              <thead>
                <tr
                  className="border-b text-[12px] text-[var(--text-muted)]"
                  style={{ borderColor: 'var(--hairline)' }}
                >
                  <th className="py-2.5 text-left font-medium">Học kỳ</th>
                  <th className="py-2.5 text-center font-medium">Điểm</th>
                  <th className="py-2.5 text-right font-medium">Xếp loại</th>
                </tr>
              </thead>
              <tbody>
                {trainingTerms.map((t) => {
                  const score = t.official?.trainingScore ?? 0;
                  const label = t.official?.trainingLabel ?? (score >= 90 ? 'Xuất sắc' : score >= 80 ? 'Tốt' : 'Khá');
                  const isExcellent = label.toLowerCase().includes('xuất sắc') || score >= 90;
                  const isGood = label.toLowerCase().includes('tốt') || (score >= 80 && score < 90);
                  return (
                    <tr
                      key={t.termKey}
                      className="border-b last:border-b-0"
                      style={{ borderColor: 'var(--hairline)' }}
                    >
                      <td className="py-3 font-medium text-[var(--text-primary)]">
                        {formatTermLabel({ academicYear: t.academicYear, term: t.term })}
                      </td>
                      <td className="tabular-nums py-3 text-center font-bold text-[var(--text-primary)]">
                        {score}
                      </td>
                      <td className="py-3 text-right">
                        <span
                          className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[12px] font-semibold"
                          style={
                            isExcellent
                              ? { backgroundColor: 'var(--purple-soft)', color: 'var(--purple)' }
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
    </div>
  );
}
