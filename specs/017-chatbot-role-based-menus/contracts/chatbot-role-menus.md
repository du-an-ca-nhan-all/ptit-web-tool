# Interface Contracts: Menu Nút Bấm Chatbot Theo Vai Trò (`017-chatbot-role-based-menus`)

**Feature**: `017-chatbot-role-based-menus`  
**Date**: 2026-12-30

---

## 1. Callback Data & Text Command Contracts

Tất cả `callback_data` đều nhỏ hơn 64 bytes (giới hạn cứng của Telegram Bot API) và có lệnh text tương đương (`commandHint`) cho Zalo Bot & người dùng gõ tay.

| Feature / Action | Telegram `callback_data` | Text / Zalo Command Alias | Required Role |
|------------------|--------------------------|---------------------------|---------------|
| Mở Menu chính | `cb:menu` | `/menu`, `/start`, `menu`, `0` | Any linked |
| Mở Menu con Lớp trưởng | `cb:role:monitor` | `/menu_loptruong`, `/loptruong`, `menu lop truong` | `isMonitor` |
| Mở Menu con Quản trị viên | `cb:role:admin` | `/menu_admin`, `/quantri`, `menu admin`, `menu quan tri` | `isAdmin` |
| Mở danh sách SV lớp (phân trang) | `cb:mon_class:<page>` | `/lop_sv [page]`, `chon sinh vien` | `isMonitor` + `maLop` |
| Chọn 1 SV từ danh sách lớp | `cb:mon_pick:<maSV>:<page>` | `/chon_sv <maSV>` | `isMonitor` + `maLop` (SV cùng lớp) |
| Mở trạng thái chờ tra cứu — Hồ sơ SV | `cb:prompt:adm:profile` | `/tim_sv` | `isAdmin` |
| Mở trạng thái chờ tra cứu — Điểm SV | `cb:prompt:adm:grades` | `/tim_diem` | `isAdmin` |
| Mở trạng thái chờ tra cứu — Lịch thi SV | `cb:prompt:adm:exam` / `cb:prompt:mon:exam` | `/tim_lichthi` | `isAdmin` / `isMonitor` |
| Mở trạng thái chờ tra cứu — TKB SV | `cb:prompt:adm:tkb` / `cb:prompt:mon:tkb` | `/tim_tkb` | `isAdmin` / `isMonitor` |
| Mở trạng thái chờ tra cứu — LMS SV | `cb:prompt:adm:lms` / `cb:prompt:mon:lms` | `/tim_lms` | `isAdmin` / `isMonitor` |
| Hủy trạng thái chờ nhập | `cb:cancel_pending` | `/huy`, `huy`, `cancel` | Any linked |

> Các callback & lệnh cũ (`/info`, `/diem`, `/lichthi`, `/tkb`, `/lms`, `/sv`, `/diemsv`, `/lichthisv`, `/tkbsv`, `/lmssv`, `cb:admin_sv:*`, `cb:admin_grades:*`, `cb:lookup_exam:*`, `cb:lookup_tkb:*`, `cb:lookup_lms:*`) giữ nguyên 100% không đổi.

---

## 2. Dynamic Main Menu Button Matrix (FR-001)

| Role Combination | Student Buttons (5) | Monitor Entry Button | Admin Entry Button | Footer (2) |
|------------------|---------------------|----------------------|--------------------|------------|
| Chỉ Sinh viên | 5 nút | ❌ Không hiển thị | ❌ Không hiển thị | Trợ giúp, Hủy liên kết |
| Sinh viên + Lớp trưởng | 5 nút | ✅ `📋 Menu Lớp trưởng (maLop)` | ❌ Không hiển thị | Trợ giúp, Hủy liên kết |
| Sinh viên + Quản trị viên | 5 nút | ❌ Không hiển thị | ✅ `🛡️ Menu Quản trị viên` | Trợ giúp, Hủy liên kết |
| Cả 3 vai trò (`admin,lop_truong`) | 5 nút | ✅ `📋 Menu Lớp trưởng (maLop)` | ✅ `🛡️ Menu Quản trị viên` | Trợ giúp, Hủy liên kết |

---

## 3. Telegram Per-Chat `/` Command Menu Contract (FR-001, Q2)

