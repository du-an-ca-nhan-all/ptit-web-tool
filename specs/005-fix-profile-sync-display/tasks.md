---

description: "Actionable, dependency-ordered task list for fixing user profile sync and display issues"
---

# Tasks: Sửa Lỗi Đồng Bộ Và Hiển Thị Thông Tin Hồ Sơ Người Dùng

**Input**: Design documents from `/specs/005-fix-profile-sync-display/`  
**Prerequisites**: `plan.md` (required), `spec.md` (required), `research.md`, `data-model.md`, `contracts/profile-sync-api.md`, `quickstart.md`

**Tests**: Chỉ thực hiện bộ kiểm chứng tự động bằng `npx tsx` + `npm run lint` + `npm run build` ở giai đoạn cuối theo `quickstart.md` (không yêu cầu viết test suite riêng trước khi code).

**Organization**: Các tác vụ được nhóm theo từng User Story (`US1`, `US2`, `US3`) để có thể triển khai và kiểm chứng độc lập từng phần giá trị.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Có thể thực hiện song song (khác file, không phụ thuộc tác vụ chưa hoàn thành)
- **[Story]**: Ánh xạ tới User Story tương ứng (`[US1]`, `[US2]`, `[US3]`)
- Mọi tác vụ đều ghi rõ đường dẫn file cụ thể trong kho mã nguồn.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Xác nhận phạm vi và kiểm tra các tệp nguồn hiện trạng trước khi chỉnh sửa

- [X] T001 Inspect baseline signatures and callers across auth and external-portal modules listed in `specs/005-fix-profile-sync-display/plan.md`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Tạo các helper thuần dùng chung cho chuẩn hóa dữ liệu hồ sơ, kiểm tra token hợp lệ và định dạng payload phiên đăng nhập

**⚠️ CRITICAL**: Hoàn thành toàn bộ Phase 2 trước khi bắt đầu các User Story.

- [X] T002 [P] Create pure profile sanitization, gender normalization, safe field merge, and QLDTTX token usability helpers (`cleanProfileString`, `normalizeGenderValue`, `mergeProfileField`, `isUsableQldttxToken`) in `src/features/external-portal/server/qldttx-server-service/profileSanitizer.ts`
- [X] T003 [P] Extend `QldttxStudentProfileInfo` with optional `hoTen` and `maLop` fields in `src/features/external-portal/server/qldttx-server-service/types.ts`
- [X] T004 Create shared `formatStudentSessionProfile` helper (sanitizing placeholder values and including `trangThai` plus optional `exams`) in `src/features/auth/server/userSessionPayload.ts`

**Checkpoint**: Các helper nền tảng đã sẵn sàng — có thể triển khai song song các User Story.

---

## Phase 3: User Story 1 - Hiển thị đầy đủ và tức thì thông tin hồ sơ cá nhân sau khi đăng nhập, chuyển đổi tài khoản hoặc liên kết QLHT (Priority: P1) 🎯 MVP

**Goal**: Mọi luồng đăng nhập, xem dưới quyền (impersonate), quay lại tài khoản gốc, mở trang hồ sơ và liên kết tài khoản QLHT đều hiển thị đầy đủ, chính xác tức thì các trường hồ sơ cá nhân mà không cần tải lại trang.

**Independent Test**: Đăng nhập tài khoản sinh viên đã có CMND/Email/SĐT/Nơi sinh và mở ngay trang Hồ sơ cá nhân (không F5) → hiển thị đủ toàn bộ trường; Admin impersonate sinh viên A rồi quay về Admin → thông tin hồ sơ, SĐT, Ghi chú và Tài khoản liên kết cập nhật khớp từng tài khoản; lưu tài khoản `QLDTTX_PTTC1` → chuyển sang tab Tổng quan hiển thị ngay dữ liệu mới đồng bộ.

### Implementation for User Story 1

- [X] T005 [P] [US1] Attach formatted `student` payload (keeping JWT cookie payload slim without `student`) to `POST /api/auth/login` JSON response in `src/app/api/auth/login/route.ts`
- [X] T006 [P] [US1] Attach `roles` and formatted `student` payload to `POST /api/auth/impersonate` JSON response in `src/app/api/auth/impersonate/route.ts`
- [X] T007 [P] [US1] Attach `roles` and formatted `student` payload to `POST /api/auth/revert-impersonate` JSON response in `src/app/api/auth/revert-impersonate/route.ts`
- [X] T008 [P] [US1] Refactor `GET /api/auth/me` to build `user.student` via `formatStudentSessionProfile` (preserving `exams` and adding `trangThai`) in `src/app/api/auth/me/route.ts`
- [X] T009 [P] [US1] Guard displayed fields against empty and literal placeholder values (`"null"`, `"undefined"`, `"N/A"`) so they render as `"Chưa cập nhật"` in `src/features/auth/components/Profile/profile-overview-tab/ProfileInfoGrid.tsx`
- [X] T010 [P] [US1] Sync local `phone` and `note` state with `currentUser.username` and `student` updates and reset `isEditing` on account switches in `src/features/auth/components/user-profile-screen/useProfileEditor.ts`
- [X] T011 [P] [US1] Re-fetch external accounts whenever `currentUsername` changes and invoke optional `onProfileSyncRefresh` after saving `QLDTTX_PTTC1` in `src/features/auth/components/user-profile-screen/useExternalAccounts.ts`
- [X] T012 [US1] Add `refreshCurrentProfile` (`GET /api/auth/me` on mount and `currentUser.username` change) and pass it into `useExternalAccounts` in `src/features/auth/components/UserProfileScreen.tsx`

