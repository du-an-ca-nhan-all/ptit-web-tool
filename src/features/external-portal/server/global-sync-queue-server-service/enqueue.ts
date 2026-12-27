import { prisma } from '@/src/lib/prisma';
import {
  EnqueueGlobalSyncOptions,
  GLOBAL_JOB_DEFINITIONS,
} from '../../types/globalSyncQueue.types';
import {
  buildValidLinkedQldttxUsernameSet,
  filterDefaultPasswordBatchCandidates,
} from '../../utils/qldttxLinkEligibility';
import { mergeJob7AccountCandidates } from '../classmate-contacts-sync-service/candidateSelection';
import { processGlobalSyncQueue } from './worker';

/**
 * Đưa tác vụ Global Sync vào hàng đợi (Queue) xử lý ngầm
 */
export async function enqueueGlobalSyncJob(options: EnqueueGlobalSyncOptions) {
  const triggeredBy = options.triggeredBy || 'ADMIN_MANUAL';
  const scheduledTime = options.scheduledTime || '22:00';

  // Nếu chọn SYNC_ALL -> Tách thành 6 batches riêng biệt (Lịch học, Bảng điểm QLDTTX, LMS, Lịch thi, Điểm S-Link, Hồ sơ SV)
  if (options.jobType === 'SYNC_ALL') {
    const resTimetable = await enqueueSingleGlobalJobType({
      ...options,
      jobType: 'SYNC_TIMETABLE',
      title: options.title ? `${options.title} - Lịch học` : undefined,
    });
    const resGrades = await enqueueSingleGlobalJobType({
      ...options,
      jobType: 'SYNC_GRADES',
      title: options.title ? `${options.title} - Bảng điểm QLDTTX` : undefined,
    });
    const resLms = await enqueueSingleGlobalJobType({
      ...options,
      jobType: 'SYNC_LMS',
      title: options.title ? `${options.title} - LMS` : undefined,
    });
    const resExams = await enqueueSingleGlobalJobType({
      ...options,
      jobType: 'SYNC_EXAMS',
      title: options.title ? `${options.title} - Lịch thi` : undefined,
    });
    const resSlink = await enqueueSingleGlobalJobType({
      ...options,
      jobType: 'SYNC_SLINK_GRADES',
      title: options.title ? `${options.title} - Điểm S-Link` : undefined,
    });
    const resProfile = await enqueueSingleGlobalJobType({
      ...options,
      jobType: 'SYNC_PROFILE',
      title: options.title ? `${options.title} - Hồ sơ SV` : undefined,
    });

    return {
      success: true,
      message: `Đã đưa 6 đợt đồng bộ (Lịch học, Điểm số QLDTTX, LMS, Lịch thi, Điểm S-Link, Hồ sơ SV) vào hàng đợi ngầm.`,
      batches: [resTimetable, resGrades, resLms, resExams, resSlink, resProfile],
      totalItems:
        (resTimetable.totalItems || 0) +
        (resGrades.totalItems || 0) +
        (resLms.totalItems || 0) +
        (resExams.totalItems || 0) +
        (resSlink.totalItems || 0) +
        (resProfile.totalItems || 0),
    };
  }

  return await enqueueSingleGlobalJobType(options);
}

/**
 * Đưa 1 loại tác vụ đơn lẻ vào Queue
 */
