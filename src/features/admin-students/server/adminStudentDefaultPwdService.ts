import type { NextRequest } from 'next/server';
import type { AuthUser } from '@/src/lib/auth';
import { logActivity } from '@/src/features/activity-logs/server/activityLogServerService';
import { ACTIVITY_LOG_ACTIONS } from '@/src/features/activity-logs/types/activityLogActions';
import {
  checkDefaultPasswordForStudent,
  type CheckDefaultPasswordDeps,
  type DefaultPasswordCheckOutcome,
} from '@/src/features/external-portal/server/defaultPasswordCheckService';
import { AdminStudentServiceError } from './adminStudentsMutationService';

/**
 * Kiểm tra mật khẩu mặc định QLDTTX cho một sinh viên đơn lẻ từ màn hình /admin/students.
 * Cho phép kiểm tra mọi sinh viên CHƯA LIÊN KẾT cổng QLDTTX hợp lệ và có ngày sinh hợp lệ
 * (kể cả sinh viên đã có tài khoản hệ thống).
 * Ghi nhận ActivityLog (tuyệt đối không lưu hay ghi mật khẩu).
 */
export async function checkSingleAdminStudentDefaultPassword(
  maSV: string,
  actor: AuthUser,
  req: NextRequest,
  deps?: CheckDefaultPasswordDeps
): Promise<DefaultPasswordCheckOutcome> {
  const cleanMaSV = maSV.trim().toUpperCase();
  const outcome = await checkDefaultPasswordForStudent(cleanMaSV, deps);

  if (outcome.status === 'NOT_FOUND') {
    throw new AdminStudentServiceError(`Không tìm thấy sinh viên có mã ${cleanMaSV}.`, 404);
  }

  if (outcome.status === 'SKIPPED_LINKED_QLDTTX' || outcome.status === 'SKIPPED_HAS_ACCOUNT') {
    throw new AdminStudentServiceError(
      'Sinh viên đã liên kết tài khoản cổng QLDTTX — không cần kiểm tra mật khẩu mặc định.',
      400
    );
  }

  await logActivity({
    req,
    userId: actor.id,
    username: actor.username,
    userRole: actor.role,
    action: ACTIVITY_LOG_ACTIONS.ADMIN_CHECK_DEFAULT_PASSWORD,
    targetType: 'STUDENT',
    targetId: cleanMaSV,
    description: `Kiểm tra mật khẩu mặc định QLDTTX cho ${cleanMaSV}: ${outcome.message}`,
    metadata: {
      maSV: cleanMaSV,
      status: outcome.status,
      profileEnriched: outcome.profileEnriched,
      enrichedFields: outcome.enrichedFields,
      errorCode: outcome.errorCode || null,
    },
  });

  if (outcome.status === 'INVALID_DOB') {
    throw new AdminStudentServiceError(outcome.error || 'Ngày sinh không hợp lệ.', 400, {
      status: outcome.status,
      checkedAt: outcome.checkedAt,
    });
  }

  return outcome;
}
