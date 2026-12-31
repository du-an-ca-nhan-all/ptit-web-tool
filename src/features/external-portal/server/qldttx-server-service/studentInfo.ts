/**
 * QLDTTX Student Personal Profile Info fetcher.
 */

import { QLDTTX_STUDENT_INFO_API_URL } from './constants';
import { QldttxAuthExpiredError } from './courseGroupStudents';
import { isQldttxAuthError, postQldttxWithAuth } from './httpClient';
import { cleanProfileString, normalizeGenderValue } from './profileSanitizer';
import type { QldttxAccountInput, QldttxStudentProfileInfo } from './types';

const RECOGNIZED_STUDENT_KEYS = new Set([
  'ma_sv',
  'masv',
  'maSV',
  'ten_day_du',
  'ho_ten',
  'hoTen',
  'lop',
  'ma_lop',
  'maLop',
  'ngay_sinh',
  'ngaysinh',
  'ngaySinh',
  'gioi_tinh',
  'gioitinh',
  'gioiTinh',
  'phai',
  'dien_thoai',
  'so_dien_thoai',
  'dienthoai',
  'soDienThoai',
  'sdt',
  'so_cmnd',
  'cmnd',
  'so_cccd',
  'cccd',
  'soCmnd',
  'so_cmt',
  'email',
  'email1',
  'email_1',
  'email2',
  'email_2',
  'noi_sinh',
  'noisinh',
  'noiSinh',
  'quoc_tich',
  'quoctich',
  'quocTich',
]);

function pickFirstString(obj: Record<string, any>, keys: string[]): string | null {
  for (const key of keys) {
    if (obj && Object.prototype.hasOwnProperty.call(obj, key)) {
      const cleaned = cleanProfileString(obj[key]);
      if (cleaned !== null) return cleaned;
    }
  }
  return null;
}

function pickFirstGender(obj: Record<string, any>, keys: string[]): string | null {
  for (const key of keys) {
    if (obj && Object.prototype.hasOwnProperty.call(obj, key)) {
      const normalized = normalizeGenderValue(obj[key]);
      if (normalized !== null) return normalized;
    }
  }
  return null;
}

function hasRecognizedStudentFields(dataObj: Record<string, any>): boolean {
  return Object.keys(dataObj).some((key) => RECOGNIZED_STUDENT_KEYS.has(key));
}

/**
 * Lấy thông tin cá nhân sinh viên từ cổng QLHT/QLDTTX (https://qldttx.pttc1.edu.vn/api/dkmh/w-locsinhvieninfo)
 */
export async function fetchStudentInfoFromQLDTTX(account: QldttxAccountInput): Promise<{
  profile: QldttxStudentProfileInfo;
  newToken?: string;
}> {
  const { response, parsed, newToken } = await postQldttxWithAuth({
    url: QLDTTX_STUDENT_INFO_API_URL,
    body: {},
    account,
    missingTokenMessage: 'Chưa có token hoặc mật khẩu để kết nối cổng QLHT',
  });

  if (isQldttxAuthError(response, parsed)) {
    throw new QldttxAuthExpiredError(
      'Phiên đăng nhập Cổng QLHT đã hết hạn hoặc mật khẩu QLHT đã thay đổi. Vui lòng cập nhật lại tài khoản tại mục Tài khoản liên kết.'
    );
  }

  if (!response.ok) {
    const detail =
      typeof parsed === 'string'
        ? parsed.slice(0, 180)
        : parsed?.message || JSON.stringify(parsed);
    throw new Error(
      `Cổng QLHT phản hồi lỗi khi lấy thông tin sinh viên (${response.status}): ${detail}`
    );
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Cổng QLHT trả về định dạng phản hồi không hợp lệ khi lấy thông tin sinh viên.');
  }

  if (parsed.result === false) {
    throw new Error(
      `Cổng QLHT từ chối yêu cầu đồng bộ hồ sơ: ${parsed.message || `Mã lỗi ${parsed.code ?? 'không xác định'}`}`
    );
  }

  if (Object.prototype.hasOwnProperty.call(parsed, 'data') && (!parsed.data || typeof parsed.data !== 'object' || Array.isArray(parsed.data))) {
    throw new Error('Cổng QLHT không trả về dữ liệu hồ sơ sinh viên.');
  }

  const dataObj: Record<string, any> =
    parsed.data && typeof parsed.data === 'object' && !Array.isArray(parsed.data)
      ? parsed.data
      : parsed;

  if (!hasRecognizedStudentFields(dataObj)) {
    throw new Error('Phản hồi từ Cổng QLHT không chứa trường thông tin hồ sơ sinh viên hợp lệ.');
  }

  const profile: QldttxStudentProfileInfo = {
    hoTen: pickFirstString(dataObj, ['ten_day_du', 'ho_ten', 'hoTen']),
    maLop: pickFirstString(dataObj, ['lop', 'ma_lop', 'maLop']),
    ngaySinh: pickFirstString(dataObj, ['ngay_sinh', 'ngaysinh', 'ngaySinh']),
    gioiTinh: pickFirstGender(dataObj, ['gioi_tinh', 'gioitinh', 'gioiTinh', 'phai']),
    soDienThoai: pickFirstString(dataObj, [
      'dien_thoai',
      'so_dien_thoai',
      'dienthoai',
      'soDienThoai',
      'sdt',
    ]),
    soCMND: pickFirstString(dataObj, [
      'so_cmnd',
      'cmnd',
      'so_cccd',
      'cccd',
      'soCmnd',
      'so_cmt',
    ]),
    email1: pickFirstString(dataObj, ['email', 'email1', 'email_1']),
    email2: pickFirstString(dataObj, ['email2', 'email_2']),
    noiSinh: pickFirstString(dataObj, ['noi_sinh', 'noisinh', 'noiSinh']),
    quocTich: pickFirstString(dataObj, ['quoc_tich', 'quoctich', 'quocTich']),
    rawData: dataObj,
  };

  return {
    profile,
    newToken,
  };
}
