# Implementation Plan: Thu Thập Số Điện Thoại Và Email Sinh Viên Từ Thời Khóa Biểu Học Kỳ

**Branch**: `006-sync-classmate-contacts` | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/006-sync-classmate-contacts/spec.md`

## Summary

Triển khai tác vụ đồng bộ nền chuyên biệt **`SYNC_CLASSMATE_CONTACTS` (Job 7)** chạy định kỳ mặc định **10 ngày một lần** (độc lập với `SYNC_ALL`) nhằm duyệt qua toàn bộ tài khoản sinh viên đã liên kết Cổng QLDTTX (`QLDTTX_PTTC1`), lấy danh sách các tổ học từ toàn bộ học kỳ khả dụng trong thời khóa biểu học kỳ (`/#/tkb-hocky`), gọi API `POST /api/sch/w-locdssinhvientheotohoc` để thu thập danh sách sinh viên học cùng môn kèm số điện thoại (`dien_thoai`) và email (`e_mail`), tự động tạo mới hồ sơ `Student` cho sinh viên chưa có và chỉ điền bổ sung các trường trống/rác cho sinh viên đã có.

Kiến trúc gồm 4 lớp:
1. **Lớp dữ liệu (Prisma + PostgreSQL)**: Thêm bảng `ScannedCourseGroup` lưu vết vĩnh viễn các tổ học đã quét thành công (chỉ ghi khi danh sách sinh viên không rỗng) và thêm cột `forceRescan` vào `GlobalSyncBatch` để hỗ trợ tùy chọn "Quét lại toàn bộ" của quản trị viên.
2. **Lớp kết nối QLDTTX & làm sạch dữ liệu**: Bổ sung `fetchCourseGroupStudentsFromQLDTTX` (dùng lại `postQldttxWithAuth` tự refresh phiên) và module thuần `classmateContactsSanitizer.ts` chuẩn hóa SĐT/email, lọc chuỗi rác và tính toán diff chỉ-điền-bổ-sung.
3. **Lớp điều phối đồng bộ & lịch 10 ngày**: Xây dựng `classmateContactsSyncService.ts` với cơ chế chống quét trùng xuyên đợt (`ScannedCourseGroup`) + chống quét trùng đồng thời trong cùng batch (`batchClaimedGroups`), ngăn hai đợt chạy chồng chéo (FR-012), mở rộng `isJobDueToRun` hỗ trợ `intervalDays` (mặc định 10 ngày), và đặt lại mốc chu kỳ sau mỗi đợt chạy hoàn tất kể cả chạy thủ công.
4. **Lớp API & Giao diện Quản trị**: Mở rộng `GET/POST /api/global-sync` (hỗ trợ `forceRescan`, `intervalDays`, `scannedCourseGroupsCount`), bổ sung thẻ **Job 7** độc lập (kèm tùy chọn "Quét lại toàn bộ") và cấu hình chu kỳ ngày trong `SyncConfigModal`.

## Technical Context

