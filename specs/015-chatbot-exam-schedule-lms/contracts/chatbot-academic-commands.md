# Interface Contracts: Chatbot Academic Commands, Callbacks & RBAC

**Feature**: `015-chatbot-exam-schedule-lms`  
**Date**: 2026-12-30

---

## 1. Main Menu Button Layout (Compact 5 Primary Features — Q5)

```text
Row 1: [ 👤 Thông tin cá nhân (/info) ]  [ 📊 Xem điểm (/diem) ]
Row 2: [ 📝 Lịch thi (/lichthi) ]        [ 📅 Thời khóa biểu (/tkb) ]
Row 3: [ 🎓 Tiến độ LMS (/lms) ]
Row 4: [ ❓ Trợ giúp (/help) ]           [ 🔌 Hủy liên kết (/unlink) ]
```

- **Telegram**: Rendered as `inline_keyboard` buttons; `/start`, `/menu`, `/help` show full command guide (with Monitor/Admin sections conditionally shown based on role).
- **Zalo Bot**: Rendered as clean plain text with `⚡ Lệnh nhanh:` appended by `zaloAdapter.ts` (`formatZaloReplyText`) using each button's `commandHint`.
- **Telegram `setMyCommands` update** (`telegramAdapter.ts`):
  - `menu` — Mở menu chính chatbot
  - `info` — Xem thông tin cá nhân hiện tại
  - `diem` — Xem bảng điểm & GPA học tập
  - `lichthi` — Xem lịch thi sắp tới gần nhất & lịch thi hiện tại
  - `tkb` — Xem thời khóa biểu & lịch học
  - `lms` — Xem tiến độ học tập LMS
  - `link` — Liên kết tài khoản bằng API key
  - `unlink` — Hủy liên kết Telegram
  - `help` — Hướng dẫn sử dụng chatbot

---

## 2. Canonical Command & Callback Grammar (New Academic Features)

All text commands are case-insensitive and accent-insensitive (Vietnamese diacritics normalized by `commandParser.ts`).

### 2.1 Exam Schedule (User Story 1)

| Intent | Slash / Text Triggers | Telegram Callback Data | Behavior |
|---|---|---|---|
| Nearest Upcoming Exam (Default on Menu tap) | `/lichthi`, `/exam`, `/thi`, `/lichthigan`, `lich thi`, `lịch thi`, `lich thi sap toi`, `lich thi gan nhat`, `3` | `cb:exam:nearest:auto`, `cb:exam:nearest:qldttx`, `cb:exam:nearest:system` | Shows nearest upcoming non-postponed exam(s) in GMT+7 (all sessions on nearest date) + sub-buttons: **Toàn bộ lịch thi hiện tại**, **Đổi nguồn** (if both sources exist), **Cập nhật từ cổng trường** (if QLDTTX linked). |
| Full Current Exam Schedule | `/lichthihientai`, `/lichthi all`, `/lichthi tatca`, `lich thi hien tai`, `toan bo lich thi` | `cb:exam:all:auto`, `cb:exam:all:qldttx`, `cb:exam:all:system` | Lists all exams in active semester/batch split into **Sắp tới / Hôm nay** and **Đã diễn ra**, flagging postponed exams (`⏸️ Hoãn/Không thi`) and warnings. |
| Switch Exam Source | `/lichthi qldttx`, `/lichthi hethong`, `/lichthi_qldttx`, `/lichthi_hethong` | `cb:exam:nearest:qldttx`, `cb:exam:nearest:system`, `cb:exam:all:qldttx`, `cb:exam:all:system` | Switches between QLDTTX personal exam schedule and System active exam batch. |
| Refresh Exam Schedule (QLDTTX) | `/capnhat_lichthi`, `/refresh_lichthi`, `/refresh lichthi`, `cap nhat lich thi` | `cb:refresh:exam` | Live-pulls QLDTTX exam schedule for linked user with cooldown; preserves cached data on error. |

### 2.2 Timetable & Class Schedule (User Story 2)

