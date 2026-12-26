# Feature Specification: Mở Rộng Job 7 (SĐT & Email TKB) Hỗ Trợ Chạy Cho Tài Khoản Đang Dùng Mật Khẩu Mặc Định

**Feature Branch**: `009-job7-default-password-accounts`

**Created**: 2026-12-26

**Status**: Draft

**Input**: User description: "ok rồi. Tính năng `Job 7: SĐT & Email TKB` hỗ trợ chạy cho các tài khoản đang sử dụng mk mặcn định nữa."

## Clarifications

### Session 2026-12-26

- Q: Khi chạy Job 7 (tự động định kỳ hoặc bấm chạy thủ công), hệ thống nên cho phép quản trị viên tùy chọn bật/tắt nhóm tài khoản đang dùng mật khẩu mặc định hay luôn tự động gộp cả hai nguồn? → A: Luôn tự động gộp cả 2 nguồn (tài khoản liên kết QLDTTX + tài khoản đang dùng MK mặc định) cho cả chạy định kỳ lẫn chạy thủ công, không thêm nút bật/tắt.
- Q: Trong nhóm sinh viên đang ở trạng thái "Đang dùng mật khẩu mặc định", Job 7 nên đưa toàn bộ sinh viên đó vào hàng đợi hay giới hạn theo trạng thái học tập hoặc số lượng đại diện mỗi lớp? → A: Đưa toàn bộ sinh viên có trạng thái "Đang dùng mật khẩu mặc định" và có ngày sinh hợp lệ vào hàng đợi (không phân biệt trạng thái học tập, không giới hạn số SV/lớp).
- Q: Khi Job 7 đang quét nhóm tài khoản mật khẩu mặc định mà cổng QLDTTX liên tiếp trả về lỗi gián đoạn dịch vụ hoặc giới hạn truy cập, hệ thống nên xử lý thế nào? → A: Áp dụng cơ chế ngắt mạch giống Job 8: nếu cổng trường gặp lỗi gián đoạn/giới hạn truy cập liên tiếp vượt ngưỡng an toàn (5 lần liên tiếp), tự động hủy các mục còn lại đang chờ trong đợt chạy kèm cảnh báo rõ ràng.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Job 7 tự động quét thêm nhóm sinh viên đang sử dụng mật khẩu mặc định để mở rộng độ phủ SĐT & Email (Priority: P1)

Khi tác vụ **Job 7: SĐT & Email TKB** được kích hoạt (tự động theo lịch định kỳ hoặc thủ công bởi quản trị viên), ngoài danh sách sinh viên đã liên kết tài khoản cổng Quản lý đào tạo từ xa (QLDTTX) như hiện tại, hệ thống tự động đưa thêm nhóm sinh viên đã được xác nhận ở trạng thái **Đang dùng mật khẩu mặc định** (và có ngày sinh hợp lệ chuẩn hóa được sang `ddmmyyyy`) vào hàng đợi quét. Với mỗi sinh viên thuộc nhóm mật khẩu mặc định, hệ thống xác thực tạm thời trên cổng QLDTTX bằng Mã sinh viên và mật khẩu ngày sinh `ddmmyyyy`, duyệt toàn bộ các tổ học trong thời khóa biểu học kỳ chưa từng được quét, thu thập và điền bổ sung SĐT/Email/thông tin liên hệ còn trống cho bạn học cùng tổ học (và tạo mới hồ sơ cho sinh viên chưa có), sau đó hủy ngay phiên tạm thời mà tuyệt đối không lưu mật khẩu hay tạo liên kết tài khoản cổng trường.

**Why this priority**: Số lượng sinh viên đang sử dụng mật khẩu mặc định thường lớn hơn rất nhiều so với số sinh viên đã chủ động liên kết tài khoản cổng trường. Việc tận dụng thêm nhóm này giúp Job 7 tiếp cận thêm nhiều lớp học phần và học kỳ mà trước đây chưa có sinh viên liên kết nào theo học, nâng độ phủ SĐT và Email toàn trường lên mức tối đa.

