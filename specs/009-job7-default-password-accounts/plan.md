# Implementation Plan: Mở Rộng Job 7 (SĐT & Email TKB) Hỗ Trợ Chạy Cho Tài Khoản Đang Dùng Mật Khẩu Mặc Định

**Branch**: `009-job7-default-password-accounts` | **Date**: 2026-12-26 | **Spec**: [spec.md](./spec.md)  
**Input**: Feature specification from `/specs/009-job7-default-password-accounts/spec.md`

## Summary

Mở rộng **Job 7: SĐT & Email TKB (`SYNC_CLASSMATE_CONTACTS`)** để ngoài các tài khoản đã liên kết cổng QLDTTX (`ExternalAccount`), tác vụ luôn tự động gom thêm toàn bộ sinh viên đã được xác nhận trạng thái **Đang dùng mật khẩu mặc định** (`Student.qldttxDefaultPwdStatus === 'USING_DEFAULT'`) có ngày sinh hợp lệ (`ddmmyyyy`), không giới hạn trạng thái học tập hay số SV/lớp, khử trùng theo Mã sinh viên (ưu tiên tài khoản đã liên kết chạy trước), dùng chung cơ chế chống quét trùng tổ học (`ScannedCourseGroup` + `batchClaimedCourseGroups`) và quy tắc chỉ điền trường SĐT/Email trống.

Với nhóm tài khoản mật khẩu mặc định:
- Xác thực tạm thời bằng Mã SV + ngày sinh `ddmmyyyy`, quét TKB/tổ học rồi **hủy ngay phiên tạm** (`persistToken: false`, không lưu mật khẩu/phiên, không tự tạo `User` hay `ExternalAccount`).
- Nếu cổng trường từ chối thông tin đăng nhập → tự động cập nhật `Student.qldttxDefaultPwdStatus = 'CHANGED'` (phản ánh ngay trên `/admin/students`) và đánh dấu mục hàng đợi `SKIPPED` (`passwordChangedDetected: true`).
- Nếu đăng nhập thành công → cập nhật `Student.qldttxDefaultPwdCheckedAt` mới nhất.
- Nếu gặp lỗi cổng trường/mạng/429/5xx/WAF → cô lập lỗi (không gán nhầm `CHANGED`) và áp dụng bộ ngắt mạch giống Job 8 (dừng sớm các mục `QUEUED` còn lại khi đạt 5 lỗi gián đoạn cổng liên tiếp).
- Hiển thị minh bạch số lượng theo 2 nguồn tài khoản và số SV phát hiện đã đổi mật khẩu trên giao diện Quản lý Hàng đợi Đồng bộ Global.

## Technical Context

**Language/Version**: TypeScript ~5.8.2, React 19.0.1, Next.js 16.3.1 (App Router), Node.js 22  
**Primary Dependencies**: `@prisma/client` 6.19.3, `lucide-react` 0.546.0, `tailwindcss` 4.1.14  
**Storage**: PostgreSQL qua Prisma ORM — **không cần migration mới** (tái sử dụng `Student.qldttxDefaultPwd*`, `ExternalAccount`, `ScannedCourseGroup`, `GlobalSyncBatch`, `GlobalSyncQueueItem`)  
**Testing**: `npx tsx --test` (`node:test`) + `npm run lint` (`tsc --noEmit`) + `npm run build`  
**Target Platform**: Web application (Admin Global Sync Queue UI) + Next.js Node.js server runtime  
**Project Type**: Full-stack Next.js App Router web application (`src/app/api/*` + `src/features/*`)  
**Performance Goals**: Giữ độ trễ an toàn `200ms`/tổ học, khử trùng 100% tổ học học chung giữa 2 nguồn tài khoản, ngắt mạch sau 5 lỗi cổng liên tiếp  
**Constraints**: Chỉ Admin truy cập; 0% lưu trữ/log mật khẩu hay phiên tạm; không tự tạo `User` hoặc `ExternalAccount`; giữ nguyên 100% hành vi Job 1–6, Job 8, `SYNC_ALL` và chu kỳ 10 ngày độc lập của Job 7  
**Scale/Scope**: Toàn bộ `ExternalAccount` (`QLDTTX_PTTC1`) + toàn bộ `Student` có `qldttxDefaultPwdStatus = 'USING_DEFAULT'` và ngày sinh hợp lệ

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- `.specify/memory/constitution.md` là template mặc định chưa có nguyên tắc tùy biến. Áp dụng chuẩn dự án:
  - **Modular & Concise**: Tách logic thực thi Job 7 cho tài khoản mật khẩu mặc định và helper gộp ứng viên vào module gọn nhẹ riêng (`classmateContactsDefaultPwdExecutor.ts`), giữ `enqueue.ts` và `jobExecutors.ts` sạch sẽ. → **PASS** (trước & sau Phase 1).
  - **Zero Secret Persistence**: Tham số `persistToken: false` ngăn ghi token vào `ExternalAccount`; mật khẩu `ddmmyyyy` chỉ tồn tại trong bộ nhớ hàm và không bao giờ xuất hiện trong DB/log/API. → **PASS** (trước & sau Phase 1).
  - **Zero Breaking Changes**: Tương thích ngược 100% với bộ test Job 7 cũ (`scripts/verify-classmate-contacts-sync.test.ts`), Job 8 (`tests/default-password-check/defaultPasswordCheck.test.ts`), và `/admin/students`. → **PASS** (trước & sau Phase 1).

