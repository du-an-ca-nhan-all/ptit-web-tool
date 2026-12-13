# Quickstart Validation Guide: Loại Bỏ Hoàn Toàn Tính Năng Sao Lưu Dữ Liệu

**Feature**: `001-remove-data-backup`  
**Date**: 2026-12-13  
**Contracts**: [api-and-ui-contracts.md](./contracts/api-and-ui-contracts.md)  
**Data Model**: [data-model.md](./data-model.md)

Tài liệu này mô tả các bước kiểm chứng đầu-cuối (end-to-end) sau khi hoàn tất triển khai nhằm chứng minh toàn bộ tiêu chí thành công `SC-001` đến `SC-005` trong [spec.md](./spec.md) đều đạt.

---

## Prerequisites

- Node.js 20+ và các gói phụ thuộc đã cài (`npm install`)
- CSDL PostgreSQL đang chạy (cấu hình trong `.env`)
- Tài khoản Quản trị viên (Admin) hợp lệ để kiểm chứng giao diện và API bảo vệ

---

## 1. Kiểm Chứng Tĩnh & Quét Mã Tồn Dư (Static & Residue Checks)

### 1.1 Kiểm tra không còn tham chiếu mã nguồn tới tính năng sao lưu

```bash
rg -i "database_backup|database-backup|/api/backup|BACKUP_TELEGRAM|BACKUP_ALERTS|runDailyAutoBackupScheduler|dispatchDatabaseExportOrBackup|dispatchDatabaseRestore|backupServerService|backup-db" \
  src/ scripts/ public/ package.json Dockerfile MIGRATION_GUIDE.md
```

**Expected**: Lệnh không trả về bất kỳ kết quả khớp nào (exit code `1` — 0 matches).

### 1.2 Kiểm tra thư mục/tệp bị xóa không còn tồn tại

```bash
test ! -e src/features/database-backup && \
test ! -e src/app/api/backup && \
test ! -e scripts/backup-db.ts && \
test ! -e scripts/migrate-sqlite-to-postgres.ts && \
echo "ALL_REMOVED_OK"
```

**Expected**: In ra `ALL_REMOVED_OK`.

### 1.3 Kiểm tra TypeScript và Production Build

```bash
npm run lint
npm run build
```

**Expected**: Cả `tsc --noEmit` và `prisma generate && next build --webpack` kết thúc với exit code `0`, không có lỗi biên dịch hay import hỏng.

---

## 2. Kiểm Chứng HTTP Contracts (API 404 & Telegram Admin)

Khởi chạy ứng dụng cục bộ:

```bash
npm run dev
```

### 2.1 Xác nhận `/api/backup` trả về `404` cho mọi phương thức (`SC-002`)

```bash
curl -s -o /dev/null -w "GET /api/backup -> %{http_code}\n" http://localhost:3000/api/backup
curl -s -o /dev/null -w "POST /api/backup -> %{http_code}\n" -X POST -H "Content-Type: application/json" -d '{"action":"CREATE_LOCAL_BACKUP"}' http://localhost:3000/api/backup
curl -s -o /dev/null -w "DELETE /api/backup -> %{http_code}\n" -X DELETE -H "Content-Type: application/json" -d '{"filename":"test.sql"}' http://localhost:3000/api/backup
```

**Expected**: Cả ba lệnh đều trả về `404`.

### 2.2 Xác nhận Scheduler chạy bình thường không phát sinh backup (`SC-003`, `SC-004`)

```bash
curl -s http://localhost:3000/api/cron/telegram-scheduler
```

**Expected**: Trả về JSON `"success": true`, không có lỗi log nào liên quan đến backup và không có tệp mới nào được tạo trong thư mục `backups/` (nếu thư mục này vẫn tồn tại trên máy cục bộ).

---

## 3. Kiểm Chứng Giao Diện & Trải Nghiệm Người Dùng (`SC-001`, `SC-004`, `SC-005`)

Mở trình duyệt tại `http://localhost:3000` và đăng nhập bằng tài khoản **Admin**:

1. **Thanh điều hướng quản trị (Sidebar)**:
   - Mở nhóm `Quản Trị Viên`.
   - **Expected**: Không còn mục `Sao Lưu Dữ Liệu DB`. Các mục khác (`Quản Lý Đợt Thi`, `Tài Khoản QLĐT Từ Xa`, `Job Global / Tác Vụ Tự Động`, `Bot Telegram Toàn Cục`, `Nhật Ký Hoạt Động`, `Duyệt Đăng Ký`, `Thông Báo Hệ Thống`) vẫn hoạt động bình thường.
2. **Bảng điều khiển Trung Tâm Quản Trị (`AdminSystemHealthCard`)**:
   - Xem hàng nút lối tắt trên màn hình `Tổng Quan`.
   - **Expected**: Không còn nút `Sao Lưu DB`; các nút `Duyệt Đăng Ký`, `Đợt Thi`, `Nhật Ký` vẫn chuyển tab chính xác.
3. **Điều hướng liên kết cũ (Legacy URL Fallback)**:
   - Truy cập lần lượt:
     - `http://localhost:3000/admin/database-backup`
     - `http://localhost:3000/admin/saoluu`
     - `http://localhost:3000/database-backup`
     - `http://localhost:3000/?tab=database_backup`
   - **Expected**: Không hiển thị màn hình lỗi hay màn hình trắng; ứng dụng tự chuyển về màn hình `Tổng Quan` (`/dashboard`).
4. **Quản trị Bot Telegram Toàn Cục (`/admin/telegram`)**:
   - Kiểm tra không có request nào gửi tới `/api/backup` trong tab Network của DevTools.
   - Mở Tab 5 (`5. Cấu Hình Thông Báo Admin`).
   - **Expected**:
     - Không còn phần lịch sao lưu tự động (`BackupScheduleSection`), không còn khối `Sao Lưu & Gửi Ngay`, không còn hai checkbox `Sao Lưu & Xuất DB` và `Phục Hồi Dữ Liệu DB`.
     - Vẫn còn đầy đủ cấu hình `Chat ID`, `Topic ID`, chọn Bot Hệ Thống / Token Riêng, checkbox `Người Đăng Ký Mới`, checkbox `Import Đợt Thi Mới`, nút `Kiểm Tra Kết Nối (Ping Test)`, nút `Lưu Cấu Hình Thông Báo Admin`.
     - Lưu cấu hình thành công chỉ gọi `POST /api/telegram-config` (`SAVE_ADMIN_CONFIG`), không gọi `/api/backup`.
     - Kiểm tra kết nối (`Ping Test`) gửi tin nhắn không còn nhắc đến sao lưu hay phục hồi dữ liệu.
5. **Nhật Ký Hoạt Động (`/admin/activity-logs`)**:
   - Mở bộ lọc danh mục.
   - **Expected**: Danh mục hệ thống hiển thị nhãn `Hệ Thống` (không còn chữ `Sao Lưu`). Nếu có bản ghi lịch sử cũ thuộc thao tác backup trước đây, danh sách vẫn hiển thị an toàn không gây lỗi giao diện hay mở chi tiết bị crash.
