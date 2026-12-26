# Feature Specification: Màn Hình Quản Lý Toàn Bộ Sinh Viên (Quản Trị Viên)

**Feature Branch**: `007-admin-students-management`

**Created**: 2026-12-26

**Status**: Draft

**Input**: User description: "thêm màn hình danh sách toàn bộ sinh viên ở trong quản trị viên. Cái này sẽ khác với danh sách ở trong sih viên tra cứu, sẽ hiển thị rất rất nhhiều thông tin và có các filter và thao tác cho admin. Sẽ có thống kê thông tin tài khoản lọ kia...ec..."

## Clarifications

### Session 2026-12-26

- Q: Khi đã có màn hình Quản Lý Toàn Bộ Sinh Viên chuyên biệt trong mục Quản Trị Viên, màn hình "Toàn Bộ Sinh Viên" cũ ở mục "Sinh Viên & Tra Cứu" nên được xử lý như thế nào? → A: Giữ nguyên màn hình cũ như hiện tại và bổ sung màn hình Quản Trị Viên mới chuyên sâu hơn chạy song song.
- Q: Những thao tác quản trị nào trên từng sinh viên nên được hỗ trợ trực tiếp tại màn hình này? → A: Quản trị toàn diện gồm thêm mới/sửa hồ sơ, chuyển lớp, đổi trạng thái học tập, tạo tài khoản/đặt lại mật khẩu, khóa/mở khóa tài khoản, phân quyền vai trò, đăng nhập giả lập, xem lịch thi, kích hoạt đồng bộ cổng trường, xuất bảng tính **và** xóa vĩnh viễn hồ sơ sinh viên (kèm bước xác nhận nhập lại Mã SV và kiểm tra cảnh báo/chặn khi có dữ liệu thi cử hoặc đối soát liên quan).
- Q: Màn hình này có cần tính năng chọn nhiều sinh viên (checkbox nhiều dòng) để thực hiện thao tác hàng loạt không? → A: Không cần thao tác hàng loạt ở phiên bản này — chỉ tập trung thao tác trên từng sinh viên và xuất bảng tính toàn bộ danh sách khớp bộ lọc hiện tại.
- Q: Khi quản trị viên bấm đồng bộ dữ liệu cổng trường cho một sinh viên ngay trên màn hình này, hệ thống nên thực thi đồng bộ theo cách nào? → A: Mở hộp thoại cho phép chọn từng mục (Hồ sơ QLHT, Thời khóa biểu, Bảng điểm, LMS — mặc định chọn sẵn các cổng đã liên kết), chạy trực tiếp cho sinh viên đó và hiển thị kết quả thành công/lỗi chi tiết từng mục ngay trên giao diện.
- Q: Khi quản trị viên xóa vĩnh viễn một sinh viên không có lịch thi và không có dữ liệu đối soát phong bì, nhưng đã có tài khoản đăng nhập hoặc dữ liệu cá nhân đi kèm (cổng ngoài, Telegram, bảng điểm, TKB, LMS), hệ thống nên xử lý ra sao? → A: Cho phép xóa vĩnh viễn và tự động xóa đồng bộ tài khoản đăng nhập cùng toàn bộ dữ liệu cá nhân đi kèm sau khi liệt kê rõ số lượng từng mục trong hộp thoại xác nhận và nhập chính xác Mã SV; chỉ chặn xóa khi sinh viên có lịch thi hoặc dữ liệu phân công/đối soát phong bì.
- Q: Khi quản trị viên đang áp dụng bộ lọc (ví dụ lọc theo một lớp cụ thể hoặc một nhóm sinh viên), khu vực các thẻ thống kê ở đầu trang nên hiển thị số liệu theo phạm vi nào? → A: Mặc định hiển thị thống kê toàn hệ thống, kèm nút chuyển đổi nhanh sang chế độ thống kê theo bộ lọc hiện tại khi có bộ lọc đang bật.
- Q: Số CMND/CCCD của sinh viên nên được hiển thị theo chế độ nào trên bảng danh sách quản trị? → A: Hiển thị trực tiếp đầy đủ toàn bộ số CMND/CCCD ngay trên bảng mà không che bớt (chỉ dành cho Quản trị viên).
- Q: Khi quản trị viên bấm xuất tệp bảng tính theo bộ lọc hiện tại, hệ thống nên xuất định dạng tệp nào và gồm những cột nào? → A: Xuất tệp Excel (`.xlsx`) chứa đầy đủ tất cả các cột thông tin quản trị (bảo toàn số 0 đầu cho SĐT/CMND/CCCD và tiếng Việt chuẩn), không phụ thuộc vào các cột đang ẩn/hiện trên giao diện bảng.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Bảng điều khiển thống kê tổng quan sinh viên, tài khoản và kết nối (Priority: P1)

Quản trị viên mở màn hình **Quản Lý Toàn Bộ Sinh Viên** nằm trong khu vực **Quản Trị Viên** để nắm bắt ngay tình hình tổng thể của toàn bộ sinh viên trên hệ thống thông qua các nhóm chỉ số thống kê trực quan. Quản trị viên có thể xem nhanh tổng số sinh viên, phân bổ theo trạng thái học tập và lớp, tình trạng tài khoản hệ thống (đã tạo, chưa có tài khoản, đang hoạt động, bị khóa, đã đặt mật khẩu, đã đăng nhập, phân bổ vai trò), mức độ đầy đủ thông tin liên hệ và định danh (SĐT, email, CMND/CCCD), tình trạng liên kết các cổng trường (QLDTTX/QLHT, S-Link, LMS — bao gồm số lượng đang lỗi kết nối), trạng thái bật thông báo Telegram, và độ phủ dữ liệu học tập/thi cử. Nhấn vào từng chỉ số thống kê cho phép lọc nhanh danh sách sinh viên thuộc nhóm tương ứng.

