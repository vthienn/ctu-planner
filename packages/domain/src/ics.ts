import type { Exam, Section } from '@ctu-planner/schema';

// CTU standard period start/end times (24h, Vietnam time UTC+7)
const PERIOD_TIMES: Record<number, { start: [number, number]; end: [number, number] }> = {
  1: { start: [7, 0], end: [7, 50] },
  2: { start: [7, 50], end: [8, 40] },
  3: { start: [8, 50], end: [9, 40] },
  4: { start: [9, 40], end: [10, 30] },
  5: { start: [10, 40], end: [11, 30] },
  6: { start: [13, 30], end: [14, 20] },
  7: { start: [14, 20], end: [15, 10] },
  8: { start: [15, 20], end: [16, 10] },
  9: { start: [16, 10], end: [17, 0] },
  10: { start: [17, 45], end: [18, 35] },
  11: { start: [18, 35], end: [19, 25] },
  12: { start: [19, 30], end: [20, 20] },
  13: { start: [20, 20], end: [21, 10] },
};

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatIcsDateTime(d: Date, hour: number, minute: number): string {
  return `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}T${pad2(hour)}${pad2(minute)}00`;
}

function escapeIcs(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
}

/**
 * Generates RFC 5545 .ics calendar file from sections + optional exams.
 * semesterStartMonday: YYYY-MM-DD of Week 1 Monday.
 */
export function generateIcsCalendar(params: {
  sections: Section[];
  semesterStartMonday: string;
  exams?: Exam[];
  calendarName?: string;
}): string {
  const { sections, semesterStartMonday, exams = [], calendarName = 'Thời khóa biểu CTU' } = params;
  const [y, m, d] = semesterStartMonday.split('-').map(Number);
  const week1Monday = new Date(y || 2027, (m || 1) - 1, d || 1);
  const dtstamp = `${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`;

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//CTU Planner//Timetable//VI',
    'CALSCALE:GREGORIAN',
    `X-WR-CALNAME:${escapeIcs(calendarName)}`,
    'X-WR-TIMEZONE:Asia/Ho_Chi_Minh',
  ];

  let uidCounter = 1;
  for (const sec of sections) {
    for (const meeting of sec.meetings) {
      if (meeting.periods.length === 0) continue;
      const sortedPeriods = [...meeting.periods].sort((a, b) => a - b);
      const firstP = PERIOD_TIMES[sortedPeriods[0]!] ?? PERIOD_TIMES[1]!;
      const lastP = PERIOD_TIMES[sortedPeriods[sortedPeriods.length - 1]!] ?? PERIOD_TIMES[1]!;
      const weeks = meeting.weeks.length > 0 ? meeting.weeks : [1];

      for (const week of weeks) {
        const dayOffset = (week - 1) * 7 + (meeting.weekday - 2);
        const eventDate = new Date(week1Monday.getTime());
        eventDate.setDate(week1Monday.getDate() + dayOffset);

        lines.push('BEGIN:VEVENT');
        lines.push(`UID:ctu-planner-${uidCounter++}@local`);
        lines.push(`DTSTAMP:${dtstamp}`);
        lines.push(`DTSTART;TZID=Asia/Ho_Chi_Minh:${formatIcsDateTime(eventDate, firstP.start[0], firstP.start[1])}`);
        lines.push(`DTEND;TZID=Asia/Ho_Chi_Minh:${formatIcsDateTime(eventDate, lastP.end[0], lastP.end[1])}`);
        lines.push(`SUMMARY:${escapeIcs(`${sec.courseCode} (${sec.groupCode}) - ${sec.courseName}`)}`);
        if (meeting.room) lines.push(`LOCATION:${escapeIcs(meeting.room)}`);
        if (sec.instructor) lines.push(`DESCRIPTION:${escapeIcs(`Giảng viên: ${sec.instructor} | Tuần ${week}`)}`);
        lines.push('END:VEVENT');
      }
    }
  }

  for (const ex of exams) {
    const [ey, em, ed] = ex.date.split('-').map(Number);
    if (!ey || !em || !ed) continue;
    const examDate = new Date(ey, em - 1, ed);
    const p = ex.startPeriod ? PERIOD_TIMES[ex.startPeriod] : undefined;
    const startH = p?.start[0] ?? 7;
    const startM = p?.start[1] ?? 30;
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:ctu-planner-exam-${uidCounter++}@local`);
    lines.push(`DTSTAMP:${dtstamp}`);
    lines.push(`DTSTART;TZID=Asia/Ho_Chi_Minh:${formatIcsDateTime(examDate, startH, startM)}`);
    lines.push(`DTEND;TZID=Asia/Ho_Chi_Minh:${formatIcsDateTime(examDate, startH + 1, startM + 30)}`);
    lines.push(`SUMMARY:${escapeIcs(`Thi ${ex.courseCode}${ex.courseName ? ` - ${ex.courseName}` : ''}`)}`);
    if (ex.room) lines.push(`LOCATION:${escapeIcs(ex.room)}`);
    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}
