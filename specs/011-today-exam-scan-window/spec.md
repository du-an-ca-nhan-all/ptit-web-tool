# Feature Specification: Giới Hạn Khung Giờ Chạy Tác Vụ Quét Biến Động Ca Thi Hôm Nay (Mặc Định 07:00 - 20:00)

**Feature Branch**: `011-today-exam-scan-window`

**Created**: 2026-12-26

**Status**: Draft

**Input**: User description: "`Quét biến động ca thi hôm nay` chỉ chạy từ 7h sáng đến 8h tối thôi."

## Clarifications

### Session 2026-12-26

- Q: Khung giờ hoạt động 07:00–20:00 của tác vụ "Quét biến động ca thi hôm nay" nên được cố định hay cho phép quản trị viên tùy chỉnh trên giao diện cấu hình lịch đồng bộ? → A: Cho phép quản trị viên tùy chỉnh giờ bắt đầu và giờ kết thúc trong hộp thoại cấu hình lịch đồng bộ (mặc định 07:00–20:00).
- Q: Trong hộp thoại cấu hình lịch đồng bộ, khung giờ cho "Quét biến động ca thi hôm nay" nên được cấu hình ngay trong mục Job 4 (Lịch Thi QLDTTX & Biến Động) hay tách thành một mục riêng có công tắc bật/tắt độc lập? → A: Tách thành một mục cấu hình riêng (có công tắc bật/tắt độc lập cùng 2 ô giờ bắt đầu / giờ kết thúc).
- Q: Khi đồng hồ vượt qua giờ kết thúc đã cấu hình (mặc định 20:00) trong khi vẫn còn lượt "Quét biến động ca thi hôm nay" đã tạo trước đó đang chờ hoặc đang xử lý trong hàng đợi, hệ thống nên xử lý thế nào? → A: Cho phép lượt đã tạo trước/đúng giờ kết thúc tiếp tục chạy hết danh sách hiện có, chỉ ngừng tạo lượt mới sau giờ kết thúc.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Chỉ tự động quét biến động ca thi hôm nay trong khung giờ hợp lệ (mặc định 07:00 - 20:00) (Priority: P1)

Khi hệ thống vận hành bộ lập lịch đồng bộ tự động hằng ngày (chế độ tự động toàn hệ thống đang bật và mục cấu hình riêng của tác vụ **Quét biến động ca thi hôm nay** cũng đang bật), tác vụ **Quét biến động ca thi hôm nay** chỉ được phép kiểm tra và tạo lượt quét mới cho các sinh viên có lịch thi trong ngày khi thời điểm hiện tại theo giờ Việt Nam (UTC+7) nằm trong khung giờ hoạt động đang được cấu hình (mặc định từ **07:00 sáng đến 20:00 tối**). Ngoài khung giờ này, tác vụ sẽ không tạo thêm bất kỳ lượt quét biến động ca thi hôm nay nào, giúp tránh tiêu tốn tài nguyên hệ thống và hạn chế gửi yêu cầu truy vấn không cần thiết tới cổng thông tin đào tạo vào ban đêm khi không có ca thi hay cập nhật phòng thi.

**Why this priority**: Đây là mục tiêu cốt lõi và trực tiếp nhất của yêu cầu — ngăn hoàn toàn việc tác vụ quét biến động ca thi hôm nay tự động chạy ngoài khung giờ quy định (mặc định 07:00–20:00), bảo vệ tài nguyên hệ thống và tránh gây tải vô ích vào ban đêm.

**Independent Test**: Có thể kiểm chứng độc lập bằng cách kiểm tra hành vi kích hoạt tự động của tác vụ ở các mốc thời gian đại diện theo giờ Việt Nam (trước giờ bắt đầu, trong khung giờ hoạt động, và sau giờ kết thúc) khi tồn tại sinh viên có ca thi trong ngày: chỉ các mốc nằm trong khung giờ cấu hình mới tạo lượt quét mới, còn ngoài khung giờ hoàn toàn bỏ qua.

**Acceptance Scenarios**:

