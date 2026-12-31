# Feature Specification: Đồng Bộ Hồ Sơ Sinh Viên QLHT Trong Job 7

**Feature Branch**: `021-job7-sync-qlht-profile`

**Created**: 2026-12-31

**Status**: Draft

**Input**: User description: "`Job 7: SĐT & Email TKB` tôi muốn đồng bộ cả ` Hồ Sơ SV QLHT` tương tự như job 6"

## Clarifications

### Session 2026-12-31

- Q: Bước đồng bộ **Hồ Sơ SV QLHT** trong Job 7 nên áp dụng cho nguồn tài khoản nào? → A: Áp dụng cho **cả hai nguồn tài khoản** trong Job 7 — bao gồm cả **tài khoản đã liên kết cổng QLDTTX** lẫn **tài khoản đang dùng mật khẩu mặc định**.
- Q: Khi Job 7 đồng bộ Hồ Sơ SV QLHT cho sinh viên đã có sẵn dữ liệu trong hệ thống, hệ thống nên ghi đè theo dữ liệu hợp lệ mới nhất từ cổng QLHT hay chỉ điền trường trống? → A: Ghi đè bằng giá trị hợp lệ mới nhất từ cổng QLHT cho cả 8 trường cá nhân (giống hệt Job 6); chỉ giữ nguyên giá trị cũ khi cổng QLHT trả về trống hoặc chuỗi giữ chỗ vô nghĩa.
- Q: Khi một sinh viên trong Job 7 bị lỗi tạm thời ở bước quét SĐT & Email TKB nhưng bước đồng bộ Hồ Sơ SV QLHT vẫn thành công (hoặc ngược lại), trạng thái mục hàng đợi nên được ghi nhận thế nào? → A: Ghi nhận **Thành công** kèm ghi chú rõ lỗi của bước thất bại (nhất quán với cơ chế cô lập lỗi hiện hành của Job 7); chỉ đánh dấu **Thất bại** khi toàn bộ các bước trong lượt xử lý đều lỗi.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Job 7 tự động đồng bộ đầy đủ Hồ Sơ SV QLHT cho cả hai nguồn tài khoản trong cùng phiên xác thực (Priority: P1)

Khi tác vụ **Job 7: SĐT & Email TKB** chạy (tự động theo lịch định kỳ hoặc kích hoạt thủ công bởi Quản trị viên, ở cả chế độ mặc định lẫn chế độ "Quét lại toàn bộ"), đối với **mỗi sinh viên thuộc cả hai nguồn tài khoản của Job 7** (**tài khoản đã liên kết cổng QLDTTX** và **tài khoản đang dùng mật khẩu mặc định**) sau khi xác thực thành công trên cổng Quản lý đào tạo từ xa (QLDTTX / QLHT), hệ thống **tái sử dụng ngay cùng phiên xác thực đó** để đồng bộ đầy đủ **Hồ Sơ SV QLHT** của chính sinh viên đó về hệ thống theo đúng bộ trường thông tin và quy tắc chuẩn hóa/hợp nhất của **Job 6: Hồ Sơ SV QLHT**, song song với các nhiệm vụ hiện có của Job 7 (quét SĐT & Email bạn cùng tổ học, thu thập thông tin giảng viên và đồng bộ Điểm QLDTTX cho nhóm tài khoản mật khẩu mặc định).

Bộ thông tin hồ sơ được đồng bộ bao gồm đầy đủ 8 trường thông tin cá nhân của Job 6 (**Ngày sinh**, **Giới tính**, **Số điện thoại**, **Số CMND/CCCD**, **Email 1**, **Email 2**, **Nơi sinh**, **Quốc tịch**), đồng thời bổ sung **Họ tên** và **Mã lớp** nếu hồ sơ hiện tại đang trống. Dữ liệu từ cổng QLHT được làm sạch (loại bỏ chuỗi giữ chỗ vô nghĩa như rỗng, không xác định), chuẩn hóa giới tính (Nam/Nữ), ưu tiên cập nhật giá trị hợp lệ mới nhất từ cổng QLHT và bảo toàn giá trị hợp lệ đang lưu nếu cổng QLHT trả về trường trống. Đối với tài khoản thuộc nguồn mật khẩu mặc định, toàn bộ quá trình tuân thủ nghiêm ngặt nguyên tắc phiên tạm thời (tuyệt đối không lưu mật khẩu hay phiên đăng nhập, không tự tạo tài khoản đăng nhập hệ thống hay liên kết cổng ngoài).

