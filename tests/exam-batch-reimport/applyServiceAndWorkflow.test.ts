import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyExamBatchReimport,
  previewExamBatchReimport,
  type ApplyTransactionPayload,
  type ExamBatchReimportRepoDeps,
} from '@/src/features/exam-schedule/server/exam-batch-reimport/applyService';
import type { ExistingExamRecordEntity } from '@/src/features/exam-schedule/server/exam-batch-reimport/types';

function makeRecord(overrides: Partial<ExistingExamRecordEntity> & { id: number; maSV: string }): ExistingExamRecordEntity {
  return {
    batchCode: '20252_TX',
    nhomThi: '01',
    mapThi: '101-A2',
    maMH: 'INT1306',
    tenMH: 'Cấu trúc dữ liệu',
    maHTThi: 'TN',
    nhomHoc: '01',
    toThi: '01',
    maLopMH: 'D22CQCN01-B',
    ngayThi: '18/07/2026',
    gioThi: '07:30',
    soPhutThi: '60',
    maDotThi: '20252_TX',
    tenDotThi: 'ĐHTX HK2 2025-2026',
    isPostponed: false,
    createdAt: new Date('2026-07-01T00:00:00Z'),
    student: { hoTen: 'Sinh viên mẫu', maLop: 'D22CQCN01-B' },
    ...overrides,
  };
}

function createMockRepo(existingRecords: ExistingExamRecordEntity[]) {
  const capturedTransactions: ApplyTransactionPayload[] = [];

  const deps: ExamBatchReimportRepoDeps = {
    async loadBatchContext() {
      return {
        existingRecords,
        existingStudentMaSVs: new Set(existingRecords.map((r) => r.maSV)),
        existingExamRooms: [],
        existingEnvelopeConfirmations: [],
      };
    },
    async executeApplyTransaction(payload) {
      capturedTransactions.push(payload);
      const resetReminderLogCount = payload.updates.filter(
        (u) => u.changedFields.includes('ngayThi') || u.changedFields.includes('gioThi')
      ).length;
      const mergedLegacyDuplicateCount = payload.updates.reduce(
        (acc, u) => acc + u.duplicateRecordIdsToMerge.length,
        0
      );
      return {
        resetReminderLogCount,
        mergedLegacyDuplicateCount,
        migratedEnvelopeCount: payload.roomsToMigrate.filter((r) => r.newEnvelopeSessionId).length,
        migratedExamRoomCount: payload.roomsToMigrate.filter((r) => r.newExamRoomKey).length,
        resetWaterReminderLogCount: payload.roomsToMigrate.filter((r) => r.dateOrTimeChanged).length,
      };
    },
  };

  return { deps, capturedTransactions };
}

test('previewExamBatchReimport is strictly read-only and triggers zero DB writes', async () => {
  const { deps, capturedTransactions } = createMockRepo([
    makeRecord({ id: 1, maSV: 'B22DCCN001', mapThi: '101-A2' }),
  ]);

  const csv = [
    'MaSV,MAPTHI,MaMH,TenMH,MaHTThi,NhomHoc,To thi,MaLop,NgayThi,GioThi,SoPhutThi',
    'B22DCCN001,205-A2,INT1306,Cấu trúc dữ liệu,TN,01,01,D22CQCN01-B,19/07/2026,09:30,60',
  ].join('\n');

  const preview = await previewExamBatchReimport(deps, {
    batchCode: '20252_TX',
    batchName: 'ĐHTX HK2 2025-2026',
    fileName: 'change.csv',
    csvText: csv,
  });

  assert.equal(preview.summary.updateCount, 1);
  assert.equal(capturedTransactions.length, 0, 'Preview MUST NOT invoke executeApplyTransaction');
});

