# Feature Specification: Thu Thập & Màn Hình Danh Sách Giảng Viên Từ Job 7 (SĐT & Email TKB)

**Feature Branch**: `016-lecturers-directory-job7`

**Created**: 2026-12-30

**Status**: Draft

**Input**: User description: "ở Job 7: SĐT & Email TKB API lấy thông tin sẽ lấy được cả thông tin giảng viên. Tạo 1 menu và màn hình để hiển thị tất cả giảng viên. Bao gồm mã giảng viên, họ và tên, sdt"

## Clarifications

### Session 2026-12-30

- Q: Ai sẽ được nhìn thấy menu Danh Sách Giảng Viên và có quyền xem thông tin (Mã giảng viên, Họ và tên, Số điện thoại) trên màn hình này? → A: **Tất cả người dùng đã đăng nhập** — Sinh viên, Lớp trưởng và Quản trị viên đều thấy mục menu **Danh Sách Giảng Viên** trong nhóm điều hướng chung và được tra cứu toàn bộ danh sách giảng viên (Mã giảng viên, Họ và tên, SĐT); người dùng chưa đăng nhập bị chặn truy cập. Thao tác kích hoạt chạy Job 7 vẫn giữ riêng cho Quản trị viên.
- Q: Ngoài việc tự động thu thập giảng viên mỗi khi chạy Job 7, hệ thống có cần hỗ trợ quét bổ sung giảng viên từ dữ liệu Thời khóa biểu đã lưu sẵn trong hệ thống để hiển thị ngay lập tức không? → A: **Thu thập tự động trong Job 7 + Nút Admin "Đồng bộ từ dữ liệu TKB đã lưu"** — Job 7 tự động trích xuất giảng viên ở mọi đợt chạy, đồng thời trên màn hình Danh Sách Giảng Viên hiển thị thêm nút riêng cho **Quản trị viên** để trích xuất nhanh giảng viên từ dữ liệu thời khóa biểu/đăng ký môn học đã lưu sẵn trên hệ thống (không cần gọi cổng trường) và hiển thị tóm tắt số giảng viên vừa thêm/cập nhật.
- Q: Ngoài 3 cột thông tin chính (Mã giảng viên, Họ và tên, Số điện thoại) cùng tìm kiếm/lọc/sắp xếp, màn hình Danh Sách Giảng Viên có cần hiển thị thêm thông tin hoặc thao tác nào khác trong đợt này không? → A: **Đầy đủ quản trị cho Admin (sửa tay SĐT/ghi chú + Môn giảng dạy + Xuất Excel)** — mọi người dùng đã đăng nhập đều xem được **Mã giảng viên**, **Họ và tên**, **Số điện thoại**, **Môn giảng dạy** (gom tự động không trùng từ TKB), **Ghi chú** (nếu có) và **Cập nhật gần nhất**; riêng **Quản trị viên** có thêm quyền **chỉnh sửa thủ công** (Họ tên, Số điện thoại, Ghi chú) và **Xuất Excel** theo bộ lọc hiện tại.
- Q: Khi dữ liệu thời khóa biểu từ cổng trường có Họ và tên giảng viên (và có thể có SĐT) nhưng thiếu Mã giảng viên, hệ thống nên xử lý bản ghi đó như thế nào? → A: **Vẫn lưu đầy đủ & chống trùng theo Họ tên + SĐT** — nếu có Mã giảng viên thì định danh duy nhất theo Mã GV; nếu thiếu Mã GV thì vẫn lưu và hiển thị **"Chưa có mã"** ở cột Mã giảng viên, chống trùng lặp theo cặp Họ và tên chuẩn hóa + Số điện thoại (hoặc Họ và tên chuẩn hóa nếu chưa có SĐT), và tự động điền bổ sung/hợp nhất Mã giảng viên khi các đợt đồng bộ sau trả về mã.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Tự động thu thập và lưu trữ thông tin giảng viên trong quá trình chạy Job 7 (Priority: P1)

Khi **Job 7: SĐT & Email TKB** được thực thi (theo lịch tự động định kỳ hoặc khi Quản trị viên kích hoạt chạy thủ công / quét lại toàn bộ), song song với việc thu thập thông tin liên hệ sinh viên và đồng bộ điểm học tập hiện có, hệ thống tự động trích xuất toàn bộ thông tin giảng viên xuất hiện trong dữ liệu thời khóa biểu và danh sách tổ học trả về từ cổng đào tạo từ xa. Các thông tin được trích xuất tối thiểu bao gồm **Mã giảng viên**, **Họ và tên giảng viên** và **Số điện thoại** (đã chuẩn hóa định dạng và loại bỏ giá trị rác/trống). Hệ thống lưu trữ bền vững danh mục giảng viên theo định danh duy nhất (không tạo bản ghi trùng lặp khi nhiều sinh viên hoặc nhiều tổ học có chung một giảng viên), tự động bổ sung hoặc cập nhật thông tin còn thiếu ở các đợt chạy sau, đồng thời thống kê số lượng giảng viên thu thập/cập nhật trong báo cáo kết quả đợt chạy Job 7.

