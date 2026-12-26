# Feature Specification: Tác Vụ Kiểm Tra Mật Khẩu Mặc Định Cổng QLDTTX Và Hiển Thị Tại Quản Lý Sinh Viên

**Feature Branch**: `008-default-password-check`

**Created**: 2026-12-26

**Status**: Draft

**Input**: User description: "Rất nhiều người dùng đang thực hiện sử dụng mật khẩu mặc định theo định dang ngày sinh. Ví dụ mã sinh viên K23DTCN127 có ngày sinh là 31/12/1992. Vậy khi đăng nhập trên `https://qldttx.pttc1.edu.vn/#/xemthongbao` thì sẽ là Tài khoản K23DTCN127 và mật khẩu là 31121992. Thêm 1 job giống với `Job 7: SĐT & Email TKB` để kiểm tra xem các tài khoản nào đang sử dụng mặc định. Sau đó sẽ hiển thị thông tin ở trong `/admin/students`"

## Clarifications

### Session 2026-12-26

- Q: Tác vụ kiểm tra mật khẩu mặc định (Job 8) nên kiểm tra trên nhóm sinh viên nào trong hệ thống? → A: Toàn bộ sinh viên có ngày sinh hợp lệ trong hệ thống và chưa có tài khoản trong hệ thống.
- Q: Ở các đợt chạy định kỳ (mặc định 50 ngày/lần) và đợt chạy thủ công chế độ mặc định, hệ thống nên xử lý thế nào với những sinh viên đã được kiểm tra ở đợt trước? → A: Bỏ qua nhóm "Đã đổi mật khẩu", nhưng tự động kiểm tra lại nhóm "Đang dùng MK mặc định" ở mỗi đợt chạy (cùng với sinh viên chưa kiểm tra, sinh viên từng lỗi kết nối hoặc mới bổ sung ngày sinh hợp lệ).
- Q: Khi Job 8 xác nhận một sinh viên đăng nhập thành công trên cổng QLDTTX bằng mật khẩu mặc định theo ngày sinh, hệ thống nên thực hiện hành động nào? → A: Lưu trạng thái kiểm tra, đồng thời tận dụng phiên xác thực tạm thời đó để bổ sung thông tin hồ sơ cá nhân còn trống (SĐT, Email, CMND/CCCD, nơi sinh, quốc tịch — không ghi đè dữ liệu hợp lệ đã có), sau đó hủy ngay phiên và tuyệt đối không lưu mật khẩu hay tạo tài khoản/liên kết cổng trường.
- Q: Trên màn hình `/admin/students`, ngoài việc hiển thị thống kê, cột trạng thái, bộ lọc, hồ sơ 360° và xuất Excel, thao tác kiểm tra nhanh mật khẩu mặc định cho từng sinh viên đơn lẻ nên được hỗ trợ như thế nào? → A: Có nút "Kiểm tra MK mặc định" trực tiếp cho từng sinh viên (trên dòng bảng và khung 360°), nhưng chỉ bật cho sinh viên chưa có tài khoản hệ thống và có ngày sinh hợp lệ (đồng nhất hoàn toàn với phạm vi của Job 8); nếu đăng nhập thành công cũng tự động bổ sung các trường hồ sơ còn trống và hủy ngay phiên tạm thời.
- Q: Chu kỳ chạy tự động mặc định của tác vụ kiểm tra mật khẩu mặc định (Job 8) là bao nhiêu ngày? → A: 50 ngày một lần (thay vì 10 ngày).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Tác vụ nền độc lập tự động kiểm tra tài khoản sinh viên đang dùng mật khẩu mặc định theo ngày sinh (Priority: P1)

Hệ thống bổ sung một tác vụ nền chuyên biệt và độc lập (tương tự cơ chế vận hành của **Job 7: SĐT & Email TKB**, tách riêng khỏi thao tác "Đồng bộ Tất cả") để định kỳ rà soát **toàn bộ sinh viên chưa có tài khoản trong hệ thống và có ngày sinh hợp lệ** (không phân biệt trạng thái học tập) nhằm kiểm tra xem tài khoản tương ứng trên cổng Quản lý đào tạo từ xa (`https://qldttx.pttc1.edu.vn/#/xemthongbao`) có đang sử dụng mật khẩu mặc định theo định dạng ngày sinh `ddmmyyyy` hay không (ví dụ: sinh viên `K23DTCN127` có ngày sinh `31/12/1992` tương ứng tài khoản `K23DTCN127` và mật khẩu mặc định `31121992`). Các sinh viên đã có tài khoản trong hệ thống được bỏ qua khỏi phạm vi quét hàng loạt của tác vụ này. Khi xác nhận đăng nhập thành công bằng mật khẩu mặc định, hệ thống lưu trạng thái kiểm tra, tận dụng phiên xác thực tạm thời để điền bổ sung các trường hồ sơ cá nhân đang trống (SĐT, Email, CMND/CCCD, nơi sinh, quốc tịch — không ghi đè dữ liệu hợp lệ đã có), rồi hủy ngay phiên đó mà tuyệt đối không lưu mật khẩu hay tạo tài khoản/liên kết cổng trường.

**Why this priority**: Đây là năng lực cốt lõi để phát hiện trên diện rộng những tài khoản sinh viên có rủi ro bảo mật cao do chưa đổi mật khẩu mặc định, làm nguồn dữ liệu đầu vào tin cậy cho công tác cảnh báo và quản trị tại `/admin/students`.

