import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { parseJsonBody } from '@/src/lib/requestValidation';
import { prisma } from '@/src/lib/prisma';
import { logActivity } from '@/src/features/activity-logs/server/activityLogServerService';
import { ACTIVITY_LOG_ACTIONS } from '@/src/features/activity-logs/types/activityLogActions';
import { dispatchWaterSupportAssignmentEvent } from '@/src/features/telegram/server/telegramDispatcher';
import { getAuthUser, verifyIsMonitorOrAdmin } from './auth';
import { fetchEnvelopeConfirmationRecords, mapRecordsToAssignments } from './mappers';

const envelopeAssignmentPostSchema = z.object({
  roomKey: z.string().nullish(),
  sessionId: z.string().nullish(),
  assignedClass: z.string().nullish(),
  assistantStudentId: z.string().nullish(),
  assistantStudentName: z.string().nullish(),
  customPrice: z.union([z.number(), z.string()]).nullish(),
  batchCode: z.string().nullish(),
  room: z.string().nullish(),
  date: z.string().nullish(),
  time: z.string().nullish(),
  subjectCode: z.string().nullish(),
  subject: z.string().nullish(),
  note: z.string().nullish(),
}).passthrough();

// POST /api/envelope-assignments
// Xác nhận nhận đi phong bì cho phòng thi, cho phép gán sinh viên hỗ trợ
export async function handlePostEnvelopeAssignment(req: NextRequest) {
  try {
    const authUser = await getAuthUser(req);
    if (!verifyIsMonitorOrAdmin(authUser)) {
      return NextResponse.json({ error: 'Chỉ Lớp Trưởng hoặc Quản trị viên mới có quyền xác nhận phụ trách nước uống & hỗ trợ' }, { status: 403 });
    }

    const parsed = await parseJsonBody(req, envelopeAssignmentPostSchema);
    if (!parsed.ok) return parsed.response;
    const body = parsed.data;
    const {
      roomKey,
      sessionId,
      assignedClass,
      assistantStudentId,
      assistantStudentName,
      customPrice,
      batchCode,
      room,
      date,
      time,
      subjectCode,
      subject,
      note,
    } = body;

    const targetSessionId = String(sessionId || roomKey || '').trim();
    if (!targetSessionId || !assignedClass) {
      return NextResponse.json({ error: 'sessionId (hoặc roomKey) và assignedClass là bắt buộc' }, { status: 400 });
    }

    const cleanClass = String(assignedClass).trim().toUpperCase();

    // Get monitor user display name
    let claimedByName = authUser?.fullName || authUser?.username || 'Lớp trưởng';
    try {
      const student = await prisma.student.findUnique({
        where: { maSV: authUser.username },
        select: { hoTen: true },
      });
      if (student?.hoTen) {
        claimedByName = student.hoTen;
      }
    } catch (caughtError) {
      console.warn(`[postHandler] Non-fatal error:`, caughtError);
    }

    // Resolve assistant student name if assistantStudentId provided
    const finalAssistantId = assistantStudentId ? String(assistantStudentId).trim().toUpperCase() : null;
    let finalAssistantName = assistantStudentName ? String(assistantStudentName).trim() : null;

    if (finalAssistantId && (!finalAssistantName || finalAssistantName.toUpperCase() === finalAssistantId)) {
      try {
        const asstStudent = await prisma.student.findUnique({
          where: { maSV: finalAssistantId },
          select: { hoTen: true, hoLot: true, ten: true },
        });
        const resolvedName =
          asstStudent?.hoTen?.trim() ||
          `${asstStudent?.hoLot || ''} ${asstStudent?.ten || ''}`.trim();
        if (resolvedName) {
          finalAssistantName = resolvedName;
        }
      } catch (caughtError) {
        console.warn(`[postHandler] Non-fatal error:`, caughtError);
      }
    }

    if (finalAssistantId && !finalAssistantName) {
      finalAssistantName = finalAssistantId;
    }

    // Process customPrice
    let finalCustomPrice: number | null = null;
    if (customPrice !== undefined && customPrice !== null && customPrice !== '') {
      const parsedPrice = parseInt(String(customPrice), 10);
      if (!isNaN(parsedPrice) && parsedPrice >= 0) {
        finalCustomPrice = parsedPrice;
      }
    }

    // Tự động suy luận batchCode từ ExamRecord nếu client không gửi kèm
    const sessionParts = targetSessionId.split('|');
    const resolvedRoom = room ? String(room).trim() : sessionParts[0]?.trim() || '';
    const resolvedDate = date ? String(date).trim() : sessionParts[1]?.trim() || '';
    const resolvedTime = time ? String(time).trim() : sessionParts[2]?.trim() || '';
    const resolvedSubject = subject ? String(subject).trim() : sessionParts[3]?.trim() || '';

    let resolvedBatchCode = batchCode ? String(batchCode).trim() : '';
    if (!resolvedBatchCode && resolvedRoom && resolvedDate) {
      try {
        const matchedExam = await prisma.examRecord.findFirst({
          where: {
            mapThi: resolvedRoom,
            ngayThi: resolvedDate,
            ...(resolvedTime ? { gioThi: resolvedTime } : {}),
            ...(resolvedSubject ? { tenMH: resolvedSubject } : {}),
            batchCode: { not: null },
          },
          select: { batchCode: true },
          orderBy: { id: 'desc' },
        });
        if (matchedExam?.batchCode) {
          resolvedBatchCode = matchedExam.batchCode.trim();
        }
      } catch (caughtError) {
        console.warn(`[postHandler] Non-fatal batchCode lookup error:`, caughtError);
      }
    }

    const { savedRecord, previousRecord } = await prisma.$transaction(async (tx) => {
      const existingRows = await tx.roomEnvelopeConfirmation.findMany({
        where: { sessionId: targetSessionId },
        orderBy: { updatedAt: 'desc' },
      });

      if (existingRows.length > 0) {
        const primary = existingRows[0];
        // Dọn dẹp bản ghi trùng lặp (nếu DB thiếu unique index trên sessionId)
        if (existingRows.length > 1) {
          const duplicateIds = existingRows.slice(1).map((r) => r.id);
          await tx.roomEnvelopeConfirmation.deleteMany({
            where: { id: { in: duplicateIds } },
          });
        }

        const updated = await tx.roomEnvelopeConfirmation.update({
          where: { id: primary.id },
          data: {
            assignedClass: cleanClass,
            claimedByUsername: authUser.username,
            claimedByName,
            assistantStudentId: finalAssistantId,
            assistantStudentName: finalAssistantName,
            customPrice: finalCustomPrice,
            note: note ? String(note).trim() : null,
            batchCode: resolvedBatchCode || undefined,
            room: room ? String(room).trim() : undefined,
            date: date ? String(date).trim() : undefined,
            time: time ? String(time).trim() : undefined,
            subjectCode: subjectCode ? String(subjectCode).trim() : undefined,
            subject: subject ? String(subject).trim() : undefined,
          },
        });
        return { savedRecord: updated, previousRecord: primary };
      }

      const created = await tx.roomEnvelopeConfirmation.create({
        data: {
          sessionId: targetSessionId,
          batchCode: resolvedBatchCode || null,
          room: room ? String(room).trim() : null,
          date: date ? String(date).trim() : null,
          time: time ? String(time).trim() : null,
          subjectCode: subjectCode ? String(subjectCode).trim() : null,
          subject: subject ? String(subject).trim() : null,
          assignedClass: cleanClass,
          claimedByUsername: authUser.username,
          claimedByName,
          assistantStudentId: finalAssistantId,
          assistantStudentName: finalAssistantName,
          customPrice: finalCustomPrice,
          note: note ? String(note).trim() : null,
        },
      });
      return { savedRecord: created, previousRecord: null };
    });

    // Also sync custom price to ExamRoom table for global pricing calculations
    try {
      if (finalCustomPrice !== null && finalCustomPrice > 0) {
        const existingRoom = await prisma.examRoom.findFirst({
          where: { roomKey: targetSessionId },
          select: { id: true },
        });
        if (existingRoom) {
          await prisma.examRoom.update({
            where: { id: existingRoom.id },
            data: {
              customPrice: finalCustomPrice,
              note: note ? String(note).trim() : undefined,
              updatedBy: authUser.username,
            },
          });
        } else {
          await prisma.examRoom.create({
            data: {
              roomKey: targetSessionId,
              mapThi: room ? String(room).trim() : targetSessionId.split('|')[0] || targetSessionId,
              maMH: subjectCode ? String(subjectCode).trim() : null,
              tenMH: subject ? String(subject).trim() : null,
              ngayThi: date ? String(date).trim() : null,
              gioThi: time ? String(time).trim() : null,
              batchCode: resolvedBatchCode || null,
              customPrice: finalCustomPrice,
              note: note ? String(note).trim() : null,
              updatedBy: authUser.username,
            },
          });
        }
      } else if (customPrice === null || finalCustomPrice === 0) {
        await prisma.examRoom.deleteMany({
          where: { roomKey: targetSessionId },
        });
      }
    } catch (e) {
      console.warn('Sync to ExamRoom error:', e);
    }

    // Save activity log
    await logActivity({
      req,
      userId: authUser.id,
      username: authUser.username,
      userRole: authUser.role || 'lop_truong',
      action: ACTIVITY_LOG_ACTIONS.CLAIM_ENVELOPE,
      targetType: 'ROOM_ENVELOPE_CONFIRMATION',
      targetId: targetSessionId,
      description: `${claimedByName || authUser.username} (${authUser.username}) đã xác nhận phụ trách nước uống phòng ${targetSessionId} cho lớp ${cleanClass}${
        finalAssistantName ? ` (Gán SV hỗ trợ: ${finalAssistantName} - ${finalAssistantId})` : ''
      }${finalCustomPrice ? ` (Định mức tùy chỉnh: ${finalCustomPrice.toLocaleString('vi-VN')} đ)` : ''}`,
      metadata: savedRecord,
    });

    // Gửi thông báo Telegram tới thành viên lớp khi được chỉ định hoặc bị hủy/chuyển phân công
    const prevAssistantId = previousRecord?.assistantStudentId?.trim().toUpperCase() || null;
    if (prevAssistantId !== finalAssistantId) {
      if (prevAssistantId) {
        const newAssigneeLabel = finalAssistantId
          ? finalAssistantName && finalAssistantName.toUpperCase() !== finalAssistantId
            ? `${finalAssistantName} (${finalAssistantId})`
            : finalAssistantId
          : null;

        dispatchWaterSupportAssignmentEvent({
          eventType: 'CANCELLED',
          assistantStudentId: prevAssistantId,
          assistantStudentName: previousRecord?.assistantStudentName,
          sessionId: targetSessionId,
          batchCode: savedRecord.batchCode || previousRecord?.batchCode || resolvedBatchCode,
          room: savedRecord.room || previousRecord?.room || resolvedRoom,
          date: savedRecord.date || previousRecord?.date || resolvedDate,
          time: savedRecord.time || previousRecord?.time || resolvedTime,
          subjectCode: savedRecord.subjectCode || previousRecord?.subjectCode,
          subject: savedRecord.subject || previousRecord?.subject || resolvedSubject,
          assignedClass: previousRecord?.assignedClass || cleanClass,
          actorUsername: authUser.username,
          actorName: claimedByName,
          cancelReason: finalAssistantId ? 'REASSIGNED' : 'SWITCHED_TO_MONITOR',
          newAssigneeLabel,
        }).catch((err) =>
          console.warn('[postHandler] Water support cancel Telegram notify error:', err)
        );
      }

      if (finalAssistantId) {
        dispatchWaterSupportAssignmentEvent({
          eventType: 'ASSIGNED',
          assistantStudentId: finalAssistantId,
          assistantStudentName: finalAssistantName,
          sessionId: targetSessionId,
          batchCode: savedRecord.batchCode || resolvedBatchCode,
          room: savedRecord.room || resolvedRoom,
          date: savedRecord.date || resolvedDate,
          time: savedRecord.time || resolvedTime,
          subjectCode: savedRecord.subjectCode,
          subject: savedRecord.subject || resolvedSubject,
          assignedClass: cleanClass,
          actorUsername: authUser.username,
          actorName: claimedByName,
          note: savedRecord.note,
        }).catch((err) =>
          console.warn('[postHandler] Water support assign Telegram notify error:', err)
        );
      }
    }

    // Fetch all records to return updated map
    const records = await fetchEnvelopeConfirmationRecords();
    const assignments = mapRecordsToAssignments(records, true);

    return NextResponse.json({
      success: true,
      message: `Đã xác nhận lớp ${cleanClass} phụ trách nước uống thành công`,
      assignments,
      assignment: assignments[targetSessionId],
    });
  } catch (error: any) {
    console.error('Error saving envelope assignment:', error);
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}
