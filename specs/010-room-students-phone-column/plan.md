# Implementation Plan: Hiển Thị SĐT Thành Viên Lớp Chưa Có Lớp Trưởng Và Bỏ Cột Ngày Sinh Trong Danh Sách Sinh Viên Phòng Thi

**Branch**: `010-room-students-phone-column` | **Date**: 2026-12-26 | **Spec**: [spec.md](./spec.md)  
**Input**: Feature specification from `/specs/010-room-students-phone-column/spec.md`

## Summary

Cập nhật hộp thoại **Danh Sách Sinh Viên Trong Phòng** (`RoomStudentsModal`) tại màn hình `/monitor/envelope-all` đáp ứng đầy đủ 2 yêu cầu cốt lõi và các quyết định làm rõ:
1. **Xóa cột Ngày sinh mặc định** khỏi bảng sinh viên phòng thi ở mọi chế độ lọc lớp (`FR-001`).
2. **Hiển thị cột SĐT có điều kiện bảo vệ quyền riêng tư**:
   - Server (`GET /api/exam-records?includeMonitorlessPhones=true`) chỉ nạp `Student.soDienThoai` (đã làm sạch giá trị rác) khi người gọi là **Quản trị viên hoặc Lớp trưởng** và chỉ gắn `soDienThoai` cho các sinh viên thuộc lớp **chưa có lớp trưởng đang hoạt động** (`FR-002`, `FR-005`, `FR-008`).
   - UI (`RoomStudentsModal` / `useRoomStudentsModal` / `RoomStudentsTable` / `RoomStudentsToolbar`) chỉ hiển thị cột **SĐT** (kèm liên kết gọi trực tiếp `tel:`, nút sao chép nhanh với phản hồi "Đã chép", và tìm kiếm theo SĐT) khi người dùng **đang bấm lọc chọn đích danh một lớp chưa có lớp trưởng**, đồng thời ẩn hoàn toàn ở chế độ "Tất cả" và khi chọn lớp đã có lớp trưởng (`FR-003`, `FR-004`, `FR-006`, `FR-007`, `FR-009`).

## Technical Context

**Language/Version**: TypeScript ~5.8.2, React 19.0.1, Next.js 16.3.1 (App Router), Node.js 22  
**Primary Dependencies**: `@prisma/client` 6.19.3, `lucide-react` 0.546.0, `tailwindcss` 4.1.14  
**Storage**: PostgreSQL hiện có qua Prisma ORM (**không cần migration mới**)  
**Testing**: `npx tsx --test` (`node:test`) + `npm run lint` (`tsc --noEmit`) + `npm run build`  
**Target Platform**: Web application (Desktop & Mobile responsive)  
**Project Type**: Full-stack Next.js App Router web application (`src/app/api/*` + `src/features/*`)  
**Performance Goals**: Chỉ thêm 1 truy vấn nhẹ lấy danh sách mã lớp có lớp trưởng khi `includeMonitorlessPhones=true`, tái sử dụng cache phòng thi hiện có (`roomRecordsCache`)  
**Constraints**: Tuyệt đối không rò rỉ SĐT của sinh viên thuộc lớp đã có lớp trưởng hay cho người dùng không phải Admin/Lớp trưởng; không phá vỡ các luồng khác đang dùng `/api/exam-records`  
**Scale/Scope**: Các phòng thi trong `/monitor/envelope-all` (thường 20–100 sinh viên/phòng)

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- `.specify/memory/constitution.md` là template mặc định. Áp dụng chuẩn dự án:
  - **Server-side Privacy Enforcement**: Lọc ẩn SĐT thành viên lớp có lớp trưởng ngay tại server (`getHandler.ts` / `utils.ts`), không phụ thuộc ẩn bằng UI. → **PASS**
  - **Pure Testable Helpers**: Tách các hàm thuần (`isSelectedClassWithoutMonitor`, `sanitizeStudentPhone`, `buildTelHref`, `filterAndSortStudents`, `formatExamRecord`) để kiểm thử tự động 100%. → **PASS**
  - **Zero Breaking Changes**: Không thay đổi hành vi mặc định của `/api/exam-records` khi không truyền `includeMonitorlessPhones=true`. → **PASS**