**Why this priority**: Đây là điểm khác biệt lớn nhất và mang lại giá trị quản trị tức thì so với danh sách tra cứu sinh viên thông thường, giúp quản trị viên đánh giá sức khỏe hệ thống, tỷ lệ sử dụng tài khoản, tỷ lệ thiếu dữ liệu liên hệ và phát hiện sớm tài khoản hoặc kết nối cổng trường gặp sự cố.

**Independent Test**: Có thể kiểm chứng độc lập bằng cách đăng nhập bằng tài khoản Quản trị viên, truy cập màn hình Quản Lý Toàn Bộ Sinh Viên trong mục Quản Trị Viên, đối chiếu các số liệu thống kê hiển thị với tổng dữ liệu sinh viên/tài khoản/liên kết thực tế toàn hệ thống, và nhấn vào một chỉ số thống kê (ví dụ "Thiếu SĐT" hoặc "Chưa có tài khoản" hoặc "Lỗi kết nối QLDTTX") để xác nhận danh sách bên dưới tự động lọc đúng nhóm sinh viên tương ứng.

**Acceptance Scenarios**:

1. **Given** quản trị viên đã đăng nhập và mở màn hình Quản Lý Toàn Bộ Sinh Viên trong khu vực Quản Trị Viên, **When** màn hình tải xong, **Then** hệ thống hiển thị đầy đủ các nhóm thống kê tổng hợp trên toàn bộ dữ liệu hệ thống (không chỉ tính trên trang hiện tại): tổng sinh viên & trạng thái học tập/số lớp, tình trạng tài khoản hệ thống (có/chưa có tài khoản, đang hoạt động/bị khóa, phân bổ vai trò, đã đăng nhập/chưa từng đăng nhập), mức độ đầy đủ thông tin liên hệ (có/thiếu SĐT, có/thiếu email, có/thiếu CMND/CCCD), tình trạng liên kết cổng trường (QLDTTX, S-Link, LMS — số kết nối thành công và số đang lỗi) và trạng thái thông báo Telegram.
2. **Given** bảng thống kê đang hiển thị các chỉ số phân nhóm, **When** quản trị viên nhấn vào một chỉ số thống kê cụ thể (ví dụ "Tài khoản bị khóa" hoặc "Đã bật Telegram" hoặc "Thiếu email"), **Then** hệ thống tự động áp dụng bộ lọc tương ứng cho bảng danh sách sinh viên và làm nổi bật bộ lọc đang được chọn.
3. **Given** quản trị viên đang áp dụng một hoặc nhiều bộ lọc (ví dụ lọc theo một lớp cụ thể), **When** quản trị viên bật chế độ chuyển đổi thống kê sang "Theo bộ lọc hiện tại", **Then** toàn bộ các thẻ thống kê cập nhật phản ánh chính xác tập sinh viên khớp bộ lọc đó, và có thể chuyển ngược lại "Toàn hệ thống" bất cứ lúc nào.
4. **Given** quản trị viên vừa cập nhật trạng thái tài khoản, hồ sơ, thêm mới hoặc xóa một sinh viên trên màn hình, **When** thao tác hoàn tất, **Then** các con số thống kê tổng quan được cập nhật lại chính xác theo dữ liệu mới nhất.

---

### User Story 2 - Danh sách sinh viên chuyên sâu và hồ sơ chi tiết toàn diện 360° (Priority: P1)

Quản trị viên duyệt danh sách toàn bộ sinh viên trong một bảng quản trị chuyên sâu chứa đầy đủ các nhóm thông tin mà màn hình tra cứu sinh viên thông thường không có: định danh & cá nhân (mã SV, họ tên, giới tính, ngày sinh, nơi sinh, quốc tịch, số CMND/CCCD, ghi chú, ngày tạo/cập nhật), học vụ (lớp quản lý, trạng thái học tập), liên hệ (SĐT, email chính, email phụ), tài khoản hệ thống (đã tạo/chưa tạo, trạng thái hoạt động/khóa, trạng thái mật khẩu, vai trò, lần đăng nhập gần nhất), liên kết cổng trường (trạng thái và thời điểm đồng bộ gần nhất của QLDTTX, S-Link, LMS), trạng thái cấu hình Telegram, và tóm tắt học tập/thi cử (GPA tích lũy, tín chỉ tích lũy, xếp loại học lực, tiến độ khóa học LMS, số môn đăng ký học kỳ, số môn thi trong đợt thi hiện tại). Quản trị viên có thể chuyển đổi nhanh giữa các bộ cột hiển thị hoặc tùy chỉnh bật/tắt cột, và mở khung xem chi tiết 360° cho bất kỳ sinh viên nào để xem trọn vẹn mọi thông tin cùng lịch sử hoạt động gần đây.

**Why this priority**: Đáp ứng trực tiếp yêu cầu cốt lõi "hiển thị rất nhiều thông tin" nhưng vẫn đảm bảo dễ đọc, có tổ chức và tra cứu sâu được mọi khía cạnh của từng sinh viên tại một nơi duy nhất.

**Independent Test**: Có thể kiểm chứng độc lập bằng cách duyệt danh sách sinh viên với dữ liệu mẫu đa dạng (sinh viên đủ thông tin + liên kết đầy đủ các cổng + có bảng điểm/LMS/Telegram và sinh viên mới tạo chưa có tài khoản/thiếu liên hệ), chuyển đổi qua lại các chế độ hiển thị cột, và bấm mở chi tiết một sinh viên để xác nhận toàn bộ các nhóm thông tin hiển thị đầy đủ, chính xác.

**Acceptance Scenarios**:

1. **Given** hệ thống có dữ liệu sinh viên kèm tài khoản, liên kết cổng ngoài, Telegram, bảng điểm, LMS và lịch thi, **When** quản trị viên xem bảng danh sách trên màn hình Quản Lý Toàn Bộ Sinh Viên, **Then** mỗi dòng sinh viên hiển thị rõ thông tin định danh, học vụ, liên hệ, trạng thái tài khoản hệ thống, trạng thái kết nối các cổng trường, trạng thái Telegram và chỉ số học tập/thi cử theo cấu hình cột đang bật.
2. **Given** bảng có rất nhiều cột thông tin chi tiết, **When** quản trị viên chọn một chế độ nhóm cột (ví dụ: Tổng quan đầy đủ, Hồ sơ & Liên hệ, Tài khoản & Bảo mật, Cổng trường & Telegram, Học tập & Thi cử) hoặc tùy chọn bật/tắt từng cột, **Then** bảng cập nhật hiển thị đúng các cột đã chọn mà không làm mất bộ lọc hay trang hiện tại.
3. **Given** quản trị viên muốn kiểm tra toàn bộ dữ liệu của một sinh viên cụ thể, **When** quản trị viên nhấn xem chi tiết sinh viên đó, **Then** hệ thống mở khung chi tiết toàn diện hiển thị đầy đủ thông tin cá nhân, liên hệ, thông tin tài khoản, chi tiết từng cổng trường đã liên kết (kèm thông báo lỗi nếu có), cấu hình Telegram, tóm tắt kết quả học tập/LMS/đăng ký môn/lịch thi và nhật ký hoạt động gần đây của sinh viên đó.

---

### User Story 3 - Bộ lọc đa chiều, tìm kiếm toàn văn và sắp xếp nâng cao (Priority: P1)

Quản trị viên có thể kết hợp đồng thời nhiều bộ lọc chuyên sâu để khoanh vùng nhanh đúng nhóm sinh viên cần xử lý: tìm kiếm đa trường (mã SV, họ tên, SĐT, email 1/2, số CMND/CCCD, mã lớp, ghi chú); lọc theo lớp quản lý (gồm cả nhóm chưa phân lớp), trạng thái học tập, giới tính; lọc theo tài khoản hệ thống (có/chưa có tài khoản, đang hoạt động/đã khóa, đã/chưa đặt mật khẩu, vai trò, tình trạng đăng nhập); lọc theo mức độ đầy đủ hồ sơ (có/thiếu SĐT, có/thiếu email, có/thiếu CMND/CCCD); lọc theo tình trạng liên kết từng cổng ngoài (đã kết nối / đang lỗi / chưa liên kết cho QLDTTX, S-Link, LMS) và trạng thái Telegram; lọc theo dữ liệu học tập/thi cử (có/không có lịch thi đợt hiện tại, có/chưa có bảng điểm). Quản trị viên cũng có thể sắp xếp kết quả theo nhiều tiêu chí khác nhau.

**Why this priority**: Khi dữ liệu toàn hệ thống lớn và hiển thị nhiều chiều thông tin, bộ lọc đa chiều và sắp xếp là công cụ thiết yếu giúp quản trị viên tìm ra đúng đối tượng cần hỗ trợ hoặc xử lý trong vài giây.

**Independent Test**: Có thể kiểm chứng độc lập bằng cách áp dụng từng bộ lọc đơn lẻ và kết hợp từ 3 bộ lọc trở lên (ví dụ: Lớp cụ thể + Đang học + Thiếu SĐT + Đã có tài khoản), kiểm tra danh sách trả về và số lượng khớp bộ lọc, đổi tiêu chí sắp xếp, sau đó bấm "Xóa tất cả bộ lọc" để xác nhận danh sách trở về trạng thái ban đầu.

**Acceptance Scenarios**:

1. **Given** quản trị viên nhập từ khóa vào ô tìm kiếm (mã SV, họ tên, số điện thoại, email, số CMND/CCCD, mã lớp hoặc ghi chú), **When** hệ thống thực hiện tìm kiếm, **Then** bảng hiển thị đúng các sinh viên khớp với bất kỳ trường nào nêu trên kèm tổng số kết quả khớp.
2. **Given** quản trị viên chọn kết hợp nhiều tiêu chí lọc (ví dụ: trạng thái học tập "Đang học", trạng thái tài khoản "Đã có tài khoản", liên kết QLDTTX "Đang lỗi", thông tin liên hệ "Thiếu SĐT"), **When** bộ lọc được áp dụng, **Then** hệ thống chỉ trả về các sinh viên thỏa mãn đồng thời tất cả điều kiện, hiển thị các nhãn bộ lọc đang hoạt động và cho phép gỡ từng nhãn hoặc xóa toàn bộ bộ lọc bằng một lần bấm.
3. **Given** danh sách sinh viên đang hiển thị, **When** quản trị viên thay đổi tiêu chí sắp xếp (theo mã SV, tên, lớp, lần đăng nhập gần nhất, GPA tích lũy, hoặc thời điểm tạo hồ sơ theo chiều tăng/giảm), **Then** danh sách được sắp xếp lại nhất quán trên toàn bộ kết quả lọc (không chỉ sắp xếp cục bộ trong một trang).

---

### User Story 4 - Bộ thao tác quản trị sinh viên và tài khoản trực tiếp (Priority: P2)

Từ từng dòng sinh viên hoặc từ khung chi tiết 360°, quản trị viên có thể thực hiện trực tiếp toàn bộ nghiệp vụ quản trị sinh viên và tài khoản mà không phải chuyển sang nhiều màn hình rời rạc: thêm mới hồ sơ sinh viên, chỉnh sửa thông tin hồ sơ, chuyển lớp, thay đổi trạng thái học tập, tạo tài khoản/đặt lại mật khẩu, khóa hoặc mở khóa tài khoản, phân quyền vai trò (Sinh viên, Lớp trưởng, Quản trị viên), đăng nhập giả lập vào tài khoản sinh viên, xem nhanh lịch thi cá nhân, kích hoạt đồng bộ lại dữ liệu cổng trường cho sinh viên đã liên kết, và xóa vĩnh viễn hồ sơ sinh viên (với cơ chế bảo vệ an toàn chặt chẽ). Mọi thay đổi đều có phản hồi rõ ràng và được ghi nhận vào nhật ký hoạt động hệ thống.

