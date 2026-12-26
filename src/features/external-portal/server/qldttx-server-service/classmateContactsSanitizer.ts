/**
 * Pure sanitization, validation, normalization, and fill-only merge helpers
 * for student contacts collected from QLDTTX course groups (w-locdssinhvientheotohoc).
 */

import { cleanProfileString } from './profileSanitizer';

const BASIC_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export interface NormalizedClassmateContact {
  maSV: string;
  hoLot: string | null;
  ten: string | null;
  hoTen: string | null;
  maLop: string | null;
  ngaySinh: string | null;
  soDienThoai: string | null;
  email: string | null;
  email2: string | null;
}

export interface ExistingStudentContactSnapshot {
  maSV: string;
  hoLot?: string | null;
  ten?: string | null;
  hoTen?: string | null;
  maLop?: string | null;
  ngaySinh?: string | null;
  soDienThoai?: string | null;
  email1?: string | null;
  email2?: string | null;
}

export interface FillOnlyStudentUpdateResult {
  data: {
    hoLot?: string;
    ten?: string;
    hoTen?: string;
    maLop?: string;
    ngaySinh?: string;
    soDienThoai?: string;
    email1?: string;
    email2?: string;
  };
  hasChanges: boolean;
  phoneFilled: boolean;
  emailFilled: boolean;
}

/**
 * Cleans and validates a phone number string.
 * Strips whitespace and common separators, normalizes +84 prefix to 0,
 * and rejects placeholders or strings that do not contain 8..15 digits.
 */
export function sanitizePhoneNumber(raw: unknown): string | null {
  const cleaned = cleanProfileString(raw);
  if (!cleaned) {
    return null;
  }

  let compact = cleaned.replace(/[\s.\-()]/g, '');
  if (!compact) {
    return null;
  }

  if (/^\+84\d{8,10}$/.test(compact)) {
    compact = `0${compact.slice(3)}`;
  }

  if (!/^\+?\d{8,15}$/.test(compact)) {
    return null;
  }

  return compact;
}

/**
 * Cleans, lowercases, and validates an email address string.
 */
export function sanitizeEmail(raw: unknown): string | null {
  const cleaned = cleanProfileString(raw);
  if (!cleaned) {
    return null;
  }

  const normalized = cleaned.toLowerCase();
  if (!BASIC_EMAIL_REGEX.test(normalized)) {
    return null;
  }

  return normalized;
}

function pickFirstClean(obj: Record<string, any>, keys: string[]): string | null {
  for (const key of keys) {
    if (obj && Object.prototype.hasOwnProperty.call(obj, key)) {
      const value = cleanProfileString(obj[key]);
      if (value !== null) {
        return value;
      }
    }
  }
  return null;
}

function pickFirstPhone(obj: Record<string, any>, keys: string[]): string | null {
  for (const key of keys) {
    if (obj && Object.prototype.hasOwnProperty.call(obj, key)) {
      const phone = sanitizePhoneNumber(obj[key]);
      if (phone !== null) {
        return phone;
      }
    }
  }
  return null;
}

function pickFirstEmail(obj: Record<string, any>, keys: string[]): string | null {
  for (const key of keys) {
    if (obj && Object.prototype.hasOwnProperty.call(obj, key)) {
      const email = sanitizeEmail(obj[key]);
      if (email !== null) {
        return email;
      }
    }
  }
  return null;
}

/**
 * Normalizes a raw student entry from QLDTTX `ds_sinh_vien` into a clean contact record.
 */
