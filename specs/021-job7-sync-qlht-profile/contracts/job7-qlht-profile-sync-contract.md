# Interface Contracts: Đồng Bộ Hồ Sơ Sinh Viên QLHT Trong Job 7

**Feature**: `021-job7-sync-qlht-profile` | **Date**: 2026-12-31

## 1. Ephemeral Profile Sync Service Contract (`studentProfileSyncService.ts`)

```ts
export type EphemeralQldttxProfileSyncResult =
  | {
      status: 'SYNCED';
      filledFieldsCount: number; // 0..8
      filledFields: string[];
      student: NonNullable<SyncStudentProfileResult['student']>;
    }
  | {
      status: 'AUTH_REJECTED';
      errorMessage: string;
    }
  | {
      status: 'ERROR';
      errorMessage: string;
    };

export async function syncStudentProfileWithEphemeralSession(params: {
  username: string;
  token: string;
  password?: string;
  deps?: Partial<EphemeralProfileSyncDeps>;
}): Promise<EphemeralQldttxProfileSyncResult>;
```

**Guarantees**:
- Reuses `params.token` (and optional in-memory `params.password` for single mid-call auto-refresh inside `fetchStudentInfoFromQLDTTX`).
- NEVER queries, creates, or updates `ExternalAccount` or `User`.
- Persists `Student` using the shared Job 6 `upsertStudentProfileFromQldttxInfo` helper.
- Classifies `QldttxAuthExpiredError` and confirmed HTTP `400/401/403` auth errors (excluding `429/5xx/timeout/network/WAF`) as `AUTH_REJECTED`.
- Sanitizes `params.password` and any `Bearer <token>` substring out of `errorMessage` before returning.

## 2. Linked-Account Job 7 Executor Contract (`classmateContactsLinkedExecutor.ts`)

```ts
export async function executeClassmateContactsSync(params: {
  itemId: string;
  batchId: string;
  normUsername: string;
  forceRescan: boolean;
  extAcc: {
    id?: number;
    token: string | null;
    extUsername: string;
    extPassword: string | null;
  };
  deps?: Partial<LinkedJob7ExecutorDeps>;
}): Promise<{ outcome: 'SCANNED' | 'ERROR' }>;
```

**Behavior**:
- Propagates refreshed tokens from Step A (`scanClassmates` via `onEphemeralTokenRefreshed`) into Step B (`syncProfile` via `syncStudentProfileFromQLDTTX`) so Step B reuses the freshest token without redundant login.
- Fault isolation (FR-007):
  - Step A throws `QldttxAuthExpiredError` → skip Step B, mark queue item `FAILED` with `profileSyncStatus: 'NOT_APPLICABLE'` and sanitized error message.
  - Step A succeeds & Step B succeeds → `SUCCESS`, `profileSyncStatus: 'SYNCED'`, message: `[TK liên kết] <TKB msg> • Hồ sơ QLHT: X/8 trường (...)`.
  - Step A succeeds & Step B fails → `SUCCESS`, `profileSyncStatus: 'FAILED'`, message: `[TK liên kết] <TKB msg> • Hồ sơ QLHT: Lỗi đồng bộ (<reason>)`.
  - Step A fails (non-auth) & Step B succeeds → `SUCCESS`, `profileSyncStatus: 'SYNCED'`, `tkbScanError`, message: `[TK liên kết] Lỗi quét TKB (<reason>) • Hồ sơ QLHT: X/8 trường (...)`.
  - Step A fails (non-auth) & Step B fails → `FAILED`, `profileSyncStatus: 'FAILED'`, `tkbScanError`, `profileSyncError`, message: `[TK liên kết] Lỗi quét TKB (<reason>) • Hồ sơ QLHT: Lỗi đồng bộ (<reason>)`.

## 3. Default-Password Job 7 Executor Contract (`classmateContactsDefaultPwdExecutor.ts`)

