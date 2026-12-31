# Tasks: Cập Nhật Lịch Thi Khi Import Lại Danh Sách Trong Quản Lý Đợt Thi

**Input**: Design documents from `/specs/019-exam-batch-reimport-update/`  
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/exam-batch-reimport-api.md`, `quickstart.md`

**Organization**: Tasks are grouped by user story (`US1`, `US2`, `US3`) to enable independent implementation and verification of each slice.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: User story label (`[US1]`, `[US2]`, `[US3]`) — omitted for Setup, Foundational, and Polish phases
- Exact repository-relative file paths included in every task

---

## Phase 1: Setup (Shared Domain Types)

**Purpose**: Establish shared server & client TypeScript types for 9-field composite key matching, preview diffing, and apply reporting.

- [X] T001 Create shared server DTOs and types for 9-field composite key, schedule snapshots, preview diff items, CSV duplicate warnings, operational room warnings, and apply summaries in `src/features/exam-schedule/server/exam-batch-reimport/types.ts`
- [X] T002 [P] Extend exam batch management client types (`ImportMode` with `'update'`, `ExamBatchReimportPreview`, `ExamBatchReimportApplyResult`, `PreviewTab`) in `src/features/exam-schedule/components/exam-batch-management/types.ts`

---

## Phase 2: Foundational (Core Normalization & Diff Engine)

**Purpose**: Pure, deterministic 9-field key normalization, CSV parsing with `MaDotThi` reading and intra-file deduplication, and pure Before/After diff computation (blocking prerequisite for all user stories).

- [X] T003 Implement 9-field composite key normalizer (`buildExamCompositeKey9`), 8-field legacy `maDotThi` fallback key builder (`buildLegacyFallbackKey8`), and CSV parser (`parseExamBatchCsv` with `MaDotThi` fallback to `batchCode`, explicit postponement column detection, student extraction, and deterministic intra-file deduplication) in `src/features/exam-schedule/server/exam-batch-reimport/keyNormalizer.ts`
- [X] T004 Implement pure read-only Before/After diff engine (`computeExamBatchReimportPreview` handling 9-field match, single-record legacy `maDotThi = batchCode` fallback match, multi-record legacy duplicate merge detection, `isPostponed` preservation, `changedFields` extraction, and operational room warning cross-check against `ExamRoom` & `RoomEnvelopeConfirmation`) in `src/features/exam-schedule/server/exam-batch-reimport/diffEngine.ts`

**Checkpoint**: Core normalization and pure diff engine ready for US1/US2/US3 backend orchestration, UI, and tests.

---

## Phase 3: User Story 1 - Chế độ import thứ 3: Xem trước đầy đủ Trước/Sau và xác nhận cập nhật lịch thi theo khóa gộp 9 trường (Priority: P1) 🎯 MVP

**Goal**: Cho phép Quản trị viên chọn chế độ thứ 3 (**Cập Nhật Theo Khóa Gộp**), tải tệp CSV lên để xem trước đầy đủ thông tin **Trước → Sau** (kèm tùy chọn bật/tắt **Thêm mới dòng chưa có**), rồi bấm **Xác nhận áp dụng** hoặc **Hủy / Thôi**.

**Independent Test**: Tải tệp CSV sửa ngày/giờ/phòng thi + thêm sinh viên mới ở chế độ thứ 3 → xác nhận modal xem trước hiển thị đúng Trước/Sau và chưa ghi DB → thử Hủy (0 thay đổi) → thử tắt/bật Thêm mới và bấm Áp dụng (đúng số bản ghi cập nhật/thêm mới, bản ghi ngoài tệp giữ nguyên).

### Implementation for User Story 1

- [X] T005 [US1] Implement `previewExamBatchReimport` (strictly read-only) and `applyExamBatchReimport` (transactional upsert/update-only respecting `includeInserts`, preserving non-CSV batch records, and dependency-injectable repository adapter for Prisma) in `src/features/exam-schedule/server/exam-batch-reimport/applyService.ts`
- [X] T006 [US1] Extend `POST /api/exam-batches/import` to support `mode = 'update'` with `action = 'preview' | 'apply'` and `includeInserts = 'true' | 'false'`, keeping Admin-only authorization and Next.js 16 `revalidateTag(..., { expire: 0 })` cache invalidation in `src/app/api/exam-batches/import/route.ts`
- [X] T007 [P] [US1] Add `previewExamBatchUpdateApi` and `applyExamBatchUpdateApi` client functions in `src/features/exam-schedule/components/exam-batch-management/batchApi.ts`
- [X] T008 [P] [US1] Upgrade `BatchImportModal` to display all 3 import modes (**Cập Nhật Theo Khóa Gộp**, **Bổ Sung**, **Ghi Đè**) with clear descriptions and contextual submit label ("Phân Tích & Xem Trước Thay Đổi" when `update` is selected) in `src/features/exam-schedule/components/exam-batch-management/BatchImportModal.tsx`
- [X] T009 [P] [US1] Create paginated Before/After diff table (`BatchUpdateDiffTable`) rendering full Trước/Sau values with highlighted changed fields, legacy merge badges, inserts view (muted when `includeInserts` is off), unchanged view, and CSV duplicates/operational room warnings view in `src/features/exam-schedule/components/exam-batch-management/BatchUpdateDiffTable.tsx`
- [X] T010 [US1] Create `BatchUpdatePreviewModal` displaying summary cards, `includeInserts` toggle (default ON), search input, filter tabs, `BatchUpdateDiffTable`, disabled Apply state when 0 effective actions, and Confirm Apply / Back / Cancel actions in `src/features/exam-schedule/components/exam-batch-management/BatchUpdatePreviewModal.tsx`
- [X] T011 [US1] Integrate preview/apply/cancel state and handlers into `useExamBatchManagement` and mount `BatchUpdatePreviewModal` in `src/features/exam-schedule/components/exam-batch-management/useExamBatchManagement.ts` and `src/features/exam-schedule/components/ExamBatchManagement.tsx`

**Checkpoint**: User Story 1 end-to-end 3-mode import + Preview Before/After modal + Apply/Cancel flow is complete.

---

## Phase 4: User Story 2 - Bảo toàn trạng thái nghiệp vụ hiện có và đồng bộ tính nhất quán lịch thi (Priority: P1)

**Goal**: Đảm bảo bảo toàn trạng thái Hoãn thi thủ công, làm mới `ExamReminderLog` cho các bản ghi thay đổi ngày/giờ, hợp nhất an toàn bản ghi trùng lịch sử trong đợt thi đang import (không đụng đợt thi khác), cảnh báo phòng có `ExamRoom` / `RoomEnvelopeConfirmation` mà không xóa chúng, và giữ ổn định chế độ `replace` & `append` với quy tắc khóa gộp 9 trường + `MaDotThi`.

**Independent Test**: Kiểm chứng bằng automated workflow tests: bản ghi Hoãn thi không bị mất khi CSV không có cột Hoãn thi; đổi ngày/giờ xóa đúng `ExamReminderLog`; hợp nhất bản ghi trùng lịch sử trong đợt thi đang chọn (xóa bản ghi dư thừa trước khi update bản ghi chính); phòng có giá tùy chỉnh/phong bì được cảnh báo và không bị xóa; chế độ `replace`/`append` đọc đúng `MaDotThi` và chống trùng theo khóa 9 trường.

### Implementation for User Story 2

- [X] T012 [US2] Ensure transactional legacy duplicate consolidation (delete redundant duplicate `ExamRecord`s and their `ExamReminderLog`s BEFORE updating kept record, preserving `isPostponed = true` if any merged record was postponed) and `ExamReminderLog` reset when `ngayThi` or `gioThi` changes in `src/features/exam-schedule/server/exam-batch-reimport/applyService.ts`
- [X] T013 [US2] Align existing `replace` and `append` modes in `POST /api/exam-batches/import` to use `parseExamBatchCsv` (reading `MaDotThi` with fallback to `batchCode`, intra-file 9-field dedup, and 9-field existence filtering in `append` mode) in `src/app/api/exam-batches/import/route.ts`

**Checkpoint**: Data integrity, postponement preservation, reminder reset, legacy duplicate merge, operational room protection, and backward-compatible `replace`/`append` modes verified.

---

## Phase 5: User Story 3 - Báo cáo chi tiết kết quả cập nhật và thông báo đúng đối tượng bị ảnh hưởng (Priority: P2)

**Goal**: Trả về thống kê chi tiết 4 nhóm chỉ số (cập nhật, thêm mới, không đổi, trùng/bỏ qua & cảnh báo phòng), ghi đầy đủ nhật ký hoạt động, và chỉ gửi thông báo Telegram tới những sinh viên thực sự bị đổi lịch hoặc mới được thêm (0 tin nhắn thừa khi 0 thay đổi hoặc với sinh viên không đổi).

**Independent Test**: Import cập nhật 10 sinh viên (3 đổi lịch, 1 mới, 6 không đổi) → xác nhận toast/summary hiển thị đầy đủ 4 nhóm chỉ số, `ActivityLog` lưu đầy đủ metadata, và `dispatchExamScheduleUpdated` chỉ nhận đúng 4 `maSV` bị ảnh hưởng (và không gọi khi 0 thay đổi).

### Implementation for User Story 3

- [X] T014 [P] [US3] Extend `dispatchExamBatchImportedToAdmin` to format optional `mode`, `updatedCount`, `insertedCount`, `unchangedCount`, and `affectedRoomWarningCount` breakdown in Admin Telegram notice in `src/features/telegram/server/telegram-dispatcher/adminEvents.ts`
- [X] T015 [US3] Wire targeted student Telegram notification (`dispatchExamScheduleUpdated` strictly with `affectedUsernames`, skipped when empty), Admin breakdown notification, and detailed `ActivityLog` metadata (`IMPORT_BATCH_UPDATE`) in `src/app/api/exam-batches/import/route.ts` and detailed post-apply summary toast/feedback in `src/features/exam-schedule/components/exam-batch-management/useExamBatchManagement.ts`

**Checkpoint**: Transparent reporting, audit logging, and zero-spam targeted Telegram notifications complete.

---

## Phase 6: Automated Tests, Polish & Cross-Cutting Verification

**Purpose**: Comprehensive unit & workflow tests covering every functional requirement and edge case, plus TypeScript typecheck and production build validation.

- [X] T016 [P] Write comprehensive unit tests for 9-field key normalization, `MaDotThi` reading & single-record legacy fallback, intra-file CSV duplicate collapsing, Before/After diff extraction, `isPostponed` preservation vs explicit override, legacy duplicate detection, and operational room warning detection in `tests/exam-batch-reimport/keyNormalizerAndDiffEngine.test.ts`
- [X] T017 [P] Write workflow tests with mock repository dependencies verifying read-only preview (0 writes), apply with `includeInserts=true` vs `includeInserts=false`, no-op apply (0 writes, 0 notifications), transactional legacy duplicate merge order, `ExamReminderLog` reset only on date/time change, non-CSV record preservation, and targeted `affectedUsernames` list in `tests/exam-batch-reimport/applyServiceAndWorkflow.test.ts`
- [X] T018 Execute test suite (`npx tsx --test tests/exam-batch-reimport/*.test.ts`), existing regression checks, TypeScript lint (`npm run lint`), and Next.js production build (`npm run build`), fixing any reported issues

---

## Dependencies & Execution Order

- **Phase 1 (T001, T002)** → blocks Phase 2 and frontend tasks.
- **Phase 2 (T003 → T004)** → blocks Phase 3 (`T005`, `T006`), Phase 4 (`T012`, `T013`), and Phase 6 (`T016`, `T017`).
- **Phase 3 (US1)**: `T005` → `T006` (backend); in parallel `T007`, `T008`, `T009` → `T010` → `T011` (frontend).
- **Phase 4 (US2)**: `T012`, `T013` refine `applyService.ts` and `route.ts` cleanly.
- **Phase 5 (US3)**: `T014` [P] + `T015` wire targeted notifications and rich feedback.
- **Phase 6 (Polish)**: `T016`, `T017` [P] → `T018` full test, lint, and build verification.

## Implementation Strategy

- **MVP First**: Complete Phases 1–3 to deliver the full 3-mode import UI, 9-field composite key matching, and Before/After preview modal with Apply/Cancel.
- **Hardening & Parity**: Complete Phases 4–5 for reminder reset, legacy duplicate merge, `replace`/`append` parity, operational warnings, and targeted Telegram alerts.
- **Verification**: Complete Phase 6 tests, `npm run lint`, and `npm run build`, followed by `/speckit-converge`.

## Phase 7: Convergence

- [X] T019 Detect and report ambiguous 8-field `maDotThi` legacy fallback matches (`legacyCandidates.length >= 2`) as explicit conflict warnings instead of silently treating them as inserts, surfacing them in preview/apply summaries and `BatchUpdateWarningsPanel` per FR-002 / Edge Cases (`partial`)
- [X] T020 Include `totalValidRows` and `csvDuplicateCount` (when > 0) alongside updated/inserted/unchanged/skipped counts in the post-apply summary message returned by `POST /api/exam-batches/import` per FR-010 (`partial`)
- [X] T021 Extract the warnings section from `src/features/exam-schedule/components/exam-batch-management/BatchUpdateDiffTable.tsx` into `src/features/exam-schedule/components/exam-batch-management/BatchUpdateWarningsPanel.tsx` so preview UI components stay modular and within the <=300-line guideline per plan: modular file size constraint (`partial`)
