import { prisma } from '@/src/lib/prisma';
import { fetchStudentGradesFromQLDTTX, QldttxAuthExpiredError } from './qldttxServerService';
import { hasValidQldttxLinkForAccounts } from '../utils/qldttxLinkEligibility';
import { buildGradeResultFromRawData } from './student-grades-server-service/buildGradeResult';
import {
  createEmptyGradesResult,
  isQldttxAuthError,
  persistStudentGradeRecord,
  readCachedStudentGrades,
} from './student-grades-server-service/gradeRepository';
import type { StudentGradesResult } from './student-grades-server-service/types';

export type {
  AcademicTargetGoal,
  CourseComponentGrade,
  GpaTrendItem,
  GradeDistributionBucket,
  SemesterGradeSummary,
  StudentCourseGrade,
  StudentGradesResult,
} from './student-grades-server-service/types';

export { buildGradeResultFromRawData };

export type EphemeralQldttxGradeSyncResult =
  | {
      status: 'SYNCED';
      gpa10: number | null;
      gpa4: number | null;
      totalCreditsAccumulated: number;
      totalPassedCredits: number;
      totalCreditsRegistered: number;
      totalSubjects: number;
      classification: string;
    }
  | {
      status: 'AUTH_REJECTED';
      errorMessage: string;
    }
  | {
      status: 'ERROR';
      errorMessage: string;
    };

export interface EphemeralGradeSyncDeps {
  fetchGrades: typeof fetchStudentGradesFromQLDTTX;
  persistGradeRecord: typeof persistStudentGradeRecord;
}

export interface GetStudentGradesDeps {
  findExternalAccount: (cleanUsername: string) => Promise<{
    id: number;
    extUsername: string;
    extPassword: string | null;
    token: string | null;
    refreshToken: string | null;
    status: string;
    lastSyncAt: Date | null;
  } | null>;
  readCachedGrades: typeof readCachedStudentGrades;
  fetchGrades: typeof fetchStudentGradesFromQLDTTX;
  persistGradeRecord: typeof persistStudentGradeRecord;
  updateExternalAccount: (
    id: number,
    data: { token?: string; lastSyncAt?: Date; status: string; syncMessage: string }
  ) => Promise<void>;
}

const DEFAULT_EPHEMERAL_GRADE_SYNC_DEPS: EphemeralGradeSyncDeps = {
  fetchGrades: fetchStudentGradesFromQLDTTX,
  persistGradeRecord: persistStudentGradeRecord,
};

const DEFAULT_GET_GRADES_DEPS: GetStudentGradesDeps = {
  findExternalAccount: async (cleanUsername) =>
    prisma.externalAccount.findFirst({
      where: {
        username: cleanUsername,
        systemKey: 'QLDTTX_PTTC1',
      },
      select: {
        id: true,
        extUsername: true,
        extPassword: true,
        token: true,
        refreshToken: true,
        status: true,
        lastSyncAt: true,
      },
    }),
  readCachedGrades: readCachedStudentGrades,
  fetchGrades: fetchStudentGradesFromQLDTTX,
  persistGradeRecord: persistStudentGradeRecord,
  updateExternalAccount: async (id, data) => {
    await prisma.externalAccount.update({
      where: { id },
      data,
    });
  },
};

function sanitizeGradeSyncErrorMessage(raw: unknown, secretPassword?: string): string {
  let msg = typeof raw === 'string' && raw.trim() ? raw.trim() : 'Lỗi kết nối cổng điểm QLDTTX';
  if (secretPassword) {
    msg = msg.split(secretPassword).join('***');
  }
  msg = msg.replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer ***');
  return msg.length > 180 ? `${msg.slice(0, 177)}...` : msg;
}

const TRANSIENT_OUTAGE_ERROR_PATTERN =
  /\b(429|5\d\d)\b|timeout|quá thời gian|abort|network|fetch failed|econn|enotfound|etimedout|cloudflare|bảo trì|quá tải|temporarily unavailable|bad gateway|service unavailable|gateway timeout/i;

/**
 * Phân loại chặt chẽ lỗi từ chối xác thực trong bước đồng bộ Điểm QLDTTX của tài khoản MK mặc định.
 * Tuyệt đối KHÔNG phân loại nhầm lỗi 429/5xx/timeout/WAF thành AUTH_REJECTED (tránh gán nhầm CHANGED).
 */
