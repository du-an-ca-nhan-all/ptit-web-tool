# Tasks: Màn Hình Quản Lý Toàn Bộ Sinh Viên (Quản Trị Viên)

**Input**: Design documents from `/specs/007-admin-students-management/`  
**Prerequisites**: `plan.md` (required), `spec.md` (required), `research.md`, `data-model.md`, `contracts/admin-students-api.md`, `quickstart.md`

**Tests**: Bao gồm unit tests xác thực cho bộ xuất Excel OOXML (`.xlsx`), bộ xây dựng truy vấn lọc/sắp xếp đa chiều và rào chắn an toàn (self-protection & delete guard) để đảm bảo chất lượng triển khai.

**Organization**: Các nhiệm vụ được phân theo từng User Story (`US1` → `US5`) để mỗi phần có thể triển khai và kiểm chứng độc lập.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Có thể thực hiện song song (khác tệp, không phụ thuộc nhiệm vụ chưa hoàn tất)
- **[Story]**: Ánh xạ về User Story tương ứng (`[US1]`, `[US2]`, `[US3]`, `[US4]`, `[US5]`)
- Mỗi nhiệm vụ ghi rõ đường dẫn tệp cụ thể

## Phase 1: Setup (Shared Types, Constants & Activity Actions)

**Purpose**: Khởi tạo cấu trúc feature, kiểu dữ liệu chung, cấu hình cột/nhãn và các mã hành động nhật ký hệ thống

- [X] T001 [P] Create shared domain DTOs, filter state, KPI stats, and column visibility types in src/features/admin-students/types/adminStudents.types.ts
- [X] T002 [P] Create column definitions, 5 preset column groups, and Vietnamese status/role/portal option labels in src/features/admin-students/constants/columns.ts
- [X] T003 [P] Create Zod validation schemas for list query, student creation, profile/account updates, permanent deletion, and direct portal sync in src/features/admin-students/schemas/adminStudents.schema.ts
- [X] T004 [P] Add admin student management audit actions (`CREATE_STUDENT`, `ADMIN_CREATE_ACCOUNT`, `ADMIN_LOCK_ACCOUNT`, `ADMIN_UNLOCK_ACCOUNT`, `ADMIN_UPDATE_USER_ROLE`, `ADMIN_SYNC_STUDENT_DATA`, `ADMIN_EXPORT_STUDENTS`) in src/features/activity-logs/types/activityLogActions.ts

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Hạ tầng xác thực quản trị, định tuyến/menu khu vực Quản Trị Viên, bộ xây dựng truy vấn lọc-sắp xếp, và cập nhật hiệu lực khóa tài khoản

**⚠️ CRITICAL**: Cần hoàn thành trước khi triển khai các User Story phía sau

- [X] T005 [P] Implement strict Admin authentication/authorization guard (`requireAdminAuth`) and self-protection helpers in src/features/admin-students/server/adminAuthGuard.ts
- [X] T006 [P] Enforce locked-account (`!user.isActive`) session rejection for non-impersonated sessions in src/lib/auth.ts
- [X] T007 [P] Implement multi-dimensional Prisma filter `where` builder, active-filter detector, and sort `orderBy` mapper in src/features/admin-students/server/adminStudentsQueryBuilder.ts
- [X] T008 [P] Register `admin_students` tab in navigation types, constants, subpath maps, and path builder in src/types/navigation/types.ts, src/types/navigation/constants.ts, src/types/navigation/utils.ts, and src/hooks/use-home-state/constants.ts
- [X] T009 [P] Add "Quản Lý Sinh Viên" menu item inside Admin sidebar section in src/components/layout/sidebar/AdminNavSection.tsx

**Checkpoint**: Hạ tầng bảo mật Admin, điều hướng `/admin/students`, và bộ xây dựng truy vấn đã sẵn sàng

---

## Phase 3: User Story 1 - Bảng điều khiển thống kê tổng quan sinh viên, tài khoản và kết nối (Priority: P1) 🎯 MVP

**Goal**: Hiển thị đầy đủ 5 nhóm thống kê toàn hệ thống (học vụ, tài khoản, độ đầy đủ liên hệ, cổng trường & Telegram, học tập & thi cử) với chuyển đổi Toàn hệ thống ↔ Theo bộ lọc hiện tại và nhấn thẻ KPI để lọc nhanh

