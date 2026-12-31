# Interface Contracts: Lecturer Parsing Fix & Admin Garbage Cleanup

**Feature**: `018-fix-job7-lecturer-parsing`  
**Date**: 2026-12-31

---

## 1. Pure Parser Contract (`src/features/lecturers/server/lecturerSanitizer.ts`)

### `sanitizeLecturerCode(raw: unknown): string | null`
- Cleans via `cleanProfileString`, removes internal whitespace, uppercases, rejects `length > 40` and invalid placeholder tokens (`-`, `N/A`, `null`, etc.).
- Accepts **all** real PTIT lecturer code formats: alphanumeric (`KVT100285`, `TG005`), pure letters (`OANHNT`, `hungcq` → `HUNGCQ`), and slash/hyphen visiting codes (`GV/N-20311`).

### `sanitizeLecturerName(raw: unknown): string | null`
- Cleans HTML, collapses whitespace, applies **Unicode NFC normalization** (`FR-005`).
- Rejects strings without alphabetic characters, placeholder tokens, and **single-token strings without whitespace** (`!/\s/.test(normalized)`) (`FR-004`).

### `isGarbageCodeOnlyHoTen(hoTen: string): boolean`
- Returns `true` when `hoTen.trim()` is non-empty and contains no whitespace (`!/\s/.test(trimmed)`).

### `extractLecturersFromScheduleItems(rawItems: unknown[], fallbackSubject?: string | null)`
- Handles:
  1. Two-line `"<CODE>\n<FULL NAME>"` + `dt_gv` → 1 candidate with `maGV`, `hoTen` (NFC), and `soDienThoai`.
  2. Multi-pair lines `"<CODE1>\n<NAME1>\n<CODE2>\n<NAME2>"` + matching multi-line phones → 2 candidates paired 1:1.
  3. Inline `"<CODE> - <FULL NAME>"` or `"<CODE>: <FULL NAME>"` for any ASCII code token without spaces.
  4. Single-line `"<FULL NAME>"` + `dt_gv` → 1 codeless candidate with phone preserved.
  5. Standalone code token without name (e.g. `"KVT100285"`, `"GV/N-20311"`) → skipped (`0` candidates).
  6. `tkb` fallback string with or without colon (`"...,GV Vũ Thị Thúy Hà,04/03/27..."` and `"GV: Nguyễn Văn A"`) → extracts clean full name only.

### `extractLecturersFromStoredJson(rawJson: string | null | undefined)`
- Extracts from all existing keys **plus**:
  - `parsed.allCourses`
  - `parsed.semesters[].courses` / `parsed.semesters[].rawNhomTo`
  - `parsed.data?.data?.ds_kqdkmh`

---

## 2. Admin Garbage Cleanup API (`POST /api/lecturers/cleanup-garbage`)

- **Auth & RBAC**: `requireAdminLecturerUser(req)`
  - Unauthenticated → `401 Unauthorized`
  - Authenticated non-Admin (`sinh_vien`, `lop_truong`) → `403 Forbidden`
  - Authenticated Admin (`admin`) → executes cleanup
- **Request**: `POST /api/lecturers/cleanup-garbage` (no body required; `Authorization: Bearer <token>` or session cookie).
- **Response (`200 OK`)**:
  ```json
  {
    "success": true,
    "deletedCount": 260,
    "remainingCount": 274,
    "message": "Đã dọn sạch 260 bản ghi rác chỉ chứa mã giảng viên. Còn lại 274 giảng viên hợp lệ."
  }
  ```
- **When 0 garbage rows exist (`200 OK`)**:
  ```json
  {
    "success": true,
    "deletedCount": 0,
    "remainingCount": 274,
    "message": "Không có bản ghi rác nào cần dọn dẹp."
  }
  ```
- **Side Effects**:
  - Deletes only rows matching `isManuallyEdited = false AND maGV IS NULL AND soDienThoai IS NULL AND isGarbageCodeOnlyHoTen(hoTen)`.
  - Writes audit record to `ActivityLog` with action `ACTIVITY_LOG_ACTIONS.CLEANUP_GARBAGE_LECTURERS`.

---

## 3. Existing Endpoints Behavior Preserved

- `GET /api/lecturers`: Unchanged auth/filtering/sorting/pagination; `stats` now additionally includes `garbageCount: number` (computed from the same in-memory row set, zero extra DB queries).
- `POST /api/lecturers/sync-from-timetable`: Admin-only, zero external requests, now extracts `maGV` + `soDienThoai` from `CourseRegistration.data` (`allCourses` & `semesters[].courses`) + `StudentTimetableRecord.rawData`, and does **not** auto-delete legacy rows.
- **Job 7 (`SYNC_CLASSMATE_CONTACTS`)**: Queue item `resultMessage` stays unchanged (student contacts + grades); batch summary `createdLecturersCount` / `updatedLecturersCount` accurately reflects real deduplicated lecturers; does **not** auto-delete legacy rows.

---

## 4. UI Contract (`src/features/lecturers/components/LecturersDirectoryScreen.tsx`)

- For **Admin (`isAdmin === true`)**:
  - Render button **"Dọn bản ghi rác"** in the header action bar alongside **"Đồng bộ từ TKB đã lưu"** and **"Xuất Excel"** (showing a subtle badge with `stats.garbageCount` when `> 0`).
  - Clicking opens an inline confirmation modal explaining the exact cleanup criteria (only unedited single-token garbage rows with empty code & phone; manually edited and real lecturer records are 100% protected) with **Hủy** and **Xác nhận dọn dẹp** buttons.
  - Confirming calls `POST /api/lecturers/cleanup-garbage`, displays returned message in the success alert banner, and refreshes the directory (`fetchLecturers()`).
- For **Non-Admin (`isAdmin === false`)**:
  - Button and modal are never rendered.