**Why this priority**: Biến màn hình từ công cụ chỉ xem sang trung tâm vận hành sinh viên toàn diện cho quản trị viên, giảm mạnh thời gian thao tác khi xử lý yêu cầu hỗ trợ tài khoản, cập nhật hồ sơ, dọn dẹp dữ liệu nhập nhầm hoặc khắc phục lỗi đồng bộ.

**Independent Test**: Có thể kiểm chứng độc lập bằng cách thực hiện lần lượt các thao tác quản trị trên sinh viên kiểm thử (tạo mới, chỉnh sửa thông tin liên hệ, khóa rồi mở khóa tài khoản, đổi vai trò, đặt lại mật khẩu, đăng nhập giả lập, thử xóa sinh viên có dữ liệu liên quan để kiểm tra cảnh báo/chặn và xóa sinh viên kiểm thử hợp lệ kèm xác nhận nhập Mã SV), xác nhận dữ liệu thay đổi bền vững, danh sách cùng thống kê cập nhật ngay và mọi thao tác đều có bản ghi trong nhật ký hoạt động.

**Acceptance Scenarios**:

1. **Given** quản trị viên chọn thêm mới hoặc chỉnh sửa một sinh viên, **When** quản trị viên nhập/cập nhật các trường hồ sơ (mã SV khi tạo mới, họ tên, giới tính, ngày sinh, nơi sinh, quốc tịch, CMND/CCCD, lớp, trạng thái học tập, SĐT, email 1/2, ghi chú) và lưu, **Then** hệ thống xác thực tính duy nhất của mã SV và tính hợp lệ cơ bản của thông tin liên hệ, lưu thay đổi, cập nhật ngay bảng danh sách cùng số liệu thống kê và ghi nhận nhật ký hoạt động.
2. **Given** một sinh viên đã có tài khoản hệ thống đang hoạt động, **When** quản trị viên chọn khóa tài khoản và xác nhận, **Then** tài khoản chuyển sang trạng thái bị khóa (không thể đăng nhập mới), giao diện cập nhật trạng thái ngay lập tức và hành động được lưu vào nhật ký hoạt động.
3. **Given** quản trị viên muốn phân quyền hoặc đặt lại mật khẩu cho sinh viên, **When** quản trị viên thay đổi vai trò hoặc đặt lại mật khẩu (hoặc tạo tài khoản mới nếu sinh viên chưa có tài khoản), **Then** quyền hạn/mật khẩu mới có hiệu lực ngay, đồng thời hệ thống ngăn không cho quản trị viên tự khóa hoặc tự gỡ quyền quản trị của chính tài khoản đang đăng nhập.
4. **Given** một sinh viên đã liên kết tài khoản cổng trường, **When** quản trị viên nhấn kích hoạt đồng bộ dữ liệu cho sinh viên đó, chọn các mục cần đồng bộ trong hộp thoại (Hồ sơ QLHT, Thời khóa biểu, Bảng điểm, LMS — mặc định tích sẵn theo các cổng đã liên kết) và xác nhận chạy, **Then** hệ thống thực thi đồng bộ trực tiếp từng mục đã chọn cho sinh viên đó, hiển thị kết quả thành công hoặc nguyên nhân lỗi chi tiết theo từng mục ngay trên hộp thoại và cập nhật lại dữ liệu hiển thị.
5. **Given** quản trị viên chọn xóa vĩnh viễn một hồ sơ sinh viên, **When** hộp thoại xác nhận mở ra, **Then** hệ thống hiển thị tóm tắt các dữ liệu liên quan của sinh viên đó (tài khoản, lịch thi, phân công hỗ trợ/đối soát, cổng ngoài liên kết), chặn xóa nếu sinh viên là chính tài khoản quản trị viên đang đăng nhập hoặc đang có dữ liệu thi cử/đối soát bị ràng buộc bảo vệ, và yêu cầu quản trị viên nhập chính xác Mã SV để xác nhận trước khi thực thi xóa vĩnh viễn và ghi nhật ký hoạt động.

---

### User Story 5 - Xuất dữ liệu báo cáo quản trị theo bộ lọc (Priority: P3)

Quản trị viên có thể xuất toàn bộ danh sách sinh viên đang khớp với bộ lọc hiện tại ra tệp Excel (`.xlsx`) với đầy đủ tất cả các trường thông tin quản trị (không phụ thuộc trạng thái ẩn/hiện cột trên bảng, bảo toàn số 0 đầu của SĐT/CMND/CCCD và không bao gồm mật khẩu) để phục vụ đối soát, báo cáo hoặc liên hệ ngoài hệ thống.

**Why this priority**: Tiết kiệm thời gian lớn khi quản trị viên cần trích xuất danh sách phục vụ công tác điều phối toàn trường, kiểm tra dữ liệu thiếu liên hệ hoặc gửi báo cáo theo lớp/nhóm đối tượng cụ thể.

**Independent Test**: Có thể kiểm chứng độc lập bằng cách áp dụng một tổ hợp bộ lọc bất kỳ (ví dụ lọc theo một lớp hoặc nhóm "Thiếu SĐT"), bấm xuất tệp bảng tính, mở tệp xuất ra và xác nhận tệp chứa đầy đủ toàn bộ sinh viên khớp bộ lọc (kể cả khi vượt quá một trang hiển thị) với thông tin chính xác, có cấu trúc cột rõ ràng và không chứa dữ liệu mật khẩu.

**Acceptance Scenarios**:

1. **Given** quản trị viên đang áp dụng một bộ lọc trả về nhiều hơn một trang kết quả (kể cả khi đang ẩn bớt một số cột trên giao diện bảng), **When** quản trị viên bấm xuất dữ liệu theo bộ lọc hiện tại, **Then** hệ thống xuất tệp Excel (`.xlsx`) chứa toàn bộ các sinh viên khớp bộ lọc (không bị cắt ở trang hiện tại) với đầy đủ toàn bộ các cột thông tin quản trị, bảo toàn số 0 đầu cho SĐT/CMND/CCCD, hiển thị đúng tiếng Việt có dấu và tên tệp rõ ràng có dấu thời gian.
2. **Given** quản trị viên không áp dụng bộ lọc nào và bấm xuất dữ liệu, **When** quá trình xuất hoàn tất, **Then** tệp bảng tính bao gồm toàn bộ danh sách sinh viên trên hệ thống theo thứ tự sắp xếp đang chọn và hoàn toàn không chứa thông tin mật khẩu hay mã bí mật truy cập cổng ngoài.

