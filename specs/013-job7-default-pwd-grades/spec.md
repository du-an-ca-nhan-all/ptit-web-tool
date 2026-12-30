# Feature Specification: Đồng Bộ Điểm QLDTTX Cho Tài Khoản Mật Khẩu Mặc Định Trong Job 7

**Feature Branch**: `013-job7-default-pwd-grades`

**Created**: 2026-12-27

**Status**: Draft

**Input**: User description: "trong `Job 7: SĐT & Email TKB` với các account sử dụng mật khẩu mặc định, thực hiện đồng bộ cả `Điểm QLDTTX` về"

## Clarifications

### Session 2026-12-27

- Q: Trong Job 7, hệ thống nên đồng bộ Điểm QLDTTX cho toàn bộ sinh viên đang dùng mật khẩu mặc định (kể cả sinh viên chưa có tài khoản đăng nhập hệ thống) hay chỉ giới hạn ở những sinh viên đã có tài khoản đăng nhập hệ thống? → A: Đồng bộ và lưu Điểm QLDTTX trực tiếp theo Mã sinh viên cho toàn bộ sinh viên dùng mật khẩu mặc định (cả chưa có lẫn đã có tài khoản hệ thống), không tự tạo tài khoản hệ thống.
- Q: Khi Job 7 chạy ở chế độ mặc định, hệ thống nên đồng bộ Điểm QLDTTX cho sinh viên dùng mật khẩu mặc định vào thời điểm nào? → A: Luôn kéo và cập nhật Điểm QLDTTX mới nhất cho mọi sinh viên dùng mật khẩu mặc định đăng nhập thành công trong mỗi đợt Job 7 (kể cả khi đã có bảng điểm cũ hoặc không có tổ học mới cần quét).
- Q: Ngoài màn hình Quản lý toàn bộ sinh viên (dành cho Quản trị viên), dữ liệu Điểm QLDTTX đồng bộ từ Job 7 cho sinh viên chưa liên kết cổng QLDTTX nên được hiển thị trên màn hình Bảng điểm & Kết quả học tập như thế nào? → A: Chỉ hiển thị cho Quản trị viên (trên màn hình Quản lý toàn bộ sinh viên và khi Quản trị viên tra cứu bảng điểm chi tiết của sinh viên); Lớp trưởng và sinh viên chưa liên kết cổng QLDTTX không thể xem dữ liệu điểm này.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Job 7 tự động đồng bộ Điểm QLDTTX cho các tài khoản đang dùng mật khẩu mặc định (Priority: P1)

Khi tác vụ **Job 7: SĐT & Email TKB** chạy (tự động theo lịch định kỳ hoặc kích hoạt thủ công bởi quản trị viên, ở cả chế độ mặc định lẫn chế độ "Quét lại toàn bộ"), đối với mỗi sinh viên thuộc nguồn **tài khoản đang dùng mật khẩu mặc định**, sau khi xác thực tạm thời thành công trên cổng Quản lý đào tạo từ xa (QLDTTX) bằng Mã sinh viên và mật khẩu ngày sinh `ddmmyyyy`, hệ thống **tái sử dụng ngay cùng phiên xác thực tạm thời đó** để đồng bộ đầy đủ **Điểm QLDTTX** của sinh viên đó về hệ thống (gồm bảng điểm chi tiết theo học kỳ, điểm thành phần, điểm trung bình tích lũy hệ 10 & hệ 4, tín chỉ tích lũy/đạt/đăng ký, xếp loại học lực, thống kê số môn đạt/chưa đạt/đang học, danh sách môn cần cải thiện và thời điểm đồng bộ gần nhất), bên cạnh việc quét SĐT & Email bạn cùng tổ học như hiện tại. Việc đồng bộ áp dụng cho mọi sinh viên thuộc nhóm mật khẩu mặc định (kể cả sinh viên chưa có tài khoản đăng nhập hệ thống) mà tuyệt đối không tự tạo tài khoản hệ thống, không tạo liên kết cổng ngoài và hủy ngay phiên tạm thời sau khi xong lượt. Nhóm tài khoản đã liên kết cổng QLDTTX trong Job 7 không thay đổi hành vi (vẫn do tác vụ đồng bộ điểm riêng đảm nhiệm).

**Why this priority**: Đây là giá trị cốt lõi của yêu cầu — tận dụng phiên xác thực tạm thời sẵn có trong Job 7 để thu thập và cập nhật định kỳ toàn bộ dữ liệu kết quả học tập từ cổng QLDTTX cho lượng lớn sinh viên chưa liên kết cổng trường, mà không cần sinh viên phải tự liên kết hay phát sinh thêm đợt đăng nhập thừa lên cổng trường.

