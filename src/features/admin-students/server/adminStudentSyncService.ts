import type { NextRequest } from 'next/server';
import { prisma } from '@/src/lib/prisma';
import type { AuthUser } from '@/src/lib/auth';
import { logActivity } from '@/src/features/activity-logs/server/activityLogServerService';
import { ACTIVITY_LOG_ACTIONS } from '@/src/features/activity-logs/types/activityLogActions';
import { syncStudentProfileFromQLDTTX } from '@/src/features/external-portal/server/studentProfileSyncService';
import { getStudentTimetableCalendar } from '@/src/features/external-portal/server/studentTimetableServerService';
import { getStudentGrades } from '@/src/features/external-portal/server/studentGradesServerService';
import { getStudentSlinkGrades } from '@/src/features/external-portal/server/slinkGradesServerService';
import { getOrFetchStudentLmsOverview } from '@/src/features/external-portal/server/lmsServerService';
import { SYNC_TARGET_METADATA } from '../constants/columns';
import type {
  AdminStudentSyncTargetResult,
  AdminSyncTarget,
} from '../types/adminStudents.types';
import { AdminStudentServiceError } from './adminStudentsMutationService';

async function executeSingleSyncTarget(
  maSV: string,
  target: AdminSyncTarget
): Promise<AdminStudentSyncTargetResult> {
  const startedAt = Date.now();
  const label = SYNC_TARGET_METADATA[target].label;

  try {
    if (target === 'PROFILE') {
      const res = await syncStudentProfileFromQLDTTX({
        username: maSV,
        skipIfNoAccount: true,
      });
      if (!res.synced) {
        return {
          target,
          label,
          status: res.reason === 'NO_EXTERNAL_ACCOUNT' ? 'SKIPPED' : 'ERROR',
          message:
            res.reason === 'NO_EXTERNAL_ACCOUNT'
              ? 'Chưa liên kết tài khoản Cổng QLHT (QLDTTX).'
              : res.reason || 'Không thể đồng bộ hồ sơ QLHT.',
          durationMs: Date.now() - startedAt,
        };
      }
      return {
        target,
        label,
        status: 'SUCCESS',
        message: 'Đã đồng bộ thông tin cá nhân từ Cổng QLHT thành công.',
        durationMs: Date.now() - startedAt,
      };
    }

    if (target === 'TIMETABLE') {
      const res = await getStudentTimetableCalendar(maSV, { forceRefresh: true });
      if (!res.isConfigured || res.errorType === 'NOT_CONFIGURED') {
        return {
          target,
          label,
          status: 'SKIPPED',
          message: 'Chưa liên kết tài khoản Cổng QLDTTX.',
          durationMs: Date.now() - startedAt,
        };
      }
      if (res.errorType === 'INVALID_CREDENTIALS') {
        return {
          target,
          label,
          status: 'ERROR',
          message: res.error || 'Sai tài khoản hoặc mật khẩu Cổng QLDTTX.',
          durationMs: Date.now() - startedAt,
        };
      }
      return {
        target,
        label,
        status: 'SUCCESS',
        message: `Đã đồng bộ thời khóa biểu (${res.uniqueSubjectsCount || 0} môn học, ${res.totalEvents || 0} buổi).`,
        durationMs: Date.now() - startedAt,
      };
    }

    if (target === 'GRADES_QLDT') {
      const res = await getStudentGrades(maSV, { forceRefresh: true });
      if (!res.isConfigured || res.errorType === 'NOT_CONFIGURED') {
        return {
          target,
          label,
          status: 'SKIPPED',
          message: 'Chưa liên kết tài khoản Cổng QLDTTX.',
          durationMs: Date.now() - startedAt,
        };
      }
      if (res.errorType === 'INVALID_CREDENTIALS' || res.errorType === 'SERVER_ERROR') {
        return {
          target,
          label,
          status: 'ERROR',
          message: res.error || 'Không thể đồng bộ bảng điểm từ QLDTTX.',
          durationMs: Date.now() - startedAt,
        };
      }
      return {
        target,
        label,
        status: 'SUCCESS',
        message: `Đã đồng bộ bảng điểm QLDTTX (GPA4: ${res.summary?.gpa4 ?? '—'}, Tín chỉ: ${res.summary?.totalCreditsAccumulated ?? 0}).`,
        durationMs: Date.now() - startedAt,
      };
    }

    if (target === 'GRADES_SLINK') {
      const res = await getStudentSlinkGrades(maSV, { forceRefresh: true });
      if (!res.isConfigured || res.errorType === 'NOT_CONFIGURED') {
        return {
          target,
          label,
          status: 'SKIPPED',
          message: 'Chưa liên kết tài khoản Cổng PTIT S-Link.',
          durationMs: Date.now() - startedAt,
        };
      }
      if (res.errorType === 'INVALID_CREDENTIALS' || res.errorType === 'SERVER_ERROR') {
        return {
          target,
          label,
          status: 'ERROR',
          message: res.error || 'Không thể đồng bộ bảng điểm từ PTIT S-Link.',
          durationMs: Date.now() - startedAt,
        };
      }
      return {
        target,
        label,
        status: 'SUCCESS',
        message: `Đã đồng bộ bảng điểm S-Link (GPA4: ${res.summary?.gpa4 ?? '—'}, Tín chỉ: ${res.summary?.totalCreditsAccumulated ?? 0}).`,
        durationMs: Date.now() - startedAt,
      };
    }

    // LMS
    const res = await getOrFetchStudentLmsOverview(maSV, { forceRefresh: true });
    if (!res.isConfigured || !res.hasLinkedAccount) {
      return {
        target,
        label,
        status: 'SKIPPED',
        message: 'Chưa liên kết tài khoản Cổng LMS PTTC1.',
        durationMs: Date.now() - startedAt,
      };
    }
    if ((res as any).syncError) {
      return {
        target,
        label,
        status: 'ERROR',
        message: String((res as any).syncError),
        durationMs: Date.now() - startedAt,
      };
    }
    return {
      target,
      label,
      status: 'SUCCESS',
      message: `Đã đồng bộ LMS (${res.stats?.enrolledCourses ?? 0} khóa học, ${res.stats?.completedCourses ?? 0} hoàn thành).`,
      durationMs: Date.now() - startedAt,
    };
  } catch (err: any) {
    return {
      target,
      label,
      status: 'ERROR',
      message: err?.message || 'Lỗi không xác định khi đồng bộ dữ liệu.',
      durationMs: Date.now() - startedAt,
    };
  }
}

