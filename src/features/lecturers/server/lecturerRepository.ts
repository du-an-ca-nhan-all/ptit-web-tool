import { prisma } from '@/src/lib/prisma';
import { sanitizePhoneNumber } from '@/src/features/external-portal/server/qldttx-server-service/classmateContactsSanitizer';
import {
  buildLecturerDedupeKey,
  dedupeLecturerCandidates,
  extractLecturersFromStoredJson,
  isGarbageCodeOnlyHoTen,
  mergeSubjectLists,
  normalizeVietnameseForSearch,
  parseSubjectsJson,
  sanitizeLecturerCode,
  sanitizeLecturerName,
} from './lecturerSanitizer';
import type {
  LecturerBackfillResult,
  LecturerCleanupGarbageResult,
  LecturerPersistBatchResult,
  LecturerRowDto,
  NormalizedLecturerCandidate,
  UpdateLecturerInput,
} from '../types/lecturer.types';

export interface LecturerDbRecord {
  id: number;
  dedupeKey: string;
  maGV: string | null;
  hoTen: string;
  hoTenNormalized: string;
  soDienThoai: string | null;
  subjectsJson: string;
  ghiChu: string | null;
  isManuallyEdited: boolean;
  lastEditedBy: string | null;
  lastSyncedAt: Date | null;
  updatedAt: Date;
}

export interface LecturerRepoDeps {
  findByMaGV: (maGV: string) => Promise<LecturerDbRecord | null>;
  findByNormalizedName: (hoTenNormalized: string) => Promise<LecturerDbRecord[]>;
  createLecturer: (data: {
    dedupeKey: string;
    maGV: string | null;
    hoTen: string;
    hoTenNormalized: string;
    soDienThoai: string | null;
    subjectsJson: string;
    lastSyncedAt: Date;
  }) => Promise<LecturerDbRecord>;
  updateLecturer: (
    id: number,
    data: Partial<{
      dedupeKey: string;
      maGV: string | null;
      hoTen: string;
      hoTenNormalized: string;
      soDienThoai: string | null;
      subjectsJson: string;
      lastSyncedAt: Date;
    }>
  ) => Promise<LecturerDbRecord>;
}

const DEFAULT_LECTURER_REPO_DEPS: LecturerRepoDeps = {
  findByMaGV: (maGV) => prisma.lecturer.findUnique({ where: { maGV } }),
  findByNormalizedName: (hoTenNormalized) =>
    prisma.lecturer.findMany({ where: { hoTenNormalized } }),
  createLecturer: (data) => prisma.lecturer.create({ data }),
  updateLecturer: (id, data) => prisma.lecturer.update({ where: { id }, data }),
};

export function mapLecturerDbToDto(row: LecturerDbRecord): LecturerRowDto {
  return {
    id: row.id,
    maGV: row.maGV,
    hoTen: row.hoTen,
    soDienThoai: row.soDienThoai,
    subjects: parseSubjectsJson(row.subjectsJson),
    ghiChu: row.ghiChu,
    isManuallyEdited: row.isManuallyEdited,
    lastEditedBy: row.lastEditedBy,
    lastSyncedAt: row.lastSyncedAt ? row.lastSyncedAt.toISOString() : null,
    updatedAt: row.updatedAt.toISOString(),
  };
}

function pickBestMatchingExisting(
  candidates: LecturerDbRecord[],
  incoming: NormalizedLecturerCandidate
): LecturerDbRecord | null {
  if (candidates.length === 0) return null;

  // If incoming has a code, only upgrade a codeless record matching name + (same or empty phone)
  if (incoming.maGV) {
    const codelessMatches = candidates.filter((r) => !r.maGV);
    if (incoming.soDienThoai) {
      const exactPhone = codelessMatches.find((r) => r.soDienThoai === incoming.soDienThoai);
      if (exactPhone) return exactPhone;
    }
    const emptyPhone = codelessMatches.find((r) => !r.soDienThoai);
    if (emptyPhone) return emptyPhone;
    return null;
  }

  // Incoming is codeless: prefer existing record with exact phone match (coded first), else unique name match
  if (incoming.soDienThoai) {
    const exactCoded = candidates.find((r) => r.maGV && r.soDienThoai === incoming.soDienThoai);
    if (exactCoded) return exactCoded;
    const exactAny = candidates.find((r) => r.soDienThoai === incoming.soDienThoai);
    if (exactAny) return exactAny;
  }

  // If there is a single record with empty phone (or single record overall when incoming has no phone)
  const emptyPhoneCoded = candidates.find((r) => r.maGV && !r.soDienThoai);
  if (emptyPhoneCoded) return emptyPhoneCoded;
  const emptyPhoneAny = candidates.find((r) => !r.soDienThoai);
  if (emptyPhoneAny) return emptyPhoneAny;
  if (!incoming.soDienThoai && candidates.length === 1) return candidates[0];

  return null;
}