**Independent Test**: Có thể kiểm chứng độc lập bằng cách chuẩn bị ít nhất 1 sinh viên đã liên kết QLDTTX và 1 sinh viên chưa liên kết nhưng đang có trạng thái **Đang dùng mật khẩu mặc định** (với ngày sinh hợp lệ và có ít nhất 1 tổ học riêng chưa từng quét cùng 1 tổ học học chung với sinh viên đã liên kết); kích hoạt Job 7; xác nhận tổ học chung chỉ bị quét đúng 1 lần duy nhất, tổ học riêng của sinh viên dùng mật khẩu mặc định được quét thành công để bổ sung SĐT/Email bạn cùng môn, và không có mật khẩu hay liên kết cổng trường nào được tạo/lưu cho sinh viên đó.

**Acceptance Scenarios**:

1. **Given** hệ thống có cả sinh viên đã liên kết cổng QLDTTX và sinh viên chưa liên kết nhưng đã được xác nhận trạng thái **Đang dùng mật khẩu mặc định** (có ngày sinh hợp lệ), **When** Job 7 chạy theo lịch định kỳ hoặc được quản trị viên kích hoạt thủ công, **Then** hệ thống gom cả hai nguồn tài khoản vào cùng một đợt chạy (chống trùng theo Mã sinh viên, ưu tiên xếp tài khoản đã liên kết chạy trước), quét các tổ học chưa từng được quét của cả hai nhóm, tạo mới hồ sơ sinh viên còn thiếu và chỉ điền bổ sung SĐT/Email vào các trường đang trống.
2. **Given** một tổ học đã được quét thành công bởi tài khoản đã liên kết (hoặc bởi một tài khoản mật khẩu mặc định khác đứng trước trong cùng đợt chạy hay ở đợt chạy trước), **When** Job 7 xử lý tới tài khoản mật khẩu mặc định tiếp theo học cùng tổ học đó (ở chế độ mặc định), **Then** hệ thống bỏ qua tổ học đó hoàn toàn mà không truy xuất lại, giữ nguyên cơ chế chống quét trùng xuyên suốt cả hai nguồn tài khoản.
3. **Given** hệ thống chưa có tài khoản nào liên kết cổng QLDTTX nhưng đang có sinh viên ở trạng thái **Đang dùng mật khẩu mặc định** có ngày sinh hợp lệ, **When** Job 7 được kích hoạt, **Then** đợt chạy vẫn được khởi tạo và thực thi bình thường trên nhóm tài khoản mật khẩu mặc định thay vì báo trống.
4. **Given** một sinh viên thuộc nhóm mật khẩu mặc định hoàn tất lượt quét trong Job 7, **When** lượt xử lý kết thúc (dù thành công hay gặp lỗi), **Then** phiên xác thực tạm thời bị hủy ngay lập tức; hệ thống tuyệt đối không lưu mật khẩu mặc định, không lưu phiên đăng nhập và không tự động tạo tài khoản hệ thống hay liên kết cổng ngoài cho sinh viên đó.

---

### User Story 2 - Tự động phát hiện và đồng bộ trạng thái khi tài khoản mật khẩu mặc định đã đổi mật khẩu hoặc gặp lỗi (Priority: P1)

Trong khoảng thời gian giữa lần kiểm tra mật khẩu mặc định gần nhất và thời điểm Job 7 chạy, một sinh viên trước đó đang dùng mật khẩu mặc định có thể đã đổi mật khẩu mới trên cổng QLDTTX. Khi Job 7 xác thực tạm thời gặp phản hồi từ chối thông tin đăng nhập từ cổng trường, hệ thống tự động cập nhật trạng thái mật khẩu mặc định của sinh viên đó sang **Đã đổi mật khẩu** (phản ánh ngay trên `/admin/students`), ghi nhận mục hàng đợi đó là đã bỏ qua kèm lý do rõ ràng và tiếp tục quét các tài khoản còn lại mà không làm gián đoạn đợt chạy. Ngược lại, khi gặp lỗi mạng hoặc cổng trường gián đoạn tạm thời, hệ thống tuyệt đối không gán nhầm thành "Đã đổi mật khẩu".

**Why this priority**: Đảm bảo dữ liệu trạng thái mật khẩu mặc định trên `/admin/students` luôn nhất quán theo thời gian thực mà không cần chờ chu kỳ 50 ngày của Job 8, đồng thời giữ cho các đợt chạy Job 7 ổn định, không bị đầy lỗi giả khi sinh viên chủ động đổi mật khẩu.

