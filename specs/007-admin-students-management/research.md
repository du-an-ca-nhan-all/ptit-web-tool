# Research & Technical Decisions: Màn Hình Quản Lý Toàn Bộ Sinh Viên (Quản Trị Viên)

**Feature**: `007-admin-students-management`  
**Date**: 2026-12-26

## 1. Existing Domain & Schema Coverage

- **Decision**: Không cần tạo Prisma migration mới; toàn bộ dữ liệu sinh viên, tài khoản, cổng ngoài, Telegram, học tập, thi cử, đối soát và nhật ký hoạt động đều đã tồn tại đầy đủ trên `prisma/schema.prisma`.
- **Rationale**:
  - `Student` đã lưu `maSV`, `hoLot`, `ten`, `hoTen`, `gioiTinh`, `ngaySinh`, `maLop`, `trangThai`, `soDienThoai`, `soCMND`, `email1`, `email2`, `noiSinh`, `quocTich`, `ghiChu`, `createdAt`, `updatedAt`.
  - `User` (quan hệ 1-1 qua `username -> Student.maSV`, `onDelete: Cascade`) lưu `role`, `isActive`, `passwordHash`, `lastLogin`, `createdAt`.
  - Các bảng quan hệ 1-N / 1-1 qua `User`: `ExternalAccount` (`QLDTTX_PTTC1`, `SLINK_PTIT`, `LMS_PTTC1`), `TelegramConfig`, `StudentGradeRecord`, `StudentSlinkGradeRecord`, `StudentLmsRecord`, `StudentTimetableRecord`, `StudentQldtExamRecord`, `ReminderItem`, `ReminderParticipant`.
  - Các bảng tra cứu theo `maSV` / `username`: `ExamRecord`, `RoomEnvelopeConfirmation` (`claimedByUsername`, `assistantStudentId`), `CourseRegistration`, `ActivityLog`, `RegistrationRequest`, `MonitorFlowConfig`, và các bảng nhật ký nhắc nhở.
- **Alternatives considered**: Thêm bảng materialized summary riêng cho thống kê admin. Bị loại bỏ vì số lượng sinh viên ở mức vài nghìn đến vài chục nghìn hoàn toàn nằm trong khả năng truy vấn tổng hợp trực tiếp song song bằng Prisma/PostgreSQL với độ trễ thấp, đảm bảo 100% real-time (SC-003) mà không có rủi ro lệch đồng bộ cache.

## 2. Navigation Separation & Coexistence with Student Lookup Screen

- **Decision**: Thêm tab mới `admin_students` với đường dẫn `/admin/students`, đăng ký trong `ADMIN_ONLY_TABS`, `ADMIN_SUBPATH_MAP`, `PATH_TO_TAB_MAP`, `AdminNavSection`, và `renderAdminAndUserTabs`. Giữ nguyên hoàn toàn tab `all_students` (`/students`) và component `AllStudentsList` ở mục `Sinh Viên & Tra Cứu`.
- **Rationale**: Tuân thủ đúng quyết định Q1 = B (FR-002), không ảnh hưởng thói quen hiện tại của màn hình tra cứu sinh viên, đồng thời tách biệt hoàn toàn API `/api/admin/students/*` (bắt buộc quyền Admin 401/403) khỏi `/api/students`.
- **Alternatives considered**: Gắn nhánh `if (isAdmin)` sâu hơn vào `AllStudentsList`. Bị loại bỏ vì làm phình component cũ, trộn lẫn logic tra cứu với trung tâm quản trị, và vi phạm yêu cầu tách thành màn hình riêng trong khu vực Quản Trị Viên.

## 3. Statistics Query Strategy (Global vs Filtered Scope)

- **Decision**: Xây dựng hàm tính thống kê tái sử dụng `computeAdminStudentsStats(where, activeBatchCode)` dùng các truy vấn song song (`Promise.all`) có chọn lọc tối ưu (hoặc single SQL aggregation / parallel Prisma counts) để luôn trả về `globalStats` trên toàn bộ bảng `Student` và tính thêm `filteredStats` khi người dùng đang áp dụng bộ lọc (để hỗ trợ chuyển đổi nhanh "Toàn hệ thống" ↔ "Theo bộ lọc hiện tại" theo FR-003).
- **Rationale**: Đáp ứng đồng thời yêu cầu thống kê toàn hệ thống mặc định độc lập với phân trang, và cho phép chuyển đổi tức thì sang thống kê theo bộ lọc hiện tại mà không cần thêm vòng gọi API phụ.
- **Alternatives considered**: Tính thống kê ở phía client từ danh sách trả về. Bị loại bỏ vì sai lệch do phân trang và tốn băng thông tải toàn bộ bản ghi.

## 4. Direct Single-Student Portal Sync Reuse

- **Decision**: Endpoint `POST /api/admin/students/[maSV]/sync` tái sử dụng trực tiếp các server service sẵn có trong `src/features/external-portal/server/`:
  - `PROFILE` → `syncStudentProfileFromQLDTTX({ username, skipIfNoAccount: false })`
  - `TIMETABLE` → `getStudentTimetableCalendar(username, { forceRefresh: true })`
  - `GRADES_QLDT` → `getStudentGrades(username, { forceRefresh: true })`
  - `GRADES_SLINK` → `getStudentSlinkGrades(username, { forceRefresh: true })`
  - `LMS` → `getOrFetchStudentLmsOverview(username, { forceRefresh: true })`
