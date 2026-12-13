---

description: "Task list for removing the data backup feature and all related integrations"
---

# Tasks: Loại Bỏ Hoàn Toàn Tính Năng Sao Lưu Dữ Liệu

**Input**: Design documents from `/specs/001-remove-data-backup/`

**Prerequisites**: `plan.md` (required), `spec.md` (required for user stories), `research.md`, `data-model.md`, `contracts/api-and-ui-contracts.md`, `quickstart.md`

**Tests**: Dự án chưa cài đặt framework unit test; kiểm chứng được thực hiện bằng kiểm tra tĩnh (`npm run lint`), production build (`npm run build`), quét mã tồn dư và các kịch bản trong `quickstart.md` (không sinh thêm bộ unit test mới vì đặc tả không yêu cầu TDD).

**Organization**: Tasks được phân nhóm theo User Story (`US1`, `US2`, `US3`) để từng giai đoạn có thể triển khai và kiểm chứng độc lập mà vẫn giữ trạng thái biên dịch TypeScript sạch tại mọi checkpoint.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Có thể chạy song song (các tệp khác nhau, không phụ thuộc vào task chưa hoàn tất)
- **[Story]**: Nhãn User Story tương ứng (`[US1]`, `[US2]`, `[US3]`)
- Mỗi task đều nêu rõ đường dẫn tệp chính xác tính từ thư mục gốc dự án

## Path Conventions

- Next.js App Router monolith: `src/app/`, `src/components/`, `src/features/`, `src/hooks/`, `src/lib/`, `src/types/`, `scripts/`, `public/`, root configs (`package.json`, `Dockerfile`, `MIGRATION_GUIDE.md`)

---

## Phase 1: Setup (Baseline Verification)

**Purpose**: Xác nhận trạng thái sạch ban đầu trước khi xóa bỏ tính năng

- [X] T001 Run baseline TypeScript check (`npm run lint`) against `tsconfig.json` and confirm `.gitignore` retains the `backups/` ignore rule to protect pre-existing untracked local dump files

---

## Phase 2: Foundational (Pre-Removal Safety Checks)

**Purpose**: Xác nhận không cần thay đổi lược đồ CSDL và không ảnh hưởng dữ liệu lịch sử trước khi bắt đầu từng User Story

- [X] T002 Verify `prisma/schema.prisma` contains no backup-specific models and confirm fallback rendering for unknown action keys in `src/features/activity-logs/components/activity-logs-manager/ActivityLogsDesktopTable.tsx`, `ActivityLogsMobileList.tsx`, and `ActivityLogMetadataModal.tsx`

**Checkpoint**: Nền tảng sẵn sàng — có thể bắt đầu triển khai các User Story theo thứ tự ưu tiên (P1 → P1 → P2).

---

## Phase 3: User Story 1 - Gỡ bỏ giao diện và toàn bộ thao tác Sao lưu & Phục hồi Dữ liệu (Priority: P1) 🎯 MVP

**Goal**: Loại bỏ toàn bộ bề mặt giao diện quản trị, điều hướng, lối tắt bảng điều khiển và API `/api/backup` để người dùng không còn thấy, truy cập hoặc kích hoạt được chức năng sao lưu/phục hồi dữ liệu; mọi đường dẫn cũ tự động chuyển về `/dashboard`.

**Independent Test**: Chạy `npm run lint`, khởi chạy server và xác nhận: (1) Sidebar quản trị không còn mục `Sao Lưu Dữ Liệu DB`, (2) Dashboard không còn nút `Sao Lưu DB`, (3) truy cập `/admin/database-backup`, `/admin/saoluu`, `/database-backup`, `/?tab=database_backup` tự chuyển về `/dashboard`, (4) `GET/POST/DELETE /api/backup` đều trả về `404`.

### Implementation for User Story 1

