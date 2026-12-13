# Implementation Plan: Hiển Thị Thông Tin Lớp Trưởng Từ Mục Cơ Cấu Sinh Viên

**Branch**: `002-show-class-monitor-info` | **Date**: 2026-12-13 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/002-show-class-monitor-info/spec.md`

## Summary

Tích hợp thẻ **Thông tin lớp trưởng** (`ClassMonitorInfoBanner`) trực tiếp vào hộp thoại `RoomStudentsModal` trên màn hình `/monitor/envelope-all` (`Phân Công Nước Uống & Hỗ Trợ`) theo Phương án A đã chốt. Khi người dùng nhấn vào nhãn một lớp đã có lớp trưởng trong mục **Cơ cấu sinh viên** (cả giao diện bảng desktop và thẻ mobile), hộp thoại mở ra đã lọc sẵn theo lớp đó và hiển thị nổi bật thông tin đầy đủ của (tất cả) lớp trưởng lớp đó (họ tên, MSSV, lớp, vai trò, số điện thoại kèm gọi nhanh/sao chép), đồng thời tự động cập nhật khi người dùng đổi bộ lọc lớp bên trong hộp thoại và tự ẩn với `"Tất cả"` hoặc lớp chưa có lớp trưởng. Chuẩn hóa so khớp mã lớp không phân biệt hoa/thường và khoảng trắng thừa trên toàn luồng liên quan, không thêm API call hay thay đổi CSDL.

## Technical Context

**Language/Version**: TypeScript 5.8, React 19, Next.js 16.3.1 (App Router)

**Primary Dependencies**: React, Tailwind CSS 4, Lucide React

**Storage**: N/A (không thay đổi PostgreSQL/Prisma; tái sử dụng `loginUsers: LoginUser[]` đã tải sẵn từ `/api/monitors` trên màn hình `/monitor/envelope-all`)

**Testing**: Kiểm tra kiểu tĩnh (`npm run lint` / `tsc --noEmit`), kiểm tra build (`npm run build`), kiểm chứng logic thuần `findMonitorsForClass` qua `tsx`, và xác minh giao diện Desktop/Mobile theo [quickstart.md](./quickstart.md)

**Target Platform**: Trình duyệt Web hiện đại (Desktop & Mobile responsive)

**Project Type**: Frontend feature enhancement trong Next.js App Router monolith (`src/features/envelope-settlement/`)

**Performance Goals**: Hiển thị tức thì (< 16ms render, 0 network requests bổ sung) khi nhấn nhãn lớp hoặc đổi bộ lọc lớp trong modal

**Constraints**: Giữ nguyên 100% chức năng xem/tìm kiếm/chép MSSV của `RoomStudentsModal`; không làm vượt giới hạn độ dài tệp (< 250 dòng/file); hiển thị an toàn khi thiếu SĐT/họ tên hoặc có nhiều lớp trưởng; không tràn ngang trên màn hình nhỏ

**Scale/Scope**: 1 component mới (`ClassMonitorInfoBanner.tsx`) và chỉnh sửa gọn nhẹ 7 tệp hiện có trong `src/features/envelope-settlement/components/`

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **Constitution Status**: `.specify/memory/constitution.md` hiện là mẫu mặc định chưa tùy biến.
- **Applied Baseline Gates (Pre-Phase 0 & Post-Phase 1)**:
  1. **Zero Regression on Existing Flows**: Giữ nguyên toàn bộ luồng xem danh sách sinh viên, tìm kiếm, chép MSSV và hành vi nhấn lớp chưa có lớp trưởng. — **PASS**.
  2. **Modular File Discipline (< 250 lines/file)**: Tách riêng `ClassMonitorInfoBanner.tsx` và hàm thuần `findMonitorsForClass` / `buildMonitorClassKeys` trong `utils.ts` để mọi tệp đều ngắn gọn, dễ kiểm thử. — **PASS**.
  3. **Zero Unnecessary Network/Schema Overhead**: Không tạo API hay migration thừa; tái sử dụng `loginUsers` đã có trên client. — **PASS**.
  4. **Data Safety & Edge-Case Handling**: Chuẩn hóa so khớp mã lớp case-insensitive + trim, hỗ trợ nhiều lớp trưởng, khử trùng lặp, hiển thị `"Chưa cập nhật"` khi thiếu trường. — **PASS**.

## Project Structure

### Documentation (this feature)

```text
specs/002-show-class-monitor-info/
├── plan.md                              # Kế hoạch triển khai này
├── research.md                          # Phase 0: Khảo sát & 5 quyết định kỹ thuật
├── data-model.md                        # Phase 1: Phép chiếu dữ liệu & state transitions
├── quickstart.md                        # Phase 1: Hướng dẫn kiểm chứng
├── contracts/
│   └── ui-contracts.md                  # Phase 1: Hợp đồng props & hành vi UI
└── checklists/
    └── requirements.md                  # Checklist kiểm định đặc tả (16/16 PASS)
```

### Source Code (repository root)

```text
src/features/envelope-settlement/components/
├── AllMonitorsEnvelopes.tsx                         # [MODIFY] Truyền loginUsers xuống RoomStudentsModal
├── RoomStudentsModal.tsx                            # [MODIFY] Nhận loginUsers, truyền monitorClassKeys xuống Toolbar & render ClassMonitorInfoBanner
├── all-monitors-envelopes/
│   ├── useAllMonitorsEnvelopes.ts                   # [MODIFY] Chuẩn hóa monitorClasses theo trim().toUpperCase() & so khớp nhất quán
│   ├── DesktopEnvelopeTable.tsx                     # [MODIFY] Kiểm tra monitorClasses chuẩn hóa & cập nhật tooltip khi lớp có lớp trưởng
│   └── MobileEnvelopeList.tsx                       # [MODIFY] Kiểm tra monitorClasses chuẩn hóa & cập nhật tooltip khi lớp có lớp trưởng
└── room-students-modal/
    ├── types.ts                                     # [MODIFY] Bổ sung prop loginUsers?: LoginUser[] vào RoomStudentsModalProps
    ├── utils.ts                                     # [MODIFY] Bổ sung buildMonitorClassKeys() và findMonitorsForClass()
    ├── useRoomStudentsModal.ts                      # [MODIFY] Tính toán monitorClassKeys và selectedClassMonitors theo selectedClass
    ├── RoomStudentsToolbar.tsx                      # [MODIFY] Hiển thị icon Crown nhỏ cho chip lớp có lớp trưởng
    └── ClassMonitorInfoBanner.tsx                   # [NEW] Thẻ hiển thị thông tin (tất cả) lớp trưởng của lớp đang chọn kèm gọi điện/sao chép SĐT
```

**Structure Decision**: Bám sát cấu trúc modular sẵn có của `src/features/envelope-settlement/components/room-students-modal/` — đặt logic thuần trong `utils.ts`, state dẫn xuất trong `useRoomStudentsModal.ts`, và UI thẻ lớp trưởng trong component riêng `ClassMonitorInfoBanner.tsx`.

## Complexity Tracking

Không có vi phạm Constitution Gate nào cần giải trình.
