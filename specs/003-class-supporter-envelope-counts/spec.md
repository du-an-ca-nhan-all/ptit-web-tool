# Feature Specification: Thống Kê Số Lượng & Loại Phong Bì Cần Giao Cho Từng Người Hỗ Trợ Lớp

**Feature Branch**: `003-class-supporter-envelope-counts`

**Created**: 2026-12-13

**Status**: Draft

**Input**: User description: "trong `monitor/my-class-supporters` thêm tính năng đếm số pb người nhận hỗ trợ sẽ cầm . Biết là mỗi phòng sẽ có 2 pb chia cho 2 người. Ví dụ phòng 600k thì sẽ có 2 phong bì 300k. Ghi rõ thống kế cần đưa bao người đó bao nhiêu phong bì loại nào."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Xem số lượng và cơ cấu loại phong bì cần đưa cho từng người nhận hỗ trợ (Priority: P1)

Khi lớp trưởng hoặc quản trị viên mở màn hình **Chi Phí & Hỗ Trợ Nước Của Lớp**, với mỗi người nhận hỗ trợ (lớp trưởng trực tiếp phụ trách hoặc sinh viên hỗ trợ), hệ thống tính và hiển thị rõ ràng tổng số phong bì người đó sẽ cầm cùng thống kê chi tiết cần đưa cho người đó bao nhiêu phong bì của từng mệnh giá (loại phong bì), dựa trên quy tắc mỗi phòng thi gồm đúng 2 phong bì có mệnh giá bằng nhau (bằng một nửa kinh phí của phòng đó).

**Why this priority**: Đây là yêu cầu trực tiếp và giá trị thiết thực nhất giúp lớp trưởng chuẩn bị và bàn giao đúng số phong bì, đúng mệnh giá cho từng thành viên mà không phải tự nhân chia thủ công dễ nhầm lẫn.

**Independent Test**: Có thể kiểm chứng độc lập bằng cách xem màn hình Chi Phí & Hỗ Trợ Nước Của Lớp trên cả máy tính và điện thoại với dữ liệu có nhiều phòng thi mang các mức kinh phí khác nhau (ví dụ phòng 600.000đ và phòng 2.000.000đ), xác nhận mỗi người hỗ trợ hiển thị chính xác tổng số phong bì (= số phòng × 2) và chi tiết từng mệnh giá (ví dụ `2 phong bì 300.000đ`, `2 phong bì 1.000.000đ`), và tổng giá trị các phong bì khớp đúng tổng tiền người đó cầm.

**Acceptance Scenarios**:

1. **Given** một người nhận hỗ trợ được phân công 1 phòng thi có kinh phí 600.000đ, **When** xem dòng/thẻ của người đó trên màn hình Chi Phí & Hỗ Trợ Nước Của Lớp, **Then** hệ thống hiển thị người đó cầm tổng cộng **2 phong bì**, với chi tiết **2 phong bì loại 300.000đ**.
2. **Given** một người nhận hỗ trợ được phân công 2 phòng 600.000đ và 1 phòng 2.000.000đ, **When** xem dòng/thẻ của người đó, **Then** hệ thống hiển thị tổng cộng **6 phong bì**, gồm chi tiết **4 phong bì loại 300.000đ** và **2 phong bì loại 1.000.000đ** (tổng giá trị bằng đúng 3.200.000đ).
3. **Given** người dùng mở rộng phần chi tiết danh sách phòng của một người nhận hỗ trợ, **When** xem từng phòng thi, **Then** mỗi phòng hiển thị rõ số lượng và mệnh giá phong bì tương ứng của phòng đó (ví dụ `2 PB × 300.000đ`) bên cạnh kinh phí phòng để dễ đối chiếu.

---

### User Story 2 - Xem thống kê tổng hợp số lượng từng loại phong bì cần chuẩn bị cho cả lớp (Priority: P1)

Trên màn hình **Chi Phí & Hỗ Trợ Nước Của Lớp**, lớp trưởng có thể thấy ngay bảng/khối thống kê tổng hợp toàn lớp (và dòng tổng cộng theo danh sách đang hiển thị) cho biết tổng số phong bì cần chuẩn bị và tổng số lượng của từng loại mệnh giá phong bì (ví dụ: tổng cộng 12 phong bì gồm 8 phong bì 300.000đ và 4 phong bì 1.000.000đ), giúp lớp trưởng đi rút tiền và chia sẵn phong bì cho cả đợt thi chỉ trong một lần.

