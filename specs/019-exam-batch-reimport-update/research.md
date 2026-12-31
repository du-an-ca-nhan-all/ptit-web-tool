# Research & Technical Decisions: Cập Nhật Lịch Thi Khi Import Lại Danh Sách Trong Quản Lý Đợt Thi

**Feature**: `019-exam-batch-reimport-update`  
**Date**: 2026-12-31

## 1. Chiến lược lưu trữ và ràng buộc khóa gộp 9 trường mà không làm hỏng đợt thi lịch sử

- **Decision**: Giữ nguyên cấu trúc bảng `ExamRecord` hiện tại (đã có đầy đủ cả 9 cột khóa gộp `maSV`, `batchCode`, `maMH`, `tenMH`, `maHTThi`, `nhomHoc`, `toThi`, `maLopMH`, `maDotThi` lẫn các cột lịch thi cập nhật `ngayThi`, `gioThi`, `mapThi`, `nhomThi`, `soPhutThi`, `tenDotThi`, `isPostponed` và chỉ mục `@@index([batchCode])`), không chạy migration xóa dữ liệu trên các đợt thi lịch sử; thực thi đối chiếu, chuẩn hóa và đảm bảo duy nhất theo khóa gộp 9 trường ở tầng dịch vụ nghiệp vụ (`exam-batch-reimport`) cho toàn bộ 3 chế độ import (`replace`, `append`, `update`).
- **Rationale**:
  - Theo quyết định làm rõ Câu 3 (Option C), hệ thống **tuyệt đối không tự ý sửa/xóa dữ liệu ở các đợt thi lịch sử khác** khi nâng cấp, và chỉ hợp nhất bản ghi trùng cũ trong đúng đợt thi đang cập nhật sau khi Quản trị viên thấy cảnh báo trên modal xem trước và bấm **Xác nhận áp dụng**.
  - Nếu ép đổi `@@unique` ở tầng PostgreSQL ngay lập tức, migration sẽ thất bại trên cơ sở dữ liệu sản phẩm nếu bất kỳ đợt thi lịch sử nào đang chứa bản ghi trùng theo 9 trường (do ràng buộc cũ `ExamRecord_composite_unique` chứa `mapThi` và `nhomThi`). Hơn nữa, trong PostgreSQL mặc định các cột nullable trong `UNIQUE` không chặn trùng khi có giá trị `NULL`.
  - Khi hợp nhất bản ghi trùng trong giao dịch (`prisma.$transaction`), việc xóa các bản ghi trùng dư thừa **trước** khi cập nhật bản ghi giữ lại đảm bảo không bao giờ phát sinh va chạm với `ExamRecord_composite_unique` hiện có.
- **Alternatives considered**:
  - *Thay thế `@@unique` trong `prisma/schema.prisma` kèm migration tự xóa bản ghi trùng toàn DB*: Bị loại vì trái với yêu cầu bảo vệ toàn vẹn các đợt thi lịch sử đã chốt quyết toán.
  - *Tạo bảng staging riêng để lưu bản xem trước*: Không cần thiết vì tệp CSV ~2.000 dòng phân tích trong bộ nhớ chỉ tốn <50ms trên máy chủ; bước Apply nhận lại chính tệp CSV + cờ `includeInserts` và đối chiếu tươi trực tiếp với DB (đồng thời xử lý an toàn trường hợp dữ liệu đợt thi bị chỉnh sửa đồng thời giữa lúc xem trước và lúc áp dụng).

## 2. Quy tắc chuẩn hóa khóa gộp 9 trường & khớp dự phòng `maDotThi`

