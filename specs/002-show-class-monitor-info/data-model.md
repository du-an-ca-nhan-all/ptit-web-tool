# Data Model: Hiển Thị Thông Tin Lớp Trưởng Từ Mục Cơ Cấu Sinh Viên

**Feature**: `002-show-class-monitor-info`  
**Date**: 2026-12-13  
**Spec**: [spec.md](./spec.md)

## Tổng Quan Tác Động Lược Đồ

- **Database Schema (`prisma/schema.prisma`)**: **Không thay đổi** — toàn bộ dữ liệu lớp trưởng đã tồn tại và được trả về sẵn qua `LoginUser[]`.
- **Client View Models**: Không cần thêm thực thể lưu trữ mới; chỉ bổ sung phép biến đổi đọc thuần (read-only projection) từ `LoginUser[]` sang danh sách lớp trưởng của lớp đang chọn (`ClassMonitorProfile[]`).

---

## Các Thực Thể & Phép Chiếu Dữ Liệu

### 1. Nguồn: `LoginUser` (từ `src/types/domain.ts`)

| Field | Type | Used For | Fallback / Normalization |
|---|---|---|---|
| `username` | `string` | Mã sinh viên lớp trưởng & khóa khử trùng lặp | `trim().toUpperCase()` khi khử trùng lặp |
| `fullName` | `string \| undefined` | Họ và tên hiển thị | `fullName?.trim() \|\| 'Chưa cập nhật'` |
| `lop` | `string \| undefined` | Mã lớp quản lý để đối chiếu & hiển thị | `lop?.trim().toUpperCase()` khi so khớp |
| `phoneNumber` | `string \| undefined` | Liên kết gọi (`tel:`) và sao chép nhanh | Nếu rỗng/null → hiển thị `'Chưa cập nhật'`, không hiển thị link/nút chép |
| `role` / `roles` / `isMonitor` | `string / string[] / boolean` | Xác định có phải lớp trưởng hay không | Kiểm tra qua hàm chuẩn `isUserMonitor(user)` |
| `isAdmin` / `role` / `roles` | `boolean / string / string[]` | Xác định nhãn vai trò hiển thị | Kiểm tra qua hàm chuẩn `isUserAdmin(user)` |

---

### 2. Phép chiếu: `findMonitorsForClass(loginUsers, selectedClass)`

- **Input**:
  - `loginUsers: LoginUser[]` (mặc định `[]`)
  - `selectedClass: string` (mã lớp đang lọc trong hộp thoại, hoặc `'ALL'`)
- **Output**: `LoginUser[]` — danh sách lớp trưởng hợp lệ của lớp `selectedClass`.
- **Quy tắc lọc & chuẩn hóa**:
  1. Nếu `!selectedClass` hoặc `selectedClass.trim().toUpperCase() === 'ALL'` → trả về `[]`.
  2. Chuẩn hóa `targetClass = selectedClass.trim().toUpperCase()`.
  3. Lọc các phần tử `u` thỏa đồng thời:
     - `isUserMonitor(u) === true`
     - `Boolean(u.lop && u.lop.trim().toUpperCase() === targetClass)`
  4. Khử trùng lặp theo `u.username.trim().toUpperCase()`.
  5. Sắp xếp ổn định theo `fullName || username` (`localeCompare(..., 'vi')`).

---

### 3. Chuẩn hóa tập lớp có lớp trưởng: `monitorClassKeys: Set<string>`

- Được tạo bằng cách duyệt `loginUsers`, với mỗi `u` thỏa `isUserMonitor(u)` và `u.lop?.trim()`, thêm `u.lop.trim().toUpperCase()` vào `Set<string>`.
- Dùng thống nhất tại:
  - `DesktopEnvelopeTable.tsx` (tô màu nhãn lớp & tooltip)
  - `MobileEnvelopeList.tsx` (tô màu nhãn lớp & tooltip)
  - `RoomStudentsToolbar.tsx` (hiển thị chỉ báo lớp có lớp trưởng trên chip lọc lớp)
  - `useAllMonitorsEnvelopes.ts` (khi lọc `monitoredClassesInRoom` cho logic lớp phụ trách)

---

### 4. Trạng Thái Giao Diện (State Transitions trong `RoomStudentsModal`)

| Trigger | `selectedClass` | `selectedClassMonitors` | `ClassMonitorInfoBanner` Visibility |
|---|---|---|---|
| Mở modal từ nút "Xem DS sinh viên" (toàn phòng) | `'ALL'` | `[]` | Ẩn |
| Nhấn nhãn lớp có lớp trưởng ở "Cơ cấu sinh viên" | `<className>` | `[monitor1, ...]` (≥ 1) | **Hiển thị** danh sách lớp trưởng của `<className>` |
| Nhấn nhãn lớp chưa có lớp trưởng ở "Cơ cấu sinh viên" | `<className>` | `[]` | Ẩn |
| Trong modal, nhấn chip lọc sang lớp khác có lớp trưởng | `<otherClass>` | `[monitorA, ...]` (≥ 1) | **Cập nhật tức thì** sang lớp trưởng của `<otherClass>` |
| Trong modal, nhấn chip lọc đang chọn (toggle) hoặc nhấn "Tất cả" | `'ALL'` | `[]` | Ẩn |
| Đóng modal (`isOpen = false`) | Reset khi mở lại | Reset `copiedPhone` về `null` | Ẩn |
