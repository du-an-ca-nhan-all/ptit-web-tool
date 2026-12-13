# Hướng Dẫn Cơ Sở Dữ Liệu PostgreSQL & Migration Guide

Tài liệu này hướng dẫn chi tiết quy trình kết nối **PostgreSQL** và quản lý Schema Migration qua Prisma cho cả môi trường Development và **Production**.

---

## 📌 1. Tổng Quan Quy Trình & Lệnh Thao Tác

| Thao tác | Lệnh thực thi | Mục đích |
|---|---|---|
| **Đồng bộ trực tiếp schema (Dev nhanh)** | `npm run db:push` | Đẩy schema từ `schema.prisma` trực tiếp vào database mà không tạo migration file |
| **Tạo migration mới (Dev)** | `npm run db:migrate` | Tạo file SQL migration PostgreSQL mới và áp dụng lên database local |
| **Tạo migration kèm custom SQL** | `npm run db:migrate:create -- --name <ten_migration>` | Tạo file SQL để viết thêm logic transform data trước khi áp dụng |
| **Deploy migration (Production)** | `npm run db:migrate:deploy` | Tự động chạy tất cả migration chưa áp dụng lên database PostgreSQL Production |
| **Kiểm tra trạng thái migration** | `npm run db:migrate:status` | Xem danh sách migration đã chạy và migration còn pending |
| **Quản trị trực quan CSDL** | `npm run db:studio` | Mở giao diện Prisma Studio trên trình duyệt |

---

## ⚙️ 2. Cấu Hình Kết Nối PostgreSQL

Trong file `.env` (hoặc biến môi trường máy chủ/Docker):

```env
# Định dạng: postgresql://<user>:<password>@<host>:<port>/<database>?schema=public
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/ptit_web_tool?schema=public"
```

---

## 🛠️ 3. Quy Trình Khi Thay Đổi Schema (Bổ sung / Sửa / Xóa Cột hoặc Bảng)

### Bước 1: Chỉnh sửa file `prisma/schema.prisma`
Cập nhật model, trường dữ liệu, hoặc bảng mới trong `prisma/schema.prisma`.

### Bước 2: Tạo migration

#### Trường hợp A: Chỉ thay đổi cấu trúc bảng đơn giản
Chạy lệnh:
```bash
npm run db:migrate
```
Prisma sẽ yêu cầu nhập tên migration (ví dụ: `add_notification_channel`) và tự động:
1. Sinh file SQL trong thư mục `prisma/migrations/<timestamp>_<ten_migration>/migration.sql`.
2. Áp dụng file SQL lên database PostgreSQL cục bộ.
3. Cập nhật lại Prisma Client (`prisma generate`).

---

#### Trường hợp B: Thay đổi cần xử lý Data Migration (Backfill dữ liệu)
1. **Tạo file migration mà không áp dụng ngay:**
   ```bash
   npm run db:migrate:create -- --name backfill_user_profile
   ```

2. **Chỉnh sửa file `migration.sql` vừa sinh ra:**
   Mở file `prisma/migrations/<timestamp>_backfill_user_profile/migration.sql` và thêm các câu lệnh SQL xử lý dữ liệu:
   ```sql
   -- 1. Thêm cột mới
   ALTER TABLE "Student" ADD COLUMN "email" TEXT;

   -- 2. Data Migration: Cập nhật email mặc định từ mã sinh viên cho các bản ghi cũ
   UPDATE "Student" SET "email" = LOWER("maSV") || '@ptit.edu.vn' WHERE "email" IS NULL;
   ```

3. **Áp dụng migration vào database:**
   ```bash
   npm run db:migrate:deploy
   ```

---

## 🚀 4. Quy Trình Triển Khai Trên Production (Docker Compose)

Hệ thống đã được đóng gói sẵn cụm dịch vụ **Next.js Web App + PostgreSQL 16**:

```bash
docker-compose up -d --build
```

- Container `postgres` tự động lưu dữ liệu vĩnh viễn trên volume `postgres_data`.
- Container `ptit-web-tool` tự động đợi PostgreSQL sẵn sàng (qua Healthcheck), áp dụng migration (`npx prisma migrate deploy`), và khởi chạy dịch vụ.

---

## 🛡️ 5. Kiểm Tra Tình Trạng Migration

```bash
npm run db:migrate:status
```
Nếu hiển thị `Database schema is up to date!` tức là toàn bộ migrations đã được áp dụng thành công.