1. **Given** hệ thống đang dùng cấu hình mặc định (bật, 07:00–20:00) và đang có ít nhất một sinh viên có lịch thi trong ngày hôm nay đã đến chu kỳ cần quét lại (20–30 phút), **When** hệ thống kiểm tra lịch tự động vào lúc 06:59, 20:01 hoặc 02:30 theo giờ Việt Nam, **Then** hệ thống bỏ qua tác vụ **Quét biến động ca thi hôm nay** và không tạo bất kỳ lượt quét mới nào cho tác vụ này.
2. **Given** hệ thống đang dùng cấu hình mặc định (bật, 07:00–20:00) và đang có ít nhất một sinh viên có lịch thi trong ngày hôm nay đã đến chu kỳ cần quét lại (20–30 phút), **When** hệ thống kiểm tra lịch tự động vào lúc 07:00, 12:15 hoặc 20:00 theo giờ Việt Nam, **Then** hệ thống tạo lượt **Quét biến động ca thi hôm nay** cho các sinh viên đến hạn như bình thường.
3. **Given** một ngày có sinh viên thi và hệ thống đã bỏ qua việc quét trước giờ bắt đầu, **When** đồng hồ chuyển sang đúng giờ bắt đầu đã cấu hình (mặc định 07:00 giờ Việt Nam), **Then** tác vụ **Quét biến động ca thi hôm nay** tự động hoạt động trở lại mà không cần can thiệp thủ công từ quản trị viên.

---

### User Story 2 - Cấu hình mục riêng cho Quét biến động ca thi hôm nay trong hộp thoại cài đặt lịch đồng bộ (Priority: P1)

Khi quản trị viên mở hộp thoại cấu hình lịch đồng bộ tự động, **Quét biến động ca thi hôm nay** xuất hiện như một mục cấu hình riêng biệt với **công tắc bật/tắt độc lập** (mặc định đang bật) cùng hai trường **giờ bắt đầu** và **giờ kết thúc** (mặc định `07:00` đến `20:00`). Sau khi lưu, bộ lập lịch tự động áp dụng ngay trạng thái bật/tắt và khung giờ mới cho các chu kỳ kiểm tra tiếp theo, không ảnh hưởng tới trạng thái bật/tắt của Job 4 (đồng bộ lịch thi toàn bộ theo giờ hẹn).

**Why this priority**: Quản trị viên cần kiểm soát độc lập cả việc bật/tắt lẫn khung giờ hoạt động của tác vụ quét biến động ca thi hôm nay trong các đợt thi đặc biệt mà không phải bật/tắt chung với tác vụ quét lịch thi sáng sớm.

**Independent Test**: Có thể kiểm chứng độc lập bằng cách đăng nhập vai trò quản trị viên, mở hộp thoại cấu hình lịch đồng bộ, đổi trạng thái bật/tắt và khung giờ từ `07:00`–`20:00` sang `06:30`–`21:00`, lưu cấu hình, tải lại trang để xác nhận giá trị được lưu bền vững, và kiểm tra bộ lập lịch áp dụng đúng trạng thái cùng khung giờ mới.

**Acceptance Scenarios**:

1. **Given** hệ thống chưa từng lưu cấu hình riêng cho tác vụ **Quét biến động ca thi hôm nay**, **When** quản trị viên mở hộp thoại cấu hình lịch đồng bộ, **Then** hệ thống hiển thị mục cấu hình riêng cho tác vụ này với trạng thái mặc định là **bật**, giờ bắt đầu `07:00` và giờ kết thúc `20:00`.
2. **Given** quản trị viên đang mở hộp thoại cấu hình lịch đồng bộ, **When** quản trị viên thay đổi giờ bắt đầu và giờ kết thúc hợp lệ (ví dụ `06:30` đến `21:00`) và nhấn lưu, **Then** cấu hình mới được lưu lại, giữ nguyên sau khi tải lại trang và bộ lập lịch tự động áp dụng ngay khung giờ mới ở chu kỳ kiểm tra kế tiếp.
3. **Given** quản trị viên tắt công tắc riêng của mục **Quét biến động ca thi hôm nay** và nhấn lưu (trong khi chế độ tự động tổng và Job 4 vẫn đang bật), **When** hệ thống kiểm tra lịch tự động vào lúc 10:00 giờ Việt Nam và có sinh viên thi hôm nay, **Then** hệ thống không tạo lượt **Quét biến động ca thi hôm nay**, trong khi lịch đồng bộ lịch thi toàn bộ của Job 4 vẫn vận hành bình thường.
4. **Given** quản trị viên đang chỉnh sửa khung giờ trong hộp thoại cấu hình lịch đồng bộ, **When** quản trị viên nhập giờ bắt đầu lớn hơn hoặc bằng giờ kết thúc (ví dụ `20:00` đến `07:00` hoặc `12:00` đến `12:00`) hoặc định dạng thời gian không hợp lệ, **Then** hệ thống từ chối lưu và hiển thị thông báo lỗi rõ ràng, giữ nguyên cấu hình hợp lệ trước đó.

