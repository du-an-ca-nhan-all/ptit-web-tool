# Quickstart Validation Guide: Thống Kê Số Lượng & Loại Phong Bì Cần Giao Cho Từng Người Hỗ Trợ Lớp

**Feature**: `003-class-supporter-envelope-counts`  
**Date**: 2026-12-13  
**Contracts**: [ui-contracts.md](./contracts/ui-contracts.md)  
**Data Model**: [data-model.md](./data-model.md)

---

## 1. Kiểm Chứng Logic Tính Phong Bì & Biên Dịch Tĩnh

### 1.1 Kiểm chứng hàm thuần trong `envelopeCountCalc.ts` qua `tsx`

Xác nhận toàn bộ các kịch bản toán học và trường hợp biên:
- 1 phòng `600.000đ` → `2` phong bì, `[{ denomination: 300000, count: 2, totalAmount: 600000 }]`
- 2 phòng `600.000đ` + 1 phòng `2.000.000đ` → `6` phong bì, sắp xếp giảm dần: `[{ denomination: 1000000, count: 2, totalAmount: 2000000 }, { denomination: 300000, count: 4, totalAmount: 1200000 }]`, tổng `3.200.000đ`
- Phòng tùy chỉnh `500.000đ` → `2` phong bì `250.000đ`
- Phòng `0đ` hoặc âm → `0` phong bì, `buckets = []`
- Phòng giá lẻ (`500.001đ`) → `2` phong bì nguyên (`250.001đ` và `250.000đ`), tổng đúng `500.001đ`
- Tổng hợp nhiều người hỗ trợ (`computeEnvelopeBreakdownFromSupporters`) khớp 100% tổng số phong bì và tổng tiền

### 1.2 Kiểm tra TypeScript và Production Build

```bash
npm run lint
npm run build
```

**Expected**: Cả hai kết thúc với exit code `0`, không lỗi kiểu dữ liệu hay biên dịch.

---

## 2. Kiểm Chứng Giao Diện Trên Trình Duyệt (`SC-001` – `SC-004`)

Khởi chạy server (`npm run dev`), đăng nhập tài khoản **Lớp trưởng** (hoặc Admin có gắn lớp) và mở `http://localhost:3000/monitor/my-class-supporters`:

1. **Khối Thống Kê Phong Bì Toàn Lớp (Đầu trang)**:
   - Xác nhận hiển thị tổng số phong bì toàn lớp (`= tổng số phòng có kinh phí > 0 × 2`) và danh sách từng mệnh giá kèm số lượng + thành tiền.
2. **Danh Sách Người Nhận Hỗ Trợ (Desktop Table & Mobile Cards)**:
   - Xác nhận cột/khối **Phong bì cần đưa** của từng người hiển thị đúng tổng số phong bì và chi tiết số lượng từng mệnh giá (ví dụ `4 × 300.000đ`, `2 × 1.000.000đ`).
   - Mở rộng chi tiết từng người → xác nhận mỗi phòng hiển thị thêm `2 PB × <mệnh giá>`.
   - Kiểm tra dòng tổng cộng cuối bảng/danh sách hiển thị đúng tổng phong bì & từng mệnh giá.
3. **Bộ Lọc Vai Trò & Tìm Kiếm**:
   - Lọc theo `"SV hỗ trợ"` hoặc tìm theo tên → xác nhận dòng tổng cộng tự cập nhật theo danh sách đang lọc, trong khi khối tổng quan toàn lớp ở đầu trang vẫn giữ tổng toàn lớp.
4. **Cập Nhật Kinh Phí Phòng**:
   - Quay lại `/monitor/envelope-all`, chỉnh kinh phí 1 phòng của lớp từ `600.000đ` sang `500.000đ`, quay lại `/monitor/my-class-supporters` → xác nhận phòng đó đổi thành `2 PB × 250.000đ` và các thống kê tự cập nhật đồng bộ.
5. **Kiểm Tra Không Hồi Quy Màn Hình Toàn Trường**:
   - Mở `/monitor/envelope-supporters` (Admin) → xác nhận bảng toàn trường vẫn hiển thị bình thường không bị lỗi cột hay vỡ bố cục.