### 3.1 `setMyCommands` (when `reply.telegramCommandSync.mode === 'SYNC'`)

Endpoint: `POST https://api.telegram.org/bot<TOKEN>/setMyCommands`

```json
{
  "scope": { "type": "chat", "chat_id": 123456789 },
  "commands": [
    { "command": "menu", "description": "Mở menu chính chatbot" },
    { "command": "info", "description": "Xem thông tin cá nhân hiện tại" },
    { "command": "diem", "description": "Xem bảng điểm & GPA học tập" },
    { "command": "lichthi", "description": "Xem lịch thi sắp tới & hiện tại" },
    { "command": "tkb", "description": "Xem thời khóa biểu & lịch học" },
    { "command": "lms", "description": "Xem tiến độ học tập LMS" },
    { "command": "menu_loptruong", "description": "Mở menu Lớp trưởng (nếu có quyền)" },
    { "command": "lop_sv", "description": "Chọn sinh viên trong lớp (Lớp trưởng)" },
    { "command": "menu_admin", "description": "Mở menu Quản trị viên (Admin)" },
    { "command": "sv", "description": "Tra cứu hồ sơ sinh viên (Admin)" },
    { "command": "diemsv", "description": "Tra cứu điểm sinh viên (Admin)" },
    { "command": "lichthisv", "description": "Tra cứu lịch thi sinh viên" },
    { "command": "tkbsv", "description": "Tra cứu thời khóa biểu sinh viên" },
    { "command": "lmssv", "description": "Tra cứu tiến độ LMS sinh viên" },
    { "command": "unlink", "description": "Hủy liên kết Telegram" },
    { "command": "help", "description": "Hướng dẫn sử dụng chatbot" }
  ]
}
```

- **Chỉ Sinh viên**: Chỉ gửi 6 lệnh Sinh viên + `unlink`, `help` (8 lệnh).
- **Lớp trưởng (không Admin)**: 6 lệnh Sinh viên + `menu_loptruong`, `lop_sv`, `lichthisv`, `tkbsv`, `lmssv` + `unlink`, `help` (13 lệnh).
- **Admin (không Lớp trưởng)**: 6 lệnh Sinh viên + `menu_admin`, `sv`, `diemsv`, `lichthisv`, `tkbsv`, `lmssv` + `unlink`, `help` (14 lệnh).
- **Cả 3 vai trò**: Đủ cả 16 lệnh trên.

### 3.2 `deleteMyCommands` (when `reply.telegramCommandSync.mode === 'RESET'`)

Endpoint: `POST https://api.telegram.org/bot<TOKEN>/deleteMyCommands`

```json
{
  "scope": { "type": "chat", "chat_id": 123456789 }
}
```

Kích hoạt khi: hủy liên kết thành công (`/unlink confirm`), API key bị thu hồi (`KEY_REVOKED`), hoặc tài khoản bị khóa (`USER_INACTIVE`).

---

## 4. 1-Tap Cross-Navigation Contract on Student Lookup Results (FR-006)

Hàm dùng chung `buildStudentLookupQuickNavButtons({ targetMaSV, isAdmin, isMonitor, activeSection })`:

- **Admin (`isAdmin === true`)**:
  - Hiển thị 4 nút chuyển nhanh sang 4 mục còn lại trong `{ 👤 Hồ sơ, 📊 Điểm, 📝 Lịch thi, 📅 TKB, 🎓 LMS }` của `targetMaSV` (chia 2 hàng × 2 nút).
  - Hàng điều hướng: `[🔍 Tra cứu SV khác, 🛡️ Menu Admin]` + `[🏠 Menu chính]`.
- **Class Monitor only (`isMonitor === true && !isAdmin`)**:
  - Hiển thị 2 nút chuyển nhanh sang 2 mục còn lại trong `{ 📝 Lịch thi, 📅 TKB, 🎓 LMS }` của `targetMaSV` (1 hàng × 2 nút). Tuyệt đối **không** hiển thị nút Hồ sơ hay Điểm.
  - Hàng điều hướng: `[🔍 Tra cứu SV khác, 📋 Menu Lớp trưởng]` + `[🏠 Menu chính]`.
