# Feature Specification: Chatbot Tra Cứu Thông Tin Cá Nhân & Điểm Trên Telegram Và Zalo

**Feature Branch**: `014-telegram-zalo-chatbot`

**Created**: 2026-12-30

**Status**: Draft

**Input**: User description: "tôi muốn làm chatbot cho dự án này, hỗ trợ telegram và zalo. Hiện tại đầu tiên chatbot sẽ hỗ trợ tính năng kiểm tra thông tin cá nhân hiện tại và điểm"

## Clarifications

### Session 2026-12-30

- Q: Kênh Zalo sẽ vận hành bằng loại tài khoản nào để người dùng tìm và nhắn tin với chatbot? → A: **Zalo Bot độc lập** (Zalo Bot Platform) — hoạt động song song và tương đồng trải nghiệm với Telegram Bot, người dùng nhắn tin trực tiếp với bot mà không yêu cầu tài khoản Zalo Official Account doanh nghiệp.
- Q: Người dùng sẽ xác thực và liên kết tài khoản Telegram/Zalo với tài khoản trên hệ thống theo cách nào? → A: **API key chatbot cá nhân** — người dùng tự tạo (và có thể cấp lại hoặc thu hồi) API key chatbot riêng ngay trên trang web của hệ thống, sau đó gửi API key này trong cuộc trò chuyện riêng (1-1) với bot Telegram hoặc Zalo Bot để liên kết tài khoản.
- Q: Người dùng sẽ trò chuyện và ra lệnh cho chatbot theo hình thức nào? → A: **Menu nút bấm & lệnh/từ khóa cố định** (ví dụ nút bấm nhanh "Thông tin cá nhân", "Xem điểm", "Trợ giúp" và các lệnh/từ khóa cố định tương ứng), đảm bảo phản hồi tức thì, chính xác và nhất quán trên cả hai nền tảng.
- Q: Kênh Telegram của chatbot nên dùng chung với Bot Telegram hệ thống hiện đang gửi thông báo hay tách thành một Bot Telegram riêng? → A: **Dùng chung Bot Telegram hệ thống hiện có** — sinh viên vừa nhận thông báo tự động vừa nhắn tin/bấm menu tra cứu thông tin cá nhân và điểm ngay trong cùng một bot Telegram.
- Q: Mỗi tài khoản hệ thống nên được phép liên kết tối đa bao nhiêu tài khoản nhắn tin trên cùng một nền tảng (Telegram hoặc Zalo) bằng API key chatbot? → A: **Tối đa 1 tài khoản cho mỗi nền tảng (chặn liên kết trùng)** — mỗi tài khoản hệ thống gắn tối đa 1 tài khoản Telegram và 1 tài khoản Zalo; nếu có tài khoản nhắn tin khác trên cùng nền tảng gửi cùng API key khi đã có liên kết, hệ thống từ chối và hướng dẫn hủy liên kết cũ hoặc cấp lại API key trên trang web.
- Q: Khi người dùng xem điểm học tập qua chatbot, hệ thống chỉ đọc dữ liệu đã đồng bộ sẵn trên hệ thống hay cho phép bấm nút làm mới trực tiếp từ cổng trường ngay trong khung chat? → A: **Đọc dữ liệu sẵn có + thêm nút "Cập nhật từ cổng trường"** — mặc định phản hồi tức thì dữ liệu đã đồng bộ kèm thời điểm đồng bộ gần nhất, đồng thời cung cấp nút/lệnh cho phép người dùng đã liên kết cổng trường chủ động làm mới điểm trực tiếp ngay trong chatbot (có giãn cách chống bấm lặp liên tục).
- Q: Khi xem chi tiết điểm trên chatbot ở giai đoạn 1, người dùng cần xem tới mức độ chi tiết nào? → A: **Tổng quan + danh sách môn theo học kỳ (gọn nhẹ)** — hiển thị GPA/tín chỉ tổng quan và danh sách môn của từng học kỳ (mã/tên môn, số tín chỉ, điểm tổng kết hệ 10, điểm chữ/hệ 4, đạt/chưa đạt); chưa bao gồm điểm thành phần chi tiết từng môn trong giai đoạn 1.
- Q: Trong giai đoạn 1, tài khoản Quản trị viên và Lớp trưởng trên chatbot chỉ tra cứu hồ sơ và điểm của chính mình hay cần hỗ trợ tra cứu sinh viên khác theo Mã sinh viên? → A: **Cho phép riêng Quản trị viên tra cứu sinh viên khác theo Mã SV** — ngoài xem của chính mình, Quản trị viên có thêm lệnh tra cứu hồ sơ và điểm đã đồng bộ (bao gồm cả điểm của sinh viên chưa liên kết cổng/chưa có tài khoản hệ thống) theo Mã sinh viên trong cuộc trò chuyện riêng (1-1); Lớp trưởng và Sinh viên chỉ được xem dữ liệu của chính mình.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Tạo API key chatbot và liên kết tài khoản trên Telegram & Zalo Bot (Priority: P1)

Người dùng đang có tài khoản trên hệ thống (sinh viên, lớp trưởng hoặc quản trị viên) truy cập mục quản lý chatbot trên trang web để **tạo một API key chatbot cá nhân**. Khi mở cuộc trò chuyện riêng (1-1) với **Telegram Bot** hoặc **Zalo Bot** lần đầu, chatbot chào mừng, giới thiệu ngắn gọn các tính năng hiện có (kiểm tra thông tin cá nhân, xem điểm) và nhận diện tài khoản nhắn tin này chưa được liên kết. Chatbot hướng dẫn người dùng thực hiện lệnh liên kết kèm API key chatbot đã tạo trên trang web. Khi hệ thống xác minh API key hợp lệ và đang hoạt động, chatbot liên kết tài khoản nhắn tin đó với đúng tài khoản hệ thống của người dùng, xác nhận liên kết thành công và hiển thị **menu nút bấm cùng danh sách lệnh chính** để sử dụng ngay mà không cần nhập lại API key ở những lần tra cứu tiếp theo.

**Why this priority**: Cơ chế tạo API key chatbot và liên kết tài khoản an toàn là điều kiện tiên quyết cho mọi tương tác có dữ liệu cá nhân; người dùng không bao giờ phải nhập mật khẩu tài khoản web vào khung chat mà vẫn xác thực chính xác chủ sở hữu trên cả Telegram và Zalo Bot.

**Independent Test**: Có thể kiểm chứng độc lập bằng cách đăng nhập một tài khoản người dùng trên web, tạo API key chatbot mới, sau đó dùng một tài khoản Telegram và một tài khoản Zalo chưa liên kết nhắn tin tới từng bot; xác nhận bot báo chưa liên kết và hướng dẫn nhập API key; gửi đúng API key và xác nhận liên kết thành công cùng menu tính năng chính hiển thị ngay lập tức.

