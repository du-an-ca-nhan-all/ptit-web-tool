---

description: "Task list for counting and breaking down envelopes per class water supporter"
---

# Tasks: Thống Kê Số Lượng & Loại Phong Bì Cần Giao Cho Từng Người Hỗ Trợ Lớp

**Input**: Design documents from `/specs/003-class-supporter-envelope-counts/`

**Prerequisites**: `plan.md` (required), `spec.md` (required for user stories), `research.md`, `data-model.md`, `contracts/ui-contracts.md`, `quickstart.md`

**Tests**: Dự án chưa cài đặt framework unit test; kiểm chứng được thực hiện bằng kiểm tra kiểu tĩnh (`npm run lint`), production build (`npm run build`), kiểm thử toán học & tình huống biên qua `tsx` và đối chiếu các kịch bản trong `quickstart.md`.

**Organization**: Tasks được phân nhóm theo User Story (`US1`, `US2`, `US3`) để triển khai sạch, tách biệt logic tính toán và UI tái sử dụng.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Có thể chạy song song (khác tệp, không phụ thuộc vào task chưa hoàn tất)
- **[Story]**: Nhãn User Story tương ứng (`[US1]`, `[US2]`, `[US3]`)
- Mỗi task đều nêu rõ đường dẫn tệp chính xác tính từ thư mục gốc dự án

## Path Conventions

- Next.js App Router feature module: `src/features/envelope-settlement/components/`

---

## Phase 1: Setup (Baseline Verification)

**Purpose**: Xác nhận baseline biên dịch sạch và hàm định dạng tiền tệ sẵn có

- [X] T001 Run baseline TypeScript check (`npm run lint`) and verify `formatCurrency` export in `src/config/pricingConfig.ts`

---

## Phase 2: Foundational (Types, Pure Calculation & Reusable Badges)

**Purpose**: Xây dựng kiểu dữ liệu, bộ hàm tính phong bì thuần và component huy hiệu dùng chung cho tất cả User Story

- [X] T002 Add `EnvelopeDenominationBucket` and `EnvelopeBreakdownSummary` interfaces in `src/features/envelope-settlement/components/water-supporters-summary/types.ts`
- [X] T003 Create pure envelope calculation module (`ENVELOPES_PER_ROOM`, `computeRoomEnvelopeSplit`, `computeEnvelopeBreakdownFromRooms`, `computeEnvelopeBreakdownFromSupporters`) with zero/negative filtering, odd-price exact splitting, denomination aggregation, and descending sort in `src/features/envelope-settlement/components/water-supporters-summary/envelopeCountCalc.ts` (depends on T002)
- [X] T004 [P] Create reusable `EnvelopeBreakdownBadges` component rendering total envelopes count and wrapping denomination pills (`count × formatCurrency(denomination)`) in `src/features/envelope-settlement/components/water-supporters-summary/EnvelopeBreakdownBadges.tsx` (depends on T002)

**Checkpoint**: Nền tảng tính toán và huy hiệu phong bì đã sẵn sàng — bắt đầu triển khai các User Story.

---

## Phase 3: User Story 1 - Xem số lượng và cơ cấu loại phong bì cần đưa cho từng người nhận hỗ trợ (Priority: P1) 🎯 MVP

**Goal**: Hiển thị rõ ràng trên từng dòng bảng Desktop, từng thẻ Mobile và chi tiết từng phòng khi mở rộng số lượng phong bì người nhận hỗ trợ cầm và cần đưa bao nhiêu phong bì của từng mệnh giá.

**Independent Test**: Mở `/monitor/my-class-supporters` trên Desktop và Mobile, kiểm tra cột/khối "Phong bì cần đưa" của từng thành viên (ví dụ 1 phòng 600k → `2 PB` gồm `2 × 300.000đ`; 2 phòng 600k + 1 phòng 2.000k → `6 PB` gồm `2 × 1.000.000đ`, `4 × 300.000đ`) và mở rộng chi tiết phòng để kiểm tra nhãn `2 PB × <mệnh giá>`.

### Implementation for User Story 1