- **Decision**:
  - Xây dựng bộ chuẩn hóa dùng chung `keyNormalizer.ts` với hai hàm tách biệt:
    - `buildExamCompositeKey9(row)`: Chuẩn hóa cả 9 trường `maSV`, `batchCode`, `maMH`, `tenMH`, `maHTThi`, `nhomHoc`, `toThi`, `maLopMH`, `maDotThi` (trim khoảng trắng đầu/cuối, gộp khoảng trắng thừa liên tiếp, quy đổi `null`/`undefined`/chuỗi rỗng về `''`, viết hoa các mã định danh `maSV`, `batchCode`, `maDotThi`, `maMH`, `maHTThi`, `maLopMH`, chuẩn hóa NFC tiếng Việt cho `tenMH`).
    - `buildLegacyFallbackKey8(row)`: Gồm 8 trường đầu (trừ `maDotThi`) dùng để khớp dự phòng với dữ liệu cũ đã import trước tính năng này (khi `existing.maDotThi === batchCode`).
  - Đọc `maDotThi` từ cột `MaDotThi` trong CSV (hỗ trợ cả biến thể tên cột `maDotThi`), nếu vắng hoặc trống thì gán `batchCode` đã chuẩn hóa.
  - Ở bước đối chiếu `update`: ưu tiên khớp theo `compositeKey9`; nếu không có kết quả và `row.maDotThi !== batchCode`, tra cứu theo `legacyFallbackKey8` trong nhóm bản ghi cũ có `maDotThi === batchCode` và chỉ tự động ghép khớp khi tồn tại **duy nhất 1 bản ghi** (tránh đoán sai nếu có nhiều bản ghi trùng 8 trường).
- **Rationale**:
  - Trước đây `src/app/api/exam-batches/import/route.ts` luôn gán `maDotThi: cleanBatchCode` bất kể cột `MaDotThi` trong CSV. Cơ chế đọc `MaDotThi` + khớp dự phòng theo Câu 2 (Option C) vừa giữ đúng mã đợt thi từ tệp CSV của trường vừa đảm bảo tương thích 100% với toàn bộ dữ liệu cũ đã nạp trước đó.
- **Alternatives considered**:
  - *Bỏ qua cột `MaDotThi` và luôn gán `batchCode`*: Không đáp ứng nhu cầu giữ đúng `MaDotThi` từ tệp nhà trường (người dùng đã xác nhận chọn Option C thay vì B).

## 3. Chiến lược luồng 2 bước (Xem trước Trước/Sau → Xác nhận Áp dụng) trên API và UI

- **Decision**:
  - Mở rộng endpoint hiện có `POST /api/exam-batches/import` với tham số `mode = 'replace' | 'append' | 'update'`, và khi `mode === 'update'` dùng thêm trường `action = 'preview' | 'apply'` cùng `includeInserts = 'true' | 'false'`.
  - Khi `action === 'preview'`: chỉ đọc DB (không ghi `ExamRecord`, không ghi `Student`/`User`, không ghi `ActivityLog`, không bắn Telegram), trả về `ExamBatchReimportPreview` chứa thống kê, danh sách `updates` (kèm đầy đủ `before`, `after`, `changedFields`, `duplicateRecordIdsToMerge`, `matchedByLegacyMaDotThiFallback`), danh sách `inserts`, `unchanged`, `csvDuplicates`, và `affectedRooms`.
  - Khi `action === 'apply'`: phân tích tươi lại từ file CSV + trạng thái DB hiện tại, thực hiện cập nhật/gộp/thêm mới nguyên tử theo cờ `includeInserts`, xóa `ExamReminderLog` cho các bản ghi có `ngayThi` hoặc `gioThi` thay đổi, ghi `ActivityLog`, gọi `revalidateTag('metadata-filters', { expire: 0 })` & `revalidateTag('exam-batches', { expire: 0 })` (chuẩn Next.js 16), và gửi thông báo Telegram **chỉ tới danh sách sinh viên thực sự có lịch thay đổi hoặc mới thêm**.
  - Ở phía UI, tạo hộp thoại xem trước riêng `BatchUpdatePreviewModal` (tham khảo ngôn ngữ thiết kế trực quan của `ImportClassMembersConfirmView` trong dự án) kèm bảng phân trang `BatchUpdateDiffTable` hiển thị rõ từng cột Trước → Sau, bộ lọc tab theo nhóm, ô tìm kiếm nhanh và ô tích bật/tắt **Thêm mới dòng chưa có**.
