import {
  EXAMS_ADAPTER_VERSION,
  GRADES_ADAPTER_VERSION,
  PLAN_ADAPTER_VERSION,
  PROFILE_ADAPTER_VERSION,
  TIMETABLE_API_ADAPTER_VERSION,
  TRANSCRIPT_ADAPTER_VERSION,
  extractFormInDiemFields,
  isLoginPageHtml,
  parseDanhMucHocPhanJson,
  parseExamScheduleHtml,
  parseGradesTermHtml,
  parseHocPhanDaDangKyJson,
  parseInitCalendarJson,
  parsePlanHtml,
  parseProfileHtml,
  parseQuyDinhDangKyJson,
  parseTranscriptHtml,
  parseTuitionJson,
} from '@ctu-planner/adapters';
import {
  compareTermRef,
  parseSyncBundle,
  termKey,
  type Exam,
  type Registration,
  type Section,
  type SyncBundle,
  type SyncWarning,
  type TermRef,
  type TermResult,
  type TuitionSummary,
} from '@ctu-planner/schema';

declare const __EXT_ALLOWED_ORIGINS__: string[];
declare const __EXT_WEB_APP_URL__: string;

const EXT_VERSION = '0.2.0';
const WEB_APP_DEFAULT_URL = __EXT_WEB_APP_URL__;
const CTU_BASE = 'https://dkmh.ctu.edu.vn/htql/sinhvien';
const CTU_SV_BASE = 'https://dkmh.ctu.edu.vn/htql/sv/sinhvien';
const DKMH_API_BASE = 'https://dkmhback.ctu.edu.vn/api/v1/dangkyhocphan';
const TIMETABLE_ORIGINS = ['https://dkmhfe.ctu.edu.vn/*', 'https://dkmhback.ctu.edu.vn/*'];

const ALLOWED_ORIGINS = new Set<string>(__EXT_ALLOWED_ORIGINS__);

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function hasTimetablePermissions(): Promise<boolean> {
  return new Promise((resolve) => {
    chrome.permissions.contains({ origins: TIMETABLE_ORIGINS }, (granted) => {
      resolve(Boolean(granted));
    });
  });
}

async function fetchText(url: string, init?: RequestInit): Promise<string> {
  const res = await fetch(url, {
    credentials: 'include',
    redirect: 'follow',
    ...init,
  });
  if (!res.ok) {
    throw new Error(`HTTP_${res.status}`);
  }
  return res.text();
}

async function fetchJson(url: string, init?: RequestInit): Promise<unknown> {
  const res = await fetch(url, {
    credentials: 'include',
    redirect: 'follow',
    ...init,
  });
  if (res.status === 204) return null;
  if (!res.ok) {
    throw new Error(`HTTP_${res.status}`);
  }
  return res.json();
}

async function checkCtuLoggedIn(): Promise<boolean> {
  try {
    const html = await fetchText(`${CTU_BASE}/hindex.php`);
    if (isLoginPageHtml(html)) return false;
    return html.includes('THÔNG TIN SINH VIÊN') || html.includes('Mã SV');
  } catch {
    return false;
  }
}

/**
 * Strictly read-only sync of the currently logged-in student's CTU pages.
 * Never stores credentials, never mutates CTU state, always fetches fresh
 * formInDiem hidden fields (including __ncforminfo) before POST.
 */
async function performReadOnlySync(): Promise<
  { ok: true; bundle: SyncBundle } | { ok: false; code: 'AUTH_REQUIRED' | 'SYNC_FAILED'; message: string }
