import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildExamCompositeKey,
  parseExamBatchCsv,
} from '@/src/features/exam-schedule/server/exam-batch-reimport/keyNormalizer';
import { computeExamBatchReimportPreview } from '@/src/features/exam-schedule/server/exam-batch-reimport/diffEngine';
import type {
  ExistingEnvelopeConfirmationEntity,
  ExistingExamRecordEntity,
  ExistingExamRoomEntity,
} from '@/src/features/exam-schedule/server/exam-batch-reimport/types';

function makeExistingRecord(
  overrides: Partial<ExistingExamRecordEntity> & { id: number; maSV: string }
): ExistingExamRecordEntity {
  return {
    batchCode: '20252_TX',
    nhomThi: '01',
    mapThi: '101-A2',
    maMH: 'INT1306',
    tenMH: 'Cấu trúc dữ liệu và giải thuật',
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
    student: { hoTen: 'Nguyễn Văn An', maLop: 'D22CQCN01-B' },
    ...overrides,
  };
}

test('buildExamCompositeKey normalizes whitespace, casing, Unicode NFC, and blank optional fields without batchCode or maDotThi', () => {
  const keyA = buildExamCompositeKey({
    maSV: ' b22dccn001 ',
    maMH: 'int1306 ',
    tenMH: 'Cấu   trúc dữ liệu',
    maHTThi: ' tn ',
    nhomHoc: '',
    toThi: null,
    maLopMH: ' d22cqcn01-b ',
  });

  // Decomposed Vietnamese diacritics (NFD) should normalize to identical key as NFC
  const keyB = buildExamCompositeKey({
    maSV: 'B22DCCN001',
    maMH: 'INT1306',
    tenMH: 'Cấu trúc dữ liệu'.normalize('NFD'),
    maHTThi: 'TN',
    nhomHoc: '   ',
    toThi: '',
    maLopMH: 'D22CQCN01-B',
  });

  assert.equal(keyA, keyB);
});

test('parseExamBatchCsv always uses configured import batchCode for batchCode & maDotThi (ignoring CSV MaDotThi) and collapses intra-file duplicates keeping last row', () => {
  const csv = [
    'MaSV,HoLotSV,TenSV,PHAI,NgaySinhC,NhomThi,MAPTHI,MaMH,TenMH,MaHTThi,NhomHoc,To thi,MaLop,NgayThi,GioThi,SoPhutThi,MaDotThi,TenDotThi',
    'b22dccn001,Nguyễn Văn,An,Nam,15/05/2004,01,101-A2,INT1306,Cấu trúc dữ liệu,TN,01,01,D22CQCN01-B,18/07/2026,07:30,60,FILE_DOT_A,',
    'B22DCCN001,Nguyễn Văn,An,Nam,15/05/2004,01,205-A2,INT1306,Cấu trúc dữ liệu,TN,01,01,D22CQCN01-B,19/07/2026,09:30,60,FILE_DOT_B,',
    'B22DCCN002,Trần Thị,Bình,Nữ,20/08/2004,02,301-A2,INT1306,Cấu trúc dữ liệu,TN,01,01,D22CQCN01-B,19/07/2026,09:30,60,DOT_CUSTOM,Đợt tùy chỉnh',
  ].join('\n');

  const parsed = parseExamBatchCsv(csv, '20252_TX', 'ĐHTX HK2 2025-2026');
  assert.equal(parsed.totalValidRows, 3);
  assert.equal(parsed.uniqueRows.length, 2);
  assert.equal(parsed.totalCsvDuplicateRowsSkipped, 1);
  assert.equal(parsed.csvDuplicates.length, 1);
  assert.deepEqual(parsed.csvDuplicates[0].rowNumbers, [2, 3]);
  assert.equal(parsed.csvDuplicates[0].keptRowNumber, 3);

  const row1 = parsed.uniqueRows.find((r) => r.maSV === 'B22DCCN001')!;
  assert.equal(row1.mapThi, '205-A2');
  assert.equal(row1.ngayThi, '19/07/2026');
  assert.equal(row1.batchCode, '20252_TX');
  assert.equal(row1.maDotThi, '20252_TX');
  assert.equal(row1.tenDotThi, 'ĐHTX HK2 2025-2026');
  assert.equal(row1.hasExplicitPostponed, false);

  const row2 = parsed.uniqueRows.find((r) => r.maSV === 'B22DCCN002')!;
  assert.equal(row2.batchCode, '20252_TX');
  assert.equal(row2.maDotThi, '20252_TX', 'CSV MaDotThi must be ignored in favor of configured import batchCode');
  assert.equal(row2.tenDotThi, 'ĐHTX HK2 2025-2026', 'CSV TenDotThi must be ignored in favor of configured import batchName');
});

