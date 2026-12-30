# Interface Contracts: Đồng Bộ Điểm QLDTTX Cho Tài Khoản Mật Khẩu Mặc Định Trong Job 7

**Feature**: `013-job7-default-pwd-grades`  
**Date**: 2026-12-27

## 1. Internal Service Contract: Ephemeral QLDTTX Grade Sync

**Function**: `syncStudentGradesWithEphemeralSession(params)` in `src/features/external-portal/server/studentGradesServerService.ts`

- **Input**:
  ```ts
  {
    username: string;          // Student maSV (normalized uppercase)
    token: string;             // Ephemeral Bearer token from Job 7 probe
    password?: string;         // In-memory DOB password solely for single retry if token expires mid-scan (never persisted/logged)
    deps?: {
      fetchGrades?: typeof fetchStudentGradesFromQLDTTX;
      persistGradeRecord?: typeof persistStudentGradeRecord;
    };
  }
  ```
- **Output**:
  ```ts
  | {
      status: 'SYNCED';
      gpa10: number | null;
      gpa4: number | null;
      totalCreditsAccumulated: number;
      totalPassedCredits: number;
      totalCreditsRegistered: number;
      totalSubjects: number;
      classification: string;
    }
  | {
      status: 'AUTH_REJECTED';
      errorMessage: string;
    }
  | {
      status: 'ERROR';
      errorMessage: string;
    }
  ```
- **Guarantees**:
  - Zero writes to `ExternalAccount` or `User`.
  - Never includes `token` or `password` in returned error messages or logs.
  - Handles empty semester/subject arrays (new students with 0 graded courses) as `status: 'SYNCED'` with `gpa10: null`, `gpa4: null`, `classification: 'Chưa xếp loại'`, `totalSubjects: 0`.

## 2. API Contract: `GET /api/student/grades`

**File**: `src/app/api/student/grades/route.ts` + `src/features/external-portal/server/studentGradesServerService.ts`

- **Behavior by Caller Role when Target Student has NO Valid Linked QLDTTX Account**:
  - **Caller is Admin (`checkIsAdmin(authUser.role) === true`)**:
    - `refresh=false` (default): If `StudentGradeRecord` exists for `usernameToQuery`, returns `200 OK` with `success: true`, `isConfigured: false`, `hasLinkedAccount: false`, `isLiveSync: false`, `isCachedDb: true`, `lastSyncAt`, full `summary`, `semesters`, `gpaProgression`, `gradeDistribution`, `topCourses`, `improvementCourses`, `inProgressCourses`, `targetGoals`.
    - `refresh=true`: Returns `NOT_CONFIGURED` (`success: false`, `errorType: 'NOT_CONFIGURED'`) indicating the student has not linked QLDTTX so direct live refresh cannot run.
  - **Caller is Class Monitor (`isMonitor && !isAdmin`) or Student (`!isAdmin`)**:
    - Regardless of whether `StudentGradeRecord` exists from Job 7, returns `NOT_CONFIGURED` (`success: false`, `errorType: 'NOT_CONFIGURED'`).

## 3. API Contract: `GET /api/dashboard`

**File**: `src/features/dashboard/server/dashboardServerService.ts`

- **Rule**: `academicSummary.qlht` (and fallback primary summary) MUST ONLY receive `user.student?.gradeRecord` when the user has a valid linked QLDTTX `ExternalAccount` (`hasValidQldttxLinkForAccounts`). If unlinked, `gradeRecord` passed to `buildAcademicSummary` is `null` so unlinked students never see Job 7-synced grades on their personal dashboard.

## 4. API Contract: Admin Students Endpoints (`/api/admin/students`, `/api/admin/students/[maSV]`, `/api/admin/students/export`)

All endpoints remain Admin-only (`requireAdminSession`).
- `GET /api/admin/students`:
  - `hasGrades=YES` matches students having `student.gradeRecord != null` OR `student.user.slinkGradeRecord != null`.
  - `hasGrades=NO` matches students having `student.gradeRecord == null` AND (`student.user == null` OR `student.user.slinkGradeRecord == null`).
  - `sortBy=gpa` orders by `student.gradeRecord.gpa4` (nulls last), then `student.user.slinkGradeRecord.gpa4` (nulls last), then `maSV asc`.
  - `globalStats.withGrades` / `filteredStats.withGrades` counts every student with `student.gradeRecord != null || student.user?.slinkGradeRecord != null` (even when `student.user == null`).
  - `students[i].academic` reads `s.gradeRecord` directly (merged with `u?.slinkGradeRecord` by latest `lastPulledAt`).
- `GET /api/admin/students/[maSV]`:
  - `gradesQldt` reads `student.gradeRecord` directly (works when `student.user == null`).
  - `deleteGuard.counts.hasGrades` is `Boolean(student.gradeRecord || user?.slinkGradeRecord)`.
- `GET /api/admin/students/export`:
  - Uses `listAllFilteredAdminStudentsForExport`, automatically including GPA 4, GPA 10, credits, and classification for students without `User` accounts.
- `DELETE /api/admin/students/[maSV]`:
  - Cascade deletes `StudentGradeRecord` directly via `Student` FK even when `student.user == null`.

## 5. API & UI Contract: Global Sync Queue (`GET /api/global-sync` + Job 7 UI)

- `activeBatchContactsSummary` returned for `SYNC_CLASSMATE_CONTACTS` batches includes:
  - `gradesSyncedCount: number`
  - `gradesFailedCount: number`
- Queue item `resultMessage` for `DEFAULT_PASSWORD` items appends grade sync status:
  - On grade sync success: `• Điểm QLDTTX: GPA4 <x> / GPA10 <y> (<passed> TC đạt)` (or `• Điểm QLDTTX: Đã đồng bộ (chưa có môn có điểm)` when `gpa4 === null && gpa10 === null && totalSubjects === 0`).
  - On grade sync transient failure: `• Điểm QLDTTX: Lỗi đồng bộ (<short reason>)`.
- Job 7 UI updates:
  - `QuickActionTriggerCards.tsx`: description notes syncing `Điểm QLDTTX` for `TK dùng MK mặc định`.
  - `SyncConfigModal.tsx`: Job 7 subtitle notes syncing `Điểm QLDTTX` for default-password accounts.
  - `GLOBAL_JOB_DEFINITIONS.SYNC_CLASSMATE_CONTACTS.description`: updated accordingly.
  - `BatchSelectorHeader.tsx`: displays `Đồng bộ Điểm QLDTTX: <gradesSyncedCount>` badge (and `Lỗi điểm: <gradesFailedCount>` badge when `> 0`) in the Job 7 batch summary bar.
