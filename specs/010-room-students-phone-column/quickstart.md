# Quickstart & Verification Guide: Cột SĐT Lớp Chưa Có Lớp Trưởng & Bỏ Cột Ngày Sinh

**Feature**: `010-room-students-phone-column`  
**Date**: 2026-12-26

## 1. Kiểm thử tự động & kiểm tra tĩnh

```bash
# 1. Chạy unit tests chuyên biệt cho feature 010
npx tsx --test tests/envelope-settlement/roomStudentsPhoneColumn.test.ts

# 2. Chạy toàn bộ test suite toàn repo để đảm bảo không hồi quy
npx tsx --test tests/envelope-settlement/roomStudentsPhoneColumn.test.ts tests/job7-default-password/job7DefaultPasswordAccounts.test.ts scripts/verify-classmate-contacts-sync.test.ts tests/default-password-check/defaultPasswordCheck.test.ts tests/admin-students/adminStudentsQueryAndGuards.test.ts tests/admin-students/xlsxExport.test.ts

# 3. Kiểm tra kiểu TypeScript & build production
npm run lint
npm run build
```

## 2. Kịch bản kiểm chứng thủ công trên `/monitor/envelope-all`

1. Đăng nhập bằng tài khoản **Lớp trưởng** hoặc **Quản trị viên**, mở `/monitor/envelope-all`.
2. Bấm mở **Danh Sách Sinh Viên Trong Phòng** của một phòng thi có cả lớp đã có lớp trưởng và lớp chưa có lớp trưởng:
   - **Chế độ "Tất cả"**: xác nhận **không có cột Ngày sinh** và **không có cột SĐT**.
   - **Chọn lớp đã có lớp trưởng**: xác nhận khung thông tin lớp trưởng hiển thị bình thường, **không có cột Ngày sinh** và **không có cột SĐT**.
   - **Chọn lớp chưa có lớp trưởng**: xác nhận **không có cột Ngày sinh**, **có cột SĐT** hiển thị đầy đủ SĐT (giữ số `0` đầu) kèm liên kết gọi điện (`tel:`) và nút sao chép nhanh ("Đã chép"); sinh viên thiếu SĐT hiển thị "Chưa cập nhật" gọn gàng; nhập 1 phần SĐT vào ô tìm kiếm lọc đúng sinh viên tương ứng.
3. Kiểm tra Network tab của `/api/exam-records?...&includeMonitorlessPhones=true`: xác nhận các dòng thuộc lớp đã có lớp trưởng **không chứa** `soDienThoai`.