**Why this priority**: Việc trích xuất và lưu trữ chính xác, không trùng lặp dữ liệu giảng viên ngay trong luồng chạy sẵn có của Job 7 là nguồn dữ liệu gốc để màn hình danh sách giảng viên có dữ liệu đầy đủ mà không phát sinh thêm lượt gọi dư thừa tới cổng trường.

**Independent Test**: Có thể kiểm chứng độc lập bằng cách chạy một đợt Job 7 với dữ liệu tổ học chứa nhiều giảng viên (bao gồm trường hợp 1 giảng viên dạy nhiều tổ học/nhiều học kỳ, giảng viên có SĐT định dạng `+84`/`0...`, giảng viên không có SĐT và giảng viên thiếu mã giảng viên); xác nhận danh mục giảng viên lưu đúng số lượng duy nhất không trùng lặp, SĐT được chuẩn hóa sạch, không làm gián đoạn thu thập SĐT/Email sinh viên hiện tại và báo cáo đợt chạy hiển thị số liệu giảng viên đã ghi nhận.

**Acceptance Scenarios**:

1. **Given** một đợt chạy Job 7 nhận được dữ liệu thời khóa biểu/tổ học có thông tin giảng viên gồm Mã giảng viên, Họ và tên và Số điện thoại, **When** Job 7 xử lý xong tổ học đó, **Then** hệ thống lưu mới bản ghi giảng viên với đầy đủ Mã giảng viên (chuẩn hóa viết hoa, bỏ khoảng trắng thừa), Họ và tên và Số điện thoại đã làm sạch.
2. **Given** cùng một giảng viên xuất hiện ở nhiều tổ học khác nhau, nhiều học kỳ khác nhau hoặc ở nhiều tài khoản sinh viên khác nhau trong cùng một đợt (hoặc nhiều đợt) Job 7, **When** hệ thống lưu dữ liệu giảng viên, **Then** hệ thống chỉ duy trì duy nhất một hồ sơ cho giảng viên đó (không tạo bản ghi trùng lặp), đồng thời cập nhật thời điểm ghi nhận gần nhất và bổ sung Số điện thoại nếu bản ghi cũ trước đó chưa có.
3. **Given** dữ liệu từ cổng trường trả về số điện thoại giảng viên có dấu cách/dấu chấm/tiền tố `+84` hoặc giá trị không hợp lệ (như chuỗi trống, `"null"`, `"N/A"`, ít hơn 8 chữ số), **When** hệ thống chuẩn hóa dữ liệu giảng viên, **Then** số điện thoại hợp lệ được chuẩn hóa thống nhất (ví dụ chuyển `+84...` về `0...`), còn giá trị rác/không hợp lệ bị bỏ qua để không ghi đè mất số điện thoại hợp lệ đã lưu trước đó.
4. **Given** một bản ghi giảng viên từ cổng trường có Họ và tên cùng Số điện thoại nhưng tạm thời trống Mã giảng viên (hoặc ngược lại có Mã giảng viên nhưng thiếu SĐT), **When** Job 7 xử lý bản ghi đó, **Then** hệ thống vẫn xử lý an toàn mà không làm lỗi tiến trình Job 7 và không ảnh hưởng tới việc đồng bộ liên hệ sinh viên hay bảng điểm trong cùng đợt chạy.
5. **Given** đợt chạy Job 7 hoàn tất, **When** Quản trị viên xem tổng kết đợt chạy trên màn hình quản lý tác vụ đồng bộ, **Then** tổng kết hiển thị rõ số lượng giảng viên mới ghi nhận và số giảng viên được cập nhật bên cạnh các chỉ số sinh viên hiện có.

---

### User Story 2 - Menu điều hướng và màn hình hiển thị danh sách tất cả giảng viên (Priority: P1)

