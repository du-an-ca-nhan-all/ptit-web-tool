---

description: "Task list for displaying personal envelope counts and denomination breakdown on water-support"
---

# Tasks: Hiển Thị Thống Kê Số Lượng & Loại Phong Bì Tại Màn Hình Hỗ Trợ Nước Uống

**Input**: Design documents from `/specs/004-water-support-envelope-counts/`

**Prerequisites**: `plan.md` (required), `spec.md` (required for user stories), `research.md`, `data-model.md`, `contracts/api-and-ui-contracts.md`, `quickstart.md`

**Tests**: Dự án chưa cài đặt framework unit test; kiểm chứng được thực hiện bằng kiểm tra kiểu tĩnh (`npm run lint`), production build (`npm run build`), kiểm thử hàm thuần qua `tsx` và đối chiếu các kịch bản trong `quickstart.md`.

**Organization**: Tasks được phân nhóm theo User Story (`US1`, `US2`, `US3`), ưu tiên hoàn thiện định giá chuẩn trên server trước rồi hiển thị đồng bộ trên giao diện `/water-support`.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Có thể chạy song song (khác tệp, không phụ thuộc vào task chưa hoàn tất)
- **[Story]**: Nhãn User Story tương ứng (`[US1]`, `[US2]`, `[US3]`)
- Mỗi task đều nêu rõ đường dẫn tệp chính xác tính từ thư mục gốc dự án

## Path Conventions

- API route: `src/app/api/envelope-assignments/my-duties/`
- Feature UI: `src/features/envelope-settlement/components/my-water-support/`

---

## Phase 1: Setup (Baseline Verification)

**Purpose**: Xác nhận baseline biên dịch sạch và các module tái sử dụng từ feature `003` và `exam-rooms`

- [X] T001 Run baseline TypeScript check (`npm run lint`) and verify reusable exports `computeEnvelopeBreakdownFromRooms` in `src/features/envelope-settlement/components/water-supporters-summary/envelopeCountCalc.ts` and `parseGlobalPricing` in `src/app/api/exam-rooms/route/utils.ts`

---

## Phase 2: Foundational (Server-Side Pricing Resolution & Shared Types)

**Purpose**: Bổ sung kinh phí phòng chính xác từ PostgreSQL vào API `/api/envelope-assignments/my-duties` và mở rộng kiểu dữ liệu dùng chung cho mọi User Story

- [X] T002 Create pure server-side room pricing helper `resolveDutyRoomPricing` implementing 3-tier priority (`ExamRoom.customPrice` → `RoomEnvelopeConfirmation.customPrice` → `getDefaultRoomPrice(globalPricing)`) in `src/app/api/envelope-assignments/my-duties/resolveDutyPricing.ts`
- [X] T003 [P] Add `roomPrice`, `defaultRoomPrice`, and `isCustomPrice` fields to `WaterSupportDutyItem` in `src/features/envelope-settlement/components/my-water-support/types.ts`
- [X] T004 Query `GlobalConfig['pricing_config']` and matching `ExamRoom` overrides in parallel (only when `countOnly` is false) and attach `roomPrice`, `defaultRoomPrice`, and `isCustomPrice` to each returned duty item in `src/app/api/envelope-assignments/my-duties/route.ts` (depends on T002)

**Checkpoint**: API `/api/envelope-assignments/my-duties` đã trả đầy đủ kinh phí thực tế từng phòng từ CSDL — sẵn sàng triển khai UI cho các User Story.

---

## Phase 3: User Story 1 - Xem tổng số lượng và cơ cấu loại phong bì cá nhân cần cầm trong đợt thi (Priority: P1) 🎯 MVP

**Goal**: Hiển thị khối thống kê phong bì cá nhân ngay trên màn hình `/water-support` cho biết tổng số phong bì cầm, tổng kinh phí và chi tiết số lượng từng loại mệnh giá phong bì (gộp giảm dần theo mệnh giá).

**Independent Test**: Đăng nhập tài khoản có ít nhất 2 phòng hỗ trợ khác mệnh giá, mở `/water-support` và xác nhận banner hiển thị chính xác tổng số phong bì (= số phòng có kinh phí > 0 × 2), tổng số tiền và từng loại mệnh giá phong bì khớp 100% với `/monitor/my-class-supporters`.

### Implementation for User Story 1

- [X] T005 [P] [US1] Create `MyWaterSupportEnvelopeBanner` component displaying personal total envelopes, total cash amount, denomination breakdown cards (`count`, `denomination`, `totalAmount`), filter context badge, full-batch reference line when filtered, and clean 0-envelope state in `src/features/envelope-settlement/components/my-water-support/MyWaterSupportEnvelopeBanner.tsx`
- [X] T006 [US1] Compute memoized `allDutiesEnvelopeSummary` and `displayedEnvelopeSummary` using `computeEnvelopeBreakdownFromRooms` and render `MyWaterSupportEnvelopeBanner` inside `src/features/envelope-settlement/components/my-water-support/MyWaterSupportView.tsx` (depends on T003, T004, T005)

**Checkpoint**: User Story 1 hoàn tất (MVP) — người nhận hỗ trợ thấy ngay tổng số phong bì và cơ cấu từng loại mệnh giá cần cầm khi mở `/water-support`.

