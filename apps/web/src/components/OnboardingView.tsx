import { useEffect, useState } from 'react';
import { Check, Upload, RefreshCw, Database } from 'lucide-react';
import { resolveActiveExtension } from '../extensionBridge';
import { usePlannerStore } from '../store';

interface OnboardingViewProps {
  onTriggerSync: () => void;
  onImportJsonClick: () => void;
}

export function OnboardingView({ onTriggerSync, onImportJsonClick }: OnboardingViewProps) {
  const { extensionId, setExtensionId, loadDemoData } = usePlannerStore();
  const [extDetected, setExtDetected] = useState(false);

  useEffect(() => {
    resolveActiveExtension(extensionId).then((res) => setExtDetected(Boolean(res?.ping.ok)));
  }, [extensionId]);

  const steps = [
    {
      num: 1,
      title: 'Cài tiện ích Sổ Điểm Sync',
      desc: 'Cài Sổ Điểm Sync trên Microsoft Edge, Chrome, Brave hoặc Cốc Cốc (chỉ đọc, không lưu mật khẩu).',
      done: extDetected,
    },
    {
      num: 2,
      title: 'Đăng nhập hệ thống CTU',
      desc: 'Mở trang quản lý đào tạo dkmh.ctu.edu.vn và đăng nhập bằng tài khoản sinh viên của bạn.',
      done: false,
    },
    {
      num: 3,
      title: 'Đồng bộ dữ liệu',
      desc: 'Bấm Đồng bộ dữ liệu bên dưới (tự nhận diện tiện ích cài từ cửa hàng, hoặc dán Extension ID nếu đang cài thủ công Load unpacked).',
      done: false,
    },
    {
      num: 4,
      title: 'Xem GPA và kế hoạch học tập',
      desc: 'Mô phỏng điểm dự kiến, kiểm tra tín chỉ còn thiếu và sắp xếp thời khóa biểu không trùng lịch.',
      done: false,
    },
  ];

  return (
    <div className="mx-auto max-w-[820px] space-y-6 py-4">
      <div>
        <h1 className="text-[28px] font-medium leading-[1.15] text-[var(--text-primary)]">
          Bắt đầu với CTU Planner
        </h1>
        <p className="mt-2 max-w-[65ch] text-[14px] text-[var(--text-secondary)]">
          Chưa có dữ liệu học tập trên máy này. Bạn có thể đồng bộ từ hệ thống CTU qua tiện ích, nhập file JSON dự phòng hoặc mở ngay bộ dữ liệu mẫu ẩn danh để trải nghiệm.
        </p>
      </div>

      <ol className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {steps.map((s) => (
          <li
            key={s.num}
            className="rounded-[12px] border p-5"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline)' }}
          >
            <div className="flex items-center gap-2.5">
              <span
                className="font-mono-num inline-flex h-6 w-6 items-center justify-center rounded-[6px] text-[12px] font-medium"
                style={
                  s.done
                    ? { backgroundColor: 'var(--positive-soft)', color: 'var(--positive)' }
                    : { backgroundColor: 'var(--bg-raised)', color: 'var(--text-primary)' }
                }
              >
                {s.done ? <Check className="h-3.5 w-3.5" strokeWidth={1.5} /> : s.num}
              </span>
              <h2 className="text-[15px] font-medium text-[var(--text-primary)]">{s.title}</h2>
            </div>
            <p className="mt-2 text-[13px] text-[var(--text-secondary)]">{s.desc}</p>
          </li>
        ))}
      </ol>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={onTriggerSync}
          className="inline-flex h-10 items-center gap-2 rounded-[8px] px-4 text-[14px] font-medium"
          style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
        >
          <RefreshCw className="h-4 w-4" strokeWidth={1.5} />
          Đồng bộ dữ liệu
        </button>

        <button
          type="button"
          onClick={() => loadDemoData()}
          className="inline-flex h-10 items-center gap-2 rounded-[8px] border px-4 text-[14px] font-medium"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--hairline-strong)',
            color: 'var(--text-primary)',
          }}
        >
          <Database className="h-4 w-4 text-[var(--text-secondary)]" strokeWidth={1.5} />
          Dùng dữ liệu mẫu ẩn danh (KTPM K51)
        </button>

        <button
          type="button"
          onClick={onImportJsonClick}
          className="inline-flex h-10 items-center gap-2 rounded-[8px] px-3 text-[13px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <Upload className="h-4 w-4" strokeWidth={1.5} />
          Không cài được tiện ích? Nhập file JSON
        </button>
      </div>

      {!extDetected ? (
        <details
          className="rounded-[12px] border px-4 py-3 text-[13px]"
          style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline)' }}
        >
          <summary className="cursor-pointer select-none font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
            Đang cài Sổ Điểm Sync thủ công (Load unpacked)? Dán Extension ID tại đây
          </summary>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <input
              type="text"
              placeholder="Dán Extension ID (32 ký tự) từ edge://extensions hoặc chrome://extensions"
              value={extensionId}
              onChange={(e) => setExtensionId(e.target.value.trim())}
              className="font-mono-num h-9 min-w-[280px] flex-1 rounded-[8px] border px-3 text-[13px]"
              style={{ backgroundColor: 'var(--bg-page)', borderColor: 'var(--hairline-strong)' }}
            />
            <button
              type="button"
              onClick={onTriggerSync}
              className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border px-3.5 text-[13px] font-medium text-[var(--text-primary)]"
              style={{ backgroundColor: 'var(--bg-raised)', borderColor: 'var(--hairline-strong)' }}
            >
              <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.5} />
              Kết nối &amp; đồng bộ
            </button>
          </div>
        </details>
      ) : null}
    </div>
  );
}