**Independent Test**: Có thể kiểm chứng độc lập bằng cách chuẩn bị 3 sinh viên mẫu: (1) sinh viên đã liên kết cổng QLDTTX, (2) sinh viên chưa có tài khoản đăng nhập hệ thống nhưng ở trạng thái **Đang dùng mật khẩu mặc định** (có ngày sinh hợp lệ), và (3) sinh viên đã có tài khoản đăng nhập hệ thống, chưa liên kết QLDTTX và ở trạng thái **Đang dùng mật khẩu mặc định**; kích hoạt Job 7; xác nhận sinh viên (2) và (3) đều được đồng bộ đầy đủ Điểm QLDTTX về hệ thống (cùng với quét tổ học), sinh viên (1) chỉ thực hiện quét SĐT & Email TKB như cũ, và không có mật khẩu, phiên đăng nhập, tài khoản hệ thống mới hay liên kết cổng trường mới nào được lưu/tạo cho sinh viên (2) và (3).

**Acceptance Scenarios**:

1. **Given** một sinh viên thuộc nguồn **tài khoản mật khẩu mặc định** (có hoặc chưa có tài khoản đăng nhập hệ thống) có ngày sinh hợp lệ và vẫn đăng nhập được cổng QLDTTX bằng mật khẩu ngày sinh, **When** Job 7 xử lý sinh viên đó, **Then** hệ thống dùng cùng một phiên xác thực tạm thời để vừa quét tổ học lấy SĐT/Email vừa kéo và lưu đầy đủ dữ liệu **Điểm QLDTTX** (bảng điểm theo học kỳ, điểm thành phần, GPA hệ 10/hệ 4, tín chỉ tích lũy/đạt/đăng ký, xếp loại học lực, thống kê số môn và thời điểm đồng bộ) gắn với hồ sơ sinh viên theo Mã sinh viên, sau đó hủy ngay phiên tạm thời.
2. **Given** một sinh viên thuộc nguồn **tài khoản mật khẩu mặc định** có tất cả tổ học trong thời khóa biểu đã được quét từ trước (hoặc chưa có tổ học nào trong TKB), **When** Job 7 xử lý sinh viên đó và xác thực tạm thời thành công, **Then** hệ thống vẫn thực hiện đồng bộ và cập nhật **Điểm QLDTTX** mới nhất của sinh viên đó về hệ thống thay vì bỏ qua bước đồng bộ điểm.
3. **Given** một sinh viên thuộc nguồn **tài khoản đã liên kết QLDTTX** tham gia cùng đợt chạy Job 7, **When** Job 7 xử lý sinh viên đó, **Then** hệ thống chỉ thực hiện quét SĐT & Email TKB như hiện hành và không thực hiện bước đồng bộ Điểm QLDTTX trong Job 7.
4. **Given** một sinh viên thuộc nguồn **tài khoản mật khẩu mặc định** đã có dữ liệu Điểm QLDTTX từ lần chạy Job 7 trước đó, **When** đợt Job 7 tiếp theo chạy và kéo được bảng điểm mới nhất từ cổng QLDTTX, **Then** hệ thống cập nhật bản ghi Điểm QLDTTX của sinh viên đó theo dữ liệu mới nhất kèm thời điểm đồng bộ mới mà không tạo bản ghi trùng lặp.

---

### User Story 2 - Dữ liệu Điểm QLDTTX đồng bộ hiển thị đầy đủ cho Quản trị viên và ẩn với vai trò khác khi chưa liên kết cổng (Priority: P1)

Sau khi Job 7 đồng bộ **Điểm QLDTTX** cho các sinh viên dùng mật khẩu mặc định (bao gồm cả những sinh viên chưa có tài khoản đăng nhập hệ thống hoặc chưa liên kết cổng QLDTTX), dữ liệu học tập này phải được hiển thị và khai thác đầy đủ **dành riêng cho Quản trị viên**: tại màn hình **Quản lý toàn bộ sinh viên** (thống kê tổng quan số sinh viên có điểm, bộ lọc "Có bảng điểm / Chưa có bảng điểm", sắp xếp theo GPA tích lũy, các cột kết quả học tập trong bảng, ngăn chi tiết hồ sơ 360° và tệp xuất Excel), cũng như tại màn hình **Bảng điểm & Kết quả học tập** khi **Quản trị viên** tra cứu bảng điểm chi tiết của sinh viên đó. Ngược lại, **Lớp trưởng** và **sinh viên** không thể xem dữ liệu Điểm QLDTTX này đối với các sinh viên chưa liên kết cổng QLDTTX.