Extends `DefaultPwdJob7ExecutorDeps` with:

```ts
syncProfile: (params: {
  username: string;
  token: string;
  password?: string;
}) => Promise<EphemeralQldttxProfileSyncResult>;
```

**Execution Flow after `probeLogin` returns `USING_DEFAULT`**:
1. Step A: `scanClassmates` (`persistToken: false`, updates `activeEphemeralToken`). On `QldttxAuthExpiredError` → `CHANGED`, `SKIPPED`, `gradeSyncStatus: 'SKIPPED_AUTH_CHANGED'`, `profileSyncStatus: 'SKIPPED_AUTH_CHANGED'`.
2. Step B: `syncGrades` (same `activeEphemeralToken`). On `AUTH_REJECTED` → `CHANGED`, `profileSyncStatus: 'SKIPPED_AUTH_CHANGED'`, preserve contacts if any (`SUCCESS` or `SKIPPED`).
3. Step C: `syncProfile` (same `activeEphemeralToken`).
   - On `AUTH_REJECTED`: update student to `CHANGED`. If `hasScannedContacts || gradeRes.status === 'SYNCED'` → `SUCCESS` with `passwordChangedDetected: true` and `profileSyncStatus: 'SKIPPED_AUTH_CHANGED'`; else → `SKIPPED`.
   - On `SYNCED` or `ERROR`: compute `hasAnySuccess = scanRes !== null || gradeRes.status === 'SYNCED' || profileRes.status === 'SYNCED'`. If `!hasAnySuccess` → `FAILED` (NEVER mark `CHANGED`); else → `SUCCESS` combining all 3 message parts: `[MK mặc định] <tkbMsgPart> • <gradeMsgPart> • <profileMsgPart>`.

## 4. Queue Summary Aggregation & Global Sync API Contract (`queueManagement.ts` / `GET /api/admin/global-sync-queue`)

`activeBatchContactsSummary` (when `activeBatch.jobType === 'SYNC_CLASSMATE_CONTACTS'`) adds:
- `profilesSyncedCount: number` — count of batch items where `resultData.profileSyncStatus === 'SYNCED'` (includes both `LINKED_QLDTTX` and `DEFAULT_PASSWORD` rows).
- `profilesFailedCount: number` — count of batch items where `resultData.profileSyncStatus === 'FAILED'`.
- Backward compatible: legacy rows without `profileSyncStatus` contribute `0` to both fields.

## 5. Global Sync Queue UI Contract

- **`GLOBAL_JOB_DEFINITIONS.SYNC_CLASSMATE_CONTACTS.description`**: Explicitly mentions syncing **Hồ Sơ SV QLHT** for both linked and default-password accounts alongside TKB contacts and default-password QLDTTX grades.
- **`QuickActionTriggerCards.tsx` (Job 7 card)**: Clearly states Job 7 scans SĐT & Email TKB, syncs **Hồ Sơ SV QLHT** (both sources), and syncs **Điểm QLDTTX** (default-password group).
- **`SyncConfigModal.tsx` (Job 7 schedule row)**: Updates subtitle to include **Hồ Sơ SV QLHT** (both sources) alongside **Điểm QLDTTX** (default-password group).
- **`BatchSelectorHeader.tsx` (Job 7 batch summary)**:
  - Displays sky badge: `Hồ sơ SV QLHT: <strong>{activeBatchContactsSummary.profilesSyncedCount ?? 0}</strong>`.
  - Conditionally displays amber badge when `(activeBatchContactsSummary.profilesFailedCount ?? 0) > 0`: `Lỗi hồ sơ QLHT: <strong>{activeBatchContactsSummary.profilesFailedCount}</strong>`.
- **`QueueItemsList.tsx`**: Already displays `item.resultMessage` cleanly in both mobile card view and desktop table view (with full `title` tooltip), automatically rendering the `Hồ sơ QLHT: X/8 trường (...)` or error segment for every Job 7 row.