**Independent Test**: Có thể kiểm chứng độc lập bằng cách chạy Job 7 với 3 sinh viên thuộc nhóm mật khẩu mặc định: 1 sinh viên vẫn dùng mật khẩu mặc định, 1 sinh viên đã đổi mật khẩu trên cổng trường, và 1 sinh viên gặp lỗi mạng/timeout mô phỏng; xác nhận sinh viên đổi mật khẩu được tự động cập nhật sang trạng thái **Đã đổi mật khẩu** và đánh dấu bỏ qua sạch sẽ, sinh viên lỗi mạng không bị đổi nhầm sang **Đã đổi mật khẩu**, và sinh viên hợp lệ vẫn quét tổ học thành công.

**Acceptance Scenarios**:

1. **Given** một sinh viên đang có trạng thái **Đang dùng mật khẩu mặc định** nhưng thực tế vừa đổi mật khẩu trên cổng QLDTTX, **When** Job 7 thử đăng nhập tạm thời bằng mật khẩu ngày sinh và bị cổng trường từ chối thông tin đăng nhập, **Then** hệ thống tự động cập nhật trạng thái mật khẩu mặc định của sinh viên đó sang **Đã đổi mật khẩu** kèm thời điểm kiểm tra mới, đánh dấu mục hàng đợi này là bỏ qua với lý do rõ ràng và tiếp tục xử lý các tài khoản kế tiếp.
2. **Given** một sinh viên thuộc nhóm mật khẩu mặc định gặp lỗi mạng, quá thời gian phản hồi hoặc cổng trường trả về lỗi máy chủ/giới hạn truy cập tạm thời trong lúc Job 7 chạy, **When** lỗi xảy ra, **Then** hệ thống ghi nhận lỗi cho riêng mục hàng đợi đó, tuyệt đối KHÔNG đổi trạng thái mật khẩu mặc định của sinh viên sang **Đã đổi mật khẩu**, tiếp tục xử lý các tài khoản còn lại nếu chưa vượt ngưỡng lỗi liên tiếp, và tự động dừng sớm (hủy các mục đang chờ còn lại kèm cảnh báo rõ ràng) nếu cổng trường gặp lỗi gián đoạn liên tiếp đạt ngưỡng an toàn (5 lần liên tiếp).
3. **Given** một sinh viên có trạng thái **Đang dùng mật khẩu mặc định** nhưng hồ sơ bị chỉnh sửa làm thiếu hoặc sai định dạng ngày sinh trước khi Job 7 xử lý, **When** Job 7 đến lượt sinh viên đó, **Then** hệ thống không gửi yêu cầu đăng nhập thừa lên cổng trường, cập nhật trạng thái sang **Thiếu/Sai ngày sinh** và bỏ qua an toàn.

---

### User Story 3 - Hiển thị rõ nguồn tài khoản quét và thống kê kết quả mở rộng cho Quản trị viên (Priority: P2)

Trên màn hình quản lý hàng đợi đồng bộ toàn hệ thống (thẻ **Job 7: SĐT & Email TKB**, thông báo khi kích hoạt đợt chạy, thanh tổng kết đợt chạy và danh sách mục hàng đợi), quản trị viên nhìn thấy rõ Job 7 sử dụng cả **tài khoản đã liên kết QLDTTX** lẫn **tài khoản đang dùng mật khẩu mặc định**, biết rõ số lượng từng nguồn tài khoản sẵn sàng quét, phân biệt nguồn xác thực của từng dòng sinh viên trong hàng đợi, và xem được số lượng sinh viên đã đổi mật khẩu phát hiện trong đợt chạy bên cạnh các chỉ số quen thuộc (tổ học mới quét, tổ học bỏ qua, sinh viên mới tạo, SĐT và Email bổ sung).

**Why this priority**: Giúp quản trị viên minh bạch hóa phạm vi quét, đánh giá trực tiếp hiệu quả đóng góp từ nhóm tài khoản mật khẩu mặc định và kiểm soát an toàn vận hành mà không làm thay đổi quy trình làm việc quen thuộc của Job 7.

**Independent Test**: Có thể kiểm chứng độc lập bằng cách đăng nhập quyền Quản trị viên, mở màn hình Hàng đợi Đồng bộ Global, quan sát thẻ Job 7 hiển thị rõ số tổ học đã quét cùng số tài khoản mật khẩu mặc định sẵn sàng tham gia; kích hoạt chạy Job 7 (cả chế độ mặc định và chế độ "Quét lại toàn bộ") và kiểm tra thanh thông báo + báo cáo chi tiết từng dòng hàng đợi hiển thị rõ nguồn xác thực và kết quả tổng hợp.