**Independent Test**: Mở `/admin/students` với tài khoản Admin, xác nhận cả 5 nhóm chỉ số thống kê khớp toàn hệ thống, nhấn một chỉ số để lọc nhanh, và bật nút chuyển sang chế độ thống kê "Theo bộ lọc hiện tại" khi có bộ lọc đang bật

### Implementation for User Story 1

- [X] T010 [US1] Implement parallel real-time `computeAdminStudentsStats` service (supporting both global and filtered `where` scopes) in src/features/admin-students/server/adminStudentsStatsService.ts
- [X] T011 [P] [US1] Build interactive 5-group KPI dashboard panel with Global ↔ Filtered toggle and click-to-filter actions in src/features/admin-students/components/AdminStudentsStatsPanel.tsx
- [X] T012 [P] [US1] Build page header displaying total/filtered counts and primary admin toolbar buttons (Thêm sinh viên, Xuất Excel, Tải lại) in src/features/admin-students/components/AdminStudentsHeader.tsx

**Checkpoint**: Dịch vụ và giao diện thống kê tổng quan cho Quản trị viên đã sẵn sàng kết nối dữ liệu

---

## Phase 4: User Story 2 - Danh sách sinh viên chuyên sâu và hồ sơ chi tiết toàn diện 360° (Priority: P1)

**Goal**: Truy vấn và hiển thị bảng quản trị chuyên sâu đầy đủ trường thông tin (gồm cả số CMND/CCCD trực tiếp không che bớt), hỗ trợ chuyển đổi 5 nhóm cột cài sẵn + bật/tắt từng cột, hiển thị responsive desktop/mobile, và mở khung Hồ sơ 360° kèm 20 hoạt động gần nhất

**Independent Test**: Duyệt bảng danh sách quản trị ở desktop & mobile, chuyển đổi các nhóm cột cài sẵn và ẩn/hiện từng cột, mở khung Hồ sơ 360° của một sinh viên để kiểm tra toàn bộ thông tin cá nhân, liên hệ, tài khoản, chi tiết cổng ngoài, Telegram, học tập, lịch thi và nhật ký hoạt động

### Implementation for User Story 2

- [X] T013 [US2] Implement `listAdminStudents`, `getAdminStudentDetail` (360° view + `deleteGuard` + recent 20 `ActivityLog`), and row projection helpers in src/features/admin-students/server/adminStudentsReadService.ts
- [X] T014 [US2] Create `GET /api/admin/students` route handler returning paginated rows, classes list, `globalStats`, and `filteredStats` in src/app/api/admin/students/route.ts
- [X] T015 [US2] Create `GET /api/admin/students/[maSV]` route handler returning full 360° detail payload in src/app/api/admin/students/[maSV]/route.ts
- [X] T016 [P] [US2] Build dense desktop table with sticky student identity column, dynamic column visibility, direct full CMND/CCCD display, portal/telegram/academic badges, and row actions in src/features/admin-students/components/AdminStudentsTable.tsx
- [X] T017 [P] [US2] Build responsive mobile student cards with expandable details and quick actions in src/features/admin-students/components/AdminStudentsMobileCards.tsx
- [X] T018 [P] [US2] Build pagination and page-size selector component in src/features/admin-students/components/AdminStudentsPagination.tsx
- [X] T019 [P] [US2] Build comprehensive 360° slide-over drawer displaying profile, account, portal connection details/errors, Telegram settings, grades/LMS/timetable/exams, and recent activity logs in src/features/admin-students/components/StudentDetailDrawer.tsx

**Checkpoint**: Danh sách chuyên sâu, cấu hình cột và Hồ sơ 360° hoạt động đầy đủ từ backend tới UI

---

## Phase 5: User Story 3 - Bộ lọc đa chiều, tìm kiếm toàn văn và sắp xếp nâng cao (Priority: P1)

**Goal**: Cung cấp thanh tìm kiếm đa trường (mã SV, họ tên, SĐT, email 1/2, CMND/CCCD, lớp, ghi chú), bảng lọc nâng cao đa chiều, thẻ lọc đang bật kèm xóa từng mục / xóa tất cả, sắp xếp toàn cục và quản lý trạng thái đồng bộ trên client

**Independent Test**: Kết hợp ít nhất 3 bộ lọc cùng lúc, dùng ô tìm kiếm theo SĐT/CCCD/email/ghi chú, đổi tiêu chí sắp xếp (Lần đăng nhập gần nhất, GPA, Tên, Ngày tạo), kiểm tra nhãn lọc đang bật và bấm "Xóa tất cả bộ lọc"

### Implementation for User Story 3