- [X] T005 [P] [US1] Add optional `showEnvelopeBreakdown?: boolean` prop to `SupportersTable` adding the "Phong bì cần đưa" column per supporter, per-room envelope breakdown in expanded rows (with dynamic `colSpan`), and envelope count in expanded header in `src/features/envelope-settlement/components/water-supporters-summary/SupportersTable.tsx` (depends on T003, T004)
- [X] T006 [P] [US1] Add optional `showEnvelopeBreakdown?: boolean` prop to `SupportersMobileList` rendering per-supporter "Phong bì cần đưa" breakdown block and per-room `2 PB × <denomination>` labels in expanded room cards in `src/features/envelope-settlement/components/water-supporters-summary/SupportersMobileList.tsx` (depends on T003, T004)
- [X] T007 [US1] Enable `showEnvelopeBreakdown` on `SupportersMobileList` and `SupportersTable` inside `src/features/envelope-settlement/components/MyClassWaterSummary.tsx` (depends on T005, T006)

**Checkpoint**: User Story 1 hoàn tất (MVP) — mỗi người nhận hỗ trợ trên Desktop & Mobile đều hiển thị đầy đủ tổng số phong bì và chi tiết từng loại mệnh giá cần bàn giao.

---

## Phase 4: User Story 2 - Xem thống kê tổng hợp số lượng từng loại phong bì cần chuẩn bị cho cả lớp (Priority: P1)

**Goal**: Hiển thị khối thống kê tổng phong bì cần chuẩn bị cho toàn lớp ngay đầu trang và cập nhật dòng tổng cộng cuối bảng/danh sách di động theo đúng tập người hỗ trợ đang hiển thị sau khi lọc.

**Independent Test**: Kiểm tra banner tổng hợp phong bì toàn lớp ngay dưới 4 thẻ chi phí lớp, sau đó lọc theo vai trò (`SV hỗ trợ` / `Lớp trưởng`) hoặc tìm kiếm theo tên để xác nhận dòng tổng cộng cuối bảng/danh sách di động cập nhật chính xác tổng số phong bì và từng mệnh giá theo danh sách đang lọc.

### Implementation for User Story 2

- [X] T008 [P] [US2] Create `MyClassEnvelopeSummaryBanner` component displaying class-wide total envelopes, the 2-envelopes-per-room rule note, denomination breakdown items (`count`, `denomination`, `totalAmount`), and clean 0-envelope empty state in `src/features/envelope-settlement/components/water-supporters-summary/MyClassEnvelopeSummaryBanner.tsx` (depends on T002)
- [X] T009 [US2] Compute memoized `classEnvelopeSummary` from `classSupporters` and render `MyClassEnvelopeSummaryBanner` below `MyClassCostCards` in `src/features/envelope-settlement/components/MyClassWaterSummary.tsx` (depends on T003, T008)
- [X] T010 [P] [US2] Render filtered aggregate envelope count and denomination breakdown in the `<tfoot>` grand total row of `src/features/envelope-settlement/components/water-supporters-summary/SupportersTable.tsx` when `showEnvelopeBreakdown` is enabled (depends on T005)
- [X] T011 [P] [US2] Render filtered aggregate envelope count and denomination breakdown in the mobile grand total card of `src/features/envelope-settlement/components/water-supporters-summary/SupportersMobileList.tsx` when `showEnvelopeBreakdown` is enabled (depends on T006)

**Checkpoint**: User Story 1 và User Story 2 hoàn tất — lớp trưởng thấy rõ cả tổng phong bì cần chuẩn bị cho cả lớp lẫn số lượng từng loại phong bì cần đưa cho từng người.

---

## Phase 5: User Story 3 - Cập nhật tức thì khi kinh phí phòng thay đổi và xử lý minh bạch các trường hợp đặc biệt (Priority: P2)

**Goal**: Bảo đảm mọi số liệu phong bì tự cập nhật khi kinh phí phòng thay đổi, không gây hồi quy cho màn hình toàn trường, và kiểm chứng toàn bộ tình huống biên toán học.

