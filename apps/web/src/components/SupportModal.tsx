import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Coffee, Copy, ExternalLink, MessageSquare, X } from 'lucide-react';
import { AnimatedModal, EASE_OUT, MotionHighlightPill, SPRING_SNAPPY } from './animate-ui/primitives';
import { useActionFeedback } from './animate-ui/effects';

/**
 * Cấu hình thông tin góp ý & ủng hộ dự án — bạn có thể thay bằng link/STK thật của mình tại đây.
 */
export const SUPPORT_CONFIG = {
  feedbackEmail: 'ctuplanner.feedback@example.com',
  githubIssuesUrl: '',
  bankName: 'Ngân hàng / Ví điện tử (cập nhật sau)',
  accountNumber: '0000 0000 0000',
  accountHolder: 'Tác giả CTU Planner',
  transferNote: 'Ung ho CTU Planner',
};

interface SupportModalProps {
  open: boolean;
  initialTab?: 'feedback' | 'donate';
  onClose: () => void;
}

export function SupportModal({ open, initialTab = 'feedback', onClose }: SupportModalProps) {
  const [tab, setTab] = useState<'feedback' | 'donate'>(initialTab);
  const [category, setCategory] = useState<'bug' | 'feature' | 'other'>('feature');
  const [message, setMessage] = useState('');
  const copyFeedback = useActionFeedback(1800);
  const copyBank = useActionFeedback(1800);

  useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab]);

  const activeTab = tab;

  const handleCopyReport = async () => {
    const label = category === 'bug' ? 'Báo lỗi' : category === 'feature' ? 'Đề xuất tính năng' : 'Góp ý khác';
    const text = `[CTU Planner — ${label}]\n${message.trim()}`;
    try {
      await navigator.clipboard.writeText(text);
      copyFeedback.triggerDone();
    } catch {
      // Clipboard blocked in non-HTTPS context
    }
  };

  const handleCopyAccount = async () => {
    try {
      await navigator.clipboard.writeText(SUPPORT_CONFIG.accountNumber.replace(/\s+/g, ''));
      copyBank.triggerDone();
    } catch {
      // Clipboard blocked
    }
  };

  const mailtoHref = `mailto:${SUPPORT_CONFIG.feedbackEmail}?subject=${encodeURIComponent(
    `[CTU Planner] ${category === 'bug' ? 'Báo lỗi' : category === 'feature' ? 'Đề xuất tính năng' : 'Góp ý'}`
  )}&body=${encodeURIComponent(message.trim())}`;

  return (
    <AnimatedModal open={open} onClose={onClose} ariaLabel="Góp ý và ủng hộ dự án" maxWidth={500}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[17px] font-medium text-[var(--text-primary)]">Góp ý & Ủng hộ dự án</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng"
          className="rounded-[8px] p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-raised)]"
        >
          <X className="h-4 w-4" strokeWidth={1.5} />
        </button>
      </div>

      {/* Segmented switcher */}
      <div
        className="mt-4 grid grid-cols-2 rounded-[10px] border p-0.5 text-[13px]"
        style={{ backgroundColor: 'var(--bg-page)', borderColor: 'var(--hairline-strong)' }}
      >
        {(
          [
            { id: 'feedback', label: 'Góp ý / Báo lỗi', icon: MessageSquare },
            { id: 'donate', label: 'Ủng hộ dự án', icon: Coffee },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const selected = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className="relative flex h-8 items-center justify-center gap-1.5 rounded-[8px] font-medium transition-colors"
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
              <Icon className="relative z-10 h-3.5 w-3.5" strokeWidth={1.5} />
              <span className="relative z-10">{item.label}</span>
            </button>
          );
        })}
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {activeTab === 'feedback' ? (
          <motion.div
            key="tab-feedback"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: EASE_OUT }}
            className="mt-4 space-y-3.5"
          >
            <p className="text-[13px] text-[var(--text-secondary)]">
              Ứng dụng chạy hoàn toàn cục bộ trên máy bạn. Nội dung góp ý chỉ được sao chép hoặc mở trong trình gửi mail khi bạn chủ động bấm gửi.
            </p>

            <div className="flex flex-wrap gap-1.5 text-[12px]">
              {(
                [
                  { id: 'feature', label: 'Đề xuất tính năng' },
                  { id: 'bug', label: 'Báo lỗi' },
                  { id: 'other', label: 'Góp ý khác' },
                ] as const
              ).map((c) => {
                const active = category === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCategory(c.id)}
                    className="h-7 rounded-[7px] border px-2.5 font-medium transition-colors"
                    style={
                      active
                        ? {
                            backgroundColor: 'var(--accent-soft)',
                            borderColor: 'var(--accent)',
                            color: 'var(--accent)',
                          }
                        : {
                            backgroundColor: 'var(--bg-page)',
                            borderColor: 'var(--hairline-strong)',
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
              placeholder="Mô tả lỗi gặp phải, môn học/quy chế cần chỉnh hoặc ý tưởng mới..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full resize-none rounded-[10px] border p-3 text-[13px] text-[var(--text-primary)]"
              style={{ backgroundColor: 'var(--bg-page)', borderColor: 'var(--hairline-strong)' }}
            />

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                disabled={!message.trim()}
                onClick={handleCopyReport}
                className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border px-3.5 text-[13px] font-medium disabled:opacity-50"
                style={{
                  borderColor: copyFeedback.done ? 'var(--positive)' : 'var(--hairline-strong)',
                  color: copyFeedback.done ? 'var(--positive)' : 'var(--text-primary)',
                }}
              >
                {copyFeedback.done ? (
                  <Check className="h-3.5 w-3.5" strokeWidth={2} />
                ) : (
                  <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
                )}
                {copyFeedback.done ? 'Đã sao chép' : 'Sao chép nội dung'}
              </button>
              <a
                href={message.trim() ? mailtoHref : undefined}
                onClick={(e) => {
                  if (!message.trim()) e.preventDefault();
                }}
                className={`inline-flex h-9 items-center gap-1.5 rounded-[8px] px-4 text-[13px] font-medium ${
                  !message.trim() ? 'pointer-events-none opacity-50' : ''
                }`}
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.5} />
                Gửi qua Email
              </a>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="tab-donate"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: EASE_OUT }}
            className="mt-4 space-y-4"
          >
            <p className="text-[13px] text-[var(--text-secondary)]">
              CTU Planner miễn phí, không quảng cáo và không thu thập dữ liệu sinh viên. Nếu công cụ giúp bạn xếp lịch và tính GPA nhẹ nhàng hơn, bạn có thể quét mã QR bên dưới mời tác giả một ly cà phê để duy trì cập nhật.
            </p>

            <div
              className="flex flex-col items-center rounded-[14px] border p-4"
              style={{ backgroundColor: '#FFFFFF', borderColor: 'var(--hairline-strong)' }}
            >
              <img
                src={`${import.meta.env.BASE_URL}donate-qr.jpg`}
                alt="Mã QR ủng hộ tác giả CTU Planner"
                className="h-[220px] w-[220px] rounded-[10px] object-contain"
              />
              <span className="mt-2 text-[12px] font-medium text-slate-600">
                Quét bằng ứng dụng ngân hàng hoặc ví điện tử
              </span>
            </div>

            <div
              className="rounded-[12px] border p-4 space-y-2.5 text-[13px]"
              style={{ backgroundColor: 'var(--bg-page)', borderColor: 'var(--hairline-strong)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--text-muted)]">Kênh nhận</span>
                <span className="font-medium text-[var(--text-primary)]">{SUPPORT_CONFIG.bankName}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--text-muted)]">Số tài khoản</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono-num font-medium text-[var(--text-primary)]">
                    {SUPPORT_CONFIG.accountNumber}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyAccount}
                    className="inline-flex h-7 items-center gap-1 rounded-[6px] border px-2 text-[11px] font-medium"
                    style={{
                      borderColor: copyBank.done ? 'var(--positive)' : 'var(--hairline-strong)',
                      color: copyBank.done ? 'var(--positive)' : 'var(--text-secondary)',
                      backgroundColor: 'var(--bg-card)',
                    }}
                  >
                    <AnimatePresence mode="wait" initial={false}>
                      {copyBank.done ? (
                        <motion.span
                          key="bank-ok"
                          initial={{ scale: 0.6, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          exit={{ scale: 0.6, opacity: 0 }}
                          transition={SPRING_SNAPPY}
                          className="inline-flex items-center gap-1"
                        >
                          <Check className="h-3 w-3" strokeWidth={2} />
                          Đã chép
                        </motion.span>
                      ) : (
                        <motion.span
                          key="bank-copy"
                          initial={{ scale: 0.8, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          exit={{ scale: 0.8, opacity: 0 }}
                          transition={SPRING_SNAPPY}
                          className="inline-flex items-center gap-1"
                        >
                          <Copy className="h-3 w-3" strokeWidth={1.5} />
                          Chép
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </button>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--text-muted)]">Chủ tài khoản</span>
                <span className="font-medium text-[var(--text-primary)]">{SUPPORT_CONFIG.accountHolder}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--text-muted)]">Nội dung</span>
                <span className="font-mono-num text-[var(--text-secondary)]">{SUPPORT_CONFIG.transferNote}</span>
              </div>
            </div>

            <p className="text-[11px] text-[var(--text-muted)]">
              Hoàn toàn tự nguyện — mọi tính năng của CTU Planner luôn mở miễn phí cho sinh viên.
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </AnimatedModal>
  );
}
