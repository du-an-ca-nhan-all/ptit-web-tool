# Phase 0 Research: Thống Kê Số Lượng & Loại Phong Bì Cần Giao Cho Từng Người Hỗ Trợ Lớp

**Feature**: `003-class-supporter-envelope-counts`  
**Date**: 2026-12-13  
**Spec**: [spec.md](./spec.md)

## Tổng Quan Khảo Sát Mã Nguồn

Khảo sát màn hình `/monitor/my-class-supporters` (`Chi Phí & Hỗ Trợ Nước Của Lớp`):

1. **Container chính**: `src/features/envelope-settlement/components/MyClassWaterSummary.tsx` — tính toán `classSupporters` (qua `buildWaterSupportersList(..., onlyClass: myClass)`), `displayedSupporters` (sau khi lọc theo tìm kiếm & vai trò), `classCostBreakdown`, và `displayedStats`.
2. **Các thành phần hiển thị dùng chung**:
   - `src/features/envelope-settlement/components/water-supporters-summary/MyClassCostCards.tsx` (4 thẻ KPI đầu trang của lớp)
   - `src/features/envelope-settlement/components/water-supporters-summary/SupportersTable.tsx` (bảng Desktop — dùng chung với `WaterSupportersSummary.tsx`, hiện 281 dòng)
   - `src/features/envelope-settlement/components/water-supporters-summary/SupportersMobileList.tsx` (danh sách thẻ Mobile — dùng chung với `WaterSupportersSummary.tsx`, hiện 193 dòng)
   - `src/features/envelope-settlement/components/water-supporters-summary/supportersCalc.ts` (logic tính toán chung, hiện 478 dòng)
3. **Cấu hình kinh phí**: `src/config/pricing-config/constants.ts` định nghĩa giá chuẩn `commonRoom = 600.000đ` (→ 2 PB × 300.000đ) và `englishOralRoom = 2.000.000đ` (→ 2 PB × 1.000.000đ), ngoài ra mỗi phòng có thể có giá tùy chỉnh (`room.roomPrice`), và `MyClassWaterSummary` đã lắng nghe sự kiện `pricing_config_changed` và `ENVELOPE_ASSIGNMENTS_CHANGED_EVENT`.

---

## Các Quyết Định Kỹ Thuật

### Decision 1: Tách toàn bộ logic tính phong bì sang module thuần mới `envelopeCountCalc.ts`

- **Decision**: Tạo tệp `src/features/envelope-settlement/components/water-supporters-summary/envelopeCountCalc.ts` chứa hằng số `ENVELOPES_PER_ROOM = 2` và các hàm thuần:
  - `computeRoomEnvelopeSplit(roomPrice: number): EnvelopeDenominationBucket[]`
  - `computeEnvelopeBreakdownFromRooms(rooms): EnvelopeBreakdownSummary`
  - `computeEnvelopeBreakdownFromSupporters(supporters): EnvelopeBreakdownSummary`
- **Rationale**: `supportersCalc.ts` đã dài 478 dòng; tách riêng `envelopeCountCalc.ts` giữ mã gọn nhẹ, dễ kiểm chứng độc lập qua `tsx` và không làm phình tệp cũ.
- **Alternatives considered**:
  - *Viết nối vào `supportersCalc.ts`*: Tăng độ dài tệp vốn đã lớn (> 470 dòng). Bị loại bỏ.

### Decision 2: Quy tắc chia phòng 2 phong bì và xử lý an toàn các trường hợp biên

- **Decision**:
  - Nếu `!Number.isFinite(roomPrice) || roomPrice <= 0` → trả về `[]` (`0` phong bì, không tạo mệnh giá `0đ`, thỏa FR-008).
  - Nếu `roomPrice % 2 === 0` (toàn bộ mức giá thực tế chẵn như `600.000đ`, `500.000đ`, `400.000đ`, `2.000.000đ`): trả về 1 nhóm `{ denomination: roomPrice / 2, count: 2, totalAmount: roomPrice }`.
  - Nếu `roomPrice` là số nguyên lẻ (tình huống biên hiếm gặp như `500.001đ`): tách thành 2 phong bì số nguyên `Math.ceil(roomPrice / 2)` (1 PB) và `Math.floor(roomPrice / 2)` (1 PB) để tổng số phong bì vẫn bằng 2, không xuất hiện `.5đ` và tổng giá trị khớp chính xác `roomPrice`.
  - Khi gộp nhiều phòng: cộng dồn `count` và `totalAmount` theo cùng `denomination`, sau đó sắp xếp `buckets` theo `denomination` giảm dần (FR-003).