- [X] T003 [P] [US1] Remove `'database_backup'` from `NavigationTab` union in `src/types/navigation/types.ts`
- [X] T004 [P] [US1] Remove `'database_backup'`, `'database-backup'`, and `'saoluu'` entries from `VALID_NAVIGATION_TABS`, `PATH_TO_TAB_MAP`, and `ADMIN_SUBPATH_MAP` in `src/types/navigation/constants.ts`
- [X] T005 [P] [US1] Remove `case 'database_backup'` branch from `getNavigationPath` in `src/types/navigation/utils.ts`
- [X] T006 [P] [US1] Remove `'database_backup'` from `ADMIN_ONLY_TABS` in `src/hooks/use-home-state/constants.ts`
- [X] T007 [P] [US1] Remove `case 'database_backup'` branch from `getHeaderTitle` in `src/components/layout/header/utils.ts`
- [X] T008 [P] [US1] Remove "Sao Lưu Dữ Liệu DB" navigation button and unused `Archive` icon import in `src/components/layout/sidebar/AdminNavSection.tsx`
- [X] T009 [P] [US1] Remove "Sao Lưu DB" shortcut button and unused `Archive` icon import in `src/features/dashboard/components/AdminSystemHealthCard.tsx`
- [X] T010 [US1] Remove `DatabaseBackupManager` import and `activeTab === 'database_backup'` render block in `src/components/layout/home-main-content/renderAdminAndUserTabs.tsx`
- [X] T011 [P] [US1] Delete the entire backup API directory `src/app/api/backup/` (`route.ts`, `route/auth.ts`, `route/downloadHandlers.ts`, `route/restoreHandlers.ts`, `route/snapshotHandlers.ts`, `route/telegramHandlers.ts`)
- [X] T012 [P] [US1] Delete backup UI components, barrel export, and frontend types (`src/features/database-backup/components/`, `src/features/database-backup/index.ts`, `src/features/database-backup/types/`)

**Checkpoint**: User Story 1 hoàn tất (MVP) — toàn bộ UI và API sao lưu/phục hồi đã bị gỡ bỏ và biên dịch sạch (phần server service tạm còn lại chỉ để phục vụ bước gỡ dần ở US2/US3).

---

## Phase 4: User Story 2 - Ngừng sao lưu tự động định kỳ và loại bỏ phần sao lưu khỏi Quản trị Telegram (Priority: P1)

**Goal**: Chấm dứt hoàn toàn tác vụ tự động sao lưu hằng ngày trong scheduler, gỡ bỏ mọi thành phần sao lưu/gửi backup tức thì/cảnh báo DB khỏi Quản trị Telegram, đồng thời bảo toàn nguyên vẹn luồng cấu hình và gửi thông báo quản trị cho các sự kiện không liên quan (đăng ký mới, import đợt thi mới, thay đổi lịch thi).

**Independent Test**: Chạy `npm run lint`, kiểm tra `/api/cron/telegram-scheduler` không chạy backup, mở `/admin/telegram` tab 5 (`5. Cấu Hình Thông Báo Admin`) xác nhận không còn request tới `/api/backup`, không còn lịch auto-backup/nút gửi backup/checkbox DB, và lưu cấu hình + Ping Test gửi thông báo quản trị thành công.

### Implementation for User Story 2