**Why this priority**: Đây là giá trị cốt lõi của yêu cầu — tận dụng phiên xác thực sẵn có trong Job 7 để đồng bộ trọn vẹn hồ sơ cá nhân chuẩn từ cổng QLHT cho toàn bộ sinh viên đi qua Job 7 (cả nhóm đã liên kết lẫn nhóm mật khẩu mặc định vốn không nằm trong phạm vi Job 6) mà không phát sinh thêm lượt đăng nhập dư thừa lên cổng trường.

**Independent Test**: Có thể kiểm chứng độc lập bằng cách chuẩn bị các sinh viên mẫu thuộc cả 2 nguồn: (1) sinh viên **đã liên kết cổng QLDTTX**, (2) sinh viên **đang dùng mật khẩu mặc định** chưa có tài khoản hệ thống, và (3) sinh viên **đang dùng mật khẩu mặc định** đã có tài khoản hệ thống nhưng chưa liên kết QLDTTX — tất cả đều đang thiếu hoặc lỗi thời ở một số trường trong 8 trường hồ sơ cá nhân (bao gồm cả trường hợp có 0 tổ học mới cần quét); kích hoạt một đợt Job 7; sau đó kiểm tra hồ sơ của cả 3 sinh viên để xác nhận đầy đủ 8 trường (cùng Họ tên/Mã lớp nếu thiếu) đã được chuẩn hóa và cập nhật chính xác theo quy tắc của Job 6 trong cùng phiên xác thực, đồng thời không có mật khẩu, phiên tạm thời hay liên kết cổng trái phép nào được lưu cho nhóm mật khẩu mặc định.

**Acceptance Scenarios**:

1. **Given** một sinh viên thuộc nguồn **tài khoản đã liên kết cổng QLDTTX** tham gia đợt chạy Job 7 và trên cổng QLHT có dữ liệu hợp lệ cho các trường hồ sơ cá nhân (Ngày sinh, Giới tính, SĐT, CMND/CCCD, Email 1, Email 2, Nơi sinh, Quốc tịch), **When** Job 7 xử lý sinh viên đó, **Then** hệ thống dùng cùng phiên xác thực đã có để vừa quét SĐT & Email TKB vừa đồng bộ và cập nhật đầy đủ các trường hợp lệ vào hồ sơ sinh viên theo đúng quy tắc chuẩn hóa/hợp nhất của Job 6 (ưu tiên giá trị hợp lệ mới từ QLHT, giữ nguyên giá trị hợp lệ đang có nếu QLHT trả về rỗng hoặc chuỗi giữ chỗ).
2. **Given** một sinh viên thuộc nguồn **tài khoản mật khẩu mặc định** (chưa có hoặc đã có tài khoản đăng nhập hệ thống nhưng chưa liên kết cổng QLDTTX) xác thực tạm thời thành công trên cổng QLDTTX trong đợt chạy Job 7, **When** lượt xử lý của sinh viên đó kết thúc, **Then** hệ thống dùng cùng phiên tạm thời đó để đồng bộ đầy đủ **Hồ Sơ SV QLHT** (cùng quét TKB và đồng bộ Điểm QLDTTX) gắn theo Mã sinh viên, hủy ngay phiên tạm thời, và không lưu mật khẩu, không lưu phiên đăng nhập, không tự tạo tài khoản hệ thống mới và không tạo liên kết cổng ngoài.
3. **Given** một sinh viên thuộc bất kỳ nguồn nào trong Job 7 (đã liên kết QLDTTX hoặc mật khẩu mặc định) có tất cả tổ học trong thời khóa biểu đã được quét từ trước (hoặc chưa có tổ học nào trong TKB), **When** Job 7 xử lý sinh viên đó và xác thực thành công, **Then** hệ thống vẫn thực hiện đồng bộ và cập nhật **Hồ Sơ SV QLHT** mới nhất cho sinh viên đó thay vì bỏ qua bước đồng bộ hồ sơ.
4. **Given** hồ sơ sinh viên đang có một trường hợp lệ (ví dụ Số điện thoại hoặc Email 2) nhưng dữ liệu trả về từ cổng QLHT cho trường đó là trống hoặc chuỗi giữ chỗ vô nghĩa, **When** Job 7 đồng bộ Hồ Sơ SV QLHT cho sinh viên đó, **Then** hệ thống giữ nguyên giá trị hợp lệ đang lưu thay vì xóa trắng dữ liệu cũ.

---