export async function enqueueSingleGlobalJobType(options: EnqueueGlobalSyncOptions) {
  const jobDef = GLOBAL_JOB_DEFINITIONS[options.jobType] || GLOBAL_JOB_DEFINITIONS.SYNC_TIMETABLE;
  const triggeredBy = options.triggeredBy || 'ADMIN_MANUAL';
  const scheduledTime = options.scheduledTime || '22:00';
  const forceRescan = Boolean(options.forceRescan);
  const isLmsJob = options.jobType === 'SYNC_LMS';
  const isSlinkJob = options.jobType === 'SYNC_SLINK_GRADES';

  // JOB 7: Quét SĐT & Email từ TKB học kỳ (gom cả TK liên kết QLDTTX + SV đang dùng MK mặc định)
  if (options.jobType === 'SYNC_CLASSMATE_CONTACTS') {
    return await enqueueClassmateContactsBatch({
      options,
      triggeredBy,
      scheduledTime,
      forceRescan,
    });
  }

  // JOB 8: Kiểm tra mật khẩu mặc định QLDTTX cho toàn bộ sinh viên chưa liên kết cổng QLDTTX hợp lệ
  if (options.jobType === 'CHECK_DEFAULT_PASSWORD') {
    return await enqueueDefaultPasswordCheckBatch({
      options,
      triggeredBy,
      scheduledTime,
      forceRescan,
    });
  }

  // 1. Xác định danh sách sinh viên mục tiêu theo từng loại hệ thống liên kết:
  // - SYNC_TIMETABLE, SYNC_GRADES & SYNC_EXAMS: Cổng Quản Lý Đào Tạo (QLDTTX / QLHT)
  // - SYNC_LMS: Cổng LMS PTTC1
  // - SYNC_SLINK_GRADES: Cổng PTIT S-Link
  let extAccounts = await prisma.externalAccount.findMany({
    where: isLmsJob
      ? {
          OR: [
            { systemKey: 'LMS_PTTC1' },
            { systemUrl: { contains: 'lms.pttc1.edu.vn' } },
          ],
        }
      : isSlinkJob
      ? {
          OR: [
            { systemKey: 'SLINK_PTIT' },
            { systemUrl: { contains: 'slink.ptit.edu.vn' } },
          ],
        }
      : {
          systemKey: 'QLDTTX_PTTC1',
        },
    select: {
      username: true,
      extUsername: true,
      extPassword: true,
      token: true,
      refreshToken: true,
    },
  });

  // Lọc chỉ giữ các tài khoản có mật khẩu, token hoặc refreshToken (đã cấu hình hợp lệ)
  extAccounts = extAccounts.filter(
    (acc) =>
      (acc.extPassword && acc.extPassword.trim()) ||
      (acc.refreshToken && acc.refreshToken.trim()) ||
      acc.token
  );

  if (options.targetUsernames && options.targetUsernames.length > 0) {
    const targetSet = new Set(options.targetUsernames.map((u) => u.trim().toUpperCase()));
    extAccounts = extAccounts.filter((acc) => targetSet.has(acc.username.toUpperCase()));
  }

  if (extAccounts.length === 0) {
    let emptyMsg = 'Không có sinh viên nào đã liên kết tài khoản Cổng Quản Lý Đào Tạo (QLDTTX/QLHT) để thực hiện đồng bộ.';
    if (isLmsJob) {
      emptyMsg = 'Không có sinh viên nào đã liên kết tài khoản LMS PTTC1 để thực hiện đồng bộ.';
    } else if (isSlinkJob) {
      emptyMsg = 'Không có sinh viên nào đã liên kết tài khoản PTIT S-Link để thực hiện đồng bộ.';
    }

    return {
      success: false,
      message: emptyMsg,
      totalItems: 0,
      batchId: null,
    };
  }

  // 2. Lấy thông tin họ tên sinh viên
  const usernames = Array.from(new Set(extAccounts.map((a) => a.username.toUpperCase())));
  const studentsInfo = await prisma.student.findMany({
    where: { maSV: { in: usernames } },
    select: { maSV: true, hoTen: true, hoLot: true, ten: true },
  });

  const nameMap = new Map<string, string>();
  studentsInfo.forEach((st) => {
    const fullName = st.hoTen || `${st.hoLot || ''} ${st.ten || ''}`.trim() || st.maSV;
    nameMap.set(st.maSV.toUpperCase(), fullName);
  });

  // 3. Tạo Batch mới
  const nowVN = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Ho_Chi_Minh' }));
  const dateStr = `${nowVN.getDate()}/${nowVN.getMonth() + 1}/${nowVN.getFullYear()}`;
  const actionTitle =
    options.title ||
    `${jobDef.name} (${scheduledTime ? `${scheduledTime} ` : ''}${dateStr})`;

  const batch = await prisma.globalSyncBatch.create({
    data: {
      jobType: options.jobType,
      title: actionTitle,
      triggeredBy,
      scheduledTime,
      forceRescan,
      totalItems: usernames.length,
      pendingCount: usernames.length,
      status: 'PENDING',
    },
  });

  // 4. Tạo các Queue Items cho từng sinh viên
  const queueData = usernames.map((uname) => ({
    batchId: batch.id,
    username: uname,
    studentName: nameMap.get(uname) || uname,
    jobType: options.jobType,
    status: 'QUEUED',
  }));

  await prisma.globalSyncQueueItem.createMany({
    data: queueData,
  });

  // 5. Kích hoạt Background Queue Worker
  setImmediate(() => {
    processGlobalSyncQueue(batch.id).catch((err) => {
      console.error('[GlobalSyncQueueWorker] Lỗi xử lý hàng đợi ngầm:', err);
    });
  });

  return {
    success: true,
    message: `Đã đưa ${usernames.length} sinh viên vào Hàng Đợi [${jobDef.shortName}] (Batch ID: ${batch.id})`,
    batchId: batch.id,
    jobType: options.jobType,
    forceRescan,
    totalItems: usernames.length,
  };
}

