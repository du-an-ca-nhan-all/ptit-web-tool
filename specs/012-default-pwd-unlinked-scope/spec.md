# Feature Specification: Mở Rộng Phạm Vi Kiểm Tra Mật Khẩu Mặc Định QLDTTX Cho Mọi Sinh Viên Chưa Liên Kết Cổng QLDTTX

**Feature Branch**: `012-default-pwd-unlinked-scope`

**Created**: 2026-12-27

**Status**: Draft

**Input**: User description: "thay đổi, không loại các bản ghi có trong User. chỉ loại nếu đã liên kết dldt"

## Clarifications

### Session 2026-12-27

- Q: Hệ thống nên xác định một sinh viên "đã liên kết cổng QLDTTX" để loại khỏi phạm vi kiểm tra mật khẩu mặc định theo điều kiện nào? → A: Chỉ loại khi sinh viên có liên kết cổng QLDTTX còn thông tin xác thực hợp lệ (có mật khẩu liên kết, phiên đăng nhập hoặc khóa làm mới phiên không rỗng).
- Q: Nếu một sinh viên trước đây đã có kết quả kiểm tra mật khẩu mặc định rồi sau đó liên kết cổng QLDTTX hợp lệ, hệ thống nên xử lý trạng thái kiểm tra đã lưu của sinh viên đó thế nào? → A: Giữ nguyên trạng thái kiểm tra mật khẩu mặc định đã lưu trước đó và chỉ không đưa sinh viên này vào các đợt kiểm tra mới.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Quét mật khẩu mặc định QLDTTX cho mọi sinh viên chưa liên kết cổng QLDTTX, bao gồm sinh viên đã có tài khoản hệ thống (Priority: P1)

Khi quản trị viên chạy tác vụ hàng loạt **Kiểm tra mật khẩu mặc định QLDTTX** (theo lịch định kỳ hoặc kích hoạt thủ công), hệ thống **không còn loại trừ** các sinh viên đã có tài khoản đăng nhập trong hệ thống. Thay vào đó, hệ thống đưa vào phạm vi kiểm tra **toàn bộ sinh viên có ngày sinh hợp lệ mà chưa liên kết cổng Quản lý đào tạo từ xa (QLDTTX)**, và **chỉ loại trừ** những sinh viên đã liên kết cổng QLDTTX hợp lệ. Nhờ vậy, hàng nghìn sinh viên đã được tạo sẵn tài khoản hệ thống nhưng chưa từng liên kết cổng QLDTTX vẫn được kiểm tra mật khẩu mặc định và bổ sung hồ sơ còn trống đầy đủ.

**Why this priority**: Đây là mục tiêu trực tiếp và cốt lõi nhất của yêu cầu — khắc phục việc bỏ sót phần lớn sinh viên (hơn 60% danh sách) chỉ vì họ có tài khoản đăng nhập hệ thống dù chưa từng liên kết cổng QLDTTX.

**Independent Test**: Có thể kiểm chứng độc lập bằng cách tạo nhóm sinh viên thử nghiệm gồm: (a) sinh viên chưa có tài khoản hệ thống và chưa liên kết QLDTTX, (b) sinh viên đã có tài khoản hệ thống nhưng chưa liên kết QLDTTX, (c) sinh viên đã có tài khoản hệ thống và đã liên kết QLDTTX hợp lệ; khi chạy tác vụ kiểm tra hàng loạt, nhóm (a) và (b) đều được đưa vào hàng đợi kiểm tra, còn nhóm (c) bị loại trừ.

**Acceptance Scenarios**:

1. **Given** một sinh viên đã có tài khoản đăng nhập trong hệ thống, có ngày sinh hợp lệ và **chưa liên kết cổng QLDTTX**, **When** tác vụ hàng loạt kiểm tra mật khẩu mặc định QLDTTX được khởi tạo, **Then** sinh viên này được đưa vào hàng đợi kiểm tra giống như sinh viên chưa có tài khoản hệ thống.
2. **Given** một sinh viên đã liên kết cổng QLDTTX hợp lệ, **When** tác vụ hàng loạt kiểm tra mật khẩu mặc định QLDTTX được khởi tạo (ở cả chế độ thường lẫn chế độ kiểm tra lại toàn bộ), **Then** sinh viên này bị loại khỏi hàng đợi và không bị kiểm tra mật khẩu mặc định.
3. **Given** một sinh viên đã có tài khoản hệ thống và đã liên kết các cổng khác (như hệ thống học trực tuyến hoặc cổng sinh viên khác) nhưng **chưa liên kết cổng QLDTTX**, **When** tác vụ hàng loạt được khởi tạo, **Then** sinh viên này vẫn nằm trong phạm vi được kiểm tra mật khẩu mặc định QLDTTX.
4. **Given** một sinh viên chưa liên kết cổng QLDTTX đã được xác nhận đổi mật khẩu ở lần quét trước, **When** tác vụ chạy ở chế độ mặc định (không chọn kiểm tra lại toàn bộ), **Then** sinh viên này vẫn được bỏ qua như quy tắc hiện hành; nếu chọn kiểm tra lại toàn bộ, sinh viên này được đưa vào kiểm tra lại.

---

### User Story 2 - Đồng bộ quyền kiểm tra mật khẩu mặc định cho từng sinh viên tại trang Quản lý sinh viên (Priority: P2)

Khi quản trị viên thao tác trên trang **Quản lý toàn bộ sinh viên** (bảng danh sách trên máy tính, danh sách thẻ trên di động, và ngăn chi tiết hồ sơ sinh viên), nút **Kiểm tra mật khẩu mặc định QLDTTX** cho từng sinh viên hoạt động thống nhất với phạm vi mới: cho phép kiểm tra đối với cả sinh viên đã có tài khoản đăng nhập hệ thống miễn là họ chưa liên kết cổng QLDTTX và có ngày sinh hợp lệ; chỉ từ chối hoặc vô hiệu hóa kiểm tra khi sinh viên đã liên kết cổng QLDTTX hợp lệ.

**Why this priority**: Đảm bảo tính nhất quán tuyệt đối giữa tác vụ quét hàng loạt và thao tác kiểm tra thủ công cho từng sinh viên, tránh tình huống hệ thống hàng loạt đã quét được nhưng quản trị viên không thể bấm kiểm tra lại từng cá nhân trên trang quản lý sinh viên.

**Independent Test**: Có thể kiểm chứng độc lập bằng cách mở trang quản lý sinh viên với tài khoản quản trị viên: xác nhận nút kiểm tra mật khẩu mặc định khả dụng và chạy thành công cho sinh viên đã có tài khoản hệ thống nhưng chưa liên kết QLDTTX, đồng thời bị vô hiệu hóa / từ chối kèm thông báo rõ ràng đối với sinh viên đã liên kết cổng QLDTTX.

**Acceptance Scenarios**:

1. **Given** quản trị viên đang xem một sinh viên đã có tài khoản hệ thống, có ngày sinh hợp lệ và chưa liên kết cổng QLDTTX tại trang quản lý sinh viên, **When** quản trị viên bấm kiểm tra mật khẩu mặc định QLDTTX cho sinh viên đó, **Then** hệ thống thực hiện kiểm tra, cập nhật trạng thái mật khẩu mặc định (và bổ sung hồ sơ trống nếu đang dùng mật khẩu mặc định) thành công.
2. **Given** quản trị viên đang xem một sinh viên đã liên kết cổng QLDTTX hợp lệ tại trang quản lý sinh viên, **When** xem hàng dữ liệu hoặc ngăn chi tiết sinh viên (hoặc gửi yêu cầu kiểm tra trực tiếp cho sinh viên đó), **Then** thao tác kiểm tra mật khẩu mặc định bị vô hiệu hóa hoặc từ chối kèm thông báo rõ rằng sinh viên đã liên kết cổng QLDTTX.