Mọi người dùng đã đăng nhập (**Sinh viên**, **Lớp trưởng** và **Quản trị viên**) truy cập thanh menu bên trái ở nhóm điều hướng chung sẽ thấy mục menu mới **Danh Sách Giảng Viên**. Khi chọn menu này, hệ thống mở màn hình hiển thị **tất cả giảng viên** đã được hệ thống thu thập, trình bày rõ ràng theo dạng bảng trên máy tính và thẻ gọn gàng trên điện thoại, hiển thị đầy đủ các cột thông tin cốt lõi theo yêu cầu: **STT**, **Mã giảng viên**, **Họ và tên**, **Số điện thoại** (hỗ trợ bấm gọi trực tiếp hoặc sao chép nhanh khi có SĐT, hiển thị rõ "Chưa cập nhật" nếu trống) cùng **Thời điểm cập nhật gần nhất**. Phía trên danh sách có các thẻ thống kê tổng quan (**Tổng số giảng viên**, **Giảng viên có SĐT**, **Giảng viên chưa có SĐT**) và phân trang rõ ràng để duyệt mượt mà khi danh sách có hàng trăm giảng viên.

**Why this priority**: Đây là giao diện trực tiếp mang lại giá trị tra cứu toàn bộ danh bạ giảng viên cho mọi người dùng đã đăng nhập theo đúng yêu cầu.

**Independent Test**: Có thể kiểm chứng độc lập bằng cả tài khoản Sinh viên, Lớp trưởng và Quản trị viên: mở menu điều hướng, bấm chọn mục **Danh Sách Giảng Viên**, xác nhận đường dẫn/trạng thái menu được đánh dấu đang chọn, bảng hiển thị chính xác Mã giảng viên, Họ và tên, Số điện thoại của tất cả giảng viên đã lưu trong hệ thống, thẻ thống kê tổng quan khớp chính xác tổng số bản ghi và giao diện hiển thị trọn vẹn không tràn khung trên cả màn hình máy tính lẫn điện thoại.

**Acceptance Scenarios**:

1. **Given** người dùng đã đăng nhập bằng tài khoản bất kỳ (**Sinh viên**, **Lớp trưởng** hoặc **Quản trị viên**), **When** người dùng mở thanh menu điều hướng bên trái, **Then** mục menu **Danh Sách Giảng Viên** hiển thị rõ ràng và cho phép chuyển sang màn hình danh sách giảng viên ngay khi bấm.
2. **Given** hệ thống đã thu thập danh sách giảng viên từ Job 7, **When** người dùng đã đăng nhập mở màn hình **Danh Sách Giảng Viên**, **Then** màn hình hiển thị các thẻ thống kê (Tổng số giảng viên, Có SĐT, Chưa có SĐT) và danh sách đầy đủ tất cả giảng viên gồm tối thiểu các thông tin: **Mã giảng viên**, **Họ và tên**, **Số điện thoại** và **Cập nhật gần nhất**.
3. **Given** một giảng viên chưa có số điện thoại trong hệ thống, **When** dòng dữ liệu của giảng viên đó được hiển thị trên màn hình, **Then** cột Số điện thoại hiển thị gọn gàng trạng thái "Chưa cập nhật" thay vì để trống gây nhầm lẫn hoặc hiển thị giá trị lỗi.
4. **Given** hệ thống chưa có bản ghi giảng viên nào (hoặc Quản trị viên muốn bổ sung nhanh từ dữ liệu TKB đã đồng bộ sẵn), **When** Quản trị viên bấm nút **Đồng bộ từ dữ liệu TKB đã lưu** trên màn hình Danh Sách Giảng Viên, **Then** hệ thống trích xuất ngay giảng viên từ dữ liệu thời khóa biểu/đăng ký môn học đã lưu sẵn trong hệ thống mà không gọi cổng trường, thông báo số giảng viên vừa thêm mới/cập nhật và tải lại danh sách; nếu vẫn trống thì hiển thị lối tắt tới **Job Global / Tác Vụ Tự Động** để chạy **Job 7** (người dùng không phải Quản trị viên không thấy nút này và chỉ thấy trạng thái trống thân thiện).

---

### User Story 3 - Tìm kiếm, lọc, sắp xếp và thao tác nhanh trên danh sách giảng viên (Priority: P2)

Trên màn hình **Danh Sách Giảng Viên**, người dùng đã đăng nhập có thể nhanh chóng tìm đúng giảng viên cần liên hệ bằng ô **tìm kiếm tức thì** theo **Mã giảng viên**, **Họ và tên** (hỗ trợ tìm có dấu và không dấu tiếng Việt) hoặc **Số điện thoại**; lọc danh sách theo trạng thái liên hệ (**Tất cả**, **Có số điện thoại**, **Chưa có số điện thoại**); sắp xếp danh sách theo **Mã giảng viên**, **Họ và tên** hoặc **Thời điểm cập nhật gần nhất**; và thực hiện sao chép nhanh số điện thoại hoặc gọi điện trực tiếp chỉ với một thao tác bấm.

