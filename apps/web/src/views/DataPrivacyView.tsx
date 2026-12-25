import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  CheckCircle2,
  Database,
  Download,
  ExternalLink,
  Gauge,
  KeyRound,
  Puzzle,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { parseSyncBundle } from '@ctu-planner/schema';
import { usePlannerStore } from '../store';
import { EDGE_STORE_URL, resolveActiveExtension } from '../extensionBridge';
import { ErrorBanner } from '../components/StateBlocks';
import { SPRING_SNAPPY, StaggerContainer, StaggerItem } from '../components/animate-ui/primitives';
import { motion } from 'motion/react';

interface DataPrivacyViewProps {
  onTriggerSync: () => void;
}

export function DataPrivacyView({ onTriggerSync }: DataPrivacyViewProps) {
  const { i18n } = useTranslation();
  const isEn = i18n.language === 'en';
  const {
    bundle,
    scenarios,
    reminders,
    extensionId,
    reducedMotion,
    setExtensionId,
    setReducedMotion,
    setBundle,
    loadDemoData,
    clearAllData,
  } = usePlannerStore();

  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [extInfo, setExtInfo] = useState<{ detected: boolean; version?: string }>({ detected: false });
  const jsonInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    resolveActiveExtension(extensionId).then((res) => {
      setExtInfo({
        detected: Boolean(res?.ping.ok),
        version: res?.ping.version,
      });
    });
  }, [extensionId]);

  const handleExportJson = () => {
    if (!bundle) return;
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ctu-planner-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = async (file: File) => {
    setError(null);
    setNotice(null);
    try {
      const json = JSON.parse(await file.text());
      const res = parseSyncBundle(json);
      if (!res.ok) {
        setError(isEn ? `Invalid JSON backup: ${res.error}` : `File JSON không hợp lệ: ${res.error}`);
        return;
      }
      await setBundle({ ...res.data, source: 'import' }, true);
      setNotice(isEn ? 'Imported JSON backup successfully.' : 'Đã nhập dữ liệu từ file JSON thành công.');
    } catch {
      setError(isEn ? 'Could not parse JSON file.' : 'Không đọc được file JSON. Kiểm tra lại định dạng.');
    }
  };

  const handleDeleteAll = async () => {
    const ok = window.confirm(
      isEn
        ? 'Erase all local data on this browser? Your transcript, timetable scenarios, and What-If overrides will be cleared.'
        : 'Xóa toàn bộ dữ liệu đã lưu trên trình duyệt này? Bảng điểm, phương án thời khóa biểu và giả định mô phỏng sẽ bị xóa sạch.'
    );
    if (!ok) return;
    await clearAllData();
    setNotice(isEn ? 'Erased all local IndexedDB records.' : 'Đã xóa sạch toàn bộ dữ liệu cục bộ.');
  };

  return (
    <StaggerContainer className="mx-auto max-w-[920px] space-y-5">
      {error ? <ErrorBanner message={error} /> : null}
      {notice ? (
        <div
          className="flex items-center gap-2 rounded-[14px] border px-4 py-3 text-[13px] font-medium"
          style={{
            backgroundColor: 'var(--positive-soft)',
            borderColor: 'var(--positive-border)',
            color: 'var(--positive)',
          }}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.9} />
          {notice}
        </div>
      ) : null}

      {/* Card 1: Extension Connection & Privacy Guarantee */}
      <StaggerItem
        className="rounded-[18px] border p-5 sm:p-6 space-y-4"
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--hairline)',
          boxShadow: 'var(--shadow-sm)',
        }}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[17px] font-bold tracking-[-0.015em] text-[var(--text-primary)]">
                {isEn ? 'Sổ Điểm Sync Extension Bridge' : 'Kết nối tiện ích Sổ Điểm Sync'}
              </h2>
              <span
                className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold"
                style={
                  extInfo.detected
                    ? {
                        backgroundColor: 'var(--positive-soft)',
                        borderColor: 'var(--positive-border)',
                        color: 'var(--positive)',
                      }
                    : {
                        backgroundColor: 'var(--bg-raised)',
                        borderColor: 'var(--hairline)',
                        color: 'var(--text-muted)',
                      }
                }
              >
                {extInfo.detected
                  ? isEn
                    ? `Connected${extInfo.version ? ` v${extInfo.version}` : ''}`
                    : `Đã kết nối${extInfo.version ? ` v${extInfo.version}` : ''}`
                  : isEn
                  ? 'Not detected'
                  : 'Chưa nhận diện'}
              </span>
            </div>
            <p className="max-w-[62ch] text-[13px] leading-relaxed text-[var(--text-secondary)]">
              {isEn
                ? 'Read-only MV3 extension verified on Microsoft Edge Add-ons. Reads transcript, study plan, and timetable directly into local browser storage without touching passwords.'
                : 'Tiện ích chỉ đọc đã được kiểm duyệt trên Microsoft Edge Add-ons. Tự nhận diện khi cài từ cửa hàng, không hỏi mật khẩu và không gửi dữ liệu ra máy chủ ngoài.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!extInfo.detected ? (
              <a
                href={EDGE_STORE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 items-center gap-1.5 rounded-[10px] border px-3.5 text-[13px] font-semibold no-underline hover:bg-[var(--bg-raised)]"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  borderColor: 'var(--hairline-strong)',
                  color: 'var(--text-primary)',
                }}
              >
                <Puzzle className="h-4 w-4 text-[var(--accent)]" strokeWidth={1.75} />
                {isEn ? 'Edge Add-ons' : 'Cài từ Edge Store'}
                <ExternalLink className="h-3.5 w-3.5 opacity-60" strokeWidth={1.75} />
              </a>
            ) : null}
            <button
              type="button"
              onClick={onTriggerSync}
              className="inline-flex h-10 items-center gap-1.5 rounded-[10px] px-4 text-[13px] font-semibold text-white"
              style={{
                background: 'var(--btn-primary-bg)',
                boxShadow: 'var(--btn-primary-shadow)',
              }}
            >
              <RefreshCw className="h-4 w-4" strokeWidth={1.8} />
              {isEn ? 'Sync Now' : 'Đồng bộ dữ liệu'}
            </button>
          </div>
        </div>

        <details
          className="rounded-[13px] border px-4 py-3 text-[13px]"
          style={{ backgroundColor: 'var(--bg-card-subtle)', borderColor: 'var(--hairline)' }}
        >
          <summary className="flex cursor-pointer select-none items-center gap-2 font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
            <KeyRound className="h-4 w-4 text-[var(--accent)]" strokeWidth={1.75} />
            {isEn
              ? 'Developer Override — Custom 32-char Extension ID (Load unpacked)'
              : 'Nâng cao — Ghi đè Extension ID thủ công (khi cài bản Load unpacked)'}
          </summary>
          <div className="mt-3 space-y-2">
            <p className="text-[12px] text-[var(--text-muted)]">
              {isEn
                ? 'Leave blank when using the official store build. Paste your 32-char ID from edge://extensions or chrome://extensions only for unpacked builds.'
                : 'Để trống nếu bạn cài từ cửa hàng Edge Add-ons. Chỉ dán ID 32 ký tự từ edge://extensions hoặc chrome://extensions khi tự nạp thư mục giải nén.'}
            </p>
            <input
              type="text"
              placeholder={isEn ? '32-character Extension ID...' : 'Nhập Extension ID (32 ký tự)...'}
              value={extensionId}
              onChange={(e) => setExtensionId(e.target.value.trim())}
              className="font-mono-num h-10 w-full rounded-[10px] border px-3 text-[13px] text-[var(--text-primary)] focus:outline-none"
              style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline-strong)' }}
            />
          </div>
        </details>
      </StaggerItem>

      {/* Card 2: Local IndexedDB Vault Summary */}
      <StaggerItem
        className="rounded-[18px] border p-5 sm:p-6"
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--hairline)',
          boxShadow: 'var(--shadow-sm)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-[17px] font-bold tracking-[-0.015em] text-[var(--text-primary)]">
              {isEn ? 'Local Browser Vault (IndexedDB)' : 'Kho dữ liệu cục bộ trên máy này'}
            </h2>
            <p className="mt-0.5 text-[13px] text-[var(--text-secondary)]">
              {isEn
                ? 'Stored exclusively inside your browser IndexedDB. Zero cloud database.'
                : 'Lưu hoàn toàn trong IndexedDB của trình duyệt này — không tồn tại cơ sở dữ liệu đám mây.'}
            </p>
          </div>
          <a
            href="/privacy"
            className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[var(--accent)] no-underline hover:underline"
          >
            <ShieldCheck className="h-4 w-4" strokeWidth={1.8} />
            {isEn ? 'Privacy Policy' : 'Chính sách quyền riêng tư'}
          </a>
        </div>

        {/* 4 Metric Tiles */}
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            {
              label: isEn ? 'Student Profile' : 'Hồ sơ sinh viên',
              val: bundle?.student?.studentId ?? '—',
              sub: bundle?.source ?? 'none',
            },
            {
              label: isEn ? 'Semesters' : 'Bảng điểm',
              val: `${bundle?.terms?.length ?? 0} ${isEn ? 'terms' : 'học kỳ'}`,
              sub: bundle?.curriculum ? (isEn ? '+ PDF Curriculum' : '+ PDF Cố vấn') : 'D5050A0',
            },
            {
              label: isEn ? 'Study Plan' : 'Kế hoạch học tập',
              val: `${bundle?.plan?.length ?? 0} ${isEn ? 'courses' : 'học phần'}`,
              sub: 'KHHT',
            },
            {
              label: isEn ? 'Scenarios & Notes' : 'Phương án & Nhắc lịch',
              val: `${scenarios.length} / ${reminders.length}`,
              sub: 'IndexedDB',
            },
          ].map((tile) => (
            <div
              key={tile.label}
              className="rounded-[13px] border p-3.5"
              style={{ backgroundColor: 'var(--bg-card-subtle)', borderColor: 'var(--hairline)' }}
            >
              <div className="text-[11.5px] font-medium text-[var(--text-muted)]">{tile.label}</div>
              <div className="font-mono-num mt-1 text-[16px] font-bold text-[var(--text-primary)]">
                {tile.val}
              </div>
              <div className="font-mono-num mt-0.5 text-[11px] text-[var(--text-muted)]">{tile.sub}</div>
            </div>
          ))}
        </div>

        <div className="mt-5 flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => jsonInputRef.current?.click()}
            className="inline-flex h-10 items-center gap-2 rounded-[10px] border px-3.5 text-[13px] font-semibold hover:bg-[var(--bg-raised)]"
            style={{ borderColor: 'var(--hairline-strong)', color: 'var(--text-primary)' }}
          >
            <Upload className="h-4 w-4 text-[var(--accent)]" strokeWidth={1.75} />
            {isEn ? 'Import JSON Backup' : 'Nhập file JSON'}
          </button>
          <button
            type="button"
            disabled={!bundle}
            onClick={handleExportJson}
            className="inline-flex h-10 items-center gap-2 rounded-[10px] border px-3.5 text-[13px] font-semibold hover:bg-[var(--bg-raised)] disabled:opacity-50"
            style={{ borderColor: 'var(--hairline-strong)', color: 'var(--text-primary)' }}
          >
            <Download className="h-4 w-4 text-[var(--text-secondary)]" strokeWidth={1.75} />
            {isEn ? 'Export JSON Backup' : 'Xuất bản sao lưu JSON'}
          </button>
          <button
            type="button"
            onClick={() => loadDemoData()}
            className="inline-flex h-10 items-center gap-2 rounded-[10px] border px-3.5 text-[13px] font-medium hover:bg-[var(--bg-raised)]"
            style={{ borderColor: 'var(--hairline)', color: 'var(--text-secondary)' }}
          >
            <Database className="h-4 w-4 text-[var(--text-muted)]" strokeWidth={1.75} />
            {isEn ? 'Load Sample Dataset' : 'Nạp dữ liệu mẫu ẩn danh'}
          </button>

          <input
            ref={jsonInputRef}
            type="file"
            accept=".json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleImportJson(f);
            }}
          />
        </div>
      </StaggerItem>

      {/* Card 3: Motion & Accessibility Switch */}
      <StaggerItem
        className="flex items-center justify-between gap-4 rounded-[18px] border p-5 sm:p-6"
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--hairline)',
          boxShadow: 'var(--shadow-sm)',
        }}
      >
        <div className="flex items-center gap-3">
          <span
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px]"
            style={{ backgroundColor: 'var(--accent-subtle)', color: 'var(--accent)' }}
          >
            <Gauge className="h-4 w-4" strokeWidth={1.8} />
          </span>
          <h2 className="text-[15.5px] font-bold text-[var(--text-primary)]">
            {isEn ? 'Reduced Motion' : 'Giảm chuyển động (Reduced Motion)'}
          </h2>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={reducedMotion}
          onClick={() => setReducedMotion(!reducedMotion)}
          className="relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors"
          style={{
            backgroundColor: reducedMotion ? 'var(--accent)' : 'var(--bg-raised)',
            borderColor: reducedMotion ? 'var(--accent)' : 'var(--hairline-strong)',
          }}
        >
          <motion.span
            layout
            transition={SPRING_SNAPPY}
            className="inline-block h-5 w-5 rounded-full bg-white shadow-sm"
            style={{ marginLeft: reducedMotion ? 23 : 3 }}
          />
        </button>
      </StaggerItem>

      {/* Card 4: Danger Zone */}
      <StaggerItem
        className="flex flex-wrap items-center justify-between gap-4 rounded-[18px] border p-5 sm:p-6"
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--negative-border)',
          boxShadow: 'var(--shadow-xs)',
        }}
      >
        <div>
          <h2 className="text-[15.5px] font-bold text-[var(--negative)]">
            {isEn ? 'Erase All Local Data' : 'Xóa toàn bộ dữ liệu trên trình duyệt này'}
          </h2>
          <p className="mt-0.5 text-[12.5px] text-[var(--text-secondary)]">
            {isEn
              ? 'Permanently clears IndexedDB transcripts, scenarios, What-If simulations, and consent state.'
              : 'Xóa sạch IndexedDB, bảng điểm, phương án thời khóa biểu và trạng thái đồng ý trên máy này.'}
          </p>
        </div>
        <button
          type="button"
          onClick={handleDeleteAll}
          className="inline-flex h-10 items-center gap-2 rounded-[10px] border px-4 text-[13px] font-semibold transition-opacity hover:opacity-90"
          style={{
            borderColor: 'var(--negative-border)',
            color: 'var(--negative)',
            backgroundColor: 'var(--negative-soft)',
          }}
        >
          <Trash2 className="h-4 w-4" strokeWidth={1.75} />
          {isEn ? 'Erase All Data' : 'Xóa toàn bộ dữ liệu'}
        </button>
      </StaggerItem>
    </StaggerContainer>
  );
}
