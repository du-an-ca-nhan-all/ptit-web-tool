# Quickstart & Verification Guide: Job 7 Hỗ Trợ Tài Khoản Đang Dùng Mật Khẩu Mặc Định

**Feature**: `009-job7-default-password-accounts`  
**Date**: 2026-12-26

## 1. Kiểm thử tự động & kiểm tra tĩnh

```bash
# 1. Chạy bộ test chuyên biệt cho Job 7 + tài khoản mật khẩu mặc định
npx tsx --test tests/job7-default-password/job7DefaultPasswordAccounts.test.ts

# 2. Chạy toàn bộ test liên quan (Job 7 cũ, Job 8, /admin/students) để đảm bảo không hồi quy
npx tsx --test scripts/verify-classmate-contacts-sync.test.ts tests/default-password-check/defaultPasswordCheck.test.ts tests/admin-students/adminStudentsQueryAndGuards.test.ts tests/admin-students/xlsxExport.test.ts

# 3. Kiểm tra kiểu TypeScript
npm run lint

# 4. Kiểm tra build production
npm run build
```

## 2. Kịch bản kiểm chứng End-to-End (Thủ công)

1. **Quan sát thẻ Job 7 trên Hàng đợi Đồng bộ Global**:
   - Đăng nhập quyền Quản trị viên → mở **Hàng đợi Đồng bộ Global**.
   - Xác nhận thẻ **Job 7: SĐT & Email TKB** hiển thị rõ mô tả hỗ trợ cả tài khoản liên kết QLDTTX và tài khoản đang dùng mật khẩu mặc định, kèm số lượng tổ học đã quét và số tài khoản sẵn sàng (TK liên kết + MK mặc định).
   - Xác nhận cửa sổ **Cài Đặt Lịch** cập nhật mô tả Job 7 và giữ nguyên chu kỳ mặc định `10` ngày/lần (độc lập khỏi "Đồng bộ Tất cả").
2. **Kích hoạt Job 7 và kiểm tra kết quả 2 nguồn**:
   - Bấm chạy **Quét SĐT & Email TKB** (mặc định hoặc "Quét lại toàn bộ").
   - Xác nhận thông báo hiển thị rõ số lượng `X TK liên kết + Y TK mật khẩu mặc định`.
   - Kiểm tra danh sách mục hàng đợi hiển thị nhãn `[MK mặc định]` cho các tài khoản mật khẩu mặc định, thanh tổng kết hiển thị số tổ học mới quét, tổ học bỏ qua, SV mới tạo, SĐT/Email bổ sung, số TK theo nguồn và số SV phát hiện đã đổi MK (nếu có).
3. **Kiểm tra đồng bộ trạng thái & bảo mật**:
   - Nếu một SV dùng MK mặc định đã đổi mật khẩu, mở `/admin/students` xác nhận trạng thái của SV đó đã tự chuyển thành **Đã đổi mật khẩu**.
   - Xác nhận không có bản ghi `ExternalAccount` hay `User` nào bị tạo tự động cho các SV thuộc nhóm mật khẩu mặc định.
