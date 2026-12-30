# Data Model: Thu Thập & Màn Hình Danh Sách Giảng Viên Từ Job 7

**Feature**: `016-lecturers-directory-job7`  
**Date**: 2026-12-30  
**Schema Migration**: Additive single table `Lecturer` (`prisma/migrations/20261230233500_add_lecturer_directory/migration.sql`).

---

## 1. Persistent Model (`prisma/schema.prisma`)

### `Lecturer`

| Field | Type | Constraints / Default | Purpose |
|---|---|---|---|
| `id` | `Int` | `@id @default(autoincrement())` | Primary key |
| `dedupeKey` | `String` | `@unique` | Two-tier deduplication key: `CODE:<MA_GV>` / `NAME_PHONE:<norm>\|<phone>` / `NAME:<norm>` |
| `maGV` | `String?` | `@unique` | Uppercased lecturer code when available (`null` renders as `"Chưa có mã"`) |
| `hoTen` | `String` | Required | Clean display full name |
| `hoTenNormalized` | `String` | Required, indexed | Accent-stripped lowercase name for fast Vietnamese accent-insensitive search |
| `soDienThoai` | `String?` | Indexed | Sanitized phone (`+84` → `0`, 8–15 digits) or `null` |
| `subjectsJson` | `String` | `@default("[]")` | JSON array of unique subject display labels (e.g. `["INT1306 - Cấu trúc dữ liệu"]`) |
| `ghiChu` | `String?` | Nullable | Optional Admin-maintained note |
| `isManuallyEdited` | `Boolean` | `@default(false)` | Protects Admin-edited name/phone from being overwritten by Job 7 |
| `lastEditedBy` | `String?` | Nullable | Username of Admin who last edited manually |
| `lastSyncedAt` | `DateTime?` | `@default(now())` | Last timestamp seen in Job 7 or stored timetable sync |
| `createdAt` | `DateTime` | `@default(now())` | Creation timestamp |
| `updatedAt` | `DateTime` | `@updatedAt`, indexed | Last update timestamp |

**Indexes**: `@@index([maGV])`, `@@index([hoTenNormalized])`, `@@index([soDienThoai])`, `@@index([updatedAt])`.

---

## 2. Extended Job 7 Summary Fields (JSON in `GlobalSyncQueueItem.resultData`)

### `ClassmateContactsItemResultData` (Additive Fields)
- `lecturersSeenCount?: number` — unique lecturers extracted during this student's Job 7 scan
- `createdLecturersCount?: number` — new `Lecturer` rows inserted
- `updatedLecturersCount?: number` — existing `Lecturer` rows enriched/merged

### `ClassmateContactsBatchSummary` (Additive Fields)
- `createdLecturersCount: number`
- `updatedLecturersCount: number`

(Aggregated in `aggregateClassmateContactsSummaryFromRows` and rendered in `BatchSelectorHeader.tsx` alongside existing Job 7 cards.)

---

## 3. DTO & Validation Rules

### `NormalizedLecturerCandidate`
```ts
export interface NormalizedLecturerCandidate {
  maGV: string | null;       // Uppercased, trimmed, null if empty/placeholder
  hoTen: string;             // Clean non-empty display name
  hoTenNormalized: string;   // NFD accent-stripped lowercase collapsed whitespace
  soDienThoai: string | null; // Sanitized via sanitizePhoneNumber
  subjects: string[];        // Unique subject labels (e.g. "INT1306 - Cấu trúc dữ liệu")
}
```

### `LecturerRowDto` (API Response Row)
```ts
export interface LecturerRowDto {
  id: number;
  maGV: string | null;
  hoTen: string;
  soDienThoai: string | null;
  subjects: string[];
  ghiChu: string | null;
  isManuallyEdited: boolean;
  lastEditedBy: string | null;
  lastSyncedAt: string | null;
  updatedAt: string;
}
```

### Validation Rules for Admin Manual Edit (`PATCH /api/lecturers/[id]`)
- `hoTen`: required string, trimmed length 2..150.
- `soDienThoai`: optional/nullable string; if non-empty, must pass `sanitizePhoneNumber` (8–15 digits after stripping separators / normalizing `+84` → `0`), otherwise return `400`.
- `ghiChu`: optional/nullable string, trimmed max 500 chars.
- `maGV`: optional/nullable string, trimmed uppercase max 40 chars; uniqueness checked (return `409` if colliding with another lecturer's `maGV`).
