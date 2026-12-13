# Phase 0 Research: Hiển Thị Thống Kê Số Lượng & Loại Phong Bì Tại Màn Hình Hỗ Trợ Nước Uống

**Feature**: `004-water-support-envelope-counts`  
**Date**: 2026-12-13  
**Spec**: [spec.md](./spec.md)

## Tổng Quan Khảo Sát Mã Nguồn

Khảo sát màn hình `/water-support` (`Lịch Hỗ Trợ Nước Uống Phòng Thi`):

1. **API backend**: `src/app/api/envelope-assignments/my-duties/route.ts` trả về `{ success, batchCode, count, student, duties }`. Hiện tại mỗi phần tử trong `duties` chưa bao gồm kinh phí phòng (`roomPrice`, `defaultRoomPrice`, `isCustomPrice`).
2. **Cơ chế định giá hiện hành**:
   - `src/app/api/exam-rooms/route/getHandler.ts` đọc `globalConfig` key `'pricing_config'` qua `parseGlobalPricing` và bảng `examRoom` (`roomKey`, `customPrice`).
   - `src/config/pricing-config/calculator.ts` áp dụng đúng thứ tự ưu tiên 3 tầng: (1) `ExamRoom.customPrice` theo `sessionKey`, (2) `RoomEnvelopeConfirmation.customPrice` theo `sessionKey`, (3) `getDefaultRoomPrice({ subject, subjectCode, room, examFormat, customConfig })`.
3. **Frontend màn hình `/water-support`**:
   - `src/features/envelope-settlement/components/my-water-support/MyWaterSupportView.tsx` (hiện 414 dòng) quản lý danh sách `duties`, bộ lọc thời gian (`ALL` / `UPCOMING` / `PAST`), tìm kiếm và sự kiện `ENVELOPE_ASSIGNMENTS_CHANGED_EVENT`.
   - `src/features/envelope-settlement/components/my-water-support/WaterSupportDutyCard.tsx` (hiện 328 dòng) hiển thị từng thẻ phòng hỗ trợ.
   - `src/features/envelope-settlement/components/water-supporters-summary/envelopeCountCalc.ts` và `EnvelopeBreakdownBadges.tsx` vừa được xây dựng sạch ở feature `003`, hoàn toàn có thể tái sử dụng trực tiếp để đảm bảo quy tắc tính toán nhất quán 100%.

---

## Các Quyết Định Kỹ Thuật

### Decision 1: Tính và trả `roomPrice`, `defaultRoomPrice`, `isCustomPrice` trực tiếp từ server trong `GET /api/envelope-assignments/my-duties`

- **Decision**: Bổ sung truy vấn `prisma.globalConfig.findUnique({ where: { key: 'pricing_config' } })` và `prisma.examRoom.findMany({ where: { roomKey: { in: dutySessionKeys } }, select: { roomKey: true, customPrice: true } })` trong `GET /api/envelope-assignments/my-duties` (khi `countOnly === false`), rồi tính `defaultRoomPrice`, `roomPrice` và `isCustomPrice` theo đúng thứ tự ưu tiên 3 tầng của `calculateRoomPrice` và gắn vào từng phần tử `duties`.
- **Rationale**: Sinh viên thông thường chỉ mở `/water-support` có thể chưa từng mở `/monitor/envelope-all`, nên `localStorage` của họ chưa có cache `pricing_config` hay `exam_rooms`. Tính kinh phí ngay trên server bảo đảm số liệu khớp 100% CSDL PostgreSQL ngay từ lần tải đầu tiên trên mọi trình duyệt/thiết bị (thỏa FR-004, SC-001) mà không phát sinh thêm HTTP request thứ hai.
- **Alternatives considered**:
  - *Gọi thêm `fetchPricingFromBackend()` ở client và tự tính từ `localStorage`*: Tốn thêm 1 request `/api/exam-rooms` và có nguy cơ lệch nếu `RoomEnvelopeConfirmation.customPrice` chưa có trong `localStorage` của sinh viên. Bị loại bỏ.

