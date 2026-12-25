import { AnimatePresence, motion } from 'motion/react';
import type { LucideIcon } from 'lucide-react';
import type { CSSProperties } from 'react';

export interface ExpandableTab {
  id: string;
  title: string;
  icon: LucideIcon;
  type?: 'tab';
}

export interface ExpandableSeparator {
  type: 'separator';
  id: string;
}

export type ExpandableTabItem = ExpandableTab | ExpandableSeparator;

interface ExpandableTabsProps {
  tabs: ExpandableTabItem[];
  activeId: string | null;
  onSelect: (id: string) => void;
  className?: string;
  style?: CSSProperties;
  ariaLabel?: string;
}

const buttonVariants = {
  initial: {
    gap: 0,
    paddingLeft: '0.625rem',
    paddingRight: '0.625rem',
  },
  animate: (isSelected: boolean) => ({
    gap: isSelected ? '0.4rem' : 0,
    paddingLeft: isSelected ? '0.85rem' : '0.625rem',
    paddingRight: isSelected ? '0.85rem' : '0.625rem',
  }),
};

const spanVariants = {
  initial: { width: 0, opacity: 0 },
  animate: { width: 'auto', opacity: 1 },
  exit: { width: 0, opacity: 0 },
};

const springTransition = {
  delay: 0.04,
  type: 'spring' as const,
  bounce: 0,
  duration: 0.42,
};

export function ExpandableTabs({
  tabs,
  activeId,
  onSelect,
  className = '',
  style,
  ariaLabel = 'Mobile navigation',
}: ExpandableTabsProps) {
  return (
    <nav
      aria-label={ariaLabel}
      className={`flex items-center gap-1 rounded-2xl border p-1.5 backdrop-blur-md ${className}`}
      style={{
        backgroundColor: 'var(--bg-glass)',
        borderColor: 'var(--hairline-strong)',
        boxShadow: 'var(--shadow-float)',
        ...style,
      }}
    >
      {tabs.map((tab) => {
        if (tab.type === 'separator') {
          return (
            <div
              key={tab.id}
              className="mx-0.5 h-6 w-[1px] shrink-0"
              style={{ backgroundColor: 'var(--hairline-strong)' }}
              aria-hidden="true"
            />
          );
        }

        const Icon = tab.icon;
        const isSelected = activeId === tab.id;

        return (
          <motion.button
            key={tab.id}
            type="button"
            variants={buttonVariants}
            initial={false}
            animate="animate"
            custom={isSelected}
            onClick={() => onSelect(tab.id)}
            transition={springTransition}
            aria-label={tab.title}
            aria-current={isSelected ? 'page' : undefined}
            className="relative flex min-h-[42px] items-center justify-center rounded-xl py-2 text-[12.5px] font-semibold transition-colors duration-200"
            style={{
              backgroundColor: isSelected ? 'var(--accent-subtle)' : 'transparent',
              color: isSelected ? 'var(--accent)' : 'var(--text-muted)',
            }}
          >
            <Icon className="h-[19px] w-[19px] shrink-0" strokeWidth={isSelected ? 2 : 1.7} />
            <AnimatePresence initial={false}>
              {isSelected ? (
                <motion.span
                  variants={spanVariants}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                  transition={springTransition}
                  className="overflow-hidden whitespace-nowrap"
                >
                  {tab.title}
                </motion.span>
              ) : null}
            </AnimatePresence>
          </motion.button>
        );
      })}
    </nav>
  );
}
