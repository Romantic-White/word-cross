import type { SaveData } from '../types.ts';
import {
  computeDailyStreak,
  getRankInfo,
  getTodayDateKey,
  getTotalClearedCount,
} from '../sim/progression.ts';
import { normalizeSaveData, persistSaveData } from './save.ts';

export const SAVE_APP_ID = 'word-cross' as const;
export const SAVE_SCHEMA_VERSION = 1 as const;
export const SAVE_CODE_PREFIX = 'WORDC1:';

export interface SaveSummary {
  rankName: string;
  totalCleared: number;
  wordbookCount: number;
  dailyCount: number;
  dailyStreak: number;
  hints: number;
  coins: number;
  activePackId: string;
}

export interface SaveEnvelope {
  app: typeof SAVE_APP_ID;
  schemaVersion: typeof SAVE_SCHEMA_VERSION;
  exportedAt: string;
  checksum: string;
  summary: SaveSummary;
  data: SaveData;
}

export interface ParsedSaveImport {
  envelope: SaveEnvelope;
  data: SaveData;
  summary: SaveSummary;
  exportedAt: string;
}

export type ParseSaveResult =
  | { ok: true; parsed: ParsedSaveImport }
  | { ok: false; error: string };

/**
 * Deterministic FNV-1a 32-bit checksum (8 lowercase hex chars) over UTF-8 bytes of the string.
 */
