# Interface Contracts: Job 8 Kiểm Tra Mật Khẩu Mặc Định QLDTTX & `/admin/students`

**Feature**: `008-default-password-check`  
**Date**: 2026-12-26

## 1. Global Sync Queue API (`/api/global-sync`)

Tất cả endpoint đều yêu cầu **Admin** (`401` nếu chưa đăng nhập, `403` nếu không phải Admin).

### `GET /api/global-sync`

Mở rộng payload trả về (tương thích ngược 100%):

```json
{
  "batches": [...],
  "activeBatch": { "...": "...", "jobType": "CHECK_DEFAULT_PASSWORD" },
  "activeBatchContactsSummary": null,
  "activeBatchDefaultPwdSummary": {
    "usingDefaultCount": 42,
    "changedCount": 180,
    "profileEnrichedCount": 19,
    "invalidDobCount": 7,
    "errorCount": 2,
    "skippedCount": 1
  },
  "defaultPasswordStats": {
    "checkedCount": 222,
    "usingDefaultCount": 42,
    "changedCount": 180,
    "errorCount": 2,
    "invalidDobCount": 7
  },
  "config": {
    "defaultPasswordCheckJob": {
      "isEnabled": true,
      "scheduleTime": "03:00",
      "intervalDays": 50,
      "lastSyncDate": "2026-12-26",
      "lastSyncAt": "2026-12-26T20:00:00.000Z",
      "lastStatus": "SUCCESS"
    }
  }
}
```

### `POST /api/global-sync` — `action: "ENQUEUE"`

Request:
```json
{
  "action": "ENQUEUE",
  "jobType": "CHECK_DEFAULT_PASSWORD",
  "forceRescan": false
}
```

Response (thành công):
```json
{
  "success": true,
  "message": "Đã đưa 320 sinh viên vào Hàng Đợi [Kiểm tra MK mặc định QLDTTX] (Batch ID: ...)",
  "batchId": "...",
  "jobType": "CHECK_DEFAULT_PASSWORD",
  "forceRescan": false,
  "totalItems": 320,
  "invalidDobMarkedCount": 15,
  "skippedChangedCount": 180
}
```

Response (đang có đợt chạy khác chưa xong — FR-008):
```json
{
  "success": false,
  "alreadyRunning": true,
  "batchId": "...",
  "jobType": "CHECK_DEFAULT_PASSWORD",
  "totalItems": 0,
  "message": "Đang có một đợt Kiểm tra Mật khẩu mặc định QLDTTX chưa hoàn tất. Vui lòng chờ đợt hiện tại kết thúc hoặc hủy hàng đợi trước khi tạo đợt mới."
}
```

### `POST /api/global-sync` — `action: "UPDATE_CONFIG"`

Hỗ trợ cập nhật `config.defaultPasswordCheckJob`:
```json
{
  "action": "UPDATE_CONFIG",
  "config": {
    "defaultPasswordCheckJob": {
      "isEnabled": true,
      "scheduleTime": "03:00",
      "intervalDays": 50
    }
  }
}
```
- `intervalDays` được chuẩn hóa trong `[1, 365]`, mặc định `50`.

## 2. Admin Students API (`/api/admin/students`)

Tất cả endpoint đều bảo vệ bằng `requireAdminAuth(req)` (`401`/`403`).

### `GET /api/admin/students`

Thêm query param mới:
- `defaultPwdStatus`: `'ALL' | 'USING_DEFAULT' | 'CHANGED' | 'UNCHECKED' | 'INVALID_DOB' | 'ERROR'` (mặc định `'ALL'`).

Mở rộng payload trả về:
- Mỗi phần tử trong `students[]` có thêm:
  ```json
  "defaultPasswordCheck": {
    "status": "USING_DEFAULT",
    "checkedAt": "2026-12-26T14:30:00.000Z",
    "error": null
  }
  ```
- `globalStats` và `filteredStats` có thêm:
  ```json
  "defaultPassword": {
    "usingDefault": 42,
    "changed": 180,
    "unchecked": 500,
    "invalidDob": 15,
    "error": 2,
    "checkedTotal": 222,
    "eligibleWithoutAccount": 739
  }
  ```

### `GET /api/admin/students/[maSV]`

Trả thêm `defaultPasswordCheck` trong `detail` (kế thừa từ `AdminStudentRow`).

### `GET /api/admin/students/export`

Hỗ trợ cùng query param `defaultPwdStatus`. Tệp Excel `.xlsx` xuất ra bổ sung 2 cột:
- `MK mặc định QLDTTX` (`Đang dùng MK mặc định`, `Đã đổi mật khẩu`, `Chưa kiểm tra`, `Thiếu/Sai ngày sinh`, `Lỗi kiểm tra`)
- `Kiểm tra MK mặc định lúc` (định dạng ngày giờ VN)

Tuyệt đối không xuất mật khẩu hoặc mã phiên.

### `POST /api/admin/students/[maSV]/check-default-password` (MỚI)

Kiểm tra nhanh mật khẩu mặc định QLDTTX cho một sinh viên đơn lẻ (FR-014, Q4).

- **Auth**: Chỉ Admin (`401`/`403`).
- **Preconditions**:
  - Sinh viên tồn tại trong `Student` (`404` nếu không tồn tại).
  - Sinh viên **chưa có tài khoản hệ thống** (`student.user === null`; trả `400` kèm lý do rõ ràng nếu đã có tài khoản hệ thống).
  - Sinh viên có **ngày sinh hợp lệ** chuẩn hóa được sang `ddmmyyyy` (nếu thiếu/sai ngày sinh: cập nhật `INVALID_DOB` và trả `400` kèm lý do rõ ràng).
- **Behavior**:
  - Chạy `checkDefaultPasswordForStudent` (thử đăng nhập QLDTTX bằng `maSV` + `ddmmyyyy`).
  - Nếu thành công (`USING_DEFAULT`): tận dụng phiên tạm bổ sung các trường hồ sơ còn trống (`soDienThoai`, `email1`, `email2`, `soCMND`, `noiSinh`, `quocTich`), hủy ngay phiên, lưu `USING_DEFAULT`.
  - Nếu từ chối đăng nhập (`CHANGED`): lưu `CHANGED`.
  - Nếu lỗi mạng/cổng trường (`ERROR`): lưu `ERROR` kèm thông báo lỗi ngắn (không gán nhầm `CHANGED`).
  - Ghi nhận `ActivityLog` với action `ADMIN_CHECK_DEFAULT_PASSWORD` (không ghi mật khẩu).
- **Response (`200 OK`)**:
  ```json
  {
    "success": true,
    "maSV": "K23DTCN127",
    "status": "USING_DEFAULT",
    "checkedAt": "2026-12-26T14:40:00.000Z",
    "error": null,
    "profileEnriched": true,
    "enrichedFields": ["soDienThoai", "soCMND"],
    "message": "Phát hiện đang dùng mật khẩu mặc định QLDTTX (đã bổ sung 2 trường hồ sơ trống: SĐT, CMND/CCCD)."
  }
  ```

## 3. Ràng buộc bảo mật (Security Contract)

- Không có bất kỳ API nào nhận, lưu, trả về hay ghi log chuỗi mật khẩu mặc định `ddmmyyyy` hoặc `access_token` của phiên tạm.
- Màn hình tra cứu sinh viên thường (`/students`, `/api/students`, ...) KHÔNG trả về và KHÔNG hiển thị trường `qldttxDefaultPwdStatus` / `defaultPasswordCheck`.
