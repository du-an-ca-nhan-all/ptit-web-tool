# Feature Specification: Hiển Thị Số Điện Thoại Thành Viên Lớp Chưa Có Lớp Trưởng Và Bỏ Cột Ngày Sinh Trong Danh Sách Sinh Viên Phòng Thi

**Feature Branch**: `010-room-students-phone-column`

**Created**: 2026-12-26

**Status**: Draft

**Input**: User description: "trong `monitor/envelope-all` ở `Danh Sách Sinh Viên Trong Phòng`. với lớp nào chưa có lớp trưởng thì sẽ thêm cột hiển thị sdt của các thành viên lớp đó. Và mặc định hãy xoá cột năm sinh đi"

## Clarifications

### Session 2026-12-26

- Q: Trong hộp thoại "Danh Sách Sinh Viên Trong Phòng" tại `/monitor/envelope-all`, cột SĐT của các lớp chưa có lớp trưởng nên xuất hiện khi nào? → A: Chỉ hiển thị cột SĐT khi người dùng bấm lọc chọn đích danh một lớp chưa có lớp trưởng (ở chế độ "Tất cả" không hiện cột SĐT, giống cách khung thông tin lớp trưởng chỉ hiện khi bấm chọn lớp cụ thể).
- Q: Những vai trò nào được phép nhìn thấy cột SĐT của các thành viên thuộc lớp chưa có lớp trưởng tại `/monitor/envelope-all`? → A: Cả Quản trị viên (Admin) và Lớp trưởng truy cập `/monitor/envelope-all` đều xem được cột SĐT khi chọn lớp chưa có lớp trưởng.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Bỏ cột Ngày sinh mặc định khỏi bảng Danh Sách Sinh Viên Trong Phòng (Priority: P1)

Khi Lớp trưởng hoặc Quản trị viên mở hộp thoại **Danh Sách Sinh Viên Trong Phòng** tại màn hình điều phối phong bì toàn trường (`/monitor/envelope-all`), bảng danh sách sinh viên không còn hiển thị cột **Ngày sinh** (năm sinh) theo mặc định, giúp bảng gọn gàng hơn, giảm nhiễu thông tin cá nhân không cần thiết cho nghiệp vụ điều phối phòng thi và dành không gian hiển thị cho các thông tin liên hệ thiết thực hơn.

**Why this priority**: Đây là yêu cầu trực tiếp về bố cục mặc định áp dụng cho mọi phòng thi và mọi bộ lọc lớp trong **Danh Sách Sinh Viên Trong Phòng**, đồng thời tạo không gian trực quan cho cột số điện thoại khi cần hiển thị.

**Independent Test**: Có thể kiểm chứng độc lập bằng cách đăng nhập quyền Lớp trưởng hoặc Quản trị viên, truy cập `/monitor/envelope-all`, mở **Danh Sách Sinh Viên Trong Phòng** của bất kỳ phòng thi nào (ở cả chế độ xem "Tất cả" lẫn khi lọc từng lớp) và xác nhận cột Ngày sinh (năm sinh) không còn xuất hiện trên bảng.

**Acceptance Scenarios**:

1. **Given** Lớp trưởng hoặc Quản trị viên mở hộp thoại **Danh Sách Sinh Viên Trong Phòng** của một ca thi tại `/monitor/envelope-all`, **When** danh sách sinh viên tải xong ở chế độ xem "Tất cả", **Then** bảng chỉ hiển thị các cột thông tin thi cần thiết (STT, Mã SV, Họ và Tên, Phái, Lớp, Tổ thi, Trạng thái), hoàn toàn không hiển thị cột Ngày sinh và không hiển thị cột SĐT.
2. **Given** hộp thoại **Danh Sách Sinh Viên Trong Phòng** đang mở, **When** người dùng chuyển bộ lọc sang bất kỳ lớp cụ thể nào (lớp đã có lớp trưởng hoặc lớp chưa có lớp trưởng), **Then** cột Ngày sinh vẫn luôn bị ẩn/loại bỏ khỏi bảng.