**Checkpoint**: User Story 1 hoạt động độc lập hoàn chỉnh — thông tin hồ sơ luôn hiển thị đầy đủ và nhất quán tức thì.

---

## Phase 4: User Story 2 - Đồng bộ dữ liệu từ cổng QLHT ổn định, tự động làm mới phiên kết nối hết hạn và thông báo rõ kết quả (Priority: P1)

**Goal**: Đồng bộ từ cổng QLHT tự động nhận diện cả lỗi HTTP 401/403 lẫn lỗi hết phiên dạng HTTP 200 `{ result: false, code: 401/403 }`, tự làm mới token đúng 1 lần, không bao giờ báo thành công giả khi cổng trường trả lỗi, và luôn hiển thị banner phản hồi thành công/lỗi trên trang Hồ sơ cá nhân.

**Independent Test**: Mô phỏng cổng QLHT trả HTTP 200 `{ result: false, code: 401 }` → tự đăng nhập lại bằng mật khẩu lưu sẵn và đồng bộ thành công; mô phỏng cổng trả `{ result: false, code: 500 }` hoặc HTML lỗi → báo lỗi rõ ràng, giữ nguyên dữ liệu cũ; bấm Đồng Bộ QLHT khi chưa liên kết hoặc khi thành công → banner thông báo hiển thị rõ trên màn hình Hồ sơ.

### Implementation for User Story 2

- [X] T013 [P] [US2] Upgrade `resolveInitialToken` and `postQldttxWithAuth` to reject `ERROR...` tokens, add 20-second `AbortSignal.timeout`, parse response before auth check to detect HTTP 401/403 and JSON soft-401/403 errors, and auto-refresh + retry once in `src/features/external-portal/server/qldttx-server-service/httpClient.ts`
- [X] T014 [US2] Harden `fetchStudentInfoFromQLDTTX` to reject non-object, `result: false`, null `data`, or empty non-student responses, normalize gender safely via `normalizeGenderValue`, and extract optional `hoTen`/`maLop` in `src/features/external-portal/server/qldttx-server-service/studentInfo.ts`
- [X] T015 [P] [US2] Create dismissible `ProfileFeedbackBanner` component rendering `successMsg` and `errorMsg` alerts in `src/features/auth/components/user-profile-screen/ProfileFeedbackBanner.tsx`
- [X] T016 [US2] Render `ProfileFeedbackBanner` in `UserProfileScreen` above the sub-tab views so Overview and External Accounts operations always display clear feedback in `src/features/auth/components/UserProfileScreen.tsx`
- [X] T017 [US2] Return specific Vietnamese failure messages from `POST /api/auth/me` when `syncStudentProfileFromQLDTTX` reports unsuccessful sync in `src/app/api/auth/me/route.ts`

**Checkpoint**: User Stories 1 và 2 hoạt động độc lập hoàn chỉnh — đồng bộ QLHT tin cậy và giao diện phản hồi rõ ràng.

---

## Phase 5: User Story 3 - Làm sạch dữ liệu khi chỉnh sửa/đồng bộ và hỗ trợ đầy đủ mọi tài khoản sinh viên (Priority: P2)

**Goal**: Không bao giờ lưu chuỗi rác `"null"`/`"undefined"` khi xóa trống SĐT/Ghi chú hoặc khi đồng bộ; luôn nạp đủ thông tin xác thực dự phòng từ `ExternalAccount`; tự tạo bản ghi `Student` nếu tài khoản chưa có; và áp dụng cùng chuẩn tin cậy cho tác vụ đồng bộ định kỳ ban đêm.

**Independent Test**: Xóa trống SĐT/Ghi chú rồi lưu → lưu `null` và hiển thị *"Chưa cập nhật"* (không phải `"null"`), lần đồng bộ QLHT tiếp theo có thể điền lại SĐT hợp lệ; gọi `syncStudentProfileFromQLDTTX` chỉ với `token` cũ hoặc cho tài khoản chưa có dòng `Student` → tự nạp mật khẩu dự phòng để refresh, tự tạo dòng `Student` và cập nhật đủ dữ liệu.

### Implementation for User Story 3

