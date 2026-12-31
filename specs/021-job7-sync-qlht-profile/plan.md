# Implementation Plan: Đồng Bộ Hồ Sơ Sinh Viên QLHT Trong Job 7

**Branch**: `021-job7-sync-qlht-profile` | **Date**: 2026-12-31 | **Spec**: [spec.md](file:///Users/le.van.thanh/Documents/project/canhan/ptit-web-tool/specs/021-job7-sync-qlht-profile/spec.md)

**Input**: Feature specification from `/specs/021-job7-sync-qlht-profile/spec.md`

## Summary

Extend **Job 7: SĐT & Email TKB** (`SYNC_CLASSMATE_CONTACTS`) so that **both account sources** processed by Job 7 — **linked QLDTTX accounts** (`LINKED_QLDTTX`) and **default-password accounts** (`DEFAULT_PASSWORD`) — reuse their active authenticated QLDTTX session to also synchronize the student's full **Hồ Sơ SV QLHT** (`w-locsinhvieninfo`) using the exact same 8 personal profile fields (`ngaySinh`, `gioiTinh`, `soDienThoai`, `soCMND`, `email1`, `email2`, `noiSinh`, `quocTich`, plus fill-when-empty `hoTen` and `maLop`) and overwrite-with-valid-latest merge semantics as **Job 6: Hồ Sơ SV QLHT**.

To maximize reuse, correctness, and safety:
1. Extract shared Job 6 `Student` upsert + filled-field counting helpers in `studentProfileSyncService.ts` and add `syncStudentProfileWithEphemeralSession` for default-password accounts (strict zero `ExternalAccount`/`User` touch, zero password/token persistence, strict auth-rejection vs transient-outage classification, secret-sanitized error messages).
2. Upgrade `fetchStudentInfoFromQLDTTX` in `studentInfo.ts` to throw `QldttxAuthExpiredError` on `isQldttxAuthError` so both Job 7 executors can cleanly distinguish confirmed auth expiration from transient portal errors without breaking Job 6 or auth profile callers.
3. Extract shared Job 7 queue-item message/error formatting helpers (`classmateContactsMessageHelpers.ts`) and a dependency-injectable linked-account Job 7 executor (`classmateContactsLinkedExecutor.ts`), then integrate fault-isolated profile sync into both linked and default-password Job 7 executors following FR-007 partial-success semantics (`SUCCESS` if at least one step succeeds; `FAILED` only when all steps fail).
4. Extend `ClassmateContactsItemResultData`, `ClassmateContactsBatchSummary`, queue aggregation (`queueManagement.ts`), client hook types, and Global Sync Queue UI (`QuickActionTriggerCards`, `SyncConfigModal`, `BatchSelectorHeader`, `GLOBAL_JOB_DEFINITIONS`) with backward-compatible profile sync metrics and updated copy.

## Technical Context

**Language/Version**: TypeScript ~5.8.2 (strict), Node.js 20+, Next.js 16.3.1 (App Router), React 19.0.1  
**Primary Dependencies**: Prisma 6.19.3 (`@prisma/client`), Tailwind CSS 4.1.14, `lucide-react`  
**Storage**: PostgreSQL via Prisma ORM — **no schema migration required** (`Student` already holds all 8 profile columns + `hoTen`/`maLop` + default-password tracking fields; `GlobalSyncQueueItem.resultData` stores extensible JSON)  
**Testing**: Node.js built-in test runner via `npx tsx --test`, TypeScript typecheck via `npm run lint` (`tsc --noEmit`), Next.js production build via `npm run build`  
**Target Platform**: Web application (Desktop & Mobile responsive) + server-side background sync queue worker  
**Project Type**: Full-stack Next.js monolith with feature-sliced architecture (`src/features/*`, `src/app/api/*`, `prisma/*`, `tests/*`)  
**Performance Goals**: Zero extra QLDTTX login requests per student in Job 7 (reuse active session token and propagate mid-run refreshed tokens between steps); 20s HTTP timeout guard already active in `postQldttxWithAuth`  
**Constraints**:
- Default-password accounts: zero persistence of password/ephemeral token, zero `ExternalAccount`/`User` creation or writes, zero secret leaks in logs/messages/resultData, preserve 5-consecutive-outage circuit breaker.
- Linked accounts: persist refreshed tokens to `ExternalAccount` when refreshed during TKB scan or profile sync; pass latest active token between steps.
- Strict fault isolation between TKB contact scan, QLDTTX grades sync (default-pwd), and QLHT profile sync (both sources).
- Zero breaking changes to Job 6 (`SYNC_PROFILE`), `SYNC_ALL`, or historical Job 7 batches.
**Scale/Scope**: Thousands of student profiles in PostgreSQL; low-concurrency Job 7 background worker; ~10 targeted source files + dedicated unit test suite.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- `.specify/memory/constitution.md` is an unfilled template (no ratified project-specific principles). No constitution violations.
- Applying repository engineering standards: DRY/Reuse-First (share Job 6 profile upsert & sanitization helpers), modular files (extract `classmateContactsMessageHelpers.ts` and `classmateContactsLinkedExecutor.ts` to keep executors concise and dependency-injectable), strict TypeScript typing, comprehensive deterministic tests, and zero security regressions.
- **Post-Design Re-Check**: PASS — no database migrations needed, backward compatibility with historical Job 7 rows preserved, all FR-001 through FR-010 and SC-001 through SC-006 mapped cleanly to testable components.

## Project Structure

### Documentation (this feature)

```text
specs/021-job7-sync-qlht-profile/
├── plan.md                                       # This file (/speckit-plan output)
├── research.md                                   # Phase 0 technical decisions
├── data-model.md                                 # Phase 1 entities & JSON payload shapes
├── quickstart.md                                 # Phase 1 runnable validation guide
├── contracts/
│   └── job7-qlht-profile-sync-contract.md        # Phase 1 service, executor & UI contracts
└── tasks.md                                      # Phase 2 output (/speckit-tasks)
```

### Source Code (repository root)

```text
src/features/external-portal/
├── server/
│   ├── qldttx-server-service/
│   │   └── studentInfo.ts                                                      # Throw QldttxAuthExpiredError on isQldttxAuthError
│   ├── studentProfileSyncService.ts                                            # Extract shared Job 6 upsert + field counter; add syncStudentProfileWithEphemeralSession
│   ├── classmate-contacts-sync-service/
│   │   └── repository.ts                                                       # Add Job7ProfileSyncStatus & profileSync* fields on ClassmateContactsItemResultData
│   └── global-sync-queue-server-service/
│       ├── classmateContactsMessageHelpers.ts                                  # [NEW] Shared Job 7 message formatting, secret sanitization & auth-rejection classifier helpers
│       ├── classmateContactsLinkedExecutor.ts                                  # [NEW] Dependency-injectable linked-account Job 7 executor (TKB + QLHT Profile with fault isolation)
│       ├── classmateContactsDefaultPwdExecutor.ts                              # Integrate Step C (QLHT Profile sync) with ephemeral session reuse & fault isolation
│       ├── jobExecutors.ts                                                     # Delegate executeClassmateContactsSync to classmateContactsLinkedExecutor
│       └── queueManagement.ts                                                  # Aggregate profilesSyncedCount & profilesFailedCount in ClassmateContactsBatchSummary
├── types/
│   └── globalSyncQueue.types.ts                                                # Update Job 7 description in GLOBAL_JOB_DEFINITIONS
├── hooks/use-global-sync-queue/
│   └── types.ts                                                                # Add optional profilesSyncedCount & profilesFailedCount to client ClassmateContactsBatchSummary
└── components/global-sync-queue-manager/
    ├── QuickActionTriggerCards.tsx                                             # Update Job 7 trigger card description
    ├── SyncConfigModal.tsx                                                     # Update Job 7 schedule modal subtitle
    └── BatchSelectorHeader.tsx                                                 # Render Job 7 Hồ sơ SV QLHT & Lỗi hồ sơ QLHT summary badges

tests/job7-default-password/
├── job7DefaultPasswordAccounts.test.ts                                         # Inject mock syncProfile in existing Job 7 default-pwd tests
├── job7DefaultPwdGrades.test.ts                                                # Inject mock syncProfile in existing Job 7 grade tests
└── job7QlhtProfileSync.test.ts                                                 # [NEW] Comprehensive test suite covering US1, US2, US3, FR-001..FR-010 & edge cases
```

**Structure Decision**: Extend the existing feature-sliced `src/features/external-portal` module directly. Extract two focused server helper files (`classmateContactsMessageHelpers.ts` and `classmateContactsLinkedExecutor.ts`) instead of bloating `jobExecutors.ts` or `classmateContactsDefaultPwdExecutor.ts`, enabling deterministic dependency-injected unit tests for both linked and default-password Job 7 paths.

## Complexity Tracking

No constitution violations or architectural complexity exceptions.
