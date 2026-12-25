import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  Clock,
  Compass,
  CornerDownLeft,
  Globe,
  Languages,
  Moon,
  RefreshCw,
  Search,
  Sun,
  TrendingUp,
  X,
} from 'lucide-react';
import type { SyncBundle } from '@ctu-planner/schema';
import type { NavTab } from '../store';
import { DUR_MODAL_ENTER, DUR_MODAL_EXIT, EASE_OUT } from './animate-ui/primitives';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  bundle: SyncBundle | null;
  isDark: boolean;
  lang: 'vi' | 'en';
  onSelectTab: (tab: NavTab) => void;
  onTriggerSync: () => void;
  onOpenSlides: () => void;
  onToggleTheme: () => void;
  onToggleLang: () => void;
}

interface PaletteItem {
  id: string;
  group: 'recent' | 'actions' | 'courses';
  title: string;
  subtitle?: string;
  codeBadge?: string;
  icon: typeof Search;
  run: () => void;
}

const RECENT_CMD_KEY = 'ctu-planner-recent-cmds';

function loadRecentIds(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_CMD_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string').slice(0, 3) : [];
  } catch {
    return [];
  }
}

function saveRecentId(id: string) {
  try {
    const prev = loadRecentIds().filter((x) => x !== id);
    localStorage.setItem(RECENT_CMD_KEY, JSON.stringify([id, ...prev].slice(0, 3)));
  } catch {
    // Ignore storage quota errors
  }
}

