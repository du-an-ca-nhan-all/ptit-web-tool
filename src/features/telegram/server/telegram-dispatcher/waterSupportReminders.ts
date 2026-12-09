import { prisma } from '@/src/lib/prisma';
import { mapRecordsToAssignments } from '@/src/app/api/envelope-assignments/route/mappers';
import { getUserWaterSupportAssignments } from '@/src/features/envelope-settlement/utils/waterSupportUtils';
import { sendTelegramMessage, resolveEffectiveBotToken } from '../telegramServerService';
import { formatDateVN, getVietnamTime, normalizeDateVN } from './dateUtils';
import {
  buildWaterSupport15mHtml,
  buildWaterSupportSummaryHtml,
  parseExamStartMinutes,
  WaterSupportReminderDuty,
  WaterSupportReminderType,
} from './waterSupportFormatters';

export interface RunWaterSupportRemindersOptions {
  forceAll?: boolean;
  targetDateStr?: string;
  batchCode?: string;
  onlyType?: WaterSupportReminderType;
  username?: string;
}

function parseVNDateToDateObj(ddmmyyyy: string): Date | null {
  const parts = normalizeDateVN(ddmmyyyy).split('/');
  if (parts.length !== 3) return null;
  const [d, m, y] = parts.map((v) => parseInt(v, 10));
  if (isNaN(d) || isNaN(m) || isNaN(y)) return null;
  return new Date(y, m - 1, d);
}

async function filterUnremindedDuties(params: {
  username: string;
  duties: WaterSupportReminderDuty[];
  reminderType: WaterSupportReminderType;
  forceAll?: boolean;
}): Promise<WaterSupportReminderDuty[]> {
  const { username, duties, reminderType, forceAll } = params;
  if (forceAll || duties.length === 0) return duties;

  const existingLogs = await prisma.waterSupportReminderLog.findMany({
    where: {
      username,
      reminderType,
      sessionId: { in: duties.map((d) => d.sessionId) },
    },
    select: { sessionId: true },
  });
  const loggedSet = new Set(existingLogs.map((l) => l.sessionId));
  return duties.filter((d) => !loggedSet.has(d.sessionId));
}

async function logDispatchedWaterReminders(params: {
  username: string;
  duties: WaterSupportReminderDuty[];
  reminderType: WaterSupportReminderType;
  targetDate: string;
}) {
  const { username, duties, reminderType, targetDate } = params;
  for (const duty of duties) {
    const roomInfo = `${duty.room} | ${duty.time} | ${duty.subject || duty.subjectCode}`;
    await prisma.waterSupportReminderLog.upsert({
      where: {
        username_sessionId_reminderType: {
          username,
          sessionId: duty.sessionId,
          reminderType,
        },
      },
      create: { username, sessionId: duty.sessionId, reminderType, targetDate, roomInfo },
      update: { sentAt: new Date(), targetDate, roomInfo },
    });
  }
}

/**
 * Quét và bắn thông báo Telegram cho người hỗ trợ nước uống phòng thi (SV hỗ trợ hoặc Lớp trưởng phụ trách):
 * - Mốc 1: Trước 1 ngày (1_DAY_BEFORE, từ 07:00 VN ngày T-1)
 * - Mốc 2: Đầu ngày thi (SAME_DAY_MORNING, từ 06:00 VN ngày T)
 * - Mốc 3: Trước giờ thi 15 phút (BEFORE_15M, cửa sổ 0 < phút còn lại <= 20)
 */