---

### User Story 3 - Bảo toàn các tác vụ đồng bộ khác và không làm gián đoạn lượt quét đang chạy (Priority: P2)

Khi thời điểm vượt qua giờ kết thúc, trước giờ bắt đầu, hoặc khi mục **Quét biến động ca thi hôm nay** bị tắt, chỉ riêng tác vụ tự động **Quét biến động ca thi hôm nay** dừng tạo lượt mới. Mọi tác vụ đồng bộ định kỳ khác (lịch học, điểm số, tiến độ học tập, lịch thi toàn bộ theo giờ hẹn của Job 4, thông tin liên hệ, kiểm tra mật khẩu mặc định) cũng như mọi thao tác đồng bộ lịch thi thủ công do quản trị viên chủ động kích hoạt vẫn vận hành bình thường (và ngược lại, tắt Job 4 không làm tắt **Quét biến động ca thi hôm nay** nếu mục này đang bật). Đồng thời, nếu một lượt **Quét biến động ca thi hôm nay** đã được tạo hợp lệ trước giờ kết thúc và vẫn đang xử lý dở khi đồng hồ vượt qua giờ kết thúc, lượt đó vẫn tiếp tục hoàn tất an toàn mà không bị hủy ngang hoặc báo lỗi giả.

**Why this priority**: Đảm bảo việc giới hạn khung giờ và tách cấu hình cho tác vụ quét biến động ca thi hôm nay không tạo ra tác dụng phụ lên các tác vụ khác và không làm mất dữ liệu hay gây trạng thái treo cho lượt quét sát giờ kết thúc.

**Independent Test**: Có thể kiểm chứng độc lập bằng cách: (1) kích hoạt một tác vụ định kỳ ban đêm khác hoặc một lượt đồng bộ lịch thi thủ công lúc 22:00 và xác nhận tác vụ chạy bình thường; (2) khởi tạo một lượt quét biến động ca thi hôm nay sát giờ kết thúc (ví dụ 19:59) và xác nhận lượt đó hoàn tất trọn vẹn dù thời điểm kết thúc là sau 20:00; (3) tắt Job 4 trong khi mục Quét biến động ca thi hôm nay đang bật và xác nhận quét biến động trong khung giờ vẫn chạy bình thường.

**Acceptance Scenarios**:

1. **Given** một lượt **Quét biến động ca thi hôm nay** đã được đưa vào hàng đợi lúc 19:58 (trong khung giờ hợp lệ) và vẫn đang xử lý khi thời gian bước sang 20:02, **When** hệ thống tiếp tục xử lý hàng đợi, **Then** lượt đang chạy vẫn hoàn tất đến cuối danh sách sinh viên của lượt đó, trong khi không có lượt **Quét biến động ca thi hôm nay** mới nào được tạo thêm sau giờ kết thúc.
2. **Given** thời điểm hiện tại nằm ngoài khung giờ quét ca thi hôm nay (ví dụ 22:30 hoặc 03:00 theo giờ Việt Nam), **When** một tác vụ đồng bộ định kỳ khác đến giờ chạy hoặc quản trị viên bấm kích hoạt đồng bộ lịch thi thủ công, **Then** tác vụ đó vẫn được khởi tạo và thực thi bình thường, không bị chặn bởi khung giờ của tác vụ quét biến động ca thi hôm nay.
3. **Given** Job 4 (đồng bộ lịch thi toàn bộ theo giờ hẹn) đang tắt nhưng chế độ tự động tổng và mục **Quét biến động ca thi hôm nay** đang bật, **When** đến thời điểm hợp lệ trong khung giờ (ví dụ 10:00 giờ Việt Nam) và có sinh viên thi hôm nay đến hạn quét, **Then** hệ thống vẫn tự động tạo lượt **Quét biến động ca thi hôm nay** bình thường.

---

### User Story 4 - Hiển thị rõ khung giờ hoạt động trên giao diện quản lý đồng bộ (Priority: P3)