### User Story 2 - Cô lập lỗi đồng bộ Hồ Sơ SV QLHT với các bước khác trong Job 7 (Priority: P1)

Trong mỗi lượt xử lý một sinh viên của **Job 7: SĐT & Email TKB**, bước đồng bộ **Hồ Sơ SV QLHT** hoạt động độc lập và cô lập lỗi hoàn toàn với bước quét SĐT & Email TKB, bước lưu giảng viên và bước đồng bộ Điểm QLDTTX:
- Nếu bước đồng bộ Hồ Sơ SV QLHT gặp lỗi mạng, quá thời gian phản hồi hoặc lỗi máy chủ tạm thời, toàn bộ kết quả quét SĐT & Email TKB và kết quả đồng bộ Điểm QLDTTX (nếu có) vẫn được lưu trữ bền vững nguyên vẹn; đối với tài khoản mật khẩu mặc định, trạng thái mật khẩu mặc định tuyệt đối KHÔNG bị gán nhầm sang **Đã đổi mật khẩu**.
- Ngược lại, nếu bước quét TKB hoặc bước đồng bộ Điểm QLDTTX gặp lỗi tạm thời (nhưng phiên xác thực vẫn hợp lệ), bước đồng bộ Hồ Sơ SV QLHT vẫn được thực hiện độc lập và lưu kết quả bình thường.
- Nếu cổng QLHT từ chối xác thực ngay trong bước đồng bộ Hồ Sơ SV QLHT đối với tài khoản mật khẩu mặc định (chứng tỏ sinh viên vừa đổi mật khẩu), hệ thống tự động cập nhật trạng thái mật khẩu mặc định của sinh viên sang **Đã đổi mật khẩu** kèm thời điểm kiểm tra mới.

**Why this priority**: Đảm bảo độ ổn định vận hành cho Job 7 (một trục trặc cục bộ ở bước lấy hồ sơ không bao giờ phá hỏng dữ liệu liên hệ TKB hay bảng điểm đã thu thập thành công, và không làm sai lệch trạng thái mật khẩu mặc định của sinh viên).

**Independent Test**: Có thể kiểm chứng độc lập bằng cách mô phỏng 4 kịch bản khi chạy Job 7: (a) quét TKB + điểm + hồ sơ đều thành công; (b) quét TKB thành công nhưng bước kéo Hồ Sơ SV QLHT gặp lỗi máy chủ tạm thời; (c) bước quét TKB gặp lỗi tạm thời nhưng bước kéo Hồ Sơ SV QLHT thành công; và (d) bước kéo Hồ Sơ SV QLHT của tài khoản mật khẩu mặc định bị cổng từ chối xác thực; xác nhận dữ liệu bền vững, trạng thái mục hàng đợi và trạng thái mật khẩu mặc định của từng sinh viên đều chính xác.

**Acceptance Scenarios**:

1. **Given** một sinh viên trong Job 7 đã quét SĐT & Email TKB (và đồng bộ Điểm QLDTTX nếu có) thành công nhưng bước kéo **Hồ Sơ SV QLHT** gặp lỗi mạng, quá thời gian chờ hoặc lỗi máy chủ tạm thời, **When** lượt xử lý kết thúc, **Then** dữ liệu TKB và điểm đã thu thập vẫn được bảo toàn nguyên vẹn, mục hàng đợi vẫn ghi nhận thành công kèm ghi chú rõ nguyên nhân ngắn gọn của lỗi đồng bộ hồ sơ, và (với tài khoản mật khẩu mặc định) trạng thái mật khẩu mặc định KHÔNG bị chuyển sang **Đã đổi mật khẩu**.
2. **Given** bước quét TKB của một sinh viên gặp lỗi tạm thời (không phải lỗi từ chối xác thực) nhưng bước kéo **Hồ Sơ SV QLHT** thành công, **When** lượt xử lý kết thúc, **Then** dữ liệu hồ sơ 8 trường vẫn được cập nhật đầy đủ vào hệ thống và kết quả mục hàng đợi phản ánh rõ cả phần lỗi quét TKB lẫn phần đồng bộ hồ sơ thành công.
3. **Given** tất cả các bước trong lượt xử lý của một sinh viên (quét TKB, đồng bộ Điểm QLDTTX nếu có, và đồng bộ Hồ Sơ SV QLHT) đều thất bại do lỗi tạm thời, **When** lượt xử lý kết thúc, **Then** mục hàng đợi được đánh dấu **Thất bại** với đầy đủ lý do tóm tắt và (với tài khoản mật khẩu mặc định) KHÔNG chuyển trạng thái sang **Đã đổi mật khẩu**.
4. **Given** tài khoản mật khẩu mặc định bị cổng QLHT từ chối xác thực trong bước đồng bộ Hồ Sơ SV QLHT, **When** phản hồi từ chối xác thực xảy ra, **Then** hệ thống tự động cập nhật trạng thái mật khẩu mặc định sang **Đã đổi mật khẩu** kèm thời điểm kiểm tra mới mà vẫn giữ nguyên mọi dữ liệu đã thu thập thành công ở các bước trước đó trong cùng lượt (nếu có).

