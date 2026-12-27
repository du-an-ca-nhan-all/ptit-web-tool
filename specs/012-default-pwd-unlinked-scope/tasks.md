# Tasks: Mở Rộng Phạm Vi Kiểm Tra Mật Khẩu Mặc Định QLDTTX Cho Mọi Sinh Viên Chưa Liên Kết Cổng QLDTTX

**Input**: Design documents from `/specs/012-default-pwd-unlinked-scope/`

**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/default-password-scope-contract.md`, `quickstart.md`

**Tests**: Bao gồm bộ kiểm thử tự động theo yêu cầu chạy trọn chuỗi `tests/lint` và các kịch bản xác minh trong `quickstart.md`.

**Organization**: Các tác vụ được nhóm theo từng User Story theo thứ tự ưu tiên để triển khai và kiểm chứng độc lập.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Có thể chạy song song (khác tệp, không phụ thuộc tác vụ chưa hoàn thành)
- **[Story]**: Ánh xạ tới User Story tương ứng (`[US1]`, `[US2]`, `[US3]`)
- Mỗi tác vụ đều ghi rõ đường dẫn tệp cụ thể.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Xác nhận hiện trạng các điểm chạm Job 8 và `/admin/students`

- [X] T001 Verify existing Job 8 candidate filtering and single-student check entrypoints in `src/features/external-portal/server/global-sync-queue-server-service/enqueue.ts` and `src/features/external-portal/server/defaultPasswordCheckService.ts`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Tạo nguồn chân lý dùng chung để nhận diện liên kết cổng QLDTTX hợp lệ và lọc ứng viên Job 8

**⚠️ CRITICAL**: Phải hoàn thành trước khi triển khai các User Story

- [X] T002 Create pure QLDTTX valid-link detection (`isQldttxPortalAccount`, `hasValidQldttxCredentials`, `isValidQldttxAccountLink`, `buildValidLinkedQldttxUsernameSet`) and Job 8 batch candidate filter (`filterDefaultPasswordBatchCandidates`) in `src/features/external-portal/utils/qldttxLinkEligibility.ts`

**Checkpoint**: Bộ quy tắc nhận diện liên kết QLDTTX hợp lệ và lọc ứng viên đã sẵn sàng dùng chung cho cả `external-portal` và `admin-students`.

---

## Phase 3: User Story 1 - Quét mật khẩu mặc định QLDTTX cho mọi sinh viên chưa liên kết cổng QLDTTX (Priority: P1) 🎯 MVP

**Goal**: Bỏ điều kiện loại trừ sinh viên đã có tài khoản `User` trong Job 8; chỉ loại trừ sinh viên đã có liên kết cổng QLDTTX hợp lệ (bảo toàn lịch sử trạng thái đã lưu của họ, giữ nguyên lọc ngày sinh, chế độ thường/toàn bộ, ngắt mạch và bảo mật).

**Independent Test**: Kiểm tra `filterDefaultPasswordBatchCandidates` và `checkDefaultPasswordForStudent` với nhóm sinh viên (chưa có User, có User chưa liên kết QLDTTX, có User chỉ liên kết LMS/S-Link, có User với bản ghi QLDTTX rỗng xác thực, có User đã liên kết QLDTTX hợp lệ): chỉ nhóm đã liên kết QLDTTX hợp lệ bị loại và không bị sửa `qldttxDefaultPwdStatus`.

### Implementation for User Story 1

- [X] T003 [US1] Replace `user: { is: null }` exclusion with valid QLDTTX link exclusion (`buildValidLinkedQldttxUsernameSet` + `filterDefaultPasswordBatchCandidates`) and update batch messages in `src/features/external-portal/server/global-sync-queue-server-service/enqueue.ts`
- [X] T004 [US1] Update `checkDefaultPasswordForStudent` to skip only students with a valid QLDTTX external account link (`SKIPPED_LINKED_QLDTTX`) without modifying prior `qldttxDefaultPwdStatus` in `src/features/external-portal/server/defaultPasswordCheckService.ts`
- [X] T005 [P] [US1] Handle `SKIPPED_LINKED_QLDTTX` alongside legacy `SKIPPED_HAS_ACCOUNT` as `SKIPPED` in `src/features/external-portal/server/global-sync-queue-server-service/jobExecutors.ts`
- [X] T006 [P] [US1] Count both `SKIPPED_LINKED_QLDTTX` and legacy `SKIPPED_HAS_ACCOUNT` in `aggregateDefaultPasswordSummaryFromRows` in `src/features/external-portal/server/global-sync-queue-server-service/queueManagement.ts`

**Checkpoint**: Job 8 hàng loạt và executor đã hoạt động theo phạm vi mới (~4.26k sinh viên chưa liên kết QLDTTX).

---

## Phase 4: User Story 2 - Đồng bộ quyền kiểm tra mật khẩu mặc định đơn lẻ tại `/admin/students` (Priority: P2)

**Goal**: Cho phép quản trị viên bấm kiểm tra mật khẩu mặc định cho cả sinh viên đã có tài khoản hệ thống nếu chưa liên kết QLDTTX hợp lệ (bảng máy tính, thẻ di động, ngăn chi tiết 360° và API đơn lẻ), chỉ khóa/từ chối khi đã liên kết QLDTTX hợp lệ mà không rò rỉ secret.

**Independent Test**: Xác minh `checkSingleAdminStudentDefaultPassword`, `mapRawStudentToAdminRow` và các component UI `/admin/students`: sinh viên có User chưa liên kết QLDTTX được bật nút & kiểm tra thành công; sinh viên đã liên kết QLDTTX bị khóa nút / từ chối HTTP 400 kèm thông báo rõ ràng; response JSON không chứa `extPassword`/`token`/`refreshToken`.

### Implementation for User Story 2

- [X] T007 [P] [US2] Add optional server-computed `isQldttxLinked?: boolean` field to `AdminStudentRow['defaultPasswordCheck']` in `src/features/admin-students/types/adminStudents.types.ts`
- [X] T008 [US2] Select QLDTTX credential fields server-side only in `buildStudentRowInclude` and `getAdminStudentDetail` to compute `defaultPasswordCheck.isQldttxLinked` via `isValidQldttxAccountLink` without exposing secrets in `src/features/admin-students/server/adminStudentsReadService.ts`
- [X] T009 [P] [US2] Update `checkSingleAdminStudentDefaultPassword` error guard from `SKIPPED_HAS_ACCOUNT` to `SKIPPED_LINKED_QLDTTX` with updated message in `src/features/admin-students/server/adminStudentDefaultPwdService.ts`
- [X] T010 [P] [US2] Update default-password check button eligibility (`!isQldttxLinked && hasValidDob`) and tooltip in `src/features/admin-students/components/AdminStudentsTable.tsx`
- [X] T011 [P] [US2] Update default-password check button eligibility (`!isQldttxLinked && hasValidDob`) and tooltip in `src/features/admin-students/components/AdminStudentsMobileCards.tsx`
- [X] T012 [P] [US2] Update default-password check button eligibility (`!isQldttxLinked && hasValidDob`) and tooltip in `src/features/admin-students/components/StudentDetailDrawer.tsx`

**Checkpoint**: Thao tác kiểm tra đơn lẻ trên `/admin/students` đồng bộ 100% với phạm vi mới của Job 8.

---

## Phase 5: User Story 3 - Cập nhật thống nhất mô tả phạm vi trên các màn hình quản trị (Priority: P3)

**Goal**: Thay thế toàn bộ mô tả cũ *"sinh viên chưa có tài khoản hệ thống"* liên quan tới Job 8 bằng *"sinh viên chưa liên kết cổng QLDTTX"* trên màn hình quản lý hàng đợi đồng bộ.

**Independent Test**: Rà soát các nhãn mô tả trong `GLOBAL_JOB_DEFINITIONS`, `SyncConfigModal`, `QuickActionTriggerCards` và `/admin/students` xác nhận thống nhất phạm vi mới.

### Implementation for User Story 3

- [X] T013 [P] [US3] Update `GLOBAL_JOB_DEFINITIONS.CHECK_DEFAULT_PASSWORD.description` to state unlinked QLDTTX scope in `src/features/external-portal/types/globalSyncQueue.types.ts`
- [X] T014 [P] [US3] Update Job 8 subtitle in `src/features/external-portal/components/global-sync-queue-manager/SyncConfigModal.tsx`
- [X] T015 [P] [US3] Update Job 8 quick-action card description in `src/features/external-portal/components/global-sync-queue-manager/QuickActionTriggerCards.tsx`

**Checkpoint**: Toàn bộ văn bản mô tả trên giao diện quản trị đồng nhất với phạm vi thực tế.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Viết kiểm thử tự động bao phủ đầy đủ US1–US3 & edge cases, chạy hồi quy, lint và build production

- [X] T016 [P] Write comprehensive unit and service tests for valid QLDTTX link detection, batch candidate filtering, single-student check (including has-User unlinked, linked QLDTTX preserving prior status, empty credentials, LMS/S-Link-only), `mapRawStudentToAdminRow` secret safety, and UI metadata consistency in `tests/default-password-check/unlinkedQldttxScope.test.ts`
- [X] T017 Run new and regression test suites via `npx tsx --test` across all feature test files
- [X] T018 Run TypeScript typecheck (`npm run lint`) and production build (`npm run build`) and resolve any issues

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: Không phụ thuộc.
- **Phase 2 (Foundational)**: Chặn toàn bộ US1–US3 (`T002` phải xong trước `T003`–`T012`).
- **Phase 3 (US1)**, **Phase 4 (US2)**, **Phase 5 (US3)**: Có thể triển khai song song/tuần tự sau Phase 2.
- **Phase 6 (Polish & Verification)**: Chạy sau khi hoàn tất US1–US3.

### Parallel Opportunities

- Phase 3: `T005` (`jobExecutors.ts`) và `T006` (`queueManagement.ts`) chạy song song sau `T004`.
- Phase 4: `T007`, `T009`, `T010`, `T011`, `T012` chạy song song (khác tệp).
- Phase 5: `T013`, `T014`, `T015` chạy song song.
