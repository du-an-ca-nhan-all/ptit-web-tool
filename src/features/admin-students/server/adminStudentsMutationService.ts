import type { NextRequest } from 'next/server';
import { prisma } from '@/src/lib/prisma';
import { type AuthUser, hashSHA512 } from '@/src/lib/auth';
import { logActivity } from '@/src/features/activity-logs/server/activityLogServerService';
import { ACTIVITY_LOG_ACTIONS } from '@/src/features/activity-logs/types/activityLogActions';
import {
  type CreateAdminStudentInput,
  type PatchAdminStudentInput,
  normalizeRoleListToDbString,
} from '../schemas/adminStudents.schema';
import { checkSelfAccountGuard } from './adminAuthGuard';
import { computeStudentDeleteGuard } from './adminStudentsReadService';

function splitFullName(fullName?: string | null): { hoLot: string | null; ten: string | null } {
  const clean = (fullName || '').trim().replace(/\s+/g, ' ');
  if (!clean) return { hoLot: null, ten: null };
  const parts = clean.split(' ');
  if (parts.length === 1) return { hoLot: null, ten: parts[0] };
  const ten = parts[parts.length - 1];
  const hoLot = parts.slice(0, -1).join(' ');
  return { hoLot, ten };
}

function normalizeNameFields(params: {
  hoLot?: string | null;
  ten?: string | null;
  hoTen?: string | null;
}) {
  let hoLot = params.hoLot ?? null;
  let ten = params.ten ?? null;
  let hoTen = params.hoTen ?? null;

  if (hoTen && (!hoLot && !ten)) {
    const split = splitFullName(hoTen);
    hoLot = split.hoLot;
    ten = split.ten;
  } else if (!hoTen && (hoLot || ten)) {
    hoTen = `${hoLot || ''} ${ten || ''}`.trim() || null;
  }

  return { hoLot, ten, hoTen };
}

export class AdminStudentServiceError extends Error {
  status: number;
  payload?: Record<string, unknown>;

  constructor(message: string, status = 400, payload?: Record<string, unknown>) {
    super(message);
    this.status = status;
    this.payload = payload;
  }
}

export async function createAdminStudent(
  input: CreateAdminStudentInput,
  actor: AuthUser,
  req: NextRequest
) {
  const existing = await prisma.student.findUnique({
    where: { maSV: input.maSV },
    select: { id: true },
  });

  if (existing) {
    throw new AdminStudentServiceError(
      `Mã sinh viên "${input.maSV}" đã tồn tại trong hệ thống.`,
      409
    );
  }

  const names = normalizeNameFields({
    hoLot: input.hoLot,
    ten: input.ten,
    hoTen: input.hoTen,
  });

  const normalizedRole = normalizeRoleListToDbString(input.roles);
  const passwordHash = input.initialPassword ? hashSHA512(input.initialPassword.trim()) : '';

  const created = await prisma.$transaction(async (tx) => {
    const student = await tx.student.create({
      data: {
        maSV: input.maSV,
        hoLot: names.hoLot,
        ten: names.ten,
        hoTen: names.hoTen || input.maSV,
        gioiTinh: input.gioiTinh ?? null,
        ngaySinh: input.ngaySinh ?? null,
        noiSinh: input.noiSinh ?? null,
        quocTich: input.quocTich ?? null,
        soCMND: input.soCMND ?? null,
        maLop: input.maLop ?? null,
        trangThai: input.trangThai || 'DANG_HOC',
        soDienThoai: input.soDienThoai ?? null,
        email1: input.email1 ?? null,
        email2: input.email2 ?? null,
        ghiChu: input.ghiChu ?? null,
      },
    });

    if (input.createAccount) {
      await tx.user.create({
        data: {
          username: input.maSV,
          passwordHash,
          role: normalizedRole,
          isActive: true,
        },
      });
    }

    return student;
  });

  await logActivity({
    req,
    userId: actor.id,
    username: actor.username,
    userRole: actor.role,
    action: ACTIVITY_LOG_ACTIONS.CREATE_STUDENT,
    targetType: 'STUDENT',
    targetId: created.maSV,
    description: `Admin ${actor.username} đã thêm mới hồ sơ sinh viên ${created.maSV} (${created.hoTen || ''})${input.createAccount ? ' kèm tài khoản đăng nhập' : ''}`,
    metadata: {
      maSV: created.maSV,
      hoTen: created.hoTen,
      maLop: created.maLop,
      trangThai: created.trangThai,
      createdAccount: input.createAccount,
      role: input.createAccount ? normalizedRole : null,
    },
  });

  return created;
}

