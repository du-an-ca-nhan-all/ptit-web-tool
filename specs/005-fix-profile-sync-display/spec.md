# Feature Specification: Sửa Lỗi Đồng Bộ Và Hiển Thị Thông Tin Hồ Sơ Người Dùng

**Feature Branch**: `005-fix-profile-sync-display`

**Created**: 2026-12-13

**Status**: Draft

**Input**: User description: "Kiểm tra lại tính năng đồng bộ dữ liệu các thông tin của người dùng như Số CMND / CCCD, email, sdt, nơi sinh.... tôi thấy đôi khi không hiển thị dữ liệu hoặc không đồng bộ được. Kiểm tra, nếu thấy có chỗ nào có vấn đề và lỗi thì hãy sửa"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Hiển thị đầy đủ và tức thì thông tin hồ sơ cá nhân sau khi đăng nhập, chuyển đổi tài khoản hoặc liên kết QLHT (Priority: P1)

Khi người dùng đăng nhập vào hệ thống, hoặc quản trị viên sử dụng tính năng xem dưới quyền một sinh viên khác (và quay lại tài khoản quản trị), hoặc người dùng vừa liên kết tài khoản cổng Quản lý học tập (QLHT), màn hình **Hồ sơ cá nhân** phải hiển thị đầy đủ, chính xác ngay lập tức các thông tin cá nhân đã có (Số CMND / CCCD, Email 1, Email 2, Số điện thoại, Nơi sinh, Quốc tịch, Giới tính, Ngày sinh, Ghi chú) mà không cần tải lại toàn bộ trang.

**Why this priority**: Đây là nguyên nhân trực tiếp khiến người dùng thấy thông tin hồ sơ bị trống (*"Chưa cập nhật"*) dù dữ liệu thực tế đã được lưu hoặc vừa được đồng bộ thành công. Khắc phục luồng nạp và hiển thị hồ sơ mang lại giá trị tức thì cho mọi người dùng ngay từ lần đăng nhập đầu tiên.

**Independent Test**: Có thể kiểm chứng độc lập bằng cách đăng nhập bằng một tài khoản sinh viên đã có sẵn Số CMND / CCCD, Email, Số điện thoại và Nơi sinh, sau đó mở ngay màn hình Hồ sơ cá nhân (không tải lại trang) và xác nhận toàn bộ các trường đều hiển thị đúng giá trị đã lưu; tương tự khi quản trị viên chuyển sang xem tài khoản sinh viên khác rồi quay lại tài khoản ban đầu.

**Acceptance Scenarios**:

1. **Given** một sinh viên đã có đầy đủ thông tin Số CMND / CCCD, Email 1, Email 2, Số điện thoại, Nơi sinh, Quốc tịch, Giới tính và Ngày sinh trong hệ thống, **When** sinh viên đăng nhập mới và mở ngay trang Hồ sơ cá nhân mà không tải lại trang, **Then** toàn bộ các trường thông tin này được hiển thị đầy đủ và chính xác ngay lập tức.
2. **Given** quản trị viên đang đăng nhập và chuyển sang chế độ xem dưới quyền một sinh viên có sẵn dữ liệu hồ sơ, **When** mở trang Hồ sơ cá nhân, **Then** màn hình hiển thị đúng toàn bộ thông tin (bao gồm cả Số điện thoại và Ghi chú) của sinh viên đó; và **When** quay lại tài khoản quản trị, **Then** màn hình hiển thị đúng thông tin của tài khoản quản trị mà không bị giữ nhầm dữ liệu cũ.
3. **Given** sinh viên vừa lưu/liên kết tài khoản cổng QLHT hợp lệ tại tab Tài khoản liên kết (hệ thống tự động đồng bộ hồ sơ ngay khi liên kết), **When** sinh viên chuyển sang tab Tổng quan hồ sơ mà không tải lại trang, **Then** các thông tin mới đồng bộ từ cổng trường hiển thị đầy đủ trên màn hình.
4. **Given** sinh viên vừa đăng nhập và hệ thống thực hiện đồng bộ nền từ cổng QLHT, **When** sinh viên mở trang Hồ sơ cá nhân, **Then** hệ thống nạp dữ liệu hồ sơ mới nhất để hiển thị thay vì giữ trạng thái trống từ thời điểm vừa đăng nhập.

---

### User Story 2 - Đồng bộ dữ liệu từ cổng QLHT ổn định, tự động làm mới phiên kết nối hết hạn và thông báo rõ kết quả (Priority: P1)

