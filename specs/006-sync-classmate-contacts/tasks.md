---

description: "Actionable, dependency-ordered task list for syncing classmate phone numbers and emails from QLDTTX semester timetable course groups"
---

# Tasks: Thu Thập Số Điện Thoại Và Email Sinh Viên Từ Thời Khóa Biểu Học Kỳ

**Input**: Design documents from `/specs/006-sync-classmate-contacts/`  
**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/classmate-contacts-sync-api.md](./contracts/classmate-contacts-sync-api.md), [quickstart.md](./quickstart.md)

**Tests**: Included — unit & contract verification suite in `scripts/verify-classmate-contacts-sync.test.ts` plus static typecheck (`npm run lint`) and build (`npm run build`).

**Organization**: Tasks are grouped by user story (`US1`, `US2`, `US3`) to enable independent implementation and testing.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: Maps to user stories from `spec.md` (`[US1]`, `[US2]`, `[US3]`)
- Exact repository-relative file paths are included in every task

---

## Phase 1: Setup (Schema, Migration & Shared Contracts)

**Purpose**: Chuẩn bị cấu trúc dữ liệu PostgreSQL, Prisma Client và các kiểu dữ liệu/hằng số dùng chung cho toàn bộ tính năng.

- [X] T001 Add `ScannedCourseGroup` model and `GlobalSyncBatch.forceRescan` field in `prisma/schema.prisma`
- [X] T002 Create PostgreSQL migration SQL in `prisma/migrations/20261225184000_add_scanned_course_group/migration.sql` and run `npx prisma generate`
- [X] T003 [P] Add `intervalDays?: number` to `SingleJobScheduleConfig` and `classmateContactsJob?: SingleJobScheduleConfig` to `GlobalNightlySyncConfigValue` in `src/lib/globalConfig.ts`
- [X] T004 [P] Add `'SYNC_CLASSMATE_CONTACTS'` to `GlobalJobType`, `forceRescan?: boolean` to `EnqueueGlobalSyncOptions`, and job metadata to `GLOBAL_JOB_DEFINITIONS` in `src/features/external-portal/types/globalSyncQueue.types.ts`
- [X] T005 [P] Add `QLDTTX_COURSE_GROUP_STUDENTS_API_URL` constant in `src/features/external-portal/server/qldttx-server-service/constants.ts`

---

## Phase 2: Foundational (Sanitizer & QLDTTX Course Group Students Fetcher)

**Purpose**: Xây dựng lớp làm sạch dữ liệu thuần (không phụ thuộc DB) và fetcher kết nối API `w-locdssinhvientheotohoc` với cơ chế tự động làm mới phiên.

**⚠️ CRITICAL**: Must complete before User Story 1–3 implementation.

- [X] T006 [P] Implement pure contact sanitization, validation, classmate normalization (`ma_sinh_vien`, `ho_lot`, `ten`, `ma_lop`, `ngay_sinh`, `dien_thoai`, `e_mail`), and fill-only diff helpers in `src/features/external-portal/server/qldttx-server-service/classmateContactsSanitizer.ts`
- [X] T007 Implement `fetchCourseGroupStudentsFromQLDTTX` calling `POST /api/sch/w-locdssinhvientheotohoc` via `postQldttxWithAuth` with soft-401/403 detection, auth error signaling, and response validation in `src/features/external-portal/server/qldttx-server-service/courseGroupStudents.ts`
- [X] T008 Re-export `QLDTTX_COURSE_GROUP_STUDENTS_API_URL`, `fetchCourseGroupStudentsFromQLDTTX`, and contact types in `src/features/external-portal/server/qldttxServerService.ts`

**Checkpoint**: Foundation ready — QLDTTX fetcher and pure sanitizer/merge logic are ready for orchestration and testing.

---

## Phase 3: User Story 1 - Tự động thu thập SĐT & email từ tổ học theo lịch định kỳ 10 ngày (Priority: P1) 🎯 MVP

**Goal**: Chạy tác vụ nền định kỳ 10 ngày/lần cho từng sinh viên đã liên kết QLDTTX, quét toàn bộ học kỳ khả dụng, bỏ qua vĩnh viễn các tổ học đã quét thành công (trừ `forceRescan`), tự động tạo mới hồ sơ `Student` chưa có và chỉ điền bổ sung trường trống cho sinh viên đã có.

**Independent Test**: Mô phỏng 2 tài khoản sinh viên học chung 1 tổ học và 1 tổ học mới; chạy đồng bộ và xác nhận SĐT/email được lưu đúng, tổ học chung chỉ gọi API 1 lần duy nhất, tổ học đã quét bị bỏ qua ở chu kỳ tiếp theo, và scheduler chỉ kích hoạt lại sau đủ 10 ngày.

