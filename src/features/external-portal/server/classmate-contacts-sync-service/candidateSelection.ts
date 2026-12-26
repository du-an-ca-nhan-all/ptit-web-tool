/**
 * Pure candidate selection & deduplication helper for Job 7 (SYNC_CLASSMATE_CONTACTS).
 *
 * Combines two sources:
 * 1. Linked QLDTTX accounts (`ExternalAccount` QLDTTX_PTTC1) — prioritized first
 * 2. Confirmed default-password students (`Student.qldttxDefaultPwdStatus === 'USING_DEFAULT'`)
 *    with valid `ddmmyyyy` date of birth
 *
 * Deduplicates strictly by normalized uppercase `maSV` (linked source always wins).
 */

import { normalizeDobToDefaultPassword } from '../../utils/defaultPasswordNormalizer';
import type { Job7AuthSource } from './repository';

export interface Job7DefaultPwdStudentRow {
  id: number;
  maSV: string;
  hoTen?: string | null;
  hoLot?: string | null;
  ten?: string | null;
  ngaySinh?: string | null;
}

export interface Job7MergedCandidate {
  username: string; // Uppercase maSV
  authSource: Job7AuthSource;
  studentName?: string;
}

export interface Job7MergeResult {
  candidates: Job7MergedCandidate[];
  linkedCount: number;
  defaultPwdCount: number;
  invalidDobStudents: Array<{ id: number; maSV: string; reason: string }>;
}

/**
 * Gộp và khử trùng danh sách tài khoản quét của Job 7 theo Mã sinh viên.
 * - Tài khoản đã liên kết QLDTTX luôn đứng trước và được ưu tiên khi trùng Mã SV.
 * - Sinh viên `USING_DEFAULT` không hợp lệ ngày sinh được tách riêng vào `invalidDobStudents` để cập nhật `INVALID_DOB`.
 */
export function mergeJob7AccountCandidates(params: {
  linkedUsernames: string[];
  defaultPwdStudents: Job7DefaultPwdStudentRow[];
  targetUsernames?: string[];
}): Job7MergeResult {
  const targetSet =
    params.targetUsernames && params.targetUsernames.length > 0
      ? new Set(params.targetUsernames.map((u) => u.trim().toUpperCase()).filter(Boolean))
      : null;

  const seen = new Set<string>();
  const candidates: Job7MergedCandidate[] = [];
  const invalidDobStudents: Array<{ id: number; maSV: string; reason: string }> = [];

  // 1. Nguồn 1: Tài khoản đã liên kết cổng QLDTTX (ưu tiên chạy trước)
  let linkedCount = 0;
  for (const rawUsername of params.linkedUsernames) {
    const norm = String(rawUsername || '').trim().toUpperCase();
    if (!norm || seen.has(norm)) continue;
    if (targetSet && !targetSet.has(norm)) continue;
    seen.add(norm);
    candidates.push({ username: norm, authSource: 'LINKED_QLDTTX' });
    linkedCount += 1;
  }

  // 2. Nguồn 2: Toàn bộ sinh viên đang dùng mật khẩu mặc định có ngày sinh hợp lệ
  let defaultPwdCount = 0;
  for (const st of params.defaultPwdStudents) {
    const norm = String(st.maSV || '').trim().toUpperCase();
    if (!norm || seen.has(norm)) continue;
    if (targetSet && !targetSet.has(norm)) continue;

    const dobRes = normalizeDobToDefaultPassword(st.ngaySinh);
    if (!dobRes.valid) {
      invalidDobStudents.push({
        id: st.id,
        maSV: norm,
        reason: dobRes.reason || 'Ngày sinh không hợp lệ',
      });
      continue;
    }

    seen.add(norm);
    const fullName = st.hoTen || `${st.hoLot || ''} ${st.ten || ''}`.trim() || norm;
    candidates.push({
      username: norm,
      authSource: 'DEFAULT_PASSWORD',
      studentName: fullName,
    });
    defaultPwdCount += 1;
  }

  return {
    candidates,
    linkedCount,
    defaultPwdCount,
    invalidDobStudents,
  };
}