/**
 * Đưa Job 7 (SYNC_CLASSMATE_CONTACTS) vào hàng đợi với 2 nguồn tài khoản (FR-001, FR-002):
 * 1. Toàn bộ tài khoản đã liên kết cổng QLDTTX hợp lệ (ưu tiên chạy trước)
 * 2. Toàn bộ sinh viên có `qldttxDefaultPwdStatus === 'USING_DEFAULT'` và ngày sinh hợp lệ `ddmmyyyy`
 *    (khử trùng theo MaSV, không phân biệt trạng thái học tập, không giới hạn số SV/lớp)
 */
async function enqueueClassmateContactsBatch(params: {
  options: EnqueueGlobalSyncOptions;
  triggeredBy: string;
  scheduledTime: string;
  forceRescan: boolean;
}) {
  const { options, triggeredBy, scheduledTime, forceRescan } = params;
  const jobDef = GLOBAL_JOB_DEFINITIONS.SYNC_CLASSMATE_CONTACTS;

  const activeBatch = await prisma.globalSyncBatch.findFirst({
    where: {
      jobType: 'SYNC_CLASSMATE_CONTACTS',
      status: { in: ['PENDING', 'PROCESSING'] },
    },
    orderBy: { createdAt: 'desc' },
    select: { id: true },
  });

  if (activeBatch) {
    return {
      success: false,
      alreadyRunning: true,
      batchId: activeBatch.id,
      jobType: 'SYNC_CLASSMATE_CONTACTS' as const,
      forceRescan,
      totalItems: 0,
      message:
        'Đang có một đợt Quét SĐT & Email từ TKB chưa hoàn tất. Vui lòng chờ đợt hiện tại kết thúc hoặc hủy hàng đợi trước khi tạo đợt mới.',
    };
  }

  const [rawExtAccounts, defaultPwdStudents] = await Promise.all([
    prisma.externalAccount.findMany({
      where: { systemKey: 'QLDTTX_PTTC1' },
      select: {
        username: true,
        extPassword: true,
        token: true,
        refreshToken: true,
      },
    }),
    prisma.student.findMany({
      where: { qldttxDefaultPwdStatus: 'USING_DEFAULT' },
      select: {
        id: true,
        maSV: true,
        hoTen: true,
        hoLot: true,
        ten: true,
        ngaySinh: true,
      },
      orderBy: [{ maLop: 'asc' }, { maSV: 'asc' }],
    }),
  ]);

  const linkedUsernames = rawExtAccounts
    .filter(
      (acc) =>
        (acc.extPassword && acc.extPassword.trim()) ||
        (acc.refreshToken && acc.refreshToken.trim()) ||
        acc.token
    )
    .map((acc) => acc.username);

  const merged = mergeJob7AccountCandidates({
    linkedUsernames,
    defaultPwdStudents,
    targetUsernames: options.targetUsernames,
  });

  // Cập nhật INVALID_DOB cho SV nguồn MK mặc định bị thiếu/sai ngày sinh (FR-008)
  if (merged.invalidDobStudents.length > 0) {
    const now = new Date();
    const groupedByReason = new Map<string, number[]>();
    for (const item of merged.invalidDobStudents) {
      const ids = groupedByReason.get(item.reason) || [];
      ids.push(item.id);
      groupedByReason.set(item.reason, ids);
    }
    for (const [reason, ids] of groupedByReason.entries()) {
      await prisma.student.updateMany({
        where: { id: { in: ids } },
        data: {
          qldttxDefaultPwdStatus: 'INVALID_DOB',
          qldttxDefaultPwdCheckedAt: now,
          qldttxDefaultPwdError: reason,
        },
      });
    }
  }

  if (merged.candidates.length === 0) {
    return {
      success: false,
      message:
        'Không có tài khoản liên kết QLDTTX hoặc sinh viên đang dùng mật khẩu mặc định nào đủ điều kiện để quét SĐT & Email TKB.',
      totalItems: 0,
      batchId: null,
      jobType: 'SYNC_CLASSMATE_CONTACTS' as const,
      forceRescan,
      linkedAccountsCount: 0,
      defaultPwdAccountsCount: 0,
      invalidDobSkippedCount: merged.invalidDobStudents.length,
    };
  }

  // Bổ sung họ tên cho các tài khoản thuộc nguồn liên kết
  const missingNameUsernames = merged.candidates
    .filter((c) => !c.studentName)
    .map((c) => c.username);
  const nameMap = new Map<string, string>();
  if (missingNameUsernames.length > 0) {
    const studentsInfo = await prisma.student.findMany({
      where: { maSV: { in: missingNameUsernames } },
      select: { maSV: true, hoTen: true, hoLot: true, ten: true },
    });
    for (const st of studentsInfo) {
      const fullName = st.hoTen || `${st.hoLot || ''} ${st.ten || ''}`.trim() || st.maSV;
      nameMap.set(st.maSV.toUpperCase(), fullName);
    }
  }

  const nowVN = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Ho_Chi_Minh' }));
  const dateStr = `${nowVN.getDate()}/${nowVN.getMonth() + 1}/${nowVN.getFullYear()}`;
  const rescanSuffix = forceRescan ? ' [Quét lại toàn bộ]' : '';
  const actionTitle =
    options.title ||
    `${jobDef.name}${rescanSuffix} (${scheduledTime ? `${scheduledTime} ` : ''}${dateStr})`;

  const batch = await prisma.globalSyncBatch.create({
    data: {
      jobType: 'SYNC_CLASSMATE_CONTACTS',
      title: actionTitle,
      triggeredBy,
      scheduledTime,
      forceRescan,
      totalItems: merged.candidates.length,
      pendingCount: merged.candidates.length,
      status: 'PENDING',
    },
  });

  await prisma.globalSyncQueueItem.createMany({
    data: merged.candidates.map((c) => ({
      batchId: batch.id,
      username: c.username,
      studentName: c.studentName || nameMap.get(c.username) || c.username,
      jobType: 'SYNC_CLASSMATE_CONTACTS',
      status: 'QUEUED',
    })),
  });

  setImmediate(() => {
    processGlobalSyncQueue(batch.id).catch((err) => {
      console.error('[GlobalSyncQueueWorker] Lỗi xử lý hàng đợi Job 7:', err);
    });
  });

  const sourceBreakdown = `${merged.linkedCount} TK liên kết + ${merged.defaultPwdCount} TK mật khẩu mặc định`;
  return {
    success: true,
    message: `Đã đưa ${merged.candidates.length} sinh viên (${sourceBreakdown}) vào Hàng Đợi [${jobDef.shortName}${rescanSuffix}] (Batch ID: ${batch.id})`,
    batchId: batch.id,
    jobType: 'SYNC_CLASSMATE_CONTACTS' as const,
    forceRescan,
    totalItems: merged.candidates.length,
    linkedAccountsCount: merged.linkedCount,
    defaultPwdAccountsCount: merged.defaultPwdCount,
    invalidDobSkippedCount: merged.invalidDobStudents.length,
  };
}

