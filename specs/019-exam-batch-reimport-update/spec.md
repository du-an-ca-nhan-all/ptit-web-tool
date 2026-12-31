# Feature Specification: Cập Nhật Lịch Thi Khi Import Lại Danh Sách Trong Quản Lý Đợt Thi

**Feature Branch**: `019-exam-batch-reimport-update`

**Created**: 2026-12-31

**Status**: Draft

**Input**: User description: "Tính năng trong `Quản Lý Đợt Thi`. lần đầu tôi import nhưng sau đó có thay đổi lịch thi của 1 số phòng thì, thay đổi giờ, ngày, địa điểm. TÔi muốn import lại danh sách mới, với những người bị thay đổi đó thì cập nhật lại thông tin có được không? Chúng ta có thể sử dụng key gộp gồm maSV batchCode maMH  tenMH maHTThi nhomHoc toThi maLopMH maDotThi để xác địn key duy nhất và sử dụng để cập nhật" + bổ sung: "đang có 2 dạng import là ghi đè và bổ xung, tôi muốn 1 thêm dạng import cho điều này. Sau khi upload file thì sẽ có model xem trước để xem thông tin đầy đủ trước và sau. Sau đó mới thực hiện xác nhận apply hoặc thôi"

## Clarifications

### Session 2026-12-31

- Q: Chế độ cập nhật lịch thi theo khóa gộp 9 trường nên thay thế một chế độ cũ hay bổ sung thành chế độ thứ 3, và quy trình xác nhận nên áp dụng ngay hay có bước xem trước? → A: **Bổ sung thành chế độ import thứ 3 bên cạnh Ghi Đè và Bổ Sung + Có hộp thoại Xem trước đầy đủ Trước/Sau trước khi xác nhận Áp dụng hoặc Hủy** — giữ nguyên hai chế độ hiện có (**Ghi Đè** và **Bổ Sung**), thêm chế độ thứ 3 (**Cập Nhật theo khóa gộp**); khi Quản trị viên tải tệp lên ở chế độ này, hệ thống phân tích đối chiếu nhưng **chưa ghi thay đổi vào dữ liệu**, mở hộp thoại xem trước hiển thị đầy đủ thông tin **Trước** và **Sau** của các bản ghi thay đổi (cùng thống kê cập nhật / thêm mới / không đổi / cảnh báo), sau đó Quản trị viên bấm **Xác nhận áp dụng** mới thực sự lưu thay đổi hoặc bấm **Hủy / Thôi** để dừng mà không tác động bất kỳ dữ liệu nào.
- Q: Khi tải lên tệp CSV ở chế độ **Cập Nhật Theo Khóa Gộp**, nếu tệp có những dòng không khớp với bất kỳ bản ghi nào đang có trong đợt thi, hệ thống nên xử lý thế nào? → A: **Tùy chọn bật/tắt ngay trên modal xem trước** — mặc định bật cả **Cập nhật + Thêm mới**, đồng thời cung cấp ô tích cho phép Quản trị viên tắt "Thêm mới dòng chưa có" ngay trên hộp thoại xem trước nếu chỉ muốn cập nhật các bản ghi đã khớp khóa gộp (khi tắt, các dòng không khớp sẽ được bỏ qua và không ghi thêm vào đợt thi).
- Q: Khi tạo khóa gộp 9 trường từ tệp CSV tải lên, hệ thống nên lấy và đối chiếu trường **Mã đợt thi trên danh sách (`maDotThi`)** như thế nào để khớp an toàn với cả các đợt thi đã import trước đây? → A: **Ưu tiên đọc cột `MaDotThi` từ tệp CSV (nếu trống thì lấy `batchCode`) + Khớp dự phòng cho dữ liệu cũ** — đọc và lưu đúng giá trị `MaDotThi` từ tệp CSV (chuẩn hóa khoảng trắng/chữ hoa; nếu cột vắng hoặc trống thì dùng `batchCode`); khi đối chiếu ở chế độ cập nhật, nếu không tìm thấy bản ghi trùng `maDotThi` của tệp nhưng tìm thấy đúng 1 bản ghi trong cùng đợt thi đang lưu `maDotThi = batchCode` và khớp hoàn toàn 8 trường còn lại thì tự động ghép khớp và đồng bộ luôn `maDotThi` mới.
- Q: Nếu một khóa gộp 9 trường trong tệp CSV mới khớp với từ 2 bản ghi cũ trở lên trong đợt thi (do quy tắc duy nhất cũ có chứa phòng thi và nhóm thi), hệ thống nên xử lý thế nào? → A: **Chỉ xử lý trong đợt thi đang import, cảnh báo rõ trên modal xem trước và hợp nhất khi Quản trị viên xác nhận áp dụng** — tuyệt đối không tự ý sửa/xóa dữ liệu của các đợt thi lịch sử khác; nếu trong đợt thi đang cập nhật có khóa gộp khớp nhiều bản ghi cũ, hiển thị cảnh báo rõ trên hộp thoại xem trước (cho biết bao nhiêu bản ghi cũ sẽ được gộp) và chỉ khi Quản trị viên bấm **Xác nhận áp dụng** mới cập nhật 1 bản ghi giữ lại theo dữ liệu mới (bảo toàn trạng thái Hoãn thi nếu bất kỳ bản ghi trùng nào đang đánh dấu Hoãn thi) và dọn các bản ghi dư thừa trùng khóa đó.
- Q: Trên hộp thoại xem trước (Trước → Sau), Quản trị viên nên xác nhận áp dụng toàn bộ danh sách thay đổi trong tệp hay cần tích chọn/bỏ chọn từng dòng cụ thể? → A: **Áp dụng toàn bộ theo tệp (kèm tùy chọn bật/tắt Thêm mới dòng chưa có)** — Quản trị viên kiểm tra toàn bộ bảng đối chiếu Trước/Sau (hỗ trợ tab lọc theo nhóm và ô tìm kiếm nhanh), chọn bật/tắt tùy chọn thêm mới dòng chưa có, sau đó bấm **Xác nhận áp dụng** cho toàn bộ thay đổi hợp lệ của tệp hoặc bấm **Hủy / Thôi** (không cần ô tích chọn lẻ từng dòng).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Chế độ import thứ 3: Xem trước đầy đủ Trước/Sau và xác nhận cập nhật lịch thi theo khóa gộp 9 trường (Priority: P1)

