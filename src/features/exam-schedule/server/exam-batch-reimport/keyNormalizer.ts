import Papa from 'papaparse';
import type {
  ExamCompositeKeyFields,
  ExamCsvDuplicateWarning,
  ParsedExamCsvResult,
  ParsedExamCsvRow,
  ParsedStudentRow,
} from './types';

const KEY_SEPARATOR = '\x1f';

const POSTPONED_HEADER_KEYS = new Set([
  'ispostponed',
  'hoanthi',
  'khongthi',
  'hoãn thi',
  'hoan thi',
]);

const MUTABLE_FIELD_HEADER_MAP: Record<
  'ngayThi' | 'gioThi' | 'mapThi' | 'nhomThi' | 'soPhutThi',
  Set<string>
> = {
  ngayThi: new Set(['ngaythi', 'ngày thi']),
  gioThi: new Set(['giothi', 'giờ thi']),
  mapThi: new Set(['mapthi', 'phòng thi', 'phongthi']),
  nhomThi: new Set(['nhomthi', 'nhóm thi']),
  soPhutThi: new Set(['sophutthi', 'số phút thi', 'thời lượng']),
};

const TRUE_BOOLEAN_VALUES = new Set(['true', '1', 'yes', 'y', 'có', 'co', 'x']);
const FALSE_BOOLEAN_VALUES = new Set(['false', '0', 'no', 'n', 'không', 'khong']);

export function normalizeCleanText(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const cleaned = String(value).replace(/\s+/g, ' ').trim().normalize('NFC');
  return cleaned.length > 0 ? cleaned : null;
}

export function normalizeUpperKeyPart(value: unknown): string {
  const cleaned = normalizeCleanText(value);
  return cleaned ? cleaned.toUpperCase() : '';
}

export function normalizeLowerKeyPart(value: unknown): string {
  const cleaned = normalizeCleanText(value);
  return cleaned ? cleaned.toLocaleLowerCase('vi-VN') : '';
}

/**
 * Builds the composite identity key within the configured import batch.
 * Intentionally excludes batchCode and maDotThi because the configured import
 * batch code is authoritative and may differ from any MaDotThi column in the CSV.
 */
export function buildExamCompositeKey(fields: ExamCompositeKeyFields): string {
  return [
    normalizeUpperKeyPart(fields.maSV),
    normalizeUpperKeyPart(fields.maMH),
    normalizeLowerKeyPart(fields.tenMH),
    normalizeUpperKeyPart(fields.maHTThi),
    normalizeUpperKeyPart(fields.nhomHoc),
    normalizeUpperKeyPart(fields.toThi),
    normalizeUpperKeyPart(fields.maLopMH),
  ].join(KEY_SEPARATOR);
}

function getRowCell(row: Record<string, unknown>, candidates: string[]): unknown {
  for (const key of candidates) {
    if (Object.prototype.hasOwnProperty.call(row, key) && row[key] !== undefined) {
      return row[key];
    }
  }
  return undefined;
}

function parseExplicitPostponed(
  row: Record<string, unknown>,
  postponedColumnNames: string[]
): { hasExplicitPostponed: boolean; isPostponed: boolean } {
  for (const colName of postponedColumnNames) {
    const raw = row[colName];
    if (raw === true || raw === false) {
      return { hasExplicitPostponed: true, isPostponed: raw };
    }
    const text = normalizeCleanText(raw);
    if (!text) continue;
    const lowered = text.toLocaleLowerCase('vi-VN');
    if (TRUE_BOOLEAN_VALUES.has(lowered)) {
      return { hasExplicitPostponed: true, isPostponed: true };
    }
    if (FALSE_BOOLEAN_VALUES.has(lowered)) {
      return { hasExplicitPostponed: true, isPostponed: false };
    }
  }
  return { hasExplicitPostponed: false, isPostponed: false };
}

