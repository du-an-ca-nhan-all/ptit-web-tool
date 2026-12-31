/**
 * Shared message formatting, secret sanitization, and auth-rejection classification
 * helpers for Job 7 (SYNC_CLASSMATE_CONTACTS) across both linked and default-password sources.
 */

import { QldttxAuthExpiredError } from '../qldttxServerService';
import type { ClassmateContactsItemResultData } from '../classmateContactsSyncService';
import type { EphemeralQldttxGradeSyncResult } from '../studentGradesServerService';
import type { EphemeralQldttxProfileSyncResult } from '../studentProfileSyncService';

const TRANSIENT_OUTAGE_ERROR_PATTERN =
  /\b(429|5\d\d)\b|timeout|quá thời gian|abort|network|fetch failed|econn|enotfound|etimedout|cloudflare|bảo trì|quá tải|temporarily unavailable|bad gateway|service unavailable|gateway timeout/i;

/**
 * Strips any secret password or Bearer token from transient error strings before
 * persisting to queue items or logs.
 */
export function sanitizeJob7ErrorMessage(
  err: unknown,
  secretPassword?: string,
  fallback = 'Lỗi không xác định khi đồng bộ QLDTTX'
): string {
  let msg =
    err instanceof Error && err.message
      ? err.message
      : typeof err === 'string' && err.trim()
      ? err.trim()
      : fallback;

  if (secretPassword) {
    msg = msg.split(secretPassword).join('***');
  }
  msg = msg.replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer ***');
  return msg.length > 180 ? `${msg.slice(0, 177)}...` : msg;
}

/**
 * Strictly classifies confirmed credential/session rejections (HTTP 400/401/403 or QldttxAuthExpiredError)
 * while NEVER misclassifying HTTP 429/5xx, timeouts, network failures, or WAF outages.
 */
export function isConfirmedDefaultPwdPortalAuthRejection(err: unknown): boolean {
  if (err instanceof QldttxAuthExpiredError) {
    return true;
  }

  const rawMsg = err instanceof Error ? err.message : String(err || '');
  if (!rawMsg) return false;

  if (TRANSIENT_OUTAGE_ERROR_PATTERN.test(rawMsg)) {
    return false;
  }

  if (/\(http\s+(200|400|401|403)\)/i.test(rawMsg)) {
    return true;
  }

  const lower = rawMsg.toLowerCase();
  return lower.includes('unauthorized') || lower.includes('forbidden');
}

export function buildContactScanMessagePart(res: ClassmateContactsItemResultData): string {
  const extraParts: string[] = [];
  if (res.emptyGroupsCount > 0) extraParts.push(`${res.emptyGroupsCount} rỗng`);
  if (res.failedGroupsCount > 0) extraParts.push(`${res.failedGroupsCount} lỗi`);
  const extraStr = extraParts.length > 0 ? `, ${extraParts.join(', ')}` : '';

  return (
    `Quét ${res.scannedGroupsCount}/${res.totalCourseGroups} tổ học ` +
    `(bỏ qua ${res.skippedGroupsCount} đã quét${extraStr}) • ` +
    `Tạo mới ${res.createdStudentsCount} SV, bổ sung ${res.phonesFilledCount} SĐT & ${res.emailsFilledCount} Email`
  );
}

export function formatGradeSyncMessagePart(gradeRes: EphemeralQldttxGradeSyncResult): string {
  if (gradeRes.status === 'SYNCED') {
    if (gradeRes.gpa4 !== null || gradeRes.gpa10 !== null) {
      const gpa4Str = gradeRes.gpa4 !== null ? gradeRes.gpa4.toFixed(2) : 'N/A';
      const gpa10Str = gradeRes.gpa10 !== null ? gradeRes.gpa10.toFixed(2) : 'N/A';
      return `Điểm QLDTTX: GPA4 ${gpa4Str} / GPA10 ${gpa10Str} (${gradeRes.totalPassedCredits} TC đạt)`;
    }
    return `Điểm QLDTTX: Đã đồng bộ (${gradeRes.totalSubjects} môn, chưa có GPA)`;
  }

  if (gradeRes.status === 'AUTH_REJECTED') {
    return 'Điểm QLDTTX: Bị từ chối xác thực (đã cập nhật Đã đổi MK)';
  }

  return `Điểm QLDTTX: Lỗi đồng bộ (${gradeRes.errorMessage})`;
}

export function formatProfileSyncMessagePart(profileRes: EphemeralQldttxProfileSyncResult): string {
  if (profileRes.status === 'SYNCED') {
    const fieldsList =
      profileRes.filledFields.length > 0 ? profileRes.filledFields.join(', ') : 'trống';
    return `Hồ sơ QLHT: ${profileRes.filledFieldsCount}/8 trường (${fieldsList})`;
  }

  if (profileRes.status === 'AUTH_REJECTED') {
    return 'Hồ sơ QLHT: Bị từ chối xác thực (đã cập nhật Đã đổi MK)';
  }

  return `Hồ sơ QLHT: Lỗi đồng bộ (${profileRes.errorMessage})`;
}
