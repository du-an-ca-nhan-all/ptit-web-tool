# Phase 0 Research: Loại Bỏ Hoàn Toàn Tính Năng Sao Lưu Dữ Liệu

**Feature**: `001-remove-data-backup`  
**Date**: 2026-12-13  
**Spec**: [spec.md](./spec.md)

## Tổng Quan Khảo Sát Mã Nguồn

Khảo sát toàn bộ dự án (`ptit-web-tool`, Next.js 16 App Router + TypeScript + Prisma + PostgreSQL) cho thấy tính năng sao lưu dữ liệu nằm rải rác ở 7 nhóm thành phần chính:

1. **Feature module chuyên biệt**: `src/features/database-backup/` (giao diện quản trị, hook trạng thái, dịch vụ xuất SQL/JSON, lưu trữ cục bộ, gửi Telegram, phục hồi dữ liệu).
2. **API route chuyên biệt**: `src/app/api/backup/` (`GET`, `POST`, `DELETE` và 5 handler con).
3. **Tích hợp điều hướng & bảng điều khiển**: `src/types/navigation/*`, `src/hooks/use-home-state/constants.ts`, `src/components/layout/sidebar/AdminNavSection.tsx`, `src/components/layout/header/utils.ts`, `src/components/layout/home-main-content/renderAdminAndUserTabs.tsx`, `src/features/dashboard/components/AdminSystemHealthCard.tsx`.
4. **Tích hợp Quản trị Telegram & Scheduler**: `src/features/telegram/components/AdminTelegramBotManager.tsx`, `src/features/telegram/components/admin-telegram-bot-manager/*`, `src/features/telegram/server/telegramScheduler.ts`, `src/features/telegram/server/telegramDispatcher.ts`, `src/features/telegram/server/telegram-dispatcher/adminEvents.ts`, `src/app/api/telegram-config/route/adminBotActions.ts`, `src/lib/globalConfig.ts`.
5. **Nhật ký Hoạt động (Activity Logs)**: `src/features/activity-logs/types/activityLogActions.ts`, `src/features/activity-logs/components/activity-logs-manager/actionConfigs.ts`.
6. **Công cụ CLI & script phụ thuộc**: `scripts/backup-db.ts`, `scripts/migrate-sqlite-to-postgres.ts`, `package.json`.
7. **Triển khai, PWA & tài liệu**: `Dockerfile`, `public/sw.js`, `MIGRATION_GUIDE.md`, `.gitignore`.

---

## Các Quyết Định Kỹ Thuật

### Decision 1: Xóa hoàn toàn module `database-backup` và API `/api/backup`

- **Decision**: Xóa bỏ toàn bộ thư mục `src/features/database-backup/` và `src/app/api/backup/`.
- **Rationale**: Khi xóa hoàn toàn route `src/app/api/backup/route.ts`, Next.js App Router tự động trả về `404 Not Found` cho mọi phương thức `GET`, `POST`, `DELETE` tới `/api/backup`, thỏa mãn tuyệt đối FR-002 và FR-003 mà không để lại mã chết hay bề mặt tấn công (upload/restore SQL/JSON).
- **Alternatives considered**:
  - *Giữ lại route và trả `410 Gone`*: Để lại mã nguồn thừa trái với yêu cầu "xoá tính năng đó và tất cả những thứ liên quan". Bị loại bỏ.

### Decision 2: Tách bạch và bảo toàn luồng Thông báo Quản trị Telegram (`ADMIN_ALERTS`)

- **Decision**: Trong `src/features/telegram/components/admin-telegram-bot-manager/`, gỡ bỏ hoàn toàn thành phần sao lưu (`BackupScheduleSection.tsx`, khối "Sao Lưu & Gửi Ngay" trong sidebar, hai ô checkbox `notifyOnDbBackup` và `notifyOnDbRestore`, cũng như toàn bộ lệnh gọi `/api/backup` trong `useGlobalBotConfig.ts` và `useBackupAlertsConfig.ts`). Đổi tên và tái cấu trúc tab con `BACKUP_ALERTS` thành `ADMIN_ALERTS` (đổi tên các file/hook tương ứng: `AdminAlertsTab.tsx`, `AdminEventTriggersSection.tsx`, `AdminAlertsSidebar.tsx`, `useAdminAlertsConfig.ts`) để tiếp tục quản lý kênh Telegram Admin (`telegram_admin`) cho các sự kiện vận hành còn lại (`notifyOnNewUser`, `notifyOnExamBatchImport`), đồng thời sửa lỗi truyền cứng `notifyOnExamBatchImport: true` thành giá trị checkbox thực tế.
- **Rationale**: Tab 5 của Quản trị Telegram hiện phục vụ đồng thời cả sao lưu lẫn thông báo quản trị chung (đăng ký mới, nhập đợt thi mới, và thay đổi lịch thi QLĐT dùng chung `getTelegramAdminConfig()`). Tách sạch phần sao lưu và đổi tên thành `ADMIN_ALERTS` đáp ứng đồng thời FR-006 và FR-007.
- **Alternatives considered**:
  - *Xóa toàn bộ Tab 5 trong Quản trị Telegram*: Làm mất giao diện cấu hình kênh thông báo Admin cho đăng ký tài khoản mới và nhập đợt thi mới, vi phạm FR-007. Bị loại bỏ.
  - *Giữ nguyên tên file/tab `BackupAlerts*` nhưng chỉ ẩn nút*: Để lại tên định danh sai lệch và khó bảo trì. Bị loại bỏ.

