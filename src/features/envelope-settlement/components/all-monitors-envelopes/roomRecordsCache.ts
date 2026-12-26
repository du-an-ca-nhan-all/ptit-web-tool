import { ExamRecord, ExamSession } from '../../../../types';
import { isActiveClassMember } from '../../../../utils/dataModel';

const MAX_ROOM_CACHE_ENTRIES = 100;
const MAX_CLASS_CACHE_ENTRIES = 50;

const roomRecordsCache = new Map<string, ExamRecord[]>();
const classRecordsCache = new Map<string, ExamRecord[]>();

function setBoundedCache<T>(cache: Map<string, T>, key: string, value: T, maxSize: number) {
  if (cache.size >= maxSize) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey !== undefined) {
      cache.delete(oldestKey);
    }
  }
  cache.set(key, value);
}

export function clearEnvelopeRoomCaches(): void {
  roomRecordsCache.clear();
  classRecordsCache.clear();
}

export function updateCachedRoomRecordPostponed(
  sessionId: string,
  maSV: string,
  isPostponed: boolean,
  batchCode?: string
): void {
  const cleanMaSV = (maSV || '').trim().toUpperCase();
  if (!cleanMaSV) return;

  const targetKeys = batchCode
    ? [`${batchCode.trim()}|${sessionId}`]
    : Array.from(roomRecordsCache.keys()).filter((k) => k.endsWith(`|${sessionId}`));

  for (const key of targetKeys) {
    const existing = roomRecordsCache.get(key);
    if (!existing) continue;
    roomRecordsCache.set(
      key,
      existing.map((r) =>
        (r.MaSV || '').trim().toUpperCase() === cleanMaSV ? { ...r, isPostponed } : r
      )
    );
  }
}

export async function fetchRoomRecordsOnDemand(
  session: ExamSession,
  signal?: AbortSignal
): Promise<ExamRecord[]> {
  const batchCode = (session.batchCode || '').trim();
  const cacheKey = `${batchCode}|${session.id}`;
  const cached = roomRecordsCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const params = new URLSearchParams({ all: 'true', includeMonitorlessPhones: 'true' });
  if (batchCode) params.set('batchCode', batchCode);
  if (session.room) params.set('mapThi', session.room);
  if (session.date) params.set('date', session.date);
  if (session.time) params.set('gioThi', session.time);
  if (session.subject) params.set('tenMH', session.subject);

  const res = await fetch(`/api/exam-records?${params.toString()}`, {
    cache: 'no-store',
    signal,
  });
  if (!res.ok) {
    return [];
  }

  const data = await res.json();
  const rawRecords: ExamRecord[] = Array.isArray(data?.records) ? data.records : [];
  const activeRecords = rawRecords.filter(isActiveClassMember);

  setBoundedCache(roomRecordsCache, cacheKey, activeRecords, MAX_ROOM_CACHE_ENTRIES);
  return activeRecords;
}

export async function fetchClassRecordsOnDemand(
  batchCode: string | undefined,
  classCode: string,
  signal?: AbortSignal
): Promise<ExamRecord[]> {
  const cleanClass = classCode.trim().toUpperCase();
  if (!cleanClass) return [];

  const cleanBatch = (batchCode || '').trim();
  const cacheKey = `${cleanBatch}|${cleanClass}`;
  const cached = classRecordsCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const params = new URLSearchParams({ all: 'true', classCode: cleanClass });
  if (cleanBatch) params.set('batchCode', cleanBatch);

  const res = await fetch(`/api/exam-records?${params.toString()}`, {
    cache: 'no-store',
    signal,
  });
  if (!res.ok) {
    return [];
  }

  const data = await res.json();
  const rawRecords: ExamRecord[] = Array.isArray(data?.records) ? data.records : [];
  const activeRecords = rawRecords.filter(isActiveClassMember);

  setBoundedCache(classRecordsCache, cacheKey, activeRecords, MAX_CLASS_CACHE_ENTRIES);
  return activeRecords;
}
