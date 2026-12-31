# Implementation Plan: Cập Nhật Lịch Thi Khi Import Lại Danh Sách Trong Quản Lý Đợt Thi

**Branch**: `019-exam-batch-reimport-update` | **Date**: 2026-12-31 | **Spec**: [spec.md](file:///Users/le.van.thanh/Documents/project/canhan/ptit-web-tool/specs/019-exam-batch-reimport-update/spec.md)

**Input**: Feature specification from `/specs/019-exam-batch-reimport-update/spec.md`

## Summary

Bổ sung chế độ import thứ 3 (**Cập Nhật Theo Khóa Gộp — `update`**) vào tính năng **Quản Lý Đợt Thi** bên cạnh hai chế độ hiện có (**Ghi Đè — `replace`** và **Bổ Sung — `append`**). Hệ thống sử dụng khóa định danh duy nhất gộp từ 9 trường (`maSV`, `batchCode`, `maMH`, `tenMH`, `maHTThi`, `nhomHoc`, `toThi`, `maLopMH`, `maDotThi`, kèm cơ chế đọc `MaDotThi` từ CSV và khớp dự phòng dữ liệu cũ có `maDotThi = batchCode`) để đối chiếu an toàn. Chế độ mới áp dụng quy trình 2 bước bắt buộc: (1) **Phân tích chỉ-đọc & mở Modal Xem trước Trước/Sau** (cho xem đầy đủ thông tin Trước → Sau, cảnh báo phòng có dữ liệu vận hành, cảnh báo gộp bản ghi trùng lịch sử trong đợt thi, và ô tích bật/tắt **Thêm mới dòng chưa có**), sau đó Quản trị viên chọn (2) **Xác nhận áp dụng (Apply)** hoặc **Hủy / Thôi**. Khi áp dụng, hệ thống bảo toàn trạng thái Hoãn thi thủ công, làm mới dấu vết nhắc lịch thi cho ca đổi ngày/giờ, bảo toàn bản ghi ngoài tệp và dữ liệu phòng thi cũ, ghi nhật ký hoạt động chi tiết và chỉ gửi thông báo Telegram tới đúng sinh viên có lịch thay đổi hoặc mới thêm.

## Technical Context

**Language/Version**: TypeScript ~5.8.2 (Next.js 16.3.1 App Router, React 19.0.1, Node.js runtime)

**Primary Dependencies**: Prisma Client 6.19.3 (PostgreSQL), PapaParse 5.5.4 (CSV parsing), Lucide React 0.546.0, Tailwind CSS 4.1.14, Next.js `revalidateTag` (`next/cache`)

**Storage**: PostgreSQL via Prisma ORM — sử dụng trực tiếp các bảng hiện có `ExamBatch`, `ExamRecord`, `Student`, `User`, `ExamReminderLog`, `ExamRoom`, `RoomEnvelopeConfirmation`, `ActivityLog` (không cần migration phá hủy dữ liệu lịch sử)

**Testing**: Node.js built-in test runner (`npx tsx --test tests/exam-batch-reimport/*.test.ts`), kiểm tra kiểu tĩnh (`npm run lint` = `tsc --noEmit`), và kiểm tra đóng gói (`npm run build`)

**Target Platform**: Web application (Desktop & Mobile responsive admin dashboard)

**Project Type**: Full-stack Next.js App Router web application (feature-first modular structure under `src/features/exam-schedule/` + route handlers under `src/app/api/exam-batches/`)

**Performance Goals**:
- Phân tích và trả về kết quả xem trước Trước/Sau dưới 5 giây cho tệp 2.000 bản ghi (truy vấn DB theo batch + đối chiếu trong bộ nhớ `O(N)`).
- Hiển thị bảng xem trước mượt mà với phân trang 50 dòng/trang và tìm kiếm tức thì phía client.
- Hoàn tất toàn bộ quy trình xem trước + xác nhận áp dụng dưới 1 phút cho tệp 2.000 bản ghi.

**Constraints**:
- Không tự động sửa/xóa bản ghi ở các đợt thi lịch sử khác.
- Bước xem trước (`action=preview`) tuyệt đối chỉ-đọc (0 ghi DB, 0 nhật ký, 0 thông báo Telegram).
- Chỉ tài khoản Admin (`checkIsAdmin`) mới có quyền thực thi.
- Tuân thủ chuẩn mã nguồn dự án: tách module gọn nhẹ, mỗi tệp <= 250–300 dòng, không trùng lặp logic.

**Scale/Scope**: Mỗi đợt thi thường từ vài trăm đến ~2.000–5.000 bản ghi `ExamRecord`; 1 route handler API mở rộng, 1 thư mục server service mới (4 tệp nhỏ), 2 component modal/bảng xem trước mới, cập nhật modal import & hook quản lý đợt thi, và 2 bộ kiểm thử tự động bao phủ toàn bộ nghiệp vụ.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- `.specify/memory/constitution.md` hiện là mẫu template chưa điền nguyên tắc dự án cụ thể; áp dụng chuẩn kỹ thuật mặc định của dự án (`AGENTS.md` Next.js 16 `revalidateTag(tag, { expire: 0 })`, tách module rõ ràng theo feature-first, kiểm thử tự động đầy đủ cho mọi nhánh nghiệp vụ và biên).
- **Pre-Design Gate**: PASS — không có vi phạm, không phát sinh phụ thuộc thư viện bên ngoài mới, không yêu cầu migration phá hủy dữ liệu lịch sử.
- **Post-Design Gate**: PASS — các hợp đồng API, mô hình dữ liệu và luồng UI đều tuân thủ đầy đủ 12 yêu cầu chức năng (`FR-001`..`FR-012`), 6 tiêu chí đo lường (`SC-001`..`SC-006`) và 4 quyết định làm rõ.

## Project Structure

### Documentation (this feature)

```text
specs/019-exam-batch-reimport-update/
├── spec.md                                 # Feature specification + 4 clarifications
├── plan.md                                 # This file
├── research.md                             # Phase 0 research & architectural decisions
├── data-model.md                           # Phase 1 domain data structures & state rules
├── quickstart.md                           # Phase 1 runnable validation & verification guide
├── contracts/
│   └── exam-batch-reimport-api.md          # Phase 1 API & UI component contracts
├── checklists/
│   └── requirements.md                     # Spec quality checklist (16/16 passing)
└── tasks.md                                # Phase 2 output (/speckit-tasks)
```

### Source Code (repository root)

```text
src/
├── app/api/exam-batches/import/
│   └── route.ts                            # Mở rộng POST: mode 'replace' | 'append' | 'update' (action 'preview' | 'apply')
├── features/exam-schedule/
│   ├── server/exam-batch-reimport/
│   │   ├── types.ts                        # Kiểu dữ liệu dùng chung cho parse, preview diff và apply result
│   │   ├── keyNormalizer.ts                # Chuẩn hóa khóa gộp 9 trường, khóa dự phòng 8 trường & parser CSV
│   │   ├── diffEngine.ts                   # Engine đối chiếu Trước/Sau thuần túy (0 phụ thuộc DB)
│   │   └── applyService.ts                 # Điều phối preview chỉ-đọc và apply có giao dịch + làm mới nhắc lịch
│   └── components/
│       ├── ExamBatchManagement.tsx         # Gắn BatchUpdatePreviewModal vào trang Quản Lý Đợt Thi
│       └── exam-batch-management/
│           ├── types.ts                    # Bổ sung ImportMode 'update' & kiểu dữ liệu Preview/Apply cho UI
│           ├── batchApi.ts                 # Bổ sung previewExamBatchUpdateApi & applyExamBatchUpdateApi
│           ├── useExamBatchManagement.ts   # Tích hợp state/action xem trước, áp dụng & hủy
│           ├── BatchImportModal.tsx        # Nâng cấp UI chọn 3 chế độ import (Update / Append / Replace)
│           ├── BatchUpdatePreviewModal.tsx # Hộp thoại xem trước Trước/Sau, thống kê, toggle Thêm mới, Áp dụng/Hủy
│           └── BatchUpdateDiffTable.tsx    # Bảng đối chiếu Trước/Sau chi tiết, tab lọc, tìm kiếm & phân trang
└── features/telegram/server/telegram-dispatcher/
    └── adminEvents.ts                      # Bổ sung hiển thị breakdown cập nhật/thêm mới/không đổi cho thông báo Admin

tests/exam-batch-reimport/
├── keyNormalizerAndDiffEngine.test.ts      # Unit tests: 9-field key, maDotThi fallback, diff Trước/Sau, CSV duplicates, operational warnings
└── applyServiceAndWorkflow.test.ts         # Integration-style tests với mock repo deps: preview read-only, apply upsert/update-only, preserve isPostponed, merge legacy duplicates, reminder reset, targeted Telegram list
```

**Structure Decision**: Bám sát kiến trúc Feature-First hiện có của dự án dưới `src/features/exam-schedule/` và tách riêng nhóm xử lý đối chiếu/áp dụng thành thư mục `src/features/exam-schedule/server/exam-batch-reimport/` gồm các module nhỏ dưới 250 dòng để dễ kiểm thử đơn vị độc lập bằng `node:test` + `tsx`.

## Complexity Tracking

Không có vi phạm kiến trúc hay ngoại lệ cần giải trình.