test('applyExamBatchReimport respects includeInserts=true vs includeInserts=false and targets only affected students', async () => {
  const existing = [
    makeRecord({ id: 1, maSV: 'B22DCCN001', ngayThi: '18/07/2026', gioThi: '07:30', mapThi: '101-A2' }),
    makeRecord({ id: 2, maSV: 'B22DCCN002', ngayThi: '18/07/2026', gioThi: '07:30', mapThi: '101-A2' }),
  ];

  const csv = [
    'MaSV,MAPTHI,MaMH,TenMH,MaHTThi,NhomHoc,To thi,MaLop,NgayThi,GioThi,SoPhutThi',
    // B22DCCN001 changed date + room
    'B22DCCN001,205-A2,INT1306,Cấu trúc dữ liệu,TN,01,01,D22CQCN01-B,20/07/2026,09:30,60',
    // B22DCCN002 unchanged
    'B22DCCN002,101-A2,INT1306,Cấu trúc dữ liệu,TN,01,01,D22CQCN01-B,18/07/2026,07:30,60',
    // B22DCCN003 brand new
    'B22DCCN003,205-A2,INT1306,Cấu trúc dữ liệu,TN,01,01,D22CQCN01-B,20/07/2026,09:30,60',
  ].join('\n');

  // Case 1: includeInserts = false (Update-only)
  const mockUpdateOnly = createMockRepo(existing);
  const resUpdateOnly = await applyExamBatchReimport(mockUpdateOnly.deps, {
    batchCode: '20252_TX',
    batchName: 'ĐHTX HK2 2025-2026',
    fileName: 'change.csv',
    csvText: csv,
    includeInserts: false,
  });

  assert.equal(resUpdateOnly.summary.updatedCount, 1);
  assert.equal(resUpdateOnly.summary.insertedCount, 0);
  assert.equal(resUpdateOnly.summary.unchangedCount, 1);
  assert.equal(resUpdateOnly.summary.skippedUnmatchedCount, 1);
  assert.equal(resUpdateOnly.summary.resetReminderLogCount, 1);
  assert.deepEqual(resUpdateOnly.affectedUsernames, ['B22DCCN001']);
  assert.equal(mockUpdateOnly.capturedTransactions.length, 1);
  assert.equal(mockUpdateOnly.capturedTransactions[0].inserts.length, 0);
  assert.deepEqual(
    mockUpdateOnly.capturedTransactions[0].studentsToUpsert.map((s) => s.maSV),
    ['B22DCCN001']
  );
  // Partial CSV leaves hoLot/gioiTinh null so Student upsert won't clobber existing profile data
  assert.equal(mockUpdateOnly.capturedTransactions[0].studentsToUpsert[0].hoLot, null);
  assert.equal(mockUpdateOnly.capturedTransactions[0].studentsToUpsert[0].gioiTinh, null);

  // Case 2: includeInserts = true (Upsert)
  const mockUpsert = createMockRepo(existing);
  const resUpsert = await applyExamBatchReimport(mockUpsert.deps, {
    batchCode: '20252_TX',
    batchName: 'ĐHTX HK2 2025-2026',
    fileName: 'change.csv',
    csvText: csv,
    includeInserts: true,
  });

  assert.equal(resUpsert.summary.updatedCount, 1);
  assert.equal(resUpsert.summary.insertedCount, 1);
  assert.equal(resUpsert.summary.unchangedCount, 1);
  assert.equal(resUpsert.summary.skippedUnmatchedCount, 0);
  assert.deepEqual(resUpsert.affectedUsernames.sort(), ['B22DCCN001', 'B22DCCN003']);
  assert.equal(mockUpsert.capturedTransactions[0].inserts.length, 1);
});

test('applyExamBatchReimport performs zero DB writes and zero notifications when nothing changes', async () => {
  const { deps, capturedTransactions } = createMockRepo([
    makeRecord({ id: 1, maSV: 'B22DCCN001', ngayThi: '18/07/2026', gioThi: '07:30', mapThi: '101-A2' }),
  ]);

  const csv = [
    'MaSV,NhomThi,MAPTHI,MaMH,TenMH,MaHTThi,NhomHoc,To thi,MaLop,NgayThi,GioThi,SoPhutThi',
    'B22DCCN001,01,101-A2,INT1306,Cấu trúc dữ liệu,TN,01,01,D22CQCN01-B,18/07/2026,07:30,60',
  ].join('\n');

  const res = await applyExamBatchReimport(deps, {
    batchCode: '20252_TX',
    batchName: 'ĐHTX HK2 2025-2026',
    fileName: 'same.csv',
    csvText: csv,
    includeInserts: true,
  });

  assert.equal(res.summary.updatedCount, 0);
  assert.equal(res.summary.insertedCount, 0);
  assert.equal(res.summary.unchangedCount, 1);
  assert.deepEqual(res.affectedUsernames, []);
  assert.equal(capturedTransactions.length, 0, 'No-op apply MUST NOT trigger write transaction');
});