**Why this priority**: Việc đồng bộ điểm chỉ thực sự mang lại giá trị quản trị khi Quản trị viên có thể xem, lọc, sắp xếp, tra cứu chi tiết và xuất báo cáo đầy đủ (kể cả cho sinh viên chưa có tài khoản hệ thống), đồng thời bảo vệ nghiêm ngặt quyền riêng tư học tập khi không để lộ dữ liệu sang Lớp trưởng hoặc các tài khoản chưa liên kết cổng.

**Independent Test**: Có thể kiểm chứng độc lập bằng cách hoàn tất một lượt Job 7 cho sinh viên chưa có tài khoản hệ thống và sinh viên đã có tài khoản nhưng chưa liên kết QLDTTX; đăng nhập quyền **Quản trị viên** mở màn hình **Quản lý toàn bộ sinh viên** (kiểm tra thống kê, bộ lọc, sắp xếp GPA, ngăn chi tiết 360°, xuất Excel) và tra cứu **Bảng điểm & Kết quả học tập** của sinh viên đó xác nhận hiển thị đầy đủ; sau đó đăng nhập bằng tài khoản **Lớp trưởng** (cùng lớp) và bằng chính tài khoản **Sinh viên** chưa liên kết QLDTTX đó để xác nhận cả hai đều không thể xem được dữ liệu Điểm QLDTTX này.

**Acceptance Scenarios**:

1. **Given** một sinh viên **chưa có tài khoản đăng nhập hệ thống** vừa được Job 7 đồng bộ Điểm QLDTTX thành công, **When** Quản trị viên mở màn hình **Quản lý toàn bộ sinh viên**, **Then** sinh viên này được tính vào chỉ số thống kê sinh viên có bảng điểm, xuất hiện đúng khi lọc "Có bảng điểm", được sắp xếp chính xác theo GPA tích lũy, hiển thị đầy đủ GPA hệ 4/hệ 10, tín chỉ, xếp loại và thời điểm đồng bộ trên bảng danh sách, ngăn chi tiết 360° và tệp xuất Excel.
2. **Given** một sinh viên chưa liên kết cổng QLDTTX (có hoặc chưa có tài khoản hệ thống) đã có dữ liệu Điểm QLDTTX được đồng bộ từ Job 7, **When** **Quản trị viên** tra cứu bảng điểm QLDTTX của sinh viên đó ở chế độ xem thông thường, **Then** hệ thống hiển thị đầy đủ bảng điểm chi tiết theo học kỳ, điểm thành phần và thống kê tổng hợp từ dữ liệu đã đồng bộ kèm dấu thời gian đồng bộ gần nhất (và chỉ báo chưa liên kết cổng nếu Quản trị viên bấm làm mới trực tiếp).
3. **Given** một sinh viên chưa liên kết cổng QLDTTX đã có dữ liệu Điểm QLDTTX được đồng bộ từ Job 7, **When** **Lớp trưởng** tra cứu bảng điểm của sinh viên đó hoặc chính **Sinh viên** đó (nếu có tài khoản hệ thống nhưng chưa liên kết cổng QLDTTX) mở trang Bảng điểm cá nhân hoặc bảng điều khiển cá nhân, **Then** hệ thống KHÔNG hiển thị dữ liệu Điểm QLDTTX đã đồng bộ từ Job 7 mà vẫn thể hiện trạng thái chưa liên kết cổng QLDTTX.
4. **Given** một sinh viên chưa có tài khoản đăng nhập hệ thống nhưng đã có dữ liệu Điểm QLDTTX từ Job 7, **When** Quản trị viên thực hiện thao tác xóa vĩnh viễn hồ sơ sinh viên đó (nếu không bị chặn bởi dữ liệu thi cử/đối soát), **Then** hộp thoại xác nhận liệt kê đầy đủ dữ liệu bảng điểm liên quan và hệ thống xóa sạch đồng bộ bản ghi Điểm QLDTTX đi kèm hồ sơ sinh viên đó.

---

### User Story 3 - Cô lập lỗi đồng bộ điểm và hiển thị báo cáo minh bạch trong Hàng đợi Đồng bộ Global (Priority: P2)

