# Feature Specification: Thu Thập Số Điện Thoại Và Email Sinh Viên Từ Thời Khóa Biểu Học Kỳ

**Feature Branch**: `get-sdt-tu-thoi-khoa-bieu`

**Created**: 2026-12-25

**Status**: Draft

**Input**: User description: "ở trong `https://qldttx.pttc1.edu.vn/#/tkb-hocky` có API `https://qldttx.pttc1.edu.vn/api/sch/w-locdssinhvientheotohoc` sẽ lấy về được danh sách sinh viên học cùng môn đó và ở trong đó có số điện thoại và cả email. Thực hiện cấu hình một job 10 ngày chạy 1 lần để thực hiện chạy cho từng sinh viên đang có tài khoản để lấy về các số điện thoại, email và lưu vào cơ sở dữ liệu. Trong trường đã quét rồi thì thôi."

## Clarifications

### Session 2026-12-25

- Q: Khi tác vụ duyệt qua thời khóa biểu học kỳ của mỗi sinh viên, hệ thống nên quét các tổ học thuộc tất cả các học kỳ có sẵn hay chỉ quét học kỳ hiện tại? → A: Quét toàn bộ các học kỳ có trong thời khóa biểu học kỳ của từng sinh viên.
- Q: Tác vụ thu thập số điện thoại và email từ thời khóa biểu này nên được tách độc lập khỏi nút "Đồng bộ Tất cả" hay gộp chung vào "Đồng bộ Tất cả"? → A: Giữ hoàn toàn độc lập (không gộp vào "Đồng bộ Tất cả", chỉ chạy theo lịch 10 ngày riêng hoặc khi quản trị viên kích hoạt riêng tác vụ này).
- Q: Khi quản trị viên bấm chạy thủ công tác vụ thu thập số điện thoại và email từ thời khóa biểu, hệ thống nên luôn bỏ qua các tổ học đã quét hay có thêm tùy chọn quét lại toàn bộ (bỏ qua dấu vết đã quét)? → A: Mặc định bỏ qua tổ học đã quét, kèm tùy chọn mở rộng cho phép quản trị viên chọn "Quét lại toàn bộ" khi cần (trong cùng một đợt quét lại vẫn chống quét trùng giữa các sinh viên cùng tổ học).
- Q: Khi một tổ học trả về danh sách sinh viên rỗng (0 sinh viên), hệ thống nên đánh dấu tổ học đó là đã quét vĩnh viễn hay để chưa quét để chu kỳ 10 ngày sau kiểm tra lại? → A: Không đánh dấu đã quét vĩnh viễn khi danh sách rỗng (chỉ chống quét trùng trong cùng đợt chạy, chu kỳ 10 ngày sau tự động kiểm tra lại).
- Q: Khi quản trị viên chủ động bấm chạy thủ công tác vụ này, chu kỳ tự động 10 ngày có nên được tính lại từ lần chạy thủ công đó không? → A: Có — đặt lại mốc đếm chu kỳ 10 ngày sau mỗi đợt chạy hoàn tất (bao gồm cả đợt chạy tự động lẫn đợt chạy thủ công).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Tự động thu thập số điện thoại và email từ danh sách sinh viên học cùng tổ học theo lịch định kỳ 10 ngày (Priority: P1)

Hệ thống tự động chạy một tác vụ nền định kỳ (mặc định 10 ngày một lần) để duyệt qua các tài khoản sinh viên đã liên kết với cổng Quản lý đào tạo từ xa. Với mỗi tài khoản sinh viên, hệ thống lấy danh sách các tổ học trong thời khóa biểu học kỳ, sau đó truy xuất danh sách sinh viên học cùng từng tổ học để thu thập số điện thoại và email liên hệ và lưu vào hồ sơ sinh viên trong hệ thống. Các tổ học đã được quét trước đó sẽ được bỏ qua để tránh quét lặp lại không cần thiết.

**Why this priority**: Đây là mục tiêu cốt lõi giải quyết trực tiếp tình trạng thiếu hụt nghiêm trọng số điện thoại và email của danh sách sinh viên, tận dụng mạng lưới các sinh viên đã liên kết tài khoản để làm giàu dữ liệu liên hệ cho nhiều sinh viên khác học cùng môn.

