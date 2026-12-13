# Interface Contracts: Loại Bỏ Hoàn Toàn Tính Năng Sao Lưu Dữ Liệu

**Feature**: `001-remove-data-backup`  
**Date**: 2026-12-13  
**Spec**: [spec.md](./spec.md)

## 1. Removed HTTP Endpoints

Toàn bộ route `/api/backup` bị xóa bỏ khỏi `src/app/api/backup/`.

| Method | Endpoint | Previous Behavior | New Contract |
|---|---|---|---|
| `GET` | `/api/backup` | Trả về thống kê DB, danh sách file backup, cấu hình Telegram backup hoặc tải file (`?download=true`) | `404 Not Found` |
| `POST` | `/api/backup` | Tạo snapshot cục bộ, gửi backup lên Telegram, lưu/test cấu hình backup Telegram, khôi phục từ file upload hoặc snapshot máy chủ | `404 Not Found` |
| `DELETE` | `/api/backup` | Xóa file backup khỏi thư mục máy chủ | `404 Not Found` |

---

## 2. Updated HTTP Endpoints

### `GET /api/telegram-config?view=all` (Admin Only)

- **Auth**: Yêu cầu phiên đăng nhập với vai trò `admin` (`401` nếu chưa đăng nhập, `403` nếu không phải Admin).
- **Response (`200 OK`)**: Giữ nguyên cấu trúc tổng thể (`success`, `configs`, `totalConfigs`, `systemBot`, `systemBotConfig`, `telegramAdmin`, `queueStats`).
- **Contract update trên `telegramAdmin`**:
  - Chỉ đọc từ khóa `telegram_admin` (không còn fallback từ `backup_telegram`).
  - Đối tượng `telegramAdmin` mới được lưu không còn chứa `notifyOnDbBackup` hay `notifyOnDbRestore`.

### `POST /api/telegram-config` — `action: "SAVE_ADMIN_CONFIG"` (Admin Only)

- **Request Body**:
  ```json
  {
    "action": "SAVE_ADMIN_CONFIG",
    "chatId": "-100123456789",
    "threadId": "42",
    "botToken": null,
    "isEnabled": true,
    "notifyOnNewUser": true,
    "notifyOnExamBatchImport": true
  }
  ```
- **Contract Changes**:
  - Loại bỏ `notifyOnDbBackup` và `notifyOnDbRestore` khỏi payload được lưu và khỏi `metadata` ghi vào `ActivityLog`.
  - Trường `notifyOnExamBatchImport` được đọc từ giá trị người dùng chọn trên giao diện (không còn bị ghi cứng `true` ở phía client).
- **Success Response (`200 OK`)**:
  ```json
  {
    "success": true,
    "message": "Đã lưu cấu hình kênh thông báo Quản trị viên (telegram_admin) thành công!",
    "telegramAdmin": {
      "isEnabled": true,
      "chatId": "-100123456789",
      "threadId": "42",
      "botToken": null,
      "notifyOnNewUser": true,
      "notifyOnExamBatchImport": true,
      "lastTestedAt": null,
      "lastTestStatus": null,
      "lastTestError": null
    }
  }
  ```
- **Error Responses**: `401` (chưa đăng nhập), `403` (không phải Admin), `400` (thiếu `chatId`).

### `POST /api/telegram-config` — `action: "TEST_ADMIN_TARGET"` (Admin Only)

- **Request Body**: `{ "action": "TEST_ADMIN_CONFIG" | "TEST_ADMIN_TARGET", "chatId": string, "threadId"?: string | null, "botToken"?: string | null }` (giữ nguyên tên action `"TEST_ADMIN_TARGET"`).
- **Contract Changes**:
  - Nội dung tin nhắn thử nghiệm gửi tới Telegram Admin được cập nhật để không còn đề cập đến "sao lưu & xuất DB, phục hồi dữ liệu"; chỉ nhắc đến các thông báo quản trị còn hoạt động (người đăng ký mới, import đợt thi mới, thay đổi lịch thi).

---

## 3. UI & Navigation Contracts

### Removed Navigation Routes & Tabs

