import type {
  MeetingTime,
  Section,
  TermNumber,
  TermRef,
  TuitionSummary,
  Weekday,
} from '@ctu-planner/schema';

export const TIMETABLE_API_ADAPTER_VERSION = '1.1.0';

function toTermNumber(val: unknown): TermNumber {
  const n = Number(val);
  if (n === 1 || n === 2 || n === 3) return n;
  return 1;
}

function toWeekday(val: unknown): Weekday | null {
  const n = Number(val);
  if (n >= 2 && n <= 8) return n as Weekday;
  return null;
}

/**
 * Parse a 13-char CTU period mask like "123----------", "---45--------", "-----6789----", "---------012-"
 */
export function parsePeriodMask(mask: string): number[] {
  const periods: number[] = [];
  const trimmed = (mask || '').trim();
  for (let i = 0; i < Math.min(trimmed.length, 13); i++) {
    const ch = trimmed[i];
    if (ch && ch !== '-' && ch !== ' ' && ch !== '_') {
      periods.push(i + 1);
    }
  }
  return periods;
}

function parseVnDate(dmy: string): Date | null {
  const m = dmy.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return null;
  const d = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  return Number.isNaN(d.getTime()) ? null : d;
}

export interface RegistrationRuleInfo {
  academicYear: number;
  term: TermNumber;
  registrationWindow?: string;
  isRegistrationOpen: boolean;
}

/**
 * Parse POST /api/v1/dangkyhocphan/sinhvien/quydinhdangky response.
 * Detects current academic year/term and whether today falls within any registration period window.
 */
export function parseQuyDinhDangKyJson(
  json: unknown,
  now: Date = new Date()
): RegistrationRuleInfo | null {
  if (!json || typeof json !== 'object') return null;
  const root = json as { data?: Record<string, unknown> };
  const data = root.data;
  if (!data || typeof data !== 'object') return null;

  const academicYear = Number(data.namhoc) || now.getFullYear();
  const term = toTermNumber(data.hocky);

  const windows: string[] = [];
  let isRegistrationOpen = false;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

  const quyDinh = Array.isArray(data.quyDinh) ? data.quyDinh : [];
  for (const row of quyDinh) {
    if (!row || typeof row !== 'object') continue;
    const r = row as {
      leftData?: Array<{ value?: string }>;
      rightData?: Array<{ value?: string }>;
    };
    const allTexts = [
      ...(Array.isArray(r.leftData) ? r.leftData : []),
      ...(Array.isArray(r.rightData) ? r.rightData : []),
    ]
      .map((item) => (typeof item?.value === 'string' ? item.value.trim() : ''))
      .filter(Boolean);

    const joined = allTexts.join(' ');
    const isRegRow = /đăng ký|đợt|điều chỉnh/i.test(joined);

    const rangeRe = /(\d{1,2}\/\d{1,2}\/\d{4})\s*[-–]\s*(\d{1,2}\/\d{1,2}\/\d{4})/g;
    let match: RegExpExecArray | null;
    while ((match = rangeRe.exec(joined)) !== null) {
      const start = parseVnDate(match[1]!);
      const end = parseVnDate(match[2]!);
      if (start && end) {
        if (isRegRow) {
          windows.push(`${match[1]} – ${match[2]}`);
          if (today >= start.getTime() && today <= end.getTime()) {
            isRegistrationOpen = true;
          }
        }
      }
    }
  }

  return {
    academicYear,
    term,
    registrationWindow: windows.length > 0 ? windows.join(' | ') : undefined,
    isRegistrationOpen,
  };
}

/**
 * Parse POST /api/v1/dangkyhocphan/initcalendar response into registered Section[].
 * Merges weekly calendar events belonging to the same (courseCode, groupCode) & (weekday, periods, room).
 */
