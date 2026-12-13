# Feature Specification: Loại Bỏ Hoàn Toàn Tính Năng Sao Lưu Dữ Liệu

**Feature Branch**: `001-remove-data-backup`

**Created**: 2026-12-13

**Status**: Draft

**Input**: User description: "đang có tính năng backup dữ liệu, hãy thức hiện xoá tính năng đó và tất cả những thứ liên quan"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Gỡ bỏ giao diện và toàn bộ thao tác Sao lưu & Phục hồi Dữ liệu (Priority: P1)

Quản trị viên đăng nhập vào hệ thống quản trị và không còn thấy hoặc truy cập được tính năng Sao lưu & Phục hồi Dữ liệu ở bất kỳ vị trí nào trên giao diện điều hướng, bảng điều khiển hay màn hình chức năng. Mọi khả năng tạo bản sao lưu trên máy chủ, xuất dữ liệu, tải xuống tệp sao lưu, xóa tệp sao lưu và phục hồi dữ liệu từ tệp bên ngoài hoặc từ máy chủ đều bị loại bỏ hoàn toàn.

**Why this priority**: Đây là bề mặt chính của tính năng sao lưu mà quản trị viên tương tác trực tiếp và cũng là bề mặt chứa các thao tác nhạy cảm nhất (xuất và ghi đè toàn bộ dữ liệu). Gỡ bỏ phần này trước đảm bảo người dùng không còn khả năng kích hoạt hay truy cập tính năng sao lưu.

**Independent Test**: Có thể kiểm chứng độc lập bằng cách đăng nhập với tài khoản quản trị viên, kiểm tra thanh điều hướng bên trái, bảng điều khiển trung tâm quản trị, thử mở liên kết/trạng thái màn hình sao lưu cũ và xác nhận không còn mục sao lưu nào hiển thị cũng như mọi yêu cầu thực hiện thao tác sao lưu hoặc phục hồi đều bị từ chối.

**Acceptance Scenarios**:

1. **Given** quản trị viên đã đăng nhập vào hệ thống, **When** xem thanh điều hướng quản trị và thẻ Trung Tâm Quản Trị Hệ Thống trên bảng điều khiển, **Then** không còn hiển thị mục "Sao Lưu Dữ Liệu DB" hay lối tắt "Sao Lưu DB".
2. **Given** quản trị viên mở lại một liên kết cũ hoặc trạng thái tab đã lưu trước đó trỏ tới màn hình sao lưu dữ liệu, **When** ứng dụng tải trang, **Then** màn hình sao lưu không được hiển thị và hệ thống tự động đưa người dùng về màn hình mặc định hợp lệ mà không phát sinh lỗi giao diện.
3. **Given** một người dùng (kể cả quản trị viên) gửi yêu cầu trực tiếp tới các điểm xử lý sao lưu, xuất dữ liệu, tải xuống bản sao lưu, xóa bản sao lưu hoặc phục hồi dữ liệu trước đây, **When** hệ thống tiếp nhận yêu cầu, **Then** yêu cầu không được thực thi và trả về phản hồi từ chối hợp lệ do chức năng không còn tồn tại.

---

### User Story 2 - Ngừng sao lưu tự động định kỳ và loại bỏ phần sao lưu khỏi Quản trị Telegram (Priority: P1)

Hệ thống ngừng hoàn toàn lịch chạy sao lưu tự động hằng ngày và không còn gửi tệp sao lưu qua Telegram. Trong trung tâm quản trị Telegram của quản trị viên, mọi tùy chọn thiết lập lịch sao lưu tự động, gửi bản sao lưu tức thì và bật/tắt cảnh báo cho sự kiện sao lưu hoặc phục hồi dữ liệu đều bị gỡ bỏ; trong khi đó, cấu hình kênh thông báo quản trị cho các sự kiện vận hành không liên quan đến sao lưu (như đăng ký tài khoản mới và nhập đợt thi mới) vẫn hoạt động bình thường.

