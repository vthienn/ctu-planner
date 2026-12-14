import { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, CalendarClock, GraduationCap } from 'lucide-react';
import {
  computeGpaReport,
  computeProgressReport,
  forecastGraduation,
} from '@ctu-planner/domain';
import { DEFAULT_REGULATIONS } from '@ctu-planner/regulations';
import { formatTermLabel } from '@ctu-planner/schema';
import { usePlannerStore } from '../store';
import { EstimateBadge, InfoBanner } from '../components/StateBlocks';
import { SlidingNumber, StaggerContainer, StaggerItem } from '../components/animate-ui/primitives';
import { SpotlightCard } from '../components/animate-ui/effects';

export function OverviewView() {
  const { bundle, whatIf, manualTotalCredits, reminders, setActiveTab } = usePlannerStore();
  const [pacePerTerm, setPacePerTerm] = useState(14);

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

  // Attention items
  const ungradedCount = (bundle?.terms ?? []).reduce(
    (sum, t) => sum + t.enrollments.filter((e) => e.credits > 0 && !e.letter).length,
    0
  );
  const trainingTerms = gpa.terms.filter((t) => t.official?.trainingScore !== undefined);

  return (
    <div className="space-y-6">
      {!DEFAULT_REGULATIONS.verified ? (
        <InfoBanner>
          <div className="flex flex-wrap items-center gap-2">
            <EstimateBadge />
            <span>
              Bảng quy chế đang dùng bản nháp (đã kiểm chứng khớp số liệu HK1–HK3 2025–2026), chưa đối chiếu văn bản quy chế mới nhất.
            </span>
          </div>
        </InfoBanner>
      ) : null}

      {/* 4 compact stat cards — stagger + SlidingNumber odometer + Cursor Border Spotlight */}
      <StaggerContainer className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StaggerItem>
          <SpotlightCard
            className="h-full rounded-[12px] border p-5 transition-colors hover:border-[var(--hairline-strong)]"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline)', boxShadow: 'var(--shadow-sm)' }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] text-[var(--text-secondary)]">GPA tích lũy</span>
              {gpa.hasSimulation ? <EstimateBadge label="Mô phỏng" /> : null}
            </div>
            <div className="mt-2 text-[32px] font-medium leading-none" style={{ color: 'var(--accent)' }}>
              <SlidingNumber value={gpa.cumulativeGpa4} decimals={2} animateOnMount />
            </div>
            <div className="mt-2 text-[12px] text-[var(--text-muted)]">
              {gpa.cumulativeGpaCredits} tín chỉ tính điểm
            </div>
          </SpotlightCard>
        </StaggerItem>

        <StaggerItem>
          <SpotlightCard
            className="h-full rounded-[12px] border p-5 transition-colors hover:border-[var(--hairline-strong)]"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline)', boxShadow: 'var(--shadow-sm)' }}
          >
            <span className="text-[13px] text-[var(--text-secondary)]">Tín chỉ tích lũy</span>
            <div className="font-mono-num mt-2 text-[32px] font-medium leading-none text-[var(--text-primary)]">
              <SlidingNumber value={progress.earnedCredits} animateOnMount />
              <span className="text-[18px] text-[var(--text-muted)]">/{progress.requiredCredits}</span>
            </div>
            <div className="mt-2 text-[12px] text-[var(--text-muted)]">
              {progress.percent}% {progress.mode === 'curriculum' ? 'chương trình' : 'mục tiêu tạm'}
            </div>
          </SpotlightCard>
        </StaggerItem>

        <StaggerItem>
          <SpotlightCard
            className="h-full rounded-[12px] border p-5 transition-colors hover:border-[var(--hairline-strong)]"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline)', boxShadow: 'var(--shadow-sm)' }}
          >
            <span className="text-[13px] text-[var(--text-secondary)]">ĐTB học kỳ gần nhất</span>
            <div className="mt-2 text-[32px] font-medium leading-none text-[var(--text-primary)]">
              <SlidingNumber value={(latestFinalized ?? latestTerm)?.termGpa4 ?? 0} decimals={2} animateOnMount />
            </div>
            <div className="mt-2 text-[12px] text-[var(--text-muted)]">
              {latestFinalized
                ? formatTermLabel({ academicYear: latestFinalized.academicYear, term: latestFinalized.term })
                : 'Chưa có học kỳ chốt'}
            </div>
          </SpotlightCard>
        </StaggerItem>

        <StaggerItem>
          <SpotlightCard
            className="h-full rounded-[12px] border p-5 transition-colors hover:border-[var(--hairline-strong)]"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline)', boxShadow: 'var(--shadow-sm)' }}
          >
            <span className="text-[13px] text-[var(--text-secondary)]">Xếp loại hiện tại</span>
            <div className="mt-2 text-[28px] font-medium leading-none text-[var(--text-primary)]">
              {gpa.classification.name}
            </div>
            <div className="font-mono-num mt-2 text-[12px] text-[var(--text-muted)]">
              Ngưỡng ≥ {gpa.classification.minGpa4.toFixed(2)}
            </div>
          </SpotlightCard>
        </StaggerItem>
      </StaggerContainer>

      {/* Main asymmetric row: >= 2/3 GPA trend chart (moment) + 1/3 attention list */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <SpotlightCard
          className="rounded-[12px] border p-5 lg:col-span-2"
          style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-[16px] font-medium text-[var(--text-primary)]">GPA theo học kỳ</h2>
              <p className="text-[13px] text-[var(--text-secondary)]">
                Đường xanh là ĐTB học kỳ, đường xám là ĐTB tích lũy
              </p>
            </div>
            <span className="font-mono-num text-[12px] text-[var(--text-muted)]">Thang 4.00</span>
          </div>

          <div className="mt-4 h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 12, right: 16, bottom: 4, left: -12 }}>
                <CartesianGrid stroke="var(--hairline-strong)" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: 'var(--text-muted)', fontSize: 12, fontFamily: 'var(--font-mono)' }}
                  axisLine={{ stroke: 'var(--hairline-strong)' }}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 4]}
                  ticks={[0, 1, 2, 2.5, 3.2, 3.6, 4]}
                  tick={{ fill: 'var(--text-muted)', fontSize: 12, fontFamily: 'var(--font-mono)' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--bg-card)',
                    borderColor: 'var(--hairline-strong)',
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="cumGpa"
                  name="GPA tích lũy"
                  stroke="var(--text-muted)"
                  strokeWidth={2}
                  dot={{ r: 3.5, fill: 'var(--text-muted)' }}
                />
                <Line
                  type="monotone"
                  dataKey="termGpa"
                  name="ĐTB học kỳ"
                  stroke="var(--accent)"
                  strokeWidth={2.5}
                  dot={{ r: 4.5, fill: 'var(--accent)' }}
                  activeDot={{ r: 6 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </SpotlightCard>

        <SpotlightCard
          className="rounded-[12px] border p-5"
          style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline)' }}
        >
          <h2 className="text-[16px] font-medium text-[var(--text-primary)]">Cần chú ý</h2>
          <ul className="mt-4 divide-y text-[13px]" style={{ borderColor: 'var(--hairline)' }}>
            {ungradedCount > 0 ? (
              <li className="py-3 first:pt-0">
                <button
                  type="button"
                  onClick={() => setActiveTab('grades')}
                  className="text-left hover:underline"
                >
                  <span className="font-mono-num font-medium text-[var(--warning)]">{ungradedCount}</span> học phần đang học chưa có điểm — bấm để mô phỏng GPA
                </button>
              </li>
            ) : null}

            {progress.mode === 'khht-fallback' ? (
              <li className="py-3">
                <button
                  type="button"
                  onClick={() => setActiveTab('progress')}
                  className="text-left text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:underline"
                >
                  Chưa có khung CTĐT đầy đủ, đang tính tiến trình theo KHHT và tổng tín chỉ nhập tay
                </button>
              </li>
            ) : null}

            {gpa.discrepancies.length > 0 ? (
              <li className="flex items-start gap-2 py-3 text-[var(--negative)]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
                <span>Phát hiện {gpa.discrepancies.length} học kỳ có số tự tính lệch số công bố của trường</span>
              </li>
            ) : null}

            {reminders.slice(0, 3).map((r) => (
              <li key={r.id} className="flex items-start justify-between gap-2 py-3">
                <span className="text-[var(--text-primary)]">{r.title}</span>
                <span className="font-mono-num shrink-0 text-[12px] text-[var(--text-muted)]">{r.date}</span>
              </li>
            ))}

            {reminders.length === 0 && ungradedCount === 0 ? (
              <li className="py-3 text-[var(--text-muted)]">Không có mục cảnh báo nào</li>
            ) : null}
          </ul>
        </SpotlightCard>
      </div>

      {/* Bottom row: Graduation forecast (US-10) + Training scores (US-13) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <SpotlightCard
          className="rounded-[12px] border p-5"
          style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <GraduationCap className="h-4 w-4 text-[var(--text-secondary)]" strokeWidth={1.5} />
              <h2 className="text-[16px] font-medium text-[var(--text-primary)]">Dự báo tốt nghiệp</h2>
            </div>
            <EstimateBadge />
          </div>

          <div className="mt-4 flex flex-wrap items-baseline gap-3">
            <span className="text-[22px] font-medium text-[var(--text-primary)]">{forecast.estimatedLabel}</span>
            <span className="font-mono-num text-[13px] text-[var(--text-secondary)]">
              còn {forecast.remainingCredits} TC ({forecast.termsNeeded} học kỳ)
            </span>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-4 text-[13px]">
            <label className="flex items-center gap-2 text-[var(--text-secondary)]">
              <span>Tốc độ mỗi học kỳ</span>
              <input
                type="number"
                min={6}
                max={20}
                value={pacePerTerm}
                onChange={(e) => setPacePerTerm(Math.max(6, Math.min(20, Number(e.target.value) || 14)))}
                className="font-mono-num h-8 w-16 rounded-[8px] border px-2 text-right text-[var(--text-primary)]"
                style={{ backgroundColor: 'var(--bg-page)', borderColor: 'var(--hairline-strong)' }}
              />
              <span>TC (tối đa 20)</span>
            </label>
          </div>

          <ul className="mt-3 space-y-1 text-[12px] text-[var(--text-muted)]">
            {forecast.assumptions.map((a) => (
              <li key={a}>— {a}</li>
            ))}
          </ul>
        </SpotlightCard>

        <SpotlightCard
          className="rounded-[12px] border p-5"
          style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline)' }}
        >
          <div className="flex items-center gap-2">
            <CalendarClock className="h-4 w-4 text-[var(--text-secondary)]" strokeWidth={1.5} />
            <h2 className="text-[16px] font-medium text-[var(--text-primary)]">Điểm rèn luyện theo học kỳ</h2>
          </div>
          {trainingTerms.length === 0 ? (
            <p className="mt-3 text-[13px] text-[var(--text-muted)]">Chưa có dữ liệu điểm rèn luyện từ bảng điểm.</p>
          ) : (
            <table className="mt-3 w-full text-[13px]">
              <thead>
                <tr className="border-b text-[var(--text-muted)]" style={{ borderColor: 'var(--hairline)' }}>
                  <th className="py-2 text-left font-normal">Học kỳ</th>
                  <th className="py-2 text-right font-normal">Điểm</th>
                  <th className="py-2 text-right font-normal">Xếp loại</th>
                </tr>
              </thead>
              <tbody>
                {trainingTerms.map((t) => (
                  <tr key={t.termKey} className="border-b" style={{ borderColor: 'var(--hairline)' }}>
                    <td className="py-2 text-[var(--text-primary)]">
                      {formatTermLabel({ academicYear: t.academicYear, term: t.term })}
                    </td>
                    <td className="font-mono-num py-2 text-right font-medium text-[var(--text-primary)]">
                      {t.official?.trainingScore}
                    </td>
                    <td className="py-2 text-right text-[var(--text-secondary)]">
                      {t.official?.trainingLabel ?? (t.official!.trainingScore! >= 90 ? 'Xuất sắc' : 'Tốt')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </SpotlightCard>
      </div>
    </div>
  );
}
