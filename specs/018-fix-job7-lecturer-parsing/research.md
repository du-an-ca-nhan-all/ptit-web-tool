# Phase 0 Technical Research: Sửa Lỗi Trích Xuất Mã Giảng Viên, SĐT & Dọn Bản Ghi Rác Từ Job 7

**Feature**: `018-fix-job7-lecturer-parsing`  
**Date**: 2026-12-31

---

## 1. Root Cause Analysis (Verified Against Live QLDTTX API & PostgreSQL)

- **Empirical finding**:
  - Live `POST /api/sch/w-locdstkbhockytheodoituong` (`ds_nhom_to`) across semesters `20242`–`20262` returns **67/67 (100%)** items with:
    - `gv`: 2-line combined string `"<MA_GV>\n<HO_TEN>"` (e.g., `"KTC100314\nNguyễn Văn Hậu"`, `"GV/N-20311\n..."`, `"OANHNT\nNguyễn Thị Oanh"`, `"hungcq\nChu Quang Hưng"`).
    - `dt_gv`: 10-digit phone number (e.g., `"0933132286"`).
    - No separate `ma_gv` / `ma_giang_vien` property on `ds_nhom_to`.
  - Live `POST /api/sch/w-locdssinhvientheotohoc` returns student roster only (`ds_sinh_vien`), zero lecturer metadata.
  - Current `Lecturer` table has `534` rows: `0` with `maGV`, `0` with `soDienThoai`, `260` single-token code rows mistakenly saved as `hoTen`, and `274` real full-name rows.
- **Defect chain in `src/features/lecturers/server/lecturerSanitizer.ts`**:
  1. `splitMultiValues` splits `gv` on `/[;\n|]+/`, converting `"KTC100314\nNguyễn Văn Hậu"` into `names = ["KTC100314", "Nguyễn Văn Hậu"]` (`length = 2`) while `phones = ["0933132286"]` (`length = 1`).
  2. Line 200 drops `rawPhoneItem` to `null` whenever `phones.length !== names.length` and `names.length !== 1`, discarding 100% of `dt_gv`.
  3. `splitInlineCodeAndName` only runs on already-split single lines and uses a rigid regex `^([A-Za-z]{1,6}\d{2,10}|\d{4,10})\s*[-–:]\s*(.+)$`, so both lines get `maGV = null`.
  4. `sanitizeLecturerName` accepts single-token strings without spaces (e.g., `"KTC100314"`, `"GV/N-20311"`, `"OANHNT"`), causing every lecturer code to be persisted as a separate bogus lecturer record.
  5. `extractLecturersFromStoredJson` omits `parsed.allCourses` and `parsed.semesters[].courses` from `CourseRegistration.data` (the only stored JSON containing `dt_gv`), and `tkb` regex `/GV\s*:\s*([^<\n]+)/i` misses real PTIT format `"...,GV Vũ Thị Thúy Hà,04/03/27 đến 18/03/27"` (no colon).

---

## 2. Format-First Multi-Line & Code Parsing Strategy

- **Decision**: Parse `gv` **format-first by line structure** before splitting into independent names:
  1. Normalize `<br>`, `<br/>`, `\r\n`, `\r` to `\n`, and normalize Vietnamese output to Unicode **NFC** (`FR-005`).
  2. Split explicit multi-lecturer delimiters (`;`, `|`) into chunks first.
  3. Within each chunk, split non-empty trimmed lines and greedily pair `(line[i], line[i+1])` whenever `line[i]` is a whitespace-free token (`isSingleTokenWithoutWhitespace`) passing `sanitizeLecturerCode` and `line[i+1]` passes `sanitizeLecturerName` (has whitespace / >= 2 words).
  4. For unpaired single lines, support inline `"<CODE> - <NAME>"` / `"<CODE>: <NAME>"` where `<CODE>` is any non-whitespace token without Vietnamese diacritics (supporting `KVT100285`, `GV/N-20311`, `OANHNT`, `hungcq`, etc.) followed by a valid multi-word full name; also preserve comma-separated multi-name splitting when every chunk has >= 2 words.
  5. Reject any standalone single-word token without whitespace in `sanitizeLecturerName` (`FR-004`), preventing any lecturer code style from ever being saved as `hoTen`.
- **Rationale**: Directly implements Q2 clarification ("tách đúng format là được, vì mã giảng viên có nhiều kiểu lắm") without brittle prefix allowlists, while keeping phone pairing 1:1 with actual parsed lecturers (`entries.length === 1` + `phones.length === 1` → phone preserved).
- **Alternatives considered**:
  - Whitelist regex for known prefixes (`KTC`, `KCB`, `VKT`, `GV/N-...`) — rejected because QLDTTX uses diverse & evolving code styles including pure-letter handles (`OANHNT`, `hungcq`) and visiting-lecturer codes (`GV/N-20311`).

---

## 3. Stored Timetable / CourseRegistration Backfill Expansion

- **Decision**: Extend `extractLecturersFromStoredJson` in `lecturerSanitizer.ts` to also inspect:
  - `parsed.allCourses`
  - `parsed.semesters[].courses` (and `parsed.semesters[].rawNhomTo` if present)
  - `parsed.data?.data?.ds_kqdkmh` (defensive nested registration wrapper)
  And update the `tkb` fallback extraction to handle optional colon (`GV\s*:?\s*([^,;\n<]+)`), trimming trailing dates if present.
- **Rationale**: Allows Admin's existing **"Đồng bộ từ TKB đã lưu"** button (`POST /api/lecturers/sync-from-timetable`) to immediately populate both `maGV` and `soDienThoai` from stored `CourseRegistration` + `StudentTimetableRecord` records with zero external portal requests.

---

## 4. Explicit Admin-Only Garbage Cleanup Button & Endpoint

- **Decision**: Per Q1 clarification, add an explicit Admin-only cleanup workflow (NEVER auto-deleting inside Job 7 or backfill):
  - Pure helper `isGarbageCodeOnlyHoTen(hoTen: string): boolean` returning `true` iff trimmed string is non-empty and contains no whitespace (`!/\s/.test(trimmed)`).
  - Repository function `cleanupGarbageLecturers(deps?)` targeting strictly `isManuallyEdited === false && maGV === null && soDienThoai === null && isGarbageCodeOnlyHoTen(hoTen)`.
  - API route `POST /api/lecturers/cleanup-garbage` guarded by `requireAdminLecturerUser` (401 guest / 403 non-admin), logging `ACTIVITY_LOG_ACTIONS.CLEANUP_GARBAGE_LECTURERS`.
  - Expose `garbageCount` in `LecturerDirectoryStats` (computed purely from loaded rows in `filterAndSortLecturers` with zero extra DB queries) so the UI confirmation modal on `LecturersDirectoryScreen.tsx` displays the exact count of legacy garbage rows to be removed before Admin confirms.
  - Keep `jobExecutors.ts` and `classmateContactsDefaultPwdExecutor.ts` queue item `resultMessage` strings **unchanged** per Q3 clarification.
- **Rationale**: Zero Prisma schema migrations required, 100% protection for Admin manually edited rows and valid lecturer records, explicit confirmation + audit trail, and minimal UI footprint.
