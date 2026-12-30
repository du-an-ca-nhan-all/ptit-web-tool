# Tasks: Thu Thập & Màn Hình Danh Sách Giảng Viên Từ Job 7 (SĐT & Email TKB)

**Input**: Design documents from `/specs/016-lecturers-directory-job7/`  
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/lecturers-api-and-sync.md`, `quickstart.md`

**Tests**: Included as automated unit & integration tests under `tests/lecturers/` using Node.js built-in test runner (`npx tsx --test`).

**Organization**: Tasks are grouped by User Story (`US1`–`US4`) so each increment is independently implementable and testable.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: User story label (`[US1]`..`[US4]`) for story phases only
- Every task includes exact repository file paths

---

## Phase 1: Setup (Database Schema, Migration & Shared Types)

**Purpose**: Create the additive `Lecturer` Prisma model and SQL migration, shared TypeScript types, and audit action constants.

- [X] T001 Add `Lecturer` model (with `dedupeKey`, `maGV`, `hoTen`, `hoTenNormalized`, `soDienThoai`, `subjectsJson`, `ghiChu`, `isManuallyEdited`, `lastEditedBy`, `lastSyncedAt` and indexes) in `prisma/schema.prisma`
- [X] T002 Create additive SQL migration for the `Lecturer` table and unique/search indexes in `prisma/migrations/20261230233500_add_lecturer_directory/migration.sql`
- [X] T003 [P] Add shared lecturer DTOs, filter/sort query params, stats, edit payload, and backfill summary types in `src/features/lecturers/types/lecturer.types.ts`
- [X] T004 [P] Add audit log action constants (`SYNC_LECTURERS_FROM_TIMETABLE`, `UPDATE_LECTURER_INFO`, `EXPORT_LECTURERS_EXCEL`) in `src/features/activity-logs/types/activityLogActions.ts`

---

## Phase 2: Foundational (Sanitizer, Two-Tier Dedupe Repository & Auth Guard)

**Purpose**: Core lecturer extraction, phone/name/code normalization, two-tier deduplication + manual-edit-protected persistence, stored-TKB backfill, and auth/Admin guard helpers required by all user stories.

**⚠️ CRITICAL**: Complete Phase 2 before integrating Job 7 and API/UI layers.

- [X] T005 [P] Implement pure lecturer extraction (from `ds_nhom_to`, `w-locdssinhvientheotohoc`, and stored TKB/CourseRegistration JSON), Vietnamese normalization, phone sanitization, multi-lecturer splitting, subject merging, and batch deduplication in `src/features/lecturers/server/lecturerSanitizer.ts`
- [X] T006 [P] Implement authenticated user & Admin-only API guard helpers (`requireAuthenticatedUser`, `requireAdminUser`) in `src/features/lecturers/server/lecturerAuthGuard.ts`
- [X] T007 Implement `lecturerRepository.ts` (`persistLecturersBatch` with two-tier dedupe by `maGV` / `(hoTenNormalized + phone)` / codeless code-upgrade, `isManuallyEdited` protection, `P2002` concurrency fallback, Admin manual update `updateLecturerById`, and `syncLecturersFromStoredTimetables` backfill) in `src/features/lecturers/server/lecturerRepository.ts`
- [X] T008 [P] Write unit tests for extraction, multi-lecturer splitting, phone normalization, two-tier dedupe, codeless upgrade, manual-edit protection, and `P2002` concurrency in `tests/lecturers/lecturerSanitizerAndRepository.test.ts`

**Checkpoint**: Prisma schema, sanitizer, repository, and auth guard are ready and tested.

---

## Phase 3: User Story 1 - Tự động thu thập và lưu trữ thông tin giảng viên trong Job 7 (Priority: P1) 🎯 MVP

**Goal**: Automatically extract and persist lecturers from existing QLDTTX responses inside Job 7 (both linked accounts and default-password accounts, including already-scanned course groups via semester course list) with fault isolation and batch summary reporting.

**Independent Test**: Verified via unit/integration tests in `tests/lecturers/lecturerQueryExportAndJob7.test.ts` and existing `tests/job7-default-password/*.test.ts` confirming lecturer extraction during Job 7, zero extra HTTP calls, fault isolation when lecturer persistence throws, and accurate batch summary aggregation.

### Implementation for User Story 1

- [X] T009 [P] [US1] Extend `fetchCourseGroupStudentsFromQLDTTX` to also extract any lecturer metadata present in `w-locdssinhvientheotohoc` response alongside students in `src/features/external-portal/server/qldttx-server-service/courseGroupStudents.ts`
- [X] T010 [P] [US1] Extend `ClassmateContactsItemResultData` and `ClassmateContactsSyncDeps` with lecturer count fields (`lecturersSeenCount`, `createdLecturersCount`, `updatedLecturersCount`) and `persistLecturers` dep in `src/features/external-portal/server/classmate-contacts-sync-service/repository.ts`
- [X] T011 [US1] Extract and fault-isolatedly persist lecturers from `semRes.rawNhomTo`/`semRes.courses` and `fetchCourseGroupStudents` results inside `syncClassmateContactsForStudentAccount` in `src/features/external-portal/server/classmateContactsSyncService.ts`
- [X] T012 [P] [US1] Aggregate `createdLecturersCount` and `updatedLecturersCount` in `ClassmateContactsBatchSummary` and `aggregateClassmateContactsSummaryFromRows` in `src/features/external-portal/server/global-sync-queue-server-service/queueManagement.ts`
- [X] T013 [P] [US1] Expose `createdLecturersCount` and `updatedLecturersCount` in frontend `ClassmateContactsBatchSummary` type and Job 7 summary badges in `src/features/external-portal/hooks/use-global-sync-queue/types.ts` and `src/features/external-portal/components/global-sync-queue-manager/BatchSelectorHeader.tsx`

**Checkpoint**: Job 7 automatically collects lecturers across all semesters and reports counts in batch summaries with 0% regression.

---

## Phase 4: User Story 2 & User Story 3 - Menu điều hướng, Màn hình Danh Sách Giảng Viên, Tìm kiếm, Lọc, Sắp xếp & Thao tác Quản trị (Priority: P1–P2)

**Goal**: Provide authenticated read/search/filter/sort/pagination API, Admin-only backfill/edit/Excel-export APIs, a dedicated **Danh Sách Giảng Viên** menu item (`/lecturers`) visible to all logged-in users, and a responsive Desktop/Mobile directory screen with quick copy/`tel:`, subjects display, and Admin edit/backfill/export controls.

**Independent Test**: Verified via unit tests for query/search/filter/sort/pagination and XLSX export in `tests/lecturers/lecturerQueryExportAndJob7.test.ts` plus full TypeScript/Next.js build verification.

### Implementation for User Stories 2 & 3

- [X] T014 [P] [US2] Implement `lecturerQueryService.ts` (accent-insensitive search across `maGV`, `hoTen`, `soDienThoai`, `subjects`, phone filter, sort by `hoTen`/`maGV`/`updatedAt`, pagination, and KPI stats) in `src/features/lecturers/server/lecturerQueryService.ts`
- [X] T015 [P] [US3] Implement `lecturerExportService.ts` reusing `buildXlsxBuffer` (`STT`, `Mã giảng viên`, `Họ và tên`, `Số điện thoại`, `Môn giảng dạy`, `Ghi chú`, `Cập nhật gần nhất`) in `src/features/lecturers/server/lecturerExportService.ts`
- [X] T016 [P] [US2] Create `GET /api/lecturers` authenticated route handler in `src/app/api/lecturers/route.ts`
- [X] T017 [P] [US2] Create `POST /api/lecturers/sync-from-timetable` Admin-only stored-TKB backfill route handler with audit logging in `src/app/api/lecturers/sync-from-timetable/route.ts`
- [X] T018 [P] [US3] Create `PATCH /api/lecturers/[id]` Admin-only manual edit route handler (Zod validation, phone check, `409` duplicate `maGV` check, audit logging) in `src/app/api/lecturers/[id]/route.ts`
- [X] T019 [P] [US3] Create `GET /api/lecturers/export` Admin-only XLSX download route handler with audit logging in `src/app/api/lecturers/export/route.ts`
- [X] T020 [P] [US2] Register `'lecturers'` navigation tab, `/lecturers` + Vietnamese URL aliases, and header title in `src/types/navigation/types.ts`, `src/types/navigation/constants.ts`, `src/types/navigation/utils.ts`, and `src/components/layout/header/utils.ts`
- [X] T021 [P] [US3] Build Admin edit modal (`LecturerEditModal.tsx`) for editing Mã GV, Họ và tên, Số điện thoại, and Ghi chú in `src/features/lecturers/components/LecturerEditModal.tsx`
- [X] T022 [US2] Build responsive `LecturersDirectoryScreen.tsx` (KPI cards, search/phone-filter/sort bar, desktop table & mobile cards with "Chưa có mã" / "Chưa cập nhật" / subject badges / quick copy & `tel:`, pagination, empty state, and Admin-only Backfill / Export Excel / Edit controls) and feature barrel in `src/features/lecturers/components/LecturersDirectoryScreen.tsx` and `src/features/lecturers/index.ts`
- [X] T023 [US2] Add authenticated **Danh Sách Giảng Viên** menu item to sidebar and wire `activeTab === 'lecturers'` rendering in `src/components/layout/sidebar/StudentNavSection.tsx` and `src/components/layout/home-main-content/renderClassAndMonitorTabs.tsx`

**Checkpoint**: Menu, APIs, and responsive UI are fully wired for all authenticated roles and Admin management actions.

---

## Phase 5: User Story 4 - Kiểm thử Bảo mật Phân quyền, Xuất Excel & Tích hợp Job 7 (Priority: P2)

**Goal**: Verify unauthenticated blocking (`401`), Student/Monitor read access + Admin-action denial (`403`), XLSX binary output preserving leading zeros & UTF-8 Vietnamese, and Job 7 lecturer extraction fault-isolation & batch aggregation.

**Independent Test**: Run `npx tsx --test tests/lecturers/*.test.ts` and `npx tsx --test tests/job7-default-password/*.test.ts` with 100% pass rate.

### Implementation for User Story 4

- [X] T024 [US4] Write comprehensive unit & integration tests covering search/filter/sort/pagination, XLSX UTF-8/leading-zero export, auth/Admin RBAC guards, Job 7 lecturer extraction & fault isolation, and batch summary aggregation in `tests/lecturers/lecturerQueryExportAndJob7.test.ts`

---

## Phase 6: Polish, Database Sync & Full Verification

**Purpose**: Regenerate Prisma Client (and apply migration if DB reachable), run full repository test suite, TypeScript static check, and Next.js production build.

- [X] T025 Run `npx prisma generate` (and apply schema via `npx prisma migrate deploy` or verify migration SQL) so generated Prisma Client includes `Lecturer`
- [X] T026 Run full test suites (`npx tsx --test tests/lecturers/*.test.ts`, `npx tsx --test tests/job7-default-password/*.test.ts`, `npx tsx --test tests/**/*.test.ts`) and fix any failures
- [X] T027 Run TypeScript static analysis (`npm run lint`) and Next.js production build (`npm run build`) verifying zero errors across all routes

---

## Dependencies & Execution Order

- **Phase 1 (T001–T004)**: T001–T002 define schema/migration; T003–T004 run in parallel.
- **Phase 2 (T005–T008)**: Depends on Phase 1 (`T003`); T005, T006 run in parallel; T007 depends on T001, T005; T008 tests T005 & T007.
- **Phase 3 (US1 — T009–T013)**: Depends on Phase 2 (`T005`, `T007`); T009, T010, T012, T013 run in parallel; T011 depends on T009, T010.
- **Phase 4 (US2/US3 — T014–T023)**: Depends on Phase 2 (`T005`–`T007`); T014–T021 run in parallel; T022 depends on T021; T023 depends on T020 & T022.
- **Phase 5 (US4 — T024)**: Depends on Phases 3 & 4.
- **Phase 6 (T025–T027)**: Final verification gate.
