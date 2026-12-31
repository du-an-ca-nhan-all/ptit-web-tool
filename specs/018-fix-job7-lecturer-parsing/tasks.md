# Tasks: Sửa Lỗi Trích Xuất Mã Giảng Viên, Số Điện Thoại Và Làm Sạch Dữ Liệu Giảng Viên Từ Job 7

**Input**: Design documents from `/specs/018-fix-job7-lecturer-parsing/`
**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/lecturers-parsing-and-cleanup-contract.md, quickstart.md

**Organization**: Tasks are grouped by user story to enable independent implementation and verification of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (`[US1]`, `[US2]`, `[US3]`)
- Every task includes exact repository-relative file paths.

---

## Phase 1: Setup (Shared Types & Activity Log Constants)

**Purpose**: Extend shared lecturer DTOs and activity log action constants required across user stories.

- [X] T001 [P] Add optional `garbageCount` to `LecturerDirectoryStats` and add `LecturerCleanupGarbageResult` interface in `src/features/lecturers/types/lecturer.types.ts`
- [X] T002 [P] Add `CLEANUP_GARBAGE_LECTURERS` constant to `ACTIVITY_LOG_ACTIONS` in `src/features/activity-logs/types/activityLogActions.ts`

---

## Phase 2: Foundational (Core Name/Code Guard & Unicode Normalization)

**Purpose**: Core pure helpers in `lecturerSanitizer.ts` that all user stories rely on (format-agnostic code check, NFC Vietnamese normalization, and standalone single-token rejection).

**⚠️ CRITICAL**: Complete before User Stories 1–3.

- [X] T003 Add `isGarbageCodeOnlyHoTen`, enforce Unicode NFC normalization (`FR-005`), and reject standalone whitespace-free single tokens (`FR-004`) in `sanitizeLecturerName` inside `src/features/lecturers/server/lecturerSanitizer.ts`

**Checkpoint**: Foundation helpers ready — US1, US2, and US3 implementation can proceed.

---

## Phase 3: User Story 1 - Trích xuất chính xác đồng thời Mã giảng viên, Họ tên và Số điện thoại trong Job 7 (Priority: P1) 🎯 MVP

**Goal**: Parse QLDTTX's multi-line `"<MA_GV>\n<HO_TEN>"` format paired with `dt_gv` into a single lecturer record with `maGV`, `hoTen`, and `soDienThoai` across all real code styles (`KVT100285`, `GV/N-20311`, `OANHNT`, `hungcq`, etc.), preserving phone numbers and preventing duplicate code rows in Job 7.

**Independent Test**: Run `npx tsx --test tests/lecturers/lecturerSanitizerAndRepository.test.ts tests/lecturers/lecturerQueryExportAndJob7.test.ts` verifying 2-line `gv` + `dt_gv` extraction, multi-pair co-teaching extraction, diverse code formats, ambiguous single-phone protection, NFC upgrades, and real Job 7 payload processing with unchanged queue item `resultMessage`.

### Implementation for User Story 1

- [X] T004 [US1] Implement format-first multi-line pairing (code line above full-name line), generalized inline `"<CODE> - <NAME>"` / `"<CODE>: <NAME>"` parsing for all code styles, and accurate phone-to-lecturer matching in `extractCandidatesFromSingleObject` in `src/features/lecturers/server/lecturerSanitizer.ts`
- [X] T005 [US1] Update `computeLecturerSyncUpdate` to normalize legacy NFD `hoTen` values to NFC when not manually edited while preserving all existing codeless-to-coded upgrade and manual-edit guard behavior in `src/features/lecturers/server/lecturerRepository.ts`
- [X] T006 [US1] Add unit and Job 7 integration tests covering real QLDTTX 2-line `gv` + `dt_gv`, diverse code styles (`KVT100285`, `GV/N-20311`, `OANHNT`, `hungcq`), multi-pair co-teaching, ambiguous single phone, standalone code rejection, and NFD→NFC merging in `tests/lecturers/lecturerSanitizerAndRepository.test.ts` and `tests/lecturers/lecturerQueryExportAndJob7.test.ts`

**Checkpoint**: User Story 1 (MVP) is fully functional and independently tested.

---

## Phase 4: User Story 2 - Đồng bộ đầy đủ Mã giảng viên và Số điện thoại từ dữ liệu TKB đã lưu (Priority: P1)

**Goal**: Ensure Admin's **"Đồng bộ từ TKB đã lưu"** extracts lecturer codes, names, and phone numbers from all stored shapes (`CourseRegistration.data.allCourses`, `semesters[].courses`, `StudentTimetableRecord.rawData`, and colon-less `to_hoc.tkb` strings like `"...,GV Vũ Thị Thúy Hà,04/03/27..."`).

**Independent Test**: Run `npx tsx --test tests/lecturers/lecturerSanitizerAndRepository.test.ts` validating extraction from stored `CourseRegistration` JSON (`allCourses`, `semesters[].courses`, `data.ds_kqdkmh[].to_hoc.tkb` without colon) and merging with weekly `StudentTimetableRecord` JSON (`ma_giang_vien` + `ten_giang_vien` without phone).

### Implementation for User Story 2

