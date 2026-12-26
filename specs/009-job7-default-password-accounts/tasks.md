---

description: "Actionable task breakdown for extending Job 7 (Classmate Contacts) to also run for default-password accounts"
---

# Tasks: Mở Rộng Job 7 (SĐT & Email TKB) Hỗ Trợ Chạy Cho Tài Khoản Đang Dùng Mật Khẩu Mặc Định

**Input**: Design documents from `/specs/009-job7-default-password-accounts/`  
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/job7-default-password-api.md`, `quickstart.md`

**Organization**: Tasks are grouped by user story so each increment is independently testable. No database migration is required.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Parallelizable (different files, no dependencies on incomplete tasks)
- **[Story]**: Maps to user stories from `spec.md` (`[US1]`, `[US2]`, `[US3]`)
- Exact file paths included in every task

---

## Phase 1: Foundational (Types & Pure Candidate Selection)

**Purpose**: Shared DTO extensions and pure 2-source candidate merge/dedupe logic needed by all user stories.

- [X] T001 [P] Add `Job7AuthSource`, `authSource?`, and `passwordChangedDetected?` to `ClassmateContactsItemResultData` in `src/features/external-portal/server/classmate-contacts-sync-service/repository.ts`
- [X] T002 [P] Create pure candidate merge & deduplication helper (`mergeJob7AccountCandidates`) prioritizing linked QLDTTX accounts over default-password students and flagging invalid-DOB records in `src/features/external-portal/server/classmate-contacts-sync-service/candidateSelection.ts`
- [X] T003 [P] Update Job 7 description in `GLOBAL_JOB_DEFINITIONS` to mention both linked QLDTTX and default-password accounts in `src/features/external-portal/types/globalSyncQueue.types.ts`

**Checkpoint**: Shared types and pure candidate merging helpers are ready.

---

## Phase 2: User Story 1 & User Story 2 - Dual-Source Enqueue, Ephemeral-Session Execution, Status Sync & Circuit Breaker (Priority: P1) 🎯 MVP

**Goal**: Make Job 7 automatically combine linked QLDTTX accounts (first) + all `USING_DEFAULT` students with valid DOB, run classmate-contacts scanning with ephemeral tokens (`persistToken: false`, zero password/session persistence, zero auto account/ExternalAccount creation), share course-group deduplication seamlessly, auto-update student status to `CHANGED` on auth rejection / `INVALID_DOB` on invalid DOB / refresh `checkedAt` on success, isolate transient errors without misclassifying as `CHANGED`, and trip the 5-error circuit breaker on consecutive portal outages.

**Independent Test**: Run Job 7 unit & contract tests covering 2-source merge/deduplication, `persistToken: false` ephemeral scanning sharing `ScannedCourseGroup` and `batchClaimedCourseGroups`, automatic `CHANGED` status update on portal rejection, `INVALID_DOB` handling, error isolation without mislabeling `CHANGED`, and 5-consecutive-outage circuit breaker cancellation.

- [X] T004 [US1] Add `persistToken?: boolean` (default `true`; skips `persistRefreshedToken` when `false`) and `authSource?: Job7AuthSource` propagation to `syncClassmateContactsForStudentAccount` in `src/features/external-portal/server/classmateContactsSyncService.ts`
- [X] T005 [US1] Extract `enqueueClassmateContactsBatch` combining linked `ExternalAccount` (`QLDTTX_PTTC1`) and all `Student` (`qldttxDefaultPwdStatus: 'USING_DEFAULT'`) via `mergeJob7AccountCandidates`, marking invalid-DOB students directly as `INVALID_DOB`, preserving overlap protection and `SYNC_ALL` independence in `src/features/external-portal/server/global-sync-queue-server-service/enqueue.ts`
- [X] T006 [US2] Implement `executeClassmateContactsWithDefaultPassword` (DOB normalization, `probeQldttxDefaultPasswordLogin`, status sync to `CHANGED` / `INVALID_DOB` / refreshed `checkedAt`, ephemeral scan with `persistToken: false`, `QldttxAuthExpiredError` handling, and 5-consecutive-outage circuit breaker cancelling remaining `QUEUED` items) in `src/features/external-portal/server/global-sync-queue-server-service/classmateContactsDefaultPwdExecutor.ts`
- [X] T007 [US1] Update `executeClassmateContactsSync` to tag linked-account results with `authSource: 'LINKED_QLDTTX'` and re-export `executeClassmateContactsWithDefaultPassword` in `src/features/external-portal/server/global-sync-queue-server-service/jobExecutors.ts`
- [X] T008 [US1] Update `processSingleGlobalSyncItem` so `SYNC_CLASSMATE_CONTACTS` prioritizes a valid linked `ExternalAccount` when present and otherwise routes `USING_DEFAULT` students to `executeClassmateContactsWithDefaultPassword` in `src/features/external-portal/server/global-sync-queue-server-service/itemProcessor.ts`
- [X] T009 [US2] Clear circuit-breaker counter (`clearDefaultPasswordBatchFailureCount(batchId)`) alongside `clearBatchCourseGroupClaimCache(batchId)` when a `SYNC_CLASSMATE_CONTACTS` batch reaches terminal state in `src/features/external-portal/server/global-sync-queue-server-service/batchCounts.ts`

**Checkpoint**: Job 7 backend dual-source execution, status sync, zero-secret persistence, and circuit breaker are complete.

---

## Phase 3: User Story 3 - Admin Visibility of Account Sources & Batch Summary (Priority: P2)

**Goal**: Surface linked vs default-password account counts and password-changed detections clearly in `/api/global-sync` and the Global Sync Queue Manager UI (Job 7 card, schedule modal, and batch summary strip).

**Independent Test**: Inspect `GET /api/global-sync` payload (`linkedQldttxAccountsCount`, `defaultPasswordStats.usingDefaultCount`, extended `activeBatchContactsSummary`) and verify Job 7 card, config modal, and batch summary render both sources and password-change detections cleanly.

- [X] T010 [US3] Extend `ClassmateContactsBatchSummary` (`linkedAccountsProcessed`, `defaultPwdAccountsProcessed`, `passwordChangedDetectedCount`), update `aggregateClassmateContactsSummaryFromRows`, and return `linkedQldttxAccountsCount` in `src/features/external-portal/server/global-sync-queue-server-service/queueManagement.ts`
- [X] T011 [P] [US3] Update `ClassmateContactsBatchSummary` type in `src/features/external-portal/hooks/use-global-sync-queue/types.ts` and expose `linkedQldttxAccountsCount` in `src/features/external-portal/hooks/useGlobalSyncQueue.ts`
- [X] T012 [P] [US3] Forward `linkedQldttxAccountsCount` through `src/features/external-portal/components/GlobalSyncQueueManager.tsx` and `src/features/external-portal/components/global-sync-queue-manager/QueueHeaderSection.tsx`
- [X] T013 [P] [US3] Update Job 7 card copy and badges (showing scanned groups + linked & default-password eligible account counts) in `src/features/external-portal/components/global-sync-queue-manager/QuickActionTriggerCards.tsx` and update Job 7 subtitle in `src/features/external-portal/components/global-sync-queue-manager/SyncConfigModal.tsx`
- [X] T014 [P] [US3] Display Job 7 source breakdown (`TK liên kết / MK mặc định`) and `Phát hiện đổi MK` counter in `src/features/external-portal/components/global-sync-queue-manager/BatchSelectorHeader.tsx`

**Checkpoint**: Full Admin UI visibility for dual-source Job 7 is complete.

---

## Phase 4: Verification, Regression Tests, Lint & Build

**Purpose**: Validate all functional requirements, security guardrails, regression compatibility, TypeScript checks, and production build.

- [X] T015 Write comprehensive unit & contract test suite covering 2-source merge/dedupe (`mergeJob7AccountCandidates`), `persistToken: false` zero-persistence ephemeral scan sharing `ScannedCourseGroup`, `CHANGED` auto-sync, `INVALID_DOB` handling, `ERROR` isolation + 5-error circuit breaker, and extended `aggregateClassmateContactsSummaryFromRows` in `tests/job7-default-password/job7DefaultPasswordAccounts.test.ts`
- [X] T016 Update `scripts/verify-classmate-contacts-sync.test.ts` if needed for the extended `ClassmateContactsBatchSummary` fields and run all automated test suites (`npx tsx --test tests/job7-default-password/job7DefaultPasswordAccounts.test.ts scripts/verify-classmate-contacts-sync.test.ts tests/default-password-check/defaultPasswordCheck.test.ts tests/admin-students/adminStudentsQueryAndGuards.test.ts tests/admin-students/xlsxExport.test.ts`)
- [X] T017 Run `npm run lint` (`tsc --noEmit`) and `npm run build` and verify zero errors