---

### User Story 3 - Cập nhật thống nhất mô tả phạm vi trên các màn hình quản trị (Priority: P3)

Khi quản trị viên xem mô tả tác vụ kiểm tra mật khẩu mặc định QLDTTX tại trang quản lý hàng đợi đồng bộ (thẻ kích hoạt nhanh, hộp thoại cài đặt lịch, mô tả loại tác vụ, thông báo kết quả hàng đợi) cũng như các chú thích hướng dẫn trên trang quản lý sinh viên, toàn bộ nội dung mô tả phản ánh chính xác phạm vi mới là **"sinh viên chưa liên kết cổng QLDTTX"** thay vì thông tin cũ là "sinh viên chưa có tài khoản hệ thống".

**Why this priority**: Tránh gây hiểu nhầm cho quản trị viên về số lượng sinh viên được đưa vào hàng đợi và lý do một sinh viên bị loại khỏi đợt kiểm tra.

**Independent Test**: Có thể kiểm chứng độc lập bằng cách rà soát toàn bộ nhãn mô tả, tooltip và thông báo phản hồi liên quan tới tác vụ kiểm tra mật khẩu mặc định trên hai màn hình quản trị, xác nhận không còn nội dung nào tuyên bố chỉ áp dụng cho "sinh viên chưa có tài khoản hệ thống".

**Acceptance Scenarios**:

1. **Given** quản trị viên mở màn hình quản lý hàng đợi đồng bộ và hộp thoại cài đặt lịch tự động, **When** đọc mô tả của tác vụ kiểm tra mật khẩu mặc định QLDTTX, **Then** mô tả ghi rõ áp dụng cho sinh viên chưa liên kết cổng QLDTTX.
2. **Given** quản trị viên di chuột vào nút kiểm tra bị khóa của một sinh viên đã liên kết QLDTTX trên trang quản lý sinh viên, **When** chú thích hiển thị, **Then** chú thích nêu rõ sinh viên đã liên kết cổng QLDTTX nên không cần kiểm tra mật khẩu mặc định.

---

### Edge Cases

