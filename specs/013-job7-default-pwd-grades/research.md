# Research & Technical Decisions: Đồng Bộ Điểm QLDTTX Cho Tài Khoản Mật Khẩu Mặc Định Trong Job 7

**Feature**: `013-job7-default-pwd-grades`  
**Date**: 2026-12-27

## Decision 1: Re-point `StudentGradeRecord.username` Foreign Key from `User(username)` to `Student(maSV)`

- **Decision**: Move the 1-to-1 relation of `StudentGradeRecord` from `User` (`User.gradeRecord`) to `Student` (`Student.gradeRecord`), replacing `StudentGradeRecord_username_fkey` (`REFERENCES "User"("username")`) with `REFERENCES "Student"("maSV") ON DELETE CASCADE ON UPDATE CASCADE` via a Prisma migration.
- **Rationale**:
  - Spec FR-003 requires storing QLDTTX grades by Mã sinh viên for ALL default-password students — including students who do NOT have a `User` login account — without auto-creating `User` rows.
  - Because `User.username` already enforces `FOREIGN KEY ("username") REFERENCES "Student"("maSV") ON DELETE CASCADE`, every existing `StudentGradeRecord` row already has a matching `Student.maSV` row, making this FK re-pointing 100% lossless and migration-safe.
  - Linking `StudentGradeRecord` directly to `Student` unlocks native Prisma `include`, `where` (`hasGrades` filter), `orderBy` (`gpa` sort), stats computation (`withGrades`), and automatic `ON DELETE CASCADE` on permanent student deletion in `/admin/students` for students both with and without `User` accounts.
- **Alternatives considered**:
  - *Drop FK completely (unconstrained `username`)*: Loses Prisma relation support for `orderBy: { gradeRecord: { gpa4 } }`, `where: { gradeRecord: { isNot: null } }`, and `ON DELETE CASCADE`, forcing manual joins and manual delete cleanup. Rejected.
  - *Auto-create `User` rows for default-password students*: Explicitly forbidden by FR-003 and Spec 009 security guarantees. Rejected.

## Decision 2: Ephemeral Grade Sync Service Reusing the Existing Job 7 Temporary Session

- **Decision**: Introduce a dedicated, injectable ephemeral grade sync function `syncStudentGradesWithEphemeralSession` in `src/features/external-portal/server/studentGradesServerService.ts` (backed by existing `fetchStudentGradesFromQLDTTX`, `buildGradeResultFromRawData`, and `persistStudentGradeRecord`) and invoke it inside `executeClassmateContactsWithDefaultPassword` right after (or alongside) `scanClassmates` using the exact same `probe.ephemeralToken` (and in-memory `dob.password` solely for single mid-session refresh if expired).
- **Rationale**:
  - Reuses the already-authenticated temporary QLDTTX session from `probeQldttxDefaultPasswordLogin` (zero extra login roundtrips, SC-001).
  - Never touches `ExternalAccount`, never persists tokens or passwords, and never logs credentials (FR-005).
  - Runs for EVERY default-password account whose ephemeral login succeeded — even when `scanClassmates` finds 0 new unscanned course groups or throws a non-auth transient error (FR-004, FR-006).
  - Linked QLDTTX accounts continue executing through `executeClassmateContactsSync` without invoking grade sync (FR-002, SC-002).
  - Distinguishes portal auth rejection (`QldttxAuthExpiredError` or `isQldttxAuthError`) from transient network/server errors so auth rejection updates `Student.qldttxDefaultPwdStatus` to `'CHANGED'` while transient errors are isolated without corrupting contact scan results or misclassifying password status (FR-006).
- **Alternatives considered**:
  - *Call existing `getStudentGrades(username, { forceRefresh: true })`*: Requires an `ExternalAccount` row (`QLDTTX_PTTC1`), which default-password students do not have. Rejected.
  - *Create a separate Job 9 for default-password grades*: Doubles login traffic to QLDTTX and contradicts the user's explicit request to run inside Job 7. Rejected.

## Decision 3: Strict Admin-Only Visibility Gate for Unlinked QLDTTX Grade Records

