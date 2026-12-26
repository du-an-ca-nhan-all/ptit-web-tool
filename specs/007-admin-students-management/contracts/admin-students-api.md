# API & UI Interface Contracts: Admin Students Management

**Feature**: `007-admin-students-management`  
**Date**: 2026-12-26

> Mọi endpoint dưới `/api/admin/students/**` bắt buộc xác thực người dùng và kiểm tra quyền Quản trị viên (`checkIsAdmin(role)` hoặc `isAdmin`). Trả `401 Unauthorized` nếu chưa đăng nhập và `403 Forbidden` nếu không phải Quản trị viên.

## 1. `GET /api/admin/students`

Truy vấn danh sách sinh viên quản trị (phân trang, lọc đa chiều, sắp xếp) cùng thống kê tổng hợp.

- **Query Parameters**: Toàn bộ các tham số lọc & sắp xếp trong `data-model.md#3`, bổ sung:
  - `batchCode` (optional): mã đợt thi để tính `examCount` (mặc định đợt thi `isActive` mới nhất).
  - `includeFilteredStats` (`'true' | 'false'`, mặc định `'true'` khi có ít nhất 1 bộ lọc đang bật).
- **Response `200 OK`**:
```json
{
  "success": true,
  "activeBatchCode": "20252_TX",
  "students": [ /* AdminStudentRow[] */ ],
  "classes": [ { "classCode": "D25TXCN11-K", "count": 42 } ],
  "globalStats": { /* AdminStudentsStats */ },
  "filteredStats": { /* AdminStudentsStats | null */ },
  "hasActiveFilters": true,
  "pagination": { "page": 1, "limit": 50, "total": 124, "totalPages": 3 }
}
```

## 2. `POST /api/admin/students`

Thêm mới hồ sơ sinh viên thủ công (tùy chọn khởi tạo kèm tài khoản đăng nhập).

- **Request Body**:
```json
{
  "maSV": "B25TXCN001",
  "hoLot": "Nguyễn Văn",
  "ten": "An",
  "hoTen": "Nguyễn Văn An",
  "gioiTinh": "Nam",
  "ngaySinh": "01/01/2000",
  "noiSinh": "Hà Nội",
  "quocTich": "Việt Nam",
  "soCMND": "001200012345",
  "maLop": "D25TXCN11-K",
  "trangThai": "DANG_HOC",
  "soDienThoai": "0912345678",
  "email1": "an.nv@example.com",
  "email2": null,
  "ghiChu": "Tạo thủ công bởi Admin",
  "createAccount": true,
  "role": "sinh_vien",
  "initialPassword": "OptionalPassword123"
}
```
- **Responses**:
  - `201 Created`: `{ "success": true, "message": "...", "student": AdminStudentRow }`
  - `400 Bad Request`: Lỗi validate (`fieldErrors`)
  - `409 Conflict`: Mã sinh viên đã tồn tại
- **Audit**: Ghi `ActivityLog` với `action: 'CREATE_STUDENT'`, `targetType: 'STUDENT'`, `targetId: maSV`.

## 3. `GET /api/admin/students/[maSV]`

Lấy toàn bộ **Hồ sơ 360°** của một sinh viên, bao gồm `deleteGuard` và 20 nhật ký hoạt động gần nhất.

- **Response `200 OK`**: `{ "success": true, "detail": AdminStudentDetail }`
- **Response `404 Not Found`**: Không tìm thấy hồ sơ sinh viên.

## 4. `PATCH /api/admin/students/[maSV]`

Cập nhật hồ sơ sinh viên và/hoặc thực hiện thao tác quản trị tài khoản (tạo tài khoản, khóa/mở khóa, phân quyền).