**Why this priority**: Trước khi phát phong bì cho từng người, lớp trưởng cần biết tổng số phong bì mỗi mệnh giá phải chuẩn bị cho toàn lớp; đồng thời khi lọc theo vai trò (chỉ lớp trưởng / chỉ SV hỗ trợ) hoặc tìm kiếm theo tên, dòng tổng cộng cũng tự cập nhật tương ứng.

**Independent Test**: Có thể kiểm chứng độc lập bằng cách kiểm tra khối thống kê tổng phong bì toàn lớp ở đầu trang và dòng tổng cộng cuối danh sách (Desktop & Mobile), sau đó thay đổi bộ lọc vai trò hoặc từ khóa tìm kiếm để xác nhận dòng tổng cộng tự tính lại chính xác theo danh sách đang lọc.

**Acceptance Scenarios**:

1. **Given** lớp có 3 phòng 600.000đ và 1 phòng 2.000.000đ đã được phân công cho các thành viên, **When** lớp trưởng mở màn hình Chi Phí & Hỗ Trợ Nước Của Lớp, **Then** phần tổng quan hiển thị rõ tổng cộng **8 phong bì**, gồm **6 phong bì loại 300.000đ** và **2 phong bì loại 1.000.000đ**.
2. **Given** người dùng lọc danh sách người nhận hỗ trợ theo vai trò (ví dụ chỉ xem "SV hỗ trợ") hoặc tìm kiếm theo tên/MSSV, **When** danh sách được lọc, **Then** dòng tổng cộng của danh sách hiển thị chính xác tổng số phong bì và cơ cấu từng loại phong bì của riêng những người đang hiển thị.

---

### User Story 3 - Cập nhật tức thì khi kinh phí phòng thay đổi và xử lý minh bạch các trường hợp đặc biệt (Priority: P2)

Khi kinh phí một phòng thi được tùy chỉnh sang mức mới (ví dụ từ 600.000đ đổi thành 500.000đ hoặc 400.000đ), số lượng và loại mệnh giá phong bì của người cầm phòng đó lẫn thống kê tổng toàn lớp tự động cập nhật chính xác. Các trường hợp đặc biệt như lớp chưa nhận phòng nào, phòng có kinh phí bằng 0, hoặc nhiều mệnh giá khác nhau đều hiển thị rõ ràng, nhất quán và dễ đọc trên cả máy tính lẫn điện thoại.

**Why this priority**: Kinh phí phòng có thể được tùy chỉnh theo thực tế từng ca thi; việc tự động tính lại và xử lý tốt các trường hợp biên đảm bảo số liệu chuẩn bị tiền mặt không bao giờ bị sai lệch.

**Independent Test**: Có thể kiểm chứng độc lập bằng cách thay đổi kinh phí tùy chỉnh của một phòng từ 600.000đ sang 500.000đ và xác nhận loại phong bì đổi từ `2 PB × 300.000đ` sang `2 PB × 250.000đ`; kiểm tra thêm trường hợp lớp chưa nhận phòng nào (0 phong bì) và trường hợp 1 người cầm 3–4 loại mệnh giá khác nhau trên màn hình điện thoại.

**Acceptance Scenarios**:

1. **Given** một phòng đang có kinh phí chuẩn 600.000đ được điều chỉnh sang mức tùy chỉnh 500.000đ, **When** xem lại màn hình Chi Phí & Hỗ Trợ Nước Của Lớp, **Then** phòng đó được tính là **2 phong bì loại 250.000đ** và cả dòng của người hỗ trợ lẫn tổng hợp toàn lớp đều cập nhật tương ứng.
2. **Given** lớp chưa nhận phòng thi nào trong đợt thi hiện tại, **When** mở màn hình Chi Phí & Hỗ Trợ Nước Của Lớp, **Then** tổng số phong bì hiển thị **0 phong bì** và không xuất hiện các mệnh giá rỗng hay lỗi hiển thị.
3. **Given** một phòng có kinh phí bằng 0đ, **When** hệ thống thống kê phong bì, **Then** phòng đó không tạo ra phong bì mệnh giá 0đ làm nhiễu thống kê phát tiền mặt.

