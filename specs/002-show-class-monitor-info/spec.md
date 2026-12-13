# Feature Specification: Hiển Thị Thông Tin Lớp Trưởng Từ Mục Cơ Cấu Sinh Viên

**Feature Branch**: `002-show-class-monitor-info`

**Created**: 2026-12-13

**Status**: Draft

**Input**: User description: "trong `http://localhost:3000/monitor/envelope-all` tôi muốn ở `Cơ cấu sinh viên` khi ấn vào 1 lớp có lớp trưởng đã được chỉ định, sẽ hiển thị thông tin lớp trưởng"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Xem thông tin lớp trưởng khi chọn một lớp đã có lớp trưởng trong Cơ cấu sinh viên (Priority: P1)

Khi quản trị viên hoặc lớp trưởng xem màn hình Phân Công Nước Uống & Hỗ Trợ toàn trường và nhấn vào nhãn của một lớp thuộc mục **Cơ cấu sinh viên** (lớp đã được chỉ định lớp trưởng), hệ thống hiển thị ngay thông tin chi tiết của lớp trưởng phụ trách lớp đó để người dùng có thể tra cứu và liên hệ phối hợp chuẩn bị phòng thi nhanh chóng.

**Why this priority**: Đây là nhu cầu cốt lõi mà người dùng yêu cầu trực tiếp — giúp nhận diện và liên hệ nhanh lớp trưởng của từng lớp có mặt trong phòng thi mà không phải rời khỏi màn hình phân công để tra cứu thủ công ở màn hình khác.

**Independent Test**: Có thể kiểm chứng độc lập bằng cách mở màn hình Phân Công Nước Uống & Hỗ Trợ trên máy tính và thiết bị di động, nhấn vào nhãn một lớp đã được chỉ định lớp trưởng trong mục Cơ cấu sinh viên và xác nhận thông tin lớp trưởng (họ tên, mã sinh viên, lớp quản lý, số điện thoại nếu có, vai trò) được hiển thị đầy đủ và chính xác.

**Acceptance Scenarios**:

1. **Given** màn hình Phân Công Nước Uống & Hỗ Trợ đang hiển thị một phòng thi có ít nhất một lớp đã được chỉ định lớp trưởng trong mục Cơ cấu sinh viên, **When** người dùng nhấn vào nhãn lớp đó, **Then** hệ thống hiển thị thông tin lớp trưởng của lớp tương ứng bao gồm họ và tên, mã sinh viên, tên lớp quản lý, vai trò và số điện thoại liên hệ (nếu đã cập nhật).
2. **Given** thông tin lớp trưởng đang được hiển thị và lớp trưởng có số điện thoại, **When** người dùng nhấn vào số điện thoại hoặc nút sao chép nhanh, **Then** người dùng có thể gọi trực tiếp hoặc sao chép nhanh thông tin liên hệ mà không phải nhập tay.
3. **Given** người dùng đang sử dụng ứng dụng trên giao diện máy tính hoặc giao diện di động, **When** nhấn vào nhãn lớp đã có lớp trưởng trong mục Cơ cấu sinh viên, **Then** thông tin lớp trưởng hiển thị rõ ràng, dễ đọc, không bị cắt khuất nội dung và có thể đóng lại thuận tiện.

---

### User Story 2 - Giữ nguyên trải nghiệm xem danh sách sinh viên và xử lý lớp chưa có lớp trưởng (Priority: P2)

Người dùng vẫn có thể xem danh sách sinh viên của lớp trong phòng thi như hiện tại, đồng thời khi nhấn vào một lớp **chưa** được chỉ định lớp trưởng trong mục Cơ cấu sinh viên, hệ thống vẫn hoạt động ổn định theo luồng xem danh sách sinh viên hiện có mà không hiển thị thông tin sai lệch hay gây nhầm lẫn.

**Why this priority**: Đảm bảo tính năng mới bổ sung giá trị mà không làm mất đi khả năng xem danh sách sinh viên theo lớp đang được sử dụng hằng ngày.

**Independent Test**: Có thể kiểm chứng độc lập bằng cách nhấn vào nhãn một lớp chưa có lớp trưởng và xác nhận danh sách sinh viên của lớp đó trong phòng thi vẫn mở bình thường, không hiển thị thông tin lớp trưởng giả; đồng thời kiểm chứng rằng người dùng vẫn truy cập được danh sách sinh viên của lớp đã có lớp trưởng.

**Acceptance Scenarios**:

1. **Given** phòng thi có một lớp chưa được chỉ định lớp trưởng trong mục Cơ cấu sinh viên, **When** người dùng nhấn vào nhãn lớp đó, **Then** hệ thống mở danh sách sinh viên của lớp đó trong phòng thi như hiện tại và không hiển thị nhầm thông tin lớp trưởng của lớp khác.
2. **Given** hộp thoại Danh Sách Sinh Viên Trong Phòng đang mở với một lớp có lớp trưởng, **When** người dùng chuyển bộ lọc lớp bên trong hộp thoại sang một lớp khác cũng có lớp trưởng, **Then** thẻ thông tin lớp trưởng tự động cập nhật sang lớp trưởng của lớp mới chọn; nếu chuyển sang "Tất cả" hoặc sang lớp chưa có lớp trưởng thì thẻ thông tin lớp trưởng tự động ẩn đi.
3. **Given** người dùng đã nhấn vào một lớp có lớp trưởng trong mục Cơ cấu sinh viên, **When** xem hộp thoại mở ra, **Then** người dùng thấy ngay cả thẻ thông tin lớp trưởng ở phía trên lẫn danh sách sinh viên của lớp đó trong phòng thi ngay bên dưới mà không cần thao tác thêm.

---

### User Story 3 - Xử lý rõ ràng các trường hợp lớp có nhiều lớp trưởng hoặc thiếu thông tin liên hệ (Priority: P3)

Trong trường hợp một lớp có nhiều hơn một người giữ vai trò lớp trưởng, hoặc lớp trưởng chưa cập nhật đầy đủ họ tên hay số điện thoại, hệ thống vẫn hiển thị đầy đủ tất cả lớp trưởng của lớp đó với trạng thái dữ liệu minh bạch (ví dụ "Chưa cập nhật") thay vì bỏ sót hoặc hiển thị trống.

**Why this priority**: Trong thực tế vận hành, một số lớp có thể có nhiều cán bộ lớp hoặc thông tin cá nhân chưa đầy đủ; xử lý tốt các trường hợp này giúp thông tin tra cứu luôn tin cậy.

**Independent Test**: Có thể kiểm chứng độc lập với dữ liệu mẫu gồm một lớp có 2 lớp trưởng và một lớp có lớp trưởng chưa có số điện thoại để xác nhận tất cả lớp trưởng đều được liệt kê và các trường trống có nhãn thay thế rõ ràng.

**Acceptance Scenarios**:

1. **Given** một lớp có 2 lớp trưởng đã được chỉ định, **When** người dùng nhấn vào nhãn lớp đó trong mục Cơ cấu sinh viên, **Then** hệ thống hiển thị đầy đủ thông tin của cả 2 lớp trưởng thuộc lớp đó.
2. **Given** lớp trưởng của một lớp chưa cập nhật số điện thoại hoặc họ tên đầy đủ, **When** thông tin lớp trưởng được hiển thị, **Then** hệ thống hiển thị nhãn thay thế rõ ràng (như "Chưa cập nhật") cho trường bị thiếu và không hiển thị lỗi hay liên kết gọi điện hỏng.

---

### Edge Cases