**Independent Test**: Có thể kiểm chứng độc lập bằng cách chuẩn bị ít nhất 2 tài khoản sinh viên đã liên kết cổng trường có học chung ít nhất 1 tổ học và một số sinh viên cùng tổ học đang thiếu số điện thoại/email trong hệ thống; kích hoạt một đợt quét; xác nhận số điện thoại và email hợp lệ của các sinh viên học cùng môn được lưu vào hồ sơ, và tổ học chung chỉ bị quét một lần duy nhất thay vì quét lặp lại cho từng tài khoản.

**Acceptance Scenarios**:

1. **Given** hệ thống có nhiều sinh viên đã liên kết cổng Quản lý đào tạo từ xa và có các tổ học trong thời khóa biểu học kỳ chưa từng được quét, **When** đến chu kỳ chạy định kỳ 10 ngày (và tác vụ đang được bật), **Then** hệ thống tạo một đợt đồng bộ mới, lần lượt xử lý từng tài khoản sinh viên liên kết, truy xuất danh sách sinh viên của các tổ học chưa quét, bổ sung số điện thoại và email cho các sinh viên đã có hồ sơ bị trống và tạo mới hồ sơ cho các sinh viên học cùng môn chưa có trong hệ thống.
2. **Given** một tổ học đã từng được quét thành công trước đó (bởi một tài khoản khác trong cùng đợt chạy hoặc trong một đợt chạy trước), **When** tác vụ xử lý đến một tài khoản sinh viên có cùng tổ học đó, **Then** hệ thống nhận diện tổ học đã được quét và bỏ qua vĩnh viễn không truy xuất lại tổ học này.
3. **Given** tác vụ vừa hoàn tất một đợt chạy (tự động theo lịch hoặc chạy thủ công bởi quản trị viên), **When** hệ thống kiểm tra lịch chạy trong những ngày tiếp theo chưa đủ 10 ngày kể từ lần chạy hoàn tất gần nhất, **Then** hệ thống không tự động kích hoạt đợt chạy mới cho đến khi đủ chu kỳ 10 ngày.
4. **Given** một tài khoản sinh viên liên kết trong danh sách quét có phiên kết nối cũ đã hết hạn nhưng thông tin đăng nhập cổng trường đã lưu vẫn hợp lệ, **When** tác vụ chạy tới tài khoản đó, **Then** hệ thống tự động làm mới phiên kết nối và tiếp tục thu thập dữ liệu mà không làm gián đoạn các tài khoản còn lại.

---

### User Story 2 - Quản trị viên cấu hình lịch chạy, kích hoạt thủ công và theo dõi tiến độ quét (Priority: P2)

Quản trị viên có thể bật hoặc tắt tác vụ thu thập số điện thoại và email từ thời khóa biểu, điều chỉnh khung giờ chạy và chu kỳ số ngày (mặc định 10 ngày một lần), chủ động kích hoạt chạy thủ công ngay khi cần bổ sung dữ liệu, và theo dõi trạng thái, tiến độ cũng như kết quả chi tiết (số tổ học đã quét, số tổ học bỏ qua do đã quét, số sinh viên được cập nhật SĐT/email, lỗi phát sinh nếu có) ngay trên màn hình quản lý đồng bộ toàn hệ thống.

**Why this priority**: Giúp quản trị viên chủ động vận hành, kiểm thử ngay sau khi triển khai mà không phải chờ đủ 10 ngày, đồng thời dễ dàng kiểm soát hiệu quả thu thập dữ liệu và phát hiện lỗi xác thực hoặc lỗi kết nối từ cổng trường.

**Independent Test**: Có thể kiểm chứng độc lập bằng cách đăng nhập với quyền quản trị viên, mở phần cấu hình đồng bộ hệ thống, chỉnh bật/tắt, giờ chạy và chu kỳ ngày rồi lưu lại; sau đó bấm chạy thủ công tác vụ thu thập liên hệ từ thời khóa biểu và kiểm tra nhật ký đợt chạy hiển thị rõ số lượng sinh viên đã xử lý, số tổ học mới quét, số tổ học đã bỏ qua và số hồ sơ được bổ sung liên hệ.

**Acceptance Scenarios**:

