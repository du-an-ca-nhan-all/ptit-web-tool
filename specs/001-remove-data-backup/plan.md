# Implementation Plan: Loại Bỏ Hoàn Toàn Tính Năng Sao Lưu Dữ Liệu

**Branch**: `001-remove-data-backup` | **Date**: 2026-12-13 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/001-remove-data-backup/spec.md`

## Summary

Loại bỏ hoàn toàn tính năng Sao lưu & Phục hồi Dữ liệu cùng mọi điểm tích hợp liên quan trên toàn bộ ứng dụng `ptit-web-tool`: xóa module `src/features/database-backup/` và toàn bộ route API `src/app/api/backup/`, gỡ bỏ mục điều hướng quản trị và lối tắt trên Bảng điều khiển, ngừng tác vụ tự động sao lưu định kỳ trong scheduler, tái cấu trúc tab Quản trị Telegram để loại bỏ hoàn toàn phần sao lưu trong khi vẫn bảo toàn cấu hình thông báo quản trị cho các sự kiện vận hành không liên quan (đăng ký tài khoản mới, nhập đợt thi mới), dọn dẹp cấu hình `GlobalConfig`, nhãn Nhật ký Hoạt động (bảo toàn bản ghi lịch sử cũ), công cụ dòng lệnh (`scripts/backup-db.ts` và script di chuyển SQLite cũ phụ thuộc vào service sao lưu), `Dockerfile`, `public/sw.js` và tài liệu `MIGRATION_GUIDE.md`.

## Technical Context

**Language/Version**: TypeScript 5.8, Node.js 20, React 19, Next.js 16.3.1 (App Router)

**Primary Dependencies**: Next.js, React, Prisma ORM (`@prisma/client` 6.19.3), Tailwind CSS 4, Lucide React, Zod 4

**Storage**: PostgreSQL 16 (qua Prisma); bảng `GlobalConfig` lưu cấu hình dạng key-value JSON và bảng `ActivityLog` lưu nhật ký lịch sử (không thay đổi schema Prisma, không xóa bản ghi lịch sử). Thư mục đĩa cục bộ `backups/` không còn được ứng dụng sử dụng.

**Testing**: Kiểm tra kiểu tĩnh (`npm run lint` / `tsc --noEmit`), kiểm tra build production (`npm run build` / `prisma generate && next build --webpack`), quét mã tồn dư (`rg`), và kiểm chứng tích hợp HTTP/UI theo [quickstart.md](./quickstart.md) (dự án chưa cài unit test runner).

**Target Platform**: Linux Docker container (Node.js 20 Alpine) & trình duyệt Web hiện đại (PWA)

**Project Type**: Full-stack Web Application (Next.js App Router monolith với kiến trúc feature-first trong `src/features/` và API routes trong `src/app/api/`)

**Performance Goals**: Giảm tải chạy nền (loại bỏ kiểm tra auto-backup mỗi 5 phút và bỏ 1 request HTTP thừa tới `/api/backup` mỗi khi mở màn hình Quản trị Telegram); giữ nguyên thời gian tải và phản hồi của mọi màn hình quản trị còn lại.

**Constraints**: Không phá vỡ thông báo Telegram quản trị cho các sự kiện không liên quan (đăng ký mới, import đợt thi, thay đổi lịch thi QLĐT); không mất hay gây lỗi hiển thị các bản ghi `ActivityLog` lịch sử; không xóa phá hủy tệp sao lưu cũ có sẵn ngoài mã nguồn trên ổ đĩa cục bộ; không gây lỗi khi đọc dữ liệu JSON cũ trong `GlobalConfig`.

**Scale/Scope**: Khoảng ~60 tệp chịu tác động (xóa trọn 2 thư mục tính năng/API và 2 script CLI; chỉnh sửa ~20 tệp tích hợp điều hướng, Telegram, GlobalConfig, Activity Logs, Dockerfile, Service Worker và tài liệu).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **Constitution Status**: Tệp `.specify/memory/constitution.md` hiện vẫn là mẫu khởi tạo chưa tùy biến (chưa phê chuẩn các nguyên tắc riêng của dự án).
- **Applied Baseline Gates (Pre-Phase 0 & Post-Phase 1)**:
  1. **Zero Regression on Unrelated Features**: Bảo toàn 100% chức năng thông báo quản trị Telegram không liên quan đến sao lưu, lịch chạy scheduler còn lại, và toàn bộ chức năng học vụ/đợt thi. — **PASS** (đã thiết kế tách `ADMIN_ALERTS` độc lập khỏi backup trong `research.md` và `contracts/api-and-ui-contracts.md`).
  2. **Non-Destructive Data Integrity**: Không xóa dữ liệu `ActivityLog` lịch sử, không cần migration phá hủy schema PostgreSQL, không tự động xóa tệp cục bộ sẵn có trên ổ đĩa người dùng. — **PASS** (đã kiểm chứng trong `data-model.md`).
  3. **Clean Architecture & Modularity**: Xóa sạch module/route chết thay vì ẩn tạm; giữ kích thước tệp gọn gàng, đặt tên đúng vai trò mới (`AdminAlertsTab`, `useAdminAlertsConfig`). — **PASS**.
  4. **Verifiable Build & Runtime Contracts**: Có quy trình xác minh đầy đủ (zero residual references, `tsc --noEmit`, `next build`, HTTP 404, UI fallback). — **PASS** (đã tài liệu hóa trong `quickstart.md`).

## Project Structure

### Documentation (this feature)

```text
specs/001-remove-data-backup/
├── plan.md                              # Kế hoạch triển khai này
├── research.md                          # Phase 0: Khảo sát mã nguồn & 8 quyết định kỹ thuật
├── data-model.md                        # Phase 1: Tác động GlobalConfig, ActivityLog & thực thể bị gỡ
├── quickstart.md                        # Phase 1: Hướng dẫn kiểm chứng end-to-end
├── contracts/
│   └── api-and-ui-contracts.md          # Phase 1: Hợp đồng API 404, Telegram Admin API & UI/Nav
└── checklists/
    └── requirements.md                  # Checklist kiểm định chất lượng đặc tả
