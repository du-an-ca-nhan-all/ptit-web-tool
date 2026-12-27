/**
 * Orchestrator for Job 8 (CHECK_DEFAULT_PASSWORD) & single-student default-password verification.
 *
 * Enforces:
 * - Target scope: ALL students WITHOUT a valid linked QLDTTX external account (does NOT exclude students who have a system User account)
 * - Valid calendar DOB normalized to 8-digit `ddmmyyyy`
 * - Ephemeral-session fill-missing-only profile enrichment on match (FR-010, SC-003)
 * - ZERO persistence/logging/exposure of passwords or ephemeral access tokens
 * - Per-batch circuit breaker for consecutive portal outages / rate-limit errors (FR-008, SC-006)
 */

import { prisma } from '@/src/lib/prisma';
import {
  fetchStudentInfoFromQLDTTX,
  probeQldttxDefaultPasswordLogin,
  type QldttxDefaultPasswordProbeResult,
  type QldttxStudentProfileInfo,
} from './qldttxServerService';
import {
  computeMissingProfileEnrichmentDiff,
  ENRICHABLE_PROFILE_FIELD_LABELS,
  hasAnyMissingEnrichableField,
  normalizeDobToDefaultPassword,
  type EnrichableProfileField,
} from '../utils/defaultPasswordNormalizer';
import { hasValidQldttxLinkForAccounts } from '../utils/qldttxLinkEligibility';

export const MAX_CONSECUTIVE_PORTAL_ERRORS = 5;

const batchConsecutivePortalErrors = new Map<string, number>();

export function recordDefaultPasswordPortalOutcome(
  batchId: string,
  isPortalOutage: boolean,
  threshold: number = MAX_CONSECUTIVE_PORTAL_ERRORS
): { consecutiveErrors: number; shouldTripCircuitBreaker: boolean } {
  if (!isPortalOutage) {
    batchConsecutivePortalErrors.set(batchId, 0);
    return { consecutiveErrors: 0, shouldTripCircuitBreaker: false };
  }

  const next = (batchConsecutivePortalErrors.get(batchId) ?? 0) + 1;
  batchConsecutivePortalErrors.set(batchId, next);
  return {
    consecutiveErrors: next,
    shouldTripCircuitBreaker: next >= threshold,
  };
}

export function clearDefaultPasswordBatchFailureCount(batchId: string): void {
  batchConsecutivePortalErrors.delete(batchId);
}

export interface DefaultPasswordCheckOutcome {
  maSV: string;
  status:
    | 'USING_DEFAULT'
    | 'CHANGED'
    | 'INVALID_DOB'
    | 'ERROR'
    | 'SKIPPED_LINKED_QLDTTX'
    | 'SKIPPED_HAS_ACCOUNT'
    | 'NOT_FOUND';
  checkedAt: string | null;
  error: string | null;
  errorCode?: 'PORTAL_OUTAGE' | 'TIMEOUT' | 'NETWORK' | 'INVALID_DOB' | 'UNKNOWN';
  isPortalOutage: boolean;
  profileEnriched: boolean;
  enrichedFields: EnrichableProfileField[];
  message: string;
}

export interface CheckDefaultPasswordDeps {
  probeFn?: (params: { username: string; password: string }) => Promise<QldttxDefaultPasswordProbeResult>;
  fetchProfileFn?: (params: {
    username: string;
    token: string;
  }) => Promise<{ profile: QldttxStudentProfileInfo }>;
}

/**
 * Kiểm tra mật khẩu mặc định QLDTTX cho 1 sinh viên cụ thể (chưa liên kết cổng QLDTTX hợp lệ).
 * Nếu đăng nhập thành công bằng mật khẩu ngày sinh:
 *  - Tận dụng phiên tạm thời để bổ sung các trường hồ sơ còn trống (không ghi đè dữ liệu hợp lệ đã có)
 *  - Hủy ngay phiên tạm thời, tuyệt đối không lưu mật khẩu hay tạo ExternalAccount.
 */
