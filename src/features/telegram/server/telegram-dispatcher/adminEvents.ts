import { getTelegramAdminConfig } from '@/src/lib/globalConfig';
import { sendTelegramMessage, resolveEffectiveBotToken } from '../telegramServerService';
import { getVietnamTime } from './dateUtils';

// ─────────────────────────────────────────────────────────────────────────────
// 8. EVENT: NEW USER REGISTRATION NOTIFICATION TO ADMIN (Dùng telegram_admin)
// ─────────────────────────────────────────────────────────────────────────────
export async function dispatchNewUserRegistered(params: {
  username: string;
  fullName: string;
  lop?: string | null;
  phoneNumber?: string | null;
  note?: string | null;
  status?: string;
  ip?: string | null;
}) {
  try {
    const adminConfig = await getTelegramAdminConfig();
    if (!adminConfig || !adminConfig.isEnabled || adminConfig.notifyOnNewUser === false || !adminConfig.chatId) {
      return { sent: false, reason: 'Admin telegram notification is disabled or not configured' };
    }

    const { token: effectiveToken } = await resolveEffectiveBotToken(adminConfig.botToken || undefined);
    if (!effectiveToken) {
      return { sent: false, reason: 'No effective telegram bot token found' };
    }

    const nowVN = getVietnamTime();
    const isAutoApproved = params.status === 'APPROVED' || (params.note && params.note.includes('Tự động duyệt'));
    const statusBadge = isAutoApproved
      ? '⚡ <b>TỰ ĐỘNG KÍCH HOẠT & LIÊN KẾT QLHT (Mật khẩu khớp Cổng QLDTTX)</b>'
      : params.status === 'APPROVED'
      ? '✅ <b>Đã được phê duyệt</b>'
      : '⏳ <b>Đang chờ Admin xét duyệt thủ công</b>';

    const messageHtml = `✨ <b>[THÔNG BÁO] ${isAutoApproved ? 'TỰ ĐỘNG KÍCH HOẠT TÀI KHOẢN MỚI' : 'CÓ NGƯỜI ĐĂNG KÝ TÀI KHOẢN MỚI'}</b>\n━━━━━━━━━━━━━━━━━━━━━━━━━\n👤 Họ và tên: <b>${params.fullName}</b>\n🎓 Mã sinh viên: <code>${params.username}</code>\n🏫 Lớp học: <b>${params.lop || 'Chưa phân lớp'}</b>\n📱 Số điện thoại: <code>${params.phoneNumber || 'Chưa cập nhật'}</code>\n📝 Trạng thái: ${statusBadge}\n${params.note ? `💬 Ghi chú: <i>${params.note}</i>\n` : ''}${params.ip ? `🌐 Địa chỉ IP: <code>${params.ip}</code>\n` : ''}━━━━━━━━━━━━━━━━━━━━━━━━━\n⏰ <i>Thời gian: ${nowVN.toLocaleTimeString('vi-VN')} - ${nowVN.toLocaleDateString('vi-VN')}</i>\n🛡️ <i>Cổng quản trị PTIT EduSync</i>`;

    const sendRes = await sendTelegramMessage({
      botToken: effectiveToken,
      chatId: adminConfig.chatId,
      text: messageHtml,
      options: {
        threadId: adminConfig.threadId ? Number(adminConfig.threadId) : undefined,
      },
    });

    return { sent: sendRes.success, error: sendRes.error };
  } catch (err: any) {
    console.error('[TelegramDispatcher] dispatchNewUserRegistered error:', err);
    return { sent: false, error: err.message };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 9. EVENT: EXAM BATCH IMPORT NOTIFICATION TO ADMIN (Dùng telegram_admin)
// ─────────────────────────────────────────────────────────────────────────────
export async function dispatchExamBatchImportedToAdmin(params: {
  batchCode: string;
  batchName: string;
  adminUsername: string;
  totalRecords: number;
  totalStudents: number;
}) {
  try {
    const adminConfig = await getTelegramAdminConfig();
    if (!adminConfig || !adminConfig.isEnabled || adminConfig.notifyOnExamBatchImport === false || !adminConfig.chatId) {
      return { sent: false, reason: 'Exam batch import notification is disabled' };
    }

    const { token: effectiveToken } = await resolveEffectiveBotToken(adminConfig.botToken || undefined);
    if (!effectiveToken) {
      return { sent: false, reason: 'No effective bot token' };
    }

    const nowVN = getVietnamTime();
    const messageHtml = `📥 <b>[THÔNG BÁO] IMPORT ĐỢT THI MỚI THÀNH CÔNG</b>\n━━━━━━━━━━━━━━━━━━━━━━━━━\n🏷️ Đợt thi: <b>${params.batchName}</b> (<code>${params.batchCode}</code>)\n👤 Người import: <b>${params.adminUsername}</b> (Admin)\n📊 Tổng số bản ghi thi: <b>${params.totalRecords.toLocaleString('vi-VN')}</b>\n👥 Tổng số sinh viên liên quan: <b>${params.totalStudents.toLocaleString('vi-VN')}</b> sinh viên\n━━━━━━━━━━━━━━━━━━━━━━━━━\n⏰ <i>Thời gian: ${nowVN.toLocaleTimeString('vi-VN')} - ${nowVN.toLocaleDateString('vi-VN')}</i>\n🛡️ <i>PTIT EduSync System Notice</i>`;

    const sendRes = await sendTelegramMessage({
      botToken: effectiveToken,
      chatId: adminConfig.chatId,
      text: messageHtml,
      options: {
        threadId: adminConfig.threadId ? Number(adminConfig.threadId) : undefined,
      },
    });

    return { sent: sendRes.success, error: sendRes.error };
  } catch (err: any) {
    console.error('[TelegramDispatcher] dispatchExamBatchImportedToAdmin error:', err);
    return { sent: false, error: err.message };
  }
}
