# Data Model: Cập Nhật Lịch Thi Khi Import Lại Danh Sách Trong Quản Lý Đợt Thi

**Feature**: `019-exam-batch-reimport-update`  
**Date**: 2026-12-31

## 1. Existing Persistent Entities Used (No Destructive Migration Required)

### `ExamBatch` (existing)
- Định danh đợt thi đích thông qua `code` (chuẩn hóa `trim().toUpperCase()`), `name`.
- Mọi thao tác xem trước và áp dụng đều giới hạn nghiêm ngặt trong phạm vi `batchCode = batch.code`.

### `ExamRecord` (existing)
Các trường được phân tách rõ thành 2 vai trò nghiệp vụ:

| Nhóm | Trường trong `ExamRecord` | Cột CSV nguồn | Quy tắc chuẩn hóa & xử lý |
|---|---|---|---|
| **Khóa gộp 9 trường (Identity)** | `maSV` | `MaSV` | `trim().toUpperCase()`, bắt buộc không rỗng |
| **Khóa gộp 9 trường (Identity)** | `batchCode` | Đợt thi đang chọn | `trim().toUpperCase()`, bắt buộc |
| **Khóa gộp 9 trường (Identity)** | `maMH` | `MaMH` | `trim().toUpperCase()` (rỗng → `''` khi lập khóa, `null` khi lưu nếu rỗng) |
| **Khóa gộp 9 trường (Identity)** | `tenMH` | `TenMH` | `trim().normalize('NFC')`, gộp khoảng trắng thừa |
| **Khóa gộp 9 trường (Identity)** | `maHTThi` | `MaHTThi` | `trim().toUpperCase()` |
| **Khóa gộp 9 trường (Identity)** | `nhomHoc` | `NhomHoc` | `trim()` |
| **Khóa gộp 9 trường (Identity)** | `toThi` | `To thi` hoặc `ToThi` | `trim()` |
| **Khóa gộp 9 trường (Identity)** | `maLopMH` | `MaLop` | `trim().toUpperCase()` khi so khóa, giữ nguyên `trim()` khi lưu |
| **Khóa gộp 9 trường (Identity)** | `maDotThi` | `MaDotThi` / `maDotThi` (trống → `batchCode`) | `trim().toUpperCase()`; có cơ chế khớp dự phòng 8 trường với bản ghi cũ lưu `maDotThi = batchCode` |
| **Lịch thi cập nhật (Mutable)** | `ngayThi` | `NgayThi` | `trim() \|\| null` |
| **Lịch thi cập nhật (Mutable)** | `gioThi` | `GioThi` | `trim() \|\| null` |
| **Lịch thi cập nhật (Mutable)** | `mapThi` | `MAPTHI` / `MapThi` | `trim() \|\| null` |
| **Lịch thi cập nhật (Mutable)** | `nhomThi` | `NhomThi` | `trim() \|\| null` |
| **Lịch thi cập nhật (Mutable)** | `soPhutThi` | `SoPhutThi` | `trim() \|\| null` |
| **Lịch thi cập nhật (Mutable)** | `tenDotThi` | `TenDotThi` (trống → `batch.name`) | `trim() \|\| batch.name` |
| **Trạng thái bảo toàn** | `isPostponed` | `isPostponed` / `HoanThi` / `KhongThi` / `Hoãn thi` | Chỉ cập nhật nếu tệp CSV có cột tường minh; nếu không, giữ nguyên giá trị cũ (khi gộp nhiều bản ghi trùng cũ thì bảo toàn `true` nếu có ít nhất 1 bản ghi cũ là `true`) |

### `Student` & `User` (existing)
- Tạo mới hoặc cập nhật thông tin cơ bản (`hoLot`, `ten`, `hoTen`, `gioiTinh`, `ngaySinh`, `maLop`) chỉ cho các sinh viên thực sự thuộc nhóm `updates` hoặc (khi `includeInserts = true`) `inserts`.

### `ExamReminderLog` (existing)
- Khóa liên kết: `examRecordId`.
- State transition: Khi bản ghi `ExamRecord` bị thay đổi `ngayThi` hoặc `gioThi` (hoặc bị xóa do hợp nhất bản ghi trùng cũ), toàn bộ `ExamReminderLog` gắn với `examRecordId` tương ứng sẽ bị xóa để bộ nhắc lịch tự động gửi nhắc lại đúng theo ngày/giờ thi mới.

### `ExamRoom` & `RoomEnvelopeConfirmation` (existing — Read-Only Verification)
- Không bị chỉnh sửa hoặc xóa tự động trong quá trình re-import.
- Được truy vấn theo `batchCode` (và `batchCode: null`) để đối chiếu với tổ hợp `(mapThi, ngayThi, gioThi)` cũ của các bản ghi bị đổi phòng/ngày/giờ; nếu trùng khớp sẽ sinh mục cảnh báo `ExamOperationalRoomWarning`.

