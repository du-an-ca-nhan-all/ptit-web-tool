export type ExamImportMode = 'replace' | 'append' | 'update';

export type ExamScheduleFieldName =
  | 'ngayThi'
  | 'gioThi'
  | 'mapThi'
  | 'nhomThi'
  | 'soPhutThi'
  | 'isPostponed';

export interface ExamCompositeKeyFields {
  maSV: string;
  maMH: string | null;
  tenMH: string | null;
  maHTThi: string | null;
  nhomHoc: string | null;
  toThi: string | null;
  maLopMH: string | null;
}

export interface ExamScheduleSnapshot {
  ngayThi: string | null;
  gioThi: string | null;
  mapThi: string | null;
  nhomThi: string | null;
  soPhutThi: string | null;
  isPostponed: boolean;
}

export interface ParsedStudentRow {
  maSV: string;
  hoLot: string | null;
  ten: string | null;
  hoTen: string | null;
  gioiTinh: string | null;
  ngaySinh: string | null;
  maLop: string | null;
  trangThai: string;
}

export interface ParsedExamCsvRow {
  rowNumber: number;
  compositeKey: string;
  maSV: string;
  batchCode: string;
  maMH: string | null;
  tenMH: string | null;
  maHTThi: string | null;
  nhomHoc: string | null;
  toThi: string | null;
  maLopMH: string | null;
  maDotThi: string;
  ngayThi: string | null;
  gioThi: string | null;
  mapThi: string | null;
  nhomThi: string | null;
  soPhutThi: string | null;
  tenDotThi: string;
  isPostponed: boolean;
  hasExplicitPostponed: boolean;
  studentHoTen: string | null;
  studentMaLop: string | null;
}

export interface ExamCsvDuplicateWarning {
  compositeKey: string;
  maSV: string;
  maMH: string | null;
  tenMH: string | null;
  rowNumbers: number[];
  keptRowNumber: number;
  skippedCount: number;
}

export interface ParsedExamCsvResult {
  totalValidRows: number;
  uniqueRows: ParsedExamCsvRow[];
  studentMap: Map<string, ParsedStudentRow>;
  csvDuplicates: ExamCsvDuplicateWarning[];
  totalCsvDuplicateRowsSkipped: number;
  presentMutableFields: Set<Exclude<ExamScheduleFieldName, 'isPostponed'>>;
}

export interface ExistingExamRecordEntity {
  id: number;
  maSV: string;
  batchCode: string | null;
  nhomThi: string | null;
  mapThi: string | null;
  maMH: string | null;
  tenMH: string | null;
  maHTThi: string | null;
  nhomHoc: string | null;
  toThi: string | null;
  maLopMH: string | null;
  ngayThi: string | null;
  gioThi: string | null;
  soPhutThi: string | null;
  maDotThi: string | null;
  tenDotThi: string | null;
  isPostponed: boolean;
  createdAt: Date;
  student?: {
    hoTen: string | null;
    maLop: string | null;
  } | null;
}

export interface ExistingExamRoomEntity {
  roomKey: string;
  mapThi: string;
  maMH: string | null;
  tenMH: string | null;
  ngayThi: string | null;
  gioThi: string | null;
  batchCode: string | null;
  customPrice: number;
}

export interface ExistingEnvelopeConfirmationEntity {
  sessionId: string;
  batchCode: string | null;
  room: string | null;
  date: string | null;
  time: string | null;
  subjectCode: string | null;
  subject: string | null;
  assignedClass: string;
  assistantStudentName?: string | null;
  customPrice: number | null;
}

export interface ExamDiffIdentity {
  compositeKey: string;
  maSV: string;
  hoTen: string | null;
  maLop: string | null;
  maMH: string | null;
  tenMH: string | null;
  maHTThi: string | null;
  nhomHoc: string | null;
  toThi: string | null;
  maLopMH: string | null;
}

export interface ExamDiffUpdateItem extends ExamDiffIdentity {
  matchedRecordId: number;
  duplicateRecordIdsToMerge: number[];
  duplicateSnapshotsToMerge: ExamScheduleSnapshot[];
  changedFields: ExamScheduleFieldName[];
  before: ExamScheduleSnapshot;
  after: ExamScheduleSnapshot;
}

export interface ExamDiffInsertItem extends ExamDiffIdentity {
  after: ExamScheduleSnapshot;
  isNewStudent: boolean;
}

export interface ExamDiffUnchangedItem extends ExamDiffIdentity {
  matchedRecordId: number;
  current: ExamScheduleSnapshot;
}

export type OperationalRoomMigrationStatus = 'AUTO_MIGRATABLE' | 'MANUAL_REVIEW';

export interface ExamOperationalRoomWarning {
  mapThi: string;
  ngayThi: string | null;
  gioThi: string | null;
  maMH: string | null;
  tenMH: string | null;
  hasCustomPrice: boolean;
  customPrice: number | null;
  hasEnvelopeConfirmation: boolean;
  assignedClass: string | null;
  assistantStudentName: string | null;
  affectedStudentCount: number;
  totalStudentsInOldRoom: number;
  migrationStatus: OperationalRoomMigrationStatus;
  migrationBlockedReason: string | null;
  targetMapThi: string | null;
  targetNgayThi: string | null;
  targetGioThi: string | null;
  oldEnvelopeSessionId: string | null;
  newEnvelopeSessionId: string | null;
  oldExamRoomKey: string | null;
  newExamRoomKey: string | null;
  dateOrTimeChanged: boolean;
}

export interface ExamBatchReimportPreviewSummary {
  totalValidRows: number;
  uniqueRowsAfterDedup: number;
  updateCount: number;
  insertCount: number;
  unchangedCount: number;
  csvDuplicateCount: number;
  legacyMergeCount: number;
  affectedRoomWarningCount: number;
  autoMigratableRoomCount: number;
  manualReviewRoomCount: number;
}

export interface ExamBatchReimportPreview {
  batchCode: string;
  batchName: string;
  fileName: string;
  summary: ExamBatchReimportPreviewSummary;
  updates: ExamDiffUpdateItem[];
  inserts: ExamDiffInsertItem[];
  unchanged: ExamDiffUnchangedItem[];
  csvDuplicates: ExamCsvDuplicateWarning[];
  affectedRooms: ExamOperationalRoomWarning[];
}

export interface ExamBatchReimportApplySummary {
  totalValidRows: number;
  uniqueRowsAfterDedup: number;
  updatedCount: number;
  insertedCount: number;
  unchangedCount: number;
  skippedUnmatchedCount: number;
  csvDuplicateCount: number;
  mergedLegacyDuplicateCount: number;
  resetReminderLogCount: number;
  migratedEnvelopeCount: number;
  migratedExamRoomCount: number;
  resetWaterReminderLogCount: number;
  affectedStudentCount: number;
  affectedRoomWarningCount: number;
}

export interface ExamBatchReimportApplyResult {
  batchCode: string;
  batchName: string;
  includeInserts: boolean;
  migrateOperationalRooms: boolean;
  summary: ExamBatchReimportApplySummary;
  affectedUsernames: string[];
  affectedRooms: ExamOperationalRoomWarning[];
}