## Project Structure

### Documentation (this feature)

```text
specs/009-job7-default-password-accounts/
├── spec.md                                  # Đặc tả yêu cầu đã làm rõ (3 phiên hỏi đáp)
├── plan.md                                  # Kế hoạch kỹ thuật (tệp này)
├── research.md                              # Phase 0: Quyết định kiến trúc
├── data-model.md                            # Phase 1: DTO mở rộng & vòng đời cập nhật trạng thái
├── quickstart.md                            # Phase 1: Hướng dẫn kiểm chứng tự động & thủ công
├── contracts/
│   └── job7-default-password-api.md         # Phase 1: Hợp đồng API /api/global-sync
├── checklists/
│   └── requirements.md                      # Checklist chất lượng đặc tả (16/16 PASS)
└── tasks.md                                 # Phase 2 (/speckit-tasks)
```

### Source Code (repository root)

```text
src/features/external-portal/
├── types/
│   └── globalSyncQueue.types.ts                                               # [MODIFY] Cập nhật mô tả Job 7 hỗ trợ cả 2 nguồn tài khoản
├── server/
│   ├── classmate-contacts-sync-service/
│   │   ├── repository.ts                                                      # [MODIFY] Bổ sung authSource? & passwordChangedDetected? vào ClassmateContactsItemResultData
│   │   └── candidateSelection.ts                                              # [NEW] Pure helper mergeJob7AccountCandidates (khử trùng theo MaSV, ưu tiên TK liên kết, tách SV thiếu/sai ngày sinh)
│   ├── classmateContactsSyncService.ts                                        # [MODIFY] Thêm persistToken? (false cho nhóm MK mặc định) & authSource?
│   └── global-sync-queue-server-service/
│       ├── enqueue.ts                                                         # [MODIFY] Tách enqueueClassmateContactsBatch gom cả 2 nguồn (ExternalAccount + Student USING_DEFAULT)
│       ├── itemProcessor.ts                                                   # [MODIFY] Định tuyến SYNC_CLASSMATE_CONTACTS hỗ trợ fallback sang nguồn MK mặc định khi chưa có ExternalAccount
│       ├── classmateContactsDefaultPwdExecutor.ts                             # [NEW] Thực thi Job 7 cho SV dùng MK mặc định (probe, đồng bộ ngược CHANGED/INVALID_DOB/checkedAt, quét TKB với persistToken=false, circuit breaker 5 lỗi)
│       ├── jobExecutors.ts                                                    # [MODIFY] Ghi nhãn authSource='LINKED_QLDTTX' cho luồng TK liên kết & export executor mới
│       ├── batchCounts.ts                                                     # [MODIFY] Dọn circuit breaker counter khi batch SYNC_CLASSMATE_CONTACTS kết thúc
│       └── queueManagement.ts                                                 # [MODIFY] Mở rộng ClassmateContactsBatchSummary (2 nguồn + phát hiện đổi MK) & trả linkedQldttxAccountsCount
├── hooks/
│   ├── useGlobalSyncQueue.ts                                                  # [MODIFY] Expose linkedQldttxAccountsCount
│   └── use-global-sync-queue/
│       └── types.ts                                                           # [MODIFY] Mở rộng ClassmateContactsBatchSummary
└── components/
    ├── GlobalSyncQueueManager.tsx                                             # [MODIFY] Truyền linkedQldttxAccountsCount xuống header
    └── global-sync-queue-manager/
        ├── QueueHeaderSection.tsx                                             # [MODIFY] Forward linkedQldttxAccountsCount
        ├── QuickActionTriggerCards.tsx                                        # [MODIFY] Cập nhật mô tả & badge nguồn tài khoản trên thẻ Job 7
        ├── SyncConfigModal.tsx                                                # [MODIFY] Cập nhật mô tả Job 7 trong cửa sổ cài đặt lịch
        └── BatchSelectorHeader.tsx                                            # [MODIFY] Hiển thị breakdown nguồn tài khoản & số SV phát hiện đổi MK trong thanh tổng kết Job 7

tests/
└── job7-default-password/
    └── job7DefaultPasswordAccounts.test.ts                                    # [NEW] Unit & contract tests phủ merge/dedupe 2 nguồn, persistToken=false, đồng bộ ngược CHANGED, cô lập ERROR + circuit breaker 5 lỗi, tổng hợp batch summary & bảo mật
```

**Structure Decision**: Tận dụng tối đa module hóa sẵn có trong `src/features/external-portal/server/`. Tách riêng `candidateSelection.ts` (pure logic khử trùng & phân loại nguồn) và `classmateContactsDefaultPwdExecutor.ts` (luồng xác thực tạm + đồng bộ ngược trạng thái + circuit breaker) để kiểm thử độc lập và giữ mọi tệp ngắn gọn dưới ~250 dòng.

## Complexity Tracking

Không có vi phạm kiến trúc hoặc ngoại lệ phức tạp nào cần giải trình.
