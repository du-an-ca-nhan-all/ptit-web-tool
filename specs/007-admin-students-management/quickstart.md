# Quickstart Validation Guide: Màn Hình Quản Lý Toàn Bộ Sinh Viên (Quản Trị Viên)

**Feature**: `007-admin-students-management`  
**Date**: 2026-12-26

## Prerequisites

- Node.js 22+ và PostgreSQL đang hoạt động theo cấu hình `.env`.
- Đã cài đặt dependencies (`npm install`) và có tài khoản Quản trị viên (`admin`) cùng ít nhất 1 tài khoản Sinh viên thường (`sinh_vien`).

## Automated Verification Commands

```bash
# 1. Kiểm tra kiểu TypeScript (lint)
npm run lint

# 2. Chạy unit tests cho bộ xuất Excel OOXML, bộ xây dựng truy vấn lọc/sắp xếp và rào chắn an toàn
npx tsx --test tests/admin-students/*.test.ts

# 3. Kiểm tra build production toàn ứng dụng
npm run build
```

## End-to-End Manual Validation Scenarios

1. **Phân quyền & Tách biệt màn hình (FR-001, FR-002, SC-005)**
   - Đăng nhập tài khoản **Sinh viên** hoặc **Lớp trưởng**: xác nhận không thấy mục **Quản Lý Sinh Viên** dưới khu vực Quản Trị Viên; truy cập trực tiếp `/admin/students` và gọi `/api/admin/students` bị từ chối (`403`) và điều hướng an toàn.
   - Đăng nhập tài khoản **Quản trị viên**: xác nhận mục **Toàn Bộ Sinh Viên** cũ ở khu vực **Sinh Viên & Tra Cứu** vẫn hoạt động nguyên vẹn; mở mục **Quản Lý Sinh Viên** mới dưới khu vực **Quản Trị Viên** (`/admin/students`).

2. **Thống kê tổng quan & Chuyển đổi Toàn hệ thống ↔ Theo bộ lọc (FR-003, FR-004, SC-001, SC-003)**
   - Xác nhận hiển thị đầy đủ 5 nhóm thống kê (Tổng quan & Học vụ, Tài khoản hệ thống, Độ đầy đủ liên hệ, Cổng trường & Telegram, Học tập & Thi cử) khớp dữ liệu toàn hệ thống.
   - Nhấn trực tiếp một thẻ thống kê (ví dụ "Thiếu SĐT" hoặc "Chưa có tài khoản") → danh sách tự lọc đúng nhóm đó.
   - Chọn lọc theo một lớp cụ thể và bấm chuyển chế độ thống kê sang **Theo bộ lọc hiện tại** → số liệu cập nhật theo lớp đang chọn, sau đó chuyển về **Toàn hệ thống**.

3. **Bảng chuyên sâu, Nhóm cột & Hồ sơ 360° (FR-005, FR-006, FR-007)**
   - Xác nhận hiển thị trực tiếp đầy đủ số CMND/CCCD, SĐT, email 1/2, tài khoản, 3 cổng ngoài, Telegram, GPA, LMS, môn thi.
   - Chuyển đổi qua các nhóm cột cài sẵn và bật/tắt từng cột tùy chọn.
   - Nhấn vào một sinh viên để mở khung **Hồ sơ 360°**, đối chiếu thông tin cá nhân, chi tiết cổng ngoài (kèm thông báo lỗi nếu có), Telegram, học tập, lịch thi và 20 nhật ký hoạt động gần nhất.

4. **Bộ lọc đa chiều & Sắp xếp (FR-008, FR-009, FR-010, SC-002)**
   - Tìm kiếm bằng SĐT, email, CMND/CCCD và ghi chú.
   - Kết hợp đồng thời 3–4 bộ lọc (Lớp + Đang học + Thiếu SĐT + Đã có tài khoản), kiểm tra nhãn bộ lọc đang bật, đổi tiêu chí sắp xếp (Lần đăng nhập gần nhất, GPA, Tên), rồi bấm **Xóa tất cả bộ lọc**.

5. **Thao tác quản trị, Đồng bộ trực tiếp & Xóa vĩnh viễn an toàn (FR-011, FR-012, FR-013, FR-014, SC-004)**
   - Thêm mới 1 sinh viên kiểm thử (không có lịch thi/đối soát), chỉnh sửa hồ sơ, tạo tài khoản/đặt lại mật khẩu, khóa rồi mở khóa tài khoản, đổi vai trò.
   - Thử tự khóa, tự gỡ quyền Admin hoặc tự xóa trên chính tài khoản Admin đang đăng nhập → hệ thống chặn rõ ràng.
   - Bấm **Đồng bộ cổng trường** trên một sinh viên đã liên kết QLDTTX/LMS → hộp thoại cho chọn từng mục, chạy trực tiếp và báo kết quả thành công/lỗi từng mục.
   - Thử xóa 1 sinh viên đang có lịch thi hoặc dữ liệu đối soát phong bì → hệ thống hiển thị cảnh báo số lượng và chặn xóa.
   - Xóa sinh viên kiểm thử vừa tạo bằng cách nhập chính xác Mã SV → xóa thành công, thống kê giảm đi 1, mở **Nhật Ký Hoạt Động** thấy đầy đủ dấu vết các thao tác.

6. **Xuất tệp Excel `.xlsx` (FR-015)**
   - Áp dụng bộ lọc và ẩn bớt một vài cột trên bảng, bấm **Xuất Excel (.xlsx)**.
   - Mở tệp `.xlsx` trên Excel/Numbers/LibreOffice: xác nhận có đầy đủ tất cả sinh viên khớp bộ lọc, đầy đủ tất cả cột quản trị, SĐT và CMND/CCCD giữ nguyên số 0 đầu, tiếng Việt có dấu chuẩn và không có cột mật khẩu/token.