Sau khi đã import danh sách lịch thi lần đầu cho một đợt thi trong **Quản Lý Đợt Thi**, nhà trường điều chỉnh lịch thi của một hoặc nhiều phòng thi (thay đổi **ngày thi**, **giờ thi**, **phòng thi / địa điểm**, **nhóm thi** hoặc **thời lượng thi**). Trong hộp thoại Import CSV của đợt thi (đang có 2 chế độ cũ là **Ghi Đè** và **Bổ Sung**), Quản trị viên chọn **chế độ thứ 3: Cập Nhật Lịch Thi (Update / Upsert theo khóa gộp)** và tải lên tệp danh sách mới (có thể chỉ chứa các phòng/sinh viên bị thay đổi hoặc chứa toàn bộ danh sách đợt thi đã chỉnh sửa).

Thay vì ghi đè dữ liệu ngay lập tức, hệ thống thực hiện **bước xem trước (Preview)** không làm thay đổi dữ liệu và mở **hộp thoại xem trước** đối chiếu từng dòng trong tệp với dữ liệu hiện có của đợt thi theo **khóa định danh duy nhất gộp từ 9 trường**:
1. Mã sinh viên (`maSV`)
2. Mã đợt thi quản lý (`batchCode`)
3. Mã môn học (`maMH`)
4. Tên môn học (`tenMH`)
5. Mã hình thức thi (`maHTThi`)
6. Nhóm học (`nhomHoc`)
7. Tổ thi (`toThi`)
8. Mã lớp môn học (`maLopMH`)
9. Mã đợt thi trên danh sách (`maDotThi`)

Trên hộp thoại xem trước, Quản trị viên kiểm tra đầy đủ thống kê tổng quan (**Cập nhật**, **Thêm mới**, **Không đổi**, **Trùng trong tệp / Cảnh báo**) và xem chi tiết **đầy đủ thông tin Trước và Sau** của từng bản ghi bị thay đổi (Mã SV, Họ tên, Lớp, Môn học, Hình thức thi, Nhóm học, Tổ thi cùng toàn bộ giá trị **Trước → Sau** của Ngày thi, Giờ thi, Phòng thi / Địa điểm, Nhóm thi, Thời lượng thi, Tên đợt thi, làm nổi bật trực quan các trường có sự thay đổi) cũng như danh sách các bản ghi sẽ được thêm mới.

Sau khi đối soát kỹ lưỡng, Quản trị viên có thể bật/tắt tùy chọn **Thêm mới các dòng chưa có trong đợt thi** (mặc định bật) ngay trên hộp thoại xem trước, rồi quyết định:
- Bấm **Xác nhận áp dụng (Apply)**: Hệ thống mới thực sự ghi nhận các thay đổi — cập nhật trực tiếp bản ghi khớp khóa gộp có thay đổi, thêm mới bản ghi chưa tồn tại nếu tùy chọn thêm mới đang bật (hoặc bỏ qua nếu Quản trị viên đã tắt tùy chọn này), giữ nguyên bản ghi không đổi và tuyệt đối không xóa các bản ghi hiện có không xuất hiện trong tệp tải lên.
- Bấm **Hủy / Thôi**: Đóng bước xem trước (hoặc quay lại chọn tệp khác) mà **không thay đổi bất kỳ dữ liệu nào** trong hệ thống và không gửi bất kỳ thông báo nào.

**Why this priority**: Đây là nhu cầu cốt lõi trực tiếp của người dùng — vừa cho phép cập nhật chính xác các ca/phòng thi bị thay đổi theo khóa gộp 9 trường mà không xóa đợt thi hay sinh trùng lặp, vừa tạo lớp bảo vệ an toàn bằng màn hình xem trước Trước/Sau để Quản trị viên kiểm tra kỹ trước khi áp dụng.

**Independent Test**: Có thể kiểm chứng độc lập bằng cách import một đợt thi ban đầu gồm nhiều phòng thi, sau đó chuẩn bị tệp CSV mới thay đổi ngày thi, giờ thi và phòng thi cho một số sinh viên (kèm một số sinh viên giữ nguyên lịch và một sinh viên mới):
1. Chọn chế độ thứ 3 (**Cập Nhật theo khóa gộp**) và tải tệp lên → xác nhận hộp thoại xem trước hiển thị đúng toàn bộ thông tin **Trước** và **Sau** của các bản ghi đổi lịch, số lượng thêm mới/không đổi chính xác, và dữ liệu đợt thi lúc này **chưa hề bị thay đổi**.
2. Thử bấm **Hủy / Thôi** → xác nhận dữ liệu đợt thi vẫn giữ nguyên 100% như trước khi tải tệp.
3. Thực hiện lại và bấm **Xác nhận áp dụng** → xác nhận các sinh viên bị đổi lịch được cập nhật đúng ngày/giờ/phòng mới trên chính bản ghi cũ (không sinh trùng lặp), sinh viên không có trong tệp vẫn nguyên vẹn, và sinh viên mới được thêm đầy đủ.

**Acceptance Scenarios**:

1. **Given** một đợt thi đã có dữ liệu lịch thi ban đầu và Quản trị viên mở hộp thoại Import CSV, **When** Quản trị viên xem danh sách chế độ nạp dữ liệu, **Then** hệ thống hiển thị đầy đủ 3 chế độ rõ ràng: **Ghi Đè (Replace)**, **Bổ Sung (Append)** và chế độ mới **Cập Nhật Theo Khóa Gộp (Update / Upsert)**.
2. **Given** Quản trị viên chọn chế độ **Cập Nhật Theo Khóa Gộp** và tải lên tệp CSV chứa các sinh viên bị thay đổi **ngày thi**, **giờ thi** và/hoặc **phòng thi (địa điểm)** nhưng giữ nguyên 9 trường khóa gộp, **When** hệ thống hoàn tất phân tích tệp, **Then** hệ thống mở **hộp thoại xem trước** hiển thị số lượng sẽ cập nhật / thêm mới / không đổi cùng bảng đối chiếu đầy đủ thông tin **Trước** và **Sau** của từng bản ghi thay đổi (làm nổi bật rõ trường nào đổi từ giá trị cũ sang giá trị mới), trong khi dữ liệu đợt thi hiện tại chưa bị ghi đè.
3. **Given** Quản trị viên đang ở hộp thoại xem trước và phát hiện tệp CSV bị sai hoặc chưa muốn cập nhật, **When** Quản trị viên bấm **Hủy / Thôi**, **Then** hộp thoại đóng lại (hoặc quay về bước chọn tệp), toàn bộ dữ liệu lịch thi của đợt thi giữ nguyên 100% như cũ và không có thông báo hay nhật ký cập nhật nào được phát sinh.
4. **Given** Quản trị viên đã kiểm tra thông tin Trước/Sau trên hộp thoại xem trước và đồng ý (giữ mặc định bật "Thêm mới dòng chưa có"), **When** Quản trị viên bấm **Xác nhận áp dụng**, **Then** hệ thống cập nhật chính xác ngày thi, giờ thi, địa điểm, nhóm thi và thời lượng thi mới vào đúng các bản ghi hiện có (không tạo bản ghi trùng lặp), thêm mới các dòng chưa tồn tại và giữ nguyên hoàn toàn các bản ghi không đổi hoặc không có trong tệp.
5. **Given** Quản trị viên mở hộp thoại xem trước có cả dòng cập nhật lẫn dòng không khớp khóa gộp, và Quản trị viên bỏ chọn ô **Thêm mới dòng chưa có**, **When** Quản trị viên bấm **Xác nhận áp dụng**, **Then** hệ thống chỉ cập nhật các bản ghi khớp khóa gộp có thay đổi và bỏ qua toàn bộ các dòng chưa tồn tại (không tạo bản ghi mới).
6. **Given** một đợt thi đang có 500 bản ghi lịch thi và Quản trị viên chỉ tải lên tệp CSV cục bộ gồm 30 sinh viên thuộc 1 phòng thi bị đổi giờ và đổi phòng rồi xác nhận áp dụng sau khi xem trước, **When** quá trình áp dụng hoàn tất, **Then** chỉ 30 bản ghi khớp khóa gộp được cập nhật theo thông tin mới và 470 bản ghi còn lại của đợt thi vẫn được giữ nguyên vẹn.
7. **Given** tệp CSV có khác biệt nhỏ về khoảng trắng thừa hoặc chữ hoa/thường ở các mã định danh trong khóa gộp (ví dụ mã sinh viên, mã môn học) hoặc để trống một số trường tùy chọn như `toThi`, `nhomHoc`, **When** hệ thống đối chiếu ở cả bước xem trước lẫn bước áp dụng, **Then** dữ liệu được chuẩn hóa thống nhất trước khi so khớp để nhận diện đúng bản ghi hiện có (không hiểu nhầm thành bản ghi mới) và kết quả sau khi áp dụng khớp 100% với những gì đã xem trước.

---

### User Story 2 - Bảo toàn trạng thái nghiệp vụ hiện có và đồng bộ tính nhất quán lịch thi (Priority: P1)

Trong quá trình vận hành thực tế giữa đợt thi, Quản trị viên hoặc Lớp trưởng có thể đã thực hiện các thao tác nghiệp vụ trên đợt thi như đánh dấu sinh viên **Hoãn thi / Không thi**, thiết lập giá phòng tùy chỉnh, xác nhận đi phong bì theo phòng thi, hoặc hệ thống đã gửi nhắc lịch thi tự động trước đó. Khi Quản trị viên import lại lịch thi ở chế độ **Cập Nhật Theo Khóa Gộp**, hệ thống phải bảo toàn các trạng thái nghiệp vụ đã đánh dấu (không vô tình xóa trạng thái Hoãn thi nếu tệp CSV không chứa cột này), làm mới trạng thái nhắc lịch tự động cho các bản ghi bị thay đổi ngày/giờ thi để sinh viên không bị bỏ lỡ nhắc lịch theo ngày mới, đồng thời bảo vệ dữ liệu xác nhận phòng thi cũ và cảnh báo các phòng bị ảnh hưởng để người quản lý rà soát.

**Why this priority**: Nếu việc import lại làm mất dấu Hoãn thi, làm mất dữ liệu quyết toán phòng thi đã xác nhận, hoặc khiến sinh viên không nhận được nhắc lịch cho ngày thi mới thì tính năng cập nhật sẽ gây rủi ro vận hành nghiêm trọng cho đợt thi đang diễn ra.

**Independent Test**: Có thể kiểm chứng độc lập bằng cách đánh dấu Hoãn thi cho một sinh viên và ghi nhận trước nhắc lịch thi / xác nhận phòng thi của phòng cũ, sau đó import lại tệp CSV chuẩn (không có cột Hoãn thi) thay đổi ngày và phòng thi của sinh viên đó; xác nhận trạng thái Hoãn thi vẫn được giữ nguyên, lịch nhắc thi của bản ghi đổi ngày được đặt lại sẵn sàng nhắc cho ngày mới, và dữ liệu xác nhận phòng thi cũ không bị xóa tự động đồng thời có thông tin cảnh báo phòng bị ảnh hưởng.

**Acceptance Scenarios**:

1. **Given** một bản ghi lịch thi đã được đánh dấu **Hoãn thi / Không thi** trên hệ thống, **When** Quản trị viên import lại tệp CSV chuẩn (không có cột Hoãn thi) ở chế độ **Cập Nhật Theo Khóa Gộp** để đổi giờ hoặc phòng thi, **Then** thông tin giờ/phòng thi được cập nhật nhưng trạng thái **Hoãn thi** của sinh viên vẫn được bảo toàn nguyên vẹn.
2. **Given** tệp CSV tải lên có cột trạng thái Hoãn thi tường minh với giá trị hợp lệ, **When** Quản trị viên import ở chế độ **Cập Nhật Theo Khóa Gộp**, **Then** hệ thống cập nhật trạng thái Hoãn thi theo đúng giá trị trong tệp.
3. **Given** một bản ghi lịch thi đã từng được gửi nhắc lịch cho ngày thi cũ, **When** lần import cập nhật thay đổi ngày thi hoặc giờ thi của bản ghi đó sang lịch mới, **Then** hệ thống tự động đặt lại trạng thái đã nhắc của bản ghi đó để hệ thống nhắc lịch tự động tiếp tục gửi nhắc đúng theo ngày thi mới.
4. **Given** một phòng thi cũ đã có cấu hình giá phòng tùy chỉnh hoặc xác nhận đi phong bì trước khi bị đổi ngày/giờ/phòng, **When** Quản trị viên import cập nhật lịch thi mới, **Then** các bản ghi cấu hình phòng và xác nhận phong bì hiện có không bị xóa âm thầm, và kết quả import ghi nhận cảnh báo danh sách phòng thi bị thay đổi có liên quan đến dữ liệu vận hành để Quản trị viên/Lớp trưởng chủ động kiểm tra.
5. **Given** Quản trị viên vẫn có nhu cầu sử dụng hai chế độ cũ (**Ghi Đè** để thay mới toàn bộ đợt thi hoặc **Bổ Sung** để chỉ thêm dòng mới không sửa dòng cũ), **When** mở hộp thoại Import CSV trong Quản Lý Đợt Thi, **Then** cả ba chế độ (**Cập Nhật Theo Khóa Gộp**, **Bổ Sung**, **Ghi Đè**) đều hiển thị rõ ràng với mô tả dễ hiểu, và chế độ **Ghi Đè** / **Bổ Sung** tiếp tục hoạt động ổn định theo quy tắc khóa duy nhất mới.

---

### User Story 3 - Báo cáo chi tiết kết quả cập nhật và thông báo đúng đối tượng bị ảnh hưởng (Priority: P2)

Sau khi hoàn tất import ở chế độ **Cập Nhật Theo Khóa Gộp**, Quản trị viên cần nhìn thấy ngay báo cáo tổng kết rõ ràng để biết chính xác tệp vừa nhập đã tác động đến bao nhiêu bản ghi (bao nhiêu bản ghi được **cập nhật**, bao nhiêu bản ghi **thêm mới**, bao nhiêu bản ghi **giữ nguyên không đổi**, bao nhiêu dòng **bỏ qua/cảnh báo** nếu có). Đồng thời, hệ thống ghi nhận đầy đủ vào nhật ký hoạt động và chỉ gửi thông báo cập nhật lịch thi tự động tới **những sinh viên thực sự có lịch thi bị thay đổi hoặc được thêm mới**, tránh gửi tin nhắn hàng loạt làm phiền hàng trăm sinh viên không bị đổi lịch khi Quản trị viên nhập lại tệp tổng của cả đợt thi.

**Why this priority**: Minh bạch kết quả giúp Quản trị viên tự tin xác nhận việc đổi lịch đã thành công đúng phạm vi dự kiến, và việc lọc đúng sinh viên bị ảnh hưởng giúp trải nghiệm thông báo thực tế chuyên nghiệp, không gây nhiễu.

**Independent Test**: Có thể kiểm chứng độc lập bằng cách import lại tệp gồm 10 sinh viên (3 sinh viên đổi lịch, 1 sinh viên mới, 6 sinh viên không đổi) khi tất cả đều bật nhận thông báo lịch thi; xác nhận giao diện hiển thị đúng số liệu `3 cập nhật / 1 thêm mới / 6 không đổi`, nhật ký hoạt động ghi nhận đầy đủ số liệu này, và chỉ 4 sinh viên bị ảnh hưởng (3 cập nhật + 1 mới) được đưa vào danh sách gửi thông báo lịch thi.

**Acceptance Scenarios**:

1. **Given** Quản trị viên hoàn tất import một tệp CSV ở chế độ **Cập Nhật Theo Khóa Gộp**, **When** hệ thống trả về kết quả, **Then** giao diện hiển thị rõ tổng số bản ghi đã đọc cùng phân tách cụ thể: số bản ghi **đã cập nhật**, số bản ghi **thêm mới**, số bản ghi **không thay đổi**, và số dòng **bỏ qua / trùng trong tệp** (nếu có).
2. **Given** tệp CSV nhập lại chứa 200 sinh viên trong đó chỉ 15 sinh viên có thay đổi ngày/giờ/phòng thi và 2 sinh viên mới, **When** hệ thống gửi thông báo cập nhật lịch thi tự động, **Then** chỉ tối đa 17 sinh viên bị ảnh hưởng thực sự (15 thay đổi + 2 mới) nhận được thông báo lịch thi cập nhật, còn 183 sinh viên không đổi lịch không bị gửi thông báo lặp lại.
3. **Given** tệp CSV nhập lại hoàn toàn không có thay đổi nào so với dữ liệu hiện tại của đợt thi (0 cập nhật, 0 thêm mới), **When** import hoàn tất, **Then** hệ thống thông báo rõ dữ liệu đã đồng bộ (không có bản ghi nào thay đổi) và không gửi thông báo làm phiền tới sinh viên.
4. **Given** Quản trị viên thực hiện import cập nhật thành công, **When** kiểm tra nhật ký hoạt động hệ thống, **Then** nhật ký lưu đầy đủ tên tệp, mã đợt thi, chế độ import và các chỉ số chi tiết (cập nhật, thêm mới, không đổi, cảnh báo).

---

### Edge Cases

