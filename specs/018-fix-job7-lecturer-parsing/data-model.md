# Data Model: Sửa Lỗi Trích Xuất Mã Giảng Viên, SĐT & Dọn Bản Ghi Rác Từ Job 7

**Feature**: `018-fix-job7-lecturer-parsing`  
**Date**: 2026-12-31

---

## 1. Existing Prisma Model (`Lecturer`) — No Schema Migration Required

The existing `Lecturer` table in `prisma/schema.prisma` already supports all required fields and constraints:

| Field | Type | Constraints | Notes for Feature 018 |
|---|---|---|---|
| `id` | `Int` | `@id @default(autoincrement())` | Primary key |
| `dedupeKey` | `String` | `@unique` | `"CODE:<MA_GV>"`, `"NAME_PHONE:<norm>\|<phone>"`, or `"NAME:<norm>"` |
| `maGV` | `String?` | `@unique` | Uppercased trimmed code (accepts any format: `KVT100285`, `GV/N-20311`, `OANHNT`, `HUNGCQ`, etc.) |
| `hoTen` | `String` | Required | NFC-normalized full name with >= 2 words (whitespace-free single tokens rejected) |
| `hoTenNormalized` | `String` | Indexed | Accent-stripped lowercase Vietnamese search key |
| `soDienThoai` | `String?` | Optional | Sanitized 8–15 digit phone (`+84` → `0`) |
| `subjectsJson` | `String` | Default `"[]"` | Deduplicated sorted JSON string array of subject labels |
| `ghiChu` | `String?` | Optional | Admin note (protected when `isManuallyEdited = true`) |
| `isManuallyEdited` | `Boolean` | Default `false` | Protects record from sync overwrite AND from garbage cleanup |
| `lastEditedBy` | `String?` | Optional | Admin username |
| `lastSyncedAt` | `DateTime?` | Optional | Updated on sync |

---

## 2. Classification Rules & State Transitions

### 2.1 Valid Lecturer vs Legacy Garbage Record

A `Lecturer` row is classified as a **Legacy Garbage Record** if and only if **ALL 4 conditions** hold:

1. `isManuallyEdited === false`
2. `maGV === null`
3. `soDienThoai === null`
4. `hoTen.trim().length > 0 && !/\s/.test(hoTen.trim())` (single token with no whitespace)

### 2.2 Upgrade & Merge Transitions on Sync (`persistLecturersBatch`)

- **Codeless real lecturer (`maGV: null, soDienThoai: null, hoTen: "Phạm Thanh Hiếu"`) + Incoming (`maGV: "KCB101116", hoTen: "Phạm Thanh Hiếu", soDienThoai: "0914361365"`)**:
  - Matched by `hoTenNormalized` (`"pham thanh hieu"`).
  - Upgraded in-place: `maGV` → `"KCB101116"`, `dedupeKey` → `"CODE:KCB101116"`, `soDienThoai` → `"0914361365"`, `hoTen` normalized to NFC if previously NFD, `subjectsJson` merged.
- **Coded lecturer without phone (`maGV: "KDT100236", soDienThoai: null`) + Incoming with phone**:
  - Matched by `maGV` (or `hoTenNormalized` if incoming codeless).
  - `soDienThoai` filled without overwriting manually edited fields.
- **Legacy garbage row (`hoTen: "KCB101116", maGV: null, soDienThoai: null, isManuallyEdited: false`)**:
  - **During Job 7 / Backfill**: Untouched (no silent deletion per Q1), and no new garbage rows are ever created (`FR-004`).
  - **During Admin Cleanup (`POST /api/lecturers/cleanup-garbage`)**: Permanently deleted in batch; all real rows and manually edited rows remain untouched (`FR-007`).

---

## 3. Extended DTO Types (`src/features/lecturers/types/lecturer.types.ts`)

```ts
export interface LecturerDirectoryStats {
  total: number;
  withPhone: number;
  withoutPhone: number;
  garbageCount?: number; // Count of unedited single-token garbage rows eligible for Admin cleanup
}

export interface LecturerCleanupGarbageResult {
  deletedCount: number;
  remainingCount: number;
}
```
