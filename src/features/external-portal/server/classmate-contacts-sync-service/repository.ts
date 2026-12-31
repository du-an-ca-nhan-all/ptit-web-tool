import { prisma } from '@/src/lib/prisma';
import {
  fetchSemesterCoursesFromQLDTTX,
  fetchStudentSemestersFromQLDTTX,
  fetchCourseGroupStudentsFromQLDTTX,
} from '../qldttxServerService';
import {
  buildNewStudentCreateData,
  computeFillOnlyStudentUpdate,
  type ExistingStudentContactSnapshot,
  type NormalizedClassmateContact,
} from '../qldttx-server-service/classmateContactsSanitizer';
import { persistLecturersBatch } from '@/src/features/lecturers/server/lecturerRepository';
import type {
  LecturerPersistBatchResult,
  NormalizedLecturerCandidate,
} from '@/src/features/lecturers/types/lecturer.types';

export interface CourseGroupCandidate {
  idToHoc: string;
  hocKy: number | null;
  maMon: string | null;
  tenMon: string | null;
  nhomTo: string | null;
}

export type Job7AuthSource = 'LINKED_QLDTTX' | 'DEFAULT_PASSWORD';

export type Job7GradeSyncStatus =
  | 'SYNCED'
  | 'FAILED'
  | 'SKIPPED_AUTH_CHANGED'
  | 'NOT_APPLICABLE';

export type Job7ProfileSyncStatus =
  | 'SYNCED'
  | 'FAILED'
  | 'SKIPPED_AUTH_CHANGED'
  | 'NOT_APPLICABLE';

export interface ClassmateContactsItemResultData {
  authSource?: Job7AuthSource;
  passwordChangedDetected?: boolean;
  forceRescan: boolean;
  totalSemesters: number;
  totalCourseGroups: number;
  scannedGroupsCount: number;
  skippedGroupsCount: number;
  emptyGroupsCount: number;
  failedGroupsCount: number;
  totalClassmatesSeen: number;
  createdStudentsCount: number;
  updatedStudentsCount: number;
  phonesFilledCount: number;
  emailsFilledCount: number;
  lecturersSeenCount?: number;
  createdLecturersCount?: number;
  updatedLecturersCount?: number;
  groupErrors: Array<{ idToHoc: string; maMon?: string; error: string }>;
  gradeSyncStatus?: Job7GradeSyncStatus;
  gradeSyncGpa10?: number | null;
  gradeSyncGpa4?: number | null;
  gradeSyncPassedCredits?: number | null;
  gradeSyncTotalSubjects?: number | null;
  gradeSyncError?: string | null;
  profileSyncStatus?: Job7ProfileSyncStatus;
  profileSyncFieldsCount?: number | null;
  profileSyncFields?: string[];
  profileSyncError?: string | null;
  tkbScanError?: string | null;
}

export interface ClassmateContactsSyncDeps {
  fetchSemesters: typeof fetchStudentSemestersFromQLDTTX;
  fetchSemesterCourses: typeof fetchSemesterCoursesFromQLDTTX;
  fetchCourseGroupStudents: typeof fetchCourseGroupStudentsFromQLDTTX;
  findScannedGroupIds: (ids: string[]) => Promise<Set<string>>;
  markGroupScanned: (params: {
    candidate: CourseGroupCandidate;
    studentCount: number;
    contactsAddedCount: number;
    scannedByUsername: string;
  }) => Promise<void>;
  findStudentsByMaSV: (maSVs: string[]) => Promise<ExistingStudentContactSnapshot[]>;
  createStudent: (data: ReturnType<typeof buildNewStudentCreateData>) => Promise<void>;
  updateStudent: (
    maSV: string,
    data: ReturnType<typeof computeFillOnlyStudentUpdate>['data']
  ) => Promise<void>;
  persistLecturers?: (
    lecturers: NormalizedLecturerCandidate[]
  ) => Promise<LecturerPersistBatchResult>;
  persistRefreshedToken: (params: {
    extAccountId: number | null;
    username: string;
    newToken: string;
  }) => Promise<void>;
  delayMs: (ms: number) => Promise<void>;
}

