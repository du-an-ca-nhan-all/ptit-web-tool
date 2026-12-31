# API & UI Contracts: Exam Batch Re-Import Update

**Feature**: `019-exam-batch-reimport-update`  
**Date**: 2026-12-31

## 1. HTTP Endpoint: `POST /api/exam-batches/import`

### Authorization
- Bắt buộc phiên đăng nhập hợp lệ (Cookie hoặc `Authorization: Bearer <token>`) và vai trò Admin (`checkIsAdmin(authUser.role)`).
- Non-Admin → `403 Forbidden`: `{ "error": "Chỉ Quản trị viên (Admin) mới có quyền import dữ liệu lịch thi" }`.

### Request (`multipart/form-data`)

| Field | Type | Required | Values / Notes |
|---|---|---|---|
| `file` | `File` | Yes | Tệp `.csv` UTF-8 (có hỗ trợ BOM) |
| `batchCode` | `string` | Yes | Mã đợt thi đã tồn tại trong `ExamBatch` |
| `mode` | `string` | No (default `'replace'`) | `'replace' \| 'append' \| 'update'` |
| `action` | `string` | Conditional (khi `mode === 'update'`) | `'preview'` (mặc định nếu thiếu) hoặc `'apply'` |
| `includeInserts` | `string` | No (khi `mode === 'update'` & `action === 'apply'`) | `'true'` (mặc định) hoặc `'false'` |

### Validation Errors
- `400 Bad Request`: Thiếu `file`, thiếu `batchCode`, `mode` không hợp lệ, hoặc CSV không có dòng nào chứa `MaSV` hợp lệ.
- `404 Not Found`: Không tìm thấy đợt thi `batchCode`.

### Response A — `mode === 'update'` & `action === 'preview'` (`200 OK`, Read-Only)

```json
{
  "success": true,
  "action": "preview",
  "preview": {
    "batchCode": "20252_TX",
    "batchName": "ĐHTX HK2 2025-2026",
    "fileName": "lich-thi-cap-nhat.csv",
    "summary": {
      "totalValidRows": 120,
      "uniqueRowsAfterDedup": 118,
      "updateCount": 25,
      "insertCount": 3,
      "unchangedCount": 90,
      "csvDuplicateCount": 2,
      "legacyMergeCount": 1,
      "affectedRoomWarningCount": 1
    },
    "updates": [
      {
        "compositeKey9": "...",
        "maSV": "B22DCCN001",
        "hoTen": "Nguyễn Văn An",
        "maLop": "D22CQCN01-B",
        "maMH": "INT1306",
        "tenMH": "Cấu trúc dữ liệu và giải thuật",
        "maHTThi": "TN",
        "nhomHoc": "01",
        "toThi": "01",
        "maLopMH": "D22CQCN01-B",
        "maDotThi": "20252_TX",
        "matchedRecordId": 42,
        "duplicateRecordIdsToMerge": [],
        "duplicateSnapshotsToMerge": [],
        "matchedByLegacyMaDotThiFallback": false,
        "changedFields": ["ngayThi", "gioThi", "mapThi"],
        "before": {
          "ngayThi": "18/07/2026",
          "gioThi": "07:30",
          "mapThi": "101-A2",
          "nhomThi": "01",
          "soPhutThi": "60",
          "tenDotThi": "ĐHTX HK2 2025-2026",
          "maDotThi": "20252_TX",
          "isPostponed": false
        },
        "after": {
          "ngayThi": "20/07/2026",
          "gioThi": "09:30",
          "mapThi": "205-A2",
          "nhomThi": "01",
          "soPhutThi": "60",
          "tenDotThi": "ĐHTX HK2 2025-2026",
          "maDotThi": "20252_TX",
          "isPostponed": false
        }
      }
    ],
    "inserts": [],
    "unchanged": [],
    "csvDuplicates": [],
    "affectedRooms": [
      {
        "mapThi": "101-A2",
        "ngayThi": "18/07/2026",
        "gioThi": "07:30",
        "maMH": "INT1306",
        "tenMH": "Cấu trúc dữ liệu và giải thuật",
        "hasCustomPrice": true,
        "customPrice": 200000,
        "hasEnvelopeConfirmation": true,
        "assignedClass": "D22CQCN01-B",
        "affectedStudentCount": 25
      }
    ]
  }
}
```

### Response B — `mode === 'update'` & `action === 'apply'` (`200 OK`)

```json
{
  "success": true,
  "action": "apply",
  "message": "Đã cập nhật 25 bản ghi, thêm mới 3 bản ghi, giữ nguyên 90 bản ghi vào đợt \"ĐHTX HK2 2025-2026\"",
  "batchCode": "20252_TX",
  "includeInserts": true,
  "summary": {
    "totalValidRows": 120,
    "uniqueRowsAfterDedup": 118,
    "updatedCount": 25,
    "insertedCount": 3,
    "unchangedCount": 90,
    "skippedUnmatchedCount": 0,
    "csvDuplicateCount": 2,
    "mergedLegacyDuplicateCount": 1,
    "resetReminderLogCount": 25,
    "affectedStudentCount": 28,
    "affectedRoomWarningCount": 1
  },
  "affectedRooms": []
}
```

### Response C — `mode === 'replace' | 'append'` (`200 OK`, Backward-Compatible)
Giữ nguyên cấu trúc phản hồi cũ (`success`, `message`, `batchCode`, `totalRecords`, `totalStudents`) kèm bổ sung tùy chọn `csvDuplicateCount` / `skippedExistingCount` (không phá vỡ tương thích ngược).

## 2. UI Component Contracts

### `BatchImportModal`
- Hiển thị đủ 3 lựa chọn radio:
  - `'update'`: **Cập Nhật Theo Khóa Gộp** (mô tả: Đối chiếu 9 trường khóa gộp, mở xem trước Trước/Sau trước khi áp dụng).
  - `'append'`: **Bổ Sung (Append)** (mô tả: Giữ dữ liệu hiện có và chỉ thêm dòng chưa tồn tại).
  - `'replace'`: **Ghi Đè (Replace)** (mô tả: Xóa toàn bộ lịch thi cũ của đợt này trước khi nạp).
- Khi chọn `'update'`, nút gửi gọi luồng xem trước (`onSubmit` → `previewExamBatchUpdateApi`).

### `BatchUpdatePreviewModal`
- Props: `isOpen`, `preview: ExamBatchReimportPreview | null`, `includeInserts: boolean`, `isApplying: boolean`, `error: string | null`, `onToggleIncludeInserts`, `onBack`, `onCancel`, `onConfirmApply`.
- Hiển thị:
  - 4 thẻ thống kê tổng quan (`Sẽ cập nhật`, `Sẽ thêm mới`, `Không đổi`, `Trùng / Cảnh báo`).
  - Banner cảnh báo phòng có dữ liệu vận hành (`affectedRooms`) và cảnh báo hợp nhất bản ghi trùng lịch sử (`legacyMergeCount > 0`) nếu có.
  - Checkbox `includeInserts` (mặc định `true`).
  - Thanh tab lọc (`updates`, `inserts`, `unchanged`, `warnings`) + ô tìm kiếm nhanh.
  - `BatchUpdateDiffTable` hiển thị đầy đủ giá trị **Trước → Sau** với đánh dấu nổi bật từng trường thay đổi và phân trang 50 dòng/trang.
  - Footer: nút **Quay lại chọn tệp**, nút **Hủy / Thôi**, nút **Xác nhận áp dụng** (vô hiệu hóa khi `effectiveActionCount === 0` hoặc `isApplying`).
