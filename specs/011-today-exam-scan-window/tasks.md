# Tasks: Giới Hạn Khung Giờ Chạy Tác Vụ Quét Biến Động Ca Thi Hôm Nay (Mặc Định 07:00 - 20:00)

**Input**: Design documents from `/specs/011-today-exam-scan-window/`

**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/global-sync-config-contract.md`, `quickstart.md`

**Tests**: Bao gồm bộ kiểm thử tự động theo yêu cầu chạy trọn chuỗi `tests/lint` và các kịch bản xác minh trong `quickstart.md`.

**Organization**: Các tác vụ được nhóm theo từng User Story theo thứ tự ưu tiên để đảm bảo triển khai và kiểm chứng độc lập.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Có thể chạy song song (khác tệp, không phụ thuộc tác vụ chưa hoàn thành)
- **[Story]**: Ánh xạ tới User Story tương ứng (`[US1]`, `[US2]`, `[US3]`, `[US4]`)
- Mỗi tác vụ đều ghi rõ đường dẫn tệp cụ thể.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Chuẩn bị cấu trúc tệp kiểm thử và xác nhận nền tảng hiện tại

- [X] T001 Verify existing global sync queue configuration and scheduler touchpoints in `src/lib/globalConfig.ts` and `src/features/external-portal/server/global-sync-queue-server-service/scheduler.ts`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Định nghĩa kiểu cấu hình `todayExamsJob`, tiện ích kiểm tra khung giờ UTC+7 dùng chung và chuẩn hóa tương thích ngược

**⚠️ CRITICAL**: Phải hoàn thành trước khi triển khai các User Story

- [X] T002 [P] Add `TodayExamsSyncWindowConfig` interface and optional `todayExamsJob` field to `GlobalNightlySyncConfigValue` in `src/lib/globalConfig.ts`
- [X] T003 [P] Create pure time-window parsing, validation, normalization, Vietnam UTC+7 window checking, and description formatting helpers in `src/features/external-portal/utils/todayExamScanWindow.ts`
- [X] T004 Update `getNormalizedGlobalSyncConfig` to normalize `todayExamsJob` with backward-compatible defaults (`isEnabled: true`, `startTime: '07:00'`, `endTime: '20:00'`) in `src/features/external-portal/server/global-sync-queue-server-service/config.ts`

**Checkpoint**: Cấu hình `todayExamsJob` và bộ kiểm tra khung giờ UTC+7 đã sẵn sàng dùng chung cho cả Server và Client.

---

## Phase 3: User Story 1 - Chỉ tự động quét biến động ca thi hôm nay trong khung giờ hợp lệ (Priority: P1) 🎯 MVP

**Goal**: Chặn sớm tác vụ tự động **Quét biến động ca thi hôm nay** khi công tắc riêng tắt hoặc thời điểm hiện tại theo giờ Việt Nam nằm ngoài khung giờ cấu hình (mặc định `07:00–20:00`), không truy vấn DB và không tạo lượt mới; tự động chạy lại đúng hạn trong khung giờ.

**Independent Test**: Kiểm tra `checkAndQueueTodayExamsSync` và `evaluateTodayExamsSyncGuard` tại các mốc `06:59`, `07:00`, `12:15`, `20:00`, `20:01`, `02:30` (VN UTC+7) và trạng thái `isEnabled: false`: chỉ trong `[startTime, endTime]` khi đang bật mới cho phép quét, ngoài khung giờ bỏ qua sớm không truy vấn DB.

### Implementation for User Story 1

- [X] T005 [US1] Add independent toggle and Vietnam time-window pre-check (`DISABLED` / `OUTSIDE_WINDOW`) before querying `studentQldtExamRecord` in `src/features/external-portal/server/global-sync-queue-server-service/todayExamsSync.ts`
- [X] T006 [US1] Pass normalized `config.todayExamsJob` from `runGlobalNightlySyncScheduler` into `checkAndQueueTodayExamsSync` without gating on `config.examsJob.isEnabled` in `src/features/external-portal/server/global-sync-queue-server-service/scheduler.ts`

**Checkpoint**: User Story 1 hoạt động độc lập — bộ lập lịch chỉ tạo lượt `SYNC_TODAY_EXAMS` trong khung giờ hợp lệ khi công tắc riêng bật.

---

## Phase 4: User Story 2 - Cấu hình mục riêng cho Quét biến động ca thi hôm nay trong hộp thoại cài đặt lịch đồng bộ (Priority: P1)

**Goal**: Cung cấp mục cấu hình độc lập cho **Quét biến động ca thi hôm nay** trong hộp thoại cài đặt lịch đồng bộ (công tắc `Bật` riêng + `Từ giờ` / `Đến giờ` mặc định `07:00`–`20:00`), có xác thực chặt chẽ `HH:mm` và `startTime < endTime` ở cả client lẫn API server, lưu bền vững qua `POST /api/global-sync`.

**Independent Test**: Gửi cấu hình hợp lệ (`06:30`–`21:00`, bật/tắt độc lập) và không hợp lệ (`20:00`–`07:00`, `12:00`–`12:00`, `25:00`) qua cả form state lẫn API `UPDATE_CONFIG`, xác nhận hợp lệ được lưu & giữ nguyên sau khi tải lại, không hợp lệ bị từ chối (HTTP 400 / báo lỗi inline) và giữ nguyên cấu hình trước đó.

### Implementation for User Story 2

- [X] T007 [US2] Validate (`HH:mm` & `startTime < endTime`, return HTTP 400 on invalid input without overwriting stored config) and persist `todayExamsJob` in `POST /api/global-sync` (`UPDATE_CONFIG`) in `src/app/api/global-sync/route.ts`
- [X] T008 [P] [US2] Add default `todayExamsJob` (`{ isEnabled: true, startTime: '07:00', endTime: '20:00' }`) to `INITIAL_GLOBAL_SYNC_CONFIG` in `src/features/external-portal/hooks/use-global-sync-queue/constants.ts`
- [X] T009 [P] [US2] Add `TodayExamsWindowFormItem` and `todayExamsJob` field to `SyncConfigFormState` in `src/features/external-portal/components/global-sync-queue-manager/types.ts`
- [X] T010 [US2] Map `config.todayExamsJob` with backward-compatible defaults (`isEnabled: true`, `07:00`, `20:00`) inside `buildConfigFormFromConfig` in `src/features/external-portal/components/global-sync-queue-manager/utils.ts`
- [X] T011 [P] [US2] Create standalone `TodayExamsWindowConfigCard` component with independent enable checkbox, start/end `HH:mm` inputs, and inline error feedback in `src/features/external-portal/components/global-sync-queue-manager/TodayExamsWindowConfigCard.tsx`
- [X] T012 [US2] Integrate `TodayExamsWindowConfigCard`, update Job 4 subtitle to separate daily exam sync from today-exam fluctuation scan, and display validation errors in `src/features/external-portal/components/global-sync-queue-manager/SyncConfigModal.tsx`
- [X] T013 [US2] Validate `configForm.todayExamsJob` via `validateTodayExamsWindow` before submitting `UPDATE_CONFIG` and keep modal open with clear error state on validation or server failure in `src/features/external-portal/components/GlobalSyncQueueManager.tsx`

**Checkpoint**: Quản trị viên có thể bật/tắt độc lập và tùy chỉnh giờ bắt đầu/kết thúc trong hộp thoại cấu hình với xác thực đầy đủ ở cả client và server.

---

## Phase 5: User Story 3 - Bảo toàn các tác vụ đồng bộ khác và không làm gián đoạn lượt quét đang chạy (Priority: P2)

**Goal**: Đảm bảo mọi tác vụ đồng bộ định kỳ khác (Job 1–8 kể cả Job 4), thao tác đồng bộ lịch thi thủ công, và các lượt `SYNC_TODAY_EXAMS` đã xếp hàng trước/đúng giờ kết thúc vẫn chạy trọn vẹn không bị chặn hay hủy ngang.

**Independent Test**: Xác minh bằng code audit & unit test rằng `worker.ts` / `itemProcessor.ts` không chặn lượt đã xếp hàng khi quá giờ kết thúc, Job 4 và `todayExamsJob` bật/tắt hoàn toàn độc lập, và `ENQUEUE` thủ công không bị kiểm tra khung giờ.

### Implementation for User Story 3

- [X] T014 [US3] Audit and keep `worker.ts`, `itemProcessor.ts`, and `POST /api/global-sync` manual `ENQUEUE` path free of today-exam window cutoffs so in-progress batches finish past `endTime` and manual/other scheduled jobs remain unaffected in `src/features/external-portal/server/global-sync-queue-server-service/worker.ts` and `src/features/external-portal/server/global-sync-queue-server-service/itemProcessor.ts`

**Checkpoint**: Các lượt đang chạy qua mốc kết thúc và các Job khác được bảo toàn tuyệt đối.

---

## Phase 6: User Story 4 - Hiển thị rõ khung giờ hoạt động trên giao diện quản lý đồng bộ (Priority: P3)

**Goal**: Cập nhật toàn bộ vị trí mô tả tính năng **Quét biến động ca thi hôm nay** trên giao diện quản lý đồng bộ để hiển thị chính xác khung giờ hoạt động đang áp dụng (mặc định `07:00–20:00`) cùng tần suất `20-30 phút/lần`.

**Independent Test**: Kiểm tra văn bản mô tả hiển thị tại `GLOBAL_JOB_METADATA.SYNC_TODAY_EXAMS`, `QuickActionTriggerCards` (Job 4 card), `QueueHeaderSection`, và `SyncConfigModal` đều phản ánh chính xác khung giờ đang cấu hình (và trạng thái tắt nếu bị tắt).

### Implementation for User Story 4

- [X] T015 [P] [US4] Update `GLOBAL_JOB_METADATA.SYNC_TODAY_EXAMS.description` to include operating window info (`07:00–20:00`) in `src/features/external-portal/types/globalSyncQueue.types.ts`
- [X] T016 [P] [US4] Update Job 4 card description to dynamically render configured `todayExamsJob` window (`startTime–endTime`, or paused status when disabled) in `src/features/external-portal/components/global-sync-queue-manager/QuickActionTriggerCards.tsx`
- [X] T017 [P] [US4] Update header summary text to include configured today-exam fluctuation scan window (`startTime–endTime`, 20–30p/lần) in `src/features/external-portal/components/global-sync-queue-manager/QueueHeaderSection.tsx`

**Checkpoint**: Giao diện quản lý đồng bộ đồng nhất 100% với hành vi thực tế của bộ lập lịch.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Kiểm thử tự động bao phủ mọi yêu cầu/edge cases, kiểm tra tĩnh và build production

- [X] T018 [P] Write comprehensive unit and guard tests covering US1–US4 (time boundaries `06:59`/`07:00`/`20:00`/`20:01`, UTC vs VN UTC+7 conversion, custom windows, disabled toggle, backward-compatible config normalization, invalid window validation, form mapping, and UI description helper) in `tests/today-exam-scan-window/todayExamScanWindow.test.ts`
- [X] T019 Run new and existing test suites via `npx tsx --test tests/today-exam-scan-window/todayExamScanWindow.test.ts` plus regression test files
- [X] T020 Run TypeScript typecheck (`npm run lint`) and production build (`npm run build`) and resolve any errors or warnings

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: Không phụ thuộc — chạy ngay.
- **Phase 2 (Foundational)**: Phụ thuộc Phase 1 — **chặn** mọi User Story (`T002`, `T003` chạy song song; `T004` chạy sau `T002` & `T003`).
- **Phase 3 (US1)**, **Phase 4 (US2)**, **Phase 5 (US3)**, **Phase 6 (US4)**: Đều phụ thuộc Phase 2 và có thể triển khai song song/tuần tự theo thứ tự ưu tiên P1 → P1 → P2 → P3.
- **Phase 7 (Polish & Verification)**: Chạy sau khi hoàn tất US1–US4.

### Parallel Opportunities

- Phase 2: `T002` (`globalConfig.ts`) và `T003` (`todayExamScanWindow.ts`) song song.
- Phase 4: `T008` (`constants.ts`), `T009` (`types.ts`), `T011` (`TodayExamsWindowConfigCard.tsx`) song song.
- Phase 6: `T015` (`globalSyncQueue.types.ts`), `T016` (`QuickActionTriggerCards.tsx`), `T017` (`QueueHeaderSection.tsx`) song song.

### Implementation Strategy

1. Hoàn tất Phase 1–2 (nền tảng kiểu dữ liệu, utility thuần, chuẩn hóa tương thích ngược).
2. Hoàn tất Phase 3 (US1 — MVP chặn khung giờ tự động).
3. Hoàn tất Phase 4 (US2 — mục cấu hình riêng độc lập trên UI & API).
4. Hoàn tất Phase 5–6 (US3 cô lập vận hành + US4 hiển thị mô tả đồng bộ).
5. Chạy Phase 7 (test suite mới + hồi quy + `npm run lint` + `npm run build`).
