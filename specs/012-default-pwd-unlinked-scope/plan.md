# Implementation Plan: Mở Rộng Phạm Vi Kiểm Tra Mật Khẩu Mặc Định QLDTTX Cho Mọi Sinh Viên Chưa Liên Kết Cổng QLDTTX

**Branch**: `012-default-pwd-unlinked-scope` | **Date**: 2026-12-27 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/012-default-pwd-unlinked-scope/spec.md`

## Summary

Bỏ điều kiện loại trừ sinh viên đã có tài khoản hệ thống (`user: { is: null }`) trong tác vụ **Job 8 (`CHECK_DEFAULT_PASSWORD`)** và thao tác kiểm tra đơn lẻ tại `/admin/students`. Thay vào đó, xây dựng một bộ quy tắc thống nhất duy nhất chỉ loại trừ những sinh viên **đã có liên kết cổng QLDTTX hợp lệ** (có `extPassword`, `refreshToken`, hoặc `token` không rỗng), giữ nguyên lịch sử trạng thái kiểm tra đã lưu của họ, giữ nguyên mọi nguyên tắc bảo mật/ngắt mạch/bổ sung hồ sơ trống hiện có, và cập nhật đồng bộ toàn bộ mô tả/tooltip trên giao diện quản trị.

## Technical Context

**Language/Version**: TypeScript ~5.8.2, Node.js 22+, React 19.0.1
**Primary Dependencies**: Next.js 16.3.1 (App Router), Prisma 6.19.3, Zod 4.4.3, Tailwind CSS 4.1.14
**Storage**: PostgreSQL qua Prisma (`Student`, `User`, `ExternalAccount` — không cần migration DB mới)
**Testing**: `node:test` + `node:assert/strict` chạy bằng `tsx --test`; static check `npm run lint` (`tsc --noEmit`); build `npm run build`
**Target Platform**: Node.js web server (Next.js App Router) + trình duyệt desktop/mobile cho Admin
**Project Type**: Full-stack Next.js web application (single repo `src/`)
**Performance Goals**: Lấy danh sách `ExternalAccount` QLDTTX trong 1 truy vấn song song với `Student` (O(N) lọc trong bộ nhớ bằng `Set`) khi khởi tạo batch Job 8 (~4.3k sinh viên hoàn tất khởi tạo < 1s)
**Constraints**: Không lưu/log/trả mật khẩu ngày sinh hoặc token tạm hay secret của `ExternalAccount`; không xóa trạng thái lịch sử khi SV đã liên kết QLDTTX; tương thích ngược với batch lịch sử chứa `SKIPPED_HAS_ACCOUNT`
**Scale/Scope**: 1 module helper thuần mới (`qldttxLinkEligibility.ts`), cập nhật 11 tệp nguồn hiện có (server + UI), 1 bộ test mới + kiểm tra hồi quy toàn bộ test suites

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- `.specify/memory/constitution.md` hiện là mẫu template chưa điền nguyên tắc cụ thể → bỏ qua theo quy trình Spec Kit (0 vi phạm).
- Tuân thủ nguyên tắc Reuse-First, DRY (một helper dùng chung cho enqueue, single-check và admin read DTO), giữ các tệp gọn gàng, không rò rỉ secret ra client.
- **Post-Design Re-check**: PASS.

## Project Structure

### Documentation (this feature)

```text
specs/012-default-pwd-unlinked-scope/
├── plan.md                                      # Tài liệu kế hoạch triển khai này
├── research.md                                  # Quyết định kỹ thuật & phương án đã cân nhắc
├── data-model.md                                # Quy tắc lọc ứng viên & DTO bổ sung
├── quickstart.md                                # Hướng dẫn kiểm thử & xác minh
├── contracts/
│   └── default-password-scope-contract.md       # Hợp đồng Job 8, API kiểm tra đơn lẻ & UI
└── tasks.md                                     # Danh sách tác vụ (/speckit-tasks tạo ra)
```

### Source Code (repository root)

```text
src/features/
├── external-portal/
│   ├── utils/
│   │   └── qldttxLinkEligibility.ts                                         # [MỚI] Kiểm tra liên kết QLDTTX hợp lệ & lọc ứng viên Job 8 thuần
│   ├── types/
│   │   └── globalSyncQueue.types.ts                                         # Cập nhật mô tả CHECK_DEFAULT_PASSWORD
│   ├── server/
│   │   ├── defaultPasswordCheckService.ts                                   # Đổi điều kiện bỏ qua từ student.user sang liên kết QLDTTX hợp lệ (SKIPPED_LINKED_QLDTTX)
│   │   └── global-sync-queue-server-service/
│   │       ├── enqueue.ts                                                   # Bỏ lọc user:{is:null}, chỉ loại SV đã liên kết QLDTTX hợp lệ
│   │       ├── jobExecutors.ts                                              # Xử lý SKIPPED_LINKED_QLDTTX (và tương thích ngược SKIPPED_HAS_ACCOUNT)
│   │       └── queueManagement.ts                                           # Tổng hợp SKIPPED_LINKED_QLDTTX & SKIPPED_HAS_ACCOUNT
│   └── components/global-sync-queue-manager/
│       ├── SyncConfigModal.tsx                                              # Cập nhật subtitle Job 8
│       └── QuickActionTriggerCards.tsx                                      # Cập nhật mô tả thẻ Job 8
└── admin-students/
    ├── types/
    │   └── adminStudents.types.ts                                           # Thêm isQldttxLinked?: boolean vào defaultPasswordCheck
    ├── server/
    │   ├── adminStudentDefaultPwdService.ts                                 # Đổi guard từ SKIPPED_HAS_ACCOUNT sang SKIPPED_LINKED_QLDTTX
    │   └── adminStudentsReadService.ts                                      # Tính isQldttxLinked trên server (không trả secret ra client)
    └── components/
        ├── AdminStudentsTable.tsx                                           # Mở nút kiểm tra theo !isQldttxLinked && hasValidDob + tooltip mới
        ├── AdminStudentsMobileCards.tsx                                     # Đồng bộ điều kiện nút & tooltip trên di động
        └── StudentDetailDrawer.tsx                                          # Đồng bộ điều kiện nút & tooltip trên ngăn chi tiết 360°

tests/
└── default-password-check/
    └── unlinkedQldttxScope.test.ts                                          # [MỚI] Unit & service tests cho US1–US3 & mọi edge cases
```

**Structure Decision**: Bổ sung duy nhất 1 module tiện ích thuần `src/features/external-portal/utils/qldttxLinkEligibility.ts` làm nguồn chân lý cho điều kiện liên kết QLDTTX hợp lệ và lọc ứng viên Job 8, tái sử dụng trực tiếp giữa `external-portal` và `admin-students` để đảm bảo đồng nhất 100%.

## Complexity Tracking

Không có vi phạm hoặc độ phức tạp cần giải trình bổ sung.