- [X] T009 [US1] Implement `syncClassmateContactsForStudentAccount` and `clearBatchCourseGroupClaimCache` with multi-semester scanning, DB + in-memory batch deduplication, fill-only updates, new student creation (with `P2002` race handling), and token persistence in `src/features/external-portal/server/classmateContactsSyncService.ts`
- [X] T010 [US1] Add `executeClassmateContactsSync` executor recording detailed per-student counts (`scannedGroupsCount`, `skippedGroupsCount`, `createdStudentsCount`, `phonesFilledCount`, `emailsFilledCount`) in `src/features/external-portal/server/global-sync-queue-server-service/jobExecutors.ts`
- [X] T011 [US1] Route `SYNC_CLASSMATE_CONTACTS` items (passing `batch.forceRescan`) in `src/features/external-portal/server/global-sync-queue-server-service/itemProcessor.ts`
- [X] T012 [US1] Update `getNormalizedGlobalSyncConfig` (default `classmateContactsJob`: `02:00`, `intervalDays: 10`) and extend `isJobDueToRun` to support multi-day `intervalDays` in `src/features/external-portal/server/global-sync-queue-server-service/config.ts`
- [X] T013 [US1] Update `enqueueSingleGlobalJobType` to persist `forceRescan`, enforce active-batch overlap guard for `SYNC_CLASSMATE_CONTACTS` (FR-012), and keep `SYNC_ALL` strictly independent (FR-001) in `src/features/external-portal/server/global-sync-queue-server-service/enqueue.ts`
- [X] T014 [US1] Update `recalculateGlobalBatchCounts` to release batch course-group claim cache and reset `classmateContactsJob` 10-day cycle (`lastSyncDate`, `lastSyncAt`, `lastStatus`) whenever a `SYNC_CLASSMATE_CONTACTS` batch completes (both cron and manual runs) in `src/features/external-portal/server/global-sync-queue-server-service/batchCounts.ts`
- [X] T015 [US1] Integrate Job 7 (`classmateContactsJob`) scheduled check into `runGlobalNightlySyncScheduler` in `src/features/external-portal/server/global-sync-queue-server-service/scheduler.ts`

**Checkpoint**: User Story 1 complete — automatic 10-day classmate contact collection works end-to-end on the backend.

---

## Phase 4: User Story 2 - Quản trị viên cấu hình lịch chạy, kích hoạt thủ công và theo dõi tiến độ (Priority: P2)

**Goal**: Cho phép quản trị viên bật/tắt, chỉnh giờ chạy & chu kỳ ngày (mặc định 10 ngày), kích hoạt chạy thủ công (mặc định bỏ qua tổ học đã quét hoặc tùy chọn "Quét lại toàn bộ"), và theo dõi tiến độ/tổng số tổ học đã quét trên màn hình Quản lý Hàng đợi Global.

**Independent Test**: Mở màn hình quản trị Global Sync, kiểm tra modal cài đặt hiển thị Job 7 với giờ chạy và chu kỳ ngày, lưu cấu hình qua `/api/global-sync`, kích hoạt chạy thủ công ở cả hai chế độ mặc định và "Quét lại toàn bộ", kiểm tra tiến độ và báo cáo kết quả từng tài khoản.

- [X] T016 [US2] Return `scannedCourseGroupsCount` from `getGlobalSyncQueueStatus` in `src/features/external-portal/server/global-sync-queue-server-service/queueManagement.ts`
- [X] T017 [US2] Update `POST /api/global-sync` schema & handlers to accept `forceRescan`, normalize/validate `classmateContactsJob` (`scheduleTime`, `intervalDays` 1..365), and preserve admin-only access in `src/app/api/global-sync/route.ts`
- [X] T018 [P] [US2] Add `forceRescan?` to `EnqueueGlobalSyncJobOptions`, `scannedCourseGroupsCount` to hook state, and default `classmateContactsJob` config across `src/features/external-portal/hooks/use-global-sync-queue/types.ts`, `src/features/external-portal/hooks/use-global-sync-queue/constants.ts`, and `src/features/external-portal/hooks/useGlobalSyncQueue.ts`
- [X] T019 [P] [US2] Add `intervalDays?` and `classmateContactsJob` to Admin UI config form types and mapping helper in `src/features/external-portal/components/global-sync-queue-manager/types.ts` and `src/features/external-portal/components/global-sync-queue-manager/utils.ts`
- [X] T020 [US2] Add Job 7 (bật/tắt, giờ chạy `HH:mm`, chu kỳ ngày `intervalDays`) to `src/features/external-portal/components/global-sync-queue-manager/SyncConfigModal.tsx`
- [X] T021 [US2] Add standalone Job 7 trigger card (showing 10-day interval, scanned course groups badge, default run button, and "Quét lại toàn bộ" toggle/option) and wire props in `src/features/external-portal/components/global-sync-queue-manager/QuickActionTriggerCards.tsx`, `src/features/external-portal/components/global-sync-queue-manager/QueueHeaderSection.tsx`, and `src/features/external-portal/components/GlobalSyncQueueManager.tsx`

