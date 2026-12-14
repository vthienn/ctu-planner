import { useState } from 'react';
import { Check, Shield, X } from 'lucide-react';
import { AnimatedModal } from './animate-ui/primitives';

interface ConsentModalProps {
  open: boolean;
  onConfirm: (persist: boolean) => void;
  onCancel: () => void;
}

export function ConsentModal({ open, onConfirm, onCancel }: ConsentModalProps) {
  const [persist, setPersist] = useState(true);

  return (
    <AnimatedModal open={open} onClose={onCancel} ariaLabelledBy="consent-title" maxWidth={560}>
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Shield className="h-5 w-5 text-[var(--accent)]" strokeWidth={1.5} />
            <h2 id="consent-title" className="text-[18px] font-medium text-[var(--text-primary)]">
              Xác nhận dữ liệu đồng bộ từ hệ thống CTU
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Đóng"
            className="rounded-[8px] p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-raised)]"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        <p className="mt-2 text-[13px] text-[var(--text-secondary)]">
          Tiện ích chỉ đọc dữ liệu từ phiên đăng nhập hiện có trên trình duyệt của bạn. Dữ liệu không gửi lên máy chủ nào và bạn có thể xóa toàn bộ bất cứ lúc nào.
        </p>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div
            className="rounded-[12px] border p-4"
            style={{ backgroundColor: 'var(--bg-page)', borderColor: 'var(--hairline)' }}
          >
            <h3 className="text-[13px] font-medium text-[var(--positive)]">Sẽ lấy</h3>
            <ul className="mt-2.5 space-y-2 text-[13px] text-[var(--text-primary)]">
              <li className="flex items-center gap-2">
                <Check className="h-3.5 w-3.5 text-[var(--positive)]" strokeWidth={1.5} />
                Hồ sơ cơ bản (MSSV, họ tên, lớp, ngành)
              </li>
              <li className="flex items-center gap-2">
                <Check className="h-3.5 w-3.5 text-[var(--positive)]" strokeWidth={1.5} />
                Kế hoạch học tập toàn khóa (KHHT)
              </li>
              <li className="flex items-center gap-2">
                <Check className="h-3.5 w-3.5 text-[var(--positive)]" strokeWidth={1.5} />
                Bảng điểm các học kỳ (Mẫu D5050A0)
              </li>
              <li className="flex items-center gap-2">
                <Check className="h-3.5 w-3.5 text-[var(--positive)]" strokeWidth={1.5} />
                Học phần đăng ký học kỳ hiện tại
              </li>
            </ul>
          </div>

          <div
            className="rounded-[12px] border p-4"
            style={{ backgroundColor: 'var(--bg-page)', borderColor: 'var(--hairline)' }}
          >
            <h3 className="text-[13px] font-medium text-[var(--text-secondary)]">Không lấy</h3>
            <ul className="mt-2.5 space-y-2 text-[13px] text-[var(--text-secondary)]">
              <li className="flex items-center gap-2">
                <X className="h-3.5 w-3.5 text-[var(--text-muted)]" strokeWidth={1.5} />
                Mật khẩu hoặc cookie đăng nhập CTU
              </li>
              <li className="flex items-center gap-2">
                <X className="h-3.5 w-3.5 text-[var(--text-muted)]" strokeWidth={1.5} />
                Ngày sinh, địa chỉ, số điện thoại
              </li>
              <li className="flex items-center gap-2">
                <X className="h-3.5 w-3.5 text-[var(--text-muted)]" strokeWidth={1.5} />
                Thông tin gia đình và liên hệ cá nhân
              </li>
              <li className="flex items-center gap-2">
                <X className="h-3.5 w-3.5 text-[var(--text-muted)]" strokeWidth={1.5} />
                Không thực hiện thao tác đăng ký/rút môn
              </li>
            </ul>
          </div>
        </div>

        <label className="mt-5 flex cursor-pointer items-center gap-2.5 text-[13px] text-[var(--text-primary)]">
          <input
            type="checkbox"
            checked={persist}
            onChange={(e) => setPersist(e.target.checked)}
            className="h-4 w-4 rounded accent-[var(--accent)]"
          />
          <span>Lưu dữ liệu trên máy này cho lần sau (IndexedDB)</span>
        </label>

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="h-10 rounded-[8px] border px-4 text-[14px] font-medium"
            style={{
              backgroundColor: 'var(--bg-raised)',
              borderColor: 'var(--hairline)',
              color: 'var(--text-primary)',
            }}
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={() => onConfirm(persist)}
            className="h-10 rounded-[8px] px-4 text-[14px] font-medium"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-ink)',
            }}
          >
            Đồng ý và đồng bộ
          </button>
        </div>
    </AnimatedModal>
  );
}
