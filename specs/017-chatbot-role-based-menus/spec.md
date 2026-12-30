# Feature Specification: Menu Nút Bấm Chatbot Theo Vai Trò (Sinh Viên, Lớp Trưởng, Quản Trị Viên)

**Feature Branch**: `017-chatbot-role-based-menus`

**Created**: 2026-12-30

**Status**: Draft

**Input**: User description: "trên telegram chat bot, kiểm tra lại các nut menu dành cho các role. Tôi thấy các nút menu chỉ hiển thị cho sinh viên, lớp trưởng và admin phải gõ lệnh tay. Tôi muốn menu sẽ hiển thị theo cả vai trò"

## Clarifications

### Session 2026-12-30

- Q: Trên Menu chính của chatbot, các nút dành cho Lớp trưởng và Quản trị viên nên được bố trí theo kiểu nút vào Menu con riêng từng vai trò hay trải thẳng toàn bộ nút ra ngay Menu chính? → A: **Menu chính + Nút mở Menu con theo vai trò** — Menu chính giữ gọn 5 nút Sinh viên + nút **📋 Menu Lớp trưởng** (nếu có vai trò Lớp trưởng) + nút **🛡️ Menu Quản trị viên** (nếu có vai trò Quản trị viên); bấm vào từng nút mở bộ nút thao tác chuyên biệt của vai trò đó.
- Q: Ngoài các nút bấm đính kèm ngay dưới tin nhắn Menu, hệ thống có nên đồng bộ luôn danh sách lệnh trong nút Menu (`/`) ở góc dưới khung chat Telegram theo đúng vai trò của từng người dùng không? → A: **Đồng bộ cả nút bấm trong tin nhắn lẫn nút Menu (`/`) góc dưới Telegram theo vai trò** — tự động cập nhật danh sách lệnh ở nút Menu `/` riêng cho từng cuộc trò chuyện theo đúng tập vai trò thực tế (Sinh viên / Lớp trưởng / Quản trị viên) khi liên kết thành công hoặc khi mở Menu/Trợ giúp, và tự đặt lại về danh sách lệnh mặc định khi hủy liên kết kênh.
- Q: Khi Quản trị viên hoặc Lớp trưởng bấm một nút tra cứu sinh viên và chatbot chuyển sang chờ nhập, người dùng chỉ nhập chính xác Mã sinh viên hay có thể gõ cả tên sinh viên / một phần Mã SV để chọn từ kết quả gợi ý? → A: **Hỗ trợ cả Mã SV chính xác lẫn tìm nhanh theo Tên / một phần Mã SV** — nếu khớp chính xác 1 Mã SV (hoặc duy nhất 1 sinh viên trong phạm vi quyền) thì mở kết quả ngay lập tức; nếu nhập họ tên (có dấu hoặc không dấu) hoặc một phần Mã SV khớp nhiều sinh viên thì trả về tối đa **8 nút sinh viên khớp** trong đúng phạm vi quyền (Admin: toàn hệ thống; Lớp trưởng: chỉ trong lớp mình quản lý) để bấm chọn trực tiếp.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Menu nút bấm trên chatbot hiển thị động theo đúng các vai trò của người dùng (Priority: P1)

Khi người dùng đã liên kết tài khoản mở **Menu chính** (hoặc hoàn tất liên kết / bấm nút quay lại Menu chính) trên Telegram Bot (và Zalo Bot), hệ thống không còn chỉ hiển thị cố định các nút dành cho Sinh viên như trước mà tự động dựng **các nút bấm tương tác theo đúng tập vai trò thực tế của tài khoản**:
- Tài khoản **chỉ có vai trò Sinh viên**: chỉ hiển thị 5 nút chức năng cá nhân của Sinh viên (Thông tin cá nhân, Xem điểm, Lịch thi, Thời khóa biểu, Tiến độ LMS) cùng Trợ giúp và Hủy liên kết — tuyệt đối không hiển thị nút của Lớp trưởng hay Quản trị viên.
- Tài khoản có vai trò **Lớp trưởng**: ngoài 5 nút Sinh viên, hiển thị thêm nút lối vào **📋 Menu Lớp trưởng** (kèm tên lớp quản lý nếu có).
- Tài khoản có vai trò **Quản trị viên (Admin)**: ngoài 5 nút Sinh viên, hiển thị thêm nút lối vào **🛡️ Menu Quản trị viên**.
- Tài khoản sở hữu **cả 3 vai trò (Sinh viên + Lớp trưởng + Quản trị viên)**: hiển thị đầy đủ nhóm nút Sinh viên cùng **cả hai** nút lối vào tách biệt **📋 Menu Lớp trưởng** và **🛡️ Menu Quản trị viên** để người dùng chuyển nhanh giữa mọi chức năng bằng nút bấm mà không phải nhớ hay gõ lệnh thủ công.

