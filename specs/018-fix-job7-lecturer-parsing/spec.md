# Feature Specification: Sửa Lỗi Trích Xuất Mã Giảng Viên, Số Điện Thoại Và Làm Sạch Dữ Liệu Giảng Viên Từ Job 7

**Feature Branch**: `018-fix-job7-lecturer-parsing`

**Created**: 2026-12-31

**Status**: Draft

**Input**: User description: "đánh giá lại job 7 luồng lấy thông tin giảng viên, tôi chỉ thấy tên, không thấy mã giảng viên và sdt. Kiểm tra lại và tìm nguyên nhân trước, không sửa" → "/speckit-specify thực hiện sửa"

## Clarifications

### Session 2026-12-31

- Q: Hệ thống nên kích hoạt việc làm sạch các bản ghi giảng viên rác cũ (những dòng chưa bị Quản trị viên sửa tay đang lưu nhầm mã giảng viên vào cột Họ và tên) theo cách nào? → A: **Thêm nút riêng "Dọn bản ghi rác" cho Quản trị viên bấm thủ công** — hiển thị nút thao tác dành riêng cho Quản trị viên trên màn hình Danh Sách Giảng Viên để chủ động dọn các bản ghi rác cũ chưa bị sửa tay (có xác nhận và hiển thị số bản ghi đã dọn, ghi nhật ký hoạt động), không tự động xóa bản ghi cũ trong lúc chạy Job 7 hay Đồng bộ từ TKB đã lưu.
- Q: Hệ thống nên áp dụng quy tắc nào để phân biệt chuỗi mã giảng viên đơn lẻ (bị chặn lưu vào Họ và tên và bị gom vào diện "bản ghi rác" khi dọn dẹp) với họ tên giảng viên hợp lệ? → A: **Ưu tiên tách đúng theo cấu trúc định dạng (format) thay vì bó cứng mẫu mã** — trong định dạng hai dòng ghép mã + tên, dòng đầu tiên không chứa khoảng trắng được nhận diện là **Mã giảng viên** (chấp nhận mọi kiểu mã như `KVT100285`, `GV/N-20311`, `OANHNT`, `hungcq` hoặc các kiểu mã mới về sau) và dòng kế tiếp là **Họ và tên**; mọi chuỗi đơn không có khoảng trắng đứng độc lập (không kèm họ tên) không được lưu làm Họ và tên và thuộc diện bản ghi rác khi dọn dẹp (nếu trống mã, trống SĐT và chưa bị sửa tay).
- Q: Khi chạy **Job 7**, dòng thông báo kết quả của từng sinh viên trong hàng đợi có cần hiển thị thêm số liệu giảng viên đã ghi nhận bên cạnh số liệu sinh viên hiện tại không? → A: **Giữ nguyên dòng kết quả từng mục Job 7 như hiện tại** — không thêm số liệu giảng viên vào thông báo chi tiết của từng mục sinh viên (chỉ giữ số liệu sinh viên và điểm như cũ); chỉ hiển thị số liệu giảng viên ở tổng kết đợt chạy Job 7 và màn hình Danh Sách Giảng Viên.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Trích xuất chính xác đồng thời Mã giảng viên, Họ tên và Số điện thoại trong Job 7 (Priority: P1)

Khi **Job 7: SĐT & Email TKB** chạy (tự động định kỳ hoặc thủ công / quét lại toàn bộ) và nhận dữ liệu thời khóa biểu học kỳ từ cổng đào tạo từ xa — nơi thông tin giảng viên được ghép nhiều dòng gồm dòng **Mã giảng viên** phía trên và dòng **Họ và tên** phía dưới đi kèm một **Số điện thoại** tương ứng — hệ thống nhận diện đúng đây là **một giảng viên duy nhất**, tách chính xác **Mã giảng viên**, **Họ và tên** và **Số điện thoại** (đã chuẩn hóa sạch), rồi lưu hoặc cập nhật vào **Danh Sách Giảng Viên** mà không còn tách nhầm thành hai bản ghi riêng biệt hay đánh rơi số điện thoại.

