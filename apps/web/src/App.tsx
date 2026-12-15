import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import {
  Bell,
  BookOpen,
  CalendarDays,
  ChevronDown,
  Coffee,
  Compass,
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
  X,
} from 'lucide-react';
import { formatTermLabel, parseSyncBundle } from '@ctu-planner/schema';
import { ViewStage } from './motion';
import { EASE_OUT, MotionHighlightPill, SPRING_SNAPPY } from './components/animate-ui/primitives';
import { ParticleOverlay, emitParticles } from './components/animate-ui/particles';
import { useInnerRipple } from './components/animate-ui/effects';
import { usePlannerStore, type NavTab } from './store';
import { syncFromExtension } from './extensionBridge';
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

function formatTimestamp(iso?: string): string {
  if (!iso) return 'Chưa đồng bộ';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Chưa đồng bộ';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function getInitials(fullName?: string): string {
  if (!fullName) return 'SV';
  const clean = fullName.replace(/\(.*?\)/g, '').trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SV';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  // For "Sinh viên mẫu", use "SM"; for standard Vietnamese names, first + last initial
  if (clean.toLowerCase().startsWith('sinh viên mẫu')) return 'SM';
  return `${parts[0]![0] ?? ''}${parts[parts.length - 1]![0] ?? ''}`.toUpperCase();
}

