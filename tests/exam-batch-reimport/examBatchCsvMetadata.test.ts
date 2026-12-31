import test from 'node:test';
import assert from 'node:assert/strict';
import { extractExamBatchMetadataFromCsv } from '@/src/features/exam-schedule/utils/examBatchCsvMetadata';

test('extractExamBatchMetadataFromCsv reads MaDotThi and TenDotThi with BOM stripping and NFC normalization', () => {
  const nfdName = 'Đợt thi HK2 2025-2026'.normalize('NFD');
  const csv = [
    '\uFEFFMaSV,MaMH,MaDotThi,TenDotThi',
    `B22DCCN001,INT1306, 20252_tx , ${nfdName} `,
    'B22DCCN002,INT1332,20252_TX,Đợt thi HK2 2025-2026',
  ].join('\n');

  const res = extractExamBatchMetadataFromCsv(csv);
  assert.equal(res.hasMaDotThiColumn, true);
  assert.equal(res.hasTenDotThiColumn, true);
  assert.equal(res.totalRows, 2);
  assert.equal(res.batches.length, 1);
  assert.deepEqual(res.batches[0], {
    code: '20252_TX',
    name: 'Đợt thi HK2 2025-2026',
    rowCount: 2,
  });
});

test('extractExamBatchMetadataFromCsv supports Vietnamese header aliases, multiple batches, and fills missing TenDotThi from later rows', () => {
  const csv = [
    'MaSV,Mã đợt thi,Tên đợt thi',
    'B22DCCN001,dot1_2026,',
    'B22DCCN002,DOT1_2026,Đợt 1 HK2 2026',
    'B22DCCN003,DOT2_2026,Đợt 2 HK2 2026',
  ].join('\n');

  const res = extractExamBatchMetadataFromCsv(csv);
  assert.equal(res.batches.length, 2);
  assert.deepEqual(res.batches[0], {
    code: 'DOT1_2026',
    name: 'Đợt 1 HK2 2026',
    rowCount: 2,
  });
  assert.deepEqual(res.batches[1], {
    code: 'DOT2_2026',
    name: 'Đợt 2 HK2 2026',
    rowCount: 1,
  });
});

test('extractExamBatchMetadataFromCsv handles missing columns cleanly without throwing', () => {
  const csv = 'MaSV,MaMH,MAPTHI\nB22DCCN001,INT1306,101-A2\n';
  const res = extractExamBatchMetadataFromCsv(csv);
  assert.equal(res.hasMaDotThiColumn, false);
  assert.equal(res.hasTenDotThiColumn, false);
  assert.equal(res.batches.length, 0);
  assert.equal(res.totalRows, 1);
});