### Decision 2: Tái sử dụng hoàn toàn `computeEnvelopeBreakdownFromRooms` và `RoomEnvelopeSplitLabel` từ feature `003`

- **Decision**: Nhập trực tiếp `computeEnvelopeBreakdownFromRooms` từ `../water-supporters-summary/envelopeCountCalc` và `RoomEnvelopeSplitLabel` từ `../water-supporters-summary/EnvelopeBreakdownBadges` trong `my-water-support/`.
- **Rationale**: Tránh trùng lặp logic quy đổi 2 phong bì/phòng, bảo đảm đồng nhất tuyệt đối quy tắc (bỏ qua phòng `<= 0đ`, tách nguyên cho giá lẻ, sắp xếp mệnh giá giảm dần) giữa `monitor/my-class-supporters` và `water-support` (FR-001, FR-006).
- **Alternatives considered**:
  - *Sao chép lại hàm tính phong bì vào `my-water-support/`*: Vi phạm DRY và dễ phát sinh lệch logic về sau. Bị loại bỏ.

### Decision 3: Tách banner thống kê phong bì cá nhân thành component mới `MyWaterSupportEnvelopeBanner.tsx`

- **Decision**: Tạo component mới `src/features/envelope-settlement/components/my-water-support/MyWaterSupportEnvelopeBanner.tsx` đặt ngay dưới thanh bộ lọc thời gian & tìm kiếm (hoặc ngay trên danh sách thẻ phòng) trong `MyWaterSupportView.tsx`. Banner hiển thị thống kê phong bì theo `filteredDuties` (`displayedEnvelopeSummary`), ghi rõ nhãn ngữ cảnh (`Toàn bộ đợt thi` hoặc `Đang lọc: Hôm nay & Sắp tới` / `Đã qua` / `Theo từ khóa tìm kiếm`), và nếu đang lọc khác với toàn bộ đợt thi thì hiển thị thêm dòng tham chiếu ngắn tổng phong bì cả đợt thi (`allDutiesEnvelopeSummary`).
- **Rationale**: `MyWaterSupportView.tsx` đã dài 414 dòng; tách component mới giúp giữ file gọn gàng và đáp ứng đồng thời FR-002 (tổng đợt thi) và FR-005 (tự cập nhật theo bộ lọc thời gian/tìm kiếm với nhãn ngữ cảnh rõ ràng).

### Decision 4: Hiển thị kinh phí & quy đổi phong bì ngay trên `WaterSupportDutyCard.tsx`

- **Decision**: Trên mỗi `WaterSupportDutyCard.tsx`, bổ sung khối hiển thị kinh phí phòng (`formatCurrency(duty.roomPrice)`), nhãn quy đổi phong bì (`<RoomEnvelopeSplitLabel roomPrice={duty.roomPrice} />` — ví dụ `2 PB × 300.000đ`), và ghi chú giá chuẩn nếu `duty.isCustomPrice` đúng. Đặt gọn trong vùng thông tin môn thi / ngay trên lưới thông tin phân công để dễ nhìn trên cả Desktop và Mobile mà không đè lên thanh top bar (chứa nút `Test Tele`).
- **Rationale**: Thỏa mãn FR-003 và FR-008, đảm bảo responsive mượt mà trên màn hình nhỏ.

### Decision 5: Lắng nghe thêm sự kiện `'pricing_config_changed'` trong `MyWaterSupportView.tsx`

- **Decision**: Trong `useEffect` của `MyWaterSupportView.tsx`, đăng ký thêm listener cho `'pricing_config_changed'` cùng với `ENVELOPE_ASSIGNMENTS_CHANGED_EVENT` để tự gọi lại `fetchMyDuties()`.
- **Rationale**: Khi lớp trưởng/Admin chỉnh giá phòng rồi chuyển tab sang `/water-support`, dữ liệu tự động cập nhật đồng bộ ngay lập tức (FR-007).
