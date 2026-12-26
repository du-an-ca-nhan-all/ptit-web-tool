# Phase 1 Data Model: Tác Vụ Kiểm Tra Mật Khẩu Mặc Định Cổng QLDTTX (Job 8) & `/admin/students`

**Feature**: `008-default-password-check`  
**Date**: 2026-12-26

## 1. Thay đổi Schema Prisma (`prisma/schema.prisma`)

### Model `Student` (Mở rộng — không phá vỡ dữ liệu cũ)

Bổ sung 3 trường lưu trạng thái kiểm tra mật khẩu mặc định gần nhất gắn trực tiếp 1-1 với hồ sơ sinh viên (tự động xóa khi xóa hồ sơ `Student`):

| Field | Prisma Type | Default / Nullable | Mô tả |
|-------|-------------|--------------------|-------|
| `qldttxDefaultPwdStatus` | `String` | `@default("UNCHECKED")` | Trạng thái phân loại: `'UNCHECKED'` \| `'USING_DEFAULT'` \| `'CHANGED'` \| `'INVALID_DOB'` \| `'ERROR'` |
| `qldttxDefaultPwdCheckedAt` | `DateTime?` | `null` | Thời điểm kiểm tra gần nhất |
| `qldttxDefaultPwdError` | `String?` | `null` | Mô tả lỗi ngắn khi trạng thái là `'ERROR'` hoặc lý do ngày sinh không hợp lệ khi là `'INVALID_DOB'`; luôn xóa về `null` khi `'USING_DEFAULT'` hoặc `'CHANGED'` |

**Index mới**: `@@index([qldttxDefaultPwdStatus])`

**Ràng buộc bảo mật (FR-010, SC-003)**:
- Tuyệt đối KHÔNG lưu mật khẩu mặc định, mật khẩu thử, hay `access_token` vào bảng `Student`, `ExternalAccount`, `GlobalSyncQueueItem` hay `ActivityLog`.

### Model `GlobalSyncBatch` & `GlobalSyncQueueItem` (Tái sử dụng không cần đổi schema)

- `GlobalSyncBatch.jobType`: thêm giá trị `'CHECK_DEFAULT_PASSWORD'`.
- `GlobalSyncBatch.forceRescan`: tái sử dụng trực tiếp cho tùy chọn **"Kiểm tra lại toàn bộ"** (`false` = chế độ mặc định bỏ qua `CHANGED`; `true` = kiểm tra lại toàn bộ SV chưa có tài khoản hệ thống có ngày sinh hợp lệ).
- `GlobalSyncQueueItem.resultData`: lưu JSON tóm tắt an toàn (không chứa mật khẩu/token):

```ts
interface DefaultPasswordQueueItemResultData {
  status: 'USING_DEFAULT' | 'CHANGED' | 'INVALID_DOB' | 'ERROR' | 'SKIPPED_HAS_ACCOUNT';
  profileEnriched: boolean;
  enrichedFields: string[]; // vd: ['soDienThoai', 'email1', 'soCMND']
  errorCode?: 'PORTAL_OUTAGE' | 'TIMEOUT' | 'NETWORK' | 'INVALID_DOB' | 'UNKNOWN';
}
```

## 2. Cấu hình lịch chạy (`GlobalConfig` key `global_nightly_sync`)

Mở rộng `GlobalNightlySyncConfigValue` trong `src/lib/globalConfig.ts`:

```ts
defaultPasswordCheckJob?: SingleJobScheduleConfig;
// Mặc định:
// {
//   isEnabled: true,
//   scheduleTime: '03:00',
//   intervalDays: 50,
//   lastSyncDate: null,
//   lastSyncAt: null,
//   lastStatus: null,
// }
```

- Chu kỳ mặc định: **50 ngày/lần** (`DEFAULT_DEFAULT_PASSWORD_CHECK_INTERVAL_DAYS = 50`).
- Đặt lại `lastSyncDate` & `lastSyncAt` mỗi khi batch `CHECK_DEFAULT_PASSWORD` hoàn tất (`COMPLETED`), bao gồm cả chạy tự động và chạy thủ công (FR-002).

