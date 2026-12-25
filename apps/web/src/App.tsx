import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, LayoutGroup, MotionConfig, motion } from 'motion/react';
import { ReactLenis, useLenis } from 'lenis/react';
import {
  ArrowUpRight,
  Bell,
  BookOpen,
  CalendarDays,
  ChevronDown,
  Coffee,
  Compass,
  Globe,
  LayoutDashboard,
  MessageSquare,
  Moon,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  Search,
  Shield,
  Sun,
  TrendingUp,
} from 'lucide-react';
import { formatTermLabel, parseSyncBundle } from '@ctu-planner/schema';
import { ViewStage } from './motion';
import { EASE_OUT, MotionHighlightPill, SPRING_SNAPPY } from './components/animate-ui/primitives';
import { usePlannerStore, type NavTab } from './store';
import { syncFromExtension } from './extensionBridge';
import { CommandPalette } from './components/CommandPalette';
import { ArcSunMoonToggle, SyncStateMachinePill } from './components/CreativeAcademicWidgets';
import { SemesterSlideDeckModal } from './components/SemesterSlideDeckModal';
import { ConsentModal } from './components/ConsentModal';
import { SupportModal } from './components/SupportModal';
import { OnboardingView } from './components/OnboardingView';
import { ErrorBanner, StaticLoadingPlaceholder } from './components/StateBlocks';
import { OverviewView } from './views/OverviewView';
import { GradesView } from './views/GradesView';
import { ProgressView } from './views/ProgressView';
import { RoadmapView } from './views/RoadmapView';
import { TimetableView } from './views/TimetableView';
import { RemindersView } from './views/RemindersView';
import { DataPrivacyView } from './views/DataPrivacyView';

