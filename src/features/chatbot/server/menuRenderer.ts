import { CHATBOT_CALLBACK, CHATBOT_PLATFORM_LABELS } from './constants';
import type {
  ChatbotButton,
  ChatbotPlatform,
  ChatbotReply,
  ChatbotRoleContext,
} from './types';

/**
 * Dynamic Main Menu buttons:
 * - Always shows the 5 Student buttons (Profile, Grades, Exam Schedule, Timetable, LMS Progress).
 * - Dynamically adds role sub-menu entry button(s) for Class Monitor and/or Admin.
 * - Ends with Help & Unlink.
 */
export function buildMainMenuButtons(roles?: Partial<ChatbotRoleContext>): ChatbotButton[][] {
  const rows: ChatbotButton[][] = [
    [
      { label: '👤 Thông tin cá nhân', callbackData: CHATBOT_CALLBACK.PROFILE, commandHint: '/info' },
      { label: '📊 Xem điểm', callbackData: CHATBOT_CALLBACK.GRADES_QLDTTX, commandHint: '/diem' },
    ],
    [
      { label: '📝 Lịch thi', callbackData: CHATBOT_CALLBACK.EXAM_NEAREST_AUTO, commandHint: '/lichthi' },
      { label: '📅 Thời khóa biểu', callbackData: CHATBOT_CALLBACK.TKB_DEFAULT, commandHint: '/tkb' },
    ],
    [
      { label: '🎓 Tiến độ LMS', callbackData: CHATBOT_CALLBACK.LMS_ALL, commandHint: '/lms' },
    ],
  ];

  if (roles?.isMonitor) {
    const classSuffix = roles.maLop?.trim() ? ` (${roles.maLop.trim()})` : '';
    rows.push([
      {
        label: `📋 Menu Lớp trưởng${classSuffix}`,
        callbackData: CHATBOT_CALLBACK.ROLE_MONITOR_MENU,
        commandHint: '/menu_loptruong',
      },
    ]);
  }

  if (roles?.isAdmin) {
    rows.push([
      {
        label: '🛡️ Menu Quản trị viên',
        callbackData: CHATBOT_CALLBACK.ROLE_ADMIN_MENU,
        commandHint: '/menu_admin',
      },
    ]);
  }

  rows.push([
    { label: '❓ Trợ giúp', callbackData: CHATBOT_CALLBACK.HELP, commandHint: '/help' },
    { label: '🔌 Hủy liên kết', callbackData: CHATBOT_CALLBACK.UNLINK, commandHint: '/unlink' },
  ]);

  return rows;
}

export function buildUnlinkedGuidanceReply(
  platform: ChatbotPlatform,
  extraNotice?: string,
  options?: { resetTelegramCommands?: boolean }
): ChatbotReply {
  const platformLabel = CHATBOT_PLATFORM_LABELS[platform];
  const lines: string[] = [];
  if (extraNotice) {
    lines.push(extraNotice, '');
  }
  lines.push(
    `👋 <b>Chào mừng đến với Chatbot PTIT EduSync (${platformLabel})!</b>`,
    '',
    '🔒 Tài khoản nhắn tin này <b>chưa được liên kết</b> với tài khoản hệ thống.',
    '',
    '📌 <b>Cách liên kết nhanh bằng API key chatbot:</b>',
    '1. Đăng nhập trang web PTIT EduSync → vào <b>Hồ sơ cá nhân → Chatbot</b>.',
    '2. Bấm <b>Tạo API Key Chatbot</b> và sao chép mã khóa (<code>ptit_cb_...</code>).',
    '3. Gửi lệnh vào khung chat riêng (1-1) này:',
    '   <code>/link &lt;API_KEY_CỦA_BẠN&gt;</code>',
    '',
    '✨ <b>Tính năng hiện hỗ trợ:</b>',
    '• Kiểm tra thông tin cá nhân hiện tại (<code>/info</code>)',
    '• Xem điểm học tập & danh sách học kỳ (<code>/diem</code>)',
    '• Tra cứu lịch thi sắp tới gần nhất & lịch thi hiện tại (<code>/lichthi</code>)',
    '• Xem Thời khóa biểu & Lịch học kèm nhắc hẹn (<code>/tkb</code>)',
    '• Theo dõi Tiến độ học tập LMS (<code>/lms</code>)',
    '',
    '⚠️ <i>Tuyệt đối không gửi API key vào nhóm chat chung.</i>'
  );
  return {
    text: lines.join('\n'),
    ...(options?.resetTelegramCommands ? { telegramCommandSync: { mode: 'RESET' as const } } : {}),
  };
}