- [X] T013 [P] [US2] Remove `runDailyAutoBackupScheduler` import and invocation from `runTelegramSchedulerTasks` in `src/features/telegram/server/telegramScheduler.ts`
- [X] T014 [P] [US2] Remove `dispatchDatabaseExportOrBackup` and `dispatchDatabaseRestore` functions from `src/features/telegram/server/telegram-dispatcher/adminEvents.ts`
- [X] T015 [US2] Remove `dispatchDatabaseExportOrBackup` and `dispatchDatabaseRestore` re-exports from `src/features/telegram/server/telegramDispatcher.ts` (depends on T014)
- [X] T016 [P] [US2] Remove `notifyOnDbBackup` and `notifyOnDbRestore` fields from `TelegramAdminConfigValue` and `saveTelegramAdminConfig` in `src/lib/globalConfig.ts`
- [X] T017 [US2] Remove `notifyOnDbBackup`/`notifyOnDbRestore` handling from `SAVE_ADMIN_CONFIG` and remove backup/restore wording from `TEST_ADMIN_TARGET` message in `src/app/api/telegram-config/route/adminBotActions.ts` (depends on T016)
- [X] T018 [P] [US2] Rename `AdminSubTab` member `'BACKUP_ALERTS'` to `'ADMIN_ALERTS'` and `AdminDetectTarget` member `'BACKUP'` to `'ADMIN_ALERTS'` in `src/features/telegram/components/admin-telegram-bot-manager/types.ts`
- [X] T019 [P] [US2] Delete `src/features/telegram/components/admin-telegram-bot-manager/BackupScheduleSection.tsx`
- [X] T020 [P] [US2] Replace `BackupAlertsSidebar.tsx` with `src/features/telegram/components/admin-telegram-bot-manager/AdminAlertsSidebar.tsx` keeping only the Chat ID guide card and removing the "Sao Lưu & Gửi Ngay" card
- [X] T021 [P] [US2] Replace `BackupEventTriggersSection.tsx` with `src/features/telegram/components/admin-telegram-bot-manager/AdminEventTriggersSection.tsx` keeping Bot selection and `notifyOnNewUser`/`notifyOnExamBatchImport` checkboxes while removing `notifyOnDbBackup`/`notifyOnDbRestore`
- [X] T022 [P] [US2] Replace `useBackupAlertsConfig.ts` with `src/features/telegram/components/admin-telegram-bot-manager/useAdminAlertsConfig.ts` removing all `/api/backup` fetches, backup schedule/instant-send state, and DB alert flags, and passing actual `telNotifyOnExamBatchImport` value to `SAVE_ADMIN_CONFIG`
- [X] T023 [US2] Replace `BackupAlertsTab.tsx` with `src/features/telegram/components/admin-telegram-bot-manager/AdminAlertsTab.tsx` using `AdminEventTriggersSection`, `AdminAlertsSidebar`, and `useAdminAlertsConfig` with updated admin-alert headings and button labels (depends on T020, T021, T022)
- [X] T024 [P] [US2] Remove `fetch('/api/backup')` call and `onHydrateBackupConfig` prop/handler from `src/features/telegram/components/admin-telegram-bot-manager/useGlobalBotConfig.ts`
- [X] T025 [P] [US2] Update tab 5 button (`'ADMIN_ALERTS'`, icon, and label `"5. Cấu Hình Thông Báo Admin"`) in `src/features/telegram/components/admin-telegram-bot-manager/AdminHeaderBanner.tsx` (depends on T018)
- [X] T026 [US2] Update `src/features/telegram/components/AdminTelegramBotManager.tsx` to use `AdminAlertsTab`, `useAdminAlertsConfig`, `'ADMIN_ALERTS'` sub-tab, and updated auto-detect target without backup config hydration (depends on T018, T022, T023, T024, T025)

**Checkpoint**: User Story 1 và User Story 2 đều hoàn tất và kiểm chứng độc lập — không còn tác vụ auto-backup chạy nền và không còn thành phần sao lưu trong Quản trị Telegram.

---

## Phase 5: User Story 3 - Dọn dẹp nhật ký hoạt động, công cụ vận hành, cấu hình triển khai và tài liệu liên quan (Priority: P2)

**Goal**: Xóa sạch phần lõi server service sao lưu còn lại, cấu hình `BACKUP_TELEGRAM`, công cụ CLI sao lưu/migration cũ, nhãn sao lưu trong Nhật ký Hoạt động, thiết lập Docker/Service Worker và tài liệu liên quan đến sao lưu.

**Independent Test**: Xác nhận thư mục `src/features/database-backup/` và các script backup không còn tồn tại, danh mục `SYSTEM` trong `/admin/activity-logs` hiển thị nhãn `Hệ Thống` (bản ghi lịch sử cũ vẫn xem an toàn), `Dockerfile`, `public/sw.js`, `package.json`, `MIGRATION_GUIDE.md` không còn tham chiếu backup, và `npm run lint` + `npm run build` đều pass.

### Implementation for User Story 3

