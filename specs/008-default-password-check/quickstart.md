# Quickstart & Verification Guide: Job 8 Kiểm Tra Mật Khẩu Mặc Định QLDTTX & `/admin/students`

**Feature**: `008-default-password-check`  
**Date**: 2026-12-26

## 1. Điều kiện tiên quyết & Áp dụng Migration

```bash
# Sinh Prisma Client mới sau khi cập nhật schema
npx prisma generate

# Áp dụng migration PostgreSQL (khi DB đang chạy)
npm run db:migrate:deploy
```

## 2. Chạy kiểm thử tự động & kiểm tra tĩnh

```bash
# 1. Unit & contract tests chuyên biệt cho Job 8 & tích hợp /admin/students
npx tsx --test tests/default-password-check/defaultPasswordCheck.test.ts

# 2. Chạy toàn bộ test hiện có để đảm bảo không hồi quy
npx tsx --test tests/admin-students/adminStudentsQueryAndGuards.test.ts tests/admin-students/xlsxExport.test.ts scripts/verify-classmate-contacts-sync.test.ts

# 3. Kiểm tra kiểu TypeScript (lint)
npm run lint

# 4. Kiểm tra build production Next.js
npm run build
```

## 3. Kịch bản kiểm chứng End-to-End (Thủ công)

1. **Cấu hình lịch chạy Job 8 (50 ngày/lần)**:
   - Đăng nhập bằng tài khoản Quản trị viên → mở mục **Hàng đợi Đồng bộ Global**.
   - Mở **Cài Đặt Lịch** → xác nhận thấy **Job 8: Kiểm Tra Mật Khẩu Mặc Định QLDTTX** với mặc định Bật, giờ chạy `03:00`, chu kỳ `50` ngày/lần.
   - Đổi giờ hoặc số ngày chu kỳ, bấm Lưu và tải lại trang để xác nhận lưu bền vững.
2. **Kích hoạt thủ công & theo dõi đợt chạy Job 8**:
   - Trên khu vực thẻ kích hoạt nhanh, xác nhận thẻ **Job 8: MK Mặc Định QLDTTX** hiển thị cạnh **Job 7: SĐT & Email TKB** (và không chạy khi bấm **Đồng bộ Tất cả**).
   - Chạy chế độ mặc định: xác nhận chỉ xếp hàng sinh viên chưa có tài khoản hệ thống (bỏ qua SV đã có tài khoản hệ thống và SV đã ở trạng thái `Đã đổi mật khẩu`, tự kiểm tra lại nhóm `Đang dùng MK mặc định`, `Chưa kiểm tra`, `Lỗi kiểm tra`).
   - Bật tùy chọn **Kiểm tra lại toàn bộ** và chạy: xác nhận rà soát lại toàn bộ sinh viên chưa có tài khoản hệ thống có ngày sinh hợp lệ.
   - Xác nhận thanh tổng kết đợt chạy hiển thị đủ: Đang dùng MK mặc định, Đã đổi MK, Bổ sung hồ sơ, Bỏ qua, Lỗi.
3. **Hiển thị, lọc, kiểm tra đơn lẻ & xuất Excel trên `/admin/students`**:
   - Mở `/admin/students` → xác nhận thẻ thống kê hiển thị số lượng **Đang dùng MK mặc định**, **Đã đổi mật khẩu**, **Chưa kiểm tra** (hoạt động đúng cả khi bật "Theo bộ lọc hiện tại").
   - Bấm trực tiếp vào chỉ số **Đang dùng MK mặc định** → bảng lọc đúng danh sách tương ứng và hiện nhãn lọc đang bật.
   - Kiểm tra cột **MK Mặc Định QLDTTX** trên bảng và khung **Hồ sơ 360°** hiển thị đúng trạng thái + thời điểm kiểm tra.
   - Kiểm tra nút **Kiểm tra MK mặc định** đơn lẻ: bật cho SV chưa có tài khoản hệ thống có ngày sinh hợp lệ, và vô hiệu hóa kèm chú thích với SV đã có tài khoản hệ thống hoặc thiếu/sai ngày sinh.
   - Bấm **Xuất Excel (`.xlsx`)** → mở tệp xác nhận có 2 cột mới (`MK mặc định QLDTTX`, `Kiểm tra MK mặc định lúc`) và không chứa mật khẩu nào.
4. **Kiểm tra phân quyền & bảo mật**:
   - Đăng nhập bằng tài khoản Sinh viên hoặc Lớp trưởng → xác nhận không thấy thông tin mật khẩu mặc định ở bất kỳ màn hình nào và gọi `/api/admin/students/.../check-default-password` trả về `403`.