---

### User Story 3 - Hiển thị minh bạch tiến độ và kết quả đồng bộ Hồ Sơ SV QLHT trên màn hình Hàng đợi Đồng bộ Global (Priority: P2)

Trên màn hình **Quản lý Hàng đợi Đồng bộ Global**, Quản trị viên dễ dàng nhận biết rằng **Job 7: SĐT & Email TKB** bao gồm cả đồng bộ **Hồ Sơ SV QLHT**, đồng thời theo dõi nhanh kết quả đồng bộ hồ sơ ở cả hai mức:
- **Mức từng dòng mục hàng đợi**: Hiển thị số trường hồ sơ có dữ liệu đã đồng bộ được trên tổng số 8 trường (ví dụ `Hồ sơ QLHT: 7/8 trường`) tương tự phong cách báo cáo của Job 6, hoặc ghi chú ngắn gọn lý do lỗi/bỏ qua nếu không đồng bộ được hồ sơ.
- **Mức thanh tổng kết đợt chạy Job 7**: Hiển thị tổng số hồ sơ SV QLHT đã đồng bộ thành công trong đợt chạy (và hiển thị cảnh báo số lượt đồng bộ hồ sơ thất bại nếu lớn hơn 0).
- **Mức mô tả tác vụ**: Thẻ kích hoạt **Job 7: SĐT & Email TKB** và hộp thoại **Cài đặt lịch chạy tự động** nêu rõ phạm vi đồng bộ thêm **Hồ Sơ SV QLHT** bên cạnh SĐT & Email TKB (và Điểm QLDTTX).

**Why this priority**: Giúp Quản trị viên giám sát tức thì hiệu quả phủ dữ liệu hồ sơ của mỗi đợt chạy Job 7 và nhanh chóng phát hiện các trường hợp lỗi hồ sơ mà không cần đối chiếu thủ công từng sinh viên.

**Independent Test**: Có thể kiểm chứng độc lập bằng cách mở màn hình **Quản lý Hàng đợi Đồng bộ Global** trước và sau khi chạy một đợt Job 7 gồm cả các sinh viên đồng bộ hồ sơ thành công và sinh viên gặp lỗi đồng bộ hồ sơ; kiểm tra mô tả trên thẻ Job 7, hộp thoại cài đặt lịch, từng dòng mục hàng đợi và chỉ số trên thanh tổng kết đợt chạy.

**Acceptance Scenarios**:

1. **Given** Quản trị viên mở màn hình **Quản lý Hàng đợi Đồng bộ Global** và mở hộp thoại **Cài Đặt Lịch Chạy Tự Động Từng Job**, **When** quan sát thẻ **Job 7: SĐT & Email TKB** và dòng cấu hình Job 7, **Then** nội dung mô tả thể hiện rõ Job 7 đồng bộ thêm cả **Hồ Sơ SV QLHT** đúng theo phạm vi áp dụng.
2. **Given** một đợt chạy Job 7 đã xử lý xong các mục hàng đợi gồm cả trường hợp đồng bộ hồ sơ thành công lẫn trường hợp đồng bộ hồ sơ thất bại, **When** Quản trị viên chọn xem đợt chạy đó, **Then** từng dòng mục hàng đợi hiển thị rõ tóm tắt kết quả đồng bộ hồ sơ (số trường có dữ liệu trên 8 trường hoặc lý do lỗi ngắn gọn), và thanh tổng kết đợt chạy hiển thị chính xác tổng số hồ sơ SV QLHT đồng bộ thành công cùng số lượt đồng bộ hồ sơ thất bại (khi > 0).
3. **Given** Quản trị viên mở một đợt chạy Job 7 cũ từ trước khi tính năng này ra mắt, **When** xem thanh tổng kết và danh sách mục hàng đợi, **Then** giao diện vẫn hiển thị ổn định, không phát sinh lỗi và hiển thị giá trị mặc định hợp lý (`0`) cho chỉ số đồng bộ hồ sơ mới.

