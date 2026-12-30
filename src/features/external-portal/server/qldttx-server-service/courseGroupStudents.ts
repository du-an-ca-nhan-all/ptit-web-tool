/**
 * QLDTTX Course Group Student Roster fetcher (POST /api/sch/w-locdssinhvientheotohoc).
 * Fetches classmates enrolled in a specific `id_to_hoc` including phone numbers (`dien_thoai`)
 * and emails (`e_mail`).
 */

import { QLDTTX_COURSE_GROUP_STUDENTS_API_URL } from './constants';
import { isQldttxAuthError, postQldttxWithAuth } from './httpClient';
import {
  normalizeClassmateRecord,
  type NormalizedClassmateContact,
} from './classmateContactsSanitizer';
import { extractLecturersFromCourseGroupPayload } from '@/src/features/lecturers/server/lecturerSanitizer';
import type { NormalizedLecturerCandidate } from '@/src/features/lecturers/types/lecturer.types';
import type { QldttxAccountInput } from './types';

export class QldttxAuthExpiredError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'QldttxAuthExpiredError';
  }
}

export interface FetchCourseGroupStudentsResult {
  students: NormalizedClassmateContact[];
  lecturers?: NormalizedLecturerCandidate[];
  rawCount: number;
  newToken?: string;
}

/**
 * Fetches all students enrolled in a QLDTTX course group (`id_to_hoc`).
 * Auto-refreshes expired tokens once via `postQldttxWithAuth` and strictly rejects
 * auth errors, HTTP errors, or `{ result: false }` responses so failures are never
 * mistaken for empty rosters.
 */
export async function fetchCourseGroupStudentsFromQLDTTX(
  account: QldttxAccountInput,
  idToHoc: string
): Promise<FetchCourseGroupStudentsResult> {
  const normalizedIdToHoc = String(idToHoc || '').trim();
  if (!normalizedIdToHoc) {
    throw new Error('Thiếu mã tổ học (id_to_hoc) khi lấy danh sách sinh viên');
  }

  const bodyPayload = {
    filter: {
      id_to_hoc: normalizedIdToHoc,
      id_sinh_hoat: null,
    },
    additional: {
      paging: {
        limit: 9999,
        page: 1,
      },
      ordering: [
        {
          name: null,
          order_type: 0,
        },
      ],
    },
  };

  const { response, parsed, newToken } = await postQldttxWithAuth({
    url: QLDTTX_COURSE_GROUP_STUDENTS_API_URL,
    body: bodyPayload,
    account,
    missingTokenMessage: 'Chưa có token hoặc mật khẩu để kết nối cổng QLHT',
  });

  if (isQldttxAuthError(response, parsed)) {
    throw new QldttxAuthExpiredError(
      'Phiên đăng nhập Cổng QLHT đã hết hạn hoặc mật khẩu QLHT đã thay đổi.'
    );
  }

  if (!response.ok) {
    const detail =
      typeof parsed === 'string'
        ? parsed.slice(0, 180)
        : parsed?.message || JSON.stringify(parsed);
    throw new Error(
      `Cổng QLHT phản hồi lỗi khi lấy danh sách sinh viên tổ học ${normalizedIdToHoc} (${response.status}): ${detail}`
    );
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error(
      `Cổng QLHT trả về định dạng không hợp lệ khi lấy danh sách sinh viên tổ học ${normalizedIdToHoc}.`
    );
  }

  if (parsed.result === false) {
    throw new Error(
      `Cổng QLHT từ chối truy vấn tổ học ${normalizedIdToHoc}: ${parsed.message || `Mã lỗi ${parsed.code ?? 'không xác định'}`}`
    );
  }

  const dataObj = parsed.data;
  const rawList: unknown[] = Array.isArray(dataObj?.ds_sinh_vien)
    ? dataObj.ds_sinh_vien
    : Array.isArray(dataObj)
    ? dataObj
    : [];

  const deduped = new Map<string, NormalizedClassmateContact>();
  for (const row of rawList) {
    const normalized = normalizeClassmateRecord(row as Record<string, any>);
    if (!normalized) continue;
    if (!deduped.has(normalized.maSV)) {
      deduped.set(normalized.maSV, normalized);
    }
  }

  const lecturers = extractLecturersFromCourseGroupPayload(
    dataObj && typeof dataObj === 'object' ? (dataObj as Record<string, any>) : null
  );

  return {
    students: Array.from(deduped.values()),
    lecturers,
    rawCount: rawList.length,
    newToken,
  };
}