**Why this priority**: Đây là nguyên nhân gốc trực tiếp khiến 100% giảng viên trong danh bạ hiện bị mất Mã giảng viên, mất Số điện thoại và bị nhân đôi thành các bản ghi rác chỉ chứa mã giảng viên. Khắc phục điểm này khôi phục ngay giá trị cốt lõi của tính năng Danh Sách Giảng Viên.

**Independent Test**: Có thể kiểm chứng độc lập bằng cách chạy xử lý trích xuất và lưu trữ trên tập dữ liệu thời khóa biểu học kỳ đại diện (bao gồm giảng viên có mã chữ-số, mã chữ viết tắt tài khoản, mã giảng viên thỉnh giảng có dấu gạch chéo/gạch nối, và giảng viên chỉ có họ tên không kèm mã); xác nhận mỗi giảng viên chỉ tạo đúng 1 bản ghi với đầy đủ Mã giảng viên, Họ và tên, Số điện thoại sạch và danh sách môn giảng dạy, đồng thời số lượng giảng viên phát hiện trong báo cáo Job 7 phản ánh đúng số người thực tế.

**Acceptance Scenarios**:

1. **Given** dữ liệu thời khóa biểu học kỳ trong Job 7 trả về thông tin giảng viên theo định dạng hai dòng gồm dòng mã giảng viên (ví dụ dạng chữ-số, chỉ gồm chữ, hoặc có dấu gạch chéo/gạch nối) ở trên và dòng họ tên đầy đủ ở dưới kèm một số điện thoại hợp lệ, **When** Job 7 xử lý bản ghi thời khóa biểu đó, **Then** hệ thống chỉ tạo hoặc cập nhật đúng **1 bản ghi giảng viên** có đầy đủ **Mã giảng viên** (viết hoa đồng nhất), **Họ và tên** và **Số điện thoại** đã chuẩn hóa.
2. **Given** một giảng viên đã tồn tại trong danh bạ từ trước ở trạng thái thiếu mã và thiếu số điện thoại (chỉ có Họ và tên), **When** đợt chạy Job 7 mới thu thập được đầy đủ Mã giảng viên và Số điện thoại của giảng viên đó, **Then** hệ thống tự động hợp nhất và điền bổ sung cả **Mã giảng viên** lẫn **Số điện thoại** vào đúng bản ghi hiện có mà không tạo dòng trùng lặp.
3. **Given** dữ liệu thời khóa biểu chứa nhiều giảng viên khác nhau trên cùng một môn/lịch học (mỗi giảng viên có thể kèm mã và số điện thoại riêng hoặc dùng chung định dạng ngăn cách nhiều người), **When** Job 7 trích xuất, **Then** từng giảng viên được ghép đúng cặp Mã giảng viên – Họ tên – Số điện thoại tương ứng mà không làm rơi số điện thoại hay biến mã giảng viên thành tên người.
4. **Given** một bản ghi thời khóa biểu chỉ có họ tên giảng viên và số điện thoại (không có mã giảng viên), **When** Job 7 xử lý bản ghi đó, **Then** hệ thống vẫn giữ trọn vẹn Họ và tên và Số điện thoại hợp lệ, hiển thị "Chưa có mã" ở cột mã giảng viên và không báo lỗi tiến trình Job 7.

---

### User Story 2 - Đồng bộ đầy đủ Mã giảng viên và Số điện thoại từ dữ liệu TKB đã lưu (Priority: P1)

Khi Quản trị viên sử dụng nút **Đồng bộ từ TKB đã lưu** trên màn hình **Danh Sách Giảng Viên**, hệ thống quét đầy đủ toàn bộ các nguồn dữ liệu thời khóa biểu và đăng ký môn học học kỳ đã được lưu sẵn trong hệ thống (bao gồm cả danh sách môn học theo từng học kỳ có sẵn mã giảng viên + số điện thoại lẫn lịch học chi tiết theo tuần và chuỗi mô tả thời khóa biểu không có dấu hai chấm sau nhãn giảng viên). Nhờ đó, Quản trị viên có thể phục hồi ngay lập tức Mã giảng viên và Số điện thoại cho các giảng viên hiện có trong vài giây mà không cần chờ chạy lại toàn bộ Job 7.