**Independent Test**: Có thể kiểm chứng độc lập bằng cách chuẩn bị tập sinh viên mẫu chưa có tài khoản hệ thống gồm sinh viên có ngày sinh hợp lệ đang dùng mật khẩu mặc định `ddmmyyyy`, sinh viên có ngày sinh hợp lệ đã đổi mật khẩu khác, và sinh viên bị thiếu hoặc sai định dạng ngày sinh; kích hoạt một đợt chạy tác vụ; xác nhận hệ thống phân loại chính xác từng trạng thái kết quả, ghi nhận thời điểm kiểm tra, bỏ qua nhóm "Đã đổi mật khẩu" ở đợt chạy mặc định kế tiếp nhưng tự động kiểm tra lại nhóm "Đang dùng mật khẩu mặc định".

**Acceptance Scenarios**:

1. **Given** hệ thống có danh sách sinh viên chưa có tài khoản trong hệ thống, chưa từng được kiểm tra mật khẩu mặc định và đã có ngày sinh hợp lệ (ví dụ `K23DTCN127` với ngày sinh `31/12/1992`), **When** tác vụ kiểm tra mật khẩu mặc định được kích hoạt (theo lịch định kỳ hoặc chạy thủ công), **Then** hệ thống tạo một đợt chạy mới, bỏ qua các sinh viên đã có tài khoản trong hệ thống, chuyển đổi ngày sinh của từng sinh viên đủ điều kiện sang chuỗi mật khẩu mặc định 8 chữ số `ddmmyyyy` (`31121992`), kiểm tra khả năng đăng nhập trên cổng QLDTTX theo thứ tự hàng đợi và lưu trạng thái kết quả tương ứng (**Đang dùng mật khẩu mặc định** nếu đăng nhập thành công — kèm tự động điền bổ sung các trường hồ sơ còn trống như SĐT, Email, CMND/CCCD, nơi sinh, quốc tịch bằng phiên tạm thời rồi hủy ngay phiên đó; **Đã đổi mật khẩu** nếu cổng trường từ chối thông tin đăng nhập).
2. **Given** đợt chạy trước đã xác định một số sinh viên ở trạng thái **Đã đổi mật khẩu** và một số sinh viên khác ở trạng thái **Đang dùng mật khẩu mặc định**, **When** hệ thống chạy đợt kiểm tra định kỳ tiếp theo hoặc quản trị viên chạy thủ công ở chế độ mặc định, **Then** hệ thống bỏ qua nhóm **Đã đổi mật khẩu** để tránh gửi yêu cầu kiểm tra lặp thừa lên cổng trường, nhưng tự động kiểm tra lại nhóm **Đang dùng mật khẩu mặc định** (cùng sinh viên mới chưa kiểm tra hoặc từng lỗi kết nối) để tự cập nhật trạng thái nếu họ đã đổi mật khẩu.
3. **Given** tác vụ vừa hoàn tất một đợt chạy (chạy tự động theo lịch hoặc chạy thủ công bởi quản trị viên), **When** hệ thống kiểm tra lịch trong những ngày tiếp theo chưa đủ số ngày chu kỳ đã cấu hình (mặc định 50 ngày), **Then** hệ thống không tự động kích hoạt đợt chạy mới cho đến khi đủ chu kỳ.
4. **Given** một sinh viên không có ngày sinh hoặc ngày sinh không hợp lệ (không thể tạo chuỗi ngày tháng năm `ddmmyyyy`), **When** tác vụ rà soát danh sách sinh viên, **Then** hệ thống ghi nhận trạng thái **Thiếu/Sai ngày sinh** và không gửi yêu cầu đăng nhập thừa lên cổng trường.

---

### User Story 2 - Hiển thị thống kê, trạng thái, bộ lọc và chi tiết mật khẩu mặc định trên `/admin/students` (Priority: P1)

Tại màn hình **Quản Lý Toàn Bộ Sinh Viên** (`/admin/students`), quản trị viên nhìn thấy ngay toàn cảnh mức độ sử dụng mật khẩu mặc định trên cổng QLDTTX thông qua chỉ số thống kê tổng quan (có thể bấm để lọc nhanh), cột trạng thái mật khẩu mặc định trong bảng danh sách sinh viên, bộ lọc chuyên biệt theo từng trạng thái kiểm tra, thông tin chi tiết trong khung hồ sơ 360° của từng sinh viên và cột dữ liệu tương ứng trong tệp Excel xuất ra.

**Why this priority**: Mục đích cuối cùng của việc rà soát là giúp quản trị viên nhìn rõ sinh viên nào đang dùng mật khẩu mặc định, lọc ra theo lớp/trạng thái học tập để nhắc nhở đổi mật khẩu và theo dõi tiến độ khắc phục ngay trên trung tâm quản lý sinh viên hiện có.

**Independent Test**: Có thể kiểm chứng độc lập bằng cách đăng nhập quyền Quản trị viên, mở `/admin/students` sau khi đã có dữ liệu kết quả kiểm tra cho nhiều trạng thái khác nhau; xác nhận các chỉ số thống kê hiển thị đúng số lượng và tỷ lệ (ở cả chế độ "Toàn hệ thống" và "Theo bộ lọc hiện tại"), bấm vào chỉ số thống kê hoặc chọn bộ lọc "Đang dùng MK mặc định" để xác nhận bảng chỉ liệt kê đúng nhóm sinh viên tương ứng, mở khung chi tiết 360° để thấy trạng thái và thời điểm kiểm tra gần nhất, và xuất tệp Excel để xác nhận cột trạng thái được xuất đầy đủ mà không chứa mật khẩu.

**Acceptance Scenarios**:

1. **Given** quản trị viên mở màn hình `/admin/students`, **When** màn hình tải xong, **Then** khu vực thống kê tổng quan hiển thị rõ số lượng (và tỷ lệ) sinh viên **Đang dùng MK mặc định**, **Đã đổi mật khẩu**, **Chưa kiểm tra** (cùng trạng thái lỗi/thiếu ngày sinh nếu có), đồng thời hỗ trợ chuyển đổi chính xác giữa chế độ "Toàn hệ thống" và "Theo bộ lọc hiện tại".
2. **Given** khu vực thống kê hoặc thanh bộ lọc nâng cao trên `/admin/students` đang hiển thị, **When** quản trị viên bấm vào chỉ số "Đang dùng MK mặc định" hoặc chọn bộ lọc trạng thái mật khẩu mặc định kết hợp với bộ lọc khác (ví dụ: theo một lớp cụ thể và trạng thái "Đang học"), **Then** bảng danh sách chỉ hiển thị các sinh viên thỏa mãn đồng thời mọi điều kiện, hiển thị nhãn bộ lọc đang bật và cho phép gỡ nhanh hoặc xóa toàn bộ bộ lọc.
3. **Given** bảng danh sách sinh viên trên `/admin/students` đang hiển thị, **When** quản trị viên xem ở nhóm cột liên quan (như Tổng hợp, Tài khoản & Bảo mật, Cổng trường & Telegram) hoặc bật cột "MK mặc định QLDTTX" trong tùy chọn cột, **Then** mỗi dòng sinh viên hiển thị nhãn trạng thái trực quan phân biệt rõ ràng bằng màu sắc/biểu tượng kèm thời điểm kiểm tra gần nhất.
4. **Given** quản trị viên mở khung chi tiết 360° của một sinh viên trên `/admin/students`, **When** xem mục thông tin tài khoản / cổng trường, **Then** hệ thống hiển thị đầy đủ trạng thái kiểm tra mật khẩu mặc định QLDTTX, thời điểm kiểm tra gần nhất và lý do lỗi (nếu lần kiểm tra gần nhất gặp sự cố).
5. **Given** quản trị viên bấm xuất tệp Excel (`.xlsx`) theo bộ lọc hiện tại trên `/admin/students`, **When** tệp xuất hoàn tất, **Then** tệp chứa thêm cột trạng thái mật khẩu mặc định QLDTTX và thời điểm kiểm tra gần nhất cho toàn bộ sinh viên khớp bộ lọc, và tuyệt đối không chứa bất kỳ chuỗi mật khẩu hay mã bí mật nào.

---

### User Story 3 - Quản trị viên cấu hình lịch chạy, kích hoạt thủ công, kiểm tra đơn lẻ và theo dõi tiến độ đợt quét (Priority: P2)

Trên màn hình quản lý hàng đợi đồng bộ toàn hệ thống (nơi đặt thẻ **Job 7: SĐT & Email TKB**), quản trị viên có thêm thẻ tác vụ mới với đầy đủ chức năng cấu hình lịch chạy định kỳ (bật/tắt, giờ chạy trong ngày, chu kỳ lặp theo ngày mặc định 50 ngày/lần), xem số lượng sinh viên đã được kiểm tra, kích hoạt chạy thủ công ở chế độ mặc định (bỏ qua nhóm đã đổi mật khẩu, tự kiểm tra lại nhóm đang dùng MK mặc định và sinh viên mới/lỗi) hoặc bật tùy chọn **Kiểm tra lại toàn bộ** để rà soát lại tất cả sinh viên đủ điều kiện (kể cả nhóm đã đổi mật khẩu), và theo dõi tiến độ cùng thống kê kết quả chi tiết của từng đợt chạy. Ngoài ra, trên `/admin/students`, quản trị viên có thể bấm kiểm tra lại nhanh cho từng sinh viên đơn lẻ đủ điều kiện (chưa có tài khoản hệ thống và có ngày sinh hợp lệ) sau khi sinh viên đó báo đã đổi mật khẩu.

**Why this priority**: Đảm bảo trải nghiệm vận hành đồng nhất với Job 7, giúp quản trị viên kiểm soát hoàn toàn thời điểm chạy, kiểm chứng ngay khi cần mà không phải chờ chu kỳ 50 ngày, và xác minh nhanh từng trường hợp sinh viên vừa đổi mật khẩu.

**Independent Test**: Có thể kiểm chứng độc lập bằng cách mở cửa sổ cấu hình lịch chạy tự động, thay đổi bật/tắt, giờ chạy và số ngày chu kỳ cho tác vụ mới rồi lưu lại; quay lại thẻ tác vụ kích hoạt chạy thủ công (thử cả chế độ mặc định và chế độ "Kiểm tra lại toàn bộ") để theo dõi tiến độ và kết quả tổng hợp; cuối cùng vào `/admin/students` bấm kiểm tra lại cho một sinh viên đơn lẻ và xác nhận trạng thái cùng số liệu thống kê cập nhật ngay lập tức.

**Acceptance Scenarios**:

1. **Given** quản trị viên mở cửa sổ cài đặt lịch chạy tự động các tác vụ hệ thống, **When** xem phần cấu hình tác vụ kiểm tra mật khẩu mặc định QLDTTX, **Then** hệ thống hiển thị đầy đủ trạng thái bật/tắt, giờ chạy trong ngày và chu kỳ lặp theo ngày (mặc định 50 ngày/lần) và lưu được thay đổi.
2. **Given** quản trị viên xem khu vực thẻ kích hoạt nhanh các tác vụ đồng bộ, **When** quản trị viên chọn chạy tác vụ kiểm tra mật khẩu mặc định (giữ mặc định bỏ qua nhóm đã đổi mật khẩu hoặc tích chọn "Kiểm tra lại toàn bộ"), **Then** hệ thống xếp hàng và thực thi ngay một đợt chạy theo đúng chế độ đã chọn, đồng thời không gộp tác vụ này vào nút "Đồng bộ Tất cả".
3. **Given** một đợt chạy kiểm tra mật khẩu mặc định đang thực thi hoặc vừa hoàn tất, **When** quản trị viên xem chi tiết đợt chạy, **Then** hệ thống hiển thị rõ tổng số sinh viên trong đợt, số đã xử lý, số phát hiện **Đang dùng MK mặc định**, số **Đã đổi mật khẩu**, số hồ sơ được bổ sung thông tin cá nhân còn trống, số bỏ qua (do đã đổi mật khẩu hoặc thiếu/sai ngày sinh) và số gặp lỗi kết nối kèm nguyên nhân cụ thể.
4. **Given** một sinh viên chưa có tài khoản hệ thống và có ngày sinh hợp lệ trên `/admin/students` đang ở trạng thái "Đang dùng MK mặc định" (hoặc "Chưa kiểm tra"/"Lỗi kiểm tra"), **When** quản trị viên bấm thao tác kiểm tra lại mật khẩu mặc định cho riêng sinh viên đó, **Then** hệ thống thực hiện kiểm tra ngay cho sinh viên đó (kèm bổ sung trường hồ sơ còn trống nếu vẫn đăng nhập thành công rồi hủy ngay phiên tạm thời), cập nhật trạng thái mới, cập nhật thời điểm kiểm tra gần nhất, làm mới thống kê tổng quan và ghi nhận vào nhật ký hoạt động; ngược lại với sinh viên đã có tài khoản hệ thống hoặc thiếu/sai ngày sinh, thao tác này được vô hiệu hóa kèm chú thích rõ lý do.

---

### User Story 4 - Bảo vệ an toàn cổng trường, cô lập lỗi và bảo mật thông tin tuyệt đối (Priority: P2)

Trong suốt quá trình kiểm tra hàng loạt, hệ thống luôn đảm bảo cơ chế giãn cách thời gian hợp lý giữa các lượt kiểm tra, cô lập lỗi theo từng sinh viên, tự động dừng an toàn nếu cổng trường có dấu hiệu quá tải hoặc chặn truy cập diện rộng, không bao giờ lưu trữ mật khẩu hay tự động liên kết trái phép tài khoản cổng trường của sinh viên, và chặn tuyệt đối mọi quyền truy cập dữ liệu nhạy cảm này từ người dùng không phải Quản trị viên.

**Why this priority**: Việc kiểm tra trạng thái mật khẩu mặc định liên quan trực tiếp đến an toàn bảo mật tài khoản sinh viên và tính ổn định khi giao tiếp với cổng trường; thiếu các cơ chế bảo vệ có thể làm lộ thông tin nhạy cảm hoặc gây gián đoạn kết nối tới cổng trường.

**Independent Test**: Có thể kiểm chứng độc lập bằng cách mô phỏng lỗi mạng/timeout cục bộ và lỗi cổng trường gián đoạn liên tiếp trong một đợt chạy để xác nhận lỗi cục bộ không bị gán nhầm thành "Đã đổi mật khẩu" và lỗi hệ thống liên tiếp kích hoạt dừng an toàn; đồng thời kiểm tra bằng tài khoản Sinh viên/Lớp trưởng để xác nhận không thể xem trạng thái mật khẩu mặc định hay kích hoạt tác vụ.

**Acceptance Scenarios**:

1. **Given** một sinh viên trong hàng đợi gặp lỗi mạng, quá thời gian phản hồi hoặc cổng trường trả về lỗi máy chủ tạm thời, **When** lỗi xảy ra ở sinh viên đó, **Then** hệ thống ghi nhận trạng thái **Lỗi kiểm tra** kèm mô tả ngắn, tuyệt đối không gán nhầm thành "Đã đổi mật khẩu", giữ nguyên khả năng tự động thử lại ở đợt chạy mặc định kế tiếp và tiếp tục xử lý các sinh viên còn lại.
2. **Given** cổng trường liên tục trả về lỗi gián đoạn dịch vụ hoặc dấu hiệu giới hạn tốc độ truy cập trong nhiều lượt liên tiếp, **When** vượt ngưỡng lỗi liên tiếp an toàn, **Then** hệ thống tự động tạm dừng/kết thúc sớm đợt chạy với cảnh báo rõ ràng cho quản trị viên để bảo vệ cổng trường và các tài khoản sinh viên chưa quét.
3. **Given** một sinh viên được xác nhận đang dùng mật khẩu mặc định, **When** hệ thống hoàn tất lượt kiểm tra đó, **Then** hệ thống lưu trạng thái kiểm tra và thời điểm kiểm tra, điền bổ sung các trường hồ sơ còn trống (SĐT, Email, CMND/CCCD, nơi sinh, quốc tịch) bằng phiên tạm thời mà không ghi đè dữ liệu hợp lệ đã có, hủy ngay phiên đăng nhập tạm thời ngay sau khi xong, và tuyệt đối không lưu chuỗi mật khẩu, không lưu phiên đăng nhập và không tự động tạo tài khoản hệ thống hay liên kết cổng ngoài cho sinh viên đó.
4. **Given** người dùng có vai trò Sinh viên, Lớp trưởng hoặc chưa đăng nhập, **When** người dùng truy cập màn hình tra cứu sinh viên hoặc cố truy cập trực tiếp các chức năng quản trị liên quan, **Then** hệ thống hoàn toàn không hiển thị thông tin trạng thái mật khẩu mặc định và từ chối mọi yêu cầu truy vấn hoặc kích hoạt tác vụ.