**Why this priority**: Khi số lượng giảng viên lên tới hàng trăm người qua nhiều học kỳ, khả năng tìm kiếm không dấu, lọc theo SĐT, sắp xếp và sao chép nhanh giúp người dùng tra cứu trong vài giây thay vì cuộn thủ công qua nhiều trang.

**Independent Test**: Có thể kiểm chứng độc lập trên màn hình Danh Sách Giảng Viên với tập dữ liệu mẫu gồm nhiều giảng viên (có dấu tiếng Việt, có/không có SĐT): thử tìm theo một phần Mã giảng viên, tìm theo họ tên không dấu, tìm theo 4 số cuối SĐT, lọc riêng "Có SĐT" và "Chưa có SĐT", đổi thứ tự sắp xếp và bấm sao chép SĐT; xác nhận kết quả lọc và đếm số bản ghi khớp 100%.

**Acceptance Scenarios**:

1. **Given** màn hình Danh Sách Giảng Viên có nhiều giảng viên, **When** người dùng nhập một phần **Mã giảng viên**, **Họ và tên** (có dấu hoặc không dấu) hoặc **Số điện thoại** vào ô tìm kiếm, **Then** danh sách cập nhật nhanh hiển thị đúng các giảng viên khớp từ khóa cùng tổng số kết quả tìm thấy.
2. **Given** người dùng chọn bộ lọc **Có số điện thoại** hoặc **Chưa có số điện thoại**, **When** bộ lọc được áp dụng, **Then** chỉ các giảng viên thỏa mãn điều kiện số điện thoại được hiển thị và phân trang được đặt lại về trang đầu tiên.
3. **Given** người dùng thay đổi tiêu chí sắp xếp (Mã giảng viên A→Z / Z→A, Họ và tên A→Z / Z→A, hoặc Cập nhật mới nhất), **When** danh sách được tải lại, **Then** thứ tự hiển thị tuân thủ chính xác tiêu chí sắp xếp đã chọn xuyên suốt các trang.
4. **Given** một giảng viên có số điện thoại hợp lệ, **When** người dùng bấm nút sao chép SĐT (hoặc bấm vào liên kết gọi điện trên điện thoại), **Then** số điện thoại sạch được sao chép ngay vào bộ nhớ tạm kèm phản hồi xác nhận ngắn gọn (hoặc mở ứng dụng gọi điện tương ứng).

---

### User Story 4 - Bảo mật xác thực truy cập và an toàn vận hành Job 7 (Priority: P2)

Danh bạ giảng viên (bao gồm số điện thoại liên hệ) chỉ mở cho **người dùng đã đăng nhập hợp lệ** (Sinh viên, Lớp trưởng và Quản trị viên); mọi yêu cầu từ khách chưa đăng nhập hoặc phiên đăng nhập không hợp lệ đều bị từ chối tuyệt đối. Quyền kích hoạt chạy **Job 7** và chế độ **Quét lại toàn bộ** vẫn giữ riêng cho **Quản trị viên**. Đồng thời, việc bổ sung trích xuất giảng viên trong Job 7 vận hành hoàn toàn an toàn, không làm chậm đáng kể đợt chạy, không làm thất bại lượt đồng bộ sinh viên/điểm nếu dữ liệu giảng viên bị thiếu trường.

**Why this priority**: Đảm bảo danh bạ giảng viên không bị công khai ra ngoài internet cho người chưa đăng nhập, giữ nguyên phân quyền vận hành Job 7 cho Quản trị viên và đảm bảo độ ổn định tuyệt đối của Job 7 không gây hồi quy.

**Independent Test**: Có thể kiểm chứng độc lập bằng 3 bước: (1) ở trạng thái chưa đăng nhập — xác nhận không thấy menu và bị từ chối truy cập khi yêu cầu lấy dữ liệu danh sách giảng viên; đăng nhập bằng Sinh viên, Lớp trưởng và Admin — xác nhận cả 3 vai trò đều xem và tìm kiếm được danh sách giảng viên; (2) chạy Job 7 với cả tài khoản liên kết cổng và tài khoản mật khẩu mặc định khi dữ liệu giảng viên có bản ghi rỗng/thiếu trường — xác nhận lượt đồng bộ SĐT/Email sinh viên và điểm vẫn thành công 100%; (3) chạy Job 7 ở chế độ quét lại toàn bộ — xác nhận các tổ học đã quét trước đó vẫn thu thập đầy đủ giảng viên vào danh sách.