---

### Edge Cases

- **Người dùng không phải Quản trị viên truy cập trực tiếp**: Sinh viên, lớp trưởng hoặc khách chưa đăng nhập không thấy mục điều hướng này và nếu truy cập trực tiếp đường dẫn sẽ bị từ chối quyền truy cập và chuyển hướng an toàn.
- **Tự khóa, tự tước quyền quản trị hoặc tự xóa chính mình**: Hệ thống chặn mọi thao tác khóa tài khoản, gỡ vai trò Quản trị viên hoặc xóa vĩnh viễn trên chính tài khoản đang đăng nhập và hiển thị cảnh báo an toàn rõ ràng.
- **Xóa vĩnh viễn sinh viên đang có dữ liệu liên quan**: Khi quản trị viên chọn xóa một sinh viên đang có bản ghi lịch thi hoặc dữ liệu phân công/đối soát phong bì, hệ thống cảnh báo chi tiết số lượng bản ghi bị ảnh hưởng và chặn thao tác xóa vĩnh viễn (khuyến nghị đổi trạng thái sang "Nghỉ học" hoặc khóa tài khoản thay thế) để bảo toàn tính toàn vẹn dữ liệu lịch sử chung. Ngược lại, nếu sinh viên không có lịch thi và không có dữ liệu phân công/đối soát phong bì nhưng có tài khoản đăng nhập hoặc dữ liệu cá nhân đi kèm (cổng ngoài, Telegram, bảng điểm, TKB, LMS), hệ thống liệt kê rõ từng mục sẽ bị xóa theo và thực hiện xóa đồng bộ sau khi quản trị viên nhập chính xác Mã SV xác nhận.
- **Sinh viên chưa có tài khoản hệ thống**: Các chỉ báo tài khoản hiển thị rõ "Chưa có tài khoản"; các thao tác chỉ hợp lệ khi đã có tài khoản (khóa/mở khóa, đăng nhập giả lập, phân quyền) được vô hiệu hóa kèm chú thích rõ ràng, trong khi vẫn cho phép tạo tài khoản / cấp mật khẩu mới.
- **Sinh viên có nhiều vai trò kết hợp hoặc nhiều cổng ngoài với trạng thái trái ngược**: Ví dụ sinh viên vừa có vai trò Lớp trưởng vừa là Quản trị viên, hoặc QLDTTX đang kết nối bình thường nhưng LMS bị lỗi — hệ thống hiển thị đầy đủ từng vai trò và trạng thái từng cổng độc lập, và các bộ lọc/thống kê tính chính xác không bị mất nhóm.
- **Dữ liệu hồ sơ không đầy đủ hoặc chưa đồng bộ**: Sinh viên chưa có lớp quản lý, thiếu ngày sinh, thiếu SĐT/email/CCCD, hoặc chưa từng đồng bộ điểm/LMS/TKB vẫn hiển thị sạch sẽ với ký hiệu trống nhất quán và khớp chính xác với các bộ lọc "Thiếu thông tin".
- **Bộ lọc kết hợp không có kết quả**: Hiển thị trạng thái không tìm thấy sinh viên phù hợp kèm nút "Xóa tất cả bộ lọc", đồng thời giữ nguyên thống kê tổng quan toàn hệ thống để quản trị viên biết ngữ cảnh tổng thể.
- **Quy mô dữ liệu lớn (nhiều nghìn sinh viên)**: Hệ thống phân trang ổn định, cho phép chọn số dòng mỗi trang linh hoạt, giữ đúng thứ tự sắp xếp xuyên suốt các trang, và bảo đảm thống kê tổng quan phản ánh toàn bộ tập dữ liệu hệ thống chứ không chỉ trang hiện tại.
- **Chỉnh sửa hoặc tạo mới bị trùng mã sinh viên / sai định dạng liên hệ**: Hệ thống kiểm tra tính duy nhất của mã sinh viên và tính hợp lệ cơ bản của SĐT/email trước khi lưu, báo lỗi cụ thể theo từng trường mà không làm mất dữ liệu đang nhập.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Hệ thống PHẢI bổ sung một mục điều hướng và màn hình **Quản Lý Toàn Bộ Sinh Viên** chuyên biệt nằm trong khu vực **Quản Trị Viên**, chỉ hiển thị và chỉ cho phép người dùng có quyền quản trị viên truy cập.
- **FR-002**: Hệ thống PHẢI giữ nguyên màn hình **Toàn Bộ Sinh Viên** hiện có trong khu vực **Sinh Viên & Tra Cứu** (không làm thay đổi chức năng hay thói quen sử dụng hiện tại của màn hình đó) và vận hành màn hình Quản Lý Toàn Bộ Sinh Viên trong khu vực **Quản Trị Viên** song song như một trung tâm quản trị chuyên sâu hơn.
- **FR-003**: Màn hình Quản Trị Viên PHẢI hiển thị khu vực **Thống kê tổng quan** mặc định tính trên toàn bộ dữ liệu hệ thống (độc lập với phân trang hiện tại), đồng thời cung cấp nút chuyển đổi nhanh sang chế độ **Theo bộ lọc hiện tại** khi có bộ lọc đang bật, bao gồm tối thiểu các nhóm chỉ số sau:
  - **Tổng quan sinh viên & học vụ**: Tổng số sinh viên, số lượng theo từng trạng thái học tập (Đang học, Bảo lưu, Nghỉ học, Chuyển lớp), phân bổ giới tính (Nam/Nữ/Khác), tổng số lớp và số sinh viên chưa phân lớp.
  - **Tài khoản hệ thống**: Số sinh viên đã có tài khoản vs chưa có tài khoản, tài khoản đang hoạt động vs bị khóa, tài khoản đã đặt mật khẩu vs chưa đặt mật khẩu, phân bổ theo vai trò (Quản trị viên, Lớp trưởng, Sinh viên), số tài khoản đã từng đăng nhập vs chưa từng đăng nhập, và số tài khoản hoạt động gần đây (ví dụ trong 7 ngày / 30 ngày gần nhất).
  - **Độ đầy đủ hồ sơ & liên hệ**: Số lượng và tỷ lệ sinh viên có SĐT vs thiếu SĐT, có Email vs thiếu Email, có CMND/CCCD vs thiếu CMND/CCCD.
  - **Tích hợp cổng trường & Thông báo**: Số sinh viên đã liên kết thành công và số đang gặp lỗi cho từng cổng (QLDTTX/QLHT, S-Link, LMS), cùng số sinh viên đã bật thông báo Telegram.
  - **Dữ liệu học tập & Thi cử**: Số sinh viên có dữ liệu bảng điểm, số sinh viên có dữ liệu LMS, và số sinh viên có lịch thi trong đợt thi hiện tại.