**Language/Version**: TypeScript 5.8, Node.js (Next.js 16.3.1 App Router, React 19)  
**Primary Dependencies**: Next.js 16.3.1, React 19, Prisma Client 6.19.3, Zod 4.4.3, Lucide React, Tailwind CSS  
**Storage**: PostgreSQL (qua Prisma ORM; thêm 1 migration cho bảng `ScannedCourseGroup` và cột `GlobalSyncBatch.forceRescan`)  
**Testing**: Unit & contract tests tự động bằng `node:test` qua `npx tsx --test`, `npm run lint` (`tsc --noEmit`), `npm run build`  
**Target Platform**: Web application (Desktop & Mobile responsive Admin UI) + Next.js Node.js server runtime  
**Project Type**: Full-stack Next.js App Router web application (`src/app/api/*` + `src/features/*`)  
**Performance Goals**: Giảm 100% truy xuất lặp lại cho tổ học đã quét ở chế độ mặc định; độ trễ an toàn giữa các lượt gọi tổ học (`~200ms`) và timeout `20s`/request tránh quá tải cổng trường  
**Constraints**: Tuân thủ giới hạn độ dài file (~250–300 dòng/file); không làm vỡ 6 job đồng bộ hiện có và `SYNC_ALL`; chỉ Admin được cấu hình/kích hoạt; không ghi đè dữ liệu SĐT/email hợp lệ đã có  
**Scale/Scope**: Toàn bộ tài khoản `ExternalAccount` (`QLDTTX_PTTC1`) và hàng trăm đến hàng nghìn tổ học xuyên suốt các học kỳ

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- Tệp `.specify/memory/constitution.md` hiện là template mặc định chưa có nguyên tắc tùy biến riêng. Áp dụng chuẩn kỹ thuật thống nhất của dự án:
  - **Modular & Concise Files**: Tách riêng `courseGroupStudents.ts`, `classmateContactsSanitizer.ts`, `classmateContactsSyncService.ts`, giữ toàn bộ file mới và file chỉnh sửa dưới ~300 dòng. → **PASS** (trước & sau Phase 1).
  - **Zero Breaking Changes**: Giữ tương thích ngược 100% cho `SingleJobScheduleConfig`, `GlobalNightlySyncConfigValue`, `isJobDueToRun`, `SYNC_ALL`, và các API `/api/global-sync` hiện có. → **PASS** (trước & sau Phase 1).
  - **Safe Data Integrity & Concurrency**: Chống race condition bằng unique index DB + in-memory claim set theo batch + bắt lỗi `P2002` khi tạo mới `Student`. → **PASS** (trước & sau Phase 1).
  - **Verification Gate**: Viết test tự động phủ toàn bộ FR-001..FR-014, vượt qua `npx tsx --test`, `npm run lint` và `npm run build`. → **PASS** (trước & sau Phase 1).

## Project Structure

### Documentation (this feature)

```text
specs/006-sync-classmate-contacts/
├── plan.md                                      # Kế hoạch kỹ thuật (/speckit-plan)
├── research.md                                  # Phase 0: Xác minh API thực tế & quyết định thiết kế
├── data-model.md                                # Phase 1: Schema ScannedCourseGroup, GlobalSyncBatch, vòng đời trạng thái
├── quickstart.md                                # Phase 1: Hướng dẫn kiểm chứng tự động & thủ công
├── contracts/
│   └── classmate-contacts-sync-api.md           # Phase 1: Hợp đồng QLDTTX, /api/global-sync & services
├── checklists/
│   └── requirements.md                          # Checklist chất lượng đặc tả (16/16 PASS)
└── tasks.md                                     # Phase 2 (/speckit-tasks)
```

### Source Code (repository root)

