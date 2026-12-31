export type LecturerPhoneFilter = 'all' | 'has_phone' | 'missing_phone';
export type LecturerSortBy = 'hoTen' | 'maGV' | 'updatedAt';
export type LecturerSortDir = 'asc' | 'desc';

export interface NormalizedLecturerCandidate {
  maGV: string | null;
  hoTen: string;
  hoTenNormalized: string;
  soDienThoai: string | null;
  subjects: string[];
}

export interface LecturerRowDto {
  id: number;
  maGV: string | null;
  hoTen: string;
  soDienThoai: string | null;
  subjects: string[];
  ghiChu: string | null;
  isManuallyEdited: boolean;
  lastEditedBy: string | null;
  lastSyncedAt: string | null;
  updatedAt: string;
}

export interface LecturerDirectoryStats {
  total: number;
  withPhone: number;
  withoutPhone: number;
  garbageCount?: number;
}

export interface LecturerListQueryParams {
  search: string;
  phoneFilter: LecturerPhoneFilter;
  sortBy: LecturerSortBy;
  sortDir: LecturerSortDir;
  page: number;
  pageSize: number;
}

export interface LecturerListResponseDto {
  success: true;
  items: LecturerRowDto[];
  pagination: {
    page: number;
    pageSize: number;
    totalFiltered: number;
    totalPages: number;
  };
  stats: LecturerDirectoryStats;
}

export interface LecturerPersistBatchResult {
  totalSeen: number;
  createdCount: number;
  updatedCount: number;
}

export interface LecturerBackfillResult extends LecturerPersistBatchResult {
  scannedTimetables: number;
  scannedCourseRegistrations: number;
}

export interface LecturerCleanupGarbageResult {
  deletedCount: number;
  remainingCount: number;
}

export interface UpdateLecturerInput {
  maGV?: string | null;
  hoTen: string;
  soDienThoai?: string | null;
  ghiChu?: string | null;
}