Khi người dùng bấm **Đồng Bộ QLHT** trên trang Hồ sơ cá nhân (hoặc khi hệ thống tự động đồng bộ sau đăng nhập / trong đợt đồng bộ định kỳ), hệ thống phải lấy đúng dữ liệu mới nhất từ cổng QLHT ngay cả khi phiên kết nối cũ đã hết hạn (bằng cách tự động đăng nhập lại bằng thông tin QLHT đã lưu), không bao giờ báo thành công giả khi cổng trường trả lỗi, và luôn hiển thị thông báo thành công hoặc nguyên nhân lỗi rõ ràng trên giao diện.

**Why this priority**: Người dùng phản ánh tình trạng "đôi khi không đồng bộ được" mà không biết lý do. Nguyên nhân chính là phiên kết nối cũ với cổng trường hết hạn nhưng hệ thống không nhận diện để tự làm mới, cổng trường trả lỗi nhưng hệ thống vẫn âm thầm coi là đồng bộ thành công, và giao diện hồ sơ hiện không hiển thị thông báo kết quả (thành công hoặc lỗi) cho người dùng.

**Independent Test**: Có thể kiểm chứng độc lập qua ba kịch bản: (1) dùng tài khoản có phiên kết nối QLHT cũ đã hết hạn nhưng mật khẩu QLHT đã lưu vẫn đúng rồi bấm Đồng Bộ QLHT — xác nhận hệ thống tự làm mới phiên, cập nhật đủ thông tin và hiển thị thông báo thành công; (2) mô phỏng cổng trường trả về thông báo lỗi — xác nhận hệ thống hiển thị thông báo lỗi rõ ràng và giữ nguyên dữ liệu cũ; (3) bấm Đồng Bộ QLHT khi tài khoản chưa liên kết QLHT — xác nhận hiển thị thông báo hướng dẫn liên kết rõ ràng.

**Acceptance Scenarios**:

1. **Given** sinh viên đã liên kết tài khoản QLHT hợp lệ nhưng phiên kết nối lưu trước đó đã hết hạn hoặc không còn hiệu lực, **When** sinh viên bấm "Đồng Bộ QLHT", **Then** hệ thống tự động xác thực lại với cổng QLHT bằng thông tin đã lưu, tải thành công thông tin cá nhân mới nhất, cập nhật lên màn hình và hiển thị thông báo đồng bộ thành công.
2. **Given** cổng QLHT từ chối yêu cầu bằng phản hồi báo hết phiên đăng nhập (kể cả khi cổng vẫn trả phản hồi thành công ở lớp truyền tải nhưng nội dung báo lỗi hết hạn), **When** hệ thống thực hiện đồng bộ hồ sơ, **Then** hệ thống nhận diện chính xác tình trạng hết phiên, tự làm mới phiên kết nối và thử đồng bộ lại một lần nữa trước khi báo lỗi.
3. **Given** cổng QLHT trả về phản hồi lỗi, dữ liệu không hợp lệ hoặc bị gián đoạn kết nối, **When** sinh viên bấm "Đồng Bộ QLHT", **Then** hệ thống KHÔNG báo thành công giả, giữ nguyên các thông tin hợp lệ đã lưu trước đó và hiển thị thông báo lỗi rõ ràng ngay trên màn hình Hồ sơ cá nhân.
4. **Given** sinh viên đã lưu thay đổi thông tin liên hệ, lưu tài khoản liên kết hoặc thực hiện đồng bộ QLHT, **When** thao tác hoàn tất (thành công hoặc thất bại), **Then** giao diện Hồ sơ cá nhân hiển thị hộp thông báo kết quả tương ứng để người dùng nắm rõ trạng thái.

---

### User Story 3 - Làm sạch dữ liệu khi chỉnh sửa/đồng bộ và hỗ trợ đầy đủ mọi tài khoản sinh viên (Priority: P2)

Hệ thống đảm bảo dữ liệu hồ sơ luôn sạch và nhất quán trong suốt vòng đời lưu trữ: không lưu các chuỗi rác (như `"null"`, `"undefined"`, `"N/A"` hoặc khoảng trắng thừa) khi người dùng xóa trống Số điện thoại / Ghi chú hoặc khi cổng QLHT trả dữ liệu thiếu; tự động tạo bản ghi hồ sơ sinh viên nếu tài khoản đã tồn tại nhưng chưa có hồ sơ chi tiết trước khi đồng bộ; và áp dụng cùng chuẩn đồng bộ tin cậy cho cả tác vụ đồng bộ tự động định kỳ.

