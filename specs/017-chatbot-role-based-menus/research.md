# Research & Technical Decisions: Menu Nút Bấm Chatbot Theo Vai Trò (`017-chatbot-role-based-menus`)

**Feature**: `017-chatbot-role-based-menus`  
**Date**: 2026-12-30  
**Status**: Complete (All clarifications resolved)

## 1. Bố cục Menu Chính & Menu Con Theo Vai Trò

- **Decision**: Giữ Menu chính gọn gàng với 5 nút Sinh viên cố định + các nút lối vào menu con xuất hiện động theo vai trò thực tế (`📋 Menu Lớp trưởng` kèm tên lớp nếu có khi `isMonitor === true`, `🛡️ Menu Quản trị viên` khi `isAdmin === true`) + `❓ Trợ giúp` / `🔌 Hủy liên kết`. Mỗi nút lối vào menu vai trò đặt trên một hàng riêng (full-width) để không bị cắt chữ trên màn hình điện thoại Telegram.
- **Rationale**: Người dùng có đủ cả 3 vai trò (`admin,lop_truong` + `sinh_vien`) chỉ thấy tối đa 6 hàng nút trên Menu chính, nhận diện rõ ràng cả 3 vai trò mà không bị rối 12–15 nút cùng lúc. Bấm vào từng nút sẽ mở đúng bộ nút nghiệp vụ của vai trò đó.
- **Alternatives considered**:
  - Trải phẳng toàn bộ 12–14 nút ngay trên Menu chính: bị từ chối trong phiên làm rõ (Q1) vì quá dài và dễ bấm nhầm trên màn hình nhỏ.

## 2. Đồng bộ Danh sách Lệnh Nút Menu (`/`) Góc Dưới Telegram Theo Từng Cuộc Trò Chuyện

- **Decision**: Bổ sung metadata `telegramCommandSync?: { mode: 'SYNC'; isAdmin: boolean; isMonitor: boolean } | { mode: 'RESET' }` vào `ChatbotReply`, đồng bộ riêng cho từng chat thông qua Telegram Bot API `setMyCommands` (với `scope: { type: 'chat', chat_id }`) và khôi phục về mặc định qua `deleteMyCommands` (với `scope: { type: 'chat', chat_id }`) tại `src/app/api/chatbot/webhook/telegram/route.ts`.
- **Rationale**: Tách biệt hoàn toàn logic nghiệp vụ tinh khiết trong `chatbotEngine.ts` (dễ kiểm thử đơn vị, không phụ thuộc HTTP fetch) với tầng vận chuyển Telegram trong `telegramAdapter.ts` và webhook route. Đồng bộ thực hiện best-effort (`try/catch`), không bao giờ làm hỏng luồng trả tin nhắn chính nếu Telegram API tạm chậm.
- **Alternatives considered**:
  - Gọi `setMyCommands` trực tiếp từ `chatbotEngine.ts`: bị từ chối vì phá vỡ kiến trúc platform-agnostic dùng chung giữa Telegram và Zalo Bot.
  - Chỉ đổi `setMyCommands` ở scope `default` toàn bot: bị từ chối vì lộ lệnh Admin/Lớp trưởng cho Sinh viên thường.

## 3. Quản lý Trạng Thái Chờ Nhập Tra Cứu (Pending Lookup Session)

- **Decision**: Tạo module độc lập `src/features/chatbot/server/pendingLookupStore.ts` lưu trạng thái chờ nhập ngắn hạn theo khóa `${platform}:${externalUserId}` trong `Map` bộ nhớ (TTL mặc định **5 phút**), hỗ trợ inject `nowMs` và `resetAllPendingLookupsForTest()`.
- **Rationale**: Hoàn toàn nhất quán với kiến trúc hiện có của dự án (`linkFailureTimestamps` trong `chatbotEngine.ts` và `portalRefreshCooldownMap` trong `refreshCooldownService.ts`), không yêu cầu migration Prisma cho trạng thái hội thoại tạm thời 5 phút, độ trễ 0ms.
- **Alternatives considered**:
  - Lưu vào bảng SQLite mới trong Prisma: bị từ chối vì tạo thêm ghi DB không cần thiết cho dữ liệu hết hạn sau 5 phút và tăng độ phức tạp triển khai.

## 4. Tìm Kiếm Nhanh Sinh Viên Khi Ở Trạng Thái Chờ Nhập (Exact `Mã SV` + Tên Không Dấu / Một Phần `Mã SV`)