> {
  const warnings: SyncWarning[] = [];

  // 1. Profile (also verifies active CTU session)
  let profileHtml: string;
  try {
    profileHtml = await fetchText(`${CTU_BASE}/hindex.php`);
  } catch (err) {
    return {
      ok: false,
      code: 'SYNC_FAILED',
      message: `Không kết nối được hệ thống CTU (${String(err)}).`,
    };
  }

  if (isLoginPageHtml(profileHtml)) {
    return {
      ok: false,
      code: 'AUTH_REQUIRED',
      message: 'Bạn chưa đăng nhập hệ thống quản lý đào tạo CTU.',
    };
  }

  let student: SyncBundle['student'];
  try {
    student = parseProfileHtml(profileHtml);
  } catch (err) {
    if (err instanceof Error && err.message === 'AUTH_REQUIRED') {
      return { ok: false, code: 'AUTH_REQUIRED', message: 'Phiên đăng nhập CTU đã hết hạn.' };
    }
    warnings.push({ step: 'profile', message: 'Không đọc được hồ sơ sinh viên.' });
  }

  await delay(180);

  // 2. KHHT toàn khóa
  let plan: SyncBundle['plan'];
  try {
    const planHtml = await fetchText(`${CTU_BASE}/ctdt/codes/sindex.php?mID=S101`);
    plan = parsePlanHtml(planHtml);
  } catch {
    warnings.push({
      step: 'plan',
      message: 'Không đọc được Kế hoạch học tập. Hệ thống CTU có thể đã đổi giao diện.',
    });
  }

  await delay(180);

  // 3. Transcript (2-step: GET formInDiem -> POST HamInBangDiemSinhVien.php with IN=tatca)
  const termsByKey = new Map<string, TermResult>();
  try {
    const formHtml = await fetchText(`${CTU_BASE}/qldiem/codes/index.php?mID=101`);
    const hiddenFields = extractFormInDiemFields(formHtml);
    const body = new URLSearchParams(hiddenFields);
    body.set('IN', 'tatca');
    body.set('rdoInDiem', 'rdoInTatCa');

    await delay(150);
    const transcriptHtml = await fetchText(`${CTU_BASE}/qldiem/codes/HamInBangDiemSinhVien.php`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });
    const parsed = parseTranscriptHtml(transcriptHtml);
    if (student && parsed.programName) {
      student = { ...student, programName: parsed.programName };
    }
    for (const t of parsed.terms) {
      termsByKey.set(termKey(t), t);
    }
  } catch {
    warnings.push({
      step: 'transcript',
      message: 'Không đọc được bảng điểm cá nhân (D5050A0). Thử lại hoặc nhập file JSON.',
    });
  }

  await delay(180);

  // 4. Current provisional term via Xem điểm học kỳ (since "In tất cả" omits unfinalized term)
  try {
    const currentTermHtml = await fetchText(`${CTU_BASE}/qldiem/codes/index.php?mID=201`);
    const currentTerm = parseGradesTermHtml(currentTermHtml);
    const key = termKey(currentTerm);
    if (!termsByKey.has(key)) {
      termsByKey.set(key, currentTerm);
    }
  } catch {
    warnings.push({
      step: 'grades',
      message: 'Không đọc được học kỳ hiện tại từ trang Xem điểm học kỳ.',
    });
  }

  const sortedTerms = [...termsByKey.values()].sort(compareTermRef);
  const latestTermRef: TermRef = sortedTerms.length > 0
    ? {
        academicYear: sortedTerms[sortedTerms.length - 1]!.academicYear,
        term: sortedTerms[sortedTerms.length - 1]!.term,
      }
    : { academicYear: new Date().getFullYear(), term: 2 };

  // 5. Timetable, Open Course Groups & Provisional Tuition (optional_host_permissions for dkmhfe/dkmhback)
  let registration: Registration | undefined;
  let openSections: Section[] | undefined;
  let tuition: TuitionSummary | undefined;

  const canAccessTimetable = await hasTimetablePermissions();
  if (!canAccessTimetable) {
    warnings.push({
      step: 'timetable-permission',
      message:
        'Chưa cấp quyền đọc cổng Thời khóa biểu (dkmhfe.ctu.edu.vn). Mở popup Sổ Điểm Sync và bấm "Bật đồng bộ Thời khóa biểu" để lấy TKB và nhóm lớp mở.',
    });
  } else {
    try {
      // 5a. Registration rules -> current registration term & open/locked status
      let regTerm: TermRef = latestTermRef;
      let registrationWindow: string | undefined;
      let isRegistrationOpen = false;

      try {
        const rulesJson = await fetchJson(`${DKMH_API_BASE}/sinhvien/quydinhdangky`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: '{}',
        });
        const rules = parseQuyDinhDangKyJson(rulesJson);
        if (rules) {
          regTerm = { academicYear: rules.academicYear, term: rules.term };
          registrationWindow = rules.registrationWindow;
          isRegistrationOpen = rules.isRegistrationOpen;
        }
      } catch {
        // Fallback to latestTermRef if quydinhdangky fails
      }

      await delay(140);

      // 5b. Registered timetable: try BOTH hocphandadangky (works before semester start date e.g. 04/01/2027)
      // and initcalendar, merging them so pre-semester registered courses are never empty.
      const regByKey = new Map<string, Section>();
      const reqPayload = JSON.stringify({
        namhoc: regTerm.academicYear,
        hocky: String(regTerm.term),
        dkmh_tu_dien_nien_khoa_nam_hoc: regTerm.academicYear,
        dkmh_tu_dien_hoc_ky_ma: String(regTerm.term),
      });

      try {
        const regJson = await fetchJson(`${DKMH_API_BASE}/hocphandadangky`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: reqPayload,
        });
        for (const s of parseHocPhanDaDangKyJson(regJson, regTerm)) {
          regByKey.set(`${s.courseCode}__${s.groupCode}`, s);
        }
      } catch {
        // Fallback to initcalendar below
      }

      await delay(120);

      try {
        const calJson = await fetchJson(`${DKMH_API_BASE}/initcalendar`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: reqPayload,
        });
        for (const s of parseInitCalendarJson(calJson, regTerm)) {
          const k = `${s.courseCode}__${s.groupCode}`;
          const existing = regByKey.get(k);
          if (!existing || existing.meetings.length === 0) {
            regByKey.set(k, s);
          }
        }
      } catch {
        if (regByKey.size === 0) {
          warnings.push({
            step: 'timetable',
            message: 'Không đọc được thời khóa biểu đã đăng ký từ dkmhback.ctu.edu.vn.',
          });
        }
      }

      const registeredSections = [...regByKey.values()].sort(
        (a, b) => a.courseCode.localeCompare(b.courseCode) || a.groupCode.localeCompare(b.groupCode)
      );

      // 5c. Open course groups (danhmuchocphan) for courses in this term's KHHT + registered courses
      const targetCourseCodes = new Set<string>();
      for (const s of registeredSections) {
        if (s.credits > 0) targetCourseCodes.add(s.courseCode);
      }
      for (const p of plan ?? []) {
        if (p.academicYear === regTerm.academicYear && p.term === regTerm.term && p.credits > 0) {
          targetCourseCodes.add(p.courseCode);
        }
      }

      const collectedOpen: Section[] = [];
      const codesToQuery = [...targetCourseCodes].slice(0, 12);

      // During open registration (or probe first course to confirm if open groups are available)
      if (codesToQuery.length > 0) {
        const queryList = isRegistrationOpen ? codesToQuery : codesToQuery.slice(0, 1);
        let probedOpen = false;

        for (let i = 0; i < queryList.length; i++) {
          const code = queryList[i]!;
          await delay(120);
          try {
            const url = `${DKMH_API_BASE}/sinhvien/danhmuchocphan?dkmh_tu_dien_nien_khoa_nam_hoc=${encodeURIComponent(
              String(regTerm.academicYear)
            )}&dkmh_tu_dien_hoc_ky_ma=${encodeURIComponent(String(regTerm.term))}&dkmh_tu_dien_hoc_phan_ma=${encodeURIComponent(
              code
            )}`;
            const dmJson = await fetchJson(url);
            const parsedOpen = parseDanhMucHocPhanJson(dmJson, regTerm);
            if (parsedOpen.length > 0) {
              probedOpen = true;
              collectedOpen.push(...parsedOpen);
            }
          } catch {
            // Skip individual course lookup failure
          }
        }

        // If outside parsed window but probe returned open groups (e.g. extended adjustment window), fetch the rest too
        if (!isRegistrationOpen && probedOpen && codesToQuery.length > 1) {
          for (let i = 1; i < codesToQuery.length; i++) {
            const code = codesToQuery[i]!;
            await delay(120);
            try {
              const url = `${DKMH_API_BASE}/sinhvien/danhmuchocphan?dkmh_tu_dien_nien_khoa_nam_hoc=${encodeURIComponent(
                String(regTerm.academicYear)
              )}&dkmh_tu_dien_hoc_ky_ma=${encodeURIComponent(String(regTerm.term))}&dkmh_tu_dien_hoc_phan_ma=${encodeURIComponent(
                code
              )}`;
              const dmJson = await fetchJson(url);
              collectedOpen.push(...parseDanhMucHocPhanJson(dmJson, regTerm));
            } catch {
              // Skip individual failure
            }
          }
        }
      }

      if (registeredSections.length > 0 || collectedOpen.length > 0) {
        const regCredits = registeredSections.reduce((sum, s) => sum + s.credits, 0);
        const mode: Registration['mode'] =
          isRegistrationOpen && collectedOpen.length > 0 ? 'registration-open' : 'locked';

        registration = {
          academicYear: regTerm.academicYear,
          term: regTerm.term,
          registeredCredits: regCredits,
          limitCredits: 20,
          mode,
          ...(registrationWindow ? { registrationWindow } : {}),
          sections: registeredSections,
        };
      }

      if (collectedOpen.length > 0) {
        openSections = collectedOpen;
      }

      // 5d. Provisional tuition summary
      await delay(120);
      try {
        const tuitionJson = await fetchJson(`${DKMH_API_BASE}/sinhvien/thongtinhocphitam`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: '{}',
        });
        const parsedTuition = parseTuitionJson(tuitionJson, regTerm);
        if (parsedTuition) {
          tuition = parsedTuition;
        }
      } catch {
        // Optional tuition summary — ignore silently if unavailable
      }
    } catch {
      warnings.push({
        step: 'timetable',
        message: 'Không kết nối được cổng Đăng ký học phần (dkmhfe/dkmhback). Mở mục Đăng ký học phần trên CTU một lần rồi thử đồng bộ lại.',
      });
    }
  }

  // 6. Exam Schedule (ALWAYS LAST so any redirect on /htql/sv/ never affects steps 1-5)
  let exams: Exam[] | undefined;
  try {
    await delay(150);
    const examHtml = await fetchText(`${CTU_SV_BASE}/lichthi/xemlichthi`);
    if (!isLoginPageHtml(examHtml)) {
      const parsedExams = parseExamScheduleHtml(examHtml, latestTermRef);
      if (parsedExams.length > 0) {
        exams = parsedExams;
      }
    }
  } catch {
    // Exam schedule is optional; do not fail sync if /htql/sv/ session is not initialized
  }

  const rawBundle: SyncBundle = {
    schemaVersion: '1.0',
    source: 'ctu-sync',
    adapterVersions: {
      profile: PROFILE_ADAPTER_VERSION,
      plan: PLAN_ADAPTER_VERSION,
      transcript: TRANSCRIPT_ADAPTER_VERSION,
      grades: GRADES_ADAPTER_VERSION,
      timetableApi: TIMETABLE_API_ADAPTER_VERSION,
      exams: EXAMS_ADAPTER_VERSION,
    },
    fetchedAt: new Date().toISOString(),
    ...(student ? { student } : {}),
    ...(plan ? { plan } : {}),
    terms: sortedTerms,
    ...(registration ? { registration } : {}),
    ...(openSections ? { openSections } : {}),
    ...(exams ? { exams } : {}),
    ...(tuition ? { tuition } : {}),
    ...(warnings.length > 0 ? { warnings } : {}),
  };

  const validated = parseSyncBundle(rawBundle);
  if (!validated.ok) {
    return {
      ok: false,
      code: 'SYNC_FAILED',
      message: `Dữ liệu đọc được không hợp lệ (${validated.error}).`,
    };
  }

  await chrome.storage.local.set({
    lastSyncAt: validated.data.fetchedAt,
    lastBundle: validated.data,
  });

  return { ok: true, bundle: validated.data };
}

