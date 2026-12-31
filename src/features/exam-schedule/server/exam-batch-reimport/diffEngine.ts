import {
  buildExamCompositeKey,
  normalizeCleanText,
  normalizeLowerKeyPart,
  normalizeUpperKeyPart,
} from './keyNormalizer';
import type {
  ExamBatchReimportPreview,
  ExamDiffInsertItem,
  ExamDiffUnchangedItem,
  ExamDiffUpdateItem,
  ExamOperationalRoomWarning,
  ExamScheduleFieldName,
  ExamScheduleSnapshot,
  ExistingEnvelopeConfirmationEntity,
  ExistingExamRecordEntity,
  ExistingExamRoomEntity,
  ParsedExamCsvResult,
} from './types';

export interface ComputePreviewParams {
  batchCode: string;
  batchName: string;
  fileName: string;
  parsedCsv: ParsedExamCsvResult;
  existingRecords: ExistingExamRecordEntity[];
  existingStudentMaSVs: Set<string>;
  existingExamRooms: ExistingExamRoomEntity[];
  existingEnvelopeConfirmations: ExistingEnvelopeConfirmationEntity[];
}

const SNAPSHOT_STRING_FIELDS: Array<Exclude<ExamScheduleFieldName, 'isPostponed'>> = [
  'ngayThi',
  'gioThi',
  'mapThi',
  'nhomThi',
  'soPhutThi',
];

function toScheduleSnapshot(record: {
  ngayThi: string | null;
  gioThi: string | null;
  mapThi: string | null;
  nhomThi: string | null;
  soPhutThi: string | null;
  isPostponed: boolean;
}): ExamScheduleSnapshot {
  return {
    ngayThi: normalizeCleanText(record.ngayThi),
    gioThi: normalizeCleanText(record.gioThi),
    mapThi: normalizeCleanText(record.mapThi),
    nhomThi: normalizeCleanText(record.nhomThi),
    soPhutThi: normalizeCleanText(record.soPhutThi),
    isPostponed: Boolean(record.isPostponed),
  };
}

function detectChangedFields(
  before: ExamScheduleSnapshot,
  after: ExamScheduleSnapshot
): ExamScheduleFieldName[] {
  const changed: ExamScheduleFieldName[] = [];

  for (const field of SNAPSHOT_STRING_FIELDS) {
    const beforeVal = normalizeCleanText(before[field]) || '';
    const afterVal = normalizeCleanText(after[field]) || '';
    if (beforeVal !== afterVal) {
      changed.push(field);
    }
  }

  if (Boolean(before.isPostponed) !== Boolean(after.isPostponed)) {
    changed.push('isPostponed');
  }

  return changed;
}

function matchesRoomSlot(
  slot: { mapThi: string | null; ngayThi: string | null; gioThi: string | null; maMH: string | null; tenMH: string | null },
  target: { room: string | null; date: string | null; time: string | null; maMH: string | null; tenMH: string | null }
): boolean {
  const slotRoom = normalizeUpperKeyPart(slot.mapThi);
  const targetRoom = normalizeUpperKeyPart(target.room);
  if (!slotRoom || !targetRoom || slotRoom !== targetRoom) return false;

  const targetDate = normalizeCleanText(target.date);
  if (targetDate && normalizeCleanText(slot.ngayThi) !== targetDate) return false;

  const targetTime = normalizeCleanText(target.time);
  if (targetTime && normalizeCleanText(slot.gioThi) !== targetTime) return false;

  const targetMaMH = normalizeUpperKeyPart(target.maMH);
  const slotMaMH = normalizeUpperKeyPart(slot.maMH);
  if (targetMaMH && slotMaMH && targetMaMH !== slotMaMH) return false;

  const targetTenMH = normalizeLowerKeyPart(target.tenMH);
  const slotTenMH = normalizeLowerKeyPart(slot.tenMH);
  if (!targetMaMH && targetTenMH && slotTenMH && targetTenMH !== slotTenMH) return false;

  return true;
}

