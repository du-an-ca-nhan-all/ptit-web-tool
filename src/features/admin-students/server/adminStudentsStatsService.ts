import type { Prisma } from '@prisma/client';
import { prisma } from '@/src/lib/prisma';
import { checkIsAdmin, checkIsMonitor } from '@/src/lib/auth';
import type { AdminClassOption, AdminStudentsStats } from '../types/adminStudents.types';

const PLACEHOLDER_SET = new Set(['', 'null', 'undefined', 'n/a']);

function hasRealValue(val?: string | null): boolean {
  if (!val) return false;
  return !PLACEHOLDER_SET.has(val.trim().toLowerCase());
}

export function classifyPortalKey(
  systemKey?: string | null,
  systemUrl?: string | null
): 'qldttx' | 'slink' | 'lms' | null {
  const key = (systemKey || '').toUpperCase();
  const url = (systemUrl || '').toLowerCase();
  if (key === 'QLDTTX_PTTC1' || url.includes('qldttx.pttc1.edu.vn')) return 'qldttx';
  if (key === 'SLINK_PTIT' || url.includes('slink.ptit.edu.vn')) return 'slink';
  if (key === 'LMS_PTTC1' || url.includes('lms.pttc1.edu.vn')) return 'lms';
  return null;
}

export interface StatsComputationResult {
  stats: AdminStudentsStats;
  classes: AdminClassOption[];
}

