# Data Model: Đồng Bộ Hồ Sơ Sinh Viên QLHT Trong Job 7

**Feature**: `021-job7-sync-qlht-profile` | **Date**: 2026-12-31

## Database Schema Impact

**No Prisma schema or SQL migration changes are required.** All target persistence models already exist in `prisma/schema.prisma`:

1. **`Student` (existing table)** — uniquely keyed by `maSV` (uppercase normalized):
   - Core identity fields (fill-when-empty on update, set on create):
     - `maSV: String @unique`
     - `hoTen: String?`
     - `maLop: String?`
   - 8 QLHT personal profile fields (Job 6 & Job 7 overwrite-with-valid-latest merge):
     - `ngaySinh: String?`
     - `gioiTinh: String?` (normalized to `"Nam"` / `"Nữ"` when recognized)
     - `soDienThoai: String?`
     - `soCMND: String?`
     - `email1: String?`
     - `email2: String?`
     - `noiSinh: String?`
     - `quocTich: String?`
   - Default-password status tracking fields (unchanged schema; updated only for `DEFAULT_PASSWORD` source):
     - `qldttxDefaultPwdStatus: String` (`UNCHECKED` | `USING_DEFAULT` | `CHANGED` | `INVALID_DOB` | `ERROR`)
     - `qldttxDefaultPwdCheckedAt: DateTime?`
     - `qldttxDefaultPwdError: String?`

2. **`ExternalAccount` (existing table)**:
   - Read/updated **ONLY** for `LINKED_QLDTTX` accounts (persist refreshed `token`, `status: 'CONNECTED'`, `lastSyncAt`, `syncMessage`).
   - Strictly **untouched** (never read, created, or updated) for `DEFAULT_PASSWORD` accounts.

3. **`GlobalSyncQueueItem.resultData` (existing JSON text column)** — additive optional fields:

```ts
export type Job7ProfileSyncStatus =
  | 'SYNCED'
  | 'FAILED'
  | 'SKIPPED_AUTH_CHANGED'
  | 'NOT_APPLICABLE';

export interface ClassmateContactsItemResultData {
  // Existing fields (unchanged)
  authSource?: 'LINKED_QLDTTX' | 'DEFAULT_PASSWORD';
  passwordChangedDetected?: boolean;
  forceRescan: boolean;
  totalSemesters: number;
  totalCourseGroups: number;
  scannedGroupsCount: number;
  skippedGroupsCount: number;
  emptyGroupsCount: number;
  failedGroupsCount: number;
  totalClassmatesSeen: number;
  createdStudentsCount: number;
  updatedStudentsCount: number;
  phonesFilledCount: number;
  emailsFilledCount: number;
  lecturersSeenCount?: number;
  createdLecturersCount?: number;
  updatedLecturersCount?: number;
  groupErrors: Array<{ idToHoc: string; maMon?: string; error: string }>;
  gradeSyncStatus?: 'SYNCED' | 'FAILED' | 'SKIPPED_AUTH_CHANGED' | 'NOT_APPLICABLE';
  gradeSyncGpa10?: number | null;
  gradeSyncGpa4?: number | null;
  gradeSyncPassedCredits?: number | null;
  gradeSyncTotalSubjects?: number | null;
  gradeSyncError?: string | null;
  tkbScanError?: string | null;

  // New additive fields for QLHT profile sync (optional for historical compatibility)
  profileSyncStatus?: Job7ProfileSyncStatus;
  profileSyncFieldsCount?: number | null; // 0..8
  profileSyncFields?: string[];           // Vietnamese field labels present after sync
  profileSyncError?: string | null;       // Sanitized short reason when FAILED
}
```

4. **`ClassmateContactsBatchSummary` (aggregated runtime DTO, not a DB table)**:

```ts
export interface ClassmateContactsBatchSummary {
  // Existing counters (unchanged)
  scannedGroupsCount: number;
  skippedGroupsCount: number;
  emptyGroupsCount: number;
  failedGroupsCount: number;
  createdStudentsCount: number;
  updatedStudentsCount: number;
  phonesFilledCount: number;
  emailsFilledCount: number;
  createdLecturersCount: number;
  updatedLecturersCount: number;
  linkedAccountsProcessed: number;
  defaultPwdAccountsProcessed: number;
  passwordChangedDetectedCount: number;
  gradesSyncedCount: number;
  gradesFailedCount: number;

  // New additive counters (default 0 for historical batches)
  profilesSyncedCount: number;
  profilesFailedCount: number;
}
```

## Merge & Validation Rules (FR-003)

- **Placeholder cleaning**: `cleanProfileString` converts `null`, `undefined`, booleans, empty/whitespace strings, and literal placeholders (`"null"`, `"undefined"`, `"n/a"`, `"na"`, `"none"` case-insensitive) into `null`.
- **Gender normalization**: `normalizeGenderValue` normalizes `"nam" | "male" | "1"` → `"Nam"`, `"nữ" | "nu" | "female" | "0"` → `"Nữ"`, rejecting booleans and placeholders.
- **Overwrite-with-valid-latest merge** (`mergeProfileField` / `mergeGenderField`):
  - For all 8 personal fields (`ngaySinh`, `gioiTinh`, `soDienThoai`, `soCMND`, `email1`, `email2`, `noiSinh`, `quocTich`): returns `clean(incoming) ?? clean(existing) ?? null`. Valid latest QLHT value overwrites existing stored value; empty/placeholder QLHT value preserves valid existing stored value.
  - For `hoTen` and `maLop`: preserves existing valid value first (`clean(existing) ?? clean(incoming) ?? null`), filling only when currently empty.
- **Filled-field count** (`0..8`): Counts how many of the 8 personal fields are non-empty on the persisted `Student` record after sync (`Ngày sinh`, `Giới tính`, `SĐT`, `CMND`, `Email 1`, `Email 2`, `Nơi sinh`, `Quốc tịch`).

## State Transitions (Default-Password Source)

| Event during Job 7 Profile Step | `Student.qldttxDefaultPwdStatus` | `profileSyncStatus` | Queue Item `status` |
| ------------------------------- | -------------------------------- | ------------------- | ------------------- |
| DOB invalid / probe `CHANGED` / probe `ERROR` | Unchanged from existing logic (`INVALID_DOB` / `CHANGED` / unchanged) | `NOT_APPLICABLE` or `SKIPPED_AUTH_CHANGED` | Unchanged (`SKIPPED` / `FAILED`) |
| Step A or Step B confirmed `AUTH_REJECTED` | `CHANGED` | `SKIPPED_AUTH_CHANGED` | `SUCCESS` (if prior step collected data) or `SKIPPED` |
| Step C `SYNCED` | Remains `USING_DEFAULT` | `SYNCED` | `SUCCESS` (even if Step A or Step B had transient error) |
| Step C `ERROR` (transient), ≥1 prior step succeeded | Remains `USING_DEFAULT` (NEVER `CHANGED`) | `FAILED` | `SUCCESS` with sanitized profile error note |
| Step C `ERROR` (transient) AND Step A failed AND Step B failed | Remains `USING_DEFAULT` (NEVER `CHANGED`) | `FAILED` | `FAILED` |
| Step C `AUTH_REJECTED` | Transitions to `CHANGED` | `SKIPPED_AUTH_CHANGED` | `SUCCESS` if prior step succeeded (`hasScannedContacts \|\| gradeRes.status === 'SYNCED'`), else `SKIPPED` |