- **Dữ liệu trùng khóa gộp ngay bên trong cùng một tệp CSV tải lên**: Nếu tệp CSV mới chứa từ 2 dòng trở lên có cùng khóa gộp 9 trường, hệ thống không được dừng lỗi đột ngột; hệ thống chuẩn hóa bằng cách áp dụng dòng hợp lệ sau cùng (hoặc gộp nhất quán trong tệp) và báo rõ số dòng trùng trong tệp đã được xử lý/bỏ qua trong phần tổng kết.
- **Dữ liệu lịch sử trước đây đã bị trùng khóa gộp 9 trường trong đợt thi**: Hệ thống tuyệt đối không tự động sửa/xóa dữ liệu ở các đợt thi lịch sử khác khi nâng cấp. Trong đợt thi đang được import ở chế độ **Cập Nhật Theo Khóa Gộp**, nếu một khóa gộp 9 trường khớp với từ 2 bản ghi cũ trở lên, hộp thoại xem trước PHẢI hiển thị cảnh báo rõ ràng (liệt kê các bản ghi cũ bị trùng và ghi rõ sẽ hợp nhất về 1 bản ghi theo thông tin mới); chỉ khi Quản trị viên bấm **Xác nhận áp dụng**, hệ thống mới giữ lại 1 bản ghi cập nhật theo dữ liệu mới (bảo toàn trạng thái Hoãn thi nếu có ít nhất 1 bản ghi trùng đang đánh dấu Hoãn thi và tệp CSV không ghi đè cột này) và gỡ bỏ các bản ghi trùng dư thừa trong đúng đợt thi đó.
- **Trường tùy chọn bị trống hoặc chỉ chứa khoảng trắng trong 9 trường khóa gộp**: Các trường như `toThi`, `nhomHoc`, `maLopMH`, `maHTThi`, `maDotThi` có thể bị bỏ trống trong một số tệp xuất từ nhà trường. Giá trị trống, chỉ có khoảng trắng hoặc vắng cột phải được quy chuẩn giống nhau khi lập khóa gộp để hai dòng tương đương luôn khớp nhau.
- **Giá trị `maDotThi` trong tệp CSV trống hoặc khác với dữ liệu cũ đã import theo `batchCode`**: Khi đọc tệp CSV, nếu cột `MaDotThi` có giá trị hợp lệ thì hệ thống chuẩn hóa và sử dụng giá trị đó làm `maDotThi` trong khóa gộp 9 trường; nếu cột `MaDotThi` vắng hoặc trống thì tự động dùng `batchCode` của đợt thi đang chọn. Khi đối chiếu cập nhật, nếu chưa tìm thấy bản ghi khớp chính xác `maDotThi` từ tệp nhưng tồn tại duy nhất 1 bản ghi trong cùng đợt thi có `maDotThi = batchCode` và khớp hoàn toàn 8 trường còn lại (`maSV`, `batchCode`, `maMH`, `tenMH`, `maHTThi`, `nhomHoc`, `toThi`, `maLopMH`), hệ thống tự động ghép khớp dự phòng và đồng bộ `maDotThi` mới (trường hợp có từ 2 bản ghi trùng 8 trường thì không tự đoán mà báo xung đột).
- **Sinh viên đổi cùng lúc cả ngày thi, giờ thi, phòng thi, nhóm thi và thời lượng thi**: Vì cả 5 thông tin này đều nằm ngoài khóa gộp 9 trường, hệ thống cập nhật đồng thời tất cả các trường bị thay đổi trong một lần import duy nhất.
- **Sinh viên chưa từng có hồ sơ trong hệ thống xuất hiện trong tệp cập nhật**: Hệ thống tự động khởi tạo hồ sơ sinh viên và tài khoản sinh viên tương ứng giống như quy trình import đợt thi lần đầu trước khi thêm bản ghi lịch thi mới.
- **Phân quyền truy cập**: Chỉ tài khoản có vai trò **Quản trị viên (Admin)** mới được phép truy cập và thực hiện thao tác import / cập nhật lịch thi trong Quản Lý Đợt Thi; mọi yêu cầu từ Sinh viên hoặc Lớp trưởng đều bị từ chối.
- **Dữ liệu đợt thi bị thay đổi giữa thời điểm xem trước và thời điểm bấm Xác nhận áp dụng**: Nếu có Quản trị viên khác chỉnh sửa đợt thi trong lúc hộp thoại xem trước đang mở, bước xác nhận áp dụng vẫn thực hiện đối chiếu an toàn dựa trên trạng thái dữ liệu hiện hành và trả về thống kê thực tế đã ghi nhận để không gây hỏng dữ liệu.
- **Tệp CSV tải lên có rất nhiều bản ghi thay đổi (hàng trăm đến hàng nghìn dòng)**: Hộp thoại xem trước hỗ trợ tìm kiếm/lọc theo nhóm trạng thái (Cập nhật, Thêm mới, Không đổi, Trùng/Cảnh báo) và hiển thị mượt mà (ví dụ phân trang hoặc cuộn tối ưu) để Quản trị viên dễ dàng kiểm tra thông tin Trước/Sau của từng phòng thi hoặc sinh viên cụ thể trước khi bấm xác nhận.
- **Tệp CSV tải lên không có bất kỳ thay đổi nào (0 cập nhật, 0 thêm mới)**: Hộp thoại xem trước hiển thị rõ trạng thái "Không có thay đổi nào cần áp dụng" cùng danh sách/số lượng bản ghi không đổi, đồng thời vô hiệu hóa nút **Xác nhận áp dụng** (chỉ cho phép đóng hoặc chọn tệp khác) để tránh thao tác dư thừa.
- **Tệp CSV không hợp lệ hoặc không có dòng dữ liệu hợp lệ**: Nếu tệp trống, sai định dạng hoặc không có dòng nào chứa Mã sinh viên hợp lệ, hệ thống từ chối xử lý ngay từ bước phân tích xem trước, hiển thị thông báo lỗi rõ ràng và tuyệt đối không làm thay đổi dữ liệu đợt thi hiện có.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Hệ thống PHẢI xác định khóa định danh duy nhất cho mỗi bản ghi lịch thi bằng khóa gộp gồm đúng **9 trường**: Mã sinh viên (`maSV`), Mã đợt thi quản lý (`batchCode`), Mã môn học (`maMH`), Tên môn học (`tenMH`), Mã hình thức thi (`maHTThi`), Nhóm học (`nhomHoc`), Tổ thi (`toThi`), Mã lớp môn học (`maLopMH`) và Mã đợt thi trên danh sách (`maDotThi`).
- **FR-002**: Hệ thống PHẢI chuẩn hóa nhất quán từng thành phần của khóa gộp 9 trường trước khi so sánh và lưu trữ (loại bỏ khoảng trắng thừa đầu/cuối, chuẩn hóa giá trị trống/vắng mặt về một quy ước thống nhất, chuẩn hóa chữ hoa cho các mã định danh như `maSV`, `batchCode` và `maDotThi`). Đối với `maDotThi`, hệ thống ưu tiên đọc từ cột `MaDotThi` trong tệp CSV (nếu trống/vắng cột thì lấy `batchCode`); khi đối chiếu cập nhật, nếu không tìm thấy bản ghi trùng `maDotThi` từ tệp nhưng có duy nhất 1 bản ghi trong đợt thi đang lưu `maDotThi = batchCode` và trùng hoàn toàn 8 trường còn lại thì tự động khớp dự phòng và đồng bộ `maDotThi` mới.
- **FR-003**: Trong màn hình **Quản Lý Đợt Thi**, hộp thoại Import CSV PHẢI giữ nguyên hai chế độ hiện có là **Ghi Đè (Replace)** và **Bổ Sung (Append)**, đồng thời bổ sung **chế độ thứ 3: Cập Nhật Theo Khóa Gộp (Update / Upsert)** kèm mô tả rõ ràng tác động của từng chế độ để Quản trị viên lựa chọn chính xác.
- **FR-004**: Khi Quản trị viên chọn chế độ **Cập Nhật Theo Khóa Gộp** và tải tệp CSV lên, hệ thống PHẢI thực hiện quy trình **2 bước (Xem trước → Xác nhận áp dụng hoặc Hủy)**:
  - **Bước 1 — Phân tích & Hộp thoại xem trước (Preview Modal)**: Hệ thống đối chiếu toàn bộ tệp CSV với dữ liệu hiện có của đợt thi theo khóa gộp 9 trường mà **tuyệt đối chưa ghi bất kỳ thay đổi nào** vào dữ liệu, sau đó mở hộp thoại xem trước hiển thị:
    - Các thẻ thống kê tổng quan: tổng dòng hợp lệ, số bản ghi **sẽ cập nhật**, số bản ghi **sẽ thêm mới**, số bản ghi **không đổi**, số dòng **trùng/bỏ qua trong tệp** và danh sách **cảnh báo phòng thi có dữ liệu vận hành liên quan** (nếu có).
    - Bảng đối chiếu chi tiết **Trước và Sau** đầy đủ cho từng bản ghi sẽ cập nhật: hiển thị thông tin nhận diện (Mã SV, Họ tên, Lớp, Môn học, Hình thức thi, Nhóm học, Tổ thi, Mã lớp MH) kèm đầy đủ giá trị **Trước** và **Sau** của tất cả các trường có thể thay đổi (Ngày thi, Giờ thi, Phòng thi / Địa điểm, Nhóm thi, Thời lượng thi, Tên đợt thi, Hoãn thi nếu tệp có cột này), làm nổi bật trực quan những trường thay đổi.
    - Khả năng chuyển xem theo từng nhóm (**Cập nhật**, **Thêm mới**, **Không đổi**, **Trùng / Cảnh báo**) và tìm kiếm nhanh theo Mã SV, tên sinh viên, môn học hoặc phòng thi để đối soát thuận tiện.
    - Tùy chọn bật/tắt **Thêm mới dòng chưa có** (mặc định bật) ngay trên hộp thoại xem trước để Quản trị viên chọn cập nhật kèm thêm mới hoặc chỉ cập nhật các bản ghi đã khớp khóa gộp; khi tắt tùy chọn này và số bản ghi cần cập nhật bằng 0, nút **Xác nhận áp dụng** cũng tự động vô hiệu hóa.
    - Hai hành động rõ ràng ở phạm vi toàn tệp (không cần tích chọn lẻ từng dòng): **Xác nhận áp dụng (Apply)** cho toàn bộ các thay đổi hợp lệ theo trạng thái bật/tắt của tùy chọn Thêm mới, và **Hủy / Thôi** (đóng xem trước hoặc quay lại chọn tệp khác mà không thay đổi bất kỳ dữ liệu nào). Khi tổng số bản ghi sẽ tác động (cập nhật + thêm mới theo tùy chọn đang bật) bằng 0, nút **Xác nhận áp dụng** bị vô hiệu hóa kèm thông báo không có thay đổi cần áp dụng.
  - **Bước 2 — Thực thi áp dụng (chỉ chạy khi Quản trị viên bấm Xác nhận áp dụng)**: Hệ thống xử lý từng bản ghi hợp lệ theo 3 nhánh:
    - **Khớp khóa gộp 9 trường và có thay đổi dữ liệu lịch thi**: Cập nhật trực tiếp các trường lịch thi gồm **Ngày thi (`ngayThi`)**, **Giờ thi (`gioThi`)**, **Phòng thi / Địa điểm (`mapThi`)**, **Nhóm thi (`nhomThi`)**, **Thời lượng thi (`soPhutThi`)** và **Tên đợt thi (`tenDotThi`)** trên bản ghi hiện có.
    - **Khớp khóa gộp 9 trường và không có thay đổi nào**: Giữ nguyên bản ghi hiện có, không ghi đè và tính vào nhóm không thay đổi.
    - **Không khớp khóa gộp 9 trường nào trong đợt thi**: Nếu tùy chọn **Thêm mới dòng chưa có** đang bật thì thêm mới bản ghi lịch thi vào đợt thi đang chọn (đồng thời tạo hoặc cập nhật thông tin cơ bản của sinh viên tương ứng nếu cần); nếu Quản trị viên đã tắt tùy chọn này thì bỏ qua và ghi nhận vào nhóm bỏ qua.