**Independent Test**: Chạy `tsx` assertions trên `envelopeCountCalc.ts` cho mọi tình huống biên (600k, 2.000k, 500k, 0đ, số âm, giá lẻ, nhiều mệnh giá, tổng hợp nhiều người) và xác nhận `WaterSupportersSummary.tsx` không bị ảnh hưởng.

### Implementation for User Story 3

- [X] T012 [US3] Verify reactive dependency on `pricingVersion` and `envelopeAssignments` in `src/features/envelope-settlement/components/MyClassWaterSummary.tsx` and confirm `src/features/envelope-settlement/components/WaterSupportersSummary.tsx` keeps default `showEnvelopeBreakdown = false` without layout regression (depends on T007, T009)
- [X] T013 [US3] Run `tsx` mathematical and edge-case assertions against `src/features/envelope-settlement/components/water-supporters-summary/envelopeCountCalc.ts` covering 600k/2000k/500k rooms, descending denomination sorting, zero/negative prices, odd room prices, and exact total-amount reconciliation (depends on T003)

**Checkpoint**: Toàn bộ 3 User Story và mọi bất biến toán học đã được xác minh.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Kiểm chứng TypeScript, production build và rà soát đối chiếu `quickstart.md`

- [X] T014 Run TypeScript check (`npm run lint`) and production build (`npm run build`) to confirm zero errors across `src/features/envelope-settlement/`
- [X] T015 Review final diff and verify all criteria in `specs/003-class-supporter-envelope-counts/quickstart.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: Bắt đầu ngay (`T001`).
- **Phase 2 (Foundational)**: `T002` → `T003` và `T004` chạy song song.
- **Phase 3 (US1 - P1)**: `T005` và `T006` chạy song song → `T007`.
- **Phase 4 (US2 - P1)**: `T008` chạy song song với Phase 3 → `T009`; `T010` (sau `T005`) và `T011` (sau `T006`) chạy song song.
- **Phase 5 (US3 - P2)**: `T012` và `T013` chạy song song sau khi Phase 2–4 xong.
- **Phase 6 (Polish)**: `T014` → `T015`.

### Parallel Opportunities

- **Phase 2**: `T003` và `T004` chạy song song sau `T002`.
- **Phase 3 (US1)**: `T005` (`SupportersTable.tsx`) và `T006` (`SupportersMobileList.tsx`) chạy song song.
- **Phase 4 (US2)**: `T008` (`MyClassEnvelopeSummaryBanner.tsx`), `T010` và `T011` chạy song song.

---

## Parallel Example: User Story 1 & 2

```bash
# Chạy song song nhóm tạo module và UI tái sử dụng:
Task: "T003 Create envelopeCountCalc.ts in src/features/envelope-settlement/components/water-supporters-summary/envelopeCountCalc.ts"
Task: "T004 [P] Create EnvelopeBreakdownBadges.tsx in src/features/envelope-settlement/components/water-supporters-summary/EnvelopeBreakdownBadges.tsx"
Task: "T008 [P] [US2] Create MyClassEnvelopeSummaryBanner.tsx in src/features/envelope-settlement/components/water-supporters-summary/MyClassEnvelopeSummaryBanner.tsx"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Hoàn tất Phase 1 (`T001`) + Phase 2 (`T002`–`T004`).
2. Hoàn tất Phase 3 (`T005`–`T007` — User Story 1).
3. **STOP & VALIDATE**: Kiểm chứng cột/thẻ "Phong bì cần đưa" cho từng người hỗ trợ và từng phòng khi mở rộng.

### Full Incremental Delivery

1. Phase 1 + Phase 2 → Kiểu dữ liệu, hàm tính thuần và huy hiệu tái sử dụng.
2. Phase 3 (US1) → Đếm và phân loại phong bì cho từng người hỗ trợ + từng phòng (MVP).
3. Phase 4 (US2) → Banner thống kê phong bì toàn lớp + dòng tổng cộng theo bộ lọc.
4. Phase 5 (US3) → Xác minh đồng bộ đổi kinh phí, không hồi quy toàn trường, chạy `tsx` assertions.
5. Phase 6 (Polish) → `npm run lint`, `npm run build` và đối chiếu `quickstart.md`.