function BrandMark() {
  return (
    <svg viewBox="0 0 128 128" className="h-8 w-8 shrink-0" aria-hidden="true">
      <rect x="4" y="4" width="120" height="120" rx="28" fill="#1D4ED8" />
      <rect x="28" y="34" width="72" height="10" rx="5" fill="#FFFFFF" />
      <rect x="28" y="58" width="72" height="10" rx="5" fill="#FFFFFF" />
      <rect x="28" y="82" width="40" height="10" rx="5" fill="#FFFFFF" />
      <rect x="76" y="74" width="24" height="24" rx="6" fill="#FFFFFF" />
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
  const { triggerRipple, RippleLayer } = useInnerRipple();
  return (
    <button
      type="button"
      title={collapsed ? label : undefined}
      aria-label={label}
      onClick={(e) => {
        triggerRipple(e);
        onClick();
      }}
      className={`relative flex h-10 w-full items-center overflow-hidden rounded-[10px] text-left text-[14px] transition-colors ${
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
            background: 'linear-gradient(90deg, #1D4ED8, #2563EB)',
            boxShadow: '0 4px 12px rgba(29, 78, 216, 0.28)',
          }}
        />
      ) : null}
      {RippleLayer}
      <motion.span
        animate={active ? { scale: [1, 1.15, 1], rotate: [0, -5, 0] } : { scale: 1, rotate: 0 }}
        transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 inline-flex shrink-0"
      >
        <Icon
          className="h-[17px] w-[17px]"
          strokeWidth={1.65}
          style={{ color: active ? '#FFFFFF' : 'var(--text-muted)' }}
        />
      </motion.span>
      {!collapsed ? <span className="relative z-10 truncate">{label}</span> : null}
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
  const [supportModal, setSupportModal] = useState<{ open: boolean; tab: 'feedback' | 'donate' }>({
    open: false,
    tab: 'feedback',
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const quickImportRef = useRef<HTMLInputElement>(null);
  const searchWrapRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const notifWrapRef = useRef<HTMLDivElement>(null);
  const profileWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  // Bind Cmd+K / Ctrl+K shortcut to focus Topbar search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        setSearchFocused(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Close topbar popovers on outside click
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (searchWrapRef.current && !searchWrapRef.current.contains(target)) setSearchFocused(false);
      if (notifWrapRef.current && !notifWrapRef.current.contains(target)) setNotifOpen(false);
      if (profileWrapRef.current && !profileWrapRef.current.contains(target)) setProfileOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  // Global quick search results across grades, study plan, and timetable
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q || !bundle) return [];
    const seen = new Set<string>();
    const out: Array<{ code: string; name: string; meta: string; tab: NavTab }> = [];

    for (const term of bundle.terms ?? []) {
      for (const e of term.enrollments) {
        if (
          e.courseCode.toLowerCase().includes(q) ||
          e.courseName.toLowerCase().includes(q)
        ) {
          const key = `grades:${e.courseCode}`;
          if (!seen.has(key)) {
            seen.add(key);
            out.push({
              code: e.courseCode,
              name: e.courseName,
              meta: e.letter ? `Điểm: ${e.letter}` : 'Đang học · Điểm & GPA',
              tab: 'grades',
            });
          }
        }
      }
    }

    for (const sec of bundle.registration?.sections ?? []) {
      if (
        sec.courseCode.toLowerCase().includes(q) ||
        sec.courseName.toLowerCase().includes(q)
      ) {
        const key = `tt:${sec.courseCode}`;
        if (!seen.has(key)) {
          seen.add(key);
          out.push({
            code: sec.courseCode,
            name: sec.courseName,
            meta: `Nhóm ${sec.groupCode} · Thời khóa biểu`,
            tab: 'timetable',
          });
        }
      }
    }

    for (const p of bundle.plan ?? []) {
      if (
        p.courseCode.toLowerCase().includes(q) ||
        p.courseName.toLowerCase().includes(q)
      ) {
        const key = `plan:${p.courseCode}`;
        if (!seen.has(key)) {
          seen.add(key);
          out.push({
            code: p.courseCode,
            name: p.courseName,
            meta: `${p.credits} TC · Kế hoạch học tập`,
            tab: 'roadmap',
          });
        }
      }
    }

    return out.slice(0, 7);
  }, [searchQuery, bundle]);

  const ungradedCount = useMemo(
    () =>
      (bundle?.terms ?? []).reduce(
        (sum, term) => sum + term.enrollments.filter((e) => e.credits > 0 && !e.letter).length,
        0
      ),
    [bundle?.terms]
  );

  const hasNotifications = reminders.length > 0 || ungradedCount > 0;

  const executeSync = async (persistChoice?: boolean) => {
    setSyncFeedback('syncing', 'Đang đồng bộ dữ liệu từ hệ thống CTU');
    const res = await syncFromExtension(extensionId, true);
    if (res.ok) {
      await setBundle(res.bundle, persistChoice);
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      setSyncFeedback('done', t('actions.syncedAt', { time: `${hh}:${mm}` }));
      emitParticles({ x: window.innerWidth - 120, y: 44, preset: 'success' });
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
        setSyncFeedback('error', `File JSON không hợp lệ: ${res.error}`);
        return;
      }
      await setBundle({ ...res.data, source: 'import' }, true);
      setSyncFeedback('done', 'Đã nhập dữ liệu từ file JSON');
    } catch {
      setSyncFeedback('error', 'Không đọc được file JSON.');
    }
  };

  const handleThemeToggle = (e: React.MouseEvent<HTMLButtonElement>) => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    const docWithVT = document as Document & {
      startViewTransition?: (cb: () => void) => { ready: Promise<void> };
    };
    const prefersReduced =
      reducedMotion ||
      (typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    if (!docWithVT.startViewTransition || prefersReduced) {
      setTheme(nextTheme);
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    emitParticles({ x, y, preset: 'theme' });
    const endRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    );

    const transition = docWithVT.startViewTransition(() => {
      setTheme(nextTheme);
    });
    transition.ready.then(() => {
      document.documentElement.animate(
        {
          clipPath: [
            `circle(0px at ${x}px ${y}px)`,
            `circle(${endRadius}px at ${x}px ${y}px)`,
          ],
        },
        {
          duration: 480,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          pseudoElement: '::view-transition-new(root)',
        }
      );
    });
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
    : 'Học kỳ 2, 2026–2027';

  const initials = getInitials(bundle?.student?.fullName);
  const isDark = theme === 'dark';

  return (
    <MotionConfig reducedMotion={reducedMotion ? 'always' : 'user'}>
      <ParticleOverlay reducedMotion={reducedMotion} />
      <div className="flex min-h-screen w-full" style={{ backgroundColor: 'var(--bg-page)' }}>
        {/* Desktop Sidebar (fixed 256px <-> 72px collapsible) */}
        <motion.aside
          data-motion-slot="sidebar"
          animate={{ width: sidebarCollapsed ? 72 : 256 }}
          transition={SPRING_SNAPPY}
          className={`sticky top-0 hidden h-screen shrink-0 flex-col justify-between overflow-y-auto overflow-x-hidden border-r md:flex ${
            sidebarCollapsed ? 'p-3' : 'p-4'
          }`}
          style={{ backgroundColor: 'var(--bg-sidebar)', borderColor: 'var(--hairline)' }}
        >
          <div>
            {/* Brand Header */}
            <div className={`flex items-center ${sidebarCollapsed ? 'justify-center' : 'justify-between gap-2'} py-1`}>
              {!sidebarCollapsed ? (
                <div className="flex min-w-0 items-center gap-2.5">
                  <BrandMark />
                  <div className="min-w-0">
                    <span className="block truncate text-[15px] font-bold tracking-[-0.015em] text-[var(--text-primary)]">
                      {t('appName')}
                    </span>
                    <span className="tabular-nums block truncate text-[11px] text-[var(--text-muted)]">
                      {bundle?.student ? `${bundle.student.studentId} • Sinh viên` : 'Chế độ cục bộ'}
                    </span>
                  </div>
                </div>
              ) : null}

              <button
                type="button"
                onClick={() => toggleSidebar()}
                title={sidebarCollapsed ? 'Mở rộng thanh điều hướng' : 'Thu gọn thanh điều hướng'}
                aria-label={sidebarCollapsed ? 'Mở rộng thanh điều hướng' : 'Thu gọn thanh điều hướng'}
                aria-expanded={!sidebarCollapsed}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] text-[var(--text-muted)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
              >
                {sidebarCollapsed ? (
                  <PanelLeftOpen className="h-4 w-4" strokeWidth={1.6} />
                ) : (
                  <PanelLeftClose className="h-4 w-4" strokeWidth={1.6} />
                )}
              </button>
            </div>

            {/* Primary Navigation */}
            <nav className="mt-6 space-y-1" aria-label="Điều hướng chính">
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

            {/* Grouped Settings & Data Section */}
            <div className="mt-6 border-t pt-4" style={{ borderColor: 'var(--hairline)' }}>
              {!sidebarCollapsed ? (
                <div className="mb-2 px-3 text-[11px] font-semibold text-[var(--text-muted)]">
                  Cài đặt &amp; Dữ liệu
                </div>
              ) : null}
              <SidebarNavButton
                label={t('nav.data')}
                active={activeTab === 'data'}
                collapsed={sidebarCollapsed}
                icon={Shield}
                onClick={() => setActiveTab('data')}
              />
            </div>
          </div>

          {/* Sidebar Footer */}
          <div className="space-y-3 border-t pt-3.5" style={{ borderColor: 'var(--hairline)' }}>
            <div className={`flex items-center ${sidebarCollapsed ? 'flex-col gap-2' : 'justify-between gap-2 px-1'}`}>
              {/* Dark/Light Toggle Switch */}
              <button
                type="button"
                role="switch"
                aria-checked={isDark}
                onClick={handleThemeToggle}
                title={isDark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
                aria-label="Đổi giao diện sáng tối"
                className="relative inline-flex h-7 w-[52px] shrink-0 items-center rounded-full border transition-colors"
                style={{
                  backgroundColor: isDark ? '#1D4ED8' : '#E2E8F0',
                  borderColor: isDark ? '#2563EB' : '#CBD5E1',
                }}
              >
                <span className="pointer-events-none flex w-full items-center justify-between px-1.5">
                  <Sun
                    className={`h-3 w-3 transition-opacity ${isDark ? 'text-amber-300 opacity-90' : 'opacity-0'}`}
                    strokeWidth={1.8}
                  />
                  <Moon
                    className={`h-3 w-3 transition-opacity ${isDark ? 'opacity-0' : 'text-slate-500 opacity-85'}`}
                    strokeWidth={1.8}
                  />
                </span>
                <motion.span
                  layout
                  transition={SPRING_SNAPPY}
                  className="pointer-events-none absolute top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full bg-white shadow-sm"
                  style={{ left: isDark ? 27 : 3 }}
                >
                  {isDark ? (
                    <Moon className="h-3 w-3 text-[#1D4ED8]" strokeWidth={2} />
                  ) : (
                    <Sun className="h-3 w-3 text-amber-500" strokeWidth={2} />
                  )}
                </motion.span>
              </button>

              {/* VI | EN quick switcher */}
              {!sidebarCollapsed ? (
                <div
                  className="inline-flex items-center gap-1 text-[12px]"
                  role="group"
                  aria-label="Chọn ngôn ngữ"
                >
                  <button
                    type="button"
                    onClick={() => setLang('vi')}
                    className="rounded px-1 py-0.5 transition-colors"
                    style={{
                      color: lang === 'vi' ? 'var(--accent)' : 'var(--text-muted)',
                      fontWeight: lang === 'vi' ? 700 : 500,
                    }}
                  >
                    VI
                  </button>
                  <span className="text-[var(--hairline-strong)]">|</span>
                  <button
                    type="button"
                    onClick={() => setLang('en')}
                    className="rounded px-1 py-0.5 transition-colors"
                    style={{
                      color: lang === 'en' ? 'var(--accent)' : 'var(--text-muted)',
                      fontWeight: lang === 'en' ? 700 : 500,
                    }}
                  >
                    EN
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setLang(lang === 'vi' ? 'en' : 'vi')}
                  title="Đổi ngôn ngữ"
                  aria-label="Đổi ngôn ngữ"
                  className="h-7 w-9 rounded-[8px] border text-[11px] font-semibold text-[var(--accent)]"
                  style={{ borderColor: 'var(--hairline-strong)', backgroundColor: 'var(--bg-card)' }}
                >
                  {lang === 'vi' ? 'VI' : 'EN'}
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
                    <MessageSquare className="h-3.5 w-3.5" strokeWidth={1.6} />
                    Góp ý
                  </button>
                  <button
                    type="button"
                    onClick={() => setSupportModal({ open: true, tab: 'donate' })}
                    className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-[8px] border text-[12px] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-raised)] hover:text-[var(--accent)]"
                    style={{ borderColor: 'var(--hairline)', backgroundColor: 'var(--bg-card)' }}
                  >
                    <Coffee className="h-3.5 w-3.5" strokeWidth={1.6} />
                    Ủng hộ
                  </button>
                </div>
                <p className="text-[11px] leading-snug text-[var(--text-muted)]">
                  CTU Planner • Không phải sản phẩm chính thức của CTU
                </p>
              </div>
            ) : (
              <div className="flex flex-col items-center">
                <button
                  type="button"
                  title="Góp ý / Ủng hộ dự án"
                  aria-label="Góp ý hoặc ủng hộ dự án"
                  onClick={() => setSupportModal({ open: true, tab: 'feedback' })}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border text-[var(--text-secondary)] hover:bg-[var(--bg-raised)] hover:text-[var(--accent)]"
                  style={{ borderColor: 'var(--hairline)', backgroundColor: 'var(--bg-card)' }}
                >
                  <Coffee className="h-3.5 w-3.5" strokeWidth={1.6} />
                </button>
              </div>
            )}
          </div>
        </motion.aside>

        {/* Main area */}
        <div className="flex min-w-0 flex-1 flex-col pb-16 md:pb-0">
          {/* Modern SaaS Topbar */}
          <header
            className="sticky top-0 z-20 flex min-h-[68px] flex-wrap items-center justify-between gap-3 border-b px-4 py-2.5 md:px-7"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline)' }}
          >
            {/* Left: Term title + Current pill + Student subtitle */}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate text-[16px] font-bold tracking-[-0.01em] text-[var(--text-primary)]">
                  {currentTermText}
                </h1>
                <span
                  className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                  style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                >
                  Học kỳ hiện tại
                </span>
              </div>
              {bundle?.student ? (
                <p className="mt-0.5 truncate text-[12px] text-[var(--text-muted)]">
                  {bundle.student.fullName} • {bundle.student.major} • Trường Đại học Cần Thơ
                </p>
              ) : null}
            </div>

            {/* Center: Interactive Search Bar */}
            <div ref={searchWrapRef} className="relative hidden w-full max-w-[340px] flex-1 xl:block">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                strokeWidth={1.7}
              />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onFocus={() => setSearchFocused(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchFocused(true);
                }}
                placeholder="Tìm kiếm môn học, thời khóa biểu, điểm số..."
                aria-label="Tìm kiếm môn học, thời khóa biểu, điểm số"
                className="h-9 w-full rounded-full border pl-9 pr-14 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                style={{
                  backgroundColor: 'var(--bg-page)',
                  borderColor: searchFocused ? 'var(--accent)' : 'var(--hairline)',
                }}
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Xóa tìm kiếm"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  <X className="h-3.5 w-3.5" strokeWidth={1.8} />
                </button>
              ) : (
                <kbd
                  className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded-[6px] border px-1.5 py-0.5 text-[10px] font-semibold text-[var(--text-muted)]"
                  style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline)' }}
                >
                  ⌘ K
                </kbd>
              )}

              <AnimatePresence>
                {searchFocused && searchQuery.trim().length > 0 ? (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 4 }}
                    transition={{ duration: 0.16, ease: EASE_OUT }}
                    className="absolute left-0 right-0 top-11 z-40 overflow-hidden rounded-[12px] border p-1.5"
                    style={{
                      backgroundColor: 'var(--bg-card)',
                      borderColor: 'var(--hairline)',
                      boxShadow: 'var(--shadow-float)',
                    }}
                  >
                    {searchResults.length === 0 ? (
                      <div className="px-3 py-3 text-[12px] text-[var(--text-muted)]">
                        Không tìm thấy học phần phù hợp với “{searchQuery}”
                      </div>
                    ) : (
                      <ul className="space-y-0.5">
                        {searchResults.map((item) => (
                          <li key={`${item.tab}-${item.code}`}>
                            <button
                              type="button"
                              onClick={() => {
                                setActiveTab(item.tab);
                                setSearchFocused(false);
                                setSearchQuery('');
                              }}
                              className="flex w-full items-center justify-between gap-2 rounded-[8px] px-3 py-2 text-left hover:bg-[var(--bg-raised)]"
                            >
                              <div className="min-w-0">
                                <div className="truncate text-[13px] font-medium text-[var(--text-primary)]">
                                  <span className="font-mono-num mr-1.5 font-semibold text-[var(--accent)]">
                                    {item.code}
                                  </span>
                                  {item.name}
                                </div>
                                <div className="text-[11px] text-[var(--text-muted)]">{item.meta}</div>
                              </div>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </div>

            {/* Right: Last updated + Sync CTA + Notification Bell + Profile Dropdown */}
            <div className="flex items-center gap-2.5">
              <span className="tabular-nums hidden text-[12px] text-[var(--text-muted)] 2xl:inline">
                {bundle?.fetchedAt
                  ? t('actions.lastUpdated', { time: formatTimestamp(bundle.fetchedAt) })
                  : t('actions.notSynced')}
              </span>

              <button
                type="button"
                disabled={syncStatus === 'syncing'}
                onClick={handleSyncClick}
                className="inline-flex h-9 items-center gap-1.5 rounded-[10px] px-3.5 text-[13px] font-semibold text-white transition-opacity hover:opacity-95 disabled:opacity-60"
                style={{
                  background: 'linear-gradient(90deg, #1D4ED8, #2563EB)',
                  boxShadow: '0 2px 8px rgba(29, 78, 216, 0.24)',
                }}
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`}
                  strokeWidth={1.8}
                />
                <span>{syncStatus === 'syncing' ? t('actions.syncing') : t('actions.syncData')}</span>
              </button>

              {/* Notification Bell */}
              <div ref={notifWrapRef} className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen((v) => !v);
                    setProfileOpen(false);
                  }}
                  aria-label="Thông báo & nhắc lịch"
                  className="relative flex h-9 w-9 items-center justify-center rounded-[10px] border text-[var(--text-secondary)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
                  style={{ borderColor: 'var(--hairline)', backgroundColor: 'var(--bg-card)' }}
                >
                  <Bell className="h-4 w-4" strokeWidth={1.7} />
                  {hasNotifications ? (
                    <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-red-500 ring-2 ring-[var(--bg-card)]" />
                  ) : null}
                </button>

                <AnimatePresence>
                  {notifOpen ? (
                    <motion.div
                      initial={{ opacity: 0, y: 6, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 4, scale: 0.98 }}
                      transition={{ duration: 0.16, ease: EASE_OUT }}
                      className="absolute right-0 top-11 z-40 w-[300px] rounded-[14px] border p-3.5"
                      style={{
                        backgroundColor: 'var(--bg-card)',
                        borderColor: 'var(--hairline)',
                        boxShadow: 'var(--shadow-float)',
                      }}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[13px] font-semibold text-[var(--text-primary)]">Thông báo</span>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab('reminders');
                            setNotifOpen(false);
                          }}
                          className="text-[12px] font-medium text-[var(--accent)] hover:underline"
                        >
                          Xem tất cả
                        </button>
                      </div>
                      <div className="mt-2.5 space-y-2 text-[12px]">
                        {ungradedCount > 0 ? (
                          <button
                            type="button"
                            onClick={() => {
                              setActiveTab('grades');
                              setNotifOpen(false);
                            }}
                            className="w-full rounded-[10px] border p-2.5 text-left hover:bg-[var(--bg-raised)]"
                            style={{ backgroundColor: 'var(--bg-page)', borderColor: 'var(--hairline)' }}
                          >
                            <div className="font-medium text-[var(--text-primary)]">
                              {ungradedCount} học phần đang học chưa có điểm
                            </div>
                            <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                              Bấm để mô phỏng GPA ngay
                            </div>
                          </button>
                        ) : null}
                        {reminders.slice(0, 3).map((r) => (
                          <div
                            key={r.id}
                            className="rounded-[10px] border p-2.5"
                            style={{ borderColor: 'var(--hairline)' }}
                          >
                            <div className="font-medium text-[var(--text-primary)]">{r.title}</div>
                            <div className="tabular-nums mt-0.5 text-[11px] text-[var(--text-muted)]">
                              {r.date.split('-').reverse().join('/')}
                            </div>
                          </div>
                        ))}
                        {!hasNotifications ? (
                          <p className="py-2 text-[var(--text-muted)]">Không có thông báo mới</p>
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
                    style={{ backgroundColor: '#1E3A8A' }}
                  >
                    {initials}
                  </span>
                  <span className="hidden leading-tight sm:block">
                    <span className="block text-[12px] font-semibold text-[var(--text-primary)]">
                      {initials}
                    </span>
                    <span className="tabular-nums block text-[10px] text-[var(--text-muted)]">
                      {bundle?.student?.studentId ?? 'Cục bộ'}
                    </span>
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 text-[var(--text-muted)]" strokeWidth={1.7} />
                </button>

                <AnimatePresence>
                  {profileOpen ? (
                    <motion.div
                      initial={{ opacity: 0, y: 6, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 4, scale: 0.98 }}
                      transition={{ duration: 0.16, ease: EASE_OUT }}
                      className="absolute right-0 top-11 z-40 w-[230px] rounded-[14px] border p-2 text-[13px]"
                      style={{
                        backgroundColor: 'var(--bg-card)',
                        borderColor: 'var(--hairline)',
                        boxShadow: 'var(--shadow-float)',
                      }}
                    >
                      {bundle?.student ? (
                        <div className="border-b px-2.5 py-2 mb-1" style={{ borderColor: 'var(--hairline)' }}>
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
                        className="flex w-full items-center gap-2 rounded-[8px] px-2.5 py-2 text-left text-[var(--text-secondary)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
                      >
                        <Shield className="h-4 w-4" strokeWidth={1.6} />
                        Dữ liệu &amp; Quyền riêng tư
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setProfileOpen(false);
                          handleSyncClick();
                        }}
                        className="flex w-full items-center gap-2 rounded-[8px] px-2.5 py-2 text-left text-[var(--text-secondary)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
                      >
                        <RefreshCw className="h-4 w-4" strokeWidth={1.6} />
                        Đồng bộ dữ liệu
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setProfileOpen(false);
                          setSupportModal({ open: true, tab: 'feedback' });
                        }}
                        className="flex w-full items-center gap-2 rounded-[8px] px-2.5 py-2 text-left text-[var(--text-secondary)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
                      >
                        <MessageSquare className="h-4 w-4" strokeWidth={1.6} />
                        Góp ý &amp; Ủng hộ
                      </button>
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </div>
            </div>
          </header>

          {/* Page content */}
          <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 md:p-7">
            <AnimatePresence>
              {syncStatus === 'error' && syncMessage ? (
                <div key="sync-error-wrap" className="mb-4">
                  <ErrorBanner message={syncMessage} onRetry={handleSyncClick} />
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

        {/* Mobile Bottom Tab Bar (< 768px) */}
        <nav
          aria-label="Điều hướng di động"
          className="fixed bottom-0 left-0 right-0 z-30 flex h-16 items-center justify-around border-t md:hidden"
          style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline)' }}
        >
          {(
            [
              { id: 'overview', label: t('nav.overview'), icon: LayoutDashboard },
              { id: 'grades', label: 'Điểm', icon: BookOpen },
              { id: 'timetable', label: 'Lịch', icon: CalendarDays },
              { id: 'roadmap', label: 'KHHT', icon: Compass },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMoreOpen(false);
                }}
                className="flex flex-col items-center justify-center gap-1 px-3 py-1 text-[11px]"
                style={{ color: active ? 'var(--accent)' : 'var(--text-muted)' }}
              >
                <Icon className="h-[18px] w-[18px]" strokeWidth={1.6} />
                <span>{item.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMoreOpen((v) => !v)}
            className="flex flex-col items-center justify-center gap-1 px-3 py-1 text-[11px]"
            style={{ color: moreOpen ? 'var(--accent)' : 'var(--text-muted)' }}
          >
            <MoreHorizontal className="h-[18px] w-[18px]" strokeWidth={1.6} />
            <span>{t('nav.more')}</span>
          </button>
        </nav>

        {/* Mobile More Drawer */}
        {moreOpen ? (
          <div
            className="fixed inset-0 z-40 flex items-end bg-black/40 md:hidden"
            onClick={() => setMoreOpen(false)}
          >
            <div
              className="w-full rounded-t-[16px] border-t p-4 space-y-2"
              style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline)' }}
              onClick={(e) => e.stopPropagation()}
            >
              {(
                [
                  { id: 'progress', label: t('nav.progress'), icon: TrendingUp },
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
                  className="flex h-11 w-full items-center gap-3 rounded-[10px] px-3 text-[14px]"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <item.icon className="h-4 w-4 text-[var(--text-muted)]" strokeWidth={1.6} />
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        ) : null}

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
  );
}