**Why this priority**: Dữ liệu rác như chuỗi `"null"` hoặc chuỗi rỗng khiến giao diện hiển thị sai lệch và ngăn cản lần đồng bộ kế tiếp điền giá trị hợp lệ từ cổng trường; đồng thời các tài khoản mới chưa có sẵn bản ghi hồ sơ sinh viên bị chặn không đồng bộ được dù đã liên kết QLHT đúng.

**Independent Test**: Có thể kiểm chứng độc lập bằng cách: (1) xóa trống Số điện thoại hoặc Ghi chú rồi lưu — xác nhận giao diện hiển thị *"Chưa cập nhật"* thay vì `"null"`, và lần đồng bộ QLHT sau có thể điền lại Số điện thoại hợp lệ từ cổng trường; (2) đồng bộ cho một tài khoản sinh viên chưa có sẵn bản ghi hồ sơ chi tiết — xác nhận hệ thống tự tạo bản ghi hồ sơ và hiển thị đầy đủ các trường vừa đồng bộ.

**Acceptance Scenarios**:

1. **Given** sinh viên chỉnh sửa hồ sơ và xóa trống trường Số điện thoại hoặc Ghi chú rồi lưu, **When** tải lại hoặc mở lại trang Hồ sơ cá nhân, **Then** trường đó hiển thị trạng thái chưa cập nhật (*"Chưa cập nhật"* hoặc ô trống khi chỉnh sửa), tuyệt đối không lưu hay hiển thị chữ `"null"`.
2. **Given** một sinh viên đã có sẵn thông tin hợp lệ (ví dụ Số điện thoại hoặc Email) trong hệ thống, **When** thực hiện đồng bộ từ cổng QLHT và cổng trường trả về giá trị trống hoặc chuỗi không có nghĩa (`""`, `"null"`, `"N/A"`) cho trường đó, **Then** hệ thống giữ nguyên giá trị hợp lệ hiện có mà không ghi đè mất dữ liệu.
3. **Given** một sinh viên có trường thông tin đang bị lưu là chuỗi rỗng hoặc giá trị rác (như `"null"`), **When** thực hiện đồng bộ từ cổng QLHT và cổng trường có giá trị hợp lệ, **Then** hệ thống làm sạch và cập nhật bằng giá trị hợp lệ mới từ cổng trường.
4. **Given** một tài khoản người dùng đã liên kết QLHT hợp lệ nhưng chưa có bản ghi hồ sơ sinh viên tương ứng trong hệ thống, **When** người dùng bấm "Đồng Bộ QLHT" hoặc hệ thống tự đồng bộ sau đăng nhập, **Then** hệ thống tự khởi tạo hồ sơ sinh viên cho tài khoản đó cùng các thông tin lấy được từ cổng QLHT thay vì báo lỗi không tìm thấy sinh viên.
5. **Given** hệ thống chạy tác vụ đồng bộ hồ sơ định kỳ cho danh sách tài khoản đã liên kết QLHT, **When** một tài khoản có phiên kết nối cũ đã hết hạn nhưng thông tin đăng nhập QLHT vẫn đúng, **Then** tác vụ tự làm mới phiên và cập nhật hồ sơ thành công mà không bỏ sót.

---

### Edge Cases

