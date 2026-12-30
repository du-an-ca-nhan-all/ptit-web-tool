import { prisma } from '@/src/lib/prisma';
import { getUserRoles } from '@/src/lib/auth';
import { cleanProfileString } from '@/src/features/external-portal/server/qldttx-server-service/profileSanitizer';
import { normalizeDefaultPasswordStatus } from '@/src/features/external-portal/utils/defaultPasswordNormalizer';
import { hasValidQldttxLinkForAccounts } from '@/src/features/external-portal/utils/qldttxLinkEligibility';
import type {
  AdminStudentDeleteGuard,
  AdminStudentDetail,
  AdminStudentRow,
  AdminStudentsListResponse,
  PortalConnectionStatus,
  PortalStatusSummary,
} from '../types/adminStudents.types';
import {
  buildAdminStudentsOrderBy,
  buildAdminStudentsWhere,
  hasActiveAdminStudentFilters,
  type ParsedAdminStudentsQuery,
} from './adminStudentsQueryBuilder';
import { classifyPortalKey, computeAdminStudentsStats } from './adminStudentsStatsService';
import { isSameUsername } from './adminAuthGuard';

const EMPTY_PORTAL: PortalStatusSummary = {
  status: 'NONE',
  extUsername: null,
  lastSyncAt: null,
  syncMessage: null,
};

export async function resolveActiveBatchCode(requestedBatchCode?: string): Promise<string | null> {
  if (requestedBatchCode && requestedBatchCode !== 'ALL') {
    const matched = await prisma.examBatch.findFirst({
      where: { code: requestedBatchCode },
      select: { code: true },
    });
    if (matched?.code) return matched.code;
  }
  const active = await prisma.examBatch.findFirst({
    where: { isActive: true },
    orderBy: { createdAt: 'desc' },
    select: { code: true },
  });
  return active?.code || null;
}

function normalizePortalStatus(status?: string | null): PortalConnectionStatus {
  if (status === 'CONNECTED' || status === 'ERROR' || status === 'DISCONNECTED') {
    return status;
  }
  return 'CONNECTED';
}

function buildStudentRowInclude(activeBatchCode: string | null) {
  return {
    gradeRecord: {
      select: {
        gpa4: true,
        gpa10: true,
        creditsAcc: true,
        classification: true,
        lastPulledAt: true,
      },
    },
    examRecords: {
      where: activeBatchCode ? { batchCode: activeBatchCode } : { id: -1 },
      select: { id: true },
    },
    user: {
      select: {
        id: true,
        role: true,
        isActive: true,
        passwordHash: true,
        lastLogin: true,
        createdAt: true,
        externalAccounts: {
          select: {
            systemKey: true,
            systemUrl: true,
            extUsername: true,
            extPassword: true,
            token: true,
            refreshToken: true,
            status: true,
            lastSyncAt: true,
            syncMessage: true,
          },
        },
        telegramConfig: {
          select: {
            isEnabled: true,
            chatId: true,
            botUsername: true,
            lastTestStatus: true,
            lastTestedAt: true,
          },
        },
        slinkGradeRecord: {
          select: {
            gpa4: true,
            gpa10: true,
            creditsAcc: true,
            classification: true,
            lastPulledAt: true,
          },
        },
        lmsRecord: {
          select: {
            totalEnrolled: true,
            totalCompleted: true,
            completedActivities: true,
            dueActivities: true,
            lastPulledAt: true,
          },
        },
        timetableRecord: {
          select: {
            totalSubjects: true,
            lastPulledAt: true,
          },
        },
      },
    },
  } as const;
}

interface CourseRegSummary {
  totalCourses: number;
  totalCredits: number;
}

async function fetchLatestCourseRegMap(maSVList: string[]): Promise<Map<string, CourseRegSummary>> {
  const map = new Map<string, CourseRegSummary>();
  if (maSVList.length === 0) return map;

  const regs = await prisma.courseRegistration.findMany({
    where: { username: { in: maSVList } },
    orderBy: { updatedAt: 'desc' },
    select: {
      username: true,
      totalCourses: true,
      totalCredits: true,
    },
  });

  for (const reg of regs) {
    const key = reg.username.toUpperCase();
    if (!map.has(key)) {
      map.set(key, {
        totalCourses: reg.totalCourses || 0,
        totalCredits: reg.totalCredits || 0,
      });
    }
  }
  return map;
}