**Acceptance Scenarios**:

1. **Given** người dùng đã đăng nhập trang web và chưa có API key chatbot, **When** người dùng chọn tạo API key chatbot mới, **Then** hệ thống sinh một mã khóa riêng duy nhất, hiển thị đầy đủ một lần để người dùng sao chép cùng hướng dẫn ngắn gọn cách dán vào Telegram Bot và Zalo Bot, sau đó lưu trạng thái hoạt động mà không hiển thị lại nguyên văn mã khóa ở các lần mở trang sau.
2. **Given** người dùng chưa liên kết tài khoản Telegram hoặc Zalo Bot với hệ thống, **When** người dùng mở cuộc trò chuyện riêng (1-1) và bắt đầu trò chuyện hoặc chọn chức năng xem thông tin/điểm, **Then** chatbot thông báo tài khoản chưa được liên kết và hướng dẫn rõ ràng cách tạo API key chatbot trên web rồi gửi lệnh liên kết tới bot.
3. **Given** người dùng gửi lệnh liên kết kèm API key chatbot hợp lệ trong cuộc trò chuyện riêng trên Telegram hoặc Zalo Bot, **When** hệ thống xác minh API key thành công, **Then** chatbot xác nhận liên kết thành công (hiển thị họ tên/Mã sinh viên đã liên kết) và hiển thị menu nút bấm nhanh (Thông tin cá nhân, Xem điểm, Trợ giúp) để sử dụng ngay.
4. **Given** người dùng đã liên kết tài khoản Telegram hoặc Zalo Bot từ trước và API key vẫn còn hiệu lực, **When** người dùng quay lại nhắn tin cho chatbot, **Then** chatbot nhận diện ngay người dùng mà không yêu cầu nhập lại API key và sẵn sàng phục vụ các yêu cầu tra cứu.
5. **Given** người dùng gửi API key sai định dạng, không tồn tại hoặc đã bị thu hồi, **When** chatbot xử lý yêu cầu liên kết, **Then** chatbot từ chối liên kết, thông báo rõ lý do dễ hiểu và hướng dẫn kiểm tra hoặc tạo lại API key trên trang web mà không tiết lộ thông tin tài khoản của bất kỳ ai.

---

### User Story 2 - Tra cứu thông tin cá nhân hiện tại qua menu nút bấm và lệnh chatbot (Priority: P1)

Người dùng đã liên kết tài khoản trên Telegram hoặc Zalo Bot bấm nút **Thông tin cá nhân** trong menu (hoặc gửi lệnh/từ khóa cố định tương ứng). Chatbot phản hồi ngay một bản tóm tắt hồ sơ cá nhân hiện hành rõ ràng, dễ đọc trên màn hình điện thoại, bao gồm các thông tin hiện có trên hệ thống như Họ và tên, Mã sinh viên, Lớp quản lý, Ngày sinh, Giới tính, Trạng thái học tập, Số điện thoại, Email, Nơi sinh, Vai trò trên hệ thống và trạng thái kết nối các cổng trường (QLDTTX, PTIT S-Link, LMS PTTC1), đồng thời che hoặc ẩn thông tin định danh đặc biệt nhạy cảm (như số CCCD/CMND) để bảo vệ an toàn trong khung chat.

**Why this priority**: Đây là một trong hai tính năng đầu tiên người dùng yêu cầu trực tiếp, mang lại giá trị tra cứu hồ sơ tức thì ngay trên Telegram và Zalo mà không cần mở trình duyệt web.

**Independent Test**: Có thể kiểm chứng độc lập bằng tài khoản đã liên kết trên cả Telegram và Zalo Bot: bấm nút "Thông tin cá nhân" và gửi lệnh cố định tương ứng, đối chiếu từng trường thông tin chatbot trả về với hồ sơ thực tế của người dùng trên web, xác nhận các trường bị trống hiển thị gọn gàng ("Chưa cập nhật") và thông tin đặc biệt nhạy cảm không bị lộ nguyên văn.

**Acceptance Scenarios**:

1. **Given** người dùng đã liên kết tài khoản và có đầy đủ hồ sơ sinh viên trên hệ thống, **When** người dùng bấm nút "Thông tin cá nhân" hoặc gửi lệnh/từ khóa xem thông tin cá nhân trên Telegram hoặc Zalo Bot, **Then** chatbot trả về bản tóm tắt đầy đủ, định dạng rõ ràng gồm: Họ tên, Mã sinh viên, Lớp, Ngày sinh, Giới tính, Trạng thái học tập, Số điện thoại, Email, Nơi sinh, Vai trò tài khoản và trạng thái liên kết các cổng trường.
2. **Given** người dùng có một số trường thông tin cá nhân chưa được điền trên hệ thống (ví dụ chưa có email hoặc nơi sinh), **When** người dùng tra cứu thông tin cá nhân qua chatbot, **Then** chatbot vẫn trả về đầy đủ các trường đã có và đánh dấu rõ ràng các trường trống là "Chưa cập nhật" mà không gặp lỗi hiển thị.
3. **Given** hồ sơ sinh viên có lưu số CCCD/CMND, **When** chatbot hiển thị thông tin cá nhân trong khung chat, **Then** hệ thống ẩn hoàn toàn hoặc che bớt phần lớn chữ số định danh nhạy cảm để giảm rủi ro lộ lọt thông tin cá nhân.
4. **Given** người dùng là tài khoản quản trị viên không gắn với hồ sơ sinh viên cụ thể, **When** người dùng tra cứu thông tin cá nhân qua chatbot, **Then** chatbot vẫn trả về chính xác thông tin tài khoản hiện tại (tên đăng nhập, vai trò, trạng thái tài khoản và các kênh liên kết) thay vì báo lỗi thiếu hồ sơ sinh viên.

---

### User Story 3 - Tra cứu điểm học tập và kết quả từng học kỳ qua chatbot (Priority: P1)

