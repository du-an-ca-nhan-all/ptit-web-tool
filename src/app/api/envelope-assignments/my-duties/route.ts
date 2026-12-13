import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/src/lib/prisma';
import { getAuthUser } from '../route/auth';
import {
  getUserWaterSupportAssignments,
  parseExamDateTime,
} from '@/src/features/envelope-settlement/utils/waterSupportUtils';
import { mapRecordsToAssignments } from '../route/mappers';
import { parseGlobalPricing } from '../../exam-rooms/route/utils';
import { resolveDutyRoomPricing } from './resolveDutyPricing';

export async function GET(req: NextRequest) {
  try {
    const authUser = await getAuthUser(req);
    if (!authUser?.username) {
      return NextResponse.json({ error: 'Vui lòng đăng nhập để xem lịch hỗ trợ nước' }, { status: 401 });
    }

    const normUsername = authUser.username.trim().toUpperCase();
    const { searchParams } = new URL(req.url);
    const requestedBatchCode = (searchParams.get('batchCode') || '').trim();
    const countOnly = searchParams.get('countOnly') === 'true';

    // Xác định đợt thi mục tiêu: ưu tiên batchCode đang chọn từ client, fallback đợt thi đang active
    let targetBatchCode =
      requestedBatchCode && requestedBatchCode.toUpperCase() !== 'ALL'
        ? requestedBatchCode
        : '';

    // Lấy thông tin User + Student từ DB để đảm bảo có role & lớp chính xác nhất
    const [dbUser, dbStudent, allConfirmations, fallbackActiveBatch] = await Promise.all([
      prisma.user.findUnique({
        where: { username: normUsername },
        select: { username: true, role: true },
      }),
      prisma.student.findUnique({
        where: { maSV: normUsername },
        select: {
          maSV: true,
          hoTen: true,
          hoLot: true,
          ten: true,
          maLop: true,
          soDienThoai: true,
        },
      }),
      prisma.roomEnvelopeConfirmation.findMany({
        orderBy: { updatedAt: 'desc' },
      }),
      targetBatchCode
        ? Promise.resolve(null)
        : prisma.examBatch.findFirst({
            where: { isActive: true },
            orderBy: { createdAt: 'desc' },
            select: { code: true },
          }),
    ]);

    if (!targetBatchCode && fallbackActiveBatch?.code) {
      targetBatchCode = fallbackActiveBatch.code;
    }

    const userFullName =
      dbStudent?.hoTen ||
      `${dbStudent?.hoLot || ''} ${dbStudent?.ten || ''}`.trim() ||
      authUser.fullName ||
      normUsername;
    const userClass = (dbStudent?.maLop || authUser.lop || '').trim().toUpperCase();

    const assignmentsMap = mapRecordsToAssignments(allConfirmations, true);
    const matchedDuties = getUserWaterSupportAssignments(Object.values(assignmentsMap), {
      username: normUsername,
      role: dbUser?.role || authUser.role,
      isMonitor: Boolean(authUser.isMonitor || (dbUser?.role || '').toLowerCase().includes('lop_truong')),
      isAdmin: Boolean(authUser.isAdmin || (dbUser?.role || '').toLowerCase().includes('admin')),
      lop: userClass,
      fullName: userFullName,
    });

    const studentProfile = {
      maSV: normUsername,
      hoTen: userFullName,
      maLop: userClass,
      soDienThoai: dbStudent?.soDienThoai || null,
    };

    if (!targetBatchCode || matchedDuties.length === 0) {
      return NextResponse.json({
        success: true,
        batchCode: targetBatchCode || null,
        count: 0,
        ...(countOnly ? {} : { student: studentProfile, duties: [] }),
      });
    }

    // Loại trước các phân công đã gắn rõ batchCode khác với đợt thi đang chọn
    const normTargetBatch = targetBatchCode.trim().toUpperCase();
    const candidateDuties = matchedDuties.filter((d) => {
      const dutyBatch = (d.batchCode || '').trim().toUpperCase();
      return !dutyBatch || dutyBatch === normTargetBatch;
    });

    if (candidateDuties.length === 0) {
      return NextResponse.json({
        success: true,
        batchCode: targetBatchCode,
        count: 0,
        ...(countOnly ? {} : { student: studentProfile, duties: [] }),
      });
    }

    // Chế độ chỉ đếm số phòng (dùng cho badge Sidebar): chỉ query ExamRecord nếu có bản ghi cũ chưa lưu batchCode
    if (countOnly) {
      const legacyDuties = candidateDuties.filter((d) => !(d.batchCode || '').trim());
      const sessionKeysInBatch = new Set<string>();

      if (legacyDuties.length > 0) {
        const legacyRoomKeys = Array.from(
          new Set(
            legacyDuties
              .map((d) => (d.room || d.sessionId?.split('|')[0] || '').trim())
              .filter(Boolean)
          )
        );
        if (legacyRoomKeys.length > 0) {
          const batchSessions = await prisma.examRecord.findMany({
            where: {
              batchCode: targetBatchCode,
              mapThi: { in: legacyRoomKeys },
            },
            distinct: ['mapThi', 'ngayThi', 'gioThi', 'tenMH'],
            select: { mapThi: true, ngayThi: true, gioThi: true, tenMH: true },
          });
          for (const rec of batchSessions) {
            sessionKeysInBatch.add(
              `${rec.mapThi || ''}|${rec.ngayThi || ''}|${rec.gioThi || ''}|${rec.tenMH || ''}`
            );
          }
        }
      }

      const count = candidateDuties.filter((d) => {
        const dutyBatch = (d.batchCode || '').trim().toUpperCase();
        if (dutyBatch === normTargetBatch) return true;
        return sessionKeysInBatch.has(d.sessionId || d.roomKey);
      }).length;

      return NextResponse.json({
        success: true,
        batchCode: targetBatchCode,
        count,
      });
    }

    // Lấy dữ liệu ExamRecord chỉ thuộc đợt thi đang chọn cho các phòng thi ứng viên
    const roomKeys = Array.from(
      new Set(
        candidateDuties
          .map((d) => (d.room || d.sessionId?.split('|')[0] || '').trim())
          .filter(Boolean)
      )
    );

    const examRecords = roomKeys.length
      ? await prisma.examRecord.findMany({
          where: {
            batchCode: targetBatchCode,
            mapThi: { in: roomKeys },
          },
          include: {
            student: {
              select: {
                maSV: true,
                hoTen: true,
                hoLot: true,
                ten: true,
                maLop: true,
                soDienThoai: true,
                trangThai: true,
              },
            },
          },
        })
      : [];

    // Gom ExamRecord theo sessionId: `${mapThi}|${ngayThi}|${gioThi}|${tenMH}`
    const sessionKeysInBatch = new Set<string>();
    const recordsBySession = new Map<string, typeof examRecords>();
    for (const rec of examRecords) {
      const key = `${rec.mapThi || ''}|${rec.ngayThi || ''}|${rec.gioThi || ''}|${rec.tenMH || ''}`;
      sessionKeysInBatch.add(key);

      const status = rec.student?.trangThai;
      if (status && status !== 'DANG_HOC') continue;

      const list = recordsBySession.get(key) || [];
      list.push(rec);
      recordsBySession.set(key, list);
    }

    // Chỉ giữ lại các phân công thuộc đúng đợt thi đang chọn
    const batchFilteredDuties = candidateDuties.filter((d) => {
      const dutyBatch = (d.batchCode || '').trim().toUpperCase();
      if (dutyBatch === normTargetBatch) return true;
      return sessionKeysInBatch.has(d.sessionId || d.roomKey);
    });

    if (batchFilteredDuties.length === 0) {
      return NextResponse.json({
        success: true,
        batchCode: targetBatchCode,
        count: 0,
        student: studentProfile,
        duties: [],
      });
    }

    // Lấy thông tin liên hệ của các lớp trưởng/người phân công
    const claimerUsernames = Array.from(
      new Set(
        batchFilteredDuties
          .map((d) => (d.claimedByUsername || '').trim().toUpperCase())
          .filter(Boolean)
      )
    );

    const dutySessionKeys = Array.from(
      new Set(
        batchFilteredDuties
          .map((d) => (d.sessionId || d.roomKey || '').trim())
          .filter(Boolean)
      )
    );

    const [claimerStudents, pricingConfigRecord, examRoomOverridesRaw] = await Promise.all([
      claimerUsernames.length
        ? prisma.student.findMany({
            where: { maSV: { in: claimerUsernames } },
            select: { maSV: true, hoTen: true, hoLot: true, ten: true, maLop: true, soDienThoai: true },
          })
        : Promise.resolve([]),
      prisma.globalConfig.findUnique({
        where: { key: 'pricing_config' },
      }),
      dutySessionKeys.length
        ? prisma.examRoom.findMany({
            where: { roomKey: { in: dutySessionKeys } },
            select: { roomKey: true, customPrice: true },
          })
        : Promise.resolve([]),
    ]);

    const globalPricing = parseGlobalPricing(pricingConfigRecord?.value);
    const examRoomOverrides = new Map<string, number>();
    for (const roomOverride of examRoomOverridesRaw) {
      if (roomOverride.roomKey && typeof roomOverride.customPrice === 'number') {
        examRoomOverrides.set(roomOverride.roomKey, roomOverride.customPrice);
      }
    }

    const claimerMap = new Map(
      claimerStudents.map((st) => [
        st.maSV.trim().toUpperCase(),
        {
          hoTen: st.hoTen || `${st.hoLot || ''} ${st.ten || ''}`.trim() || st.maSV,
          maLop: st.maLop || '',
          soDienThoai: st.soDienThoai || null,
        },
      ])
    );

    const duties = batchFilteredDuties.map((duty) => {
      const sessionKey = duty.sessionId || duty.roomKey;
      const parts = sessionKey.split('|');
      const room = duty.room || parts[0] || '';
      const date = duty.date || parts[1] || '';
      const time = duty.time || parts[2] || '';
      const subject = duty.subject || parts[3] || '';

      const sessionRecords = recordsBySession.get(sessionKey) || [];
      const firstRec = sessionRecords[0];

      const classCountMap = new Map<string, number>();
      let activeTotalStudents = 0;
      let isUserInRoom = false;

      const uniqueStudentsMap = new Map<
        string,
        {
          maSV: string;
          hoTen: string;
          maLop: string;
          soDienThoai: string | null;
          isPostponed: boolean;
        }
      >();

      for (const rec of sessionRecords) {
        const svId = rec.maSV.trim().toUpperCase();
        const svClass = (rec.student?.maLop || rec.maLopMH || 'Khác').trim().toUpperCase();
        const svName =
          rec.student?.hoTen ||
          `${rec.student?.hoLot || ''} ${rec.student?.ten || ''}`.trim() ||
          svId;

        if (svId === normUsername) {
          isUserInRoom = true;
        }

        if (!uniqueStudentsMap.has(svId)) {
          uniqueStudentsMap.set(svId, {
            maSV: svId,
            hoTen: svName,
            maLop: svClass,
            soDienThoai: rec.student?.soDienThoai || null,
            isPostponed: rec.isPostponed,
          });

          if (!rec.isPostponed) {
            activeTotalStudents++;
            classCountMap.set(svClass, (classCountMap.get(svClass) || 0) + 1);
          }
        }
      }

      const assignedClassNorm = duty.assignedClass.trim().toUpperCase();
      const classCounts = Array.from(classCountMap.entries())
        .map(([className, count]) => ({ className, count }))
        .sort((a, b) => {
          if (a.className === assignedClassNorm) return -1;
          if (b.className === assignedClassNorm) return 1;
          return b.count - a.count;
        });

      const roomStudents = Array.from(uniqueStudentsMap.values()).sort((a, b) => {
        const aSameClass = a.maLop === assignedClassNorm;
        const bSameClass = b.maLop === assignedClassNorm;
        if (aSameClass !== bSameClass) return aSameClass ? -1 : 1;
        return a.hoTen.localeCompare(b.hoTen, 'vi');
      });

      const normClaimer = (duty.claimedByUsername || '').trim().toUpperCase();
      const claimerInfo = normClaimer ? claimerMap.get(normClaimer) : undefined;
      const subjectCode = duty.subjectCode || firstRec?.maMH || '';
      const examFormat = firstRec?.maHTThi || '';
      const { roomPrice, defaultRoomPrice, isCustomPrice } = resolveDutyRoomPricing({
        sessionKey,
        room,
        subject,
        subjectCode,
        examFormat,
        globalPricing,
        examRoomOverrides,
        confirmationCustomPrice: duty.customPrice,
      });

      return {
        sessionId: sessionKey,
        room,
        date,
        time,
        subjectCode,
        subject,
        examFormat,
        durationMinutes: firstRec?.soPhutThi || '',
        batchCode: duty.batchCode || firstRec?.batchCode || null,
        assignedClass: duty.assignedClass,
        supportRole: duty.supportRole,
        assistantStudentId: duty.assistantStudentId || null,
        assistantStudentName: duty.assistantStudentName || null,
        claimedByUsername: duty.claimedByUsername || '',
        claimedByName: duty.claimedByName || claimerInfo?.hoTen || duty.claimedByUsername || 'Lớp trưởng',
        claimedByPhone: claimerInfo?.soDienThoai || null,
        note: duty.note || null,
        claimedAt: duty.claimedAt || null,
        totalStudents: activeTotalStudents,
        classCounts,
        isUserInRoom,
        roomStudents,
        roomPrice,
        defaultRoomPrice,
        isCustomPrice,
      };
    });

    // Sắp xếp: Sắp tới / hôm nay trước (tăng dần theo ngày giờ), đã qua sau (giảm dần)
    const nowStartOfDay = new Date();
    nowStartOfDay.setHours(0, 0, 0, 0);
    const todayTs = nowStartOfDay.getTime();

    duties.sort((a, b) => {
      const dateA = parseExamDateTime(a.date, a.time)?.getTime() ?? Number.MAX_SAFE_INTEGER;
      const dateB = parseExamDateTime(b.date, b.time)?.getTime() ?? Number.MAX_SAFE_INTEGER;
      const aUpcoming = dateA >= todayTs;
      const bUpcoming = dateB >= todayTs;
      if (aUpcoming !== bUpcoming) return aUpcoming ? -1 : 1;
      return aUpcoming ? dateA - dateB : dateB - dateA;
    });

    return NextResponse.json({
      success: true,
      batchCode: targetBatchCode,
      count: duties.length,
      student: studentProfile,
      duties,
    });
  } catch (error: any) {
    console.error('Error fetching personal water support duties:', error);
    return NextResponse.json(
      { error: error.message || 'Không thể tải danh sách hỗ trợ nước' },
      { status: 500 }
    );
  }
}