## 2. In-Memory Domain Transfer Models (`exam-batch-reimport/types.ts`)

### `ExamCompositeKeyFields`
- Tập 9 trường khóa gộp sau chuẩn hóa dùng để tạo:
  - `compositeKey9`: nối 9 trường chuẩn hóa bằng ký tự phân tách `\x1f`.
  - `legacyKey8`: nối 8 trường đầu (trừ `maDotThi`) bằng `\x1f` dùng cho khớp dự phòng dữ liệu cũ.

### `ExamScheduleSnapshot`
```ts
interface ExamScheduleSnapshot {
  ngayThi: string | null;
  gioThi: string | null;
  mapThi: string | null;
  nhomThi: string | null;
  soPhutThi: string | null;
  tenDotThi: string | null;
  maDotThi: string | null;
  isPostponed: boolean;
}
```

### `ExamDiffUpdateItem`
- Thông tin nhận diện hiển thị: `compositeKey9`, `maSV`, `hoTen`, `maLop`, `maMH`, `tenMH`, `maHTThi`, `nhomHoc`, `toThi`, `maLopMH`, `maDotThi`.
- Đối chiếu đầy đủ: `before: ExamScheduleSnapshot`, `after: ExamScheduleSnapshot`, `changedFields: ExamScheduleFieldName[]`.
- Thông tin hợp nhất/tương thích:
  - `matchedRecordId: number`
  - `duplicateRecordIdsToMerge: number[]` (rỗng nếu khớp 1-1; >=1 nếu phát hiện bản ghi trùng lịch sử trong đợt thi đang import)
  - `duplicateSnapshotsToMerge: ExamScheduleSnapshot[]` (để modal xem trước hiển thị minh bạch các bản ghi trùng sẽ được gộp)
  - `matchedByLegacyMaDotThiFallback: boolean`

### `ExamDiffInsertItem`
- Thông tin nhận diện: `compositeKey9`, `maSV`, `hoTen`, `maLop`, `maMH`, `tenMH`, `maHTThi`, `nhomHoc`, `toThi`, `maLopMH`, `maDotThi`.
- Giá trị sẽ thêm: `after: ExamScheduleSnapshot`, `isNewStudent: boolean`.

### `ExamDiffUnchangedItem`
- Thông tin nhận diện + `current: ExamScheduleSnapshot` + `matchedRecordId: number`.

### `ExamCsvDuplicateWarning`
- `compositeKey9`, `maSV`, `maMH`, `tenMH`, `rowNumbers: number[]`, `keptRowNumber: number`, `skippedCount: number`.

### `ExamOperationalRoomWarning`
- `mapThi`, `ngayThi`, `gioThi`, `maMH`, `tenMH`, `hasCustomPrice: boolean`, `customPrice: number | null`, `hasEnvelopeConfirmation: boolean`, `assignedClass: string | null`, `affectedStudentCount: number`.

### `ExamBatchReimportPreview`
- `batchCode`, `batchName`, `fileName`
- `summary`: `{ totalValidRows, uniqueRowsAfterDedup, updateCount, insertCount, unchangedCount, csvDuplicateCount, legacyMergeCount, affectedRoomWarningCount }`
- `updates: ExamDiffUpdateItem[]`
- `inserts: ExamDiffInsertItem[]`
- `unchanged: ExamDiffUnchangedItem[]`
- `csvDuplicates: ExamCsvDuplicateWarning[]`
- `affectedRooms: ExamOperationalRoomWarning[]`

## 3. State Transitions

1. **Modal Closed** → Admin bấm nút Import trên 1 `BatchCard` → **Upload Modal (`BatchImportModal`)** với 3 chế độ (`update`, `append`, `replace`).
2. **Upload Modal (`mode = 'update'`)** → Admin chọn file CSV & bấm "Phân Tích & Xem Trước Thay Đổi" → gọi `POST /api/exam-batches/import (mode=update, action=preview)` (Read-only) → **Preview Modal (`BatchUpdatePreviewModal`)**.
3. **Preview Modal**:
   - Toggle `includeInserts` (mặc định `true`): tính lại số lượng thực tế sẽ tác động `effectiveActionCount = preview.summary.updateCount + (includeInserts ? preview.summary.insertCount : 0)`.
   - Nếu `effectiveActionCount === 0`: nút **Xác nhận áp dụng** bị khóa.
   - Admin bấm **Hủy / Thôi** (hoặc **Quay lại chọn tệp**): trở về trạng thái trước đó, **0 thay đổi dữ liệu, 0 thông báo**.
   - Admin bấm **Xác nhận áp dụng**: gọi `POST /api/exam-batches/import (mode=update, action=apply, includeInserts)` → thực thi giao dịch → đóng modal, tải lại danh sách đợt thi, hiển thị thông báo tổng kết chi tiết.
