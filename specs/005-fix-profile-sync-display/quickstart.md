# Quickstart Validation Guide: Sửa Lỗi Đồng Bộ Và Hiển Thị Thông Tin Hồ Sơ Người Dùng

**Feature**: `005-fix-profile-sync-display`  
**References**: [spec.md](./spec.md) · [data-model.md](./data-model.md) · [contracts/profile-sync-api.md](./contracts/profile-sync-api.md)

---

## 1. Prerequisites

- Đã cài đặt dependencies (`npm install`) và Prisma Client đã được sinh (`npx prisma generate`).
- Có sẵn `npx tsx`, `npm run lint`, và `npm run build` hoạt động trong thư mục gốc dự án.

---

## 2. Automated Verification Checks (Pure Logic & HTTP Mock Tests)

Sau khi triển khai, chạy bộ kiểm chứng bằng `npx tsx` (không cần mạng ngoài hay cổng trường thật) để xác nhận các hợp đồng cốt lõi:

1. **Sanitizer & Merge Rules (`profileSanitizer.ts`)**:
   - `cleanProfileString`: lọc sạch `""`, `"   "`, `null`, `undefined`, `"null"`, `"NULL"`, `"undefined"`, `"N/A"`, `"none"` thành `null`; giữ nguyên chuỗi hợp lệ đã `.trim()`.
   - `normalizeGenderValue`: chuyển `"nam"`/`"1"` → `"Nam"`, `"nữ"`/`"nu"`/`"0"` → `"Nữ"`, bỏ qua boolean `true`/`false` (trả `null`).
   - `mergeProfileField`: ưu tiên giá trị mới hợp lệ, giữ giá trị cũ hợp lệ khi giá trị mới rỗng/placeholder, ghi đè chuỗi rỗng/`"null"` cũ bằng giá trị mới hợp lệ.
2. **Soft-401 Auto-Refresh & Error Rejection (`httpClient.ts` + `studentInfo.ts`)**:
   - Mock `global.fetch`: lần 1 trả HTTP `200` với `{ result: false, code: 401, message: "Expired" }`, lần 2 (`loginAndGetToken`) trả token mới, lần 3 trả `{ result: true, data: { so_cmnd: "001200012345", email: "sv@ptit.edu.vn", noi_sinh: "Hà Nội" } }` → xác nhận `fetchStudentInfoFromQLDTTX` tự refresh 1 lần, trả `newToken` và đầy đủ `profile`.
   - Mock `global.fetch`: trả HTTP `200` với `{ result: false, code: 500, message: "Portal maintenance" }` hoặc HTML string hoặc `{ result: true, data: {} }` → xác nhận ném `Error` (KHÔNG trả profile rỗng thành công).
   - Mock token đầu vào `"ERROR_NO_PASSWORD"` kèm mật khẩu hợp lệ → xác nhận bỏ qua token lỗi và tự lấy token mới.
3. **Session Student Formatter (`userSessionPayload.ts`)**:
   - Xác nhận `formatStudentSessionProfile` trả đầy đủ `soCMND`, `email1`, `email2`, `noiSinh`, `quocTich`, `gioiTinh`, `ngaySinh`, `soDienThoai`, `trangThai`, `ghiChu` và lọc bỏ mọi giá trị `"null"`/`"undefined"`.

---

## 3. Build & Static Analysis Gates

Chạy các lệnh sau từ thư mục gốc dự án và đảm bảo thoát với mã `0`:

```bash
npm run lint
npm run build
```

---

## 4. End-to-End Manual Walkthrough (Local Dev Server)

Khởi động ứng dụng (`npm run dev`) và kiểm tra 5 kịch bản người dùng:

1. **Đăng nhập mới (`SC-001`)**: Đăng nhập tài khoản sinh viên đã có CMND/Email/Nơi sinh → mở ngay **Hồ sơ cá nhân** không F5 → toàn bộ trường hiển thị đầy đủ.
2. **Impersonate & Revert (`SC-001`)**: Admin xem dưới quyền sinh viên A → mở Hồ sơ cá nhân (đúng thông tin A kể cả SĐT, Ghi chú, Tài khoản liên kết) → chuyển sang sinh viên B / quay về Admin → không còn dữ liệu sót từ A.
3. **Đồng bộ QLHT với thông báo phản hồi (`SC-002`, `SC-004`)**:
   - Tài khoản chưa liên kết QLHT bấm **Đồng Bộ QLHT** → hiện banner lỗi đỏ rõ ràng.
   - Tài khoản có token QLHT cũ hết hạn nhưng mật khẩu đúng bấm **Đồng Bộ QLHT** → tự refresh, cập nhật đủ thông tin và hiện banner thành công màu xanh.
4. **Liên kết QLHT xong chuyển sang Tổng quan (`SC-001`, `SC-004`)**: Lưu tài khoản `QLDTTX_PTTC1` thành công tại tab Tài khoản liên kết → chuyển sang tab Tổng quan (không F5) → dữ liệu vừa đồng bộ hiển thị ngay.
5. **Xóa trống SĐT / Ghi chú (`SC-005`)**: Sửa hồ sơ, xóa trống SĐT/Ghi chú và lưu → hiển thị *"Chưa cập nhật"* (không hiện `"null"`), bấm **Đồng Bộ QLHT** sau đó sẽ điền lại được SĐT nếu cổng trường có.