## 3. Vòng đời trạng thái (`DefaultPasswordCheckStatus`)

```text
                (chưa có User, ngày sinh thiếu/sai)
  UNCHECKED ──────────────────────────────────────────► INVALID_DOB
      │                                                      │
      │ (chưa có User, ngày sinh hợp lệ → probe QLDTTX)       │ (bổ sung ngày sinh hợp lệ
      ▼                                                      │  ở đợt chạy sau / kiểm tra đơn lẻ)
      ├──── đăng nhập 302 + access_token ──► USING_DEFAULT ◄─┘
      │         (+ bổ sung trường trống,           │
      │          hủy ngay token tạm)               │ (chu kỳ 50 ngày sau / kiểm tra đơn lẻ)
      │                                            ▼
      ├──── cổng từ chối thông tin ĐN ────► CHANGED ◄── (SV đã đổi mật khẩu!)
      │                                        ▲
      │                                        │ (chỉ kiểm tra lại khi forceRescan=true
      │                                        │  hoặc admin bấm kiểm tra đơn lẻ)
      └──── lỗi mạng / timeout / 429 / 5xx ──► ERROR ──► (tự động thử lại ở đợt chạy mặc định sau)
```

## 4. DTO & Thống kê mở rộng trên `/admin/students`

### `AdminStudentRow.defaultPasswordCheck`
```ts
export type DefaultPasswordCheckStatus =
  | 'UNCHECKED'
  | 'USING_DEFAULT'
  | 'CHANGED'
  | 'INVALID_DOB'
  | 'ERROR';

export interface AdminStudentDefaultPasswordSummary {
  status: DefaultPasswordCheckStatus;
  checkedAt: string | null;
  error: string | null;
}
```

### `AdminStudentsStats.defaultPassword`
```ts
defaultPassword: {
  usingDefault: number;
  changed: number;
  unchecked: number;
  invalidDob: number;
  error: number;
  checkedTotal: number;          // usingDefault + changed
  eligibleWithoutAccount: number; // Số SV chưa có tài khoản hệ thống trong tập thống kê
};
```

### `AdminStudentsFilterState.defaultPwdStatus`
- Giá trị hợp lệ: `'ALL' | 'USING_DEFAULT' | 'CHANGED' | 'UNCHECKED' | 'INVALID_DOB' | 'ERROR'` (mặc định `'ALL'`).

## 5. Quy tắc chuẩn hóa ngày sinh (`ddmmyyyy`) & Bổ sung hồ sơ

1. **Chuẩn hóa ngày sinh**:
   - Đầu vào chấp nhận: `DD/MM/YYYY`, `D/M/YYYY`, `DD-MM-YYYY`, `D-M-YYYY`, `DD.MM.YYYY`, `D.M.YYYY`, `YYYY-MM-DD` (có thể kèm phần thời gian `T...`), `YYYY/MM/DD`.
   - Kiểm tra năm trong `[1940, currentYear]`, tháng `1..12`, ngày `1..daysInMonth(year, month)` (tính đúng năm nhuận).
   - Kết quả: chuỗi đúng 8 chữ số `DDMMYYYY` (ví dụ `31/12/1992` → `31121992`, `5/3/1995` → `05031995`).
2. **Bổ sung hồ sơ chỉ điền trường trống (`fill-missing-only`)**:
   - Tập trường được phép bổ sung: `soDienThoai`, `email1`, `email2`, `soCMND`, `noiSinh`, `quocTich`.
   - Điều kiện ghi trường `f`: `cleanProfileString(existingStudent[f]) === null && cleanProfileString(fetchedProfile[f]) !== null`.
   - Tuyệt đối không ghi đè trường đã có giá trị hợp lệ và không bao giờ ghi chuỗi rỗng/rác.