export async function syncSingleAdminStudent(
  maSV: string,
  targets: AdminSyncTarget[],
  actor: AuthUser,
  req: NextRequest
): Promise<AdminStudentSyncTargetResult[]> {
  const cleanMaSV = maSV.trim().toUpperCase();
  const student = await prisma.student.findUnique({
    where: { maSV: cleanMaSV },
    select: { maSV: true, hoTen: true },
  });

  if (!student) {
    throw new AdminStudentServiceError(`Không tìm thấy hồ sơ sinh viên "${cleanMaSV}".`, 404);
  }

  const uniqueTargets = Array.from(new Set(targets));
  const results: AdminStudentSyncTargetResult[] = [];

  for (const target of uniqueTargets) {
    const itemResult = await executeSingleSyncTarget(cleanMaSV, target);
    results.push(itemResult);
  }

  const successCount = results.filter((r) => r.status === 'SUCCESS').length;
  const errorCount = results.filter((r) => r.status === 'ERROR').length;

  await logActivity({
    req,
    userId: actor.id,
    username: actor.username,
    userRole: actor.role,
    action: ACTIVITY_LOG_ACTIONS.ADMIN_SYNC_STUDENT_DATA,
    targetType: 'STUDENT',
    targetId: cleanMaSV,
    description: `Admin ${actor.username} đã kích hoạt đồng bộ trực tiếp cho ${cleanMaSV} (${successCount}/${results.length} thành công, ${errorCount} lỗi)`,
    metadata: {
      maSV: cleanMaSV,
      targets: uniqueTargets,
      results,
    },
  });

  return results;
}