### Decision 3: Dọn dẹp `GlobalConfig` mà không cần migration phá hủy CSDL

- **Decision**: Trong `src/lib/globalConfig.ts`, xóa `BackupTelegramConfigValue`, xóa `GLOBAL_CONFIG_KEYS.BACKUP_TELEGRAM`, bỏ nhánh fallback đọc `backup_telegram` trong `getTelegramAdminConfig()`, và xóa các trường `notifyOnDbBackup`, `notifyOnDbRestore` khỏi `TelegramAdminConfigValue` và `saveTelegramAdminConfig()`. Cập nhật `src/app/api/telegram-config/route/adminBotActions.ts` để bỏ hai trường này khi lưu và cập nhật nội dung tin nhắn `TEST_ADMIN_TARGET` không còn nhắc đến sao lưu/phục hồi. Không chạy Prisma migration xóa bảng/cột vì `GlobalConfig` là bảng key-value JSON dùng chung cho nhiều cấu hình khác.
- **Rationale**: `GlobalConfig` lưu JSON dưới dạng chuỗi `value`; nếu trong CSDL production có bản ghi cũ mang key `backup_telegram` hoặc `telegram_admin` có thêm trường dư từ trước, việc đọc JSON vẫn hoàn toàn an toàn không gây lỗi runtime. Các lần lưu `telegram_admin` mới sẽ tự ghi đè lại object sạch không còn trường backup.
- **Alternatives considered**:
  - *Tạo Prisma migration chạy `DELETE FROM "GlobalConfig" WHERE key = 'backup_telegram'`*: Có rủi ro gây bất ngờ khi deploy hoặc không cần thiết vì key này không còn được ứng dụng đọc. Bị loại bỏ.

### Decision 4: Gỡ tác vụ sao lưu định kỳ và dispatcher sự kiện sao lưu

- **Decision**: Xóa lời gọi `runDailyAutoBackupScheduler()` và import liên quan khỏi `src/features/telegram/server/telegramScheduler.ts`. Xóa `dispatchDatabaseExportOrBackup` và `dispatchDatabaseRestore` khỏi `src/features/telegram/server/telegram-dispatcher/adminEvents.ts` và export tương ứng tại `src/features/telegram/server/telegramDispatcher.ts`.
- **Rationale**: Chấm dứt hoàn toàn việc chạy nền tự động sao lưu mỗi 5 phút kiểm tra khung giờ 10:00 (FR-005) và loại bỏ mã gửi cảnh báo sao lưu/phục hồi không còn người gọi (FR-008), trong khi toàn bộ 10 tác vụ định kỳ khác trong `runTelegramSchedulerTasks()` vẫn giữ nguyên.
- **Alternatives considered**:
  - *Chỉ tắt cờ mặc định `autoBackupEnabled = false`*: Vẫn giữ lại logic và phụ thuộc vào `database-backup`. Bị loại bỏ.

### Decision 5: Điều hướng và fallback an toàn cho đường dẫn/tab cũ

- **Decision**: Xóa `'database_backup'` khỏi `NavigationTab`, `VALID_NAVIGATION_TABS`, `PATH_TO_TAB_MAP`, `ADMIN_SUBPATH_MAP` (gồm `database-backup`, `database_backup`, `saoluu`), `getNavigationPath()`, `ADMIN_ONLY_TABS`, `getHeaderTitle()`, `AdminNavSection.tsx`, `renderAdminAndUserTabs.tsx`, và nút "Sao Lưu DB" (cùng icon `Archive` nếu không còn dùng) khỏi `AdminSystemHealthCard.tsx`.
- **Rationale**: `getInitialHomeState()` trong `src/types/navigation/utils.ts` mặc định khởi tạo `tab = 'dashboard'`. Khi một đường dẫn cũ như `/admin/database-backup`, `/admin/saoluu`, `/database-backup`, hoặc `?tab=database_backup` không còn khớp bảng ánh xạ, hàm tự động trả về `'dashboard'` và `useHomeNavigation` đồng bộ URL trình duyệt về `/dashboard`, thỏa mãn FR-001 và FR-004 mà không cần thêm logic đặc biệt.
- **Alternatives considered**:
  - *Viết middleware redirect riêng cho `/admin/database-backup`*: Không cần thiết vì ứng dụng đang dùng catch-all route `src/app/[...slug]/page.tsx` kết hợp `getInitialHomeState()`. Bị loại bỏ.

### Decision 6: Nhật ký Hoạt động (Activity Logs) giữ an toàn dữ liệu lịch sử