---

### Edge Cases

- **Định dạng ngày sinh đa dạng trong hồ sơ sinh viên**: Hồ sơ có thể lưu ngày sinh dạng `31/12/1992`, `5/3/1995`, `31-12-1992`, `1992-12-31` hoặc có khoảng trắng thừa ở đầu/cuối. Hệ thống chuẩn hóa về đúng chuỗi 8 chữ số `ddmmyyyy` (có đệm số `0` cho ngày và tháng 1 chữ số, ví dụ `5/3/1995` → `05031995`).
- **Ngày sinh không hợp lệ hoặc bị thiếu**: Các giá trị rỗng, giữ chỗ (`"N/A"`, `"null"`, `"—"`), thiếu ngày/tháng (chỉ có năm `"1992"`), hoặc ngày không tồn tại trên lịch (`"31/02/2000"`) phải bị loại trước khi gửi yêu cầu lên cổng trường và ghi nhận trạng thái **Thiếu/Sai ngày sinh**.
- **Sinh viên vừa được cập nhật ngày sinh mới sau khi bị đánh dấu "Thiếu/Sai ngày sinh"**: Ở đợt chạy mặc định tiếp theo (hoặc khi quản trị viên kiểm tra lại đơn lẻ), hệ thống nhận diện sinh viên nay đã có ngày sinh hợp lệ và tự động đưa vào danh sách kiểm tra mà không cần chạy lại toàn bộ hệ thống.
- **Đợt chạy cũ đang thực thi khi đến lịch mới hoặc quản trị viên bấm chạy lại**: Hệ thống ngăn không cho hai đợt chạy của cùng tác vụ này chạy song song cùng lúc và hiển thị thông báo rõ ràng.
- **Hệ thống không có sinh viên nào đủ điều kiện kiểm tra mới**: Đợt chạy kết thúc an toàn với trạng thái hoàn tất/bỏ qua và thông báo rõ lý do (ví dụ toàn bộ sinh viên chưa có tài khoản trong hệ thống và có ngày sinh hợp lệ đều đã xác nhận đổi mật khẩu).
- **Sinh viên đã có tài khoản trong hệ thống**: Không nằm trong danh sách rà soát của Job 8 (cả chế độ mặc định lẫn "Kiểm tra lại toàn bộ") và nút kiểm tra đơn lẻ trên `/admin/students` cũng bị vô hiệu hóa kèm chú thích rõ; trên `/admin/students`, nếu sinh viên chưa từng kiểm tra sẽ hiển thị trạng thái **Chưa kiểm tra** (hoặc giữ lịch sử kiểm tra gần nhất nếu sinh viên đó từng được kiểm tra trước khi tạo tài khoản hệ thống).
- **Sinh viên đã nghỉ học hoặc bảo lưu**: Nếu sinh viên chưa có tài khoản trong hệ thống và có ngày sinh hợp lệ, sinh viên vẫn nằm trong phạm vi kiểm tra của Job 8; trên `/admin/students` quản trị viên dễ dàng kết hợp lọc theo trạng thái học tập (ví dụ chỉ xem sinh viên "Đang học" đang dùng mật khẩu mặc định).
- **Lỗi khi lấy bổ sung thông tin hồ sơ sau khi đăng nhập bằng mật khẩu mặc định thành công**: Nếu bước đăng nhập với mật khẩu `ddmmyyyy` đã thành công nhưng bước đọc thông tin hồ sơ cá nhân từ cổng trường bị lỗi hoặc trả về rỗng, hệ thống vẫn lưu chính xác trạng thái **Đang dùng mật khẩu mặc định**, hủy ngay phiên tạm thời, giữ nguyên dữ liệu hồ sơ cũ (không ghi đè bằng giá trị trống/rác) và không làm hỏng lượt kiểm tra đó.
- **Sinh viên đã có kết quả kiểm tra nhưng bị xóa hồ sơ vĩnh viễn**: Dữ liệu trạng thái kiểm tra gắn với sinh viên đó được dọn sạch đồng bộ cùng hồ sơ sinh viên.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Hệ thống PHẢI cung cấp một tác vụ nền chuyên biệt và độc lập (thiết kế và vận hành tương tự **Job 7: SĐT & Email TKB**, tách hoàn toàn khỏi nút "Đồng bộ Tất cả") nhằm kiểm tra các tài khoản sinh viên đang sử dụng mật khẩu mặc định theo định dạng ngày sinh `ddmmyyyy` trên cổng Quản lý đào tạo từ xa (`https://qldttx.pttc1.edu.vn/#/xemthongbao`).
- **FR-002**: Hệ thống PHẢI cho phép quản trị viên cấu hình lịch chạy tự động định kỳ cho tác vụ này (bật/tắt, giờ chạy trong ngày theo giờ Việt Nam, chu kỳ lặp theo số ngày với mặc định **50 ngày một lần**); mốc tính chu kỳ tự động PHẢI được đặt lại sau mỗi đợt chạy hoàn tất (bao gồm cả đợt chạy tự động và đợt chạy thủ công).
- **FR-003**: Phạm vi đối tượng của tác vụ kiểm tra hàng loạt PHẢI là **toàn bộ sinh viên chưa có tài khoản trong hệ thống** (không phân biệt trạng thái học tập), bỏ qua các sinh viên đã có tài khoản trong hệ thống. Hệ thống PHẢI chuẩn hóa ngày sinh của từng sinh viên trong phạm vi về đúng chuỗi mật khẩu mặc định 8 chữ số theo định dạng `ddmmyyyy` (hỗ trợ các cách ngăn cách phổ biến như `dd/mm/yyyy`, `d/m/yyyy`, `dd-mm-yyyy`, `yyyy-mm-dd` và loại bỏ khoảng trắng thừa, kiểm tra tính hợp lệ của ngày lịch). Với mọi sinh viên trong phạm vi bị thiếu ngày sinh hoặc ngày sinh không hợp lệ, hệ thống PHẢI ghi nhận trạng thái **Thiếu/Sai ngày sinh** và tuyệt đối không gửi yêu cầu đăng nhập lên cổng trường.
- **FR-004**: Với mỗi sinh viên đủ điều kiện trong hàng đợi, hệ thống PHẢI sử dụng Mã sinh viên làm tên tài khoản và chuỗi ngày sinh `ddmmyyyy` làm mật khẩu thử để xác minh trên cổng QLDTTX, sau đó phân loại kết quả thành một trong các trạng thái rõ ràng:
  - **Đang dùng mật khẩu mặc định**: Xác thực đăng nhập với mật khẩu ngày sinh thành công trên cổng QLDTTX.
  - **Đã đổi mật khẩu**: Cổng QLDTTX phản hồi từ chối thông tin đăng nhập (sai tài khoản/mật khẩu).
  - **Thiếu/Sai ngày sinh**: Hồ sơ sinh viên không có ngày sinh hoặc ngày sinh không hợp lệ.
  - **Lỗi kiểm tra**: Xảy ra lỗi kết nối mạng, quá thời gian phản hồi, cổng trường tạm gián đoạn hoặc phản hồi bất thường không xác định được trạng thái mật khẩu.
  - **Chưa kiểm tra**: Sinh viên chưa từng được tác vụ rà soát.