**Checkpoint**: User Story 2 complete — Admin UI & API fully support scheduling, manual default/force-rescan execution, and monitoring.

---

## Phase 5: User Story 3 - Bảo toàn dữ liệu sạch, cô lập lỗi & kiểm thử tự động toàn diện (Priority: P2)

**Goal**: Xác minh bằng bộ kiểm thử tự động toàn bộ quy tắc làm sạch dữ liệu, chống ghi đè, xử lý danh sách rỗng, cô lập lỗi từng tổ học/tài khoản, tự làm mới token, lịch 10 ngày và chống chồng chéo đợt chạy.

**Independent Test**: Chạy `npx tsx --test scripts/verify-classmate-contacts-sync.test.ts` đạt 100% PASS cho mọi kịch bản kiểm thử đơn vị và hợp đồng.

- [X] T022 [US3] Write comprehensive automated unit and contract tests covering sanitizer, fill-only merge, `w-locdssinhvientheotohoc` request/response & auth refresh, empty roster handling, permanent skip vs force-rescan intra-batch deduplication, error isolation, 10-day scheduler, and `SYNC_ALL` independence in `scripts/verify-classmate-contacts-sync.test.ts`

---

## Phase 6: Polish & Cross-Cutting Verification

**Purpose**: Kiểm chứng tĩnh, build production, rà soát độ dài file/kiến trúc và đảm bảo không có lỗi hồi quy.

- [X] T023 Run automated test suites (`npx tsx --test scripts/verify-classmate-contacts-sync.test.ts` and `npx tsx --test scripts/verify-auth-cache-fix.test.ts`), static typecheck (`npm run lint`), and production build (`npm run build`)
- [X] T024 Verify file sizes, clean imports, and alignment against `specs/006-sync-classmate-contacts/quickstart.md` and `specs/006-sync-classmate-contacts/spec.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: T001 → T002 (Prisma schema then migration + generate); T003, T004, T005 can run in parallel with T001.
- **Phase 2 (Foundational)**: T006 parallel with T005; T007 depends on T005 & T006; T008 depends on T007.
- **Phase 3 (US1 - MVP)**: Depends on Phase 1 & Phase 2 completion. T009 → T010 → T011; T012 → T015; T013 & T014 depend on T009/T012.
- **Phase 4 (US2)**: Depends on Phase 3 (specifically T004, T012, T013). T016 & T017 backend; T018 & T019 parallel; T020 & T021 UI components.
- **Phase 5 (US3)**: Depends on Phase 2 & Phase 3 completion (T022).
- **Phase 6 (Polish)**: Depends on all previous phases (T023, T024).

### Parallel Execution Examples

- **Phase 1**: T003, T004, T005 in parallel alongside T001.
- **Phase 4**: T018 and T019 in parallel once T003/T004/T017 contracts are in place.

## Implementation Strategy

- **MVP Scope**: Phase 1 + Phase 2 + Phase 3 (User Story 1) delivers full automated 10-day classmate contact collection with permanent course-group deduplication, fill-only updates, and new student creation.
- **Full Delivery**: Adding Phase 4 (Admin UI & API config/manual force-rescan) + Phase 5 (Automated test suite) + Phase 6 (lint/build/audit) fulfills 100% of FR-001 through FR-014 and SC-001 through SC-006.

---

## Phase 7: Convergence

- [X] T025 Aggregate and display batch-level classmate contact scan totals (scanned groups, skipped groups, newly created students, phones filled, emails filled) for `SYNC_CLASSMATE_CONTACTS` batches in `src/features/external-portal/server/global-sync-queue-server-service/queueManagement.ts`, `src/features/external-portal/hooks/useGlobalSyncQueue.ts`, `src/features/external-portal/components/global-sync-queue-manager/BatchSelectorHeader.tsx`, and `src/features/external-portal/components/GlobalSyncQueueManager.tsx` per FR-013, US2/AC3 (partial)
- [X] T026 Reject soft-401/403 and `{ result: false }` responses in `fetchStudentSemestersFromQLDTTX` (`src/features/external-portal/server/qldttx-server-service/timetable.ts`) and `fetchSemesterCoursesFromQLDTTX` (`src/features/external-portal/server/qldttx-server-service/courses.ts`) and add unit tests in `scripts/verify-classmate-contacts-sync.test.ts` so expired credentials fail the student item cleanly instead of silently returning empty semesters per FR-010, FR-011, US3/AC3 (partial)