export function parseExamBatchCsv(
  csvText: string,
  batchCode: string,
  batchName: string
): ParsedExamCsvResult {
  const cleanBatchCode = normalizeUpperKeyPart(batchCode);
  const cleanBatchName = normalizeCleanText(batchName) || cleanBatchCode;
  const sanitizedText = csvText.replace(/^\uFEFF/, '');

  const parsed = Papa.parse<Record<string, unknown>>(sanitizedText, {
    header: true,
    skipEmptyLines: true,
  });

  const headers = parsed.meta.fields || [];
  const normalizedHeaderSet = new Set(headers.map((h) => h.trim().toLocaleLowerCase('vi-VN')));
  const presentMutableFields = new Set<
    'ngayThi' | 'gioThi' | 'mapThi' | 'nhomThi' | 'soPhutThi'
  >();
  (
    Object.keys(MUTABLE_FIELD_HEADER_MAP) as Array<
      'ngayThi' | 'gioThi' | 'mapThi' | 'nhomThi' | 'soPhutThi'
    >
  ).forEach((field) => {
    for (const candidate of MUTABLE_FIELD_HEADER_MAP[field]) {
      if (normalizedHeaderSet.has(candidate)) {
        presentMutableFields.add(field);
        break;
      }
    }
  });

  const postponedColumnNames = headers.filter((header) =>
    POSTPONED_HEADER_KEYS.has(header.trim().toLocaleLowerCase('vi-VN'))
  );

  const rawRows = parsed.data || [];
  const indexedValidRows: Array<{ row: Record<string, unknown>; rowNumber: number }> = [];

  rawRows.forEach((row, idx) => {
    const maSV = normalizeUpperKeyPart(getRowCell(row, ['MaSV', 'maSV', 'MASV']));
    if (maSV) {
      indexedValidRows.push({ row, rowNumber: idx + 2 });
    }
  });

  // Extract main class per student (preserving existing priority for standard class codes)
  const studentMainClassMap = new Map<string, string>();
  for (const { row } of indexedValidRows) {
    const maSV = normalizeUpperKeyPart(getRowCell(row, ['MaSV', 'maSV', 'MASV']));
    const rawMaLop = normalizeCleanText(getRowCell(row, ['MaLop', 'maLop', 'MALOP']));
    if (maSV && rawMaLop && !rawMaLop.includes(',')) {
      const isStandard = /^[DC]\d{2}/i.test(rawMaLop);
      if (isStandard || !studentMainClassMap.has(maSV)) {
        studentMainClassMap.set(maSV, rawMaLop);
      }
    }
  }

  const studentMap = new Map<string, ParsedStudentRow>();
  const rowByCompositeKey = new Map<string, ParsedExamCsvRow>();
  const rowNumbersByKey = new Map<string, number[]>();

  for (const { row, rowNumber } of indexedValidRows) {
    const maSV = normalizeUpperKeyPart(getRowCell(row, ['MaSV', 'maSV', 'MASV']));
    const rawMaLop = normalizeCleanText(getRowCell(row, ['MaLop', 'maLop', 'MALOP']));
    const resolvedMaLop = studentMainClassMap.get(maSV) || rawMaLop;

    const hoLot = normalizeCleanText(getRowCell(row, ['HoLotSV', 'hoLot', 'HoLot']));
    const ten = normalizeCleanText(getRowCell(row, ['TenSV', 'ten', 'Ten']));
    const hoTen = normalizeCleanText([hoLot, ten].filter(Boolean).join(' '));

    if (!studentMap.has(maSV)) {
      const gioiTinh = normalizeCleanText(getRowCell(row, ['PHAI', 'GioiTinh', 'gioiTinh']));
      const ngaySinh = normalizeCleanText(getRowCell(row, ['NgaySinhC', 'NgaySinh', 'ngaySinh']));
      studentMap.set(maSV, {
        maSV,
        hoLot,
        ten,
        hoTen,
        gioiTinh,
        ngaySinh,
        maLop: resolvedMaLop,
        trangThai: 'DANG_HOC',
      });
    }

    const maMH = normalizeCleanText(getRowCell(row, ['MaMH', 'maMH', 'MAMH']));
    const tenMH = normalizeCleanText(getRowCell(row, ['TenMH', 'tenMH', 'TENMH']));
    const maHTThi = normalizeCleanText(getRowCell(row, ['MaHTThi', 'maHTThi', 'MAHTTHI']));
    const nhomHoc = normalizeCleanText(getRowCell(row, ['NhomHoc', 'nhomHoc', 'NHOMHOC']));
    const toThi = normalizeCleanText(getRowCell(row, ['To thi', 'ToThi', 'toThi', 'Tổ thi']));
    const maLopMH = rawMaLop;
    // Always use the batch code configured by the import; ignore MaDotThi from the CSV file
    const maDotThi = cleanBatchCode;

    const ngayThi = normalizeCleanText(getRowCell(row, ['NgayThi', 'ngayThi', 'NGAYTHI']));
    const gioThi = normalizeCleanText(getRowCell(row, ['GioThi', 'gioThi', 'GIOTHI']));
    const mapThi = normalizeCleanText(getRowCell(row, ['MAPTHI', 'MapThi', 'mapThi', 'Phòng thi']));
    const nhomThi = normalizeCleanText(getRowCell(row, ['NhomThi', 'nhomThi', 'NHOMTHI']));
    const soPhutThi = normalizeCleanText(getRowCell(row, ['SoPhutThi', 'soPhutThi', 'SOPHUTTHI']));
    // Always use configured import batch name; ignore TenDotThi from CSV
    const tenDotThi = cleanBatchName;

    const { hasExplicitPostponed, isPostponed } = parseExplicitPostponed(row, postponedColumnNames);

    const compositeKey = buildExamCompositeKey({
      maSV,
      maMH,
      tenMH,
      maHTThi,
      nhomHoc,
      toThi,
      maLopMH,
    });

    const parsedRow: ParsedExamCsvRow = {
      rowNumber,
      compositeKey,
      maSV,
      batchCode: cleanBatchCode,
      maMH,
      tenMH,
      maHTThi,
      nhomHoc,
      toThi,
      maLopMH,
      maDotThi,
      ngayThi,
      gioThi,
      mapThi,
      nhomThi,
      soPhutThi,
      tenDotThi,
      isPostponed,
      hasExplicitPostponed,
      studentHoTen: hoTen || studentMap.get(maSV)?.hoTen || null,
      studentMaLop: resolvedMaLop,
    };

    const existingRowNums = rowNumbersByKey.get(compositeKey) || [];
    existingRowNums.push(rowNumber);
    rowNumbersByKey.set(compositeKey, existingRowNums);

    // Deterministic intra-file deduplication: keep the latest valid row in the CSV
    rowByCompositeKey.set(compositeKey, parsedRow);
  }

  const csvDuplicates: ExamCsvDuplicateWarning[] = [];
  let totalCsvDuplicateRowsSkipped = 0;

  for (const [compositeKey, rowNumbers] of rowNumbersByKey.entries()) {
    if (rowNumbers.length > 1) {
      const kept = rowByCompositeKey.get(compositeKey)!;
      const skippedCount = rowNumbers.length - 1;
      totalCsvDuplicateRowsSkipped += skippedCount;
      csvDuplicates.push({
        compositeKey,
        maSV: kept.maSV,
        maMH: kept.maMH,
        tenMH: kept.tenMH,
        rowNumbers,
        keptRowNumber: kept.rowNumber,
        skippedCount,
      });
    }
  }

  return {
    totalValidRows: indexedValidRows.length,
    uniqueRows: Array.from(rowByCompositeKey.values()),
    studentMap,
    csvDuplicates,
    totalCsvDuplicateRowsSkipped,
    presentMutableFields,
  };
}