export function parseInitCalendarJson(json: unknown, fallbackTermRef: TermRef): Section[] {
  if (!json || typeof json !== 'object') return [];
  const root = json as { data?: { data_calendar?: unknown[] } };
  const events = Array.isArray(root.data?.data_calendar) ? root.data!.data_calendar : [];
  if (events.length === 0) return [];

  const sectionMap = new Map<
    string,
    {
      section: Omit<Section, 'meetings'>;
      meetingsMap: Map<string, { weekday: Weekday; periods: number[]; room: string; weeks: Set<number> }>;
    }
  >();

  for (const raw of events) {
    if (!raw || typeof raw !== 'object') continue;
    const ev = raw as Record<string, unknown>;
    const courseCode = String(ev.dkmh_tu_dien_hoc_phan_ma ?? '').trim();
    const courseName = String(ev.dkmh_tu_dien_hoc_phan_ten_vn ?? '').trim();
    const groupCode = String(ev.dkmh_nhom_hoc_phan_ma ?? '').trim();
    if (!courseCode || !groupCode) continue;

    const credits = Math.max(0, Math.round(Number(ev.dkmh_tu_dien_hoc_phan_so_tin_chi ?? 0)));
    const instructor = String(ev.dkmh_tu_dien_giang_vien_ten_vn ?? '').trim() || undefined;
    const weekday = toWeekday(ev.dkmh_thu_trong_tuan_ma);
    const startPeriod = Number(ev.dkmh_tu_dien_tiet_hoc_stt);
    const periodCount = Number(ev.dkmh_thoi_khoa_bieu_so_tiet);
    const room = String(ev.dkmh_tu_dien_phong_hoc_ten ?? '').trim() || '—';
    const weekStart = Number(ev.dkmh_thoi_khoa_bieu_tuan_bat_dau);
    const weekEnd = Number(ev.dkmh_thoi_khoa_bieu_tuan_ket_thuc);

    const secKey = `${courseCode}__${groupCode}`;
    if (!sectionMap.has(secKey)) {
      sectionMap.set(secKey, {
        section: {
          academicYear: fallbackTermRef.academicYear,
          term: fallbackTermRef.term,
          courseCode,
          courseName: courseName || courseCode,
          credits,
          groupCode,
          instructor,
          status: 'registered',
        },
        meetingsMap: new Map(),
      });
    }

    if (weekday && Number.isInteger(startPeriod) && startPeriod >= 1 && Number.isInteger(periodCount) && periodCount >= 1) {
      const periods: number[] = [];
      for (let p = startPeriod; p < Math.min(14, startPeriod + periodCount); p++) {
        periods.push(p);
      }
      const mKey = `${weekday}:${periods.join(',')}:${room}`;
      const bucket = sectionMap.get(secKey)!.meetingsMap;
      if (!bucket.has(mKey)) {
        bucket.set(mKey, { weekday, periods, room, weeks: new Set<number>() });
      }
      const wSet = bucket.get(mKey)!.weeks;
      if (Number.isInteger(weekStart) && Number.isInteger(weekEnd) && weekStart >= 1 && weekEnd >= weekStart && weekEnd <= 25) {
        for (let w = weekStart; w <= weekEnd; w++) wSet.add(w);
      }
    }
  }

  const out: Section[] = [];
  for (const { section, meetingsMap } of sectionMap.values()) {
    const meetings: MeetingTime[] = [...meetingsMap.values()]
      .map((m) => ({
        weekday: m.weekday,
        periods: m.periods,
        room: m.room,
        weeks: [...m.weeks].sort((a, b) => a - b),
      }))
      .sort((a, b) => a.weekday - b.weekday || (a.periods[0] ?? 0) - (b.periods[0] ?? 0));

    out.push({ ...section, meetings });
  }

  return out.sort(
    (a, b) => a.courseCode.localeCompare(b.courseCode) || a.groupCode.localeCompare(b.groupCode)
  );
}

/**
 * Parse GET /api/v1/dangkyhocphan/sinhvien/danhmuchocphan response into open Section[].
 * Groups multiple weekly meeting rows sharing the same (courseCode, groupCode).
 */
export function parseDanhMucHocPhanJson(json: unknown, termRef: TermRef): Section[] {
  if (!json || typeof json !== 'object') return [];
  const root = json as { data?: { data?: unknown[] } | unknown[] };
  const rows = Array.isArray((root.data as { data?: unknown[] } | undefined)?.data)
    ? ((root.data as { data: unknown[] }).data)
    : Array.isArray(root.data)
    ? root.data
    : [];

  if (rows.length === 0) return [];

  const sectionMap = new Map<
    string,
    {
      section: Omit<Section, 'meetings'>;
      meetings: MeetingTime[];
      seenMeetingKeys: Set<string>;
    }
  >();

  for (const raw of rows) {
    if (!raw || typeof raw !== 'object') continue;
    const r = raw as Record<string, unknown>;
    const courseCode = String(r.dkmh_tu_dien_hoc_phan_ma ?? '').trim();
    const courseName = String(r.dkmh_tu_dien_hoc_phan_ten_vn ?? '').trim();
    const groupCode = String(r.dkmh_nhom_hoc_phan_ma ?? '').trim();
    if (!courseCode || !groupCode) continue;

    const credits = Math.max(0, Math.round(Number(r.dkmh_tu_dien_hoc_phan_so_tin_chi ?? 0)));
    const instructor = String(r.dkmh_tu_dien_giang_vien_ten_vn ?? '').trim() || undefined;
    const capacityRaw = Number(r.dkmh_tu_dien_lop_hoc_phan_si_so);
    const remainingRaw = Number(r.si_so_con_lai);
    const capacity = Number.isFinite(capacityRaw) && capacityRaw >= 0 ? Math.round(capacityRaw) : undefined;
    const remainingSeats =
      Number.isFinite(remainingRaw) && remainingRaw >= 0 ? Math.round(remainingRaw) : undefined;
    const enrolled =
      capacity !== undefined && remainingSeats !== undefined
        ? Math.max(0, capacity - remainingSeats)
        : undefined;

    const secKey = `${courseCode}__${groupCode}`;
    if (!sectionMap.has(secKey)) {
      sectionMap.set(secKey, {
        section: {
          academicYear: termRef.academicYear,
          term: termRef.term,
          courseCode,
          courseName: courseName || courseCode,
          credits,
          groupCode,
          instructor,
          capacity,
          enrolled,
          remainingSeats,
          status: 'open',
        },
        meetings: [],
        seenMeetingKeys: new Set(),
      });
    }

    const weekday = toWeekday(r.dkmh_thu_trong_tuan_ma);
    const periods = parsePeriodMask(String(r.tiet_hoc ?? ''));
    const room = String(r.dkmh_tu_dien_phong_hoc_ten ?? '').trim() || '—';

    const weeks: number[] = [];
    for (let w = 1; w <= 25; w++) {
      const flag = String(r[`tuanhoc-${w}`] ?? '').trim().toLowerCase();
      if (flag && flag !== '-' && flag !== '0') {
        weeks.push(w);
      }
    }

    if (weekday && periods.length > 0) {
      const mKey = `${weekday}:${periods.join(',')}:${room}`;
      const entry = sectionMap.get(secKey)!;
      if (!entry.seenMeetingKeys.has(mKey)) {
        entry.seenMeetingKeys.add(mKey);
        entry.meetings.push({ weekday, periods, room, weeks });
      }
    }
  }

  return [...sectionMap.values()]
    .map(({ section, meetings }) => ({
      ...section,
      meetings: meetings.sort(
        (a, b) => a.weekday - b.weekday || (a.periods[0] ?? 0) - (b.periods[0] ?? 0)
      ),
    }))
    .sort((a, b) => a.courseCode.localeCompare(b.courseCode) || a.groupCode.localeCompare(b.groupCode));
}