**Why this priority**: Hệ thống đã có sẵn dữ liệu thời khóa biểu và môn học các học kỳ trước được lưu trữ; việc khai thác đầy đủ các nguồn sẵn có giúp bổ sung ngay lập tức Mã giảng viên và Số điện thoại cho danh bạ mà không phát sinh tải lên cổng trường.

**Independent Test**: Có thể kiểm chứng độc lập bằng cách đăng nhập quyền Quản trị viên, bấm nút **Đồng bộ từ TKB đã lưu** trên màn hình **Danh Sách Giảng Viên** khi hệ thống đã có sẵn bản ghi thời khóa biểu tuần và bản ghi đăng ký môn học theo học kỳ; xác nhận danh sách giảng viên được cập nhật đầy đủ cả Mã giảng viên, Số điện thoại và Môn giảng dạy ngay lập tức mà không thực hiện yêu cầu ra cổng trường bên ngoài.

**Acceptance Scenarios**:

1. **Given** hệ thống đang lưu trữ dữ liệu môn học các học kỳ có kèm thông tin giảng viên (định dạng hai dòng mã + tên hoặc một dòng tên) và số điện thoại, **When** Quản trị viên bấm **Đồng bộ từ TKB đã lưu**, **Then** hệ thống đọc được toàn bộ các môn học theo học kỳ đã lưu và cập nhật chính xác Mã giảng viên, Họ tên, Số điện thoại và Môn giảng dạy vào danh bạ giảng viên.
2. **Given** hệ thống đang lưu trữ dữ liệu lịch học theo tuần (có mã giảng viên và họ tên nhưng không có số điện thoại) song song với dữ liệu môn học theo học kỳ (có số điện thoại), **When** Quản trị viên bấm **Đồng bộ từ TKB đã lưu**, **Then** hai nguồn dữ liệu được hợp nhất sạch sẽ vào cùng một hồ sơ giảng viên, giữ trọn vẹn cả Mã giảng viên lẫn Số điện thoại mà không ghi đè mất thông tin hợp lệ của nhau.
3. **Given** dữ liệu kết quả đăng ký môn học chỉ có chuỗi mô tả lịch học dạng có nhãn giảng viên không kèm dấu hai chấm (ví dụ ngăn cách bằng khoảng trắng và dấu phẩy trước ngày học), **When** hệ thống trích xuất giảng viên từ nguồn này, **Then** tên giảng viên được tách sạch sẽ, không dính phần ngày tháng hoặc phòng học phía sau.

---

### User Story 3 - Làm sạch thủ công bản ghi rác cũ và chống phát sinh bản ghi rác mới trong danh bạ (Priority: P2)

Trên màn hình **Danh Sách Giảng Viên**, Quản trị viên có một nút thao tác riêng **Dọn bản ghi rác** để chủ động kiểm tra và xóa bỏ các bản ghi rác đã bị sinh ra từ lỗi phân tách trước đó (những bản ghi chưa bị chỉnh sửa thủ công có trường **Họ và tên** thực chất chỉ là **Mã giảng viên**, trống cột mã và trống SĐT). Quá trình đồng bộ thường xuyên (**Job 7** và **Đồng bộ từ TKB đã lưu**) không tự động xóa bản ghi cũ nhưng chặn triệt để việc tạo mới bất kỳ bản ghi rác nào chỉ chứa mã giảng viên ở trường Họ và tên. Thao tác dọn dẹp tuyệt đối bảo vệ mọi bản ghi đã được Quản trị viên chỉnh sửa thủ công hoặc ghi chú, có bước xác nhận trước khi xóa và thông báo rõ số lượng bản ghi rác đã dọn.