- **Chưa liên kết tài khoản QLHT**: Khi người dùng bấm "Đồng Bộ QLHT" nhưng chưa lưu thông tin đăng nhập QLHT, hệ thống dừng sớm và hiển thị thông báo rõ ràng hướng dẫn người dùng sang tab Tài khoản liên kết để thiết lập.
- **Mật khẩu QLHT đã bị đổi trên cổng trường**: Khi phiên cũ hết hạn và hệ thống tự đăng nhập lại bằng mật khẩu đã lưu nhưng cổng trường từ chối xác thực, hệ thống dừng thử lại (tránh vòng lặp vô hạn), giữ nguyên thông tin hồ sơ hiện có và thông báo rõ rằng mật khẩu QLHT đã thay đổi hoặc không hợp lệ để người dùng cập nhật lại.
- **Dữ liệu trả về từ cổng trường chỉ có một phần hoặc khác định dạng**: Khi cổng trường chỉ trả về một số trường (ví dụ có Số CMND / CCCD và Email 1 nhưng thiếu Email 2, Nơi sinh) hoặc biểu diễn Giới tính theo dạng mã/nhãn khác nhau, hệ thống chuẩn hóa các trường hợp lệ để hiển thị thân thiện (như *"Nam"* / *"Nữ"*) và để *"Chưa cập nhật"* cho các trường thực sự trống.
- **Chuyển đổi nhanh giữa nhiều tài khoản (xem dưới quyền sinh viên)**: Khi quản trị viên liên tiếp chuyển xem từ sinh viên A sang sinh viên B rồi quay lại tài khoản quản trị, mọi trường thông tin đang hiển thị và các ô đang nhập liệu (Số điện thoại, Ghi chú) phải cập nhật đồng nhất theo tài khoản hiện hành, không lẫn dữ liệu giữa các tài khoản.
- **Cổng QLHT gián đoạn hoặc quá thời gian phản hồi**: Khi cổng trường không phản hồi trong thời gian cho phép, thao tác đồng bộ kết thúc an toàn với thông báo lỗi rõ ràng mà không làm treo trang hoặc xóa dữ liệu hiện có.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Hệ thống PHẢI trả về và cung cấp đầy đủ thông tin hồ sơ sinh viên (Số CMND / CCCD, Email 1, Email 2, Số điện thoại, Nơi sinh, Quốc tịch, Giới tính, Ngày sinh, Ghi chú) ngay trong phiên làm việc sau khi đăng nhập, sau khi chuyển sang xem dưới quyền tài khoản khác và sau khi quay lại tài khoản ban đầu.
- **FR-002**: Trang Hồ sơ cá nhân PHẢI tự động nạp lại thông tin hồ sơ mới nhất của tài khoản đang hoạt động khi được mở, khi tài khoản đang hoạt động thay đổi, và ngay sau khi người dùng lưu hoặc liên kết thành công tài khoản cổng QLHT.
- **FR-003**: Các trường thông tin có thể chỉnh sửa trên trang Hồ sơ cá nhân (Số điện thoại, Ghi chú) PHẢI luôn đồng bộ theo dữ liệu hồ sơ mới nhất của người dùng hiện tại, không được giữ giá trị trống cũ hoặc giá trị của tài khoản trước đó.
- **FR-004**: Trang Hồ sơ cá nhân PHẢI hiển thị rõ ràng thông báo kết quả (thành công hoặc lỗi cụ thể) cho mọi thao tác đồng bộ QLHT, lưu thông tin cá nhân và liên kết/kiểm tra tài khoản bên ngoài.
- **FR-005**: Khi thực hiện đồng bộ hồ sơ từ cổng QLHT, hệ thống PHẢI tự động nạp thông tin xác thực QLHT đã lưu của người dùng mỗi khi thiếu phiên kết nối hợp lệ hoặc thiếu mật khẩu dự phòng để làm mới phiên.
- **FR-006**: Hệ thống PHẢI phát hiện đầy đủ mọi tình huống phiên kết nối QLHT đã hết hạn hoặc không hợp lệ — bao gồm cả trường hợp cổng trường báo hết phiên ở mức kết nối lẫn trường hợp cổng trường trả về thông báo lỗi hết phiên bên trong nội dung phản hồi — và tự động xác thực lại một lần bằng thông tin QLHT đã lưu để hoàn tất đồng bộ.
- **FR-007**: Hệ thống KHÔNG ĐƯỢC coi phản hồi lỗi, phản hồi rỗng bất thường hoặc dữ liệu không phải thông tin sinh viên từ cổng QLHT là một lần đồng bộ thành công; hệ thống PHẢI báo lỗi đồng bộ rõ ràng và bảo toàn toàn bộ dữ liệu hồ sơ hợp lệ đang lưu.
- **FR-008**: Hệ thống PHẢI chuẩn hóa và lọc bỏ các giá trị rỗng hoặc chuỗi giữ chỗ vô nghĩa (như khoảng trắng, `"null"`, `"undefined"`, `"N/A"`) ở cả hai chiều: khi người dùng chỉnh sửa/lưu thông tin cá nhân và khi tiếp nhận dữ liệu đồng bộ từ cổng QLHT.
- **FR-009**: Khi hợp nhất dữ liệu đồng bộ mới với hồ sơ hiện có, hệ thống PHẢI ưu tiên giá trị hợp lệ mới từ cổng QLHT, giữ nguyên giá trị hợp lệ cũ nếu cổng QLHT không cung cấp trường đó, và thay thế các giá trị rỗng/rác cũ bằng giá trị hợp lệ mới.
- **FR-010**: Nếu tài khoản người dùng đã xác thực hợp lệ với cổng QLHT và nhận được dữ liệu hồ sơ nhưng chưa có bản ghi hồ sơ sinh viên trong hệ thống, hệ thống PHẢI tự động tạo mới bản ghi hồ sơ sinh viên và điền đầy đủ thông tin đã đồng bộ thay vì thất bại.
- **FR-011**: Tất cả các luồng đồng bộ hồ sơ (đồng bộ thủ công theo yêu cầu người dùng, đồng bộ tự động ngay sau khi đăng nhập, đồng bộ ngay khi liên kết tài khoản QLHT, và đồng bộ tự động định kỳ) PHẢI dùng chung cơ chế tự làm mới phiên hết hạn, kiểm tra lỗi phản hồi và làm sạch dữ liệu nhất quán.