Khi quản trị viên xem thông tin mô tả tác vụ, thẻ thao tác nhanh hoặc hộp thoại cấu hình lịch đồng bộ trên màn hình quản trị đồng bộ, thông tin mô tả của tính năng **Quét biến động ca thi hôm nay** thể hiện rõ tần suất quét (20–30 phút/lần) kèm khung giờ hoạt động đang áp dụng (mặc định **07:00–20:00**, và cập nhật tương ứng khi quản trị viên đổi cấu hình), giúp quản trị viên nắm chính xác cơ chế vận hành và không hiểu nhầm hệ thống bị lỗi khi không thấy tác vụ chạy vào buổi tối hoặc sáng sớm.

**Why this priority**: Mang lại sự minh bạch và đồng nhất giữa hành vi thực tế của hệ thống với nội dung quản trị viên nhìn thấy trên màn hình vận hành, giảm thời gian kiểm tra sự cố không cần thiết.

**Independent Test**: Có thể kiểm chứng độc lập bằng cách mở trang quản lý đồng bộ với tài khoản quản trị viên, kiểm tra các nhãn mô tả hiển thị `07:00–20:00` khi dùng mặc định và cập nhật tương ứng khi đổi cấu hình khung giờ.

**Acceptance Scenarios**:

1. **Given** quản trị viên đang xem danh sách tác vụ, thẻ kích hoạt nhanh hoặc hộp thoại cấu hình lịch đồng bộ, **When** đọc mô tả của tính năng quét biến động ca thi hôm nay, **Then** mô tả ghi rõ khung giờ hoạt động hiện tại (mặc định `07:00–20:00`) cùng tần suất 20–30 phút/lần khi có ca thi hôm nay.

---

### Edge Cases

