# Interface Contracts: Lecturers Directory APIs, Navigation & Job 7 Integration

**Feature**: `016-lecturers-directory-job7`  
**Date**: 2026-12-30

---

## 1. Authenticated Read API (`GET /api/lecturers`)

- **Auth**: Any authenticated user (`Sinh viên`, `Lớp trưởng`, `Quản trị viên`). Unauthenticated → `401`.
- **Query Params**:
  - `search`: string (matches `maGV`, `hoTen` accent-insensitive, `soDienThoai`, and `subjectsJson` accent-insensitive)
  - `phoneFilter`: `'all' | 'has_phone' | 'missing_phone'` (default `'all'`)
  - `sortBy`: `'hoTen' | 'maGV' | 'updatedAt'` (default `'hoTen'`)
  - `sortDir`: `'asc' | 'desc'` (default `'asc'`, or `'desc'` for `updatedAt`)
  - `page`: positive integer (default `1`)
  - `pageSize`: integer `10..100` (default `25`)
- **Response `200`**:
  ```json
  {
    "success": true,
    "items": [
      {
        "id": 1,
        "maGV": "GV001",
        "hoTen": "Nguyễn Văn A",
        "soDienThoai": "0912345678",
        "subjects": ["INT1306 - Cấu trúc dữ liệu"],
        "ghiChu": null,
        "isManuallyEdited": false,
        "lastEditedBy": null,
        "lastSyncedAt": "2026-12-30T10:00:00.000Z",
        "updatedAt": "2026-12-30T10:00:00.000Z"
      }
    ],
    "pagination": {
      "page": 1,
      "pageSize": 25,
      "totalFiltered": 42,
      "totalPages": 2
    },
    "stats": {
      "total": 42,
      "withPhone": 35,
      "withoutPhone": 7
    }
  }
  ```

---

## 2. Admin-Only Backfill API (`POST /api/lecturers/sync-from-timetable`)

- **Auth**: Authenticated **Admin only** (`checkIsAdmin(authUser.role)`). Unauthenticated → `401`; Student/Monitor → `403`.
- **Behavior**: Scans stored `StudentTimetableRecord` and `CourseRegistration` records in PostgreSQL (zero external HTTP calls), extracts/normalizes lecturers, upserts with two-tier dedupe & manual-edit protection, logs `SYNC_LECTURERS_FROM_TIMETABLE` in `ActivityLog`, and returns summary.
- **Response `200`**:
  ```json
  {
    "success": true,
    "message": "Đã đồng bộ từ dữ liệu TKB đã lưu: thêm mới 12, cập nhật 5 giảng viên.",
    "scannedTimetables": 80,
    "scannedCourseRegistrations": 45,
    "totalSeen": 20,
    "createdCount": 12,
    "updatedCount": 5
  }
  ```

---

## 3. Admin-Only Manual Edit API (`PATCH /api/lecturers/[id]`)

- **Auth**: Authenticated **Admin only**. Unauthenticated → `401`; Student/Monitor → `403`.
- **Body** (Zod validated):
  ```json
  {
    "maGV": "GV001",
    "hoTen": "TS. Nguyễn Văn A",
    "soDienThoai": "0912345678",
    "ghiChu": "Giảng viên bộ môn CNTT"
  }
  ```
- **Responses**:
  - `200`: `{ success: true, item: LecturerRowDto, message: "Đã cập nhật thông tin giảng viên." }` (sets `isManuallyEdited: true`, `lastEditedBy: authUser.username`, emits `UPDATE_LECTURER_INFO` activity log)
  - `400`: Invalid name or phone format
  - `404`: Lecturer not found
  - `409`: `maGV` already assigned to another lecturer

---

## 4. Admin-Only Excel Export API (`GET /api/lecturers/export`)

- **Auth**: Authenticated **Admin only**. Unauthenticated → `401`; Student/Monitor → `403`.
- **Query Params**: Same `search`, `phoneFilter`, `sortBy`, `sortDir` as `GET /api/lecturers`.
- **Response `200`**:
  - `Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`
  - `Content-Disposition: attachment; filename="danh-sach-giang-vien-YYYYMMDD-HHMMSS.xlsx"`
  - Columns: `STT`, `Mã giảng viên`, `Họ và tên`, `Số điện thoại`, `Môn giảng dạy`, `Ghi chú`, `Cập nhật gần nhất`.
  - Emits `EXPORT_LECTURERS_EXCEL` activity log.

---

## 5. Navigation & UI Contract

- **`NavigationTab`**: `'lecturers'`
- **URL Path**: `/lecturers` (aliases: `/giang-vien`, `/danh-sach-giang-vien`, `/lecturers-list`)
- **Sidebar Placement**: `StudentNavSection.tsx` (visible whenever `currentUser` is authenticated — right alongside `Danh Sách Lớp Trưởng` / `Toàn Bộ Sinh Viên`), label: **Danh Sách Giảng Viên**.
- **Header Title**: `'Danh Sách Giảng Viên'` in `src/components/layout/header/utils.ts`.
- **UI Controls by Role**:
  - **All authenticated users**: KPI cards (Tổng, Có SĐT, Chưa có SĐT), accent-insensitive search (Mã GV / Họ tên / SĐT / Môn dạy), phone filter (`Tất cả` / `Có SĐT` / `Chưa có SĐT`), sort controls, desktop table + mobile card list, pagination, 1-click copy SĐT & `tel:` link, refresh button.
  - **Admin only**: `Đồng bộ từ TKB đã lưu` button, `Xuất Excel` button, per-row `Sửa` button + modal (Mã GV, Họ tên, SĐT, Ghi chú), and empty-state shortcut to `Job Global / Tác Vụ Tự Động`.