- [X] T027 [P] [US3] Delete `scripts/backup-db.ts` and `scripts/migrate-sqlite-to-postgres.ts`
- [X] T028 [P] [US3] Remove `"db:backup"` and `"db:migrate:from-sqlite"` scripts from `package.json`
- [X] T029 [US3] Delete remaining `src/features/database-backup/` directory (`src/features/database-backup/server/*`) now that all callers are removed (depends on T010, T011, T013, T027)
- [X] T030 [US3] Remove `BackupTelegramConfigValue` interface, `GLOBAL_CONFIG_KEYS.BACKUP_TELEGRAM`, and the `backup_telegram` fallback branch inside `getTelegramAdminConfig()` in `src/lib/globalConfig.ts` (depends on T029)
- [X] T031 [P] [US3] Remove the 8 backup/restore action constants (`DOWNLOAD_BACKUP`, `EXPORT_SQL_DATABASE`, `RESTORE_DATABASE`, `SAVE_BACKUP_TELEGRAM_CONFIG`, `TEST_BACKUP_TELEGRAM`, `SEND_BACKUP_TELEGRAM`, `CREATE_SERVER_BACKUP`, `DELETE_SERVER_BACKUP`) and rename `ACTION_CATEGORIES.SYSTEM.label` to `'Hệ Thống'` in `src/features/activity-logs/types/activityLogActions.ts`
- [X] T032 [P] [US3] Remove the 8 backup/restore entries from `ACTION_CONFIGS` and clean unused icon imports in `src/features/activity-logs/components/activity-logs-manager/actionConfigs.ts`
- [X] T033 [P] [US3] Remove `RUN mkdir -p /app/backups` (and unused `postgresql-client` package) from `Dockerfile`
- [X] T034 [P] [US3] Remove `/\/api\/backup/` pattern from `EXCLUDE_URL_PATTERNS` in `public/sw.js`
- [X] T035 [P] [US3] Remove backup/restore UI instructions, `npm run db:backup`, `npm run db:migrate:from-sqlite`, and `backups/` references from `MIGRATION_GUIDE.md`

**Checkpoint**: Toàn bộ 3 User Story đã hoàn tất — 100% mã nguồn, cấu hình, script và tài liệu liên quan đến tính năng sao lưu đã được gỡ sạch.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Kiểm tra tồn dư toàn dự án, kiểm chứng biên dịch/build và chạy xác minh đầu-cuối theo `quickstart.md`

