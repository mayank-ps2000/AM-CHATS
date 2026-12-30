import type { LinkedDevice } from '../types/chat';

export const FOURTEEN_DAYS_MS = 14 * 24 * 60 * 60 * 1000;
export const MAX_LINKED_DEVICES = 4;
export const MAX_GROUP_MEMBERS = 1024;
export const MAX_GROUP_CALL_PARTICIPANTS = 32;

/**
 * Validates an AM CHATS @username: 4-24 chars, starts with letter, letters/digits/underscore.
 */
export function validateUsername(raw: string): { valid: boolean; normalized: string; error?: string } {
  const normalized = raw.trim().replace(/^@/, '').toLowerCase();
  if (!normalized) return { valid: false, normalized: '', error: 'Enter a username.' };
  if (!/^[a-z][a-z0-9_]{3,23}$/.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'Use 4–24 characters starting with a letter (letters, numbers, or underscore).',
    };
  }
  return { valid: true, normalized };
}

/**
 * Formats an 8-character phone-number linking code (e.g. "AM7K-4Q2P").
 */
export function generatePhoneLinkingCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(8);
  globalThis.crypto.getRandomValues(bytes);
  let raw = '';
  for (let i = 0; i < 8; i += 1) {
    raw += alphabet[bytes[i] % alphabet.length];
  }
  return `${raw.slice(0, 4)}-${raw.slice(4, 8)}`;
}

/**
 * Hashes a 4-6 digit passcode/PIN using Web Crypto SHA-256 + random salt.
 * Stored as `${saltHex}:${hashHex}` (never plaintext).
 */
export async function hashSecretCode(pin: string): Promise<string> {
  const saltBytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(saltBytes);
  const saltHex = Array.from(saltBytes, (b) => b.toString(16).padStart(2, '0')).join('');
  const encoded = new TextEncoder().encode(`${saltHex}:${pin}`);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', encoded);
  const hashHex = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  return `${saltHex}:${hashHex}`;
}

/**
 * Verifies a passcode/PIN against a stored `${saltHex}:${hashHex}` value.
 */
export async function verifySecretCode(pin: string, stored: string): Promise<boolean> {
  const parts = stored.split(':');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return false;
  const [saltHex, expectedHex] = parts;
  const encoded = new TextEncoder().encode(`${saltHex}:${pin}`);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', encoded);
  const actualHex = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  if (actualHex.length !== expectedHex.length) return false;
  let diff = 0;
  for (let i = 0; i < actualHex.length; i += 1) {
    diff |= actualHex.charCodeAt(i) ^ expectedHex.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * On-device heuristic spam/phishing link detector.
 * Flags suspicious links/scam phrases without sending message content externally.
 */
export function detectSuspiciousMessage(text: string): { suspicious: boolean; reason?: string } {
  const lower = text.toLowerCase();
  const patterns: Array<{ regex: RegExp; reason: string }> = [
    { regex: /(free\s+(crypto|iphone|gift\s*card|money)|claim\s+your\s+prize|urgent\s+lottery)/i, reason: 'Matches common giveaway/prize scam wording.' },
    { regex: /(share\s+your\s+otp|send\s+me\s+the\s+6[- ]?digit\s+code|verify\s+pin\s+immediately)/i, reason: 'Never share your AM CHATS OTP or two-step PIN.' },
    { regex: /https?:\/\/[^\s]*\.(zip|xyz|top|click|ru\/verify|tk)\b/i, reason: 'Contains a high-risk external link domain.' },
  ];
  for (const p of patterns) {
    if (p.regex.test(lower)) {
      return { suspicious: true, reason: p.reason };
    }
  }
  return { suspicious: false };
}

/**
 * Auto-logout guard: flags companion/linked devices inactive > 14 days when primary phone stays offline.
 */
export function pruneExpiredLinkedDevices(
  devices: LinkedDevice[],
  nowMs: number = Date.now(),
): { active: LinkedDevice[]; expired: LinkedDevice[] } {
  const active: LinkedDevice[] = [];
  const expired: LinkedDevice[] = [];
  for (const d of devices) {
    if (d.isPrimary || nowMs - d.lastActiveAtMs <= FOURTEEN_DAYS_MS) {
      active.push(d);
    } else {
      expired.push(d);
    }
  }
  return { active, expired };
}

/**
 * Generates a deterministic 21x21 QR-like visual matrix from a session token string.
 * (Finder squares + timing pattern + deterministic data modules.)
 */
export function buildQrMatrix(seed: string, size = 21): boolean[][] {
  const grid: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  const placeFinder = (row: number, col: number) => {
    for (let r = 0; r < 7; r += 1) {
      for (let c = 0; c < 7; c += 1) {
        const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
        const isCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        grid[row + r][col + c] = isBorder || isCenter;
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }

  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      const inTopLeft = r < 8 && c < 8;
      const inTopRight = r < 8 && c >= size - 8;
      const inBottomLeft = r >= size - 8 && c < 8;
      if (inTopLeft || inTopRight || inBottomLeft) continue;
      if (r === 6 || c === 6) {
        grid[r][c] = (r + c) % 2 === 0;
        continue;
      }
      hash ^= (r * 37 + c * 17) >>> 0;
      hash = Math.imul(hash, 16777619) >>> 0;
      grid[r][c] = (hash & 3) !== 0 && (hash & 1) === 1;
    }
  }
  return grid;
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes < 1024) return `${Math.max(0, Math.round(bytes))} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
