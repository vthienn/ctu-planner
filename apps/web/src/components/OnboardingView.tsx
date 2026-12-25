import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ArrowUpRight,
  Check,
  ExternalLink,
  FileText,
  Globe,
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
  const { i18n } = useTranslation();
  const isEn = i18n.language === 'en';
  const { extensionId, setExtensionId, loadDemoData } = usePlannerStore();
  const [extDetected, setExtDetected] = useState(false);

  useEffect(() => {
    resolveActiveExtension(extensionId).then((res) => setExtDetected(Boolean(res?.ping.ok)));
  }, [extensionId]);

  const steps = isEn
    ? [
        {
          num: 1,
          icon: Puzzle,
          title: 'Install Sổ Điểm Sync',
          summary: 'Official read-only extension on Microsoft Edge Add-ons.',
          details: [
            'Install directly from Edge Add-ons (or unpack the .zip via Load unpacked in Developer mode).',
            'Strictly read-only against your active browser session — never asks for or stores passwords.',
          ],
          link: {
            href: EDGE_STORE_URL,
            label: 'Install on Edge Add-ons',
          },
          done: extDetected,
        },
        {
          num: 2,
          icon: ExternalLink,
          title: 'Sign in to CTU Portal',
          summary: 'Open dkmh.ctu.edu.vn with your student account.',
          details: [
            'Sign in at dkmh.ctu.edu.vn. To include your Timetable & open groups, open "Đăng ký học phần" once.',
            'Click the Sổ Điểm Sync toolbar icon → enable "Timetable Sync" (needed once).',
          ],
          link: {
            href: 'https://dkmh.ctu.edu.vn/htql/sinhvien/hindex.php',
            label: 'Open CTU Sign-in Page',
          },
          done: false,
        },
        {
          num: 3,
          icon: RefreshCw,
          title: 'Click Sync Data',
          summary: 'Pull Form D5050A0 transcript, study plan, and timetable locally.',
          details: [
            'Click "Sync Data" below — the web app connects automatically to the store extension.',
            'Using Load unpacked? Paste your 32-character Extension ID at the bottom of this page.',
          ],
          done: false,
        },
        {
          num: 4,
          icon: FileText,
          title: 'Drop Advisor PDF & Plan Ahead',
          summary: 'Unlock prerequisite checks, What-If GPA, and automated timetable planning.',
          details: [
            'In "Study Plan", drop your advisor PDF once to load the full 168-credit curriculum & prerequisites.',
            'Simulate 4.00 GPA, compute final exam thresholds, and auto-arrange conflict-free timetables.',
          ],
          done: false,
        },
      ]
    : [
        {
          num: 1,
          icon: Puzzle,
          title: 'Cài tiện ích Sổ Điểm Sync',
          summary: 'Hỗ trợ Microsoft Edge và các trình duyệt nhân Chromium.',
          details: [
            'Cài trực tiếp từ cửa hàng Edge Add-ons (hoặc giải nén file .zip rồi bấm Load unpacked).',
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
          title: 'Đăng nhập cổng CTU & mở "Đăng ký học phần"',
          summary: 'Mở trang dkmh.ctu.edu.vn bằng tài khoản sinh viên của bạn.',
          details: [
            'Đăng nhập tại dkmh.ctu.edu.vn, sau đó bấm mở mục "Đăng ký học phần" 1 lần (để tiện ích có thể đọc được Thời khóa biểu).',
            'Bấm biểu tượng Sổ Điểm Sync trên thanh trình duyệt → bật "Đồng bộ Thời khóa biểu" (chỉ cần làm 1 lần đầu).',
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
          summary: 'Lấy bảng điểm D5050A0, KHHT và Thời khóa biểu về lưu cục bộ.',
          details: [
            'Bấm nút "Đồng bộ dữ liệu" ngay bên dưới — web tự kết nối với tiện ích cài từ cửa hàng.',
            'Nếu đang cài thủ công (Load unpacked), mở mục dán Extension ID (32 ký tự) ở cuối trang để kết nối.',
          ],
          done: false,
        },
        {
          num: 4,
          icon: FileText,
          title: 'Thả PDF cố vấn & tối ưu kế hoạch',
          summary: 'Mở khóa kiểm tra môn tiên quyết, mô phỏng GPA và xếp lịch tự động.',
          details: [
            'Vào mục "Kế hoạch học tập" kéo-thả file PDF từ cố vấn học tập (1 lần) để có đủ môn tiên quyết & khung 168 TC.',
            'Mô phỏng GPA thang 4, tính điểm thi cuối kỳ tối thiểu và xếp thời khóa biểu không trùng tiết.',
          ],
          done: false,
        },
      ];

  return (
    <div className="mx-auto max-w-[960px] space-y-6 py-3">
      {/* Clean Minimal Onboarding Header (zero <canvas>, zero duplicate CTAs) */}
      <div className="space-y-3">
        <div
          className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11.5px] font-semibold"
          style={{
            backgroundColor: extDetected ? 'var(--positive-soft)' : 'var(--accent-subtle)',
            borderColor: extDetected ? 'var(--positive-border)' : 'var(--accent-border)',
            color: extDetected ? 'var(--positive)' : 'var(--accent)',
          }}
        >
          <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.9} />
          {extDetected
            ? isEn
              ? 'Sổ Điểm Sync detected • Ready to sync locally'
              : 'Đã phát hiện Sổ Điểm Sync • Sẵn sàng đồng bộ cục bộ'
            : isEn
            ? '100% Local-First in Browser • Zero Server Collection'
            : 'Lưu cục bộ 100% trên trình duyệt • Không gửi dữ liệu lên máy chủ'}
        </div>
        <h1 className="text-[26px] font-extrabold tracking-[-0.025em] text-[var(--text-primary)] sm:text-[32px]">
          {isEn ? 'Get Started with CTU Planner' : 'Bắt đầu với CTU Planner'}
        </h1>
        <p className="max-w-[66ch] text-[14px] leading-relaxed text-[var(--text-secondary)]">
          {isEn
            ? 'Follow the 4 quick steps below to sync your transcript, study plan, and timetable — or open the anonymized sample dataset right away.'
            : 'Làm theo 4 bước ngắn bên dưới để đồng bộ bảng điểm D5050A0, kế hoạch học tập và thời khóa biểu — hoặc mở ngay bộ dữ liệu mẫu ẩn danh để trải nghiệm.'}
        </p>
      </div>

      <div className="space-y-6">
        {/* Single Consolidated Quick Actions Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => loadDemoData()}
              className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border px-3.5 text-[12.5px] font-semibold transition-colors hover:bg-[var(--bg-raised)]"
              style={{
                backgroundColor: 'var(--accent-subtle)',
                borderColor: 'var(--accent-border)',
                color: 'var(--accent)',
              }}
            >
              {isEn ? 'Load Anonymized Sample (SE K51)' : 'Dùng dữ liệu mẫu ẩn danh (KTPM K51)'}
            </button>

            <a
              href={EDGE_STORE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border px-3.5 text-[12.5px] font-semibold no-underline transition-colors hover:bg-[var(--bg-raised)]"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--hairline-strong)',
                color: 'var(--text-primary)',
              }}
            >
              <Puzzle className="h-3.5 w-3.5 text-[var(--accent)]" strokeWidth={1.75} />
              {isEn ? 'Install Sổ Điểm Sync' : 'Cài Sổ Điểm Sync'}
            </a>

            <button
              type="button"
              onClick={onImportJsonClick}
              className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border px-3.5 text-[12.5px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
              style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline)' }}
            >
              <Upload className="h-3.5 w-3.5" strokeWidth={1.75} />
              {isEn ? 'Import JSON Backup' : 'Nhập file JSON dự phòng'}
            </button>
          </div>

          <a
            href="/"
            className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border px-3 text-[12.5px] font-semibold text-[var(--text-secondary)] no-underline transition-colors hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline)' }}
          >
            <Globe className="h-3.5 w-3.5 text-[var(--accent)]" strokeWidth={1.75} />
            {isEn ? 'Product Tour' : 'Xem trang giới thiệu'}
            <ArrowUpRight className="h-3.5 w-3.5 opacity-60" strokeWidth={1.75} />
          </a>
        </div>

      {/* 4-Step Guide Grid */}
      <ol className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {steps.map((s) => {
          const Icon = s.icon;
          return (
            <li
              key={s.num}
              className="flex flex-col justify-between rounded-[18px] border p-5"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: s.done ? 'var(--positive-border)' : 'var(--hairline)',
                boxShadow: 'var(--shadow-sm)',
              }}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="font-mono-num inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] text-[12.5px] font-bold"
                      style={
                        s.done
                          ? { backgroundColor: 'var(--positive-soft)', color: 'var(--positive)' }
                          : { backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }
                      }
                    >
                      {s.done ? <Check className="h-4 w-4" strokeWidth={2.2} /> : `0${s.num}`}
                    </span>
                    <h2 className="text-[15px] font-bold tracking-[-0.01em] text-[var(--text-primary)]">
                      {s.title}
                    </h2>
                  </div>
                  <Icon className="h-4 w-4 shrink-0 text-[var(--text-muted)]" strokeWidth={1.65} />
                </div>

                <p className="mt-2.5 text-[13px] font-semibold text-[var(--text-primary)]">{s.summary}</p>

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
              </div>

              {s.link ? (
                <a
                  href={s.link.href}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-4 inline-flex w-fit items-center gap-1.5 text-[12.5px] font-semibold text-[var(--accent)] no-underline hover:underline"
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
          className="rounded-[18px] border px-4.5 py-3.5 text-[13px]"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--hairline)',
            boxShadow: 'var(--shadow-xs)',
          }}
        >
          <summary className="flex cursor-pointer select-none items-center gap-2 font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
            <KeyRound className="h-4 w-4 text-[var(--accent)]" strokeWidth={1.75} />
            {isEn
              ? 'Installed manually via Load unpacked? Paste your 32-char Extension ID'
              : 'Đang cài Sổ Điểm Sync thủ công (Load unpacked)? Hướng dẫn lấy & dán Extension ID'}
          </summary>
          <div className="mt-3 space-y-2.5 text-[12.5px] text-[var(--text-secondary)]">
            <p>
              {isEn ? (
                <>
                  Open <code className="font-mono-num rounded bg-[var(--bg-raised)] px-1.5 py-0.5">edge://extensions</code> or{' '}
                  <code className="font-mono-num rounded bg-[var(--bg-raised)] px-1.5 py-0.5">chrome://extensions</code> → enable{' '}
                  <strong>Developer mode</strong> → copy the <strong>32-character ID</strong> and paste below:
                </>
              ) : (
                <>
                  Mở <code className="font-mono-num rounded bg-[var(--bg-raised)] px-1.5 py-0.5">edge://extensions</code> (hoặc{' '}
                  <code className="font-mono-num rounded bg-[var(--bg-raised)] px-1.5 py-0.5">chrome://extensions</code>) → bật{' '}
                  <strong>Developer mode</strong> → bấm <strong>Load unpacked</strong> chọn thư mục giải nén → copy chuỗi{' '}
                  <strong>ID (32 ký tự)</strong> dán vào ô bên dưới:
                </>
              )}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                placeholder={isEn ? 'Paste 32-character Extension ID...' : 'Dán Extension ID (32 ký tự)...'}
                value={extensionId}
                onChange={(e) => setExtensionId(e.target.value.trim())}
                className="font-mono-num h-10 min-w-[260px] flex-1 rounded-[10px] border px-3 text-[13px] text-[var(--text-primary)] focus:outline-none"
                style={{ backgroundColor: 'var(--bg-card-subtle)', borderColor: 'var(--hairline-strong)' }}
              />
              <button
                type="button"
                onClick={onTriggerSync}
                className="inline-flex h-10 items-center gap-1.5 rounded-[10px] px-4 text-[13px] font-semibold text-white"
                style={{ background: 'var(--btn-primary-bg)', boxShadow: 'var(--btn-primary-shadow)' }}
              >
                <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.8} />
                {isEn ? 'Connect & Sync' : 'Kết nối & đồng bộ'}
              </button>
            </div>
          </div>
        </details>
      ) : null}
      </div>
    </div>
  );
}
