---

description: "Actionable task breakdown for Job 8 QLDTTX Default Password Check & /admin/students integration"
---

# Tasks: Tác Vụ Kiểm Tra Mật Khẩu Mặc Định Cổng QLDTTX Và Hiển Thị Tại Quản Lý Sinh Viên

**Input**: Design documents from `/specs/008-default-password-check/`  
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/default-password-check-api.md`, `quickstart.md`

**Tests**: Automated unit & contract tests are included as explicit verification tasks in Phase 6 per plan.md Verification Gate.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each increment.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: Maps to user stories from `spec.md` (`[US1]`, `[US2]`, `[US3]`, `[US4]`)
- Every task includes exact repository file paths

---

## Phase 1: Setup (Schema & Migration)

**Purpose**: Extend the `Student` schema with default-password audit columns (zero secret persistence) and generate Prisma Client.

- [X] T001 Extend `Student` model with `qldttxDefaultPwdStatus` (default `"UNCHECKED"`), `qldttxDefaultPwdCheckedAt`, `qldttxDefaultPwdError`, and index `@@index([qldttxDefaultPwdStatus])` in `prisma/schema.prisma`
- [X] T002 Create PostgreSQL idempotent migration SQL adding the 3 `Student` columns and index in `prisma/migrations/20261226214500_add_student_default_password_check/migration.sql`
- [X] T003 Regenerate Prisma Client via `npx prisma generate` so TypeScript types reflect the new `Student` fields
- [X] T004 [P] Add `ADMIN_CHECK_DEFAULT_PASSWORD` constant to `src/features/activity-logs/types/activityLogActions.ts`

---

## Phase 2: Foundational (Shared Pure Utilities, Probe & Global Config)

**Purpose**: Core shared primitives required by all user stories (DOB normalization, QLDTTX auth probe, global schedule config types/defaults).

**⚠️ CRITICAL**: Must complete before Phase 3+ user stories begin.

- [X] T005 [P] Create pure date-of-birth normalizer (`normalizeDobToDefaultPassword`, `hasValidDobForDefaultPassword`, `computeMissingProfileEnrichmentDiff`, `ENRICHABLE_PROFILE_FIELD_LABELS`) in `src/features/external-portal/utils/defaultPasswordNormalizer.ts`
- [X] T006 [P] Create QLDTTX login probe (`probeQldttxDefaultPasswordLogin`) distinguishing `USING_DEFAULT`, `CHANGED`, and `ERROR` (timeout/network/429/5xx/WAF) in `src/features/external-portal/server/qldttx-server-service/defaultPasswordProbe.ts`
- [X] T007 Export `probeQldttxDefaultPasswordLogin` from `src/features/external-portal/server/qldttxServerService.ts`
- [X] T008 [P] Add `defaultPasswordCheckJob?: SingleJobScheduleConfig` to `GlobalNightlySyncConfigValue` in `src/lib/globalConfig.ts`
- [X] T009 [P] Add `'CHECK_DEFAULT_PASSWORD'` to `GlobalJobType` and `GLOBAL_JOB_DEFINITIONS` (50-day default cycle) in `src/features/external-portal/types/globalSyncQueue.types.ts`

**Checkpoint**: Foundation ready — DOB normalizer, QLDTTX probe, and schema/config types are complete.

---

## Phase 3: User Story 1 - Tác vụ nền độc lập tự động kiểm tra mật khẩu mặc định & bổ sung hồ sơ trống (Priority: P1) 🎯 MVP

**Goal**: Implement Job 8 (`CHECK_DEFAULT_PASSWORD`) with 50-day default schedule, target filtering (all students without a system account & valid DOB), smart skip/re-check (`CHANGED` skipped on default runs, `USING_DEFAULT`/`UNCHECKED`/`ERROR`/`INVALID_DOB` checked), ephemeral-session fill-missing-only profile enrichment, sequential pacing, overlap protection, and circuit breaker.

**Independent Test**: Enqueue `CHECK_DEFAULT_PASSWORD` with mock/sample students (no system account + valid DOB using default password, already changed password, invalid DOB, existing system account) and verify status persistence, fill-missing-only enrichment without overwriting existing fields, zero password/token storage, skip behavior on subsequent default runs, and 50-day schedule reset.

- [X] T010 [US1] Implement default-password check orchestrator (`checkDefaultPasswordForStudent`, circuit breaker state helpers `recordDefaultPasswordPortalOutcome`, `clearDefaultPasswordBatchFailureCount`, `MAX_CONSECUTIVE_PORTAL_ERRORS`) in `src/features/external-portal/server/defaultPasswordCheckService.ts`
- [X] T011 [P] [US1] Add `DEFAULT_DEFAULT_PASSWORD_CHECK_INTERVAL_DAYS = 50` and `defaultPasswordCheckJob` normalization (`03:00`, `50` days) in `src/features/external-portal/server/global-sync-queue-server-service/config.ts`
- [X] T012 [US1] Update `enqueueSingleGlobalJobType` to guard overlapping `CHECK_DEFAULT_PASSWORD` batches, select students with `user: { is: null }`, mark invalid-DOB students directly as `INVALID_DOB`, skip `CHANGED` when `forceRescan` is false, and keep `SYNC_ALL` strictly unchanged in `src/features/external-portal/server/global-sync-queue-server-service/enqueue.ts`
- [X] T013 [US1] Add `executeDefaultPasswordCheck` (re-checking `user === null`, persisting result, enriching missing fields via ephemeral token, and cancelling remaining batch items when circuit breaker trips) in `src/features/external-portal/server/global-sync-queue-server-service/jobExecutors.ts`
- [X] T014 [US1] Route `CHECK_DEFAULT_PASSWORD` items BEFORE the `ExternalAccount` lookup in `src/features/external-portal/server/global-sync-queue-server-service/itemProcessor.ts`
- [X] T015 [US1] Enforce sequential execution (`concurrency = 1`) with safe `1200ms` pacing between `CHECK_DEFAULT_PASSWORD` items in `src/features/external-portal/server/global-sync-queue-server-service/worker.ts`
- [X] T016 [US1] Clear circuit-breaker counter and reset the 50-day schedule cycle on terminal `CHECK_DEFAULT_PASSWORD` batches in `src/features/external-portal/server/global-sync-queue-server-service/batchCounts.ts`
- [X] T017 [US1] Add Job 8 (`defaultPasswordCheckJob`, 50-day cycle) trigger logic to `runGlobalNightlySyncScheduler` in `src/features/external-portal/server/global-sync-queue-server-service/scheduler.ts`
- [X] T018 [US1] Add `defaultPasswordStats` and `activeBatchDefaultPwdSummary` aggregation (`aggregateDefaultPasswordSummaryFromRows`) in `src/features/external-portal/server/global-sync-queue-server-service/queueManagement.ts` and support `defaultPasswordCheckJob` (default `50` days) in `src/app/api/global-sync/route.ts`

**Checkpoint**: Job 8 backend pipeline, scheduler (50 days), circuit breaker, and API are fully functional.

---

## Phase 4: User Story 2 - Hiển thị thống kê, trạng thái, bộ lọc, hồ sơ 360° & xuất Excel trên `/admin/students` (Priority: P1)

**Goal**: Expose default-password audit status across every surface of `/admin/students` (global/filtered statistics with click-to-filter, table column & presets, advanced filter & chip, 360° detail drawer, mobile cards, and Excel `.xlsx` export without any passwords).

**Independent Test**: Query `/api/admin/students?defaultPwdStatus=USING_DEFAULT`, inspect `globalStats.defaultPassword` and `filteredStats.defaultPassword`, verify `AdminStudentsTable` / `StudentDetailDrawer` rendering, and verify `.xlsx` export includes both new columns with zero password leakage.

- [X] T019 [P] [US2] Add `DefaultPasswordCheckStatus`, `AdminStudentDefaultPasswordSummary`, `'qldttxDefaultPwd'` column key, `defaultPasswordCheck` row field, `defaultPassword` stats group, and `defaultPwdStatus` filter field in `src/features/admin-students/types/adminStudents.types.ts`
- [X] T020 [P] [US2] Add `'qldttxDefaultPwd'` column definition, update column presets (`OVERVIEW`, `ACCOUNT_SECURITY`, `PORTALS_TELEGRAM`, `ALL`), add `defaultPwdStatus: 'ALL'` default filter, and export `DEFAULT_PASSWORD_STATUS_LABELS` in `src/features/admin-students/constants/columns.ts`
- [X] T021 [US2] Parse, detect active state, and build Prisma `where` clause for `defaultPwdStatus` in `src/features/admin-students/server/adminStudentsQueryBuilder.ts`
- [X] T022 [P] [US2] Compute `stats.defaultPassword` counts (`usingDefault`, `changed`, `unchecked`, `invalidDob`, `error`, `checkedTotal`, `eligibleWithoutAccount`) in `src/features/admin-students/server/adminStudentsStatsService.ts`
- [X] T023 [P] [US2] Map `qldttxDefaultPwdStatus`, `qldttxDefaultPwdCheckedAt`, and `qldttxDefaultPwdError` into `defaultPasswordCheck` on `AdminStudentRow` & `AdminStudentDetail` in `src/features/admin-students/server/adminStudentsReadService.ts`
- [X] T024 [P] [US2] Append `MK mặc định QLDTTX` and `Kiểm tra MK mặc định lúc` columns (strictly zero passwords) to Excel `.xlsx` export in `src/features/admin-students/server/adminStudentsExportService.ts`
- [X] T025 [US2] Wire `defaultPwdStatus` query parameter into `buildAdminStudentsQueryParams` in `src/features/admin-students/hooks/useAdminStudents.ts`
- [X] T026 [P] [US2] Add interactive **Bảo Mật MK Mặc Định QLDTTX** statistics panel card (supporting Global/Filtered scope toggle and click-to-filter pills) in `src/features/admin-students/components/AdminStudentsStatsPanel.tsx`
- [X] T027 [P] [US2] Add `MK mặc định QLDTTX` filter dropdown and removable active filter chip in `src/features/admin-students/components/AdminStudentsFiltersBar.tsx`
- [X] T028 [P] [US2] Render `qldttxDefaultPwd` color-coded badge and last-checked time in `src/features/admin-students/components/AdminStudentsTable.tsx`
- [X] T029 [P] [US2] Render `qldttxDefaultPwd` badge in `src/features/admin-students/components/AdminStudentsMobileCards.tsx`
- [X] T030 [P] [US2] Render default-password audit section (status, timestamp, error note) in `src/features/admin-students/components/StudentDetailDrawer.tsx`

**Checkpoint**: `/admin/students` displays complete default-password statistics, column, filters, 360° details, and Excel export.

---

## Phase 5: User Story 3 - Giao diện cấu hình lịch Job 8, kích hoạt thủ công & kiểm tra đơn lẻ trên `/admin/students` (Priority: P2)

**Goal**: Provide the standalone **Job 8** trigger card (matching Job 7 UX with 50-day badge, checked/using-default counters, and "Kiểm tra lại toàn bộ" checkbox), schedule settings in `SyncConfigModal`, batch summary strip in `BatchSelectorHeader`, and Admin-only single-student quick check API + UI buttons on `/admin/students` (strictly enabled only for students without a system account & valid DOB).

**Independent Test**: Open Sync Config modal to verify/save Job 8 (50 days, 03:00), inspect Job 8 card & batch summary strip, and invoke single-student check from `/admin/students` verifying 400 rejection when student already has a system account, disabled tooltip in UI, live refresh of stats/row/drawer, and `ActivityLog` entry.

- [X] T031 [P] [US3] Add `DefaultPasswordBatchSummary` and `DefaultPasswordGlobalStats` types in `src/features/external-portal/hooks/use-global-sync-queue/types.ts` and default `defaultPasswordCheckJob` (`03:00`, `50` days) in `src/features/external-portal/hooks/use-global-sync-queue/constants.ts`
- [X] T032 [US3] Expose `defaultPasswordStats` and `activeBatchDefaultPwdSummary` from `src/features/external-portal/hooks/useGlobalSyncQueue.ts`
- [X] T033 [P] [US3] Add `'defaultPasswordCheckJob'` to `JobConfigKey` and `SyncConfigFormState` in `src/features/external-portal/components/global-sync-queue-manager/types.ts` and map defaults (`03:00`, `50` days) in `src/features/external-portal/components/global-sync-queue-manager/utils.ts`
- [X] T034 [P] [US3] Add Job 8 (`defaultPasswordCheckJob`, 50-day interval input) to `src/features/external-portal/components/global-sync-queue-manager/SyncConfigModal.tsx`
- [X] T035 [P] [US3] Add standalone **Job 8: MK Mặc Định QLDTTX** card (50-day cycle badge, checked/default counters, "Kiểm tra lại toàn bộ" toggle, independent trigger) in `src/features/external-portal/components/global-sync-queue-manager/QuickActionTriggerCards.tsx`
- [X] T036 [US3] Forward `defaultPasswordStats`, `activeBatchDefaultPwdSummary`, and update Job 8 header/batch summary in `src/features/external-portal/components/global-sync-queue-manager/QueueHeaderSection.tsx`, `src/features/external-portal/components/global-sync-queue-manager/BatchSelectorHeader.tsx`, and `src/features/external-portal/components/GlobalSyncQueueManager.tsx`
- [X] T037 [US3] Implement single-student default-password check service (`checkSingleAdminStudentDefaultPassword`) with system-account guard, DOB validation, FR-010 enrichment, and `ActivityLog` recording in `src/features/admin-students/server/adminStudentDefaultPwdService.ts`
- [X] T038 [US3] Create Admin-only route handler `POST /api/admin/students/[maSV]/check-default-password` (using Next.js 16 `await context.params`) in `src/app/api/admin/students/[maSV]/check-default-password/route.ts`
- [X] T039 [US3] Add `checkingDefaultPwdMaSV` state and `handleCheckDefaultPassword` action in `src/features/admin-students/hooks/useAdminStudents.ts` and wire props in `src/features/admin-students/components/AdminStudentsManager.tsx`
- [X] T040 [P] [US3] Add single-student **Kiểm tra MK mặc định** button (enabled only when `!account.exists && hasValidDobForDefaultPassword(ngaySinh)`, disabled with explanatory tooltip otherwise) in `src/features/admin-students/components/AdminStudentsTable.tsx` and `src/features/admin-students/components/AdminStudentsMobileCards.tsx`
- [X] T041 [P] [US3] Add **Kiểm tra lại MK mặc định** action button with the same eligibility guard & loading spinner inside `src/features/admin-students/components/StudentDetailDrawer.tsx`

**Checkpoint**: Full Job 8 UI + single-student `/admin/students` quick-check workflow is complete.

---

## Phase 6: User Story 4 & Polish - Security Guardrails, Automated Tests, Lint & Build Verification

**Purpose**: Verify security isolation (zero secret storage/leakage, Admin-only guards), circuit-breaker behavior, 50-day scheduling, and run full automated verification gates.

- [X] T042 [US4] Write comprehensive unit & contract test suite covering DOB normalization (`ddmmyyyy` + leap years + invalid strings), QLDTTX probe classification (`USING_DEFAULT` vs `CHANGED` vs `ERROR`/429/5xx/WAF/timeout), fill-missing-only profile enrichment without overwriting existing values, circuit breaker early stop, 50-day `isJobDueToRun` cycle, `/admin/students` `defaultPwdStatus` query filter, and Excel export zero-password-leakage in `tests/default-password-check/defaultPasswordCheck.test.ts`
- [X] T043 [US4] Update existing `tests/admin-students/xlsxExport.test.ts` and `tests/admin-students/adminStudentsQueryAndGuards.test.ts` fixtures/assertions if needed for the new `defaultPasswordCheck` / `defaultPwdStatus` fields
- [X] T044 Run all automated test suites (`npx tsx --test tests/default-password-check/defaultPasswordCheck.test.ts tests/admin-students/adminStudentsQueryAndGuards.test.ts tests/admin-students/xlsxExport.test.ts scripts/verify-classmate-contacts-sync.test.ts`) and verify 100% pass
- [X] T045 Run static analysis and build gates (`npm run lint` and `npm run build`) and verify zero errors

---

## Dependencies & Execution Order

- **Phase 1 (T001–T004)** → blocks all subsequent phases (Prisma Client types needed across server & tests).
- **Phase 2 (T005–T009)** → depends on Phase 1; tasks T005, T006, T008, T009 can run in parallel.
- **Phase 3 (US1: T010–T018)** → depends on Phase 2; delivers MVP Job 8 background engine & scheduler.
- **Phase 4 (US2: T019–T030)** → depends on Phase 1 & 2 (can proceed right after Phase 2/3); delivers `/admin/students` read/filter/stats/export surfaces.
- **Phase 5 (US3: T031–T041)** → depends on Phase 3 (for Global Sync UI) and Phase 4 (for `/admin/students` single-student check UI).
- **Phase 6 (US4 & Polish: T042–T045)** → depends on Phases 3–5; validates security, error isolation, tests, lint, and production build.

## Implementation Strategy

1. **MVP First**: Complete Phases 1–3 (`Job 8` schema, normalizer, QLDTTX probe, enrichment, 50-day scheduler, circuit breaker) and Phase 4 (`/admin/students` stats, column, filter, 360° view, export).
2. **Operational Completeness**: Complete Phase 5 (Job 8 card, schedule modal, batch summary, single-student check endpoint & buttons).
3. **Rigorous Verification**: Complete Phase 6 (unit/contract tests, regression tests, `npm run lint`, `npm run build`) followed by `/speckit-converge`.