- **FR-004**: Các thẻ/chỉ số thống kê chính trên bảng điều khiển PHẢI hỗ trợ tương tác nhấn trực tiếp để lọc nhanh danh sách sinh viên theo nhóm tương ứng và hiển thị trạng thái đang được kích hoạt.
- **FR-005**: Bảng danh sách sinh viên của Quản trị viên PHẢI hỗ trợ hiển thị đầy đủ các nhóm thông tin chi tiết cho từng sinh viên:
  - Định danh & cá nhân: Mã SV, Họ tên đầy đủ, Giới tính, Ngày sinh, Nơi sinh, Quốc tịch, Số CMND/CCCD (hiển thị trực tiếp đầy đủ không che bớt cho Quản trị viên), Ghi chú, Ngày tạo và cập nhật hồ sơ.
  - Học vụ: Lớp quản lý (có thể nhấn xem nhanh lớp), Trạng thái học tập.
  - Liên hệ: Số điện thoại, Email chính, Email phụ.
  - Tài khoản hệ thống: Trạng thái có/chưa có tài khoản, Trạng thái hoạt động/bị khóa, Trạng thái mật khẩu, Vai trò, Thời điểm đăng nhập gần nhất.
  - Cổng trường & Thông báo: Trạng thái liên kết và thời điểm đồng bộ gần nhất của từng cổng (QLDTTX, S-Link, LMS), trạng thái cấu hình Telegram (bật/tắt/chưa cấu hình).
  - Học tập & Thi cử: GPA tích lũy (hệ 4 và hệ 10), số tín chỉ tích lũy, xếp loại học lực, tiến độ LMS (số môn hoàn thành / tổng số môn, hoạt động còn lại), số môn đã đăng ký học kỳ, số môn thi trong đợt thi hiện tại.
- **FR-006**: Màn hình PHẢI cho phép quản trị viên chuyển đổi nhanh theo các nhóm cột cài sẵn (ví dụ: Tổng hợp, Hồ sơ & Liên hệ, Tài khoản & Bảo mật, Cổng trường & Telegram, Học tập & Thi cử) cũng như tùy chọn ẩn/hiện từng cột cụ thể và lưu giữ lựa chọn hiển thị trong phiên làm việc.
- **FR-007**: Màn hình PHẢI cung cấp khung **Xem chi tiết sinh viên toàn diện (Hồ sơ 360°)** khi quản trị viên chọn một sinh viên, hiển thị đầy đủ mọi thông tin hồ sơ, liên hệ, tài khoản, chi tiết kết nối và thông báo lỗi của từng cổng ngoài, cấu hình Telegram, tóm tắt kết quả học tập/LMS/lịch thi và danh sách các hoạt động gần đây nhất của sinh viên đó.
- **FR-008**: Hệ thống PHẢI hỗ trợ tìm kiếm đa trường không phân biệt chữ hoa/thường theo: Mã SV, Họ tên, Số điện thoại, Email chính, Email phụ, Số CMND/CCCD, Mã lớp và Ghi chú.
- **FR-009**: Hệ thống PHẢI hỗ trợ kết hợp đồng thời nhiều bộ lọc nâng cao gồm:
  - Lớp quản lý (bao gồm tùy chọn lọc nhóm "Chưa phân lớp").
  - Trạng thái học tập (Đang học, Bảo lưu, Nghỉ học, Chuyển lớp).
  - Giới tính (Nam, Nữ, Chưa rõ).
  - Tài khoản hệ thống: Tình trạng tài khoản (Đã có / Chưa có), Trạng thái hoạt động (Đang hoạt động / Bị khóa), Trạng thái mật khẩu (Đã đặt / Chưa đặt), Vai trò (Quản trị viên, Lớp trưởng, Sinh viên), Tình trạng đăng nhập (Đã từng đăng nhập / Chưa từng đăng nhập / Hoạt động trong 7 ngày / Hoạt động trong 30 ngày).
  - Độ đầy đủ liên hệ & định danh: Có/Thiếu SĐT, Có/Thiếu Email, Có/Thiếu CMND/CCCD.
  - Liên kết cổng trường & Telegram: Trạng thái từng cổng QLDTTX, S-Link, LMS (Đã kết nối / Đang lỗi / Chưa liên kết) và trạng thái Telegram (Đang bật / Đã tắt / Chưa cấu hình).
  - Học tập & Thi cử: Có/Không có lịch thi trong đợt hiện tại, Có/Chưa có dữ liệu bảng điểm.
