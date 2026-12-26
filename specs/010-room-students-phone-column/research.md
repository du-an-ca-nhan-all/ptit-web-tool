# Phase 0 Research: Hiển Thị SĐT Lớp Chưa Có Lớp Trưởng & Bỏ Cột Ngày Sinh Trong Danh Sách Sinh Viên Phòng Thi

**Feature**: `010-room-students-phone-column`  
**Date**: 2026-12-26

## Research Decisions

### 1. Không cần Migration cơ sở dữ liệu

- **Decision**: Sử dụng trực tiếp trường `Student.soDienThoai` hiện có trong PostgreSQL và danh sách lớp trưởng đang hoạt động trong bảng `User` (`isActive: true`, `role` chứa `lop_truong`, liên kết tới `Student.maLop`).
- **Rationale**: Toàn bộ dữ liệu SĐT (bao gồm cả SĐT thu thập từ Job 6, Job 7, Job 8 và nhập thủ công) và dữ liệu phân công lớp trưởng đã có sẵn trong schema hiện tại.

### 2. Bảo vệ quyền riêng tư SĐT ngay tại tầng API (`GET /api/exam-records`) (FR-008, SC-002)

- **Decision**: Mở rộng `GET /api/exam-records` với query flag opt-in `includeMonitorlessPhones=true`:
  - Chỉ kích hoạt khi `includeMonitorlessPhones === 'true'` **và** người gọi đã đăng nhập với vai trò **Admin hoặc Lớp trưởng** (`checkIsAdmin(user.role) || checkIsMonitor(user.role)`).
  - Truy vấn tập mã lớp đã có lớp trưởng đang hoạt động (`isActive: true`, `role` chứa `lop_truong`, chuẩn hóa `trim().toUpperCase()`).
  - Trong `formatExamRecord`: chỉ gắn trường `soDienThoai` (đã làm sạch qua `cleanProfileString`, loại bỏ chuỗi rác `"null"`, `"N/A"`, chuỗi rỗng) cho các bản ghi sinh viên mà mã lớp chuẩn hóa **KHÔNG** nằm trong tập lớp có lớp trưởng.
  - Mọi sinh viên thuộc lớp **đã có lớp trưởng**, hoặc khi gọi API không có cờ `includeMonitorlessPhones=true`, hoặc người gọi là khách/sinh viên thường → tuyệt đối KHÔNG trả về trường `soDienThoai` trong JSON.
- **Rationale**: Bảo vệ quyền riêng tư từ gốc (server-side enforcement), không truyền dữ liệu SĐT nhạy cảm của lớp đã có lớp trưởng xuống trình duyệt và không ảnh hưởng tới các màn hình tra cứu lịch thi công khai đang dùng chung `/api/exam-records`.
- **Alternatives considered**: Trả SĐT của toàn bộ sinh viên rồi ẩn bằng CSS/UI → Vi phạm FR-008 vì SĐT thành viên lớp đã có lớp trưởng vẫn lộ trong network payload. Bị loại.

### 3. Quy tắc hiển thị cột SĐT và xóa cột Ngày sinh trên `RoomStudentsTable` (Q1 Option B, FR-001..FR-007)

- **Decision**:
  - Xóa hoàn toàn cột `Ngày sinh` (`<th>` và `<td>`) khỏi `RoomStudentsTable.tsx`.
  - Tính cờ `showPhoneColumn = isSelectedClassWithoutMonitor(selectedClass, monitorClassKeys)`:
    - Trả `false` khi `selectedClass === 'ALL'` hoặc rỗng, hoặc `monitorClassKeys.has(normalizeClassKey(selectedClass))`.
    - Trả `true` khi và chỉ khi người dùng đang lọc chọn đích danh một lớp cụ thể không có lớp trưởng (bao gồm cả nhóm lớp `Khác` chưa phân lớp).
  - Khi `showPhoneColumn === true`: hiển thị cột **SĐT** với số điện thoại giữ nguyên số `0` đầu, liên kết `tel:` gọi trực tiếp, nút sao chép nhanh kèm trạng thái "Đã chép" 2 giây, và bật tìm kiếm theo SĐT trong `filterAndSortStudents`.
  - Khi `showPhoneColumn === false`: ẩn hoàn toàn cột **SĐT** và tắt tìm kiếm theo SĐT.
- **Rationale**: Nhất quán 100% với hành vi của `ClassMonitorInfoBanner` (chỉ hiện khi chọn đích danh lớp có lớp trưởng), giữ bảng ở chế độ "Tất cả" gọn gàng không có cột trống.