**Why this priority**: Hiện danh bạ đang tồn đọng hàng trăm bản ghi rác đứng song song với tên giảng viên thật, khiến thống kê tổng số giảng viên bị sai lệch gần gấp đôi; cung cấp nút riêng cho Quản trị viên giúp kiểm soát chủ động, an toàn và minh bạch thời điểm dọn dẹp.

**Independent Test**: Có thể kiểm chứng độc lập bằng cách kiểm tra danh bạ chứa hỗn hợp bản ghi rác dạng mã giảng viên (không bị sửa tay), bản ghi giảng viên thật và bản ghi đã được Quản trị viên sửa tay; đăng nhập bằng tài khoản Sinh viên/Lớp trưởng xác nhận không thấy nút **Dọn bản ghi rác** và bị chặn nếu gọi trực tiếp; đăng nhập bằng Quản trị viên bấm nút **Dọn bản ghi rác** và xác nhận, kiểm tra 100% bản ghi rác không bị sửa tay được gỡ bỏ, thông báo số lượng đã dọn, mọi bản ghi giảng viên thật và bản ghi đã sửa tay được giữ nguyên vẹn.

**Acceptance Scenarios**:

1. **Given** danh bạ giảng viên hiện đang tồn tại các bản ghi rác chưa bị chỉnh sửa thủ công có Họ và tên là mã giảng viên (như mã chữ-số, mã tài khoản không khoảng trắng, hoặc mã có dấu gạch chéo/gạch nối) với cột Mã giảng viên và SĐT đều trống, **When** Quản trị viên bấm nút **Dọn bản ghi rác** trên màn hình Danh Sách Giảng Viên và xác nhận, **Then** toàn bộ các bản ghi rác này được gỡ bỏ sạch sẽ, danh sách tải lại ngay lập tức và hiển thị thông báo số lượng bản ghi rác đã dọn kèm ghi nhận nhật ký hoạt động.
2. **Given** một bản ghi giảng viên đã được Quản trị viên chỉnh sửa thủ công (đánh dấu đã sửa tay, có số điện thoại hoặc ghi chú do Quản trị viên nhập), **When** Quản trị viên chạy thao tác **Dọn bản ghi rác**, **Then** hệ thống tuyệt đối không xóa và không thay đổi Họ tên, Số điện thoại hoặc Ghi chú mà Quản trị viên đã nhập.
3. **Given** dữ liệu đầu vào từ cổng trường chỉ chứa duy nhất một mã giảng viên mà hoàn toàn không có tên người, **When** Job 7 hoặc chức năng **Đồng bộ từ TKB đã lưu** xử lý trích xuất giảng viên, **Then** hệ thống không tạo bản ghi giảng viên giả mang mã đó làm Họ và tên và cũng không tự động xóa dữ liệu cũ trong quá trình đồng bộ.
4. **Given** người dùng đang đăng nhập với vai trò **Sinh viên** hoặc **Lớp trưởng** (không phải Quản trị viên), **When** người dùng mở màn hình Danh Sách Giảng Viên hoặc thử gọi trực tiếp thao tác dọn bản ghi rác, **Then** nút **Dọn bản ghi rác** không hiển thị và mọi yêu cầu dọn dẹp trái quyền đều bị từ chối tuyệt đối.

---

### Edge Cases

