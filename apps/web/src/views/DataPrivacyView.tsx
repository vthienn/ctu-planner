import { useRef, useState } from 'react';
import { Database, Download, RefreshCw, Trash2, Upload } from 'lucide-react';
import { parseSyncBundle } from '@ctu-planner/schema';
import { usePlannerStore } from '../store';
import { getCandidateExtensionIds } from '../extensionBridge';
import { ErrorBanner } from '../components/StateBlocks';
import { StaggerContainer, StaggerItem } from '../components/animate-ui/primitives';

interface DataPrivacyViewProps {
  onTriggerSync: () => void;
}

export function DataPrivacyView({ onTriggerSync }: DataPrivacyViewProps) {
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
  const jsonInputRef = useRef<HTMLInputElement>(null);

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
        setError(`File JSON không hợp lệ: ${res.error}`);
        return;
      }
      await setBundle({ ...res.data, source: 'import' }, true);
      setNotice('Đã nhập dữ liệu từ file JSON thành công.');
    } catch {
      setError('Không đọc được file JSON. Kiểm tra lại định dạng.');
    }
  };

  const handleDeleteAll = async () => {
    const ok = window.confirm(
      'Xóa toàn bộ dữ liệu đã lưu trên máy này? Bảng điểm, phương án thời khóa biểu và giả định mô phỏng sẽ bị xóa.'
    );
    if (!ok) return;
    await clearAllData();
    setNotice('Đã xóa toàn bộ dữ liệu cục bộ.');
  };

  return (
    <StaggerContainer className="max-w-[840px] space-y-6">
      {error ? <ErrorBanner message={error} /> : null}
      {notice ? (
        <div
          className="rounded-[12px] border px-4 py-3 text-[13px]"
          style={{ backgroundColor: 'var(--positive-soft)', borderColor: 'var(--positive)', color: 'var(--positive)' }}
        >
          {notice}
        </div>
      ) : null}

      {/* Extension connection */}
      <StaggerItem
        className="rounded-[12px] border p-5 space-y-4"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-[16px] font-medium text-[var(--text-primary)]">Kết nối tiện ích Sổ Điểm Sync</h2>
            <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
              {getCandidateExtensionIds(extensionId).length > 0
                ? 'Ứng dụng tự động dò tìm tiện ích Sổ Điểm Sync đã cài trên Edge hoặc Chrome.'
                : 'Cài tiện ích Sổ Điểm Sync hoặc mở mục Nâng cao bên dưới để nhập Extension ID thủ công khi phát triển.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onTriggerSync}
            className="inline-flex h-9 items-center gap-1.5 rounded-[8px] px-4 text-[13px] font-medium"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
          >
            <RefreshCw className="h-4 w-4" strokeWidth={1.5} />
            Đồng bộ dữ liệu
          </button>
        </div>

        <details
          className="rounded-[10px] border px-3.5 py-2.5 text-[13px]"
          style={{ backgroundColor: 'var(--bg-page)', borderColor: 'var(--hairline)' }}
        >
          <summary className="cursor-pointer select-none font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
            Nâng cao — Ghi đè Extension ID thủ công (dành cho bản phát triển)
          </summary>
          <div className="mt-3 space-y-2">
            <p className="text-[12px] text-[var(--text-muted)]">
              Nhập Extension ID từ trang <code className="font-mono-num">edge://extensions</code> hoặc{' '}
              <code className="font-mono-num">chrome://extensions</code> khi cài Load unpacked. Để trống nếu dùng bản cài từ cửa hàng tiện ích.
            </p>
            <input
              type="text"
              placeholder="Nhập Extension ID (32 ký tự)"
              value={extensionId}
              onChange={(e) => setExtensionId(e.target.value.trim())}
              className="font-mono-num h-9 w-full rounded-[8px] border px-3 text-[13px]"
              style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline-strong)' }}
            />
          </div>
        </details>
      </StaggerItem>

      {/* Stored data summary */}
      <StaggerItem
        className="rounded-[12px] border p-5"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline)' }}
      >
        <h2 className="text-[16px] font-medium text-[var(--text-primary)]">Dữ liệu đang lưu trên máy này</h2>
        <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
          Lưu cục bộ trong IndexedDB của trình duyệt, không gửi lên máy chủ bên ngoài.
        </p>

        <table className="mt-4 w-full text-[13px]">
          <thead>
            <tr className="border-b text-[var(--text-muted)]" style={{ borderColor: 'var(--hairline)' }}>
              <th className="py-2 text-left font-normal">Loại dữ liệu</th>
              <th className="py-2 text-right font-normal">Số lượng</th>
              <th className="py-2 text-right font-normal">Nguồn</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b" style={{ borderColor: 'var(--hairline)' }}>
              <td className="py-2 text-[var(--text-primary)]">Hồ sơ sinh viên (cơ bản)</td>
              <td className="font-mono-num py-2 text-right">{bundle?.student ? bundle.student.studentId : '0'}</td>
              <td className="font-mono-num py-2 text-right text-[var(--text-muted)]">{bundle?.source ?? '—'}</td>
            </tr>
            <tr className="border-b" style={{ borderColor: 'var(--hairline)' }}>
              <td className="py-2 text-[var(--text-primary)]">Bảng điểm theo học kỳ</td>
              <td className="font-mono-num py-2 text-right">{bundle?.terms?.length ?? 0} học kỳ</td>
              <td className="font-mono-num py-2 text-right text-[var(--text-muted)]">{bundle?.source ?? '—'}</td>
            </tr>
            <tr className="border-b" style={{ borderColor: 'var(--hairline)' }}>
              <td className="py-2 text-[var(--text-primary)]">Kế hoạch học tập (KHHT)</td>
              <td className="font-mono-num py-2 text-right">{bundle?.plan?.length ?? 0} học phần</td>
              <td className="font-mono-num py-2 text-right text-[var(--text-muted)]">{bundle?.source ?? '—'}</td>
            </tr>
            <tr className="border-b" style={{ borderColor: 'var(--hairline)' }}>
              <td className="py-2 text-[var(--text-primary)]">Phương án thời khóa biểu</td>
              <td className="font-mono-num py-2 text-right">{scenarios.length}</td>
              <td className="font-mono-num py-2 text-right text-[var(--text-muted)]">local</td>
            </tr>
            <tr>
              <td className="py-2 text-[var(--text-primary)]">Mốc nhắc lịch</td>
              <td className="font-mono-num py-2 text-right">{reminders.length}</td>
              <td className="font-mono-num py-2 text-right text-[var(--text-muted)]">local</td>
            </tr>
          </tbody>
        </table>

        <div className="mt-5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => jsonInputRef.current?.click()}
            className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border px-3.5 text-[13px] font-medium"
            style={{ borderColor: 'var(--hairline-strong)' }}
          >
            <Upload className="h-4 w-4 text-[var(--text-secondary)]" strokeWidth={1.5} />
            Nhập file JSON
          </button>
          <button
            type="button"
            disabled={!bundle}
            onClick={handleExportJson}
            className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border px-3.5 text-[13px] font-medium disabled:opacity-50"
            style={{ borderColor: 'var(--hairline-strong)' }}
          >
            <Download className="h-4 w-4 text-[var(--text-secondary)]" strokeWidth={1.5} />
            Xuất dữ liệu JSON
          </button>
          <button
            type="button"
            onClick={() => loadDemoData()}
            className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border px-3.5 text-[13px]"
            style={{ borderColor: 'var(--hairline-strong)' }}
          >
            <Database className="h-4 w-4 text-[var(--text-secondary)]" strokeWidth={1.5} />
            Nạp dữ liệu mẫu ẩn danh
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

      {/* Accessibility & motion preference */}
      <StaggerItem
        className="rounded-[12px] border p-5"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline)' }}
      >
        <h2 className="text-[16px] font-medium text-[var(--text-primary)]">Hiệu năng & chuyển động</h2>
        <label className="mt-3 flex cursor-pointer items-center justify-between gap-4 text-[13px]">
          <div>
            <div className="font-medium text-[var(--text-primary)]">Giảm chuyển động (Reduced Motion)</div>
            <div className="text-[12px] text-[var(--text-secondary)]">
              Tắt hoạt ảnh chuyển trang, số cuộn và hiệu ứng spring (tự động bật nếu hệ thống đang bật Reduced Motion)
            </div>
          </div>
          <input
            type="checkbox"
            checked={reducedMotion}
            onChange={(e) => setReducedMotion(e.target.checked)}
            className="h-4 w-4 shrink-0 accent-[var(--accent)]"
          />
        </label>
      </StaggerItem>

      {/* Danger zone */}
      <StaggerItem
        className="rounded-[12px] border p-5"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline)' }}
      >
        <h2 className="text-[15px] font-medium text-[var(--negative)]">Xóa toàn bộ dữ liệu</h2>
        <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
          Xóa sạch IndexedDB, trạng thái đồng ý và toàn bộ phương án thời khóa biểu trên trình duyệt này.
        </p>
        <button
          type="button"
          onClick={handleDeleteAll}
          className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-[8px] border px-3.5 text-[13px] font-medium"
          style={{
            borderColor: 'var(--negative)',
            color: 'var(--negative)',
            backgroundColor: 'var(--negative-soft)',
          }}
        >
          <Trash2 className="h-4 w-4" strokeWidth={1.5} />
          Xóa toàn bộ dữ liệu
        </button>
      </StaggerItem>
    </StaggerContainer>
  );
}