- [X] T018 [US3] Upgrade `syncStudentProfileFromQLDTTX` to load `ExternalAccount` whenever token is unusable or `extPassword` is missing, persist refreshed token metadata, merge fields via `mergeProfileField`, and create a `Student` record when missing in `src/features/external-portal/server/studentProfileSyncService.ts`
- [X] T019 [P] [US3] Sanitize `soDienThoai` and `ghiChu` via `cleanProfileString` (storing `null` instead of `"null"`) and upsert missing `Student` record in `PUT /api/auth/me` in `src/app/api/auth/me/route.ts`
- [X] T020 [P] [US3] Update `handleSaveProfile` and `handleSyncProfileFromQlht` to persist/merge nullable cleaned values consistently on client state in `src/features/auth/components/user-profile-screen/useProfileEditor.ts`
- [X] T021 [P] [US3] Align `executeProfileSync` result handling and failure messages with the upgraded `syncStudentProfileFromQLDTTX` contract in `src/features/external-portal/server/global-sync-queue-server-service/jobExecutors.ts`

**Checkpoint**: Toàn bộ 3 User Story (`US1`, `US2`, `US3`) đã hoàn chỉnh và kiểm chứng độc lập được.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Kiểm chứng tự động toàn bộ logic thuần + luồng mock HTTP và vượt qua cổng lint/build của Next.js

- [X] T022 Run automated `npx tsx` verification assertions for `profileSanitizer.ts`, `userSessionPayload.ts`, `httpClient.ts` (soft-401 auto-refresh, `ERROR...` token bypass), and `studentInfo.ts` (false-positive error rejection & gender normalization) per `specs/005-fix-profile-sync-display/quickstart.md`
- [X] T023 Run `npm run lint` and `npm run build` from repository root and confirm exit code `0` with zero TypeScript or ESLint errors

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: Không phụ thuộc — bắt đầu ngay.
- **Phase 2 (Foundational)**: Phụ thuộc Phase 1 — **CHẶN** toàn bộ Phase 3, 4, 5. Trong Phase 2, `T002` và `T003` chạy song song; `T004` phụ thuộc `T002`.
- **Phase 3 (US1 - P1 MVP)**: Phụ thuộc Phase 2 (`T004`). `T005`–`T011` có thể thực hiện song song; `T012` ghép nối sau `T010` và `T011`.
- **Phase 4 (US2 - P1)**: Phụ thuộc Phase 2 (`T002`, `T003`). `T013` và `T015` chạy song song; `T014` sau `T013`; `T016` sau `T012` và `T015`; `T017` sau `T008` (chung file `me/route.ts`).
- **Phase 5 (US3 - P2)**: Phụ thuộc Phase 4 (`T014`, `T017`) và Phase 3 (`T010`). `T018` sau `T014`; `T019` sau `T017`; `T020` sau `T010`; `T021` sau `T018`.
- **Phase 6 (Polish)**: Phụ thuộc toàn bộ Phase 3–5.

### Parallel Opportunities

```bash
# Phase 2 parallel:
T002 -> src/features/external-portal/server/qldttx-server-service/profileSanitizer.ts
T003 -> src/features/external-portal/server/qldttx-server-service/types.ts

# Phase 3 (US1) parallel batch:
T005 -> src/app/api/auth/login/route.ts
T006 -> src/app/api/auth/impersonate/route.ts
T007 -> src/app/api/auth/revert-impersonate/route.ts
T008 -> src/app/api/auth/me/route.ts
T009 -> src/features/auth/components/Profile/profile-overview-tab/ProfileInfoGrid.tsx
T010 -> src/features/auth/components/user-profile-screen/useProfileEditor.ts
T011 -> src/features/auth/components/user-profile-screen/useExternalAccounts.ts

# Phase 4 (US2) parallel batch:
T013 -> src/features/external-portal/server/qldttx-server-service/httpClient.ts
T015 -> src/features/auth/components/user-profile-screen/ProfileFeedbackBanner.tsx

# Phase 5 (US3) parallel batch (after T018):
T019 -> src/app/api/auth/me/route.ts
T020 -> src/features/auth/components/user-profile-screen/useProfileEditor.ts
T021 -> src/features/external-portal/server/global-sync-queue-server-service/jobExecutors.ts
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)
1. Hoàn thành Phase 1 + Phase 2 (`T001`–`T004`).
2. Hoàn thành Phase 3 (`T005`–`T012`) để giải quyết ngay lỗi không hiển thị dữ liệu hồ sơ sau đăng nhập, impersonate và liên kết QLHT.
3. Kiểm chứng độc lập US1.

### Incremental Delivery (Full Fix)
1. Triển khai tiếp Phase 4 (`T013`–`T017`) để tự làm mới phiên QLHT hết hạn dạng soft-401, chặn báo thành công giả và hiển thị thông báo phản hồi trên UI.
2. Triển khai tiếp Phase 5 (`T018`–`T021`) để làm sạch dữ liệu `"null"`, nạp đủ mật khẩu dự phòng, tự tạo bản ghi `Student` khi thiếu và đồng nhất hàng đợi đồng bộ định kỳ.
3. Kết thúc với Phase 6 (`T022`–`T023`): chạy kiểm chứng tự động bằng `npx tsx`, `npm run lint`, và `npm run build`.