test('computeExamBatchReimportPreview ignores batchCode/maDotThi differences, classifies updates/inserts/unchanged, preserves isPostponed, detects legacy merges & operational room warnings', () => {
  const existingRecords: ExistingExamRecordEntity[] = [
    // 1. Will be updated (date + time + room changed), manually marked isPostponed = true -> must stay true!
    makeExistingRecord({
      id: 101,
      maSV: 'B22DCCN001',
      ngayThi: '18/07/2026',
      gioThi: '07:30',
      mapThi: '101-A2',
      isPostponed: true,
    }),
    // 2. Unchanged schedule record EVEN THOUGH DB maDotThi & tenDotThi differ from CSV -> MUST be unchanged!
    makeExistingRecord({
      id: 102,
      maSV: 'B22DCCN002',
      maDotThi: 'OLD_DB_DOT_CODE',
      tenDotThi: 'ĐHTX đợt 3 2026',
      ngayThi: '18/07/2026',
      gioThi: '07:30',
      mapThi: '101-A2',
      student: { hoTen: 'Trần Thị Bình', maLop: 'D22CQCN01-B' },
    }),
    // 3. DB had different maDotThi, room changed -> matches cleanly and changedFields MUST NOT include maDotThi
    makeExistingRecord({
      id: 103,
      maSV: 'B22DCCN003',
      maDotThi: 'OLD_DB_DOT_3',
      mapThi: '105-A2',
      ngayThi: '18/07/2026',
      gioThi: '13:30',
      student: { hoTen: 'Lê Hoàng Cường', maLop: 'D22CQCN01-B' },
    }),
    // 4 & 5. Legacy duplicate pair sharing the same 7-field key (even with different old maDotThi), older had isPostponed=true
    makeExistingRecord({
      id: 104,
      maSV: 'B22DCCN004',
      maDotThi: 'LEGACY_A',
      mapThi: '101-A2',
      isPostponed: true,
      createdAt: new Date('2026-07-01T00:00:00Z'),
      student: { hoTen: 'Phạm Minh Đức', maLop: 'D22CQCN01-B' },
    }),
    makeExistingRecord({
      id: 105,
      maSV: 'B22DCCN004',
      maDotThi: 'LEGACY_B',
      mapThi: '102-A2',
      isPostponed: false,
      createdAt: new Date('2026-07-02T00:00:00Z'),
      student: { hoTen: 'Phạm Minh Đức', maLop: 'D22CQCN01-B' },
    }),
    // 6. Existing record NOT in CSV -> must remain untouched
    makeExistingRecord({
      id: 106,
      maSV: 'B22DCCN999',
      mapThi: '999-A2',
    }),
  ];

  const existingExamRooms: ExistingExamRoomEntity[] = [
    {
      roomKey: '101-A2|18/07/2026|07:30|Cấu trúc dữ liệu và giải thuật',
      mapThi: '101-A2',
      maMH: 'INT1306',
      tenMH: 'Cấu trúc dữ liệu và giải thuật',
      ngayThi: '18/07/2026',
      gioThi: '07:30',
      batchCode: '20252_TX',
      customPrice: 250000,
    },
  ];

  const existingEnvelopeConfirmations: ExistingEnvelopeConfirmationEntity[] = [
    {
      sessionId: '101-A2|18/07/2026|07:30|Cấu trúc dữ liệu và giải thuật',
      batchCode: '20252_TX',
      room: '101-A2',
      date: '18/07/2026',
      time: '07:30',
      subjectCode: 'INT1306',
      subject: 'Cấu trúc dữ liệu và giải thuật',
      assignedClass: 'D22CQCN01-B',
      customPrice: null,
    },
  ];

  const csv = [
    'MaSV,HoLotSV,TenSV,PHAI,NgaySinhC,NhomThi,MAPTHI,MaMH,TenMH,MaHTThi,NhomHoc,To thi,MaLop,NgayThi,GioThi,SoPhutThi,MaDotThi,TenDotThi',
    // Updated B22DCCN001 (date, time, room changed; no postponement column -> keep true)
    'B22DCCN001,Nguyễn Văn,An,Nam,15/05/2004,01,205-A2,INT1306,Cấu trúc dữ liệu và giải thuật,TN,01,01,D22CQCN01-B,20/07/2026,09:30,60,FILE_DOT_01,ĐHTX HK2 2025-2026',
    // Unchanged B22DCCN002 (different MaDotThi in CSV & DB -> still unchanged!)
    'B22DCCN002,Trần Thị,Bình,Nữ,20/08/2004,01,101-A2,INT1306,Cấu trúc dữ liệu và giải thuật,TN,01,01,D22CQCN01-B,18/07/2026,07:30,60,FILE_DOT_02,ĐHTX HK2 2025-2026',
    // Updated B22DCCN003 (room changed only; different MaDotThi ignored)
    'B22DCCN003,Lê Hoàng,Cường,Nam,10/11/2004,01,208-A2,INT1306,Cấu trúc dữ liệu và giải thuật,TN,01,01,D22CQCN01-B,18/07/2026,13:30,60,FILE_DOT_03,ĐHTX HK2 2025-2026',
    // Legacy duplicate merge B22DCCN004 (2 old rows -> merge to 1, preserving isPostponed=true from id=104)
    'B22DCCN004,Phạm Minh,Đức,Nam,12/12/2004,01,305-A2,INT1306,Cấu trúc dữ liệu và giải thuật,TN,01,01,D22CQCN01-B,21/07/2026,15:00,60,FILE_DOT_04,ĐHTX HK2 2025-2026',
    // Brand new student B22DCCN777 -> insert
    'B22DCCN777,Vũ Thị,Hoa,Nữ,01/01/2004,03,205-A2,INT1306,Cấu trúc dữ liệu và giải thuật,TN,01,01,D22CQCN01-B,20/07/2026,09:30,60,FILE_DOT_NEW,ĐHTX HK2 2025-2026',
  ].join('\n');

  const parsedCsv = parseExamBatchCsv(csv, '20252_TX', 'ĐHTX HK2 2025-2026');
  const preview = computeExamBatchReimportPreview({
    batchCode: '20252_TX',
    batchName: 'ĐHTX HK2 2025-2026',
    fileName: 'reimport.csv',
    parsedCsv,
    existingRecords,
    existingStudentMaSVs: new Set(['B22DCCN001', 'B22DCCN002', 'B22DCCN003', 'B22DCCN004']),
    existingExamRooms,
    existingEnvelopeConfirmations,
  });

  assert.equal(preview.summary.updateCount, 3);
  assert.equal(preview.summary.insertCount, 1);
  assert.equal(preview.summary.unchangedCount, 1);
  assert.equal(preview.summary.legacyMergeCount, 1);
  assert.equal(preview.summary.affectedRoomWarningCount, 1);

  const u1 = preview.updates.find((u) => u.maSV === 'B22DCCN001')!;
  assert.deepEqual(u1.changedFields, ['ngayThi', 'gioThi', 'mapThi']);
  assert.equal(u1.before.mapThi, '101-A2');
  assert.equal(u1.after.mapThi, '205-A2');
  assert.equal(u1.after.isPostponed, true, 'Manual isPostponed must be preserved when CSV lacks column');

  const u3 = preview.updates.find((u) => u.maSV === 'B22DCCN003')!;
  assert.equal(u3.matchedRecordId, 103);
  assert.deepEqual(u3.changedFields, ['mapThi']);

  const u4 = preview.updates.find((u) => u.maSV === 'B22DCCN004')!;
  assert.equal(u4.matchedRecordId, 105);
  assert.deepEqual(u4.duplicateRecordIdsToMerge, [104]);
  assert.equal(u4.after.isPostponed, true, 'Merged legacy duplicate with isPostponed=true must preserve postponement');

  const ins = preview.inserts[0];
  assert.equal(ins.maSV, 'B22DCCN777');
  assert.equal(ins.isNewStudent, true);

  const roomWarn = preview.affectedRooms[0];
  assert.equal(roomWarn.mapThi, '101-A2');
  assert.equal(roomWarn.hasCustomPrice, true);
  assert.equal(roomWarn.customPrice, 250000);
  assert.equal(roomWarn.hasEnvelopeConfirmation, true);
  assert.equal(roomWarn.assignedClass, 'D22CQCN01-B');
  assert.equal(roomWarn.affectedStudentCount, 1);
});

