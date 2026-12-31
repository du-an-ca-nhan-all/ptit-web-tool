import { prisma } from '@/src/lib/prisma';
import { computeExamBatchReimportPreview } from './diffEngine';
import { parseExamBatchCsv } from './keyNormalizer';
import type {
  ExamBatchReimportApplyResult,
  ExamBatchReimportPreview,
  ExamDiffInsertItem,
  ExamDiffUpdateItem,
  ExistingEnvelopeConfirmationEntity,
  ExistingExamRecordEntity,
  ExistingExamRoomEntity,
  ParsedStudentRow,
} from './types';

export interface ApplyTransactionPayload {
  batchCode: string;
  batchName: string;
  studentsToUpsert: ParsedStudentRow[];
  updates: ExamDiffUpdateItem[];
  inserts: ExamDiffInsertItem[];
}

export interface ApplyTransactionResult {
  resetReminderLogCount: number;
  mergedLegacyDuplicateCount: number;
}

export interface ExamBatchReimportRepoDeps {
  loadBatchContext: (batchCode: string, candidateMaSVs: string[]) => Promise<{
    existingRecords: ExistingExamRecordEntity[];
    existingStudentMaSVs: Set<string>;
    existingExamRooms: ExistingExamRoomEntity[];
    existingEnvelopeConfirmations: ExistingEnvelopeConfirmationEntity[];
  }>;
  executeApplyTransaction: (payload: ApplyTransactionPayload) => Promise<ApplyTransactionResult>;
}

export interface PreviewReimportInput {
  batchCode: string;
  batchName: string;
  fileName: string;
  csvText: string;
}

export interface ApplyReimportInput extends PreviewReimportInput {
  includeInserts: boolean;
}

