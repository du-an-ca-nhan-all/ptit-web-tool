# UI & Component Contracts: Hiển Thị Thông Tin Lớp Trưởng Từ Mục Cơ Cấu Sinh Viên

**Feature**: `002-show-class-monitor-info`  
**Date**: 2026-12-13  
**Spec**: [spec.md](./spec.md)

## 1. API Contracts

- **Không thay đổi HTTP API**. Tính năng tái sử dụng hoàn toàn dữ liệu `loginUsers` hiện có từ `GET /api/monitors` trên màn hình `/monitor/envelope-all`.

---

## 2. Component Prop Contracts

### `RoomStudentsModalProps` (`src/features/envelope-settlement/components/room-students-modal/types.ts`)

```ts
export interface RoomStudentsModalProps {
  isOpen: boolean;
  onClose: () => void;
  session: ExamSession | null;
  records?: ExamRecord[];
  loginUsers?: LoginUser[];
  userClass?: string;
  initialClassFilter?: string;
}
```

- `loginUsers` là prop tùy chọn (mặc định `[]`) để giữ tương thích ngược nếu `RoomStudentsModal` được gọi ở nơi khác.
- `AllMonitorsEnvelopes.tsx` truyền `loginUsers={loginUsers}` xuống `RoomStudentsModal`.

### `ClassMonitorInfoBannerProps` (`src/features/envelope-settlement/components/room-students-modal/ClassMonitorInfoBanner.tsx`)

```ts
export interface ClassMonitorInfoBannerProps {
  className: string;
  monitors: LoginUser[];
}
```

**Hợp đồng hiển thị**:
- Nếu `monitors.length === 0` hoặc `!className` hoặc `className === 'ALL'` → trả về `null`.
- Hiển thị tiêu đề `Thông tin lớp trưởng lớp {className}` (kèm huy hiệu `{monitors.length} lớp trưởng` nếu có từ 2 người trở lên).
- Với mỗi `monitor` trong `monitors`:
  - **Họ và tên**: `monitor.fullName?.trim() || 'Chưa cập nhật'`
  - **Mã sinh viên**: `monitor.username`
  - **Lớp quản lý**: `monitor.lop?.trim() || className`
  - **Vai trò**: `isUserAdmin(monitor)` → `Quản Trị Viên & Lớp Trưởng`, ngược lại → `Lớp Trưởng`
  - **Số điện thoại**:
    - Nếu `monitor.phoneNumber?.trim()` có giá trị: hiển thị link `tel:<cleanPhone>` + nút sao chép nhanh (đổi trạng thái `"Đã chép"` trong 2 giây sau khi nhấn).
    - Nếu thiếu/rỗng: hiển thị `"Chưa cập nhật"` (không render thẻ `<a>` hay nút sao chép).
- Responsive: hiển thị gọn gàng trên màn hình desktop và xếp dọc an toàn trên màn hình mobile, không gây tràn ngang.

### `RoomStudentsToolbarProps` (`src/features/envelope-settlement/components/room-students-modal/RoomStudentsToolbar.tsx`)

- Bổ sung prop tùy chọn `monitorClassKeys?: Set<string>` để hiển thị biểu tượng vương miện nhỏ trên chip lọc lớp đã có lớp trưởng.

### `DesktopEnvelopeTable` & `MobileEnvelopeList`

- Kiểm tra lớp có lớp trưởng bằng chuẩn hóa không phân biệt hoa/thường và khoảng trắng thừa (`monitorClasses.has(c.className.trim().toUpperCase())`).
- Cập nhật `title` trên nút lớp trong mục **Cơ cấu sinh viên**:
  - Khi lớp có lớp trưởng: `"Bấm để xem thông tin lớp trưởng và danh sách {c.count} sinh viên lớp {c.className} trong phòng"`.
  - Khi lớp chưa có lớp trưởng: giữ nguyên `"Bấm để xem danh sách {c.count} sinh viên lớp {c.className} trong phòng"`.
