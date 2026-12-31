import { QldttxAuthExpiredError } from './qldttxServerService';
import { isUsableQldttxToken } from './qldttx-server-service/profileSanitizer';
import {
  dedupeLecturerCandidates,
  extractLecturersFromScheduleItems,
  formatSubjectLabel,
} from '@/src/features/lecturers/server/lecturerSanitizer';
import type { NormalizedLecturerCandidate } from '@/src/features/lecturers/types/lecturer.types';
import {
  DEFAULT_CLASSMATE_CONTACTS_DEPS,
  persistClassmatesBatch,
  type ClassmateContactsItemResultData,
  type ClassmateContactsSyncDeps,
  type CourseGroupCandidate,
  type Job7AuthSource,
} from './classmate-contacts-sync-service/repository';

export type {
  ClassmateContactsItemResultData,
  ClassmateContactsSyncDeps,
  CourseGroupCandidate,
  Job7AuthSource,
  Job7GradeSyncStatus,
  Job7ProfileSyncStatus,
} from './classmate-contacts-sync-service/repository';

// Per-batch in-memory set of claimed `idToHoc` to prevent duplicate scans across
// concurrent worker items (`CONCURRENCY = 2`) and within a single `forceRescan` batch.
const batchClaimedCourseGroups = new Map<string, Set<string>>();

function getOrCreateBatchClaimSet(batchId: string): Set<string> {
  let claimed = batchClaimedCourseGroups.get(batchId);
  if (!claimed) {
    claimed = new Set<string>();
    batchClaimedCourseGroups.set(batchId, claimed);
  }
  return claimed;
}

export function clearBatchCourseGroupClaimCache(batchId: string): void {
  batchClaimedCourseGroups.delete(batchId);
}