**Why this priority**: Giải quyết trực tiếp vấn đề người dùng phản ánh — loại bỏ sự bất tiện khi Lớp trưởng và Quản trị viên chỉ thấy nút Sinh viên và buộc phải gõ lệnh tay trên điện thoại, đồng thời giữ Menu chính gọn gàng, không quá tải nút bấm.

**Independent Test**: Có thể kiểm chứng độc lập trên Telegram Bot (và Zalo Bot) với 4 tài khoản đại diện cho 4 tổ hợp vai trò: (1) Sinh viên thường, (2) Sinh viên + Lớp trưởng, (3) Sinh viên + Quản trị viên, (4) Cả 3 vai trò (`admin` + `lop_truong` + `sinh_vien`); mở `/menu` ở từng tài khoản và xác nhận danh sách nút bấm tương tác hiển thị chính xác theo đúng vai trò đang có.

**Acceptance Scenarios**:

1. **Given** người dùng đã liên kết có vai trò **chỉ là Sinh viên**, **When** người dùng mở Menu chính trên Telegram Bot, **Then** chatbot chỉ hiển thị 5 nút chức năng cá nhân của Sinh viên cùng Trợ giúp / Hủy liên kết, không hiển thị bất kỳ nút nào của Lớp trưởng hay Quản trị viên.
2. **Given** người dùng đã liên kết có vai trò **Lớp trưởng** (không phải Quản trị viên), **When** người dùng mở Menu chính, **Then** chatbot hiển thị nhóm nút Sinh viên và bổ sung rõ ràng nút **📋 Menu Lớp trưởng**, không hiển thị nút Menu Quản trị viên.
3. **Given** người dùng đã liên kết có vai trò **Quản trị viên** (không phải Lớp trưởng), **When** người dùng mở Menu chính, **Then** chatbot hiển thị nhóm nút Sinh viên và bổ sung rõ ràng nút **🛡️ Menu Quản trị viên**, không hiển thị nút Menu Lớp trưởng.
4. **Given** người dùng đã liên kết sở hữu **cả 3 vai trò** (Sinh viên + Lớp trưởng + Quản trị viên), **When** người dùng mở Menu chính, **Then** chatbot hiển thị nhóm nút Sinh viên cùng **cả hai** nút tách biệt **📋 Menu Lớp trưởng** và **🛡️ Menu Quản trị viên**.

---

### User Story 2 - Trải nghiệm bấm nút tra cứu không cần gõ cú pháp lệnh cho Quản trị viên (Priority: P1)

Khi **Quản trị viên** bấm nút **🛡️ Menu Quản trị viên**, chatbot mở menu con chuyên biệt với đầy đủ các nút bấm cho toàn bộ nghiệp vụ Admin hiện có:
- **🔍 Tra cứu hồ sơ SV**
- **📊 Tra cứu điểm SV**
- **📝 Tra cứu lịch thi SV**
- **📅 Tra cứu TKB SV**
- **🎓 Tra cứu tiến độ LMS SV**
- **↩️ Quay lại Menu chính**

Khi Quản trị viên bấm vào bất kỳ nút tra cứu nào trong số này, chatbot chuyển sang **trạng thái chờ nhập Mã sinh viên** với hướng dẫn ngắn gọn (ví dụ: *"Nhập Mã sinh viên để tra cứu Điểm, ví dụ `B25DTCN001`"* kèm nút **❌ Hủy**). Quản trị viên chỉ cần gõ thẳng **Mã sinh viên** (không cần gõ `/sv`, `/diemsv`, `/lichthisv`, `/tkbsv`, `/lmssv`) và gửi; chatbot trả về ngay kết quả tương ứng kèm **thanh nút chuyển nhanh giữa 5 mục của chính sinh viên đó** (Hồ sơ ↔ Điểm ↔ Lịch thi ↔ TKB ↔ LMS) và nút **Tra cứu SV khác**, giúp Quản trị viên kiểm tra toàn diện một sinh viên hoàn toàn bằng thao tác chạm.

**Why this priority**: Quản trị viên thường xuyên phải kiểm tra nhiều loại dữ liệu (hồ sơ, điểm, lịch thi, lịch học, tiến độ LMS) của cùng một sinh viên trên điện thoại; việc chạm nút và chỉ nhập Mã SV (sau đó chạm qua lại giữa các mục) nhanh hơn và ít sai cú pháp hơn rất nhiều so với gõ 5 lệnh khác nhau.