**Why this priority**: Tác vụ tự động chạy ngầm sẽ tiếp tục tiêu tốn tài nguyên, sinh tệp sao lưu và gửi tin nhắn định kỳ nếu không được gỡ bỏ song song với giao diện chính. Đồng thời cần bảo toàn nguyên vẹn luồng cảnh báo quản trị không liên quan đến sao lưu để không làm gián đoạn vận hành hằng ngày.

**Independent Test**: Có thể kiểm chứng độc lập bằng cách kiểm tra trung tâm quản trị Telegram ở mục thông báo quản trị để xác nhận không còn mục cấu hình lịch sao lưu, nút gửi sao lưu tức thì hay tùy chọn cảnh báo sao lưu/phục hồi; sau đó thực hiện kiểm tra kết nối kênh quản trị và kích hoạt một sự kiện quản trị không liên quan đến sao lưu (ví dụ đăng ký mới) để xác nhận thông báo vẫn gửi thành công, và xác nhận không có tệp sao lưu mới nào được tự động tạo ra khi đến khung giờ định kỳ.

**Acceptance Scenarios**:

1. **Given** hệ thống đang vận hành liên tục qua các chu kỳ quét tác vụ định kỳ, **When** đến khung giờ sao lưu tự động đã cấu hình trước đây, **Then** hệ thống không tạo bản sao lưu mới và không gửi tệp hay thông báo sao lưu nào qua Telegram.
2. **Given** quản trị viên mở khu vực Quản trị Bot Telegram, **When** xem danh sách tab con và nội dung tab thông báo quản trị, **Then** tiêu đề và nội dung chỉ phục vụ cấu hình thông báo quản trị chung; không còn phần lịch sao lưu tự động, không còn nút gửi bản sao lưu tức thì, và không còn các tùy chọn cảnh báo cho sự kiện sao lưu/xuất dữ liệu hay phục hồi dữ liệu.
3. **Given** quản trị viên đã cấu hình kênh nhận thông báo quản trị trên Telegram, **When** nhấn kiểm tra kết nối hoặc khi có sinh viên đăng ký tài khoản mới hoặc khi quản trị viên nhập đợt thi mới, **Then** tin nhắn kiểm tra và thông báo sự kiện vẫn được gửi thành công với nội dung không còn đề cập đến sao lưu hay phục hồi dữ liệu.

---

### User Story 3 - Dọn dẹp nhật ký hoạt động, công cụ vận hành, cấu hình triển khai và tài liệu liên quan (Priority: P2)

Mọi thành phần phụ trợ gắn với tính năng sao lưu — bao gồm nhãn danh mục trong nhật ký hoạt động, công cụ chạy sao lưu thủ công dành cho vận hành, thiết lập lưu trữ bản sao lưu trong quy trình triển khai và các mục hướng dẫn sao lưu/phục hồi trong tài liệu dự án — đều được gỡ bỏ hoặc cập nhật nhất quán, đồng thời vẫn đảm bảo hệ thống vận hành ổn định và bảo toàn dữ liệu lịch sử đã có.

**Why this priority**: Giúp loại bỏ triệt để mã thừa, tài liệu sai lệch và các điểm tham chiếu mồ côi gây nhầm lẫn cho đội ngũ vận hành về sau, mà không ảnh hưởng tới các luồng nghiệp vụ cốt lõi.

**Independent Test**: Có thể kiểm chứng độc lập bằng cách kiểm tra danh mục lọc trong Nhật ký hoạt động, kiểm tra danh sách công cụ vận hành và tài liệu hướng dẫn, và thực hiện rà soát các chức năng cốt lõi khác của ứng dụng để xác nhận toàn bộ hoạt động ổn định, không còn lỗi tham chiếu đến tính năng sao lưu.

**Acceptance Scenarios**:

1. **Given** quản trị viên mở màn hình Nhật ký Hoạt động, **When** xem danh sách nhóm danh mục lọc và danh sách bản ghi, **Then** danh mục quản trị hệ thống không còn gắn nhãn "Sao Lưu", không còn sự kiện sao lưu/phục hồi mới nào được tạo, và các bản ghi nhật ký lịch sử cũ (nếu có từ trước) vẫn hiển thị an toàn mà không gây lỗi.
2. **Given** người vận hành kiểm tra bộ công cụ dòng lệnh và tài liệu hướng dẫn vận hành của dự án, **When** tìm kiếm các lệnh hoặc quy trình sao lưu tích hợp trong ứng dụng, **Then** công cụ sao lưu tích hợp không còn tồn tại và tài liệu hướng dẫn không còn mô tả tính năng sao lưu hoặc phục hồi trong giao diện web.
3. **Given** toàn bộ phần sao lưu đã bị gỡ bỏ, **When** quản trị viên, lớp trưởng và sinh viên sử dụng các tính năng còn lại (đợt thi, lịch thi, quản lý lớp, đồng bộ cổng trường, thông báo hệ thống, nhắc lịch Telegram), **Then** mọi tính năng hoạt động bình thường không phát sinh lỗi thiếu thành phần hay liên kết hỏng.

---

### Edge Cases