### Key Entities *(include if feature involves data)*

- **Hồ sơ người dùng / sinh viên (Student Profile)**: Lưu trữ thông tin định danh và cá nhân gắn với mã sinh viên, gồm Họ tên, Lớp, Ngày sinh, Giới tính, Số điện thoại, Số CMND / CCCD, Email 1, Email 2, Nơi sinh, Quốc tịch và Ghi chú.
- **Tài khoản liên kết QLHT (External QLHT Account)**: Lưu trữ thông tin kết nối của người dùng tới cổng Quản lý học tập gồm tên đăng nhập, thông tin xác thực đã lưu, phiên kết nối gần nhất và trạng thái xác thực.
- **Phiên làm việc người dùng (User Session)**: Đại diện cho người dùng đang hoạt động hiện tại (bao gồm cả trạng thái quản trị viên đang xem dưới quyền một sinh viên) và mang theo thông tin hồ sơ sinh viên tương ứng để hiển thị nhất quán trên giao diện.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% người dùng đã có dữ liệu hồ sơ trong hệ thống nhìn thấy đầy đủ Số CMND / CCCD, Email, Số điện thoại, Nơi sinh, Quốc tịch, Giới tính, Ngày sinh ngay lần đầu mở trang Hồ sơ cá nhân sau khi đăng nhập hoặc chuyển tài khoản, không cần tải lại trang.
- **SC-002**: 100% trường hợp đồng bộ hồ sơ có phiên kết nối QLHT cũ hết hạn (nhưng thông tin đăng nhập QLHT đã lưu còn đúng) tự động làm mới phiên và hoàn tất đồng bộ thành công ngay trong 1 lần bấm nút hoặc 1 lượt đồng bộ nền.
- **SC-003**: 0% trường hợp cổng QLHT trả lỗi hoặc dữ liệu bất thường bị hệ thống báo nhầm là "Đồng bộ thành công", và 0% trường hợp dữ liệu hồ sơ hợp lệ trước đó bị ghi đè mất bởi giá trị trống hoặc chuỗi rác.
- **SC-004**: 100% thao tác bấm "Đồng Bộ QLHT", lưu thông tin cá nhân hoặc liên kết tài khoản trên màn hình Hồ sơ cá nhân đều cho phản hồi trạng thái (thành công hoặc lý do lỗi cụ thể) hiển thị rõ ràng trên màn hình trong vòng 1 giây sau khi thao tác kết thúc.
- **SC-005**: 0 bản ghi hồ sơ bị lưu giá trị chữ `"null"` hoặc `"undefined"` khi người dùng xóa trống trường thông tin cá nhân hoặc sau khi chạy đồng bộ dữ liệu.

## Assumptions

- Phạm vi chính của yêu cầu là khắc phục toàn diện các lỗi đồng bộ và hiển thị thông tin cá nhân sinh viên trên luồng đăng nhập, chuyển đổi tài khoản, trang Hồ sơ cá nhân, liên kết tài khoản QLHT và tác vụ đồng bộ tự động định kỳ từ cổng QLHT.
- Nguồn dữ liệu chuẩn cho các trường Số CMND / CCCD, Email 1, Email 2, Nơi sinh, Quốc tịch, Giới tính, Ngày sinh (và Số điện thoại bổ sung khi có) vẫn là cổng Quản lý học tập PTIT (`qldttx.pttc1.edu.vn`) mà hệ thống hiện đang kết nối.
- Người dùng cần cung cấp đúng tài khoản và mật khẩu cổng QLHT tại mục Tài khoản liên kết để hệ thống có thể thực hiện đồng bộ và tự làm mới phiên khi phiên cũ hết hạn.
- Không thay đổi cấu trúc quyền truy cập hiện có: người dùng chỉ xem/đồng bộ hồ sơ của chính mình (hoặc quản trị viên xem hồ sơ của sinh viên đang chọn trong chế độ xem dưới quyền).