- **FR-005**: Hệ thống PHẢI lưu trữ bền vững kết quả kiểm tra mật khẩu mặc định gần nhất cho từng sinh viên (gồm trạng thái phân loại, thời điểm kiểm tra gần nhất và thông báo lỗi nếu có) gắn trực tiếp với hồ sơ sinh viên.
- **FR-006**: Ở các đợt chạy tự động theo lịch và đợt chạy thủ công ở chế độ mặc định, hệ thống PHẢI tự động bỏ qua các sinh viên đã xác nhận **Đã đổi mật khẩu**, đồng thời tự động đưa vào kiểm tra nhóm sinh viên **Đang dùng mật khẩu mặc định** (để cập nhật xem đã đổi hay chưa), nhóm **Chưa kiểm tra**, nhóm từng gặp **Lỗi kiểm tra**, và nhóm trước đó ở trạng thái **Thiếu/Sai ngày sinh** nhưng nay đã được bổ sung ngày sinh hợp lệ (với điều kiện vẫn chưa có tài khoản trong hệ thống).
- **FR-007**: Quản trị viên PHẢI có tùy chọn **Kiểm tra lại toàn bộ** trên thẻ tác vụ khi kích hoạt chạy thủ công để cho phép rà soát lại toàn bộ sinh viên **chưa có tài khoản trong hệ thống và có ngày sinh hợp lệ** (kể cả những sinh viên đã có kết quả kiểm tra trước đó).
- **FR-008**: Hệ thống PHẢI xử lý danh sách sinh viên tuần tự trong hàng đợi với khoảng nghỉ an toàn giữa các lượt kiểm tra, ngăn không cho hai đợt chạy của cùng tác vụ thực thi chồng chéo cùng lúc, cô lập lỗi theo từng sinh viên và tự động dừng sớm đợt chạy kèm cảnh báo rõ ràng nếu cổng trường xuất hiện lỗi gián đoạn hệ thống hoặc giới hạn truy cập liên tiếp vượt ngưỡng an toàn.
- **FR-009**: Hệ thống PHẢI hiển thị thẻ tác vụ mới ngay trên màn hình quản lý đồng bộ hệ thống (cùng khu vực với **Job 7: SĐT & Email TKB**), hiển thị rõ lịch chạy, số lượng sinh viên đã được kiểm tra, tùy chọn "Kiểm tra lại toàn bộ", nút kích hoạt chạy thủ công, và báo cáo tiến độ/kết quả chi tiết cho từng đợt chạy (tổng số sinh viên, số đang dùng MK mặc định, số đã đổi MK, số hồ sơ được bổ sung thông tin còn trống, số bỏ qua, số lỗi kèm lý do).
- **FR-010**: Khi xác thực mật khẩu mặc định thành công cho một sinh viên, hệ thống PHẢI tận dụng phiên xác thực tạm thời đó để đọc và điền bổ sung vào các trường hồ sơ cá nhân hiện đang trống hoặc không hợp lệ (SĐT, Email chính/phụ, CMND/CCCD, nơi sinh, quốc tịch — tuyệt đối không ghi đè dữ liệu hợp lệ đã có và không lưu giá trị rác/rỗng), sau đó hủy ngay phiên tạm thời. Hệ thống PHẢI tuyệt đối bảo mật: KHÔNG lưu mật khẩu mặc định hay bất kỳ mật khẩu thử nào, KHÔNG lưu giữ phiên đăng nhập cổng trường sau khi xử lý xong sinh viên đó, KHÔNG tự động tạo tài khoản hệ thống hay tạo/ghi đè liên kết cổng ngoài, và KHÔNG ghi mật khẩu vào nhật ký hệ thống hay báo cáo lỗi.
- **FR-011**: Trên màn hình **Quản Lý Toàn Bộ Sinh Viên** (`/admin/students`), hệ thống PHẢI bổ sung nhóm chỉ số thống kê trạng thái mật khẩu mặc định QLDTTX (số lượng và tỷ lệ **Đang dùng MK mặc định**, **Đã đổi mật khẩu**, **Chưa kiểm tra**) hoạt động đồng nhất với chế độ chuyển đổi "Toàn hệ thống" / "Theo bộ lọc hiện tại", và hỗ trợ nhấn trực tiếp vào chỉ số để lọc nhanh danh sách sinh viên.
- **FR-012**: Trên bảng danh sách sinh viên của `/admin/students`, hệ thống PHẢI bổ sung cột **MK mặc định QLDTTX** hiển thị nhãn trạng thái trực quan (làm nổi bật cảnh báo với nhóm đang dùng mật khẩu mặc định) kèm thời điểm kiểm tra gần nhất, tích hợp vào hệ thống nhóm cột cài sẵn và tùy chọn ẩn/hiện cột hiện có.
- **FR-013**: Trên thanh bộ lọc nâng cao của `/admin/students`, hệ thống PHẢI bổ sung bộ lọc theo **Trạng thái mật khẩu mặc định QLDTTX** (`Tất cả`, `Đang dùng MK mặc định`, `Đã đổi mật khẩu`, `Chưa kiểm tra`, `Thiếu/Sai ngày sinh`, `Lỗi kiểm tra`), kết hợp đồng thời được với toàn bộ bộ lọc và tìm kiếm hiện có, hiển thị nhãn bộ lọc đang bật và hỗ trợ xóa nhanh.
- **FR-014**: Trong khung **Xem chi tiết sinh viên toàn diện (Hồ sơ 360°)** trên `/admin/students`, hệ thống PHẢI hiển thị chi tiết trạng thái mật khẩu mặc định QLDTTX, thời điểm kiểm tra gần nhất và thông báo lỗi (nếu có), đồng thời cung cấp thao tác **Kiểm tra MK mặc định** trực tiếp cho từng sinh viên (từ dòng sinh viên và trong khung 360°). Thao tác này PHẢI chỉ được bật cho sinh viên **chưa có tài khoản hệ thống và có ngày sinh hợp lệ** (đồng nhất phạm vi với Job 8; bị vô hiệu hóa kèm chú thích rõ với sinh viên đã có tài khoản hệ thống hoặc thiếu/sai ngày sinh), áp dụng cùng quy tắc bổ sung trường hồ sơ còn trống và bảo mật phiên tạm thời tại FR-010, cập nhật ngay dữ liệu hiển thị, làm mới số liệu thống kê và ghi nhận vào nhật ký hoạt động.
- **FR-015**: Khi quản trị viên xuất tệp Excel (`.xlsx`) theo bộ lọc hiện tại từ `/admin/students`, tệp xuất PHẢI bao gồm thêm cột trạng thái mật khẩu mặc định QLDTTX và thời điểm kiểm tra gần nhất, đồng thời tuyệt đối không chứa bất kỳ thông tin mật khẩu nào.
- **FR-016**: Chỉ người dùng có quyền **Quản trị viên** mới được phép xem thống kê/trạng thái mật khẩu mặc định, cấu hình lịch chạy, kích hoạt tác vụ kiểm tra hàng loạt hoặc kiểm tra đơn lẻ. Màn hình tra cứu sinh viên thông thường dành cho Sinh viên và Lớp trưởng tuyệt đối KHÔNG được hiển thị thông tin này.