- [X] T020 [US3] Build multi-field search bar, collapsible advanced multi-dimensional filter panel, active filter chips, sort controls, and column preset/visibility picker in src/features/admin-students/components/AdminStudentsFiltersBar.tsx
- [X] T021 [US3] Implement `useAdminStudents` hook managing filter state, debounced search, sort, pagination, Global/Filtered stats scope toggle, session-persisted column visibility, detail drawer, and modal workflows in src/features/admin-students/hooks/useAdminStudents.ts

**Checkpoint**: Bộ lọc đa chiều, tìm kiếm, sắp xếp và đồng bộ trạng thái hoàn chỉnh

---

## Phase 6: User Story 4 - Bộ thao tác quản trị sinh viên và tài khoản trực tiếp (Priority: P2)

**Goal**: Cho phép Quản trị viên thêm/sửa hồ sơ sinh viên, chuyển lớp, đổi trạng thái học tập, tạo tài khoản/đặt lại mật khẩu, khóa/mở khóa tài khoản, phân quyền vai trò, đăng nhập giả lập, xem lịch thi, mở hộp thoại đồng bộ trực tiếp từng cổng trường, và xóa vĩnh viễn có rào chắn an toàn kèm ghi vết `ActivityLog`

**Independent Test**: Thực hiện tạo mới, sửa hồ sơ, khóa/mở khóa tài khoản, đổi vai trò, đặt lại mật khẩu, thử tự khóa/tự gỡ quyền/tự xóa (xác nhận bị chặn), chạy hộp thoại đồng bộ từng cổng trường, thử xóa sinh viên có lịch thi/đối soát (xác nhận bị chặn), xóa sinh viên kiểm thử hợp lệ kèm nhập Mã SV xác nhận, và kiểm tra `ActivityLog`

### Implementation for User Story 4

- [X] T022 [P] [US4] Implement student create, profile update, account management (create/lock/unlock/update roles with self-protection), and guarded transactional permanent delete service in src/features/admin-students/server/adminStudentsMutationService.ts
- [X] T023 [P] [US4] Implement direct per-target single-student portal sync service (`PROFILE`, `TIMETABLE`, `GRADES_QLDT`, `GRADES_SLINK`, `LMS`) with per-target error isolation in src/features/admin-students/server/adminStudentSyncService.ts
- [X] T024 [US4] Add `POST` handler (create student) in src/app/api/admin/students/route.ts and `PATCH`/`DELETE` handlers in src/app/api/admin/students/[maSV]/route.ts with strict Zod validation, self-protection, delete guards, and `ActivityLog` recording
- [X] T025 [US4] Create `POST /api/admin/students/[maSV]/sync` route handler executing direct selected portal sync targets and logging audit entry in src/app/api/admin/students/[maSV]/sync/route.ts
- [X] T026 [P] [US4] Build Create/Edit Student form modal (full profile fields + optional account creation when adding new student) in src/features/admin-students/components/StudentFormModal.tsx
- [X] T027 [P] [US4] Build Account & Role Management modal (create account, lock/unlock with confirmation, multi-role checkboxes with self-protection guards) in src/features/admin-students/components/StudentAccountModal.tsx
- [X] T028 [P] [US4] Build Direct Portal Sync modal with per-target checkboxes (pre-checked by linked portals) and live per-target result report in src/features/admin-students/components/StudentSyncModal.tsx
- [X] T029 [P] [US4] Build Guarded Permanent Delete modal displaying related data summary, blocking warning when exams/envelopes/self exist, and exact `maSV` confirmation input in src/features/admin-students/components/StudentDeleteModal.tsx

**Checkpoint**: Toàn bộ thao tác quản trị sinh viên & tài khoản hoạt động an toàn và được ghi nhật ký đầy đủ

---

## Phase 7: User Story 5 - Xuất dữ liệu báo cáo quản trị theo bộ lọc (Priority: P3)

**Goal**: Xuất toàn bộ sinh viên khớp bộ lọc và thứ tự sắp xếp hiện tại ra tệp Excel `.xlsx` chuẩn OOXML chứa đầy đủ toàn bộ cột quản trị, bảo toàn số 0 đầu cho SĐT/CMND-CCCD, tiếng Việt có dấu chuẩn và không lộ mật khẩu/token

**Independent Test**: Áp dụng bộ lọc và ẩn một số cột trên bảng, bấm xuất Excel `.xlsx`, kiểm tra tệp tải về chứa đủ toàn bộ dòng khớp bộ lọc, đủ toàn bộ cột quản trị, số 0 đầu không bị mất và không có mật khẩu/token