Trong quá trình Job 7 xử lý một tài khoản mật khẩu mặc định, bước quét SĐT & Email TKB và bước đồng bộ Điểm QLDTTX hoạt động an toàn và cô lập lỗi lẫn nhau: nếu đồng bộ Điểm QLDTTX gặp lỗi tạm thời (mất kết nối, quá thời gian chờ hoặc cổng trường trả về lỗi máy chủ), kết quả quét SĐT & Email TKB đã thực hiện vẫn được giữ nguyên và ghi nhận thành công kèm ghi chú rõ ràng về lỗi đồng bộ điểm, không bị đánh dấu nhầm là "Đã đổi mật khẩu". Ngược lại, nếu trong lúc đồng bộ điểm cổng trường từ chối xác thực chứng tỏ sinh viên đã đổi mật khẩu, hệ thống tự động cập nhật trạng thái mật khẩu mặc định sang **Đã đổi mật khẩu**. Trên màn hình **Quản lý Hàng đợi Đồng bộ Global**, thẻ Job 7, hộp thoại cài đặt lịch, từng dòng mục hàng đợi và thanh tổng kết đợt chạy thể hiện rõ ràng phạm vi và kết quả đồng bộ Điểm QLDTTX của nhóm tài khoản mật khẩu mặc định.

**Why this priority**: Đảm bảo tính ổn định vận hành cho Job 7 (không làm gián đoạn nhiệm vụ thu thập liên hệ vốn có khi dữ liệu điểm gặp trục trặc) và giúp quản trị viên nắm bắt ngay hiệu quả đồng bộ điểm trong từng đợt chạy.

**Independent Test**: Có thể kiểm chứng độc lập bằng cách chạy Job 7 với 3 tài khoản mật khẩu mặc định trong các tình huống: (a) quét TKB và đồng bộ điểm đều thành công, (b) quét TKB thành công nhưng đồng bộ điểm gặp lỗi máy chủ tạm thời mô phỏng, và (c) đăng nhập bị từ chối do đã đổi mật khẩu; kiểm tra kết quả từng mục hàng đợi, trạng thái mật khẩu mặc định của từng sinh viên và thanh tổng kết đợt chạy trên màn hình Quản lý Hàng đợi Đồng bộ Global.

**Acceptance Scenarios**:

1. **Given** một sinh viên thuộc nguồn mật khẩu mặc định quét TKB thành công nhưng bước kéo Điểm QLDTTX gặp lỗi mạng, quá thời gian phản hồi hoặc lỗi máy chủ tạm thời, **When** lượt xử lý của sinh viên đó kết thúc, **Then** dữ liệu SĐT/Email và tổ học đã quét vẫn được bảo toàn nguyên vẹn, trạng thái mật khẩu mặc định của sinh viên KHÔNG bị đổi sang **Đã đổi mật khẩu**, dòng mục hàng đợi ghi chú rõ ràng rằng đồng bộ Điểm QLDTTX gặp lỗi (kèm nguyên nhân ngắn gọn), và đợt chạy tiếp tục xử lý các sinh viên kế tiếp.
2. **Given** một sinh viên thuộc nguồn mật khẩu mặc định bị cổng QLDTTX từ chối xác thực trong bước đồng bộ Điểm QLDTTX (hoặc ngay từ bước đăng nhập tạm thời), **When** phản hồi từ chối xác thực xảy ra, **Then** hệ thống tự động cập nhật trạng thái mật khẩu mặc định của sinh viên đó sang **Đã đổi mật khẩu** kèm thời điểm kiểm tra mới mà không để lại lỗi giả.
3. **Given** quản trị viên mở màn hình **Quản lý Hàng đợi Đồng bộ Global** và xem thẻ **Job 7: SĐT & Email TKB**, hộp thoại cài đặt lịch, hoặc chi tiết một đợt chạy Job 7 đã có tài khoản mật khẩu mặc định, **When** quan sát thông tin hiển thị, **Then** mô tả trên thẻ và hộp thoại nêu rõ Job 7 đồng bộ cả **Điểm QLDTTX** cho nhóm tài khoản mật khẩu mặc định; từng mục hàng đợi của nhóm mật khẩu mặc định hiển thị rõ kết quả đồng bộ điểm (ví dụ GPA hệ 4/hệ 10 và tín chỉ đạt, hoặc lý do chưa đồng bộ được); và thanh tổng kết đợt chạy hiển thị tổng số tài khoản mật khẩu mặc định đã đồng bộ Điểm QLDTTX thành công (và số lượt đồng bộ điểm thất bại nếu có).

---

### Edge Cases