```text
prisma/
├── schema.prisma                                                                          # [MODIFY] Thêm model ScannedCourseGroup & GlobalSyncBatch.forceRescan
└── migrations/
    └── 20261225184000_add_scanned_course_group/migration.sql                              # [NEW] Migration PostgreSQL cho ScannedCourseGroup & forceRescan

src/
├── lib/
│   └── globalConfig.ts                                                                    # [MODIFY] Thêm intervalDays? vào SingleJobScheduleConfig & classmateContactsJob vào GlobalNightlySyncConfigValue
├── app/api/global-sync/
│   └── route.ts                                                                           # [MODIFY] Hỗ trợ forceRescan trong ENQUEUE, merge & validate classmateContactsJob trong UPDATE_CONFIG
└── features/external-portal/
    ├── types/
    │   └── globalSyncQueue.types.ts                                                       # [MODIFY] Thêm 'SYNC_CLASSMATE_CONTACTS', forceRescan?, GLOBAL_JOB_DEFINITIONS
    ├── server/
    │   ├── qldttxServerService.ts                                                         # [MODIFY] Re-export QLDTTX_COURSE_GROUP_STUDENTS_API_URL & fetchCourseGroupStudentsFromQLDTTX
    │   ├── classmateContactsSyncService.ts                                                # [NEW] Orchestrator quét toàn bộ học kỳ/tổ học, chống trùng DB + batch, tạo mới/bổ sung Student
    │   ├── qldttx-server-service/
    │   │   ├── constants.ts                                                               # [MODIFY] Thêm QLDTTX_COURSE_GROUP_STUDENTS_API_URL
    │   │   ├── classmateContactsSanitizer.ts                                              # [NEW] Pure helpers chuẩn hóa SĐT/email, parse ds_sinh_vien, tính diff fill-only
    │   │   └── courseGroupStudents.ts                                                     # [NEW] Fetcher POST /api/sch/w-locdssinhvientheotohoc với auto-refresh token
    │   └── global-sync-queue-server-service/
    │       ├── config.ts                                                                  # [MODIFY] Chuẩn hóa classmateContactsJob (02:00, 10 ngày) & hỗ trợ intervalDays trong isJobDueToRun
    │       ├── enqueue.ts                                                                 # [MODIFY] Chặn chồng chéo batch SYNC_CLASSMATE_CONTACTS, lưu forceRescan, giữ độc lập SYNC_ALL
    │       ├── itemProcessor.ts                                                           # [MODIFY] Định tuyến SYNC_CLASSMATE_CONTACTS sang executeClassmateContactsSync
    │       ├── jobExecutors.ts                                                            # [MODIFY] Thêm executeClassmateContactsSync
    │       ├── batchCounts.ts                                                             # [MODIFY] Dọn batch claim cache & đặt lại chu kỳ 10 ngày khi batch SYNC_CLASSMATE_CONTACTS hoàn tất
    │       ├── queueManagement.ts                                                         # [MODIFY] Trả thêm scannedCourseGroupsCount trong getGlobalSyncQueueStatus
    │       └── scheduler.ts                                                               # [MODIFY] Kiểm tra và kích hoạt Job 7 (classmateContactsJob) theo lịch 10 ngày
    ├── hooks/use-global-sync-queue/
    │   ├── constants.ts                                                                   # [MODIFY] Thêm classmateContactsJob mặc định
    │   ├── types.ts                                                                       # [MODIFY] Thêm forceRescan? vào EnqueueGlobalSyncJobOptions
    │   └── api.ts                                                                         # [VERIFY] Đã truyền generic payload
    └── components/
        ├── GlobalSyncQueueManager.tsx                                                     # [MODIFY] Kết nối scannedCourseGroupsCount nếu trả về từ hook
        └── global-sync-queue-manager/
            ├── types.ts                                                                   # [MODIFY] Thêm intervalDays? & classmateContactsJob
            ├── utils.ts                                                                   # [MODIFY] Map classmateContactsJob trong buildConfigFormFromConfig
            ├── QueueHeaderSection.tsx                                                     # [MODIFY] Cập nhật mô tả thêm Job 7 (10 ngày/lần) và forward options có forceRescan
            ├── QuickActionTriggerCards.tsx                                                # [MODIFY] Thêm thẻ Job 7 độc lập với nút chạy mặc định & tùy chọn Quét lại toàn bộ
            └── SyncConfigModal.tsx                                                        # [MODIFY] Thêm cấu hình Job 7 (Bật/Tắt, Giờ chạy, Chu kỳ ngày)

scripts/
└── verify-classmate-contacts-sync.test.ts                                                 # [NEW] Bộ unit & contract tests tự động phủ toàn bộ yêu cầu
```

**Structure Decision**: Bám sát kiến trúc Feature-First hiện có của dự án. Toàn bộ logic quét tổ học & làm sạch dữ liệu nằm trong `src/features/external-portal/server/`, tách rõ 3 module nhỏ gọn (`classmateContactsSanitizer.ts`, `courseGroupStudents.ts`, `classmateContactsSyncService.ts`) để kiểm thử độc lập và dễ bảo trì.

## Complexity Tracking

Không có vi phạm kiến trúc hoặc ngoại lệ phức tạp nào cần giải trình.