---

## Phase 4: User Story 2 - Xem số lượng và mệnh giá phong bì ngay trên từng thẻ phòng thi được phân công (Priority: P1)

**Goal**: Hiển thị kinh phí phòng, quy đổi `2 PB × <mệnh giá>` và nhãn giá chuẩn (nếu phòng dùng giá tùy chỉnh) ngay trên từng thẻ phòng hỗ trợ trên cả Desktop và Mobile.

**Independent Test**: Kiểm tra từng `WaterSupportDutyCard` trên Desktop và Mobile xác nhận hiển thị rõ kinh phí phòng + `2 PB × <mệnh giá>` (bỏ qua nhãn phong bì nếu phòng `0đ`), không làm tràn ngang hay che nút `Test Tele`.

### Implementation for User Story 2

- [X] T007 [US2] Display room price (`formatCurrency(duty.roomPrice)`), `RoomEnvelopeSplitLabel`, and custom-price reference label when `duty.isCustomPrice` is true in `src/features/envelope-settlement/components/my-water-support/WaterSupportDutyCard.tsx` (depends on T003, T004)

**Checkpoint**: User Story 1 và User Story 2 đều hoàn tất — tổng hợp đầu trang và từng thẻ phòng khớp nhau 100%.

---

## Phase 5: User Story 3 - Cập nhật thống kê phong bì theo bộ lọc thời gian/tìm kiếm và đồng bộ khi thay đổi kinh phí hoặc phân công (Priority: P2)

**Goal**: Hiển thị rõ ngữ cảnh đang lọc khi chuyển `Hôm nay & Sắp tới` / `Đã qua` / tìm kiếm, tự động làm mới khi có sự kiện `pricing_config_changed`, và kiểm chứng tự động logic định giá + quy đổi phong bì.

**Independent Test**: Chuyển bộ lọc thời gian hoặc nhập từ khóa tìm kiếm để xác nhận banner phong bì tự cập nhật kèm nhãn ngữ cảnh và dòng tham chiếu toàn đợt; chạy `tsx` assertions kiểm chứng 3 tầng ưu tiên giá phòng và tổng phong bì.

### Implementation for User Story 3

- [X] T008 [US3] Derive `filterContextLabel` from `filterMode` and `searchQuery` for `MyWaterSupportEnvelopeBanner` and add `'pricing_config_changed'` window event listener triggering `fetchMyDuties` in `src/features/envelope-settlement/components/my-water-support/MyWaterSupportView.tsx` (depends on T006)
- [X] T009 [US3] Run `tsx` assertions validating `resolveDutyRoomPricing` (3-tier priority, English oral room, common room, custom overrides) combined with `computeEnvelopeBreakdownFromRooms` against `src/app/api/envelope-assignments/my-duties/resolveDutyPricing.ts` (depends on T002)

**Checkpoint**: Toàn bộ 3 User Story đã hoàn tất và được kiểm chứng.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Kiểm chứng TypeScript, production build và rà soát đối chiếu `quickstart.md`

- [X] T010 Run TypeScript check (`npm run lint`) and production build (`npm run build`) to confirm zero errors across `src/app/api/envelope-assignments/my-duties/` and `src/features/envelope-settlement/`
- [X] T011 Review final diff and verify all criteria in `specs/004-water-support-envelope-counts/quickstart.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: Bắt đầu ngay (`T001`).
- **Phase 2 (Foundational)**: `T002` và `T003` chạy song song → `T004`.
- **Phase 3 (US1 - P1)**: `T005` có thể chạy song song ngay với Phase 2 → `T006`.
- **Phase 4 (US2 - P1)**: `T007` chạy song song với `T006` ngay sau Phase 2.
- **Phase 5 (US3 - P2)**: `T008` (sau `T006`) và `T009` (sau `T002`) chạy song song.
- **Phase 6 (Polish)**: `T010` → `T011`.

### Parallel Opportunities

- `T002`, `T003`, `T005` tác động 3 tệp độc lập, chạy song song được ngay từ đầu.
- Sau khi `T004` xong: `T006`/`T008` (`MyWaterSupportView.tsx`) và `T007` (`WaterSupportDutyCard.tsx`) chạy song song.

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Phase 1 (`T001`) + Phase 2 (`T002`–`T004`).
2. Phase 3 (`T005`–`T006` — User Story 1).
3. **STOP & VALIDATE**: Xác nhận banner phong bì cá nhân trên `/water-support` khớp số liệu với `/monitor/my-class-supporters`.

### Full Incremental Delivery

1. Phase 1 + Phase 2 → API `/api/envelope-assignments/my-duties` trả kinh phí chính xác từ PostgreSQL.
2. Phase 3 (US1) → Banner thống kê phong bì cá nhân (MVP).
3. Phase 4 (US2) → Kinh phí & `2 PB × <mệnh giá>` trên từng thẻ phòng.
4. Phase 5 (US3) → Nhãn ngữ cảnh bộ lọc, tự đồng bộ `pricing_config_changed` và `tsx` assertions.
5. Phase 6 (Polish) → `npm run lint`, `npm run build` và đối chiếu `quickstart.md`.
