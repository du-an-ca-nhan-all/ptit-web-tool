# Feature Specification: Hiển Thị Thống Kê Số Lượng & Loại Phong Bì Tại Màn Hình Hỗ Trợ Nước Uống

**Feature Branch**: `004-water-support-envelope-counts`

**Created**: 2026-12-13

**Status**: Draft

**Input**: User description: "tôi cũng muốn hiển thị ở `water-support`"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Xem tổng số lượng và cơ cấu loại phong bì cá nhân cần cầm trong đợt thi (Priority: P1)

Khi sinh viên hỗ trợ hoặc lớp trưởng mở màn hình **Hỗ Trợ Nước Uống** (`Lịch Hỗ Trợ Nước Uống Phòng Thi`), hệ thống hiển thị ngay khối thống kê tổng hợp cho biết tổng số phong bì người dùng sẽ cầm trong đợt thi đang chọn, tổng số tiền tương ứng và chi tiết số lượng từng loại mệnh giá phong bì (theo quy tắc mỗi phòng có kinh phí lớn hơn 0 gồm đúng 2 phong bì chia đều cho 2 người, ví dụ phòng 600.000đ tương ứng 2 phong bì loại 300.000đ). Nhờ đó, người nhận hỗ trợ có thể đối chiếu nhanh và chính xác số lượng từng loại phong bì khi nhận tiền từ lớp trưởng.

**Why this priority**: Đây là nhu cầu cốt lõi khi người được phân công hỗ trợ nước mở trang lịch hỗ trợ của chính mình — biết ngay mình sẽ cầm tổng cộng bao nhiêu phong bì và bao nhiêu phong bì mỗi mệnh giá để đối chiếu khi nhận bàn giao.

**Independent Test**: Có thể kiểm chứng độc lập bằng cách đăng nhập một tài khoản có ít nhất 2 phòng hỗ trợ với mức kinh phí khác nhau (ví dụ 1 phòng 600.000đ và 1 phòng 2.000.000đ), mở màn hình Hỗ Trợ Nước Uống và xác nhận khối thống kê hiển thị đúng tổng cộng **4 phong bì** (gồm **2 phong bì loại 1.000.000đ** và **2 phong bì loại 300.000đ**) cùng tổng số tiền **2.600.000đ**.

**Acceptance Scenarios**:

1. **Given** người dùng có 1 phòng hỗ trợ nước với kinh phí 600.000đ trong đợt thi hiện tại, **When** mở màn hình Hỗ Trợ Nước Uống, **Then** hệ thống hiển thị khối thống kê phong bì cá nhân với tổng **2 phong bì**, chi tiết **2 phong bì loại 300.000đ** và tổng kinh phí **600.000đ**.
2. **Given** người dùng có 2 phòng 600.000đ và 1 phòng 2.000.000đ trong đợt thi hiện tại, **When** mở màn hình Hỗ Trợ Nước Uống, **Then** hệ thống hiển thị tổng **6 phong bì**, gộp theo mệnh giá giảm dần gồm **2 phong bì loại 1.000.000đ** và **4 phong bì loại 300.000đ**, tổng giá trị khớp chính xác **3.200.000đ**.
3. **Given** người dùng chưa có phân công hỗ trợ nước nào trong đợt thi hiện tại, **When** mở màn hình Hỗ Trợ Nước Uống, **Then** hệ thống không hiển thị số liệu sai lệch (hiển thị 0 phong bì hoặc ẩn danh sách mệnh giá rỗng) và giữ nguyên thông báo chưa có phân công như hiện có.

---

### User Story 2 - Xem số lượng và mệnh giá phong bì ngay trên từng thẻ phòng thi được phân công (Priority: P1)

Trên mỗi thẻ phòng thi trong màn hình **Hỗ Trợ Nước Uống**, người nhận hỗ trợ thấy rõ kinh phí hỗ trợ của phòng đó cùng quy đổi số lượng và mệnh giá phong bì (ví dụ `600.000đ` • `2 PB × 300.000đ`) để trước giờ thi biết chính xác cần mang đúng 2 phong bì mệnh giá nào vào phòng.

**Why this priority**: Khi chuẩn bị đi hỗ trợ một ca thi cụ thể, người dùng cần nhìn ngay vào thẻ phòng đó để lấy đúng 2 phong bì mệnh giá tương ứng thay vì phải tự nhẩm tính hay nhớ lại từ tổng chung.

**Independent Test**: Có thể kiểm chứng độc lập bằng cách xem danh sách thẻ phòng trên màn hình Hỗ Trợ Nước Uống trên cả máy tính và điện thoại, xác nhận mỗi thẻ phòng có kinh phí lớn hơn 0 đều hiển thị rõ kinh phí phòng và quy đổi `2 PB × <mệnh giá>`, và tổng các phong bì trên từng thẻ cộng lại khớp hoàn toàn với thống kê tổng ở đầu trang.

**Acceptance Scenarios**:

1. **Given** màn hình Hỗ Trợ Nước Uống đang hiển thị thẻ của một phòng thi có kinh phí 600.000đ, **When** người dùng xem thẻ phòng đó, **Then** thẻ hiển thị rõ kinh phí **600.000đ** và quy đổi **2 PB × 300.000đ**.
2. **Given** một phòng thi đã được quản trị viên tùy chỉnh kinh phí riêng sang 500.000đ, **When** người dùng xem thẻ phòng đó trên màn hình Hỗ Trợ Nước Uống, **Then** thẻ hiển thị kinh phí **500.000đ** và quy đổi **2 PB × 250.000đ**, đồng nhất 100% với số liệu trên màn hình Chi Phí & Hỗ Trợ Nước Của Lớp.

---

### User Story 3 - Cập nhật thống kê phong bì theo bộ lọc thời gian/tìm kiếm và đồng bộ khi thay đổi kinh phí hoặc phân công (Priority: P2)

Khi người dùng lọc danh sách lịch hỗ trợ theo trạng thái thời gian (ví dụ chỉ xem **Hôm nay & Sắp tới** hoặc **Đã qua**) hoặc tìm kiếm theo ngày/môn/phòng, hệ thống cập nhật rõ ràng thống kê số lượng và loại phong bì tương ứng với các phòng đang lọc để người hỗ trợ biết ngay số phong bì còn cần mang đi cho các ca sắp tới. Đồng thời, khi kinh phí phòng hoặc phân công hỗ trợ thay đổi, số liệu phong bì trên trang tự động đồng bộ.

**Why this priority**: Rất hữu ích trong giữa đợt thi khi một số ca đã thi xong và người dùng muốn biết riêng các ca **Hôm nay & Sắp tới** còn cần cầm bao nhiêu phong bì mỗi loại.

**Independent Test**: Có thể kiểm chứng độc lập với dữ liệu gồm ít nhất 1 phòng đã qua và 1 phòng sắp tới: chuyển tab lọc từ "Tất cả" sang "Hôm nay & Sắp tới" và xác nhận thống kê phong bì phản ánh đúng riêng các phòng sắp tới (kèm nhãn trạng thái đang lọc rõ ràng); sau đó làm mới hoặc thay đổi kinh phí phòng và xác nhận số liệu cập nhật đồng bộ.

**Acceptance Scenarios**:

1. **Given** người dùng có 1 phòng 600.000đ đã qua và 2 phòng 600.000đ sắp tới, **When** người dùng chọn bộ lọc **Hôm nay & Sắp tới**, **Then** thống kê phong bì theo bộ lọc hiển thị **4 phong bì** gồm **4 phong bì loại 300.000đ** (tổng 1.200.000đ) thay vì gộp cả phòng đã qua.
2. **Given** kinh phí một phòng thi hoặc phân công hỗ trợ vừa được cập nhật, **When** người dùng nhấn Làm mới hoặc quay lại màn hình Hỗ Trợ Nước Uống, **Then** thống kê tổng hợp và từng thẻ phòng đều cập nhật đúng số lượng và mệnh giá phong bì mới.

---

### Edge Cases

