# Interface Contracts: Job 7 Mở Rộng Hỗ Trợ Tài Khoản Mật Khẩu Mặc Định

**Feature**: `009-job7-default-password-accounts`  
**Date**: 2026-12-26

## 1. `POST /api/global-sync` (`action: "ENQUEUE"`, `jobType: "SYNC_CLASSMATE_CONTACTS"`)

- **Auth**: Admin-only (`401`/`403`).
- **Request**: Không đổi hợp đồng (`{ action: "ENQUEUE", jobType: "SYNC_CLASSMATE_CONTACTS", forceRescan?: boolean }`). Luôn tự động gộp cả 2 nguồn tài khoản (Q1).
- **Response (thành công — mở rộng tương thích ngược)**:

```json
{
  "success": true,
  "message": "Đã đưa 85 sinh viên (25 TK liên kết + 60 TK mật khẩu mặc định) vào Hàng Đợi [Quét SĐT & Email TKB] (Batch ID: ...)",
  "batchId": "...",
  "jobType": "SYNC_CLASSMATE_CONTACTS",
  "forceRescan": false,
  "totalItems": 85,
  "linkedAccountsCount": 25,
  "defaultPwdAccountsCount": 60,
  "invalidDobSkippedCount": 2
}
```

- **Response (đang có đợt Job 7 khác chạy)**: Trả `alreadyRunning: true` như hiện tại.
- **Response (cả 2 nguồn đều trống)**: Trả `success: false`, `totalItems: 0`, thông báo rõ không có tài khoản liên kết QLDTTX hoặc sinh viên dùng mật khẩu mặc định nào đủ điều kiện.

## 2. `GET /api/global-sync`

- **Auth**: Admin-only (`401`/`403`).
- **Response (mở rộng tương thích ngược)**:
  - `linkedQldttxAccountsCount`: số tài khoản liên kết QLDTTX hợp lệ hiện có.
  - `defaultPasswordStats.usingDefaultCount`: (đã có từ feature 008) số SV đang dùng mật khẩu mặc định.
  - `activeBatchContactsSummary`: bổ sung 3 trường:
    - `linkedAccountsProcessed`: số mục thuộc nguồn tài khoản liên kết đã xử lý
    - `defaultPwdAccountsProcessed`: số mục thuộc nguồn mật khẩu mặc định đã xử lý
    - `passwordChangedDetectedCount`: số SV thuộc nguồn mật khẩu mặc định được phát hiện đã đổi mật khẩu trong đợt chạy

## 3. Ràng buộc bảo mật

- Toàn bộ endpoint `/api/global-sync` yêu cầu quyền Admin (`authUser.isAdmin === true`).
- `resultMessage`, `resultData`, và `ActivityLog` tuyệt đối không chứa mật khẩu `ddmmyyyy` hoặc `access_token`.
- Không tạo/cập nhật bản ghi `ExternalAccount` hay `User` cho nhóm tài khoản mật khẩu mặc định.