- **Đúng mốc biên bắt đầu và kết thúc**: Thời điểm đúng bằng giờ bắt đầu (ví dụ `07:00`) và đúng bằng giờ kết thúc (ví dụ `20:00`) theo giờ Việt Nam đều được tính là **trong** khung giờ hoạt động; trước giờ bắt đầu 1 phút (ví dụ `06:59`) và sau giờ kết thúc 1 phút (ví dụ `20:01`) được tính là **ngoài** khung giờ hoạt động.
- **Mục cấu hình riêng bị tắt trong khung giờ hợp lệ**: Nếu công tắc độc lập của **Quét biến động ca thi hôm nay** đang tắt (hoặc công tắc tự động toàn hệ thống đang tắt), hệ thống bỏ qua hoàn toàn dù đồng hồ đang ở trong khung giờ (ví dụ 10:00 sáng).
- **Cấu hình cũ chưa có mục cấu hình riêng**: Với dữ liệu cấu hình lịch đồng bộ đã tồn tại trước khi triển khai tính năng này, hệ thống phải tự động áp dụng giá trị mặc định: trạng thái **bật**, khung giờ `07:00`–`20:00` mà không gây lỗi hay yêu cầu quản trị viên phải lưu lại cấu hình thủ công.
- **Dữ liệu khung giờ nhập không hợp lệ**: Khi quản trị viên nhập giờ bắt đầu ≥ giờ kết thúc hoặc giá trị ngoài định dạng `HH:mm` (`00:00`–`23:59`), hệ thống từ chối lưu và giữ nguyên giá trị hợp lệ trước đó.
- **Khác biệt múi giờ máy chủ**: Dù máy chủ vận hành ở múi giờ quốc tế (UTC) hay múi giờ địa phương khác, quyết định cho phép hay bỏ qua phải luôn căn cứ theo giờ Việt Nam (UTC+7).
- **Chuyển ngày lúc 00:00**: Khi qua nửa đêm sang ngày mới có ca thi, hệ thống vẫn không được chạy **Quét biến động ca thi hôm nay** cho đến khi đạt giờ bắt đầu đã cấu hình (mặc định `07:00` sáng giờ Việt Nam).
- **Lượt quét sát giờ kết thúc**: Một lượt quét được tạo lúc `19:55`–`20:00` và kéo dài sang `20:05` phải được phép hoàn tất bình thường, không bị ngắt giữa chừng hay đánh dấu thất bại do quá giờ.
- **Ngày không có sinh viên nào thi**: Dù đang nằm trong khung giờ hợp lệ và đang bật, nếu không có sinh viên nào có lịch thi trong ngày hôm nay thì hệ thống vẫn không tạo lượt quét rỗng.
- **Trùng lặp với tác vụ quét lịch thi sáng sớm**: Nếu sinh viên đang có lượt đồng bộ lịch thi toàn bộ đang chờ hoặc đang chạy (ví dụ vào lúc `07:00` sáng), tác vụ **Quét biến động ca thi hôm nay** vẫn tuân thủ nguyên tắc không tạo trùng lượt cho cùng sinh viên đó.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Hệ thống PHẢI đọc mục cấu hình riêng của tác vụ **Quét biến động ca thi hôm nay** (mặc định: trạng thái **bật**, khung giờ `07:00`–`20:00`) và kiểm tra trạng thái bật/tắt cùng thời điểm hiện tại theo múi giờ Việt Nam (UTC+7) trước khi tìm kiếm sinh viên đến hạn và tạo lượt tự động.
- **FR-002**: Hệ thống CHỈ ĐƯỢC phép tạo lượt tự động cho tác vụ **Quét biến động ca thi hôm nay** khi đồng thời thỏa mãn: (a) chế độ đồng bộ tự động toàn hệ thống đang bật, (b) công tắc độc lập của tác vụ **Quét biến động ca thi hôm nay** đang bật, và (c) thời điểm hiện tại theo giờ Việt Nam nằm trong đoạn từ **giờ bắt đầu** đến **giờ kết thúc** đang cấu hình (bao gồm cả hai mốc biên; giá trị mặc định là `07:00` và `20:00`).
- **FR-003**: Khi tác vụ **Quét biến động ca thi hôm nay** bị tắt hoặc thời điểm hiện tại theo giờ Việt Nam nằm ngoài khung giờ hoạt động đã cấu hình, hệ thống PHẢI bỏ qua hoàn toàn bước quét biến động ca thi hôm nay, không truy vấn danh sách lịch thi để xếp hàng và không tạo bất kỳ lượt quét mới nào.
- **FR-004**: Khi được phép chạy trong khung giờ hợp lệ, hệ thống PHẢI giữ nguyên toàn bộ nghiệp vụ hiện có của tác vụ **Quét biến động ca thi hôm nay**: chỉ chọn sinh viên có ca thi trong ngày hôm nay, tôn trọng khoảng giãn cách ngẫu nhiên 20–30 phút theo từng sinh viên, và không tạo trùng nếu sinh viên đó đã có lượt đồng bộ lịch thi đang chờ hoặc đang chạy.
- **FR-005**: Hệ thống KHÔNG ĐƯỢC ngắt ngang, hủy bỏ hoặc đánh dấu lỗi các lượt **Quét biến động ca thi hôm nay** đã được tạo hợp lệ trước hoặc đúng giờ kết thúc nhưng hoàn tất sau giờ kết thúc.
- **FR-006**: Quy định công tắc độc lập và khung giờ hoạt động CHỈ áp dụng cho việc tự động khởi tạo tác vụ **Quét biến động ca thi hôm nay**; hệ thống KHÔNG ĐƯỢC làm ảnh hưởng đến lịch chạy hoặc trạng thái bật/tắt của các tác vụ đồng bộ định kỳ khác (kể cả Job 4 đồng bộ lịch thi toàn bộ) hay quyền kích hoạt đồng bộ lịch thi thủ công của quản trị viên vào bất kỳ thời điểm nào trong ngày.
- **FR-007**: Hộp thoại cấu hình lịch đồng bộ tự động PHẢI hiển thị một mục cấu hình riêng biệt cho tác vụ **Quét biến động ca thi hôm nay**, cho phép quản trị viên bật/tắt độc lập (mặc định **bật**) và chỉnh sửa **giờ bắt đầu** cùng **giờ kết thúc** theo định dạng 24 giờ (`HH:mm`), với giá trị mặc định là `07:00` và `20:00`.
- **FR-008**: Hệ thống PHẢI kiểm tra hợp lệ trước khi lưu cấu hình khung giờ: cả giờ bắt đầu và giờ kết thúc đều phải đúng định dạng thời gian trong ngày (`00:00` đến `23:59`) và **giờ bắt đầu phải nhỏ hơn giờ kết thúc**; nếu không hợp lệ, hệ thống từ chối lưu và thông báo lỗi rõ ràng.
- **FR-009**: Hệ thống PHẢI tự động áp dụng giá trị mặc định (**bật**, `07:00`–`20:00`) khi dữ liệu cấu hình hiện có chưa có mục cấu hình riêng cho tác vụ này (tương thích ngược với cấu hình đã lưu trước đó).
- **FR-010**: Các vị trí mô tả tác vụ **Quét biến động ca thi hôm nay** trên giao diện quản lý đồng bộ PHẢI hiển thị rõ khung giờ hoạt động đang áp dụng (mặc định `07:00–20:00`) đi kèm thông tin tần suất 20–30 phút/lần.