Người dùng đã liên kết tài khoản trên Telegram hoặc Zalo Bot bấm nút **Xem điểm** trong menu (hoặc gửi lệnh/từ khóa cố định tương ứng). Chatbot trả về ngay kết quả học tập đã đồng bộ hiện có của chính người dùng đó, gồm phần **tổng quan điểm** (GPA tích lũy hệ 4, GPA tích lũy hệ 10, số tín chỉ tích lũy / đạt / đăng ký, xếp loại học lực, thống kê số môn đạt / chưa đạt / đang học và thời điểm đồng bộ gần nhất), các **nút/lệnh chọn xem chi tiết điểm theo từng học kỳ** (tên môn, số tín chỉ, điểm tổng kết hệ 10, điểm chữ/hệ 4 và trạng thái đạt/chưa đạt), và nút **Cập nhật từ cổng trường** (cho phép người dùng đã liên kết cổng chủ động kéo dữ liệu điểm mới nhất ngay trong khung chat kèm giãn cách hợp lý giữa các lần làm mới). Nếu người dùng có cả dữ liệu điểm từ cổng QLDTTX lẫn cổng PTIT S-Link, chatbot ưu tiên hiển thị nguồn chính (QLDTTX) và cung cấp nút/lệnh chuyển sang xem nguồn còn lại. Trường hợp người dùng chưa liên kết cổng trường hoặc chưa có dữ liệu điểm hợp lệ, chatbot thông báo rõ ràng và hướng dẫn liên kết cổng trên trang web, tuyệt đối không tiết lộ dữ liệu điểm nội bộ không thuộc quyền xem của sinh viên.

**Why this priority**: Kiểm tra điểm học tập là tính năng cốt lõi thứ hai được yêu cầu ngay trong phiên bản đầu tiên, giúp sinh viên nắm bắt nhanh GPA, tín chỉ và điểm từng môn mọi lúc mọi nơi ngay trên Telegram và Zalo Bot.

**Independent Test**: Có thể kiểm chứng độc lập bằng cách kiểm tra trên cả Telegram và Zalo Bot với 3 trường hợp tài khoản: (1) sinh viên đã liên kết cổng QLDTTX và có bảng điểm nhiều học kỳ, (2) sinh viên có dữ liệu cả QLDTTX và S-Link, và (3) sinh viên chưa liên kết cổng QLDTTX (kể cả khi hệ thống có bản ghi điểm đồng bộ ngầm chỉ dành cho quản trị viên); xác nhận trường hợp (1) & (2) xem được tổng quan và chi tiết theo học kỳ khớp chính xác với web, còn trường hợp (3) nhận thông báo chưa liên kết cổng và không thấy dữ liệu điểm bị hạn chế.

**Acceptance Scenarios**:

1. **Given** sinh viên đã liên kết cổng QLDTTX và có dữ liệu điểm trên hệ thống, **When** sinh viên bấm nút "Xem điểm" hoặc gửi lệnh xem điểm trên Telegram hoặc Zalo Bot, **Then** chatbot trả về bản tổng quan kết quả học tập (GPA hệ 4, GPA hệ 10, tín chỉ tích lũy/đạt/đăng ký, xếp loại học lực, số môn đạt/chưa đạt/đang học, thời điểm đồng bộ gần nhất) kèm lựa chọn xem chi tiết điểm các môn theo từng học kỳ.
2. **Given** sinh viên đang xem tổng quan điểm và chọn xem chi tiết một học kỳ cụ thể (hoặc học kỳ gần nhất), **When** chatbot xử lý yêu cầu, **Then** chatbot liệt kê đầy đủ danh sách môn học trong học kỳ đó (mã/tên môn, tín chỉ, điểm hệ 10, điểm chữ/hệ 4, trạng thái đạt/chưa đạt) được trình bày gọn gàng, tự động chia đoạn hợp lý nếu danh sách dài để không bị cắt mất nội dung trên Telegram hoặc Zalo Bot.
3. **Given** sinh viên đã liên kết cả cổng QLDTTX và cổng PTIT S-Link và có dữ liệu điểm ở cả hai nguồn, **When** sinh viên yêu cầu xem điểm, **Then** chatbot hiển thị rõ nguồn dữ liệu đang xem (mặc định QLDTTX) và cung cấp lựa chọn chuyển sang xem điểm nguồn S-Link khi cần.
4. **Given** sinh viên chưa liên kết cổng trường (kể cả khi hệ thống có dữ liệu điểm đồng bộ ngầm chỉ dành cho quản trị viên), **When** sinh viên yêu cầu xem điểm qua chatbot, **Then** chatbot KHÔNG hiển thị dữ liệu điểm đó mà thông báo người dùng chưa liên kết cổng trường và hướng dẫn cách liên kết trên trang web để đồng bộ bảng điểm.
5. **Given** sinh viên đã liên kết cổng trường nhưng là tân sinh viên hoặc chưa có môn nào có điểm, **When** sinh viên yêu cầu xem điểm, **Then** chatbot thông báo rõ ràng rằng hiện chưa có điểm môn học nào kèm thời điểm đồng bộ gần nhất thay vì hiển thị lỗi hệ thống.
6. **Given** sinh viên đã liên kết cổng QLDTTX (hoặc PTIT S-Link) và đang xem bảng điểm trên chatbot, **When** sinh viên bấm nút **Cập nhật từ cổng trường** (ngoài thời gian giãn cách chờ), **Then** chatbot thông báo đang cập nhật, kéo dữ liệu điểm mới nhất từ cổng trường về hệ thống và trả về bản tổng quan điểm vừa cập nhật kèm dấu thời gian đồng bộ mới.
7. **Given** sinh viên bấm nút **Cập nhật từ cổng trường** khi cổng trường tạm thời quá tải/không phản hồi hoặc thông tin liên kết cổng đã hết hạn, **When** quá trình làm mới thất bại, **Then** chatbot báo rõ nguyên nhân thân thiện, giữ nguyên dữ liệu điểm đã đồng bộ trước đó và không làm mất dữ liệu hiện có.

---

### User Story 4 - Quản lý vòng đời API key chatbot và trạng thái liên kết kênh an toàn (Priority: P2)

Người dùng có thể dùng cùng một API key chatbot của mình để liên kết đồng thời cả **Telegram** và **Zalo Bot**, xem danh sách các kênh đang kết nối trên trang web, và chủ động kiểm soát bảo mật bất cứ lúc nào:
- **Hủy liên kết riêng một kênh** (từ lệnh/nút trong chatbot hoặc từ trang web) mà không làm ảnh hưởng kênh còn lại.
- **Cấp lại (tạo mới) hoặc thu hồi API key chatbot** trên trang web khi nghi ngờ bị lộ mã khóa hoặc không muốn tiếp tục sử dụng: mã khóa cũ lập tức mất hiệu lực và mọi kênh đang liên kết qua mã khóa cũ được ngắt quyền truy cập ngay lập tức để bảo vệ dữ liệu cá nhân.

**Why this priority**: Cơ chế API key chỉ thực sự an toàn khi người dùng toàn quyền cấp lại, thu hồi và quản lý danh sách kênh đang kết nối; đồng thời đáp ứng nhu cầu sử dụng song song cả Telegram và Zalo Bot.