- **FR-005**: Khi thực hiện import ở chế độ **Cập Nhật Theo Khóa Gộp**, hệ thống TUYỆT ĐỐI KHÔNG xóa các bản ghi lịch thi hiện có của đợt thi không xuất hiện trong tệp CSV tải lên (hỗ trợ cả trường hợp tải lên tệp cục bộ chỉ chứa các phòng bị đổi lịch lẫn tệp đầy đủ toàn đợt thi).
- **FR-006**: Khi cập nhật một bản ghi lịch thi hiện có ở chế độ **Cập Nhật Theo Khóa Gộp**, hệ thống PHẢI bảo toàn trạng thái **Hoãn thi / Không thi (`isPostponed`)** đang lưu trên hệ thống nếu tệp CSV tải lên không cung cấp cột đánh dấu hoãn thi; chỉ cập nhật trạng thái này khi tệp CSV có cột tương ứng tường minh.
- **FR-007**: Khi một bản ghi lịch thi hiện có bị thay đổi **Ngày thi** hoặc **Giờ thi** trong quá trình cập nhật, hệ thống PHẢI đặt lại dấu vết đã gửi nhắc lịch tự động của bản ghi đó để sinh viên tiếp tục nhận được nhắc lịch chính xác cho ngày/giờ thi mới.
- **FR-008**: Quá trình import cập nhật KHÔNG ĐƯỢC tự động xóa các dữ liệu vận hành gắn với phòng thi (như cấu hình giá phòng tùy chỉnh hoặc xác nhận đi phong bì); nếu có bản ghi bị thay đổi ngày, giờ hoặc phòng thi thuộc về một phòng trước đó đã có cấu hình giá phòng hoặc xác nhận đi phong bì, hệ thống PHẢI liệt kê thông tin cảnh báo các phòng bị ảnh hưởng trong kết quả import để người quản lý kiểm tra.
- **FR-009**: Khi tệp CSV chứa nhiều dòng trùng cùng một khóa gộp 9 trường trong cùng một lần tải lên, hệ thống PHẢI xử lý xác định (không gây lỗi toàn bộ lượt import), chỉ áp dụng một bản ghi đại diện nhất quán cho mỗi khóa gộp và báo cáo số lượng dòng trùng trong tệp đã được gộp/bỏ qua. Đồng thời, nếu một khóa gộp 9 trường khớp với từ 2 bản ghi cũ trở lên đang tồn tại trong đợt thi đang import, hệ thống PHẢI cảnh báo rõ trên hộp thoại xem trước và chỉ hợp nhất về 1 bản ghi duy nhất (bảo toàn trạng thái Hoãn thi nếu có bản ghi trùng đang hoãn thi và tệp CSV không chỉ định tường minh) sau khi Quản trị viên bấm **Xác nhận áp dụng**, tuyệt đối không tự ý tác động tới các đợt thi lịch sử khác.
- **FR-010**: Kết quả trả về sau khi import ở chế độ **Cập Nhật Theo Khóa Gộp** PHẢI hiển thị thống kê chi tiết cho Quản trị viên gồm: tổng số bản ghi hợp lệ trong tệp, số bản ghi **được cập nhật**, số bản ghi **được thêm mới**, số bản ghi **không thay đổi**, số dòng **trùng/bỏ qua trong tệp** (nếu có) và danh sách cảnh báo phòng thi liên quan (nếu có); đồng thời ghi đầy đủ thông tin này vào nhật ký hoạt động của hệ thống.
- **FR-011**: Khi gửi thông báo cập nhật lịch thi tự động tới sinh viên sau lượt import ở chế độ **Cập Nhật Theo Khóa Gộp**, hệ thống PHẢI chỉ gửi tới những sinh viên có ít nhất một bản ghi lịch thi **được cập nhật thay đổi** hoặc **được thêm mới**; nếu không có sinh viên nào bị ảnh hưởng (0 cập nhật và 0 thêm mới), hệ thống không gửi thông báo tới sinh viên.
- **FR-012**: Chỉ người dùng có quyền **Quản trị viên (Admin)** mới được thực hiện thao tác import cập nhật lịch thi; mọi yêu cầu trái quyền phải bị từ chối rõ ràng và không làm thay đổi dữ liệu.