- **Rationale**:
  - Giữ gọn kiến trúc API tập trung tại `/api/exam-batches/import`, tái sử dụng hoàn toàn cơ chế xác thực Admin (`getCurrentUserFromCookie` / Bearer token + `checkIsAdmin`) và tránh tạo phiên lưu tạm trên server (stateless, không rò rỉ bộ nhớ, an toàn với nhiều instance).
  - Phân trang phía client (50 dòng/trang) giúp hiển thị mượt mà ngay cả với tệp 2.000 dòng.
- **Alternatives considered**:
  - *Tạo hai route tách biệt `/api/exam-batches/import/preview` và `/api/exam-batches/import/apply`*: Tách route không cần thiết khi cùng xử lý multipart CSV + xác thực Admin và dùng chung toàn bộ parser/diff service; dùng tham số `action` trên `/api/exam-batches/import` gọn và nhất quán với mẫu `POST /api/exam-batches` hiện có.

## 4. Nhận diện phòng thi có dữ liệu vận hành bị ảnh hưởng và làm mới nhắc lịch thi

- **Decision**:
  - Khi một bản ghi thay đổi `ngayThi`, `gioThi` hoặc `mapThi`:
    1. Làm mới `ExamReminderLog` bằng `deleteMany({ where: { examRecordId: { in: dateOrTimeChangedRecordIds } } })` khi `ngayThi` hoặc `gioThi` thay đổi (kèm xóa log của các bản ghi trùng bị dọn).
    2. Đối chiếu tổ hợp phòng cũ `(mapThi, ngayThi, gioThi)` với hai bảng `ExamRoom` và `RoomEnvelopeConfirmation` (lọc theo `batchCode` hiện tại hoặc `batchCode: null`) để gắn cảnh báo `affectedRooms` ngay từ bước **Xem trước** lẫn trong **Kết quả sau khi áp dụng**, tuyệt đối không tự động xóa hay sửa dữ liệu hai bảng này.
- **Rationale**:
  - `ExamReminderLog` có khóa duy nhất `(username, examRecordId, reminderType)`. Nếu không xóa dấu vết cũ khi bản ghi đổi ngày/giờ, hệ thống nhắc thi tự động sẽ bỏ qua không gửi nhắc cho ngày thi mới.
  - `ExamRoom` và `RoomEnvelopeConfirmation` liên quan đến định mức bồi dưỡng và quyết toán phong bì nên không được sửa/xóa âm thầm; việc cảnh báo ngay trên modal xem trước giúp Quản trị viên biết trước tác động vận hành trước khi bấm Áp dụng.
- **Alternatives considered**:
  - *Tự động đổi `roomKey` / `sessionId` trong `ExamRoom` và `RoomEnvelopeConfirmation`*: Rủi ro sai lệch nghiệp vụ khi chỉ một phần sinh viên trong phòng chuyển ca hoặc hai phòng gộp làm một.

## 5. Phạm vi thông báo Telegram khi cập nhật

- **Decision**:
  - Mở rộng `dispatchExamBatchImportedToAdmin` với tham số tùy chọn (`mode`, `updatedCount`, `insertedCount`, `unchangedCount`) để thông báo Admin hiển thị rõ số liệu cập nhật/thêm mới/không đổi.
  - Ở chế độ `update`, chỉ gọi `dispatchExamScheduleUpdated` với danh sách `usernames` duy nhất gồm các `maSV` có bản ghi được **cập nhật** hoặc **thêm mới** (nếu rỗng thì hoàn toàn không gọi `dispatchExamScheduleUpdated`).
- **Rationale**:
  - Đáp ứng trực tiếp FR-011 và SC-005 (0% tin nhắn thừa gửi tới sinh viên không thay đổi lịch).
