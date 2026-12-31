# Phase 0 Research: Đồng Bộ Hồ Sơ Sinh Viên QLHT Trong Job 7

**Feature**: `021-job7-sync-qlht-profile` | **Date**: 2026-12-31

## Decision 1: Single Source of Truth for Job 6 Profile Sanitization & Upsert Semantics

- **Decision**: Extract `upsertStudentProfileFromQldttxInfo` and `collectFilledProfileFields` inside `src/features/external-portal/server/studentProfileSyncService.ts` and reuse them across Job 6 (`syncStudentProfileFromQLDTTX`), Job 7 linked accounts (`syncStudentProfileFromQLDTTX`), and Job 7 default-password accounts (`syncStudentProfileWithEphemeralSession`).
- **Rationale**: Spec FR-003 (and Clarification Q1 Option A) mandates 100% identical field coverage (8 personal fields: `ngaySinh`, `gioiTinh`, `soDienThoai`, `soCMND`, `email1`, `email2`, `noiSinh`, `quocTich`, plus fill-when-empty `hoTen` & `maLop`), identical sanitization (`cleanProfileString`, `normalizeGenderValue`), identical merge policy (`mergeProfileField` / `mergeGenderField` — overwrite with valid latest QLHT value, preserve valid existing value when incoming is empty/placeholder), and automatic creation of `Student` by `maSV` if absent. Sharing one implementation eliminates drift between Job 6 and Job 7.
- **Alternatives considered**:
  - Calling `syncStudentProfileFromQLDTTX` directly for default-password accounts with a flag to skip `ExternalAccount`: Rejected because `syncStudentProfileFromQLDTTX` hydrates missing credentials from `prisma.externalAccount` and persists `newToken` back to `prisma.externalAccount`; keeping a dedicated `syncStudentProfileWithEphemeralSession` function (mirroring `syncStudentGradesWithEphemeralSession` from spec `013`) guarantees at the code boundary that `ExternalAccount` is NEVER queried or mutated for default-password accounts (FR-005, SC-004).

## Decision 2: Auth Rejection vs Transient Error Classification in `fetchStudentInfoFromQLDTTX`

- **Decision**: Change `fetchStudentInfoFromQLDTTX` (`src/features/external-portal/server/qldttx-server-service/studentInfo.ts`) to throw `QldttxAuthExpiredError` (which extends `Error`) when `isQldttxAuthError(response, parsed)` is true. Pair this in `syncStudentProfileWithEphemeralSession` with `isConfirmedDefaultPwdAuthRejection` (matching `isConfirmedDefaultPwdGradeAuthRejection`) so HTTP 400/401/403 login failures during mid-call refresh are also classified as `AUTH_REJECTED`, while HTTP 429/5xx, network failures, timeouts, and WAF/Cloudflare responses are strictly classified as `ERROR`.
- **Rationale**: Previously, `fetchStudentInfoFromQLDTTX` threw a generic `Error`, making it impossible to distinguish confirmed credential rejection from malformed payloads or transient errors cleanly. `QldttxAuthExpiredError` is a subclass of `Error`, preserving 100% backward compatibility with Job 6 and profile-editor callers while giving Job 7 deterministic auth-rejection detection (FR-007, SC-003).
- **Alternatives considered**:
  - String-matching the Vietnamese error message from `fetchStudentInfoFromQLDTTX`: Rejected as brittle and error-prone if copy ever changes.

## Decision 3: Session Token Propagation Between Job 7 Steps

- **Decision**:
  - For **linked accounts** (`classmateContactsLinkedExecutor.ts`): Track `activeToken = extAcc.token`. Pass `onEphemeralTokenRefreshed` into `syncClassmateContactsForStudentAccount` so if TKB scanning refreshes the token, `activeToken` updates immediately and is passed into `syncStudentProfileFromQLDTTX`. If `syncStudentProfileFromQLDTTX` itself refreshes the token, it persists `newToken` to `ExternalAccount` (existing behavior).
  - For **default-password accounts** (`classmateContactsDefaultPwdExecutor.ts`): Reuse `activeEphemeralToken` (initially `probe.ephemeralToken`, updated via `onEphemeralTokenRefreshed` during TKB scan) and pass it into `syncGrades` and then `syncProfile` (`syncStudentProfileWithEphemeralSession`), passing `dob.password` strictly in-memory for mid-call refresh if needed, with zero DB/log persistence.