| Intent | Slash / Text Triggers | Telegram Callback Data | Behavior |
|---|---|---|---|
| Default View (Today & Nearest Upcoming + Reminders) | `/tkb`, `/lichhoc`, `/timetable`, `tkb`, `thoi khoa bieu`, `lich hoc`, `4` | `cb:tkb:default` | Shows Today's classes + nearest upcoming classes + active reminders in current week, with quick-switch buttons: **Hôm nay**, **Tuần này**, **Tuần sau**, **Danh sách môn**, **Cập nhật từ cổng trường**. |
| Today Only | `/tkb homnay`, `/lichhoc homnay`, `lich hoc hom nay`, `tkb hom nay` | `cb:tkb:today` | Shows Today's sessions + Today's active reminders; if empty, automatically suggests the nearest upcoming session. |
| This Week (Mon–Sun GMT+7) | `/tkb tuannay`, `/lichhoc tuannay`, `tkb tuan nay`, `lich hoc tuan nay` | `cb:tkb:week` | Groups sessions by day (Mon–Sun) + active reminders for this week; if empty, suggests nearest upcoming session. |
| Next Week (Mon–Sun GMT+7) | `/tkb tuansau`, `/lichhoc tuansau`, `tkb tuan sau`, `lich hoc tuan sau` | `cb:tkb:next_week` | Groups sessions by day for next week. |
| Semester Subjects Summary | `/tkb mon`, `/tkb danhsach`, `/tkb monhoc`, `danh sach mon` | `cb:tkb:subjects` | Lists unique subjects in current semester (code, name, credits, schedule pattern, room, date range, total sessions). |
| Refresh Timetable (QLDTTX) | `/capnhat_tkb`, `/refresh_tkb`, `/refresh tkb`, `cap nhat tkb`, `cap nhat lich hoc` | `cb:refresh:tkb` | Live-pulls QLDTTX timetable for linked user with cooldown; preserves cached data on error. |

### 2.3 LMS Learning Progress (User Story 3)

| Intent | Slash / Text Triggers | Telegram Callback Data | Behavior |
|---|---|---|---|
| All LMS Courses Overview | `/lms`, `/tiendo`, `lms`, `tien do lms`, `tien do hoc tap`, `5` | `cb:lms:all` | Instant synced LMS summary (enrolled, completed 100%, completed activities, remaining activities, last sync) + all courses (% progress, completed/total activities, process grade, status, quick LMS link). |
| Incomplete Courses Filter (<100%) | `/lms chuaxong`, `/lms chuahoanthanh`, `/lms thieu`, `lms chua xong`, `mon chua hoan thanh` | `cb:lms:incomplete` | Filters courses <100% / remaining activities sorted by lowest completion first; celebrates if all courses are 100% complete. |
| Refresh LMS Progress | `/capnhat_lms`, `/refresh_lms`, `/refresh lms`, `cap nhat lms` | `cb:refresh:lms` | Live-pulls LMS dashboard overview for linked user with cooldown; preserves cached data on error. |

### 2.4 Admin & Class Monitor Lookup by `maSV` (User Story 5 — Q4)

| Intent | Slash / Text Triggers | Telegram Callback Data | Allowed Roles (Private 1-1 Only) |
|---|---|---|---|
| Lookup Student Exam Schedule | `/lichthisv <maSV> [all\|qldttx\|hethong]` | `cb:lookup_exam:<maSV>:<nearest\|all>:<auto\|qldttx\|system>` | **Admin**: any student · **Class Monitor**: same `maLop` only · **Student**: Denied |
| Lookup Student Timetable | `/tkbsv <maSV> [homnay\|tuannay\|tuansau\|mon]` | `cb:lookup_tkb:<maSV>:<default\|today\|week\|next_week\|subjects>` | **Admin**: any student · **Class Monitor**: same `maLop` only · **Student**: Denied |
| Lookup Student LMS Progress | `/lmssv <maSV> [chuaxong]` | `cb:lookup_lms:<maSV>:<all\|incomplete>` | **Admin**: any student · **Class Monitor**: same `maLop` only · **Student**: Denied |

- All three lookup commands are **strictly read-only from synced data** (never trigger external portal scrapes on behalf of another student).
- Missing or invalid `<maSV>` returns a helpful usage prompt for Admin/Monitor, and a permission denial for regular Students.
- Out-of-class `<maSV>` for a Class Monitor returns a uniform denial without disclosing whether that student exists.

---

## 3. Activity Log Action Contracts (`activityLogActions.ts`)

Add the following constants under `// 7b. Chatbot (Telegram & Zalo Bot)`:

- `CHATBOT_QUERY_EXAM_SCHEDULE`
- `CHATBOT_REFRESH_EXAM_SCHEDULE`
- `CHATBOT_QUERY_TIMETABLE`
- `CHATBOT_REFRESH_TIMETABLE`
- `CHATBOT_QUERY_LMS_PROGRESS`
- `CHATBOT_REFRESH_LMS_PROGRESS`
- `CHATBOT_LOOKUP_STUDENT_ACADEMIC` (covers Admin & Class Monitor lookup of Exam/Timetable/LMS with `metadata: { platform, lookupType, callerRole, found, authorized }`)

---

## 4. Minor Web API & UI Sync Contract

- `GET /api/chatbot/my-config`: append `isMonitor: authUser.isMonitor` alongside `isAdmin: authUser.isAdmin`.
- `UserChatbotSettingsSection.tsx`: update Command Reference card to document `/lichthi`, `/tkb`, `/lms`, refresh commands, and Monitor/Admin `/lichthisv`, `/tkbsv`, `/lmssv` commands.