export async function patchAdminStudent(
  maSV: string,
  input: PatchAdminStudentInput,
  actor: AuthUser,
  req: NextRequest
) {
  const cleanMaSV = maSV.trim().toUpperCase();
  const student = await prisma.student.findUnique({
    where: { maSV: cleanMaSV },
    include: { user: true },
  });

  if (!student) {
    throw new AdminStudentServiceError(
      `Không tìm thấy hồ sơ sinh viên "${cleanMaSV}".`,
      404
    );
  }

  if (input.mode === 'PROFILE') {
    const names = normalizeNameFields({
      hoLot: input.hoLot !== undefined ? input.hoLot : student.hoLot,
      ten: input.ten !== undefined ? input.ten : student.ten,
      hoTen: input.hoTen !== undefined ? input.hoTen : undefined,
    });

    const updated = await prisma.student.update({
      where: { maSV: cleanMaSV },
      data: {
        ...(input.hoLot !== undefined || input.hoTen !== undefined ? { hoLot: names.hoLot } : {}),
        ...(input.ten !== undefined || input.hoTen !== undefined ? { ten: names.ten } : {}),
        ...(input.hoLot !== undefined || input.ten !== undefined || input.hoTen !== undefined
          ? { hoTen: names.hoTen || cleanMaSV }
          : {}),
        ...(input.gioiTinh !== undefined ? { gioiTinh: input.gioiTinh } : {}),
        ...(input.ngaySinh !== undefined ? { ngaySinh: input.ngaySinh } : {}),
        ...(input.noiSinh !== undefined ? { noiSinh: input.noiSinh } : {}),
        ...(input.quocTich !== undefined ? { quocTich: input.quocTich } : {}),
        ...(input.soCMND !== undefined ? { soCMND: input.soCMND } : {}),
        ...(input.maLop !== undefined ? { maLop: input.maLop } : {}),
        ...(input.trangThai !== undefined ? { trangThai: input.trangThai } : {}),
        ...(input.soDienThoai !== undefined ? { soDienThoai: input.soDienThoai } : {}),
        ...(input.email1 !== undefined ? { email1: input.email1 } : {}),
        ...(input.email2 !== undefined ? { email2: input.email2 } : {}),
        ...(input.ghiChu !== undefined ? { ghiChu: input.ghiChu } : {}),
      },
    });

    await logActivity({
      req,
      userId: actor.id,
      username: actor.username,
      userRole: actor.role,
      action: ACTIVITY_LOG_ACTIONS.UPDATE_STUDENT_INFO,
      targetType: 'STUDENT',
      targetId: cleanMaSV,
      description: `Admin ${actor.username} đã cập nhật hồ sơ sinh viên ${cleanMaSV} (${updated.hoTen || ''})`,
      metadata: {
        maSV: cleanMaSV,
        before: {
          maLop: student.maLop,
          trangThai: student.trangThai,
          soDienThoai: student.soDienThoai,
          email1: student.email1,
        },
        after: {
          maLop: updated.maLop,
          trangThai: updated.trangThai,
          soDienThoai: updated.soDienThoai,
          email1: updated.email1,
        },
      },
    });

    return { message: `Đã cập nhật hồ sơ sinh viên ${cleanMaSV} thành công.` };
  }

  // ACCOUNT mode
  const selfGuard = checkSelfAccountGuard({
    actorUsername: actor.username,
    targetUsername: cleanMaSV,
    action: input.action,
    nextRoles: input.roles,
  });

  if (!selfGuard.allowed) {
    throw new AdminStudentServiceError(selfGuard.error || 'Thao tác bị chặn để bảo vệ tài khoản.', 400);
  }

  if (input.action === 'CREATE_ACCOUNT') {
    if (student.user) {
      throw new AdminStudentServiceError(
        `Sinh viên ${cleanMaSV} đã có tài khoản đăng nhập hệ thống.`,
        409
      );
    }
    const roleStr = normalizeRoleListToDbString(input.roles);
    await prisma.user.create({
      data: {
        username: cleanMaSV,
        passwordHash: '',
        role: roleStr,
        isActive: true,
      },
    });

    await logActivity({
      req,
      userId: actor.id,
      username: actor.username,
      userRole: actor.role,
      action: ACTIVITY_LOG_ACTIONS.ADMIN_CREATE_ACCOUNT,
      targetType: 'USER',
      targetId: cleanMaSV,
      description: `Admin ${actor.username} đã khởi tạo tài khoản hệ thống cho sinh viên ${cleanMaSV} (Vai trò: ${roleStr})`,
      metadata: { targetUsername: cleanMaSV, role: roleStr },
    });

    return { message: `Đã tạo tài khoản hệ thống cho sinh viên ${cleanMaSV}.` };
  }

  if (!student.user) {
    throw new AdminStudentServiceError(
      `Sinh viên ${cleanMaSV} chưa có tài khoản đăng nhập. Vui lòng tạo tài khoản trước.`,
      400
    );
  }

  if (input.action === 'LOCK' || input.action === 'UNLOCK') {
    const nextActive = input.action === 'UNLOCK';
    await prisma.user.update({
      where: { id: student.user.id },
      data: { isActive: nextActive },
    });

    await logActivity({
      req,
      userId: actor.id,
      username: actor.username,
      userRole: actor.role,
      action: nextActive
        ? ACTIVITY_LOG_ACTIONS.ADMIN_UNLOCK_ACCOUNT
        : ACTIVITY_LOG_ACTIONS.ADMIN_LOCK_ACCOUNT,
      targetType: 'USER',
      targetId: cleanMaSV,
      description: nextActive
        ? `Admin ${actor.username} đã mở khóa tài khoản ${cleanMaSV}`
        : `Admin ${actor.username} đã khóa tài khoản ${cleanMaSV}`,
      metadata: { targetUsername: cleanMaSV, isActive: nextActive },
    });

    return {
      message: nextActive
        ? `Đã mở khóa tài khoản ${cleanMaSV}.`
        : `Đã khóa tài khoản ${cleanMaSV}.`,
    };
  }

  if (input.action === 'UPDATE_ROLE') {
    const prevRole = student.user.role;
    const nextRole = normalizeRoleListToDbString(input.roles);
    await prisma.user.update({
      where: { id: student.user.id },
      data: { role: nextRole },
    });

    await logActivity({
      req,
      userId: actor.id,
      username: actor.username,
      userRole: actor.role,
      action: ACTIVITY_LOG_ACTIONS.ADMIN_UPDATE_USER_ROLE,
      targetType: 'USER',
      targetId: cleanMaSV,
      description: `Admin ${actor.username} đã cập nhật vai trò cho ${cleanMaSV}: ${prevRole} → ${nextRole}`,
      metadata: { targetUsername: cleanMaSV, previousRole: prevRole, newRole: nextRole },
    });

    return { message: `Đã cập nhật vai trò tài khoản ${cleanMaSV} thành "${nextRole}".` };
  }

  throw new AdminStudentServiceError('Thao tác tài khoản không được hỗ trợ.', 400);
}