**Acceptance Scenarios**:

1. **Given** quản trị viên mở màn hình Hàng đợi Đồng bộ Global, **When** xem thẻ **Job 7: SĐT & Email TKB** và cửa sổ cài đặt lịch, **Then** mô tả và chỉ số trên thẻ thể hiện rõ Job 7 quét từ cả tài khoản đã liên kết QLDTTX lẫn tài khoản đang dùng mật khẩu mặc định (hiển thị số lượng tài khoản sẵn sàng tương ứng), đồng thời vẫn giữ độc lập hoàn toàn khỏi nút "Đồng bộ Tất cả".
2. **Given** quản trị viên kích hoạt chạy thủ công Job 7 (ở chế độ mặc định hoặc tích chọn "Quét lại toàn bộ"), **When** đợt chạy được đưa vào hàng đợi và hoàn tất, **Then** thông báo khởi tạo và chi tiết đợt chạy hiển thị rõ số lượng tài khoản theo từng nguồn (tài khoản liên kết vs tài khoản mật khẩu mặc định), số tổ học mới quét, số tổ học bỏ qua, số sinh viên mới tạo, số SĐT/Email bổ sung và số tài khoản mật khẩu mặc định được phát hiện đã đổi mật khẩu.
3. **Given** người dùng không có quyền Quản trị viên (Sinh viên, Lớp trưởng hoặc chưa đăng nhập), **When** truy cập các chức năng quản lý hàng đợi đồng bộ, **Then** hệ thống từ chối truy cập và không làm lộ bất kỳ thông tin nào về danh sách tài khoản mật khẩu mặc định.

---

### Edge Cases

- **Một sinh viên vừa có tài khoản liên kết QLDTTX vừa từng có trạng thái "Đang dùng mật khẩu mặc định"**: Hệ thống khử trùng theo Mã sinh viên và ưu tiên dùng tài khoản đã liên kết cổng QLDTTX; mỗi sinh viên chỉ xuất hiện tối đa 1 lần trong hàng đợi của một đợt Job 7.
- **Tài khoản mật khẩu mặc định được liên kết cổng QLDTTX ngay trước khi đến lượt trong hàng đợi**: Khi đến lượt xử lý, hệ thống có thể ưu tiên dùng tài khoản đã liên kết hợp lệ nếu sẵn có, hoặc bỏ qua nguồn mật khẩu mặc định một cách nhất quán mà không tạo lỗi.
- **Cả hai nguồn tài khoản đều rỗng (0 tài khoản liên kết QLDTTX và 0 sinh viên đang dùng mật khẩu mặc định có ngày sinh hợp lệ)**: Đợt chạy kết thúc an toàn với thông báo rõ ràng không có tài khoản đủ điều kiện để quét.
- **Chế độ "Quét lại toàn bộ" của Job 7**: Khi quản trị viên bật tùy chọn "Quét lại toàn bộ", cả hai nguồn tài khoản (liên kết QLDTTX và mật khẩu mặc định) đều tham gia quét lại, và trong cùng một đợt chạy mỗi tổ học vẫn chỉ bị quét tối đa 1 lần duy nhất (chống quét trùng nội bộ đợt chạy).
- **Tổ học trả về danh sách sinh viên rỗng (0 sinh viên) khi quét bằng tài khoản mật khẩu mặc định**: Tuân thủ đúng quy tắc hiện hành của Job 7 — không đánh dấu đã quét vĩnh viễn (chỉ bỏ qua lặp trong cùng đợt chạy) để chu kỳ sau kiểm tra lại.
- **Đợt chạy Job 7 trước vẫn đang xử lý**: Cơ chế chặn chạy chồng chéo hiện có tiếp tục ngăn không cho tạo hai đợt Job 7 song song.
- **Cổng trường phản hồi lỗi dịch vụ / giới hạn truy cập liên tiếp khi xác thực nhóm mật khẩu mặc định**: Hệ thống cô lập lỗi từng sinh viên, không gán nhầm sang "Đã đổi mật khẩu", giữ độ trễ an toàn giữa các lượt truy xuất, và áp dụng cơ chế ngắt mạch tự động dừng sớm các mục đang chờ còn lại trong đợt chạy khi vượt ngưỡng 5 lỗi gián đoạn cổng liên tiếp kèm cảnh báo rõ ràng cho quản trị viên.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Khi **Job 7: SĐT & Email TKB** được kích hoạt (tự động theo lịch định kỳ hoặc thủ công bởi quản trị viên, ở cả chế độ mặc định lẫn chế độ "Quét lại toàn bộ"), hệ thống PHẢI luôn tự động tập hợp danh sách tài khoản quét từ **cả hai nguồn** (không cần nút bật/tắt tách riêng):
  1. Các sinh viên đã liên kết tài khoản cổng QLDTTX hợp lệ (nguồn hiện có, được xếp ưu tiên chạy trước).
  2. **Toàn bộ** các sinh viên đang có trạng thái kiểm tra mật khẩu mặc định là **Đang dùng mật khẩu mặc định** và có ngày sinh hợp lệ chuẩn hóa được sang chuỗi 8 chữ số `ddmmyyyy` (không phân biệt trạng thái học tập, không giới hạn số sinh viên mỗi lớp).