function computeLecturerSyncUpdate(
  existing: LecturerDbRecord,
  incoming: NormalizedLecturerCandidate,
  now: Date
): {
  data: Partial<{
    dedupeKey: string;
    maGV: string | null;
    hoTen: string;
    hoTenNormalized: string;
    soDienThoai: string | null;
    subjectsJson: string;
    lastSyncedAt: Date;
  }>;
  meaningfulChange: boolean;
} {
  const data: Partial<{
    dedupeKey: string;
    maGV: string | null;
    hoTen: string;
    hoTenNormalized: string;
    soDienThoai: string | null;
    subjectsJson: string;
    lastSyncedAt: Date;
  }> = { lastSyncedAt: now };

  let meaningfulChange = false;

  // 1. Upgrade codeless record when a lecturer code arrives later (Q4)
  if (!existing.maGV && incoming.maGV) {
    data.maGV = incoming.maGV;
    data.dedupeKey = buildLecturerDedupeKey({
      maGV: incoming.maGV,
      hoTenNormalized: existing.hoTenNormalized,
      soDienThoai: existing.soDienThoai,
    });
    meaningfulChange = true;
  }

  // 2. Respect Admin manual edits on hoTen & soDienThoai (Q3, FR-003)
  if (!existing.isManuallyEdited) {
    if (incoming.soDienThoai && incoming.soDienThoai !== existing.soDienThoai) {
      data.soDienThoai = incoming.soDienThoai;
      if (!existing.maGV && !data.maGV) {
        data.dedupeKey = buildLecturerDedupeKey({
          maGV: null,
          hoTenNormalized: existing.hoTenNormalized,
          soDienThoai: incoming.soDienThoai,
        });
      }
      meaningfulChange = true;
    }
    const existingHoTenNfc = existing.hoTen.normalize('NFC');
    const incomingHoTenNfc = incoming.hoTen.normalize('NFC');
    if (
      incomingHoTenNfc &&
      (incomingHoTenNfc.length > existingHoTenNfc.length ||
        (existing.hoTen !== existingHoTenNfc && existingHoTenNfc === incomingHoTenNfc))
    ) {
      data.hoTen = incomingHoTenNfc;
      data.hoTenNormalized = incoming.hoTenNormalized;
      meaningfulChange = true;
    }
  } else if (!existing.soDienThoai && incoming.soDienThoai) {
    // Even if manually edited, fill an empty phone when a valid phone arrives
    data.soDienThoai = incoming.soDienThoai;
    meaningfulChange = true;
  }

  // 3. Always merge newly discovered subjects without losing existing ones
  const existingSubjects = parseSubjectsJson(existing.subjectsJson);
  const { merged, changed } = mergeSubjectLists(existingSubjects, incoming.subjects);
  if (changed) {
    data.subjectsJson = JSON.stringify(merged);
    meaningfulChange = true;
  }

  return { data, meaningfulChange };
}

/**
 * Persists a batch of extracted lecturer candidates with two-tier deduplication,
 * manual-edit protection, and safe concurrent-write (`P2002`) recovery.
 */