export async function deleteAdminStudentPermanently(
  maSV: string,
  confirmMaSV: string,
  actor: AuthUser,
  req: NextRequest
) {
  const cleanMaSV = maSV.trim().toUpperCase();
  const cleanConfirm = confirmMaSV.trim().toUpperCase();

  if (cleanConfirm !== cleanMaSV) {
    throw new AdminStudentServiceError(
      `Mã sinh viên xác nhận ("${cleanConfirm}") không khớp với "${cleanMaSV}".`,
      400
    );
  }

  const student = await prisma.student.findUnique({
    where: { maSV: cleanMaSV },
    select: { id: true, maSV: true, hoTen: true, maLop: true },
  });

  if (!student) {
    throw new AdminStudentServiceError(`Không tìm thấy hồ sơ sinh viên "${cleanMaSV}".`, 404);
  }

  const guard = await computeStudentDeleteGuard(cleanMaSV, actor.username);
  if (guard.isSelf) {
    throw new AdminStudentServiceError(guard.blockReasons[0], 400, { deleteGuard: guard });
  }
  if (!guard.canDelete) {
    throw new AdminStudentServiceError(
      guard.blockReasons.join(' '),
      409,
      { deleteGuard: guard }
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.courseRegistration.deleteMany({ where: { username: cleanMaSV } });
    await tx.registrationRequest.deleteMany({ where: { username: cleanMaSV } });
    await tx.monitorFlowConfig.deleteMany({
      where: { OR: [{ monitorUsername: cleanMaSV }, { followerUsername: cleanMaSV }] },
    });
    await tx.examReviewRegistration.deleteMany({ where: { maSV: cleanMaSV } });
    await tx.examReminderLog.deleteMany({ where: { username: cleanMaSV } });
    await tx.qldtAnnouncementLog.deleteMany({ where: { username: cleanMaSV } });
    await tx.classScheduleReminderLog.deleteMany({ where: { username: cleanMaSV } });
    await tx.slinkAnnouncementLog.deleteMany({ where: { username: cleanMaSV } });
    await tx.lmsAnnouncementLog.deleteMany({ where: { username: cleanMaSV } });
    await tx.waterSupportReminderLog.deleteMany({ where: { username: cleanMaSV } });

    // Cascade deletes User -> ExternalAccount, TelegramConfig, Grade/Timetable/Exam/LMS records, Reminders
    await tx.student.delete({ where: { maSV: cleanMaSV } });
  });

  await logActivity({
    req,
    userId: actor.id,
    username: actor.username,
    userRole: actor.role,
    action: ACTIVITY_LOG_ACTIONS.DELETE_STUDENT,
    targetType: 'STUDENT',
    targetId: cleanMaSV,
    description: `Admin ${actor.username} đã xóa vĩnh viễn hồ sơ sinh viên ${cleanMaSV} (${student.hoTen || ''}) cùng dữ liệu cá nhân đi kèm`,
    metadata: {
      maSV: cleanMaSV,
      hoTen: student.hoTen,
      maLop: student.maLop,
      deletedCounts: guard.counts,
    },
  });

  return {
    message: `Đã xóa vĩnh viễn hồ sơ sinh viên ${cleanMaSV} cùng dữ liệu cá nhân liên quan.`,
    deletedSummary: guard.counts,
  };
}