---

### User Story 2 - Hiển thị cột Số điện thoại thành viên đối với các lớp chưa có lớp trưởng (Priority: P1)

Tại hộp thoại **Danh Sách Sinh Viên Trong Phòng** trên `/monitor/envelope-all`, khi một lớp học chưa được phân công lớp trưởng (nên không có thông tin lớp trưởng để liên hệ điều phối phong bì/hỗ trợ phòng thi), bảng tự động hiển thị thêm cột **Số điện thoại (SĐT)** chứa số điện thoại liên hệ của các sinh viên thuộc lớp chưa có lớp trưởng đó. Người điều phối có thể nhấn gọi trực tiếp hoặc sao chép nhanh số điện thoại để liên hệ trực tiếp với thành viên trong phòng thi. Ngược lại, với các lớp đã có lớp trưởng phụ trách, số điện thoại của thành viên thường không bị hiển thị tràn lan (ưu tiên liên hệ qua thông tin lớp trưởng đã có).

**Why this priority**: Giải quyết trực tiếp điểm nghẽn thực tế khi điều phối phòng thi có sinh viên thuộc các lớp chưa có lớp trưởng — người phụ trách phòng thi cần liên hệ nhanh với sinh viên trong lớp đó để phối hợp nhận/gửi phong bì hoặc hỗ trợ nước uống mà không phải rời màn hình đi tra cứu nơi khác.

**Independent Test**: Có thể kiểm chứng độc lập bằng cách mở **Danh Sách Sinh Viên Trong Phòng** của một phòng thi có ít nhất 1 lớp đã có lớp trưởng và 1 lớp chưa có lớp trưởng (trong đó có sinh viên đã có SĐT và sinh viên chưa có SĐT):
- Khi xem chế độ **Tất cả**: xác nhận cột SĐT không hiển thị (giữ bảng gọn gàng, nhất quán với cách khung thông tin lớp trưởng chỉ hiện khi chọn lớp cụ thể).
- Khi lọc sang **lớp chưa có lớp trưởng**: xác nhận cột SĐT xuất hiện, hiển thị đúng SĐT hợp lệ (có thể nhấn gọi/sao chép) và hiển thị ký hiệu chưa cập nhật cho sinh viên thiếu SĐT.
- Khi lọc sang **lớp đã có lớp trưởng**: xác nhận cột SĐT không hiển thị và khung thông tin lớp trưởng vẫn hoạt động bình thường.

**Acceptance Scenarios**:

1. **Given** phòng thi có lớp **chưa có lớp trưởng** (ví dụ lớp A) với các sinh viên đã có SĐT và sinh viên chưa có SĐT trong hệ thống, **When** người dùng bấm lọc chọn đích danh lớp A trong **Danh Sách Sinh Viên Trong Phòng**, **Then** bảng hiển thị thêm cột **SĐT**, hiện số điện thoại đầy đủ cho các sinh viên có SĐT (hỗ trợ nhấn gọi trực tiếp và sao chép nhanh) và hiển thị ký hiệu trống/chưa cập nhật nhất quán cho sinh viên chưa có SĐT.
2. **Given** phòng thi có lớp **đã có lớp trưởng** (ví dụ lớp B), **When** người dùng bấm lọc chọn lớp B trong **Danh Sách Sinh Viên Trong Phòng**, **Then** khung thông tin lớp trưởng của lớp B vẫn hiển thị ở phía trên và bảng danh sách sinh viên không hiển thị cột **SĐT** của các thành viên lớp B.
3. **Given** phòng thi có cả lớp đã có lớp trưởng (lớp B) lẫn lớp chưa có lớp trưởng (lớp A), **When** người dùng xem chế độ **Tất cả**, **Then** bảng không hiển thị cột **SĐT** (và không hiển thị khung thông tin lớp trưởng).
4. **Given** người dùng đang chọn một lớp chưa có lớp trưởng (cột **SĐT** đang mở), **When** người dùng chuyển bộ lọc về **Tất cả** hoặc sang một lớp **đã có lớp trưởng**, **Then** cột **SĐT** lập tức ẩn đi.