- **Truy cập từ dấu trang hoặc phiên trình duyệt cũ**: Khi người dùng mở lại trang với trạng thái tab quản trị cũ đang trỏ vào mục sao lưu đã xóa, hệ thống phải tự động chuyển về màn hình mặc định hợp lệ thay vì hiển thị màn hình trắng hoặc báo lỗi.
- **Cấu hình sao lưu cũ còn tồn tại trong dữ liệu cấu hình hệ thống**: Nếu hệ thống từng lưu cấu hình kênh thông báo quản trị nằm trong mục cấu hình sao lưu cũ mà chưa lưu riêng ở mục thông báo quản trị, hệ thống không được gặp lỗi khi đọc cấu hình; các chức năng quản trị khác vẫn đọc cấu hình an toàn.
- **Bản ghi nhật ký hoạt động lịch sử từ trước khi gỡ tính năng**: Các bản ghi hoạt động sao lưu hoặc phục hồi từng được ghi nhận trước thời điểm gỡ bỏ vẫn có thể tồn tại trong kho lưu trữ lịch sử; màn hình Nhật ký Hoạt động phải hiển thị chúng một cách an toàn mà không bị treo hoặc lỗi hiển thị.
- **Tệp sao lưu cũ còn nằm trên ổ đĩa cục bộ hoặc máy chủ triển khai**: Việc gỡ bỏ tính năng khỏi ứng dụng không làm hỏng quá trình khởi động hay vận hành của ứng dụng dù thư mục chứa bản sao lưu cũ có còn tồn tại hay đã bị xóa thủ công.
- **Tác vụ tự động khác chạy song song**: Việc gỡ bỏ tác vụ sao lưu định kỳ không được làm gián đoạn các tác vụ định kỳ khác (như nhắc lịch thi, nhắc lịch học, đồng bộ dữ liệu ban đêm, làm mới phiên đăng nhập cổng trường, hay phục hồi hàng đợi bị kẹt).
- **Quy trình kiểm tra kết nối kênh quản trị Telegram**: Tin nhắn kiểm tra gửi tới kênh quản trị không còn liệt kê sao lưu hay phục hồi dữ liệu trong danh sách tính năng hỗ trợ.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Hệ thống PHẢI gỡ bỏ hoàn toàn mục điều hướng "Sao Lưu Dữ Liệu DB" khỏi thanh điều hướng quản trị và nút lối tắt "Sao Lưu DB" khỏi thẻ Trung Tâm Quản Trị Hệ Thống trên bảng điều khiển.
- **FR-002**: Hệ thống PHẢI gỡ bỏ hoàn toàn màn hình Quản lý Sao lưu & Phục hồi Dữ liệu cùng toàn bộ khả năng xem thống kê sao lưu, tạo bản sao lưu trên máy chủ, xuất bản sao lưu, tải xuống bản sao lưu, xóa bản sao lưu và phục hồi cơ sở dữ liệu.
- **FR-003**: Hệ thống PHẢI từ chối mọi yêu cầu truy cập trực tiếp đến các chức năng sao lưu, xuất dữ liệu sao lưu, tải xuống tệp sao lưu, xóa tệp sao lưu hoặc phục hồi cơ sở dữ liệu trước đây, không cho phép thực thi bất kỳ thao tác đọc/ghi dữ liệu sao lưu nào.
- **FR-004**: Hệ thống PHẢI xử lý an toàn trường hợp người dùng truy cập trạng thái điều hướng hoặc liên kết cũ trỏ tới màn hình sao lưu bằng cách chuyển hướng về màn hình hợp lệ mặc định mà không gây lỗi hiển thị.
- **FR-005**: Hệ thống PHẢI ngừng hoàn toàn cơ chế tự động sao lưu định kỳ hằng ngày và không còn tự động sinh hoặc gửi tệp sao lưu qua Telegram trong bất kỳ lịch trình chạy nền nào.
- **FR-006**: Hệ thống PHẢI gỡ bỏ toàn bộ thành phần cấu hình sao lưu trong khu vực Quản trị Bot Telegram, bao gồm: lịch sao lưu tự động, tùy chọn định dạng gửi tệp sao lưu, thao tác gửi bản sao lưu tức thì, hướng dẫn sao lưu qua Telegram, và các tùy chọn bật/tắt cảnh báo cho sự kiện sao lưu/xuất dữ liệu và phục hồi dữ liệu.
- **FR-007**: Hệ thống PHẢI duy trì hoạt động ổn định của cấu hình kênh nhận thông báo quản trị trên Telegram và các cảnh báo sự kiện không liên quan đến sao lưu (bao gồm thông báo khi có người đăng ký tài khoản mới và khi nhập đợt thi mới), đồng thời cập nhật tên tab, tiêu đề, mô tả và nội dung tin nhắn kiểm tra kết nối để không còn nhắc đến sao lưu hay phục hồi dữ liệu.
- **FR-008**: Hệ thống PHẢI gỡ bỏ các cơ chế phát thông báo quản trị chuyên biệt cho sự kiện sao lưu/xuất dữ liệu và sự kiện phục hồi dữ liệu.
- **FR-009**: Hệ thống PHẢI gỡ bỏ nhãn và các định nghĩa thao tác sao lưu/phục hồi mới trong hệ thống Nhật ký Hoạt động (cập nhật nhóm danh mục "Hệ Thống & Sao Lưu" thành nhóm quản trị hệ thống không gắn với sao lưu), đồng thời vẫn hiển thị an toàn mọi bản ghi nhật ký lịch sử đã lưu từ trước mà không gây lỗi.
- **FR-010**: Hệ thống PHẢI gỡ bỏ công cụ sao lưu dữ liệu thủ công dành cho vận hành, các cấu hình triển khai và hỗ trợ ngoại tuyến chỉ phục vụ riêng cho tính năng sao lưu, cũng như các mục hướng dẫn sử dụng tính năng sao lưu/phục hồi trong tài liệu vận hành.
- **FR-011**: Hệ thống PHẢI đảm bảo sau khi gỡ bỏ tính năng sao lưu và mọi thành phần liên quan, ứng dụng vẫn khởi chạy và vận hành ổn định đầy đủ mọi chức năng còn lại mà không phát sinh lỗi hay liên kết hỏng.

### Key Entities