---

### Edge Cases

- **Phòng có kinh phí tùy chỉnh không chia hết cho 2 ở đơn vị 1 đồng** (ví dụ trường hợp hiếm như 500.001đ): Hệ thống vẫn phải đảm bảo mỗi phòng gồm 2 phong bì và tổng giá trị thống kê phong bì nhất quán, không phát sinh số thập phân lẻ khó hiểu trên giao diện tiền tệ.
- **Phòng có kinh phí bằng 0đ hoặc âm**: Không tính vào số phong bì cần phát (0 phong bì) để tránh hiển thị "2 phong bì 0đ".
- **Một người nhận nhiều phòng thuộc nhiều mệnh giá khác nhau**: Các loại phong bì phải được gộp cùng mệnh giá và sắp xếp theo thứ tự nhất quán (ví dụ mệnh giá giảm dần từ lớn đến nhỏ) để dễ đếm và đối chiếu.
- **Sao chép nhanh hoặc đọc nhanh danh sách phát phong bì**: Nhãn số lượng và mệnh giá (ví dụ `2 × 300.000đ` hoặc `2 PB 300k`) phải ngắn gọn, rõ ràng, không gây vỡ bảng trên máy tính hoặc tràn ngang trên điện thoại.
- **Lọc danh sách so với tổng toàn lớp**: Thống kê tổng quan đầu trang phản ánh toàn lớp, trong khi dòng tổng cộng cuối bảng/danh sách phản ánh đúng tập người hỗ trợ đang hiển thị sau khi lọc.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Trên màn hình **Chi Phí & Hỗ Trợ Nước Của Lớp**, hệ thống PHẢI áp dụng quy tắc quy đổi phong bì cho mỗi phòng thi đã nhận hỗ trợ có kinh phí lớn hơn 0: mỗi phòng tương ứng đúng **2 phong bì**, mỗi phong bì có mệnh giá bằng một nửa kinh phí của phòng đó (ví dụ: phòng 600.000đ → 2 phong bì loại 300.000đ; phòng 2.000.000đ → 2 phong bì loại 1.000.000đ).
- **FR-002**: Đối với mỗi người nhận hỗ trợ trong danh sách (cả giao diện bảng máy tính và giao diện thẻ di động), hệ thống PHẢI hiển thị:
  - Tổng số phong bì người đó sẽ cầm.
  - Chi tiết cơ cấu các loại phong bì cần đưa cho người đó, ghi rõ số lượng phong bì theo từng mệnh giá (ví dụ: `4 PB 300k`, `2 PB 1tr` hoặc `4 × 300.000đ`, `2 × 1.000.000đ`).
- **FR-003**: Các loại phong bì của cùng một người (và của tổng hợp toàn lớp) PHẢI được gộp cộng dồn theo mệnh giá và sắp xếp theo thứ tự nhất quán (mệnh giá giảm dần).
- **FR-004**: Khi mở rộng phần chi tiết danh sách phòng của một người nhận hỗ trợ (cả máy tính và di động), mỗi dòng phòng PHẢI hiển thị rõ quy đổi phong bì của riêng phòng đó (ví dụ `2 PB × 300.000đ`) bên cạnh kinh phí phòng.
- **FR-005**: Màn hình **Chi Phí & Hỗ Trợ Nước Của Lớp** PHẢI hiển thị thống kê tổng hợp phong bì của cả lớp (tổng số phong bì cần chuẩn bị và số lượng từng loại mệnh giá phong bì) để lớp trưởng chuẩn bị sẵn tiền mặt và phong bì.
- **FR-006**: Dòng tổng cộng cuối bảng (máy tính) và khối tổng cộng cuối danh sách (di động) PHẢI hiển thị tổng số phong bì và cơ cấu từng loại phong bì tương ứng với tập người nhận hỗ trợ đang hiển thị (tự động cập nhật khi tìm kiếm hoặc lọc theo vai trò).
- **FR-007**: Khi kinh phí của một phòng được tùy chỉnh hoặc khi phân công hỗ trợ phòng thay đổi, mọi số liệu đếm phong bì (theo phòng, theo từng người và tổng hợp toàn lớp) PHẢI tự động tính lại đồng bộ với kinh phí thực tế của từng phòng.
- **FR-008**: Đối với phòng có kinh phí bằng 0đ (hoặc nhỏ hơn hoặc bằng 0), hệ thống PHẢI không cộng phong bì mệnh giá 0đ vào thống kê.
- **FR-009**: Tổng giá trị quy đổi từ thống kê phong bì của từng người và toàn lớp PHẢI khớp chính xác với tổng số tiền hỗ trợ tương ứng (với mọi mức kinh phí phòng chẵn).
- **FR-010**: Giao diện thống kê phong bì PHẢI hiển thị rõ ràng, dễ đối chiếu và không gây tràn ngang trên cả màn hình máy tính lẫn màn hình điện thoại.