export function normalizeClassmateRecord(
  raw: Record<string, any> | null | undefined
): NormalizedClassmateContact | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return null;
  }

  const rawMaSV = pickFirstClean(raw, ['ma_sinh_vien', 'ma_sv', 'masv', 'maSV']);
  if (!rawMaSV) {
    return null;
  }

  const maSV = rawMaSV.toUpperCase();
  const hoLot = pickFirstClean(raw, ['ho_lot', 'hoLot']);
  const ten = pickFirstClean(raw, ['ten', 'ten_sv', 'tenSV']);
  const explicitFullName = pickFirstClean(raw, ['ho_ten', 'hoTen', 'ten_day_du']);
  const combinedName = [hoLot, ten].filter(Boolean).join(' ').trim() || null;
  const hoTen = explicitFullName ?? combinedName;

  const maLop = pickFirstClean(raw, ['ma_lop', 'maLop', 'lop', 'ten_lop']);
  const ngaySinh = pickFirstClean(raw, ['ngay_sinh', 'ngaySinh', 'ngaysinh']);
  const soDienThoai = pickFirstPhone(raw, [
    'dien_thoai',
    'so_dien_thoai',
    'dienthoai',
    'soDienThoai',
    'sdt',
  ]);
  const email = pickFirstEmail(raw, ['e_mail', 'email', 'email1', 'email_1']);
  const rawEmail2 = pickFirstEmail(raw, ['email2', 'email_2']);
  const email2 = rawEmail2 && rawEmail2 !== email ? rawEmail2 : null;

  return {
    maSV,
    hoLot,
    ten,
    hoTen,
    maLop,
    ngaySinh,
    soDienThoai,
    email,
    email2,
  };
}

/**
 * Computes a strict fill-only update payload for an existing Student row (FR-008 & FR-009).
 * Never overwrites an existing valid field; only fills missing or invalid/placeholder fields.
 */
export function computeFillOnlyStudentUpdate(
  existing: ExistingStudentContactSnapshot,
  incoming: NormalizedClassmateContact
): FillOnlyStudentUpdateResult {
  const data: FillOnlyStudentUpdateResult['data'] = {};
  let phoneFilled = false;
  let emailFilled = false;

  const existingPhone = cleanProfileString(existing.soDienThoai);
  if (!existingPhone && incoming.soDienThoai) {
    data.soDienThoai = incoming.soDienThoai;
    phoneFilled = true;
  }

  const existingEmail1 = cleanProfileString(existing.email1);
  const existingEmail2 = cleanProfileString(existing.email2);

  if (!existingEmail1 && incoming.email) {
    data.email1 = incoming.email;
    emailFilled = true;
    if (!existingEmail2 && incoming.email2 && incoming.email2 !== incoming.email) {
      data.email2 = incoming.email2;
    }
  } else if (existingEmail1 && !existingEmail2) {
    const existingEmail1Lower = existingEmail1.toLowerCase();
    const candidateEmail2 =
      (incoming.email2 && incoming.email2 !== existingEmail1Lower ? incoming.email2 : null) ??
      (incoming.email && incoming.email !== existingEmail1Lower ? incoming.email : null);
    if (candidateEmail2) {
      data.email2 = candidateEmail2;
      emailFilled = true;
    }
  }

  if (!cleanProfileString(existing.hoLot) && incoming.hoLot) {
    data.hoLot = incoming.hoLot;
  }
  if (!cleanProfileString(existing.ten) && incoming.ten) {
    data.ten = incoming.ten;
  }
  if (!cleanProfileString(existing.hoTen) && incoming.hoTen) {
    data.hoTen = incoming.hoTen;
  }
  if (!cleanProfileString(existing.maLop) && incoming.maLop) {
    data.maLop = incoming.maLop;
  }
  if (!cleanProfileString(existing.ngaySinh) && incoming.ngaySinh) {
    data.ngaySinh = incoming.ngaySinh;
  }

  return {
    data,
    hasChanges: Object.keys(data).length > 0,
    phoneFilled,
    emailFilled,
  };
}

/**
 * Builds the creation payload for a newly discovered Student profile (FR-007).
 */
export function buildNewStudentCreateData(incoming: NormalizedClassmateContact) {
  return {
    maSV: incoming.maSV,
    hoLot: incoming.hoLot,
    ten: incoming.ten,
    hoTen: incoming.hoTen,
    maLop: incoming.maLop,
    ngaySinh: incoming.ngaySinh,
    trangThai: 'DANG_HOC',
    soDienThoai: incoming.soDienThoai,
    email1: incoming.email,
    email2: incoming.email2,
  };
}
