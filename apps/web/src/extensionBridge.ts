import { parseSyncBundle, type SyncBundle } from '@ctu-planner/schema';

export interface ExtensionPingResponse {
  ok: boolean;
  version?: string;
  loggedIn?: boolean;
  lastSyncAt?: string | null;
}

export type ExtensionSyncResponse =
  | { ok: true; bundle: SyncBundle; extensionId: string }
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

export const EDGE_STORE_URL =
  'https://microsoftedge.microsoft.com/addons/detail/meinpepnfmcmbhcccaghhgkningbpacb';

const DEFAULT_PRODUCTION_EXTENSION_IDS = ['meinpepnfmcmbhcccaghhgkningbpacb'];

/**
 * Parse comma-separated VITE_EXTENSION_IDS (supports Edge Add-ons + Chrome Web Store IDs in parallel).
 * If a manual dev override ID is provided, it is tried first.
 */
export function getCandidateExtensionIds(manualOverrideId?: string): string[] {
  const raw = (import.meta.env.VITE_EXTENSION_IDS as string | undefined) ?? '';
  const fromEnv = raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const ordered: string[] = [];
  const manual = (manualOverrideId ?? '').trim();
  if (manual) ordered.push(manual);
  for (const id of [...fromEnv, ...DEFAULT_PRODUCTION_EXTENSION_IDS]) {
    if (!ordered.includes(id)) ordered.push(id);
  }
  return ordered;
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

/**
 * Ping each candidate Extension ID in order and return the first one that responds with ok: true.
 */
export async function resolveActiveExtension(
  manualOverrideId?: string
): Promise<{ extensionId: string; ping: ExtensionPingResponse } | null> {
  const candidates = getCandidateExtensionIds(manualOverrideId);
  for (const id of candidates) {
    const ping = await pingExtension(id);
    if (ping.ok) {
      return { extensionId: id, ping };
    }
  }
  return null;
}

export async function syncFromExtension(
  manualOverrideId?: string,
  openLoginOnAuthError = true
): Promise<ExtensionSyncResponse> {
  if (!window.chrome?.runtime?.sendMessage) {
    return {
      ok: false,
      code: 'NO_EXTENSION',
      message: 'Trình duyệt không hỗ trợ giao tiếp tiện ích trực tiếp. Hãy cài Sổ Điểm Sync trên Chromium hoặc nhập file JSON.',
    };
  }

  const candidates = getCandidateExtensionIds(manualOverrideId);
  if (candidates.length === 0) {
    return {
      ok: false,
      code: 'NO_EXTENSION',
      message: 'Chưa kết nối được tiện ích Sổ Điểm Sync. Cài tiện ích hoặc nhập Extension ID trong mục Dữ liệu & quyền riêng tư.',
    };
  }

  // Probe candidates sequentially via PING to pick the first installed & reachable store ID
  const resolved = await resolveActiveExtension(manualOverrideId);
  const targetId = resolved?.extensionId ?? candidates[0]!;

  return new Promise((resolve) => {
    try {
      window.chrome!.runtime!.sendMessage!(
        targetId,
        { type: 'SYNC', openLoginOnAuthError },
        (res) => {
          if (window.chrome?.runtime?.lastError || !res) {
            resolve({
              ok: false,
              code: 'NO_EXTENSION',
              message: 'Không nhận được phản hồi từ tiện ích Sổ Điểm Sync. Kiểm tra cài đặt tiện ích hoặc nhập file JSON.',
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
          resolve({ ok: true, bundle: validated.data, extensionId: targetId });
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
