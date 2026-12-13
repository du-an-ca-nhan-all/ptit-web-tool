# Interface Contracts: Hiển Thị Thống Kê Số Lượng & Loại Phong Bì Tại Màn Hình Hỗ Trợ Nước Uống

**Feature**: `004-water-support-envelope-counts`  
**Date**: 2026-12-13  
**Spec**: [spec.md](./spec.md)

## 1. Updated HTTP Endpoint Contract

### `GET /api/envelope-assignments/my-duties?batchCode=...`

- **Auth**: Yêu cầu đăng nhập hợp lệ (`401` nếu chưa đăng nhập).
- **Backward compatibility**: Khi `countOnly=true`, response giữ nguyên không đổi (`{ success, batchCode, count }`) để không phát sinh thêm truy vấn DB cho badge sidebar.
- **Response (`200 OK`, khi `countOnly !== true`)**:
  - Giữ nguyên toàn bộ trường hiện có của mỗi phần tử trong `duties[]`, bổ sung thêm:
    ```json
    {
      "roomPrice": 600000,
      "defaultRoomPrice": 600000,
      "isCustomPrice": false
    }
    ```
- **Thứ tự ưu tiên tính `roomPrice` trên server**:
  1. `ExamRoom.customPrice` khớp theo `roomKey === sessionKey` (nếu là số hợp lệ `typeof === 'number'`).
  2. `RoomEnvelopeConfirmation.customPrice` của bản ghi xác nhận phòng tương ứng (nếu là số hợp lệ `typeof === 'number'`).
  3. `getDefaultRoomPrice({ subject, subjectCode, room, examFormat, customConfig: globalPricing })` với `globalPricing` đọc từ `GlobalConfig` (`key = 'pricing_config'`).

---

## 2. UI Component Contracts

### `MyWaterSupportEnvelopeBanner` (`src/features/envelope-settlement/components/my-water-support/MyWaterSupportEnvelopeBanner.tsx`)

```ts
export interface MyWaterSupportEnvelopeBannerProps {
  displayedSummary: EnvelopeBreakdownSummary;
  allSummary: EnvelopeBreakdownSummary;
  displayedRoomsCount: number;
  allRoomsCount: number;
  filterContextLabel: string | null; // null khi không lọc; chuỗi mô tả ngữ cảnh khi đang lọc
}
```

- Chỉ hiển thị khi `allRoomsCount > 0` (tránh rối mắt khi người dùng hoàn toàn chưa có phân công nào trong đợt thi).
- Hiển thị:
  - Tiêu đề: `Phong bì bạn sẽ cầm` + huy hiệu ngữ cảnh (`Toàn bộ đợt thi` hoặc `filterContextLabel`, ví dụ `Đang lọc: Hôm nay & Sắp tới`).
  - Tổng số phong bì đang hiển thị (`{displayedSummary.totalEnvelopes} phong bì`) + `{displayedRoomsCount} phòng • {formatCurrency(displayedSummary.totalAmount)}`.
  - Nếu đang lọc (`filterContextLabel !== null`) và khác với tổng toàn đợt: hiển thị dòng tham chiếu nhỏ `Toàn đợt: {allSummary.totalEnvelopes} phong bì ({formatCurrency(allSummary.totalAmount)})`.
  - Danh sách từng loại mệnh giá phong bì (`Phong bì loại {formatCurrency(denomination)}` → `{count} PB`, kèm `Tổng tiền loại này`).
  - Khi lọc ra `0` phòng có kinh phí: hiển thị rõ `0 phong bì` trong phạm vi bộ lọc hiện tại.

### `WaterSupportDutyCard` (`src/features/envelope-settlement/components/my-water-support/WaterSupportDutyCard.tsx`)

- Hiển thị thêm khối gọn **Kinh phí & Phong bì phòng này**:
  - Kinh phí phòng: `{formatCurrency(duty.roomPrice)}`
  - Quy đổi phong bì: `<RoomEnvelopeSplitLabel roomPrice={duty.roomPrice} />` (ví dụ `2 PB × 300.000đ`)
  - Nếu `duty.isCustomPrice`: hiển thị nhãn nhỏ `(Chuẩn: {formatCurrency(duty.defaultRoomPrice)})`
- Nếu `duty.roomPrice <= 0`: không hiển thị nhãn phong bì 0đ.
