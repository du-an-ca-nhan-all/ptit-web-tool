# Quickstart Validation Guide: Hiển Thị Thông Tin Lớp Trưởng Từ Mục Cơ Cấu Sinh Viên

**Feature**: `002-show-class-monitor-info`  
**Date**: 2026-12-13  
**Contracts**: [ui-contracts.md](./contracts/ui-contracts.md)  
**Data Model**: [data-model.md](./data-model.md)

---

## Prerequisites

- Đã cài đặt dependencies (`npm install`) và cơ sở dữ liệu có ít nhất 1 đợt thi với phòng thi chứa:
  - Lớp đã chỉ định lớp trưởng (có SĐT và trường hợp thiếu SĐT nếu có)
  - Lớp chưa chỉ định lớp trưởng

---

## 1. Kiểm Chứng Logic Thuần & Biên Dịch Tĩnh

### 1.1 Kiểm tra TypeScript và Production Build

```bash
npm run lint
npm run build
```

**Expected**: Cả hai lệnh kết thúc với exit code `0`, không lỗi biên dịch hay kiểu dữ liệu.

### 1.2 Kiểm chứng hàm tra cứu lớp trưởng (`findMonitorsForClass`) qua `tsx`

Chạy kiểm chứng các tình huống biên từ [data-model.md](./data-model.md):
- Lớp có 1 lớp trưởng khớp không phân biệt hoa/thường & khoảng trắng (`" d22cqcn01-b "` ↔ `"D22CQCN01-B"`)
- Lớp có 2 lớp trưởng → trả về đủ cả 2 người
- Lớp có bản ghi trùng username → khử trùng lặp
- Lớp chưa có lớp trưởng hoặc `'ALL'` → trả về mảng rỗng `[]`
- User chỉ có role `'sinh_vien'` hoặc `'admin'` (không có `'lop_truong'`) → không bị lẫn vào danh sách lớp trưởng

---

## 2. Kiểm Chứng Giao Diện Trên Trình Duyệt (`SC-001` – `SC-004`)

Khởi chạy server cục bộ (`npm run dev`) và đăng nhập tài khoản **Admin** hoặc **Lớp trưởng**, truy cập `http://localhost:3000/monitor/envelope-all`:

1. **Nhấn lớp có lớp trưởng (Desktop & Mobile)**:
   - Di chuột vào nhãn một lớp có lớp trưởng ở cột/mục **Cơ cấu sinh viên** → kiểm tra tooltip gợi ý xem thông tin lớp trưởng và danh sách sinh viên.
   - Nhấn vào nhãn lớp đó → hộp thoại **Danh Sách Sinh Viên Trong Phòng** mở ra, tự động lọc đúng lớp đó và hiển thị nổi bật thẻ **Thông tin lớp trưởng** ngay phía trên bảng sinh viên.
   - Kiểm tra đầy đủ thông tin: Họ và tên, Mã sinh viên, Lớp quản lý, Vai trò, Số điện thoại (hoặc `"Chưa cập nhật"` nếu thiếu).
   - Nhấn nút sao chép số điện thoại → hiển thị phản hồi `"Đã chép"` và clipboard chứa đúng SĐT.
2. **Chuyển bộ lọc lớp bên trong hộp thoại**:
   - Nhấn sang chip một lớp khác cũng có lớp trưởng → thẻ thông tin lớp trưởng tự cập nhật sang lớp trưởng mới.
   - Nhấn vào `"Tất cả"` hoặc chip lớp chưa có lớp trưởng → thẻ thông tin lớp trưởng tự động ẩn đi.
3. **Nhấn lớp chưa có lớp trưởng**:
   - Đóng hộp thoại, nhấn vào nhãn một lớp màu xám (chưa có lớp trưởng) ở mục **Cơ cấu sinh viên** → hộp thoại mở đúng danh sách sinh viên lớp đó, không hiển thị thẻ thông tin lớp trưởng.
4. **Kiểm tra lớp của chính người dùng & giao diện Mobile**:
   - Thu hẹp trình duyệt xuống kích thước điện thoại (`< 768px`), lặp lại thao tác nhấn lớp có lớp trưởng (bao gồm lớp của chính mình nếu có lớp trưởng) → thẻ hiển thị gọn gàng, không tràn ngang, nút đóng dễ thao tác.
