# Implementation Plan: Màn Hình Quản Lý Toàn Bộ Sinh Viên (Quản Trị Viên)

**Branch**: `007-admin-students-management` | **Date**: 2026-12-26 | **Spec**: [spec.md](./spec.md)  
**Input**: Feature specification from `/specs/007-admin-students-management/spec.md`

## Summary

Xây dựng màn hình **Quản Lý Toàn Bộ Sinh Viên** chuyên sâu dành riêng cho Quản trị viên dưới khu vực điều hướng **Quản Trị Viên** (`/admin/students`), chạy song song và giữ nguyên màn hình tra cứu **Toàn Bộ Sinh Viên** hiện tại ở mục **Sinh Viên & Tra Cứu**. Màn hình cung cấp bảng điều khiển thống kê toàn hệ thống (kèm chuyển đổi nhanh sang thống kê theo bộ lọc hiện tại và nhấn lọc nhanh từ thẻ KPI), bảng dữ liệu chuyên sâu hiển thị đầy đủ hồ sơ/liên hệ/CMND-CCCD/tài khoản/cổng trường/Telegram/học tập/thi cử với cấu hình nhóm cột linh hoạt, khung xem **Hồ sơ 360°**, bộ lọc đa chiều & sắp xếp nâng cao, bộ thao tác quản trị sinh viên & tài khoản trực tiếp (thêm/sửa hồ sơ, chuyển lớp, đổi trạng thái, tạo tài khoản/đặt lại MK, khóa/mở khóa, phân quyền, đăng nhập giả lập, xem lịch thi, hộp thoại đồng bộ trực tiếp từng cổng trường, và xóa vĩnh viễn có rào chắn an toàn) cùng xuất Excel `.xlsx` toàn bộ tập kết quả khớp bộ lọc.

## Technical Context

**Language/Version**: TypeScript ~5.8.2, React 19.0.1, Next.js 16.3.1 (App Router), Node.js 22  
**Primary Dependencies**: `@prisma/client` 6.19.3 (PostgreSQL), `zod` 4.4.3, `lucide-react` 0.546.0, `tailwindcss` 4.1.14, `bcryptjs`, `jose`  
**Storage**: PostgreSQL hiện có thông qua Prisma ORM (không cần migration mới)  
**Testing**: `tsx --test` (`node:test`) cho unit tests backend/query/xlsx-export + `npm run lint` (`tsc --noEmit`) + `npm run build`  
**Target Platform**: Web application (Desktop & Mobile responsive)  
**Project Type**: Full-stack Next.js App Router web application  
**Performance Goals**: Tải thống kê tổng quan + trang đầu tiên dưới 3 giây với hàng nghìn hồ sơ sinh viên (SC-001); lọc đa chiều phản hồi nhanh qua truy vấn song song tối ưu  
**Constraints**: Tuyệt đối chỉ Admin truy cập (401/403); không bao giờ lộ `passwordHash`, `extPassword`, `token`, `refreshToken`, `botToken`; giữ nguyên màn hình `all_students` cũ; không triển khai bulk checkbox actions ở v1; giữ các file nguồn gọn gàng, tách module rõ ràng (<= ~250–300 dòng/file)  
**Scale/Scope**: Hàng nghìn đến chục nghìn hồ sơ `Student` và các bản ghi liên kết 1-1 / 1-N

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- `.specify/memory/constitution.md` hiện là tệp mẫu chưa điền nguyên tắc tùy chỉnh nên không có điều khoản chặn riêng.
- Các tiêu chuẩn kỹ thuật nội bộ được tuân thủ đầy đủ: tách feature-first (`src/features/admin-students/`), validate đầu vào bằng Zod, tách server service khỏi route handler mỏng, không rò rỉ dữ liệu bí mật, ghi vết `ActivityLog` cho 100% thao tác ghi, và kiểm thử tự động (`node:test` + `tsc --noEmit` + `next build`).

## Project Structure

### Documentation (this feature)

```text
specs/007-admin-students-management/
├── plan.md              # Kế hoạch triển khai (tệp này)
├── research.md          # Phân tích & quyết định kỹ thuật (Phase 0)
├── data-model.md        # Mô hình dữ liệu DTO, lọc, sắp xếp & quy tắc xác thực (Phase 1)
├── quickstart.md        # Hướng dẫn kiểm chứng tự động & thủ công (Phase 1)
├── contracts/
│   └── admin-students-api.md # Hợp đồng API REST & dữ liệu xuất Excel
└── tasks.md             # Danh sách nhiệm vụ chi tiết (tạo ở /speckit-tasks)
```

### Source Code (repository root)

