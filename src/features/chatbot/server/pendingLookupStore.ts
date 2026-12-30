import { CHATBOT_RATE_LIMITS } from './constants';
import type {
  ChatbotLookupScope,
  ChatbotPendingLookupAction,
  ChatbotPlatform,
} from './types';

export interface PendingLookupSession {
  action: ChatbotPendingLookupAction;
  scope: ChatbotLookupScope;
  createdAt: number;
  expiresAt: number;
}

const pendingLookupMap = new Map<string, PendingLookupSession>();

function makePendingKey(platform: ChatbotPlatform, externalUserId: string): string {
  return `${platform}:${externalUserId}`;
}

export function setPendingLookup(params: {
  platform: ChatbotPlatform;
  externalUserId: string;
  action: ChatbotPendingLookupAction;
  scope: ChatbotLookupScope;
  nowMs?: number;
  ttlMs?: number;
}): PendingLookupSession {
  const nowMs = params.nowMs ?? Date.now();
  const ttlMs = params.ttlMs ?? CHATBOT_RATE_LIMITS.PENDING_LOOKUP_TTL_MS;
  const session: PendingLookupSession = {
    action: params.action,
    scope: params.scope,
    createdAt: nowMs,
    expiresAt: nowMs + ttlMs,
  };
  pendingLookupMap.set(makePendingKey(params.platform, params.externalUserId), session);
  return session;
}

export function getPendingLookup(
  platform: ChatbotPlatform,
  externalUserId: string,
  nowMs = Date.now()
): PendingLookupSession | null {
  const key = makePendingKey(platform, externalUserId);
  const existing = pendingLookupMap.get(key);
  if (!existing) return null;
  if (nowMs >= existing.expiresAt) {
    pendingLookupMap.delete(key);
    return null;
  }
  return existing;
}

export function clearPendingLookup(
  platform: ChatbotPlatform,
  externalUserId: string
): boolean {
  return pendingLookupMap.delete(makePendingKey(platform, externalUserId));
}

export function resetAllPendingLookupsForTest(): void {
  pendingLookupMap.clear();
}
