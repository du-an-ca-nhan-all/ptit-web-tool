import { normalizeDobToDefaultPassword } from './defaultPasswordNormalizer';

export interface QldttxExternalAccountCredentialLike {
  username?: string | null;
  systemKey?: string | null;
  systemUrl?: string | null;
  extPassword?: string | null;
  refreshToken?: string | null;
  token?: string | null;
}

export interface DefaultPasswordBatchStudentCandidate {
  id: number;
  maSV: string;
  hoTen?: string | null;
  hoLot?: string | null;
  ten?: string | null;
  ngaySinh?: string | null;
  qldttxDefaultPwdStatus?: string | null;
}

export interface DefaultPasswordBatchFilterResult {
  eligibleStudents: Array<{ maSV: string; fullName: string }>;
  invalidDobUpdates: Array<{ id: number; reason: string }>;
  skippedLinkedQldttxCount: number;
  skippedChangedCount: number;
}

/**
 * Kiểm tra bản ghi ExternalAccount có thuộc cổng Quản lý đào tạo từ xa (QLDTTX) hay không.
 */
export function isQldttxPortalAccount(
  acc: Pick<QldttxExternalAccountCredentialLike, 'systemKey' | 'systemUrl'>
): boolean {
  const key = (acc.systemKey || '').trim().toUpperCase();
  if (key === 'QLDTTX_PTTC1') return true;
  const url = (acc.systemUrl || '').trim().toLowerCase();
  return url.includes('qldttx.pttc1.edu.vn');
}

/**
 * Kiểm tra bản ghi liên kết cổng QLDTTX có ít nhất 1 thông tin xác thực không rỗng
 * (mật khẩu liên kết, refreshToken hoặc token).
 */
export function hasValidQldttxCredentials(
  acc: Pick<QldttxExternalAccountCredentialLike, 'extPassword' | 'refreshToken' | 'token'>
): boolean {
  return Boolean(
    (acc.extPassword && acc.extPassword.trim()) ||
      (acc.refreshToken && acc.refreshToken.trim()) ||
      (acc.token && acc.token.trim())
  );
}

/**
 * Bản ghi ExternalAccount được xem là "đã liên kết cổng QLDTTX hợp lệ"
 * khi đúng cổng QLDTTX và còn thông tin xác thực không rỗng (FR-002).
 */
export function isValidQldttxAccountLink(acc: QldttxExternalAccountCredentialLike): boolean {
  return isQldttxPortalAccount(acc) && hasValidQldttxCredentials(acc);
}

/**
 * Kiểm tra danh sách ExternalAccount của 1 sinh viên có ít nhất 1 liên kết QLDTTX hợp lệ hay không.
 */
export function hasValidQldttxLinkForAccounts(
  accounts?: ReadonlyArray<QldttxExternalAccountCredentialLike> | null
): boolean {
  if (!Array.isArray(accounts) || accounts.length === 0) return false;
  return accounts.some((acc) => isValidQldttxAccountLink(acc));
}

/**
 * Gom tập mã sinh viên (viết hoa) đã có liên kết cổng QLDTTX hợp lệ để loại trừ khỏi Job 8.
 */
export function buildValidLinkedQldttxUsernameSet(
  accounts: ReadonlyArray<QldttxExternalAccountCredentialLike>
): Set<string> {
  const set = new Set<string>();
  for (const acc of accounts) {
    if (!acc.username) continue;
    if (!isValidQldttxAccountLink(acc)) continue;
    const norm = acc.username.trim().toUpperCase();
    if (norm) set.add(norm);
  }
  return set;
}

/**
 * Lọc danh sách sinh viên đủ điều kiện đưa vào hàng đợi Job 8 (CHECK_DEFAULT_PASSWORD):
 * - KHÔNG loại sinh viên đã có tài khoản User trong hệ thống (FR-001)
 * - CHỈ loại sinh viên đã có liên kết cổng QLDTTX hợp lệ (FR-002), giữ nguyên trạng thái lịch sử của họ
 * - Giữ nguyên chuẩn hóa ngày sinh (đánh dấu INVALID_DOB nếu thiếu/sai) và bỏ qua CHANGED khi !forceRescan
 */
export function filterDefaultPasswordBatchCandidates(params: {
  students: ReadonlyArray<DefaultPasswordBatchStudentCandidate>;
  linkedQldttxUsernames: ReadonlySet<string>;
  forceRescan: boolean;
}): DefaultPasswordBatchFilterResult {
  const { students, linkedQldttxUsernames, forceRescan } = params;

  const eligibleStudents: Array<{ maSV: string; fullName: string }> = [];
  const invalidDobUpdates: Array<{ id: number; reason: string }> = [];
  let skippedLinkedQldttxCount = 0;
  let skippedChangedCount = 0;

  for (const st of students) {
    const upperMaSV = st.maSV.trim().toUpperCase();
    if (!upperMaSV) continue;

    if (linkedQldttxUsernames.has(upperMaSV)) {
      skippedLinkedQldttxCount += 1;
      continue;
    }

    const dobRes = normalizeDobToDefaultPassword(st.ngaySinh);
    if (!dobRes.valid) {
      if (st.qldttxDefaultPwdStatus !== 'INVALID_DOB' || forceRescan) {
        invalidDobUpdates.push({
          id: st.id,
          reason: dobRes.reason || 'Ngày sinh không hợp lệ',
        });
      }
      continue;
    }

    if (!forceRescan && st.qldttxDefaultPwdStatus === 'CHANGED') {
      skippedChangedCount += 1;
      continue;
    }

    const fullName = st.hoTen || `${st.hoLot || ''} ${st.ten || ''}`.trim() || upperMaSV;
    eligibleStudents.push({ maSV: upperMaSV, fullName });
  }

  return {
    eligibleStudents,
    invalidDobUpdates,
    skippedLinkedQldttxCount,
    skippedChangedCount,
  };
}
