# Tasks: Đồng Bộ Điểm QLDTTX Cho Tài Khoản Mật Khẩu Mặc Định Trong Job 7

**Input**: Design documents from `/specs/013-job7-default-pwd-grades/`
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/job7-default-pwd-grades-contract.md`, `quickstart.md`

**Tests**: Unit and contract tests are included to verify every functional requirement (FR-001 to FR-011), edge case, and Admin-only visibility boundary (SC-001 to SC-006).

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (`[US1]`, `[US2]`, `[US3]`)
- Exact file paths are included in every task description

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Verify baseline tests and repository configuration before schema and service modifications

- [X] T001 Verify baseline tests pass for existing Job 7 and admin-students modules in `tests/job7-default-password/job7DefaultPasswordAccounts.test.ts` and `tests/admin-students/adminStudentsQueryAndGuards.test.ts`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core database relation migration, Prisma client regeneration, and shared QLDTTX/Job 7 contracts that MUST complete before user story work

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [X] T002 Move `StudentGradeRecord` 1-to-1 relation from `User(username)` to `Student(maSV)` with `onDelete: Cascade` in `prisma/schema.prisma`
- [X] T003 Create lossless SQL migration re-pointing `StudentGradeRecord_username_fkey` from `User(username)` to `Student(maSV)` in `prisma/migrations/20261227190000_link_student_grade_record_to_student/migration.sql`
- [X] T004 Regenerate Prisma Client via `npx prisma generate` from updated `prisma/schema.prisma`
- [X] T005 [P] Add 20-second request timeouts on secondary grade summary/low-grade requests and normalize auth rejection errors (`QldttxAuthExpiredError`) in `src/features/external-portal/server/qldttx-server-service/grades.ts`
- [X] T006 [P] Extend `ClassmateContactsItemResultData` with optional QLDTTX grade sync fields (`gradeSyncStatus`, `gradeSyncGpa10`, `gradeSyncGpa4`, `gradeSyncPassedCredits`, `gradeSyncTotalSubjects`, `gradeSyncError`, `tkbScanError`) in `src/features/external-portal/server/classmate-contacts-sync-service/repository.ts`

**Checkpoint**: Foundation ready — `Student.gradeRecord` relation, Prisma Client types, and shared contracts are in place

---

## Phase 3: User Story 1 - Job 7 tự động đồng bộ Điểm QLDTTX cho các tài khoản đang dùng mật khẩu mặc định (Priority: P1) 🎯 MVP

**Goal**: Reuse the existing temporary QLDTTX session in Job 7 for every `DEFAULT_PASSWORD` student (with or without a `User` account, even with 0 new course groups) to fetch and persist full QLDTTX grades (`StudentGradeRecord`) without persisting secrets or creating `User`/`ExternalAccount` rows, while leaving linked QLDTTX accounts untouched.

**Independent Test**: Run Job 7 default-password executor tests covering students with/without `User` accounts, 0 new unscanned course groups, empty grade lists, and verify linked accounts do not trigger grade sync and zero tokens/passwords/accounts are persisted.

### Implementation for User Story 1

- [X] T007 [US1] Implement `syncStudentGradesWithEphemeralSession` (reusing ephemeral token, zero `ExternalAccount`/`User` writes, empty-grade safe, classifying auth rejection vs transient error) in `src/features/external-portal/server/studentGradesServerService.ts`
- [X] T008 [US1] Update `executeClassmateContactsWithDefaultPassword` to invoke `syncStudentGradesWithEphemeralSession` in the same ephemeral session (always on valid login, even with 0 unscanned course groups), isolate TKB scan and grade sync faults, update `qldttxDefaultPwdStatus` to `CHANGED` on auth rejection, and format combined `resultMessage`/`resultData` in `src/features/external-portal/server/global-sync-queue-server-service/classmateContactsDefaultPwdExecutor.ts`
- [X] T009 [P] [US1] Add unit tests for US1 ephemeral grade sync, empty-grade handling, 0-new-course-group sync, zero secret/account persistence, and linked-account exclusion in `tests/job7-default-password/job7DefaultPwdGrades.test.ts`

**Checkpoint**: User Story 1 is functional and independently testable (MVP complete)

---

## Phase 4: User Story 2 - Dữ liệu Điểm QLDTTX đồng bộ hiển thị đầy đủ cho Quản trị viên và ẩn với vai trò khác khi chưa liên kết cổng (Priority: P1)

**Goal**: Surface synced `StudentGradeRecord` for all students (including students without a `User` account) across `/admin/students` (stats, filter, GPA sort, table, 360° drawer, Excel export, delete guard & cascade delete) and Admin-only `/api/student/grades`, while strictly hiding unlinked QLDTTX grades from Class Monitors and unlinked students across `/api/student/grades` and `/api/dashboard`.

**Independent Test**: Verify query builder/stats/read/delete-guard logic reads `Student.gradeRecord` directly even when `user === null`, and verify `getStudentGrades` / `/api/student/grades` / `getDashboardData` enforce Admin-only access for unlinked students' cached grades.

### Implementation for User Story 2

- [X] T010 [P] [US2] Update `buildAdminStudentsWhere` (`hasGrades`) and `buildAdminStudentsOrderBy` (`gpa`) to query `Student.gradeRecord` directly in `src/features/admin-students/server/adminStudentsQueryBuilder.ts`
- [X] T011 [P] [US2] Update `computeAdminStudentsStats` to select and count `Student.gradeRecord` in `withGrades` even when `student.user` is null in `src/features/admin-students/server/adminStudentsStatsService.ts`
- [X] T012 [P] [US2] Update `buildStudentRowInclude`, `mapRawStudentToAdminRow`, `getAdminStudentDetail`, and `computeStudentDeleteGuard` to read `Student.gradeRecord` directly for list, export, 360° drawer, and delete guard counts in `src/features/admin-students/server/adminStudentsReadService.ts`
- [X] T013 [P] [US2] Update `readCachedStudentGrades` to accept explicit `isConfigured` and `hasLinkedAccount` flags in `src/features/external-portal/server/student-grades-server-service/gradeRepository.ts`
- [X] T014 [US2] Add `allowUnlinkedCachedRead` opt-in support in `getStudentGrades` (`src/features/external-portal/server/studentGradesServerService.ts`) and pass `allowUnlinkedCachedRead: checkIsAdmin(authUser.role)` in `src/app/api/student/grades/route.ts`
- [X] T015 [P] [US2] Update `getDashboardData` to include `student.gradeRecord` and expose it to `buildAcademicSummary` ONLY when the user has a valid linked QLDTTX `ExternalAccount` in `src/features/dashboard/server/dashboardServerService.ts`
- [X] T016 [P] [US2] Update admin-students query tests and add Admin-only vs Class Monitor / unlinked Student visibility tests in `tests/admin-students/adminStudentsQueryAndGuards.test.ts` and `tests/job7-default-password/job7DefaultPwdGrades.test.ts`

**Checkpoint**: User Stories 1 and 2 are complete, verified, and enforce the Admin-only visibility boundary

---

## Phase 5: User Story 3 - Cô lập lỗi đồng bộ điểm và hiển thị báo cáo minh bạch trong Hàng đợi Đồng bộ Global (Priority: P2)

**Goal**: Aggregate and display Job 7 QLDTTX grade sync metrics (`gradesSyncedCount`, `gradesFailedCount`) in the Global Sync Queue batch summary and update Job 7 UI descriptions across cards, config modal, and job definitions.

**Independent Test**: Verify batch summary aggregation counts synced/failed grades accurately alongside existing Job 7 counters, fault-isolation tests pass for both transient grade errors and transient TKB errors, and Job 7 UI copy renders cleanly.

### Implementation for User Story 3

- [X] T017 [P] [US3] Extend `ClassmateContactsBatchSummary` and `aggregateClassmateContactsSummaryFromRows` with `gradesSyncedCount` and `gradesFailedCount` in `src/features/external-portal/server/global-sync-queue-server-service/queueManagement.ts` and `src/features/external-portal/hooks/use-global-sync-queue/types.ts`
- [X] T018 [P] [US3] Update Job 7 description copy and schedule subtitle to mention syncing `Điểm QLDTTX` for default-password accounts in `src/features/external-portal/types/globalSyncQueue.types.ts`, `src/features/external-portal/components/global-sync-queue-manager/QuickActionTriggerCards.tsx`, and `src/features/external-portal/components/global-sync-queue-manager/SyncConfigModal.tsx`
- [X] T019 [P] [US3] Render Job 7 grade sync summary badges (`Đồng bộ Điểm QLDTTX` and error count when > 0) in `src/features/external-portal/components/global-sync-queue-manager/BatchSelectorHeader.tsx`
- [X] T020 [US3] Add fault-isolation tests (transient grade error, transient TKB error, mid-session auth rejection) and batch summary aggregation tests in `tests/job7-default-password/job7DefaultPwdGrades.test.ts`

**Checkpoint**: All 3 user stories are complete and independently verified

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Final static typecheck, full automated test execution, and production build verification

- [X] T021 Run `npm run lint`, full unit test suite (`npx tsx --test tests/...`), and `npm run build` to verify zero TypeScript, test, or Next.js build issues per `specs/013-job7-default-pwd-grades/quickstart.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: Starts immediately (`T001`).
- **Phase 2 (Foundational)**: Depends on Phase 1. `T002 → T003 → T004` run sequentially; `T005` and `T006` run in parallel once ready. Blocks Phases 3–5.
- **Phase 3 (US1 - P1 MVP)**: Depends on Phase 2 (`T007 → T008`, then `T009`).
- **Phase 4 (US2 - P1)**: Depends on Phase 2 (`T010`, `T011`, `T012`, `T013`, `T015` can run in parallel; `T014` depends on `T013` and `T007`; `T016` verifies US2).
- **Phase 5 (US3 - P2)**: Depends on Phase 2 and `T008` (`T017`, `T018`, `T019` can run in parallel; `T020` verifies US3).
- **Phase 6 (Polish)**: Depends on all prior phases (`T021`).

### Implementation Strategy

- Deliver sequentially with maximal intra-phase parallelism: Phase 1 → Phase 2 (Schema & Migration) → Phase 3 (US1 MVP) → Phase 4 (US2 Admin-Only Visibility & `/admin/students`) → Phase 5 (US3 Queue Summary & UI Copy) → Phase 6 (Full Lint, Tests, Build).