### Key Entities *(include if feature involves data)*

- **Đợt thi**: Đại diện cho một kỳ thi/đợt thi quản lý (có mã đợt thi quản lý `batchCode`, tên đợt thi, khoảng thời gian diễn ra và trạng thái hoạt động). Là phạm vi quản lý trực tiếp khi Quản trị viên thực hiện import danh sách lịch thi.
- **Bản ghi lịch thi**: Đại diện cho một lượt dự thi cụ thể của một sinh viên trong một đợt thi, gồm hai nhóm thuộc tính rõ ràng:
  - *Nhóm định danh duy nhất (Khóa gộp 9 trường)*: `maSV`, `batchCode`, `maMH`, `tenMH`, `maHTThi`, `nhomHoc`, `toThi`, `maLopMH`, `maDotThi`.
  - *Nhóm thông tin lịch thi có thể cập nhật*: Ngày thi (`ngayThi`), Giờ thi (`gioThi`), Phòng thi / Địa điểm (`mapThi`), Nhóm thi (`nhomThi`), Thời lượng thi (`soPhutThi`), Tên đợt thi (`tenDotThi`), và trạng thái Hoãn thi (chỉ thay đổi khi tệp cung cấp tường minh).
- **Hồ sơ sinh viên**: Thông tin cơ bản của sinh viên gắn với `maSV` (họ tên, giới tính, ngày sinh, lớp học), được đồng bộ hoặc khởi tạo mới khi sinh viên xuất hiện trong danh sách thi.
- **Lịch sử nhắc lịch thi tự động**: Dấu vết đã gửi nhắc lịch cho từng bản ghi lịch thi, cần được đặt lại khi bản ghi tương ứng thay đổi ngày hoặc giờ thi.
- **Dữ liệu vận hành phòng thi**: Các thông tin giá phòng thi tùy chỉnh và xác nhận đi phong bì gắn theo tổ hợp phòng–ngày–giờ–môn thi; được bảo toàn khi lịch thi thay đổi và đối chiếu để cảnh báo người quản lý rà soát.
- **Bản xem trước thay đổi (Import Diff Preview)**: Cấu trúc kết quả phân tích chỉ-đọc trước khi áp dụng, chứa thống kê phân loại (sẽ cập nhật, sẽ thêm mới, không đổi, trùng trong tệp), danh sách chi tiết từng bản ghi thay đổi kèm bộ giá trị đầy đủ **Trước** và **Sau** cùng danh sách các trường bị thay đổi, danh sách bản ghi thêm mới và các cảnh báo phòng thi liên quan.
- **Báo cáo kết quả nhập cập nhật**: Bản tổng hợp thống kê sau khi Quản trị viên xác nhận áp dụng gồm chế độ thực hiện, số bản ghi đã cập nhật, thêm mới, không đổi, trùng lặp trong tệp, số sinh viên bị ảnh hưởng và danh sách phòng thi có cảnh báo vận hành.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% các bản ghi sinh viên bị thay đổi ngày thi, giờ thi hoặc địa điểm/phòng thi (giữ nguyên 9 trường khóa gộp) được cập nhật chính xác trên bản ghi hiện có trong một lần import lại duy nhất mà không phát sinh bất kỳ bản ghi trùng lặp nào.
- **SC-002**: 100% các bản ghi lịch thi không nằm trong tệp cập nhật cục bộ và 100% trạng thái **Hoãn thi** đã đánh dấu thủ công (khi tệp CSV không chứa cột Hoãn thi) được bảo toàn nguyên vẹn sau khi import cập nhật.
- **SC-003**: Quản trị viên hoàn thành trọn vẹn quy trình xem trước Trước/Sau và xác nhận cập nhật lịch thi cho tệp lên tới 2.000 bản ghi trong vòng dưới 1 phút (trong đó thời gian phân tích hiển thị hộp thoại xem trước dưới 5 giây).
- **SC-004**: 100% thao tác bấm **Hủy / Thôi** tại hộp thoại xem trước đảm bảo 0 bản ghi bị thay đổi và 0 thông báo bị gửi đi; 100% trường hợp bấm **Xác nhận áp dụng** cho kết quả thực tế khớp hoàn toàn với thông tin Trước/Sau đã xem trước (khi đợt thi không bị chỉnh sửa song song từ nơi khác).
- **SC-005**: 100% thông báo cập nhật lịch thi gửi tới sinh viên ở chế độ **Cập Nhật Theo Khóa Gộp** chỉ nhắm đúng nhóm sinh viên thực sự có lịch thay đổi hoặc mới được thêm (0% tin nhắn thừa gửi tới sinh viên không thay đổi lịch).
- **SC-006**: 100% các lần import cập nhật được xác nhận áp dụng hiển thị đầy đủ 4 nhóm chỉ số minh bạch (cập nhật, thêm mới, không đổi, bỏ qua/cảnh báo) và lưu vết đầy đủ trong nhật ký hoạt động để đối soát về sau.