**Independent Test**: Có thể kiểm chứng độc lập bằng tài khoản Quản trị viên trong chat riêng 1-1: bấm **🛡️ Menu Quản trị viên** → bấm **🔍 Tra cứu hồ sơ SV** → gõ trực tiếp `B25DTCN001` (không có dấu `/`) → xác nhận trả về đúng hồ sơ sinh viên kèm các nút chuyển nhanh sang Điểm, Lịch thi, TKB, Tiến độ LMS của `B25DTCN001` → bấm lần lượt từng nút chuyển nhanh và xác nhận không phải nhập lại Mã SV.

**Acceptance Scenarios**:

1. **Given** tài khoản **Quản trị viên** mở Menu chính và bấm nút **🛡️ Menu Quản trị viên**, **When** chatbot phản hồi, **Then** chatbot hiển thị đầy đủ 5 nút nghiệp vụ Quản trị viên (Tra cứu hồ sơ SV, Tra cứu điểm SV, Tra cứu lịch thi SV, Tra cứu TKB SV, Tra cứu tiến độ LMS SV) cùng nút Quay lại Menu chính.
2. **Given** Quản trị viên bấm một trong 5 nút tra cứu sinh viên (ví dụ **📊 Tra cứu điểm SV**), **When** chatbot chuyển sang trạng thái chờ nhập và Quản trị viên chỉ gửi văn bản Mã sinh viên (ví dụ `B25DTCN001`), **Then** chatbot thực hiện đúng nghiệp vụ tra cứu tương ứng cho `B25DTCN001` và xóa trạng thái chờ nhập sau khi hoàn tất.
3. **Given** Quản trị viên đang xem kết quả tra cứu một sinh viên bất kỳ (hồ sơ, điểm, lịch thi, TKB hoặc LMS), **When** Quản trị viên nhìn xuống các nút bấm bên dưới kết quả, **Then** có sẵn các nút bấm chuyển nhanh giữa 5 mục dữ liệu (Hồ sơ, Điểm, Lịch thi, TKB, Tiến độ LMS) của chính sinh viên đó cùng nút tra cứu sinh viên khác và nút quay lại Menu Quản trị viên / Menu chính.
4. **Given** Quản trị viên đang ở trạng thái chờ nhập Mã sinh viên nhưng đổi ý, **When** Quản trị viên bấm nút **❌ Hủy** (hoặc gửi lệnh khác như `/menu`, `/info`), **Then** chatbot thoát ngay trạng thái chờ nhập và xử lý thao tác mới một cách mượt mà.

---

### User Story 3 - Trải nghiệm bấm nút tra cứu thành viên lớp cho Lớp trưởng không cần gõ lệnh tay (Priority: P1)

Khi **Lớp trưởng** bấm nút **📋 Menu Lớp trưởng**, chatbot mở menu con chuyên biệt hiển thị tên lớp quản lý cùng các nút bấm dành riêng cho quyền hạn Lớp trưởng:
- **👥 Chọn sinh viên trong lớp** (hiển thị danh sách sinh viên thuộc lớp quản lý có phân trang dạng nút bấm để Lớp trưởng chạm trực tiếp vào tên/Mã SV mà không cần nhớ hay gõ Mã SV!)
- **📝 Tra cứu lịch thi SV lớp**
- **📅 Tra cứu TKB SV lớp**
- **🎓 Tra cứu tiến độ LMS SV lớp**
- **↩️ Quay lại Menu chính**

Lớp trưởng có thể chọn 1 trong 2 cách thuận tiện hoàn toàn bằng nút bấm:
1. Bấm **👥 Chọn sinh viên trong lớp** → duyệt danh sách thành viên lớp (có nút Trang trước / Trang sau nếu lớp đông) → chạm vào 1 sinh viên → chọn xem ngay **Lịch thi**, **Thời khóa biểu** hoặc **Tiến độ LMS** của bạn đó (và chạm chuyển qua lại giữa 3 mục mà không cần nhập lại Mã SV).
2. Hoặc bấm trực tiếp nút tra cứu (ví dụ **🎓 Tra cứu tiến độ LMS SV lớp**) → gõ thẳng **Mã sinh viên** (không cần gõ `/lmssv`) → xem kết quả ngay lập tức.

Mọi thao tác vẫn tuân thủ tuyệt đối ranh giới quyền hạn của Lớp trưởng: chỉ hiển thị và tra cứu sinh viên thuộc lớp mình quản lý, không hiển thị nút tra cứu Hồ sơ hay Điểm (vốn chỉ dành riêng cho Quản trị viên).