### Key Entities *(include if feature involves data)*

- **Cấu Hình Quét Biến Động Ca Thi Hôm Nay**: Mục thiết lập độc lập thuộc cấu hình lịch đồng bộ tự động gồm: **trạng thái bật/tắt** (mặc định bật), **giờ bắt đầu** (mặc định `07:00`) và **giờ kết thúc** (mặc định `20:00`) theo giờ Việt Nam (UTC+7), với ràng buộc giờ bắt đầu nhỏ hơn giờ kết thúc.
- **Lượt Quét Biến Động Ca Thi Hôm Nay**: Một lượt đồng bộ tự động được tạo theo định kỳ 20–30 phút trong khung giờ cho phép cho nhóm sinh viên có ca thi trong ngày hôm nay nhằm phát hiện sớm thay đổi phòng thi hoặc ca thi.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: **0%** lượt **Quét biến động ca thi hôm nay** tự động mới được tạo ngoài khung giờ đã cấu hình (mặc định ngoài `07:00–20:00` giờ Việt Nam) hoặc khi công tắc riêng của tác vụ đang tắt.
- **SC-002**: **100%** chu kỳ kiểm tra hợp lệ trong khung giờ đã cấu hình (khi tác vụ đang bật) vẫn tự động tạo lượt quét đúng hạn cho các sinh viên có lịch thi trong ngày như trước khi áp dụng giới hạn.
- **SC-003**: Quản trị viên có thể bật/tắt hoặc thay đổi và lưu khung giờ hoạt động trong hộp thoại cấu hình lịch đồng bộ trong dưới 30 giây, và thay đổi có hiệu lực ngay ở chu kỳ kiểm tra tự động kế tiếp mà không cần khởi động lại hệ thống.
- **SC-004**: **100%** lượt **Quét biến động ca thi hôm nay** được tạo hợp lệ trước hoặc đúng giờ kết thúc hoàn tất trọn vẹn mà không phát sinh lỗi hủy ngang hay trạng thái treo.
- **SC-005**: **100%** các vị trí hiển thị mô tả tác vụ quét biến động ca thi hôm nay trên trang quản lý đồng bộ phản ánh chính xác khung giờ hoạt động hiện tại (mặc định `07:00–20:00`).

## Assumptions

- Mọi mốc giờ đều được tính thống nhất theo **giờ Việt Nam (UTC+7)**, khớp với múi giờ vận hành của lịch thi và toàn bộ lịch đồng bộ hiện tại trong hệ thống.
- Mốc biên được tính theo đoạn kín theo phút: từ **giờ bắt đầu** (bao gồm) đến **giờ kết thúc** (bao gồm); ngoài khoảng này hệ thống không tạo lượt mới.
- Khung giờ hoạt động chỉ hỗ trợ trong cùng một ngày (`00:00` đến `23:59`, với giờ bắt đầu < giờ kết thúc), không hỗ trợ khung giờ vắt qua nửa đêm vì mục đích của tác vụ là theo dõi ca thi ban ngày.
- Mặc định mục cấu hình riêng được khởi tạo ở trạng thái **bật** với khung giờ `07:00`–`20:00` để bảo toàn hành vi sẵn có của hệ thống cho người dùng hiện tại khi nâng cấp.
- Tần suất ngẫu nhiên 20–30 phút/lần theo từng sinh viên và điều kiện chống trùng lặp tác vụ hiện tại được giữ nguyên không thay đổi.
- Chỉ quản trị viên có quyền truy cập màn hình cấu hình lịch đồng bộ mới được thay đổi cấu hình này, kế thừa nguyên trạng phân quyền quản trị hiện có.
- Các tác vụ đồng bộ lịch thi định kỳ khác (kể cả Job 4 chạy theo giờ hẹn cố định trong ngày) và thao tác đồng bộ lịch thi thủ công của quản trị viên nằm ngoài phạm vi bị giới hạn bởi mục cấu hình này.