export function createPrismaExamBatchReimportRepoDeps(): ExamBatchReimportRepoDeps {
  return {
    async loadBatchContext(batchCode, candidateMaSVs) {
      const [existingRecords, existingStudents, existingExamRooms, existingEnvelopeConfirmations] =
        await Promise.all([
          prisma.examRecord.findMany({
            where: { batchCode },
            include: {
              student: {
                select: { hoTen: true, maLop: true },
              },
            },
          }),
          candidateMaSVs.length > 0
            ? prisma.student.findMany({
                where: { maSV: { in: candidateMaSVs } },
                select: { maSV: true },
              })
            : Promise.resolve([]),
          prisma.examRoom.findMany({
            where: {
              OR: [{ batchCode }, { batchCode: null }],
            },
            select: {
              roomKey: true,
              mapThi: true,
              maMH: true,
              tenMH: true,
              ngayThi: true,
              gioThi: true,
              batchCode: true,
              customPrice: true,
            },
          }),
          prisma.roomEnvelopeConfirmation.findMany({
            where: {
              OR: [{ batchCode }, { batchCode: null }],
            },
            select: {
              sessionId: true,
              batchCode: true,
              room: true,
              date: true,
              time: true,
              subjectCode: true,
              subject: true,
              assignedClass: true,
              customPrice: true,
            },
          }),
        ]);

      return {
        existingRecords,
        existingStudentMaSVs: new Set(existingStudents.map((s) => s.maSV.trim().toUpperCase())),
        existingExamRooms,
        existingEnvelopeConfirmations,
      };
    },

    async executeApplyTransaction({ batchCode, batchName, studentsToUpsert, updates, inserts }) {
      return prisma.$transaction(
        async (tx) => {
          // 1. Upsert only students belonging to actually updated/inserted rows
          //    Never overwrite existing non-empty profile fields with null from partial CSVs
          for (const student of studentsToUpsert) {
            const updateData: Record<string, string> = {};
            if (student.hoLot) updateData.hoLot = student.hoLot;
            if (student.ten) updateData.ten = student.ten;
            if (student.hoTen) updateData.hoTen = student.hoTen;
            if (student.gioiTinh) updateData.gioiTinh = student.gioiTinh;
            if (student.ngaySinh) updateData.ngaySinh = student.ngaySinh;
            if (student.maLop) updateData.maLop = student.maLop;

            await tx.student.upsert({
              where: { maSV: student.maSV },
              update: updateData,
              create: {
                ...student,
                gioiTinh: student.gioiTinh || 'Nam',
              },
            });

            await tx.user.upsert({
              where: { username: student.maSV },
              update: {},
              create: {
                username: student.maSV,
                passwordHash: '',
                role: 'sinh_vien',
              },
            });
          }

          // 2. Delete redundant legacy duplicate records BEFORE updating kept records
          //    to prevent any collision with ExamRecord_composite_unique
          const duplicateIdsToDelete = updates.flatMap((u) => u.duplicateRecordIdsToMerge);
          let resetReminderLogCount = 0;

          if (duplicateIdsToDelete.length > 0) {
            const deletedDupLogs = await tx.examReminderLog.deleteMany({
              where: { examRecordId: { in: duplicateIdsToDelete } },
            });
            resetReminderLogCount += deletedDupLogs.count;

            await tx.examRecord.deleteMany({
              where: {
                id: { in: duplicateIdsToDelete },
                batchCode,
              },
            });
          }

          // 3. Apply in-place updates on matched ExamRecord rows
          //    Never modify batchCode, maDotThi, or tenDotThi on existing records
          const recordIdsNeedingReminderReset: number[] = [];
          for (const item of updates) {
            await tx.examRecord.update({
              where: { id: item.matchedRecordId },
              data: {
                ngayThi: item.after.ngayThi,
                gioThi: item.after.gioThi,
                mapThi: item.after.mapThi,
                nhomThi: item.after.nhomThi,
                soPhutThi: item.after.soPhutThi,
                isPostponed: item.after.isPostponed,
              },
            });

            if (item.changedFields.includes('ngayThi') || item.changedFields.includes('gioThi')) {
              recordIdsNeedingReminderReset.push(item.matchedRecordId);
            }
          }

          // 4. FR-007: Reset automated reminder logs when exam date or time changed
          if (recordIdsNeedingReminderReset.length > 0) {
            const deletedChangedLogs = await tx.examReminderLog.deleteMany({
              where: { examRecordId: { in: recordIdsNeedingReminderReset } },
            });
            resetReminderLogCount += deletedChangedLogs.count;
          }

          // 5. Insert new ExamRecord rows in chunks (when includeInserts is enabled)
          if (inserts.length > 0) {
            const chunkSize = 500;
            const rowsToCreate = inserts.map((item) => ({
              maSV: item.maSV,
              batchCode,
              nhomThi: item.after.nhomThi,
              mapThi: item.after.mapThi,
              maMH: item.maMH,
              tenMH: item.tenMH,
              maHTThi: item.maHTThi,
              nhomHoc: item.nhomHoc,
              toThi: item.toThi,
              maLopMH: item.maLopMH,
              ngayThi: item.after.ngayThi,
              gioThi: item.after.gioThi,
              soPhutThi: item.after.soPhutThi,
              maDotThi: batchCode,
              tenDotThi: batchName,
              isPostponed: item.after.isPostponed,
            }));

            for (let i = 0; i < rowsToCreate.length; i += chunkSize) {
              await tx.examRecord.createMany({
                data: rowsToCreate.slice(i, i + chunkSize),
                skipDuplicates: true,
              });
            }
          }

          return {
            resetReminderLogCount,
            mergedLegacyDuplicateCount: duplicateIdsToDelete.length,
          };
        },
        {
          timeout: 60000,
        }
      );
    },
  };
}

export async function previewExamBatchReimport(
  deps: ExamBatchReimportRepoDeps,
  input: PreviewReimportInput
): Promise<ExamBatchReimportPreview> {
  const parsedCsv = parseExamBatchCsv(input.csvText, input.batchCode, input.batchName);
  if (parsedCsv.totalValidRows === 0) {
    throw new Error('Không tìm thấy bản ghi thi hợp lệ nào trong tệp CSV');
  }

  const candidateMaSVs = Array.from(parsedCsv.studentMap.keys());
  const context = await deps.loadBatchContext(input.batchCode.trim().toUpperCase(), candidateMaSVs);

  return computeExamBatchReimportPreview({
    batchCode: input.batchCode,
    batchName: input.batchName,
    fileName: input.fileName,
    parsedCsv,
    existingRecords: context.existingRecords,
    existingStudentMaSVs: context.existingStudentMaSVs,
    existingExamRooms: context.existingExamRooms,
    existingEnvelopeConfirmations: context.existingEnvelopeConfirmations,
  });
}