- **Sinh viên thuộc nhóm mật khẩu mặc định là tân sinh viên hoặc chưa có điểm môn học nào trên cổng QLDTTX**: Hệ thống vẫn hoàn tất đồng bộ bình thường (không xem là lỗi), ghi nhận bảng điểm rỗng / chưa xếp loại kèm thời điểm đồng bộ mới nhất.
- **Sinh viên vừa được đồng bộ Điểm QLDTTX qua Job 7, sau đó tự tạo tài khoản đăng nhập hệ thống (nhưng chưa liên kết cổng QLDTTX) và sau này mới liên kết cổng QLDTTX**: Khi chưa liên kết cổng QLDTTX, chỉ Quản trị viên mới nhìn thấy dữ liệu Điểm QLDTTX đã đồng bộ (sinh viên và Lớp trưởng chưa nhìn thấy). Khi sinh viên hoàn tất liên kết cổng QLDTTX hợp lệ, bản ghi Điểm QLDTTX lưu theo Mã sinh viên được kế thừa liên tục và cập nhật bình thường mà không trùng lặp dữ liệu.
- **Sinh viên trước đó đã liên kết cổng QLDTTX (có sẵn Điểm QLDTTX), sau này hủy liên kết hoặc bị mất thông tin xác thực và rơi vào nhóm mật khẩu mặc định**: Khi Job 7 đồng bộ Điểm QLDTTX mới cho sinh viên đó, hệ thống cập nhật trực tiếp bản ghi Điểm QLDTTX hiện có theo Mã sinh viên mà không gây xung đột hay nhân bản bản ghi.
- **Sinh viên vừa liên kết cổng QLDTTX hợp lệ ngay trước khi đến lượt trong hàng đợi Job 7**: Job 7 xử lý theo nguồn tài khoản đã liên kết như quy tắc khử trùng hiện có và không thực hiện bước đồng bộ điểm bằng mật khẩu mặc định.
- **Tài khoản mật khẩu mặc định bị thiếu hoặc sai định dạng ngày sinh tại thời điểm xử lý**: Không gửi bất kỳ yêu cầu đăng nhập, quét TKB hay kéo điểm nào lên cổng trường; cập nhật trạng thái sang **Thiếu/Sai ngày sinh** và bỏ qua an toàn.
- **Lỗi gián đoạn cổng trường liên tiếp khi thực thi nhóm tài khoản mật khẩu mặc định**: Giữ nguyên cơ chế ngắt mạch hiện hành của Job 7 (tự động hủy các mục còn chờ sau 5 lần lỗi gián đoạn/giới hạn truy cập cổng liên tiếp kèm cảnh báo rõ ràng cho quản trị viên).
- **Quét TKB gặp lỗi nhưng đồng bộ Điểm QLDTTX thành công (hoặc ngược lại)**: Bước còn lại vẫn được thực hiện độc lập trong cùng phiên tạm thời (miễn là phiên chưa bị từ chối xác thực); dữ liệu thành công của bước nào được lưu bền vững cho bước đó và báo cáo đầy đủ cả hai phần trong kết quả mục hàng đợi.
- **Lớp trưởng hoặc người dùng không phải Quản trị viên truy cập Điểm QLDTTX của sinh viên chưa liên kết cổng QLDTTX**: Hệ thống chặn hiển thị dữ liệu điểm đồng bộ từ nguồn mật khẩu mặc định cho cả Lớp trưởng lẫn sinh viên chưa liên kết cổng (chỉ Quản trị viên mới được phép xem trên màn hình Quản lý toàn bộ sinh viên và khi tra cứu bảng điểm sinh viên). Sinh viên thường vẫn tuyệt đối không xem được bảng điểm của sinh viên khác.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Trong **Job 7: SĐT & Email TKB** (cả chạy tự động định kỳ lẫn chạy thủ công, ở cả chế độ mặc định và chế độ "Quét lại toàn bộ"), với mỗi sinh viên thuộc nguồn **tài khoản mật khẩu mặc định** sau khi xác thực tạm thời thành công trên cổng QLDTTX, hệ thống PHẢI sử dụng cùng phiên xác thực tạm thời đó để đồng bộ đầy đủ dữ liệu **Điểm QLDTTX** của sinh viên đó về hệ thống (gồm bảng điểm chi tiết theo học kỳ, điểm thành phần, điểm trung bình tích lũy hệ 10 & hệ 4, số tín chỉ tích lũy/đạt/đăng ký, xếp loại học lực, thống kê số môn học/đạt/chưa đạt/đang học, danh sách môn điểm thấp/cần cải thiện và thời điểm đồng bộ gần nhất).
- **FR-002**: Hành vi đồng bộ **Điểm QLDTTX** trong Job 7 CHỈ ĐƯỢC áp dụng cho nhóm **tài khoản mật khẩu mặc định**; các tài khoản thuộc nguồn **đã liên kết cổng QLDTTX** trong Job 7 PHẢI giữ nguyên hành vi chỉ quét SĐT & Email TKB (đồng bộ điểm cho nhóm đã liên kết tiếp tục thuộc về Job 2).
- **FR-003**: Hệ thống PHẢI đồng bộ và lưu trữ dữ liệu **Điểm QLDTTX** gắn trực tiếp theo **Mã sinh viên** cho mọi sinh viên thuộc nhóm mật khẩu mặc định — bao gồm cả sinh viên **chưa có tài khoản đăng nhập hệ thống** lẫn sinh viên **đã có tài khoản đăng nhập hệ thống nhưng chưa liên kết cổng QLDTTX** — mà tuyệt đối KHÔNG tự động tạo tài khoản đăng nhập hệ thống và KHÔNG tạo hoặc ghi đè liên kết cổng ngoài.
- **FR-004**: Với mỗi sinh viên thuộc nguồn **tài khoản mật khẩu mặc định** xác thực tạm thời thành công trong Job 7 (ở cả chế độ mặc định lẫn chế độ "Quét lại toàn bộ"), hệ thống PHẢI luôn kéo và cập nhật **Điểm QLDTTX** mới nhất kể cả khi sinh viên đó đã có bảng điểm từ đợt trước hoặc có 0 tổ học mới cần quét (tất cả tổ học đã quét từ trước hoặc chưa có lịch học).
- **FR-005**: Hệ thống PHẢI bảo vệ tuyệt đối an toàn mật khẩu và phiên đăng nhập tạm thời theo đúng nguyên tắc của Job 7: hủy ngay phiên tạm thời sau khi hoàn tất cả bước quét TKB và bước đồng bộ Điểm QLDTTX của sinh viên đó; KHÔNG lưu mật khẩu mặc định hay phiên đăng nhập; và KHÔNG ghi mật khẩu hay mã phiên vào nhật ký, kết quả hàng đợi hay thông báo lỗi.
- **FR-006**: Bước đồng bộ **Điểm QLDTTX** và bước quét SĐT & Email TKB trong cùng lượt xử lý của một tài khoản mật khẩu mặc định PHẢI cô lập lỗi độc lập với nhau:
  - Nếu bước đồng bộ Điểm QLDTTX gặp lỗi mạng, quá thời gian phản hồi hoặc lỗi máy chủ tạm thời, kết quả quét SĐT & Email TKB vẫn PHẢI được lưu đầy đủ, mục hàng đợi ghi nhận rõ trạng thái lỗi đồng bộ điểm kèm lý do ngắn gọn, và trạng thái mật khẩu mặc định của sinh viên tuyệt đối KHÔNG bị chuyển sang **Đã đổi mật khẩu**.
  - Nếu bước đồng bộ Điểm QLDTTX bị cổng QLDTTX từ chối xác thực (phiên bị thu hồi do sinh viên vừa đổi mật khẩu), hệ thống PHẢI tự động cập nhật trạng thái mật khẩu mặc định của sinh viên đó sang **Đã đổi mật khẩu** kèm thời điểm kiểm tra mới.