**Independent Test**: Có thể kiểm chứng độc lập bằng cách: (1) dùng 1 API key liên kết cả Telegram và Zalo Bot cho cùng một sinh viên và xác nhận cả hai đều tra cứu được; (2) hủy liên kết riêng Zalo Bot và xác nhận Zalo Bot bị từ chối ngay trong khi Telegram vẫn dùng được; (3) liên kết lại Zalo Bot rồi bấm **Thu hồi / Tạo lại API key** trên web và xác nhận API key cũ không còn dùng được đồng thời cả hai kênh đều bị ngắt quyền truy cập ngay lập tức cho đến khi liên kết lại bằng API key mới.

**Acceptance Scenarios**:

1. **Given** một người dùng đã tạo API key chatbot và liên kết thành công trên Telegram, **When** người dùng dùng cùng API key đó để liên kết thêm trên Zalo Bot, **Then** cả hai kênh Telegram và Zalo Bot đều hoạt động độc lập và trả về dữ liệu nhất quán cho cùng tài khoản.
2. **Given** người dùng đã liên kết cả Telegram và Zalo Bot, **When** người dùng chọn hủy liên kết riêng kênh Zalo Bot (từ trong Zalo Bot hoặc từ trang web), **Then** chỉ kênh Zalo Bot bị ngắt kết nối ngay lập tức trong khi kênh Telegram vẫn tiếp tục tra cứu bình thường.
3. **Given** người dùng nghi ngờ bị lộ API key chatbot và chọn **Thu hồi** hoặc **Tạo lại API key mới** trên trang web, **When** thao tác hoàn tất, **Then** API key cũ lập tức hết hiệu lực, toàn bộ kênh đang liên kết bằng API key cũ bị ngắt quyền truy cập ngay lập tức và yêu cầu liên kết lại bằng API key mới (nếu có).
4. **Given** một tài khoản hệ thống đã liên kết với một tài khoản Telegram (hoặc Zalo), **When** một tài khoản Telegram (hoặc Zalo) thứ hai cố gắng dùng cùng API key đó để liên kết, **Then** hệ thống từ chối liên kết mới, giữ nguyên liên kết hiện có và thông báo cần hủy liên kết cũ (hoặc tạo lại API key trên web) trước khi gắn tài khoản nhắn tin mới.
5. **Given** một tài khoản Telegram hoặc Zalo đang liên kết với Sinh viên A, **When** người dùng đó gửi API key hợp lệ của Sinh viên B sau khi hủy liên kết, **Then** hệ thống đảm bảo một tài khoản nhắn tin tại một thời điểm chỉ gắn với tối đa một tài khoản hệ thống, tuyệt đối không trả nhầm dữ liệu của Sinh viên A cho Sinh viên B.
6. **Given** tài khoản hệ thống của người dùng bị quản trị viên khóa hoặc tạm ngưng hoạt động, **When** người dùng gửi yêu cầu tra cứu trên Telegram hoặc Zalo Bot, **Then** chatbot từ chối cung cấp dữ liệu ngay lập tức và thông báo tài khoản hiện không khả dụng.

---

### User Story 5 - Quản trị viên tra cứu nhanh hồ sơ và điểm của sinh viên khác theo Mã sinh viên (Priority: P2)

Người dùng có vai trò **Quản trị viên** đã liên kết tài khoản trên Telegram hoặc Zalo Bot có thể dùng lệnh tra cứu kèm **Mã sinh viên** ngay trong cuộc trò chuyện riêng (1-1) để xem nhanh hồ sơ cá nhân hiện tại và bảng điểm đã đồng bộ (tổng quan và danh sách điểm tổng kết các môn theo học kỳ, bao gồm cả điểm QLDTTX đã đồng bộ cho sinh viên chưa liên kết cổng hoặc chưa có tài khoản đăng nhập hệ thống) của bất kỳ sinh viên nào. Các vai trò không phải Quản trị viên (**Lớp trưởng** và **Sinh viên**) không có quyền sử dụng chức năng này.

**Why this priority**: Giúp Quản trị viên xử lý nhanh các tình huống hỗ trợ sinh viên hoặc kiểm tra số liệu học tập khi đang di chuyển trên điện thoại mà vẫn giữ nguyên quy tắc phân quyền nghiêm ngặt giữa Quản trị viên với Lớp trưởng/Sinh viên.

**Independent Test**: Có thể kiểm chứng độc lập bằng cách thử cùng một lệnh tra cứu theo Mã sinh viên trên Telegram và Zalo Bot bằng 3 tài khoản: (1) Quản trị viên tra cứu một sinh viên có điểm đã đồng bộ (kể cả sinh viên chưa liên kết cổng QLDTTX), (2) Quản trị viên tra cứu một Mã sinh viên không tồn tại, và (3) Lớp trưởng và Sinh viên thường thử tra cứu Mã sinh viên khác; xác nhận chỉ Quản trị viên trong chat riêng (1-1) nhận được dữ liệu đúng (vẫn che CCCD/CMND), Mã SV không tồn tại báo rõ ràng, và Lớp trưởng/Sinh viên bị từ chối tuyệt đối.

**Acceptance Scenarios**:

1. **Given** tài khoản **Quản trị viên** đã liên kết chatbot trên Telegram hoặc Zalo Bot trong cuộc trò chuyện riêng (1-1), **When** Quản trị viên gửi lệnh tra cứu thông tin cá nhân kèm một Mã sinh viên hợp lệ, **Then** chatbot trả về bản tóm tắt hồ sơ cá nhân hiện tại của sinh viên đó (vẫn ẩn hoặc che bớt số CCCD/CMND nhạy cảm).
2. **Given** tài khoản **Quản trị viên** đã liên kết chatbot trong cuộc trò chuyện riêng (1-1) và một sinh viên đã có dữ liệu điểm đồng bộ trên hệ thống (kể cả sinh viên chưa liên kết cổng QLDTTX hoặc chưa có tài khoản hệ thống), **When** Quản trị viên gửi lệnh tra cứu điểm kèm Mã sinh viên đó, **Then** chatbot trả về tổng quan điểm và cho phép chọn xem danh sách điểm tổng kết các môn theo từng học kỳ của sinh viên đó kèm dấu thời gian đồng bộ gần nhất.
3. **Given** **Quản trị viên** gửi lệnh tra cứu kèm một Mã sinh viên không tồn tại trong hệ thống, **When** chatbot xử lý yêu cầu, **Then** chatbot thông báo rõ ràng không tìm thấy hồ sơ sinh viên tương ứng với Mã sinh viên vừa nhập.
4. **Given** tài khoản **Lớp trưởng** hoặc **Sinh viên** đã liên kết chatbot, **When** người dùng gửi lệnh tra cứu hồ sơ hoặc điểm kèm Mã sinh viên khác, **Then** chatbot từ chối thực hiện, thông báo chỉ được xem dữ liệu của chính mình và không tiết lộ sự tồn tại hay dữ liệu của sinh viên khác.
5. **Given** **Quản trị viên** gửi lệnh tra cứu sinh viên khác trong một nhóm chat chung, **When** chatbot tiếp nhận yêu cầu, **Then** chatbot từ chối hiển thị dữ liệu trong nhóm chung và nhắc Quản trị viên thực hiện trong cuộc trò chuyện riêng (1-1).