export async function persistLecturersBatch(
  rawCandidates: NormalizedLecturerCandidate[],
  deps?: Partial<LecturerRepoDeps>
): Promise<LecturerPersistBatchResult> {
  const d: LecturerRepoDeps = { ...DEFAULT_LECTURER_REPO_DEPS, ...(deps || {}) };
  const deduped = dedupeLecturerCandidates(rawCandidates);
  const now = new Date();

  let createdCount = 0;
  let updatedCount = 0;

  for (const cand of deduped) {
    let existing: LecturerDbRecord | null = null;
    if (cand.maGV) {
      existing = await d.findByMaGV(cand.maGV);
    }
    if (!existing) {
      const sameNameRows = await d.findByNormalizedName(cand.hoTenNormalized);
      existing = pickBestMatchingExisting(sameNameRows, cand);
    }

    if (existing) {
      const { data, meaningfulChange } = computeLecturerSyncUpdate(existing, cand, now);
      try {
        await d.updateLecturer(existing.id, data);
        if (meaningfulChange) updatedCount++;
      } catch (err: any) {
        if (err?.code === 'P2002') {
          // Concurrent update collided on dedupeKey/maGV -> safe ignore
          continue;
        }
        throw err;
      }
      continue;
    }

    const dedupeKey = buildLecturerDedupeKey({
      maGV: cand.maGV,
      hoTenNormalized: cand.hoTenNormalized,
      soDienThoai: cand.soDienThoai,
    });

    try {
      await d.createLecturer({
        dedupeKey,
        maGV: cand.maGV,
        hoTen: cand.hoTen,
        hoTenNormalized: cand.hoTenNormalized,
        soDienThoai: cand.soDienThoai,
        subjectsJson: JSON.stringify(cand.subjects),
        lastSyncedAt: now,
      });
      createdCount++;
    } catch (err: any) {
      if (err?.code === 'P2002') {
        // Concurrent Job 7 worker created same lecturer -> re-read and merge
        const retryExisting =
          (cand.maGV ? await d.findByMaGV(cand.maGV) : null) ||
          pickBestMatchingExisting(await d.findByNormalizedName(cand.hoTenNormalized), cand);
        if (retryExisting) {
          const { data, meaningfulChange } = computeLecturerSyncUpdate(retryExisting, cand, now);
          await d.updateLecturer(retryExisting.id, data).catch(() => undefined);
          if (meaningfulChange) updatedCount++;
        }
        continue;
      }
      throw err;
    }
  }

  return {
    totalSeen: deduped.length,
    createdCount,
    updatedCount,
  };
}

/**
 * Admin on-demand backfill from already-stored StudentTimetableRecord & CourseRegistration records.
 * Executes purely against PostgreSQL (zero external portal requests).
 */
export async function syncLecturersFromStoredTimetables(
  deps?: Partial<LecturerRepoDeps>
): Promise<LecturerBackfillResult> {
  const [timetables, registrations] = await Promise.all([
    prisma.studentTimetableRecord.findMany({ select: { rawData: true } }),
    prisma.courseRegistration.findMany({ select: { data: true } }),
  ]);

  const allCandidates: NormalizedLecturerCandidate[] = [];
  for (const row of timetables) {
    allCandidates.push(...extractLecturersFromStoredJson(row.rawData));
  }
  for (const row of registrations) {
    allCandidates.push(...extractLecturersFromStoredJson(row.data));
  }

  const persisted = await persistLecturersBatch(allCandidates, deps);
  return {
    ...persisted,
    scannedTimetables: timetables.length,
    scannedCourseRegistrations: registrations.length,
  };
}

export interface LecturerCleanupCandidate {
  id: number;
  maGV: string | null;
  hoTen: string;
  soDienThoai: string | null;
  isManuallyEdited: boolean;
}

export interface LecturerCleanupDeps {
  findCandidates: () => Promise<LecturerCleanupCandidate[]>;
  deleteByIds: (ids: number[]) => Promise<number>;
  countRemaining: () => Promise<number>;
}

const DEFAULT_LECTURER_CLEANUP_DEPS: LecturerCleanupDeps = {
  findCandidates: () =>
    prisma.lecturer.findMany({
      where: {
        isManuallyEdited: false,
        maGV: null,
        soDienThoai: null,
      },
      select: {
        id: true,
        maGV: true,
        hoTen: true,
        soDienThoai: true,
        isManuallyEdited: true,
      },
    }),
  deleteByIds: async (ids) => {
    if (ids.length === 0) return 0;
    const res = await prisma.lecturer.deleteMany({
      where: { id: { in: ids } },
    });
    return res.count;
  },
  countRemaining: () => prisma.lecturer.count(),
};