export function isConfirmedDefaultPwdGradeAuthRejection(err: unknown): boolean {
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

/**
 * Đồng bộ Điểm QLDTTX bằng phiên xác thực tạm thời cho tài khoản dùng mật khẩu mặc định (Job 7).
 * Tuyệt đối không ghi/đọc ExternalAccount, không tạo User, không lưu token/mật khẩu.
 */
export async function syncStudentGradesWithEphemeralSession(params: {
  username: string;
  token: string;
  password?: string;
  deps?: Partial<EphemeralGradeSyncDeps>;
}): Promise<EphemeralQldttxGradeSyncResult> {
  const deps: EphemeralGradeSyncDeps = {
    ...DEFAULT_EPHEMERAL_GRADE_SYNC_DEPS,
    ...(params.deps || {}),
  };
  const cleanUsername = params.username.trim().toUpperCase();

  try {
    const fetchedResult = await deps.fetchGrades({
      username: cleanUsername,
      token: params.token,
      password: params.password,
    });

    const resultObj = buildGradeResultFromRawData(cleanUsername, fetchedResult, {
      isConfigured: false,
      isLiveSync: true,
      isCachedDb: false,
      lastSyncAt: new Date().toISOString(),
    });

    await deps.persistGradeRecord(cleanUsername, fetchedResult, resultObj);

    return {
      status: 'SYNCED',
      gpa10: resultObj.summary.gpa10,
      gpa4: resultObj.summary.gpa4,
      totalCreditsAccumulated: resultObj.summary.totalCreditsAccumulated,
      totalPassedCredits: resultObj.summary.totalPassedCredits,
      totalCreditsRegistered: resultObj.summary.totalCreditsRegistered,
      totalSubjects: resultObj.summary.totalSubjects,
      classification: resultObj.summary.classification,
    };
  } catch (err: any) {
    if (isConfirmedDefaultPwdGradeAuthRejection(err)) {
      return {
        status: 'AUTH_REJECTED',
        errorMessage: 'Phiên cổng QLDTTX bị từ chối khi đồng bộ điểm.',
      };
    }

    return {
      status: 'ERROR',
      errorMessage: sanitizeGradeSyncErrorMessage(err?.message, params.password),
    };
  }
}

/**
 * Lấy kết quả học tập của sinh viên (ưu tiên đọc từ DB StudentGradeRecord nếu chưa yêu cầu refresh).
 * Với sinh viên chưa liên kết cổng QLDTTX, chỉ cho phép đọc bản ghi đã đồng bộ (từ Job 7) khi
 * `options.allowUnlinkedCachedRead === true` (chỉ dành riêng cho Quản trị viên, không cấp cho Lớp trưởng hay SV chưa liên kết).
 */
export async function getStudentGrades(
  username: string,
  options?: {
    forceRefresh?: boolean;
    allowUnlinkedCachedRead?: boolean;
    deps?: Partial<GetStudentGradesDeps>;
  }
): Promise<StudentGradesResult> {
  const deps: GetStudentGradesDeps = {
    ...DEFAULT_GET_GRADES_DEPS,
    ...(options?.deps || {}),
  };
  const cleanUsername = username.trim().toUpperCase();

  // 1. Kiểm tra tài khoản ExternalAccount QLDTTX hợp lệ
  const extAccount = await deps.findExternalAccount(cleanUsername);
  const isConfigured = hasValidQldttxLinkForAccounts(
    extAccount ? [{ systemKey: 'QLDTTX_PTTC1', ...extAccount }] : []
  );

  if (!isConfigured) {
    if (options?.allowUnlinkedCachedRead && !options?.forceRefresh) {
      try {
        const adminCached = await deps.readCachedGrades(cleanUsername, null, true, {
          isConfigured: false,
          hasLinkedAccount: false,
        });
        if (adminCached) {
          return adminCached;
        }
      } catch (cacheErr) {
        console.warn('[getStudentGrades] Đọc cache StudentGradeRecord cho Admin thất bại:', cacheErr);
      }
    }

    return createEmptyGradesResult({
      username: cleanUsername,
      isConfigured: false,
      hasLinkedAccount: false,
      lastSyncAt: null,
      classification: 'Chưa liên kết',
      errorType: 'NOT_CONFIGURED',
      error:
        'Chưa cấu hình tài khoản Cổng Quản Lý Đào Tạo Từ Xa (QLDTTX PTTC1). Vui lòng cấu hình tài khoản để xem Bảng Điểm & Kết Quả Học Tập.',
    });
  }

  // 2. Nếu KHÔNG yêu cầu forceRefresh -> Kiểm tra cache bảng StudentGradeRecord trong DB trước
  if (!options?.forceRefresh) {
    try {
      const cachedResult = await deps.readCachedGrades(cleanUsername, extAccount?.lastSyncAt, true, {
        isConfigured: true,
        hasLinkedAccount: true,
      });
      if (cachedResult) {
        return cachedResult;
      }
    } catch (cacheErr) {
      console.warn('[getStudentGrades] Đọc cache StudentGradeRecord thất bại, chuyển sang gọi QLDTTX:', cacheErr);
    }
  }

  // 3. Gọi trực tiếp tới QLDTTX khi forceRefresh hoặc chưa có cache trong DB
  const lastSyncAt = extAccount?.lastSyncAt ? extAccount.lastSyncAt.toISOString() : null;
  let authErrorDetected = false;
  let authErrorMessage = '';
  let fetchedResult: any = null;

  try {
    fetchedResult = await deps.fetchGrades({
      username: extAccount!.extUsername || cleanUsername,
      password: extAccount!.extPassword || undefined,
      token: extAccount!.token,
    });

    // Cập nhật trạng thái CONNECTED vào Database
    await deps
      .updateExternalAccount(extAccount!.id, {
        ...(fetchedResult.newToken ? { token: fetchedResult.newToken } : {}),
        lastSyncAt: new Date(),
        status: 'CONNECTED',
        syncMessage: 'Đồng bộ điểm thành công từ QLDTTX.',
      })
      .catch((err) => console.warn('[studentGradesServerService] Non-fatal async error:', err));

    // Xây dựng dữ liệu hoàn chỉnh
    const resultObj = buildGradeResultFromRawData(cleanUsername, fetchedResult, {
      isConfigured: true,
      isLiveSync: true,
      isCachedDb: false,
      lastSyncAt: new Date().toISOString(),
    });

    // 4. Lưu / Persist vào bảng StudentGradeRecord theo Mã SV trong Database
    try {
      await deps.persistGradeRecord(cleanUsername, fetchedResult, resultObj);
    } catch (saveErr) {
      console.warn('[getStudentGrades] Lưu StudentGradeRecord thất bại:', saveErr);
    }

    return resultObj;
  } catch (err: any) {
    const errMsg = (err?.message || '').toLowerCase();
    console.warn(`[getStudentGrades] Lỗi kết nối QLDTTX cho ${cleanUsername}:`, err?.message);

    if (err instanceof QldttxAuthExpiredError || isQldttxAuthError(errMsg)) {
      authErrorDetected = true;
      authErrorMessage = err.message || 'Tài khoản hoặc mật khẩu QLDTTX không chính xác.';

      await deps
        .updateExternalAccount(extAccount!.id, {
          status: 'ERROR',
          syncMessage: 'Đăng nhập thất bại: Tài khoản hoặc mật khẩu không chính xác.',
        })
        .catch((err) => console.warn('[studentGradesServerService] Non-fatal async error:', err));
    } else {
      // Nếu lỗi mạng / timeout trường, thử fallback sang StudentGradeRecord trong DB
      const fallbackResult = await deps
        .readCachedGrades(cleanUsername, extAccount?.lastSyncAt, false, {
          isConfigured: true,
          hasLinkedAccount: true,
        })
        .catch((fbErr) => {
          console.warn('[studentGradesServerService] Non-fatal error:', fbErr);
          return null;
        });
      if (fallbackResult) return fallbackResult;

      return createEmptyGradesResult({
        username: cleanUsername,
        isConfigured: true,
        hasLinkedAccount: true,
        lastSyncAt,
        classification: 'Lỗi kết nối',
        errorType: 'SERVER_ERROR',
        error: `Không thể kết nối đến cổng điểm QLDTTX: ${err.message}`,
      });
    }
  }

  if (authErrorDetected || extAccount?.status === 'ERROR') {
    return createEmptyGradesResult({
      username: cleanUsername,
      isConfigured: true,
      hasLinkedAccount: true,
      lastSyncAt,
      classification: 'Sai thông tin',
      errorType: 'INVALID_CREDENTIALS',
      error: authErrorMessage || 'Tài khoản hoặc mật khẩu Cổng Quản Lý Đào Tạo Từ Xa không chính xác.',
    });
  }

  return createEmptyGradesResult({
    username: cleanUsername,
    isConfigured: true,
    hasLinkedAccount: true,
    lastSyncAt,
    classification: 'Không có dữ liệu',
  });
}
