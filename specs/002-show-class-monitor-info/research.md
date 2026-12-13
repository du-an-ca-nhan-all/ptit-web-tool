# Phase 0 Research: Hiển Thị Thông Tin Lớp Trưởng Từ Mục Cơ Cấu Sinh Viên

**Feature**: `002-show-class-monitor-info`  
**Date**: 2026-12-13  
**Spec**: [spec.md](./spec.md)

## Tổng Quan Khảo Sát Mã Nguồn

Khảo sát các thành phần của màn hình `/monitor/envelope-all` (`Phân Công Nước Uống & Hỗ Trợ`):

1. **Container chính**: `src/features/envelope-settlement/components/AllMonitorsEnvelopes.tsx` — đã nhận sẵn prop `loginUsers: LoginUser[]` (được tải từ `GET /api/monitors`, gồm đầy đủ `id`, `username`, `role`, `isAdmin`, `isMonitor`, `fullName`, `phoneNumber`, `lop`).
2. **Hiển thị mục Cơ cấu sinh viên**:
   - Máy tính: `src/features/envelope-settlement/components/all-monitors-envelopes/DesktopEnvelopeTable.tsx`
   - Di động: `src/features/envelope-settlement/components/all-monitors-envelopes/MobileEnvelopeList.tsx`
   - Hiện tại cả hai đều gọi `onOpenRoomStudents(session, c.className)` khi nhấn vào nhãn một lớp.
   - Phát hiện điểm cần chuẩn hóa: `monitorClasses` trong `useAllMonitorsEnvelopes.ts` đang dùng `Set<string>` nguyên bản (`u.lop.trim()`), nên `monitorClasses.has(c.className)` phân biệt chữ hoa/thường và không `trim()` đầu vào `c.className`.
3. **Hộp thoại Danh Sách Sinh Viên Trong Phòng**:
   - `src/features/envelope-settlement/components/RoomStudentsModal.tsx` (chỉ có 1 caller duy nhất là `AllMonitorsEnvelopes.tsx`)
   - Các tệp con trong `src/features/envelope-settlement/components/room-students-modal/`: `types.ts`, `useRoomStudentsModal.ts`, `utils.ts`, `RoomStudentsToolbar.tsx`, `RoomStudentsTable.tsx`.
   - Đã hỗ trợ lọc sẵn theo `initialClassFilter` và chuyển bộ lọc lớp (`selectedClass`) ngay bên trong modal qua chip lớp ở `RoomStudentsToolbar.tsx`.

---

## Các Quyết Định Kỹ Thuật

### Decision 1: Không cần tạo API endpoint mới — tái sử dụng `loginUsers` sẵn có trên client

- **Decision**: Truyền prop tùy chọn `loginUsers?: LoginUser[]` từ `AllMonitorsEnvelopes.tsx` xuống `RoomStudentsModal.tsx`, và tra cứu danh sách lớp trưởng của lớp đang chọn ngay ở tầng client bằng hàm thuần `findMonitorsForClass(loginUsers, selectedClass)` trong `src/features/envelope-settlement/components/room-students-modal/utils.ts`.
- **Rationale**: `AllMonitorsEnvelopes` đã có sẵn `loginUsers` đầy đủ thông tin lớp trưởng (`fullName`, `username`, `lop`, `phoneNumber`, `role`, `isAdmin`, `isMonitor` từ `monitorsServerService.getMonitorsAndUsers`). Không gọi thêm mạng giúp mở thẻ thông tin lớp trưởng tức thì (0ms network latency, dễ dàng đạt `< 3s` theo `SC-002`) và giữ kiến trúc đơn giản.
- **Alternatives considered**:
  - *Gọi `GET /api/monitors?classCode=...` mỗi lần nhấn nhãn lớp*: Tạo độ trễ mạng, trạng thái loading thừa và tăng tải CSDL không cần thiết khi dữ liệu đã có sẵn trong bộ nhớ. Bị loại bỏ.

### Decision 2: Tích hợp thành phần `ClassMonitorInfoBanner` ngay trong `RoomStudentsModal` (theo Phương án A đã chốt)