- **FR-002**: Hệ thống PHẢI khử trùng danh sách đầu vào theo Mã sinh viên (không phân biệt chữ hoa/thường): nếu một sinh viên thuộc cả hai nguồn, hệ thống chỉ đưa vào hàng đợi **một lần duy nhất** và sử dụng nguồn **tài khoản đã liên kết cổng QLDTTX**.
- **FR-003**: Với mỗi sinh viên thuộc nguồn **tài khoản mật khẩu mặc định**, hệ thống PHẢI chuẩn hóa ngày sinh sang chuỗi `ddmmyyyy`, xác thực tạm thời trên cổng QLDTTX bằng Mã sinh viên và mật khẩu ngày sinh để lấy phiên tạm thời, rồi dùng phiên tạm đó truy xuất toàn bộ các học kỳ và tổ học chưa được quét nhằm thu thập và bổ sung SĐT, Email và hồ sơ sinh viên theo đúng quy tắc làm sạch và chỉ điền trường trống của Job 7.
- **FR-004**: Cơ chế chống quét trùng tổ học của Job 7 (lưu vết vĩnh viễn các tổ học đã quét thành công có danh sách sinh viên không rỗng, bỏ qua lặp trong cùng đợt chạy khi bật "Quét lại toàn bộ", và không đánh dấu vĩnh viễn tổ học rỗng hoặc bị lỗi) PHẢI áp dụng thống nhất xuyên suốt giữa cả tài khoản liên kết QLDTTX và tài khoản mật khẩu mặc định.
- **FR-005**: Hệ thống PHẢI bảo vệ tuyệt đối an toàn mật khẩu và phiên cho nhóm tài khoản mật khẩu mặc định: hủy ngay phiên đăng nhập tạm thời ngay sau khi hoàn tất lượt quét của sinh viên đó; KHÔNG lưu mật khẩu mặc định hay mật khẩu thử; KHÔNG lưu phiên đăng nhập; KHÔNG tự động tạo tài khoản hệ thống hay tạo/ghi đè liên kết tài khoản cổng ngoài; và KHÔNG ghi mật khẩu hay mã phiên vào nhật ký, kết quả hàng đợi hay thông báo lỗi.
- **FR-006**: Khi xác thực tạm thời một tài khoản mật khẩu mặc định trong Job 7 bị cổng QLDTTX từ chối thông tin đăng nhập (chứng tỏ sinh viên đã đổi mật khẩu), hệ thống PHẢI tự động cập nhật trạng thái mật khẩu mặc định của sinh viên đó sang **Đã đổi mật khẩu** (kèm thời điểm kiểm tra mới, xóa thông báo lỗi cũ nếu có), đánh dấu mục hàng đợi là **Bỏ qua** kèm lý do rõ ràng, và tiếp tục xử lý các tài khoản còn lại.
- **FR-007**: Khi xác thực tạm thời một tài khoản mật khẩu mặc định trong Job 7 gặp lỗi mạng, quá thời gian phản hồi, lỗi máy chủ hoặc giới hạn tốc độ truy cập từ cổng trường, hệ thống PHẢI cô lập lỗi cho riêng mục hàng đợi đó, tuyệt đối KHÔNG đổi trạng thái mật khẩu mặc định của sinh viên sang **Đã đổi mật khẩu**, và áp dụng cơ chế ngắt mạch tương tự Job 8: nếu lỗi gián đoạn/giới hạn truy cập cổng trường xảy ra liên tiếp đạt ngưỡng an toàn (**5 lần liên tiếp**), hệ thống PHẢI tự động dừng sớm (hủy các mục đang chờ còn lại trong đợt chạy kèm cảnh báo rõ ràng cho quản trị viên) và đặt lại bộ đếm khi có lượt xác thực thành công hoặc bị từ chối mật khẩu bình thường.
- **FR-008**: Khi hồ sơ của một sinh viên thuộc nguồn mật khẩu mặc định bị thiếu hoặc sai định dạng ngày sinh tại thời điểm xử lý, hệ thống PHẢI không gửi yêu cầu đăng nhập lên cổng trường, cập nhật trạng thái mật khẩu mặc định sang **Thiếu/Sai ngày sinh** và đánh dấu mục hàng đợi là **Bỏ qua**.
- **FR-009**: Hệ thống PHẢI giữ nguyên toàn bộ đặc tính vận hành hiện có của Job 7: tách độc lập hoàn toàn khỏi nút "Đồng bộ Tất cả", giữ nguyên cơ chế lịch định kỳ theo chu kỳ ngày (mặc định 10 ngày/lần và đặt lại mốc sau mỗi đợt hoàn tất), giữ nguyên cơ chế ngăn hai đợt Job 7 chạy chồng chéo, và giữ nguyên cơ chế giãn cách an toàn khi truy xuất cổng trường.
- **FR-010**: Giao diện quản lý hàng đợi đồng bộ (thẻ **Job 7: SĐT & Email TKB**, cửa sổ cài đặt lịch, thông báo khởi tạo đợt chạy, danh sách mục hàng đợi và thanh tổng kết đợt chạy) PHẢI hiển thị minh bạch việc Job 7 hỗ trợ cả hai nguồn tài khoản (tài khoản liên kết QLDTTX và tài khoản mật khẩu mặc định), số lượng tài khoản theo từng nguồn và số trường hợp phát hiện đã đổi mật khẩu trong đợt chạy (nếu có).
- **FR-011**: Khi nguồn tài khoản mật khẩu mặc định được sử dụng trong Job 7, nếu sinh viên đó vẫn đăng nhập thành công bằng mật khẩu mặc định, hệ thống PHẢI cập nhật thời điểm xác minh gần nhất của trạng thái **Đang dùng mật khẩu mặc định** để dữ liệu trên `/admin/students` luôn phản ánh thời điểm xác thực mới nhất.
- **FR-012**: Chỉ người dùng có quyền **Quản trị viên** mới được phép xem số liệu, cấu hình và kích hoạt Job 7 (kể cả thông tin liên quan đến nhóm tài khoản mật khẩu mặc định tham gia quét).

