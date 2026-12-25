import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Coffee, Copy, ExternalLink, MessageSquare, X } from 'lucide-react';
import { AnimatedModal, EASE_OUT, MotionHighlightPill, useActionFeedback } from './animate-ui/primitives';

export const SUPPORT_CONFIG = {
  feedbackEmail: 'thienb2505072@student.ctu.edu.vn',
  githubIssuesUrl: '',
};

interface SupportModalProps {
  open: boolean;
  initialTab?: 'feedback' | 'donate';
  onClose: () => void;
}

export function SupportModal({ open, initialTab = 'feedback', onClose }: SupportModalProps) {
  const { i18n } = useTranslation();
  const isEn = i18n.language === 'en';
  const [tab, setTab] = useState<'feedback' | 'donate'>(initialTab);
  const [category, setCategory] = useState<'bug' | 'feature' | 'other'>('feature');
  const [message, setMessage] = useState('');
  const copyFeedback = useActionFeedback(1800);

  useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab]);

  const handleCopyReport = async () => {
    const label =
      category === 'bug'
        ? isEn
          ? 'Bug Report'
          : 'Báo lỗi'
        : category === 'feature'
        ? isEn
          ? 'Feature Request'
          : 'Đề xuất tính năng'
        : isEn
        ? 'Feedback'
        : 'Góp ý khác';
    const text = `[CTU Planner — ${label}]\n${message.trim()}`;
    try {
      await navigator.clipboard.writeText(text);
      copyFeedback.triggerDone();
    } catch {
      // Clipboard unavailable
    }
  };

  const mailtoHref = `mailto:${SUPPORT_CONFIG.feedbackEmail}?subject=${encodeURIComponent(
    `[CTU Planner] ${category === 'bug' ? 'Bug' : category === 'feature' ? 'Feature' : 'Feedback'}`
  )}&body=${encodeURIComponent(message.trim())}`;

  return (
    <AnimatedModal
      open={open}
      onClose={onClose}
      ariaLabel={isEn ? 'Feedback and support' : 'Góp ý và ủng hộ dự án'}
      maxWidth={500}
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[17px] font-bold tracking-[-0.015em] text-[var(--text-primary)]">
          {isEn ? 'Feedback & Project Support' : 'Góp ý & Ủng hộ dự án'}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label={isEn ? 'Close' : 'Đóng'}
          className="rounded-[9px] p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
        >
          <X className="h-4 w-4" strokeWidth={1.7} />
        </button>
      </div>

      <div
        className="mt-4 grid grid-cols-2 rounded-[11px] border p-1 text-[13px]"
        style={{ backgroundColor: 'var(--bg-raised)', borderColor: 'var(--hairline)' }}
      >
        {(
          [
            {
              id: 'feedback',
              label: isEn ? 'Send Feedback' : 'Góp ý / Báo lỗi',
              icon: MessageSquare,
            },
            {
              id: 'donate',
              label: isEn ? 'Buy a Coffee' : 'Ủng hộ dự án',
              icon: Coffee,
            },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const selected = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className="relative flex h-8.5 items-center justify-center gap-1.5 rounded-[8px] font-semibold transition-colors"
              style={{ color: selected ? 'var(--accent)' : 'var(--text-secondary)' }}
            >
              {selected ? (
                <MotionHighlightPill
                  layoutId="support-modal-tab"
                  className="rounded-[8px]"
                  style={{
                    backgroundColor: 'var(--bg-card)',
                    boxShadow: 'var(--shadow-sm)',
                  }}
                />
              ) : null}
              <Icon className="relative z-10 h-3.5 w-3.5" strokeWidth={1.7} />
              <span className="relative z-10">{item.label}</span>
            </button>
          );
        })}
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {tab === 'feedback' ? (
          <motion.div
            key="tab-feedback"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: EASE_OUT }}
            className="mt-4 space-y-3.5"
          >
            <p className="text-[13px] leading-relaxed text-[var(--text-secondary)]">
              {isEn
                ? 'CTU Planner runs 100% locally. Your feedback is only copied or opened in your email client when you choose to send it.'
                : 'Ứng dụng chạy 100% cục bộ trên máy bạn. Nội dung góp ý chỉ được sao chép hoặc mở trong trình gửi mail khi bạn chủ động bấm gửi.'}
            </p>

            <div className="flex flex-wrap gap-1.5 text-[12px]">
              {(
                [
                  { id: 'feature', label: isEn ? 'Feature idea' : 'Đề xuất tính năng' },
                  { id: 'bug', label: isEn ? 'Bug report' : 'Báo lỗi' },
                  { id: 'other', label: isEn ? 'Other' : 'Góp ý khác' },
                ] as const
              ).map((c) => {
                const active = category === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCategory(c.id)}
                    className="h-7.5 rounded-[8px] border px-2.5 font-medium transition-colors"
                    style={
                      active
                        ? {
                            backgroundColor: 'var(--accent-soft)',
                            borderColor: 'var(--accent-border)',
                            color: 'var(--accent)',
                          }
                        : {
                            backgroundColor: 'var(--bg-card-subtle)',
                            borderColor: 'var(--hairline)',
                            color: 'var(--text-secondary)',
                          }
                    }
                  >
                    {c.label}
                  </button>
                );
              })}
            </div>

            <textarea
              rows={4}
              placeholder={
                isEn
                  ? 'Describe a bug, regulation edge case, or feature suggestion...'
                  : 'Mô tả lỗi gặp phải, môn học/quy chế cần chỉnh hoặc ý tưởng mới...'
              }
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full resize-none rounded-[12px] border p-3 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
              style={{ backgroundColor: 'var(--bg-card-subtle)', borderColor: 'var(--hairline-strong)' }}
            />

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                disabled={!message.trim()}
                onClick={handleCopyReport}
                className="inline-flex h-9.5 items-center gap-1.5 rounded-[10px] border px-3.5 text-[13px] font-medium disabled:opacity-50"
                style={{
                  borderColor: copyFeedback.done ? 'var(--positive)' : 'var(--hairline-strong)',
                  color: copyFeedback.done ? 'var(--positive)' : 'var(--text-primary)',
                }}
              >
                {copyFeedback.done ? (
                  <Check className="h-3.5 w-3.5" strokeWidth={2} />
                ) : (
                  <Copy className="h-3.5 w-3.5" strokeWidth={1.6} />
                )}
                {copyFeedback.done
                  ? isEn
                    ? 'Copied'
                    : 'Đã sao chép'
                  : isEn
                  ? 'Copy text'
                  : 'Sao chép nội dung'}
              </button>
              <a
                href={message.trim() ? mailtoHref : undefined}
                onClick={(e) => {
                  if (!message.trim()) e.preventDefault();
                }}
                className={`inline-flex h-9.5 items-center gap-1.5 rounded-[10px] px-4 text-[13px] font-semibold text-white ${
                  !message.trim() ? 'pointer-events-none opacity-50' : ''
                }`}
                style={{ background: 'var(--btn-primary-bg)', boxShadow: 'var(--btn-primary-shadow)' }}
              >
                <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.7} />
                {isEn ? 'Send via Email' : 'Gửi qua Email'}
              </a>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="tab-donate"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: EASE_OUT }}
            className="mt-4 space-y-4"
          >
            <p className="text-[13px] leading-relaxed text-[var(--text-secondary)]">
              {isEn
                ? 'CTU Planner is free, ad-free, and collects zero student data. If it saves you time each semester, consider buying the author a coffee.'
                : 'CTU Planner miễn phí, không quảng cáo và không thu thập dữ liệu sinh viên. Nếu công cụ giúp bạn theo dõi GPA và lộ trình nhẹ nhàng hơn, bạn có thể mời tác giả một ly cà phê.'}
            </p>

            <div
              className="flex flex-col items-center rounded-[16px] border p-4"
              style={{ backgroundColor: '#FFFFFF', borderColor: 'var(--hairline-strong)' }}
            >
              <img
                src={`${import.meta.env.BASE_URL}donate-qr.jpg`}
                alt="QR Support CTU Planner"
                className="h-[220px] w-[220px] rounded-[10px] object-contain"
              />
              <span className="mt-2 text-[12px] font-medium text-slate-600">
                {isEn ? 'Scan with any banking or e-wallet app' : 'Quét bằng ứng dụng ngân hàng hoặc ví điện tử'}
              </span>
            </div>

            <p className="text-[11.5px] text-[var(--text-muted)]">
              {isEn
                ? '100% optional — every feature remains free for all students.'
                : 'Hoàn toàn tự nguyện — mọi tính năng luôn mở miễn phí cho sinh viên.'}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </AnimatedModal>
  );
}