1. **Given** quản trị viên mở màn hình cài đặt lịch đồng bộ tự động, **When** quản trị viên xem cấu hình tác vụ thu thập SĐT & email từ thời khóa biểu, **Then** hệ thống hiển thị đầy đủ trạng thái bật/tắt, giờ chạy trong ngày và chu kỳ lặp theo ngày (mặc định 10 ngày/lần) và cho phép lưu thay đổi.
2. **Given** quản trị viên muốn bổ sung dữ liệu liên hệ ngay lập tức (ví dụ đầu học kỳ mới), **When** quản trị viên bấm kích hoạt chạy thủ công tác vụ thu thập liên hệ từ thời khóa biểu (ở chế độ mặc định bỏ qua tổ học đã quét hoặc bật tùy chọn "Quét lại toàn bộ"), **Then** hệ thống xếp hàng và thực thi ngay một đợt quét theo chế độ đã chọn, đồng thời ghi nhận rõ tiến độ và kết quả tổng hợp sau khi hoàn tất.
3. **Given** một đợt quét đang chạy hoặc đã hoàn tất, **When** quản trị viên xem chi tiết đợt chạy, **Then** hệ thống hiển thị rõ tổng số tài khoản tham gia quét, số thành công/bỏ qua/thất bại, số tổ học đã quét mới, số tổ học bỏ qua vì đã quét rồi, số hồ sơ sinh viên được tạo mới và số hồ sơ sinh viên được bổ sung SĐT hoặc email.

---

### User Story 3 - Bảo toàn dữ liệu sạch và chống trùng lặp/lỗi trong quá trình lưu liên hệ (Priority: P2)

Khi lưu số điện thoại và email thu thập được từ danh sách sinh viên học cùng tổ học, hệ thống đảm bảo làm sạch dữ liệu (loại bỏ khoảng trắng thừa và các giá trị vô nghĩa), không ghi đè mất dữ liệu hợp lệ bằng giá trị trống, và tách biệt rõ thông tin lỗi ở từng tài khoản hoặc từng tổ học để một lỗi cục bộ không làm dừng toàn bộ đợt quét.

**Why this priority**: Dữ liệu từ cổng trường có thể chứa trường trống, định dạng không đồng nhất hoặc một vài tài khoản bị đổi mật khẩu; cơ chế làm sạch và cô lập lỗi đảm bảo chất lượng danh bạ sinh viên và độ ổn định khi chạy tự động không cần giám sát.

**Independent Test**: Có thể kiểm chứng độc lập bằng cách chạy đợt quét trên tập dữ liệu gồm sinh viên có giá trị SĐT/email hợp lệ, sinh viên có trường trống/ký tự rác từ cổng trường, và một tài khoản có mật khẩu cổng trường không hợp lệ; xác nhận tài khoản lỗi được ghi nhận riêng trong nhật ký, các tài khoản còn lại vẫn chạy hoàn tất, và không có hồ sơ nào bị ghi đè thành chuỗi rỗng hoặc giá trị rác.

**Acceptance Scenarios**:

1. **Given** một sinh viên đã tồn tại trong hệ thống và đã có sẵn số điện thoại hợp lệ nhưng còn trống email, **When** hệ thống thu thập được cả số điện thoại khác và email hợp lệ của sinh viên đó từ danh sách tổ học, **Then** hệ thống giữ nguyên số điện thoại hiện có (không ghi đè) và chỉ điền bổ sung email vào trường đang trống.
2. **Given** dữ liệu danh sách sinh viên của một tổ học có một số sinh viên không có số điện thoại hoặc email (trống hoặc chứa chuỗi giữ chỗ không có nghĩa), **When** hệ thống xử lý bản ghi đó, **Then** hệ thống bỏ qua trường trống/rác và tuyệt đối không xóa hoặc ghi đè dữ liệu hợp lệ đã có trước đó của sinh viên.
3. **Given** một tài khoản sinh viên liên kết trong hàng đợi bị sai mật khẩu hoặc mất quyền truy cập cổng trường, **When** tác vụ chạy qua tài khoản đó, **Then** hệ thống đánh dấu thất bại cho riêng tài khoản đó kèm lý do rõ ràng và tiếp tục quét các tài khoản sinh viên khác bình thường.
4. **Given** một tổ học bị lỗi mạng hoặc cổng trường tạm thời không phản hồi khi đang truy xuất danh sách sinh viên, **When** lỗi xảy ra ở tổ học đó, **Then** hệ thống không đánh dấu tổ học đó là "đã quét thành công" để lần sau hoặc tài khoản khác học cùng tổ học có thể thử quét lại.