---

### User Story 3 - Tìm kiếm và sao chép liên hệ thuận tiện khi điều phối lớp chưa có lớp trưởng (Priority: P2)

Khi đang xem danh sách có cột **SĐT** của lớp chưa có lớp trưởng, người điều phối có thể nhấn sao chép nhanh số điện thoại của từng sinh viên (có phản hồi trạng thái "Đã chép") hoặc gọi trực tiếp trên điện thoại, đồng thời có thể tìm kiếm nhanh trong ô tìm kiếm của hộp thoại theo cả số điện thoại (đối với các dòng đang được phép hiển thị SĐT) bên cạnh Mã SV, họ tên và lớp.

**Why this priority**: Tối ưu trải nghiệm thực tế trên cả điện thoại và máy tính khi lớp trưởng/điều phối viên cần gọi hoặc nhắn tin gấp cho sinh viên ngay sát giờ thi.

**Independent Test**: Có thể kiểm chứng độc lập bằng cách mở phòng thi có lớp chưa có lớp trưởng, bấm nút sao chép SĐT của một sinh viên để xác nhận chuỗi SĐT được đưa vào bộ nhớ tạm kèm phản hồi trực quan, kiểm tra liên kết gọi điện hoạt động đúng định dạng số điện thoại, và nhập một phần số điện thoại vào ô tìm kiếm để xác nhận lọc đúng sinh viên tương ứng.

**Acceptance Scenarios**:

1. **Given** cột **SĐT** đang hiển thị số điện thoại của một sinh viên thuộc lớp chưa có lớp trưởng, **When** người dùng nhấn vào số điện thoại hoặc nút sao chép bên cạnh, **Then** thao tác nhấn số kích hoạt gọi điện trực tiếp và thao tác sao chép lưu đúng số điện thoại vào bộ nhớ tạm kèm thông báo trạng thái ngắn gọn.
2. **Given** danh sách đang hiển thị các sinh viên thuộc lớp chưa có lớp trưởng có số điện thoại, **When** người dùng nhập số điện thoại (hoặc một phần số điện thoại) vào ô tìm kiếm trong hộp thoại, **Then** danh sách lọc ra đúng sinh viên có số điện thoại khớp (nhưng không lọc lộ sinh viên thuộc lớp đã có lớp trưởng qua số điện thoại bị ẩn).

---

### Edge Cases

