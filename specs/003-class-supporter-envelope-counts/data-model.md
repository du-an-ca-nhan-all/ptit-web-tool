# Data Model: Thống Kê Số Lượng & Loại Phong Bì Cần Giao Cho Từng Người Hỗ Trợ Lớp

**Feature**: `003-class-supporter-envelope-counts`  
**Date**: 2026-12-13  
**Spec**: [spec.md](./spec.md)

## Tổng Quan Tác Động Lược Đồ

- **Database Schema (`prisma/schema.prisma`)**: **Không thay đổi** — toàn bộ dữ liệu thống kê phong bì được dẫn xuất thuần trên client từ `WaterSupporterItem.rooms[].roomPrice` đã tính sẵn theo cấu hình kinh phí thực tế.

---

## Các Thực Thể Dẫn Xuất (Derived View Models)

### 1. `EnvelopeDenominationBucket`

Biểu diễn một loại phong bì theo mệnh giá.

| Field | Type | Constraints | Description |
|---|---|---|---|
| `denomination` | `number` | Số nguyên dương (`> 0`) | Mệnh giá của 1 phong bì (VNĐ), ví dụ `300000`, `1000000` |
| `count` | `number` | Số nguyên dương (`>= 1`) | Tổng số phong bì thuộc mệnh giá này |
| `totalAmount` | `number` | `denomination * count` | Tổng giá trị tiền mặt của nhóm mệnh giá này |

### 2. `EnvelopeBreakdownSummary`

Kết quả thống kê phong bì cho một người hỗ trợ, một danh sách người hỗ trợ (sau lọc), hoặc toàn bộ lớp.

| Field | Type | Constraints | Description |
|---|---|---|---|
| `totalEnvelopes` | `number` | `>= 0` (`= sum(buckets.count)`) | Tổng số phong bì cần cầm / cần chuẩn bị |
| `totalAmount` | `number` | `>= 0` (`= sum(buckets.totalAmount)`) | Tổng giá trị tiền mặt quy đổi từ các phong bì |
| `buckets` | `EnvelopeDenominationBucket[]` | Sắp xếp theo `denomination` giảm dần | Danh sách gộp các loại phong bì theo mệnh giá |

---

## Quy Tắc Tính Toán & Bất Biến (Invariants)

1. **Quy tắc từng phòng (`computeRoomEnvelopeSplit(roomPrice)`)**:
   - `roomPrice <= 0` hoặc `!Number.isFinite(roomPrice)` → `[]` (`0` phong bì).
   - `roomPrice > 0` và chẵn (`Math.round(roomPrice) % 2 === 0`) → `[{ denomination: rounded / 2, count: 2, totalAmount: rounded }]`.
   - `roomPrice > 0` và lẻ (`rounded % 2 !== 0`) → `[{ denomination: Math.ceil(rounded / 2), count: 1, ... }, { denomination: Math.floor(rounded / 2), count: 1, ... }]`.
2. **Bất biến bảo toàn tổng tiền**:
   - Với mọi tập phòng có `roomPrice > 0`:
     - `summary.totalEnvelopes === validRooms.length * 2`
     - `summary.totalAmount === sum(validRooms.roomPrice)`
     - `summary.buckets.reduce((s, b) => s + b.count * b.denomination, 0) === summary.totalAmount`
3. **Tính cộng gộp (Additivity)**:
   - Thống kê ở dòng tổng cộng (`displayedEnvelopeSummary`) luôn bằng tổng cộng từng mệnh giá của tất cả các `supporter` đang hiển thị (`displayedSupporters`).
   - Thống kê ở banner toàn lớp (`classEnvelopeSummary`) luôn bằng tổng cộng từng mệnh giá của tất cả `classSupporters` (không bị thay đổi bởi bộ lọc tìm kiếm/vai trò).