**Why this priority**: Lớp trưởng quản lý trực tiếp một lớp cố định (thường 20–80 sinh viên); ngoài việc bấm nút nhập nhanh Mã SV không cần gõ lệnh, khả năng bấm chọn sinh viên ngay từ danh sách lớp giúp Lớp trưởng kiểm tra tiến độ LMS hay lịch thi của thành viên lớp trong 2–3 lần chạm mà không cần nhớ Mã SV từng người.

**Independent Test**: Có thể kiểm chứng độc lập bằng tài khoản Lớp trưởng (không phải Admin) trong chat riêng 1-1: (1) bấm **📋 Menu Lớp trưởng** — xác nhận chỉ thấy các nút của Lớp trưởng (Chọn SV trong lớp, Lịch thi SV, TKB SV, Tiến độ LMS SV), không thấy nút Hồ sơ SV/Điểm SV của Admin; (2) bấm **👥 Chọn sinh viên trong lớp** — xác nhận danh sách chỉ gồm sinh viên thuộc lớp quản lý, hỗ trợ phân trang và chạm vào 1 sinh viên cho phép xem ngay Lịch thi / TKB / Tiến độ LMS của bạn đó; (3) bấm **📝 Tra cứu lịch thi SV lớp** rồi gõ Mã SV ngoài lớp — xác nhận bị từ chối bảo mật như quy định hiện hành.

**Acceptance Scenarios**:

1. **Given** tài khoản **Lớp trưởng** bấm nút **📋 Menu Lớp trưởng**, **When** chatbot phản hồi, **Then** chatbot hiển thị rõ mã lớp quản lý và 4 nút thao tác Lớp trưởng (**Chọn sinh viên trong lớp**, **Tra cứu lịch thi SV lớp**, **Tra cứu TKB SV lớp**, **Tra cứu tiến độ LMS SV lớp**) kèm nút Quay lại Menu chính; không hiển thị nút tra cứu Hồ sơ SV hay Điểm SV.
2. **Given** Lớp trưởng bấm nút **👥 Chọn sinh viên trong lớp**, **When** lớp quản lý có danh sách sinh viên đang học, **Then** chatbot hiển thị danh sách sinh viên thuộc lớp đó dạng nút bấm gọn gàng (tối đa mỗi trang số lượng hợp lý để dễ chạm trên điện thoại, kèm nút Trang trước / Trang sau nếu nhiều trang).
3. **Given** Lớp trưởng chạm chọn một sinh viên từ danh sách lớp, **When** chatbot phản hồi, **Then** chatbot hiển thị thông tin tóm tắt tên & Mã SV đã chọn cùng 3 nút bấm xem ngay **📝 Lịch thi**, **📅 Thời khóa biểu**, **🎓 Tiến độ LMS** của sinh viên đó (và khi xem bất kỳ mục nào đều có nút chuyển nhanh sang 2 mục còn lại của cùng sinh viên đó).
4. **Given** Lớp trưởng bấm nút **🎓 Tra cứu tiến độ LMS SV lớp** rồi gõ trực tiếp Mã SV cùng lớp (không cần `/lmssv`), **When** chatbot xử lý, **Then** chatbot trả về ngay tiến độ LMS đã đồng bộ của sinh viên đó; nếu gõ Mã SV không thuộc lớp quản lý, chatbot từ chối bảo mật mà không tiết lộ tồn tại của sinh viên ngoài lớp.

---

### User Story 4 - Bảo mật phân quyền nghiêm ngặt, đồng nhất Telegram & Zalo Bot và tương thích lệnh gõ tay (Priority: P2)

Toàn bộ menu nút bấm theo vai trò và trạng thái chờ nhập Mã sinh viên tuân thủ chặt chẽ các nguyên tắc an toàn hiện có của chatbot:
- Kiểm tra lại quyền vai trò thực tế tại thời điểm bấm nút và tại thời điểm gửi Mã sinh viên (nếu tài khoản vừa bị gỡ quyền Lớp trưởng/Admin hoặc bị khóa, mọi nút bấm cũ trong lịch sử tin nhắn lập tức bị từ chối).
- Trạng thái chờ nhập chỉ hoạt động trong cuộc trò chuyện riêng (1-1), tách biệt theo từng tài khoản/nền tảng, tự động hết hạn sau một khoảng thời gian không tương tác (mặc định 5 phút) và bị xóa ngay khi người dùng bấm Hủy, đổi lệnh khác hoặc hủy liên kết.
- Tất cả các lệnh gõ tay sẵn có (`/info`, `/diem`, `/lichthi`, `/tkb`, `/lms`, `/sv`, `/diemsv`, `/lichthisv`, `/tkbsv`, `/lmssv`...) vẫn hoạt động song song 100% không đổi.
- Cả **Telegram Bot** (nút bấm inline) và **Zalo Bot** (lệnh gợi ý nhanh + luồng chờ nhập tương đương) đều hoạt động nhất quán theo đúng vai trò của người dùng.

