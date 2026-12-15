import { create } from 'zustand';
import type { Curriculum, PlanEntry, Section, SyncBundle } from '@ctu-planner/schema';
import type { ScoreComponent, WhatIfMap, WhatIfOverride } from '@ctu-planner/domain';
import { db, type ReminderItem, type TimetableScenario } from './db';
import { DEMO_SYNC_BUNDLE } from './sampleBundle';
import i18n from './i18n';

export type NavTab =
  | 'overview'
  | 'grades'
  | 'progress'
  | 'roadmap'
  | 'timetable'
  | 'reminders'
  | 'data';

export type ThemeMode = 'light' | 'dark' | 'system';

export interface ConsentState {
  granted: boolean;
  grantedAt?: string;
  persist: boolean;
}

interface PlannerState {
  ready: boolean;
  activeTab: NavTab;
  theme: ThemeMode;
  lang: 'vi' | 'en';
  sidebarCollapsed: boolean;
  reducedMotion: boolean;
  extensionId: string;
  consent: ConsentState;
  bundle: SyncBundle | null;
  whatIf: WhatIfMap;
  courseComponents: Record<string, ScoreComponent[]>;
  scenarios: TimetableScenario[];
  activeScenarioId: string | null;
  reminders: ReminderItem[];
  manualTotalCredits: number | null;
  semesterStartMonday: string;
  syncStatus: 'idle' | 'syncing' | 'error' | 'done';
  syncMessage: string | null;
  consentModalOpen: boolean;

  hydrate: () => Promise<void>;
  setActiveTab: (tab: NavTab) => void;
  setTheme: (theme: ThemeMode) => Promise<void>;
  setLang: (lang: 'vi' | 'en') => Promise<void>;
  toggleSidebar: () => Promise<void>;
  setReducedMotion: (reduced: boolean) => Promise<void>;
  setExtensionId: (id: string) => Promise<void>;
  setConsentModalOpen: (open: boolean) => void;
  grantConsent: (persist: boolean) => Promise<void>;
  setBundle: (bundle: SyncBundle, persistOverride?: boolean) => Promise<void>;
  loadDemoData: () => Promise<void>;
  setWhatIfGrade: (key: string, override: WhatIfOverride | null) => Promise<void>;
  resetWhatIf: () => Promise<void>;
  setCourseComponents: (courseCode: string, components: ScoreComponent[]) => Promise<void>;
  setManualTotalCredits: (credits: number | null) => Promise<void>;
  setSemesterStartMonday: (date: string) => Promise<void>;
  importCurriculum: (curriculum: Curriculum) => Promise<void>;
  importStudyPlan: (plan: PlanEntry[], curriculum?: Curriculum) => Promise<void>;
  saveScenario: (scenario: TimetableScenario) => Promise<void>;
  deleteScenario: (id: string) => Promise<void>;
  setActiveScenarioId: (id: string) => void;
  addReminder: (item: ReminderItem) => Promise<void>;
  deleteReminder: (id: string) => Promise<void>;
  setSyncFeedback: (status: 'idle' | 'syncing' | 'error' | 'done', message: string | null) => void;
  clearAllData: () => Promise<void>;
}

function applyThemeToDom(theme: ThemeMode) {
  const root = document.documentElement;
  if (theme === 'system') {
    root.removeAttribute('data-theme');
  } else {
    root.setAttribute('data-theme', theme);
  }
}

function buildDefaultScenario(bundle: SyncBundle): TimetableScenario | null {
  const reg = bundle.registration;
  if (!reg || reg.sections.length === 0) return null;
  return {
    id: 'default-registered',
    name: 'Phương án đăng ký hiện tại',
    termRef: { academicYear: reg.academicYear, term: reg.term },
    picks: reg.sections.map((s: Section) => ({ courseCode: s.courseCode, groupCode: s.groupCode })),
    isActive: true,
    createdAt: new Date().toISOString(),
  };
}

