export type FlowActionNoteKey =
  | 'SYNC_ALL'
  | 'QUICK_REGISTER'
  | 'QUICK_CANCEL'
  | 'IMPORT_FLOW'
  | 'PULL_QLDTTX';

export type FlowActionNoteAccent = 'emerald' | 'amber' | 'rose' | 'indigo';

export interface FlowActionNoteSpec {
  title: string;
  summary: string;
  accent: FlowActionNoteAccent;
  bullets: string[];
  caution?: string;
}

export const FLOW_ACTION_NOTES: Record<FlowActionNoteKey, FlowActionNoteSpec> = {
  SYNC_ALL: {
    title: 'Đồng Bộ 2 Chiều Cả Lớp',
    summary:
      'Đối chiếu danh sách môn trên cổng QLDTTX của tất cả sinh viên đang bật Flow với Lớp trưởng (theo từng id_to_hoc) để khớp 100%.',
    accent: 'emerald',
    bullets: [
      'Đăng ký bổ sung các tổ học Lớp trưởng đã có nhưng sinh viên còn thiếu.',
      'Hủy các tổ học thừa mà sinh viên đang có nhưng Lớp trưởng không học hoặc đã hủy.',
      'Đẩy vào Hàng Đợi (Queue) chạy ngầm theo batch; sinh viên chưa lưu tài khoản QLDTTX sẽ tự động SKIP.',
    ],
    caution:
      'Chạy cho toàn bộ thành viên đang BẬT Flow (gồm cả hủy môn thừa và đăng ký môn thiếu). Nên Pull QLDTTX trước để kiểm tra lệch.',
  },
  QUICK_REGISTER: {
    title: 'Flow Đăng Ký Môn Hàng Loạt',
    summary:
      'Gửi lệnh đăng ký cùng 1 tổ học (id_to_hoc) cho toàn bộ sinh viên đang bật Flow và có quyền "Flow Đăng Ký".',
    accent: 'amber',
    bullets: [
      'Nhập trực tiếp id_to_hoc cần đăng ký và tên môn/nhóm tổ (tùy chọn để dễ theo dõi).',
      'Tự động đưa vào Hàng Đợi (Queue) xử lý ngầm và hủy các lệnh Hủy cùng tổ học đang chờ.',
      'Theo dõi tiến độ thành công/thất bại chi tiết từng sinh viên tại tab 4. Hàng Đợi (Queue).',
    ],
  },
  QUICK_CANCEL: {
    title: 'Flow Hủy Môn Hàng Loạt',
    summary:
      'Gửi lệnh hủy cùng 1 tổ học (id_to_hoc) cho toàn bộ sinh viên đang bật Flow và có quyền "Flow Hủy Môn".',
    accent: 'rose',
    bullets: [
      'Nhập chính xác id_to_hoc cần hủy trên cổng QLDTTX.',
      'Tự động hủy các lệnh Đăng ký cùng tổ học đang xếp hàng (QUEUED) trước khi thực thi.',
      'Thao tác chạy qua Hàng Đợi (Queue) và ghi log kết quả cho từng sinh viên.',
    ],
    caution:
      'Slot học phần sẽ được giải phóng ngay sau khi hủy trên QLDTTX — hãy kiểm tra kỹ id_to_hoc trước khi xác nhận.',
  },
  IMPORT_FLOW: {
    title: 'Import Danh Sách Sinh Viên Flow',
    summary:
      'Bật Flow hàng loạt cho nhiều sinh viên cùng lúc từ file CSV hoặc dán danh sách mã SV.',
    accent: 'amber',
    bullets: [
      'Hỗ trợ tải file CSV hoặc nhập nhanh danh sách mã SV theo từng dòng.',
      'Cấu hình sẵn quyền mặc định (Flow Đăng Ký, Flow Hủy Môn, Auto Sync) khi thêm vào lớp.',
      'Hỗ trợ chế độ gộp thêm hoặc thay thế danh sách thành viên đang bật Flow.',
    ],
  },
  PULL_QLDTTX: {
    title: 'Kéo Dữ Liệu Môn Học Từ QLDTTX',
    summary:
      'Cập nhật mới nhất danh sách môn đã đăng ký trên cổng QLDTTX cho Lớp trưởng và toàn bộ sinh viên đã liên kết tài khoản.',
    accent: 'indigo',
    bullets: [
      'Làm mới dữ liệu bảng so sánh khớp/lệch môn và tổng tín chỉ của cả lớp.',
      'Chỉ đọc dữ liệu từ QLDTTX, không thay đổi đăng ký hay hủy môn của sinh viên.',
      'Nên bấm trước khi chạy Đồng Bộ 2 Chiều để nắm rõ tình trạng hiện tại.',
    ],
  },
};