**Why this priority**: Tin nhắn chứa nút bấm cũ trên Telegram tồn tại lâu dài trong khung chat; việc kiểm tra lại quyền ở phía máy chủ cho mỗi lần bấm nút và quản lý vòng đời trạng thái chờ nhập an toàn giúp tránh hoàn toàn lỗi vượt quyền hoặc kẹt trạng thái hội thoại.

**Independent Test**: Có thể kiểm chứng độc lập bằng cách: (1) dùng tài khoản Sinh viên thường giả lập bấm trực tiếp nút mở Menu Admin, Menu Lớp trưởng hoặc nút chọn sinh viên lớp — xác nhận 100% bị từ chối; (2) mở trạng thái chờ nhập Mã SV rồi chờ quá thời gian hết hạn (hoặc bấm `/menu`) — xác nhận trạng thái chờ được dọn sạch, không xử lý nhầm tin nhắn sau đó thành Mã SV; (3) xác nhận tài khoản có cả 3 vai trò vừa bấm được các nút mới vừa gõ được mọi lệnh cũ bình thường trên cả Telegram và Zalo Bot.

**Acceptance Scenarios**:

1. **Given** một tài khoản **Sinh viên** thường (hoặc tài khoản vừa bị thu hồi quyền Lớp trưởng/Admin) bấm lại một nút menu của Lớp trưởng hoặc Quản trị viên còn sót lại trong lịch sử chat, **When** chatbot tiếp nhận thao tác bấm nút đó, **Then** chatbot kiểm tra lại vai trò hiện hành, từ chối truy cập ngay lập tức và trả về Menu chính theo đúng vai trò hiện tại.
2. **Given** người dùng đang ở trạng thái chờ nhập Mã sinh viên nhưng không nhắn gì quá thời gian hết hạn (5 phút), **When** người dùng gửi một tin nhắn mới sau thời điểm hết hạn, **Then** trạng thái chờ cũ đã tự động hủy và tin nhắn mới được xử lý như tin nhắn thông thường thay vì hiểu nhầm là Mã sinh viên.
3. **Given** người dùng đang ở trạng thái chờ nhập Mã sinh viên nhưng nhập một lệnh hợp lệ khác (ví dụ `/info`, `/menu`, `/diem` hoặc bấm một nút menu bất kỳ), **When** chatbot xử lý, **Then** chatbot tự động hủy trạng thái chờ cũ và thực hiện ngay lệnh/nút mới vừa chọn.
4. **Given** người dùng trên **Zalo Bot** có vai trò Lớp trưởng hoặc Quản trị viên, **When** người dùng mở Menu chính hoặc chọn lối tắt Menu Lớp trưởng / Menu Quản trị viên, **Then** chatbot hiển thị đầy đủ các mục theo vai trò tương đồng với Telegram Bot và hỗ trợ cả luồng chờ nhập Mã sinh viên không cần gõ lại tiền tố lệnh.

---

### Edge Cases