---

### Edge Cases

- **Sinh viên thuộc một trong hai nguồn của Job 7 chưa từng có bản ghi hồ sơ sinh viên trong hệ thống tại thời điểm Job 7 chạy**: Tương tự Job 6, hệ thống tự động tạo bản ghi hồ sơ sinh viên gắn theo Mã sinh viên với đầy đủ thông tin chuẩn hóa từ cổng QLHT mà không tự tạo tài khoản đăng nhập hệ thống hay liên kết cổng ngoài.
- **Trùng lặp cập nhật giữa bước quét bạn cùng tổ học và bước đồng bộ Hồ Sơ SV QLHT cho cùng một sinh viên trong một đợt Job 7**: Nếu chính sinh viên đang chạy lượt Job 7 cũng xuất hiện trong danh sách bạn cùng tổ học của mình (hoặc đã được điền SĐT/Email từ lượt của bạn học khác trong cùng đợt), bước đồng bộ Hồ Sơ SV QLHT vẫn áp dụng quy tắc chuẩn hóa & hợp nhất nhất quán của Job 6, không tạo bản ghi trùng lặp và không làm mất dữ liệu hợp lệ đã có khi cổng QLHT trả về trường trống.
- **Tài khoản mật khẩu mặc định đã đổi mật khẩu ngay từ bước đăng nhập tạm thời hoặc bị thiếu/sai ngày sinh**: Không thực hiện bất kỳ yêu cầu kéo hồ sơ nào lên cổng trường; giữ nguyên hành vi bỏ qua và cập nhật trạng thái (`Đã đổi mật khẩu` hoặc `Thiếu/Sai ngày sinh`) như hiện tại.
- **Cổng QLHT trả về hồ sơ nhưng toàn bộ 8 trường cá nhân đều trống hoặc chỉ chứa chuỗi giữ chỗ**: Hệ thống vẫn ghi nhận đồng bộ hồ sơ thành công (`0/8 trường có dữ liệu`) mà không xem là lỗi và không ghi đè xóa trắng các giá trị hợp lệ đã có sẵn.
- **Dữ liệu lỗi trả về từ cổng trường vô tình chứa thông tin nhạy cảm (mật khẩu mặc định hoặc mã phiên)**: Toàn bộ thông điệp lỗi lưu vào kết quả hàng đợi và nhật ký phải được che/lọc sạch trước khi lưu, tuyệt đối không để lộ mật khẩu hay mã phiên.
- **Lỗi gián đoạn cổng trường liên tiếp khi thực thi nhóm tài khoản mật khẩu mặc định**: Giữ nguyên cơ chế ngắt mạch hiện hành của Job 7 (tự động hủy các mục còn chờ sau 5 lần lỗi gián đoạn/giới hạn truy cập cổng liên tiếp kèm cảnh báo rõ ràng cho Quản trị viên).
- **Dữ liệu lịch sử của các đợt Job 7 đã chạy trước đó**: Không bị ảnh hưởng hay sai lệch khi tổng hợp lại chỉ số trên thanh tổng kết đợt chạy.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Trong **Job 7: SĐT & Email TKB** (cả chạy tự động theo lịch định kỳ lẫn kích hoạt thủ công bởi Quản trị viên, ở cả chế độ mặc định và chế độ "Quét lại toàn bộ"), với mỗi sinh viên xác thực thành công trên cổng QLDTTX, hệ thống PHẢI sử dụng ngay cùng phiên xác thực đó để đồng bộ đầy đủ **Hồ Sơ SV QLHT** của chính sinh viên đó về hệ thống.
- **FR-002**: Bước đồng bộ **Hồ Sơ SV QLHT** trong Job 7 PHẢI áp dụng cho **cả hai nguồn tài khoản** tham gia đợt chạy Job 7 — bao gồm cả nhóm **tài khoản đã liên kết cổng QLDTTX** lẫn nhóm **tài khoản đang dùng mật khẩu mặc định** (vẫn giữ nguyên nguyên tắc đồng bộ Điểm QLDTTX chỉ dành riêng cho nhóm tài khoản mật khẩu mặc định như hiện hành).
- **FR-003**: Bộ trường thông tin và quy tắc chuẩn hóa/hợp nhất của bước đồng bộ **Hồ Sơ SV QLHT** trong Job 7 PHẢI giống hệt **Job 6: Hồ Sơ SV QLHT**:
  - Đồng bộ đầy đủ 8 trường thông tin cá nhân: **Ngày sinh**, **Giới tính**, **Số điện thoại**, **Số CMND/CCCD**, **Email 1**, **Email 2**, **Nơi sinh**, **Quốc tịch**; đồng thời bổ sung **Họ tên** và **Mã lớp** nếu hồ sơ hiện tại đang trống.
  - Làm sạch dữ liệu đầu vào (loại bỏ khoảng trắng thừa, giá trị rỗng và chuỗi giữ chỗ vô nghĩa) và chuẩn hóa giá trị **Giới tính** về định dạng hiển thị thống nhất (`Nam` / `Nữ`).
  - Áp dụng quy tắc hợp nhất của Job 6: ghi đè cập nhật cả 8 trường cá nhân theo giá trị hợp lệ mới nhất từ cổng QLHT (kể cả khi trường đó đã có giá trị cũ từ nhập tay hay quét TKB trước đó), đồng thời giữ nguyên giá trị hợp lệ đang lưu nếu cổng QLHT trả về trường trống hoặc chuỗi giữ chỗ vô nghĩa.
  - Tự động tạo bản ghi hồ sơ sinh viên theo Mã sinh viên nếu sinh viên chưa có hồ sơ trong hệ thống, và cập nhật bản ghi hiện có nếu đã tồn tại (không tạo bản ghi trùng lặp).