```

### Source Code (repository root)

```text
src/
├── app/
│   └── api/
│       ├── backup/                                      # [DELETE ENTIRE DIRECTORY]
│       │   ├── route.ts
│       │   └── route/
│       │       ├── auth.ts
│       │       ├── downloadHandlers.ts
│       │       ├── restoreHandlers.ts
│       │       ├── snapshotHandlers.ts
│       │       └── telegramHandlers.ts
│       └── telegram-config/
│           └── route/
│               └── adminBotActions.ts                   # [MODIFY] Bỏ notifyOnDbBackup/Restore & sửa nội dung ping test
├── components/
│   └── layout/
│       ├── header/utils.ts                              # [MODIFY] Bỏ case 'database_backup'
│       ├── home-main-content/renderAdminAndUserTabs.tsx # [MODIFY] Bỏ import & render DatabaseBackupManager
│       └── sidebar/AdminNavSection.tsx                  # [MODIFY] Bỏ nút 'Sao Lưu Dữ Liệu DB'
├── features/
│   ├── activity-logs/
│   │   ├── components/activity-logs-manager/
│   │   │   └── actionConfigs.ts                         # [MODIFY] Bỏ 8 action backup/restore & dọn unused icons
│   │   └── types/activityLogActions.ts                  # [MODIFY] Bỏ 8 action backup/restore & đổi nhãn SYSTEM -> 'Hệ Thống'
│   ├── dashboard/
│   │   └── components/AdminSystemHealthCard.tsx         # [MODIFY] Bỏ nút lối tắt 'Sao Lưu DB' & icon Archive
│   ├── database-backup/                                 # [DELETE ENTIRE DIRECTORY]
│   │   ├── index.ts
│   │   ├── components/
│   │   ├── server/
│   │   └── types/
│   └── telegram/
│       ├── components/
│       │   ├── AdminTelegramBotManager.tsx              # [MODIFY] Đổi BACKUP_ALERTS -> ADMIN_ALERTS & dùng useAdminAlertsConfig
│       │   └── admin-telegram-bot-manager/
│       │       ├── AdminHeaderBanner.tsx                # [MODIFY] Đổi tab 5 thành 'Cấu Hình Thông Báo Admin'
│       │       ├── AdminAlertsTab.tsx                   # [RENAME/REFACTOR from BackupAlertsTab.tsx]
│       │       ├── AdminAlertsSidebar.tsx               # [RENAME/REFACTOR from BackupAlertsSidebar.tsx - bỏ thẻ gửi backup]
│       │       ├── AdminEventTriggersSection.tsx        # [RENAME/REFACTOR from BackupEventTriggersSection.tsx - bỏ 2 checkbox DB]
│       │       ├── BackupScheduleSection.tsx            # [DELETE]
│       │       ├── useAdminAlertsConfig.ts              # [RENAME/REFACTOR from useBackupAlertsConfig.ts - bỏ gọi /api/backup]
│       │       ├── useGlobalBotConfig.ts                # [MODIFY] Bỏ fetch('/api/backup') & onHydrateBackupConfig
│       │       └── types.ts                             # [MODIFY] Đổi AdminSubTab & AdminDetectTarget
│       └── server/
│           ├── telegramDispatcher.ts                    # [MODIFY] Bỏ export dispatchDatabaseExportOrBackup & dispatchDatabaseRestore
│           ├── telegramScheduler.ts                     # [MODIFY] Bỏ import & lời gọi runDailyAutoBackupScheduler
│           └── telegram-dispatcher/
│               └── adminEvents.ts                       # [MODIFY] Bỏ dispatchDatabaseExportOrBackup & dispatchDatabaseRestore
├── hooks/
│   └── use-home-state/constants.ts                      # [MODIFY] Bỏ 'database_backup' khỏi ADMIN_ONLY_TABS
├── lib/
│   └── globalConfig.ts                                  # [MODIFY] Bỏ BackupTelegramConfigValue, BACKUP_TELEGRAM, fallback & 2 cờ DB
└── types/
    └── navigation/
        ├── constants.ts                                 # [MODIFY] Bỏ 'database_backup', 'database-backup', 'saoluu'
        ├── types.ts                                     # [MODIFY] Bỏ 'database_backup' khỏi NavigationTab
        └── utils.ts                                     # [MODIFY] Bỏ case 'database_backup' trong getNavigationPath

