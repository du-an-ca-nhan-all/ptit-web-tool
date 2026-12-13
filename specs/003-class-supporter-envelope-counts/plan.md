# Implementation Plan: Thống Kê Số Lượng & Loại Phong Bì Cần Giao Cho Từng Người Hỗ Trợ Lớp

**Branch**: `003-class-supporter-envelope-counts` | **Date**: 2026-12-13 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/003-class-supporter-envelope-counts/spec.md`

## Summary

Bổ sung tính năng đếm số lượng phong bì và thống kê chi tiết từng loại mệnh giá phong bì cần chuẩn bị/bàn giao tại màn hình `/monitor/my-class-supporters` (`Chi Phí & Hỗ Trợ Nước Của Lớp`) theo quy tắc mỗi phòng thi có kinh phí > 0 gồm đúng **2 phong bì** chia đều cho 2 người (ví dụ phòng 600.000đ → 2 phong bì 300.000đ). Tạo module tính toán thuần mới `envelopeCountCalc.ts`, bộ huy hiệu tái sử dụng `EnvelopeBreakdownBadges.tsx`, banner thống kê phong bì toàn lớp `MyClassEnvelopeSummaryBanner.tsx`, và tích hợp theo cờ tùy chọn `showEnvelopeBreakdown` trên `SupportersTable.tsx` và `SupportersMobileList.tsx` để hiển thị cho từng người hỗ trợ, từng phòng khi mở rộng và dòng tổng cộng theo bộ lọc (cả Desktop lẫn Mobile) mà không ảnh hưởng màn hình toàn trường.

## Technical Context

**Language/Version**: TypeScript 5.8, React 19, Next.js 16.3.1 (App Router)

**Primary Dependencies**: React, Tailwind CSS 4, Lucide React

**Storage**: N/A (không thay đổi PostgreSQL/Prisma; dẫn xuất hoàn toàn trên client từ danh sách phòng và kinh phí thực tế từng phòng)

**Testing**: Kiểm tra kiểu tĩnh (`npm run lint` / `tsc --noEmit`), production build (`npm run build`), kiểm thử toán học & trường hợp biên của `envelopeCountCalc.ts` qua `tsx`, và đối chiếu giao diện Desktop/Mobile theo [quickstart.md](./quickstart.md)

**Target Platform**: Trình duyệt Web hiện đại (Desktop & Mobile responsive)

**Project Type**: Frontend feature enhancement trong Next.js App Router monolith (`src/features/envelope-settlement/`)

**Performance Goals**: Tính toán `O(R)` tức thì (< 5ms) theo số phòng đã nhận của lớp, tự đồng bộ khi đổi giá phòng hoặc phân công hỗ trợ

**Constraints**: Bảo toàn 100% tổng tiền khớp với tổng giá trị phong bì; không làm phình `supportersCalc.ts`; giữ tương thích ngược 100% với `WaterSupportersSummary.tsx` (`/monitor/envelope-supporters`); không tràn ngang trên mobile

**Scale/Scope**: 3 tệp mới gọn nhẹ (`envelopeCountCalc.ts`, `EnvelopeBreakdownBadges.tsx`, `MyClassEnvelopeSummaryBanner.tsx`) và chỉnh sửa 4 tệp hiện có (`types.ts`, `MyClassWaterSummary.tsx`, `SupportersTable.tsx`, `SupportersMobileList.tsx`)

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **Constitution Status**: `.specify/memory/constitution.md` hiện là mẫu mặc định chưa tùy biến.
- **Applied Baseline Gates (Pre-Phase 0 & Post-Phase 1)**:
  1. **Mathematical Accuracy & Invariants**: Tổng tiền quy đổi từ phong bì luôn khớp chính xác 100% tổng kinh phí phòng (`> 0`), kể cả trường hợp phòng giá lẻ hoặc `0đ`. — **PASS**.
  2. **Modular Separation**: Tách logic sang `envelopeCountCalc.ts` và UI sang `EnvelopeBreakdownBadges.tsx` + `MyClassEnvelopeSummaryBanner.tsx` để tránh phình tệp cũ. — **PASS**.
  3. **Zero Regression on Shared Components**: Cờ `showEnvelopeBreakdown` mặc định `false` nên màn hình `/monitor/envelope-supporters` giữ nguyên hành vi và bố cục. — **PASS**.
  4. **Responsive UX**: Hỗ trợ đầy đủ bảng Desktop và thẻ Mobile không tràn ngang. — **PASS**.

## Project Structure

### Documentation (this feature)

```text
specs/003-class-supporter-envelope-counts/
├── plan.md                              # Kế hoạch triển khai này
├── research.md                          # Phase 0: Khảo sát & 5 quyết định kỹ thuật
├── data-model.md                        # Phase 1: Mô hình nhóm mệnh giá & bất biến tính toán
├── quickstart.md                        # Phase 1: Hướng dẫn kiểm chứng
├── contracts/
│   └── ui-contracts.md                  # Phase 1: Hợp đồng hàm tính & props UI
└── checklists/
    └── requirements.md                  # Checklist kiểm định đặc tả (16/16 PASS)
```

### Source Code (repository root)

```text
src/features/envelope-settlement/components/
├── MyClassWaterSummary.tsx                                   # [MODIFY] Tính classEnvelopeSummary, render MyClassEnvelopeSummaryBanner & bật showEnvelopeBreakdown
└── water-supporters-summary/
    ├── types.ts                                              # [MODIFY] Bổ sung EnvelopeDenominationBucket & EnvelopeBreakdownSummary
    ├── envelopeCountCalc.ts                                  # [NEW] Quy đổi 2 PB/phòng, gộp mệnh giá giảm dần, tổng hợp theo phòng & người hỗ trợ
    ├── EnvelopeBreakdownBadges.tsx                           # [NEW] Component huy hiệu tổng PB + chi tiết từng loại mệnh giá (tái sử dụng)
    ├── MyClassEnvelopeSummaryBanner.tsx                      # [NEW] Khối thống kê tổng phong bì cần chuẩn bị toàn lớp theo từng mệnh giá
    ├── SupportersTable.tsx                                   # [MODIFY] Thêm prop showEnvelopeBreakdown: cột "Phong bì cần đưa", chi tiết từng phòng, dòng tổng cộng
    └── SupportersMobileList.tsx                              # [MODIFY] Thêm prop showEnvelopeBreakdown: khối phong bì trên thẻ, chi tiết từng phòng, khối tổng cộng mobile
```

**Structure Decision**: Tận dụng đúng thư mục con `src/features/envelope-settlement/components/water-supporters-summary/`, bổ sung 3 module nhỏ chuyên trách (tính toán thuần, huy hiệu mệnh giá, banner tổng hợp lớp) và mở rộng `SupportersTable` / `SupportersMobileList` theo hướng opt-in an toàn.

## Complexity Tracking

Không có vi phạm Constitution Gate nào cần giải trình.