- **Sinh viên vừa liên kết cổng QLDTTX trong lúc đợt quét đang chạy**: Nếu sinh viên được đưa vào hàng đợi lúc chưa liên kết, nhưng trước khi đến lượt xử lý đã hoàn tất liên kết cổng QLDTTX hợp lệ, bước xử lý cho sinh viên đó phải kiểm tra lại và bỏ qua an toàn thay vì tiếp tục thử mật khẩu ngày sinh.
- **Bản ghi liên kết cổng QLDTTX không còn thông tin xác thực hợp lệ (rỗng mật khẩu và rỗng phiên đăng nhập)**: Không được xem là đã liên kết cổng QLDTTX hợp lệ; sinh viên đó vẫn được phép đưa vào kiểm tra mật khẩu mặc định.
- **Sinh viên đã có tài khoản hệ thống nhưng thiếu hoặc sai định dạng ngày sinh**: Không bị loại vì có tài khoản hệ thống; thay vào đó được phân loại đúng là ngày sinh không hợp lệ (không gửi yêu cầu kiểm tra lên cổng trường).
- **Sinh viên đã có tài khoản hệ thống, chưa liên kết QLDTTX và đang dùng mật khẩu mặc định**: Khi kiểm tra thành công bằng mật khẩu ngày sinh, hệ thống vẫn chỉ dùng phiên tạm thời để bổ sung các trường hồ sơ còn trống rồi hủy phiên ngay, tuyệt đối không lưu mật khẩu ngày sinh và không tự ý tạo bản ghi liên kết cổng QLDTTX.
- **Sinh viên đã liên kết QLDTTX trước đó từng có trạng thái mật khẩu mặc định (ví dụ từng quét trước khi liên kết)**: Không bị đưa vào hàng đợi quét mới ở cả chế độ thường và chế độ kiểm tra lại toàn bộ.
- **Khử trùng với tác vụ thu thập liên hệ từ thời khóa biểu (Job 7)**: Khi mở rộng phạm vi giúp tăng số lượng sinh viên được xác nhận đang dùng mật khẩu mặc định, tác vụ thu thập liên hệ từ thời khóa biểu vẫn tự động ưu tiên tài khoản đã liên kết QLDTTX trước và khử trùng theo mã sinh viên nếu sinh viên sau này liên kết cổng QLDTTX.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Tác vụ hàng loạt **Kiểm tra mật khẩu mặc định QLDTTX** PHẢI bỏ điều kiện loại trừ sinh viên đã có tài khoản đăng nhập hệ thống, và lấy toàn bộ sinh viên trong hệ thống làm tập ứng viên ban đầu trước khi áp dụng điều kiện loại trừ theo trạng thái liên kết cổng QLDTTX.
- **FR-002**: Hệ thống CHỈ ĐƯỢC loại trừ khỏi phạm vi kiểm tra mật khẩu mặc định QLDTTX những sinh viên **đã có liên kết cổng QLDTTX hợp lệ**, tức tồn tại liên kết với cổng Quản lý đào tạo từ xa kèm ít nhất một thông tin xác thực còn giá trị không rỗng (mật khẩu liên kết, phiên đăng nhập hoặc khóa làm mới phiên); các bản ghi liên kết rỗng thông tin xác thực không bị loại trừ.
- **FR-003**: Sinh viên đã có tài khoản hệ thống và/hoặc đã liên kết các cổng khác (không phải cổng QLDTTX) nhưng **chưa có liên kết cổng QLDTTX hợp lệ** PHẢI được đưa vào phạm vi kiểm tra mật khẩu mặc định QLDTTX.
- **FR-004**: Bước kiểm tra cho từng sinh viên (cả khi chạy trong hàng đợi lẫn khi quản trị viên kích hoạt kiểm tra đơn lẻ tại trang quản lý sinh viên) PHẢI áp dụng cùng một quy tắc phạm vi: cho phép kiểm tra mọi sinh viên chưa có liên kết cổng QLDTTX hợp lệ, và bỏ qua/từ chối kèm lý do rõ ràng nếu sinh viên đã có liên kết cổng QLDTTX hợp lệ mà không xóa hay đặt lại trạng thái kiểm tra đã lưu trước đó của sinh viên.
- **FR-005**: Hệ thống PHẢI giữ nguyên toàn bộ quy tắc xử lý ngày sinh cho tập ứng viên mới: chuẩn hóa ngày sinh hợp lệ để kiểm tra; sinh viên chưa liên kết cổng QLDTTX nhưng thiếu hoặc sai định dạng ngày sinh được đánh dấu ngày sinh không hợp lệ mà không gửi yêu cầu đăng nhập lên cổng trường.
- **FR-006**: Hệ thống PHẢI giữ nguyên quy tắc chế độ quét: ở chế độ thường, bỏ qua sinh viên đã xác nhận đổi mật khẩu trước đó; ở chế độ kiểm tra lại toàn bộ, kiểm tra lại mọi sinh viên chưa liên kết cổng QLDTTX có ngày sinh hợp lệ.
- **FR-007**: Hệ thống PHẢI giữ nguyên toàn bộ nguyên tắc an toàn và bảo mật hiện có: tuyệt đối không lưu trữ, ghi nhật ký hay hiển thị mật khẩu ngày sinh hoặc phiên đăng nhập tạm thời; không tự tạo liên kết cổng QLDTTX từ phiên tạm; chỉ bổ sung các trường hồ sơ còn trống và không ghi đè dữ liệu hợp lệ đã có; giữ cơ chế ngắt mạch khi cổng trường lỗi liên tiếp.
- **FR-008**: Toàn bộ mô tả, chú thích và thông báo phản hồi liên quan tới tác vụ kiểm tra mật khẩu mặc định QLDTTX trên giao diện quản lý hàng đợi đồng bộ và trang quản lý sinh viên PHẢI cập nhật thống nhất sang phạm vi **"sinh viên chưa liên kết cổng QLDTTX"** (thay thế hoàn toàn các câu chữ cũ nói "sinh viên chưa có tài khoản hệ thống").

