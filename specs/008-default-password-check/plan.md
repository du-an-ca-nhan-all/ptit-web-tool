# Implementation Plan: Tác Vụ Kiểm Tra Mật Khẩu Mặc Định Cổng QLDTTX Và Hiển Thị Tại Quản Lý Sinh Viên

**Branch**: `008-default-password-check` | **Date**: 2026-12-26 | **Spec**: [spec.md](./spec.md)  
**Input**: Feature specification from `/specs/008-default-password-check/spec.md`

## Summary

Triển khai **Job 8: Kiểm Tra Mật Khẩu Mặc Định QLDTTX (`CHECK_DEFAULT_PASSWORD`)** hoạt động độc lập theo mô hình **Job 7: SĐT & Email TKB** (tách riêng khỏi `SYNC_ALL`, chu kỳ tự động mặc định **50 ngày/lần**, có tùy chọn chạy thủ công **Kiểm tra lại toàn bộ**) và tích hợp đầy đủ kết quả vào màn hình **Quản Lý Toàn Bộ Sinh Viên** (`/admin/students`).

Kiến trúc gồm 4 lớp:
1. **Lớp dữ liệu (Prisma + PostgreSQL)**: Mở rộng bảng `Student` thêm 3 cột trạng thái kiểm tra mật khẩu mặc định (`qldttxDefaultPwdStatus`, `qldttxDefaultPwdCheckedAt`, `qldttxDefaultPwdError`) kèm index — tuyệt đối không lưu mật khẩu hay mã phiên, tự động xóa khi xóa hồ sơ `Student`; tái sử dụng `GlobalSyncBatch.forceRescan` cho chế độ "Kiểm tra lại toàn bộ".
2. **Lớp chuẩn hóa ngày sinh, xác thực QLDTTX & bổ sung hồ sơ tạm thời**:
   - `defaultPasswordNormalizer.ts`: Chuẩn hóa đa định dạng ngày sinh sang 8 chữ số `ddmmyyyy` và kiểm tra tính hợp lệ của ngày lịch (dùng chung backend & client).
   - `defaultPasswordProbe.ts`: Thử xác thực trên `qldttx.pttc1.edu.vn/api/pn-signin`, phân biệt rõ 3 kết quả `USING_DEFAULT`, `CHANGED` và `ERROR` (mạng/timeout/429/5xx/WAF — không bao giờ gán nhầm thành `CHANGED`).
   - `defaultPasswordCheckService.ts`: Điều phối kiểm tra đơn lẻ & hàng loạt cho sinh viên **chưa có tài khoản hệ thống**; khi đăng nhập thành công bằng mật khẩu mặc định, tận dụng phiên tạm thời gọi `fetchStudentInfoFromQLDTTX` để điền bổ sung các trường hồ sơ còn trống (`soDienThoai`, `email1`, `email2`, `soCMND`, `noiSinh`, `quocTich` — không ghi đè dữ liệu hợp lệ đã có), hủy ngay phiên tạm thời, không lưu mật khẩu hay tạo `ExternalAccount`; tích hợp bộ ngắt mạch tự dừng sớm khi cổng trường lỗi liên tiếp (`>= 5`).
3. **Lớp hàng đợi, lịch tự động 50 ngày & API Global Sync**:
   - Mở rộng `GlobalNightlySyncConfigValue` (`defaultPasswordCheckJob`, mặc định `03:00`, chu kỳ `50` ngày/lần), `GlobalJobType` (`CHECK_DEFAULT_PASSWORD`), `enqueue.ts` (chặn chồng chéo, lọc SV chưa có `User`, bỏ qua `CHANGED` ở chế độ mặc định nhưng tự kiểm tra lại `USING_DEFAULT`/`UNCHECKED`/`ERROR`/`INVALID_DOB`), `itemProcessor.ts` (định tuyến trước kiểm tra `ExternalAccount`), `worker.ts` (xử lý tuần tự với độ trễ an toàn `1200ms` cho `CHECK_DEFAULT_PASSWORD`), `batchCounts.ts` (reset chu kỳ 50 ngày sau mỗi đợt hoàn tất), `scheduler.ts`, `queueManagement.ts` và `/api/global-sync` + giao diện thẻ **Job 8** & cửa sổ cài đặt lịch.
