# Phase 1 Data Model: Mở Rộng Job 7 (SĐT & Email TKB) Hỗ Trợ Tài Khoản Đang Dùng Mật Khẩu Mặc Định

**Feature**: `009-job7-default-password-accounts`  
**Date**: 2026-12-26

## 1. Schema Database (`prisma/schema.prisma`)

**Không cần thay đổi schema hay tạo migration mới.** Tái sử dụng trực tiếp các bảng và cột hiện có:
- `ExternalAccount` (`systemKey = 'QLDTTX_PTTC1'`): Nguồn tài khoản 1 (ưu tiên chạy trước).
- `Student` (`qldttxDefaultPwdStatus`, `qldttxDefaultPwdCheckedAt`, `qldttxDefaultPwdError`, `ngaySinh`): Nguồn tài khoản 2 (`qldttxDefaultPwdStatus = 'USING_DEFAULT'`) và đích cập nhật ngược trạng thái (`CHANGED` / `INVALID_DOB` / làm mới `qldttxDefaultPwdCheckedAt`).
- `ScannedCourseGroup`: Bảng lưu vết tổ học đã quét vĩnh viễn dùng chung cho cả 2 nguồn.
- `GlobalSyncBatch` (`jobType = 'SYNC_CLASSMATE_CONTACTS'`, `forceRescan`): Đợt chạy Job 7 dùng chung.
- `GlobalSyncQueueItem` (`resultData`, `resultMessage`, `status`): Kết quả từng sinh viên trong đợt chạy.

## 2. Cấu trúc `resultData` của mục hàng đợi Job 7

Mở rộng tương thích ngược `ClassmateContactsItemResultData` (các batch cũ thiếu trường mới mặc định `authSource = 'LINKED_QLDTTX'`, `passwordChangedDetected = false`):

```ts
export type Job7AuthSource = 'LINKED_QLDTTX' | 'DEFAULT_PASSWORD';

export interface ClassmateContactsItemResultData {
  authSource?: Job7AuthSource;
  passwordChangedDetected?: boolean;
  forceRescan: boolean;
  totalSemesters: number;
  totalCourseGroups: number;
  scannedGroupsCount: number;
  skippedGroupsCount: number;
  emptyGroupsCount: number;
  failedGroupsCount: number;
  totalClassmatesSeen: number;
  createdStudentsCount: number;
  updatedStudentsCount: number;
  phonesFilledCount: number;
  emailsFilledCount: number;
  groupErrors: Array<{ idToHoc: string; maMon?: string; error: string }>;
}
```

## 3. Cấu trúc tổng hợp đợt chạy (`ClassmateContactsBatchSummary`)

Mở rộng `ClassmateContactsBatchSummary`:

```ts
export interface ClassmateContactsBatchSummary {
  scannedGroupsCount: number;
  skippedGroupsCount: number;
  emptyGroupsCount: number;
  failedGroupsCount: number;
  createdStudentsCount: number;
  updatedStudentsCount: number;
  phonesFilledCount: number;
  emailsFilledCount: number;
  linkedAccountsProcessed: number;
  defaultPwdAccountsProcessed: number;
  passwordChangedDetectedCount: number;
}
```

## 4. Vòng đời đồng bộ trạng thái ngược trên `Student`

| Kết quả xác thực tạm thời của SV nhóm `DEFAULT_PASSWORD` trong Job 7 | Cập nhật trên `Student` | Trạng thái `GlobalSyncQueueItem` | Ngắt mạch (Circuit Breaker) |
|----------------------------------------------------------------------|-------------------------|----------------------------------|-----------------------------|
| Ngày sinh thiếu/sai (`!dob.valid`) | `qldttxDefaultPwdStatus = 'INVALID_DOB'`, `checkedAt = now`, `error = reason` | `SKIPPED` | Không thay đổi |
| Đăng nhập thành công (`USING_DEFAULT`) | `qldttxDefaultPwdCheckedAt = now`, `error = null` | `SUCCESS` (sau khi quét TKB) | Reset về `0` |
| Cổng từ chối ĐN (`CHANGED` / `QldttxAuthExpiredError`) | `qldttxDefaultPwdStatus = 'CHANGED'`, `checkedAt = now`, `error = null` | `SKIPPED` (`passwordChangedDetected: true`) | Reset về `0` |
| Lỗi mạng / timeout / 429 / 5xx / WAF (`ERROR`) | **Giữ nguyên** `qldttxDefaultPwdStatus` (không gán nhầm `CHANGED`) | `FAILED` | Tăng `+1`; đạt `5` → hủy các item `QUEUED` còn lại |

**Ràng buộc bảo mật**: Tuyệt đối không lưu mật khẩu ngày sinh hoặc `ephemeralToken` vào bất kỳ trường DB hay JSON nào.