### Key Entities *(include if feature involves data)*

- **Kết quả kiểm tra mật khẩu mặc định (Default Password Check Status)**: Trạng thái bảo mật mật khẩu cổng QLDTTX gắn 1-1 với từng **Hồ sơ sinh viên**, gồm: trạng thái phân loại (`Chưa kiểm tra`, `Đang dùng mật khẩu mặc định`, `Đã đổi mật khẩu`, `Thiếu/Sai ngày sinh`, `Lỗi kiểm tra`), thời điểm kiểm tra gần nhất và ghi chú lỗi (nếu có). Tuyệt đối không lưu mật khẩu hay mã phiên.
- **Hồ sơ sinh viên (Student Profile)**: Cung cấp **Mã sinh viên** và **Ngày sinh** làm dữ liệu đầu vào cho tác vụ kiểm tra, là đích bổ sung các trường thông tin cá nhân còn trống (SĐT, Email, CMND/CCCD, nơi sinh, quốc tịch) khi xác thực mật khẩu mặc định thành công, đồng thời là đối tượng hiển thị trạng thái kết quả trên màn hình `/admin/students`.
- **Cấu hình lịch chạy tác vụ (Scheduled Job Configuration)**: Lưu trạng thái bật/tắt, giờ chạy trong ngày, chu kỳ lặp theo ngày (mặc định 50 ngày) và mốc hoàn tất gần nhất của tác vụ kiểm tra mật khẩu mặc định, quản lý độc lập cùng bộ cấu hình các tác vụ đồng bộ hệ thống.
- **Đợt kiểm tra và Mục hàng đợi (Check Batch & Queue Item)**: Ghi nhận mỗi lần thực thi tác vụ (tự động định kỳ, thủ công mặc định hoặc thủ công kiểm tra lại toàn bộ) cùng thống kê tổng hợp và kết quả chi tiết cho từng sinh viên trong đợt.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% sinh viên có ngày sinh hợp lệ trong phạm vi đợt chạy được chuẩn hóa đúng sang định dạng mật khẩu mặc định 8 chữ số `ddmmyyyy` và phân loại chính xác trạng thái mật khẩu trên cổng QLDTTX; 0% trường hợp lỗi mạng/timeout bị gán nhầm thành "Đã đổi mật khẩu".
- **SC-002**: Ở chế độ chạy mặc định (tự động định kỳ và chạy thủ công không chọn "Kiểm tra lại toàn bộ"), 100% sinh viên đã xác nhận **Đã đổi mật khẩu** được bỏ qua không gửi lại yêu cầu xác thực thừa lên cổng trường, trong khi 100% sinh viên **Đang dùng mật khẩu mặc định** (chưa có tài khoản hệ thống) được tự động kiểm tra lại ở chu kỳ tiếp theo; đồng thời tác vụ tự động đảm bảo 0 lần kích hoạt trùng thừa trước khi đủ chu kỳ ngày đã cấu hình (mặc định 50 ngày kể từ lần chạy hoàn tất gần nhất).
- **SC-003**: 0% trường hợp mật khẩu mặc định, mật khẩu thử hoặc phiên đăng nhập cổng trường của sinh viên bị lưu trữ bền vững, ghi vào nhật ký hoặc xuất ra tệp Excel; 0% trường hợp dữ liệu hồ sơ hợp lệ đã có (SĐT, Email, CMND/CCCD, nơi sinh, quốc tịch) bị ghi đè mất khi bổ sung thông tin từ phiên tạm thời; và 100% lượt truy cập trái phép từ người dùng không phải Quản trị viên bị từ chối, không làm lộ trạng thái mật khẩu mặc định của bất kỳ sinh viên nào.
- **SC-004**: Quản trị viên có thể mở `/admin/students`, lọc ra toàn bộ danh sách sinh viên đang sử dụng mật khẩu mặc định (tổng thể hoặc theo lớp/trạng thái học tập cụ thể) và xuất danh sách báo cáo trong vòng dưới 15 giây thao tác.
- **SC-005**: 100% số liệu thống kê mật khẩu mặc định trên `/admin/students` khớp chính xác với dữ liệu thực tế toàn hệ thống (và tập lọc hiện tại khi bật chế độ theo bộ lọc), tự động phản ánh ngay sau khi đợt kiểm tra hoàn tất hoặc sau khi quản trị viên bấm kiểm tra lại cho một sinh viên đơn lẻ.
- **SC-006**: 100% lỗi cục bộ ở một sinh viên được cô lập không làm gián đoạn các sinh viên còn lại, và khi cổng trường xảy ra lỗi gián đoạn diện rộng liên tiếp, tác vụ tự động dừng an toàn kèm cảnh báo rõ ràng cho quản trị viên.

