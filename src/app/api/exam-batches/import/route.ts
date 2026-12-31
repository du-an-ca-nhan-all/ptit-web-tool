import { NextRequest, NextResponse } from 'next/server';
import { revalidateTag } from 'next/cache';
import { prisma } from '@/src/lib/prisma';
import { getCurrentUserFromCookie, verifyAuthToken, checkIsAdmin } from '@/src/lib/auth';
import { logActivity } from '@/src/features/activity-logs/server/activityLogServerService';
import {
  dispatchExamScheduleUpdated,
  dispatchExamBatchImportedToAdmin,
} from '@/src/features/telegram/server/telegramDispatcher';
import {
  applyExamBatchReimport,
  createPrismaExamBatchReimportRepoDeps,
  previewExamBatchReimport,
} from '@/src/features/exam-schedule/server/exam-batch-reimport/applyService';
import {
  buildExamCompositeKey,
  parseExamBatchCsv,
} from '@/src/features/exam-schedule/server/exam-batch-reimport/keyNormalizer';
import type { ExamImportMode } from '@/src/features/exam-schedule/server/exam-batch-reimport/types';

const VALID_IMPORT_MODES = new Set<ExamImportMode>(['replace', 'append', 'update']);

function buildUpdateSummaryMessage(
  batchName: string,
  summary: {
    totalValidRows: number;
    updatedCount: number;
    insertedCount: number;
    unchangedCount: number;
    skippedUnmatchedCount: number;
    csvDuplicateCount: number;
    migratedEnvelopeCount: number;
    migratedExamRoomCount: number;
  }
): string {
  if (summary.updatedCount === 0 && summary.insertedCount === 0) {
    return `Dữ liệu đợt "${batchName}" đã đồng bộ, không có bản ghi nào thay đổi (${summary.unchangedCount} giữ nguyên / ${summary.totalValidRows} dòng CSV)`;
  }

  const parts = [
    `cập nhật ${summary.updatedCount}`,
    `thêm mới ${summary.insertedCount}`,
    `giữ nguyên ${summary.unchangedCount}`,
  ];
  if (summary.skippedUnmatchedCount > 0) {
    parts.push(`bỏ qua chưa khớp ${summary.skippedUnmatchedCount}`);
  }
  if (summary.csvDuplicateCount > 0) {
    parts.push(`gộp ${summary.csvDuplicateCount} dòng trùng trong file`);
  }
  if (summary.migratedEnvelopeCount > 0) {
    parts.push(`tự động chuyển ${summary.migratedEnvelopeCount} phòng phong bì`);
  }
  if (summary.migratedExamRoomCount > 0) {
    parts.push(`chuyển ${summary.migratedExamRoomCount} giá phòng`);
  }
  return `Đã xử lý ${summary.totalValidRows} dòng CSV cho đợt "${batchName}": ${parts.join(', ')}`;
}