### Implementation for User Story 5

- [X] T030 [P] [US5] Implement zero-dependency OOXML Excel `.xlsx` workbook builder preserving inline string leading zeros and UTF-8 Vietnamese characters in src/lib/xlsx-export.ts
- [X] T031 [US5] Implement admin students Excel export service formatting all full admin columns (excluding passwords/secrets) in src/features/admin-students/server/adminStudentsExportService.ts
- [X] T032 [US5] Create `GET /api/admin/students/export` route handler streaming `.xlsx` binary attachment with timestamped filename and `ActivityLog` audit in src/app/api/admin/students/export/route.ts

**Checkpoint**: Xuất báo cáo `.xlsx` đầy đủ cột hoạt động mượt và an toàn

---

## Phase 8: Assembly, Wiring, Automated Tests & Polish

**Purpose**: Ghép nối màn hình chính vào layout ứng dụng, viết unit tests xác thực, chạy kiểm tra kiểu/build và đối soát với `spec.md`

- [X] T033 Assemble `AdminStudentsManager` orchestrator connecting header, stats panel, filters bar, table, mobile cards, pagination, 360° drawer, `AdminResetPasswordModal`, and all admin modals in src/features/admin-students/components/AdminStudentsManager.tsx and export via src/features/admin-students/index.ts
- [X] T034 Wire `admin_students` tab to render `AdminStudentsManager` (strictly when `isAdmin`) with `onSelectStudentSchedule`, `onImpersonate`, `onClassClick`, and `activeBatch` in src/components/layout/home-main-content/renderAdminAndUserTabs.tsx
- [X] T035 [P] Add unit tests verifying OOXML `.xlsx` archive integrity, XML validity, leading-zero preservation, Vietnamese UTF-8 handling, and secret exclusion in tests/admin-students/xlsxExport.test.ts
- [X] T036 [P] Add unit tests verifying multi-dimensional filter `where` builder, sort mapping, role normalization, self-protection guards, and delete guard logic in tests/admin-students/adminStudentsQueryAndGuards.test.ts
- [X] T037 Run full verification suite (`npm run lint`, `npx tsx --test tests/admin-students/*.test.ts`, `npm run build`) and resolve any type, lint, test, or build issues

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: Không phụ thuộc — có thể chạy song song toàn bộ (`T001`–`T004`).
- **Phase 2 (Foundational)**: Phụ thuộc Phase 1 — các nhiệm vụ `T005`–`T009` độc lập nhau, có thể chạy song song.
- **Phase 3 (US1)**, **Phase 4 (US2)**, **Phase 5 (US3)**: Phụ thuộc Phase 2; các component UI (`T011`, `T012`, `T016`–`T019`, `T020`) có thể viết song song với server services (`T010`, `T013`).
- **Phase 6 (US4)**: Phụ thuộc Phase 2 & `T013`/`T014`/`T015` (cùng route files cho `POST`/`PATCH`/`DELETE`); các modal (`T026`–`T029`) độc lập và chạy song song được.
- **Phase 7 (US5)**: Phụ thuộc `T005`, `T007`, `T013`; `T030` độc lập hoàn toàn.
- **Phase 8 (Assembly & Verification)**: Phụ thuộc Phase 3–7 hoàn tất (`T033` → `T034` → `T035`/`T036` → `T037`).

### Implementation Strategy

- **MVP Core (Phase 1–5)**: Thống kê toàn diện + Bảng chuyên sâu + Hồ sơ 360° + Bộ lọc đa chiều & Sắp xếp.
- **Full Operational Power (Phase 6–7)**: Đầy đủ thao tác quản trị sinh viên/tài khoản, đồng bộ cổng trường trực tiếp, xóa vĩnh viễn an toàn và xuất Excel `.xlsx`.
- **Verification (Phase 8)**: Tích hợp vào shell ứng dụng, chạy unit tests + `tsc --noEmit` + `next build`.

## Phase 9: Convergence

- [X] T038 Add `admin_students` header title mapping in src/components/layout/header/utils.ts per FR-001 (partial)
- [X] T039 Add explicit confirmation step before granting or revoking the `admin` role in src/features/admin-students/components/StudentAccountModal.tsx per FR-013 (partial)
- [X] T040 Surface full per-status, account-activity, password, role, login, and contact/CCCD breakdown counts in src/features/admin-students/components/AdminStudentsStatsPanel.tsx per FR-003 (partial)