export async function computeAdminStudentsStats(
  where: Prisma.StudentWhereInput,
  activeBatchCode: string | null,
  now: Date = new Date()
): Promise<StatsComputationResult> {
  const rows = await prisma.student.findMany({
    where,
    select: {
      maLop: true,
      trangThai: true,
      gioiTinh: true,
      soDienThoai: true,
      email1: true,
      email2: true,
      soCMND: true,
      qldttxDefaultPwdStatus: true,
      gradeRecord: { select: { id: true } },
      examRecords: {
        where: activeBatchCode ? { batchCode: activeBatchCode } : { id: -1 },
        take: 1,
        select: { id: true },
      },
      user: {
        select: {
          role: true,
          isActive: true,
          passwordHash: true,
          lastLogin: true,
          externalAccounts: {
            select: {
              systemKey: true,
              systemUrl: true,
              status: true,
            },
          },
          telegramConfig: {
            select: {
              isEnabled: true,
            },
          },
          slinkGradeRecord: { select: { id: true } },
          lmsRecord: { select: { id: true } },
        },
      },
    },
  });

  const cutoff7d = now.getTime() - 7 * 24 * 60 * 60 * 1000;
  const cutoff30d = now.getTime() - 30 * 24 * 60 * 60 * 1000;
  const classCounts = new Map<string, number>();

  const stats: AdminStudentsStats = {
    totalStudents: rows.length,
    totalClasses: 0,
    unassignedClassCount: 0,
    byStatus: { DANG_HOC: 0, BAO_LUU: 0, NGHI_HOC: 0, CHUYEN_LOP: 0 },
    byGender: { male: 0, female: 0, other: 0 },
    withAccount: 0,
    withoutAccount: 0,
    activeAccounts: 0,
    lockedAccounts: 0,
    withPassword: 0,
    withoutPassword: 0,
    loggedInEver: 0,
    neverLoggedIn: 0,
    activeLast7Days: 0,
    activeLast30Days: 0,
    byRole: { admin: 0, monitor: 0, studentOnly: 0 },
    withPhone: 0,
    missingPhone: 0,
    withEmail: 0,
    missingEmail: 0,
    withCccd: 0,
    missingCccd: 0,
    portals: {
      qldttx: { connected: 0, error: 0, total: 0 },
      slink: { connected: 0, error: 0, total: 0 },
      lms: { connected: 0, error: 0, total: 0 },
    },
    telegram: { enabled: 0, disabled: 0, none: 0 },
    defaultPassword: {
      usingDefault: 0,
      changed: 0,
      unchecked: 0,
      invalidDob: 0,
      error: 0,
      checkedTotal: 0,
      eligibleWithoutAccount: 0,
    },
    withGrades: 0,
    withLms: 0,
    withExams: 0,
  };

  for (const row of rows) {
    const classCode = (row.maLop || '').trim();
    if (classCode) {
      classCounts.set(classCode, (classCounts.get(classCode) || 0) + 1);
    } else {
      stats.unassignedClassCount += 1;
    }

    const st = (row.trangThai || 'DANG_HOC') as keyof AdminStudentsStats['byStatus'];
    if (st in stats.byStatus) {
      stats.byStatus[st] += 1;
    } else {
      stats.byStatus.DANG_HOC += 1;
    }

    if (row.gioiTinh === 'Nam') {
      stats.byGender.male += 1;
    } else if (row.gioiTinh === 'Nữ') {
      stats.byGender.female += 1;
    } else {
      stats.byGender.other += 1;
    }

    if (hasRealValue(row.soDienThoai)) stats.withPhone += 1;
    else stats.missingPhone += 1;

    if (hasRealValue(row.email1) || hasRealValue(row.email2)) stats.withEmail += 1;
    else stats.missingEmail += 1;

    if (hasRealValue(row.soCMND)) stats.withCccd += 1;
    else stats.missingCccd += 1;

    if (row.examRecords.length > 0) {
      stats.withExams += 1;
    }

    if (row.gradeRecord || row.user?.slinkGradeRecord) {
      stats.withGrades += 1;
    }

    const dpStatus = row.qldttxDefaultPwdStatus || 'UNCHECKED';
    if (dpStatus === 'USING_DEFAULT') {
      stats.defaultPassword.usingDefault += 1;
      stats.defaultPassword.checkedTotal += 1;
    } else if (dpStatus === 'CHANGED') {
      stats.defaultPassword.changed += 1;
      stats.defaultPassword.checkedTotal += 1;
    } else if (dpStatus === 'INVALID_DOB') {
      stats.defaultPassword.invalidDob += 1;
    } else if (dpStatus === 'ERROR') {
      stats.defaultPassword.error += 1;
    } else {
      stats.defaultPassword.unchecked += 1;
    }

    const u = row.user;
    if (!u) {
      stats.withoutAccount += 1;
      stats.defaultPassword.eligibleWithoutAccount += 1;
      stats.withoutPassword += 1;
      stats.neverLoggedIn += 1;
      stats.telegram.none += 1;
      continue;
    }

    stats.withAccount += 1;
    if (u.isActive) stats.activeAccounts += 1;
    else stats.lockedAccounts += 1;

    if (u.passwordHash && u.passwordHash.trim() !== '') stats.withPassword += 1;
    else stats.withoutPassword += 1;

    if (u.lastLogin) {
      stats.loggedInEver += 1;
      const loginMs = u.lastLogin.getTime();
      if (loginMs >= cutoff7d) stats.activeLast7Days += 1;
      if (loginMs >= cutoff30d) stats.activeLast30Days += 1;
    } else {
      stats.neverLoggedIn += 1;
    }

    const isAdm = checkIsAdmin(u.role);
    const isMon = checkIsMonitor(u.role);
    if (isAdm) stats.byRole.admin += 1;
    if (isMon) stats.byRole.monitor += 1;
    if (!isAdm && !isMon) stats.byRole.studentOnly += 1;

    const seenPortals = new Set<'qldttx' | 'slink' | 'lms'>();
    for (const ext of u.externalAccounts) {
      const pKey = classifyPortalKey(ext.systemKey, ext.systemUrl);
      if (!pKey || seenPortals.has(pKey)) continue;
      seenPortals.add(pKey);
      stats.portals[pKey].total += 1;
      if (ext.status === 'CONNECTED') stats.portals[pKey].connected += 1;
      else if (ext.status === 'ERROR') stats.portals[pKey].error += 1;
    }

    if (!u.telegramConfig) {
      stats.telegram.none += 1;
    } else if (u.telegramConfig.isEnabled) {
      stats.telegram.enabled += 1;
    } else {
      stats.telegram.disabled += 1;
    }

    if (u.lmsRecord) stats.withLms += 1;
  }

  const classes: AdminClassOption[] = Array.from(classCounts.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([classCode, count]) => ({ classCode, count }));

  stats.totalClasses = classes.length;

  return { stats, classes };
}
