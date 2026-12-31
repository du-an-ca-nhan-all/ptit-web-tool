# Quickstart & Validation Guide: Cập Nhật Lịch Thi Khi Import Lại Trong Quản Lý Đợt Thi

**Feature**: `019-exam-batch-reimport-update`

## Prerequisites
- Node.js & npm dependencies đã cài đặt (`npm install`).
- TypeScript compiler & `tsx` sẵn sàng (`package.json` scripts).

## 1. Automated Verification Commands

```bash
# Chạy toàn bộ bộ unit & workflow tests cho tính năng cập nhật lịch thi theo khóa gộp 9 trường
npx tsx --test tests/exam-batch-reimport/*.test.ts

# Chạy kiểm tra kiểu tĩnh TypeScript toàn dự án
npm run lint

# Kiểm tra đóng gói production Next.js + Prisma generate
npm run build
```

## 2. End-to-End Validation Scenarios

Tham chiếu chi tiết cấu trúc dữ liệu tại [data-model.md](./data-model.md) và hợp đồng API/UI tại [contracts/exam-batch-reimport-api.md](./contracts/exam-batch-reimport-api.md).

### Scenario 1: Xem trước Trước/Sau và Hủy không tác động dữ liệu (US1)
1. Đăng nhập tài khoản **Quản trị viên (Admin)** → mở **Quản Lý Đợt Thi**.
2. Chọn 1 đợt thi đã có dữ liệu → bấm **Import CSV**.
3. Xác nhận hiển thị đủ 3 chế độ: **Cập Nhật Theo Khóa Gộp**, **Bổ Sung (Append)**, **Ghi Đè (Replace)**.
4. Chọn **Cập Nhật Theo Khóa Gộp**, tải lên tệp CSV cục bộ thay đổi ngày thi, giờ thi, phòng thi cho một số sinh viên → bấm **Phân Tích & Xem Trước Thay Đổi**.
5. Xác nhận hộp thoại xem trước mở ra hiển thị đầy đủ giá trị **Trước** và **Sau** (tô nổi bật ngày/giờ/phòng đổi) cùng số đếm chính xác; bấm **Hủy / Thôi** → xác nhận dữ liệu lịch thi trong đợt không hề thay đổi.

### Scenario 2: Xác nhận Áp dụng (bật & tắt tùy chọn Thêm mới dòng chưa có) (US1, US2)
1. Lặp lại Scenario 1 với tệp chứa: dòng đổi lịch, dòng không đổi, dòng sinh viên mới, và dòng trùng trong file.
2. Thử tắt ô tích **Thêm mới dòng chưa có** → xác nhận nút **Xác nhận áp dụng** cập nhật số lượng chỉ còn nhóm cập nhật; bấm **Xác nhận áp dụng** → chỉ các dòng khớp khóa gộp thay đổi được cập nhật, dòng chưa có bị bỏ qua, các bản ghi không nằm trong tệp giữ nguyên 100%.
3. Thử lại với ô tích **Thêm mới dòng chưa có** bật (mặc định) → xác nhận cả bản ghi cập nhật lẫn bản ghi mới đều được ghi nhận chính xác, không sinh trùng lặp.

### Scenario 3: Bảo toàn Hoãn thi, khớp dự phòng `MaDotThi`, gộp trùng lịch sử, làm mới nhắc lịch & cảnh báo phòng (US2, US3)
1. Kiểm chứng qua bộ test tự động `tests/exam-batch-reimport/applyServiceAndWorkflow.test.ts`:
   - Bản ghi đang `isPostponed = true` giữ nguyên `true` khi CSV không có cột Hoãn thi.
   - Bản ghi cũ lưu `maDotThi = batchCode` tự động khớp dự phòng với CSV có cột `MaDotThi` khác khi 8 trường còn lại khớp duy nhất 1 bản ghi.
   - Khóa gộp khớp 2 bản ghi lịch sử trong đợt thi hiện tại hiển thị cảnh báo hợp nhất trên xem trước và dọn gọn về 1 bản ghi khi Apply (bảo toàn Hoãn thi, không đụng đợt thi khác).
   - Khi đổi `ngayThi` hoặc `gioThi`, `ExamReminderLog` của bản ghi đó được xóa để nhắc lại theo lịch mới.
   - Phòng cũ đã có `ExamRoom` hoặc `RoomEnvelopeConfirmation` xuất hiện trong `affectedRooms` cảnh báo và không bị xóa tự động.
   - Danh sách `affectedUsernames` gửi Telegram chỉ chứa sinh viên thực sự cập nhật hoặc thêm mới (0% sinh viên không đổi).