export async function checkDefaultPasswordForStudent(
  rawMaSV: string,
  deps?: CheckDefaultPasswordDeps
): Promise<DefaultPasswordCheckOutcome> {
  const maSV = rawMaSV.trim().toUpperCase();
  const student = await prisma.student.findUnique({
    where: { maSV },
    select: {
      id: true,
      maSV: true,
      ngaySinh: true,
      soDienThoai: true,
      email1: true,
      email2: true,
      soCMND: true,
      noiSinh: true,
      quocTich: true,
      user: {
        select: {
          id: true,
          externalAccounts: {
            select: {
              systemKey: true,
              systemUrl: true,
              extPassword: true,
              token: true,
              refreshToken: true,
            },
          },
        },
      },
    },
  });

  if (!student) {
    return {
      maSV,
      status: 'NOT_FOUND',
      checkedAt: null,
      error: 'Không tìm thấy hồ sơ sinh viên trong hệ thống.',
      isPortalOutage: false,
      profileEnriched: false,
      enrichedFields: [],
      message: 'Không tìm thấy hồ sơ sinh viên.',
    };
  }

  // Chỉ loại trừ nếu sinh viên đã liên kết cổng QLDTTX hợp lệ (giữ nguyên trạng thái lịch sử đã lưu)
  if (hasValidQldttxLinkForAccounts(student.user?.externalAccounts)) {
    return {
      maSV: student.maSV,
      status: 'SKIPPED_LINKED_QLDTTX',
      checkedAt: null,
      error: null,
      isPortalOutage: false,
      profileEnriched: false,
      enrichedFields: [],
      message: 'Bỏ qua: Sinh viên đã liên kết tài khoản cổng QLDTTX.',
    };
  }

  const now = new Date();
  const dobNormalized = normalizeDobToDefaultPassword(student.ngaySinh);

  if (!dobNormalized.valid || !dobNormalized.password) {
    const invalidReason = dobNormalized.reason || 'Ngày sinh không hợp lệ';
    await prisma.student.update({
      where: { id: student.id },
      data: {
        qldttxDefaultPwdStatus: 'INVALID_DOB',
        qldttxDefaultPwdCheckedAt: now,
        qldttxDefaultPwdError: invalidReason,
      },
    });

    return {
      maSV: student.maSV,
      status: 'INVALID_DOB',
      checkedAt: now.toISOString(),
      error: invalidReason,
      errorCode: 'INVALID_DOB',
      isPortalOutage: false,
      profileEnriched: false,
      enrichedFields: [],
      message: `Bỏ qua: ${invalidReason}.`,
    };
  }

  const probeFn = deps?.probeFn ?? probeQldttxDefaultPasswordLogin;
  const probeResult = await probeFn({
    username: student.maSV,
    password: dobNormalized.password,
  });

  if (probeResult.outcome === 'USING_DEFAULT') {
    let enrichedFields: EnrichableProfileField[] = [];
    let profileUpdateData: Partial<Record<EnrichableProfileField, string>> = {};

    // FR-010: Tận dụng phiên tạm thời bổ sung các trường hồ sơ còn trống rồi hủy ngay phiên
    if (hasAnyMissingEnrichableField(student)) {
      try {
        const fetchProfileFn = deps?.fetchProfileFn ?? fetchStudentInfoFromQLDTTX;
        const { profile } = await fetchProfileFn({
          username: student.maSV,
          token: probeResult.ephemeralToken,
        });

        const diff = computeMissingProfileEnrichmentDiff(student, {
          soDienThoai: profile.soDienThoai,
          email1: profile.email1,
          email2: profile.email2,
          soCMND: profile.soCMND,
          noiSinh: profile.noiSinh,
          quocTich: profile.quocTich,
        });
        profileUpdateData = diff.updateData;
        enrichedFields = diff.enrichedFields;
      } catch (profileErr) {
        // Edge Case: Nếu đọc hồ sơ thất bại, vẫn giữ nguyên trạng thái USING_DEFAULT và dữ liệu cũ
        console.warn(
          `[checkDefaultPasswordForStudent] Không thể bổ sung hồ sơ tạm cho ${student.maSV}:`,
          profileErr instanceof Error ? profileErr.message : profileErr
        );
      }
    }

    await prisma.student.update({
      where: { id: student.id },
      data: {
        ...profileUpdateData,
        qldttxDefaultPwdStatus: 'USING_DEFAULT',
        qldttxDefaultPwdCheckedAt: now,
        qldttxDefaultPwdError: null,
      },
    });

    const enrichedLabels = enrichedFields.map((f) => ENRICHABLE_PROFILE_FIELD_LABELS[f]);
    const enrichNote =
      enrichedLabels.length > 0
        ? ` (đã bổ sung ${enrichedLabels.length} trường trống: ${enrichedLabels.join(', ')})`
        : '';

    return {
      maSV: student.maSV,
      status: 'USING_DEFAULT',
      checkedAt: now.toISOString(),
      error: null,
      isPortalOutage: false,
      profileEnriched: enrichedFields.length > 0,
      enrichedFields,
      message: `Đang dùng mật khẩu mặc định QLDTTX${enrichNote}`,
    };
  }

  if (probeResult.outcome === 'CHANGED') {
    await prisma.student.update({
      where: { id: student.id },
      data: {
        qldttxDefaultPwdStatus: 'CHANGED',
        qldttxDefaultPwdCheckedAt: now,
        qldttxDefaultPwdError: null,
      },
    });

    return {
      maSV: student.maSV,
      status: 'CHANGED',
      checkedAt: now.toISOString(),
      error: null,
      isPortalOutage: false,
      profileEnriched: false,
      enrichedFields: [],
      message: 'Đã đổi mật khẩu QLDTTX (không còn dùng mật khẩu ngày sinh).',
    };
  }

  // ERROR: lỗi mạng / timeout / 429 / 5xx / WAF -> KHÔNG gán nhầm CHANGED
  const safeError = probeResult.errorMessage.slice(0, 250);
  await prisma.student.update({
    where: { id: student.id },
    data: {
      qldttxDefaultPwdStatus: 'ERROR',
      qldttxDefaultPwdCheckedAt: now,
      qldttxDefaultPwdError: safeError,
    },
  });

  return {
    maSV: student.maSV,
    status: 'ERROR',
    checkedAt: now.toISOString(),
    error: safeError,
    errorCode: probeResult.errorCode,
    isPortalOutage: probeResult.isPortalOutage,
    profileEnriched: false,
    enrichedFields: [],
    message: safeError,
  };
}