---

### User Story 6 - Trải nghiệm đồng nhất giữa Telegram, Zalo Bot và sẵn sàng mở rộng tính năng mới (Priority: P3)

Người dùng nhận được trải nghiệm menu nút bấm và lệnh cố định đồng nhất, rõ ràng và dễ khám phá trên cả **Telegram** và **Zalo Bot**: luôn có lệnh/nút **Trợ giúp / Menu chính** liệt kê rõ các tính năng hiện có (Thông tin cá nhân, Xem điểm, Quản lý liên kết), xử lý nhẹ nhàng các tin nhắn ngoài danh sách lệnh bằng gợi ý quay lại menu chính, và có cấu trúc danh mục lệnh rõ ràng để các bản cập nhật sau dễ dàng bổ sung thêm tính năng mới (như tra cứu lịch thi, thời khóa biểu, tiến độ LMS, nhắc hẹn...) mà không làm thay đổi cách người dùng quản lý API key và sử dụng chatbot hiện tại.

**Why this priority**: Yêu cầu nêu rõ "hiện tại đầu tiên chatbot sẽ hỗ trợ..." — nghĩa là đây là nền tảng ban đầu cho nhiều tính năng chatbot sau này. Thiết kế bộ lệnh và trải nghiệm nhất quán giữa Telegram và Zalo Bot giúp người dùng dễ làm quen và dễ mở rộng về sau.

**Independent Test**: Có thể kiểm chứng độc lập bằng cách gửi lệnh trợ giúp/menu và gửi các tin nhắn tự do không phải lệnh hợp lệ (như văn bản ngẫu nhiên, nhãn dán, ảnh hoặc yêu cầu xem lịch thi) trên cả Telegram và Zalo Bot; xác nhận cả hai kênh đều phản hồi thân thiện bằng tiếng Việt, liệt kê cùng bộ lệnh/nút bấm hiện hỗ trợ và trả về dữ liệu giống hệt nhau cho cùng một tài khoản.

**Acceptance Scenarios**:

1. **Given** người dùng chọn nút Trợ giúp / Menu chính hoặc gửi lệnh trợ giúp trên Telegram hoặc Zalo Bot, **When** chatbot phản hồi, **Then** chatbot liệt kê rõ ràng, nhất quán các tính năng và lệnh hiện có (Xem thông tin cá nhân, Xem điểm học tập, Hủy liên kết, Trợ giúp) kèm hướng dẫn sử dụng ngắn gọn.
2. **Given** người dùng gửi một tin nhắn không thuộc danh sách lệnh/từ khóa hỗ trợ (ví dụ văn bản tự do, hình ảnh, nhãn dán hoặc hỏi tính năng chưa triển khai như lịch thi/học phí), **When** chatbot tiếp nhận, **Then** chatbot phản hồi lịch sự rằng hiện tại chỉ hỗ trợ kiểm tra thông tin cá nhân và điểm học tập qua menu/lệnh cố định, đồng thời hiển thị lại menu gợi ý các thao tác hợp lệ thay vì im lặng hoặc báo lỗi kỹ thuật.
3. **Given** cùng một tài khoản sinh viên sử dụng cả Telegram và Zalo Bot để kiểm tra thông tin cá nhân và điểm tại cùng một thời điểm, **When** so sánh kết quả giữa hai nền tảng, **Then** toàn bộ số liệu (thông tin hồ sơ, GPA, tín chỉ, điểm từng môn, thời điểm đồng bộ) là giống nhau 100%, chỉ điều chỉnh cách trình bày cho phù hợp với khả năng hiển thị của từng nền tảng.

---

### Edge Cases

