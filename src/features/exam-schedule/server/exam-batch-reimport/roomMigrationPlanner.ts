import {
  normalizeCleanText,
  normalizeLowerKeyPart,
  normalizeUpperKeyPart,
} from './keyNormalizer';
import type {
  ExamDiffUpdateItem,
  ExamOperationalRoomWarning,
  ExistingEnvelopeConfirmationEntity,
  ExistingExamRecordEntity,
  ExistingExamRoomEntity,
} from './types';

function matchesRoomSlot(
  slot: {
    mapThi: string | null;
    ngayThi: string | null;
    gioThi: string | null;
    maMH: string | null;
    tenMH: string | null;
  },
  target: {
    room: string | null;
    date: string | null;
    time: string | null;
    maMH: string | null;
    tenMH: string | null;
  }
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

function buildUpdatedCompositeSessionKey(
  existingKey: string,
  newMapThi: string,
  newNgayThi: string | null,
  newGioThi: string | null,
  fallbackSubject: string | null
): string {
  const parts = existingKey.split('|');
  const subjectPart = parts.length >= 4 ? parts.slice(3).join('|') : fallbackSubject || '';
  return `${newMapThi}|${newNgayThi || ''}|${newGioThi || ''}|${subjectPart}`;
}

interface InternalRoomGroup {
  warningKey: string;
  mapThi: string;
  ngayThi: string | null;
  gioThi: string | null;
  maMH: string | null;
  tenMH: string | null;
  matchedRoom: ExistingExamRoomEntity | null;
  matchedEnvelope: ExistingEnvelopeConfirmationEntity | null;
  movedUpdates: ExamDiffUpdateItem[];
}

export interface BuildOperationalRoomPlanParams {
  updates: ExamDiffUpdateItem[];
  existingRecords: ExistingExamRecordEntity[];
  existingExamRooms: ExistingExamRoomEntity[];
  existingEnvelopeConfirmations: ExistingEnvelopeConfirmationEntity[];
}

/**
 * Evaluates all operational rooms (custom prices & envelope confirmations) affected
 * by date/time/room changes and classifies each into:
 * - AUTO_MIGRATABLE: 100% of students in the old room moved to a single non-conflicting target room/slot
 * - MANUAL_REVIEW: partial move, room split (1->N), merge collision (N->1), or target already occupied
 */
export function buildOperationalRoomWarningsAndMigrations({
  updates,
  existingRecords,
  existingExamRooms,
  existingEnvelopeConfirmations,
}: BuildOperationalRoomPlanParams): ExamOperationalRoomWarning[] {
  const groupMap = new Map<string, InternalRoomGroup>();
  const updateByRecordId = new Map<number, ExamDiffUpdateItem>();
  const deletedDuplicateIds = new Set<number>();

  for (const update of updates) {
    updateByRecordId.set(update.matchedRecordId, update);
    for (const dupId of update.duplicateRecordIdsToMerge) {
      deletedDuplicateIds.add(dupId);
    }
  }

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

    const matchedRoom =
      existingExamRooms.find((room) =>
        matchesRoomSlot(slot, {
          room: room.mapThi,
          date: room.ngayThi,
          time: room.gioThi,
          maMH: room.maMH,
          tenMH: room.tenMH,
        })
      ) || null;

    const matchedEnvelope =
      existingEnvelopeConfirmations.find((env) =>
        matchesRoomSlot(slot, {
          room: env.room,
          date: env.date,
          time: env.time,
          maMH: env.subjectCode,
          tenMH: env.subject,
        })
      ) || null;

    if (!matchedRoom && !matchedEnvelope) continue;

    const warningKey =
      matchedEnvelope?.sessionId ||
      matchedRoom?.roomKey ||
      [
        normalizeUpperKeyPart(update.before.mapThi),
        normalizeCleanText(update.before.ngayThi) || '',
        normalizeCleanText(update.before.gioThi) || '',
        normalizeUpperKeyPart(update.maMH) || normalizeLowerKeyPart(update.tenMH),
      ].join('|');

    const existingGroup = groupMap.get(warningKey);
    if (existingGroup) {
      existingGroup.movedUpdates.push(update);
    } else {
      groupMap.set(warningKey, {
        warningKey,
        mapThi: update.before.mapThi,
        ngayThi: update.before.ngayThi,
        gioThi: update.before.gioThi,
        maMH: update.maMH,
        tenMH: update.tenMH,
        matchedRoom,
        matchedEnvelope,
        movedUpdates: [update],
      });
    }
  }

  const envelopeBySessionId = new Map<string, ExistingEnvelopeConfirmationEntity>();
  for (const env of existingEnvelopeConfirmations) {
    envelopeBySessionId.set(env.sessionId, env);
  }

  const examRoomByKey = new Map<string, ExistingExamRoomEntity>();
  for (const room of existingExamRooms) {
    examRoomByKey.set(room.roomKey, room);
  }

  const results: ExamOperationalRoomWarning[] = [];

  for (const group of groupMap.values()) {
    // Count all active existing ExamRecord rows in this old operational room slot
    const recordsInOldRoom = existingRecords.filter((rec) => {
      if (deletedDuplicateIds.has(rec.id)) return false;
      return matchesRoomSlot(
        {
          mapThi: rec.mapThi,
          ngayThi: rec.ngayThi,
          gioThi: rec.gioThi,
          maMH: rec.maMH,
          tenMH: rec.tenMH,
        },
        {
          room: group.matchedEnvelope?.room || group.matchedRoom?.mapThi || group.mapThi,
          date: group.matchedEnvelope?.date || group.matchedRoom?.ngayThi || group.ngayThi,
          time: group.matchedEnvelope?.time || group.matchedRoom?.gioThi || group.gioThi,
          maMH: group.matchedEnvelope?.subjectCode || group.matchedRoom?.maMH || group.maMH,
          tenMH: group.matchedEnvelope?.subject || group.matchedRoom?.tenMH || group.tenMH,
        }
      );
    });

    const totalStudentsInOldRoom = Math.max(recordsInOldRoom.length, group.movedUpdates.length);
    let remainingInOldRoom = 0;

    for (const rec of recordsInOldRoom) {
      const upd = updateByRecordId.get(rec.id);
      if (!upd) {
        remainingInOldRoom += 1;
        continue;
      }
      const stayedSameSlot =
        normalizeUpperKeyPart(upd.after.mapThi) === normalizeUpperKeyPart(upd.before.mapThi) &&
        (normalizeCleanText(upd.after.ngayThi) || '') === (normalizeCleanText(upd.before.ngayThi) || '') &&
        (normalizeCleanText(upd.after.gioThi) || '') === (normalizeCleanText(upd.before.gioThi) || '');
      if (stayedSameSlot) {
        remainingInOldRoom += 1;
      }
    }

    // Collect distinct target slots among moved students
    const destinationMap = new Map<
      string,
      { mapThi: string; ngayThi: string | null; gioThi: string | null }
    >();
    for (const upd of group.movedUpdates) {
      const targetMapThi = normalizeCleanText(upd.after.mapThi);
      if (!targetMapThi) continue;
      const targetNgayThi = normalizeCleanText(upd.after.ngayThi);
      const targetGioThi = normalizeCleanText(upd.after.gioThi);
      const destKey = `${normalizeUpperKeyPart(targetMapThi)}|${targetNgayThi || ''}|${targetGioThi || ''}`;
      if (!destinationMap.has(destKey)) {
        destinationMap.set(destKey, {
          mapThi: targetMapThi,
          ngayThi: targetNgayThi,
          gioThi: targetGioThi,
        });
      }
    }

    const destinations = Array.from(destinationMap.values());
    let migrationStatus: 'AUTO_MIGRATABLE' | 'MANUAL_REVIEW' = 'MANUAL_REVIEW';
    let migrationBlockedReason: string | null = null;
    let targetMapThi: string | null = destinations.length === 1 ? destinations[0].mapThi : null;
    let targetNgayThi: string | null = destinations.length === 1 ? destinations[0].ngayThi : null;
    let targetGioThi: string | null = destinations.length === 1 ? destinations[0].gioThi : null;
    let oldEnvelopeSessionId: string | null = group.matchedEnvelope?.sessionId ?? null;
    let newEnvelopeSessionId: string | null = null;
    let oldExamRoomKey: string | null = group.matchedRoom?.roomKey ?? null;
    let newExamRoomKey: string | null = null;

    if (remainingInOldRoom > 0) {
      migrationBlockedReason = `Chỉ ${group.movedUpdates.length}/${totalStudentsInOldRoom} SV đổi lịch — phòng cũ vẫn còn ${remainingInOldRoom} SV`;
    } else if (destinations.length > 1) {
      migrationBlockedReason = `Phòng cũ bị tách sang ${destinations.length} phòng/ca thi khác nhau (${destinations
        .map((d) => d.mapThi)
        .join(', ')})`;
    } else if (destinations.length === 0 || !targetMapThi) {
      migrationBlockedReason = 'Không xác định được phòng thi đích hợp lệ';
    } else {
      // Candidate 1-1 migration -> verify zero target key conflicts in DB
      const candidateEnvKey = oldEnvelopeSessionId
        ? buildUpdatedCompositeSessionKey(
            oldEnvelopeSessionId,
            targetMapThi,
            targetNgayThi,
            targetGioThi,
            group.matchedEnvelope?.subject || group.tenMH
          )
        : null;
      const candidateRoomKey = oldExamRoomKey
        ? buildUpdatedCompositeSessionKey(
            oldExamRoomKey,
            targetMapThi,
            targetNgayThi,
            targetGioThi,
            group.matchedRoom?.tenMH || group.tenMH
          )
        : null;

      const conflictingEnvelope =
        candidateEnvKey && candidateEnvKey !== oldEnvelopeSessionId
          ? envelopeBySessionId.get(candidateEnvKey) || null
          : null;
      const conflictingRoom =
        candidateRoomKey && candidateRoomKey !== oldExamRoomKey
          ? examRoomByKey.get(candidateRoomKey) || null
          : null;

      if (conflictingEnvelope) {
        migrationBlockedReason = `Phòng đích ${targetMapThi} (${targetNgayThi || '—'} ${targetGioThi || ''}) đã có lớp ${conflictingEnvelope.assignedClass} xác nhận phong bì`;
      } else if (conflictingRoom) {
        migrationBlockedReason = `Phòng đích ${targetMapThi} (${targetNgayThi || '—'} ${targetGioThi || ''}) đã có cấu hình giá phòng tùy chỉnh`;
      } else {
        migrationStatus = 'AUTO_MIGRATABLE';
        newEnvelopeSessionId = candidateEnvKey;
        newExamRoomKey = candidateRoomKey;
      }
    }

    const dateOrTimeChanged = Boolean(
      targetMapThi &&
        ((normalizeCleanText(group.ngayThi) || '') !== (normalizeCleanText(targetNgayThi) || '') ||
          (normalizeCleanText(group.gioThi) || '') !== (normalizeCleanText(targetGioThi) || ''))
    );

    results.push({
      mapThi: group.mapThi,
      ngayThi: group.ngayThi,
      gioThi: group.gioThi,
      maMH: group.maMH,
      tenMH: group.tenMH,
      hasCustomPrice: Boolean(group.matchedRoom || group.matchedEnvelope?.customPrice),
      customPrice: group.matchedRoom?.customPrice ?? group.matchedEnvelope?.customPrice ?? null,
      hasEnvelopeConfirmation: Boolean(group.matchedEnvelope),
      assignedClass: group.matchedEnvelope?.assignedClass ?? null,
      assistantStudentName: group.matchedEnvelope?.assistantStudentName ?? null,
      affectedStudentCount: group.movedUpdates.length,
      totalStudentsInOldRoom,
      migrationStatus,
      migrationBlockedReason,
      targetMapThi,
      targetNgayThi,
      targetGioThi,
      oldEnvelopeSessionId,
      newEnvelopeSessionId,
      oldExamRoomKey,
      newExamRoomKey,
      dateOrTimeChanged,
    });
  }

  // Final N->1 collision guard: if >=2 AUTO_MIGRATABLE rooms target the exact same newSessionId or newRoomKey,
  // downgrade all colliding rooms to MANUAL_REVIEW to avoid unique key violation or overwriting another class's claim.
  const targetEnvCounts = new Map<string, number>();
  const targetRoomCounts = new Map<string, number>();

  for (const item of results) {
    if (item.migrationStatus !== 'AUTO_MIGRATABLE') continue;
    if (item.newEnvelopeSessionId) {
      targetEnvCounts.set(
        item.newEnvelopeSessionId,
        (targetEnvCounts.get(item.newEnvelopeSessionId) || 0) + 1
      );
    }
    if (item.newExamRoomKey) {
      targetRoomCounts.set(item.newExamRoomKey, (targetRoomCounts.get(item.newExamRoomKey) || 0) + 1);
    }
  }

  for (const item of results) {
    if (item.migrationStatus !== 'AUTO_MIGRATABLE') continue;
    const envCollides =
      item.newEnvelopeSessionId !== null && (targetEnvCounts.get(item.newEnvelopeSessionId) || 0) > 1;
    const roomCollides =
      item.newExamRoomKey !== null && (targetRoomCounts.get(item.newExamRoomKey) || 0) > 1;
    if (envCollides || roomCollides) {
      item.migrationStatus = 'MANUAL_REVIEW';
      item.migrationBlockedReason = `Nhiều phòng cũ cùng gộp vào phòng đích ${item.targetMapThi} (${item.targetNgayThi || '—'} ${item.targetGioThi || ''}) — cần kiểm tra thủ công`;
      item.newEnvelopeSessionId = null;
      item.newExamRoomKey = null;
    }
  }

  return results.sort((a, b) =>
    `${a.ngayThi || ''}${a.gioThi || ''}${a.mapThi}`.localeCompare(
      `${b.ngayThi || ''}${b.gioThi || ''}${b.mapThi}`
    )
  );
}
