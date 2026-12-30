# Quickstart Validation Guide: Menu Nút Bấm Chatbot Theo Vai Trò (`017-chatbot-role-based-menus`)

**Feature**: `017-chatbot-role-based-menus`  
**Date**: 2026-12-30

## 1. Prerequisites

- Node.js 20+ và dependencies đã cài đặt (`npm install`).
- Database SQLite cục bộ sẵn sàng (không cần chạy thêm Prisma migration cho tính năng này).
- Tham chiếu chi tiết hợp đồng nút bấm & lệnh: [contracts/chatbot-role-menus.md](./contracts/chatbot-role-menus.md) và [data-model.md](./data-model.md).

## 2. Automated Verification Commands

Chạy bộ test chatbot chuyên biệt, toàn bộ test suite, kiểm tra kiểu TypeScript và build production:

```bash
# 1. Chạy bộ test chatbot (bao gồm role menus, pending lookup, class picker, Telegram sync)
npx tsx --test tests/chatbot/*.test.ts

# 2. Chạy toàn bộ test suite của dự án (đảm bảo 0% hồi quy)
npx tsx --test tests/**/*.test.ts

# 3. Kiểm tra kiểu TypeScript & lint
npm run lint

# 4. Build production Next.js
npm run build
```

**Expected outcome**: Tất cả bài test đều `pass` (0 fail), `npm run lint` 0 lỗi, `npm run build` thành công.

## 3. End-to-End Validation Scenarios (Telegram & Zalo Bot)

### Scenario A — Menu động theo 4 tổ hợp vai trò & đồng bộ nút `/` Telegram (US1, FR-001)
1. Mở `/menu` với 4 tài khoản đại diện:
   - **Chỉ Sinh viên**: Chỉ thấy 5 nút Sinh viên + Trợ giúp / Hủy liên kết; nút Menu `/` Telegram chỉ có 8 lệnh Sinh viên.
   - **Sinh viên + Lớp trưởng**: Thấy thêm `📋 Menu Lớp trưởng (<maLop>)`; nút `/` Telegram có thêm lệnh Lớp trưởng.
   - **Sinh viên + Admin**: Thấy thêm `🛡️ Menu Quản trị viên`; nút `/` Telegram có thêm lệnh Admin.
   - **Cả 3 vai trò**: Thấy đồng thời cả `📋 Menu Lớp trưởng (<maLop>)` và `🛡️ Menu Quản trị viên`; nút `/` Telegram đủ lệnh cả 3 vai trò.
2. Gửi `/unlink confirm` → xác nhận nút `/` Telegram của chat đó được reset về mặc định qua `deleteMyCommands`.

### Scenario B — Luồng bấm nút tra cứu Admin & Tìm kiếm nhanh + Chuyển nhanh 1-chạm (US2, FR-002, FR-004, FR-006)
1. Admin bấm `🛡️ Menu Quản trị viên` → thấy đủ 5 nút tra cứu + `↩️ Quay lại Menu chính`.
2. Bấm `📊 Tra cứu điểm SV` → nhập trực tiếp `B25DTCN001` (không gõ `/diemsv`) → nhận bảng điểm kèm 4 nút chuyển nhanh (`👤 Hồ sơ`, `📝 Lịch thi`, `📅 TKB`, `🎓 LMS`), `🔍 Tra cứu SV khác`, `🛡️ Menu Admin`.
3. Bấm `🔍 Tra cứu hồ sơ SV` → gõ tên không dấu (ví dụ `nguyen`) khớp nhiều SV → nhận tối đa 8 nút SV khớp (Họ tên + Mã SV + Lớp) → chạm 1 nút mở ngay hồ sơ sinh viên đó.

### Scenario C — Luồng Lớp trưởng chọn SV trong lớp & Giới hạn phạm vi lớp (US3, FR-003, FR-005)
1. Lớp trưởng bấm `📋 Menu Lớp trưởng` → thấy 4 nút Lớp trưởng, không thấy Hồ sơ/Điểm.
2. Bấm `👥 Chọn sinh viên trong lớp` → danh sách chỉ gồm SV `DANG_HOC` thuộc lớp quản lý (8 SV/trang, có Trang trước / Trang sau) → chạm 1 SV → hiện 3 nút `📝 Lịch thi`, `📅 Thời khóa biểu`, `🎓 Tiến độ LMS`.
3. Bấm `🎓 Tra cứu tiến độ LMS SV lớp` → gõ tên hoặc Mã SV của lớp khác → bị từ chối/không tìm thấy trong lớp, tuyệt đối không tiết lộ sự tồn tại của SV lớp khác.

### Scenario D — Bảo mật phân quyền, hết hạn 5 phút & Zalo Bot Parity (US4, FR-007, FR-008)
1. Tài khoản Sinh viên gửi trực tiếp callback `cb:role:admin`, `cb:role:monitor`, `cb:mon_class:1` → bị từ chối 100%, trả về Menu chính Sinh viên.
2. Mở trạng thái chờ nhập, chờ quá 5 phút (hoặc bấm `❌ Hủy` / gửi `/info`) → trạng thái chờ được dọn sạch, không hiểu nhầm tin nhắn sau đó.
3. Trên Zalo Bot, mở `/menu`, `/menu_loptruong`, `/menu_admin`, `/tim_lichthi` và gửi Mã SV / tên SV → nhận đầy đủ lệnh gợi ý nhanh và kết quả tương đồng Telegram Bot.
