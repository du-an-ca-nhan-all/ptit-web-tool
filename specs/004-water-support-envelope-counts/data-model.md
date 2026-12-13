# Data Model: Hiển Thị Thống Kê Số Lượng & Loại Phong Bì Tại Màn Hình Hỗ Trợ Nước Uống

**Feature**: `004-water-support-envelope-counts`  
**Date**: 2026-12-13  
**Spec**: [spec.md](./spec.md)

## Tổng Quan Tác Động Lược Đồ

- **Database Schema (`prisma/schema.prisma`)**: **Không thay đổi** — sử dụng trực tiếp các bảng hiện có `RoomEnvelopeConfirmation`, `ExamRoom` và `GlobalConfig` (`key = 'pricing_config'`).

---

## Các Thực Thể & Trường Bổ Sung

### 1. Mở rộng `WaterSupportDutyItem` (`src/features/envelope-settlement/components/my-water-support/types.ts`)

Bổ sung 3 trường định giá phòng trả về từ `GET /api/envelope-assignments/my-duties`:

| Field | Type | Constraints | Description |
|---|---|---|---|
| `roomPrice` | `number` | `>= 0` | Kinh phí thực tế của phòng thi (VNĐ), tính theo thứ tự ưu tiên: `ExamRoom.customPrice` → `RoomEnvelopeConfirmation.customPrice` → `defaultRoomPrice` |
| `defaultRoomPrice` | `number` | `>= 0` | Kinh phí chuẩn theo cấu hình chung (`pricing_config`: phòng thường / tiếng Anh vấn đáp) |
| `isCustomPrice` | `boolean` | `roomPrice !== defaultRoomPrice` | Đánh dấu phòng đang dùng mức kinh phí tùy chỉnh riêng |

### 2. Dẫn xuất Thống Kê Phong Bì Cá Nhân (tái sử dụng từ feature `003`)

- `allDutiesEnvelopeSummary: EnvelopeBreakdownSummary` = `computeEnvelopeBreakdownFromRooms(duties)`
- `displayedEnvelopeSummary: EnvelopeBreakdownSummary` = `computeEnvelopeBreakdownFromRooms(filteredDuties)`
- Bất biến bảo toàn:
  - Mọi `duty` có `roomPrice > 0` sinh đúng `2` phong bì (`computeRoomEnvelopeSplit(duty.roomPrice)`).
  - Mọi `duty` có `roomPrice <= 0` sinh `0` phong bì.
  - `displayedEnvelopeSummary.totalEnvelopes === filteredDuties.filter(d => d.roomPrice > 0).length * 2`.
  - `displayedEnvelopeSummary.buckets.reduce((s, b) => s + b.count * b.denomination, 0) === displayedEnvelopeSummary.totalAmount`.