**Acceptance Scenarios**:

1. **Given** người dùng **chưa đăng nhập** (hoặc phiên đăng nhập đã hết hạn), **When** người dùng cố gắng truy cập màn hình hoặc yêu cầu dữ liệu Danh Sách Giảng Viên, **Then** hệ thống từ chối truy cập tuyệt đối và không trả về bất kỳ thông tin hay số điện thoại giảng viên nào.
2. **Given** người dùng đã đăng nhập với vai trò **Sinh viên**, **Lớp trưởng** hoặc **Quản trị viên**, **When** người dùng mở màn hình Danh Sách Giảng Viên, **Then** hệ thống hiển thị đầy đủ danh sách giảng viên để tra cứu (chỉ Quản trị viên mới có quyền kích hoạt chạy/quét lại Job 7).
3. **Given** Quản trị viên chạy **Job 7** ở chế độ **Quét lại toàn bộ** (để thu thập giảng viên từ các tổ học đã từng quét sinh viên trước khi có tính năng này), **When** Job 7 xử lý lại các tổ học đó, **Then** hệ thống thu thập đầy đủ thông tin giảng viên (Mã giảng viên, Họ và tên, SĐT) vào danh mục giảng viên mà không tạo trùng lặp sinh viên hay ghi đè dữ liệu sinh viên hiện có.
4. **Given** một tổ học trong Job 7 không có dữ liệu giảng viên hoặc cấu trúc trường giảng viên bị thiếu, **When** Job 7 chạy qua tổ học đó, **Then** hệ thống bỏ qua an toàn phần giảng viên của tổ học đó và tiếp tục hoàn tất thu thập SĐT/Email sinh viên và điểm bình thường.

---

### Edge Cases

- **Cùng một tổ học có nhiều dòng lịch học hoặc nhiều giảng viên đồng giảng dạy**: Hệ thống trích xuất toàn bộ các giảng viên riêng biệt xuất hiện trong các dòng lịch/tổ học đó thay vì chỉ lấy giảng viên đầu tiên, không bỏ sót giảng viên phụ giảng/thực hành.
- **Giảng viên thay đổi số điện thoại hoặc trước đó chưa có SĐT, đợt Job 7 sau mới có SĐT**: Nếu bản ghi giảng viên hiện chưa có SĐT (hoặc SĐT mới hợp lệ khác bản ghi cũ), hệ thống cập nhật SĐT hợp lệ mới nhất và ghi nhận mốc thời gian cập nhật; nếu đợt mới trả về SĐT trống/rác thì tuyệt đối **không** xóa mất SĐT hợp lệ đã có trước đó.
- **Dữ liệu từ cổng trường có Họ và tên giảng viên (và có thể có SĐT) nhưng thiếu Mã giảng viên**: Hệ thống vẫn lưu đầy đủ và hiển thị rõ trạng thái **"Chưa có mã"** ở cột Mã giảng viên; chống trùng lặp theo Họ và tên chuẩn hóa + Số điện thoại (hoặc Họ và tên chuẩn hóa khi chưa có SĐT), đồng thời tự động hợp nhất và bổ sung Mã giảng viên nếu các đợt Job 7 / đồng bộ TKB sau trả về mã tương ứng.
- **Hai sinh viên được xử lý đồng thời trong cùng đợt Job 7 cùng gặp một giảng viên mới**: Hệ thống xử lý tranh chấp ghi đồng thời an toàn để chỉ tạo đúng một bản ghi giảng viên duy nhất, không phát sinh lỗi trùng khóa làm hỏng lượt xử lý của sinh viên.
- **Số điện thoại chứa nhiều số ngăn cách nhau hoặc ký tự định dạng đặc biệt (ví dụ `0912.345.678`, `(+84) 912-345-678`)**: Bộ chuẩn hóa làm sạch định dạng về chuỗi số gọn gàng, giữ nguyên số `0` ở đầu để bấm gọi và tìm kiếm chính xác.
- **Tổ học đã được đánh dấu "đã quét" từ trước khi tính năng thu thập giảng viên ra mắt**: Với đợt chạy thường, các tổ học mới sẽ tự động thu thập cả giảng viên; với các tổ học cũ đã quét từ trước, Quản trị viên có thể thu thập đầy đủ giảng viên khi chạy **Job 7 ở chế độ Quét lại toàn bộ** (và hệ thống cũng tận dụng trích xuất giảng viên ngay tại bước đọc danh sách học kỳ/tổ học của Job 7 mà không cần phụ thuộc hoàn toàn vào việc tổ học đã quét danh sách sinh viên hay chưa).
- **Danh sách giảng viên có số lượng lớn (vài trăm đến hàng nghìn giảng viên)**: Màn hình hỗ trợ phân trang, tìm kiếm và lọc ổn định, phản hồi nhanh mà không gây giật lag trình duyệt.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Hệ thống PHẢI mở rộng luồng xử lý của **Job 7: SĐT & Email TKB** (áp dụng cho cả tài khoản liên kết cổng QLDTTX lẫn tài khoản mật khẩu mặc định, cả chạy tự động định kỳ lẫn chạy thủ công / quét lại toàn bộ) để tự động trích xuất thông tin giảng viên từ dữ liệu thời khóa biểu và danh sách tổ học trả về từ cổng trường.
- **FR-002**: Đối với mỗi giảng viên được phát hiện trong Job 7 (hoặc khi đồng bộ từ dữ liệu TKB đã lưu), hệ thống PHẢI trích xuất và chuẩn hóa các trường dữ liệu sau:
  - **Mã giảng viên** (cắt khoảng trắng thừa, chuẩn hóa chữ hoa đồng nhất).
  - **Họ và tên giảng viên** (cắt khoảng trắng thừa, loại bỏ giá trị rỗng/rác).
  - **Số điện thoại giảng viên** (làm sạch ký tự phân cách, chuẩn hóa `+84` → `0`, loại bỏ giá trị rác hoặc không hợp lệ).
  - **Môn giảng dạy** (gom danh sách tên/mã môn học duy nhất không trùng lặp mà giảng viên phụ trách từ dữ liệu TKB/tổ học).
