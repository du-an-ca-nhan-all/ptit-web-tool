# Quickstart Validation Guide: Hiển Thị Thống Kê Số Lượng & Loại Phong Bì Tại Màn Hình Hỗ Trợ Nước Uống

**Feature**: `004-water-support-envelope-counts`  
**Date**: 2026-12-13  
**Contracts**: [api-and-ui-contracts.md](./contracts/api-and-ui-contracts.md)  
**Data Model**: [data-model.md](./data-model.md)

---

## 1. Kiểm Chứng Logic Định Giá & Biên Dịch Tĩnh

### 1.1 Kiểm chứng hàm tính giá phòng server-side (`resolveDutyRoomPricing`) qua `tsx`

Xác nhận thứ tự ưu tiên 3 tầng khớp hoàn toàn với `calculateRoomPrice`:
- Có `ExamRoom.customPrice` (ví dụ `500.000đ`) → ưu tiên `500.000đ`, `isCustomPrice = true`, quy đổi `2 PB × 250.000đ`.
- Không có `ExamRoom.customPrice`, có `RoomEnvelopeConfirmation.customPrice` (ví dụ `400.000đ`) → dùng `400.000đ`, `isCustomPrice = true`, quy đổi `2 PB × 200.000đ`.
- Không có override, phòng thường → dùng `globalPricing.commonRoom` (`600.000đ`), `isCustomPrice = false`, quy đổi `2 PB × 300.000đ`.
- Không có override, phòng Tiếng Anh vấn đáp → dùng `globalPricing.englishOralRoom` (`2.000.000đ`), `isCustomPrice = false`, quy đổi `2 PB × 1.000.000đ`.

### 1.2 Kiểm tra TypeScript và Production Build

```bash
npm run lint
npm run build
```

**Expected**: Cả hai lệnh đều thoát với exit code `0`.

---

## 2. Kiểm Chứng Giao Diện Trên Trình Duyệt (`SC-001` – `SC-004`)

Khởi chạy server (`npm run dev`), đăng nhập bằng tài khoản sinh viên hỗ trợ hoặc lớp trưởng có phân công nước, mở `http://localhost:3000/water-support`:

1. **Khối Thống Kê Phong Bì Cá Nhân**:
   - Xác nhận hiển thị tổng số phong bì cầm, tổng số tiền và danh sách chi tiết từng mệnh giá (ví dụ `4 PB` loại `300.000đ`, `2 PB` loại `1.000.000đ`), khớp 100% với dòng của chính người đó tại `/monitor/my-class-supporters`.
2. **Thẻ Từng Phòng Hỗ Trợ (`WaterSupportDutyCard`)**:
   - Xác nhận mỗi thẻ hiển thị kinh phí phòng + `2 PB × <mệnh giá>` rõ ràng, hiển thị thêm giá chuẩn nếu phòng đang dùng giá tùy chỉnh, không đè lên nút `Test Tele` hay nhãn trạng thái trên điện thoại.
3. **Bộ Lọc Thời Gian & Tìm Kiếm**:
   - Chuyển sang tab `Hôm nay & Sắp tới` hoặc nhập từ khóa tìm kiếm → xác nhận khối thống kê phong bì tự cập nhật theo danh sách phòng đang lọc, có nhãn ngữ cảnh đang lọc và dòng tham chiếu tổng toàn đợt.
4. **Cập Nhật Kinh Phí & Làm Mới**:
   - Chỉnh kinh phí 1 phòng ở `/monitor/envelope-all` từ `600.000đ` sang `500.000đ` rồi chuyển về `/water-support` → xác nhận thẻ phòng và khối tổng hợp cập nhật thành `2 PB × 250.000đ`.
