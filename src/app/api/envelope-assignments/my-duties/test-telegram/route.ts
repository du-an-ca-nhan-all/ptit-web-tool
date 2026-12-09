import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/src/lib/prisma';
import { parseJsonBody } from '@/src/lib/requestValidation';
import { getAuthUser } from '../../route/auth';
import { mapRecordsToAssignments } from '../../route/mappers';
import { getUserWaterSupportAssignments } from '@/src/features/envelope-settlement/utils/waterSupportUtils';
import {
  resolveEffectiveBotToken,
  sendTelegramMessage,
} from '@/src/features/telegram/server/telegramServerService';
import {
  formatDateVN,
  getVietnamTime,
  normalizeDateVN,
} from '@/src/features/telegram/server/telegram-dispatcher/dateUtils';
import {
  buildWaterSupport15mHtml,
  buildWaterSupportSummaryHtml,
  parseExamStartMinutes,
  type WaterSupportReminderDuty,
  type WaterSupportReminderType,
} from '@/src/features/telegram/server/telegram-dispatcher/waterSupportFormatters';

const testTelegramSchema = z.object({
  reminderType: z
    .enum(['ALL', '1_DAY_BEFORE', 'SAME_DAY_MORNING', 'BEFORE_15M'])
    .optional()
    .default('BEFORE_15M'),
  sessionId: z.string().trim().optional(),
  batchCode: z.string().trim().optional(),
});

const TYPE_LABELS: Record<WaterSupportReminderType, string> = {
  '1_DAY_BEFORE': 'Trước 1 ngày',
  SAME_DAY_MORNING: 'Đầu ngày',
  BEFORE_15M: 'Trước 15 phút',
};