- **Cấu hình Thông báo Quản trị (Admin Notification Configuration)**: Lưu thông tin kênh nhận tin của quản trị viên (đích nhận tin, chủ đề/nhóm con tùy chọn, bot gửi tin và các cờ bật/tắt cho các sự kiện vận hành không liên quan đến sao lưu như đăng ký tài khoản mới và nhập đợt thi mới). Trước đây từng dùng chung giao diện và có cơ chế kế thừa dự phòng từ cấu hình sao lưu; sau khi thay đổi chỉ quản lý thuần túy thông báo quản trị, không còn thuộc tính sao lưu hay phục hồi.
- **Bản ghi Nhật ký Hoạt động (Activity Log Entry)**: Lưu lịch sử các thao tác quan trọng trong hệ thống. Các bản ghi lịch sử cũ thuộc nhóm sao lưu/phục hồi trước thời điểm gỡ bỏ được giữ nguyên để đảm bảo tính toàn vẹn kiểm toán, không phát sinh thêm bản ghi sao lưu/phục hồi mới.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% điểm truy cập giao diện của tính năng sao lưu dữ liệu (thanh điều hướng quản trị, bảng điều khiển quản trị, màn hình sao lưu, và các mục sao lưu trong Quản trị Telegram) không còn xuất hiện đối với mọi vai trò người dùng.
- **SC-002**: 100% yêu cầu trực tiếp tới các thao tác sao lưu, tải bản sao lưu, xóa bản sao lưu hoặc phục hồi dữ liệu trước đây đều bị từ chối và không tạo ra hay thay đổi bất kỳ tệp sao lưu hoặc dữ liệu hệ thống nào.
- **SC-003**: Qua ít nhất một chu kỳ chạy tác vụ định kỳ đầy đủ (24 giờ), có 0 tệp sao lưu được tự động tạo ra và 0 tin nhắn sao lưu tự động được gửi tới Telegram.
- **SC-004**: 100% luồng thông báo quản trị không liên quan đến sao lưu (kiểm tra kết nối kênh quản trị, thông báo đăng ký tài khoản mới, thông báo nhập đợt thi mới) và các tác vụ định kỳ còn lại vẫn hoạt động thành công như trước khi thay đổi.
- **SC-005**: 0 lỗi hiển thị, lỗi điều hướng hoặc gián đoạn thao tác phát sinh khi quản trị viên và người dùng duyệt qua toàn bộ các màn hình quản trị, mở lại liên kết cũ trỏ đến màn hình sao lưu, hoặc xem lại các bản ghi lịch sử trong Nhật ký Hoạt động.

## Assumptions

- **Bảo toàn thông báo quản trị không liên quan đến sao lưu**: Tab quản trị Telegram hiện đang kết hợp cả cấu hình sao lưu lẫn cấu hình thông báo quản trị chung (đăng ký mới, nhập đợt thi mới). Mặc định giữ lại đầy đủ cấu hình và tính năng thông báo quản trị cho các sự kiện không liên quan đến sao lưu, chỉ gỡ bỏ phần sao lưu/phục hồi và đổi tên tab/nhãn cho phù hợp.
- **Bảo toàn dữ liệu lịch sử trong Nhật ký Hoạt động**: Các bản ghi nhật ký hoạt động cũ đã lưu từ trước trong cơ sở dữ liệu sẽ không bị xóa hàng loạt để đảm bảo tính toàn vẹn lịch sử kiểm toán; giao diện nhật ký chỉ cần hiển thị chúng an toàn theo dạng mặc định.
- **Các tệp sao lưu cũ đã tồn tại sẵn trên thiết bị lưu trữ**: Các tệp sao lưu dữ liệu đã được xuất sẵn trên máy tính cá nhân hoặc máy chủ từ trước (nằm ngoài phạm vi quản lý của ứng dụng) không bị tự động xóa phá hủy nhằm tránh mất dữ liệu ngoài ý muốn; quản trị viên có thể tự dọn dẹp thủ công nếu cần. Ứng dụng sẽ không còn tự tạo, đọc hoặc thiết lập không gian lưu trữ bản sao lưu nữa.
- **Công cụ di chuyển dữ liệu cũ từ hệ thống lưu trữ trước đây**: Nếu tồn tại công cụ di chuyển dữ liệu một lần cũ có phụ thuộc vào khả năng đọc bản sao lưu trước đây, công cụ đó sẽ được gỡ bỏ nếu không còn cần thiết hoặc tách độc lập để không ảnh hưởng đến sự ổn định của hệ thống; việc sao lưu định kỳ và phục hồi từ giao diện người dùng được xem là đã loại bỏ hoàn toàn.
- **Chiến lược sao lưu thay thế**: Việc sao lưu cơ sở dữ liệu (nếu cần trong tương lai) sẽ được thực hiện ở tầng hạ tầng vận hành bên ngoài ứng dụng web thay vì tích hợp trong ứng dụng.