function buildOperationalRoomWarnings(
  updates: ExamDiffUpdateItem[],
  existingExamRooms: ExistingExamRoomEntity[],
  existingEnvelopeConfirmations: ExistingEnvelopeConfirmationEntity[]
): ExamOperationalRoomWarning[] {
  const warningMap = new Map<string, ExamOperationalRoomWarning>();

  for (const update of updates) {
    const scheduleLocationChanged =
      update.changedFields.includes('mapThi') ||
      update.changedFields.includes('ngayThi') ||
      update.changedFields.includes('gioThi');

    if (!scheduleLocationChanged || !update.before.mapThi) continue;

    const slot = {
      mapThi: update.before.mapThi,
      ngayThi: update.before.ngayThi,
      gioThi: update.before.gioThi,
      maMH: update.maMH,
      tenMH: update.tenMH,
    };

    const matchedRoom = existingExamRooms.find((room) =>
      matchesRoomSlot(slot, {
        room: room.mapThi,
        date: room.ngayThi,
        time: room.gioThi,
        maMH: room.maMH,
        tenMH: room.tenMH,
      })
    );

    const matchedEnvelope = existingEnvelopeConfirmations.find((env) =>
      matchesRoomSlot(slot, {
        room: env.room,
        date: env.date,
        time: env.time,
        maMH: env.subjectCode,
        tenMH: env.subject,
      })
    );

    if (!matchedRoom && !matchedEnvelope) continue;

    const warningKey = [
      normalizeUpperKeyPart(update.before.mapThi),
      normalizeCleanText(update.before.ngayThi) || '',
      normalizeCleanText(update.before.gioThi) || '',
      normalizeUpperKeyPart(update.maMH) || normalizeLowerKeyPart(update.tenMH),
    ].join('|');

    const existingWarning = warningMap.get(warningKey);
    if (existingWarning) {
      existingWarning.affectedStudentCount += 1;
    } else {
      warningMap.set(warningKey, {
        mapThi: update.before.mapThi,
        ngayThi: update.before.ngayThi,
        gioThi: update.before.gioThi,
        maMH: update.maMH,
        tenMH: update.tenMH,
        hasCustomPrice: Boolean(matchedRoom || matchedEnvelope?.customPrice),
        customPrice: matchedRoom?.customPrice ?? matchedEnvelope?.customPrice ?? null,
        hasEnvelopeConfirmation: Boolean(matchedEnvelope),
        assignedClass: matchedEnvelope?.assignedClass ?? null,
        affectedStudentCount: 1,
      });
    }
  }

  return Array.from(warningMap.values()).sort((a, b) =>
    `${a.ngayThi || ''}${a.gioThi || ''}${a.mapThi}`.localeCompare(
      `${b.ngayThi || ''}${b.gioThi || ''}${b.mapThi}`
    )
  );
}