- **FR-003**: Hệ thống PHẢI lưu trữ bền vững danh mục giảng viên với cơ chế chống trùng lặp hai tầng rõ ràng:
  - Ưu tiên định danh duy nhất theo **Mã giảng viên** khi có mã.
  - Khi bản ghi từ cổng trường có Họ và tên nhưng thiếu Mã giảng viên, hệ thống vẫn PHẢI lưu đầy đủ (hiển thị **"Chưa có mã"** trên giao diện), chống trùng lặp theo cặp **Họ và tên chuẩn hóa + Số điện thoại** (hoặc **Họ và tên chuẩn hóa** nếu chưa có SĐT) và tự động bổ sung/hợp nhất **Mã giảng viên** nếu đợt đồng bộ sau trả về mã.
  - Không bao giờ ghi đè mất **Họ và tên**, **Số điện thoại** hợp lệ hoặc **Ghi chú** đã có (đặc biệt là thông tin do Quản trị viên chỉnh sửa thủ công) bằng giá trị trống hoặc rác từ các đợt đồng bộ sau.
  - Tự động bổ sung SĐT nếu bản ghi hiện đang trống, hợp nhất thêm các **Môn giảng dạy** mới phát hiện mà không làm mất danh sách môn đã ghi nhận, xử lý an toàn khi ghi đồng thời trong Job 7, và cập nhật dấu thời gian đồng bộ gần nhất.
- **FR-004**: Việc trích xuất thông tin giảng viên trong Job 7 PHẢI tận dụng ngay dữ liệu tổ học/thời khóa biểu đã lấy về trong lượt chạy Job 7 (kể cả khi tổ học đó đã quét danh sách sinh viên trước đó nếu thông tin giảng viên nằm sẵn ở bước lấy danh sách môn học kỳ), không làm phát sinh thêm yêu cầu dư thừa tới cổng trường và không làm ảnh hưởng tới kết quả thu thập SĐT/Email sinh viên hay điểm học tập nếu bước xử lý giảng viên gặp thiếu dữ liệu.
- **FR-005**: Hệ thống PHẢI bổ sung chỉ số thống kê giảng viên (số giảng viên mới thêm / số giảng viên cập nhật) vào kết quả tổng hợp của đợt chạy **Job 7** trên màn hình quản lý tác vụ đồng bộ.
- **FR-006**: Hệ thống PHẢI bổ sung một mục menu điều hướng mới mang tên **Danh Sách Giảng Viên** trong nhóm menu chung dành cho **tất cả người dùng đã đăng nhập** trên thanh điều hướng chính (hỗ trợ cả điều hướng trực tiếp qua đường dẫn chuyên biệt và làm nổi bật trạng thái đang chọn).
- **FR-007**: Hệ thống PHẢI xây dựng màn hình **Danh Sách Giảng Viên** hiển thị tất cả giảng viên đã thu thập với bố cục phản hồi tốt trên cả máy tính (bảng dữ liệu) và thiết bị di động (danh sách thẻ), bao gồm:
  - Các thẻ thống kê tổng quan: **Tổng số giảng viên**, **Có số điện thoại**, **Chưa có số điện thoại**.
  - Các cột dữ liệu hiển thị: **STT**, **Mã giảng viên**, **Họ và tên**, **Số điện thoại** (kèm nút sao chép nhanh và liên kết gọi trực tiếp khi có SĐT; hiển thị "Chưa cập nhật" khi trống), **Môn giảng dạy** (danh sách môn học giảng viên phụ trách dạng thẻ gọn), **Ghi chú** (nếu có) và **Cập nhật gần nhất**; riêng **Quản trị viên** có thêm nút **Sửa** trên từng dòng.
  - Thanh phân trang và hiển thị rõ tổng số bản ghi đang xem.