export function mapRawStudentToAdminRow(
  s: any,
  courseRegMap: Map<string, CourseRegSummary>
): AdminStudentRow {
  const u = s.user;
  const portals: AdminStudentRow['portals'] = {
    qldttx: { ...EMPTY_PORTAL },
    slink: { ...EMPTY_PORTAL },
    lms: { ...EMPTY_PORTAL },
  };

  if (u?.externalAccounts) {
    for (const ext of u.externalAccounts) {
      const pKey = classifyPortalKey(ext.systemKey, ext.systemUrl);
      if (!pKey) continue;
      if (portals[pKey].status === 'NONE') {
        portals[pKey] = {
          status: normalizePortalStatus(ext.status),
          extUsername: ext.extUsername || null,
          lastSyncAt: ext.lastSyncAt ? ext.lastSyncAt.toISOString() : null,
          syncMessage: ext.syncMessage || null,
        };
      }
    }
  }

  const tg = u?.telegramConfig;
  const telegram: AdminStudentRow['telegram'] = !tg
    ? { status: 'NONE', chatId: null, botUsername: null, lastTestStatus: null, lastTestedAt: null }
    : {
        status: tg.isEnabled ? 'ENABLED' : 'DISABLED',
        chatId: tg.chatId || null,
        botUsername: tg.botUsername || null,
        lastTestStatus: tg.lastTestStatus || null,
        lastTestedAt: tg.lastTestedAt ? tg.lastTestedAt.toISOString() : null,
      };

  const qldtGrade = s.gradeRecord;
  const slinkGrade = u?.slinkGradeRecord;
  let chosenGrade = qldtGrade;
  let gradeSource: 'QLDTTX' | 'SLINK' | null = qldtGrade ? 'QLDTTX' : null;
  if (slinkGrade && !qldtGrade) {
    chosenGrade = slinkGrade;
    gradeSource = 'SLINK';
  } else if (slinkGrade && qldtGrade) {
    const qTime = qldtGrade.lastPulledAt ? qldtGrade.lastPulledAt.getTime() : 0;
    const sTime = slinkGrade.lastPulledAt ? slinkGrade.lastPulledAt.getTime() : 0;
    if (sTime > qTime) {
      chosenGrade = slinkGrade;
      gradeSource = 'SLINK';
    }
  }

  const regSummary = courseRegMap.get(s.maSV.toUpperCase());
  const hoLot = cleanProfileString(s.hoLot) || '';
  const ten = cleanProfileString(s.ten) || '';
  const hoTen = cleanProfileString(s.hoTen) || `${hoLot} ${ten}`.trim() || s.maSV;

  return {
    id: s.id,
    maSV: s.maSV,
    hoLot,
    ten,
    hoTen,
    gioiTinh: cleanProfileString(s.gioiTinh),
    ngaySinh: cleanProfileString(s.ngaySinh),
    noiSinh: cleanProfileString(s.noiSinh),
    quocTich: cleanProfileString(s.quocTich),
    soCMND: cleanProfileString(s.soCMND),
    maLop: cleanProfileString(s.maLop),
    trangThai: s.trangThai || 'DANG_HOC',
    soDienThoai: cleanProfileString(s.soDienThoai),
    email1: cleanProfileString(s.email1),
    email2: cleanProfileString(s.email2),
    ghiChu: cleanProfileString(s.ghiChu),
    createdAt: s.createdAt.toISOString(),
    updatedAt: s.updatedAt.toISOString(),
    account: u
      ? {
          exists: true,
          userId: u.id,
          role: u.role,
          roles: getUserRoles(u.role),
          isActive: Boolean(u.isActive),
          hasPassword: Boolean(u.passwordHash && u.passwordHash.trim() !== ''),
          lastLogin: u.lastLogin ? u.lastLogin.toISOString() : null,
          createdAt: u.createdAt ? u.createdAt.toISOString() : null,
        }
      : {
          exists: false,
          userId: null,
          role: null,
          roles: [],
          isActive: false,
          hasPassword: false,
          lastLogin: null,
          createdAt: null,
        },
    defaultPasswordCheck: {
      status: normalizeDefaultPasswordStatus(s.qldttxDefaultPwdStatus),
      checkedAt: s.qldttxDefaultPwdCheckedAt ? s.qldttxDefaultPwdCheckedAt.toISOString() : null,
      error: cleanProfileString(s.qldttxDefaultPwdError),
      isQldttxLinked: hasValidQldttxLinkForAccounts(u?.externalAccounts),
    },
    portals,
    telegram,
    academic: {
      gpa4: chosenGrade?.gpa4 ?? null,
      gpa10: chosenGrade?.gpa10 ?? null,
      creditsAcc: chosenGrade?.creditsAcc ?? null,
      classification: chosenGrade?.classification ?? null,
      gradeSource,
      gradesLastPulledAt: chosenGrade?.lastPulledAt
        ? chosenGrade.lastPulledAt.toISOString()
        : null,
      lmsEnrolled: u?.lmsRecord?.totalEnrolled ?? null,
      lmsCompleted: u?.lmsRecord?.totalCompleted ?? null,
      lmsCompletedActivities: u?.lmsRecord?.completedActivities ?? null,
      lmsDueActivities: u?.lmsRecord?.dueActivities ?? null,
      lmsLastPulledAt: u?.lmsRecord?.lastPulledAt
        ? u.lmsRecord.lastPulledAt.toISOString()
        : null,
      registeredCoursesCount: regSummary ? regSummary.totalCourses : null,
      registeredCredits: regSummary ? regSummary.totalCredits : null,
      timetableSubjectsCount: u?.timetableRecord?.totalSubjects ?? null,
      examCount: Array.isArray(s.examRecords) ? s.examRecords.length : 0,
    },
  };
}