// POST /api/exam-batches/import
// Upload CSV exam schedule specifically for an Exam Batch (replace | append | update[preview|apply])
export async function POST(req: NextRequest) {
  try {
    let authUser = await getCurrentUserFromCookie();
    if (!authUser) {
      const authHeader = req.headers.get('authorization');
      if (authHeader && authHeader.startsWith('Bearer ')) {
        const token = authHeader.substring(7);
        authUser = await verifyAuthToken(token);
      }
    }

    if (!authUser || !checkIsAdmin(authUser.role)) {
      return NextResponse.json(
        { error: 'Chỉ Quản trị viên (Admin) mới có quyền import dữ liệu lịch thi' },
        { status: 403 }
      );
    }

    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    const batchCode = formData.get('batchCode') as string | null;
    const rawMode = ((formData.get('mode') as string) || 'replace').trim().toLowerCase() as ExamImportMode;

    if (!file) {
      return NextResponse.json({ error: 'Vui lòng chọn tệp CSV để tải lên' }, { status: 400 });
    }

    if (!batchCode) {
      return NextResponse.json({ error: 'Mã đợt thi (batchCode) là bắt buộc' }, { status: 400 });
    }

    if (!VALID_IMPORT_MODES.has(rawMode)) {
      return NextResponse.json({ error: `Chế độ import không hợp lệ: ${rawMode}` }, { status: 400 });
    }

    const cleanBatchCode = String(batchCode).trim().toUpperCase();
    const batch = await prisma.examBatch.findUnique({ where: { code: cleanBatchCode } });

    if (!batch) {
      return NextResponse.json({ error: `Đợt thi ${cleanBatchCode} không tồn tại` }, { status: 404 });
    }

    const csvText = await file.text();

    // ─────────────────────────────────────────────────────────────────────────
    // MODE 3: UPDATE BY 9-FIELD COMPOSITE KEY (preview | apply)
    // ─────────────────────────────────────────────────────────────────────────
    if (rawMode === 'update') {
      const action = ((formData.get('action') as string) || 'preview').trim().toLowerCase();
      if (action !== 'preview' && action !== 'apply') {
        return NextResponse.json({ error: `Hành động cập nhật không hợp lệ: ${action}` }, { status: 400 });
      }

      const repoDeps = createPrismaExamBatchReimportRepoDeps();

      if (action === 'preview') {
        try {
          const preview = await previewExamBatchReimport(repoDeps, {
            batchCode: cleanBatchCode,
            batchName: batch.name,
            fileName: file.name,
            csvText,
          });
          return NextResponse.json({ success: true, action: 'preview', preview });
        } catch (parseErr: unknown) {
          const msg = parseErr instanceof Error ? parseErr.message : 'Không thể phân tích tệp CSV';
          return NextResponse.json({ error: msg }, { status: 400 });
        }
      }

      const includeInserts = String(formData.get('includeInserts') ?? 'true').toLowerCase() !== 'false';
      const migrateOperationalRooms =
        String(formData.get('migrateOperationalRooms') ?? 'true').toLowerCase() !== 'false';
      let applyResult;
      try {
        applyResult = await applyExamBatchReimport(repoDeps, {
          batchCode: cleanBatchCode,
          batchName: batch.name,
          fileName: file.name,
          csvText,
          includeInserts,
          migrateOperationalRooms,
        });
      } catch (parseErr: unknown) {
        const msg = parseErr instanceof Error ? parseErr.message : 'Không thể áp dụng cập nhật từ tệp CSV';
        return NextResponse.json({ error: msg }, { status: 400 });
      }

      const { summary, affectedUsernames, affectedRooms } = applyResult;
      const totalModified = summary.updatedCount + summary.insertedCount;

      await logActivity({
        req,
        userId: authUser.id,
        username: authUser.username,
        userRole: authUser.role,
        action: 'IMPORT_BATCH_UPDATE',
        targetType: 'EXAM_BATCH',
        targetId: cleanBatchCode,
        description: `Cập nhật theo khóa gộp từ file "${file.name}" vào đợt "${batch.name}": cập nhật ${summary.updatedCount}, thêm mới ${summary.insertedCount}, giữ nguyên ${summary.unchangedCount}, bỏ qua chưa khớp ${summary.skippedUnmatchedCount}, trùng trong file ${summary.csvDuplicateCount}`,
        metadata: {
          fileName: file.name,
          batchCode: cleanBatchCode,
          mode: 'update',
          includeInserts,
          migrateOperationalRooms,
          ...summary,
          affectedRooms,
        },
      });

      if (totalModified > 0) {
        revalidateTag('metadata-filters', { expire: 0 });
        revalidateTag('exam-batches', { expire: 0 });

        if (affectedUsernames.length > 0) {
          dispatchExamScheduleUpdated({
            usernames: affectedUsernames,
            batchCode: cleanBatchCode,
            batchName: batch.name,
            totalRecords: totalModified,
          }).catch((err) => console.error('Dispatch exam schedule updated error:', err));
        }

        dispatchExamBatchImportedToAdmin({
          batchCode: cleanBatchCode,
          batchName: batch.name,
          adminUsername: authUser.username,
          totalRecords: totalModified,
          totalStudents: affectedUsernames.length,
          mode: 'update',
          updatedCount: summary.updatedCount,
          insertedCount: summary.insertedCount,
          unchangedCount: summary.unchangedCount,
          affectedRoomWarningCount: summary.affectedRoomWarningCount,
        }).catch((err) => console.error('Dispatch exam batch update to admin error:', err));
      }

      return NextResponse.json({
        success: true,
        action: 'apply',
        message: buildUpdateSummaryMessage(batch.name, summary),
        batchCode: cleanBatchCode,
        includeInserts,
        totalRecords: totalModified,
        totalStudents: affectedUsernames.length,
        summary,
        affectedRooms,
      });
    }

    // ─────────────────────────────────────────────────────────────────────────
    // MODES 1 & 2: REPLACE & APPEND (scoped to configured batchCode)
    // ─────────────────────────────────────────────────────────────────────────
    const parsedCsv = parseExamBatchCsv(csvText, cleanBatchCode, batch.name);
    if (parsedCsv.totalValidRows === 0) {
      return NextResponse.json(
        { error: 'Không tìm thấy bản ghi thi hợp lệ nào trong tệp CSV' },
        { status: 400 }
      );
    }

    let rowsToInsert = parsedCsv.uniqueRows;
    let skippedExistingCount = 0;

    if (rawMode === 'replace') {
      await prisma.examRecord.deleteMany({ where: { batchCode: cleanBatchCode } });
    } else if (rawMode === 'append') {
      const existingRecords = await prisma.examRecord.findMany({
        where: { batchCode: cleanBatchCode },
        select: {
          maSV: true,
          maMH: true,
          tenMH: true,
          maHTThi: true,
          nhomHoc: true,
          toThi: true,
          maLopMH: true,
        },
      });
      const existingKeys = new Set(
        existingRecords.map((r) =>
          buildExamCompositeKey({
            maSV: r.maSV,
            maMH: r.maMH,
            tenMH: r.tenMH,
            maHTThi: r.maHTThi,
            nhomHoc: r.nhomHoc,
            toThi: r.toThi,
            maLopMH: r.maLopMH,
          })
        )
      );
      rowsToInsert = parsedCsv.uniqueRows.filter((row) => !existingKeys.has(row.compositeKey));
      skippedExistingCount = parsedCsv.uniqueRows.length - rowsToInsert.length;
    }

    // Batch upsert students (preserve existing non-null profile fields on partial CSV)
    const studentArray = Array.from(parsedCsv.studentMap.values());
    for (const student of studentArray) {
      const updateData: Record<string, string> = {};
      if (student.hoLot) updateData.hoLot = student.hoLot;
      if (student.ten) updateData.ten = student.ten;
      if (student.hoTen) updateData.hoTen = student.hoTen;
      if (student.gioiTinh) updateData.gioiTinh = student.gioiTinh;
      if (student.ngaySinh) updateData.ngaySinh = student.ngaySinh;
      if (student.maLop) updateData.maLop = student.maLop;

      await prisma.student.upsert({
        where: { maSV: student.maSV },
        update: updateData,
        create: {
          ...student,
          gioiTinh: student.gioiTinh || 'Nam',
        },
      });

      await prisma.user.upsert({
        where: { username: student.maSV },
        update: {},
        create: {
          username: student.maSV,
          passwordHash: '',
          role: 'sinh_vien',
        },
      });
    }

    // Batch insert ExamRecords
    const examRecordsToCreate = rowsToInsert.map((row) => ({
      maSV: row.maSV,
      batchCode: cleanBatchCode,
      nhomThi: row.nhomThi,
      mapThi: row.mapThi,
      maMH: row.maMH,
      tenMH: row.tenMH,
      maHTThi: row.maHTThi,
      nhomHoc: row.nhomHoc,
      toThi: row.toThi,
      maLopMH: row.maLopMH,
      ngayThi: row.ngayThi,
      gioThi: row.gioThi,
      soPhutThi: row.soPhutThi,
      maDotThi: cleanBatchCode,
      tenDotThi: batch.name,
      isPostponed: row.hasExplicitPostponed ? row.isPostponed : false,
    }));

    const chunkSize = 500;
    for (let i = 0; i < examRecordsToCreate.length; i += chunkSize) {
      const chunk = examRecordsToCreate.slice(i, i + chunkSize);
      await prisma.examRecord.createMany({
        data: chunk,
        skipDuplicates: true,
      });
    }

    await logActivity({
      req,
      userId: authUser.id,
      username: authUser.username,
      userRole: authUser.role,
      action: 'IMPORT_BATCH_FILE',
      targetType: 'EXAM_BATCH',
      targetId: cleanBatchCode,
      description: `Nhập ${examRecordsToCreate.length} bản ghi lịch thi từ file "${file.name}" vào đợt thi "${batch.name}" (Chế độ: ${rawMode})`,
      metadata: {
        fileName: file.name,
        batchCode: cleanBatchCode,
        mode: rawMode,
        totalRecords: examRecordsToCreate.length,
        totalStudents: studentArray.length,
        csvDuplicateCount: parsedCsv.totalCsvDuplicateRowsSkipped,
        skippedExistingCount,
      },
    });

    revalidateTag('metadata-filters', { expire: 0 });
    revalidateTag('exam-batches', { expire: 0 });

    const notifiedUsernames = Array.from(new Set(rowsToInsert.map((r) => r.maSV)));
    if (notifiedUsernames.length > 0) {
      dispatchExamScheduleUpdated({
        usernames: notifiedUsernames,
        batchCode: cleanBatchCode,
        batchName: batch.name,
        totalRecords: examRecordsToCreate.length,
      }).catch((err) => console.error('Dispatch exam schedule updated error:', err));
    }

    dispatchExamBatchImportedToAdmin({
      batchCode: cleanBatchCode,
      batchName: batch.name,
      adminUsername: authUser.username,
      totalRecords: examRecordsToCreate.length,
      totalStudents: studentArray.length,
      mode: rawMode,
    }).catch((err) => console.error('Dispatch exam batch import to admin error:', err));

    return NextResponse.json({
      success: true,
      message: `Đã nhập thành công ${examRecordsToCreate.length} bản ghi lịch thi vào đợt "${batch.name}"${
        skippedExistingCount > 0 ? ` (bỏ qua ${skippedExistingCount} bản ghi đã tồn tại)` : ''
      }`,
      batchCode: cleanBatchCode,
      totalRecords: examRecordsToCreate.length,
      totalStudents: studentArray.length,
      csvDuplicateCount: parsedCsv.totalCsvDuplicateRowsSkipped,
      skippedExistingCount,
    });
  } catch (error: unknown) {
    console.error('Batch import error:', error);
    const message = error instanceof Error ? error.message : 'Internal Server Error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
