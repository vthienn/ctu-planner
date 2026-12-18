import { useEffect, useState } from 'react';
import {
  Check,
  Database,
  ExternalLink,
  FileText,
  KeyRound,
  Puzzle,
  RefreshCw,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { EDGE_STORE_URL, resolveActiveExtension } from '../extensionBridge';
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
      icon: Puzzle,
      title: 'Cài tiện ích Sổ Điểm Sync',
      summary: 'Hỗ trợ Microsoft Edge, Chrome, Brave và Cốc Cốc.',
      details: [
        'Cài trực tiếp từ cửa hàng tiện ích (hoặc giải nén file .zip rồi bấm Load unpacked trong trang Extensions).',
        'Tiện ích chỉ đọc dữ liệu học vụ từ phiên đăng nhập sẵn có, không bao giờ hỏi hay lưu mật khẩu.',
      ],
      link: {
        href: EDGE_STORE_URL,
        label: 'Cài trên Edge Add-ons',
      },
      done: extDetected,
    },
    {
      num: 2,
      icon: ExternalLink,
      title: 'Đăng nhập CTU & mở mục ĐKHP',
      summary: 'Mở cổng quản lý đào tạo CTU bằng tài khoản sinh viên.',
      details: [
        'Đăng nhập tại dkmh.ctu.edu.vn. Nếu muốn lấy luôn Thời khóa biểu & nhóm lớp mở, hãy bấm vào mục "Đăng ký học phần" 1 lần.',
        'Bấm biểu tượng Sổ Điểm Sync trên thanh trình duyệt → chọn "Bật đồng bộ Thời khóa biểu" (chỉ cần làm 1 lần đầu).',
      ],
      link: {
        href: 'https://dkmh.ctu.edu.vn/htql/sinhvien/hindex.php',
        label: 'Mở trang đăng nhập CTU',
      },
      done: false,
    },
    {
      num: 3,
      icon: RefreshCw,
      title: 'Bấm Đồng bộ dữ liệu',
      summary: 'Lấy bảng điểm D5050A0, KHHT và Thời khóa biểu về máy.',
      details: [
        'Bấm nút "Đồng bộ dữ liệu" ngay bên dưới — web tự kết nối với tiện ích cài từ cửa hàng.',
        'Nếu đang cài thủ công (Load unpacked), mở mục dán Extension ID (32 ký tự) ở cuối trang để kết nối.',
      ],
      done: false,
    },
    {
      num: 4,
      icon: FileText,
      title: 'Nhập PDF cố vấn & tối ưu lịch học',
      summary: 'Mở khóa kiểm tra môn tiên quyết, mô phỏng GPA và AI xếp lịch.',
      details: [
        'Vào mục "Kế hoạch học tập" kéo thả file PDF từ cố vấn học tập (chỉ cần 1 lần) để có đủ môn tiên quyết & khung 168 TC.',
        'Mô phỏng GPA thang 4, tính điểm thành phần và để AI sắp xếp thời khóa biểu không trùng lịch.',
      ],
      done: false,
    },
  ];

  return (
    <div className="mx-auto max-w-[920px] space-y-6 py-4">
      {/* Hero Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11.5px] font-semibold"
            style={{
              backgroundColor: extDetected ? 'var(--positive-soft)' : 'var(--accent-soft)',
              borderColor: extDetected ? 'rgba(21, 128, 61, 0.25)' : 'rgba(29, 78, 216, 0.22)',
              color: extDetected ? 'var(--positive)' : 'var(--accent)',
            }}
          >
            <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.9} />
            {extDetected
              ? 'Đã phát hiện tiện ích Sổ Điểm Sync — sẵn sàng đồng bộ'
              : 'Lưu cục bộ 100% trên trình duyệt · Không gửi dữ liệu lên máy chủ'}
          </div>
          <h1 className="mt-3 text-[26px] font-bold tracking-[-0.02em] text-[var(--text-primary)]">
            Bắt đầu với CTU Planner
          </h1>
          <p className="mt-1.5 max-w-[66ch] text-[13.5px] leading-relaxed text-[var(--text-secondary)]">
            Làm theo 4 bước ngắn bên dưới để đồng bộ bảng điểm, kế hoạch học tập và thời khóa biểu của bạn — hoặc mở ngay bộ dữ liệu mẫu ẩn danh để trải nghiệm trước.
          </p>
        </div>
      </div>

      {/* Primary Action Bar */}
      <div
        className="flex flex-wrap items-center gap-3 rounded-[16px] border p-4"
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--hairline)',
          boxShadow: 'var(--shadow-sm)',
        }}
      >
        <button
          type="button"
          onClick={onTriggerSync}
          className="inline-flex h-10 items-center gap-2 rounded-[10px] px-4 text-[13.5px] font-semibold text-white transition-opacity hover:opacity-95"
          style={{
            background: 'linear-gradient(90deg, #1D4ED8, #2563EB)',
            boxShadow: '0 2px 8px rgba(29, 78, 216, 0.24)',
          }}
        >
          <RefreshCw className="h-4 w-4" strokeWidth={1.8} />
          Đồng bộ dữ liệu
        </button>

        <button
          type="button"
          onClick={() => loadDemoData()}
          className="inline-flex h-10 items-center gap-2 rounded-[10px] border px-4 text-[13.5px] font-medium transition-colors hover:bg-[var(--bg-raised)]"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--hairline-strong)',
            color: 'var(--text-primary)',
          }}
        >
          <Database className="h-4 w-4 text-[var(--text-secondary)]" strokeWidth={1.7} />
          Dùng dữ liệu mẫu ẩn danh (KTPM K51)
        </button>

        <a
          href={EDGE_STORE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-10 items-center gap-2 rounded-[10px] border px-4 text-[13.5px] font-medium transition-colors hover:bg-[var(--bg-raised)]"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--hairline-strong)',
            color: 'var(--text-primary)',
          }}
        >
          <Puzzle className="h-4 w-4 text-[var(--accent)]" strokeWidth={1.7} />
          Cài Sổ Điểm Sync
        </a>

        <button
          type="button"
          onClick={onImportJsonClick}
          className="inline-flex h-10 items-center gap-2 rounded-[10px] px-3 text-[13px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
        >
          <Upload className="h-4 w-4" strokeWidth={1.7} />
          Nhập file JSON dự phòng
        </button>
      </div>

      {/* Detailed 4-Step Guide Grid */}
      <ol className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {steps.map((s) => {
          const Icon = s.icon;
          return (
            <li
              key={s.num}
              className="flex flex-col rounded-[16px] border p-5"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: s.done ? 'rgba(21, 128, 61, 0.35)' : 'var(--hairline)',
                boxShadow: 'var(--shadow-sm)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    className="tabular-nums inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] text-[12.5px] font-bold"
                    style={
                      s.done
                        ? { backgroundColor: 'var(--positive-soft)', color: 'var(--positive)' }
                        : { backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }
                    }
                  >
                    {s.done ? <Check className="h-4 w-4" strokeWidth={2.2} /> : s.num}
                  </span>
                  <h2 className="text-[14.5px] font-bold text-[var(--text-primary)]">{s.title}</h2>
                </div>
                <Icon className="h-4 w-4 shrink-0 text-[var(--text-muted)]" strokeWidth={1.6} />
              </div>

              <p className="mt-2 text-[13px] font-medium text-[var(--text-primary)]">{s.summary}</p>

              <ul className="mt-2.5 space-y-1.5 text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
                {s.details.map((line, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span
                      className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full"
                      style={{ backgroundColor: 'var(--accent)' }}
                    />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>

              {s.link ? (
                <a
                  href={s.link.href}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-3 inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[var(--accent)] hover:underline"
                >
                  {s.link.label}
                  <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.8} />
                </a>
              ) : null}
            </li>
          );
        })}
      </ol>

      {/* Manual Load Unpacked Extension ID Section */}
      {!extDetected ? (
        <details
          className="rounded-[16px] border px-4 py-3.5 text-[13px]"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--hairline)',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <summary className="flex cursor-pointer select-none items-center gap-2 font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
            <KeyRound className="h-4 w-4 text-[var(--accent)]" strokeWidth={1.7} />
            Đang cài Sổ Điểm Sync thủ công (Load unpacked)? Hướng dẫn lấy &amp; dán Extension ID
          </summary>
          <div className="mt-3 space-y-2.5 text-[12.5px] text-[var(--text-secondary)]">
            <p>
              Mở <code className="rounded bg-[var(--bg-raised)] px-1.5 py-0.5 text-[12px]">edge://extensions</code> (hoặc{' '}
              <code className="rounded bg-[var(--bg-raised)] px-1.5 py-0.5 text-[12px]">chrome://extensions</code>) → bật{' '}
              <strong>Developer mode</strong> → bấm <strong>Load unpacked</strong> chọn thư mục giải nén → copy chuỗi{' '}
              <strong>ID (32 ký tự)</strong> dán vào ô bên dưới:
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                placeholder="Dán Extension ID (32 ký tự)..."
                value={extensionId}
                onChange={(e) => setExtensionId(e.target.value.trim())}
                className="font-mono-num h-9 min-w-[280px] flex-1 rounded-[9px] border px-3 text-[13px] text-[var(--text-primary)]"
                style={{ backgroundColor: 'var(--bg-page)', borderColor: 'var(--hairline-strong)' }}
              />
              <button
                type="button"
                onClick={onTriggerSync}
                className="inline-flex h-9 items-center gap-1.5 rounded-[9px] border px-3.5 text-[13px] font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
                style={{ backgroundColor: 'var(--bg-page)', borderColor: 'var(--hairline-strong)' }}
              >
                <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.7} />
                Kết nối &amp; đồng bộ
              </button>
            </div>
          </div>
        </details>
      ) : null}
    </div>
  );
}