- **Decision**: Khi có Pending Lookup Session hợp lệ và đầu vào không khớp bất kỳ lệnh/callback hợp lệ nào (`intent.type === 'UNKNOWN'`):
  1. Kiểm tra lại vai trò thực tế của tài khoản (`isAdmin`, `isMonitor`, `maLop`, `isActive`).
  2. Chuẩn hóa từ khóa (cắt khoảng trắng, yêu cầu tối thiểu 2 ký tự).
  3. Lọc ứng viên trong đúng phạm vi quyền:
     - Phạm vi Admin (`scope === 'ADMIN'` và `user.isAdmin`): tìm trên toàn bộ `prisma.student`.
     - Phạm vi Lớp trưởng (`scope === 'MONITOR'` và `!user.isAdmin`): bắt buộc `where: { maLop: monitorClass }` — tuyệt đối không truy vấn hay phản hồi sinh viên lớp khác.
  4. Ưu tiên khớp chính xác `maSV` (case-insensitive). Nếu không khớp chính xác `maSV`, lọc khớp chuỗi con không phân biệt dấu tiếng Việt (`NFD` + chuyển `đ` → `d`) trên `hoTen` hoặc `maSV`.
  5. Nếu có đúng **1** sinh viên khớp → xóa trạng thái chờ và thực thi ngay nghiệp vụ tra cứu đang chờ (ghi đầy đủ audit log).
  6. Nếu có **nhiều hơn 1** sinh viên khớp → trả về tối đa **8 nút bấm sinh viên** (Họ tên + Mã SV, kèm Lớp nếu là Admin) để bấm chọn thực thi ngay, đồng thời giữ nút `❌ Hủy`.
- **Rationale**: Đáp ứng chính xác Q3 của người dùng; hỗ trợ đầy đủ cả gõ không dấu tiếng Việt trên điện thoại lẫn tra cứu nhanh không nhớ chính xác Mã SV mà vẫn giữ ranh giới bảo mật 100% cho Lớp trưởng.
- **Alternatives considered**:
  - Chỉ dùng SQL `LIKE` phân biệt dấu của SQLite: bị từ chối vì SQLite mặc định không hỗ trợ accent-insensitive tiếng Việt (`Nguyễn` vs `Nguyen`). Tải tập ứng viên nhẹ (`select: { maSV, hoTen, maLop }`) và lọc chuẩn hóa tiếng Việt trong bộ nhớ đảm bảo khớp chính xác 100% với quy mô vài nghìn sinh viên PTIT.

## 5. Bộ Chọn Sinh Viên Trong Lớp (Lớp Trưởng) & Thanh Chuyển Nhanh 1-Chạm (FR-005, FR-006)

- **Decision**:
  - Danh sách `👥 Chọn sinh viên trong lớp` dùng kích thước trang **8 sinh viên/trang** (`trangThai: 'DANG_HOC'`, sắp xếp A→Z theo tên tiếng Việt), mỗi sinh viên là 1 nút bấm rõ ràng kèm nút `⬅️ Trang trước` / `➡️ Trang sau`. Ngay cả lớp >120 sinh viên vẫn hiển thị gọn nhẹ trong giới hạn Telegram (<15 nút/tin nhắn).
  - Tạo hàm dùng chung `buildStudentLookupQuickNavButtons({ targetMaSV, isAdmin, isMonitor, activeSection })` gắn vào kết quả tra cứu của **tất cả 5 formatter** (`profileFormatter`, `gradesFormatter`, `examScheduleFormatter`, `timetableFormatter`, `lmsProgressFormatter`) để người dùng chuyển qua lại 1-chạm giữa các mục được phép xem của cùng sinh viên đó mà không nhập lại Mã SV.
- **Rationale**: Đảm bảo tính nhất quán tuyệt đối ở mọi màn hình kết quả tra cứu, tái sử dụng 100% các callback hiện có (`cb:admin_sv:`, `cb:admin_grades:`, `cb:lookup_exam:`, `cb:lookup_tkb:`, `cb:lookup_lms:`), mọi callback đều dưới 45 byte (an toàn tuyệt đối so với giới hạn 64 byte của Telegram).
- **Alternatives considered**:
  - Tự nhân bản mảng nút trong từng formatter riêng lẻ: bị từ chối vì dễ lệch quyền giữa Admin và Lớp trưởng và khó bảo trì.

## 6. Bảo Toàn Tương Thích Ngược & Zalo Bot Parity

- **Decision**: Giữ nguyên 100% mọi lệnh slash cũ (`/info`, `/diem`, `/lichthi`, `/tkb`, `/lms`, `/sv`, `/diemsv`, `/lichthisv`, `/tkbsv`, `/lmssv`...), đồng thời bổ sung lệnh text tương đương cho mọi nút mới (`/menu_loptruong`, `/menu_admin`, `/lop_sv`, `/chon_sv <MaSV>`, `/tim_sv`, `/tim_diem`, `/tim_lichthi`, `/tim_tkb`, `/tim_lms`, `/huy`). Trên Zalo Bot, `formatZaloReplyText` tự động xuất các `commandHint` tương ứng thành danh sách lệnh nhanh ngay dưới tin nhắn.
- **Rationale**: Đảm bảo 0% hồi quy cho toàn bộ 29+ bài kiểm thử chatbot hiện có và mang lại trải nghiệm tương đương hoàn chỉnh cho cả Telegram Bot và Zalo Bot.