- **Tài khoản Lớp trưởng chưa được gắn Mã lớp quản lý trên hệ thống**: Khi bấm **📋 Menu Lớp trưởng** hoặc **👥 Chọn sinh viên trong lớp**, chatbot thông báo rõ tài khoản Lớp trưởng chưa có thông tin lớp quản lý và hướng dẫn liên hệ Quản trị viên cập nhật thay vì hiển thị danh sách rỗng khó hiểu.
- **Lớp quản lý của Lớp trưởng có rất đông sinh viên (ví dụ 60–120 sinh viên)**: Danh sách nút chọn sinh viên được phân trang gọn gàng (ví dụ 8–10 sinh viên mỗi trang, mỗi nút hiển thị gọn Tên + Mã SV) kèm thông tin `Trang X/Y` và các nút **⬅️ Trang trước** / **➡️ Trang sau** để không vượt giới hạn số nút bấm của Telegram và dễ thao tác trên điện thoại.
- **Người dùng đang ở trạng thái chờ nhập nhưng gõ từ khóa quá ngắn (< 2 ký tự) hoặc không khớp sinh viên nào trong phạm vi quyền**: Chatbot thông báo rõ và gợi ý nhập Mã SV hoặc họ tên rõ hơn (kèm nút **❌ Hủy**); riêng Lớp trưởng nếu nhập tên/Mã SV của sinh viên lớp khác thì tuyệt đối không hiển thị trong danh sách gợi ý và không tiết lộ sinh viên đó có tồn tại hay không.
- **Người dùng có đồng thời cả vai trò Lớp trưởng VÀ Quản trị viên (`admin,lop_truong`)**:
  - Khi bấm vào **📋 Menu Lớp trưởng**, thấy đúng bộ nút quản lý lớp (bao gồm cả **👥 Chọn sinh viên trong lớp** để chọn nhanh thành viên lớp mình mà không cần gõ Mã SV).
  - Khi bấm vào **🛡️ Menu Quản trị viên**, thấy đầy đủ 5 nút tra cứu toàn trường (Hồ sơ, Điểm, Lịch thi, TKB, LMS).
  - Khi xem kết quả một sinh viên từ bất kỳ lối vào nào, thanh nút chuyển nhanh hiển thị đúng theo quyền cao nhất mà người dùng có (đủ 5 mục nếu là Admin, hoặc 3 mục nếu chỉ là Lớp trưởng).
- **Người dùng bấm liên tiếp nhiều nút tra cứu khác nhau trước khi nhập Mã SV**: Trạng thái chờ nhập luôn cập nhật sang chức năng mới nhất vừa bấm (ví dụ bấm nhầm Tra cứu điểm rồi bấm sang Tra cứu lịch thi → nhập Mã SV sẽ tra cứu Lịch thi).
- **Người dùng bấm nút menu vai trò trong nhóm chat chung**: Quy tắc bảo vệ quyền riêng tư nhóm chat chung vẫn ưu tiên cao nhất — từ chối và nhắc nhắn tin riêng (1-1).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Hệ thống PHẢI dựng **Menu chính dạng nút bấm động theo vai trò thực tế** của người dùng đã liên kết trên cả Telegram Bot và Zalo Bot, đồng thời **đồng bộ danh sách lệnh ở nút Menu (`/`) góc dưới khung chat Telegram theo đúng vai trò riêng của từng cuộc trò chuyện**:
  - Luôn hiển thị nhóm 5 nút chức năng Sinh viên (Thông tin cá nhân, Xem điểm, Lịch thi, Thời khóa biểu, Tiến độ LMS) cùng Trợ giúp và Hủy liên kết.
  - Nếu người dùng có vai trò **Lớp trưởng**, PHẢI hiển thị thêm nút **📋 Menu Lớp trưởng** và bổ sung các lệnh Lớp trưởng vào danh sách lệnh nút Menu `/` riêng trên Telegram.
  - Nếu người dùng có vai trò **Quản trị viên**, PHẢI hiển thị thêm nút **🛡️ Menu Quản trị viên** và bổ sung các lệnh Quản trị viên vào danh sách lệnh nút Menu `/` riêng trên Telegram.
  - Nếu người dùng có **cả 3 vai trò**, PHẢI hiển thị đồng thời nhóm nút Sinh viên cùng **cả hai** nút **📋 Menu Lớp trưởng** và **🛡️ Menu Quản trị viên**, và danh sách lệnh nút Menu `/` riêng trên Telegram bao gồm đủ lệnh của cả 3 vai trò.
  - Khi người dùng **hủy liên kết** Telegram (hoặc API key bị thu hồi/tài khoản bị khóa), hệ thống PHẢI khôi phục danh sách lệnh nút Menu `/` của cuộc trò chuyện đó về danh sách mặc định ban đầu.