- **Nhiều định dạng mã giảng viên thực tế trên cổng trường**: Mã giảng viên có thể gồm chữ và số (ví dụ mã theo khoa/bộ môn), chỉ gồm chữ cái không có số (dạng tên tài khoản viết hoa hoặc viết thường), hoặc chứa ký tự gạch chéo và gạch nối (giảng viên thỉnh giảng/bên ngoài). Tất cả các dạng này đều phải được nhận diện là mã giảng viên khi đứng ở dòng đầu tiên trước dòng họ tên, và được chuẩn hóa chữ hoa đồng nhất.
- **Chuỗi giảng viên có nhiều khoảng trắng thừa, dòng trống hoặc ký hiệu xuống dòng khác nhau**: Hệ thống làm sạch các dòng trống thừa trước khi ghép cặp mã và họ tên để không làm lệch cặp dữ liệu.
- **Một môn học có nhiều giảng viên cùng dạy trong cùng một ô dữ liệu**:
  - Trường hợp mỗi giảng viên gồm cặp 2 dòng (mã ở dòng trên, tên ở dòng dưới) lặp lại liên tiếp (4 dòng, 6 dòng...) kèm danh sách số điện thoại tương ứng.
  - Trường hợp nhiều giảng viên chỉ có tên ngăn cách bằng dấu chấm phẩy, dấu gạch đứng hoặc dấu phẩy kèm số điện thoại tương ứng.
  - Trường hợp có nhiều giảng viên nhưng chỉ có 1 số điện thoại duy nhất (không rõ thuộc ai): hệ thống không gán nhầm số điện thoại của người này cho tất cả mọi người nếu có từ 2 giảng viên thực sự trở lên.
- **Tên giảng viên có dấu tiếng Việt gõ theo bộ gõ khác nhau (dấu dựng sẵn và dấu tổ hợp)**: Hai bản ghi cùng một giảng viên nhưng khác cách biểu diễn dấu tiếng Việt vẫn phải nhận diện là cùng một người để không tạo bản ghi trùng lặp.
- **Cùng một giảng viên xuất hiện ở nguồn lịch tuần (có mã, không SĐT) trước rồi mới xuất hiện ở nguồn lịch học kỳ (có mã + SĐT) hoặc ngược lại**: Hệ thống luôn hợp nhất thành duy nhất một bản ghi có đầy đủ cả Mã giảng viên, Họ tên, Số điện thoại và tổng hợp đầy đủ các môn giảng dạy.
- **Số điện thoại chứa định dạng đặc biệt hoặc giá trị không hợp lệ**: Các định dạng như `+84...`, dấu chấm/gạch ngang/khoảng trắng vẫn chuẩn hóa về số hợp lệ bắt đầu bằng `0`; các giá trị rác hoặc rỗng bị bỏ qua và không ghi đè mất số điện thoại hợp lệ đang có.
- **An toàn vận hành Job 7**: Việc sửa bộ trích xuất giảng viên tuyệt đối không làm gián đoạn, không làm chậm đáng kể và không gây hồi quy cho luồng thu thập SĐT/Email sinh viên và luồng đồng bộ điểm học tập trong Job 7.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Bộ trích xuất thông tin giảng viên PHẢI tách đúng theo cấu trúc định dạng nhiều dòng ghép **Mã giảng viên** và **Họ và tên** (dòng mã không khoảng trắng đứng ngay trước dòng họ tên) trước khi thực hiện tách danh sách nhiều giảng viên, đảm bảo mỗi cặp mã–tên được gom thành **một giảng viên duy nhất** thay vì hai phần tử độc lập.
- **FR-002**: Hệ thống PHẢI chấp nhận và chuẩn hóa (bỏ khoảng trắng thừa, viết hoa đồng nhất) **mọi kiểu định dạng Mã giảng viên** theo đúng vị trí cấu trúc trong dữ liệu (không bó cứng vào một tập tiền tố cố định), bao gồm nhưng không giới hạn ở mã chữ kèm số (ví dụ `KVT100285`), mã chứa ký tự gạch chéo/gạch nối (ví dụ `GV/N-20311`), mã tài khoản chỉ gồm chữ cái (ví dụ `OANHNT`, `hungcq`), và định dạng cùng dòng ngăn cách mã với tên bằng dấu gạch nối hoặc dấu hai chấm.
- **FR-003**: Khi trích xuất từ một mục lịch học có cặp mã–tên và một **Số điện thoại** hợp lệ đi kèm, hệ thống PHẢI gắn đúng số điện thoại đó cho giảng viên tương ứng (không được đánh rơi số điện thoại do đếm sai số lượng dòng tên).
- **FR-004**: Hệ thống PHẢI từ chối lưu mọi chuỗi đơn chỉ gồm 1 từ không có khoảng trắng khi đứng độc lập (không kèm họ tên) vào trường **Họ và tên** để đảm bảo không có bất kỳ kiểu mã giảng viên nào bị lưu nhầm thành tên người.
- **FR-005**: Hệ thống PHẢI chuẩn hóa thống nhất dạng chữ tiếng Việt cho **Họ và tên** khi lưu trữ và đối sánh trùng lặp để tránh phát sinh hai dòng trùng nhau chỉ do khác biệt cách biểu diễn dấu tiếng Việt.
- **FR-006**: Khi mở rộng trích xuất từ dữ liệu đã lưu sẵn qua chức năng **Đồng bộ từ TKB đã lưu** của Quản trị viên, hệ thống PHẢI đọc đầy đủ cả:
  - Dữ liệu danh sách môn học tổng hợp và môn học từng học kỳ đã lưu (nguồn chứa đầy đủ cặp mã–tên giảng viên và số điện thoại).
  - Dữ liệu lịch học theo tuần đã lưu (nguồn chứa mã và tên giảng viên).
  - Chuỗi mô tả thời khóa biểu trong kết quả đăng ký môn học kể cả khi nhãn giảng viên không có dấu hai chấm theo sau, cắt sạch phần ngày học hoặc phòng học đứng sau tên giảng viên.