- **Sinh viên chưa có lớp hoặc lớp rỗng (`N/A` / chưa phân lớp)**: Không có lớp trưởng phụ trách nên được xử lý như trường hợp chưa có lớp trưởng (nếu có SĐT hợp lệ thì hiển thị ở cột SĐT).
- **Sinh viên thuộc lớp chưa có lớp trưởng nhưng hồ sơ chưa có SĐT hoặc chứa giá trị giữ chỗ (`"null"`, `"N/A"`, khoảng trắng)**: Hiển thị trạng thái trống/chưa cập nhật sạch sẽ (ví dụ `—` hoặc `Chưa có`), không hiển thị nút gọi hay nút sao chép rác.
- **Lớp vừa được phân công lớp trưởng mới (hoặc vừa gỡ lớp trưởng)**: Khi mở lại danh sách phòng thi, trạng thái có/chưa có lớp trưởng được xác định theo dữ liệu phân quyền lớp trưởng hiện hành; lớp mới có lớp trưởng sẽ chuyển sang hiển thị thông tin lớp trưởng và không hiện SĐT thành viên thường nữa.
- **Định dạng chữ hoa/thường hoặc khoảng trắng trong mã lớp**: Việc đối chiếu một lớp đã có lớp trưởng hay chưa không phân biệt chữ hoa/thường và loại bỏ khoảng trắng thừa để tránh nhận diện sai lớp có lớp trưởng thành chưa có lớp trưởng.
- **Số điện thoại có số `0` đầu hoặc khoảng trắng/dấu gạch ngang**: Hiển thị nguyên vẹn số `0` đầu để đọc rõ, và chuẩn hóa khoảng trắng khi tạo liên kết gọi điện.
- **Màn hình nhỏ (điện thoại di động)**: Bảng danh sách vẫn cuộn ngang mượt mà, cột SĐT không bị vỡ dòng hay chồng lấn với các cột khác.
- **Người dùng không có quyền truy cập `/monitor/envelope-all`**: Quyền xem danh sách phòng thi và số điện thoại thành viên lớp chưa có lớp trưởng chỉ dành cho các vai trò được phép truy cập màn hình điều phối phong bì (Lớp trưởng và Quản trị viên); tuyệt đối không làm lộ SĐT cho khách chưa đăng nhập hoặc sinh viên thường.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Trong hộp thoại **Danh Sách Sinh Viên Trong Phòng** của màn hình `/monitor/envelope-all`, hệ thống PHẢI xóa bỏ hoàn toàn cột **Ngày sinh** (năm sinh) khỏi bảng hiển thị theo mặc định cho mọi chế độ lọc lớp.
- **FR-002**: Hệ thống PHẢI xác định chính xác từng lớp trong phòng thi đã có lớp trưởng phụ trách hay chưa (chuẩn hóa không phân biệt chữ hoa/thường và khoảng trắng thừa theo mã lớp).
- **FR-003**: Hệ thống PHẢI tự động hiển thị thêm cột **SĐT** trong bảng **Danh Sách Sinh Viên Trong Phòng** khi và chỉ khi người dùng **đang lọc chọn đích danh một lớp cụ thể và lớp đó chưa có lớp trưởng** (đồng nhất với cách khung thông tin lớp trưởng chỉ xuất hiện khi chọn đích danh một lớp cụ thể có lớp trưởng).
- **FR-004**: Khi người dùng đang xem chế độ **Tất cả** hoặc đang lọc chọn một lớp **đã có lớp trưởng**, hệ thống PHẢI ẩn hoàn toàn cột **SĐT** khỏi bảng (và giữ nguyên khung hiển thị thông tin lớp trưởng hiện có khi chọn lớp đã có lớp trưởng).
- **FR-005**: Hệ thống PHẢI không bao giờ hiển thị số điện thoại thành viên thường của các lớp đã có lớp trưởng trong hộp thoại **Danh Sách Sinh Viên Trong Phòng** ở bất kỳ chế độ lọc nào.
- **FR-006**: Với mỗi sinh viên thuộc lớp chưa có lớp trưởng, hệ thống PHẢI lấy số điện thoại hợp lệ từ hồ sơ sinh viên trong hệ thống (làm sạch khoảng trắng thừa, bỏ qua giá trị rỗng hoặc chuỗi giữ chỗ vô nghĩa như `"null"`, `"N/A"`). Nếu sinh viên có số điện thoại hợp lệ, hiển thị rõ ràng kèm khả năng nhấn gọi trực tiếp và sao chép nhanh có phản hồi trạng thái; nếu chưa có số điện thoại, hiển thị ký hiệu chưa cập nhật gọn gàng.
- **FR-007**: Ô tìm kiếm trong hộp thoại **Danh Sách Sinh Viên Trong Phòng** PHẢI hỗ trợ tìm kiếm thêm theo số điện thoại khi người dùng đang lọc chọn một lớp chưa có lớp trưởng (cột SĐT đang hiển thị), và KHÔNG khớp tìm kiếm theo số điện thoại khi ở chế độ "Tất cả" hoặc khi chọn lớp đã có lớp trưởng.
- **FR-008**: Hệ thống PHẢI bảo vệ quyền riêng tư ở tầng dữ liệu: số điện thoại của sinh viên thuộc lớp đã có lớp trưởng KHÔNG được truyền xuống trình duyệt cho màn hình này khi người dùng không cần xem, và chỉ người dùng đã đăng nhập với quyền hợp lệ truy cập `/monitor/envelope-all` (Lớp trưởng hoặc Quản trị viên) mới nhận được số điện thoại thành viên của các lớp chưa có lớp trưởng.
- **FR-009**: Toàn bộ các chức năng hiện có khác của hộp thoại **Danh Sách Sinh Viên Trong Phòng** (lọc theo lớp kèm chỉ báo lớp có lớp trưởng, khung thông tin lớp trưởng khi chọn lớp có lớp trưởng, nút sao chép tất cả MSSV, hiển thị số lượng sinh viên, trạng thái Dự thi/Hoãn thi) PHẢI tiếp tục hoạt động bình thường không bị ảnh hưởng.