- [X] T036 Run residual reference scan (`rg`) across `src/`, `scripts/`, `public/`, `package.json`, `Dockerfile`, and `MIGRATION_GUIDE.md` and confirm deleted directories/files no longer exist per `specs/001-remove-data-backup/quickstart.md`
- [X] T037 Run full TypeScript check (`npm run lint`) and production build (`npm run build`) to confirm zero compilation, typing, or bundling errors across the repository
- [X] T038 Execute end-to-end HTTP and UI validation scenarios (404 on `/api/backup`, `/api/cron/telegram-scheduler` clean run, sidebar/dashboard removal, legacy URL fallback to `/dashboard`, Telegram `ADMIN_ALERTS` tab without `/api/backup` calls, and Activity Logs category/legacy rendering) per `specs/001-remove-data-backup/quickstart.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: Bắt đầu ngay lập tức (`T001`).
- **Phase 2 (Foundational)**: Phụ thuộc `T001`; xác nhận an toàn schema & fallback nhật ký (`T002`).
- **Phase 3 (US1 - P1)**: Có thể bắt đầu ngay sau Phase 2; hoàn thiện MVP gỡ UI & API backup.
- **Phase 4 (US2 - P1)**: Có thể chạy song song hoặc ngay sau US1 (chỉ chạm các tệp trong `telegram/`, `telegram-config/`, và 2 trường trong `globalConfig.ts`, không xung đột tệp với US1).
- **Phase 5 (US3 - P2)**: Các task `T027`, `T028`, `T031`–`T035` có thể chạy song song bất cứ lúc nào sau Phase 2; riêng `T029` (xóa trọn `src/features/database-backup/server/`) phụ thuộc `T010`, `T011`, `T013`, `T027` và `T030` (xóa `BACKUP_TELEGRAM` khỏi `globalConfig.ts`) phụ thuộc `T029`.
- **Phase 6 (Polish)**: Phụ thuộc hoàn tất toàn bộ Phase 3, 4 và 5.

### Parallel Opportunities

- **Trong US1**: `T003`, `T004`, `T005`, `T006`, `T007`, `T008`, `T009`, `T011`, `T012` tác động hoàn toàn khác tệp, có thể chạy song song.
- **Trong US2**: `T013`, `T014`, `T016`, `T018`, `T019`, `T020`, `T021`, `T022`, `T024` có thể chạy song song trước khi ghép vào `T015`, `T017`, `T023`, `T025`, `T026`.
- **Trong US3**: `T027`, `T028`, `T031`, `T032`, `T033`, `T034`, `T035` có thể chạy song song trước khi dọn sạch `T029` và `T030`.

---

## Parallel Example: User Story 1

```bash
# Chạy song song nhóm gỡ điều hướng, UI và xóa API/UI backup:
Task: "T003 [P] [US1] Remove 'database_backup' from NavigationTab in src/types/navigation/types.ts"
Task: "T004 [P] [US1] Remove backup path mappings in src/types/navigation/constants.ts"
Task: "T005 [P] [US1] Remove 'database_backup' case in src/types/navigation/utils.ts"
Task: "T008 [P] [US1] Remove sidebar button in src/components/layout/sidebar/AdminNavSection.tsx"
Task: "T009 [P] [US1] Remove dashboard shortcut in src/features/dashboard/components/AdminSystemHealthCard.tsx"
Task: "T011 [P] [US1] Delete src/app/api/backup/"
Task: "T012 [P] [US1] Delete backup UI/types in src/features/database-backup/"
```

## Parallel Example: User Story 2

```bash
# Chạy song song nhóm gỡ scheduler, dispatcher, config và tách component Telegram Admin Alerts:
Task: "T013 [P] [US2] Remove runDailyAutoBackupScheduler in src/features/telegram/server/telegramScheduler.ts"
Task: "T014 [P] [US2] Remove backup/restore dispatchers in src/features/telegram/server/telegram-dispatcher/adminEvents.ts"
Task: "T016 [P] [US2] Remove notifyOnDbBackup/Restore from TelegramAdminConfigValue in src/lib/globalConfig.ts"
Task: "T019 [P] [US2] Delete BackupScheduleSection.tsx"
Task: "T020 [P] [US2] Create AdminAlertsSidebar.tsx (replace BackupAlertsSidebar.tsx)"
Task: "T021 [P] [US2] Create AdminEventTriggersSection.tsx (replace BackupEventTriggersSection.tsx)"
Task: "T022 [P] [US2] Create useAdminAlertsConfig.ts (replace useBackupAlertsConfig.ts)"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Hoàn tất Phase 1 (`T001`) và Phase 2 (`T002`).
2. Hoàn tất Phase 3 (`T003`–`T012` — User Story 1).
3. **STOP & VALIDATE**: Xác nhận không còn giao diện/lối tắt sao lưu và `/api/backup` trả về `404`.

### Full Incremental Delivery

1. Phase 1 + Phase 2 → Xác nhận baseline sạch.
2. Phase 3 (US1) → Gỡ toàn bộ giao diện, điều hướng và HTTP API sao lưu (MVP).
3. Phase 4 (US2) → Ngừng auto-backup nền và làm sạch tab Thông báo Admin Telegram.
4. Phase 5 (US3) → Xóa phần lõi server service sao lưu, CLI scripts, Activity Log labels, Docker/SW và tài liệu.
5. Phase 6 (Polish) → Quét tồn dư, `npm run lint`, `npm run build` và xác minh toàn bộ `quickstart.md`.

---

## Notes

- Không xóa thư mục `backups/` trên ổ đĩa cục bộ nếu chứa tệp `.sql` người dùng đã tạo trước đó; giữ nguyên `backups/` trong `.gitignore`.
- Không tạo Prisma migration phá hủy để giữ nguyên bản ghi lịch sử trong bảng `ActivityLog` và tương thích ngược an toàn với bảng `GlobalConfig`.
- Khi đổi tên các tệp trong `src/features/telegram/components/admin-telegram-bot-manager/`, nhớ xóa các tệp `Backup*.tsx` / `useBackupAlertsConfig.ts` cũ để không để lại mã trùng lặp.