4. **Lớp hiển thị, lọc, kiểm tra đơn lẻ & xuất Excel trên `/admin/students`**:
   - Bổ sung nhóm thống kê mật khẩu mặc định (hỗ trợ nhấn lọc nhanh và chế độ Toàn hệ thống / Theo bộ lọc hiện tại), cột `MK mặc định QLDTTX` trên bảng & thẻ mobile, bộ lọc đa chiều, chi tiết trong **Hồ sơ 360°**, nút **Kiểm tra MK mặc định** đơn lẻ (chỉ bật cho SV chưa có tài khoản hệ thống & có ngày sinh hợp lệ, gọi `POST /api/admin/students/[maSV]/check-default-password` và ghi `ActivityLog`), cùng 2 cột xuất Excel `.xlsx` (tuyệt đối không xuất mật khẩu).

## Technical Context

**Language/Version**: TypeScript ~5.8.2, React 19.0.1, Next.js 16.3.1 (App Router), Node.js 22  
**Primary Dependencies**: `@prisma/client` 6.19.3, `zod` 4.4.3, `lucide-react` 0.546.0, `tailwindcss` 4.1.14  
**Storage**: PostgreSQL qua Prisma ORM (thêm 1 migration `20261226214500_add_student_default_password_check`)  
**Testing**: `npx tsx --test` (`node:test`) cho unit/contract tests + `npm run lint` (`tsc --noEmit`) + `npm run build`  
**Target Platform**: Web application (Desktop & Mobile responsive Admin UI) + Next.js Node.js server runtime  
**Project Type**: Full-stack Next.js App Router web application (`src/app/api/*` + `src/features/*`)  
**Performance Goals**: Quét tuần tự an toàn (`1200ms`/SV, timeout `15s`/request, circuit breaker dừng sớm sau 5 lỗi cổng liên tiếp); truy vấn & thống kê `/admin/students` giữ tốc độ tải dưới 3 giây  
**Constraints**: Tuyệt đối chỉ Admin truy cập (401/403); 0% lưu trữ/log/xuất mật khẩu hay phiên tạm; chỉ bổ sung trường hồ sơ trống (không ghi đè dữ liệu hợp lệ); giữ tương thích 100% với 7 job hiện có và `SYNC_ALL`; giữ các file gọn gàng, tách module rõ ràng  
**Scale/Scope**: Hàng nghìn hồ sơ `Student` chưa có tài khoản hệ thống trên cổng QLDTTX

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- `.specify/memory/constitution.md` hiện là template mặc định chưa có nguyên tắc tùy biến riêng. Áp dụng chuẩn kỹ thuật dự án:
  - **Modular & Clean Architecture**: Tách rõ `defaultPasswordNormalizer.ts` (pure), `defaultPasswordProbe.ts` (HTTP probe), `defaultPasswordCheckService.ts` (business logic + enrichment + circuit breaker), và route handler mỏng. → **PASS** (trước & sau Phase 1).
  - **Zero Secret Leakage**: Không lưu mật khẩu/token vào DB, queue, `ActivityLog` hay Excel; chỉ dùng phiên tạm trong bộ nhớ rồi hủy ngay. → **PASS** (trước & sau Phase 1).
  - **Zero Breaking Changes**: Không làm ảnh hưởng Job 1–7, `SYNC_ALL`, hoặc các màn hình tra cứu của Sinh viên/Lớp trưởng. → **PASS** (trước & sau Phase 1).
  - **Verification Gate**: Phủ unit/contract tests bằng `node:test`, vượt qua `npm run lint` và `npm run build`. → **PASS** (trước & sau Phase 1).

## Project Structure

### Documentation (this feature)

```text
specs/008-default-password-check/
├── spec.md                                      # Đặc tả yêu cầu đã làm rõ (4 phiên hỏi đáp + chu kỳ 50 ngày)
├── plan.md                                      # Kế hoạch triển khai kỹ thuật (tệp này)
├── research.md                                  # Phase 0: Quyết định thiết kế & xác minh cổng QLDTTX
├── data-model.md                                # Phase 1: Schema Student mở rộng, vòng đời trạng thái & DTO
├── quickstart.md                                # Phase 1: Hướng dẫn kiểm chứng tự động & thủ công
├── contracts/
│   └── default-password-check-api.md            # Phase 1: Hợp đồng API /api/global-sync & /api/admin/students
├── checklists/
│   └── requirements.md                          # Checklist chất lượng đặc tả (16/16 PASS)
└── tasks.md                                     # Phase 2 (/speckit-tasks)
```