- **Decision**: Trong `src/features/activity-logs/types/activityLogActions.ts`, xóa 8 hằng số hành động sao lưu/phục hồi (`DOWNLOAD_BACKUP`, `EXPORT_SQL_DATABASE`, `RESTORE_DATABASE`, `SAVE_BACKUP_TELEGRAM_CONFIG`, `TEST_BACKUP_TELEGRAM`, `SEND_BACKUP_TELEGRAM`, `CREATE_SERVER_BACKUP`, `DELETE_SERVER_BACKUP`) và đổi nhãn `ACTION_CATEGORIES.SYSTEM.label` từ `'Hệ Thống & Sao Lưu'` thành `'Hệ Thống'`. Xóa 8 mục tương ứng trong `src/features/activity-logs/components/activity-logs-manager/actionConfigs.ts` (và dọn các icon import không còn dùng). Không xóa dữ liệu cũ trong bảng `ActivityLog`.
- **Rationale**: Đã kiểm chứng toàn bộ 4 thành phần hiển thị (`ActivityLogsDesktopTable`, `ActivityLogsMobileList`, `ActivityLogMetadataModal`, `ActivityLogsFilters`) đều có fallback an toàn (`ACTION_CONFIGS[log.action] || { label: ... }`). Do đó các bản ghi lịch sử cũ vẫn hiển thị nguyên vẹn, không crash UI, đồng thời không còn quảng bá tính năng sao lưu (FR-009).
- **Alternatives considered**:
  - *Giữ lại 8 nhãn backup trong `ACTION_CONFIGS`*: Vẫn để lại danh mục/nhãn sao lưu trong bộ lọc và mã nguồn. Bị loại bỏ.

### Decision 7: Công cụ CLI, script legacy, Dockerfile, Service Worker và tài liệu

- **Decision**:
  - Xóa `scripts/backup-db.ts` và lệnh `"db:backup"` khỏi `package.json`.
  - Xóa `scripts/migrate-sqlite-to-postgres.ts` và lệnh `"db:migrate:from-sqlite"` khỏi `package.json` vì script này phụ thuộc trực tiếp vào `src/features/database-backup/server/backupServerService` (`restoreFromJsonDump`, `syncPostgresSequences`, `getDatabaseStats`) và thư mục `backups/*.json`, đồng thời dự án đã hoàn tất chuyển sang PostgreSQL.
  - Cập nhật `Dockerfile`: xóa `RUN mkdir -p /app/backups` (và chú thích `# Ensure backups directory exists`); có thể giữ `postgresql-client` hoặc bỏ nếu không còn lệnh nào dùng (đánh giá: chỉ bỏ phần thư mục `backups`, và bỏ `postgresql-client` vì không có script nào trong repo gọi `pg_dump`/`psql`, giúp image gọn nhẹ hơn).
  - Cập nhật `public/sw.js`: xóa regex `/\/api\/backup/` khỏi `EXCLUDE_URL_PATTERNS`.
  - Cập nhật `MIGRATION_GUIDE.md`: gỡ bỏ các mục hướng dẫn `npm run db:backup`, `npm run db:migrate:from-sqlite`, thư mục `backups/` và mục phục hồi dữ liệu trên giao diện Web Admin.
  - Giữ nguyên dòng `backups/` trong `.gitignore` (hoặc giữ rule ignore dumps) để các tệp `.sql` cục bộ chưa theo dõi sẵn có trên máy người dùng không bị vô tình đẩy vào Git (theo Assumptions của spec).
- **Rationale**: `tsconfig.json` bao gồm `"**/*.ts"` nên bất kỳ script nào trong `scripts/` còn import `backupServerService` sẽ làm lỗi `tsc --noEmit` và `next build`. Xử lý đồng bộ đảm bảo dự án sạch 100% và build không lỗi (FR-010, FR-011).
- **Alternatives considered**:
  - *Tách riêng logic `restoreFromJsonDump` để giữ `scripts/migrate-sqlite-to-postgres.ts`*: Phải duy trì hơn 170 dòng mã khôi phục JSON chỉ cho một script di chuyển SQLite cũ đã hoàn thành, đi ngược mục tiêu xóa sạch mã backup/restore. Bị loại bỏ.

### Decision 8: Chiến lược kiểm thử và xác minh

- **Decision**: Dự án chưa cài đặt framework unit test (Jest/Vitest); quy trình kiểm chứng hiện hành dựa trên kiểm tra kiểu tĩnh (`npm run lint` → `tsc --noEmit`), build production (`npm run build` → `prisma generate && next build --webpack`), quét mã tồn dư (`rg`), và kiểm thử tích hợp/E2E trên server chạy thực (HTTP status checks + Playwright/trình duyệt).
- **Rationale**: Phù hợp trực tiếp với cấu hình thực tế của `package.json` và không thêm phụ thuộc mới ngoài phạm vi tính năng.
- **Alternatives considered**:
  - *Cài đặt thêm Vitest/Jest chỉ cho tác vụ xóa tính năng*: Vượt phạm vi yêu cầu, tăng độ phức tạp không cần thiết. Bị loại bỏ.
