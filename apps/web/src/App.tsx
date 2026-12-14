import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import {
  Bell,
  BookOpen,
  CalendarDays,
  Coffee,
  Compass,
  LayoutDashboard,
  MessageSquare,
  Moon,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  Shield,
  Sun,
  TrendingUp,
} from 'lucide-react';
import { formatTermLabel, parseSyncBundle } from '@ctu-planner/schema';
import { ViewStage } from './motion';
import { MotionHighlightPill, SPRING_SNAPPY } from './components/animate-ui/primitives';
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
      className={`relative flex h-9 w-full items-center overflow-hidden rounded-[8px] text-left text-[14px] ${
        collapsed ? 'justify-center px-0' : 'gap-2.5 px-2.5'
      }`}
      style={{
        color: active ? 'var(--accent)' : 'var(--text-secondary)',
        fontWeight: active ? 500 : 400,
      }}
    >
      {active ? (
        <MotionHighlightPill
          layoutId="sidebar-active-pill"
          className="rounded-[8px]"
          style={{ backgroundColor: 'var(--bg-card)', boxShadow: 'var(--shadow-sm)' }}
        />
      ) : null}
      {RippleLayer}
      <motion.span
        animate={active ? { scale: [1, 1.18, 1], rotate: [0, -6, 0] } : { scale: 1, rotate: 0 }}
        transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 inline-flex shrink-0"
      >
        <Icon
          className="h-4 w-4"
          strokeWidth={1.5}
          style={{ color: active ? 'var(--accent)' : 'var(--text-muted)' }}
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
  const quickImportRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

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

  return (
    <MotionConfig reducedMotion={reducedMotion ? 'always' : 'user'}>
    <ParticleOverlay reducedMotion={reducedMotion} />
    <div className="flex min-h-screen w-full" style={{ backgroundColor: 'var(--bg-page)' }}>
      {/* Desktop Sidebar (collapsible 248px <-> 64px with Motion spring) */}
      <motion.aside
        data-motion-slot="sidebar"
        animate={{ width: sidebarCollapsed ? 64 : 248 }}
        transition={SPRING_SNAPPY}
        className={`hidden shrink-0 flex-col justify-between overflow-hidden border-r md:flex ${
          sidebarCollapsed ? 'p-2.5' : 'p-4'
        }`}
        style={{ backgroundColor: 'var(--bg-sidebar)', borderColor: 'var(--hairline)' }}
      >
        <div>
          <div className={`flex items-center ${sidebarCollapsed ? 'justify-center' : 'justify-between px-2'} py-1`}>
            {!sidebarCollapsed ? (
              <div className="min-w-0">
                <span className="block truncate text-[16px] font-medium tracking-[-0.01em] text-[var(--text-primary)]">
                  {t('appName')}
                </span>
                {bundle?.student ? (
                  <span className="font-mono-num block text-[11px] text-[var(--text-muted)]">
                    {bundle.student.studentId}
                  </span>
                ) : null}
              </div>
            ) : null}

            <button
              type="button"
              onClick={() => toggleSidebar()}
              title={sidebarCollapsed ? 'Mở rộng thanh điều hướng' : 'Thu gọn thanh điều hướng'}
              aria-label={sidebarCollapsed ? 'Mở rộng thanh điều hướng' : 'Thu gọn thanh điều hướng'}
              aria-expanded={!sidebarCollapsed}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] text-[var(--text-muted)] hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]"
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="h-4 w-4" strokeWidth={1.5} />
              ) : (
                <PanelLeftClose className="h-4 w-4" strokeWidth={1.5} />
              )}
            </button>
          </div>

          <nav className="mt-5 space-y-1" aria-label="Điều hướng chính">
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

          <div className="mt-6 border-t pt-4" style={{ borderColor: 'var(--hairline)' }}>
            <SidebarNavButton
              label={t('nav.data')}
              active={activeTab === 'data'}
              collapsed={sidebarCollapsed}
              icon={Shield}
              onClick={() => setActiveTab('data')}
            />
          </div>
        </div>

        <div className="space-y-3 border-t pt-3" style={{ borderColor: 'var(--hairline)' }}>
          <div className={`flex items-center ${sidebarCollapsed ? 'flex-col gap-2' : 'justify-between gap-2 px-1'}`}>
            <button
              type="button"
              onClick={handleThemeToggle}
              title={theme === 'dark' ? t('theme.light') : t('theme.dark')}
              className={`inline-flex h-8 items-center justify-center rounded-[8px] border text-[12px] text-[var(--text-secondary)] ${
                sidebarCollapsed ? 'w-8 px-0' : 'gap-1.5 px-2.5'
              }`}
              style={{ borderColor: 'var(--hairline-strong)', backgroundColor: 'var(--bg-card)' }}
              aria-label="Đổi giao diện sáng tối"
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={theme === 'dark' ? 'sun' : 'moon'}
                  initial={{ rotate: -45, opacity: 0, scale: 0.7 }}
                  animate={{ rotate: 0, opacity: 1, scale: 1 }}
                  exit={{ rotate: 45, opacity: 0, scale: 0.7 }}
                  transition={{ duration: 0.16 }}
                  className="inline-flex"
                >
                  {theme === 'dark' ? (
                    <Sun className="h-3.5 w-3.5" strokeWidth={1.5} />
                  ) : (
                    <Moon className="h-3.5 w-3.5" strokeWidth={1.5} />
                  )}
                </motion.span>
              </AnimatePresence>
              {!sidebarCollapsed ? <span>{theme === 'dark' ? t('theme.light') : t('theme.dark')}</span> : null}
            </button>

            <button
              type="button"
              onClick={() => setLang(lang === 'vi' ? 'en' : 'vi')}
              title="Đổi ngôn ngữ"
              className={`font-mono-num h-8 rounded-[8px] border text-[12px] text-[var(--text-secondary)] ${
                sidebarCollapsed ? 'w-8 px-0' : 'px-2.5'
              }`}
              style={{ borderColor: 'var(--hairline-strong)', backgroundColor: 'var(--bg-card)' }}
              aria-label="Đổi ngôn ngữ"
            >
              {lang === 'vi' ? 'VI' : 'EN'}
            </button>
          </div>

          {!sidebarCollapsed ? (
            <div className="space-y-2 px-1">
              <p className="text-[11px] leading-snug text-[var(--text-muted)]">
                {t('unofficial')}
              </p>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSupportModal({ open: true, tab: 'feedback' })}
                  className="inline-flex h-7 flex-1 items-center justify-center gap-1.5 rounded-[7px] border text-[11px] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]"
                  style={{ borderColor: 'var(--hairline-strong)' }}
                >
                  <MessageSquare className="h-3 w-3" strokeWidth={1.5} />
                  Góp ý
                </button>
                <button
                  type="button"
                  onClick={() => setSupportModal({ open: true, tab: 'donate' })}
                  className="inline-flex h-7 flex-1 items-center justify-center gap-1.5 rounded-[7px] border text-[11px] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-card)] hover:text-[var(--accent)]"
                  style={{ borderColor: 'var(--hairline-strong)' }}
                >
                  <Coffee className="h-3 w-3" strokeWidth={1.5} />
                  Ủng hộ
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-1.5">
              <button
                type="button"
                title="Góp ý / Ủng hộ dự án"
                aria-label="Góp ý hoặc ủng hộ dự án"
                onClick={() => setSupportModal({ open: true, tab: 'feedback' })}
                className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border text-[var(--text-secondary)] hover:bg-[var(--bg-card)] hover:text-[var(--accent)]"
                style={{ borderColor: 'var(--hairline-strong)', backgroundColor: 'var(--bg-card)' }}
              >
                <Coffee className="h-3.5 w-3.5" strokeWidth={1.5} />
              </button>
            </div>
          )}
        </div>
      </motion.aside>

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col pb-16 md:pb-0">
        {/* Top bar (56px) */}
        <header
          className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b px-4 md:px-8"
          style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline)' }}
        >
          <div className="min-w-0">
            <h1 className="truncate text-[15px] font-medium text-[var(--text-primary)]">
              {currentTermText}
            </h1>
            {bundle?.student ? (
              <p className="truncate text-[12px] text-[var(--text-muted)]">
                {bundle.student.fullName} · {bundle.student.major}
              </p>
            ) : null}
          </div>

          <div className="flex items-center gap-3">
            <span className="font-mono-num hidden text-[12px] text-[var(--text-muted)] lg:inline">
              {bundle?.fetchedAt
                ? t('actions.lastUpdated', { time: formatTimestamp(bundle.fetchedAt) })
                : t('actions.notSynced')}
            </span>

            <button
              type="button"
              disabled={syncStatus === 'syncing'}
              onClick={handleSyncClick}
              className="inline-flex h-9 items-center gap-1.5 rounded-[8px] px-3.5 text-[13px] font-medium transition-colors disabled:opacity-60"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`}
                strokeWidth={1.5}
              />
              <span>{syncStatus === 'syncing' ? t('actions.syncing') : t('actions.syncData')}</span>
            </button>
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
              {activeTab === 'overview' ? (
                <OverviewView />
              ) : activeTab === 'grades' ? (
                <GradesView />
              ) : activeTab === 'progress' ? (
                <ProgressView />
              ) : activeTab === 'roadmap' ? (
                <RoadmapView />
              ) : activeTab === 'timetable' ? (
                <TimetableView />
              ) : activeTab === 'reminders' ? (
                <RemindersView />
              ) : (
                <DataPrivacyView onTriggerSync={handleSyncClick} />
              )}
            </ViewStage>
          )}
        </main>
      </div>

      {/* Mobile bottom tab bar (< 768px) */}
      <nav
        aria-label="Điều hướng di động"
        className="fixed bottom-0 left-0 right-0 z-30 grid h-14 grid-cols-5 border-t md:hidden"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline)' }}
      >
        {(
          [
            { id: 'overview', label: t('nav.overview'), icon: LayoutDashboard },
            { id: 'grades', label: 'Điểm', icon: BookOpen },
            { id: 'progress', label: t('nav.progress'), icon: TrendingUp },
            { id: 'timetable', label: 'TKB', icon: CalendarDays },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setMoreOpen(false);
                setActiveTab(item.id);
              }}
              className="flex flex-col items-center justify-center gap-0.5 text-[11px]"
              style={{ color: active ? 'var(--accent)' : 'var(--text-muted)' }}
            >
              <Icon className="h-4 w-4" strokeWidth={1.5} />
              <span>{item.label}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setMoreOpen((v) => !v)}
          className="flex flex-col items-center justify-center gap-0.5 text-[11px]"
          style={{
            color: ['roadmap', 'reminders', 'data'].includes(activeTab)
              ? 'var(--accent)'
              : 'var(--text-muted)',
          }}
        >
          <MoreHorizontal className="h-4 w-4" strokeWidth={1.5} />
          <span>{t('nav.more')}</span>
        </button>
      </nav>

      {/* Mobile "More" drawer */}
      {moreOpen ? (
        <div
          className="fixed bottom-14 left-0 right-0 z-30 border-t p-3 md:hidden"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--hairline-strong)',
            boxShadow: 'var(--shadow-float)',
          }}
        >
          <div className="grid grid-cols-3 gap-2 text-[13px]">
            {(
              [
                { id: 'roadmap', label: t('nav.roadmap') },
                { id: 'reminders', label: t('nav.reminders') },
                { id: 'data', label: 'Dữ liệu' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setActiveTab(m.id);
                  setMoreOpen(false);
                }}
                className="h-11 rounded-[8px] border font-medium"
                style={{ borderColor: 'var(--hairline-strong)' }}
              >
                {m.label}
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
