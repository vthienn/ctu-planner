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
}

/**
 * Signature visual detail (design.md §1): 13-cell period strip representing CTU periods 1–13.
 * Used exclusively wherever a course section's schedule is shown.
 */
export function PeriodStrip({
  courseCode,
  weekday,
  periods,
  room,
  lang = 'vi',
  isDark = false,
}: PeriodStripProps) {
  const activeSet = new Set(periods);
  const color = hashCourseColor(courseCode);
  const range = formatPeriodsRange(periods);

  return (
    <div className="flex flex-wrap items-center gap-2 text-[12px] text-[var(--text-secondary)]">
      <span className="font-mono-num min-w-[78px] text-[var(--text-primary)]">
        {weekdayLabel(weekday, lang)}, {lang === 'en' ? 'P' : 'tiết'} {range}
      </span>
      <div
        className="inline-flex items-center gap-[2px]"
        role="img"
        aria-label={`${weekdayLabel(weekday, lang)}, tiết ${range}`}
      >
        {Array.from({ length: 13 }, (_, idx) => {
          const p = idx + 1;
          const on = activeSet.has(p);
          return (
            <span
              key={p}
              title={`Tiết ${p}`}
              className="inline-block h-[10px] w-[7px] rounded-[2px] border"
              style={
                on
                  ? {
                      backgroundColor: isDark ? color.darkBorder : color.lightBorder,
                      borderColor: isDark ? color.darkBorder : color.lightBorder,
                    }
                  : {
                      backgroundColor: 'transparent',
                      borderColor: 'var(--hairline-strong)',
                    }
              }
            />
          );
        })}
      </div>
      {room ? <span className="font-mono-num text-[var(--text-muted)]">{room}</span> : null}
    </div>
  );
}
