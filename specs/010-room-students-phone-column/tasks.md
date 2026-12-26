---

description: "Actionable task breakdown for Room Students Phone Column & Removing DOB Column in /monitor/envelope-all"
---

# Tasks: Hiển Thị SĐT Thành Viên Lớp Chưa Có Lớp Trưởng Và Bỏ Cột Ngày Sinh Trong Danh Sách Sinh Viên Phòng Thi

**Input**: Design documents from `/specs/010-room-students-phone-column/`  
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/room-students-phone-api.md`, `quickstart.md`

**Organization**: Tasks are grouped by user story so each increment is independently testable. No database migration is required.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Parallelizable (different files, no dependencies on incomplete tasks)
- **[Story]**: Maps to user stories from `spec.md` (`[US1]`, `[US2]`, `[US3]`)
- Exact file paths included in every task

---

## Phase 1: Foundational (Types & Privacy-Enforced Backend API)

**Purpose**: Extend DTO types and enforce server-side phone privacy for monitorless classes in `/api/exam-records`.

- [X] T001 [P] Add optional `soDienThoai?: string | null` to `ExamRecord` in `src/types/domain.ts` and `FormattedExamRecord` in `src/app/api/exam-records/route/types.ts`
- [X] T002 [P] Update `formatExamRecord` with optional monitorless-phone formatting (sanitizing placeholders and omitting `soDienThoai` for monitor-covered classes) in `src/app/api/exam-records/route/utils.ts`
- [X] T003 Update `handleGetExamRecords` to support `includeMonitorlessPhones=true` ONLY for authenticated Admin or Monitor users, querying active monitor class keys and passing them to `formatExamRecord` in `src/app/api/exam-records/route/getHandler.ts`
- [X] T004 Update `fetchRoomRecordsOnDemand` to request `includeMonitorlessPhones=true` when loading room students for `/monitor/envelope-all` in `src/features/envelope-settlement/components/all-monitors-envelopes/roomRecordsCache.ts`

**Checkpoint**: Server strictly returns sanitized `soDienThoai` only to Admin/Monitor users and only for students in classes without an active monitor.

---

## Phase 2: User Story 1 & User Story 2 - Remove DOB Column & Conditionally Render Phone Column (Priority: P1) 🎯 MVP

**Goal**: Permanently remove the `Ngày sinh` column from `RoomStudentsTable`, and render the `SĐT` column ONLY when a specific monitorless class is selected (hidden in "Tất cả" mode and when a monitor-covered class is selected).

**Independent Test**: Verify `isSelectedClassWithoutMonitor` returns `false` for `'ALL'` and monitor-covered classes (case/whitespace-insensitive) and `true` for monitorless classes (including `'Khác'`), and verify `RoomStudentsTable` omits `Ngày sinh` in all modes and conditionally renders `SĐT` cleanly.

- [X] T005 [US2] Add `isSelectedClassWithoutMonitor`, `sanitizeStudentPhone`, and `buildTelHref`, and update `filterAndSortStudents` (handling `'Khác'` unassigned class and conditional `allowPhoneSearch`) in `src/features/envelope-settlement/components/room-students-modal/utils.ts`
- [X] T006 [US2] Compute `showPhoneColumn`, pass `allowPhoneSearch: showPhoneColumn` to `filterAndSortStudents`, and hydrate monitorless phones if pre-loaded `localRoomRecords` lack phone fields in `src/features/envelope-settlement/components/room-students-modal/useRoomStudentsModal.ts`
- [X] T007 [US1] Remove the `Ngày sinh` column header and cell completely and add conditional `SĐT` column rendering (preserving leading zeros, clickable `tel:` link, clean empty state) in `src/features/envelope-settlement/components/room-students-modal/RoomStudentsTable.tsx`
- [X] T008 [US2] Forward `showPhoneColumn` from `useRoomStudentsModal` into `RoomStudentsToolbar` and `RoomStudentsTable` in `src/features/envelope-settlement/components/RoomStudentsModal.tsx`

**Checkpoint**: `Ngày sinh` is removed by default, and `SĐT` appears strictly when filtering to a monitorless class.

---

## Phase 3: User Story 3 - Quick Copy Phone, Direct Call & Phone Search UX (Priority: P2)

**Goal**: Provide smooth one-click phone copying with "Đã chép" feedback, direct `tel:` dialing, and phone-aware search placeholder & tooltips on `/monitor/envelope-all`.

**Independent Test**: Verify clicking copy stores the phone number and shows "Đã chép" feedback, missing/placeholder phones show no broken call/copy controls, and search placeholder reflects phone search availability only when viewing a monitorless class.

- [X] T009 [P] [US3] Add per-row copy-phone state and quick copy button (`Copy` / `Check` with 2s "Đã chép" feedback) inside the conditional `SĐT` cell in `src/features/envelope-settlement/components/room-students-modal/RoomStudentsTable.tsx`
- [X] T010 [P] [US3] Update search placeholder (including "SĐT" when `showPhoneColumn` is true) and monitorless class chip tooltip in `src/features/envelope-settlement/components/room-students-modal/RoomStudentsToolbar.tsx`

**Checkpoint**: Complete interactive UX for contacting members of monitorless classes is ready.

---

## Phase 4: Verification, Regression Tests, Lint & Build

**Purpose**: Validate all functional & privacy requirements with automated tests, TypeScript checks, and Next.js production build.

- [X] T011 Write comprehensive unit & contract test suite covering `formatExamRecord` privacy filtering (monitor-covered vs monitorless classes, placeholders, leading zeros), `isSelectedClassWithoutMonitor`, `sanitizeStudentPhone`, `buildTelHref`, conditional phone search (`allowPhoneSearch`), `'Khác'` class filtering, and structural check that `Ngày sinh` column is removed in `tests/envelope-settlement/roomStudentsPhoneColumn.test.ts`
- [X] T012 Run all automated test suites (`npx tsx --test tests/envelope-settlement/roomStudentsPhoneColumn.test.ts tests/job7-default-password/job7DefaultPasswordAccounts.test.ts scripts/verify-classmate-contacts-sync.test.ts tests/default-password-check/defaultPasswordCheck.test.ts tests/admin-students/adminStudentsQueryAndGuards.test.ts tests/admin-students/xlsxExport.test.ts`), `npm run lint`, and `npm run build` verifying 0 errors