## Assumptions

- **Chế độ mặc định và tương thích ngược**: Hai chế độ hiện có (**Ghi Đè** và **Bổ Sung**) vẫn được giữ nguyên quy trình và không bị ảnh hưởng; chế độ mới thứ 3 (**Cập Nhật Theo Khóa Gộp**) được bổ sung ngay trong hộp thoại Import CSV của Quản Lý Đợt Thi và luôn đi qua hộp thoại xem trước Trước/Sau trước khi áp dụng.
- **Quy ước giá trị `maDotThi` và tương thích dữ liệu cũ**: Ở mọi chế độ import, hệ thống đọc `maDotThi` từ cột `MaDotThi` trong tệp CSV (nếu trống hoặc không có cột thì tự động dùng `batchCode` của đợt thi đang chọn). Cơ chế khớp dự phòng theo 8 trường còn lại + `maDotThi = batchCode` đảm bảo các đợt thi đã import trước khi có tính năng này vẫn đối chiếu cập nhật chính xác.
- **Xử lý thay đổi thuộc tính nằm trong khóa gộp 9 trường**: Nếu trong thực tế một sinh viên bị thay đổi một thuộc tính nằm trong chính 9 trường khóa gộp (ví dụ đổi `toThi`, `nhomHoc` hoặc `maHTThi`), hệ thống coi đây là một định danh khóa gộp mới và thêm mới bản ghi theo đúng quy tắc khóa duy nhất mà người dùng đã xác định; trường hợp muốn thay thế toàn bộ danh sách có thể dùng chế độ **Ghi Đè**.
- **Bảo toàn dữ liệu tài chính/phong bì phòng thi**: Vì một phòng thi có thể chỉ chuyển một phần sinh viên sang phòng/giờ mới hoặc gộp nhiều phòng lại, hệ thống không tự động di chuyển hay xóa các xác nhận đi phong bì và mức giá phòng tùy chỉnh đã lưu của phòng cũ; thay vào đó hệ thống bảo toàn nguyên trạng và hiển thị cảnh báo để Quản trị viên/Lớp trưởng kiểm tra và điều chỉnh thủ công nếu cần.
- **Định dạng tệp đầu vào**: Tệp import tiếp tục sử dụng định dạng CSV chuẩn PTIT hiện đang được hỗ trợ trong chức năng Quản Lý Đợt Thi (cùng các tên cột tiêu chuẩn hiện hành và tệp CSV mẫu sẵn có).
