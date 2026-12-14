import { parseSyncBundle, type SyncBundle } from '@ctu-planner/schema';

export interface ExtensionPingResponse {
  ok: boolean;
  version?: string;
  loggedIn?: boolean;
  lastSyncAt?: string | null;
}

export type ExtensionSyncResponse =
  | { ok: true; bundle: SyncBundle }
  | { ok: false; code: 'NO_EXTENSION' | 'AUTH_REQUIRED' | 'SYNC_FAILED' | 'FORBIDDEN_ORIGIN'; message: string };

declare global {
  interface Window {
    chrome?: {
      runtime?: {
        sendMessage?: (
          extensionId: string,
          message: unknown,
          callback: (response: unknown) => void
        ) => void;
        lastError?: { message?: string };
      };
    };
  }
}

export function pingExtension(extensionId: string): Promise<ExtensionPingResponse> {
  return new Promise((resolve) => {
    if (!extensionId || !window.chrome?.runtime?.sendMessage) {
      resolve({ ok: false });
      return;
    }
    try {
      window.chrome.runtime.sendMessage(extensionId, { type: 'PING' }, (res) => {
        if (window.chrome?.runtime?.lastError || !res) {
          resolve({ ok: false });
          return;
        }
        resolve(res as ExtensionPingResponse);
      });
    } catch {
      resolve({ ok: false });
    }
  });
}

export function syncFromExtension(
  extensionId: string,
  openLoginOnAuthError = true
): Promise<ExtensionSyncResponse> {
  return new Promise((resolve) => {
    if (!extensionId || !window.chrome?.runtime?.sendMessage) {
      resolve({
        ok: false,
        code: 'NO_EXTENSION',
        message: 'Chưa kết nối được tiện ích trình duyệt. Cài tiện ích hoặc nhập file JSON.',
      });
      return;
    }
    try {
      window.chrome.runtime.sendMessage(
        extensionId,
        { type: 'SYNC', openLoginOnAuthError },
        (res) => {
          if (window.chrome?.runtime?.lastError || !res) {
            resolve({
              ok: false,
              code: 'NO_EXTENSION',
              message: 'Không nhận được phản hồi từ tiện ích. Kiểm tra Extension ID hoặc cài lại tiện ích.',
            });
            return;
          }
          const typed = res as { ok: boolean; bundle?: unknown; code?: string; message?: string };
          if (!typed.ok) {
            resolve({
              ok: false,
              code: (typed.code as 'AUTH_REQUIRED' | 'SYNC_FAILED' | 'FORBIDDEN_ORIGIN') || 'SYNC_FAILED',
              message: typed.message || 'Không đồng bộ được dữ liệu.',
            });
            return;
          }
          const validated = parseSyncBundle(typed.bundle);
          if (!validated.ok) {
            resolve({
              ok: false,
              code: 'SYNC_FAILED',
              message: `Dữ liệu từ tiện ích không khớp schema (${validated.error}).`,
            });
            return;
          }
          resolve({ ok: true, bundle: validated.data });
        }
      );
    } catch {
      resolve({
        ok: false,
        code: 'NO_EXTENSION',
        message: 'Trình duyệt không hỗ trợ giao tiếp tiện ích trực tiếp. Hãy nhập file JSON.',
      });
    }
  });
}
