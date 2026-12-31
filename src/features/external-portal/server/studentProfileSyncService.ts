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
import {
  isConfirmedDefaultPwdPortalAuthRejection,
  sanitizeJob7ErrorMessage,
} from './global-sync-queue-server-service/classmateContactsMessageHelpers';

export interface StudentProfileSnapshot {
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
}

export interface SyncStudentProfileResult {
  synced: boolean;
  reason?: string;
  profile?: QldttxStudentProfileInfo;
  student?: StudentProfileSnapshot;
}

export type EphemeralQldttxProfileSyncResult =
  | {
      status: 'SYNCED';
      filledFieldsCount: number;
      filledFields: string[];
      student: StudentProfileSnapshot;
    }
  | {
      status: 'AUTH_REJECTED';
      errorMessage: string;
    }
  | {
      status: 'ERROR';
      errorMessage: string;
    };

export interface StudentProfilePersistenceDeps {
  findExistingStudent: (
    maSV: string
  ) => Promise<(StudentProfileSnapshot & { id: number }) | null>;
  createStudent: (
    data: Omit<StudentProfileSnapshot, 'hoTen' | 'maLop'> & {
      hoTen: string | null;
      maLop: string | null;
    }
  ) => Promise<StudentProfileSnapshot>;
  updateStudent: (
    id: number,
    data: Omit<StudentProfileSnapshot, 'maSV' | 'hoTen' | 'maLop'> & {
      hoTen: string | null;
      maLop: string | null;
    }
  ) => Promise<StudentProfileSnapshot>;
}

export interface EphemeralProfileSyncDeps {
  fetchProfile: typeof fetchStudentInfoFromQLDTTX;
  upsertStudent: (
    normalizedUsername: string,
    profile: QldttxStudentProfileInfo
  ) => Promise<StudentProfileSnapshot>;
}

const STUDENT_SYNC_SELECT = {
  id: true,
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

const STUDENT_PUBLIC_SELECT = {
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

const DEFAULT_PROFILE_PERSISTENCE_DEPS: StudentProfilePersistenceDeps = {
  findExistingStudent: async (maSV) =>
    prisma.student.findFirst({
      where: { maSV: { equals: maSV, mode: 'insensitive' } },
      select: STUDENT_SYNC_SELECT,
    }),
  createStudent: async (data) =>
    prisma.student.create({
      data,
      select: STUDENT_PUBLIC_SELECT,
    }),
  updateStudent: async (id, data) =>
    prisma.student.update({
      where: { id },
      data,
      select: STUDENT_PUBLIC_SELECT,
    }),
};

/**
 * Returns the Vietnamese labels of the 8 QLHT personal profile fields that currently
 * contain non-empty values on a synced Student record (shared by Job 6 and Job 7).
 */
export function collectFilledProfileFields(student: StudentProfileSnapshot): string[] {
  return [
    student.ngaySinh ? 'Ngày sinh' : null,
    student.gioiTinh ? 'Giới tính' : null,
    student.soDienThoai ? 'SĐT' : null,
    student.soCMND ? 'CMND' : null,
    student.email1 ? 'Email 1' : null,
    student.email2 ? 'Email 2' : null,
    student.noiSinh ? 'Nơi sinh' : null,
    student.quocTich ? 'Quốc tịch' : null,
  ].filter((label): label is string => Boolean(label));
}

/**
 * Single source of truth for Job 6 & Job 7 Student profile upsert:
 * - Overwrites all 8 personal fields with valid latest QLHT values while preserving
 *   valid existing values whenever QLHT returns empty/placeholder values.
 * - Fills hoTen & maLop when currently empty.
 * - Auto-creates the Student record keyed by maSV if absent.
 */
export async function upsertStudentProfileFromQldttxInfo(
  normalizedUsername: string,
  profile: QldttxStudentProfileInfo,
  deps?: Partial<StudentProfilePersistenceDeps>
): Promise<StudentProfileSnapshot> {
  const store: StudentProfilePersistenceDeps = {
    ...DEFAULT_PROFILE_PERSISTENCE_DEPS,
    ...(deps || {}),
  };

  const existingStudent = await store.findExistingStudent(normalizedUsername);

  if (!existingStudent) {
    return store.createStudent({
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
    });
  }

  return store.updateStudent(existingStudent.id, {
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
  });
}

const DEFAULT_EPHEMERAL_PROFILE_SYNC_DEPS: EphemeralProfileSyncDeps = {
  fetchProfile: fetchStudentInfoFromQLDTTX,
  upsertStudent: (normalizedUsername, profile) =>
    upsertStudentProfileFromQldttxInfo(normalizedUsername, profile),
};

export function isConfirmedDefaultPwdProfileAuthRejection(err: unknown): boolean {
  return isConfirmedDefaultPwdPortalAuthRejection(err);
}

/**
 * Đồng bộ Hồ Sơ SV QLHT bằng phiên xác thực tạm thời cho tài khoản dùng mật khẩu mặc định (Job 7).
 * - Dùng đúng bộ 8 trường & quy tắc chuẩn hóa/hợp nhất của Job 6.
 * - Tuyệt đối KHÔNG đọc/ghi ExternalAccount, KHÔNG tạo User, KHÔNG lưu token/mật khẩu.
 */
export async function syncStudentProfileWithEphemeralSession(params: {
  username: string;
  token: string;
  password?: string;
  deps?: Partial<EphemeralProfileSyncDeps>;
}): Promise<EphemeralQldttxProfileSyncResult> {
  const deps: EphemeralProfileSyncDeps = {
    ...DEFAULT_EPHEMERAL_PROFILE_SYNC_DEPS,
    ...(params.deps || {}),
  };
  const cleanUsername = String(params.username || '').trim().toUpperCase();
  if (!cleanUsername) {
    return { status: 'ERROR', errorMessage: 'Thiếu mã sinh viên để đồng bộ hồ sơ QLHT.' };
  }

  try {
    const { profile } = await deps.fetchProfile({
      username: cleanUsername,
      token: params.token,
      password: params.password,
    });

    const student = await deps.upsertStudent(cleanUsername, profile);
    const filledFields = collectFilledProfileFields(student);

    return {
      status: 'SYNCED',
      filledFieldsCount: filledFields.length,
      filledFields,
      student,
    };
  } catch (err: unknown) {
    if (isConfirmedDefaultPwdProfileAuthRejection(err)) {
      return {
        status: 'AUTH_REJECTED',
        errorMessage: 'Phiên cổng QLHT bị từ chối khi đồng bộ hồ sơ sinh viên.',
      };
    }

    return {
      status: 'ERROR',
      errorMessage: sanitizeJob7ErrorMessage(
        err,
        params.password,
        'Không thể đồng bộ hồ sơ sinh viên từ cổng QLHT'
      ),
    };
  }
}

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

  const student = await upsertStudentProfileFromQldttxInfo(normalizedUsername, profile);

  return {
    synced: true,
    profile,
    student,
  };
}