| Legacy Path / Query | Previous Tab | New Behavior |
|---|---|---|
| `/admin/database-backup` | `database_backup` | Fallback về tab `'dashboard'` và tự động đồng bộ URL về `/dashboard` |
| `/admin/saoluu` | `database_backup` | Fallback về tab `'dashboard'` và tự động đồng bộ URL về `/dashboard` |
| `/database-backup` | `database_backup` | Fallback về tab `'dashboard'` và tự động đồng bộ URL về `/dashboard` |
| `/?tab=database_backup` | `database_backup` | Fallback về tab `'dashboard'` và tự động đồng bộ URL về `/dashboard` |

- `NavigationTab` union type không còn chứa `'database_backup'`.
- Sidebar `AdminNavSection` không còn nút "Sao Lưu Dữ Liệu DB".
- Dashboard `AdminSystemHealthCard` không còn nút lối tắt "Sao Lưu DB".

### Updated Admin Telegram Sub-Tab Contract

- `AdminSubTab` union type: đổi `'BACKUP_ALERTS'` → `'ADMIN_ALERTS'`.
- `AdminDetectTarget` union type: đổi `'BACKUP'` → `'ADMIN_ALERTS'` (hoặc `'ADMIN'`).
- Nhãn Tab 5 trong `AdminHeaderBanner`: đổi từ `"5. Cấu Hình Sao Lưu & Thông Báo Admin"` → `"5. Cấu Hình Thông Báo Admin"`.
- Nội dung Tab 5 (`AdminAlertsTab`):
  - **Giữ nguyên**: `Chat ID / Kênh / Nhóm Admin`, nút `Bắt ID Tự Động`, `Topic ID / Thread ID`, chọn Bot Hệ Thống / Token Riêng, checkbox `Người Đăng Ký Mới`, checkbox `Import Đợt Thi Mới`, nút `Kiểm Tra Kết Nối (Ping Test)`, nút `Lưu Cấu Hình Thông Báo Admin`, thẻ hướng dẫn lấy Chat ID ở cột phải.
  - **Xóa bỏ**: `BackupScheduleSection`, thẻ `Sao Lưu & Gửi Ngay` ở cột phải, checkbox `Sao Lưu & Xuất DB`, checkbox `Phục Hồi Dữ Liệu DB`, mọi lời gọi API tới `/api/backup`.

---

## 4. Background Scheduler & Internal Service Contracts

- `runTelegramSchedulerTasks()` trong `src/features/telegram/server/telegramScheduler.ts`:
  - **Xóa bỏ**: lời gọi `runDailyAutoBackupScheduler()`.
  - **Giữ nguyên**: toàn bộ các tác vụ còn lại (`ensureTelegramQueueWorkerLiveness`, `recoverAllStuckQueueJobs`, `runExamScheduleReminders`, `runWaterSupportReminders`, `checkAndDispatchQldtAnnouncements`, `checkAndDispatchSlinkAnnouncements`, `checkAndDispatchLmsAnnouncements`, `checkAndDispatchLmsDailyAssignments`, `refreshAllSlinkTokensPeriodic`, `runClassScheduleReminders`, `runGlobalNightlySyncScheduler`, `runPendingReminderAlerts`).
- `src/features/telegram/server/telegramDispatcher.ts`:
  - **Xóa bỏ exports**: `dispatchDatabaseExportOrBackup`, `dispatchDatabaseRestore`.
  - **Giữ nguyên exports**: `dispatchNewUserRegistered`, `dispatchExamBatchImportedToAdmin`, `dispatchQldtExamScheduleChanges`, cùng toàn bộ các dispatcher khác.

---

## 5. CLI & Operational Contracts

- `package.json` scripts bị gỡ bỏ:
  - `db:backup` (kèm xóa `scripts/backup-db.ts`)
  - `db:migrate:from-sqlite` (kèm xóa `scripts/migrate-sqlite-to-postgres.ts`)
- `Dockerfile`: không còn lệnh tạo thư mục `/app/backups` và không cài gói `postgresql-client` nếu không còn thành phần nào sử dụng.
- `public/sw.js`: không còn biểu thức `/\/api\/backup/` trong `EXCLUDE_URL_PATTERNS`.