---

### Edge Cases

- **Không có tài khoản sinh viên nào liên kết cổng trường**: Đợt quét kết thúc an toàn với trạng thái hoàn tất/bỏ qua và thông báo rõ không có tài khoản đủ điều kiện để quét.
- **Tất cả tổ học của một sinh viên đều đã được quét trước đó**: Hệ thống bỏ qua toàn bộ các tổ học trùng, không thực hiện truy xuất thừa và ghi nhận rõ trạng thái đã bỏ qua cho các tổ học trùng.
- **Tổ học có danh sách sinh viên rỗng**: Hệ thống xử lý an toàn mà không phát sinh lỗi, chỉ bỏ qua không truy xuất lặp lại trong cùng đợt chạy hiện tại và KHÔNG đánh dấu là đã quét vĩnh viễn để chu kỳ 10 ngày sau tự động kiểm tra lại.
- **Đợt quét trước vẫn đang chạy khi đến chu kỳ mới hoặc có người bấm chạy lại**: Hệ thống ngăn chạy chồng chéo hai đợt quét giống nhau cùng lúc để tránh quét trùng và tránh gây tải quá mức lên cổng trường.
- **Số điện thoại hoặc email có định dạng chưa chuẩn (khoảng trắng đầu/cuối, ký tự phân cách thừa hoặc giá trị giữ chỗ như `"null"`, `"N/A"`)**: Hệ thống chuẩn hóa trước khi lưu và loại bỏ các giá trị không hợp lệ.
- **Cổng trường phản hồi chậm hoặc gián đoạn giữa chừng**: Tác vụ xử lý tuần tự với độ trễ hợp lý giữa các lượt truy xuất để tránh bị cổng trường chặn, và cô lập lỗi theo từng tổ học/từng tài khoản.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Hệ thống PHẢI cung cấp một tác vụ đồng bộ chuyên biệt, tách độc lập khỏi thao tác "Đồng bộ Tất cả", để thu thập số điện thoại và email của sinh viên từ danh sách sinh viên học cùng tổ học trong thời khóa biểu học kỳ trên cổng Quản lý đào tạo từ xa.
- **FR-002**: Hệ thống PHẢI hỗ trợ cấu hình lịch chạy tự động định kỳ cho tác vụ này với chu kỳ mặc định là **10 ngày một lần**, cho phép quản trị viên bật/tắt, cấu hình khung giờ chạy trong ngày và điều chỉnh số ngày lặp lại; mốc tính chu kỳ tự động PHẢI được đặt lại sau mỗi đợt chạy hoàn tất (bao gồm cả chạy tự động và chạy thủ công).
- **FR-003**: Khi tác vụ được kích hoạt (tự động theo lịch định kỳ hoặc thủ công bởi quản trị viên), hệ thống PHẢI lấy danh sách các sinh viên đang có tài khoản liên kết hợp lệ với cổng Quản lý đào tạo từ xa và xử lý lần lượt từng tài khoản trong hàng đợi đồng bộ.
- **FR-004**: Với mỗi tài khoản sinh viên đang xử lý, hệ thống PHẢI lấy danh sách các tổ học thuộc **toàn bộ các học kỳ khả dụng** trong thời khóa biểu học kỳ của sinh viên đó, rồi truy xuất danh sách sinh viên học chung từng tổ học chưa được quét để trích xuất mã sinh viên, số điện thoại và email.
- **FR-005**: Hệ thống PHẢI lưu vết lâu dài các tổ học đã được quét thành công và bỏ qua vĩnh viễn không quét lại các tổ học đó ở các tài khoản sinh viên tiếp theo trong cùng đợt chạy cũng như các đợt chạy định kỳ 10 ngày và chạy thủ công mặc định về sau (trừ khi quản trị viên chủ động chọn tùy chọn "Quét lại toàn bộ" ở lượt chạy thủ công; kể cả khi quét lại toàn bộ, mỗi tổ học vẫn chỉ được quét tối đa 1 lần trong cùng đợt chạy).
- **FR-006**: Khi một tổ học bị lỗi trong quá trình truy xuất hoặc trả về danh sách sinh viên rỗng (0 sinh viên), hệ thống KHÔNG ĐƯỢC đánh dấu tổ học đó là đã quét vĩnh viễn (trường hợp danh sách rỗng chỉ bỏ qua lặp trong cùng đợt chạy hiện tại), để chu kỳ 10 ngày tiếp theo hoặc đợt chạy sau vẫn tự động kiểm tra lại.
- **FR-007**: Đối với các sinh viên thu thập được từ danh sách tổ học nhưng chưa tồn tại trong hệ thống, hệ thống PHẢI tự động tạo mới hồ sơ sinh viên với mã sinh viên cùng các thông tin định danh và liên hệ hợp lệ có trong dữ liệu nguồn (họ lót, tên, họ tên, mã lớp, số điện thoại, email).
- **FR-008**: Đối với các sinh viên đã tồn tại trong hệ thống, hệ thống PHẢI chỉ điền bổ sung vào các trường số điện thoại hoặc email hiện đang trống hoặc chứa giá trị không hợp lệ; tuyệt đối KHÔNG ghi đè các giá trị số điện thoại hoặc email hợp lệ đã có sẵn trước đó.
- **FR-009**: Hệ thống PHẢI làm sạch và kiểm tra tính hợp lệ cơ bản của số điện thoại và email trước khi lưu, loại bỏ khoảng trắng thừa và tuyệt đối không lưu các giá trị rỗng hoặc chuỗi giữ chỗ vô nghĩa (như `"null"`, `"undefined"`, `"N/A"`), đồng thời không bao giờ dùng giá trị trống để xóa dữ liệu hợp lệ đang có.
- **FR-010**: Nếu phiên kết nối cổng trường của một tài khoản sinh viên đã hết hạn trong quá trình quét nhưng thông tin đăng nhập đã lưu còn hợp lệ, hệ thống PHẢI tự động làm mới phiên một lần để hoàn tất việc quét cho tài khoản đó.
- **FR-011**: Hệ thống PHẢI cô lập lỗi theo từng tài khoản và từng tổ học: khi một tài khoản lỗi xác thực hoặc một tổ học không truy xuất được, hệ thống ghi nhận lý do lỗi và tiếp tục xử lý các phần còn lại của đợt chạy.
- **FR-012**: Hệ thống PHẢI ngăn không cho hai đợt chạy của cùng tác vụ này thực thi song song gây chồng chéo dữ liệu và quét trùng lặp.
- **FR-013**: Quản trị viên PHẢI có thể kích hoạt chạy thủ công tác vụ này (mặc định bỏ qua tổ học đã quét, có thêm tùy chọn "Quét lại toàn bộ" khi cần làm mới) và xem báo cáo kết quả cho từng đợt chạy cũng như từng tài khoản đã quét (số tổ học mới quét, số tổ học bỏ qua do đã quét, số hồ sơ sinh viên mới tạo, số hồ sơ được bổ sung SĐT, số hồ sơ được bổ sung email, và thông báo lỗi nếu có).
- **FR-014**: Chỉ người dùng có quyền quản trị hệ thống mới được phép xem, cấu hình lịch chạy và kích hoạt thủ công tác vụ quét hàng loạt này.