- **FR-007**: Dữ liệu **Điểm QLDTTX** được đồng bộ từ Job 7 cho sinh viên thuộc nhóm mật khẩu mặc định (kể cả sinh viên chưa có tài khoản đăng nhập hệ thống) PHẢI hiển thị, lọc, sắp xếp, thống kê và xuất dữ liệu đầy đủ, nhất quán trên màn hình **Quản lý toàn bộ sinh viên** (thẻ thống kê số sinh viên có bảng điểm, bộ lọc "Có bảng điểm / Chưa có bảng điểm", sắp xếp theo GPA tích lũy, các cột thông tin học tập, ngăn chi tiết 360° và tệp xuất Excel).
- **FR-008**: Dữ liệu **Điểm QLDTTX** của sinh viên chưa liên kết cổng QLDTTX (được đồng bộ từ Job 7) PHẢI **chỉ hiển thị cho Quản trị viên**:
  - Khi **Quản trị viên** xem bảng điểm chi tiết của sinh viên đó ở chế độ xem thông thường (màn hình **Bảng điểm & Kết quả học tập**), hệ thống PHẢI trả về đầy đủ bảng điểm đã đồng bộ sẵn kèm thời điểm đồng bộ gần nhất (chỉ báo chưa liên kết cổng khi yêu cầu làm mới trực tiếp).
  - Khi **Lớp trưởng** tra cứu bảng điểm của sinh viên chưa liên kết cổng QLDTTX, hoặc khi chính **Sinh viên** chưa liên kết cổng QLDTTX mở màn hình Bảng điểm cá nhân hoặc bảng điều khiển cá nhân, hệ thống PHẢI KHÔNG hiển thị dữ liệu Điểm QLDTTX này (tiếp tục trả về trạng thái chưa liên kết cổng QLDTTX / chưa có dữ liệu điểm cho đến khi sinh viên liên kết cổng QLDTTX hợp lệ).