export function computeFnv1a32Hex(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let h = 0x811c9dc5;
  for (let i = 0; i < bytes.length; i++) {
    h ^= bytes[i];
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export function buildSaveSummary(save: SaveData): SaveSummary {
  const totalCleared = getTotalClearedCount(save);
  const rank = getRankInfo(totalCleared);
  const todayKey = getTodayDateKey();
  return {
    rankName: rank.current.name,
    totalCleared,
    wordbookCount: Object.keys(save.wordbook).length,
    dailyCount: save.daily.completedDates.length,
    dailyStreak: computeDailyStreak(save.daily.completedDates, todayKey),
    hints: save.hints,
    coins: save.coins,
    activePackId: save.activePackId,
  };
}

/** Chunked UTF-8 -> Base64URL encoder safe for large wordbooks on mobile Safari/Chrome */
function encodeUtf8Base64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

/** Base64URL -> UTF-8 decoder with strict UTF-8 validation */
function decodeBase64UrlUtf8(encoded: string): string {
  const normalized = encoded.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (normalized.length % 4)) % 4;
  const padded = normalized + '='.repeat(padLen);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

export function createSaveEnvelope(save: SaveData, exportedAt = new Date().toISOString()): SaveEnvelope {
  const normalized = normalizeSaveData(save);
  const checksum = computeFnv1a32Hex(JSON.stringify(normalized));
  return {
    app: SAVE_APP_ID,
    schemaVersion: SAVE_SCHEMA_VERSION,
    exportedAt,
    checksum,
    summary: buildSaveSummary(normalized),
    data: normalized,
  };
}

export function exportSaveCode(save: SaveData): { code: string; envelope: SaveEnvelope } {
  const envelope = createSaveEnvelope(save);
  const json = JSON.stringify(envelope);
  const code = SAVE_CODE_PREFIX + encodeUtf8Base64Url(json);
  return { code, envelope };
}

export function exportSaveJson(save: SaveData): {
  json: string;
  filename: string;
  envelope: SaveEnvelope;
} {
  const now = new Date();
  const envelope = createSaveEnvelope(save, now.toISOString());
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return {
    json: JSON.stringify(envelope, null, 2),
    filename: `word-cross-save-${y}${m}${d}-${hh}${mm}.json`,
    envelope,
  };
}

export function parseSaveImport(rawInput: string): ParseSaveResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { ok: false, error: '请先粘贴存档码或选择存档文件。' };
  }

  let jsonText = trimmed;

  // Handle single-line save code (tolerate accidental line breaks / spaces inserted by messaging apps)
  const compact = trimmed.replace(/\s+/g, '');
  if (compact.startsWith(SAVE_CODE_PREFIX)) {
    const payload = compact.slice(SAVE_CODE_PREFIX.length);
    if (!payload) {
      return { ok: false, error: '存档码内容为空，请重新复制完整的 WORDC1: 存档码。' };
    }
    try {
      jsonText = decodeBase64UrlUtf8(payload);
    } catch {
      return { ok: false, error: '存档码解码失败，请确认已完整复制且未被截断。' };
    }
  } else {
    const otherPrefix = compact.match(/^([A-Z][A-Z0-9_-]{2,15}):/);
    if (otherPrefix && !trimmed.startsWith('{')) {
      return {
        ok: false,
        error: `识别到其他游戏的存档码（${otherPrefix[1]}），无法导入到《墨韵填词》。`,
      };
    }
  }

  let rawObj: unknown;
  try {
    rawObj = JSON.parse(jsonText);
  } catch {
    return {
      ok: false,
      error: '存档格式无法解析：请粘贴完整的 WORDC1: 存档码或导出的 .json 文件内容。',
    };
  }

  if (!rawObj || typeof rawObj !== 'object' || Array.isArray(rawObj)) {
    return { ok: false, error: '存档结构无效：文件内容不是有效的存档对象。' };
  }

  const obj = rawObj as Record<string, unknown>;

  if (typeof obj.app === 'string' && obj.app !== SAVE_APP_ID) {
    return {
      ok: false,
      error: `该存档属于其他游戏（${obj.app}），无法导入到《墨韵填词》。`,
    };
  }
  if (obj.app !== SAVE_APP_ID) {
    return {
      ok: false,
      error: '未识别到《墨韵填词》存档标识，请确认选择了正确的存档文件。',
    };
  }

  if (obj.schemaVersion !== SAVE_SCHEMA_VERSION) {
    return {
      ok: false,
      error: `不支持的存档版本（schemaVersion=${String(obj.schemaVersion)}）。`,
    };
  }

  if (typeof obj.checksum !== 'string' || !/^[0-9a-f]{8}$/i.test(obj.checksum)) {
    return { ok: false, error: '存档缺少有效校验和，无法验证数据完整性。' };
  }

  if (!obj.data || typeof obj.data !== 'object' || Array.isArray(obj.data)) {
    return { ok: false, error: '存档缺少核心进度数据（data），无法导入。' };
  }

  const expectedChecksum = computeFnv1a32Hex(JSON.stringify(obj.data));
  if (expectedChecksum !== obj.checksum.toLowerCase()) {
    return {
      ok: false,
      error: '存档校验失败：内容可能已损坏或被篡改，为保护现有进度已拒绝导入。',
    };
  }

  const normalized = normalizeSaveData(obj.data);
  const summary = buildSaveSummary(normalized);
  const exportedAt =
    typeof obj.exportedAt === 'string' && !Number.isNaN(Date.parse(obj.exportedAt))
      ? obj.exportedAt
      : '';

  const envelope: SaveEnvelope = {
    app: SAVE_APP_ID,
    schemaVersion: SAVE_SCHEMA_VERSION,
    exportedAt,
    checksum: obj.checksum.toLowerCase(),
    summary,
    data: normalized,
  };

  return {
    ok: true,
    parsed: {
      envelope,
      data: normalized,
      summary,
      exportedAt,
    },
  };
}

export function applyImportedSave(data: SaveData): SaveData {
  const normalized = normalizeSaveData(data);
  persistSaveData(normalized);
  return normalized;
}

export function formatExportTime(iso: string): string {
  if (!iso) return '未知时间';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '未知时间';
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  const hh = String(dt.getHours()).padStart(2, '0');
  const mm = String(dt.getMinutes()).padStart(2, '0');
  const ss = String(dt.getSeconds()).padStart(2, '0');
  return `${y}-${m}-${d} ${hh}:${mm}:${ss}`;
}