- **FR-002**: Hệ thống PHẢI cung cấp **Menu con Quản trị viên** (mở khi Admin bấm nút **🛡️ Menu Quản trị viên** hoặc gửi lệnh tương ứng) gồm đầy đủ các nút bấm: **🔍 Tra cứu hồ sơ SV**, **📊 Tra cứu điểm SV**, **📝 Tra cứu lịch thi SV**, **📅 Tra cứu TKB SV**, **🎓 Tra cứu tiến độ LMS SV** và **↩️ Quay lại Menu chính**.
- **FR-003**: Hệ thống PHẢI cung cấp **Menu con Lớp trưởng** (mở khi Lớp trưởng bấm nút **📋 Menu Lớp trưởng** hoặc gửi lệnh tương ứng) hiển thị tên lớp quản lý và đầy đủ các nút bấm: **👥 Chọn sinh viên trong lớp**, **📝 Tra cứu lịch thi SV lớp**, **📅 Tra cứu TKB SV lớp**, **🎓 Tra cứu tiến độ LMS SV lớp** và **↩️ Quay lại Menu chính** (tuyệt đối không hiển thị nút Hồ sơ SV / Điểm SV vốn chỉ dành riêng cho Quản trị viên).
- **FR-004**: Hệ thống PHẢI hỗ trợ **luồng chờ nhập tìm kiếm/Mã sinh viên theo nút bấm** cho tất cả các chức năng tra cứu của Lớp trưởng và Quản trị viên:
  - Khi người dùng bấm một nút tra cứu sinh viên, chatbot lưu trạng thái chờ nhập gắn với đúng người dùng/kênh chat riêng (1-1), hiển thị lời nhắc rõ ràng kèm ví dụ (Mã SV hoặc tên sinh viên) và nút **❌ Hủy**.
  - Khi người dùng gửi trực tiếp **Mã sinh viên** hoặc **tên sinh viên (có dấu/không dấu) / một phần Mã SV** (không cần gõ lệnh `/` phía trước):
    - Nếu khớp chính xác một Mã SV hợp lệ trong phạm vi quyền (hoặc chỉ có duy nhất 1 sinh viên khớp từ khóa tìm kiếm), chatbot thực thi ngay nghiệp vụ tra cứu đang chờ và xóa trạng thái chờ.
    - Nếu khớp nhiều sinh viên trong phạm vi quyền (Admin: toàn hệ thống; Lớp trưởng: chỉ sinh viên thuộc lớp quản lý), chatbot hiển thị tối đa **8 nút sinh viên khớp** (Họ tên + Mã SV + Lớp nếu là Admin) để người dùng chạm chọn ngay sinh viên mong muốn.
    - Nếu không có sinh viên nào khớp trong phạm vi quyền, chatbot thông báo thân thiện mà không tiết lộ sự tồn tại của sinh viên ngoài phạm vi quyền (với Lớp trưởng), cho phép nhập lại hoặc bấm **❌ Hủy**.
  - Trạng thái chờ PHẢI tự động hết hạn sau thời gian chờ mặc định (**5 phút**), bị ghi đè nếu người dùng bấm nút tra cứu khác, và bị xóa ngay khi người dùng bấm **❌ Hủy**, gửi bất kỳ lệnh/nút menu hợp lệ khác hoặc hủy liên kết kênh.
- **FR-005**: Hệ thống PHẢI cung cấp chức năng **👥 Chọn sinh viên trong lớp** dạng danh sách nút bấm phân trang cho **Lớp trưởng** (chỉ liệt kê sinh viên đang học thuộc lớp quản lý của Lớp trưởng đó, sắp xếp theo tên, tối đa 8–10 sinh viên/trang kèm nút Trang trước / Trang sau); khi chạm vào một sinh viên, chatbot hiển thị các nút xem ngay **📝 Lịch thi**, **📅 Thời khóa biểu** và **🎓 Tiến độ LMS** của sinh viên đó (với người dùng kiêm cả Admin có thể bổ sung thêm nút Hồ sơ & Điểm).
- **FR-006**: Trên mọi màn hình kết quả tra cứu một sinh viên cụ thể (Hồ sơ, Điểm, Lịch thi, Thời khóa biểu, Tiến độ LMS), chatbot PHẢI đính kèm **thanh nút chuyển nhanh giữa các mục được phép xem của chính sinh viên đó** (đủ 5 mục cho Quản trị viên; 3 mục Lịch thi / TKB / LMS cho Lớp trưởng), cùng nút **🔍 Tra cứu SV khác** và nút quay lại **Menu vai trò / Menu chính** để người dùng thao tác liên hoàn bằng chạm nút mà không phải nhập lại Mã sinh viên.
- **FR-007**: Hệ thống PHẢI kiểm tra lại quyền vai trò thực tế và trạng thái hoạt động của tài khoản ở phía máy chủ cho **mọi** thao tác bấm nút menu vai trò, chọn sinh viên trong lớp và nộp Mã sinh viên trong trạng thái chờ nhập; mọi thao tác vượt quyền (ví dụ Sinh viên thường bấm nút Admin/Lớp trưởng, hoặc Lớp trưởng nhập Mã SV ngoài lớp quản lý) PHẢI bị từ chối tuyệt đối và không tiết lộ thông tin của sinh viên khác.
- **FR-008**: Hệ thống PHẢI duy trì tương thích **100%** với toàn bộ các lệnh gõ tay hiện có (`/info`, `/diem`, `/lichthi`, `/tkb`, `/lms`, `/sv`, `/diemsv`, `/lichthisv`, `/tkbsv`, `/lmssv`...) và cung cấp trải nghiệm đồng nhất giữa **Telegram Bot** (nút bấm inline) và **Zalo Bot** (lệnh gợi ý nhanh + luồng chờ nhập Mã SV).