export async function syncClassmateContactsForStudentAccount(params: {
  batchId: string;
  username: string;
  extAccountId?: number | null;
  token?: string | null;
  extUsername?: string;
  extPassword?: string;
  forceRescan?: boolean;
  persistToken?: boolean;
  authSource?: Job7AuthSource;
  onEphemeralTokenRefreshed?: (token: string) => void;
  delayBetweenRequestsMs?: number;
  deps?: Partial<ClassmateContactsSyncDeps>;
}): Promise<ClassmateContactsItemResultData> {
  const deps: ClassmateContactsSyncDeps = {
    ...DEFAULT_CLASSMATE_CONTACTS_DEPS,
    ...(params.deps || {}),
  };
  const normalizedUsername = String(params.username || '').trim().toUpperCase();
  const extUsername = params.extUsername?.trim() || normalizedUsername;
  const extPassword = params.extPassword?.trim() || undefined;
  const forceRescan = Boolean(params.forceRescan);
  const requestDelayMs = params.delayBetweenRequestsMs ?? 200;

  let currentToken: string | null = isUsableQldttxToken(params.token) ? params.token!.trim() : null;
  let latestNewToken: string | undefined;

  const trackToken = (newToken?: string) => {
    if (newToken && isUsableQldttxToken(newToken)) {
      currentToken = newToken.trim();
      latestNewToken = newToken.trim();
      params.onEphemeralTokenRefreshed?.(currentToken);
    }
  };

  try {
    // 1. Fetch all available semesters from QLDTTX timetable
    const semData = await deps.fetchSemesters({
      username: extUsername,
      password: extPassword,
      token: currentToken,
    });
    trackToken(semData.newToken);

    const semesters = semData.semesters || [];
    const candidateMap = new Map<string, CourseGroupCandidate>();
    const collectedLecturers: NormalizedLecturerCandidate[] = [];

    // 2. Fetch semester courses across ALL available semesters (FR-004)
    for (const sem of semesters) {
      try {
        const semRes = await deps.fetchSemesterCourses(
          { username: extUsername, password: extPassword, token: currentToken },
          sem.hoc_ky,
          sem.ten_hoc_ky
        );
        trackToken(semRes.newToken);

        // Extract lecturers immediately from already-fetched semester schedule payload (zero extra API calls)
        if (Array.isArray(semRes.rawNhomTo) && semRes.rawNhomTo.length > 0) {
          collectedLecturers.push(...extractLecturersFromScheduleItems(semRes.rawNhomTo));
        }
        if (Array.isArray(semRes.courses) && semRes.courses.length > 0) {
          collectedLecturers.push(...extractLecturersFromScheduleItems(semRes.courses));
        }

        for (const course of semRes.courses || []) {
          const idToHoc = String(course?.id_to_hoc || '').trim();
          if (!idToHoc || candidateMap.has(idToHoc)) continue;
          candidateMap.set(idToHoc, {
            idToHoc,
            hocKy: Number(sem.hoc_ky) || null,
            maMon: course?.ma_mon ? String(course.ma_mon).trim() : null,
            tenMon: course?.ten_mon ? String(course.ten_mon).trim() : null,
            nhomTo: course?.nhom_to ? String(course.nhom_to).trim() : null,
          });
        }
      } catch (semErr) {
        if (semErr instanceof QldttxAuthExpiredError) {
          throw semErr;
        }
        console.warn(
          `[syncClassmateContactsForStudentAccount] Semester ${sem.hoc_ky} warning for ${normalizedUsername}:`,
          semErr
        );
      }

      if (requestDelayMs > 0) {
        await deps.delayMs(Math.min(150, requestDelayMs));
      }
    }

    const candidates = Array.from(candidateMap.values());
    const candidateIds = candidates.map((c) => c.idToHoc);
    const dbScannedSet = forceRescan
      ? new Set<string>()
      : await deps.findScannedGroupIds(candidateIds);
    const claimedSet = getOrCreateBatchClaimSet(params.batchId);

    const summary: ClassmateContactsItemResultData = {
      authSource: params.authSource ?? 'LINKED_QLDTTX',
      passwordChangedDetected: false,
      forceRescan,
      totalSemesters: semesters.length,
      totalCourseGroups: candidates.length,
      scannedGroupsCount: 0,
      skippedGroupsCount: 0,
      emptyGroupsCount: 0,
      failedGroupsCount: 0,
      totalClassmatesSeen: 0,
      createdStudentsCount: 0,
      updatedStudentsCount: 0,
      phonesFilledCount: 0,
      emailsFilledCount: 0,
      lecturersSeenCount: 0,
      createdLecturersCount: 0,
      updatedLecturersCount: 0,
      groupErrors: [],
    };

    // 3. Scan each unscanned course group once
    for (const candidate of candidates) {
      const { idToHoc } = candidate;
      if ((!forceRescan && dbScannedSet.has(idToHoc)) || claimedSet.has(idToHoc)) {
        summary.skippedGroupsCount++;
        continue;
      }

      // Claim before network call to avoid concurrent duplicate scans in the same batch
      claimedSet.add(idToHoc);

      try {
        const fetched = await deps.fetchCourseGroupStudents(
          { username: extUsername, password: extPassword, token: currentToken },
          idToHoc
        );
        trackToken(fetched.newToken);

        if (Array.isArray(fetched.lecturers) && fetched.lecturers.length > 0) {
          const subjectLabel = formatSubjectLabel(candidate.maMon, candidate.tenMon);
          for (const lec of fetched.lecturers) {
            collectedLecturers.push({
              ...lec,
              subjects:
                lec.subjects.length > 0
                  ? lec.subjects
                  : subjectLabel
                    ? [subjectLabel]
                    : [],
            });
          }
        }

        // Empty roster (FR-006): keep intra-batch claim, DO NOT persist ScannedCourseGroup
        if (fetched.students.length === 0) {
          summary.emptyGroupsCount++;
        } else {
          const stats = await persistClassmatesBatch(fetched.students, deps);
          summary.totalClassmatesSeen += fetched.students.length;
          summary.createdStudentsCount += stats.createdCount;
          summary.updatedStudentsCount += stats.updatedCount;
          summary.phonesFilledCount += stats.phonesFilled;
          summary.emailsFilledCount += stats.emailsFilled;

          await deps.markGroupScanned({
            candidate,
            studentCount: fetched.students.length,
            contactsAddedCount: stats.contactsAdded,
            scannedByUsername: normalizedUsername,
          });
          summary.scannedGroupsCount++;
        }
      } catch (groupErr: any) {
        // Release claim on error so another student or subsequent run can retry (FR-006)
        claimedSet.delete(idToHoc);
        if (groupErr instanceof QldttxAuthExpiredError) {
          throw groupErr;
        }
        summary.failedGroupsCount++;
        summary.groupErrors.push({
          idToHoc,
          maMon: candidate.maMon || undefined,
          error: groupErr?.message || 'Lỗi không xác định khi lấy danh sách sinh viên tổ học',
        });
      }

      if (requestDelayMs > 0) {
        await deps.delayMs(requestDelayMs);
      }
    }

    // 4. Fault-isolated lecturer persistence (must NEVER fail student/grade sync — SC-005)
    const uniqueLecturers = dedupeLecturerCandidates(collectedLecturers);
    summary.lecturersSeenCount = uniqueLecturers.length;
    if (uniqueLecturers.length > 0 && deps.persistLecturers) {
      try {
        const lecRes = await deps.persistLecturers(uniqueLecturers);
        summary.createdLecturersCount = lecRes.createdCount;
        summary.updatedLecturersCount = lecRes.updatedCount;
      } catch (lecErr) {
        console.warn(
          `[syncClassmateContactsForStudentAccount] Non-fatal lecturer persist warning for ${normalizedUsername}:`,
          lecErr
        );
      }
    }

    return summary;
  } finally {
    if (latestNewToken && params.persistToken !== false) {
      await deps.persistRefreshedToken({
        extAccountId: params.extAccountId ?? null,
        username: normalizedUsername,
        newToken: latestNewToken,
      });
    }
  }
}
