/**
 * Pure date-of-birth normalization (ddmmyyyy) & fill-missing-only profile enrichment helpers.
 * Safe to import from both server services and client components (no Node/Prisma dependencies).
 *
 * SECURITY: Callers must NEVER persist, log, return in API responses, or export the derived
 * `password` value from `normalizeDobToDefaultPassword`.
 */

const PLACEHOLDER_STRINGS = new Set([
  'null',
  'undefined',
  'n/a',
  'na',
  'none',
  '-',
  '—',
  '--',
]);

export type DefaultPasswordStatusValue =
  | 'UNCHECKED'
  | 'USING_DEFAULT'
  | 'CHANGED'
  | 'INVALID_DOB'
  | 'ERROR';

export type DobNormalizationResult =
  | {
      valid: true;
      password: string; // Exact 8-digit ddmmyyyy string (ephemeral use only!)
      normalizedDate: string; // DD/MM/YYYY
      reason?: undefined;
    }
  | {
      valid: false;
      password?: undefined;
      normalizedDate?: undefined;
      reason: string;
    };

export const ENRICHABLE_PROFILE_FIELDS = [
  'soDienThoai',
  'email1',
  'email2',
  'soCMND',
  'noiSinh',
  'quocTich',
] as const;

export type EnrichableProfileField = (typeof ENRICHABLE_PROFILE_FIELDS)[number];

export const ENRICHABLE_PROFILE_FIELD_LABELS: Record<EnrichableProfileField, string> = {
  soDienThoai: 'SĐT',
  email1: 'Email chính',
  email2: 'Email phụ',
  soCMND: 'CMND/CCCD',
  noiSinh: 'Nơi sinh',
  quocTich: 'Quốc tịch',
};

function cleanStringValue(value: unknown): string | null {
  if (value === null || value === undefined || typeof value === 'boolean') {
    return null;
  }
  const trimmed = String(value).trim();
  if (!trimmed) return null;
  if (PLACEHOLDER_STRINGS.has(trimmed.toLowerCase())) return null;
  return trimmed;
}

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function getDaysInMonth(year: number, month: number): number {
  switch (month) {
    case 2:
      return isLeapYear(year) ? 29 : 28;
    case 4:
    case 6:
    case 9:
    case 11:
      return 30;
    default:
      return 31;
  }
}

function validateCalendarDate(
  day: number,
  month: number,
  year: number,
  maxYear: number = new Date().getFullYear()
): DobNormalizationResult {
  if (!Number.isInteger(year) || year < 1940 || year > maxYear) {
    return { valid: false, reason: 'Năm sinh không hợp lệ' };
  }
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    return { valid: false, reason: 'Tháng sinh không hợp lệ' };
  }
  const maxDay = getDaysInMonth(year, month);
  if (!Number.isInteger(day) || day < 1 || day > maxDay) {
    return { valid: false, reason: 'Ngày sinh không tồn tại trên lịch' };
  }

  const dd = String(day).padStart(2, '0');
  const mm = String(month).padStart(2, '0');
  const yyyy = String(year).padStart(4, '0');

  return {
    valid: true,
    password: `${dd}${mm}${yyyy}`,
    normalizedDate: `${dd}/${mm}/${yyyy}`,
  };
}

/**
 * Chuẩn hóa chuỗi ngày sinh đa định dạng sang chuỗi mật khẩu mặc định 8 chữ số `ddmmyyyy`.
 * Hỗ trợ: `dd/mm/yyyy`, `d/m/yyyy`, `dd-mm-yyyy`, `d-m-yyyy`, `dd.mm.yyyy`, `yyyy-mm-dd` (có thể kèm `T...`), `yyyy/mm/dd`.
 */
export function normalizeDobToDefaultPassword(
  rawDob: string | null | undefined,
  maxYear?: number
): DobNormalizationResult {
  const cleaned = cleanStringValue(rawDob);
  if (!cleaned) {
    return { valid: false, reason: 'Thiếu thông tin ngày sinh' };
  }

  // Bỏ phần giờ nếu có dạng ISO (vd: 1992-12-31T00:00:00.000Z hoặc 31/12/1992 00:00:00)
  const datePart = cleaned.split(/[T\s]/)[0]?.trim() || '';
  if (!datePart) {
    return { valid: false, reason: 'Định dạng ngày sinh không hợp lệ' };
  }

  // 1. Dạng YYYY-MM-DD hoặc YYYY/MM/DD hoặc YYYY.MM.DD
  const isoMatch = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(datePart);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    return validateCalendarDate(day, month, year, maxYear);
  }

  // 2. Dạng DD/MM/YYYY hoặc D/M/YYYY hoặc DD-MM-YYYY hoặc DD.MM.YYYY
  const dmyMatch = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(datePart);
  if (dmyMatch) {
    const day = Number(dmyMatch[1]);
    const month = Number(dmyMatch[2]);
    const year = Number(dmyMatch[3]);
    return validateCalendarDate(day, month, year, maxYear);
  }

  return { valid: false, reason: 'Ngày sinh không đúng định dạng dd/mm/yyyy' };
}

/**
 * Kiểm tra nhanh ngày sinh có hợp lệ để tạo mật khẩu mặc định `ddmmyyyy` hay không (dùng an toàn ở UI).
 */
export function hasValidDobForDefaultPassword(rawDob: string | null | undefined): boolean {
  return normalizeDobToDefaultPassword(rawDob).valid;
}

export interface StudentEnrichableFieldsSnapshot {
  soDienThoai?: string | null;
  email1?: string | null;
  email2?: string | null;
  soCMND?: string | null;
  noiSinh?: string | null;
  quocTich?: string | null;
}

/**
 * Kiểm tra hồ sơ sinh viên còn thiếu ít nhất 1 trường trong 6 trường được phép bổ sung hay không.
 */
export function hasAnyMissingEnrichableField(
  existing: StudentEnrichableFieldsSnapshot
): boolean {
  return ENRICHABLE_PROFILE_FIELDS.some((field) => cleanStringValue(existing[field]) === null);
}

/**
 * Tính diff bổ sung hồ sơ CHỈ ĐIỀN TRƯỜNG TRỐNG (FR-010, SC-003).
 * Tuyệt đối không ghi đè dữ liệu hợp lệ đã có và không ghi giá trị rỗng/rác.
 */
export function computeMissingProfileEnrichmentDiff(
  existing: StudentEnrichableFieldsSnapshot,
  incoming: StudentEnrichableFieldsSnapshot
): {
  updateData: Partial<Record<EnrichableProfileField, string>>;
  enrichedFields: EnrichableProfileField[];
} {
  const updateData: Partial<Record<EnrichableProfileField, string>> = {};
  const enrichedFields: EnrichableProfileField[] = [];

  for (const field of ENRICHABLE_PROFILE_FIELDS) {
    const currentVal = cleanStringValue(existing[field]);
    if (currentVal !== null) {
      continue; // Giữ nguyên dữ liệu hợp lệ đã có
    }

    const incomingVal = cleanStringValue(incoming[field]);
    if (incomingVal !== null) {
      updateData[field] = incomingVal;
      enrichedFields.push(field);
    }
  }

  return { updateData, enrichedFields };
}

export function normalizeDefaultPasswordStatus(
  status?: string | null
): DefaultPasswordStatusValue {
  if (
    status === 'USING_DEFAULT' ||
    status === 'CHANGED' ||
    status === 'INVALID_DOB' ||
    status === 'ERROR' ||
    status === 'UNCHECKED'
  ) {
    return status;
  }
  return 'UNCHECKED';
}
