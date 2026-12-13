# UI & Component Contracts: Thống Kê Số Lượng & Loại Phong Bì Cần Giao Cho Từng Người Hỗ Trợ Lớp

**Feature**: `003-class-supporter-envelope-counts`  
**Date**: 2026-12-13  
**Spec**: [spec.md](./spec.md)

## 1. API Contracts

- **Không thay đổi HTTP API**. Tính năng dùng dữ liệu phòng đã nhận và mức kinh phí hiện có trong `MyClassWaterSummary.tsx` (tự động phản ứng theo `pricingVersion` và `envelopeAssignments`).

---

## 2. Pure Calculation Module Contract

**File**: `src/features/envelope-settlement/components/water-supporters-summary/envelopeCountCalc.ts`

```ts
export const ENVELOPES_PER_ROOM = 2;

export function computeRoomEnvelopeSplit(roomPrice: number): EnvelopeDenominationBucket[];
export function computeEnvelopeBreakdownFromRooms(
  rooms: Array<{ roomPrice: number }>
): EnvelopeBreakdownSummary;
export function computeEnvelopeBreakdownFromSupporters(
  supporters: Array<{ rooms: Array<{ roomPrice: number }> }>
): EnvelopeBreakdownSummary;
```

---

## 3. UI Component Contracts

### `MyClassEnvelopeSummaryBanner` (`src/features/envelope-settlement/components/water-supporters-summary/MyClassEnvelopeSummaryBanner.tsx`)

```ts
export interface MyClassEnvelopeSummaryBannerProps {
  classNameLabel: string;
  summary: EnvelopeBreakdownSummary;
  totalClaimedRooms: number;
}
```

- Hiển thị ngay dưới `MyClassCostCards` trên màn hình `monitor/my-class-supporters`.
- Luôn hiển thị tiêu đề rõ ràng (`Thống kê phong bì cần chuẩn bị lớp {classNameLabel}`), ghi chú quy tắc (`Mỗi phòng 2 phong bì chia đều cho 2 người`), tổng số phong bì (`{summary.totalEnvelopes} phong bì`), và danh sách từng loại mệnh giá kèm số lượng + thành tiền (`{bucket.count} PB loại {formatCurrency(bucket.denomination)}` — tổng `{formatCurrency(bucket.totalAmount)}`).
- Khi `summary.totalEnvelopes === 0`: hiển thị rõ `0 phong bì` và thông điệp ngắn gọn chưa có phòng nhận hỗ trợ có kinh phí.

### `EnvelopeBreakdownBadges` (`src/features/envelope-settlement/components/water-supporters-summary/EnvelopeBreakdownBadges.tsx`)

```ts
export interface EnvelopeBreakdownBadgesProps {
  summary: EnvelopeBreakdownSummary;
  align?: 'left' | 'right';
  emptyLabel?: string;
}
```

- Hiển thị gọn gàng tổng số phong bì (`{totalEnvelopes} PB`) và từng huy hiệu loại mệnh giá (`{count} × {formatCurrency(denomination)}`), tự động xuống dòng (`flex-wrap`) không tràn ngang.
- Khi `totalEnvelopes === 0`: hiển thị `0 PB` (hoặc `emptyLabel`).

### `SupportersTable` (`src/features/envelope-settlement/components/water-supporters-summary/SupportersTable.tsx`)

- Thêm prop tùy chọn `showEnvelopeBreakdown?: boolean` (mặc định `false`).
- Khi `showEnvelopeBreakdown === true`:
  - Thêm cột **"Phong bì cần đưa"** giữa cột `Số phòng nhận` và cột `Tiền hỗ trợ cầm`.
  - Ô của từng người hiển thị `EnvelopeBreakdownBadges` (tổng số PB + chi tiết từng mệnh giá cần đưa cho người đó).
  - Hàng mở rộng chi tiết dùng `colSpan={7}` (thay vì `6`), và mỗi phòng hiển thị thêm nhãn quy đổi phong bì (ví dụ `2 PB × 300.000đ`) ngay dưới kinh phí phòng; tiêu đề khung chi tiết bổ sung số phong bì (`{totalRooms} phòng • {totalEnvelopes} PB • {formatCurrency(totalAmount)}`).
  - Dòng `<tfoot>` hiển thị tổng số phong bì và cơ cấu loại phong bì của danh sách đang hiển thị (`displayedSupporters`).

### `SupportersMobileList` (`src/features/envelope-settlement/components/water-supporters-summary/SupportersMobileList.tsx`)

- Thêm prop tùy chọn `showEnvelopeBreakdown?: boolean` (mặc định `false`).
- Khi `showEnvelopeBreakdown === true`:
  - Mỗi thẻ người nhận hỗ trợ hiển thị rõ khối **"Phong bì cần đưa"** gồm tổng số PB và các huy hiệu `{count} × {formatCurrency(denomination)}`.
  - Trong danh sách phòng khi mở rộng: hiển thị nhãn `2 PB × {formatCurrency(denomination)}` cạnh kinh phí phòng.
  - Trong khối tổng cộng cuối danh sách di động: hiển thị tổng số phong bì và cơ cấu từng loại phong bì theo danh sách đang hiển thị.