test('preview and apply reject CSV with zero valid MaSV rows cleanly', async () => {
  const { deps } = createMockRepo([]);
  const emptyCsv = 'MaSV,MAPTHI,MaMH\n,101-A2,INT1306\n';

  await assert.rejects(
    () =>
      previewExamBatchReimport(deps, {
        batchCode: '20252_TX',
        batchName: 'ĐHTX HK2 2025-2026',
        fileName: 'empty.csv',
        csvText: emptyCsv,
      }),
    /Không tìm thấy bản ghi thi hợp lệ/
  );
});

test('applyExamBatchReimport passes 1-1 auto-migratable rooms when migrateOperationalRooms=true and skips them when false', async () => {
  const existing = [
    makeRecord({ id: 1, maSV: 'B22DCCN001', ngayThi: '18/07/2026', gioThi: '07:30', mapThi: '101-A2' }),
  ];
  const capturedPayloads: ApplyTransactionPayload[] = [];
  const deps: ExamBatchReimportRepoDeps = {
    async loadBatchContext() {
      return {
        existingRecords: existing,
        existingStudentMaSVs: new Set(['B22DCCN001']),
        existingExamRooms: [
          {
            roomKey: '101-A2|18/07/2026|07:30|Cấu trúc dữ liệu',
            mapThi: '101-A2',
            maMH: 'INT1306',
            tenMH: 'Cấu trúc dữ liệu',
            ngayThi: '18/07/2026',
            gioThi: '07:30',
            batchCode: '20252_TX',
            customPrice: 200000,
          },
        ],
        existingEnvelopeConfirmations: [
          {
            sessionId: '101-A2|18/07/2026|07:30|Cấu trúc dữ liệu',
            batchCode: '20252_TX',
            room: '101-A2',
            date: '18/07/2026',
            time: '07:30',
            subjectCode: 'INT1306',
            subject: 'Cấu trúc dữ liệu',
            assignedClass: 'D22CQCN01-B',
            assistantStudentName: 'Hoàng Văn Hiệp',
            customPrice: null,
          },
        ],
      };
    },
    async executeApplyTransaction(payload) {
      capturedPayloads.push(payload);
      return {
        resetReminderLogCount: 1,
        mergedLegacyDuplicateCount: 0,
        migratedEnvelopeCount: payload.roomsToMigrate.filter((r) => r.newEnvelopeSessionId).length,
        migratedExamRoomCount: payload.roomsToMigrate.filter((r) => r.newExamRoomKey).length,
        resetWaterReminderLogCount: payload.roomsToMigrate.filter((r) => r.dateOrTimeChanged).length,
      };
    },
  };

  const csv = [
    'MaSV,NhomThi,MAPTHI,MaMH,TenMH,MaHTThi,NhomHoc,To thi,MaLop,NgayThi,GioThi,SoPhutThi',
    'B22DCCN001,01,205-A2,INT1306,Cấu trúc dữ liệu,TN,01,01,D22CQCN01-B,20/07/2026,09:30,60',
  ].join('\n');

  const resAuto = await applyExamBatchReimport(deps, {
    batchCode: '20252_TX',
    batchName: 'ĐHTX HK2 2025-2026',
    fileName: 'move.csv',
    csvText: csv,
    includeInserts: true,
    migrateOperationalRooms: true,
  });
  assert.equal(resAuto.summary.migratedEnvelopeCount, 1);
  assert.equal(resAuto.summary.migratedExamRoomCount, 1);
  assert.equal(resAuto.summary.resetWaterReminderLogCount, 1);
  assert.equal(capturedPayloads[0].roomsToMigrate.length, 1);
  assert.equal(
    capturedPayloads[0].roomsToMigrate[0].newEnvelopeSessionId,
    '205-A2|20/07/2026|09:30|Cấu trúc dữ liệu'
  );

  const resManual = await applyExamBatchReimport(deps, {
    batchCode: '20252_TX',
    batchName: 'ĐHTX HK2 2025-2026',
    fileName: 'move.csv',
    csvText: csv,
    includeInserts: true,
    migrateOperationalRooms: false,
  });
  assert.equal(resManual.summary.migratedEnvelopeCount, 0);
  assert.equal(resManual.summary.migratedExamRoomCount, 0);
  assert.equal(capturedPayloads[1].roomsToMigrate.length, 0);
});