- **FR-008**: Màn hình **Danh Sách Giảng Viên** PHẢI hỗ trợ:
  - Tìm kiếm tức thì theo **Mã giảng viên**, **Họ và tên** (không phân biệt hoa/thường và hỗ trợ tìm có dấu/không dấu tiếng Việt), **Số điện thoại** và **Môn giảng dạy**.
  - Bộ lọc trạng thái số điện thoại: **Tất cả**, **Có SĐT**, **Chưa có SĐT**.
  - Sắp xếp theo **Mã giảng viên**, **Họ và tên** hoặc **Cập nhật gần nhất** (tăng dần / giảm dần).
  - Nút làm mới danh sách, trạng thái trống thân thiện; và riêng cho **Quản trị viên**:
    - Nút **Đồng bộ từ dữ liệu TKB đã lưu** để trích xuất ngay giảng viên từ dữ liệu thời khóa biểu/đăng ký môn học đã lưu sẵn kèm lối tắt tới **Job Global / Tác Vụ Tự Động**.
    - Biểu mẫu **chỉnh sửa thủ công** thông tin giảng viên (**Họ và tên**, **Số điện thoại** có kiểm tra định dạng hợp lệ, **Ghi chú**) kèm ghi nhận nhật ký hoạt động.
    - Nút **Xuất Excel (XLSX)** xuất toàn bộ danh sách giảng viên khớp bộ lọc hiện tại (giữ nguyên số `0` đầu của SĐT và hỗ trợ đầy đủ tiếng Việt UTF-8).
- **FR-009**: Hệ thống PHẢI áp dụng kiểm soát xác thực và phân quyền rõ ràng cho tính năng này:
  - Mọi người dùng **đã đăng nhập hợp lệ** (**Sinh viên**, **Lớp trưởng**, **Quản trị viên**) đều nhìn thấy mục menu **Danh Sách Giảng Viên** và có quyền xem, tìm kiếm, lọc và sao chép thông tin liên hệ giảng viên.
  - Mọi yêu cầu từ **người dùng chưa đăng nhập** hoặc phiên đăng nhập không hợp lệ đều PHẢI bị từ chối tuyệt đối và không được phép tiết lộ bất kỳ thông tin hay số điện thoại giảng viên nào.
  - Quyền kích hoạt chạy **Job 7**, chế độ **Quét lại toàn bộ**, thao tác **Đồng bộ từ dữ liệu TKB đã lưu**, **Chỉnh sửa thủ công giảng viên** và **Xuất Excel** chỉ dành riêng cho **Quản trị viên** (từ chối tuyệt đối nếu Sinh viên hoặc Lớp trưởng gọi trực tiếp các thao tác này).

### Key Entities *(include if feature involves data)*

