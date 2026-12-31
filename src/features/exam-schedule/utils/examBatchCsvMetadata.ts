import Papa from 'papaparse';

export interface ExtractedExamBatchOption {
  code: string;
  name: string;
  rowCount: number;
}

export interface ExamBatchCsvMetadataResult {
  batches: ExtractedExamBatchOption[];
  totalRows: number;
  hasMaDotThiColumn: boolean;
  hasTenDotThiColumn: boolean;
}

const MA_DOT_THI_HEADER_KEYS = new Set([
  'madotthi',
  'ma_dot_thi',
  'mã đợt thi',
  'ma dot thi',
]);

const TEN_DOT_THI_HEADER_KEYS = new Set([
  'tendotthi',
  'ten_dot_thi',
  'tên đợt thi',
  'ten dot thi',
]);

function cleanCellText(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value).replace(/\s+/g, ' ').trim().normalize('NFC');
}

function findMatchingHeader(headers: string[], candidates: Set<string>): string | null {
  for (const header of headers) {
    const normalized = cleanCellText(header).toLocaleLowerCase('vi-VN');
    if (candidates.has(normalized)) {
      return header;
    }
  }
  return null;
}

/**
 * Extracts distinct (MaDotThi, TenDotThi) pairs from an exam schedule CSV
 * for auto-filling Create/Edit Exam Batch metadata (does not parse or import exam rows).
 */
export function extractExamBatchMetadataFromCsv(csvText: string): ExamBatchCsvMetadataResult {
  const sanitized = csvText.replace(/^\uFEFF/, '');
  const parsed = Papa.parse<Record<string, unknown>>(sanitized, {
    header: true,
    skipEmptyLines: true,
  });

  const headers = parsed.meta.fields || [];
  const maDotThiCol = findMatchingHeader(headers, MA_DOT_THI_HEADER_KEYS);
  const tenDotThiCol = findMatchingHeader(headers, TEN_DOT_THI_HEADER_KEYS);

  const rows = parsed.data || [];
  const batchMap = new Map<string, ExtractedExamBatchOption>();

  for (const row of rows) {
    const rawCode = maDotThiCol ? cleanCellText(row[maDotThiCol]).toUpperCase() : '';
    const rawName = tenDotThiCol ? cleanCellText(row[tenDotThiCol]) : '';

    if (!rawCode && !rawName) continue;

    const mapKey = rawCode ? `CODE:${rawCode}` : `NAME:${rawName.toLocaleLowerCase('vi-VN')}`;
    const existing = batchMap.get(mapKey);
    if (existing) {
      existing.rowCount += 1;
      if (!existing.name && rawName) {
        existing.name = rawName;
      }
    } else {
      batchMap.set(mapKey, {
        code: rawCode,
        name: rawName,
        rowCount: 1,
      });
    }
  }

  return {
    batches: Array.from(batchMap.values()),
    totalRows: rows.length,
    hasMaDotThiColumn: Boolean(maDotThiCol),
    hasTenDotThiColumn: Boolean(tenDotThiCol),
  };
}
