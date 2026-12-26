# Quickstart & Validation Guide: Thu Thập Số Điện Thoại Và Email Sinh Viên Từ Thời Khóa Biểu Học Kỳ

**Feature**: `006-sync-classmate-contacts`  
**References**: [spec.md](./spec.md) | [plan.md](./plan.md) | [data-model.md](./data-model.md) | [contracts](./contracts/classmate-contacts-sync-api.md)

## Prerequisites

- Node.js 20+ và dependencies đã cài (`npm install`)
- PostgreSQL kết nối qua `.env` (`DATABASE_URL`, `DATABASE_DIRECT_URL`)
- Prisma Client đồng bộ với schema mới

## 1. Database Migration & Client Generation

```bash
npx prisma generate
npx prisma migrate deploy
```

*(Hoặc trong môi trường dev: `npx prisma migrate dev`)*

## 2. Automated Verification (Unit & Contract Tests)

Chạy bộ test kiểm chứng tự động (dùng `node:test` qua `tsx`, mock `fetch` và Prisma/repository):

```bash
npx tsx --test scripts/verify-classmate-contacts-sync.test.ts
npx tsx --test scripts/verify-auth-cache-fix.test.ts
```

Các kịch bản bắt buộc phải PASS:
1. **Sanitizer & Fill-only merge (FR-007, FR-008, FR-009)**:
   - Chuẩn hóa `dien_thoai`, `e_mail`, `ma_sinh_vien`, `ho_lot`, `ten`, `ma_lop`.
   - Loại bỏ `"null"`, `"undefined"`, `"N/A"`, SĐT rác, email sai định dạng.
   - Không bao giờ ghi đè `soDienThoai` / `email1` hợp lệ đã có; điền bổ sung trường trống và hỗ trợ `email2` khi khác `email1`.
2. **Course-group fetcher (`w-locdssinhvientheotohoc`) (FR-004, FR-010, FR-011)**:
   - Gửi đúng payload `{ filter: { id_to_hoc, id_sinh_hoat: null }, additional: { paging: { limit: 9999, page: 1 }, ordering: [{ name: null, order_type: 0 }] } }`.
   - Phát hiện lỗi soft-401/403, tự refresh token 1 lần, không báo thành công giả khi `result: false`.
3. **Permanent skip, empty roster & force-rescan (FR-005, FR-006)**:
   - Tổ học đã có trong `ScannedCourseGroup` bị bỏ qua ở chế độ mặc định.
   - Tổ học trùng giữa 2 sinh viên trong cùng batch chỉ gọi API 1 lần (kể cả khi `forceRescan = true`).
   - Tổ học trả về `ds_sinh_vien: []` không ghi vào `ScannedCourseGroup`.
   - Tổ học gặp lỗi API nhả claim và không ghi vào `ScannedCourseGroup`.
4. **10-day interval scheduler (FR-002, SC-004)**:
   - `isJobDueToRun` trả `false` trong các ngày 1..9 sau `lastSyncDate`, trả `true` từ ngày 10 trở đi khi đạt `scheduleTime`.
   - Chu kỳ được đặt lại sau cả đợt chạy tự động lẫn chạy thủ công hoàn tất.
5. **Independence from `SYNC_ALL` & overlap guard (FR-001, FR-012)**:
   - `SYNC_ALL` không sinh batch `SYNC_CLASSMATE_CONTACTS`.
   - Không cho phép tạo batch `SYNC_CLASSMATE_CONTACTS` thứ hai khi đợt trước còn `PENDING`/`PROCESSING`.

## 3. Static Typecheck & Production Build

```bash
npm run lint
npm run build
```

## 4. Manual End-to-End Smoke Test (Admin UI)

1. Đăng nhập tài khoản Admin, mở màn hình **Hàng Đợi & Tác Vụ Tự Động Toàn Hệ Thống**.
2. Bấm **Cài Đặt Lịch**: xác nhận hiển thị **Job 7: Thu Thập SĐT & Email Từ TKB Học Kỳ** với công tắc Bật/Tắt, giờ chạy mặc định `02:00`, và chu kỳ mặc định `10` ngày; thử lưu thay đổi và tải lại trang để xác nhận giữ đúng cấu hình.
3. Trên thẻ **Job 7**, bấm chạy thủ công ở chế độ mặc định (bỏ qua tổ học đã quét) và theo dõi tiến độ từng sinh viên trong danh sách hàng đợi (hiển thị số tổ học mới quét, số tổ học bỏ qua, số SV tạo mới, số SĐT/email bổ sung).
4. Bấm chạy lại lần 2 ngay sau khi xong: xác nhận các tổ học đã quét đều chuyển sang trạng thái bỏ qua (0 lượt quét trùng).
5. Bật tùy chọn **Quét lại toàn bộ** và bấm chạy thử: xác nhận hệ thống quét lại các tổ học (nhưng vẫn chống trùng trong cùng đợt và không ghi đè SĐT/email hợp lệ đã có).