- [X] T007 [US2] Extend `extractLecturersFromStoredJson` to read `parsed.allCourses`, `parsed.semesters[].courses`, `parsed.semesters[].rawNhomTo`, and `parsed.data?.data?.ds_kqdkmh`, and update `tkb` fallback parsing in `extractCandidatesFromSingleObject` to support colon-less `GV <name>` segments cleanly without trailing dates in `src/features/lecturers/server/lecturerSanitizer.ts`
- [X] T008 [US2] Add unit tests verifying stored `CourseRegistration` (`allCourses`, `semesters[].courses`, colon-less `to_hoc.tkb`) extraction and cross-source merge with weekly timetable records in `tests/lecturers/lecturerSanitizerAndRepository.test.ts`

**Checkpoint**: Both US1 (Job 7) and US2 (Stored TKB Backfill) work cleanly and independently.

---

## Phase 5: User Story 3 - Làm sạch thủ công bản ghi rác cũ và chống phát sinh bản ghi rác mới trong danh bạ (Priority: P2)

**Goal**: Provide an explicit Admin-only **"Dọn bản ghi rác"** button + confirmation modal on the Lecturers Directory screen backed by `POST /api/lecturers/cleanup-garbage`, safely deleting only unedited single-token legacy rows with empty `maGV` & `soDienThoai`, logging to `ActivityLog`, and never auto-deleting inside Job 7 or backfill.

**Independent Test**: Verify via unit tests and RBAC checks that `cleanupGarbageLecturers` deletes only unedited single-token codeless/phoneless rows while keeping all real lecturers and manually edited rows, `POST /api/lecturers/cleanup-garbage` rejects guests (401) and non-admins (403), and `LecturersDirectoryScreen` renders the cleanup button & confirmation modal exclusively for Admins.

### Implementation for User Story 3

- [X] T009 [P] [US3] Implement `cleanupGarbageLecturers` with dependency injection (deleting only `isManuallyEdited === false && maGV === null && soDienThoai === null && isGarbageCodeOnlyHoTen(hoTen)`) in `src/features/lecturers/server/lecturerRepository.ts`
- [X] T010 [P] [US3] Compute `stats.garbageCount` in `filterAndSortLecturers` (using `isGarbageCodeOnlyHoTen` on unedited codeless/phoneless rows) in `src/features/lecturers/server/lecturerQueryService.ts`
- [X] T011 [US3] Create Admin-only `POST /api/lecturers/cleanup-garbage` route enforcing `requireAdminLecturerUser`, executing `cleanupGarbageLecturers()`, and recording `ACTIVITY_LOG_ACTIONS.CLEANUP_GARBAGE_LECTURERS` in `src/app/api/lecturers/cleanup-garbage/route.ts`
- [X] T012 [P] [US3] Create confirmation modal component `LecturerCleanupModal` displaying garbage record count, protection guarantees, and confirm/cancel actions in `src/features/lecturers/components/LecturerCleanupModal.tsx`
- [X] T013 [US3] Integrate Admin-only **"Dọn bản ghi rác"** button, badge counter, `LecturerCleanupModal`, `POST /api/lecturers/cleanup-garbage` handler, and refresh feedback in `src/features/lecturers/components/LecturersDirectoryScreen.tsx`
- [X] T014 [US3] Add unit tests for `cleanupGarbageLecturers` (real rows + manual-edit protection + all code styles), `stats.garbageCount` calculation, and RBAC guard coverage in `tests/lecturers/lecturerSanitizerAndRepository.test.ts` and `tests/lecturers/lecturerQueryExportAndJob7.test.ts`

**Checkpoint**: All 3 user stories (US1, US2, US3) are independently functional and verified.

---

## Phase 6: Polish & Cross-Cutting Validation

**Purpose**: Verify full test suite, static type checking (`npm run lint`), and zero regressions across related Job 7 tests.

- [X] T015 Run all lecturer and Job 7 test suites via `npx tsx --test tests/lecturers/*.test.ts` and any related Job 7 test files under `tests/`
- [X] T016 Run TypeScript static check via `npm run lint` (`tsc --noEmit`) and verify zero errors
- [X] T017 Review `git status` and `git diff` against `specs/018-fix-job7-lecturer-parsing/quickstart.md` and `specs/018-fix-job7-lecturer-parsing/spec.md` (ensuring Job 7 queue item `resultMessage` is unchanged and zero unintended modifications exist)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: Independent (`T001`, `T002` in parallel).
- **Phase 2 (Foundational)**: `T003` depends on Phase 1 completion; blocks US1–US3.
- **Phase 3 (US1 - P1)**: `T004` → `T005` → `T006` (MVP).
- **Phase 4 (US2 - P1)**: `T007` → `T008` (touches `lecturerSanitizer.ts`, runs cleanly after `T004`).
- **Phase 5 (US3 - P2)**: `T009`, `T010`, `T012` can run in parallel after Phase 2; `T011` depends on `T002` + `T009`; `T013` depends on `T001` + `T010` + `T011` + `T012`; `T014` verifies all US3 components.
- **Phase 6 (Polish)**: Depends on Phases 3–5 completion.

### Parallel Opportunities

- Phase 1: `T001` + `T002`
- Phase 5: `T009` + `T010` + `T012`

### Implementation Strategy

- **MVP First**: Complete Phases 1–3 (US1) to fix Job 7 multi-line `gv` + `dt_gv` extraction immediately.
- **Incremental Delivery**: Complete Phase 4 (US2) for instant stored-TKB backfill, then Phase 5 (US3) for safe Admin-controlled garbage cleanup, followed by Phase 6 full validation.