/**
 * Đưa Job 8 (CHECK_DEFAULT_PASSWORD) vào hàng đợi:
 * - Chặn chạy chồng chéo (FR-008)
 * - Phạm vi: toàn bộ sinh viên CHƯA LIÊN KẾT cổng QLDTTX hợp lệ (bao gồm cả SV đã có tài khoản User)
 * - Sinh viên thiếu/sai ngày sinh được đánh dấu trực tiếp `INVALID_DOB` (không gửi request lên cổng trường)
 * - Chế độ mặc định (`forceRescan=false`): bỏ qua nhóm `CHANGED`, tự động kiểm tra lại `USING_DEFAULT`,
 *   `UNCHECKED`, `ERROR`, và `INVALID_DOB` đã được bổ sung ngày sinh hợp lệ
 * - Chế độ "Kiểm tra lại toàn bộ" (`forceRescan=true`): kiểm tra lại mọi SV chưa liên kết QLDTTX hợp lệ có ngày sinh hợp lệ
 */
async function enqueueDefaultPasswordCheckBatch(params: {
  options: EnqueueGlobalSyncOptions;
  triggeredBy: string;
  scheduledTime: string;
  forceRescan: boolean;
}) {
  const { options, triggeredBy, scheduledTime, forceRescan } = params;
  const jobDef = GLOBAL_JOB_DEFINITIONS.CHECK_DEFAULT_PASSWORD;

  const activeBatch = await prisma.globalSyncBatch.findFirst({
    where: {
      jobType: 'CHECK_DEFAULT_PASSWORD',
      status: { in: ['PENDING', 'PROCESSING'] },
    },
    orderBy: { createdAt: 'desc' },
    select: { id: true },
  });

  if (activeBatch) {
    return {
      success: false,
      alreadyRunning: true,
      batchId: activeBatch.id,
      jobType: 'CHECK_DEFAULT_PASSWORD' as const,
      forceRescan,
      totalItems: 0,
      message:
        'Đang có một đợt Kiểm tra Mật khẩu mặc định QLDTTX chưa hoàn tất. Vui lòng chờ đợt hiện tại kết thúc hoặc hủy hàng đợi trước khi tạo đợt mới.',
    };
  }

  const targetUpperList =
    options.targetUsernames && options.targetUsernames.length > 0
      ? Array.from(new Set(options.targetUsernames.map((u) => u.trim().toUpperCase()).filter(Boolean)))
      : null;

  const [candidates, rawQldttxAccounts] = await Promise.all([
    prisma.student.findMany({
      where: targetUpperList ? { maSV: { in: targetUpperList } } : undefined,
      select: {
        id: true,
        maSV: true,
        hoTen: true,
        hoLot: true,
        ten: true,
        ngaySinh: true,
        qldttxDefaultPwdStatus: true,
      },
      orderBy: [{ maLop: 'asc' }, { maSV: 'asc' }],
    }),
    prisma.externalAccount.findMany({
      where: {
        OR: [
          { systemKey: 'QLDTTX_PTTC1' },
          { systemUrl: { contains: 'qldttx.pttc1.edu.vn' } },
        ],
      },
      select: {
        username: true,
        systemKey: true,
        systemUrl: true,
        extPassword: true,
        token: true,
        refreshToken: true,
      },
    }),
  ]);

  const linkedQldttxUsernames = buildValidLinkedQldttxUsernameSet(rawQldttxAccounts);
  const {
    eligibleStudents,
    invalidDobUpdates,
    skippedLinkedQldttxCount,
    skippedChangedCount,
  } = filterDefaultPasswordBatchCandidates({
    students: candidates,
    linkedQldttxUsernames,
    forceRescan,
  });

  const now = new Date();

  // Cập nhật trạng thái INVALID_DOB trực tiếp (không tạo request đăng nhập thừa lên cổng QLDTTX)
  if (invalidDobUpdates.length > 0) {
    const groupedByReason = new Map<string, number[]>();
    for (const upd of invalidDobUpdates) {
      const ids = groupedByReason.get(upd.reason) || [];
      ids.push(upd.id);
      groupedByReason.set(upd.reason, ids);
    }
    for (const [reason, ids] of groupedByReason.entries()) {
      await prisma.student.updateMany({
        where: { id: { in: ids } },
        data: {
          qldttxDefaultPwdStatus: 'INVALID_DOB',
          qldttxDefaultPwdCheckedAt: now,
          qldttxDefaultPwdError: reason,
        },
      });
    }
  }

  if (eligibleStudents.length === 0) {
    const extraNotes: string[] = [];
    if (skippedLinkedQldttxCount > 0) {
      extraNotes.push(`${skippedLinkedQldttxCount} SV đã liên kết cổng QLDTTX`);
    }
    if (skippedChangedCount > 0) {
      extraNotes.push(`${skippedChangedCount} SV đã xác nhận đổi mật khẩu`);
    }
    if (invalidDobUpdates.length > 0) {
      extraNotes.push(`đã đánh dấu ${invalidDobUpdates.length} SV thiếu/sai ngày sinh`);
    }
    const suffix = extraNotes.length > 0 ? ` (${extraNotes.join(', ')})` : '';
    return {
      success: false,
      message: `Không có sinh viên chưa liên kết cổng QLDTTX nào đủ điều kiện cần kiểm tra mới${suffix}.`,
      totalItems: 0,
      batchId: null,
      jobType: 'CHECK_DEFAULT_PASSWORD' as const,
      forceRescan,
      invalidDobMarkedCount: invalidDobUpdates.length,
      skippedLinkedQldttxCount,
      skippedChangedCount,
    };
  }

  const nowVN = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Ho_Chi_Minh' }));
  const dateStr = `${nowVN.getDate()}/${nowVN.getMonth() + 1}/${nowVN.getFullYear()}`;
  const rescanSuffix = forceRescan ? ' [Kiểm tra lại toàn bộ]' : '';
  const actionTitle =
    options.title ||
    `${jobDef.name}${rescanSuffix} (${scheduledTime ? `${scheduledTime} ` : ''}${dateStr})`;

  const batch = await prisma.globalSyncBatch.create({
    data: {
      jobType: 'CHECK_DEFAULT_PASSWORD',
      title: actionTitle,
      triggeredBy,
      scheduledTime,
      forceRescan,
      totalItems: eligibleStudents.length,
      pendingCount: eligibleStudents.length,
      status: 'PENDING',
    },
  });

  await prisma.globalSyncQueueItem.createMany({
    data: eligibleStudents.map((st) => ({
      batchId: batch.id,
      username: st.maSV,
      studentName: st.fullName,
      jobType: 'CHECK_DEFAULT_PASSWORD',
      status: 'QUEUED',
    })),
  });

  setImmediate(() => {
    processGlobalSyncQueue(batch.id).catch((err) => {
      console.error('[GlobalSyncQueueWorker] Lỗi xử lý hàng đợi Job 8:', err);
    });
  });

  const detailParts: string[] = [];
  if (skippedLinkedQldttxCount > 0) {
    detailParts.push(`loại ${skippedLinkedQldttxCount} SV đã liên kết QLDTTX`);
  }
  if (skippedChangedCount > 0) {
    detailParts.push(`bỏ qua ${skippedChangedCount} SV đã đổi MK`);
  }
  if (invalidDobUpdates.length > 0) {
    detailParts.push(`đánh dấu ${invalidDobUpdates.length} SV thiếu/sai ngày sinh`);
  }
  const detailNote = detailParts.length > 0 ? ` (${detailParts.join(', ')})` : '';

  return {
    success: true,
    message: `Đã đưa ${eligibleStudents.length} sinh viên vào Hàng Đợi [${jobDef.shortName}${rescanSuffix}]${detailNote} (Batch ID: ${batch.id})`,
    batchId: batch.id,
    jobType: 'CHECK_DEFAULT_PASSWORD' as const,
    forceRescan,
    totalItems: eligibleStudents.length,
    invalidDobMarkedCount: invalidDobUpdates.length,
    skippedLinkedQldttxCount,
    skippedChangedCount,
  };
}
