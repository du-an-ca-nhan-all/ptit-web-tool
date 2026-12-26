# Interface Contracts: API Lấy SĐT Thành Viên Lớp Chưa Có Lớp Trưởng Cho Phòng Thi

**Feature**: `010-room-students-phone-column`  
**Date**: 2026-12-26

## `GET /api/exam-records`

Mở rộng tương thích ngược với tham số truy vấn tùy chọn mới:

- **Query param mới**: `includeMonitorlessPhones=true` (mặc định `false`).
- **Xác thực & phân quyền (FR-008, Q2)**:
  - Khi `includeMonitorlessPhones=true`, server kiểm tra phiên đăng nhập (`getCurrentUserFromCookie()` hoặc `Authorization: Bearer ...`).
  - Chỉ khi `checkIsAdmin(user.role) || checkIsMonitor(user.role)` thì server mới truy vấn tập lớp đã có lớp trưởng đang hoạt động và bổ sung trường `soDienThoai` cho các sinh viên thuộc lớp **chưa có lớp trưởng**.
  - Nếu chưa đăng nhập hoặc là sinh viên thường (không phải Admin/Lớp trưởng) → bỏ qua cờ này, không trả về `soDienThoai` cho bất kỳ dòng nào.
- **Định dạng bản ghi trả về trong `records[]`**:
  - Sinh viên thuộc lớp **chưa có lớp trưởng** (khi đủ quyền & có cờ `includeMonitorlessPhones=true`):
    - Có SĐT hợp lệ: `"soDienThoai": "0912345678"` (giữ nguyên số `0` đầu, đã cắt khoảng trắng thừa).
    - Thiếu SĐT hoặc giá trị rác (`"null"`, `"N/A"`, `""`): `"soDienThoai": null`.
  - Sinh viên thuộc lớp **đã có lớp trưởng**:
    - Không có thuộc tính `soDienThoai` trong JSON trả về (bảo đảm 0% rò rỉ SĐT).