export const DEFAULT_CLASSMATE_CONTACTS_DEPS: ClassmateContactsSyncDeps = {
  fetchSemesters: fetchStudentSemestersFromQLDTTX,
  fetchSemesterCourses: fetchSemesterCoursesFromQLDTTX,
  fetchCourseGroupStudents: fetchCourseGroupStudentsFromQLDTTX,
  findScannedGroupIds: async (ids: string[]) => {
    if (ids.length === 0) return new Set<string>();
    const rows = await prisma.scannedCourseGroup.findMany({
      where: { idToHoc: { in: ids } },
      select: { idToHoc: true },
    });
    return new Set(rows.map((r) => r.idToHoc));
  },
  markGroupScanned: async ({ candidate, studentCount, contactsAddedCount, scannedByUsername }) => {
    await prisma.scannedCourseGroup.upsert({
      where: { idToHoc: candidate.idToHoc },
      create: {
        idToHoc: candidate.idToHoc,
        hocKy: candidate.hocKy,
        maMon: candidate.maMon,
        tenMon: candidate.tenMon,
        nhomTo: candidate.nhomTo,
        studentCount,
        contactsAddedCount,
        scannedByUsername,
        scannedAt: new Date(),
      },
      update: {
        hocKy: candidate.hocKy,
        maMon: candidate.maMon,
        tenMon: candidate.tenMon,
        nhomTo: candidate.nhomTo,
        studentCount,
        contactsAddedCount,
        scannedByUsername,
        scannedAt: new Date(),
      },
    });
  },
  findStudentsByMaSV: async (maSVs: string[]) => {
    if (maSVs.length === 0) return [];
    return prisma.student.findMany({
      where: { maSV: { in: maSVs } },
      select: {
        maSV: true,
        hoLot: true,
        ten: true,
        hoTen: true,
        maLop: true,
        ngaySinh: true,
        soDienThoai: true,
        email1: true,
        email2: true,
      },
    });
  },
  createStudent: async (data) => {
    await prisma.student.create({ data });
  },
  updateStudent: async (maSV, data) => {
    await prisma.student.update({ where: { maSV }, data });
  },
  persistLecturers: async (lecturers) => persistLecturersBatch(lecturers),
  persistRefreshedToken: async ({ extAccountId, username, newToken }) => {
    const tokenUpdateData = {
      token: newToken,
      status: 'CONNECTED',
      lastSyncAt: new Date(),
      syncMessage: 'Đã tự động làm mới token khi quét SĐT & Email từ TKB học kỳ.',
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
            username: { equals: username, mode: 'insensitive' },
            systemKey: 'QLDTTX_PTTC1',
          },
          data: tokenUpdateData,
        });
      }
    } catch (err) {
      console.warn('[syncClassmateContactsForStudentAccount] Failed to persist refreshed token:', err);
    }
  },
  delayMs: (ms: number) => new Promise((resolve) => setTimeout(resolve, ms)),
};

export async function persistClassmatesBatch(
  classmates: NormalizedClassmateContact[],
  deps: ClassmateContactsSyncDeps
): Promise<{
  createdCount: number;
  updatedCount: number;
  phonesFilled: number;
  emailsFilled: number;
  contactsAdded: number;
}> {
  const maSVs = classmates.map((c) => c.maSV);
  const existingRows = await deps.findStudentsByMaSV(maSVs);
  const existingMap = new Map<string, ExistingStudentContactSnapshot>();
  for (const row of existingRows) {
    existingMap.set(row.maSV.toUpperCase(), row);
  }

  let createdCount = 0;
  let updatedCount = 0;
  let phonesFilled = 0;
  let emailsFilled = 0;
  let contactsAdded = 0;

  for (const incoming of classmates) {
    const existing = existingMap.get(incoming.maSV);
    if (!existing) {
      try {
        await deps.createStudent(buildNewStudentCreateData(incoming));
        createdCount++;
        if (incoming.soDienThoai) phonesFilled++;
        if (incoming.email || incoming.email2) emailsFilled++;
        if (incoming.soDienThoai || incoming.email || incoming.email2) contactsAdded++;
        existingMap.set(incoming.maSV, {
          maSV: incoming.maSV,
          hoLot: incoming.hoLot,
          ten: incoming.ten,
          hoTen: incoming.hoTen,
          maLop: incoming.maLop,
          ngaySinh: incoming.ngaySinh,
          soDienThoai: incoming.soDienThoai,
          email1: incoming.email,
          email2: incoming.email2,
        });
        continue;
      } catch (createErr: any) {
        if (createErr?.code !== 'P2002') {
          throw createErr;
        }
        const [refetched] = await deps.findStudentsByMaSV([incoming.maSV]);
        if (!refetched) continue;
        const diff = computeFillOnlyStudentUpdate(refetched, incoming);
        if (diff.hasChanges) {
          await deps.updateStudent(refetched.maSV, diff.data);
          updatedCount++;
          if (diff.phoneFilled) phonesFilled++;
          if (diff.emailFilled) emailsFilled++;
          if (diff.phoneFilled || diff.emailFilled) contactsAdded++;
        }
        continue;
      }
    }

    const diff = computeFillOnlyStudentUpdate(existing, incoming);
    if (diff.hasChanges) {
      await deps.updateStudent(existing.maSV, diff.data);
      updatedCount++;
      if (diff.phoneFilled) phonesFilled++;
      if (diff.emailFilled) emailsFilled++;
      if (diff.phoneFilled || diff.emailFilled) contactsAdded++;
      existingMap.set(incoming.maSV, { ...existing, ...diff.data });
    }
  }

  return { createdCount, updatedCount, phonesFilled, emailsFilled, contactsAdded };
}