- **FR-009**: Khi Quản trị viên thực hiện xóa vĩnh viễn một hồ sơ sinh viên không có dữ liệu ràng buộc thi cử/đối soát trên màn hình **Quản lý toàn bộ sinh viên**, hệ thống PHẢI thống kê và xóa đồng bộ cả bản ghi **Điểm QLDTTX** gắn với sinh viên đó ngay cả khi sinh viên chưa có tài khoản đăng nhập hệ thống.
- **FR-010**: Giao diện **Quản lý Hàng đợi Đồng bộ Global** (thẻ **Job 7: SĐT & Email TKB**, hộp thoại cài đặt lịch, chi tiết từng dòng mục hàng đợi và thanh tổng kết đợt chạy) PHẢI hiển thị minh bạch:
  - Mô tả rõ Job 7 đồng bộ thêm cả **Điểm QLDTTX** cho nhóm tài khoản mật khẩu mặc định.
  - Kết quả đồng bộ Điểm QLDTTX của từng dòng tài khoản mật khẩu mặc định (GPA hệ 10, GPA hệ 4, tín chỉ hoặc trạng thái lỗi/chưa có điểm) bên cạnh kết quả quét SĐT & Email TKB.
  - Chỉ số tổng hợp trong thanh tổng kết đợt chạy Job 7 thể hiện số tài khoản mật khẩu mặc định đã đồng bộ Điểm QLDTTX thành công (và số lượt đồng bộ điểm thất bại nếu có).
- **FR-011**: Hệ thống PHẢI giữ nguyên toàn bộ các nguyên tắc vận hành hiện có của Job 7: tách độc lập khỏi nút "Đồng bộ Tất cả", giữ nguyên chu kỳ định kỳ và cơ chế chặn chạy chồng chéo, giữ nguyên cơ chế chống quét trùng tổ học, giữ nguyên cơ chế giãn cách truy xuất an toàn và cơ chế ngắt mạch khi cổng trường lỗi gián đoạn liên tiếp (5 lần liên tiếp), cũng như giới hạn quyền truy cập Job 7 chỉ dành cho **Quản trị viên**.

### Key Entities *(include if feature involves data)*

