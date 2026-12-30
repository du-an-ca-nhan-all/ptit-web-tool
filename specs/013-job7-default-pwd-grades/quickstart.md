# Quickstart Validation Guide: Đồng Bộ Điểm QLDTTX Cho Tài Khoản Mật Khẩu Mặc Định Trong Job 7

**Feature**: `013-job7-default-pwd-grades`

## Prerequisites

- Node.js 20+ and PostgreSQL configured via `.env`
- Prisma client generated after schema update (`npx prisma generate`)
- For live database verification: apply migration via `npm run db:migrate:deploy` (or `npx prisma migrate dev`)

## Automated Validation Commands

1. **TypeScript Static Check (`lint`)**:
   ```bash
   npm run lint
   ```
   Expected: exit code `0`, zero TypeScript errors.

2. **Unit & Contract Tests**:
   ```bash
   npx tsx --test tests/job7-default-password/job7DefaultPasswordAccounts.test.ts tests/job7-default-password/job7DefaultPwdGrades.test.ts tests/admin-students/adminStudentsQueryAndGuards.test.ts tests/default-password-check/unlinkedQldttxScope.test.ts
   ```
   Expected: 100% tests pass covering:
   - Default-password Job 7 executor syncing QLDTTX grades using the same ephemeral token (even with 0 new unscanned course groups or empty grades)
   - Linked QLDTTX accounts in Job 7 NOT triggering grade sync
   - Fault isolation between TKB scan and grade sync (transient grade error preserves TKB contacts and does NOT mark `CHANGED`; auth rejection during grade sync marks `CHANGED`)
   - Zero persistence of password/token and zero creation of `User`/`ExternalAccount`
   - Batch summary aggregation (`gradesSyncedCount`, `gradesFailedCount`)
   - Admin-only read gate in `getStudentGrades` (Admin reads unlinked cached grades on normal view; Class Monitor & unlinked Student receive `NOT_CONFIGURED`; Admin live refresh returns `NOT_CONFIGURED`)
   - Dashboard hiding unlinked `StudentGradeRecord` when student has no valid QLDTTX `ExternalAccount`
   - `/admin/students` query builder (`hasGrades` filter & `gpa` sort) working directly on `Student.gradeRecord` for students without `User` accounts

3. **Production Build Verification**:
   ```bash
   npm run build
   ```
   Expected: `prisma generate && next build --webpack` completes with exit code `0`.

## Manual End-to-End Verification Checklist

1. **Job 7 Execution**: As Admin, open Global Sync Queue, verify Job 7 card & schedule modal mention syncing **Điểm QLDTTX** for default-password accounts, trigger Job 7, and verify default-password queue items show both TKB contact results and `Điểm QLDTTX` GPA summary, while linked accounts show only TKB contact results.
2. **Admin Students Visibility**: Open `/admin/students`, filter by **Có bảng điểm**, sort by **GPA**, inspect a default-password student (without a system `User` account) in the 360° drawer, and export Excel — confirm GPA 4/10, credits, classification, and stats match.
3. **Role Privacy Boundary**: Log in as a Class Monitor and as an unlinked Student who had grades synced by Job 7; verify neither can view the unlinked QLDTTX grades on the Grades screen or personal Dashboard, while an Admin looking up that student sees the cached grades cleanly.