### Key Entities *(include if feature involves data)*

- **Tài khoản quét của Job 7 (Job 7 Scan Candidate)**: Một sinh viên đủ điều kiện tham gia đợt quét SĐT & Email TKB, mang nhãn nguồn xác thực là **Tài khoản liên kết QLDTTX** hoặc **Tài khoản mật khẩu mặc định** (khử trùng duy nhất theo Mã sinh viên, ưu tiên nguồn đã liên kết).
- **Tổ học đã quét (Scanned Course Group)**: Đơn vị chống quét trùng vĩnh viễn dùng chung cho cả hai nguồn tài khoản của Job 7.
- **Trạng thái kiểm tra mật khẩu mặc định (Default Password Check Status)**: Nguồn dữ liệu đầu vào để Job 7 chọn nhóm sinh viên **Đang dùng mật khẩu mặc định**, đồng thời được cập nhật ngược theo thời gian thực khi Job 7 phát hiện sinh viên đã đổi mật khẩu hoặc xác nhận lại thời điểm đăng nhập thành công.
- **Hồ sơ sinh viên (Student Profile)**: Nguồn ngày sinh cho nhóm mật khẩu mặc định và là đích lưu trữ SĐT, Email cùng thông tin định danh thu thập được từ danh sách sinh viên cùng tổ học (chỉ tạo mới khi chưa có và chỉ điền bổ sung vào trường trống).
- **Đợt quét và Mục hàng đợi Job 7 (Job 7 Batch & Queue Item)**: Ghi nhận tiến độ, nguồn xác thực của từng sinh viên và kết quả tổng hợp (số tổ học mới quét, tổ học bỏ qua, sinh viên mới tạo, SĐT/Email bổ sung, số tài khoản mật khẩu mặc định phát hiện đã đổi mật khẩu).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Job 7 gom được 100% tài khoản đủ điều kiện từ cả hai nguồn (tài khoản liên kết QLDTTX + sinh viên đang dùng mật khẩu mặc định có ngày sinh hợp lệ) với 0% trùng lặp Mã sinh viên trong cùng một đợt chạy, và vẫn chạy bình thường ngay cả khi một trong hai nguồn rỗng.
- **SC-002**: 100% tổ học đã được quét thành công bởi bất kỳ nguồn tài khoản nào (liên kết QLDTTX hoặc mật khẩu mặc định) chỉ bị truy xuất đúng 1 lần duy nhất ở chế độ mặc định, không phát sinh truy xuất lặp lại khi hai nhóm tài khoản học chung tổ học.
- **SC-003**: 100% sinh viên thuộc nhóm mật khẩu mặc định bị cổng QLDTTX từ chối thông tin đăng nhập trong lúc Job 7 chạy được tự động đồng bộ sang trạng thái **Đã đổi mật khẩu** trên `/admin/students`, và 0% lỗi mạng/máy chủ tạm thời bị gán nhầm thành **Đã đổi mật khẩu**.
- **SC-004**: 0% trường hợp mật khẩu mặc định hoặc phiên đăng nhập tạm thời bị lưu trữ bền vững, tạo liên kết cổng ngoài tự động, ghi vào nhật ký hay làm lộ cho người dùng không phải Quản trị viên; 0% trường hợp SĐT/Email hợp lệ đã có của sinh viên bị ghi đè mất.
- **SC-005**: Phạm vi tổ học được quét và số lượng SĐT/Email thu thập bổ sung tăng lên tương ứng với số tổ học riêng của nhóm sinh viên đang dùng mật khẩu mặc định mà nhóm tài khoản liên kết trước đó chưa bao phủ.
- **SC-006**: Quản trị viên có thể nhận biết ngay trên thẻ Job 7 và báo cáo đợt chạy số lượng tài khoản theo từng nguồn và kết quả thu thập tổng hợp trong vòng dưới 15 giây quan sát.