- **Giảng viên (Lecturer)**: Đại diện cho một giảng viên được thu thập từ cổng đào tạo từ xa thông qua Job 7 (hoặc đồng bộ từ dữ liệu TKB đã lưu), gồm các thuộc tính: **Mã giảng viên** (định danh duy nhất khi có), **Họ và tên**, **Số điện thoại** (đã chuẩn hóa), **Danh sách môn giảng dạy** (tập hợp không trùng lặp tên/mã môn học phụ trách), **Ghi chú** (do Quản trị viên bổ sung), cờ bảo vệ chỉnh sửa thủ công (tránh Job 7 ghi đè SĐT/họ tên do Admin sửa), thời điểm phát hiện lần đầu và thời điểm cập nhật gần nhất.
- **Tổng hợp kết quả Giảng viên của Đợt chạy Job 7 (Job 7 Lecturer Sync Summary)**: Các chỉ số đếm bổ sung trong báo cáo đợt chạy Job 7 gồm số giảng viên phát hiện, số giảng viên tạo mới và số giảng viên được cập nhật thông tin liên hệ.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: **100%** giảng viên có đầy đủ thông tin hợp lệ xuất hiện trong phản hồi thời khóa biểu/tổ học của một đợt chạy **Job 7** được lưu trữ đầy đủ vào danh mục giảng viên với **0%** bản ghi trùng lặp theo Mã giảng viên.
- **SC-002**: **100%** số điện thoại giảng viên hợp lệ được làm sạch về định dạng chuẩn (giữ nguyên số `0` đầu, không chứa giá trị rác) và **0%** trường hợp số điện thoại hợp lệ đã lưu trước đó bị ghi đè thành trống bởi dữ liệu thiếu.
- **SC-003**: Người dùng đã đăng nhập mở menu **Danh Sách Giảng Viên**, tìm kiếm một giảng viên theo Mã giảng viên, Họ tên hoặc SĐT và sao chép được số điện thoại trong vòng dưới **5 giây** (thời gian tải danh sách dưới **2 giây** cho tới 2.000 giảng viên).
- **SC-004**: **0%** sự cố rò rỉ dữ liệu ra ngoài hệ thống — **100%** yêu cầu từ khách chưa đăng nhập vào màn hình hoặc dữ liệu danh sách giảng viên đều bị chặn hoàn toàn, trong khi **100%** tài khoản đã đăng nhập hợp lệ (Sinh viên, Lớp trưởng, Quản trị viên) đều tra cứu được thông suốt.
- **SC-005**: **0%** gián đoạn hoặc suy giảm tỷ lệ thành công của các chức năng hiện hữu trong **Job 7** (thu thập SĐT/Email sinh viên và đồng bộ điểm cho tài khoản mật khẩu mặc định) sau khi bổ sung bước thu thập giảng viên.

## Assumptions

- **Phạm vi phân quyền truy cập**: Mọi người dùng **đã đăng nhập hợp lệ** (**Sinh viên**, **Lớp trưởng** và **Quản trị viên**) đều có thể nhìn thấy menu và tra cứu **Danh Sách Giảng Viên** (Mã giảng viên, Họ và tên, Số điện thoại); khách chưa đăng nhập bị chặn hoàn toàn. Thao tác kích hoạt chạy hoặc cấu hình **Job 7** vẫn giữ riêng cho **Quản trị viên**.
- **Các trường dữ liệu hiển thị và thao tác quản trị**: Màn hình hiển thị đầy đủ **Mã giảng viên**, **Họ và tên**, **Số điện thoại**, **Môn giảng dạy** (gom tự động từ dữ liệu TKB), **Ghi chú** (nếu có) và **Cập nhật gần nhất** cho tất cả người dùng đã đăng nhập; riêng **Quản trị viên** có thêm quyền **sửa tay Họ tên/SĐT/Ghi chú** (được bảo vệ không bị ghi đè ngược bởi Job 7), nút **Đồng bộ từ dữ liệu TKB đã lưu** và **Xuất Excel (XLSX)** theo bộ lọc hiện tại. Việc xóa giảng viên hoặc tạo mới giảng viên thủ công từ đầu không bắt buộc trong đợt này (giảng viên được tạo tự động từ dữ liệu TKB/Job 7).
- **Nguồn thu thập dữ liệu**: Dữ liệu giảng viên được thu thập tự động thông qua các lượt chạy **Job 7: SĐT & Email TKB** (cả tự động định kỳ lẫn chạy thủ công), kết hợp nút **Đồng bộ từ dữ liệu TKB đã lưu** dành riêng cho Quản trị viên trên màn hình Danh Sách Giảng Viên để trích xuất nhanh dữ liệu đã có sẵn trong hệ thống mà không gọi thêm lên cổng trường.
- **Khả năng có sẵn của trường Mã giảng viên trên cổng trường**: Trong quá trình đồng bộ từ cổng trường, hệ thống chấp nhận khả năng tên trường mã/tên/SĐT giảng viên có biến thể giữa các phản hồi khác nhau của cổng QLDTTX (ví dụ ở bước lấy danh sách nhóm tổ học kỳ và/hoặc bước lấy danh sách sinh viên theo tổ học) và ưu tiên trích xuất đầy đủ nhất các trường có mặt thực tế.
- **Ngôn ngữ hiển thị**: Toàn bộ nhãn menu, tiêu đề màn hình, cột bảng, thẻ thống kê, thông báo trạng thái và bộ lọc được trình bày bằng **tiếng Việt** thống nhất với giao diện hệ thống hiện tại.