### Key Entities *(include if feature involves data)*

- **Bản ghi sinh viên trong phòng thi (Room Exam Student Entry)**: Đại diện cho một sinh viên có lịch thi trong phòng/ca thi đang xem (Mã SV, họ tên, giới tính, lớp, tổ thi, trạng thái dự thi/hoãn thi), được bổ sung số điện thoại liên hệ khi và chỉ khi lớp của sinh viên đó chưa có lớp trưởng phụ trách.
- **Trạng thái lớp trưởng của lớp (Class Monitor Coverage)**: Tập hợp các lớp đã được phân công ít nhất một lớp trưởng đang hoạt động trong hệ thống, dùng làm căn cứ xác định lớp nào "chưa có lớp trưởng".

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% các lần mở hộp thoại **Danh Sách Sinh Viên Trong Phòng** tại `/monitor/envelope-all` không còn hiển thị cột Ngày sinh (năm sinh) ở bất kỳ bộ lọc lớp nào.
- **SC-002**: 100% các lớp chưa có lớp trưởng hiển thị đầy đủ cột **SĐT** với đúng số điện thoại hợp lệ từ hồ sơ sinh viên (bảo toàn số `0` đầu), trong khi 0% số điện thoại thành viên của các lớp đã có lớp trưởng bị hiển thị hoặc rò rỉ trong hộp thoại này.
- **SC-003**: Ở chế độ **Tất cả** hoặc khi lọc vào một lớp đã có lớp trưởng, cột **SĐT** tự động ẩn 100% và khung thông tin lớp trưởng vẫn hiển thị đầy đủ như trước khi chọn lớp có lớp trưởng.
- **SC-004**: Điều phối viên (Lớp trưởng hoặc Quản trị viên) có thể mở phòng thi, chọn lớp chưa có lớp trưởng và nhấn gọi hoặc sao chép số điện thoại thành viên trong vòng dưới 10 giây thao tác mà không cần rời khỏi `/monitor/envelope-all`.
- **SC-005**: 0% trường hợp sinh viên thiếu SĐT hoặc có chuỗi giữ chỗ rác (`"null"`, `"N/A"`) hiển thị dữ liệu rác hoặc nút gọi/sao chép hỏng.

## Assumptions

- Trạng thái "lớp chưa có lớp trưởng" được xác định dựa trên cùng danh sách lớp trưởng đang hoạt động mà màn hình `/monitor/envelope-all` đang sử dụng để hiển thị khung thông tin lớp trưởng và biểu tượng vương miện lớp có lớp trưởng.
- Tính năng áp dụng cho tất cả người dùng có quyền truy cập màn hình `/monitor/envelope-all` (Quản trị viên và Lớp trưởng), không mở rộng ra màn hình tra cứu sinh viên công khai.
- Cột **SĐT** chỉ xuất hiện khi người dùng bấm chọn đích danh một lớp chưa có lớp trưởng (không hiện ở chế độ "Tất cả"), đảm bảo bố cục bảng gọn gàng và nhất quán hoàn toàn với cơ chế hiển thị khung thông tin lớp trưởng khi bấm chọn lớp đã có lớp trưởng.
- Phạm vi thay đổi tập trung vào hộp thoại **Danh Sách Sinh Viên Trong Phòng** của `/monitor/envelope-all`; không thay đổi cấu trúc cột ở các màn hình danh sách sinh viên khác (như `/admin/students` hay màn hình tra cứu sinh viên).