- **FR-007**: Hệ thống PHẢI cung cấp một nút thao tác riêng **Dọn bản ghi rác** chỉ dành cho **Quản trị viên** trên màn hình **Danh Sách Giảng Viên** để chủ động làm sạch các bản ghi rác chỉ chứa mã giảng viên cũ (không tự động xóa trong quá trình chạy Job 7 hay Đồng bộ từ TKB đã lưu):
  - Hiển thị hộp thoại xác nhận trước khi thực hiện và trả về thông báo số lượng bản ghi rác đã dọn kèm ghi nhận nhật ký hoạt động của Quản trị viên.
  - Chỉ xóa các bản ghi chưa bị chỉnh sửa thủ công có Họ và tên là chuỗi đơn không có khoảng trắng (trống cột Mã giảng viên và trống cột Số điện thoại).
  - Tuyệt đối không xóa và không thay đổi các bản ghi giảng viên thật hoặc bất kỳ bản ghi nào đã được Quản trị viên chỉnh sửa thủ công.
  - Từ chối tuyệt đối mọi yêu cầu gọi thao tác này từ người dùng chưa đăng nhập hoặc không có quyền Quản trị viên.
- **FR-008**: Các chỉ số thống kê giảng viên trong **tổng kết đợt chạy Job 7** và các thẻ thống kê trên màn hình **Danh Sách Giảng Viên** (**Tổng số giảng viên**, **Có số điện thoại**, **Chưa có số điện thoại**) PHẢI phản ánh chính xác số giảng viên thật duy nhất (không bị nhân đôi bởi mã giảng viên), đồng thời **giữ nguyên** nội dung dòng thông báo kết quả của từng mục sinh viên trong hàng đợi Job 7 như hiện tại.
- **FR-009**: Toàn bộ quyền truy cập, hiển thị giao diện, tìm kiếm, lọc, sắp xếp, chỉnh sửa thủ công, xuất Excel của màn hình **Danh Sách Giảng Viên** cũng như luồng thu thập SĐT/Email sinh viên và đồng bộ điểm của **Job 7** PHẢI tiếp tục hoạt động bình thường không phát sinh hồi quy.

### Key Entities *(include if feature involves data)*