export function CommandPalette({
  open,
  onClose,
  bundle,
  isDark,
  lang,
  onSelectTab,
  onTriggerSync,
  onToggleTheme,
  onToggleLang,
}: CommandPaletteProps) {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [recentIds, setRecentIds] = useState<string[]>(() => loadRecentIds());
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      setRecentIds(loadRecentIds());
      const id = window.setTimeout(() => inputRef.current?.focus(), 20);
      return () => window.clearTimeout(id);
    }
  }, [open]);

  const items = useMemo<PaletteItem[]>(() => {
    const q = query.trim().toLowerCase();

    const recordAndRun = (id: string, fn: () => void) => () => {
      saveRecentId(id);
      setRecentIds(loadRecentIds());
      fn();
    };

    const quickActions: PaletteItem[] = [
      {
        id: 'act-sync',
        group: 'actions',
        title: t('command.actSync'),
        icon: RefreshCw,
        run: recordAndRun('act-sync', () => {
          onClose();
          onTriggerSync();
        }),
      },
      {
        id: 'act-grades',
        group: 'actions',
        title: t('command.actSimulate'),
        icon: BookOpen,
        run: recordAndRun('act-grades', () => {
          onSelectTab('grades');
          onClose();
        }),
      },
      {
        id: 'act-progress',
        group: 'actions',
        title: t('command.actTarget'),
        icon: TrendingUp,
        run: recordAndRun('act-progress', () => {
          onSelectTab('progress');
          onClose();
        }),
      },
      {
        id: 'act-roadmap',
        group: 'actions',
        title: t('command.actRoadmap'),
        icon: Compass,
        run: recordAndRun('act-roadmap', () => {
          onSelectTab('roadmap');
          onClose();
        }),
      },
      {
        id: 'act-timetable',
        group: 'actions',
        title: t('command.actTimetable'),
        icon: CalendarDays,
        run: recordAndRun('act-timetable', () => {
          onSelectTab('timetable');
          onClose();
        }),
      },
      {
        id: 'act-theme',
        group: 'actions',
        title: t('command.actToggleTheme'),
        icon: isDark ? Sun : Moon,
        run: recordAndRun('act-theme', () => {
          onToggleTheme();
          onClose();
        }),
      },
      {
        id: 'act-lang',
        group: 'actions',
        title: t('command.actToggleLang'),
        subtitle: lang === 'vi' ? 'VI → EN' : 'EN → VI',
        icon: Languages,
        run: recordAndRun('act-lang', () => {
          onToggleLang();
          onClose();
        }),
      },
      {
        id: 'act-folio',
        group: 'actions',
        title: t('command.actOpenFolio'),
        icon: Globe,
        run: recordAndRun('act-folio', () => {
          onClose();
          window.location.href = '/';
        }),
      },
    ];

    const filteredActions = q
      ? quickActions.filter(
          (a) =>
            a.title.toLowerCase().includes(q) ||
            (a.subtitle && a.subtitle.toLowerCase().includes(q))
        )
      : quickActions;

    // Prerequisite map for rich inline course status
    const prereqMap = new Map<string, string[]>();
    for (const c of bundle?.curriculum?.courses ?? []) {
      if (c.prerequisites && c.prerequisites.length > 0) {
        prereqMap.set(c.code, c.prerequisites);
      }
    }

    const courseItems: PaletteItem[] = [];
    if (bundle) {
      const seen = new Set<string>();

      for (const term of bundle.terms ?? []) {
        for (const e of term.enrollments) {
          if (
            !q ||
            e.courseCode.toLowerCase().includes(q) ||
            e.courseName.toLowerCase().includes(q)
          ) {
            const key = `grades:${e.courseCode}`;
            if (!seen.has(key)) {
              seen.add(key);
              const gradeText = e.letter ?? e.specialGrade ?? (lang === 'en' ? 'In progress' : 'Đang học');
              const prereqs = prereqMap.get(e.courseCode);
              const prereqSuffix = prereqs?.length ? ` • Tiên quyết: ${prereqs.join(', ')}` : '';
              courseItems.push({
                id: key,
                group: 'courses',
                codeBadge: e.courseCode,
                title: e.courseName,
                subtitle: `${e.credits} TC • ${gradeText}${prereqSuffix}`,
                icon: BookOpen,
                run: recordAndRun(key, () => {
                  onSelectTab('grades');
                  onClose();
                }),
              });
            }
          }
        }
      }

      for (const sec of bundle.registration?.sections ?? []) {
        if (
          !q ||
          sec.courseCode.toLowerCase().includes(q) ||
          sec.courseName.toLowerCase().includes(q)
        ) {
          const key = `tt:${sec.courseCode}`;
          if (!seen.has(key)) {
            seen.add(key);
            courseItems.push({
              id: key,
              group: 'courses',
              codeBadge: sec.courseCode,
              title: sec.courseName,
              subtitle: `${lang === 'en' ? 'Group' : 'Nhóm'} ${sec.groupCode} • ${t('nav.timetable')}`,
              icon: CalendarDays,
              run: recordAndRun(key, () => {
                onSelectTab('timetable');
                onClose();
              }),
            });
          }
        }
      }

      for (const p of bundle.plan ?? []) {
        if (
          q &&
          (p.courseCode.toLowerCase().includes(q) || p.courseName.toLowerCase().includes(q))
        ) {
          const key = `plan:${p.courseCode}`;
          if (!seen.has(key)) {
            seen.add(key);
            const prereqs = prereqMap.get(p.courseCode);
            const prereqSuffix = prereqs?.length ? ` • Tiên quyết: ${prereqs.join(', ')}` : '';
            courseItems.push({
              id: key,
              group: 'courses',
              codeBadge: p.courseCode,
              title: p.courseName,
              subtitle: `${p.credits} TC • HK${p.term} ${p.academicYear}–${p.academicYear + 1}${prereqSuffix}`,
              icon: Compass,
              run: recordAndRun(key, () => {
                onSelectTab('roadmap');
                onClose();
              }),
            });
          }
        }
      }
    }

    // Pinned recent commands at top when search input is empty
    const recentItems: PaletteItem[] = [];
    if (!q && recentIds.length > 0) {
      const pool = [...quickActions, ...courseItems];
      for (const rid of recentIds) {
        const found = pool.find((it) => it.id === rid);
        if (found) {
          recentItems.push({ ...found, id: `recent-${found.id}`, group: 'recent' });
        }
      }
    }

    const maxCourses = q ? 10 : 4;
    return [
      ...recentItems,
      ...(q ? courseItems.slice(0, maxCourses) : []),
      ...filteredActions,
      ...(!q ? courseItems.slice(0, maxCourses) : []),
    ];
  }, [query, bundle, isDark, lang, recentIds, t, onClose, onTriggerSync, onSelectTab, onToggleTheme, onToggleLang]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((i) => (items.length > 0 ? (i + 1) % items.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((i) => (items.length > 0 ? (i - 1 + items.length) % items.length : 0));
      } else if (e.key === 'Enter' && items[activeIndex]) {
        e.preventDefault();
        items[activeIndex]!.run();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, items, activeIndex, onClose]);

  const recentGroup = items.filter((i) => i.group === 'recent');
  const actionGroup = items.filter((i) => i.group === 'actions');
  const courseGroup = items.filter((i) => i.group === 'courses');

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          key="cmd-backdrop"
          data-lenis-prevent
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: DUR_MODAL_EXIT, ease: EASE_OUT } }}
          transition={{ duration: DUR_MODAL_ENTER, ease: EASE_OUT }}
          className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[10vh] backdrop-blur-[3px]"
          style={{ backgroundColor: 'var(--bg-overlay)' }}
          role="dialog"
          aria-modal="true"
          aria-label="Command Palette"
          onClick={onClose}
        >
          <motion.div
            key="cmd-panel"
            data-lenis-prevent
            initial={{ opacity: 0, scale: 0.98, y: -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{
              opacity: 0,
              scale: 0.98,
              y: -4,
              transition: { duration: DUR_MODAL_EXIT, ease: EASE_OUT },
            }}
            transition={{ duration: DUR_MODAL_ENTER, ease: EASE_OUT }}
            className="w-full max-w-[620px] overflow-hidden rounded-[18px] border"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--hairline-strong)',
              boxShadow: 'var(--shadow-float)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Search Input Header */}
            <div
              className="flex items-center gap-3 border-b px-4 py-3.5"
              style={{ borderColor: 'var(--hairline)' }}
            >
              <Search className="h-4 w-4 shrink-0 text-[var(--accent)]" strokeWidth={1.9} />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('command.placeholder')}
                className="w-full bg-transparent text-[14px] font-medium text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear"
                  className="rounded-md p-1 text-[var(--text-muted)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
                >
                  <X className="h-3.5 w-3.5" strokeWidth={1.8} />
                </button>
              ) : null}
              <kbd
                className="hidden rounded-[6px] border px-1.5 py-0.5 text-[10px] font-semibold text-[var(--text-muted)] sm:inline-block"
                style={{ backgroundColor: 'var(--bg-raised)', borderColor: 'var(--hairline)' }}
              >
                ESC
              </kbd>
            </div>

            {/* Results List */}
            <div data-lenis-prevent className="max-h-[54vh] overflow-y-auto p-2">
              {items.length === 0 ? (
                <div className="px-4 py-8 text-center text-[13px] text-[var(--text-muted)]">
                  {t('command.empty', { query })}
                </div>
              ) : (
                <div className="space-y-3">
                  {/* Pinned Recent Commands */}
                  {recentGroup.length > 0 ? (
                    <div>
                      <div className="flex items-center gap-1.5 px-2.5 pb-1 pt-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        <Clock className="h-3 w-3" strokeWidth={1.8} />
                        {lang === 'en' ? 'Recent' : 'Dùng gần đây'}
                      </div>
                      <div className="space-y-0.5">
                        {recentGroup.map((item) => {
                          const globalIdx = items.indexOf(item);
                          const active = globalIdx === activeIndex;
                          const Icon = item.icon;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onMouseEnter={() => setActiveIndex(globalIdx)}
                              onClick={item.run}
                              className="flex w-full items-center justify-between gap-3 rounded-[11px] px-3 py-2 text-left transition-colors"
                              style={{ backgroundColor: active ? 'var(--bg-raised)' : 'transparent' }}
                            >
                              <div className="flex min-w-0 items-center gap-2.5">
                                <Icon className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" strokeWidth={1.75} />
                                {item.codeBadge ? (
                                  <span className="font-mono-num text-[12px] font-bold text-[var(--accent)]">
                                    {item.codeBadge}
                                  </span>
                                ) : null}
                                <span className="truncate text-[13px] font-medium text-[var(--text-primary)]">
                                  {item.title}
                                </span>
                              </div>
                              <CornerDownLeft
                                className="h-3.5 w-3.5 shrink-0"
                                style={{ opacity: active ? 1 : 0.25, color: 'var(--accent)' }}
                                strokeWidth={1.8}
                              />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}

                  {/* Searched Courses */}
                  {courseGroup.length > 0 && query.trim().length > 0 ? (
                    <div>
                      <div className="px-2.5 pb-1 pt-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        {t('command.groupCourses')}
                      </div>
                      <div className="space-y-0.5">
                        {courseGroup.map((item) => {
                          const globalIdx = items.indexOf(item);
                          const active = globalIdx === activeIndex;
                          const Icon = item.icon;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onMouseEnter={() => setActiveIndex(globalIdx)}
                              onClick={item.run}
                              className="flex w-full items-center justify-between gap-3 rounded-[11px] px-3 py-2.5 text-left transition-colors"
                              style={{ backgroundColor: active ? 'var(--bg-raised)' : 'transparent' }}
                            >
                              <div className="flex min-w-0 items-center gap-2.5">
                                <Icon
                                  className="h-4 w-4 shrink-0"
                                  strokeWidth={1.7}
                                  style={{ color: active ? 'var(--accent)' : 'var(--text-muted)' }}
                                />
                                <div className="min-w-0">
                                  <div className="truncate text-[13.5px] font-medium text-[var(--text-primary)]">
                                    {item.codeBadge ? (
                                      <span
                                        className="font-mono-num mr-2 inline-flex items-center rounded-[6px] px-1.5 py-0.5 text-[11.5px] font-semibold"
                                        style={{
                                          backgroundColor: 'var(--accent-soft)',
                                          color: 'var(--accent)',
                                        }}
                                      >
                                        {item.codeBadge}
                                      </span>
                                    ) : null}
                                    {item.title}
                                  </div>
                                  {item.subtitle ? (
                                    <div className="mt-0.5 truncate text-[11.5px] text-[var(--text-muted)]">
                                      {item.subtitle}
                                    </div>
                                  ) : null}
                                </div>
                              </div>
                              <CornerDownLeft
                                className="h-3.5 w-3.5 shrink-0 transition-opacity"
                                style={{ opacity: active ? 1 : 0, color: 'var(--accent)' }}
                                strokeWidth={1.8}
                              />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}

                  {/* Quick Actions */}
                  {actionGroup.length > 0 ? (
                    <div>
                      <div className="px-2.5 pb-1 pt-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        {t('command.groupActions')}
                      </div>
                      <div className="space-y-0.5">
                        {actionGroup.map((item) => {
                          const globalIdx = items.indexOf(item);
                          const active = globalIdx === activeIndex;
                          const Icon = item.icon;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onMouseEnter={() => setActiveIndex(globalIdx)}
                              onClick={item.run}
                              className="flex w-full items-center justify-between gap-3 rounded-[11px] px-3 py-2.5 text-left transition-colors"
                              style={{ backgroundColor: active ? 'var(--bg-raised)' : 'transparent' }}
                            >
                              <div className="flex min-w-0 items-center gap-2.5">
                                <span
                                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px]"
                                  style={{
                                    backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-raised)',
                                    color: active ? 'var(--accent)' : 'var(--text-secondary)',
                                  }}
                                >
                                  <Icon className="h-3.5 w-3.5" strokeWidth={1.75} />
                                </span>
                                <span className="truncate text-[13.5px] font-medium text-[var(--text-primary)]">
                                  {item.title}
                                </span>
                              </div>
                              {item.subtitle ? (
                                <span className="font-mono-num shrink-0 text-[11px] text-[var(--text-muted)]">
                                  {item.subtitle}
                                </span>
                              ) : (
                                <ArrowUpRight
                                  className="h-3.5 w-3.5 shrink-0 transition-opacity"
                                  style={{
                                    opacity: active ? 0.9 : 0.25,
                                    color: active ? 'var(--accent)' : 'var(--text-muted)',
                                  }}
                                  strokeWidth={1.8}
                                />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}

                  {/* Default Course Preview */}
                  {courseGroup.length > 0 && query.trim().length === 0 ? (
                    <div>
                      <div className="px-2.5 pb-1 pt-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        {t('command.groupCourses')}
                      </div>
                      <div className="space-y-0.5">
                        {courseGroup.map((item) => {
                          const globalIdx = items.indexOf(item);
                          const active = globalIdx === activeIndex;
                          const Icon = item.icon;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onMouseEnter={() => setActiveIndex(globalIdx)}
                              onClick={item.run}
                              className="flex w-full items-center justify-between gap-3 rounded-[11px] px-3 py-2 text-left transition-colors"
                              style={{ backgroundColor: active ? 'var(--bg-raised)' : 'transparent' }}
                            >
                              <div className="flex min-w-0 items-center gap-2.5">
                                <Icon className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" strokeWidth={1.7} />
                                <span className="font-mono-num text-[12px] font-semibold text-[var(--accent)]">
                                  {item.codeBadge}
                                </span>
                                <span className="truncate text-[13px] text-[var(--text-primary)]">
                                  {item.title}
                                </span>
                              </div>
                              <span className="shrink-0 text-[11px] text-[var(--text-muted)]">
                                {item.subtitle?.split('•')[1]?.trim()}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}
                </div>
              )}
            </div>

            {/* Footer Hints */}
            <div
              className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-2 text-[11px] text-[var(--text-muted)]"
              style={{ backgroundColor: 'var(--bg-card-subtle)', borderColor: 'var(--hairline)' }}
            >
              <div className="flex items-center gap-3">
                <span>
                  <kbd className="font-mono-num rounded border px-1 py-0.5" style={{ borderColor: 'var(--hairline)' }}>↑↓</kbd>{' '}
                  {t('command.hintNavigate')}
                </span>
                <span>
                  <kbd className="font-mono-num rounded border px-1 py-0.5" style={{ borderColor: 'var(--hairline)' }}>↵</kbd>{' '}
                  {t('command.hintSelect')}
                </span>
              </div>
              <span className="font-medium">CTU Planner</span>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