export async function listAdminStudents(
  parsed: ParsedAdminStudentsQuery
): Promise<AdminStudentsListResponse> {
  const activeBatchCode = await resolveActiveBatchCode(parsed.batchCode);
  const where = buildAdminStudentsWhere(parsed.filters, activeBatchCode);
  const orderBy = buildAdminStudentsOrderBy(parsed.filters.sortBy, parsed.filters.sortDir);
  const activeFilters = hasActiveAdminStudentFilters(parsed.filters);

  const [total, rawStudents, globalResult, filteredResult] = await Promise.all([
    prisma.student.count({ where }),
    prisma.student.findMany({
      where,
      include: buildStudentRowInclude(activeBatchCode),
      orderBy,
      skip: (parsed.page - 1) * parsed.limit,
      take: parsed.limit,
    }),
    computeAdminStudentsStats({}, activeBatchCode),
    activeFilters && parsed.includeFilteredStats
      ? computeAdminStudentsStats(where, activeBatchCode)
      : Promise.resolve(null),
  ]);

  const courseRegMap = await fetchLatestCourseRegMap(rawStudents.map((s) => s.maSV));
  const students = rawStudents.map((s) => mapRawStudentToAdminRow(s, courseRegMap));

  return {
    success: true,
    activeBatchCode,
    students,
    classes: globalResult.classes,
    globalStats: globalResult.stats,
    filteredStats: filteredResult ? filteredResult.stats : null,
    hasActiveFilters: activeFilters,
    pagination: {
      page: parsed.page,
      limit: parsed.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / parsed.limit)),
    },
  };
}

export async function listAllFilteredAdminStudentsForExport(
  parsed: ParsedAdminStudentsQuery
): Promise<{ students: AdminStudentRow[]; activeBatchCode: string | null }> {
  const activeBatchCode = await resolveActiveBatchCode(parsed.batchCode);
  const where = buildAdminStudentsWhere(parsed.filters, activeBatchCode);
  const orderBy = buildAdminStudentsOrderBy(parsed.filters.sortBy, parsed.filters.sortDir);

  const rawStudents = await prisma.student.findMany({
    where,
    include: buildStudentRowInclude(activeBatchCode),
    orderBy,
  });

  const courseRegMap = await fetchLatestCourseRegMap(rawStudents.map((s) => s.maSV));
  return {
    activeBatchCode,
    students: rawStudents.map((s) => mapRawStudentToAdminRow(s, courseRegMap)),
  };
}

