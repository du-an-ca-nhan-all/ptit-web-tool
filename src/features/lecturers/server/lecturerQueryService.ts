import { prisma } from '@/src/lib/prisma';
import { mapLecturerDbToDto, type LecturerDbRecord } from './lecturerRepository';
import { isGarbageCodeOnlyHoTen, normalizeVietnameseForSearch } from './lecturerSanitizer';
import type {
  LecturerDirectoryStats,
  LecturerListQueryParams,
  LecturerListResponseDto,
  LecturerPhoneFilter,
  LecturerRowDto,
  LecturerSortBy,
  LecturerSortDir,
} from '../types/lecturer.types';

export function parseLecturerQueryParams(searchParams: URLSearchParams): LecturerListQueryParams {
  const search = (searchParams.get('search') || '').trim().slice(0, 120);
  const rawPhoneFilter = (searchParams.get('phoneFilter') || 'all').trim();
  const phoneFilter: LecturerPhoneFilter =
    rawPhoneFilter === 'has_phone' || rawPhoneFilter === 'missing_phone'
      ? rawPhoneFilter
      : 'all';

  const rawSortBy = (searchParams.get('sortBy') || 'hoTen').trim();
  const sortBy: LecturerSortBy =
    rawSortBy === 'maGV' || rawSortBy === 'updatedAt' ? rawSortBy : 'hoTen';

  const rawSortDir = (searchParams.get('sortDir') || '').trim().toLowerCase();
  const sortDir: LecturerSortDir =
    rawSortDir === 'asc' || rawSortDir === 'desc'
      ? rawSortDir
      : sortBy === 'updatedAt'
        ? 'desc'
        : 'asc';

  const pageRaw = Number.parseInt(searchParams.get('page') || '1', 10);
  const page = Number.isInteger(pageRaw) && pageRaw >= 1 ? pageRaw : 1;

  const pageSizeRaw = Number.parseInt(searchParams.get('pageSize') || '25', 10);
  const pageSize =
    Number.isInteger(pageSizeRaw) && pageSizeRaw >= 10 && pageSizeRaw <= 100
      ? pageSizeRaw
      : 25;

  return { search, phoneFilter, sortBy, sortDir, page, pageSize };
}

/**
 * Pure filter + sort + paginate helper (used by both GET /api/lecturers and GET /api/lecturers/export).
 */
export function filterAndSortLecturers(
  allRows: LecturerRowDto[],
  params: Pick<LecturerListQueryParams, 'search' | 'phoneFilter' | 'sortBy' | 'sortDir'>
): {
  filtered: LecturerRowDto[];
  stats: LecturerDirectoryStats;
} {
  let withPhone = 0;
  let withoutPhone = 0;
  let garbageCount = 0;
  for (const row of allRows) {
    if (row.soDienThoai) withPhone++;
    else withoutPhone++;
    if (!row.isManuallyEdited && !row.maGV && !row.soDienThoai && isGarbageCodeOnlyHoTen(row.hoTen)) {
      garbageCount++;
    }
  }

  const stats: LecturerDirectoryStats = {
    total: allRows.length,
    withPhone,
    withoutPhone,
    garbageCount,
  };

  const normQuery = normalizeVietnameseForSearch(params.search);
  const digitsQuery = params.search.replace(/[\s.\-()]/g, '');

  const filtered = allRows.filter((row) => {
    if (params.phoneFilter === 'has_phone' && !row.soDienThoai) return false;
    if (params.phoneFilter === 'missing_phone' && row.soDienThoai) return false;

    if (!normQuery) return true;

    const codeNorm = normalizeVietnameseForSearch(row.maGV || '');
    const nameNorm = normalizeVietnameseForSearch(row.hoTen);
    const phoneNorm = (row.soDienThoai || '').replace(/[\s.\-()]/g, '');
    const subjectsNorm = normalizeVietnameseForSearch(row.subjects.join(' '));
    const noteNorm = normalizeVietnameseForSearch(row.ghiChu || '');

    return (
      codeNorm.includes(normQuery) ||
      nameNorm.includes(normQuery) ||
      (digitsQuery.length > 0 && phoneNorm.includes(digitsQuery)) ||
      phoneNorm.includes(normQuery) ||
      subjectsNorm.includes(normQuery) ||
      noteNorm.includes(normQuery)
    );
  });

  const dir = params.sortDir === 'desc' ? -1 : 1;
  filtered.sort((a, b) => {
    if (params.sortBy === 'updatedAt') {
      return (a.updatedAt.localeCompare(b.updatedAt)) * dir;
    }
    if (params.sortBy === 'maGV') {
      if (!a.maGV && !b.maGV) return a.hoTen.localeCompare(b.hoTen, 'vi');
      if (!a.maGV) return 1; // Always push codeless rows after coded rows
      if (!b.maGV) return -1;
      return a.maGV.localeCompare(b.maGV, 'vi') * dir;
    }
    return a.hoTen.localeCompare(b.hoTen, 'vi') * dir;
  });

  return { filtered, stats };
}

export async function queryLecturersDirectory(
  params: LecturerListQueryParams,
  loadAllRows: () => Promise<LecturerDbRecord[]> = () => prisma.lecturer.findMany()
): Promise<LecturerListResponseDto> {
  const dbRows = await loadAllRows();
  const dtos = dbRows.map(mapLecturerDbToDto);
  const { filtered, stats } = filterAndSortLecturers(dtos, params);

  const totalFiltered = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalFiltered / params.pageSize));
  const safePage = Math.min(params.page, totalPages);
  const start = (safePage - 1) * params.pageSize;
  const items = filtered.slice(start, start + params.pageSize);

  return {
    success: true,
    items,
    pagination: {
      page: safePage,
      pageSize: params.pageSize,
      totalFiltered,
      totalPages,
    },
    stats,
  };
}
