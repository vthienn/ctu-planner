import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Shield, X } from 'lucide-react';
import { AnimatedModal } from './animate-ui/primitives';

interface ConsentModalProps {
  open: boolean;
  onConfirm: (persist: boolean) => void;
  onCancel: () => void;
}

export function ConsentModal({ open, onConfirm, onCancel }: ConsentModalProps) {
  const { i18n } = useTranslation();
  const isEn = i18n.language === 'en';
  const [persist, setPersist] = useState(true);

  return (
    <AnimatedModal open={open} onClose={onCancel} ariaLabelledBy="consent-title" maxWidth={560}>
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <span
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px]"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
          >
            <Shield className="h-4.5 w-4.5" strokeWidth={1.75} />
          </span>
          <h2 id="consent-title" className="text-[17px] font-bold tracking-[-0.015em] text-[var(--text-primary)]">
            {isEn
              ? 'Confirm Read-Only CTU Data Sync'
              : 'Xác nhận đồng bộ dữ liệu chỉ đọc từ CTU'}
          </h2>
        </div>
        <button
          type="button"
          onClick={onCancel}
          aria-label={isEn ? 'Close' : 'Đóng'}
          className="rounded-[9px] p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
        >
          <X className="h-4 w-4" strokeWidth={1.7} />
        </button>
      </div>

      <p className="mt-2.5 text-[13.5px] leading-relaxed text-[var(--text-secondary)]">
        {isEn
          ? 'Sổ Điểm Sync only reads academic records from your active browser session. Zero bytes are transmitted to external servers, and you can wipe all local data anytime.'
          : 'Tiện ích Sổ Điểm Sync chỉ đọc dữ liệu từ phiên đăng nhập hiện có trên trình duyệt của bạn. Không một byte nào được gửi lên máy chủ bên ngoài và bạn có thể xóa sạch bất cứ lúc nào.'}
      </p>

      <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <div
          className="rounded-[14px] border p-4"
          style={{ backgroundColor: 'var(--bg-card-subtle)', borderColor: 'var(--positive-border)' }}
        >
          <h3 className="text-[12.5px] font-bold uppercase tracking-wider text-[var(--positive)]">
            {isEn ? 'Read Locally' : 'Dữ liệu sẽ đọc'}
          </h3>
          <ul className="mt-2.5 space-y-2 text-[13px] text-[var(--text-primary)]">
            {(isEn
              ? [
                  'Student ID, name, class & major',
                  'Full-course Study Plan (KHHT)',
                  'Personal transcript (Form D5050A0)',
                  'Current semester timetable',
                ]
              : [
                  'Hồ sơ cơ bản (MSSV, họ tên, lớp, ngành)',
                  'Kế hoạch học tập toàn khóa (KHHT)',
                  'Bảng điểm cá nhân (Mẫu D5050A0)',
                  'Thời khóa biểu học kỳ hiện tại',
                ]
            ).map((line) => (
              <li key={line} className="flex items-start gap-2">
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--positive)]" strokeWidth={2} />
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </div>

        <div
          className="rounded-[14px] border p-4"
          style={{ backgroundColor: 'var(--bg-card-subtle)', borderColor: 'var(--hairline)' }}
        >
          <h3 className="text-[12.5px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
            {isEn ? 'Never Touched' : 'Tuyệt đối không lấy'}
          </h3>
          <ul className="mt-2.5 space-y-2 text-[13px] text-[var(--text-secondary)]">
            {(isEn
              ? [
                  'CTU passwords or stored credentials',
                  'Date of birth, address, phone number',
                  'Family or personal financial info',
                  'Zero course add/drop write actions',
                ]
              : [
                  'Mật khẩu đăng nhập tài khoản CTU',
                  'Ngày sinh, địa chỉ, số điện thoại',
                  'Thông tin gia đình và liên hệ cá nhân',
                  'Không bao giờ gửi lệnh đăng ký/rút môn',
                ]
            ).map((line) => (
              <li key={line} className="flex items-start gap-2">
                <X className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" strokeWidth={1.8} />
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <label
        className="mt-4 flex cursor-pointer items-center gap-2.5 rounded-[12px] border px-3.5 py-2.5 text-[13px] text-[var(--text-primary)]"
        style={{ backgroundColor: 'var(--bg-raised)', borderColor: 'var(--hairline)' }}
      >
        <input
          type="checkbox"
          checked={persist}
          onChange={(e) => setPersist(e.target.checked)}
          className="h-4 w-4 rounded accent-[var(--accent)]"
        />
        <span>
          {isEn
            ? 'Remember data locally in IndexedDB on this browser'
            : 'Lưu dữ liệu cục bộ trên trình duyệt này cho lần mở sau (IndexedDB)'}
        </span>
      </label>

      <div className="mt-5 flex items-center justify-end gap-2.5">
        <button
          type="button"
          onClick={onCancel}
          className="h-10 rounded-[10px] border px-4 text-[13.5px] font-medium hover:bg-[var(--bg-raised)]"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--hairline-strong)',
            color: 'var(--text-primary)',
          }}
        >
          {isEn ? 'Cancel' : 'Hủy'}
        </button>
        <button
          type="button"
          onClick={() => onConfirm(persist)}
          className="h-10 rounded-[10px] px-4.5 text-[13.5px] font-semibold text-white"
          style={{
            background: 'var(--btn-primary-bg)',
            boxShadow: 'var(--btn-primary-shadow)',
          }}
        >
          {isEn ? 'Agree & Sync' : 'Đồng ý và đồng bộ'}
        </button>
      </div>
    </AnimatedModal>
  );
}
