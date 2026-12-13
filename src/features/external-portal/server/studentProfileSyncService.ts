import { prisma } from '@/src/lib/prisma';
import {
  fetchStudentInfoFromQLDTTX,
  QldttxStudentProfileInfo,
} from './qldttxServerService';
import {
  cleanProfileString,
  isUsableQldttxToken,
  mergeGenderField,
  mergeProfileField,
  normalizeGenderValue,
} from './qldttx-server-service/profileSanitizer';

export interface SyncStudentProfileResult {
  synced: boolean;
  reason?: string;
  profile?: QldttxStudentProfileInfo;
  student?: {
    maSV: string;
    hoTen?: string | null;
    maLop?: string | null;
    ngaySinh: string | null;
    gioiTinh: string | null;
    soDienThoai: string | null;
    soCMND: string | null;
    email1: string | null;
    email2: string | null;
    noiSinh: string | null;
    quocTich: string | null;
  };
}

const STUDENT_SYNC_SELECT = {
  maSV: true,
  hoTen: true,
  maLop: true,
  ngaySinh: true,
  gioiTinh: true,
  soDienThoai: true,
  soCMND: true,
  email1: true,
  email2: true,
  noiSinh: true,
  quocTich: true,
} as const;

/**
 * Đồng bộ thông tin cá nhân sinh viên từ QLHT (w-locsinhvieninfo) vào bảng Student.
 * Các trường đồng bộ: ngày sinh, giới tính, SĐT, số CMND, email 1, email 2, nơi sinh, quốc tịch.
 * Tự động nạp mật khẩu dự phòng từ ExternalAccount để làm mới token hết hạn và tạo bản ghi Student nếu chưa có.
 */
export async function syncStudentProfileFromQLDTTX(params: {
  username: string;
  token?: string | null;
  extUsername?: string;
  extPassword?: string;
  skipIfNoAccount?: boolean;
}): Promise<SyncStudentProfileResult> {
  const normalizedUsername = String(params.username || '').trim().toUpperCase();
  if (!normalizedUsername) {
    return { synced: false, reason: 'MISSING_USERNAME' };
  }

  let extAccountId: number | null = null;
  let extUsername = params.extUsername?.trim() || normalizedUsername;
  let extPassword = params.extPassword?.trim() || undefined;
  let token = isUsableQldttxToken(params.token) ? params.token!.trim() : null;

  // Always hydrate missing token or backup password from ExternalAccount so 401 auto-refresh works
  if (!token || !extPassword) {
    const extAccount = await prisma.externalAccount.findFirst({
      where: {
        username: { equals: normalizedUsername, mode: 'insensitive' },
        systemKey: 'QLDTTX_PTTC1',
      },
    });

    if (extAccount) {
      extAccountId = extAccount.id;
      extUsername = params.extUsername?.trim() || extAccount.extUsername?.trim() || normalizedUsername;
      extPassword = extPassword || extAccount.extPassword?.trim() || undefined;
      token = token || (isUsableQldttxToken(extAccount.token) ? extAccount.token!.trim() : null);
    } else if (!token && !extPassword) {
      if (params.skipIfNoAccount) {
        return { synced: false, reason: 'NO_EXTERNAL_ACCOUNT' };
      }
      throw new Error(
        'Chưa liên kết tài khoản Cổng QLHT (QLDTTX PTTC1). Vui lòng sang tab Tài khoản liên kết để thiết lập.'
      );
    }
  }

  const { profile, newToken } = await fetchStudentInfoFromQLDTTX({
    username: extUsername,
    password: extPassword,
    token,
  });

  // Nếu token vừa được làm mới trong quá trình gọi API, cập nhật lại vào ExternalAccount
  if (newToken) {
    const tokenUpdateData = {
      token: newToken,
      status: 'CONNECTED',
      lastSyncAt: new Date(),
      syncMessage: 'Đã tự động làm mới token và đồng bộ thông tin sinh viên từ QLHT.',
    };
    try {
      if (extAccountId) {
        await prisma.externalAccount.update({
          where: { id: extAccountId },
          data: tokenUpdateData,
        });
      } else {
        await prisma.externalAccount.updateMany({
          where: {
            username: { equals: normalizedUsername, mode: 'insensitive' },
            systemKey: 'QLDTTX_PTTC1',
          },
          data: tokenUpdateData,
        });
      }
    } catch (tokenSaveErr) {
      console.warn('[syncStudentProfileFromQLDTTX] Failed to persist refreshed token:', tokenSaveErr);
    }
  }

  const existingStudent = await prisma.student.findFirst({
    where: { maSV: { equals: normalizedUsername, mode: 'insensitive' } },
  });

  if (!existingStudent) {
    const created = await prisma.student.create({
      data: {
        maSV: normalizedUsername,
        hoTen: cleanProfileString(profile.hoTen),
        maLop: cleanProfileString(profile.maLop),
        ngaySinh: cleanProfileString(profile.ngaySinh),
        gioiTinh: normalizeGenderValue(profile.gioiTinh),
        soDienThoai: cleanProfileString(profile.soDienThoai),
        soCMND: cleanProfileString(profile.soCMND),
        email1: cleanProfileString(profile.email1),
        email2: cleanProfileString(profile.email2),
        noiSinh: cleanProfileString(profile.noiSinh),
        quocTich: cleanProfileString(profile.quocTich),
      },
      select: STUDENT_SYNC_SELECT,
    });

    return {
      synced: true,
      profile,
      student: created,
    };
  }

  const updated = await prisma.student.update({
    where: { id: existingStudent.id },
    data: {
      hoTen: cleanProfileString(existingStudent.hoTen) ?? cleanProfileString(profile.hoTen) ?? null,
      maLop: cleanProfileString(existingStudent.maLop) ?? cleanProfileString(profile.maLop) ?? null,
      ngaySinh: mergeProfileField(profile.ngaySinh, existingStudent.ngaySinh),
      gioiTinh: mergeGenderField(profile.gioiTinh, existingStudent.gioiTinh),
      soDienThoai: mergeProfileField(profile.soDienThoai, existingStudent.soDienThoai),
      soCMND: mergeProfileField(profile.soCMND, existingStudent.soCMND),
      email1: mergeProfileField(profile.email1, existingStudent.email1),
      email2: mergeProfileField(profile.email2, existingStudent.email2),
      noiSinh: mergeProfileField(profile.noiSinh, existingStudent.noiSinh),
      quocTich: mergeProfileField(profile.quocTich, existingStudent.quocTich),
    },
    select: STUDENT_SYNC_SELECT,
  });

  return {
    synced: true,
    profile,
    student: updated,
  };
}