export async function applyExamBatchReimport(
  deps: ExamBatchReimportRepoDeps,
  input: ApplyReimportInput
): Promise<ExamBatchReimportApplyResult> {
  const parsedCsv = parseExamBatchCsv(input.csvText, input.batchCode, input.batchName);
  if (parsedCsv.totalValidRows === 0) {
    throw new Error('Không tìm thấy bản ghi thi hợp lệ nào trong tệp CSV');
  }

  const cleanBatchCode = input.batchCode.trim().toUpperCase();
  const candidateMaSVs = Array.from(parsedCsv.studentMap.keys());
  const context = await deps.loadBatchContext(cleanBatchCode, candidateMaSVs);

  const preview = computeExamBatchReimportPreview({
    batchCode: cleanBatchCode,
    batchName: input.batchName,
    fileName: input.fileName,
    parsedCsv,
    existingRecords: context.existingRecords,
    existingStudentMaSVs: context.existingStudentMaSVs,
    existingExamRooms: context.existingExamRooms,
    existingEnvelopeConfirmations: context.existingEnvelopeConfirmations,
  });

  const effectiveInserts = input.includeInserts ? preview.inserts : [];
  const skippedUnmatchedCount = input.includeInserts ? 0 : preview.inserts.length;

  // No-op when nothing will be updated or inserted: zero DB writes & zero notifications
  if (preview.updates.length === 0 && effectiveInserts.length === 0) {
    return {
      batchCode: cleanBatchCode,
      batchName: input.batchName,
      includeInserts: input.includeInserts,
      summary: {
        totalValidRows: preview.summary.totalValidRows,
        uniqueRowsAfterDedup: preview.summary.uniqueRowsAfterDedup,
        updatedCount: 0,
        insertedCount: 0,
        unchangedCount: preview.summary.unchangedCount,
        skippedUnmatchedCount,
        csvDuplicateCount: preview.summary.csvDuplicateCount,
        mergedLegacyDuplicateCount: 0,
        resetReminderLogCount: 0,
        affectedStudentCount: 0,
        affectedRoomWarningCount: 0,
      },
      affectedUsernames: [],
      affectedRooms: [],
    };
  }

  const affectedMaSVSet = new Set<string>();
  for (const u of preview.updates) affectedMaSVSet.add(u.maSV);
  for (const ins of effectiveInserts) affectedMaSVSet.add(ins.maSV);

  const studentsToUpsert: ParsedStudentRow[] = [];
  for (const maSV of affectedMaSVSet) {
    const student = parsedCsv.studentMap.get(maSV);
    if (student) studentsToUpsert.push(student);
  }

  const txResult = await deps.executeApplyTransaction({
    batchCode: cleanBatchCode,
    batchName: input.batchName,
    studentsToUpsert,
    updates: preview.updates,
    inserts: effectiveInserts,
  });

  const affectedUsernames = Array.from(affectedMaSVSet);

  return {
    batchCode: cleanBatchCode,
    batchName: input.batchName,
    includeInserts: input.includeInserts,
    summary: {
      totalValidRows: preview.summary.totalValidRows,
      uniqueRowsAfterDedup: preview.summary.uniqueRowsAfterDedup,
      updatedCount: preview.updates.length,
      insertedCount: effectiveInserts.length,
      unchangedCount: preview.summary.unchangedCount,
      skippedUnmatchedCount,
      csvDuplicateCount: preview.summary.csvDuplicateCount,
      mergedLegacyDuplicateCount: txResult.mergedLegacyDuplicateCount,
      resetReminderLogCount: txResult.resetReminderLogCount,
      affectedStudentCount: affectedUsernames.length,
      affectedRoomWarningCount: preview.affectedRooms.length,
    },
    affectedUsernames,
    affectedRooms: preview.affectedRooms,
  };
}