## Assumptions

- Tác vụ mới được đánh số tiếp nối sau **Job 7: SĐT & Email TKB** (là **Job 8**) trong màn hình quản lý đồng bộ hệ thống, hoạt động hoàn toàn độc lập với nút "Đồng bộ Tất cả", có giờ chạy mặc định được bố trí lệch giờ so với Job 7 (ví dụ `03:00` sáng giờ Việt Nam) và chu kỳ mặc định `50 ngày/lần`.
- Tác vụ rà soát trên **toàn bộ hồ sơ sinh viên chưa có tài khoản trong hệ thống và có ngày sinh hợp lệ** (bao gồm mọi trạng thái học tập: Đang học, Bảo lưu, Nghỉ học, Chuyển lớp); các sinh viên đã có tài khoản trong hệ thống được bỏ qua khỏi tác vụ quét hàng loạt, và trên `/admin/students`, quản trị viên có thể lọc kết hợp thêm theo trạng thái học tập hoặc lớp quản lý khi cần.
- Khi xác thực mật khẩu mặc định thành công, phiên đăng nhập tạm thời chỉ được dùng ngay trong lượt xử lý đó để điền bổ sung các trường hồ sơ cá nhân còn trống (SĐT, Email, CMND/CCCD, nơi sinh, quốc tịch — không ghi đè dữ liệu hợp lệ đã có) rồi hủy bỏ ngay lập tức; hệ thống không lưu mật khẩu, không lưu phiên đăng nhập, không tự động tạo tài khoản hệ thống và không tự động liên kết cổng ngoài cho sinh viên.
- Quy tắc tạo mật khẩu mặc định trên cổng QLDTTX là chuỗi 8 chữ số `ddmmyyyy` trích từ ngày sinh chuẩn của sinh viên (luôn đệm số `0` với ngày hoặc tháng một chữ số); các biến thể mật khẩu khác ngoài quy tắc ngày sinh `ddmmyyyy` nằm ngoài phạm vi kiểm tra của phiên bản này.
- Cổng QLDTTX cho phép xác thực tài khoản và trả về phân biệt rõ giữa trường hợp đăng nhập thành công, trường hợp sai thông tin đăng nhập, và trường hợp lỗi máy chủ/mạng/giới hạn truy cập.
- Tác vụ xử lý tuần tự với độ trễ an toàn giữa các lượt kiểm tra để tránh gây tải cao hoặc kích hoạt cơ chế chặn truy cập từ cổng trường.
- Việc gửi thông báo tự động (qua Telegram/Email) để nhắc sinh viên đổi mật khẩu nằm ngoài phạm vi phiên bản đầu tiên này; quản trị viên có thể lọc và xuất danh sách từ `/admin/students` để chủ động thông báo.