export async function POST(req: NextRequest) {
  try {
    const authUser = await getAuthUser(req);
    if (!authUser?.username) {
      return NextResponse.json(
        { error: 'Vui lòng đăng nhập để gửi tin nhắn test Telegram' },
        { status: 401 }
      );
    }

    const parsed = await parseJsonBody(req, testTelegramSchema);
    if (!parsed.ok) return parsed.response;
    const { reminderType, sessionId, batchCode } = parsed.data;

    const normUsername = authUser.username.trim().toUpperCase();

    const [telegramConfig, dbUser, dbStudent] = await Promise.all([
      prisma.telegramConfig.findUnique({ where: { username: normUsername } }),
      prisma.user.findUnique({
        where: { username: normUsername },
        select: { username: true, role: true },
      }),
      prisma.student.findUnique({
        where: { maSV: normUsername },
        select: { maSV: true, hoTen: true, hoLot: true, ten: true, maLop: true, soDienThoai: true },
      }),
    ]);

    if (!telegramConfig || !telegramConfig.chatId?.trim()) {
      return NextResponse.json(
        {
          error:
            'Bạn chưa cấu hình Telegram (Chat ID). Vui lòng vào Hồ Sơ Cá Nhân → Telegram để kết nối trước khi test.',
        },
        { status: 400 }
      );
    }

    let effectiveToken: string;
    try {
      const resolved = await resolveEffectiveBotToken(telegramConfig.botToken);
      effectiveToken = resolved.token;
    } catch (err: any) {
      return NextResponse.json(
        {
          error:
            err?.message ||
            'Hệ thống chưa cấu hình Telegram Bot Token. Vui lòng kiểm tra lại cấu hình Telegram.',
        },
        { status: 400 }
      );
    }

    const studentName =
      dbStudent?.hoTen ||
      `${dbStudent?.hoLot || ''} ${dbStudent?.ten || ''}`.trim() ||
      authUser.fullName ||
      normUsername;
    const userClass = (dbStudent?.maLop || authUser.lop || 'Chưa cập nhật').trim().toUpperCase();
    const nowVN = getVietnamTime();
    const todayStr = formatDateVN(nowVN);
    const tomorrowStr = formatDateVN(new Date(nowVN.getTime() + 24 * 60 * 60 * 1000));

    // Tìm phòng thi thật của user để dựng nội dung test (ưu tiên sessionId truyền lên -> phòng của user trong đợt hiện tại -> dữ liệu mẫu)
    let dutyForTest: WaterSupportReminderDuty | null = null;
    let usedSampleData = false;

    const targetConfirmation = sessionId
      ? await prisma.roomEnvelopeConfirmation.findUnique({ where: { sessionId } })
      : null;

    if (targetConfirmation) {
      const parts = targetConfirmation.sessionId.split('|');
      const room = targetConfirmation.room || parts[0] || '';
      const date = normalizeDateVN(targetConfirmation.date || parts[1] || todayStr);
      const time = targetConfirmation.time || parts[2] || '07:30';
      const subject = targetConfirmation.subject || parts[3] || '';
      const normClaimer = (targetConfirmation.claimedByUsername || '').trim().toUpperCase();
      const normAsst = (targetConfirmation.assistantStudentId || '').trim().toUpperCase();

      const [roomExams, claimerStudent] = await Promise.all([
        room
          ? prisma.examRecord.findMany({
              where: {
                mapThi: room,
                ...(batchCode
                  ? { batchCode }
                  : targetConfirmation.batchCode
                  ? { batchCode: targetConfirmation.batchCode }
                  : {}),
              },
              include: { student: { select: { trangThai: true } } },
            })
          : Promise.resolve([]),
        normClaimer
          ? prisma.student.findUnique({
              where: { maSV: normClaimer },
              select: { hoTen: true, hoLot: true, ten: true, soDienThoai: true },
            })
          : Promise.resolve(null),
      ]);

      const activeStudentIds = new Set<string>();
      let isUserInRoom = false;
      let subjectCode = targetConfirmation.subjectCode || '';
      for (const rec of roomExams) {
        const key = `${rec.mapThi || ''}|${rec.ngayThi || ''}|${rec.gioThi || ''}|${rec.tenMH || ''}`;
        if (key !== targetConfirmation.sessionId) continue;
        if (rec.student?.trangThai && rec.student.trangThai !== 'DANG_HOC') continue;
        if (!subjectCode && rec.maMH) subjectCode = rec.maMH;
        const svId = rec.maSV.trim().toUpperCase();
        if (svId === normUsername) isUserInRoom = true;
        if (!rec.isPostponed) activeStudentIds.add(svId);
      }

      dutyForTest = {
        sessionId: targetConfirmation.sessionId,
        room,
        date,
        time,
        startMinutes: parseExamStartMinutes(time),
        subjectCode,
        subject,
        assignedClass: targetConfirmation.assignedClass,
        supportRole: normAsst === normUsername ? 'ASSISTANT' : 'MONITOR',
        claimedByName:
          targetConfirmation.claimedByName ||
          claimerStudent?.hoTen ||
          `${claimerStudent?.hoLot || ''} ${claimerStudent?.ten || ''}`.trim() ||
          normClaimer ||
          'Lớp trưởng',
        claimedByPhone: claimerStudent?.soDienThoai || null,
        note: targetConfirmation.note || null,
        totalStudents: activeStudentIds.size,
        isUserInRoom,
      };
    } else {
      // Thử lấy 1 phân công thật gần nhất của user trong đợt thi đang chọn / active
      const resolvedBatchCode =
        batchCode ||
        (
          await prisma.examBatch.findFirst({
            where: { isActive: true },
            orderBy: { createdAt: 'desc' },
            select: { code: true },
          })
        )?.code ||
        '';

      if (resolvedBatchCode) {
        const allConfirmations = await prisma.roomEnvelopeConfirmation.findMany({
          orderBy: { updatedAt: 'desc' },
        });
        const assignments = Object.values(mapRecordsToAssignments(allConfirmations, false));
        const userRole = dbUser?.role || authUser.role || '';
        const matched = getUserWaterSupportAssignments(assignments, {
          username: normUsername,
          role: userRole,
          isMonitor: Boolean(authUser.isMonitor || userRole.toLowerCase().includes('lop_truong')),
          isAdmin: Boolean(authUser.isAdmin || userRole.toLowerCase().includes('admin')),
          lop: userClass,
          fullName: studentName,
        }).filter((d) => {
          const b = (d.batchCode || '').trim().toUpperCase();
          return !b || b === resolvedBatchCode.trim().toUpperCase();
        });

        const first = matched[0];
        if (first) {
          const sessionKey = first.sessionId || first.roomKey;
          const parts = sessionKey.split('|');
          const normClaimer = (first.claimedByUsername || '').trim().toUpperCase();
          const claimerStudent = normClaimer
            ? await prisma.student.findUnique({
                where: { maSV: normClaimer },
                select: { hoTen: true, hoLot: true, ten: true, soDienThoai: true },
              })
            : null;

          dutyForTest = {
            sessionId: sessionKey,
            room: first.room || parts[0] || '',
            date: normalizeDateVN(first.date || parts[1] || todayStr),
            time: first.time || parts[2] || '07:30',
            startMinutes: parseExamStartMinutes(first.time || parts[2]),
            subjectCode: first.subjectCode || '',
            subject: first.subject || parts[3] || '',
            assignedClass: first.assignedClass,
            supportRole: first.supportRole,
            claimedByName:
              first.claimedByName ||
              claimerStudent?.hoTen ||
              `${claimerStudent?.hoLot || ''} ${claimerStudent?.ten || ''}`.trim() ||
              normClaimer ||
              'Lớp trưởng',
            claimedByPhone: claimerStudent?.soDienThoai || null,
            note: first.note || null,
            totalStudents: 0,
            isUserInRoom: false,
          };
        }
      }
    }

    if (!dutyForTest) {
      usedSampleData = true;
      dutyForTest = {
        sessionId: `A2-201|${todayStr}|07:30|Môn thi mẫu (Test thông báo)`,
        room: 'A2-201',
        date: reminderType === '1_DAY_BEFORE' ? tomorrowStr : todayStr,
        time: '07:30',
        startMinutes: 450,
        subjectCode: 'TEST101',
        subject: 'Môn thi mẫu (Kiểm tra thông báo hỗ trợ nước)',
        assignedClass: userClass || 'D25TXCN11-K',
        supportRole: 'ASSISTANT',
        claimedByName: studentName,
        claimedByPhone: dbStudent?.soDienThoai || null,
        note: 'Tin nhắn test kiểm tra định dạng nhắc hỗ trợ nước uống phòng thi',
        totalStudents: 35,
        isUserInRoom: true,
      };
    }

    const typesToSend: WaterSupportReminderType[] =
      reminderType === 'ALL'
        ? ['1_DAY_BEFORE', 'SAME_DAY_MORNING', 'BEFORE_15M']
        : [reminderType];

    const threadId = telegramConfig.threadId ? Number(telegramConfig.threadId) : undefined;
    const sentTypes: string[] = [];

    for (const kind of typesToSend) {
      const testHeader = `🧪 <b>[TEST THÔNG BÁO HỖ TRỢ NƯỚC - ${TYPE_LABELS[kind].toUpperCase()}]</b>\n`;
      const bodyHtml =
        kind === 'BEFORE_15M'
          ? buildWaterSupport15mHtml({
              studentName,
              username: normUsername,
              duty: dutyForTest,
              minutesRemaining: 15,
              nowVN,
            })
          : buildWaterSupportSummaryHtml({
              kind,
              studentName,
              username: normUsername,
              classCode: userClass,
              dateStr:
                usedSampleData && kind === '1_DAY_BEFORE' ? tomorrowStr : dutyForTest.date || todayStr,
              duties: [dutyForTest],
              nowVN,
            });

      const sendRes = await sendTelegramMessage({
        botToken: effectiveToken,
        chatId: telegramConfig.chatId,
        text: `${testHeader}${bodyHtml}`,
        options: {
          threadId,
          parseMode: 'HTML',
          sendImmediately: true,
        },
      });

      if (!sendRes.success) {
        return NextResponse.json(
          { error: sendRes.error || `Gửi test Telegram thất bại (${TYPE_LABELS[kind]})` },
          { status: 500 }
        );
      }
      sentTypes.push(TYPE_LABELS[kind]);
    }

    return NextResponse.json({
      success: true,
      message: `Đã gửi tin nhắn test Telegram (${sentTypes.join(', ')}) thành công!${
        usedSampleData ? ' (dùng phòng thi mẫu)' : ` (Phòng ${dutyForTest.room})`
      }`,
      sentTypes,
      usedSampleData,
    });
  } catch (error: any) {
    console.error('Error sending water support test telegram:', error);
    return NextResponse.json(
      { error: error?.message || 'Lỗi máy chủ khi gửi tin nhắn test Telegram' },
      { status: 500 }
    );
  }
}