## Assumptions

- Việc mở rộng Job 7 sử dụng lại trực tiếp kết quả trạng thái **Đang dùng mật khẩu mặc định** đã được Job 8 (hoặc thao tác kiểm tra đơn lẻ trên `/admin/students`) xác nhận; Job 7 không tự thử mật khẩu mặc định trên các sinh viên đang ở trạng thái **Chưa kiểm tra** hoặc **Đã đổi mật khẩu** (nhiệm vụ dò tìm ban đầu vẫn thuộc Job 8).
- Khi kích hoạt Job 7 (cả tự động theo lịch 10 ngày và chạy thủ công), hệ thống luôn tự động gộp cả hai nguồn tài khoản (tài khoản liên kết QLDTTX chạy trước, tiếp theo là tài khoản đang dùng mật khẩu mặc định) mà không thêm công tắc bật/tắt tách riêng nguồn.
- Việc sử dụng phiên tạm thời của nhóm tài khoản mật khẩu mặc định trong Job 7 tuân thủ nghiêm ngặt cùng chuẩn bảo mật với Job 8: không lưu mật khẩu, không lưu phiên sau khi xong lượt xử lý sinh viên, và không tự động tạo tài khoản hệ thống hay liên kết cổng ngoài.
- Các hành vi hiện hành của Job 7 (quét toàn bộ học kỳ khả dụng trong TKB học kỳ, chỉ điền trường SĐT/Email/thông tin trống, tạo hồ sơ mới cho bạn học cùng tổ học chưa có trong hệ thống, độc lập với "Đồng bộ Tất cả", chu kỳ mặc định 10 ngày và tùy chọn "Quét lại toàn bộ") được giữ nguyên hoàn toàn.