- **Người dùng gửi API key chatbot hoặc yêu cầu xem thông tin cá nhân/điểm trong nhóm chat chung (group chat)**: Chatbot tuyệt đối KHÔNG thực hiện liên kết, KHÔNG hiển thị thông tin cá nhân hay điểm số trong nhóm chung; nếu phát hiện người dùng gửi lệnh chứa API key trong nhóm, chatbot nhắc người dùng nhắn tin riêng (1-1) và khuyến nghị thu hồi/tạo lại API key mới trên trang web ngay lập tức do nguy cơ lộ khóa.
- **Bảng điểm có nhiều học kỳ hoặc danh sách môn học quá dài vượt giới hạn độ dài một tin nhắn trên Telegram hoặc Zalo Bot**: Chatbot tự động tóm gọn theo học kỳ hoặc tách thành nhiều tin nhắn liên tiếp có đánh số trang/phần rõ ràng để không bị cắt mất nội dung và không gây lỗi gửi tin nhắn.
- **Người dùng nhập sai API key nhiều lần liên tiếp (dò đoán API key)**: Hệ thống tự động áp dụng giới hạn tốc độ / tạm khóa thử liên kết trong một khoảng thời gian ngắn sau nhiều lần nhập sai liên tiếp và ghi nhận cảnh báo an ninh, ngăn chặn hành vi dò mã khóa.
- **Người dùng gửi lệnh tra cứu thông tin hoặc điểm kèm Mã sinh viên khác**: Với **Sinh viên** và **Lớp trưởng**, chatbot từ chối truy vấn hộ và chỉ cho phép xem dữ liệu của chính tài khoản đã liên kết (không tiết lộ Mã sinh viên kia có tồn tại hay không). Riêng **Quản trị viên** trong cuộc trò chuyện riêng (1-1) được phép tra cứu hồ sơ và điểm đã đồng bộ theo Mã sinh viên; nếu Mã sinh viên không tồn tại hoặc chưa có dữ liệu điểm, chatbot thông báo rõ ràng.
- **Người dùng bấm nút liên tiếp nhiều lần hoặc gửi tin nhắn dồn dập**: Hệ thống xử lý ổn định, tránh phản hồi trùng lặp gây rác khung chat và giới hạn tốc độ hợp lý khi có hành vi gửi yêu cầu quá dày đặc.
- **Một trong hai kênh (Telegram hoặc Zalo Bot) tạm thời bị gián đoạn hoặc chưa được quản trị viên kích hoạt**: Kênh còn lại vẫn hoạt động hoàn toàn bình thường, độc lập và không bị ảnh hưởng.
- **Người dùng đang sử dụng Telegram cho tính năng nhận thông báo tự động hiện có của hệ thống**: Tính năng chatbot mới hoạt động hài hòa với hệ thống gửi thông báo Telegram hiện tại, không làm gián đoạn hay mất cấu hình nhận thông báo lịch thi/lịch học/nhắc hẹn của người dùng; đồng thời người dùng vẫn liên kết chatbot chủ động qua API key chatbot để kiểm soát rõ ràng quyền truy vấn hai chiều.
- **Quản trị viên tạm tắt chatbot trên một kênh hoặc toàn hệ thống để bảo trì**: Người dùng nhắn tin nhận được thông báo lịch sự rằng dịch vụ chatbot đang tạm ngưng bảo trì thay vì không có phản hồi.
- **Dữ liệu điểm trên hệ thống đã lâu chưa được đồng bộ hoặc người dùng bấm "Cập nhật từ cổng trường" liên tiếp**: Chatbot luôn hiển thị rõ thời điểm đồng bộ gần nhất cạnh kết quả điểm và cung cấp nút "Cập nhật từ cổng trường" cho người dùng đã liên kết cổng; nếu người dùng bấm cập nhật lặp lại trong thời gian giãn cách chờ (cooldown), chatbot nhắc thời gian còn lại cần chờ thay vì gửi yêu cầu trùng lên cổng trường. Nếu cổng trường tạm lỗi hoặc thông tin đăng nhập cổng trường đã hết hạn, chatbot báo rõ cách xử lý trên web và vẫn giữ nguyên bảng điểm đã đồng bộ trước đó.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Hệ thống PHẢI cung cấp dịch vụ chatbot tương tác hai chiều hoạt động song song trên hai nền tảng là **Telegram Bot** (dùng chung trực tiếp với **Bot Telegram hệ thống** hiện đang gửi thông báo) và **Zalo Bot độc lập (Zalo Bot Platform)**, trong đó hai kênh hoạt động độc lập sao cho sự cố hoặc trạng thái tắt ở một kênh không ảnh hưởng đến kênh còn lại.
- **FR-002**: Hệ thống PHẢI cung cấp chức năng quản lý **API key chatbot cá nhân** cho mỗi người dùng đã đăng nhập trên trang web, bao gồm:
  - Tạo mới một API key chatbot ngẫu nhiên, duy nhất và khó đoán; hiển thị nguyên văn duy nhất một lần ngay sau khi tạo kèm thao tác sao chép thuận tiện, các lần truy cập sau chỉ hiển thị trạng thái và phần nhận diện đã che bớt.
  - Xem danh sách các kênh (Telegram, Zalo Bot) hiện đang liên kết cùng thời điểm liên kết và tương tác gần nhất.
  - Thu hồi hoặc tạo lại (cấp mới) API key chatbot bất cứ lúc nào; thao tác này PHẢI lập tức vô hiệu hóa API key cũ và ngắt quyền truy cập của tất cả các kênh đang liên kết bằng API key cũ cho đến khi người dùng liên kết lại bằng API key mới.
- **FR-003**: Hệ thống PHẢI cho phép người dùng liên kết cuộc trò chuyện riêng (1-1) trên Telegram Bot hoặc Zalo Bot với tài khoản hệ thống của mình bằng cách gửi lệnh liên kết kèm **API key chatbot cá nhân** hợp lệ, tuân thủ ràng buộc ánh xạ 1-1 theo từng nền tảng:
  - Một API key đang hoạt động cho phép liên kết tối đa **1 tài khoản Telegram** và **1 tài khoản Zalo** đồng thời cho cùng một tài khoản hệ thống.
  - Mỗi định danh người dùng trên mỗi nền tảng nhắn tin tại một thời điểm chỉ gắn với tối đa **1 tài khoản hệ thống**.
  - Nếu một tài khoản Telegram/Zalo thứ hai gửi cùng API key khi nền tảng tương ứng đã có liên kết đang hoạt động, hệ thống PHẢI từ chối và hướng dẫn người dùng hủy liên kết cũ hoặc tạo lại API key trên trang web trước khi liên kết tài khoản mới.