- **Bản ghi Điểm QLDTTX của Sinh viên (Student QLDTTX Grade Record)**: Lưu trữ bảng điểm chi tiết theo học kỳ, điểm thành phần, các chỉ số tổng hợp (GPA hệ 10, GPA hệ 4, tín chỉ tích lũy/đạt/đăng ký, xếp loại học lực, tổng số môn/đạt/chưa đạt/đang học) và thời điểm đồng bộ gần nhất; được gắn trực tiếp với **Hồ sơ sinh viên** theo Mã sinh viên (duy nhất 1 bản ghi cho mỗi Mã sinh viên, hoạt động độc lập dù sinh viên đã có hay chưa có tài khoản đăng nhập hệ thống).
- **Tài khoản mật khẩu mặc định trong Job 7 (Default-Password Job 7 Candidate)**: Sinh viên ở trạng thái **Đang dùng mật khẩu mặc định** có ngày sinh hợp lệ tham gia đợt quét Job 7 — sử dụng một phiên xác thực tạm thời duy nhất để vừa quét tổ học lấy SĐT/Email vừa đồng bộ Điểm QLDTTX của chính mình.
- **Kết quả Mục hàng đợi và Tổng kết Đợt chạy Job 7 (Job 7 Queue Item Result & Batch Summary)**: Ngoài các chỉ số quét tổ học và bổ sung SĐT/Email hiện có, bổ sung trạng thái và chỉ số tóm tắt đồng bộ Điểm QLDTTX cho từng tài khoản mật khẩu mặc định cũng như tổng số lượt đồng bộ Điểm QLDTTX thành công/thất bại toàn đợt chạy.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: **100%** tài khoản thuộc nguồn mật khẩu mặc định xác thực tạm thời thành công trong một đợt Job 7 (kể cả sinh viên chưa có tài khoản hệ thống và sinh viên không có tổ học mới cần quét) đều được thực hiện đồng bộ **Điểm QLDTTX** trong cùng phiên xác thực đó mà không cần đăng nhập bổ sung.
- **SC-002**: **0%** tài khoản thuộc nguồn đã liên kết cổng QLDTTX trong Job 7 bị kéo điểm lặp lại bởi Job 7 (trách nhiệm đồng bộ điểm của nhóm này vẫn tách bạch hoàn toàn tại Job 2).
- **SC-003**: **100%** bản ghi Điểm QLDTTX đồng bộ thành công cho sinh viên dùng mật khẩu mặc định (bao gồm sinh viên chưa có tài khoản hệ thống) hiển thị chính xác cho **Quản trị viên** trong thống kê, bộ lọc, sắp xếp, bảng danh sách, ngăn chi tiết 360°, tệp xuất Excel của màn hình **Quản lý toàn bộ sinh viên** và màn hình tra cứu bảng điểm; đồng thời **0%** dữ liệu điểm của sinh viên chưa liên kết cổng QLDTTX bị hiển thị cho **Lớp trưởng** hoặc người dùng không phải Quản trị viên.
- **SC-004**: **100%** trường hợp lỗi đồng bộ Điểm QLDTTX tạm thời được cô lập hoàn toàn khỏi bước quét SĐT & Email TKB — **0%** trường hợp làm mất kết quả quét liên hệ đã thu thập và **0%** trường hợp gán nhầm trạng thái **Đã đổi mật khẩu**.
- **SC-005**: **0** trường hợp mật khẩu mặc định hoặc phiên đăng nhập tạm thời bị lưu trữ bền vững, ghi vào nhật ký/kết quả hàng đợi, hay tự động tạo tài khoản hệ thống hoặc liên kết cổng ngoài.
- **SC-006**: Quản trị viên có thể nhận biết ngay số lượng tài khoản mật khẩu mặc định đã đồng bộ Điểm QLDTTX thành công/thất bại và tóm tắt GPA của từng sinh viên ngay trên thanh tổng kết và danh sách mục hàng đợi Job 7 trong vòng dưới 15 giây quan sát.

## Assumptions

- Dữ liệu **Điểm QLDTTX** đồng bộ cho nhóm tài khoản mật khẩu mặc định có cùng cấu trúc, cách tính GPA/tín chỉ/xếp loại và cùng nơi lưu trữ chung với dữ liệu Điểm QLDTTX hiện tại của hệ thống, được liên kết theo Mã sinh viên để phục vụ thống nhất cho cả sinh viên chưa có và đã có tài khoản đăng nhập hệ thống.
- Nhóm tài khoản **đã liên kết cổng QLDTTX** trong Job 7 không cần đồng bộ Điểm QLDTTX trong Job 7 vì hệ thống đã có **Job 2: Điểm QLDTTX** chạy định kỳ riêng cho nhóm tài khoản liên kết; mục tiêu của tính năng này là bổ sung độ phủ dữ liệu điểm cho nhóm tài khoản mật khẩu mặc định vốn không thuộc phạm vi của Job 2.
- Việc đồng bộ Điểm QLDTTX luôn chạy kèm tự động trong Job 7 đối với nhóm tài khoản mật khẩu mặc định (không cần thêm nút bật/tắt cấu hình riêng), phù hợp với nguyên tắc đơn giản hóa vận hành đã thống nhất ở Job 7.
- Chỉ đồng bộ **Điểm QLDTTX** (từ cổng Quản lý đào tạo từ xa); không bao gồm đồng bộ điểm từ cổng S-Link, lịch thi hay dữ liệu LMS trong phạm vi yêu cầu này.
- Các chính sách bảo mật và an toàn truy xuất cổng trường đã thiết lập cho Job 7 (giãn cách nhịp gọi an toàn, hủy phiên tạm ngay sau lượt xử lý sinh viên, ngắt mạch sau 5 lỗi gián đoạn cổng liên tiếp, không lưu mật khẩu/phiên) tiếp tục được áp dụng nghiêm ngặt cho cả bước đồng bộ điểm.