export function isLegacyGarbageLecturerRow(row: LecturerCleanupCandidate): boolean {
  return (
    !row.isManuallyEdited &&
    !row.maGV &&
    !row.soDienThoai &&
    isGarbageCodeOnlyHoTen(row.hoTen)
  );
}

/**
 * Admin-only explicit cleanup of legacy code-only garbage lecturer rows
 * (unedited rows with empty maGV & soDienThoai whose hoTen is a single token with no spaces).
 */
export async function cleanupGarbageLecturers(
  deps?: Partial<LecturerCleanupDeps>
): Promise<LecturerCleanupGarbageResult> {
  const d: LecturerCleanupDeps = { ...DEFAULT_LECTURER_CLEANUP_DEPS, ...(deps || {}) };
  const candidates = await d.findCandidates();
  const garbageIds = candidates.filter(isLegacyGarbageLecturerRow).map((r) => r.id);
  const deletedCount = garbageIds.length > 0 ? await d.deleteByIds(garbageIds) : 0;
  const remainingCount = await d.countRemaining();
  return { deletedCount, remainingCount };
}

export type UpdateLecturerByIdResult =
  | { ok: true; item: LecturerRowDto }
  | { ok: false; status: 400 | 404 | 409; error: string };

/**
 * Admin manual update for a lecturer record (sets isManuallyEdited = true).
 */
export async function updateLecturerById(params: {
  id: number;
  input: UpdateLecturerInput;
  adminUsername: string;
}): Promise<UpdateLecturerByIdResult> {
  const existing = await prisma.lecturer.findUnique({ where: { id: params.id } });
  if (!existing) {
    return { ok: false, status: 404, error: 'Không tìm thấy giảng viên.' };
  }

  const hoTen = sanitizeLecturerName(params.input.hoTen);
  if (!hoTen || hoTen.length < 2 || hoTen.length > 150) {
    return { ok: false, status: 400, error: 'Họ và tên giảng viên không hợp lệ (2–150 ký tự).' };
  }

  let soDienThoai: string | null = null;
  const rawPhone = (params.input.soDienThoai ?? '').trim();
  if (rawPhone.length > 0) {
    const cleanPhone = sanitizePhoneNumber(rawPhone);
    if (!cleanPhone) {
      return {
        ok: false,
        status: 400,
        error: 'Số điện thoại không hợp lệ (cần 8–15 chữ số hợp lệ).',
      };
    }
    soDienThoai = cleanPhone;
  }

  const maGV =
    params.input.maGV === undefined
      ? existing.maGV
      : params.input.maGV === null || params.input.maGV.trim() === ''
        ? null
        : sanitizeLecturerCode(params.input.maGV);

  if (maGV && maGV !== existing.maGV) {
    const conflict = await prisma.lecturer.findUnique({ where: { maGV } });
    if (conflict && conflict.id !== existing.id) {
      return {
        ok: false,
        status: 409,
        error: `Mã giảng viên ${maGV} đã tồn tại cho giảng viên "${conflict.hoTen}".`,
      };
    }
  }

  const ghiChu =
    params.input.ghiChu === undefined
      ? existing.ghiChu
      : params.input.ghiChu === null || params.input.ghiChu.trim() === ''
        ? null
        : params.input.ghiChu.trim().slice(0, 500);

  const hoTenNormalized = normalizeVietnameseForSearch(hoTen);
  let dedupeKey = buildLecturerDedupeKey({ maGV, hoTenNormalized, soDienThoai });

  // Avoid unique dedupeKey collision with another codeless row
  const dupKeyRow = await prisma.lecturer.findUnique({ where: { dedupeKey } });
  if (dupKeyRow && dupKeyRow.id !== existing.id) {
    dedupeKey = `${dedupeKey}#${existing.id}`;
  }

  const updated = await prisma.lecturer.update({
    where: { id: existing.id },
    data: {
      dedupeKey,
      maGV,
      hoTen,
      hoTenNormalized,
      soDienThoai,
      ghiChu,
      isManuallyEdited: true,
      lastEditedBy: params.adminUsername,
    },
  });

  return { ok: true, item: mapLecturerDbToDto(updated) };
}