- **FR-004**: Chatbot PHẢI vận hành theo hình thức **menu nút bấm nhanh và bộ lệnh/từ khóa cố định** rõ ràng, nhất quán giữa Telegram và Zalo Bot (tối thiểu gồm: khởi động/menu chính, liên kết bằng API key, xem thông tin cá nhân, xem điểm học tập, xem chi tiết điểm theo học kỳ, cập nhật điểm từ cổng trường, tra cứu hồ sơ/điểm theo Mã sinh viên dành riêng cho Quản trị viên, hủy liên kết và trợ giúp).
- **FR-005**: Khi người dùng đã liên kết tài khoản chọn chức năng **kiểm tra thông tin cá nhân hiện tại**, chatbot PHẢI trả về bản tóm tắt hồ sơ hiện hành của chính người dùng đó gồm: Họ và tên, Mã sinh viên, Lớp quản lý, Ngày sinh, Giới tính, Trạng thái học tập, Số điện thoại, Email, Nơi sinh, Vai trò trên hệ thống và trạng thái liên kết các cổng trường (QLDTTX, PTIT S-Link, LMS PTTC1). Với tài khoản không có hồ sơ sinh viên đi kèm, chatbot PHẢI trả về thông tin tài khoản hiện có mà không báo lỗi.
- **FR-006**: Khi hiển thị thông tin cá nhân trong khung chat, hệ thống PHẢI ẩn hoặc che bớt thông tin định danh đặc biệt nhạy cảm (như số CCCD/CMND) và không bao giờ hiển thị lại mật khẩu hay giá trị nguyên văn của API key chatbot.
- **FR-007**: Khi người dùng đã liên kết tài khoản chọn chức năng **kiểm tra điểm**, chatbot PHẢI trả về ngay bản tổng quan kết quả học tập đã đồng bộ sẵn của chính người dùng đó gồm: GPA tích lũy hệ 4, GPA tích lũy hệ 10, tín chỉ tích lũy / đạt / đăng ký, xếp loại học lực, thống kê số môn đạt / chưa đạt / đang học, nguồn dữ liệu điểm và thời điểm đồng bộ gần nhất; đồng thời cung cấp nút/lệnh **Cập nhật từ cổng trường** cho phép người dùng đã liên kết cổng chủ động kéo điểm mới nhất ngay trong chatbot (kèm giới hạn giãn cách giữa các lần cập nhật cho mỗi người dùng/nguồn và bảo toàn dữ liệu cũ nếu cổng trường gặp sự cố).
- **FR-008**: Chatbot PHẢI cho phép người dùng chọn xem **chi tiết điểm các môn theo từng học kỳ** ở mức gọn nhẹ (mã/tên môn, số tín chỉ, điểm tổng kết hệ 10, điểm chữ/hệ 4 và trạng thái đạt/chưa đạt) từ kết quả điểm của chính mình, và tự động phân trang hoặc tách tin nhắn hợp lý khi danh sách vượt quá giới hạn hiển thị của Telegram hoặc Zalo Bot. (Điểm thành phần chi tiết từng môn như chuyên cần/giữa kỳ/bài tập không nằm trong phạm vi giai đoạn 1.)
- **FR-009**: Khi người dùng có dữ liệu điểm từ nhiều nguồn (QLDTTX và PTIT S-Link), chatbot PHẢI hiển thị rõ nguồn dữ liệu hiện tại (ưu tiên QLDTTX mặc định) và cung cấp nút/lệnh cho phép người dùng chọn xem nguồn điểm còn lại.
- **FR-010**: Hệ thống PHẢI tuân thủ nghiêm ngặt quy tắc phân quyền và bảo mật dữ liệu hiện hành:
  - **Sinh viên** và **Lớp trưởng** chỉ được tra cứu thông tin cá nhân và điểm của chính tài khoản đã liên kết; mọi yêu cầu tra cứu hộ Mã sinh viên khác đều PHẢI bị từ chối mà không tiết lộ thông tin tồn tại của sinh viên đó.
  - **Quản trị viên** (trong cuộc trò chuyện riêng 1-1) ngoài tra cứu của chính mình còn được phép dùng lệnh tra cứu **hồ sơ cá nhân** và **bảng điểm đã đồng bộ** (tổng quan và danh sách môn theo học kỳ, bao gồm cả điểm QLDTTX đã đồng bộ cho sinh viên chưa liên kết cổng hoặc chưa có tài khoản hệ thống) theo **Mã sinh viên**; thông tin đặc biệt nhạy cảm như số CCCD/CMND vẫn PHẢI được ẩn hoặc che bớt trong khung chat.
  - Dữ liệu điểm QLDTTX được đồng bộ ngầm chỉ dành cho Quản trị viên (khi sinh viên chưa liên kết cổng QLDTTX) tuyệt đối KHÔNG được hiển thị cho Sinh viên hoặc Lớp trưởng qua chatbot; chatbot PHẢI thông báo chưa liên kết cổng trường và hướng dẫn liên kết trên trang web.
  - Chatbot PHẢI từ chối liên kết bằng API key cũng như từ chối trả về mọi thông tin cá nhân và điểm số (cả tra cứu cá nhân lẫn tra cứu của Quản trị viên) trong các cuộc trò chuyện nhóm công khai; nếu phát hiện lệnh chứa API key trong nhóm, chatbot PHẢI cảnh báo người dùng thu hồi/cấp lại API key trên trang web.
  - Hệ thống PHẢI áp dụng giới hạn số lần nhập sai API key liên tiếp để ngăn chặn hành vi dò đoán mã khóa.
  - Tài khoản hệ thống bị khóa hoặc tạm ngưng PHẢI bị từ chối truy xuất dữ liệu ngay lập tức trên cả hai kênh.
- **FR-011**: Hệ thống PHẢI cho phép người dùng chủ động **hủy liên kết riêng từng kênh** (Telegram hoặc Zalo Bot) bất cứ lúc nào từ trong chatbot hoặc từ trang web, có hiệu lực tức thì cho kênh đó mà không làm gián đoạn kênh còn lại.
- **FR-012**: Hệ thống PHẢI đảm bảo toàn bộ dữ liệu thông tin cá nhân và điểm trả về trên Telegram và Zalo Bot là hoàn toàn nhất quán với dữ liệu hiển thị cho chính người dùng đó trên trang web tại cùng thời điểm.
- **FR-013**: Chatbot PHẢI xử lý duyên dáng mọi tin nhắn không thuộc bộ lệnh/nút bấm hỗ trợ, tệp/nhãn dán không hỗ trợ hoặc yêu cầu thuộc tính năng chưa triển khai bằng phản hồi tiếng Việt thân thiện, nêu rõ phạm vi hiện có và hiển thị lại menu gợi ý thao tác hợp lệ.
- **FR-014**: Hệ thống PHẢI ghi nhận nhật ký các sự kiện quan trọng của chatbot (tạo/cấp lại/thu hồi API key, liên kết/hủy liên kết kênh, lỗi xác thực API key thất bại, lượt tra cứu theo loại tính năng và lượt Quản trị viên tra cứu theo Mã sinh viên) mà tuyệt đối KHÔNG lưu giá trị nguyên văn của API key hay mật khẩu vào nhật ký, đồng thời duy trì hoạt động song song không xung đột với tính năng gửi thông báo Telegram hiện có.

### Key Entities *(include if feature involves data)*

