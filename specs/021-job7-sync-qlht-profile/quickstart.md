# Quickstart Validation Guide: Đồng Bộ Hồ Sơ Sinh Viên QLHT Trong Job 7

**Feature**: `021-job7-sync-qlht-profile` | **Date**: 2026-12-31

## Prerequisites

- Node.js 20+ and npm dependencies installed (`npm install` already completed).
- No database migrations required (all fields exist on `Student` and `GlobalSyncQueueItem`).

## Automated Verification Commands

1. **Run the new Job 7 QLHT Profile Sync test suite**:
   ```bash
   npx tsx --test tests/job7-default-password/job7QlhtProfileSync.test.ts
   ```
   Expected: 100% tests pass covering:
   - US1: Linked account & default-password account both sync all 8 QLHT profile fields + fill empty `hoTen`/`maLop` using Job 6 overwrite-with-valid-latest merge rules (preserving valid stored fields on empty/placeholder incoming values, auto-creating missing `Student`, running even when 0 new course groups exist, reusing single session token with token refresh propagation, zero `ExternalAccount`/`User` touch or secret leakage for default-password accounts).
   - US2: Full fault isolation across all combinations (TKB OK + Profile fail → `SUCCESS`; TKB transient fail + Profile OK → `SUCCESS`; all steps fail → `FAILED` and NEVER `CHANGED`; Profile `AUTH_REJECTED` on default-password → `CHANGED` while preserving prior TKB/grade data; HTTP 429/503/timeout NEVER misclassified as `AUTH_REJECTED`).
   - US3: Queue item messages (`Hồ sơ QLHT: X/8 trường (...)` and error reasons), `aggregateClassmateContactsSummaryFromRows` counting `profilesSyncedCount` / `profilesFailedCount` across both sources, and backward compatibility with legacy Job 7 rows.

2. **Run existing Job 7 & related regression test suites**:
   ```bash
   npx tsx --test tests/job7-default-password/job7DefaultPasswordAccounts.test.ts tests/job7-default-password/job7DefaultPwdGrades.test.ts tests/lecturers/lecturerQueryExportAndJob7.test.ts scripts/verify-classmate-contacts-sync.test.ts
   ```
   Expected: All existing Job 7 tests pass with 0 regressions.

3. **Run TypeScript static typecheck / lint**:
   ```bash
   npm run lint
   ```
   Expected: Exits with code `0` (zero TypeScript errors across the workspace).

4. **Run Next.js production build verification** (optional sanity check):
   ```bash
   npm run build
   ```
   Expected: Clean production build with zero compilation errors.

## Manual UI Smoke Verification (Admin)

1. Sign in as **Admin** and open **Quản lý Hàng đợi Đồng bộ Global**.
2. Verify **Job 7: SĐT & Email TKB** trigger card and **Cài Đặt Lịch Chạy Tự Động Từng Job** modal both clearly state that Job 7 also syncs **Hồ Sơ SV QLHT** (for both linked and default-password accounts).
3. Trigger a Job 7 run (or view an active/completed Job 7 batch):
   - Confirm each processed queue item row (both `[TK liên kết]` and `[MK mặc định]`) displays `Hồ sơ QLHT: X/8 trường (...)` (or a concise error reason if failed).
   - Confirm the Job 7 batch summary bar displays `Hồ sơ SV QLHT: N` (and `Lỗi hồ sơ QLHT: M` when `M > 0`).
4. Select an older historical Job 7 batch (from before this release) and confirm it renders cleanly with `Hồ sơ SV QLHT: 0` and zero UI errors.
5. Open **Quản lý toàn bộ sinh viên** and confirm updated profile fields (`Ngày sinh`, `Giới tính`, `SĐT`, `CMND`, `Email 1/2`, `Nơi sinh`, `Quốc tịch`) appear immediately in the table, 360° drawer, and Excel export.
