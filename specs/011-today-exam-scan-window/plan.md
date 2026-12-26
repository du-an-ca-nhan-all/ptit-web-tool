# Implementation Plan: Giới Hạn Khung Giờ Chạy Tác Vụ Quét Biến Động Ca Thi Hôm Nay (Mặc Định 07:00 - 20:00)

**Branch**: `011-today-exam-scan-window` | **Date**: 2026-12-27 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/011-today-exam-scan-window/spec.md`

## Summary

Bổ sung mục cấu hình độc lập `todayExamsJob` (`isEnabled`, `startTime`, `endTime` — mặc định bật, `07:00` đến `20:00` theo giờ Việt Nam UTC+7) vào cấu hình đồng bộ tự động toàn hệ thống (`global_nightly_sync`), chặn sớm việc xếp hàng mới của tác vụ **Quét biến động ca thi hôm nay** (`SYNC_TODAY_EXAMS`) khi tắt hoặc nằm ngoài khung giờ mà không làm gián đoạn lượt đang chạy hay ảnh hưởng các Job khác (kể cả Job 4 và thao tác thủ công), đồng thời bổ sung mục cấu hình riêng có xác thực chặt chẽ ở cả UI lẫn API và cập nhật các mô tả hiển thị khung giờ trên giao diện quản lý đồng bộ.

## Technical Context

**Language/Version**: TypeScript ~5.8.2, Node.js 22+, React 19.0.1
**Primary Dependencies**: Next.js 16.3.1 (App Router), Prisma 6.19.3, Zod 4.4.3, Tailwind CSS 4.1.14, Lucide React 0.546.0
**Storage**: PostgreSQL qua Prisma (`GlobalConfig` key `global_nightly_sync` lưu JSON — không cần migration DB mới)
**Testing**: `node:test` + `node:assert/strict` chạy bằng `tsx --test`; static check `npm run lint` (`tsc --noEmit`); build `npm run build`
**Target Platform**: Linux/macOS Node.js web server (Next.js App Router) + trình duyệt desktop/mobile cho Admin
**Project Type**: Full-stack Next.js web application (single repo `src/`)
**Performance Goals**: Bỏ qua sớm ở tầng scheduler/guard với 0 truy vấn DB `StudentQldtExamRecord` khi tắt hoặc ngoài khung giờ; thời gian phản hồi lưu cấu hình tức thì
**Constraints**: Mọi so sánh giờ phải luôn chuẩn hóa theo múi giờ Việt Nam (`Asia/Ho_Chi_Minh`, UTC+7) bất kể múi giờ máy chủ; tương thích ngược 100% với bản ghi `global_nightly_sync` cũ; không làm gián đoạn batch `SYNC_TODAY_EXAMS` đang chạy qua giờ kết thúc; không thay đổi hành vi Job 1–8 và kích hoạt thủ công
**Scale/Scope**: 1 tiện ích khung giờ dùng chung, 1 sub-component UI cấu hình riêng, 9 tệp nguồn hiện có cần cập nhật nhỏ gọn, 1 bộ test tự động toàn diện

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- `.specify/memory/constitution.md` hiện là mẫu template chưa điền nguyên tắc dự án cụ thể → bỏ qua kiểm tra hiến pháp theo đúng quy trình Spec Kit (không có vi phạm).
- Tuân thủ quy chuẩn mã nguồn dự án: tách file gọn dưới 250–300 dòng (tách `TodayExamsWindowConfigCard.tsx` và `todayExamScanWindow.ts`), không trùng lặp logic xác thực giữa client và server, giữ nguyên phân quyền Admin hiện có tại `/api/global-sync`.
- **Post-Design Re-check**: PASS — không có phức tạp dư thừa, không cần migration DB, tái sử dụng kiến trúc `GlobalConfig` và `SyncConfigModal` sẵn có.

## Project Structure

### Documentation (this feature)

```text
specs/011-today-exam-scan-window/
├── plan.md                                      # Tài liệu kế hoạch triển khai này
├── research.md                                  # Quyết định kỹ thuật & phương án đã cân nhắc
├── data-model.md                                # Mô hình cấu hình todayExamsJob & chuẩn hóa tương thích ngược
├── quickstart.md                                # Hướng dẫn kiểm thử & xác minh end-to-end
├── contracts/
│   └── global-sync-config-contract.md           # Hợp đồng API, scheduler guard & UI
└── tasks.md                                     # Danh sách tác vụ (/speckit-tasks tạo ra)
```

### Source Code (repository root)

```text
src/
├── lib/
│   └── globalConfig.ts                                                          # Thêm interface TodayExamsSyncWindowConfig & trường todayExamsJob
├── app/api/global-sync/
│   └── route.ts                                                                 # Xác thực & lưu todayExamsJob trong UPDATE_CONFIG (HTTP 400 nếu sai)
└── features/external-portal/
    ├── utils/
    │   └── todayExamScanWindow.ts                                               # [MỚI] Parse, validate, normalize, kiểm tra khung giờ UTC+7 & format mô tả
    ├── types/
    │   └── globalSyncQueue.types.ts                                             # Cập nhật mô tả SYNC_TODAY_EXAMS ghi rõ khung giờ mặc định 07:00–20:00
    ├── hooks/use-global-sync-queue/
    │   └── constants.ts                                                         # Bổ sung todayExamsJob mặc định vào INITIAL_GLOBAL_SYNC_CONFIG
    ├── server/global-sync-queue-server-service/
    │   ├── config.ts                                                            # Chuẩn hóa todayExamsJob tương thích ngược trong getNormalizedGlobalSyncConfig
    │   ├── todayExamsSync.ts                                                    # Chặn sớm theo isEnabled & khung giờ VN trước khi truy vấn DB
    │   └── scheduler.ts                                                         # Truyền config.todayExamsJob vào checkAndQueueTodayExamsSync
    └── components/
        ├── GlobalSyncQueueManager.tsx                                           # Xác thực inline trước khi lưu config & truyền lỗi vào SyncConfigModal
        └── global-sync-queue-manager/
            ├── types.ts                                                         # Thêm TodayExamsWindowFormItem & trường todayExamsJob trong SyncConfigFormState
            ├── utils.ts                                                         # Map todayExamsJob mặc định trong buildConfigFormFromConfig
            ├── TodayExamsWindowConfigCard.tsx                                   # [MỚI] Mục cấu hình riêng độc lập (bật/tắt + từ giờ / đến giờ)
            ├── SyncConfigModal.tsx                                              # Gắn TodayExamsWindowConfigCard, cập nhật subtitle Job 4 & hiển thị lỗi inline
            ├── QuickActionTriggerCards.tsx                                      # Hiển thị khung giờ quét biến động ca thi hôm nay động theo config
            └── QueueHeaderSection.tsx                                           # Hiển thị tóm tắt khung giờ quét biến động ca thi hôm nay ở header

tests/
└── today-exam-scan-window/
    └── todayExamScanWindow.test.ts                                              # [MỚI] Unit & guard tests bao phủ US1–US4 và mọi edge cases
```

**Structure Decision**: Giữ nguyên cấu trúc Feature-First hiện có dưới `src/features/external-portal/` và thêm 1 module tiện ích thuần (`utils/todayExamScanWindow.ts`) cùng 1 component thẻ cấu hình (`TodayExamsWindowConfigCard.tsx`) để giữ toàn bộ tệp gọn gàng, dễ kiểm thử độc lập và không lặp logic giữa client/server.

## Complexity Tracking

Không có vi phạm hoặc độ phức tạp cần giải trình bổ sung.