### Key Entities *(include if feature involves data)*

- **Tập Ứng Viên Kiểm Tra Mật Khẩu Mặc Định QLDTTX**: Toàn bộ hồ sơ sinh viên chưa có liên kết cổng QLDTTX hợp lệ (không phân biệt đã có hay chưa có tài khoản đăng nhập hệ thống).
- **Liên Kết Cổng QLDTTX Hợp Lệ**: Trạng thái sinh viên đã liên kết tài khoản cổng Quản lý đào tạo từ xa (QLDTTX) với thông tin xác thực hoặc phiên đồng bộ còn hiệu lực — là điều kiện loại trừ duy nhất theo nguồn tài khoản của tác vụ kiểm tra mật khẩu mặc định.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: **100%** sinh viên có ngày sinh hợp lệ và chưa liên kết cổng QLDTTX (kể cả sinh viên đã có tài khoản đăng nhập hệ thống) đều nằm trong phạm vi đủ điều kiện được đưa vào đợt kiểm tra mật khẩu mặc định QLDTTX khi chạy kiểm tra lại toàn bộ.
- **SC-002**: **0%** sinh viên đã liên kết cổng QLDTTX hợp lệ bị đưa vào hàng đợi hoặc bị thử đăng nhập mật khẩu mặc định bởi tác vụ hàng loạt hay thao tác kiểm tra đơn lẻ.
- **SC-003**: **100%** thao tác kiểm tra mật khẩu mặc định đơn lẻ tại trang quản lý sinh viên đối với sinh viên đã có tài khoản hệ thống nhưng chưa liên kết cổng QLDTTX hoạt động nhất quán với tác vụ hàng loạt.
- **SC-004**: **0** trường hợp lưu trữ mật khẩu ngày sinh, lưu phiên đăng nhập tạm thời hoặc ghi đè dữ liệu hồ sơ hợp lệ đã có khi phạm vi kiểm tra được mở rộng sang nhóm sinh viên đã có tài khoản hệ thống.
- **SC-005**: **100%** các vị trí mô tả và chú thích về phạm vi tác vụ kiểm tra mật khẩu mặc định trên giao diện quản trị phản ánh chính xác tiêu chí *"chưa liên kết cổng QLDTTX"*.

## Assumptions

- Một sinh viên được xác định là **đã liên kết cổng QLDTTX hợp lệ** theo đúng tiêu chuẩn hiện đang áp dụng chung cho các tác vụ đồng bộ cổng QLDTTX (lịch học, điểm, lịch thi, thu thập liên hệ từ thời khóa biểu): có bản ghi liên kết cổng QLDTTX kèm thông tin xác thực (mật khẩu liên kết hoặc phiên đăng nhập/làm mới phiên) không rỗng.
- Không bổ sung điều kiện loại trừ theo trạng thái học tập hay trạng thái đăng nhập tài khoản hệ thống (giữ nguyên tính bao quát cho mọi hồ sơ sinh viên chưa liên kết cổng QLDTTX).
- Chu kỳ tự động 50 ngày/lần, nhịp xử lý tuần tự an toàn, cơ chế ngắt mạch sau 5 lỗi cổng liên tiếp và quy tắc bổ sung hồ sơ trống hiện có của tác vụ kiểm tra mật khẩu mặc định được giữ nguyên không thay đổi.
- Các bản ghi sinh viên đã liên kết cổng QLDTTX sẽ giữ nguyên trạng thái kiểm tra mật khẩu mặc định hiện có trong hệ thống (không bị xóa dữ liệu lịch sử nếu trước đây từng có kết quả) và không bị quét mới.