test('explicit isPostponed column in CSV overrides existing postponement state accurately', () => {
  const existingRecords = [
    makeExistingRecord({ id: 201, maSV: 'B22DCCN001', isPostponed: true }),
    makeExistingRecord({ id: 202, maSV: 'B22DCCN002', isPostponed: false }),
  ];

  const csv = [
    'MaSV,NhomThi,MAPTHI,MaMH,TenMH,MaHTThi,NhomHoc,To thi,MaLop,NgayThi,GioThi,SoPhutThi,isPostponed',
    'B22DCCN001,01,101-A2,INT1306,Cấu trúc dữ liệu và giải thuật,TN,01,01,D22CQCN01-B,18/07/2026,07:30,60,false',
    'B22DCCN002,01,101-A2,INT1306,Cấu trúc dữ liệu và giải thuật,TN,01,01,D22CQCN01-B,18/07/2026,07:30,60,true',
  ].join('\n');

  const parsedCsv = parseExamBatchCsv(csv, '20252_TX', 'ĐHTX HK2 2025-2026');
  const preview = computeExamBatchReimportPreview({
    batchCode: '20252_TX',
    batchName: 'ĐHTX HK2 2025-2026',
    fileName: 'postpone.csv',
    parsedCsv,
    existingRecords,
    existingStudentMaSVs: new Set(['B22DCCN001', 'B22DCCN002']),
    existingExamRooms: [],
    existingEnvelopeConfirmations: [],
  });

  assert.equal(preview.summary.updateCount, 2);
  assert.equal(preview.updates.find((u) => u.maSV === 'B22DCCN001')!.after.isPostponed, false);
  assert.equal(preview.updates.find((u) => u.maSV === 'B22DCCN002')!.after.isPostponed, true);
});