- **Rationale**: Guarantees SC-001 (zero extra login round-trips per student) and FR-006 (refreshed tokens for linked accounts are persisted and reused across steps).
- **Alternatives considered**:
  - Running profile sync before TKB scan: Running TKB scan first preserves existing Job 7 execution order (TKB -> Grades -> Profile for default-pwd; TKB -> Profile for linked) and ensures that if a student also appears inside their own classmate roster during TKB scan, the authoritative QLHT profile sync runs afterward and merges with Job 6's overwrite-valid-latest rule (consistent with Edge Case #2).

## Decision 4: Linked-Account & Default-Password Fault Isolation & Partial-Success Queue Status

- **Decision**: Follow FR-007 (Clarification Q2 Option A) consistently across **both** Job 7 executors:
  - **Linked account** (`executeClassmateContactsSync`):
    - Step A (`scanClassmates`) runs inside `try/catch`. If `QldttxAuthExpiredError` is thrown (meaning `postQldttxWithAuth` already tried auto-refresh with stored password and failed), skip Step B and mark item `FAILED` with clear auth-expired message. If a non-auth transient error occurs, record `tkbScanError` and proceed to Step B.
    - Step B (`syncProfile`) runs inside `try/catch`. If it succeeds, record `profileSyncStatus: 'SYNCED'`, `profileSyncFieldsCount` (0..8), `profileSyncFields`. If it fails, record `profileSyncStatus: 'FAILED'` and sanitized `profileSyncError`.
    - Final item status: `SUCCESS` if `scanRes !== null || profileRes.status === 'SYNCED'`; `FAILED` only if both Step A and Step B failed.
  - **Default-password account** (`executeClassmateContactsWithDefaultPassword`):
    - Existing Step A (`scanClassmates`) and Step B (`syncGrades`) continue as-is (if either confirms `AUTH_REJECTED`, mark student `CHANGED`, set `profileSyncStatus: 'SKIPPED_AUTH_CHANGED'`, do not call Step C).
    - Step C (`syncProfile`) runs whenever neither Step A nor Step B confirmed auth rejection (even if Step A or Step B had transient non-auth errors, or 0 new groups were scanned).
    - If Step C returns `AUTH_REJECTED`: update student status to `CHANGED`; if prior steps succeeded (`hasScannedContacts || gradeRes.status === 'SYNCED'`), mark queue item `SUCCESS` with `passwordChangedDetected: true` and `profileSyncStatus: 'SKIPPED_AUTH_CHANGED'`, otherwise mark `SKIPPED`.
    - Otherwise (no auth rejection): `SUCCESS` if `scanRes !== null || gradeRes.status === 'SYNCED' || profileRes.status === 'SYNCED'`; `FAILED` only when all 3 steps failed transiently (and NEVER mark `CHANGED`).
- **Rationale**: Satisfies FR-007, User Story 2, and SC-003 with 100% symmetry across both account sources.
- **Alternatives considered**:
  - Marking item `FAILED` when TKB fails but profile succeeds: Explicitly rejected by user in Clarification Q2 (chose Option A).

## Decision 5: Modular Structure & Backward-Compatible Metrics

- **Decision**:
  - Create `classmateContactsMessageHelpers.ts` to host shared Job 7 message builders (`buildContactScanMessagePart`, `formatGradeSyncMessagePart`, `formatProfileSyncMessagePart`, `sanitizeJob7ErrorMessage`), avoiding duplication between `classmateContactsLinkedExecutor.ts` and `classmateContactsDefaultPwdExecutor.ts`.
  - Create `classmateContactsLinkedExecutor.ts` with dependency injection (`LinkedJob7ExecutorDeps`) and keep `jobExecutors.ts` exporting `executeClassmateContactsSync` as a thin re-export/delegate so `itemProcessor.ts` requires zero signature changes.
  - Extend `ClassmateContactsItemResultData` with optional `profileSyncStatus`, `profileSyncFieldsCount`, `profileSyncFields`, `profileSyncError` and extend `ClassmateContactsBatchSummary` with `profilesSyncedCount`, `profilesFailedCount` (defaulting to `0` on legacy rows).
- **Rationale**: Keeps every file clean, under complexity budgets, backward-compatible with historical Job 7 batches (SC-006), and 100% unit-testable without live portal or DB dependencies.