- **Khác biệt chữ hoa/chữ thường hoặc khoảng trắng thừa ở mã lớp**: So khớp mã lớp giữa Cơ cấu sinh viên và hồ sơ lớp trưởng phải không phân biệt hoa/thường và bỏ qua khoảng trắng thừa ở hai đầu để không bỏ sót lớp trưởng đã chỉ định.
- **Lớp của chính người dùng đang đăng nhập**: Nhãn lớp của chính người dùng (đang được tô nổi bật riêng) nếu lớp đó có lớp trưởng đã chỉ định thì khi nhấn vào vẫn phải hiển thị thông tin lớp trưởng nhất quán như các lớp có lớp trưởng khác.
- **Một lớp có nhiều lớp trưởng**: Không chỉ hiển thị người đầu tiên mà cần hiển thị toàn bộ danh sách lớp trưởng của lớp đó để tránh bỏ sót đầu mối liên hệ.
- **Hồ sơ lớp trưởng thiếu số điện thoại**: Không hiển thị nút/liên kết gọi điện hỏng; hiển thị rõ trạng thái "Chưa cập nhật".
- **Màn hình nhỏ (điện thoại)**: Khu vực hiển thị thông tin lớp trưởng không bị tràn màn hình ngang, nút đóng luôn dễ thao tác.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Trong màn hình Phân Công Nước Uống & Hỗ Trợ (cả chế độ bảng trên máy tính lẫn chế độ thẻ trên điện thoại), khi người dùng nhấn vào nhãn một lớp đã được chỉ định lớp trưởng tại mục **Cơ cấu sinh viên**, hệ thống PHẢI mở hộp thoại Danh Sách Sinh Viên Trong Phòng đã lọc sẵn theo lớp đó và hiển thị nổi bật thẻ **Thông tin lớp trưởng** ngay phía trên danh sách sinh viên.
- **FR-002**: Khi người dùng đổi bộ lọc lớp bên trong hộp thoại Danh Sách Sinh Viên Trong Phòng, thẻ **Thông tin lớp trưởng** PHẢI tự động cập nhật theo lớp đang chọn (hiển thị lớp trưởng của lớp mới nếu có, và tự động ẩn khi chọn xem tất cả các lớp hoặc chọn lớp chưa có lớp trưởng).
- **FR-003**: Thông tin lớp trưởng hiển thị PHẢI bao gồm: họ và tên, mã sinh viên, mã lớp quản lý, vai trò và số điện thoại liên hệ (nếu có).
- **FR-004**: Khi lớp trưởng có số điện thoại hợp lệ, hệ thống PHẢI hỗ trợ thao tác liên hệ nhanh (gọi điện trực tiếp hoặc sao chép số điện thoại).
- **FR-005**: Hệ thống PHẢI so khớp mã lớp giữa mục Cơ cấu sinh viên, bộ lọc lớp trong hộp thoại và danh sách lớp trưởng theo cách không phân biệt chữ hoa/thường và bỏ qua khoảng trắng thừa.
- **FR-006**: Khi một lớp có nhiều hơn một lớp trưởng được chỉ định, hệ thống PHẢI hiển thị đầy đủ thông tin của tất cả các lớp trưởng thuộc lớp đó.
- **FR-007**: Khi một trường thông tin không bắt buộc của lớp trưởng bị thiếu (như số điện thoại hoặc họ tên), hệ thống PHẢI hiển thị nhãn thay thế rõ ràng (ví dụ "Chưa cập nhật") thay vì để trống hoặc tạo liên kết lỗi.
- **FR-008**: Khi người dùng nhấn vào nhãn một lớp **chưa** được chỉ định lớp trưởng trong mục Cơ cấu sinh viên, hệ thống PHẢI giữ nguyên hành vi mở hộp thoại Danh Sách Sinh Viên Trong Phòng lọc theo lớp đó mà không hiển thị thẻ thông tin lớp trưởng giả.
- **FR-009**: Hệ thống PHẢI bảo toàn đầy đủ khả năng tìm kiếm, sao chép mã sinh viên và xem danh sách sinh viên theo lớp trong hộp thoại, đồng thời đảm bảo trải nghiệm nhất quán trên cả giao diện máy tính và thiết bị di động.
- **FR-010**: Nhãn gợi ý (tooltip) trên nhãn lớp có lớp trưởng ở mục Cơ cấu sinh viên NÊN giúp người dùng nhận biết rằng nhấn vào sẽ xem được thông tin lớp trưởng cùng danh sách sinh viên của lớp đó.

### Key Entities

- **Lớp Trong Phòng Thi (Class Entry in Exam Room)**: Đại diện cho một lớp có sinh viên tham gia trong một ca/phòng thi cụ thể, gồm mã lớp, số lượng sinh viên của lớp trong phòng và trạng thái đã có lớp trưởng hay chưa.
- **Thông Tin Lớp Trưởng (Class Monitor Profile)**: Đại diện cho cán bộ lớp được chỉ định phụ trách một lớp, gồm họ và tên, mã sinh viên, mã lớp quản lý, vai trò và số điện thoại liên hệ.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% nhãn lớp đã có lớp trưởng trong mục Cơ cấu sinh viên (trên cả giao diện máy tính và di động) hiển thị chính xác đầy đủ thông tin lớp trưởng chỉ sau 1 lần nhấn.
- **SC-002**: Người dùng có thể tra cứu được họ tên và số điện thoại liên hệ của lớp trưởng một lớp bất kỳ trong phòng thi trong vòng dưới 3 giây mà không cần rời khỏi màn hình Phân Công Nước Uống & Hỗ Trợ.
- **SC-003**: 100% lớp chưa có lớp trưởng vẫn mở đúng danh sách sinh viên trong phòng thi mà không phát sinh lỗi hay hiển thị nhầm thông tin lớp trưởng.
- **SC-004**: 100% trường hợp đặc biệt (lớp có nhiều lớp trưởng, lớp của chính người dùng, lớp trưởng thiếu số điện thoại, mã lớp khác chữ hoa/thường) đều hiển thị chính xác và không có lỗi giao diện.

## Assumptions

- **Quyền truy cập**: Mọi người dùng có quyền xem màn hình Phân Công Nước Uống & Hỗ Trợ (quản trị viên và lớp trưởng) đều được phép xem thông tin liên hệ lớp trưởng (tương đương mức độ hiển thị tại màn hình Danh Sách Lớp Trưởng hiện có).
- **Nguồn dữ liệu lớp trưởng**: Sử dụng nguồn danh sách lớp trưởng đang sẵn có trên màn hình Phân Công Nước Uống & Hỗ Trợ; không cần thu thập thêm trường thông tin cá nhân mới ngoài họ tên, mã sinh viên, lớp, vai trò và số điện thoại.
- **Phạm vi màn hình**: Tính năng áp dụng cho mục **Cơ cấu sinh viên** trên màn hình Phân Công Nước Uống & Hỗ Trợ toàn trường (cả bảng máy tính và danh sách thẻ di động); không thay đổi cấu trúc các màn hình khác.