### Key Entities *(include if feature involves data)*

- **Hồ sơ sinh viên (Student Profile)**: Lưu trữ thông tin định danh và liên hệ của từng sinh viên (mã sinh viên, họ tên, lớp, số điện thoại, email chính, email phụ). Đây là đích lưu trữ dữ liệu số điện thoại và email thu thập được.
- **Tài khoản liên kết cổng trường (Linked Portal Account)**: Tài khoản cổng Quản lý đào tạo từ xa mà sinh viên đã liên kết, được dùng làm nguồn xác thực để truy xuất thời khóa biểu học kỳ và danh sách sinh viên theo tổ học.
- **Tổ học / Nhóm môn học (Course Group)**: Một lớp học phần cụ thể trong một học kỳ mà một hoặc nhiều sinh viên cùng theo học; là đơn vị để kiểm tra chống quét trùng ("đã quét rồi thì thôi") và lưu dấu vết thời điểm/trạng thái quét.
- **Cấu hình lịch đồng bộ định kỳ (Scheduled Sync Configuration)**: Lưu trạng thái bật/tắt, khung giờ chạy trong ngày, chu kỳ lặp theo ngày (mặc định 10 ngày) và mốc thời gian chạy gần nhất của tác vụ.
- **Đợt quét và Mục hàng đợi (Sync Batch & Queue Item)**: Đại diện cho một lần chạy tác vụ (tự động hoặc thủ công) và kết quả xử lý của từng tài khoản sinh viên (số tổ học đã quét, số tổ học bỏ qua, số SĐT/email cập nhật được, trạng thái và thông báo lỗi).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Tỷ lệ sinh viên trong hệ thống có đầy đủ số điện thoại và email tăng rõ rệt sau đợt chạy đầu tiên (đạt tối thiểu 90% số sinh viên đang học cùng các tổ học có ít nhất một thành viên đã liên kết tài khoản cổng trường và có dữ liệu liên hệ trên cổng trường).
- **SC-002**: Ở chế độ mặc định (tự động định kỳ và chạy thủ công mặc định), 100% các tổ học đã được quét thành công chỉ bị truy xuất đúng 1 lần duy nhất xuyên suốt cả các sinh viên học cùng tổ học lẫn các chu kỳ chạy 10 ngày tiếp theo, không phát sinh truy xuất lặp lại cho tổ học cũ.
- **SC-003**: 0% trường hợp dữ liệu số điện thoại hoặc email hợp lệ đã có trước đó của sinh viên bị ghi đè mất hoặc bị thay bằng giá trị rỗng/chuỗi rác (như `"null"`, `"undefined"`, `"N/A"`).
- **SC-004**: Tác vụ tự động chỉ kích hoạt khi đã đủ chu kỳ ngày đã cấu hình (mặc định tối thiểu 10 ngày kể từ đợt chạy hoàn tất gần nhất, kể cả chạy thủ công lẫn chạy tự động), đảm bảo 0 lần kích hoạt tự động lặp thừa trong cùng chu kỳ.
- **SC-005**: 100% lỗi xác thực hoặc lỗi mạng cục bộ ở một tài khoản hay một tổ học được cô lập và ghi nhật ký rõ ràng mà không làm gián đoạn việc quét các tài khoản còn lại trong đợt chạy.
- **SC-006**: Quản trị viên có thể cấu hình lịch chạy (bật/tắt, giờ chạy, chu kỳ ngày) hoặc kích hoạt quét thủ công và xem kết quả tổng hợp trong vòng dưới 1 phút thao tác.

