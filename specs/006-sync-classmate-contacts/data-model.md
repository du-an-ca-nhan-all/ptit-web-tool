# Phase 1 Data Model: Thu Thập Số Điện Thoại Và Email Sinh Viên Từ Thời Khóa Biểu Học Kỳ

**Feature**: `006-sync-classmate-contacts`  
**Date**: 2026-12-25

## 1. Thay Đổi Cơ Sở Dữ Liệu (Prisma Schema — PostgreSQL)

### 1.1 Bảng mới: `ScannedCourseGroup`

Lưu vết lâu dài các tổ học (`id_to_hoc`) đã được quét danh sách sinh viên thành công (trả về ≥ 1 sinh viên) để thực thi quy tắc bỏ qua vĩnh viễn "đã quét rồi thì thôi" (FR-005, FR-006).

| Field | Type | Constraints | Description |
|-------|------|-------------|-------------|
| `id` | `Int` | `@id @default(autoincrement())` | Khóa chính tự tăng |
| `idToHoc` | `String` | `@unique` | Định danh tổ học duy nhất từ cổng QLDTTX (`to_hoc.id_to_hoc`) |
| `hocKy` | `Int?` | Indexed | Mã học kỳ (ví dụ `20252`, `20261`) |
| `maMon` | `String?` | Optional | Mã môn học (ví dụ `INT1306`) |
| `tenMon` | `String?` | Optional | Tên môn học |
| `nhomTo` | `String?` | Optional | Nhóm/tổ học (ví dụ `01`) |
| `studentCount` | `Int` | `@default(0)` | Số sinh viên trả về trong lần quét thành công |
| `contactsAddedCount` | `Int` | `@default(0)` | Số hồ sơ sinh viên được tạo mới hoặc bổ sung SĐT/email từ lần quét này |
| `scannedByUsername` | `String?` | Optional | Mã SV của tài khoản đã dùng để quét tổ học |
| `scannedAt` | `DateTime` | `@default(now())`, Indexed | Thời điểm quét thành công gần nhất |
| `updatedAt` | `DateTime` | `@updatedAt` | Thời điểm cập nhật bản ghi |

**Indexes**: `@@unique([idToHoc])`, `@@index([hocKy])`, `@@index([scannedAt])`.

---

### 1.2 Mở rộng bảng `GlobalSyncBatch`

| Field | Type | Default | Description |
|-------|------|---------|-------------|
| `forceRescan` | `Boolean` | `@default(false)` | Đánh dấu đợt chạy thủ công ở chế độ "Quét lại toàn bộ" (bỏ qua dấu vết `ScannedCourseGroup` cũ nhưng vẫn chống trùng trong cùng batch) |

Các cột hiện có (`id`, `jobType`, `title`, `triggeredBy`, `scheduledTime`, các bộ đếm `totalItems` / `pendingCount` / `processingCount` / `successCount` / `failedCount` / `cancelledCount` / `skippedCount`, `status`, `startedAt`, `finishedAt`) được giữ nguyên hoàn toàn.

---

### 1.3 Bảng `Student` (Không thay đổi cấu trúc, sử dụng các cột hiện có)

| Field | Quy tắc tạo mới (FR-007) | Quy tắc cập nhật SV đã tồn tại (FR-008) |
|-------|--------------------------|-----------------------------------------|
| `maSV` | Bắt buộc, viết hoa, chuẩn hóa trim (`@unique`) | Khóa tra cứu (không đổi) |
| `hoLot` | Từ `ho_lot` đã làm sạch | Chỉ điền nếu hiện đang trống/rác |
| `ten` | Từ `ten` đã làm sạch | Chỉ điền nếu hiện đang trống/rác |
| `hoTen` | Từ `ho_ten` hoặc ghép `hoLot + ten` | Chỉ điền nếu hiện đang trống/rác |
| `maLop` | Từ `ma_lop` / `ten_lop` đã làm sạch | Chỉ điền nếu hiện đang trống/rác |
| `ngaySinh` | Từ `ngay_sinh` đã làm sạch | Chỉ điền nếu hiện đang trống/rác |
| `trangThai` | Mặc định `'DANG_HOC'` | Giữ nguyên trạng thái hiện tại |
| `soDienThoai` | Từ `dien_thoai` đã làm sạch & kiểm tra hợp lệ | **Chỉ điền khi hiện đang trống/rác; không bao giờ ghi đè** |
| `email1` | Từ `e_mail` đã làm sạch & kiểm tra hợp lệ | **Chỉ điền khi hiện đang trống/rác; không bao giờ ghi đè** |
| `email2` | Từ `email2` hợp lệ (nếu khác `email1`) | **Chỉ điền khi `email2` trống/rác** và có địa chỉ hợp lệ khác `email1` |

---

### 1.4 Cấu hình JSON trong `GlobalConfig` (`key = "global_nightly_sync"`)

Mở rộng `SingleJobScheduleConfig`:
```ts
export interface SingleJobScheduleConfig {
  isEnabled: boolean;
  scheduleTime: string; // 'HH:mm' (mặc định '02:00' cho Job 7)
  intervalDays?: number; // Chu kỳ lặp theo ngày (1..365; mặc định 10 cho Job 7)
  lastSyncDate?: string | null; // 'YYYY-MM-DD' theo múi giờ Asia/Ho_Chi_Minh
  lastSyncAt?: string | null; // ISO-8601 timestamp
  lastStatus?: 'SUCCESS' | 'PARTIAL' | 'FAILED' | null;
}
```

Bổ sung thuộc tính `classmateContactsJob?: SingleJobScheduleConfig` vào `GlobalNightlySyncConfigValue`.

---

## 2. Cấu Trúc Kết Quả Từng Mục Hàng Đợi (`GlobalSyncQueueItem.resultData`)

Mỗi `GlobalSyncQueueItem` có `jobType = 'SYNC_CLASSMATE_CONTACTS'` lưu JSON thống kê chi tiết vào `resultData` và thông điệp tóm tắt vào `resultMessage`:

```ts
export interface ClassmateContactsItemResultData {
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

---

## 3. Vòng Đời & Chuyển Trạng Thái Tổ Học Trong Quá Trình Quét

```text
[Candidate id_to_hoc]
   │
   ├─ (!forceRescan && tồn tại trong ScannedCourseGroup) ──► SKIPPED (không gọi API)
   ├─ (đã được claim trong batchClaimedGroups) ────────────► SKIPPED (không gọi API)
   │
   ▼ [Claim vào batchClaimedGroups]
   │
   ├─ Gọi API lỗi (mạng / 5xx / result=false) ─────────────► NHẢ claim khỏi batchClaimedGroups
   │                                                          KHÔNG ghi ScannedCourseGroup (cho phép thử lại)
   │
   ├─ Gọi API thành công nhưng ds_sinh_vien rỗng (0 SV) ───► GIỮ claim trong batch hiện tại
   │                                                          KHÔNG ghi ScannedCourseGroup (thử lại sau 10 ngày)
   │
   └─ Gọi API thành công & ds_sinh_vien.length > 0 ────────► Lưu SV mới / bổ sung SĐT+email SV cũ
                                                              UPSERT ScannedCourseGroup (vĩnh viễn)
```
