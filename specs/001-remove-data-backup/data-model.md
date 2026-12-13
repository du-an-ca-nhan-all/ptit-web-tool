# Data Model: Loại Bỏ Hoàn Toàn Tính Năng Sao Lưu Dữ Liệu

**Feature**: `001-remove-data-backup`  
**Date**: 2026-12-13  
**Spec**: [spec.md](./spec.md)

## Tổng Quan Tác Động Lược Đồ Cơ Sở Dữ Liệu

- **Prisma Schema (`prisma/schema.prisma`)**: **Không thay đổi** và **không cần tạo Prisma migration mới**. Không có bảng riêng dành cho backup trong PostgreSQL; cấu hình sao lưu trước đây được lưu dưới dạng bản ghi key-value JSON trong bảng `GlobalConfig`, và nhật ký thao tác sao lưu được lưu trong bảng `ActivityLog`.

---

## Các Thực Thể & Mô Hình Dữ Liệu Bị Thay Đổi

### 1. `TelegramAdminConfigValue` (lưu trong `GlobalConfig`, key = `telegram_admin`)

Mô hình cấu hình kênh nhận thông báo quản trị trên Telegram. Sau khi gỡ bỏ tính năng sao lưu, hai cờ liên quan đến sao lưu/phục hồi bị xóa bỏ; cấu hình chỉ còn phục vụ các sự kiện vận hành quản trị không liên quan đến sao lưu.

| Field | Type | Required | Change | Validation / Constraints |
|---|---|---|---|---|
| `isEnabled` | `boolean` | Yes | Unchanged | Mặc định `true` |
| `chatId` | `string` | Yes | Unchanged | Bắt buộc không rỗng sau `trim()` khi lưu |
| `threadId` | `string \| null` | No | Unchanged | Chuỗi số dương dạng topic/thread hoặc `null` |
| `botToken` | `string \| null` | No | Unchanged | Nếu `null`/rỗng thì dùng System Bot (`telegram_bot`) |
| `notifyOnNewUser` | `boolean` | Yes | Unchanged | Mặc định `true` — cảnh báo khi có người đăng ký mới |
| `notifyOnExamBatchImport` | `boolean` | No (default `true`) | Unchanged | Mặc định `true` — cảnh báo khi import đợt thi mới |
| `lastTestedAt` | `string \| null` | No | Unchanged | ISO timestamp lần test gần nhất |
| `lastTestStatus` | `'SUCCESS' \| 'FAILED' \| null` | No | Unchanged | Kết quả lần test gần nhất |
| `lastTestError` | `string \| null` | No | Unchanged | Thông báo lỗi nếu test thất bại |
| ~~`notifyOnDbBackup`~~ | ~~`boolean`~~ | — | **Removed** | Bị loại bỏ khỏi interface, payload API và form UI |
| ~~`notifyOnDbRestore`~~ | ~~`boolean`~~ | — | **Removed** | Bị loại bỏ khỏi interface, payload API và form UI |

**Tương thích dữ liệu cũ**:
- Khi đọc bản ghi `telegram_admin` cũ từ bảng `GlobalConfig`, các khóa JSON thừa (`notifyOnDbBackup`, `notifyOnDbRestore`) nếu tồn tại trong chuỗi JSON sẽ bị bỏ qua an toàn; lần lưu tiếp theo qua `saveTelegramAdminConfig()` sẽ ghi lại bản ghi sạch chỉ gồm các trường hợp lệ ở trên.
- Cơ chế fallback đọc key `backup_telegram` trong `getTelegramAdminConfig()` bị gỡ bỏ hoàn toàn. Nếu chưa cấu hình `telegram_admin`, hàm trả về `null`.

---

### 2. `BackupTelegramConfigValue` (lưu trong `GlobalConfig`, key = `backup_telegram`) — **REMOVED**

- **Trạng thái**: Bị xóa hoàn toàn khỏi `src/lib/globalConfig.ts` (`BackupTelegramConfigValue` interface và `GLOBAL_CONFIG_KEYS.BACKUP_TELEGRAM`).
- **Xử lý dữ liệu tồn lưu trong DB**: Không thực hiện xóa cưỡng bức ở tầng schema; nếu bảng `GlobalConfig` đang có hàng với `key = 'backup_telegram'`, ứng dụng không còn đọc hoặc ghi tới hàng này.

---

### 3. `ActivityLog` & `ActivityLogAction` (bảng `ActivityLog`)

Bảng `ActivityLog` trong PostgreSQL giữ nguyên cấu trúc. Chỉ tập định nghĩa mã hành động và nhãn hiển thị trong ứng dụng được dọn dẹp:

- **Các mã hành động bị xóa khỏi `ACTIVITY_LOG_ACTIONS` và `ACTION_CONFIGS`**:
  - `DOWNLOAD_BACKUP`
  - `EXPORT_SQL_DATABASE`
  - `RESTORE_DATABASE`
  - `SAVE_BACKUP_TELEGRAM_CONFIG`
  - `TEST_BACKUP_TELEGRAM`
  - `SEND_BACKUP_TELEGRAM`
  - `CREATE_SERVER_BACKUP`
  - `DELETE_SERVER_BACKUP`
- **Danh mục cập nhật**:
  - `ACTION_CATEGORIES.SYSTEM.label`: đổi từ `'Hệ Thống & Sao Lưu'` thành `'Hệ Thống'` (vẫn giữ `DELETE_LOGS`).
- **Toàn vẹn dữ liệu lịch sử**:
  - Toàn bộ bản ghi `ActivityLog` đã phát sinh trước thời điểm gỡ bỏ vẫn được giữ nguyên trong CSDL.
  - Các thành phần hiển thị (`ActivityLogsDesktopTable`, `ActivityLogsMobileList`, `ActivityLogMetadataModal`, `ActivityLogsFilters`) sử dụng cấu hình fallback mặc định cho mọi mã `action` không có trong `ACTION_CONFIGS`, đảm bảo hiển thị an toàn không lỗi.

---

### 4. Các Thực Thể Tạm Thời / Lưu Trữ Tệp Bị Gỡ Bỏ Hoàn Toàn

Các kiểu dữ liệu thuộc `src/features/database-backup/` bị xóa toàn bộ cùng module:
- `LocalBackupFile` (siêu dữ liệu tệp `.sql`/`.json`/`.db` trong thư mục `backups/`)
- `DatabaseStats` / `TableBreakdown` (thống kê dung lượng & số bản ghi từng bảng phục vụ màn hình sao lưu)
- `RestoreSourceType`, `BackupToast`, `DatabaseBackupManagerProps`

**Lưu trữ đĩa cục bộ (`backups/`)**:
- Ứng dụng không còn tạo, liệt kê, đọc, tải xuống hay xóa tệp trong thư mục `backups/`.
- Các tệp `.sql` cục bộ đã tồn tại sẵn trên máy phát triển/máy chủ không bị xóa tự động bởi ứng dụng và vẫn được giữ trong `.gitignore` để tránh đẩy nhầm vào kho mã nguồn.
