# Tasks: Đồng Bộ Hồ Sơ Sinh Viên QLHT Trong Job 7

**Input**: Design documents from `/specs/021-job7-sync-qlht-profile/`

**Prerequisites**: `plan.md` (required), `spec.md` (required), `research.md`, `data-model.md`, `contracts/job7-qlht-profile-sync-contract.md`, `quickstart.md`

**Tests**: Included — comprehensive deterministic unit tests using Node's built-in test runner (`npx tsx --test`) plus regression verification of existing Job 7 test suites and `npm run lint`.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (`US1`, `US2`, `US3`)
- Include exact file paths in descriptions

---

## Phase 1: Setup (Baseline Verification)

**Purpose**: Confirm the existing Job 7 test suite is green before making edits

- [X] T001 Run existing Job 7 baseline tests (`tests/job7-default-password/job7DefaultPasswordAccounts.test.ts`, `tests/job7-default-password/job7DefaultPwdGrades.test.ts`, `scripts/verify-classmate-contacts-sync.test.ts`) to verify clean starting state

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Shared error types, queue payload contracts, and reusable Job 7 message/sanitization helpers required before implementing user stories

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [X] T002 Throw `QldttxAuthExpiredError` on `isQldttxAuthError` inside `fetchStudentInfoFromQLDTTX` in `src/features/external-portal/server/qldttx-server-service/studentInfo.ts`
- [X] T003 [P] Add `Job7ProfileSyncStatus` and optional `profileSyncStatus`, `profileSyncFieldsCount`, `profileSyncFields`, `profileSyncError` fields to `ClassmateContactsItemResultData` in `src/features/external-portal/server/classmate-contacts-sync-service/repository.ts`
- [X] T004 [P] Re-export `Job7ProfileSyncStatus` from `src/features/external-portal/server/classmateContactsSyncService.ts`
- [X] T005 [P] Create shared Job 7 message builders (`buildContactScanMessagePart`, `formatGradeSyncMessagePart`, `formatProfileSyncMessagePart`), secret sanitization (`sanitizeJob7ErrorMessage`), and confirmed auth-rejection classifier (`isConfirmedDefaultPwdPortalAuthRejection`) in `src/features/external-portal/server/global-sync-queue-server-service/classmateContactsMessageHelpers.ts`

**Checkpoint**: Foundation ready — user story implementation can now proceed

---

## Phase 3: User Story 1 - Job 7 tự động đồng bộ đầy đủ Hồ Sơ SV QLHT cho cả hai nguồn tài khoản trong cùng phiên xác thực (Priority: P1) 🎯 MVP

**Goal**: Both linked QLDTTX accounts and default-password accounts in Job 7 reuse their active authenticated session to synchronize all 8 QLHT personal profile fields (plus empty `hoTen`/`maLop`) using Job 6's exact sanitization and overwrite-with-valid-latest merge rules, even when 0 new course groups exist, with strict ephemeral-session security for default-password accounts.

**Independent Test**: Run Job 7 executors with mock linked and default-password students (including missing `Student` record, pre-existing values overwritten by valid QLHT values, valid stored values preserved when QLHT returns empty/placeholder, 0 new groups, and refreshed token handoff) and verify identical Job 6 profile persistence and zero secret/`ExternalAccount` persistence for default-password accounts.

### Implementation for User Story 1