- **FR-004**: Với mỗi sinh viên thuộc cả hai nguồn tài khoản xác thực thành công trong Job 7, hệ thống PHẢI luôn thực hiện kéo và cập nhật **Hồ Sơ SV QLHT** mới nhất kể cả khi sinh viên có 0 tổ học mới cần quét (tất cả tổ học đã được quét từ trước hoặc chưa có thời khóa biểu).
- **FR-005**: Đối với sinh viên thuộc nguồn **tài khoản mật khẩu mặc định**, hệ thống PHẢI giữ nguyên toàn bộ nguyên tắc an toàn phiên tạm thời của Job 7: hủy ngay phiên tạm thời sau khi hoàn tất tất cả các bước của lượt xử lý sinh viên đó; KHÔNG lưu mật khẩu mặc định hay mã phiên đăng nhập; KHÔNG tự tạo tài khoản đăng nhập hệ thống hay liên kết cổng ngoài; và KHÔNG ghi mật khẩu hay mã phiên vào nhật ký, kết quả hàng đợi hoặc thông báo lỗi.
- **FR-006**: Đối với sinh viên thuộc nguồn **tài khoản đã liên kết cổng QLDTTX**, khi phiên xác thực được tự động làm mới trong quá trình chạy Job 7 (ở bước quét TKB hoặc bước đồng bộ Hồ Sơ SV QLHT), hệ thống PHẢI lưu cập nhật phiên mới vào liên kết cổng QLDTTX của sinh viên như cơ chế hiện hành và tái sử dụng phiên mới nhất đó cho các bước tiếp theo trong cùng lượt.
- **FR-007**: Bước đồng bộ **Hồ Sơ SV QLHT** PHẢI được cô lập lỗi độc lập với bước quét SĐT & Email TKB, bước lưu giảng viên và bước đồng bộ Điểm QLDTTX trong cùng lượt xử lý của một sinh viên (áp dụng cho cả hai nguồn tài khoản):
  - Nếu bước đồng bộ Hồ Sơ SV QLHT gặp lỗi mạng, quá thời gian chờ hoặc lỗi máy chủ tạm thời nhưng ít nhất một bước khác trong lượt (quét TKB hoặc đồng bộ Điểm QLDTTX) thành công, dữ liệu đã thu thập thành công từ các bước khác vẫn PHẢI được lưu đầy đủ, mục hàng đợi được ghi nhận **Thành công** kèm ghi chú rõ lỗi đồng bộ hồ sơ (nguyên nhân ngắn gọn đã làm sạch thông tin nhạy cảm), và trạng thái mật khẩu mặc định của sinh viên tuyệt đối KHÔNG bị chuyển sang **Đã đổi mật khẩu**.
  - Nếu bước quét TKB (hoặc đồng bộ Điểm QLDTTX) gặp lỗi tạm thời không liên quan đến từ chối xác thực, bước đồng bộ Hồ Sơ SV QLHT vẫn PHẢI tiếp tục thực hiện trên cùng phiên hợp lệ và lưu kết quả độc lập; nếu đồng bộ Hồ Sơ SV QLHT thành công thì mục hàng đợi được ghi nhận **Thành công** kèm ghi chú rõ phần lỗi của bước thất bại.
  - Chỉ đánh dấu mục hàng đợi là **Thất bại** khi toàn bộ các bước trong lượt xử lý của sinh viên (quét TKB, đồng bộ Điểm QLDTTX nếu có, và đồng bộ Hồ Sơ SV QLHT) đều gặp lỗi tạm thời (hoặc lỗi xác thực không thể tự làm mới đối với tài khoản đã liên kết).
  - Nếu bước đồng bộ Hồ Sơ SV QLHT của tài khoản mật khẩu mặc định bị cổng QLHT từ chối xác thực, hệ thống PHẢI tự động cập nhật trạng thái mật khẩu mặc định của sinh viên đó sang **Đã đổi mật khẩu** kèm thời điểm kiểm tra mới mà vẫn giữ nguyên mọi dữ liệu đã thu thập thành công trước đó trong lượt.
