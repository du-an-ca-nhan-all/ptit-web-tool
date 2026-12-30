# Data Model: Đồng Bộ Điểm QLDTTX Cho Tài Khoản Mật Khẩu Mặc Định Trong Job 7

**Feature**: `013-job7-default-pwd-grades`  
**Date**: 2026-12-27

## 1. Schema Changes (`prisma/schema.prisma`)

### `Student` (Updated)
Add direct 1-to-1 optional relation to `StudentGradeRecord`:
- `gradeRecord StudentGradeRecord?` — linked via `Student.maSV` ↔ `StudentGradeRecord.username`.

### `User` (Updated)
Remove direct `gradeRecord StudentGradeRecord?` relation (now traversed via `user.student?.gradeRecord` when the user has a valid linked QLDTTX account).
- All other relations (`student`, `externalAccounts`, `telegramConfig`, `timetableRecord`, `qldtExamRecord`, `lmsRecord`, `slinkGradeRecord`, reminders) remain unchanged.

### `StudentGradeRecord` (Updated)
- `id`: `Int @id @default(autoincrement())`
- `username`: `String @unique` — normalized uppercase Mã sinh viên (`Student.maSV`)
- `student`: `Student? @relation(fields: [username], references: [maSV], onDelete: Cascade)` *(replaces `user User? @relation(fields: [username], references: [username], onDelete: Cascade)`)*
- Existing grade columns unchanged: `rawData`, `gpa10`, `gpa4`, `creditsAcc`, `creditsPassed`, `creditsReg`, `classification`, `totalSubjects`, `totalPassed`, `totalFailed`, `totalInProgress`, `lastPulledAt`, `createdAt`, `updatedAt`.
- Existing indexes unchanged: `@@index([username])`, `@@index([gpa4])`, `@@index([classification])`.

### Migration SQL
Migration directory: `prisma/migrations/20261227190000_link_student_grade_record_to_student/migration.sql`
```sql
-- DropForeignKey
ALTER TABLE "StudentGradeRecord" DROP CONSTRAINT IF EXISTS "StudentGradeRecord_username_fkey";

-- AddForeignKey
ALTER TABLE "StudentGradeRecord" ADD CONSTRAINT "StudentGradeRecord_username_fkey" FOREIGN KEY ("username") REFERENCES "Student"("maSV") ON DELETE CASCADE ON UPDATE CASCADE;
```

## 2. Queue Item Result & Batch Summary Structures (JSON in `GlobalSyncQueueItem.resultData`)

### `ClassmateContactsItemResultData` (Extended)
Retains all existing fields and adds optional fields (backward-compatible with historical rows):
- `gradeSyncStatus?: 'SYNCED' | 'FAILED' | 'SKIPPED_AUTH_CHANGED' | 'NOT_APPLICABLE'`
- `gradeSyncGpa10?: number | null`
- `gradeSyncGpa4?: number | null`
- `gradeSyncPassedCredits?: number | null`
- `gradeSyncTotalSubjects?: number | null`
- `gradeSyncError?: string | null`
- `tkbScanError?: string | null` *(recorded when TKB scan fails transiently while grade sync still executes)*

### `ClassmateContactsBatchSummary` (Extended)
Retains all existing counters and adds:
- `gradesSyncedCount: number` — count of Job 7 items with `gradeSyncStatus === 'SYNCED'`
- `gradesFailedCount: number` — count of Job 7 items with `gradeSyncStatus === 'FAILED'`

## 3. Invariants & Validation Rules

1. **Uniqueness**: Exactly one `StudentGradeRecord` per `Student.maSV` (`username` normalized uppercase). Subsequent Job 7 runs upsert in place without duplicating rows.
2. **No Auto-Account / No Persistence of Secrets**: Syncing `StudentGradeRecord` for a default-password student NEVER creates a `User` row, NEVER creates or updates an `ExternalAccount` row, and NEVER persists or logs the default DOB password or ephemeral Bearer token.
3. **Cascade Delete Consistency**: Deleting a `Student` permanently via `/admin/students` cascades to `StudentGradeRecord` directly via `StudentGradeRecord_username_fkey` regardless of whether a `User` row exists; `computeStudentDeleteGuard` checks `student.gradeRecord` (in addition to `user.slinkGradeRecord`) so `counts.hasGrades` is accurate even when `user === null`.
4. **Access Control Boundary**: For a student without a valid linked QLDTTX `ExternalAccount`, `StudentGradeRecord` is strictly Admin-only (exposed in `/admin/students` and Admin-only `GET /api/student/grades`, hidden from Class Monitors and unlinked students on `/api/student/grades` and `/api/dashboard`).