export async function computeStudentDeleteGuard(
  maSV: string,
  actorUsername: string
): Promise<AdminStudentDeleteGuard> {
  const cleanMaSV = maSV.trim().toUpperCase();
  const isSelf = isSameUsername(cleanMaSV, actorUsername);

  const [
    examRecords,
    envelopeConfirmations,
    qldtGradeRecord,
    user,
    externalAccounts,
    courseRegistrations,
  ] = await Promise.all([
    prisma.examRecord.count({ where: { maSV: cleanMaSV } }),
    prisma.roomEnvelopeConfirmation.count({
      where: {
        OR: [{ claimedByUsername: cleanMaSV }, { assistantStudentId: cleanMaSV }],
      },
    }),
    prisma.studentGradeRecord.findUnique({
      where: { username: cleanMaSV },
      select: { id: true },
    }),
    prisma.user.findUnique({
      where: { username: cleanMaSV },
      select: {
        id: true,
        telegramConfig: { select: { id: true } },
        slinkGradeRecord: { select: { id: true } },
        timetableRecord: { select: { id: true } },
        lmsRecord: { select: { id: true } },
      },
    }),
    prisma.externalAccount.count({ where: { username: cleanMaSV } }),
    prisma.courseRegistration.count({ where: { username: cleanMaSV } }),
  ]);

  const blockReasons: string[] = [];
  if (isSelf) {
    blockReasons.push('Không thể tự xóa tài khoản quản trị viên đang đăng nhập của chính bạn.');
  }
  if (examRecords > 0) {
    blockReasons.push(
      `Sinh viên đang có ${examRecords} bản ghi lịch thi. Hãy đổi trạng thái sang "Nghỉ học" hoặc khóa tài khoản thay vì xóa vĩnh viễn.`
    );
  }
  if (envelopeConfirmations > 0) {
    blockReasons.push(
      `Sinh viên đang liên quan tới ${envelopeConfirmations} bản ghi phân công/đối soát phong bì. Không thể xóa để bảo toàn dữ liệu quyết toán.`
    );
  }

  return {
    canDelete: blockReasons.length === 0,
    isSelf,
    blockReasons,
    counts: {
      examRecords,
      envelopeConfirmations,
      hasUserAccount: Boolean(user),
      externalAccounts,
      hasTelegram: Boolean(user?.telegramConfig),
      hasGrades: Boolean(qldtGradeRecord || user?.slinkGradeRecord),
      hasTimetable: Boolean(user?.timetableRecord),
      hasLms: Boolean(user?.lmsRecord),
      courseRegistrations,
    },
  };
}

