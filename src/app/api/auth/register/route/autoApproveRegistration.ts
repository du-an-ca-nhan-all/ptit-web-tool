import { NextRequest } from 'next/server';
import { prisma } from '@/src/lib/prisma';
import { logActivity } from '@/src/features/activity-logs/server/activityLogServerService';
import { dispatchNewUserRegistered } from '@/src/features/telegram/server/telegramDispatcher';
import {
  syncStudentProfileFromQLDTTX,
  SyncStudentProfileResult,
} from '@/src/features/external-portal/server/studentProfileSyncService';
import { cleanProfileString } from '@/src/features/external-portal/server/qldttx-server-service/profileSanitizer';
import {
  AUTO_APPROVE_NOTE_SUFFIX,
  AUTO_APPROVE_REVIEWER,
  QLDTTX_SYSTEM_CONFIG,
} from './constants';

type StudentRecord = NonNullable<Awaited<ReturnType<typeof prisma.student.findUnique>>>;

export interface AutoApproveRegistrationParams {
  req: NextRequest;
  ip: string;
  student: StudentRecord | null;
  cleanUsername: string;
  cleanPassword: string;
  hashedPassword: string;
  qldtToken: string;
  finalFullName: string;
  finalLop: string | null;
  note?: string | null;
}

export async function executeAutoApproveRegistration({
  req,
  ip,
  student,
  cleanUsername,
  cleanPassword,
  hashedPassword,
  qldtToken,
  finalFullName,
  finalLop,
  note,
}: AutoApproveRegistrationParams) {
  // 6. Check if an existing registration request exists
  const existingPending = await prisma.registrationRequest.findFirst({
    where: {
      username: cleanUsername,
    },
    orderBy: { createdAt: 'desc' },
  });

  // ─────────────────────────────────────────────────────────────────────────
  // Mật khẩu KHỚP với QLHT -> Tự động kích hoạt, liên kết ExternalAccount & đồng bộ thông tin QLHT
  // ─────────────────────────────────────────────────────────────────────────
  const isNewStudent = !student;

  // 6.1 Ensure Student record exists BEFORE upserting User (required by User.username -> Student.maSV FK)
  // Leave hoTen/maLop null on newly created records so syncStudentProfileFromQLDTTX fills them from QLHT
  let studentRecord = student;
  if (!studentRecord) {
    studentRecord = await prisma.student.create({
      data: {
        maSV: cleanUsername,
        trangThai: 'DANG_HOC',
      },
    });
  } else {
    const studentUpdate: any = {};
    if (finalFullName && !studentRecord.hoTen) studentUpdate.hoTen = finalFullName;
    if (finalLop && !studentRecord.maLop) studentUpdate.maLop = finalLop;
    if (Object.keys(studentUpdate).length > 0) {
      studentRecord = await prisma.student.update({
        where: { id: studentRecord.id },
        data: studentUpdate,
      });
    }
  }

  // 6.2 Upsert User (Activate immediately)
  await prisma.user.upsert({
    where: { username: cleanUsername },
    create: {
      username: cleanUsername,
      passwordHash: hashedPassword,
      role: 'sinh_vien',
      isActive: true,
    },
    update: {
      passwordHash: hashedPassword,
      isActive: true,
    },
  });

  // 6.3 Auto-configure ExternalAccount for QLDTTX (QLHT)
  await prisma.externalAccount.upsert({
    where: {
      username_systemKey: {
        username: cleanUsername,
        systemKey: QLDTTX_SYSTEM_CONFIG.systemKey,
      },
    },
    create: {
      username: cleanUsername,
      systemKey: QLDTTX_SYSTEM_CONFIG.systemKey,
      systemName: QLDTTX_SYSTEM_CONFIG.systemName,
      systemUrl: QLDTTX_SYSTEM_CONFIG.systemUrl,
      extUsername: cleanUsername,
      extPassword: cleanPassword,
      token: qldtToken,
      status: 'CONNECTED',
      lastSyncAt: new Date(),
      syncMessage: QLDTTX_SYSTEM_CONFIG.syncMessage,
    },
    update: {
      systemName: QLDTTX_SYSTEM_CONFIG.systemName,
      systemUrl: QLDTTX_SYSTEM_CONFIG.systemUrl,
      extUsername: cleanUsername,
      extPassword: cleanPassword,
      token: qldtToken,
      status: 'CONNECTED',
      lastSyncAt: new Date(),
      syncMessage: QLDTTX_SYSTEM_CONFIG.syncMessage,
    },
  });

  // 6.4 Auto-pull student profile info (SĐT, ngày sinh, giới tính, CMND, email, nơi sinh, quốc tịch...) from QLDTTX
  let profileSynced = false;
  let syncedStudent: SyncStudentProfileResult['student'] | null = null;
  try {
    const syncRes = await syncStudentProfileFromQLDTTX({
      username: cleanUsername,
      token: qldtToken,
      extUsername: cleanUsername,
      extPassword: cleanPassword,
    });
    profileSynced = syncRes.synced;
    syncedStudent = syncRes.student ?? null;
  } catch (syncErr: any) {
    console.warn(
      `[Registration] Auto sync QLHT profile failed for ${cleanUsername}:`,
      syncErr?.message || syncErr
    );
  }

  const syncedFullName = cleanProfileString(syncedStudent?.hoTen);
  if (syncedFullName && !studentRecord.ten) {
    const nameParts = syncedFullName.split(/\s+/).filter(Boolean);
    const derivedTen = nameParts.length > 0 ? nameParts[nameParts.length - 1] : null;
    const derivedHoLot = nameParts.length > 1 ? nameParts.slice(0, -1).join(' ') : null;
    if (derivedTen) {
      await prisma.student.update({
        where: { id: studentRecord.id },
        data: {
          hoLot: studentRecord.hoLot || derivedHoLot,
          ten: derivedTen,
        },
      });
    }
  }

  const resolvedFullName = syncedFullName || finalFullName;
  const resolvedLop = cleanProfileString(syncedStudent?.maLop) || finalLop;
  const resolvedPhone =
    cleanProfileString(syncedStudent?.soDienThoai) ||
    cleanProfileString(studentRecord.soDienThoai) ||
    null;
  const resolvedEmail =
    cleanProfileString(syncedStudent?.email1) ||
    cleanProfileString(syncedStudent?.email2) ||
    cleanProfileString(studentRecord.email1) ||
    cleanProfileString(studentRecord.email2) ||
    null;

  // 6.5 Record RegistrationRequest as APPROVED
  const regNoteText = note ? String(note).trim() : null;
  const autoNote = regNoteText
    ? `${regNoteText} | ${AUTO_APPROVE_NOTE_SUFFIX}`
    : AUTO_APPROVE_NOTE_SUFFIX;

  let regRequest;
  if (existingPending) {
    regRequest = await prisma.registrationRequest.update({
      where: { id: existingPending.id },
      data: {
        fullName: resolvedFullName,
        lop: resolvedLop,
        phoneNumber: resolvedPhone,
        email: resolvedEmail,
        passwordHash: hashedPassword,
        note: autoNote,
        status: 'APPROVED',
        reviewedBy: AUTO_APPROVE_REVIEWER,
        reviewedAt: new Date(),
      },
    });
  } else {
    regRequest = await prisma.registrationRequest.create({
      data: {
        username: cleanUsername,
        fullName: resolvedFullName,
        lop: resolvedLop,
        phoneNumber: resolvedPhone,
        email: resolvedEmail,
        passwordHash: hashedPassword,
        note: autoNote,
        status: 'APPROVED',
        reviewedBy: AUTO_APPROVE_REVIEWER,
        reviewedAt: new Date(),
      },
    });
  }

  // 6.6 Log activity
  await logActivity({
    req,
    username: cleanUsername,
    action: 'AUTO_APPROVE_REGISTRATION',
    targetType: 'REGISTRATION',
    targetId: String(regRequest.id),
    description: `Tài khoản sinh viên ${cleanUsername} (${resolvedFullName} - Lớp ${resolvedLop || 'Chưa rõ'}) được TỰ ĐỘNG ${isNewStudent ? 'TẠO HỒ SƠ, ' : ''}DUYỆT & LIÊN KẾT QLHT${profileSynced ? ' + ĐỒNG BỘ THÔNG TIN QLHT' : ''} thành công do mật khẩu khớp Cổng QLDTTX`,
    metadata: {
      username: cleanUsername,
      fullName: resolvedFullName,
      lop: resolvedLop,
      phoneNumber: resolvedPhone,
      email: resolvedEmail,
      requestId: regRequest.id,
      autoApproved: true,
      hasToken: true,
      profileSynced,
      isNewStudent,
    },
  });

  // 6.7 Dispatch Telegram Notification to Admin
  dispatchNewUserRegistered({
    username: cleanUsername,
    fullName: resolvedFullName,
    lop: resolvedLop,
    phoneNumber: resolvedPhone,
    note: autoNote,
    status: 'APPROVED',
    ip,
  }).catch((err) => console.error('[Registration] Failed to dispatch telegram notification:', err));

  return {
    regRequest,
    profileSynced,
    isNewStudent,
    syncedStudent,
  };
}