scripts/
├── backup-db.ts                                         # [DELETE]
└── migrate-sqlite-to-postgres.ts                        # [DELETE] (phụ thuộc trực tiếp backupServerService & backups/*.json)

public/
└── sw.js                                                # [MODIFY] Bỏ /\/api\/backup/ khỏi EXCLUDE_URL_PATTERNS

Dockerfile                                               # [MODIFY] Bỏ mkdir -p /app/backups & postgresql-client
package.json                                             # [MODIFY] Bỏ script db:backup và db:migrate:from-sqlite
MIGRATION_GUIDE.md                                       # [MODIFY] Gỡ các mục hướng dẫn sao lưu/phục hồi & di chuyển SQLite cũ
```

**Structure Decision**: Giữ nguyên cấu trúc Next.js App Router monolith theo feature (`src/features/*`, `src/app/api/*`, `src/components/layout/*`, `src/lib/*`). Mọi thành phần chỉ phục vụ sao lưu được xóa trọn thư mục/tệp; các thành phần dùng chung với thông báo quản trị Telegram được đổi tên và tinh gọn ngay trong `src/features/telegram/components/admin-telegram-bot-manager/` để giữ kiến trúc đồng nhất.

## Complexity Tracking

Không có vi phạm Constitution Gate nào cần ngoại lệ hay giải trình độ phức tạp.