- **FR-008**: Dữ liệu **Hồ Sơ SV QLHT** sau khi đồng bộ từ Job 7 PHẢI lập tức hiển thị nhất quán trên mọi màn hình hiện đang khai thác hồ sơ sinh viên (như **Quản lý toàn bộ sinh viên**, ngăn chi tiết hồ sơ 360°, tệp xuất Excel, danh sách lớp và các chức năng tra cứu thông tin sinh viên) giống hệt dữ liệu đồng bộ từ Job 6.
- **FR-009**: Giao diện **Quản lý Hàng đợi Đồng bộ Global** (thẻ **Job 7: SĐT & Email TKB**, hộp thoại cài đặt lịch, chi tiết từng dòng mục hàng đợi và thanh tổng kết đợt chạy) PHẢI hiển thị minh bạch:
  - Mô tả rõ trên thẻ Job 7 và hộp thoại cài đặt lịch rằng Job 7 đồng bộ thêm cả **Hồ Sơ SV QLHT** cho cả hai nguồn tài khoản (cùng SĐT & Email TKB và Điểm QLDTTX cho nhóm mật khẩu mặc định).
  - Kết quả đồng bộ Hồ Sơ SV QLHT trong thông điệp chi tiết của từng mục hàng đợi (cả nguồn tài khoản liên kết lẫn nguồn mật khẩu mặc định): số trường có dữ liệu trên 8 trường hoặc lý do lỗi/bỏ qua ngắn gọn.
  - Chỉ số tổng hợp trong thanh tổng kết đợt chạy Job 7 thể hiện tổng số hồ sơ SV QLHT đã đồng bộ thành công và số lượt đồng bộ hồ sơ thất bại (khi > 0), tương thích ngược an toàn với các đợt chạy Job 7 cũ chưa có trường dữ liệu này.
- **FR-010**: Hệ thống PHẢI giữ nguyên toàn bộ các nguyên tắc vận hành hiện có của Job 7 và Job 6: Job 7 tiếp tục tách độc lập khỏi nút "Đồng bộ Tất cả", giữ nguyên chu kỳ định kỳ, cơ chế chặn chạy chồng chéo, cơ chế chống quét trùng tổ học, cơ chế giãn cách truy xuất an toàn, cơ chế ngắt mạch sau 5 lỗi gián đoạn cổng liên tiếp, quyền thực thi chỉ dành cho Quản trị viên; đồng thời không làm thay đổi hành vi độc lập của Job 6.

### Key Entities *(include if feature involves data)*