export function computeExamBatchReimportPreview({
  batchCode,
  batchName,
  fileName,
  parsedCsv,
  existingRecords,
  existingStudentMaSVs,
  existingExamRooms,
  existingEnvelopeConfirmations,
}: ComputePreviewParams): ExamBatchReimportPreview {
  const cleanBatchCode = normalizeUpperKeyPart(batchCode);
  const existingByKey = new Map<string, ExistingExamRecordEntity[]>();

  for (const record of existingRecords) {
    const key = buildExamCompositeKey({
      maSV: record.maSV,
      maMH: record.maMH,
      tenMH: record.tenMH,
      maHTThi: record.maHTThi,
      nhomHoc: record.nhomHoc,
      toThi: record.toThi,
      maLopMH: record.maLopMH,
    });

    const list = existingByKey.get(key) || [];
    list.push(record);
    existingByKey.set(key, list);
  }

  const claimedExistingIds = new Set<number>();
  const updates: ExamDiffUpdateItem[] = [];
  const inserts: ExamDiffInsertItem[] = [];
  const unchanged: ExamDiffUnchangedItem[] = [];
  let legacyMergeCount = 0;

  for (const row of parsedCsv.uniqueRows) {
    const matchedRecords = (existingByKey.get(row.compositeKey) || []).filter(
      (r) => !claimedExistingIds.has(r.id)
    );

    if (matchedRecords.length > 0) {
      for (const rec of matchedRecords) {
        claimedExistingIds.add(rec.id);
      }

      const sortedMatches = [...matchedRecords].sort((a, b) => {
        const timeDiff = new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        return timeDiff !== 0 ? timeDiff : b.id - a.id;
      });

      const primaryRecord = sortedMatches[0];
      const duplicateRecords = sortedMatches.slice(1);
      const duplicateRecordIdsToMerge = duplicateRecords.map((r) => r.id);
      const duplicateSnapshotsToMerge = duplicateRecords.map((r) => toScheduleSnapshot(r));

      // Preserve manual postponement unless CSV explicitly overrides
      const effectiveIsPostponed = row.hasExplicitPostponed
        ? row.isPostponed
        : sortedMatches.some((r) => r.isPostponed);

      const before = toScheduleSnapshot(primaryRecord);
      const present = parsedCsv.presentMutableFields;
      const after: ExamScheduleSnapshot = {
        ngayThi: present.has('ngayThi') ? row.ngayThi : before.ngayThi,
        gioThi: present.has('gioThi') ? row.gioThi : before.gioThi,
        mapThi: present.has('mapThi') ? row.mapThi : before.mapThi,
        nhomThi: present.has('nhomThi') ? row.nhomThi : before.nhomThi,
        soPhutThi: present.has('soPhutThi') ? row.soPhutThi : before.soPhutThi,
        isPostponed: effectiveIsPostponed,
      };

      const changedFields = detectChangedFields(before, after);
      const identity = {
        compositeKey: row.compositeKey,
        maSV: row.maSV,
        hoTen: row.studentHoTen || primaryRecord.student?.hoTen || null,
        maLop: row.studentMaLop || primaryRecord.student?.maLop || row.maLopMH,
        maMH: row.maMH,
        tenMH: row.tenMH,
        maHTThi: row.maHTThi,
        nhomHoc: row.nhomHoc,
        toThi: row.toThi,
        maLopMH: row.maLopMH,
      };

      if (changedFields.length > 0 || duplicateRecordIdsToMerge.length > 0) {
        if (duplicateRecordIdsToMerge.length > 0) {
          legacyMergeCount += duplicateRecordIdsToMerge.length;
        }
        updates.push({
          ...identity,
          matchedRecordId: primaryRecord.id,
          duplicateRecordIdsToMerge,
          duplicateSnapshotsToMerge,
          changedFields,
          before,
          after,
        });
      } else {
        unchanged.push({
          ...identity,
          matchedRecordId: primaryRecord.id,
          current: before,
        });
      }
    } else {
      inserts.push({
        compositeKey: row.compositeKey,
        maSV: row.maSV,
        hoTen: row.studentHoTen,
        maLop: row.studentMaLop || row.maLopMH,
        maMH: row.maMH,
        tenMH: row.tenMH,
        maHTThi: row.maHTThi,
        nhomHoc: row.nhomHoc,
        toThi: row.toThi,
        maLopMH: row.maLopMH,
        after: {
          ngayThi: row.ngayThi,
          gioThi: row.gioThi,
          mapThi: row.mapThi,
          nhomThi: row.nhomThi,
          soPhutThi: row.soPhutThi,
          isPostponed: row.hasExplicitPostponed ? row.isPostponed : false,
        },
        isNewStudent: !existingStudentMaSVs.has(row.maSV),
      });
    }
  }

  const affectedRooms = buildOperationalRoomWarnings(
    updates,
    existingExamRooms,
    existingEnvelopeConfirmations
  );

  return {
    batchCode: cleanBatchCode,
    batchName,
    fileName,
    summary: {
      totalValidRows: parsedCsv.totalValidRows,
      uniqueRowsAfterDedup: parsedCsv.uniqueRows.length,
      updateCount: updates.length,
      insertCount: inserts.length,
      unchangedCount: unchanged.length,
      csvDuplicateCount: parsedCsv.totalCsvDuplicateRowsSkipped,
      legacyMergeCount,
      affectedRoomWarningCount: affectedRooms.length,
    },
    updates,
    inserts,
    unchanged,
    csvDuplicates: parsedCsv.csvDuplicates,
    affectedRooms,
  };
}