## Project Structure

### Documentation (this feature)

```text
specs/010-room-students-phone-column/
├── spec.md                                  # Đặc tả yêu cầu đã làm rõ (2 câu hỏi)
├── plan.md                                  # Kế hoạch kỹ thuật (tệp này)
├── research.md                              # Phase 0: Quyết định kiến trúc & bảo mật
├── data-model.md                            # Phase 1: Mở rộng DTO & ma trận hiển thị
├── quickstart.md                            # Phase 1: Hướng dẫn kiểm chứng tự động & thủ công
├── contracts/
│   └── room-students-phone-api.md           # Phase 1: Hợp đồng API /api/exam-records
├── checklists/
│   └── requirements.md                      # Checklist chất lượng đặc tả (16/16 PASS)
└── tasks.md                                 # Phase 2 (/speckit-tasks)
```

### Source Code (repository root)

```text
src/
├── types/
│   └── domain.ts                                                                    # [MODIFY] Thêm soDienThoai?: string | null vào ExamRecord
├── app/api/exam-records/route/
│   ├── types.ts                                                                     # [MODIFY] Thêm soDienThoai?: string | null vào FormattedExamRecord
│   ├── utils.ts                                                                     # [MODIFY] Mở rộng formatExamRecord gắn soDienThoai sạch chỉ cho lớp chưa có lớp trưởng
│   └── getHandler.ts                                                                # [MODIFY] Hỗ trợ includeMonitorlessPhones=true (chỉ Admin/Lớp trưởng, đối chiếu tập lớp có lớp trưởng active)
└── features/envelope-settlement/components/
    ├── all-monitors-envelopes/
    │   └── roomRecordsCache.ts                                                      # [MODIFY] Truyền includeMonitorlessPhones=true khi fetch phòng thi
    ├── RoomStudentsModal.tsx                                                        # [MODIFY] Truyền showPhoneColumn xuống RoomStudentsToolbar & RoomStudentsTable
    └── room-students-modal/
        ├── utils.ts                                                                 # [MODIFY] Thêm isSelectedClassWithoutMonitor, sanitizeStudentPhone, buildTelHref; cập nhật filterAndSortStudents hỗ trợ tìm SĐT có điều kiện & khớp lớp 'Khác'
        ├── useRoomStudentsModal.ts                                                  # [MODIFY] Tính showPhoneColumn, truyền allowPhoneSearch vào filterAndSortStudents, tự nạp lại nếu localRecords thiếu trường soDienThoai
        ├── RoomStudentsToolbar.tsx                                                  # [MODIFY] Cập nhật placeholder ô tìm kiếm khi cột SĐT đang mở & tooltip chip lớp chưa có lớp trưởng
        └── RoomStudentsTable.tsx                                                    # [MODIFY] Xóa cột Ngày sinh mặc định; hiển thị cột SĐT có điều kiện (gọi tel: + nút sao chép nhanh)

tests/
└── envelope-settlement/
    └── roomStudentsPhoneColumn.test.ts                                              # [NEW] Unit & contract tests phủ formatExamRecord privacy, isSelectedClassWithoutMonitor, sanitizeStudentPhone, tìm kiếm theo SĐT có điều kiện & xóa cột Ngày sinh
```

**Structure Decision**: Giữ nguyên cấu trúc feature-first của `envelope-settlement` và route handler mỏng trong `src/app/api/exam-records/route/`, tái sử dụng `cleanProfileString`, `getCurrentUserFromCookie`, `verifyAuthToken`, `checkIsAdmin`, `checkIsMonitor`.

## Complexity Tracking

Không có vi phạm kiến trúc hoặc ngoại lệ phức tạp nào cần giải trình.