chrome.runtime.onMessageExternal.addListener((message, sender, sendResponse) => {
  const origin = sender.origin ?? '';
  if (!ALLOWED_ORIGINS.has(origin)) {
    sendResponse({ ok: false, code: 'FORBIDDEN_ORIGIN', message: 'Origin không được phép.' });
    return false;
  }

  if (message?.type === 'PING') {
    Promise.all([checkCtuLoggedIn(), hasTimetablePermissions()]).then(
      ([loggedIn, timetablePermissionGranted]) => {
        chrome.storage.local.get(['lastSyncAt'], (st) => {
          sendResponse({
            ok: true,
            version: EXT_VERSION,
            loggedIn,
            timetablePermissionGranted,
            lastSyncAt: st.lastSyncAt ?? null,
          });
        });
      }
    );
    return true;
  }

  if (message?.type === 'SYNC') {
    performReadOnlySync().then((result) => {
      if (!result.ok && result.code === 'AUTH_REQUIRED' && message.openLoginOnAuthError) {
        chrome.tabs.create({ url: `${CTU_BASE}/hindex.php` });
      }
      sendResponse(result);
    });
    return true;
  }

  if (message?.type === 'OPEN_CTU_LOGIN') {
    chrome.tabs.create({ url: `${CTU_BASE}/hindex.php` });
    sendResponse({ ok: true });
    return false;
  }

  return false;
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === 'POPUP_STATUS') {
    Promise.all([checkCtuLoggedIn(), hasTimetablePermissions()]).then(
      ([loggedIn, timetablePermissionGranted]) => {
        chrome.storage.local.get(['lastSyncAt', 'lastBundle'], (st) => {
          sendResponse({
            version: EXT_VERSION,
            loggedIn,
            timetablePermissionGranted,
            lastSyncAt: st.lastSyncAt ?? null,
            hasBundle: Boolean(st.lastBundle),
          });
        });
      }
    );
    return true;
  }

  if (message?.type === 'POPUP_SYNC') {
    performReadOnlySync().then((res) => sendResponse(res));
    return true;
  }

  if (message?.type === 'POPUP_OPEN_WEB') {
    chrome.tabs.create({ url: WEB_APP_DEFAULT_URL });
    sendResponse({ ok: true });
    return false;
  }

  if (message?.type === 'POPUP_OPEN_CTU') {
    chrome.tabs.create({ url: `${CTU_BASE}/hindex.php` });
    sendResponse({ ok: true });
    return false;
  }

  if (message?.type === 'POPUP_GET_LAST_BUNDLE') {
    chrome.storage.local.get(['lastBundle'], (st) => {
      sendResponse({ bundle: st.lastBundle ?? null });
    });
    return true;
  }

  return false;
});