export async function runWaterSupportReminders(options: RunWaterSupportRemindersOptions = {}) {
  try {
    const nowVN = getVietnamTime();
    const todayStr = options.targetDateStr
      ? normalizeDateVN(options.targetDateStr)
      : formatDateVN(nowVN);
    const baseDateObj = options.targetDateStr
      ? parseVNDateToDateObj(todayStr) || nowVN
      : nowVN;
    const tomorrowStr = formatDateVN(new Date(baseDateObj.getTime() + 24 * 60 * 60 * 1000));
    const nowHourVN = nowVN.getHours();
    const nowMinutesToday = nowHourVN * 60 + nowVN.getMinutes();

    // 1. Chỉ quét trong các đợt thi đang mở (hoặc đợt thi chỉ định)
    const activeBatches = options.batchCode
      ? [{ code: options.batchCode.trim() }]
      : await prisma.examBatch.findMany({
          where: { isActive: true },
          select: { code: true },
        });
    const activeBatchCodes = activeBatches.map((b) => b.code).filter(Boolean);
    const activeBatchSet = new Set(activeBatchCodes.map((c) => c.trim().toUpperCase()));

    if (activeBatchCodes.length === 0) {
      return {
        success: true,
        timestampVN: nowVN.toLocaleString('vi-VN'),
        todayStr,
        tomorrowStr,
        activeBatches: [],
        reminders1DaySent: 0,
        remindersMorningSent: 0,
        reminders15mSent: 0,
        totalRoomsNotified: 0,
        totalSubscribers: 0,
        errors: [],
      };
    }

    const subWhere: any = { isEnabled: true, notifyClassActivity: true };
    if (options.username) {
      subWhere.username = options.username.trim().toUpperCase();
    }

    const [allConfirmations, subscribers] = await Promise.all([
      prisma.roomEnvelopeConfirmation.findMany({ orderBy: { updatedAt: 'desc' } }),
      prisma.telegramConfig.findMany({
        where: subWhere,
        include: { user: { include: { student: true } } },
      }),
    ]);

    // Lọc các phân công có ngày thi là hôm nay hoặc ngày mai và không thuộc đợt thi khác
    const assignmentsList = Object.values(mapRecordsToAssignments(allConfirmations, false));
    const dateMatchedAssignments = assignmentsList.filter((item) => {
      const itemBatch = (item.batchCode || '').trim().toUpperCase();
      if (itemBatch && !activeBatchSet.has(itemBatch)) return false;

      const rawDate = item.date || item.sessionId?.split('|')[1] || '';
      const normDate = normalizeDateVN(rawDate);
      return normDate === todayStr || normDate === tomorrowStr;
    });

    if (dateMatchedAssignments.length === 0 || subscribers.length === 0) {
      return {
        success: true,
        timestampVN: nowVN.toLocaleString('vi-VN'),
        todayStr,
        tomorrowStr,
        activeBatches: activeBatchCodes,
        reminders1DaySent: 0,
        remindersMorningSent: 0,
        reminders15mSent: 0,
        totalRoomsNotified: 0,
        totalSubscribers: subscribers.length,
        errors: [],
      };
    }

    // 2. Lấy ExamRecord của các đợt thi active để xác thực bản ghi cũ & lấy sĩ số / môn thi
    const roomKeys = Array.from(
      new Set(
        dateMatchedAssignments
          .map((d) => (d.room || d.sessionId?.split('|')[0] || '').trim())
          .filter(Boolean)
      )
    );
    const claimerUsernames = Array.from(
      new Set(
        dateMatchedAssignments
          .map((d) => (d.claimedByUsername || '').trim().toUpperCase())
          .filter(Boolean)
      )
    );

    const [examRecords, claimerStudents] = await Promise.all([
      roomKeys.length
        ? prisma.examRecord.findMany({
            where: {
              batchCode: { in: activeBatchCodes },
              mapThi: { in: roomKeys },
            },
            include: {
              student: { select: { maSV: true, trangThai: true } },
            },
          })
        : Promise.resolve([]),
      claimerUsernames.length
        ? prisma.student.findMany({
            where: { maSV: { in: claimerUsernames } },
            select: { maSV: true, hoTen: true, hoLot: true, ten: true, soDienThoai: true },
          })
        : Promise.resolve([]),
    ]);

    const sessionKeysInActiveBatches = new Set<string>();
    const sessionMetaMap = new Map<
      string,
      { subjectCode: string; activeStudents: Set<string>; allStudents: Set<string> }
    >();

    for (const rec of examRecords) {
      const key = `${rec.mapThi || ''}|${rec.ngayThi || ''}|${rec.gioThi || ''}|${rec.tenMH || ''}`;
      sessionKeysInActiveBatches.add(key);

      const status = rec.student?.trangThai;
      if (status && status !== 'DANG_HOC') continue;

      let meta = sessionMetaMap.get(key);
      if (!meta) {
        meta = { subjectCode: rec.maMH || '', activeStudents: new Set(), allStudents: new Set() };
        sessionMetaMap.set(key, meta);
      }
      const svId = rec.maSV.trim().toUpperCase();
      meta.allStudents.add(svId);
      if (!rec.isPostponed) meta.activeStudents.add(svId);
    }

    const activeAssignments = dateMatchedAssignments.filter((item) => {
      const itemBatch = (item.batchCode || '').trim().toUpperCase();
      if (itemBatch && activeBatchSet.has(itemBatch)) return true;
      return sessionKeysInActiveBatches.has(item.sessionId || item.roomKey);
    });

    const claimerMap = new Map(
      claimerStudents.map((st) => [
        st.maSV.trim().toUpperCase(),
        {
          hoTen: st.hoTen || `${st.hoLot || ''} ${st.ten || ''}`.trim() || st.maSV,
          soDienThoai: st.soDienThoai || null,
        },
      ])
    );

    let reminders1DaySent = 0;
    let remindersMorningSent = 0;
    let reminders15mSent = 0;
    let totalRoomsNotified = 0;
    const errors: string[] = [];

    const allow1Day =
      (!options.onlyType || options.onlyType === '1_DAY_BEFORE') &&
      (nowHourVN >= 7 || Boolean(options.forceAll) || options.onlyType === '1_DAY_BEFORE');
    const allowMorning =
      (!options.onlyType || options.onlyType === 'SAME_DAY_MORNING') &&
      (nowHourVN >= 6 || Boolean(options.forceAll) || options.onlyType === 'SAME_DAY_MORNING');
    const allow15m = !options.onlyType || options.onlyType === 'BEFORE_15M';

    // 3. Duyệt từng subscriber đã bật Telegram
    for (const sub of subscribers) {
      const normUsername = sub.username.trim().toUpperCase();
      const userRole = sub.user?.role || '';
      const studentName = sub.user?.student?.hoTen || normUsername;
      const userClass = (sub.user?.student?.maLop || '').trim().toUpperCase();

      const matched = getUserWaterSupportAssignments(activeAssignments, {
        username: normUsername,
        role: userRole,
        isMonitor: userRole.toLowerCase().includes('lop_truong'),
        isAdmin: userRole.toLowerCase().includes('admin'),
        lop: userClass,
        fullName: studentName,
      });
      if (matched.length === 0) continue;

      const effectiveToken = await resolveEffectiveBotToken(sub.botToken)
        .then((res) => res.token)
        .catch(() => null);
      if (!effectiveToken) continue;

      const enrichedDuties: WaterSupportReminderDuty[] = matched
        .map((duty) => {
          const sessionKey = duty.sessionId || duty.roomKey;
          const parts = sessionKey.split('|');
          const room = duty.room || parts[0] || '';
          const date = normalizeDateVN(duty.date || parts[1] || '');
          const time = duty.time || parts[2] || '';
          const subject = duty.subject || parts[3] || '';
          const meta = sessionMetaMap.get(sessionKey);
          const normClaimer = (duty.claimedByUsername || '').trim().toUpperCase();
          const claimer = normClaimer ? claimerMap.get(normClaimer) : undefined;

          return {
            sessionId: sessionKey,
            room,
            date,
            time,
            startMinutes: parseExamStartMinutes(time),
            subjectCode: duty.subjectCode || meta?.subjectCode || '',
            subject,
            assignedClass: duty.assignedClass,
            supportRole: duty.supportRole,
            claimedByName:
              duty.claimedByName || claimer?.hoTen || duty.claimedByUsername || 'Lớp trưởng',
            claimedByPhone: claimer?.soDienThoai || null,
            note: duty.note || null,
            totalStudents: meta?.activeStudents.size || 0,
            isUserInRoom: Boolean(meta?.allStudents.has(normUsername)),
          };
        })
        .sort((a, b) => (a.startMinutes ?? 9999) - (b.startMinutes ?? 9999));

      const threadId = sub.threadId ? Number(sub.threadId) : undefined;

      // Mốc 1: Trước 1 ngày
      if (allow1Day) {
        const tomorrowDuties = enrichedDuties.filter((d) => d.date === tomorrowStr);
        const unreminded1Day = await filterUnremindedDuties({
          username: normUsername,
          duties: tomorrowDuties,
          reminderType: '1_DAY_BEFORE',
          forceAll: options.forceAll,
        });
        if (unreminded1Day.length > 0) {
          const html = buildWaterSupportSummaryHtml({
            kind: '1_DAY_BEFORE',
            studentName,
            username: normUsername,
            classCode: userClass,
            dateStr: tomorrowStr,
            duties: unreminded1Day,
            nowVN,
          });
          const sendRes = await sendTelegramMessage({
            botToken: effectiveToken,
            chatId: sub.chatId,
            text: html,
            options: { threadId },
          });
          if (sendRes.success) {
            await logDispatchedWaterReminders({
              username: normUsername,
              duties: unreminded1Day,
              reminderType: '1_DAY_BEFORE',
              targetDate: tomorrowStr,
            });
            reminders1DaySent++;
            totalRoomsNotified += unreminded1Day.length;
          } else if (sendRes.error) {
            errors.push(`${normUsername} (1_DAY_BEFORE): ${sendRes.error}`);
          }
        }
      }

      // Mốc 2: Đầu ngày thi (từ 06:00 VN, bỏ qua ca đã qua giờ nếu không forceAll)
      const todayDuties = enrichedDuties.filter((d) => d.date === todayStr);
      if (allowMorning && todayDuties.length > 0) {
        const eligibleMorning = options.forceAll
          ? todayDuties
          : todayDuties.filter(
              (d) => d.startMinutes === null || d.startMinutes > nowMinutesToday
            );
        const unremindedMorning = await filterUnremindedDuties({
          username: normUsername,
          duties: eligibleMorning,
          reminderType: 'SAME_DAY_MORNING',
          forceAll: options.forceAll,
        });
        if (unremindedMorning.length > 0) {
          const html = buildWaterSupportSummaryHtml({
            kind: 'SAME_DAY_MORNING',
            studentName,
            username: normUsername,
            classCode: userClass,
            dateStr: todayStr,
            duties: unremindedMorning,
            nowVN,
          });
          const sendRes = await sendTelegramMessage({
            botToken: effectiveToken,
            chatId: sub.chatId,
            text: html,
            options: { threadId },
          });
          if (sendRes.success) {
            await logDispatchedWaterReminders({
              username: normUsername,
              duties: unremindedMorning,
              reminderType: 'SAME_DAY_MORNING',
              targetDate: todayStr,
            });
            remindersMorningSent++;
            totalRoomsNotified += unremindedMorning.length;
          } else if (sendRes.error) {
            errors.push(`${normUsername} (SAME_DAY_MORNING): ${sendRes.error}`);
          }
        }
      }

      // Mốc 3: Trước giờ thi 15 phút (cửa sổ 0 < phút còn lại <= 20 để khớp chu kỳ scheduler 5 phút)
      if (allow15m && todayDuties.length > 0) {
        const eligible15m = todayDuties.filter((d) => {
          if (options.forceAll) return true;
          if (d.startMinutes === null) return false;
          const minutesUntilStart = d.startMinutes - nowMinutesToday;
          return minutesUntilStart > 0 && minutesUntilStart <= 20;
        });

        const unreminded15m = await filterUnremindedDuties({
          username: normUsername,
          duties: eligible15m,
          reminderType: 'BEFORE_15M',
          forceAll: options.forceAll,
        });

        for (const duty of unreminded15m) {
          const minutesRemaining =
            duty.startMinutes !== null ? duty.startMinutes - nowMinutesToday : null;
          const html = buildWaterSupport15mHtml({
            studentName,
            username: normUsername,
            duty,
            minutesRemaining,
            nowVN,
          });
          const sendRes = await sendTelegramMessage({
            botToken: effectiveToken,
            chatId: sub.chatId,
            text: html,
            options: { threadId, priority: 'HIGH' },
          });
          if (sendRes.success) {
            await logDispatchedWaterReminders({
              username: normUsername,
              duties: [duty],
              reminderType: 'BEFORE_15M',
              targetDate: todayStr,
            });
            reminders15mSent++;
            totalRoomsNotified++;
          } else if (sendRes.error) {
            errors.push(`${normUsername} (BEFORE_15M - ${duty.room}): ${sendRes.error}`);
          }
        }
      }
    }

    return {
      success: true,
      timestampVN: nowVN.toLocaleString('vi-VN'),
      todayStr,
      tomorrowStr,
      activeBatches: activeBatchCodes,
      reminders1DaySent,
      remindersMorningSent,
      reminders15mSent,
      totalRoomsNotified,
      totalSubscribers: subscribers.length,
      errors: errors.slice(0, 10),
    };
  } catch (err: any) {
    console.error('runWaterSupportReminders error:', err);
    return {
      success: false,
      error: err.message || 'Lỗi khi quét nhắc hỗ trợ nước phòng thi',
    };
  }
}
