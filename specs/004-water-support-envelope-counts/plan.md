# Implementation Plan: Hiển Thị Thống Kê Số Lượng & Loại Phong Bì Tại Màn Hình Hỗ Trợ Nước Uống

**Branch**: `004-water-support-envelope-counts` | **Date**: 2026-12-13 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/004-water-support-envelope-counts/spec.md`

## Summary

Bổ sung thống kê số lượng và cơ cấu loại phong bì cần cầm tại màn hình `/water-support` (`Lịch Hỗ Trợ Nước Uống Phòng Thi`) đồng bộ 100% quy tắc **2 phong bì / phòng** với `/monitor/my-class-supporters`. Tầng server `GET /api/envelope-assignments/my-duties` bổ sung tính `roomPrice`, `defaultRoomPrice`, `isCustomPrice` trực tiếp từ PostgreSQL (`ExamRoom`, `RoomEnvelopeConfirmation`, `GlobalConfig['pricing_config']`) qua một helper thuần tách riêng (`resolveDutyRoomPricing`), bảo đảm chính xác ngay cả trên trình duyệt sinh viên chưa có cache `localStorage`. Tầng client tái sử dụng trực tiếp `computeEnvelopeBreakdownFromRooms` và `RoomEnvelopeSplitLabel` từ feature `003`, bổ sung banner thống kê phong bì cá nhân (`MyWaterSupportEnvelopeBanner.tsx`) phản ứng theo bộ lọc thời gian/tìm kiếm, hiển thị kinh phí + quy đổi phong bì trên từng `WaterSupportDutyCard.tsx`, và lắng nghe thêm sự kiện `pricing_config_changed`.

## Technical Context

**Language/Version**: TypeScript 5.8, React 19, Next.js 16.3.1 (App Router)

**Primary Dependencies**: Next.js, React, Prisma ORM, Tailwind CSS 4, Lucide React

**Storage**: PostgreSQL 16 (đọc từ `ExamRoom`, `RoomEnvelopeConfirmation`, `GlobalConfig['pricing_config']`; không thay đổi schema Prisma)

**Testing**: Kiểm tra kiểu tĩnh (`npm run lint`), production build (`npm run build`), kiểm thử `resolveDutyRoomPricing` và tích hợp với `computeEnvelopeBreakdownFromRooms` qua `tsx`, và kiểm chứng giao diện Desktop/Mobile theo [quickstart.md](./quickstart.md)

**Target Platform**: Trình duyệt Web hiện đại (Desktop & Mobile responsive) + Next.js Node.js API Route

**Project Type**: Full-stack feature enhancement (1 API enrichment + 1 component mới + 3 tệp UI cập nhật)

**Performance Goals**: Không tăng số lượng HTTP request trên `/water-support`; truy vấn bổ sung `examRoom` + `globalConfig` chạy song song trong `Promise.all` hiện có (và bỏ qua hoàn toàn khi `countOnly=true`).

**Constraints**: Khớp 100% kinh phí phòng và số phong bì với `monitor/my-class-supporters`; tái sử dụng hoàn toàn logic từ `envelopeCountCalc.ts`; giữ tệp ngắn gọn, không phá vỡ giao diện hay các chức năng hiện có (Test Telegram, xem danh sách SV trong phòng).

**Scale/Scope**: 2 tệp mới gọn nhẹ (`resolveDutyPricing.ts`, `MyWaterSupportEnvelopeBanner.tsx`) và chỉnh sửa 4 tệp hiện có (`my-duties/route.ts`, `my-water-support/types.ts`, `MyWaterSupportView.tsx`, `WaterSupportDutyCard.tsx`)

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **Constitution Status**: `.specify/memory/constitution.md` hiện là mẫu mặc định chưa tùy biến.
- **Applied Baseline Gates (Pre-Phase 0 & Post-Phase 1)**:
  1. **Single Source of Truth**: Tái sử dụng `envelopeCountCalc.ts`, `RoomEnvelopeSplitLabel`, `parseGlobalPricing`, và `getDefaultRoomPrice` — không nhân bản công thức tính giá hay chia phong bì. — **PASS**.
  2. **Zero Stale-Cache Pricing Bug**: Tính `roomPrice` trực tiếp trên server từ PostgreSQL thay vì dựa vào `localStorage` của sinh viên. — **PASS**.
  3. **Zero Regression on Existing Features**: Không ảnh hưởng `countOnly=true`, nút `Test Telegram`, hay danh sách sinh viên trong phòng. — **PASS**.
  4. **Modular File Discipline**: Tách `resolveDutyPricing.ts` và `MyWaterSupportEnvelopeBanner.tsx` để không làm phình các tệp dài sẵn (`my-duties/route.ts`, `MyWaterSupportView.tsx`). — **PASS**.

## Project Structure

### Documentation (this feature)

```text
specs/004-water-support-envelope-counts/
├── plan.md                              # Kế hoạch triển khai này
├── research.md                          # Phase 0: Khảo sát & 5 quyết định kỹ thuật
├── data-model.md                        # Phase 1: Mở rộng WaterSupportDutyItem & bất biến
├── quickstart.md                        # Phase 1: Hướng dẫn kiểm chứng
├── contracts/
│   └── api-and-ui-contracts.md          # Phase 1: Hợp đồng API my-duties & props UI
└── checklists/
    └── requirements.md                  # Checklist kiểm định đặc tả (16/16 PASS)
```

### Source Code (repository root)

```text
src/app/api/envelope-assignments/my-duties/
├── route.ts                                                  # [MODIFY] Truy vấn globalPricing + examRoom overrides song song và gắn roomPrice/defaultRoomPrice/isCustomPrice
└── resolveDutyPricing.ts                                     # [NEW] Helper thuần tính roomPrice/defaultRoomPrice/isCustomPrice theo đúng ưu tiên 3 tầng

src/features/envelope-settlement/components/my-water-support/
├── types.ts                                                  # [MODIFY] Bổ sung roomPrice, defaultRoomPrice, isCustomPrice vào WaterSupportDutyItem
├── MyWaterSupportEnvelopeBanner.tsx                          # [NEW] Khối thống kê phong bì cá nhân theo bộ lọc + tham chiếu tổng đợt thi
├── MyWaterSupportView.tsx                                    # [MODIFY] Tính allDutiesEnvelopeSummary/displayedEnvelopeSummary, render banner & lắng nghe pricing_config_changed
└── WaterSupportDutyCard.tsx                                  # [MODIFY] Hiển thị kinh phí phòng + RoomEnvelopeSplitLabel (2 PB × mệnh giá) & ghi chú giá tùy chỉnh
```

**Structure Decision**: Bổ sung helper định giá thuần cạnh `my-duties/route.ts` và banner riêng trong `my-water-support/`, tái sử dụng trực tiếp hàm tính phong bì và nhãn từ `water-supporters-summary/`.

## Complexity Tracking

Không có vi phạm Constitution Gate nào cần giải trình.