- **Chưa có đợt thi nào đang mở hoặc người dùng không có phòng hỗ trợ**: Không hiển thị mệnh giá rỗng hay số liệu `NaN`; hiển thị sạch trạng thái 0 phong bì hoặc trạng thái rỗng hiện có.
- **Phòng có kinh phí bằng 0đ hoặc âm**: Không cộng phong bì mệnh giá 0đ vào thống kê tổng hay trên thẻ phòng.
- **Phòng có kinh phí tùy chỉnh lẻ đồng** (tình huống biên hiếm gặp như 500.001đ): Vẫn chia đủ 2 phong bì nguyên đồng sao cho tổng giá trị khớp chính xác kinh phí phòng, không xuất hiện số thập phân lẻ.
- **Lọc ra 0 phòng khớp điều kiện tìm kiếm**: Thống kê theo bộ lọc hiển thị 0 phong bì một cách rõ ràng, không gây lỗi hiển thị.
- **Hiển thị trên điện thoại**: Thẻ phòng và khối thống kê phong bì nhiều mệnh giá phải tự xuống dòng gọn gàng, không tràn ngang hay đè lên nút "Test Tele" và các nhãn trạng thái hiện có.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Trên màn hình **Hỗ Trợ Nước Uống**, hệ thống PHẢI áp dụng cùng quy tắc quy đổi phong bì nhất quán với màn hình Chi Phí & Hỗ Trợ Nước Của Lớp: mỗi phòng hỗ trợ có kinh phí lớn hơn 0 gồm đúng **2 phong bì** chia đều cho 2 người (ví dụ phòng 600.000đ → 2 phong bì loại 300.000đ; phòng 2.000.000đ → 2 phong bì loại 1.000.000đ).
- **FR-002**: Màn hình **Hỗ Trợ Nước Uống** PHẢI hiển thị khối thống kê phong bì cá nhân cho người dùng hiện tại, ghi rõ tổng số phong bì sẽ cầm, tổng số tiền tương ứng và danh sách chi tiết số lượng từng loại mệnh giá phong bì (gộp cộng dồn theo mệnh giá và sắp xếp giảm dần).
- **FR-003**: Mỗi thẻ phòng hỗ trợ trên màn hình **Hỗ Trợ Nước Uống** PHẢI hiển thị rõ kinh phí thực tế của phòng đó và quy đổi số lượng & mệnh giá phong bì tương ứng của riêng phòng đó (ví dụ `2 PB × 300.000đ`), kèm chỉ báo nếu phòng có mức kinh phí tùy chỉnh khác giá chuẩn.
- **FR-004**: Kinh phí phòng dùng để tính phong bì trên màn hình **Hỗ Trợ Nước Uống** PHẢI lấy đúng theo cấu hình kinh phí hiện hành của hệ thống (bao gồm cả giá chuẩn theo loại phòng và giá tùy chỉnh riêng của từng ca/phòng thi), bảo đảm khớp 100% với màn hình Chi Phí & Hỗ Trợ Nước Của Lớp.
- **FR-005**: Khi người dùng thay đổi bộ lọc thời gian (`Tất cả`, `Hôm nay & Sắp tới`, `Đã qua`) hoặc nhập từ khóa tìm kiếm, khối thống kê phong bì PHẢI phản ánh chính xác số lượng và loại phong bì của danh sách phòng đang hiển thị (và ghi rõ ngữ cảnh đang lọc để tránh nhầm với tổng cả đợt thi).
- **FR-006**: Hệ thống PHẢI không tính phong bì mệnh giá 0đ cho các phòng có kinh phí bằng 0 hoặc âm, và bảo toàn tổng giá trị quy đổi từ thống kê phong bì khớp chính xác tổng kinh phí các phòng tương ứng.
- **FR-007**: Khi phân công hỗ trợ phòng hoặc cấu hình kinh phí phòng thay đổi và người dùng làm mới/mở lại trang, số liệu phong bì trên khối tổng hợp và từng thẻ phòng PHẢI tự động cập nhật đồng bộ.
- **FR-008**: Bố cục hiển thị phong bì trên màn hình **Hỗ Trợ Nước Uống** PHẢI gọn gàng, dễ đọc trên cả máy tính và điện thoại, không làm ảnh hưởng các chức năng hiện có (xem danh sách sinh viên trong phòng, liên hệ lớp trưởng, gửi tin nhắn kiểm tra Telegram).

### Key Entities

- **Nhiệm Vụ Hỗ Trợ Phòng Thi (Water Support Duty)**: Đại diện cho một phòng thi mà người dùng hiện tại được phân công hỗ trợ, bổ sung thông tin kinh phí phòng thực tế (và giá chuẩn nếu có tùy chỉnh) để quy đổi phong bì.
- **Thống Kê Phong Bì Cá Nhân (Personal Envelope Breakdown)**: Đại diện cho tổng số phong bì, tổng số tiền và danh sách các loại mệnh giá phong bì (`mệnh giá`, `số lượng`, `thành tiền`) mà người dùng hiện tại cầm cho toàn bộ hoặc tập phòng đang lọc.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% phòng hỗ trợ có kinh phí lớn hơn 0 trên màn hình Hỗ Trợ Nước Uống hiển thị đúng kinh phí thực tế và quy đổi 2 phong bì khớp 100% với số liệu của chính phòng đó trên màn hình Chi Phí & Hỗ Trợ Nước Của Lớp.
- **SC-002**: 100% tổng số phong bì và số lượng từng loại mệnh giá tại khối thống kê trên màn hình Hỗ Trợ Nước Uống khớp chính xác tổng cộng các thẻ phòng đang hiển thị (cả khi xem tất cả lẫn khi lọc theo thời gian/tìm kiếm).
- **SC-003**: Người nhận hỗ trợ có thể biết ngay trong dưới 3 giây mình cần cầm bao nhiêu phong bì mỗi loại cho toàn đợt thi hoặc riêng các ca sắp tới, và cần cầm 2 phong bì mệnh giá nào cho từng phòng cụ thể.
- **SC-004**: 0 lỗi hiển thị, vỡ bố cục hay tràn ngang trên màn hình máy tính và điện thoại, và 100% tính năng sẵn có trên màn hình Hỗ Trợ Nước Uống tiếp tục hoạt động bình thường.

## Assumptions

- **Quy tắc đồng nhất với `monitor/my-class-supporters`**: Áp dụng cùng quy tắc 2 phong bì bằng nhau cho mỗi phòng có kinh phí > 0 và cùng cách gộp mệnh giá giảm dần, định dạng tiền tệ thống nhất với màn hình Chi Phí & Hỗ Trợ Nước Của Lớp.
- **Quyền xem kinh phí phòng cá nhân**: Người được phân công trực tiếp hỗ trợ nước cho phòng thi (sinh viên hỗ trợ hoặc lớp trưởng phụ trách) được phép xem kinh phí và cơ cấu phong bì của chính các phòng mình được giao để đối chiếu tiền mặt khi nhận từ lớp trưởng.
- **Phạm vi**: Chỉ bổ sung hiển thị thống kê phong bì trên giao diện màn hình Hỗ Trợ Nước Uống (`water-support`), không thay đổi nội dung định dạng tin nhắn nhắc lịch Telegram hiện có.