- **FR-010**: Hệ thống PHẢI hiển thị rõ các bộ lọc đang được áp dụng, số lượng sinh viên khớp bộ lọc so với tổng toàn hệ thống, hỗ trợ gỡ từng bộ lọc hoặc đặt lại tất cả bộ lọc trong một thao tác, đồng thời hỗ trợ sắp xếp theo nhiều tiêu chí (Mã SV, Tên, Lớp, Lần đăng nhập gần nhất, GPA tích lũy, Ngày tạo) và phân trang linh hoạt.
- **FR-011**: Màn hình PHẢI cung cấp đầy đủ bộ thao tác quản trị trên từng sinh viên gồm:
  - Thêm mới hồ sơ sinh viên thủ công.
  - Chỉnh sửa đầy đủ thông tin hồ sơ sinh viên (họ tên, giới tính, ngày sinh, nơi sinh, quốc tịch, CMND/CCCD, lớp quản lý, trạng thái học tập, SĐT, email chính, email phụ, ghi chú).
  - Chuyển lớp và thay đổi trạng thái học tập nhanh.
  - Tạo tài khoản hệ thống (khi chưa có) và đặt lại mật khẩu.
  - Khóa hoặc mở khóa tài khoản hệ thống.
  - Cập nhật phân quyền vai trò (Sinh viên, Lớp trưởng, Quản trị viên hoặc tổ hợp hợp lệ).
  - Đăng nhập giả lập vào tài khoản sinh viên (chỉ kích hoạt khi sinh viên đã có tài khoản).
  - Xem nhanh lịch thi cá nhân của sinh viên.
  - Kích hoạt đồng bộ lại dữ liệu cổng trường cho sinh viên (khi đã liên kết cổng ngoài): mở hộp thoại cho phép chọn cụ thể các mục cần đồng bộ (Hồ sơ QLHT, Thời khóa biểu, Bảng điểm QLDTTX/S-Link, LMS — mặc định chọn sẵn các mục thuộc cổng đã liên kết), chạy trực tiếp cho sinh viên đó và hiển thị kết quả thành công/lỗi chi tiết theo từng mục ngay trên giao diện.
  - Xóa vĩnh viễn hồ sơ sinh viên (tuân thủ cơ chế bảo vệ an toàn tại FR-012).
- **FR-012**: Khi quản trị viên thực hiện **xóa vĩnh viễn** một hồ sơ sinh viên, hệ thống PHẢI:
  - Hiển thị bản tóm tắt đầy đủ các dữ liệu liên quan hiện có của sinh viên (tài khoản hệ thống, lịch thi, dữ liệu phân công hỗ trợ/đối soát phong bì, tài khoản cổng ngoài liên kết, cấu hình Telegram và dữ liệu học tập cá nhân như bảng điểm/TKB/LMS).
  - Chặn xóa nếu sinh viên đó đang có dữ liệu lịch thi hoặc dữ liệu phân công/đối soát phong bì nhằm bảo toàn lịch sử nghiệp vụ chung (kèm hướng dẫn chuyển trạng thái sang "Nghỉ học" hoặc khóa tài khoản thay thế).
  - Chặn tuyệt đối quản trị viên xóa chính tài khoản của bản thân.
  - Yêu cầu quản trị viên nhập lại chính xác **Mã SV** làm bước xác nhận cuối cùng; khi đạt điều kiện, tự động xóa đồng bộ hồ sơ sinh viên cùng tài khoản đăng nhập và toàn bộ dữ liệu cá nhân đi kèm (cổng ngoài, Telegram, bảng điểm, TKB, LMS) trong một thao tác nhất quán.
- **FR-013**: Hệ thống PHẢI áp dụng các quy tắc bảo vệ an toàn cho mọi thao tác tài khoản và phân quyền: yêu cầu xác nhận rõ ràng trước khi khóa tài khoản hoặc thay đổi vai trò quản trị, và tuyệt đối ngăn quản trị viên tự khóa tài khoản hoặc tự tước vai trò quản trị của chính mình.
- **FR-014**: Mọi thao tác làm thay đổi dữ liệu sinh viên, tài khoản, phân quyền, xóa hồ sơ hoặc đăng nhập giả lập thực hiện từ màn hình này PHẢI được ghi nhận đầy đủ vào nhật ký hoạt động hệ thống (ai thực hiện, thao tác gì, đối tượng nào, thời điểm thực hiện và tóm tắt nội dung thay đổi).
- **FR-015**: Quản trị viên PHẢI có thể xuất toàn bộ danh sách sinh viên khớp với bộ lọc hiện tại ra tệp Excel (`.xlsx`) chứa đầy đủ tất cả các cột thông tin quản trị (không phụ thuộc vào trạng thái ẩn/hiện cột trên bảng), không bị giới hạn ở số dòng của một trang hiển thị, bảo toàn định dạng văn bản cho SĐT và số CMND/CCCD (không mất số 0 đầu), hiển thị chuẩn tiếng Việt có dấu, và tuyệt đối không bao gồm mật khẩu hay mã bí mật truy cập cổng ngoài.
- **FR-016**: Giao diện màn hình PHẢI hoạt động mạch lạc trên cả màn hình máy tính (bảng dữ liệu chi tiết có thanh cuộn ngang mượt và cố định cột định danh sinh viên khi cuộn) lẫn thiết bị màn hình nhỏ (bố cục thẻ mở rộng và ngăn bộ lọc gọn gàng).

### Key Entities *(include if feature involves data)*