```text
src/
├── lib/
│   ├── auth.ts                                  # Cập nhật: chặn phiên cookie nếu tài khoản bị khóa (!isActive)
│   └── xlsx-export.ts                           # MỚI: Bộ sinh tệp Excel OOXML (.xlsx) không dependency ngoài
├── types/navigation/
│   ├── types.ts                                 # Cập nhật: thêm 'admin_students' vào NavigationTab
│   ├── constants.ts                             # Cập nhật: thêm 'admin_students' vào VALID/PATH/ADMIN_SUBPATH
│   └── utils.ts                                 # Cập nhật: map 'admin_students' -> '/admin/students'
├── hooks/use-home-state/
│   └── constants.ts                             # Cập nhật: thêm 'admin_students' vào ADMIN_ONLY_TABS
├── components/layout/
│   ├── sidebar/AdminNavSection.tsx              # Cập nhật: thêm mục "Quản Lý Sinh Viên"
│   └── home-main-content/renderAdminAndUserTabs.tsx # Cập nhật: render AdminStudentsManager khi tab='admin_students'
├── features/activity-logs/types/
│   └── activityLogActions.ts                    # Cập nhật: bổ sung hằng action quản trị sinh viên/tài khoản
├── app/api/admin/students/
│   ├── route.ts                                 # MỚI: GET danh sách + stats, POST tạo mới sinh viên
│   ├── export/route.ts                          # MỚI: GET xuất tệp Excel (.xlsx) theo bộ lọc hiện tại
│   └── [maSV]/
│       ├── route.ts                             # MỚI: GET hồ sơ 360°, PATCH sửa hồ sơ/tài khoản, DELETE xóa vĩnh viễn
│       └── sync/route.ts                        # MỚI: POST đồng bộ trực tiếp từng cổng trường cho sinh viên
└── features/admin-students/
    ├── index.ts                                 # Public export của feature
    ├── types/adminStudents.types.ts             # DTOs, Filters, Stats, Column types
    ├── constants/columns.ts                     # Định nghĩa cột, 5 nhóm cột cài sẵn, nhãn bộ lọc/trạng thái
    ├── schemas/adminStudents.schema.ts          # Zod schemas cho query, tạo mới, cập nhật hồ sơ/tài khoản, xóa, sync
    ├── server/
    │   ├── adminAuthGuard.ts                    # Xác thực bắt buộc quyền Admin cho mọi route
    │   ├── adminStudentsQueryBuilder.ts         # Xây dựng Prisma where/orderBy & kiểm tra hasActiveFilters
    │   ├── adminStudentsStatsService.ts         # Tính thống kê tổng hợp (globalStats & filteredStats)
    │   ├── adminStudentsReadService.ts          # Truy vấn danh sách phân trang, xuất toàn bộ, Hồ sơ 360° & deleteGuard
    │   ├── adminStudentsMutationService.ts      # Tạo mới, cập nhật hồ sơ, quản trị tài khoản, xóa vĩnh viễn transactional
    │   ├── adminStudentSyncService.ts           # Đồng bộ trực tiếp từng mục (QLHT Profile, TKB, Điểm QLDT/SLink, LMS)
    │   └── adminStudentsExportService.ts        # Định dạng bảng & gọi xlsx-export sinh buffer .xlsx đầy đủ cột
    ├── hooks/
    │   └── useAdminStudents.ts                  # Quản lý state lọc, sắp xếp, phân trang, stats scope, cột & modals
    └── components/
        ├── AdminStudentsManager.tsx             # Component điều phối chính
        ├── AdminStudentsHeader.tsx              # Header tiêu đề, thống kê nhanh, nút Thêm mới / Xuất Excel / Tải lại
        ├── AdminStudentsStatsPanel.tsx          # 5 nhóm thẻ KPI + nút chuyển Toàn hệ thống / Theo bộ lọc + nhấn lọc nhanh
        ├── AdminStudentsFiltersBar.tsx          # Thanh tìm kiếm đa trường, bộ lọc nâng cao, thẻ lọc đang bật, sắp xếp, chọn cột
        ├── AdminStudentsTable.tsx               # Bảng desktop cố định cột sinh viên, cuộn ngang mượt, cột động, thao tác dòng
        ├── AdminStudentsMobileCards.tsx         # Bố cục thẻ tối ưu cho màn hình nhỏ
        ├── AdminStudentsPagination.tsx          # Điều hướng phân trang & chọn kích thước trang
        ├── StudentDetailDrawer.tsx              # Khung trượt xem Hồ sơ 360° đầy đủ + nhật ký hoạt động gần đây
        ├── StudentFormModal.tsx                 # Modal thêm mới / chỉnh sửa toàn bộ thông tin hồ sơ sinh viên
        ├── StudentAccountModal.tsx              # Modal tạo tài khoản, khóa/mở khóa, phân quyền vai trò (có rào chắn tự bảo vệ)
        ├── StudentSyncModal.tsx                 # Modal chọn mục đồng bộ cổng trường & hiển thị kết quả từng mục trực tiếp
        └── StudentDeleteModal.tsx               # Modal tóm tắt dữ liệu liên quan, chặn xóa khi có ràng buộc, nhập Mã SV xác nhận

tests/admin-students/
├── xlsxExport.test.ts                           # Unit test cho bộ sinh .xlsx OOXML (ZIP/XML/số 0 đầu/tiếng Việt)
└── adminStudentsQueryAndGuards.test.ts          # Unit test cho query builder đa chiều, sắp xếp, chuẩn hóa role & delete/self guards
```

**Structure Decision**: Áp dụng mô hình feature-first (`src/features/admin-students/`) tương đồng với các feature hiện có (`classes-monitor`, `external-portal`, `announcements`, `telegram`), tách rõ tầng `server/` (business logic & Prisma queries), `schemas/` (Zod validation), `types/` & `constants/`, `hooks/`, và `components/` để mỗi tệp nhỏ gọn, dễ bảo trì và kiểm thử độc lập.

## Complexity Tracking

Không có vi phạm Constitution hay ngoại lệ kiến trúc cần giải trình. Toàn bộ giải pháp tái sử dụng tối đa schema Prisma, dịch vụ đồng bộ cổng ngoài, `AdminResetPasswordModal`, `ActivityLog`, và thiết kế bộ sinh `.xlsx` nội bộ gọn nhẹ không kéo thêm thư viện ngoài.