export function buildLinkedMenuReply(params: {
  username: string;
  isAdmin: boolean;
  isMonitor: boolean;
  maLop?: string | null;
  greetingPrefix?: string;
}): ChatbotReply {
  const { username, isAdmin, isMonitor, maLop, greetingPrefix } = params;
  const lines: string[] = [];
  if (greetingPrefix) {
    lines.push(greetingPrefix, '');
  }

  const roleLabels: string[] = ['Sinh viên'];
  if (isMonitor) {
    roleLabels.push(maLop ? `Lớp trưởng (${maLop})` : 'Lớp trưởng');
  }
  if (isAdmin) {
    roleLabels.push('Quản trị viên (Admin)');
  }

  let sectionNo = 1;

  lines.push(
    '🤖 <b>MENU CHÍNH — CHATBOT PTIT EDUSYNC</b>',
    `👤 Tài khoản đang liên kết: <b>${username}</b>`,
    `🎭 Vai trò: <b>${roleLabels.join(' • ')}</b>`,
    '',
    `👨‍🎓 <b>${sectionNo}. Lệnh Sinh viên (dữ liệu cá nhân):</b>`,
    '• <code>/info</code> (hoặc <code>1</code>) — Xem thông tin cá nhân hiện tại',
    '• <code>/diem</code> (hoặc <code>2</code>) — Xem tổng quan điểm & danh sách học kỳ (<code>/diem 1</code>, <code>/diem_slink</code>)',
    '• <code>/lichthi</code> (hoặc <code>3</code>) — Xem lịch thi sắp tới gần nhất (<code>/lichthihientai</code> xem toàn bộ)',
    '• <code>/tkb</code> (hoặc <code>4</code>) — Xem lịch học hôm nay, sắp tới & nhắc hẹn (<code>/tkb tuannay</code>, <code>/tkb tuansau</code>, <code>/tkb mon</code>)',
    '• <code>/lms</code> (hoặc <code>5</code>) — Xem tiến độ học tập LMS (<code>/lms chuaxong</code> lọc môn chưa xong)',
    '• <code>/refresh</code> • <code>/capnhat_lichthi</code> • <code>/capnhat_tkb</code> • <code>/capnhat_lms</code> — Làm mới từ cổng trường/LMS',
    '• <code>/unlink</code> — Hủy liên kết kênh chatbot này • <code>/help</code> — Xem trợ giúp'
  );

  if (isMonitor) {
    sectionNo++;
    const classSuffix = maLop ? ` — lớp ${maLop}` : '';
    lines.push(
      '',
      `📋 <b>${sectionNo}. Lệnh Lớp trưởng${classSuffix} (tra cứu SV cùng lớp, chỉ chat 1-1):</b>`,
      '• Bấm nút <b>📋 Menu Lớp trưởng</b> bên dưới hoặc gửi <code>/menu_loptruong</code> để chọn SV trong lớp / tìm nhanh không cần gõ cú pháp',
      '• <code>/lop_sv</code> — Mở danh sách sinh viên trong lớp dạng nút bấm',
      '• <code>/lichthisv &lt;MãSV&gt; [all]</code> — Tra cứu lịch thi của sinh viên trong lớp',
      '• <code>/tkbsv &lt;MãSV&gt; [homnay|tuannay|tuansau|mon]</code> — Tra cứu thời khóa biểu của sinh viên trong lớp',
      '• <code>/lmssv &lt;MãSV&gt; [chuaxong]</code> — Tra cứu tiến độ LMS của sinh viên trong lớp'
    );
  }

  if (isAdmin) {
    sectionNo++;
    lines.push(
      '',
      `🛡️ <b>${sectionNo}. Lệnh Quản trị viên / Admin (tra cứu toàn hệ thống, chỉ chat 1-1):</b>`,
      '• Bấm nút <b>🛡️ Menu Quản trị viên</b> bên dưới hoặc gửi <code>/menu_admin</code> để tra cứu nhanh bằng nút bấm (hỗ trợ Mã SV hoặc tên)',
      '• <code>/sv &lt;MãSV&gt;</code> — Tra cứu hồ sơ bất kỳ sinh viên nào theo Mã SV',
      '• <code>/diemsv &lt;MãSV&gt; [số_HK]</code> — Tra cứu điểm đã đồng bộ theo Mã SV',
      '• <code>/lichthisv &lt;MãSV&gt; [all]</code> — Tra cứu lịch thi bất kỳ sinh viên nào',
      '• <code>/tkbsv &lt;MãSV&gt; [homnay|tuannay|tuansau|mon]</code> — Tra cứu thời khóa biểu bất kỳ sinh viên nào',
      '• <code>/lmssv &lt;MãSV&gt; [chuaxong]</code> — Tra cứu tiến độ LMS bất kỳ sinh viên nào'
    );
  }

  return {
    text: lines.join('\n'),
    buttons: buildMainMenuButtons({ isAdmin, isMonitor, maLop }),
    telegramCommandSync: { mode: 'SYNC', isAdmin, isMonitor },
  };
}

export function buildUnsupportedAttachmentReply(roles?: Partial<ChatbotRoleContext>): ChatbotReply {
  return {
    text:
      'ℹ️ Chatbot hiện chỉ hỗ trợ tin nhắn văn bản, nút bấm nhanh và các lệnh cố định (chưa xử lý hình ảnh, nhãn dán hay tệp đính kèm).\n' +
      'Bạn có thể tra cứu <b>thông tin cá nhân</b> (<code>/info</code>), <b>điểm học tập</b> (<code>/diem</code>), <b>lịch thi</b> (<code>/lichthi</code>), <b>thời khóa biểu</b> (<code>/tkb</code>) và <b>tiến độ LMS</b> (<code>/lms</code>).',
    buttons: buildMainMenuButtons(roles),
  };
}

export function buildUnknownCommandReply(roles?: Partial<ChatbotRoleContext>): ChatbotReply {
  return {
    text:
      'ℹ️ Xin lỗi, chatbot chưa nhận diện được yêu cầu này. Hiện tại chatbot hỗ trợ tra cứu <b>thông tin cá nhân</b>, <b>điểm học tập</b>, <b>lịch thi</b>, <b>thời khóa biểu & lịch học</b> và <b>tiến độ LMS</b> qua menu nút bấm và các lệnh cố định.\n' +
      'Vui lòng chọn chức năng bên dưới hoặc gửi <code>/help</code> để xem danh sách lệnh.',
    buttons: buildMainMenuButtons(roles),
  };
}