- **Decision**: Tạo component mới `src/features/envelope-settlement/components/room-students-modal/ClassMonitorInfoBanner.tsx` và gắn ngay giữa `RoomStudentsToolbar` và `RoomStudentsTable` (hoặc ngay phía trên `RoomStudentsToolbar` dưới `Room Info Banner`) trong `RoomStudentsModal.tsx`. Đặt ngay dưới `RoomStudentsToolbar` và ngay phía trên `RoomStudentsTable` (hoặc giữa `Room Info Banner` và `RoomStudentsToolbar`): đặt ngay dưới `RoomStudentsToolbar` giúp người dùng thấy trực quan mối liên hệ giữa chip lớp đang chọn và thẻ thông tin lớp trưởng tương ứng, ngay phía trên bảng sinh viên của lớp đó.
- **Rationale**: Giữ nguyên kích thước tệp gọn nhẹ (< 250 dòng/file), bảo toàn 100% tính năng tìm kiếm/chép MSSV/lọc lớp hiện có của `RoomStudentsModal`, đồng thời tự động cập nhật khi người dùng đổi bộ lọc lớp trong `RoomStudentsToolbar` và tự ẩn khi chọn `'ALL'` hoặc chọn lớp chưa có lớp trưởng (thỏa mãn FR-001, FR-002, FR-008, FR-009).
- **Alternatives considered**:
  - *Viết trực tiếp JSX vào `RoomStudentsModal.tsx`*: Làm tệp `RoomStudentsModal.tsx` phình to và trộn lẫn logic sao chép SĐT cục bộ. Bị loại bỏ.

### Decision 3: Chuẩn hóa so khớp mã lớp không phân biệt chữ hoa/thường & bỏ khoảng trắng thừa

- **Decision**: Chuẩn hóa mã lớp bằng `className.trim().toUpperCase()` ở cả:
  1. Hàm `findMonitorsForClass(loginUsers, className)` trong `room-students-modal/utils.ts` (lọc tất cả user thỏa `isUserMonitor(u)` và `u.lop?.trim().toUpperCase() === normalizedClass`, khử trùng theo `username.trim().toUpperCase()`, sắp xếp ổn định theo họ tên / MSSV).
  2. Xây dựng `normalizedMonitorClasses` (`Set<string>` chứa mã lớp đã `.trim().toUpperCase()`) trong `useAllMonitorsEnvelopes.ts` (hoặc helper `hasMonitorForClass`), đồng bộ kiểm tra ở `DesktopEnvelopeTable.tsx`, `MobileEnvelopeList.tsx`, và `RoomStudentsToolbar.tsx`.
- **Rationale**: Đáp ứng FR-005 và FR-006 (lớp có nhiều lớp trưởng, lớp có khoảng trắng/hoa thường khác nhau, lớp của chính người dùng đang đăng nhập).
- **Alternatives considered**:
  - *So khớp chuỗi nguyên bản `===`*: Dễ bỏ sót lớp trưởng khi dữ liệu lớp khác hoa/thường hoặc có khoảng trắng. Bị loại bỏ.

### Decision 4: Xử lý thao tác liên hệ nhanh & trường thông tin bị thiếu

- **Decision**: Trong `ClassMonitorInfoBanner.tsx`:
  - Họ và tên: hiển thị `monitor.fullName?.trim() || 'Chưa cập nhật'` (nếu `fullName` trùng rỗng hoặc chỉ có khoảng trắng thì hiển thị `'Chưa cập nhật'`).
  - Mã sinh viên: hiển thị `monitor.username` dạng badge monospace.
  - Lớp quản lý: hiển thị `monitor.lop?.trim() || selectedClass`.
  - Vai trò: hiển thị `'👑 Quản Trị Viên & Lớp Trưởng'` nếu `isUserAdmin(monitor)` và `'🛡️ Lớp Trưởng'` nếu là lớp trưởng thường (nhất quán với `MonitorCard.tsx`).
  - Số điện thoại: khi `monitor.phoneNumber?.trim()` hợp lệ, hiển thị liên kết `tel:<số đã lọc khoảng trắng>` để gọi trực tiếp và nút sao chép nhanh qua `navigator.clipboard.writeText(...)` có phản hồi trạng thái `"Đã chép"` trong 2 giây; khi rỗng/null, hiển thị chữ nghiêng `"Chưa cập nhật"` không gắn link hay nút copy.
- **Rationale**: Thỏa mãn FR-003, FR-004, FR-007 và nhất quán về mặt ngôn ngữ thiết kế với `MonitorCard.tsx` trong hệ thống.

### Decision 5: Chỉ báo trực quan và Tooltip (FR-010)

- **Decision**:
  - Cập nhật `title` tooltip trên nút nhãn lớp tại `DesktopEnvelopeTable.tsx` và `MobileEnvelopeList.tsx`: nếu lớp có lớp trưởng (`isMonitorClass`), hiển thị `"Bấm để xem thông tin lớp trưởng và danh sách {count} sinh viên lớp {className} trong phòng"`; nếu chưa có lớp trưởng, giữ nguyên `"Bấm để xem danh sách {count} sinh viên lớp {className} trong phòng"`.
  - Trong `RoomStudentsToolbar.tsx`, hiển thị biểu tượng vương miện nhỏ (`Crown`) trên các chip lớp có lớp trưởng (truyền tập `monitorClassKeys`) để người dùng nhận biết ngay khi chuyển lọc lớp bên trong hộp thoại.
- **Rationale**: Tăng khả năng khám phá (discoverability) trên cả màn hình danh sách ngoài lẫn bên trong hộp thoại mà không làm rối bố cục hiện có.