export const usePlannerStore = create<PlannerState>((set, get) => ({
  ready: false,
  activeTab: 'overview',
  theme: 'light',
  lang: 'vi',
  sidebarCollapsed: false,
  reducedMotion: false,
  extensionId: '',
  consent: { granted: false, persist: true },
  bundle: null,
  whatIf: {},
  courseComponents: {},
  scenarios: [],
  activeScenarioId: null,
  reminders: [],
  manualTotalCredits: 168,
  semesterStartMonday: '2027-01-04',
  syncStatus: 'idle',
  syncMessage: null,
  consentModalOpen: false,

  hydrate: async () => {
    const [
      metaRows,
      bundleRec,
      whatIfRec,
      compRows,
      scenarios,
      reminders,
    ] = await Promise.all([
      db.meta.toArray(),
      db.bundles.get('current'),
      db.whatIf.get('current'),
      db.courseComponents.toArray(),
      db.scenarios.toArray(),
      db.reminders.toArray(),
    ]);

    const meta = Object.fromEntries(metaRows.map((m) => [m.key, m.value]));
    const theme = (meta.theme as ThemeMode) || 'light';
    const lang = (meta.lang as 'vi' | 'en') || 'vi';
    applyThemeToDom(theme);
    await i18n.changeLanguage(lang);

    const compMap: Record<string, ScoreComponent[]> = {};
    for (const c of compRows) {
      compMap[c.courseCode] = c.components;
    }

    const rawBundle = bundleRec?.bundle ?? null;
    let bundle = rawBundle?.plan
      ? {
          ...rawBundle,
          plan: rawBundle.plan.filter((p) => /[A-Za-zÀ-ỹ]{2,}/.test(p.courseName.trim())),
        }
      : rawBundle;
    let bundleMigrated = Boolean(
      bundle?.plan && rawBundle?.plan && bundle.plan.length !== rawBundle.plan.length
    );
    if (
      bundle?.student?.studentId === 'B2500001' &&
      (bundle.student.fullName === 'Nguyễn Văn An' ||
        bundle.terms?.[0]?.official?.termGpa4 === 3.53 ||
        bundle.terms?.[0]?.official?.termGpa4 === 3.4)
    ) {
      bundle = DEMO_SYNC_BUNDLE;
      bundleMigrated = true;
    }
    if (bundle && bundleMigrated) {
      await db.bundles.put({ id: 'current', bundle });
    }
    let finalScenarios = scenarios;
    if (bundle && finalScenarios.length === 0) {
      const def = buildDefaultScenario(bundle);
      if (def) {
        finalScenarios = [def];
        await db.scenarios.put(def);
      }
    }

    set({
      ready: true,
      theme,
      lang,
      sidebarCollapsed: Boolean(meta.sidebarCollapsed),
      reducedMotion: Boolean(meta.reducedMotion),
      extensionId: (meta.extensionId as string) || '',
      consent: (meta.consent as ConsentState) || { granted: false, persist: true },
      manualTotalCredits: typeof meta.manualTotalCredits === 'number' ? meta.manualTotalCredits : 168,
      semesterStartMonday: (meta.semesterStartMonday as string) || '2027-01-04',
      bundle,
      whatIf: whatIfRec?.map ?? {},
      courseComponents: compMap,
      scenarios: finalScenarios,
      activeScenarioId: finalScenarios[0]?.id ?? null,
      reminders,
    });
  },

  setActiveTab: (activeTab) => set({ activeTab }),

  setTheme: async (theme) => {
    applyThemeToDom(theme);
    set({ theme });
    await db.meta.put({ key: 'theme', value: theme });
  },

  setLang: async (lang) => {
    await i18n.changeLanguage(lang);
    document.documentElement.lang = lang;
    set({ lang });
    await db.meta.put({ key: 'lang', value: lang });
  },

  toggleSidebar: async () => {
    const next = !get().sidebarCollapsed;
    set({ sidebarCollapsed: next });
    await db.meta.put({ key: 'sidebarCollapsed', value: next });
  },

  setReducedMotion: async (reducedMotion) => {
    set({ reducedMotion });
    await db.meta.put({ key: 'reducedMotion', value: reducedMotion });
  },

  setExtensionId: async (extensionId) => {
    set({ extensionId });
    await db.meta.put({ key: 'extensionId', value: extensionId });
  },

  setConsentModalOpen: (consentModalOpen) => set({ consentModalOpen }),

  grantConsent: async (persist) => {
    const consent: ConsentState = {
      granted: true,
      grantedAt: new Date().toISOString(),
      persist,
    };
    set({ consent, consentModalOpen: false });
    if (persist) {
      await db.meta.put({ key: 'consent', value: consent });
    }
  },

  setBundle: async (incomingBundle, persistOverride) => {
    const persist = persistOverride ?? get().consent.persist;
    const prevBundle = get().bundle;

    // Smart Merge: when syncing fresh data from CTU for the same student, preserve PDF curriculum & expanded plan
    const isSameStudent =
      Boolean(prevBundle?.student?.studentId) &&
      prevBundle?.student?.studentId === incomingBundle.student?.studentId &&
      incomingBundle.student?.studentId !== 'B2500001';

    let bundle: SyncBundle = incomingBundle;
    if (incomingBundle.source === 'ctu-sync' && isSameStudent && prevBundle) {
      const mergedCurriculum = incomingBundle.curriculum ?? prevBundle.curriculum;
      let mergedPlan = incomingBundle.plan ?? prevBundle.plan;

      // If user previously imported/customized a fuller plan (e.g. advisor PDF), keep their schedule & append any new CTU courses
      if (
        prevBundle.plan &&
        prevBundle.plan.length > (incomingBundle.plan?.length ?? 0) &&
        (prevBundle.curriculum || prevBundle.plan.length >= 30)
      ) {
        const existingCodes = new Set(prevBundle.plan.map((p) => p.courseCode));
        const newlyAdded = (incomingBundle.plan ?? []).filter((p) => !existingCodes.has(p.courseCode));
        mergedPlan = [...prevBundle.plan, ...newlyAdded];
      }

      bundle = {
        ...incomingBundle,
        ...(mergedCurriculum ? { curriculum: mergedCurriculum } : {}),
        ...(mergedPlan ? { plan: mergedPlan } : {}),
        registration: incomingBundle.registration ?? prevBundle.registration,
        openSections: incomingBundle.openSections ?? prevBundle.openSections,
        exams: incomingBundle.exams ?? prevBundle.exams,
        tuition: incomingBundle.tuition ?? prevBundle.tuition,
      };
    }

    // Sync default registered timetable scenario while preserving user's other saved scenarios
    let scenarios = get().scenarios;
    const def = buildDefaultScenario(bundle);
    if (def) {
      const others = scenarios.filter((s) => s.id !== 'default-registered');
      scenarios = [def, ...others];
      if (persist) await db.scenarios.put(def);
    }

    // Auto-upsert exam reminders from synced exams while preserving manual reminders
    let reminders = get().reminders;
    if (bundle.exams && bundle.exams.length > 0) {
      const manualReminders = reminders.filter((r) => !r.id.startsWith('ctu-exam-'));
      const examReminders: ReminderItem[] = bundle.exams.map((ex) => {
        const noteParts: string[] = [];
        if (ex.time) noteParts.push(`Giờ thi: ${ex.time}`);
        if (ex.room) noteParts.push(`Phòng: ${ex.room}`);
        if (ex.durationMinutes) noteParts.push(`${ex.durationMinutes} phút`);
        if (ex.groupCode) noteParts.push(`Nhóm ${ex.groupCode}`);
        return {
          id: `ctu-exam-${ex.courseCode}-${ex.date}`,
          title: `Thi ${ex.courseCode}${ex.courseName ? ` — ${ex.courseName}` : ''}`,
          date: ex.date,
          kind: 'exam',
          note: noteParts.join(' · ') || 'Lịch thi đồng bộ từ CTU',
        };
      });
      reminders = [...manualReminders, ...examReminders].sort((a, b) => a.date.localeCompare(b.date));
      if (persist) {
        const oldExamIds = get()
          .reminders.filter((r) => r.id.startsWith('ctu-exam-'))
          .map((r) => r.id);
        if (oldExamIds.length > 0) await db.reminders.bulkDelete(oldExamIds);
        await db.reminders.bulkPut(examReminders);
      }
    }

    set({
      bundle,
      scenarios,
      reminders,
      activeScenarioId: get().activeScenarioId ?? scenarios[0]?.id ?? null,
    });
    if (persist) {
      await db.bundles.put({ id: 'current', bundle });
    }
  },

  loadDemoData: async () => {
    await get().setBundle(DEMO_SYNC_BUNDLE, true);
    const existingReminders = get().reminders;
    if (existingReminders.length === 0) {
      const demoReminders: ReminderItem[] = [
        { id: 'r1', title: 'Hạn đăng ký học phần HK2 2026–2027', date: '2027-01-05', kind: 'registration', note: 'Kiểm tra nhóm mở và trùng lịch trước 17:00' },
        { id: 'r2', title: 'Bắt đầu học kỳ 2 năm học 2026–2027', date: '2027-01-04', kind: 'other', note: 'Tuần 1 (04/01/2027)' },
        { id: 'r3', title: 'Hạn nộp học phí HK2 (dự kiến)', date: '2027-02-15', kind: 'tuition', note: 'Kiểm tra thông báo Phòng Tài chính' },
      ];
      for (const r of demoReminders) await db.reminders.put(r);
      set({ reminders: demoReminders });
    }
    set({ syncStatus: 'done', syncMessage: 'Đã nạp dữ liệu mẫu ẩn danh (KTPM K51)' });
  },

  setWhatIfGrade: async (key, override) => {
    const next = { ...get().whatIf };
    if (override === null) delete next[key];
    else next[key] = override;
    set({ whatIf: next });
    if (get().consent.persist) {
      await db.whatIf.put({ id: 'current', map: next });
    }
  },

  resetWhatIf: async () => {
    set({ whatIf: {} });
    await db.whatIf.delete('current');
  },

  setCourseComponents: async (courseCode, components) => {
    const next = { ...get().courseComponents, [courseCode]: components };
    set({ courseComponents: next });
    if (get().consent.persist) {
      await db.courseComponents.put({ courseCode, components });
    }
  },

  setManualTotalCredits: async (manualTotalCredits) => {
    set({ manualTotalCredits });
    await db.meta.put({ key: 'manualTotalCredits', value: manualTotalCredits });
  },

  setSemesterStartMonday: async (semesterStartMonday) => {
    set({ semesterStartMonday });
    await db.meta.put({ key: 'semesterStartMonday', value: semesterStartMonday });
  },

  importCurriculum: async (curriculum) => {
    const current = get().bundle;
    if (!current) return;
    const updated: SyncBundle = { ...current, curriculum };
    await get().setBundle(updated);
  },

  importStudyPlan: async (plan, curriculum) => {
    const current = get().bundle;
    if (!current) return;
    const updated: SyncBundle = {
      ...current,
      plan,
      ...(curriculum ? { curriculum } : {}),
    };
    await get().setBundle(updated);
  },

  saveScenario: async (scenario) => {
    const list = get().scenarios.filter((s) => s.id !== scenario.id);
    const next = [...list, scenario];
    set({ scenarios: next, activeScenarioId: scenario.id });
    if (get().consent.persist) {
      await db.scenarios.put(scenario);
    }
  },

  deleteScenario: async (id) => {
    const next = get().scenarios.filter((s) => s.id !== id);
    set({ scenarios: next, activeScenarioId: next[0]?.id ?? null });
    await db.scenarios.delete(id);
  },

  setActiveScenarioId: (activeScenarioId) => set({ activeScenarioId }),

  addReminder: async (item) => {
    const next = [...get().reminders, item].sort((a, b) => a.date.localeCompare(b.date));
    set({ reminders: next });
    await db.reminders.put(item);
  },

  deleteReminder: async (id) => {
    const next = get().reminders.filter((r) => r.id !== id);
    set({ reminders: next });
    await db.reminders.delete(id);
  },

  setSyncFeedback: (syncStatus, syncMessage) => set({ syncStatus, syncMessage }),

  clearAllData: async () => {
    await Promise.all([
      db.meta.clear(),
      db.bundles.clear(),
      db.whatIf.clear(),
      db.courseComponents.clear(),
      db.scenarios.clear(),
      db.reminders.clear(),
      db.exams.clear(),
    ]);
    set({
      consent: { granted: false, persist: true },
      bundle: null,
      whatIf: {},
      courseComponents: {},
      scenarios: [],
      activeScenarioId: null,
      reminders: [],
      syncStatus: 'idle',
      syncMessage: null,
    });
  },
}));