- **Request Body**:
  - Chế độ cập nhật hồ sơ (`mode: 'PROFILE'`): các trường `hoLot`, `ten`, `hoTen`, `gioiTinh`, `ngaySinh`, `noiSinh`, `quocTich`, `soCMND`, `maLop`, `trangThai`, `soDienThoai`, `email1`, `email2`, `ghiChu`.
  - Chế độ quản trị tài khoản (`mode: 'ACCOUNT'`):
    - `action: 'CREATE_ACCOUNT' | 'LOCK' | 'UNLOCK' | 'UPDATE_ROLE'`
    - `roles?: ('sinh_vien' | 'lop_truong' | 'admin')[]` (khi `UPDATE_ROLE` hoặc `CREATE_ACCOUNT`)
- **Responses**:
  - `200 OK`: `{ "success": true, "message": "...", "student": AdminStudentRow }`
  - `400 Bad Request`: Dữ liệu không hợp lệ hoặc vi phạm tự khóa / tự gỡ quyền Admin
  - `404 Not Found`: Không tìm thấy sinh viên/tài khoản
- **Audit**: Ghi `ActivityLog` tương ứng (`UPDATE_STUDENT_INFO`, `ADMIN_CREATE_ACCOUNT`, `ADMIN_LOCK_ACCOUNT`, `ADMIN_UNLOCK_ACCOUNT`, `ADMIN_UPDATE_USER_ROLE`).

## 5. `DELETE /api/admin/students/[maSV]`

Xóa vĩnh viễn hồ sơ sinh viên kèm toàn bộ dữ liệu cá nhân đi kèm khi vượt qua kiểm tra bảo vệ.

- **Request Body**: `{ "confirmMaSV": "B25TXCN001" }`
- **Responses**:
  - `200 OK`: `{ "success": true, "message": "...", "deletedSummary": { ... } }`
  - `400 Bad Request`: `confirmMaSV` không khớp hoặc tự xóa tài khoản bản thân
  - `409 Conflict`: Bị chặn vì đang có dữ liệu lịch thi hoặc phân công/đối soát phong bì (`deleteGuard` kèm lý do & số lượng)
  - `404 Not Found`: Không tìm thấy sinh viên
- **Audit**: Ghi `ActivityLog` với `action: 'DELETE_STUDENT'`, `targetType: 'STUDENT'`, `targetId: maSV`.

## 6. `POST /api/admin/students/[maSV]/sync`

Thực thi đồng bộ trực tiếp các mục cổng trường đã chọn cho một sinh viên.

- **Request Body**:
```json
{
  "targets": ["PROFILE", "TIMETABLE", "GRADES_QLDT", "GRADES_SLINK", "LMS"]
}
```
- **Response `200 OK`**:
```json
{
  "success": true,
  "maSV": "B25TXCN001",
  "results": [
    { "target": "PROFILE", "label": "Hồ sơ cá nhân (QLHT)", "status": "SUCCESS", "message": "Đã cập nhật hồ sơ từ QLHT", "durationMs": 820 },
    { "target": "LMS", "label": "Khóa học trực tuyến (LMS)", "status": "ERROR", "message": "Chưa liên kết tài khoản LMS", "durationMs": 12 }
  ]
}
```
- **Audit**: Ghi `ActivityLog` với `action: 'ADMIN_SYNC_STUDENT_DATA'`, `targetType: 'STUDENT'`, `targetId: maSV`.

## 7. `GET /api/admin/students/export`

Xuất toàn bộ sinh viên khớp bộ lọc & sắp xếp hiện tại ra tệp Excel `.xlsx` đầy đủ tất cả các cột quản trị.

- **Query Parameters**: Tương tự `GET /api/admin/students` (bỏ qua `page`, `limit`).
- **Response `200 OK`**:
  - `Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`
  - `Content-Disposition: attachment; filename="danh-sach-sinh-vien-admin-YYYYMMDD-HHmmss.xlsx"`
  - Nội dung nhị phân `.xlsx` chuẩn OOXML, tất cả cột chuỗi (bảo toàn số 0 đầu cho SĐT & CMND/CCCD, hỗ trợ đầy đủ tiếng Việt), tuyệt đối không chứa mật khẩu hay token bí mật.
- **Audit**: Ghi `ActivityLog` với `action: 'ADMIN_EXPORT_STUDENTS'`, `targetType: 'STUDENT'`.