- **API Key Chatbot Cá nhân (Personal Chatbot API Key)**: Mã khóa xác thực riêng gắn với một tài khoản người dùng hệ thống, gồm: tài khoản sở hữu, phần nhận diện rút gọn để người dùng đối chiếu (không lưu/hiển thị công khai nguyên văn sau khi tạo), trạng thái hiệu lực (đang hoạt động / đã thu hồi), thời điểm tạo, thời điểm sử dụng gần nhất và thời điểm thu hồi (nếu có).
- **Liên kết Kênh Chatbot (Chatbot Channel Link)**: Đại diện cho mối liên kết 1-1 theo từng nền tảng giữa một tài khoản người dùng hệ thống với một tài khoản nhắn tin cụ thể (Telegram hoặc Zalo Bot), gồm: nền tảng, định danh người dùng trên nền tảng nhắn tin, tài khoản hệ thống tương ứng, API key đã dùng để liên kết, trạng thái hoạt động, thời điểm liên kết và thời điểm tương tác gần nhất; đảm bảo duy nhất theo cả cặp `(tài khoản hệ thống, nền tảng)` lẫn cặp `(nền tảng, định danh người dùng nhắn tin)` đối với các liên kết đang hoạt động.
- **Tóm tắt Hồ sơ Cá nhân (Personal Profile Summary)**: Tập hợp thông tin hiển thị an toàn của người dùng cho khung chat (thông tin định danh cơ bản, lớp học, trạng thái học tập, liên hệ, vai trò và trạng thái liên kết các cổng trường — đã loại bỏ/che thông tin quá nhạy cảm).
- **Tóm tắt & Chi tiết Điểm Học tập (Academic Grade Summary & Term Detail)**: Kết quả học tập đã được đồng bộ hợp lệ của người dùng theo từng nguồn (QLDTTX, PTIT S-Link), gồm các chỉ số tổng hợp (GPA hệ 4/hệ 10, tín chỉ, xếp loại, thống kê môn), danh sách điểm từng môn theo học kỳ và mốc thời gian đồng bộ gần nhất.
- **Nhật ký Tương tác & Bảo mật Chatbot (Chatbot Audit Log)**: Ghi nhận lịch sử các sự kiện quản lý API key, liên kết/hủy liên kết, cảnh báo nhập sai API key và lượt yêu cầu tra cứu trên từng nền tảng nhằm phục vụ theo dõi vận hành, bảo mật và đánh giá mức độ sử dụng.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: **100%** người dùng có tài khoản hợp lệ có thể tạo API key chatbot trên web, liên kết thành công trên Telegram hoặc Zalo Bot và thực hiện lần tra cứu đầu tiên trong vòng dưới **2 phút**.
- **SC-002**: **95%** yêu cầu tra cứu thông tin cá nhân hiện tại và điểm học tập (từ dữ liệu đã đồng bộ) nhận được phản hồi đầy đủ trong vòng dưới **3 giây** trên cả Telegram và Zalo Bot.
- **SC-003**: **100%** dữ liệu thông tin cá nhân và điểm học tập (GPA hệ 4, GPA hệ 10, tín chỉ, xếp loại, điểm từng môn theo học kỳ) trả về trên Telegram và Zalo Bot khớp chính xác với dữ liệu hiển thị cho chính người dùng đó trên trang web tại cùng thời điểm.
- **SC-004**: **0** sự cố rò rỉ dữ liệu quyền riêng tư — **0%** trường hợp người dùng chưa liên kết, dùng API key đã thu hồi, tài khoản bị khóa, nhóm chat chung, hoặc Sinh viên/Lớp trưởng có thể xem được thông tin cá nhân hay điểm không thuộc quyền truy cập của mình (chỉ Quản trị viên trong chat riêng 1-1 mới được phép tra cứu sinh viên khác theo Mã sinh viên).
- **SC-005**: **90%** người dùng thử nghiệm hoàn thành thành công cả hai tác vụ (xem thông tin cá nhân và xem điểm học tập) ngay ở lần thử đầu tiên thông qua menu nút bấm và lệnh hướng dẫn mà không cần hỗ trợ trực tiếp từ quản trị viên.
- **SC-006**: **0%** gián đoạn đối với tính năng gửi thông báo tự động qua Telegram hiện hữu của hệ thống sau khi đưa chatbot vào hoạt động.

## Assumptions

- **Phạm vi tính năng giai đoạn 1**: Phiên bản đầu tiên tập trung trọn vẹn vào 2 nhóm chức năng tra cứu chính là **kiểm tra thông tin cá nhân hiện tại** và **kiểm tra điểm học tập** (tổng quan học tập, danh sách điểm tổng kết các môn theo từng học kỳ và nút cập nhật điểm từ cổng trường), bổ sung lệnh tra cứu hồ sơ & điểm đã đồng bộ theo Mã sinh viên dành riêng cho **Quản trị viên**, kèm quản lý API key chatbot cá nhân, liên kết/hủy liên kết kênh và menu trợ giúp. Các tính năng mở rộng khác (điểm thành phần chi tiết từng môn, tra cứu thời khóa biểu, lịch thi, tiến độ LMS, nhắc hẹn, đăng ký môn học...) thuộc các giai đoạn tiếp theo và nằm ngoài phạm vi triển khai đợt này.
- **Mỗi tài khoản duy trì tối đa một API key chatbot đang hoạt động tại một thời điểm**: Thiết kế đơn giản, dễ quản lý cho sinh viên — một API key dùng được cho cả Telegram lẫn Zalo Bot của chính người dùng đó; khi cần đổi khóa vì lý do bảo mật, thao tác tạo lại sẽ thay thế và vô hiệu hóa ngay khóa cũ.
- **Độ mới của dữ liệu**: Mặc định chatbot trả về tức thì dữ liệu hồ sơ và điểm đã được đồng bộ sẵn trên hệ thống (kèm dấu thời gian đồng bộ gần nhất); với người dùng đã liên kết cổng trường (QLDTTX / PTIT S-Link), chatbot bổ sung nút **Cập nhật từ cổng trường** để chủ động kéo điểm mới nhất ngay trong khung chat kèm thời gian giãn cách tối thiểu (mặc định 5 phút mỗi lần/nguồn) nhằm bảo vệ ổn định cho cổng trường.
- **Nguồn dữ liệu điểm**: Mặc định ưu tiên hiển thị **Điểm QLDTTX** (nguồn điểm chính của hệ thống) và hỗ trợ xem thêm **Điểm PTIT S-Link** nếu người dùng đã liên kết và có dữ liệu S-Link; không bao gồm điểm tiến độ LMS trong khái niệm "điểm" ở giai đoạn đầu.
- **Khả năng hiển thị nút bấm theo từng nền tảng**: Cả Telegram Bot và Zalo Bot đều hỗ trợ menu nút bấm và lệnh cố định; nếu một nền tảng có giới hạn về số nút trên mỗi dòng hoặc định dạng tin nhắn, bố cục hiển thị được điều chỉnh phù hợp mà vẫn giữ đầy đủ các lệnh tương đương để người dùng gõ tay hoặc bấm chọn.
- **Ngôn ngữ hiển thị**: Toàn bộ nội dung chào mừng, hướng dẫn, kết quả tra cứu và thông báo lỗi của chatbot được trình bày bằng **tiếng Việt** thống nhất với ngôn ngữ của trang web.
- **Tái sử dụng tài khoản & hạ tầng quản trị hiện có**: Chỉ người dùng đã có tài khoản hoạt động trên hệ thống mới có thể tạo API key và sử dụng chatbot (không tạo tài khoản hệ thống mới từ chatbot). Kênh Telegram chatbot dùng chung trực tiếp với Bot Telegram hệ thống hiện có; quản trị viên cấu hình thêm Zalo Bot độc lập và có thể kích hoạt/tạm ngưng riêng chức năng chatbot cho từng kênh trên trang quản trị hệ thống.
- **Quyền riêng tư trong nhóm chat**: Chatbot chỉ phục vụ liên kết tài khoản và tra cứu dữ liệu cá nhân/điểm trong cuộc trò chuyện riêng 1-1 giữa người dùng và chatbot.
