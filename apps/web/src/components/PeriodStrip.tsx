import { hashCourseColor } from '@ctu-planner/ui-tokens';
import { formatPeriodsRange, weekdayLabel } from '@ctu-planner/domain';
import type { Weekday } from '@ctu-planner/schema';

interface PeriodStripProps {
  courseCode: string;
  weekday: Weekday;
  periods: number[];
  room?: string;
  lang?: 'vi' | 'en';
  isDark?: boolean;
  /** Optional custom pastel accent color to stay 100% synced with Timetable Course Color System */
  accentColor?: string;
}

/**
 * Mini period matrix representing CTU periods 1–12/13.
 */
export function PeriodStrip({
  courseCode,
  weekday,
  periods,
  room,
  lang = 'vi',
  isDark = false,
  accentColor,
}: PeriodStripProps) {
  const activeSet = new Set(periods);
  const color = hashCourseColor(courseCode);
  const fill = accentColor ?? (isDark ? color.darkBorder : color.lightBorder);
  const range = formatPeriodsRange(periods);

  return (
    <div className="flex items-center justify-between gap-2 text-[11.5px] text-[var(--text-secondary)]">
      <div className="flex min-w-0 items-center gap-1.5">
        <span className="tabular-nums shrink-0 font-medium text-[var(--text-primary)]">
          {weekdayLabel(weekday, lang)}, {lang === 'en' ? 'P' : 'tiết'} {range}
        </span>
        <div
          className="inline-flex items-center gap-[2px]"
          role="img"
          aria-label={`${weekdayLabel(weekday, lang)}, tiết ${range}`}
        >
          {Array.from({ length: 12 }, (_, idx) => {
            const p = idx + 1;
            const on = activeSet.has(p);
            return (
              <span
                key={p}
                title={`Tiết ${p}`}
                className="inline-block h-[9px] w-[6px] rounded-[2px] border"
                style={
                  on
                    ? {
                        backgroundColor: fill,
                        borderColor: fill,
                      }
                    : {
                        backgroundColor: 'var(--bg-page)',
                        borderColor: 'var(--hairline)',
                      }
                }
              />
            );
          })}
        </div>
      </div>
      {room ? <span className="font-mono-num shrink-0 text-[11px] text-[var(--text-muted)]">{room}</span> : null}
    </div>
  );
}