- [X] T006 [US1] Refactor `src/features/external-portal/server/studentProfileSyncService.ts` to extract shared Job 6 `collectFilledProfileFields` and `upsertStudentProfileFromQldttxInfo` helpers (reused by `syncStudentProfileFromQLDTTX`) and implement `syncStudentProfileWithEphemeralSession` (zero `ExternalAccount`/`User` touch, strict auth-rejection vs transient-outage classification, secret sanitization)
- [X] T007 [US1] Create dependency-injectable linked-account Job 7 executor in `src/features/external-portal/server/global-sync-queue-server-service/classmateContactsLinkedExecutor.ts` reusing refreshed active tokens across TKB scan (`syncClassmateContactsForStudentAccount`) and QLHT profile sync (`syncStudentProfileFromQLDTTX`), running profile sync even when 0 new groups are scanned
- [X] T008 [US1] Update `src/features/external-portal/server/global-sync-queue-server-service/jobExecutors.ts` to delegate `executeClassmateContactsSync` to `classmateContactsLinkedExecutor.ts` and reuse `collectFilledProfileFields` in `executeProfileSync`
- [X] T009 [US1] Integrate Step C (`syncProfile` via `syncStudentProfileWithEphemeralSession`) into `src/features/external-portal/server/global-sync-queue-server-service/classmateContactsDefaultPwdExecutor.ts` reusing `activeEphemeralToken` after TKB scan and QLDTTX grade sync (even with 0 new groups, never persisting password/token or creating accounts)

**Checkpoint**: User Story 1 is fully implemented and independently testable for both account sources

---

## Phase 4: User Story 2 - Cô lập lỗi đồng bộ Hồ Sơ SV QLHT với các bước khác trong Job 7 (Priority: P1)

**Goal**: Isolate transient errors between TKB contact scan, QLDTTX grades sync (default-pwd), and QLHT profile sync across both account sources; record `SUCCESS` with clear partial-error notes when ≥1 step succeeds and `FAILED` only when all steps fail; never misclassify transient errors as `CHANGED`, while transitioning default-password accounts to `CHANGED` on confirmed `AUTH_REJECTED` during profile sync without discarding prior step data.

**Independent Test**: Simulate (a) TKB OK + Profile transient error, (b) TKB transient error + Profile OK, (c) all steps fail transiently, (d) linked auth expired, and (e) default-password Profile `AUTH_REJECTED` (both with and without prior collected data) and verify persisted data, queue item status/messages, and `Student.qldttxDefaultPwdStatus`.

### Implementation for User Story 2

- [X] T010 [US2] Implement full fault isolation, `QldttxAuthExpiredError` handling, and partial-success status rules (`SUCCESS` if TKB or profile succeeds, `FAILED` only if both fail) in `src/features/external-portal/server/global-sync-queue-server-service/classmateContactsLinkedExecutor.ts`
- [X] T011 [US2] Implement full 3-step fault isolation, partial-success status rules (`SUCCESS` if TKB, grades, or profile succeeds; `FAILED` only if all 3 fail transiently without marking `CHANGED`), and Step C `AUTH_REJECTED` → `CHANGED` transition (preserving prior TKB/grade results) in `src/features/external-portal/server/global-sync-queue-server-service/classmateContactsDefaultPwdExecutor.ts`

**Checkpoint**: User Stories 1 and 2 are both complete with strict fault isolation and security guarantees

---

## Phase 5: User Story 3 - Hiển thị minh bạch tiến độ và kết quả đồng bộ Hồ Sơ SV QLHT trên màn hình Hàng đợi Đồng bộ Global (Priority: P2)

**Goal**: Surface Job 7 QLHT profile sync scope and outcomes across Job 7 card copy, schedule modal subtitle, queue item messages (`Hồ sơ QLHT: X/8 trường (...)` or concise error), and Job 7 batch summary badges (`Hồ sơ SV QLHT` & conditional `Lỗi hồ sơ QLHT`) with full backward compatibility for historical Job 7 batches.

**Independent Test**: Aggregate mixed new and legacy Job 7 queue rows via `aggregateClassmateContactsSummaryFromRows` and verify `profilesSyncedCount`/`profilesFailedCount` counts and UI copy/badges across `QuickActionTriggerCards`, `SyncConfigModal`, `BatchSelectorHeader`, and `GLOBAL_JOB_DEFINITIONS`.

### Implementation for User Story 3