### Source Code (repository root)

```text
prisma/
├── schema.prisma                                                                          # [MODIFY] Thêm 3 trường qldttxDefaultPwd* & index trên Student
└── migrations/
    └── 20261226214500_add_student_default_password_check/migration.sql                    # [NEW] Migration PostgreSQL cho 3 cột trên Student

src/
├── lib/
│   └── globalConfig.ts                                                                    # [MODIFY] Thêm defaultPasswordCheckJob vào GlobalNightlySyncConfigValue
├── features/activity-logs/types/
│   └── activityLogActions.ts                                                              # [MODIFY] Thêm ADMIN_CHECK_DEFAULT_PASSWORD
├── app/api/
│   ├── global-sync/route.ts                                                               # [MODIFY] Hỗ trợ defaultPasswordCheckJob (50 ngày) trong UPDATE_CONFIG & log ENQUEUE
│   └── admin/students/[maSV]/check-default-password/route.ts                              # [NEW] POST kiểm tra đơn lẻ MK mặc định cho 1 sinh viên (Admin-only)
├── features/external-portal/
│   ├── types/
│   │   └── globalSyncQueue.types.ts                                                       # [MODIFY] Thêm 'CHECK_DEFAULT_PASSWORD' & GLOBAL_JOB_DEFINITIONS
│   ├── utils/
│   │   └── defaultPasswordNormalizer.ts                                                   # [NEW] Pure helper chuẩn hóa ngày sinh -> ddmmyyyy & kiểm tra hợp lệ (dùng chung server/client)
│   ├── server/
│   │   ├── qldttxServerService.ts                                                         # [MODIFY] Re-export probeQldttxDefaultPasswordLogin
│   │   ├── defaultPasswordCheckService.ts                                                 # [NEW] Orchestrator kiểm tra 1 SV, bổ sung hồ sơ trống, circuit breaker theo batch
│   │   ├── qldttx-server-service/
│   │   │   └── defaultPasswordProbe.ts                                                    # [NEW] HTTP probe pn-signin phân loại USING_DEFAULT | CHANGED | ERROR
│   │   └── global-sync-queue-server-service/
│   │       ├── config.ts                                                                  # [MODIFY] Thêm DEFAULT_DEFAULT_PASSWORD_CHECK_INTERVAL_DAYS = 50 & defaultPasswordCheckJob
│   │       ├── enqueue.ts                                                                 # [MODIFY] Chặn chồng chéo, lọc SV chưa có User, đánh dấu INVALID_DOB & bỏ qua CHANGED (trừ forceRescan)
│   │       ├── itemProcessor.ts                                                           # [MODIFY] Định tuyến CHECK_DEFAULT_PASSWORD trước bước kiểm tra ExternalAccount
│   │       ├── jobExecutors.ts                                                            # [MODIFY] Thêm executeDefaultPasswordCheck
│   │       ├── worker.ts                                                                  # [MODIFY] Chạy tuần tự (concurrency=1, delay=1200ms) cho CHECK_DEFAULT_PASSWORD
│   │       ├── batchCounts.ts                                                             # [MODIFY] Reset chu kỳ 50 ngày & dọn bộ đếm circuit breaker khi batch hoàn tất
│   │       ├── queueManagement.ts                                                         # [MODIFY] Trả defaultPasswordStats & activeBatchDefaultPwdSummary
│   │       └── scheduler.ts                                                               # [MODIFY] Kiểm tra & kích hoạt Job 8 theo lịch 50 ngày/lần
│   ├── hooks/
│   │   ├── useGlobalSyncQueue.ts                                                          # [MODIFY] State defaultPasswordStats & activeBatchDefaultPwdSummary
│   │   └── use-global-sync-queue/
│   │       ├── constants.ts                                                               # [MODIFY] Thêm defaultPasswordCheckJob mặc định (03:00, 50 ngày)
│   │       └── types.ts                                                                   # [MODIFY] Thêm DefaultPasswordBatchSummary & DefaultPasswordGlobalStats
│   └── components/
│       ├── GlobalSyncQueueManager.tsx                                                     # [MODIFY] Truyền defaultPasswordStats & activeBatchDefaultPwdSummary
│       └── global-sync-queue-manager/
│           ├── types.ts                                                                   # [MODIFY] Thêm defaultPasswordCheckJob vào JobConfigKey & SyncConfigFormState
│           ├── utils.ts                                                                   # [MODIFY] Map defaultPasswordCheckJob (50 ngày)
│           ├── QueueHeaderSection.tsx                                                     # [MODIFY] Cập nhật mô tả thêm Job 8 & forward defaultPasswordStats
│           ├── QuickActionTriggerCards.tsx                                                # [MODIFY] Thêm thẻ Job 8 độc lập (cạnh Job 7) kèm tùy chọn Kiểm tra lại toàn bộ
│           ├── BatchSelectorHeader.tsx                                                    # [MODIFY] Hiển thị thanh tổng kết 5 chỉ số cho đợt chạy Job 8
│           └── SyncConfigModal.tsx                                                        # [MODIFY] Thêm cấu hình Job 8 (Bật/Tắt, Giờ chạy, Chu kỳ ngày mặc định 50)
└── features/admin-students/
    ├── types/adminStudents.types.ts                                                       # [MODIFY] Thêm DefaultPasswordCheckStatus, cột, filter & stats
    ├── constants/columns.ts                                                               # [MODIFY] Thêm cột qldttxDefaultPwd, cập nhật presets & DEFAULT_PASSWORD_STATUS_LABELS
    ├── server/
    │   ├── adminStudentsQueryBuilder.ts                                                   # [MODIFY] Parse & filter defaultPwdStatus
    │   ├── adminStudentsStatsService.ts                                                   # [MODIFY] Tính stats.defaultPassword (toàn hệ thống & theo bộ lọc)
    │   ├── adminStudentsReadService.ts                                                    # [MODIFY] Map defaultPasswordCheck vào AdminStudentRow & AdminStudentDetail
    │   ├── adminStudentsExportService.ts                                                  # [MODIFY] Thêm 2 cột xuất Excel (không chứa mật khẩu)
    │   └── adminStudentDefaultPwdService.ts                                               # [NEW] Xử lý kiểm tra đơn lẻ từ /admin/students + guard chưa có User + ActivityLog
    ├── hooks/useAdminStudents.ts                                                          # [MODIFY] Query param defaultPwdStatus & handler checkSingleDefaultPassword
    └── components/
        ├── AdminStudentsManager.tsx                                                       # [MODIFY] Kết nối handler kiểm tra đơn lẻ & trạng thái loading
        ├── AdminStudentsStatsPanel.tsx                                                    # [MODIFY] Bổ sung nhóm thẻ thống kê MK mặc định QLDTTX bấm lọc nhanh
        ├── AdminStudentsFiltersBar.tsx                                                    # [MODIFY] Thêm bộ lọc & chip MK mặc định QLDTTX
        ├── AdminStudentsTable.tsx                                                         # [MODIFY] Cột MK mặc định QLDTTX + nút kiểm tra đơn lẻ (vô hiệu hóa khi đã có tài khoản / thiếu NS)
        ├── AdminStudentsMobileCards.tsx                                                   # [MODIFY] Badge trạng thái MK mặc định + nút kiểm tra đơn lẻ trên mobile
        └── StudentDetailDrawer.tsx                                                        # [MODIFY] Mục chi tiết MK mặc định QLDTTX + nút kiểm tra lại trong Hồ sơ 360°

tests/
└── default-password-check/
    └── defaultPasswordCheck.test.ts                                                       # [NEW] Unit & contract tests phủ chuẩn hóa ngày sinh, probe, bổ sung hồ sơ trống, circuit breaker, lịch 50 ngày, query/filter & export
```

**Structure Decision**: Bám sát kiến trúc Feature-First hiện có của dự án. Logic kiểm tra mật khẩu mặc định thuộc `src/features/external-portal/` (nơi quản lý cổng QLDTTX và hàng đợi Global Sync), còn hiển thị/lọc/thống kê/kiểm tra đơn lẻ/xuất Excel nằm gọn trong `src/features/admin-students/`, dùng chung pure helper `defaultPasswordNormalizer.ts` để đảm bảo tính nhất quán tuyệt đối giữa backend và giao diện.

## Complexity Tracking

Không có vi phạm kiến trúc hoặc ngoại lệ phức tạp nào cần giải trình.