- **Hồ sơ Giảng viên (Lecturer)**: Bản ghi duy nhất cho mỗi giảng viên thật trong danh bạ, chứa **Mã giảng viên** (định danh duy nhất chuẩn hóa chữ hoa khi có), **Họ và tên** (đã chuẩn hóa chữ tiếng Việt, không bao giờ là mã giảng viên đơn lẻ), **Số điện thoại** (đã làm sạch, giữ số `0` đầu), **Danh sách môn giảng dạy** (không trùng lặp), **Ghi chú** và trạng thái bảo vệ chỉnh sửa thủ công của Quản trị viên.
- **Bản ghi giảng viên rác cũ (Legacy Code-Only Lecturer Record)**: Bản ghi lỗi phát sinh trước bản sửa này có trường Họ và tên lưu chuỗi mã giảng viên, thiếu Mã giảng viên và thiếu Số điện thoại, chưa được Quản trị viên chỉnh sửa thủ công — đối tượng cần được làm sạch an toàn.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: **100%** các mục thời khóa biểu học kỳ có đầy đủ cặp mã–tên (ở định dạng hai dòng hoặc cùng dòng) và số điện thoại hợp lệ trong đợt chạy **Job 7** được trích xuất thành đúng **1 hồ sơ giảng viên** có đầy đủ cả **Mã giảng viên**, **Họ và tên** và **Số điện thoại** (0% bị rơi mã hoặc rơi số điện thoại).
- **SC-002**: **0%** bản ghi rác mới mang mã giảng viên làm Họ và tên được tạo ra sau khi chạy **Job 7** hoặc **Đồng bộ từ TKB đã lưu**.
- **SC-003**: Sau khi làm sạch và chạy lại **Đồng bộ từ TKB đã lưu** / **Job 7**, **100%** bản ghi rác cũ (chưa bị sửa tay) biến mất khỏi **Danh Sách Giảng Viên**, tỷ lệ giảng viên có đủ **Mã giảng viên** và **Số điện thoại** tăng từ **0%** lên khớp **100%** với những giảng viên có dữ liệu trên cổng đào tạo từ xa.
- **SC-004**: **100%** các bản ghi giảng viên đã được Quản trị viên chỉnh sửa thủ công (nếu có) giữ nguyên đầy đủ Họ tên, Số điện thoại và Ghi chú sau quá trình làm sạch và đồng bộ lại.
- **SC-005**: **0%** hồi quy đối với tỷ lệ thành công của **Job 7** trong việc thu thập SĐT/Email sinh viên và đồng bộ điểm học tập, cũng như toàn bộ tính năng tra cứu/lọc/sửa/xuất Excel của màn hình **Danh Sách Giảng Viên**.

## Assumptions

- **Hành vi làm sạch dữ liệu cũ**: Việc dọn sạch các bản ghi rác chỉ chứa mã giảng viên cũ (chưa bị Quản trị viên chỉnh sửa thủ công) được thực hiện chủ động bởi Quản trị viên thông qua nút riêng **Dọn bản ghi rác** trên màn hình **Danh Sách Giảng Viên** (có bước xác nhận và ghi nhật ký hoạt động); quá trình chạy **Job 7** và **Đồng bộ từ TKB đã lưu** không tự động xóa dữ liệu cũ.
- **Không cần mở rộng thêm nguồn gọi cổng trường mới**: Cổng đào tạo từ xa trong Job 7 đã trả đầy đủ cả mã giảng viên, họ tên và số điện thoại ngay trong phản hồi thời khóa biểu học kỳ hiện có; do đó không cần thêm lượt gọi mới ra cổng trường bên ngoài.
- **Trường hợp bản ghi chỉ có họ tên không có mã**: Một số dữ liệu lịch sử cũ có thể chỉ có họ tên và số điện thoại mà không có mã giảng viên; hệ thống tiếp tục lưu với trạng thái "Chưa có mã" và tự động điền mã khi đợt đồng bộ sau có thông tin mã cho cùng giảng viên đó.
- **Giữ nguyên cấu trúc hiển thị bảng và phân quyền cốt lõi**: Ngoài việc bổ sung thêm nút **Dọn bản ghi rác** riêng cho Quản trị viên trên màn hình **Danh Sách Giảng Viên**, toàn bộ cấu trúc bảng dữ liệu, tìm kiếm, lọc, chỉnh sửa thủ công, xuất Excel và chính sách phân quyền hiện tại được giữ nguyên.
