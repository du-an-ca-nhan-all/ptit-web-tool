# Phase 0 Technical Research: Thu Thập & Màn Hình Danh Sách Giảng Viên Từ Job 7

**Feature**: `016-lecturers-directory-job7`  
**Date**: 2026-12-30

---

## 1. Lecturer Data Sources Inside Job 7 & Stored Timetable Records

- **Decision**: Extract lecturer records (`maGV`, `hoTen`, `soDienThoai`, `subjects`) from **three** existing zero-extra-HTTP sources:
  1. **Job 7 Step 2 (`fetchSemesterCoursesFromQLDTTX`)**: `semRes.rawNhomTo` and `semRes.courses` already returned per semester for every candidate account (runs across all semesters even when `idToHoc` was already scanned in `ScannedCourseGroup`, fulfilling FR-004 with zero additional external API requests). Extracts fields across known QLDTTX key variants:
     - Lecturer code: `ma_gv`, `ma_giang_vien`, `ma_cb`, `maGV`, `id_gv` (plus prefix parsing when `gv` contains `"GV123 - Nguyễn Văn A"`).
     - Lecturer full name: `gv`, `ten_gv`, `ho_ten_gv`, `giang_vien`, `ten_giang_vien`, `ho_ten` (splitting multi-lecturer strings separated by `;`, `,`, `/`, or newline cleanly when present).
     - Lecturer phone: `dt_gv`, `dien_thoai_gv`, `so_dien_thoai_gv`, `sdt_gv`, `dt_giang_vien`, `dien_thoai` (normalized via existing `sanitizePhoneNumber`: strip separators, `+84` → `0`, require 8–15 digits, reject junk/placeholders).
     - Subject label: `[ma_mon, ten_mon]` normalized cleanly into `subjects`.
  2. **Job 7 Step 3 (`fetchCourseGroupStudentsFromQLDTTX`)**: Inspect `parsed.data` (e.g. `ds_giang_vien`, `giang_vien`, `to_hoc`, top-level `ma_gv`/`gv`/`dt_gv`) and return extracted lecturers alongside `students` so any lecturer metadata present only in `w-locdssinhvientheotohoc` is also captured.
  3. **Admin On-Demand Backfill (`POST /api/lecturers/sync-from-timetable`)**: Reads already-persisted `StudentTimetableRecord.rawData` and `CourseRegistration.data` from PostgreSQL and feeds them through the exact same pure extractor & upsert repository, populating the directory in seconds without calling external portals (Q2).
- **Rationale**: Zero extra load on `qldttx.pttc1.edu.vn`, immediate day-1 data availability via Admin backfill, and resilient field extraction across QLDTTX payload variations.
- **Alternatives considered**:
  - Adding a new standalone background cron job (rejected — unnecessary portal load and violates Assumptions).
  - Relying solely on `w-locdssinhvientheotohoc` (rejected — misses lecturer phone `dt_gv` already present in `w-locdstkbhockytheodoituong` `ds_nhom_to` and would skip already-scanned course groups).

## 2. Two-Tier Lecturer Deduplication & Manual-Edit Protection

- **Decision**: Add a dedicated Prisma model `Lecturer` with both `maGV String? @unique` and `dedupeKey String @unique` (`"CODE:<MA_GV>"`, `"NAME_PHONE:<hoTenNormalized>|<phone>"`, or `"NAME:<hoTenNormalized>"`), plus `hoTenNormalized` (accent-stripped lowercase Vietnamese string for fast accent-insensitive search), `subjectsJson` (deduplicated JSON string array), `ghiChu`, `isManuallyEdited`, `lastEditedBy`, and `lastSyncedAt`.
  - **When incoming has `maGV`**: look up by `maGV`; if not found, check for a codeless record (`maGV: null`) matching `(hoTenNormalized + phone)` or `hoTenNormalized` and **upgrade/merge** it with `maGV` and `dedupeKey = "CODE:<MA_GV>"` (Q4).
  - **When incoming lacks `maGV`**: match existing record by `(hoTenNormalized + phone)` or `hoTenNormalized` (preferring one that already has `maGV` to avoid splitting an existing coded lecturer); if none exists, create with `maGV: null` (UI displays `"Chưa có mã"`).
  - **Manual-Edit Guard**: Admin edits via `PATCH /api/lecturers/[id]` set `isManuallyEdited = true`. Subsequent Job 7 / backfill runs never overwrite `hoTen`, `soDienThoai` (unless currently empty), or `ghiChu` on manually edited records, while still merging newly discovered `subjects` and updating `lastSyncedAt`.
  - **Concurrency Safety**: Catch Prisma `P2002` unique collisions during concurrent Job 7 workers (`CONCURRENCY = 2`) and retry merge cleanly.
- **Rationale**: Satisfies Q3, Q4, FR-002, FR-003, and SC-001/SC-002 deterministically with zero duplicate coded records and safe codeless upgrades.
- **Alternatives considered**:
  - Skipping lecturers without `maGV` (rejected by user in Q4).
  - Auto-generating fake codes like `GV_001` (rejected by user in Q4).

## 3. Navigation Placement & Authentication / RBAC Boundary

- **Decision**: Register new `NavigationTab = 'lecturers'` mapped to `/lecturers` (with Vietnamese aliases `/giang-vien`, `/danh-sach-giang-vien`), placed inside `StudentNavSection` (gated by `currentUser` so **all authenticated users** — Student, Class Monitor, and Admin — see the menu item and can view/search/copy, while unauthenticated guests do not see it and receive `401` on all `/api/lecturers*` routes). Admin-only capabilities (`POST /api/lecturers/sync-from-timetable`, `PATCH /api/lecturers/[id]`, `GET /api/lecturers/export`, and Job 7 trigger) enforce `checkIsAdmin(authUser.role)` server-side (`403 Forbidden` for non-Admin).
- **Rationale**: Directly implements Q1, Q2, Q3, FR-006, FR-009, and SC-004 while matching the established `StudentNavSection` + `HomeMainContent` + `getHeaderTitle` architecture.
- **Alternatives considered**:
  - Placing under `AdminNavSection` only (rejected by user in Q1).

## 4. Reuse of Existing OOXML Excel Export & Activity Logging

- **Decision**: Reuse `buildXlsxBuffer` from `src/lib/xlsx-export.ts` (zero new npm dependencies!) to generate UTF-8 `.xlsx` files with leading-zero phone preservation (`STT`, `Mã giảng viên`, `Họ và tên`, `Số điện thoại`, `Môn giảng dạy`, `Ghi chú`, `Cập nhật gần nhất`). Add dedicated `ACTIVITY_LOG_ACTIONS` constants (`SYNC_LECTURERS_FROM_TIMETABLE`, `UPDATE_LECTURER_INFO`, `EXPORT_LECTURERS_EXCEL`) for Admin auditability.
- **Rationale**: Follows Reuse-First principle and keeps bundle/dependencies lean with battle-tested XLSX generation.