### Key Entities

- **Loại Phong Bì (Envelope Denomination Bucket)**: Biểu diễn một nhóm phong bì cùng mệnh giá, gồm mệnh giá mỗi phong bì (số tiền), số lượng phong bì thuộc mệnh giá đó và tổng giá trị của nhóm (`số lượng × mệnh giá`).
- **Thống Kê Phong Bì Của Người Hỗ Trợ (Supporter Envelope Summary)**: Biểu diễn tổng số phong bì và danh sách các loại phong bì cần bàn giao cho một người nhận hỗ trợ dựa trên tất cả các phòng người đó phụ trách.
- **Thống Kê Phong Bì Toàn Lớp (Class Envelope Summary)**: Biểu diễn tổng số phong bì và danh sách gộp các loại phong bì cần chuẩn bị cho toàn bộ các phòng đã nhận của lớp (hoặc của tập người hỗ trợ sau khi lọc).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% người nhận hỗ trợ trên màn hình Chi Phí & Hỗ Trợ Nước Của Lớp hiển thị chính xác tổng số phong bì (`= số phòng có kinh phí > 0 × 2`) và danh sách số lượng từng loại mệnh giá phong bì với tổng giá trị khớp 100% tổng tiền hỗ trợ người đó cầm.
- **SC-002**: 100% tổng số lượng từng loại phong bì ở phần tổng hợp toàn lớp và dòng tổng cộng bằng đúng tổng cộng các loại phong bì của các người nhận hỗ trợ tương ứng.
- **SC-003**: Lớp trưởng có thể xác định ngay trong vòng dưới 5 giây cần chuẩn bị tổng cộng bao nhiêu phong bì mỗi loại cho cả lớp và cần đưa bao nhiêu phong bì mỗi loại cho một thành viên bất kỳ mà không cần dùng máy tính ngoài.
- **SC-004**: 100% thông tin thống kê phong bì hiển thị đầy đủ, dễ đọc và không bị cắt khuất hay tràn bố cục trên cả màn hình máy tính và điện thoại.

## Assumptions

- **Quy tắc cố định 2 phong bì / phòng**: Mọi phòng thi có kinh phí lớn hơn 0 đều chia đều thành đúng 2 phong bì cho 2 người trong phòng (mệnh giá mỗi phong bì = `kinh phí phòng / 2`), không cần cấu hình tùy chỉnh số phong bì khác 2 trong phạm vi đợt này.
- **Phạm vi màn hình**: Tính năng được áp dụng cho màn hình **Chi Phí & Hỗ Trợ Nước Của Lớp** (`monitor/my-class-supporters`); không làm thay đổi hay gây lỗi màn hình Tổng Hợp Người Hỗ Trợ Nước toàn trường của quản trị viên (màn hình toàn trường giữ nguyên giao diện hiện tại trừ khi bật hiển thị phong bì về sau).
- **Cách định dạng mệnh giá**: Hiển thị rõ ràng theo định dạng tiền tệ quen thuộc của hệ thống (ví dụ `300.000đ` hoặc dạng rút gọn dễ đọc như `300k` đi kèm đơn vị rõ ràng) và luôn nhất quán giữa thẻ tổng quan, từng dòng người hỗ trợ và chi tiết từng phòng.
- **Phòng gợi ý chưa nhận**: Thống kê phong bì cần giao chỉ tính trên các phòng **đã được xác nhận nhận hỗ trợ** (những phòng thực sự có người cầm tiền), không tính các phòng gợi ý chưa nhận.