- **Hồ sơ sinh viên (Student Profile)**: Thông tin học vụ, định danh và liên hệ cốt lõi của từng sinh viên (mã SV, họ tên, giới tính, ngày sinh, nơi sinh, quốc tịch, số CMND/CCCD, lớp quản lý, trạng thái học tập, SĐT, email chính, email phụ, ghi chú, thời điểm tạo/cập nhật).
- **Tài khoản hệ thống (System User Account)**: Tài khoản đăng nhập gắn 1-1 với sinh viên (tình trạng tồn tại tài khoản, trạng thái hoạt động/khóa, trạng thái mật khẩu, danh sách vai trò, lần đăng nhập gần nhất).
- **Tài khoản cổng trường liên kết (Linked External Portal Account)**: Kết nối từ tài khoản sinh viên tới từng hệ thống đào tạo bên ngoài (QLDTTX/QLHT, PTIT S-Link, LMS PTTC1), kèm trạng thái kết nối, thời điểm đồng bộ gần nhất và thông báo lỗi nếu có.
- **Cấu hình thông báo Telegram (Telegram Notification Config)**: Trạng thái thiết lập và bật/tắt nhận thông báo qua Telegram của sinh viên, kèm trạng thái kiểm thử gần nhất.
- **Tóm tắt học tập & Thi cử (Academic & Exam Summary)**: Dữ liệu tổng hợp nhanh của sinh viên gồm GPA tích lũy, tín chỉ tích lũy, xếp loại học lực, tiến độ khóa học LMS, số môn đã đăng ký học kỳ và số môn thi trong đợt thi hiện tại.
- **Chỉ số thống kê quản trị (Admin Student Statistics)**: Tập số liệu tổng hợp theo thời gian thực trên toàn hệ thống về quy mô sinh viên, tình trạng tài khoản, độ đầy đủ hồ sơ liên hệ, trạng thái liên kết cổng ngoài, Telegram và độ phủ dữ liệu học tập.
- **Bản ghi nhật ký hoạt động (Activity Log Entry)**: Dấu vết kiểm toán ghi lại mọi thao tác quản trị thực hiện trên hồ sơ hoặc tài khoản sinh viên, đồng thời hiển thị lịch sử hoạt động gần đây trong khung hồ sơ 360°.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Quản trị viên có thể xem toàn bộ các nhóm thống kê chính (sinh viên, tài khoản, độ đầy đủ liên hệ, kết nối cổng trường, Telegram) và danh sách chi tiết trang đầu tiên trong vòng dưới 3 giây khi mở màn hình với quy mô hàng nghìn hồ sơ sinh viên.
- **SC-002**: Quản trị viên có thể xác định chính xác một nhóm sinh viên cụ thể bằng tổ hợp ít nhất 3 tiêu chí lọc (ví dụ: lớp + thiếu SĐT + đã có tài khoản) hoặc bấm trực tiếp vào thẻ thống kê trong vòng dưới 15 giây thao tác.
- **SC-003**: 100% số liệu thống kê hiển thị trên bảng điều khiển khớp chính xác với toàn bộ tập dữ liệu sinh viên hiện có trong hệ thống và cập nhật ngay sau mỗi thao tác thêm, sửa, xóa hoặc đổi trạng thái tài khoản của quản trị viên.
- **SC-004**: 100% thao tác quản trị làm thay đổi hồ sơ, tài khoản, phân quyền hoặc xóa sinh viên đều được ghi vết vào nhật ký hoạt động; 0% trường hợp quản trị viên có thể tự khóa, tự gỡ quyền quản trị hoặc tự xóa chính mình; và 0% trường hợp xóa nhầm sinh viên đang có dữ liệu thi cử hoặc đối soát liên quan mà không qua kiểm tra bảo vệ.
- **SC-005**: 100% lượt truy cập trái phép từ người dùng không có quyền quản trị viên đều bị từ chối và không làm lộ bất kỳ thông tin nhạy cảm nào (SĐT, email, CMND/CCCD, trạng thái tài khoản, lỗi cổng ngoài).
- **SC-006**: Quản trị viên hoàn tất một tác vụ quản trị phổ biến (tìm sinh viên, kiểm tra tình trạng tài khoản/kết nối cổng trường, xử lý cập nhật hoặc xuất danh sách theo bộ lọc) ngay trên một màn hình duy nhất mà không cần chuyển qua màn hình khác, đạt tỷ lệ hoàn thành ngay lần đầu trên 95%.

## Assumptions

- Màn hình "Toàn Bộ Sinh Viên" hiện có trong mục "Sinh Viên & Tra Cứu" được giữ nguyên hoạt động như hiện tại; màn hình mới trong mục "Quản Trị Viên" là màn hình quản trị chuyên sâu độc lập chạy song song.
- Tính năng chọn nhiều dòng để thực hiện thao tác hàng loạt (bulk actions) nằm ngoài phạm vi phiên bản đầu tiên này; phiên bản này tập trung vào thao tác chuyên sâu trên từng sinh viên và xuất toàn bộ danh sách khớp bộ lọc.
- Hệ thống tiếp tục sử dụng cơ chế xác thực và phân quyền Quản trị viên hiện có; các vai trò chuẩn gồm Sinh viên, Lớp trưởng và Quản trị viên (một tài khoản có thể mang đồng thời nhiều vai trò như Quản trị viên kiêm Lớp trưởng).
- Dữ liệu học tập (bảng điểm QLDTTX/S-Link, tiến độ LMS, môn học đã đăng ký) hiển thị trên màn hình này dựa trên dữ liệu đã được đồng bộ gần nhất lưu trong hệ thống; nếu sinh viên có cả bảng điểm QLDTTX và S-Link, ưu tiên hiển thị nguồn có dữ liệu cập nhật gần nhất hoặc hiển thị rõ nguồn trong khung chi tiết 360°.
- Số lượng môn thi của từng sinh viên được tính theo đợt thi đang hoạt động mặc định (hoặc đợt thi đang được chọn trên ngữ cảnh toàn hệ thống nếu có).
- Khi quản trị viên xuất dữ liệu ra tệp bảng tính, hệ thống xuất toàn bộ các dòng thỏa mãn bộ lọc hiện tại nhằm phục vụ báo cáo đầy đủ; các trường nhạy cảm như mật khẩu tài khoản hoặc mã bí mật truy cập cổng ngoài tuyệt đối KHÔNG bao giờ được hiển thị hay xuất ra tệp.
- Thông tin hiển thị trên màn hình Quản Trị Viên chỉ phục vụ vận hành nội bộ của đội ngũ quản trị; quyền xem dữ liệu của sinh viên và lớp trưởng ở các màn hình khác không bị mở rộng ngoài phạm vi cho phép.