- **Rationale**: Tái sử dụng 100% logic làm mới token, cập nhật `ExternalAccount.status`, làm sạch dữ liệu và chống ghi đè cache khi lỗi đã được kiểm chứng. Chạy từng mục đã chọn với cô lập lỗi (`try/catch` từng mục) để trả kết quả chi tiết `{ target, status, message, durationMs }` ngay trong hộp thoại (Q1 Clarify / FR-011).
- **Alternatives considered**: Đẩy vào `GlobalSyncBatch` queue. Bị loại bỏ theo quyết định Q1 của phiên `/speckit-clarify`.

## 5. Permanent Delete Safety & Transactional Cascade

- **Decision**:
  - Trước khi xóa, `GET /api/admin/students/[maSV]` và `DELETE /api/admin/students/[maSV]` đều tính `deleteGuard`:
    - `isSelf`: `maSV === authUser.username`
    - `examRecordCount`: `prisma.examRecord.count({ where: { maSV } })`
    - `envelopeCount`: `prisma.roomEnvelopeConfirmation.count({ where: { OR: [{ claimedByUsername: maSV }, { assistantStudentId: maSV }] } })`
    - Kèm số đếm dữ liệu cá nhân đi kèm: `hasUserAccount`, `externalAccountCount`, `hasTelegramConfig`, `hasGrades`, `hasTimetable`, `hasLms`, `courseRegistrationCount`.
  - Nếu `isSelf` hoặc `examRecordCount > 0` hoặc `envelopeCount > 0` → trả mã `409 Conflict` / `400 Bad Request` và chặn xóa vĩnh viễn.
  - Khi vượt qua kiểm tra và `confirmMaSV.trim().toUpperCase() === maSV`, chạy `prisma.$transaction` để xóa các bản ghi cá nhân không có khóa ngoại cascade (`CourseRegistration`, `RegistrationRequest`, `MonitorFlowConfig`, `ExamReviewRegistration`, các bảng log nhắc nhở cá nhân) rồi xóa `Student` (tự động cascade `User` và toàn bộ bảng con 1-1/1-N của `User`).
- **Rationale**: Đảm bảo đúng FR-012, không để lại dữ liệu mồ côi và không bao giờ phá hủy lịch sử thi/bù trừ phòng thi.
- **Alternatives considered**: Xóa mềm (`deletedAt`). Bị loại bỏ vì yêu cầu người dùng chọn xóa vĩnh viễn có rào chắn an toàn (Q2 = B, Clarify Q2 = A) và không đòi hỏi thay đổi schema database.

## 6. Native `.xlsx` Export Without Extra Dependencies

- **Decision**: Xây dựng module `src/lib/xlsx-export.ts` sinh tệp chuẩn OOXML `.xlsx` (ZIP với `node:zlib` `deflateRawSync` + CRC32 + XML worksheet sử dụng `t="inlineStr"` cho toàn bộ ô chuỗi).
- **Rationale**:
  - Repo hiện chưa cài `xlsx` hay `exceljs` và `src/lib/excel-export.ts` hiện chỉ xuất `.csv`.
  - Sinh chuẩn OOXML `.xlsx` với `t="inlineStr"` bảo đảm 100% số điện thoại (`09...`), CMND/CCCD (`001...`), mã sinh viên giữ nguyên kiểu chuỗi không bao giờ bị mất số 0 đầu hay chuyển thành ký hiệu khoa học, hỗ trợ hoàn hảo tiếng Việt UTF-8 trên Microsoft Excel, LibreOffice và Google Sheets, đồng thời không thêm bất kỳ dependency bên ngoài hay lỗ hổng bảo mật nào.
  - Endpoint `GET /api/admin/students/export` tái sử dụng chung bộ builder lọc & sắp xếp của `GET /api/admin/students` (không phân trang), xuất toàn bộ cột quản trị đầy đủ (trừ mật khẩu/token/secret).
- **Alternatives considered**: Cài thêm gói `xlsx` (SheetJS community) hoặc `exceljs`. Bị loại bỏ để tránh tăng kích thước bundle, tránh cảnh báo bảo mật đã biết ở `xlsx` bản npm cũ và tránh phụ thuộc mạng khi cài gói trong môi trường sandbox.

## 7. Account Lock Enforcement & Self-Protection

- **Decision**:
  - Tại `PATCH /api/admin/students/[maSV]`, chặn cứng nếu quản trị viên cố gắng khóa tài khoản của chính mình (`isActive: false`) hoặc gỡ vai trò `'admin'` khỏi chính tài khoản của mình.
  - Bổ sung kiểm tra `if (!user.isActive && !payload.impersonatedBy) return null;` trong `src/lib/auth.ts` (`getCurrentUserFromCookie`) để tài khoản bị khóa bị chặn cả phiên đang hoạt động lẫn đăng nhập mới (trong khi `login/route.ts` vẫn trả thông báo 403 rõ ràng khi thử đăng nhập mới).
- **Rationale**: Đáp ứng chặt chẽ FR-013, SC-004 và bảo đảm khóa tài khoản có hiệu lực tức thì và an toàn.
- **Alternatives considered**: Chỉ chặn khi đăng nhập mới. Bị loại bỏ vì token cookie có thời hạn dài (`10y`), nếu không kiểm tra `isActive` khi đọc phiên thì người dùng đã đăng nhập sẵn vẫn dùng tiếp được sau khi bị khóa.