export async function getAdminStudentDetail(
  maSV: string,
  actorUsername: string,
  requestedBatchCode?: string
): Promise<AdminStudentDetail | null> {
  const cleanMaSV = maSV.trim().toUpperCase();
  const activeBatchCode = await resolveActiveBatchCode(requestedBatchCode);

  const student = await prisma.student.findUnique({
    where: { maSV: cleanMaSV },
    include: {
      gradeRecord: {
        select: {
          gpa4: true,
          gpa10: true,
          creditsAcc: true,
          creditsPassed: true,
          creditsReg: true,
          classification: true,
          totalSubjects: true,
          totalPassed: true,
          totalFailed: true,
          totalInProgress: true,
          lastPulledAt: true,
        },
      },
      examRecords: {
        where: activeBatchCode ? { batchCode: activeBatchCode } : { id: -1 },
        orderBy: [{ ngayThi: 'asc' }, { gioThi: 'asc' }],
        select: {
          id: true,
          maMH: true,
          tenMH: true,
          ngayThi: true,
          gioThi: true,
          mapThi: true,
          maHTThi: true,
          isPostponed: true,
        },
      },
      user: {
        select: {
          id: true,
          role: true,
          isActive: true,
          passwordHash: true,
          lastLogin: true,
          createdAt: true,
          externalAccounts: {
            select: {
              id: true,
              systemKey: true,
              systemName: true,
              systemUrl: true,
              extUsername: true,
              extPassword: true,
              token: true,
              refreshToken: true,
              status: true,
              lastSyncAt: true,
              syncMessage: true,
              tokenExpiresAt: true,
              refreshTokenExpiresAt: true,
              lastTokenRefreshedAt: true,
            },
            orderBy: { systemKey: 'asc' },
          },
          telegramConfig: {
            select: {
              isEnabled: true,
              chatId: true,
              threadId: true,
              botUsername: true,
              botFirstName: true,
              notifyExamSchedule: true,
              notifyClassActivity: true,
              notifyQldtAnnouncements: true,
              notifySlinkAnnouncements: true,
              notifyLmsAnnouncements: true,
              notifyClassSchedule: true,
              lastTestedAt: true,
              lastTestStatus: true,
              lastTestError: true,
            },
          },
          slinkGradeRecord: {
            select: {
              gpa4: true,
              gpa10: true,
              creditsAcc: true,
              creditsPassed: true,
              creditsReg: true,
              classification: true,
              maKhoaNganh: true,
              tenKhoaNganh: true,
              totalSubjects: true,
              totalPassed: true,
              totalFailed: true,
              totalInProgress: true,
              lastPulledAt: true,
            },
          },
          lmsRecord: {
            select: {
              totalEnrolled: true,
              totalCompleted: true,
              completedActivities: true,
              dueActivities: true,
              lastPulledAt: true,
            },
          },
          timetableRecord: {
            select: {
              semesterId: true,
              semesterName: true,
              totalSubjects: true,
              totalEvents: true,
              lastPulledAt: true,
            },
          },
        },
      },
    },
  });

  if (!student) return null;

  const [courseReg, recentActivities, deleteGuard] = await Promise.all([
    prisma.courseRegistration.findFirst({
      where: { username: cleanMaSV },
      orderBy: { updatedAt: 'desc' },
      select: {
        classCode: true,
        totalCourses: true,
        totalCredits: true,
        tuitionFee: true,
        lastPulledAt: true,
      },
    }),
    prisma.activityLog.findMany({
      where: {
        OR: [{ username: cleanMaSV }, { targetId: cleanMaSV }],
      },
      orderBy: { createdAt: 'desc' },
      take: 20,
      select: {
        id: true,
        username: true,
        action: true,
        targetType: true,
        targetId: true,
        description: true,
        ipAddress: true,
        createdAt: true,
      },
    }),
    computeStudentDeleteGuard(cleanMaSV, actorUsername),
  ]);

  const courseRegMap = new Map<string, CourseRegSummary>();
  if (courseReg) {
    courseRegMap.set(cleanMaSV, {
      totalCourses: courseReg.totalCourses || 0,
      totalCredits: courseReg.totalCredits || 0,
    });
  }

  const baseRow = mapRawStudentToAdminRow(student, courseRegMap);
  const u = student.user;

  return {
    ...baseRow,
    externalAccountsDetail: (u?.externalAccounts || []).map((ext) => ({
      id: ext.id,
      systemKey: ext.systemKey,
      systemName: ext.systemName,
      systemUrl: ext.systemUrl,
      extUsername: ext.extUsername,
      status: ext.status,
      lastSyncAt: ext.lastSyncAt ? ext.lastSyncAt.toISOString() : null,
      syncMessage: ext.syncMessage || null,
      tokenExpiresAt: ext.tokenExpiresAt ? ext.tokenExpiresAt.toISOString() : null,
      refreshTokenExpiresAt: ext.refreshTokenExpiresAt
        ? ext.refreshTokenExpiresAt.toISOString()
        : null,
      lastTokenRefreshedAt: ext.lastTokenRefreshedAt
        ? ext.lastTokenRefreshedAt.toISOString()
        : null,
    })),
    telegramDetail: u?.telegramConfig
      ? {
          isEnabled: u.telegramConfig.isEnabled,
          chatId: u.telegramConfig.chatId,
          threadId: u.telegramConfig.threadId || null,
          botUsername: u.telegramConfig.botUsername || null,
          botFirstName: u.telegramConfig.botFirstName || null,
          notifyExamSchedule: u.telegramConfig.notifyExamSchedule,
          notifyClassActivity: u.telegramConfig.notifyClassActivity,
          notifyQldtAnnouncements: u.telegramConfig.notifyQldtAnnouncements,
          notifySlinkAnnouncements: u.telegramConfig.notifySlinkAnnouncements,
          notifyLmsAnnouncements: u.telegramConfig.notifyLmsAnnouncements,
          notifyClassSchedule: u.telegramConfig.notifyClassSchedule,
          lastTestedAt: u.telegramConfig.lastTestedAt
            ? u.telegramConfig.lastTestedAt.toISOString()
            : null,
          lastTestStatus: u.telegramConfig.lastTestStatus || null,
          lastTestError: u.telegramConfig.lastTestError || null,
        }
      : null,
    gradesQldt: student.gradeRecord
      ? {
          gpa4: student.gradeRecord.gpa4 ?? null,
          gpa10: student.gradeRecord.gpa10 ?? null,
          creditsAcc: student.gradeRecord.creditsAcc || 0,
          creditsPassed: student.gradeRecord.creditsPassed || 0,
          creditsReg: student.gradeRecord.creditsReg || 0,
          classification: student.gradeRecord.classification || null,
          totalSubjects: student.gradeRecord.totalSubjects || 0,
          totalPassed: student.gradeRecord.totalPassed || 0,
          totalFailed: student.gradeRecord.totalFailed || 0,
          totalInProgress: student.gradeRecord.totalInProgress || 0,
          lastPulledAt: student.gradeRecord.lastPulledAt
            ? student.gradeRecord.lastPulledAt.toISOString()
            : null,
        }
      : null,
    gradesSlink: u?.slinkGradeRecord
      ? {
          gpa4: u.slinkGradeRecord.gpa4 ?? null,
          gpa10: u.slinkGradeRecord.gpa10 ?? null,
          creditsAcc: u.slinkGradeRecord.creditsAcc || 0,
          creditsPassed: u.slinkGradeRecord.creditsPassed || 0,
          creditsReg: u.slinkGradeRecord.creditsReg || 0,
          classification: u.slinkGradeRecord.classification || null,
          maKhoaNganh: u.slinkGradeRecord.maKhoaNganh || null,
          tenKhoaNganh: u.slinkGradeRecord.tenKhoaNganh || null,
          totalSubjects: u.slinkGradeRecord.totalSubjects || 0,
          totalPassed: u.slinkGradeRecord.totalPassed || 0,
          totalFailed: u.slinkGradeRecord.totalFailed || 0,
          totalInProgress: u.slinkGradeRecord.totalInProgress || 0,
          lastPulledAt: u.slinkGradeRecord.lastPulledAt
            ? u.slinkGradeRecord.lastPulledAt.toISOString()
            : null,
        }
      : null,
    timetableDetail: u?.timetableRecord
      ? {
          semesterId: u.timetableRecord.semesterId ?? null,
          semesterName: u.timetableRecord.semesterName || null,
          totalSubjects: u.timetableRecord.totalSubjects || 0,
          totalEvents: u.timetableRecord.totalEvents || 0,
          lastPulledAt: u.timetableRecord.lastPulledAt
            ? u.timetableRecord.lastPulledAt.toISOString()
            : null,
        }
      : null,
    courseRegistrationDetail: courseReg
      ? {
          classCode: courseReg.classCode,
          totalCourses: courseReg.totalCourses || 0,
          totalCredits: courseReg.totalCredits || 0,
          tuitionFee: courseReg.tuitionFee || 0,
          lastPulledAt: courseReg.lastPulledAt
            ? courseReg.lastPulledAt.toISOString()
            : null,
        }
      : null,
    examRecords: student.examRecords,
    recentActivities: recentActivities.map((a) => ({
      ...a,
      createdAt: a.createdAt.toISOString(),
    })),
    deleteGuard,
  };
}