### Key Entities *(include if feature involves data)*

- **Cấu trúc Menu Theo Vai trò (Role-Aware Menu Layout)**: Tập hợp các nút bấm tương tác được sinh động dựa trên tổ hợp vai trò hiện hành của người dùng (`Sinh viên`, `Lớp trưởng`, `Quản trị viên`), gồm Menu chính, Menu con Lớp trưởng và Menu con Quản trị viên.
- **Trạng thái Chờ Nhập Tra cứu (Pending Lookup Session)**: Trạng thái ngắn hạn theo từng cuộc trò chuyện riêng `(nền tảng, định danh người dùng)` ghi nhận loại tra cứu đang chờ (Hồ sơ SV, Điểm SV, Lịch thi SV, TKB SV, Tiến độ LMS SV), phạm vi gọi (Lớp trưởng hay Quản trị viên) và thời điểm hết hạn (mặc định 5 phút).
- **Trang Danh sách Thành viên Lớp (Paginated Class Member Picker)**: Một trang gọn gồm tối đa 8–10 sinh viên đang học thuộc lớp quản lý của Lớp trưởng (Mã SV, Họ tên) phục vụ chọn trực tiếp bằng nút bấm trong khung chat.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: **100%** người dùng thuộc 4 tổ hợp vai trò (Chỉ Sinh viên, Sinh viên + Lớp trưởng, Sinh viên + Quản trị viên, Cả 3 vai trò) nhìn thấy đúng và đủ các nút bấm menu tương ứng với vai trò của mình ngay khi mở Menu chính trên Telegram và Zalo Bot.
- **SC-002**: Quản trị viên và Lớp trưởng có thể hoàn thành thao tác tra cứu một sinh viên (Lịch thi, Thời khóa biểu, Tiến độ LMS — và thêm Hồ sơ, Điểm với Admin) và chuyển qua xem thêm 1 mục khác của cùng sinh viên đó hoàn toàn bằng **nút bấm** (không cần gõ bất kỳ lệnh `/` nào) trong vòng dưới **15 giây**.
- **SC-003**: **100%** các thao tác duyệt danh sách thành viên lớp của Lớp trưởng chỉ hiển thị sinh viên thuộc lớp quản lý, không vượt giới hạn hiển thị tin nhắn/nút bấm của nền tảng kể cả khi lớp có trên **100 sinh viên**.
- **SC-004**: **0** sự cố vượt quyền truy cập — **100%** nỗ lực bấm nút cũ của tài khoản không có quyền (hoặc vừa bị thu hồi quyền) và nỗ lực tra cứu sinh viên ngoài lớp của Lớp trưởng đều bị chặn ở phía máy chủ.
- **SC-005**: **0%** hồi quy đối với toàn bộ các lệnh gõ tay, luồng liên kết API key và các bài kiểm thử chatbot hiện có.

## Assumptions

- **Tổ chức theo Menu con cho Lớp trưởng & Quản trị viên**: Để Menu chính giữ gọn gàng trên màn hình điện thoại (không bị kéo dài 12–15 nút cùng lúc với người có cả 3 vai trò), Menu chính bổ sung nút lối vào **📋 Menu Lớp trưởng** và/hoặc **🛡️ Menu Quản trị viên** ngay dưới 5 nút Sinh viên; bấm vào sẽ mở bộ nút chi tiết của từng vai trò (tương tự cách chia mục menu trên giao diện web).
- **Thời gian hết hạn trạng thái chờ nhập**: Trạng thái chờ nhập Mã sinh viên tự động hết hạn sau **5 phút** không tương tác (có thể hủy bất cứ lúc nào bằng nút **❌ Hủy** hoặc bằng cách gửi/bấm lệnh khác).
- **Phạm vi sinh viên hiển thị trong bộ chọn lớp của Lớp trưởng**: Danh sách **👥 Chọn sinh viên trong lớp** mặc định hiển thị các sinh viên đang học (`DANG_HOC`) thuộc mã lớp quản lý của Lớp trưởng, sắp xếp theo tên A→Z để dễ tìm kiếm.
- **Ngôn ngữ & nền tảng**: Áp dụng thống nhất bằng **tiếng Việt** trên cả **Telegram Bot** (nút bấm inline) và **Zalo Bot** (lệnh gợi ý nhanh tương đương + cùng luồng chờ nhập Mã SV).