- [X] T012 [P] [US3] Extend `ClassmateContactsBatchSummary` and `aggregateClassmateContactsSummaryFromRows` with `profilesSyncedCount` and `profilesFailedCount` (defaulting to `0` for legacy rows) in `src/features/external-portal/server/global-sync-queue-server-service/queueManagement.ts`
- [X] T013 [P] [US3] Add optional `profilesSyncedCount` and `profilesFailedCount` to client `ClassmateContactsBatchSummary` in `src/features/external-portal/hooks/use-global-sync-queue/types.ts`
- [X] T014 [P] [US3] Update `GLOBAL_JOB_DEFINITIONS.SYNC_CLASSMATE_CONTACTS.description` in `src/features/external-portal/types/globalSyncQueue.types.ts` to document QLHT profile sync for both sources
- [X] T015 [P] [US3] Update Job 7 card description in `src/features/external-portal/components/global-sync-queue-manager/QuickActionTriggerCards.tsx` and Job 7 schedule subtitle in `src/features/external-portal/components/global-sync-queue-manager/SyncConfigModal.tsx`
- [X] T016 [US3] Render `Hồ sơ SV QLHT` and conditional `Lỗi hồ sơ QLHT` summary badges in Job 7 batch progress bar inside `src/features/external-portal/components/global-sync-queue-manager/BatchSelectorHeader.tsx`

**Checkpoint**: All 3 user stories are complete and visibly surfaced in the Admin Global Sync Queue UI

---

## Phase 6: Polish, Automated Tests & Cross-Cutting Verification

**Purpose**: Ensure deterministic test coverage across all FR/SC/edge cases, update existing Job 7 test fixtures, and validate static typing and build health

- [X] T017 [P] Update existing default-password Job 7 test suites (`tests/job7-default-password/job7DefaultPasswordAccounts.test.ts` and `tests/job7-default-password/job7DefaultPwdGrades.test.ts`) to inject mock `syncProfile` dependencies
- [X] T018 [P] Author comprehensive unit test suite in `tests/job7-default-password/job7QlhtProfileSync.test.ts` covering US1, US2, US3, FR-001 through FR-010, and all edge cases (linked + default-pwd, Job 6 merge rules, empty/placeholder preservation, missing Student auto-create, 0 new groups, token handoff, fault isolation matrix, auth rejection vs 429/5xx/timeout, secret sanitization, batch summary aggregation & legacy compatibility)
- [ ] T019 Run all automated test suites (`npx tsx --test`), TypeScript lint (`npm run lint`), and production build check (`npm run build`) per `specs/021-job7-sync-qlht-profile/quickstart.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: Runs first to confirm baseline tests pass.
- **Phase 2 (Foundational)**: Depends on Phase 1; BLOCKS all user stories (`T002`–`T005`, with `T003`, `T004`, `T005` parallelizable).
- **Phase 3 (US1 - P1 MVP)**: Depends on Phase 2 (`T006` before `T007`/`T009`; `T007` before `T008`).
- **Phase 4 (US2 - P1 Fault Isolation)**: Builds directly on `T007` (`T010`) and `T009` (`T011`); `T010` and `T011` touch different files and can be implemented together cleanly alongside `T007`/`T009`.
- **Phase 5 (US3 - P2 Observability & UI)**: Depends on Phase 2 (`T003`) for type alignment; `T012`, `T013`, `T014`, `T015` can run in parallel, followed by `T016`.
- **Phase 6 (Polish & Tests)**: Depends on Phases 3–5; `T017` and `T018` can run in parallel before final verification `T019`.

### Parallel Opportunities

- Phase 2: `T002`, `T003`, `T004`, `T005` touch distinct files → run in parallel.
- Phase 5: `T012`, `T013`, `T014`, `T015` touch distinct files → run in parallel.
- Phase 6: `T017` and `T018` touch distinct test files → run in parallel.

### Implementation Strategy

1. **MVP First**: Complete Phases 1–4 (`T001`–`T011`) to deliver fully working, fault-isolated Job 7 QLHT profile synchronization for both linked and default-password accounts.
2. **Observability & UI**: Complete Phase 5 (`T012`–`T016`) so admins see profile sync scope, per-student outcomes, and batch totals.
3. **Verification**: Complete Phase 6 (`T017`–`T019`) to guarantee 100% test pass rate, clean `npm run lint`, and zero regressions.
