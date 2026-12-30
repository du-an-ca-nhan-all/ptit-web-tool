# Implementation Plan: Đồng Bộ Điểm QLDTTX Cho Tài Khoản Mật Khẩu Mặc Định Trong Job 7

**Branch**: `013-job7-default-pwd-grades` | **Date**: 2026-12-27 | **Spec**: [spec.md](file:///Users/le.van.thanh/Documents/project/canhan/ptit-web-tool/specs/013-job7-default-pwd-grades/spec.md)
**Input**: Feature specification from `/specs/013-job7-default-pwd-grades/spec.md`

## Summary

Extend **Job 7: SĐT & Email TKB** (`SYNC_CLASSMATE_CONTACTS`) so that whenever a **default-password account** (`DEFAULT_PASSWORD` source) authenticates ephemerally on QLDTTX, Job 7 reuses that exact same temporary session to also fetch and persist the student's full **Điểm QLDTTX** (`StudentGradeRecord`) directly linked to `Student.maSV` — covering both students without a `User` login account and students with a `User` account who have not linked QLDTTX, without ever storing passwords/tokens or creating `User`/`ExternalAccount` records. Linked QLDTTX accounts in Job 7 remain unchanged (grades handled by Job 2). Update `/admin/students` read/filter/sort/stats/export/delete-guard queries to read `Student.gradeRecord` directly, enforce strict **Admin-only visibility** for unlinked students' QLDTTX grades across `/api/student/grades` and `/api/dashboard` (hiding them from Class Monitors and unlinked students), and surface grade sync metrics in Job 7 queue items, batch summaries, and UI copy.

## Technical Context

**Language/Version**: TypeScript ~5.8.2 (strict), Node.js 20+, Next.js 16.3.1 (App Router), React 19.0.1  
**Primary Dependencies**: Prisma 6.19.3 (`@prisma/client`), Zod 4.4.3, Tailwind CSS 4.1.14, `lucide-react`  
**Storage**: PostgreSQL via Prisma ORM (`Student`, `User`, `StudentGradeRecord`, `GlobalSyncQueueItem`, `GlobalSyncBatch`)  
**Testing**: Node.js built-in test runner via `npx tsx --test`, TypeScript typecheck via `npm run lint` (`tsc --noEmit`), Next.js production build via `npm run build`  
**Target Platform**: Web application (Desktop & Mobile responsive) + server-side background sync worker  
**Project Type**: Full-stack Next.js monolith with feature-sliced architecture (`src/features/*`, `src/app/api/*`, `prisma/*`)  
**Performance Goals**: Zero extra QLDTTX logins per default-password student in Job 7 (reuse ephemeral session); 20s timeout guard on all QLDTTX grade HTTP calls; zero regression on `/admin/students` pagination/sorting  
**Constraints**: Never persist default password or ephemeral token; never auto-create `User` or `ExternalAccount`; isolate TKB contact scan errors from grade sync errors; strictly hide unlinked QLDTTX grades from Class Monitors and unlinked students  
**Scale/Scope**: Thousands of student profiles in PostgreSQL; sequential/low-concurrency Job 7 worker with 5-consecutive-outage circuit breaker

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- `.specify/memory/constitution.md` is currently an unfilled template (no project-specific ratified rules). No constitution violations; applying project coding standards (modular services, strict TypeScript typing, automated unit/contract tests, zero security regressions, clean separation of concerns).
- **Post-Design Re-Check**: PASS — all data model changes are lossless and migration-backed; security invariants (zero secret persistence, Admin-only unlinked grade access) are enforced at the server service and API route layers.

## Project Structure

### Documentation (this feature)

```text
specs/013-job7-default-pwd-grades/
├── plan.md                                      # This file
├── research.md                                  # Phase 0 technical decisions
├── data-model.md                                # Phase 1 schema & queue payload model
├── quickstart.md                                # Phase 1 validation guide
├── contracts/
│   └── job7-default-pwd-grades-contract.md      # Phase 1 internal & API/UI contracts
└── tasks.md                                     # Phase 2 output (/speckit-tasks)
```

### Source Code (repository touchpoints)

```text
prisma/
├── schema.prisma                                                              # Move StudentGradeRecord FK from User(username) -> Student(maSV)
└── migrations/
    └── 20261227190000_link_student_grade_record_to_student/migration.sql      # Lossless FK re-pointing migration

src/features/external-portal/
├── server/
│   ├── qldttx-server-service/
│   │   └── grades.ts                                                          # Add timeout + soft-auth error detection on grades fetch
│   ├── student-grades-server-service/
│   │   └── gradeRepository.ts                                                 # Support customizable isConfigured/hasLinkedAccount on cached reads
│   ├── studentGradesServerService.ts                                          # Add syncStudentGradesWithEphemeralSession + allowUnlinkedCachedRead opt-in
│   ├── classmate-contacts-sync-service/
│   │   └── repository.ts                                                      # Extend ClassmateContactsItemResultData with grade sync fields
│   └── global-sync-queue-server-service/
│       ├── classmateContactsDefaultPwdExecutor.ts                             # Reuse ephemeral token to sync QLDTTX grades with fault isolation
│       └── queueManagement.ts                                                 # Aggregate gradesSyncedCount & gradesFailedCount in Job 7 batch summary
├── types/
│   └── globalSyncQueue.types.ts                                               # Update Job 7 description
├── hooks/use-global-sync-queue/
│   └── types.ts                                                               # Add gradesSyncedCount & gradesFailedCount to client summary type
└── components/global-sync-queue-manager/
    ├── QuickActionTriggerCards.tsx                                            # Update Job 7 card copy
    ├── SyncConfigModal.tsx                                                    # Update Job 7 schedule modal subtitle
    └── BatchSelectorHeader.tsx                                                # Render Job 7 grade sync summary badges

src/app/api/student/grades/
└── route.ts                                                                   # Pass allowUnlinkedCachedRead: isAdmin (Admin-only for unlinked grades)

src/features/dashboard/server/
└── dashboardServerService.ts                                                  # Read student.gradeRecord ONLY when valid QLDTTX link exists

src/features/admin-students/server/
├── adminStudentsQueryBuilder.ts                                               # Filter hasGrades & sort gpa via Student.gradeRecord directly
├── adminStudentsStatsService.ts                                               # Count withGrades via Student.gradeRecord even when user is null
└── adminStudentsReadService.ts                                                # Include/map Student.gradeRecord for list, export, detail & deleteGuard

tests/
├── job7-default-password/
│   ├── job7DefaultPasswordAccounts.test.ts                                    # Keep existing Job 7 tests green
│   └── job7DefaultPwdGrades.test.ts                                           # Comprehensive tests for US1, US2, US3 & Admin-only privacy boundary
└── admin-students/
    └── adminStudentsQueryAndGuards.test.ts                                    # Verify hasGrades filter & gpa sort target Student.gradeRecord
```

## Complexity Tracking

No constitution violations or architectural complexity exceptions. All changes extend existing feature modules cleanly using dependency-injected testable functions.