- **Rationale**: Đảm bảo 100% đối chiếu chính xác `sum(count * denomination) === totalAmount` cho mọi mức kinh phí phòng (FR-009).

### Decision 3: Tách component hiển thị tái sử dụng `EnvelopeBreakdownBadges.tsx` và banner toàn lớp `MyClassEnvelopeSummaryBanner.tsx`

- **Decision**:
  - Tạo `EnvelopeBreakdownBadges.tsx` hiển thị gọn tổng số phong bì và các thẻ mệnh giá (ví dụ `4 PB × 300.000đ`, `2 PB × 1.000.000đ`) dùng chung trong bảng Desktop, thẻ Mobile, dòng tổng cộng và chi tiết từng phòng.
  - Tạo `MyClassEnvelopeSummaryBanner.tsx` đặt ngay dưới `MyClassCostCards` trong `MyClassWaterSummary.tsx` để trình bày rõ thống kê tổng hợp số lượng từng loại phong bì cần chuẩn bị cho cả lớp (FR-005), đồng thời giữ `MyClassCostCards.tsx` gọn ở 4 thẻ KPI hiện có.
- **Rationale**: Giữ kích thước mọi file component sạch sẽ, tránh nhồi quá nhiều chữ vào 4 thẻ KPI nhỏ và giúp lớp trưởng đọc ngay bảng chuẩn bị phong bì toàn lớp chỉ trong < 5 giây (SC-003).
- **Alternatives considered**:
  - *Nhét thêm danh sách mệnh giá vào bên trong 1 thẻ KPI nhỏ của `MyClassCostCards.tsx`*: Khi lớp có 3–4 mệnh giá sẽ bị cắt `truncate` hoặc làm lệch chiều cao hàng KPI. Bị loại bỏ.

### Decision 4: Bật có kiểm soát qua prop `showEnvelopeBreakdown?: boolean` trên `SupportersTable` và `SupportersMobileList`

- **Decision**: Thêm prop tùy chọn `showEnvelopeBreakdown?: boolean` (mặc định `false`) vào `SupportersTable` và `SupportersMobileList`, bật `showEnvelopeBreakdown` tại `MyClassWaterSummary.tsx` (`monitor/my-class-supporters`).
- **Rationale**: Đáp ứng đúng phạm vi `monitor/my-class-supporters` theo yêu cầu và Assumptions của đặc tả, giữ nguyên giao diện màn hình toàn trường `WaterSupportersSummary.tsx` (không phá vỡ bảng toàn trường vốn đã có thêm cột lớp phụ trách), đồng thời có thể bật lại cho toàn trường chỉ bằng 1 prop trong tương lai nếu cần.

### Decision 5: Định dạng mệnh giá phong bì nhất quán bằng `formatCurrency`

- **Decision**: Sử dụng hàm `formatCurrency` sẵn có của dự án (`src/config/pricingConfig.ts`, ví dụ `300.000đ`, `1.000.000đ`, `250.000đ`) theo định dạng rõ ràng:
  - Ở từng người hỗ trợ / tổng hợp: tổng `{totalEnvelopes} PB` kèm từng thẻ loại `{count} PB × {formatCurrency(denomination)}` (hoặc `{count} × {formatCurrency(denomination)}`).
  - Ở chi tiết từng phòng khi mở rộng: `2 PB × {formatCurrency(denomination)}` ngay dưới kinh phí phòng.
- **Rationale**: 100% nhất quán với định dạng tiền tệ hiện dùng trên toàn trang, tránh nhầm lẫn với các mệnh giá lẻ nghìn như `275.000đ` hoặc `1.250.000đ`.