- **Decision**:
  1. In `getStudentGrades(username, options)` (`src/features/external-portal/server/studentGradesServerService.ts`), add an explicit opt-in option `allowUnlinkedCachedRead?: boolean` (default `false`). Only when `allowUnlinkedCachedRead === true` AND `!options?.forceRefresh` AND no valid linked QLDTTX `ExternalAccount` exists does it read `readCachedStudentGrades(cleanUsername, null, true)` and return `{ ...cached, isConfigured: false, hasLinkedAccount: false }`.
  2. In `GET /api/student/grades` (`src/app/api/student/grades/route.ts`), pass `allowUnlinkedCachedRead: checkIsAdmin(authUser.role)`. Thus:
     - **Admin** viewing a student's QLDTTX grades (`refresh=false`) sees the full cached grade record synced from Job 7; clicking `refresh=true` returns `NOT_CONFIGURED` clearly explaining the student has not linked QLDTTX.
     - **Class Monitor** (`isMonitor && !isAdmin`) and **Student** (`!isAdmin`) always have `allowUnlinkedCachedRead: false`, so unlinked students' Job 7 grades are never exposed (returns `NOT_CONFIGURED`).
  3. In `getDashboardData` (`src/features/dashboard/server/dashboardServerService.ts`), include `student: { include: { gradeRecord: true } }` and pass `gradeRecord: hasValidQldttxLinkForAccounts(qldttxAccount ? [qldttxAccount] : []) ? user.student?.gradeRecord ?? null : null` to `buildAcademicSummary`. That ensures a student who has a `User` account but has NOT linked a valid QLDTTX `ExternalAccount` will NEVER see Job 7-synced grades on their personal dashboard.
  4. All `/admin/students` read, filter, sort, stats, detail, export, and delete-guard endpoints are already strictly Admin-guarded (`requireAdminSession`) and will read `student.gradeRecord` directly.
- **Rationale**: Directly enforces clarified FR-008 & SC-003 ("Chỉ hiển thị cho quản trị viên, lớp trưởng không thể xem") across every read surface in the application.
- **Alternatives considered**:
  - *Add a `source` column on `StudentGradeRecord` (`LINKED` vs `DEFAULT_PASSWORD`)*: Unnecessary complexity because whether a student currently has a valid linked QLDTTX account is already the single source of truth (`hasValidQldttxLinkForAccounts`), and once a student links QLDTTX they seamlessly inherit their existing record by `maSV` (Edge Case 2). Rejected.

## Decision 4: Fault Isolation & Result Reporting in Job 7 Queue Items and Batch Summary

- **Decision**:
  - Extend `ClassmateContactsItemResultData` with optional grade sync fields:
    - `gradeSyncStatus?: 'SYNCED' | 'FAILED' | 'SKIPPED_AUTH_CHANGED' | 'NOT_APPLICABLE'`
    - `gradeSyncGpa10?: number | null`
    - `gradeSyncGpa4?: number | null`
    - `gradeSyncPassedCredits?: number | null`
    - `gradeSyncTotalSubjects?: number | null`
    - `gradeSyncError?: string | null`
  - Extend `ClassmateContactsBatchSummary` (server + client types) with:
    - `gradesSyncedCount: number`
    - `gradesFailedCount: number`
  - Execution order inside `executeClassmateContactsWithDefaultPassword`:
    1. Run `scanClassmates` in its own `try/catch` (preserving `QldttxAuthExpiredError` handling -> mark `'CHANGED'` and skip grade sync since session/credentials are rejected).
    2. If `scanClassmates` succeeded OR threw a non-auth transient error, still run `syncDefaultPwdGrades` using the ephemeral token (unless `QldttxAuthExpiredError` already proved the password changed).
    3. If `syncDefaultPwdGrades` detects auth rejection (`AUTH_REJECTED`), update student status to `'CHANGED'`. If `scanClassmates` had already scanned groups, keep those scanned results while updating status; if nothing was scanned, mark item `SKIPPED` with password-changed message.
    4. If `scanClassmates` succeeded and `syncDefaultPwdGrades` failed transiently, keep item `SUCCESS` with a clear suffix `• Điểm QLDTTX: lỗi (...)` so contact scan results are preserved and `gradesFailedCount` increments.
    5. If `scanClassmates` threw a transient error and `syncDefaultPwdGrades` succeeded, mark item `SUCCESS` (or partial warning? Better: mark `FAILED` only if BOTH failed, or `SUCCESS` with clear note when one succeeded — wait: let's check existing Job 7 test expectations! Existing tests throw on non-auth `scanClassmates` error only if unhandled; catching transient `scanClassmates` error so `syncDefaultPwdGrades` still runs and marking `SUCCESS` if grades synced with TKB warning or `FAILED` if both failed directly satisfies Edge Case 7: *"Quét TKB gặp lỗi nhưng đồng bộ Điểm QLDTTX thành công (hoặc ngược lại): Bước còn lại vẫn được thực hiện độc lập trong cùng phiên tạm thời; dữ liệu thành công của bước nào được lưu bền vững cho bước đó và báo cáo đầy đủ cả hai phần trong kết quả mục hàng đợi."*).
  - Add 20-second `AbortSignal.timeout` to the secondary `summaryData` and `lowGradesData` fetches inside `fetchStudentGradesFromQLDTTX` so slow portal responses never stall the Job 7 worker.
- **Rationale**: Maximizes resilience, keeps Job 7 queue summaries transparent and scannable in under 15 seconds (SC-006), and maintains full backward compatibility with existing Job 7 queue rows.
- **Alternatives considered**:
  - *Abort grade sync whenever `scanClassmates` fails*: Violates Edge Case 7 and FR-006 fault isolation. Rejected.
  - *Store grade sync result in a separate queue item*: Doubles queue item count and complicates batch deduplication/summary. Rejected.
