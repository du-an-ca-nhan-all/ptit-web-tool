import { ExamRecord, ExamSession, LoginUser, isUserMonitor } from '../../../../types';
import { isActiveClassMember } from '../../../../utils/dataModel';
import { ClassBreakdownItem } from './types';

export function normalizeClassKey(className?: string | null): string {
  return (className || '').trim().toUpperCase();
}

const PHONE_PLACEHOLDERS = new Set(['null', 'undefined', 'n/a', 'na', 'none', '-', '—', '--']);

export function sanitizeStudentPhone(value: unknown): string | null {
  if (value === null || value === undefined || typeof value === 'boolean') {
    return null;
  }
  const trimmed = String(value).trim();
  if (!trimmed) return null;
  if (PHONE_PLACEHOLDERS.has(trimmed.toLowerCase())) return null;
  return trimmed;
}

export function buildTelHref(phone: string): string {
  const compact = phone.replace(/[\s.-]+/g, '');
  return `tel:${compact}`;
}

/**
 * Cột SĐT chỉ hiển thị khi người dùng đang lọc chọn đích danh một lớp cụ thể
 * và lớp đó chưa có lớp trưởng (ẩn ở chế độ "Tất cả" và ở lớp đã có lớp trưởng).
 */
export function isSelectedClassWithoutMonitor(
  selectedClass?: string | null,
  monitorClassKeys?: Set<string>
): boolean {
  const key = normalizeClassKey(selectedClass);
  if (!key || key === 'ALL') {
    return false;
  }
  return !(monitorClassKeys?.has(key) ?? false);
}

export function buildMonitorClassKeys(loginUsers: LoginUser[] = []): Set<string> {
  const keys = new Set<string>();
  loginUsers.forEach((user) => {
    const key = normalizeClassKey(user.lop);
    if (isUserMonitor(user) && key) {
      keys.add(key);
    }
  });
  return keys;
}

export function findMonitorsForClass(
  loginUsers: LoginUser[] = [],
  selectedClass?: string | null
): LoginUser[] {
  const targetClass = normalizeClassKey(selectedClass);
  if (!targetClass || targetClass === 'ALL') {
    return [];
  }

  const seenUsernames = new Set<string>();
  const matched: LoginUser[] = [];

  loginUsers.forEach((user) => {
    if (!isUserMonitor(user)) return;
    if (normalizeClassKey(user.lop) !== targetClass) return;

    const usernameKey = (user.username || '').trim().toUpperCase();
    if (usernameKey && seenUsernames.has(usernameKey)) return;
    if (usernameKey) seenUsernames.add(usernameKey);

    matched.push(user);
  });

  return matched.sort((a, b) => {
    const nameA = (a.fullName || a.username || '').trim();
    const nameB = (b.fullName || b.username || '').trim();
    return nameA.localeCompare(nameB, 'vi');
  });
}

export function extractRoomRecords(
  session: ExamSession | null,
  records: ExamRecord[]
): ExamRecord[] {
  if (!session) return [];
  if (session.records && session.records.length > 0) {
    return session.records.filter(isActiveClassMember);
  }
  if (records && records.length > 0) {
    return records.filter(
      (r) =>
        isActiveClassMember(r) &&
        (r.MAPTHI === session.room || r.MAPTHI === (session as any).MAPTHI) &&
        (r.NgayThi === session.date || r.NgayThi === (session as any).NgayThi) &&
        (r.GioThi === session.time || r.GioThi === (session as any).GioThi) &&
        (r.TenMH === session.subject || r.TenMH === (session as any).TenMH)
    );
  }
  return [];
}

export function computeClassBreakdown(roomRecords: ExamRecord[]): ClassBreakdownItem[] {
  const countsMap = new Map<string, number>();
  roomRecords.forEach((r) => {
    const cls = r.MaLop || 'Khác';
    countsMap.set(cls, (countsMap.get(cls) || 0) + 1);
  });
  return Array.from(countsMap.entries())
    .map(([className, count]) => ({ className, count }))
    .sort((a, b) => b.count - a.count || a.className.localeCompare(b.className));
}

export function filterAndSortStudents(
  roomRecords: ExamRecord[],
  selectedClass: string,
  searchQuery: string,
  options?: { allowPhoneSearch?: boolean }
): ExamRecord[] {
  let result = roomRecords;

  if (selectedClass && selectedClass !== 'ALL') {
    const cleanCls = selectedClass.trim().toUpperCase();
    result = result.filter((r) => (r.MaLop || 'Khác').trim().toUpperCase() === cleanCls);
  }

  if (searchQuery.trim()) {
    const q = searchQuery.toLowerCase().trim();
    const digitsQuery = q.replace(/\D/g, '');
    const allowPhoneSearch = Boolean(options?.allowPhoneSearch);

    result = result.filter((r) => {
      const mssv = (r.MaSV || '').toLowerCase();
      const fullName = `${r.HoLotSV || r.HoDem || ''} ${r.TenSV || r.Ten || ''}`.toLowerCase();
      const lop = (r.MaLop || '').toLowerCase();
      if (mssv.includes(q) || fullName.includes(q) || lop.includes(q)) {
        return true;
      }

      if (allowPhoneSearch) {
        const phone = sanitizeStudentPhone(r.soDienThoai);
        if (phone) {
          if (phone.toLowerCase().includes(q)) return true;
          if (digitsQuery.length >= 2 && phone.replace(/\D/g, '').includes(digitsQuery)) {
            return true;
          }
        }
      }

      return false;
    });
  }

  return [...result].sort((a, b) => {
    const nameA = (a.TenSV || a.Ten || '').toLowerCase();
    const nameB = (b.TenSV || b.Ten || '').toLowerCase();
    if (nameA !== nameB) return nameA.localeCompare(nameB, 'vi');
    const hoA = (a.HoLotSV || a.HoDem || '').toLowerCase();
    const hoB = (b.HoLotSV || b.HoDem || '').toLowerCase();
    return hoA.localeCompare(hoB, 'vi');
  });
}

export function getStudentFullName(student: ExamRecord): string {
  return `${student.HoLotSV || student.HoDem || ''} ${student.TenSV || student.Ten || ''}`.trim();
}