- **Hồ Sơ Sinh Viên (Student Profile Record)**: Bản ghi thông tin sinh viên định danh duy nhất theo Mã sinh viên, lưu trữ Họ tên, Mã lớp cùng 8 trường thông tin cá nhân đồng bộ từ cổng QLHT (**Ngày sinh**, **Giới tính**, **Số điện thoại**, **Số CMND/CCCD**, **Email 1**, **Email 2**, **Nơi sinh**, **Quốc tịch**) và trạng thái kiểm tra mật khẩu mặc định.
- **Kết Quả Mục Hàng Đợi Job 7 (Job 7 Queue Item Result)**: Bản ghi kết quả chi tiết của từng sinh viên trong một đợt Job 7 — ngoài thông tin nguồn tài khoản, số liệu quét tổ học/SĐT/Email, giảng viên và kết quả đồng bộ Điểm QLDTTX, bổ sung trạng thái đồng bộ Hồ Sơ SV QLHT (thành công, thất bại, bỏ qua do đổi mật khẩu, không áp dụng), số trường hồ sơ có dữ liệu (trên 8 trường) và thông báo lỗi ngắn gọn nếu thất bại.
- **Tổng Kết Đợt Chạy Job 7 (Job 7 Batch Summary)**: Các chỉ số cộng dồn toàn đợt chạy hiển thị cho Quản trị viên, bổ sung tổng số hồ sơ SV QLHT đồng bộ thành công và tổng số lượt đồng bộ hồ sơ thất bại.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: **100%** sinh viên thuộc cả hai nguồn tài khoản (đã liên kết cổng QLDTTX và đang dùng mật khẩu mặc định) xác thực thành công trong một đợt Job 7 (kể cả khi có 0 tổ học mới cần quét) đều được thực hiện đồng bộ **Hồ Sơ SV QLHT** trong cùng phiên xác thực mà không cần thêm lượt đăng nhập mới lên cổng trường.
- **SC-002**: **100%** các trường hồ sơ hợp lệ được đồng bộ từ cổng QLHT (8 trường thông tin cá nhân và Họ tên/Mã lớp nếu thiếu) khớp hoàn toàn với quy tắc chuẩn hóa và hợp nhất của **Job 6: Hồ Sơ SV QLHT**, với **0%** trường hợp giá trị hợp lệ sẵn có bị xóa trắng khi cổng QLHT trả về giá trị rỗng hoặc chuỗi giữ chỗ.
- **SC-003**: **100%** trường hợp lỗi đồng bộ Hồ Sơ SV QLHT tạm thời được cô lập hoàn toàn khỏi bước quét SĐT & Email TKB và bước đồng bộ Điểm QLDTTX — **0%** trường hợp làm mất kết quả đã thu thập ở các bước khác và **0%** trường hợp gán nhầm trạng thái **Đã đổi mật khẩu**.
- **SC-004**: **0** trường hợp mật khẩu mặc định hoặc phiên đăng nhập tạm thời bị lưu trữ bền vững, bị ghi vào nhật ký/kết quả hàng đợi, hoặc tự động tạo tài khoản hệ thống/liên kết cổng ngoài.
- **SC-005**: Quản trị viên có thể nhận biết ngay tổng số hồ sơ SV QLHT đồng bộ thành công/thất bại của toàn đợt Job 7 và số trường hồ sơ đồng bộ được của từng sinh viên ngay trên màn hình **Quản lý Hàng đợi Đồng bộ Global** trong vòng dưới 15 giây quan sát.
- **SC-006**: **100%** các đợt chạy Job 7 lịch sử trước thời điểm triển khai vẫn hiển thị đầy đủ, ổn định trên màn hình Quản lý Hàng đợi Đồng bộ Global với **0** lỗi hiển thị.

## Assumptions

- Bộ 8 trường hồ sơ cá nhân (**Ngày sinh**, **Giới tính**, **Số điện thoại**, **Số CMND/CCCD**, **Email 1**, **Email 2**, **Nơi sinh**, **Quốc tịch**) kèm bổ sung **Họ tên** và **Mã lớp** khi trống, cùng quy tắc chuẩn hóa/hợp nhất của **Job 6: Hồ Sơ SV QLHT**, là chuẩn tham chiếu duy nhất cho yêu cầu "tương tự như job 6".
- Việc đồng bộ Hồ Sơ SV QLHT luôn chạy kèm tự động trong Job 7 cho cả hai nguồn tài khoản (không cần thêm công tắc bật/tắt cấu hình riêng trong Job 7), giữ nguyên trải nghiệm vận hành gọn nhẹ của Job 7.
- Dữ liệu hồ sơ sinh viên sau khi đồng bộ được lưu chung vào hồ sơ sinh viên của hệ thống giống Job 6 và Job 8 nên không cần tạo màn hình xem hồ sơ mới hay thay đổi phân quyền truy cập hồ sơ hiện có.
- **Job 6: Hồ Sơ SV QLHT** vẫn tiếp tục tồn tại và vận hành độc lập theo lịch hằng ngày và trong gói "Đồng bộ Tất cả" như hiện tại; yêu cầu này chỉ mở rộng thêm khả năng đồng bộ Hồ Sơ SV QLHT vào trong Job 7.
- Các chính sách an toàn truy xuất cổng trường đã thiết lập cho Job 7 (giãn cách nhịp gọi an toàn, hủy phiên tạm ngay sau mỗi sinh viên đối với nguồn mật khẩu mặc định, ngắt mạch sau 5 lỗi gián đoạn cổng liên tiếp) tiếp tục được duy trì nghiêm ngặt.
