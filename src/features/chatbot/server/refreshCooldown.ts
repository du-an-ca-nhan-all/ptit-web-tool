import type { ChatbotRefreshResource } from './types';

// Unified per-user, per-resource live portal refresh cooldown map
const portalRefreshCooldownMap = new Map<string, number>();

export function checkPortalRefreshCooldown(
  username: string,
  resource: ChatbotRefreshResource,
  cooldownMinutes: number,
  nowMs = Date.now()
): { allowed: boolean; remainingSeconds: number } {
  const key = `${username.trim().toUpperCase()}:${resource}`;
  const lastMs = portalRefreshCooldownMap.get(key);
  const windowMs = Math.max(1, cooldownMinutes) * 60 * 1000;

  if (!lastMs) {
    return { allowed: true, remainingSeconds: 0 };
  }

  const elapsed = nowMs - lastMs;
  if (elapsed >= windowMs) {
    portalRefreshCooldownMap.delete(key);
    return { allowed: true, remainingSeconds: 0 };
  }

  return {
    allowed: false,
    remainingSeconds: Math.max(1, Math.ceil((windowMs - elapsed) / 1000)),
  };
}

export function recordPortalRefreshAttempt(
  username: string,
  resource: ChatbotRefreshResource,
  nowMs = Date.now()
): void {
  const key = `${username.trim().toUpperCase()}:${resource}`;
  portalRefreshCooldownMap.set(key, nowMs);
}

export function resetPortalRefreshCooldowns(): void {
  portalRefreshCooldownMap.clear();
}

export function formatRemainingWaitText(remainingSeconds: number): string {
  const safe = Math.max(1, Math.ceil(remainingSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  if (mins > 0 && secs > 0) return `${mins} phút ${secs} giây`;
  if (mins > 0) return `${mins} phút`;
  return `${secs} giây`;
}