function formatTimestamp(iso?: string, lang: 'vi' | 'en' = 'vi'): string {
  if (!iso) return lang === 'en' ? 'Not synced' : 'Chưa đồng bộ';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return lang === 'en' ? 'Not synced' : 'Chưa đồng bộ';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function getInitials(fullName?: string): string {
  if (!fullName) return 'SV';
  const clean = fullName.replace(/\(.*?\)/g, '').trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SV';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  if (clean.toLowerCase().startsWith('sinh viên mẫu')) return 'SM';
  return `${parts[0]![0] ?? ''}${parts[parts.length - 1]![0] ?? ''}`.toUpperCase();
}

export function BrandMark({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 128 128" className={`${className} shrink-0`} aria-hidden="true">
      <rect x="4" y="4" width="120" height="120" rx="30" fill="#1D4ED8" />
      <rect x="5" y="5" width="118" height="118" rx="29" fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="2" />
      <rect x="28" y="34" width="72" height="10" rx="5" fill="#FFFFFF" />
      <rect x="28" y="58" width="72" height="10" rx="5" fill="#FFFFFF" fillOpacity="0.92" />
      <rect x="28" y="82" width="40" height="10" rx="5" fill="#FFFFFF" fillOpacity="0.86" />
      <rect x="76" y="74" width="24" height="24" rx="7" fill="#FFFFFF" />
      <path
        d="M82.5 86.2L86.4 90.1L93.8 82.2"
        stroke="#1D4ED8"
        strokeWidth="3.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
}

function LenisTabScrollReset({ activeTab }: { activeTab: string }) {
  const lenis = useLenis();
  useEffect(() => {
    lenis?.reset();
    window.scrollTo(0, 0);
  }, [activeTab, lenis]);
  return null;
}

function SidebarNavButton({
  label,
  active,
  collapsed,
  icon: Icon,
  onClick,
}: {
  label: string;
  active: boolean;
  collapsed: boolean;
  icon: typeof LayoutDashboard;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      title={collapsed ? label : undefined}
      aria-label={label}
      aria-current={active ? 'page' : undefined}
      onClick={onClick}
      className={`relative flex h-10 w-full items-center rounded-[10px] text-left text-[13.5px] transition-colors duration-[180ms] ${
        collapsed ? 'justify-center px-0' : 'gap-2.5 px-3'
      } ${!active ? 'hover:bg-[var(--bg-raised)]' : ''}`}
      style={{
        color: active ? '#FFFFFF' : 'var(--text-secondary)',
        fontWeight: active ? 600 : 500,
      }}
    >
      {active ? (
        <MotionHighlightPill
          layoutId="sidebar-active-pill"
          className="rounded-[10px]"
          style={{
            backgroundColor: 'var(--nav-active-bg)',
          }}
        />
      ) : null}
      {active && !collapsed ? (
        <motion.span
          initial={{ scaleY: 0.35, opacity: 0.4 }}
          animate={{ scaleY: 1, opacity: 1 }}
          transition={{ duration: 0.18, ease: EASE_OUT }}
          className="pointer-events-none absolute left-1.5 top-2.5 z-10 h-5 w-[2.5px] rounded-full bg-white/85"
        />
      ) : null}
      <span className="relative z-10 inline-flex shrink-0">
        <Icon
          className="h-[17px] w-[17px] transition-colors duration-[180ms]"
          strokeWidth={1.75}
          style={{ color: active ? '#FFFFFF' : 'var(--text-muted)' }}
        />
      </span>
      {!collapsed ? <span className="relative z-10 min-w-0 truncate">{label}</span> : null}
    </button>
  );
}

export function App() {
  const { t } = useTranslation();
  const {
    ready,
    activeTab,
    theme,
    lang,
    sidebarCollapsed,
    reducedMotion,
    extensionId,
    consent,
    bundle,
    reminders,
    syncStatus,
    syncMessage,
    consentModalOpen,
    hydrate,
    loadDemoData,
    setActiveTab,
    setTheme,
    setLang,
    toggleSidebar,
    setConsentModalOpen,
    grantConsent,
    setBundle,
    setSyncFeedback,
  } = usePlannerStore();

  const [moreOpen, setMoreOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [slidesOpen, setSlidesOpen] = useState(false);
  const [supportModal, setSupportModal] = useState<{ open: boolean; tab: 'feedback' | 'donate' }>({
    open: false,
    tab: 'feedback',
  });
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const quickImportRef = useRef<HTMLInputElement>(null);
  const notifWrapRef = useRef<HTMLDivElement>(null);
  const profileWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  // Support deep-link from Landing Folio Frosted Academic Dossier: /app/?demo=1&tab=grades|roadmap|timetable|progress
  const handledUrlRef = useRef(false);
  useEffect(() => {
    if (!ready || handledUrlRef.current) return;
    handledUrlRef.current = true;
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get('tab') as NavTab | null;
    const demoParam = params.get('demo');
    if (demoParam === '1' && !bundle) {
      loadDemoData().then(() => {
        if (tabParam) setActiveTab(tabParam);
      });
    } else if (tabParam) {
      setActiveTab(tabParam);
    }
    if (demoParam || tabParam) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, [ready, bundle, loadDemoData, setActiveTab]);

  // Global Cmd+K / Ctrl+K opens Command Palette
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Close topbar popovers on outside click
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (notifWrapRef.current && !notifWrapRef.current.contains(target)) setNotifOpen(false);
      if (profileWrapRef.current && !profileWrapRef.current.contains(target)) setProfileOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  const ungradedCount = useMemo(
    () =>
      (bundle?.terms ?? []).reduce(
        (sum, term) =>
          sum +
          term.enrollments.filter(
            (e) => e.credits > 0 && !e.letter && e.specialGrade !== 'M' && e.specialGrade !== 'W'
          ).length,
        0
      ),
    [bundle?.terms]
  );

  const hasActiveReminders = reminders.length > 0;

  const executeSync = async (persistChoice?: boolean) => {
    setSyncFeedback(
      'syncing',
      lang === 'en' ? 'Syncing data from CTU portal...' : 'Đang đồng bộ dữ liệu từ hệ thống CTU...'
    );
    const res = await syncFromExtension(extensionId, true);
    if (res.ok) {
      await setBundle(res.bundle, persistChoice);
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      setSyncFeedback('done', t('actions.syncedAt', { time: `${hh}:${mm}` }));
    } else {
      setSyncFeedback('error', res.message);
    }
  };

  const handleSyncClick = () => {
    if (!consent.granted) {
      setConsentModalOpen(true);
      return;
    }
    executeSync();
  };

  const handleConsentConfirm = async (persist: boolean) => {
    await grantConsent(persist);
    await executeSync(persist);
  };

  const handleQuickJsonImport = async (file: File) => {
    try {
      const json = JSON.parse(await file.text());
      const res = parseSyncBundle(json);
      if (!res.ok) {
        setSyncFeedback(
          'error',
          lang === 'en' ? `Invalid JSON file: ${res.error}` : `File JSON không hợp lệ: ${res.error}`
        );
        return;
      }
      await setBundle({ ...res.data, source: 'import' }, true);
      setSyncFeedback('done', lang === 'en' ? 'Imported JSON backup' : 'Đã nhập dữ liệu từ file JSON');
    } catch {
      setSyncFeedback('error', lang === 'en' ? 'Could not read JSON file.' : 'Không đọc được file JSON.');
    }
  };

  const runSmoothThemeSwitch = (nextTheme: 'light' | 'dark') => {
    const prefersReduced =
      reducedMotion ||
      (typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    if (prefersReduced) {
      setTheme(nextTheme);
      return;
    }

    const root = document.documentElement;
    root.classList.add('theme-transitioning');
    setTheme(nextTheme);
    window.setTimeout(() => root.classList.remove('theme-transitioning'), 260);
  };

  const toggleThemeDirect = () => {
    runSmoothThemeSwitch(theme === 'dark' ? 'light' : 'dark');
  };

  const handleThemeToggle = () => {
    runSmoothThemeSwitch(theme === 'dark' ? 'light' : 'dark');
  };

  const navItems: Array<{ id: NavTab; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: t('nav.overview'), icon: LayoutDashboard },
    { id: 'grades', label: t('nav.grades'), icon: BookOpen },
    { id: 'progress', label: t('nav.progress'), icon: TrendingUp },
    { id: 'roadmap', label: t('nav.roadmap'), icon: Compass },
    { id: 'timetable', label: t('nav.timetable'), icon: CalendarDays },
    { id: 'reminders', label: t('nav.reminders'), icon: Bell },
  ];

  const currentTermText = bundle?.registration
    ? formatTermLabel({ academicYear: bundle.registration.academicYear, term: bundle.registration.term }, lang)
    : formatTermLabel({ academicYear: 2026, term: 2 }, lang);

  const initials = getInitials(bundle?.student?.fullName);
  const isDark = theme === 'dark';

  return (
    <ReactLenis
      root
      options={{
        lerp: reducedMotion ? 1 : 0.09,
        smoothWheel: !reducedMotion,
        allowNestedScroll: true,
        respectReducedMotion: true,
      }}
    >
      <LenisTabScrollReset activeTab={activeTab} />
      <MotionConfig reducedMotion={reducedMotion ? 'always' : 'user'}>
        <div className="flex min-h-screen w-full" style={{ backgroundColor: 'var(--bg-page)' }}>
          {/* Desktop Refined Sidebar (256px <-> 72px, static layout width without width animation) */}
          <aside
            data-lenis-prevent
            data-motion-slot="sidebar"
            className={`sticky top-0 hidden h-screen shrink-0 flex-col justify-between overflow-y-auto overflow-x-hidden border-r md:flex ${
              sidebarCollapsed ? 'w-[72px] p-3' : 'w-[256px] p-4'
            }`}
            style={{ backgroundColor: 'var(--bg-sidebar)', borderColor: 'var(--hairline)' }}
          >
            <div>
              {/* Brand Header (links back to Folio / on click if user wants) */}
              <div className={`flex items-center ${sidebarCollapsed ? 'justify-center' : 'justify-between gap-2'} py-1`}>
                {!sidebarCollapsed ? (
                  <div className="flex min-w-0 items-center gap-2.5">
                    <a
                      href="/"
                      title={t('nav.folio')}
                      className="inline-flex shrink-0 rounded-[9px] transition-transform hover:scale-[1.03]"
                    >
                      <BrandMark />
                    </a>
                    <div className="min-w-0">
                      <a
                        href="/"
                        className="block truncate text-[15px] font-bold tracking-[-0.02em] text-[var(--text-primary)] no-underline hover:text-[var(--accent)]"
                      >
                        {t('appName')}
                      </a>
                      <span className="tabular-nums block truncate text-[11px] text-[var(--text-muted)]">
                        {bundle?.student
                          ? `${bundle.student.studentId} • ${t('topbar.studentRole')}`
                          : t('topbar.localMode')}
                      </span>
                    </div>
                  </div>
                ) : null}

                <button
                  type="button"
                  onClick={() => toggleSidebar()}
                  title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                  aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                  aria-expanded={!sidebarCollapsed}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] text-[var(--text-muted)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
                >
                  {sidebarCollapsed ? (
                    <PanelLeftOpen className="h-4 w-4" strokeWidth={1.7} />
                  ) : (
                    <PanelLeftClose className="h-4 w-4" strokeWidth={1.7} />
                  )}
                </button>
              </div>

              <LayoutGroup id="desktop-sidebar-nav">
                {/* Primary Navigation */}
                <nav className="mt-6 space-y-1" aria-label="Primary navigation">
                  {navItems.map((item) => (
                    <SidebarNavButton
                      key={item.id}
                      label={item.label}
                      active={activeTab === item.id}
                      collapsed={sidebarCollapsed}
                      icon={item.icon}
                      onClick={() => setActiveTab(item.id)}
                    />
                  ))}
                </nav>

                {/* Settings, Data & Product Folio Link */}
                <div className="mt-6 border-t pt-4 space-y-1" style={{ borderColor: 'var(--hairline)' }}>
                  {!sidebarCollapsed ? (
                    <div className="mb-1.5 px-3 text-[10.5px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                      {t('nav.settingsGroup')}
                    </div>
                  ) : null}
                  <SidebarNavButton
                    label={t('nav.data')}
                    active={activeTab === 'data'}
                    collapsed={sidebarCollapsed}
                    icon={Shield}
                    onClick={() => setActiveTab('data')}
                  />
                  <a
                    href="/"
                    title={collapsedLabel(sidebarCollapsed, t('nav.folio'))}
                    className={`flex h-9 w-full items-center rounded-[10px] text-left text-[13px] font-medium text-[var(--text-muted)] no-underline transition-colors hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)] ${
                      sidebarCollapsed ? 'justify-center px-0' : 'justify-between px-3'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Globe className="h-[16px] w-[16px] shrink-0" strokeWidth={1.7} />
                      {!sidebarCollapsed ? <span className="truncate">{t('nav.folio')}</span> : null}
                    </span>
                    {!sidebarCollapsed ? <ArrowUpRight className="h-3.5 w-3.5 shrink-0 opacity-60" strokeWidth={1.7} /> : null}
                  </a>
                </div>
              </LayoutGroup>
            </div>

            {/* Sidebar Footer */}
            <div className="space-y-3 border-t pt-3.5" style={{ borderColor: 'var(--hairline)' }}>
              <div className={`flex items-center ${sidebarCollapsed ? 'flex-col gap-2' : 'justify-between gap-2 px-1'}`}>
                {/* [A9] Celestial Arc Sun-Moon Theme Toggle */}
                <ArcSunMoonToggle
                  isDark={isDark}
                  onToggle={handleThemeToggle}
                  ariaLabel={isDark ? t('theme.switchToLight') : t('theme.switchToDark')}
                />

                {/* VI | EN quick switcher */}
                {!sidebarCollapsed ? (
                  <div
                    className="inline-flex items-center rounded-[8px] border p-0.5 text-[11.5px]"
                    style={{ backgroundColor: 'var(--bg-raised)', borderColor: 'var(--hairline)' }}
                    role="group"
                    aria-label="Language"
                  >
                    <button
                      type="button"
                      onClick={() => setLang('vi')}
                      className="rounded-[6px] px-2 py-0.5 transition-colors"
                      style={{
                        backgroundColor: lang === 'vi' ? 'var(--bg-card)' : 'transparent',
                        color: lang === 'vi' ? 'var(--accent)' : 'var(--text-muted)',
                        fontWeight: lang === 'vi' ? 700 : 500,
                        boxShadow: lang === 'vi' ? 'var(--shadow-xs)' : 'none',
                      }}
                    >
                      VI
                    </button>
                    <button
                      type="button"
                      onClick={() => setLang('en')}
                      className="rounded-[6px] px-2 py-0.5 transition-colors"
                      style={{
                        backgroundColor: lang === 'en' ? 'var(--bg-card)' : 'transparent',
                        color: lang === 'en' ? 'var(--accent)' : 'var(--text-muted)',
                        fontWeight: lang === 'en' ? 700 : 500,
                        boxShadow: lang === 'en' ? 'var(--shadow-xs)' : 'none',
                      }}
                    >
                      EN
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setLang(lang === 'vi' ? 'en' : 'vi')}
                    title="VI / EN"
                    aria-label="Switch language"
                    className="h-7 w-9 rounded-[8px] border text-[11px] font-bold text-[var(--accent)]"
                    style={{ borderColor: 'var(--hairline-strong)', backgroundColor: 'var(--bg-card)' }}
                  >
                    {lang.toUpperCase()}
                  </button>
                )}
              </div>

              {!sidebarCollapsed ? (
                <div className="space-y-2.5 px-1">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSupportModal({ open: true, tab: 'feedback' })}
                      className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-[8px] border text-[12px] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
                      style={{ borderColor: 'var(--hairline)', backgroundColor: 'var(--bg-card)' }}
                    >
                      <MessageSquare className="h-3.5 w-3.5" strokeWidth={1.65} />
                      {t('actions.feedback')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSupportModal({ open: true, tab: 'donate' })}
                      className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-[8px] border text-[12px] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-raised)] hover:text-[var(--accent)]"
                      style={{ borderColor: 'var(--hairline)', backgroundColor: 'var(--bg-card)' }}
                    >
                      <Coffee className="h-3.5 w-3.5" strokeWidth={1.65} />
                      {t('actions.donate')}
                    </button>
                  </div>
                  <p className="text-[11px] leading-snug text-[var(--text-muted)]">
                    {t('unofficialShort')}
                  </p>
                </div>
              ) : (
                <div className="flex flex-col items-center">
                  <button
                    type="button"
                    title={t('actions.feedback')}
                    aria-label={t('actions.feedback')}
                    onClick={() => setSupportModal({ open: true, tab: 'feedback' })}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border text-[var(--text-secondary)] hover:bg-[var(--bg-raised)] hover:text-[var(--accent)]"
                    style={{ borderColor: 'var(--hairline)', backgroundColor: 'var(--bg-card)' }}
                  >
                    <Coffee className="h-3.5 w-3.5" strokeWidth={1.65} />
                  </button>
                </div>
              )}
            </div>
          </aside>

          {/* Main Inset Content Shell */}
          <div className="flex min-w-0 flex-1 flex-col pb-20 md:pb-0">
            {/* Refined Translucent Sticky Topbar */}
            <header
              className="sticky top-0 z-20 flex min-h-[62px] items-center justify-between gap-3 border-b px-4 py-2 backdrop-blur-md md:px-6"
              style={{ backgroundColor: 'var(--bg-glass)', borderColor: 'var(--hairline)' }}
            >
              {/* Left: Mobile Logo + Term title + Current pill + Student subtitle */}
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <a href="/" className="md:hidden shrink-0" aria-label={t('nav.folio')}>
                  <BrandMark className="h-7 w-7" />
                </a>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h1 className="truncate text-[15px] font-bold tracking-[-0.015em] text-[var(--text-primary)] sm:text-[16px]">
                      {currentTermText}
                    </h1>
                    <span
                      className="hidden shrink-0 items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold sm:inline-flex"
                      style={{
                        backgroundColor: 'var(--accent-subtle)',
                        borderColor: 'var(--accent-border)',
                        color: 'var(--accent)',
                      }}
                    >
                      {t('topbar.currentTermBadge')}
                    </span>
                  </div>
                  {bundle?.student ? (
                    <p className="mt-0.5 hidden truncate text-[12px] text-[var(--text-muted)] sm:block">
                      {bundle.student.fullName} • {bundle.student.major} • {t('topbar.universityName')}
                    </p>
                  ) : null}
                </div>
              </div>

              {/* Center: Command Palette Trigger Pill */}
              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                aria-label={t('topbar.searchPlaceholder')}
                className="hidden h-9 w-[230px] shrink-0 items-center justify-between rounded-full border px-3.5 text-left text-[12.5px] text-[var(--text-muted)] transition-colors hover:border-[var(--hairline-strong)] hover:text-[var(--text-secondary)] lg:flex xl:w-[280px]"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  borderColor: 'var(--hairline)',
                  boxShadow: 'var(--shadow-xs)',
                }}
              >
                <span className="flex items-center gap-2 truncate">
                  <Search className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" strokeWidth={1.8} />
                  <span className="truncate">{t('topbar.searchPlaceholder')}</span>
                </span>
                <kbd
                  className="font-mono-num ml-2 shrink-0 rounded-[6px] border px-1.5 py-0.5 text-[10px] font-semibold text-[var(--text-muted)]"
                  style={{ backgroundColor: 'var(--bg-raised)', borderColor: 'var(--hairline)' }}
                >
                  ⌘ K
                </kbd>
              </button>

              {/* Right: Mobile Search + Slides CTA + Last updated + Sync CTA + Bell + Profile */}
              <div className="flex shrink-0 items-center gap-2">
                {/* Mobile / Tablet Command Palette Trigger */}
                <button
                  type="button"
                  onClick={() => setPaletteOpen(true)}
                  aria-label="Search"
                  className="flex h-9 w-9 items-center justify-center rounded-[10px] border text-[var(--text-secondary)] hover:bg-[var(--bg-raised)] lg:hidden"
                  style={{ borderColor: 'var(--hairline)', backgroundColor: 'var(--bg-card)' }}
                >
                  <Search className="h-4 w-4" strokeWidth={1.75} />
                </button>

                <span className="tabular-nums hidden text-[11.5px] text-[var(--text-muted)] 2xl:inline">
                  {bundle?.fetchedAt
                    ? t('actions.lastUpdated', { time: formatTimestamp(bundle.fetchedAt, lang) })
                    : t('actions.notSynced')}
                </span>

                {/* [Top Today #1 Adaptation] 5-Phase State-Machine Sync Pill */}
                <SyncStateMachinePill
                  syncStatus={syncStatus}
                  lang={lang}
                  idleLabel={t('actions.syncData')}
                  onClick={handleSyncClick}
                />

                {/* Notification Bell */}
                <div ref={notifWrapRef} className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setNotifOpen((v) => !v);
                      setProfileOpen(false);
                    }}
                    aria-label={t('topbar.notifications')}
                    className="relative flex h-9 w-9 items-center justify-center rounded-[10px] border text-[var(--text-secondary)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
                    style={{ borderColor: 'var(--hairline)', backgroundColor: 'var(--bg-card)' }}
                  >
                    <Bell className="h-4 w-4" strokeWidth={1.75} />
                    {hasActiveReminders ? (
                      <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-red-500 ring-2 ring-[var(--bg-card)]" />
                    ) : null}
                  </button>

                  <AnimatePresence>
                    {notifOpen ? (
                      <motion.div
                        data-lenis-prevent
                        initial={{ opacity: 0, y: 6, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 4, scale: 0.98, transition: { duration: 0.14, ease: EASE_OUT } }}
                        transition={{ duration: 0.2, ease: EASE_OUT }}
                        className="absolute right-0 top-11 z-40 w-[308px] rounded-[16px] border p-3.5"
                        style={{
                          backgroundColor: 'var(--bg-card)',
                          borderColor: 'var(--hairline-strong)',
                          boxShadow: 'var(--shadow-float)',
                        }}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[13px] font-bold text-[var(--text-primary)]">
                            {t('topbar.notifications')}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveTab('reminders');
                              setNotifOpen(false);
                            }}
                            className="text-[12px] font-semibold text-[var(--accent)] hover:underline"
                          >
                            {lang === 'en' ? 'Manage milestones' : 'Quản lý nhắc lịch'}
                          </button>
                        </div>
                        <div className="mt-2.5 space-y-2 text-[12px]">
                          {hasActiveReminders ? (
                            reminders.slice(0, 3).map((r) => (
                              <button
                                key={r.id}
                                type="button"
                                onClick={() => {
                                  setActiveTab('reminders');
                                  setNotifOpen(false);
                                }}
                                className="w-full rounded-[11px] border p-2.5 text-left hover:bg-[var(--bg-raised)]"
                                style={{ borderColor: 'var(--hairline)' }}
                              >
                                <div className="font-medium text-[var(--text-primary)]">{r.title}</div>
                                <div className="tabular-nums mt-0.5 text-[11px] text-[var(--text-muted)]">
                                  {r.date.split('-').reverse().join('/')}
                                </div>
                              </button>
                            ))
                          ) : (
                            <div
                              className="rounded-[11px] border border-dashed p-3 text-center"
                              style={{ borderColor: 'var(--hairline-strong)' }}
                            >
                              <p className="text-[12px] text-[var(--text-muted)]">
                                {lang === 'en'
                                  ? 'No scheduled milestones yet.'
                                  : 'Chưa có mốc nhắc lịch nào.'}
                              </p>
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveTab('reminders');
                                  setNotifOpen(false);
                                }}
                                className="mt-1.5 text-[12px] font-semibold text-[var(--accent)] hover:underline"
                              >
                                {lang === 'en' ? '+ Add exam or tuition reminder' : '+ Thêm mốc nhắc lịch'}
                              </button>
                            </div>
                          )}

                          {ungradedCount > 0 ? (
                            <button
                              type="button"
                              onClick={() => {
                                setActiveTab('grades');
                                setNotifOpen(false);
                              }}
                              className="w-full rounded-[11px] border p-2.5 text-left hover:bg-[var(--bg-raised)]"
                              style={{ backgroundColor: 'var(--bg-card-subtle)', borderColor: 'var(--hairline)' }}
                            >
                              <div className="text-[10.5px] font-semibold uppercase tracking-wide text-[var(--accent)]">
                                {lang === 'en' ? 'Quick GPA Tool' : 'Gợi ý mô phỏng GPA'}
                              </div>
                              <div className="mt-0.5 font-semibold text-[var(--text-primary)]">
                                {t('topbar.ungradedNotice', { count: ungradedCount })}
                              </div>
                              <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                                {lang === 'en'
                                  ? 'Open Grades & GPA to test target scores →'
                                  : 'Mở trang Điểm & GPA để nhập thử điểm dự kiến →'}
                              </div>
                            </button>
                          ) : null}
                        </div>
                      </motion.div>
                    ) : null}
                  </AnimatePresence>
                </div>

                {/* Profile Pill Dropdown */}
                <div ref={profileWrapRef} className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen((v) => !v);
                      setNotifOpen(false);
                    }}
                    className="inline-flex h-9 items-center gap-2 rounded-full border pl-1 pr-2.5 text-left hover:bg-[var(--bg-raised)]"
                    style={{ borderColor: 'var(--hairline)', backgroundColor: 'var(--bg-card)' }}
                  >
                    <span
                      className="flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-bold text-white"
                      style={{ background: 'var(--nav-active-bg)' }}
                    >
                      {initials}
                    </span>
                    <span className="hidden leading-tight sm:block">
                      <span className="block text-[12px] font-semibold text-[var(--text-primary)]">
                        {initials}
                      </span>
                      <span className="tabular-nums block text-[10px] text-[var(--text-muted)]">
                        {bundle?.student?.studentId ?? t('topbar.localShort')}
                      </span>
                    </span>
                    <ChevronDown className="h-3.5 w-3.5 text-[var(--text-muted)]" strokeWidth={1.7} />
                  </button>

                  <AnimatePresence>
                    {profileOpen ? (
                      <motion.div
                        data-lenis-prevent
                        initial={{ opacity: 0, y: 6, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 4, scale: 0.98 }}
                        transition={{ duration: 0.15, ease: EASE_OUT }}
                        className="absolute right-0 top-11 z-40 w-[238px] rounded-[16px] border p-2 text-[13px]"
                        style={{
                          backgroundColor: 'var(--bg-card)',
                          borderColor: 'var(--hairline-strong)',
                          boxShadow: 'var(--shadow-float)',
                        }}
                      >
                        {bundle?.student ? (
                          <div className="mb-1 border-b px-2.5 py-2" style={{ borderColor: 'var(--hairline)' }}>
                            <div className="truncate font-semibold text-[var(--text-primary)]">
                              {bundle.student.fullName}
                            </div>
                            <div className="tabular-nums text-[11px] text-[var(--text-muted)]">
                              {bundle.student.studentId} • {bundle.student.classCode ?? bundle.student.major}
                            </div>
                          </div>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab('data');
                            setProfileOpen(false);
                          }}
                          className="flex w-full items-center gap-2 rounded-[9px] px-2.5 py-2 text-left text-[var(--text-secondary)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
                        >
                          <Shield className="h-4 w-4" strokeWidth={1.65} />
                          {t('nav.data')}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setProfileOpen(false);
                            handleSyncClick();
                          }}
                          className="flex w-full items-center gap-2 rounded-[9px] px-2.5 py-2 text-left text-[var(--text-secondary)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
                        >
                          <RefreshCw className="h-4 w-4" strokeWidth={1.65} />
                          {t('actions.syncData')}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setProfileOpen(false);
                            setSupportModal({ open: true, tab: 'feedback' });
                          }}
                          className="flex w-full items-center gap-2 rounded-[9px] px-2.5 py-2 text-left text-[var(--text-secondary)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
                        >
                          <MessageSquare className="h-4 w-4" strokeWidth={1.65} />
                          {t('actions.feedback')} &amp; {t('actions.donate')}
                        </button>
                        <a
                          href="/"
                          className="flex w-full items-center justify-between gap-2 rounded-[9px] px-2.5 py-2 text-left text-[var(--text-secondary)] no-underline hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
                        >
                          <span className="flex items-center gap-2">
                            <Globe className="h-4 w-4" strokeWidth={1.65} />
                            {t('nav.folio')}
                          </span>
                          <ArrowUpRight className="h-3.5 w-3.5 opacity-60" strokeWidth={1.7} />
                        </a>
                      </motion.div>
                    ) : null}
                  </AnimatePresence>
                </div>
              </div>
            </header>

            {/* Page Content */}
            <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 md:p-6 lg:p-7">
              <AnimatePresence>
                {syncStatus === 'error' && syncMessage ? (
                  <div key="sync-error-wrap" className="mb-4">
                    <ErrorBanner message={syncMessage} onRetry={handleSyncClick} retryLabel={t('actions.retry')} />
                  </div>
                ) : null}
              </AnimatePresence>

              {!ready ? (
                <StaticLoadingPlaceholder rows={5} />
              ) : !bundle && activeTab !== 'data' ? (
                <ViewStage stageKey="onboarding">
                  <OnboardingView
                    onTriggerSync={handleSyncClick}
                    onImportJsonClick={() => quickImportRef.current?.click()}
                  />
                </ViewStage>
              ) : (
                <ViewStage stageKey={activeTab}>
                  {activeTab === 'overview' && <OverviewView />}
                  {activeTab === 'grades' && <GradesView />}
                  {activeTab === 'progress' && <ProgressView />}
                  {activeTab === 'roadmap' && <RoadmapView />}
                  {activeTab === 'timetable' && <TimetableView />}
                  {activeTab === 'reminders' && <RemindersView />}
                  {activeTab === 'data' && <DataPrivacyView onTriggerSync={handleSyncClick} />}
                </ViewStage>
              )}
            </main>
          </div>

          {/* Clean Flat Mobile 5-Tab + More Bottom Navigation (< 768px) */}
          <nav
            aria-label="Mobile navigation"
            className="fixed bottom-0 left-0 right-0 z-30 grid h-[64px] grid-cols-6 items-center border-t px-1 backdrop-blur-md md:hidden"
            style={{ backgroundColor: 'var(--bg-glass)', borderColor: 'var(--hairline)' }}
          >
            {(
              [
                { id: 'overview', label: t('nav.overview'), icon: LayoutDashboard },
                { id: 'grades', label: t('nav.gradesShort'), icon: BookOpen },
                { id: 'progress', label: t('nav.progressShort'), icon: TrendingUp },
                { id: 'roadmap', label: t('nav.roadmapShort'), icon: Compass },
                { id: 'timetable', label: t('nav.timetableShort'), icon: CalendarDays },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id && !moreOpen;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setMoreOpen(false);
                  }}
                  className="relative flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-[10px] px-1 text-[10.5px] font-semibold"
                  style={{ color: active ? 'var(--accent)' : 'var(--text-muted)' }}
                >
                  {active ? (
                    <MotionHighlightPill
                      layoutId="mobile-nav-pill"
                      className="rounded-[10px]"
                      style={{ backgroundColor: 'var(--accent-subtle)' }}
                    />
                  ) : null}
                  <Icon className="relative z-10 h-[18px] w-[18px]" strokeWidth={active ? 2 : 1.65} />
                  <span className="relative z-10 max-w-full truncate">{item.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setMoreOpen((v) => !v)}
              className="relative flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-[10px] px-1 text-[10.5px] font-semibold"
              style={{ color: moreOpen ? 'var(--accent)' : 'var(--text-muted)' }}
            >
              <MoreHorizontal className="h-[18px] w-[18px]" strokeWidth={1.7} />
              <span className="max-w-full truncate">{t('nav.more')}</span>
            </button>
          </nav>

          {/* Mobile More Bottom Sheet */}
          <AnimatePresence>
            {moreOpen ? (
              <motion.div
                data-lenis-prevent
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16, ease: EASE_OUT }}
                className="fixed inset-0 z-40 flex items-end backdrop-blur-[2px] md:hidden"
                style={{ backgroundColor: 'var(--bg-overlay)' }}
                onClick={() => setMoreOpen(false)}
              >
                <motion.div
                  initial={{ y: '100%' }}
                  animate={{ y: 0 }}
                  exit={{ y: '100%' }}
                  transition={SPRING_SNAPPY}
                  className="w-full rounded-t-[22px] border-t p-4 pb-24 space-y-1.5"
                  style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline-strong)' }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <div
                    className="mx-auto mb-3 h-1 w-10 rounded-full"
                    style={{ backgroundColor: 'var(--hairline-strong)' }}
                  />
                  {(
                    [
                      { id: 'reminders', label: t('nav.reminders'), icon: Bell },
                      { id: 'data', label: t('nav.data'), icon: Shield },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(item.id);
                        setMoreOpen(false);
                      }}
                      className="flex min-h-[46px] w-full items-center gap-3 rounded-[12px] px-3.5 text-[14px] font-medium hover:bg-[var(--bg-raised)]"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      <item.icon className="h-4.5 w-4.5 text-[var(--text-muted)]" strokeWidth={1.7} />
                      {item.label}
                    </button>
                  ))}

                  <div
                    className="my-2 flex items-center justify-between rounded-[12px] border px-3.5 py-2.5"
                    style={{ backgroundColor: 'var(--bg-card-subtle)', borderColor: 'var(--hairline)' }}
                  >
                    <button
                      type="button"
                      onClick={toggleThemeDirect}
                      className="inline-flex min-h-[36px] items-center gap-2 text-[13.5px] font-medium text-[var(--text-primary)]"
                    >
                      {isDark ? (
                        <Sun className="h-4 w-4 text-amber-400" strokeWidth={1.8} />
                      ) : (
                        <Moon className="h-4 w-4 text-[var(--text-secondary)]" strokeWidth={1.8} />
                      )}
                      {isDark ? t('theme.light') : t('theme.dark')}
                    </button>

                    <div className="inline-flex items-center gap-1 rounded-[8px] border p-0.5 text-[12px]" style={{ borderColor: 'var(--hairline)' }}>
                      <button
                        type="button"
                        onClick={() => setLang('vi')}
                        className="rounded-[6px] px-2.5 py-1 font-semibold"
                        style={{
                          backgroundColor: lang === 'vi' ? 'var(--accent-soft)' : 'transparent',
                          color: lang === 'vi' ? 'var(--accent)' : 'var(--text-muted)',
                        }}
                      >
                        VI
                      </button>
                      <button
                        type="button"
                        onClick={() => setLang('en')}
                        className="rounded-[6px] px-2.5 py-1 font-semibold"
                        style={{
                          backgroundColor: lang === 'en' ? 'var(--accent-soft)' : 'transparent',
                          color: lang === 'en' ? 'var(--accent)' : 'var(--text-muted)',
                        }}
                      >
                        EN
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setMoreOpen(false);
                        setSupportModal({ open: true, tab: 'feedback' });
                      }}
                      className="flex min-h-[44px] items-center justify-center gap-2 rounded-[11px] border text-[13px] font-medium text-[var(--text-secondary)]"
                      style={{ borderColor: 'var(--hairline)' }}
                    >
                      <MessageSquare className="h-4 w-4" strokeWidth={1.7} />
                      {t('actions.feedback')}
                    </button>
                    <a
                      href="/"
                      className="flex min-h-[44px] items-center justify-center gap-2 rounded-[11px] border text-[13px] font-medium text-[var(--text-secondary)] no-underline"
                      style={{ borderColor: 'var(--hairline)' }}
                    >
                      <Globe className="h-4 w-4" strokeWidth={1.7} />
                      {t('nav.folio')}
                    </a>
                  </div>
                </motion.div>
              </motion.div>
            ) : null}
          </AnimatePresence>

          <input
            ref={quickImportRef}
            type="file"
            accept=".json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleQuickJsonImport(f);
            }}
          />

          <CommandPalette
            open={paletteOpen}
            onClose={() => setPaletteOpen(false)}
            bundle={bundle}
            isDark={isDark}
            lang={lang}
            onSelectTab={(tab) => setActiveTab(tab)}
            onTriggerSync={handleSyncClick}
            onOpenSlides={() => setSlidesOpen(true)}
            onToggleTheme={toggleThemeDirect}
            onToggleLang={() => setLang(lang === 'vi' ? 'en' : 'vi')}
          />

          <SemesterSlideDeckModal open={slidesOpen} onClose={() => setSlidesOpen(false)} />

          <ConsentModal
            open={consentModalOpen}
            onConfirm={handleConsentConfirm}
            onCancel={() => setConsentModalOpen(false)}
          />

          <SupportModal
            open={supportModal.open}
            initialTab={supportModal.tab}
            onClose={() => setSupportModal((s) => ({ ...s, open: false }))}
          />
        </div>
      </MotionConfig>
    </ReactLenis>
  );
}

function collapsedLabel(collapsed: boolean, text: string): string | undefined {
  return collapsed ? text : undefined;
}