## Assumptions

- Nguồn dữ liệu danh sách sinh viên theo tổ học trên cổng Quản lý đào tạo từ xa chỉ truy xuất được thông qua phiên đăng nhập hợp lệ của các sinh viên đã liên kết tài khoản cổng trường trong hệ thống.
- Hệ thống giữ nguyên cơ chế phân quyền hiển thị thông tin liên hệ hiện có (không mở rộng quyền xem số điện thoại/email cho các vai trò hiện chưa được phép xem).
- Trong một đợt chạy, tác vụ xử lý theo cơ chế hàng đợi tuần tự có khoảng nghỉ an toàn giữa các lượt truy xuất để tránh quá tải hoặc bị giới hạn tốc độ từ cổng trường.
- Khi lấy danh sách tổ học từ thời khóa biểu học kỳ của mỗi sinh viên, hệ thống lấy toàn bộ các học kỳ khả dụng trong thời khóa biểu học kỳ của tài khoản đó để tối đa hóa độ phủ sinh viên, và đánh dấu lưu vết từng tổ học sau khi quét thành công để không bao giờ quét lại.
- Khi tự động tạo mới hồ sơ cho sinh viên học cùng môn chưa có trong hệ thống, trạng thái học tập mặc định là đang học và chỉ khởi tạo hồ sơ sinh viên (không tự động tạo tài khoản đăng nhập hệ thống trừ khi sinh viên tự đăng ký hoặc quản trị viên cấp).
- Email thu thập được sẽ ánh xạ vào trường email chính của hồ sơ sinh viên (và chỉ sử dụng trường email phụ nếu nguồn trả về có nhiều hơn một địa chỉ email hợp lệ hoặc email chính đã có giá trị hợp lệ khác).