/**
 * Parse POST /api/v1/dangkyhocphan/hocphandadangky response into registered Section[].
 * Works even before the semester start date (e.g. HK2 starting 04/01/2027) when initcalendar
 * for the current week may return empty.
 */
export function parseHocPhanDaDangKyJson(json: unknown, termRef: TermRef): Section[] {
  if (!json || typeof json !== 'object') return [];
  const root = json as Record<string, unknown>;
  const data = root.data;

  // Collect candidate arrays containing schedule rows (CTU nests timetable rows under data.tkb / data.data / data.danhsach / data)
  const candidateArrays: unknown[][] = [];
  if (Array.isArray(data)) {
    candidateArrays.push(data);
  } else if (data && typeof data === 'object') {
    const obj = data as Record<string, unknown>;
    for (const key of ['tkb', 'data_tkb', 'thoikhoabieu', 'data', 'danhsach', 'hocphandadangky']) {
      if (Array.isArray(obj[key])) {
        candidateArrays.push(obj[key] as unknown[]);
      }
    }
    // Also scan any nested array that holds objects with dkmh_tu_dien_hoc_phan_ma
    for (const val of Object.values(obj)) {
      if (
        Array.isArray(val) &&
        val.length > 0 &&
        typeof val[0] === 'object' &&
        val[0] !== null &&
        'dkmh_tu_dien_hoc_phan_ma' in (val[0] as Record<string, unknown>) &&
        !candidateArrays.includes(val)
      ) {
        candidateArrays.push(val);
      }
    }
  }

  for (const arr of candidateArrays) {
    const parsed = parseDanhMucHocPhanJson({ data: { data: arr } }, termRef);
    if (parsed.length > 0) {
      return parsed.map((s) => ({ ...s, status: 'registered' }));
    }
  }

  return [];
}

/**
 * Parse POST /api/v1/dangkyhocphan/sinhvien/thongtinhocphitam response into TuitionSummary.
 */
export function parseTuitionJson(json: unknown, termRef?: TermRef): TuitionSummary | null {
  if (!json || typeof json !== 'object') return null;
  const root = json as { data?: { danhsachmh?: unknown[] } };
  const rows = Array.isArray(root.data?.danhsachmh) ? root.data!.danhsachmh : [];
  if (rows.length === 0) return null;

  const summary: TuitionSummary = {
    academicYear: termRef?.academicYear,
    term: termRef?.term,
  };

  for (const raw of rows) {
    if (!raw || typeof raw !== 'object') continue;
    const r = raw as Record<string, unknown>;
    const label = String(r.dkmh_tu_dien_hoc_phan_ten_vn ?? r.dkmh_tu_dien_hoc_phan_ma ?? '').trim();
    const amount = String(r.thanh_tien ?? '').trim();
    if (/tổng số tín chỉ/i.test(label)) {
      const tc = Number(r.tin_chi_hoc_phi ?? amount);
      if (Number.isFinite(tc)) summary.totalCredits = tc;
    } else if (/tổng cộng đã đóng/i.test(label)) {
      if (amount) summary.paidAmountText = amount;
    } else if (/tổng cộng/i.test(label)) {
      if (amount) summary.totalAmountText = amount;
    } else if (/nợ học phí/i.test(label)) {
      if (amount) summary.debtAmountText = amount;
    } else if (/phải đóng/i.test(label)) {
      if (amount) summary.payableAmountText = amount;
    }
  }

  if (
    summary.totalCredits === undefined &&
    !summary.totalAmountText &&
    !summary.payableAmountText
  ) {
    return null;
  }

  return summary;
}
