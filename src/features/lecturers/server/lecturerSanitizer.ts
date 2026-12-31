import { cleanProfileString } from '@/src/features/external-portal/server/qldttx-server-service/profileSanitizer';
import { sanitizePhoneNumber } from '@/src/features/external-portal/server/qldttx-server-service/classmateContactsSanitizer';
import type { NormalizedLecturerCandidate } from '../types/lecturer.types';

const INVALID_CODE_TOKENS = new Set(['-', '--', '---', 'n/a', 'na', 'null', 'undefined', 'none', 'chua co', 'chưa có']);
const INVALID_NAME_TOKENS = new Set(['-', '--', '---', 'n/a', 'na', 'null', 'undefined', 'none', 'chua ro', 'chưa rõ', 'gv', 'giang vien']);

export function normalizeVietnameseForSearch(input: string): string {
  return String(input || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/\s+/g, ' ');
}

/**
 * Returns true when a trimmed string is a single token with no whitespace
 * (e.g. lecturer codes like "KVT100285", "GV/N-20311", "OANHNT", "hungcq").
 */
export function isGarbageCodeOnlyHoTen(hoTen: string): boolean {
  const trimmed = String(hoTen || '').trim();
  return trimmed.length > 0 && !/\s/.test(trimmed);
}

export function sanitizeLecturerCode(raw: unknown): string | null {
  const cleaned = cleanProfileString(raw);
  if (!cleaned) return null;
  const compact = cleaned.replace(/\s+/g, '').toUpperCase();
  if (!compact || compact.length > 40) return null;
  if (INVALID_CODE_TOKENS.has(normalizeVietnameseForSearch(compact))) return null;
  return compact;
}

export function sanitizeLecturerName(raw: unknown): string | null {
  const cleaned = cleanProfileString(raw);
  if (!cleaned) return null;
  const noHtml = cleaned.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().normalize('NFC');
  if (!noHtml || noHtml.length < 2) return null;
  // Reject standalone single tokens without whitespace (prevents any lecturer code format from being saved as hoTen)
  if (!noHtml.includes(' ')) return null;
  if (INVALID_NAME_TOKENS.has(normalizeVietnameseForSearch(noHtml))) return null;
  // Reject strings that are purely numbers/punctuation
  if (!/[a-zA-ZÀ-ỹ]/.test(noHtml)) return null;
  return noHtml;
}

export function formatSubjectLabel(maMon?: unknown, tenMon?: unknown): string | null {
  const code = cleanProfileString(maMon)?.toUpperCase() || '';
  const name = cleanProfileString(tenMon) || '';
  if (code && name) return `${code} - ${name}`;
  if (name) return name;
  if (code) return code;
  return null;
}

export function buildLecturerDedupeKey(params: {
  maGV: string | null;
  hoTenNormalized: string;
  soDienThoai: string | null;
}): string {
  if (params.maGV) return `CODE:${params.maGV}`;
  if (params.soDienThoai) return `NAME_PHONE:${params.hoTenNormalized}|${params.soDienThoai}`;
  return `NAME:${params.hoTenNormalized}`;
}

export function parseSubjectsJson(rawJson?: string | null): string[] {
  if (!rawJson) return [];
  try {
    const parsed = JSON.parse(rawJson);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((x): x is string => typeof x === 'string' && x.trim().length > 0);
  } catch {
    return [];
  }
}

export function mergeSubjectLists(existing: string[], incoming: string[]): {
  merged: string[];
  changed: boolean;
} {
  const byNorm = new Map<string, string>();
  for (const s of existing) {
    const clean = s.trim();
    if (!clean) continue;
    byNorm.set(normalizeVietnameseForSearch(clean), clean);
  }
  const initialSize = byNorm.size;
  for (const s of incoming) {
    const clean = s.trim();
    if (!clean) continue;
    const key = normalizeVietnameseForSearch(clean);
    if (!byNorm.has(key)) {
      byNorm.set(key, clean);
    }
  }
  const merged = Array.from(byNorm.values()).sort((a, b) => a.localeCompare(b, 'vi'));
  return { merged, changed: byNorm.size > initialSize };
}

function pickFirstClean(obj: Record<string, any>, keys: string[]): string | null {
  for (const key of keys) {
    if (obj && Object.prototype.hasOwnProperty.call(obj, key)) {
      const val = cleanProfileString(obj[key]);
      if (val !== null) return val;
    }
  }
  return null;
}

function splitMultiValues(raw: string | null): string[] {
  if (!raw) return [];
  const normalized = raw.replace(/<br\s*\/?>/gi, ';');
  const parts = normalized
    .split(/[;\n|]+/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length > 1) return parts;

  // Also split comma-separated multiple full names (each chunk has >= 2 words)
  const commaParts = normalized
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  if (commaParts.length > 1 && commaParts.every((p) => p.split(/\s+/).length >= 2)) {
    return commaParts;
  }

  return [normalized.trim()].filter(Boolean);
}

interface ParsedLecturerRawEntry {
  inlineCode: string | null;
  rawName: string;
}

/**
 * Format-first parser for raw QLDTTX lecturer strings.
 * Handles multi-line "<CODE>\n<FULL NAME>" pairs (any code style such as KVT100285,
 * GV/N-20311, OANHNT, hungcq), co-teaching pairs, semicolon/pipe-separated lists,
 * and comma-separated multi-word names without splitting code and name into two records.
 */
function parseLecturerEntriesFromRawName(raw: string): ParsedLecturerRawEntry[] {
  const normalized = raw.replace(/<br\s*\/?>/gi, '\n').replace(/\r\n?/g, '\n');
  const chunks = normalized
    .split(/[;|]+/)
    .map((c) => c.trim())
    .filter(Boolean);

  const entries: ParsedLecturerRawEntry[] = [];

  for (const chunk of chunks) {
    const lines = chunk
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    let idx = 0;
    while (idx < lines.length) {
      const curr = lines[idx];
      const next = lines[idx + 1];

      // Two-line pair: line 1 is whitespace-free code token, line 2 is valid full name (>= 2 words)
      if (
        isGarbageCodeOnlyHoTen(curr) &&
        next !== undefined &&
        sanitizeLecturerName(next) !== null
      ) {
        entries.push({ inlineCode: sanitizeLecturerCode(curr), rawName: next });
        idx += 2;
        continue;
      }

      // Comma-separated multiple full names on a single line (each chunk has >= 2 words)
      const commaParts = curr
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean);
      if (commaParts.length > 1 && commaParts.every((p) => p.split(/\s+/).length >= 2)) {
        for (const part of commaParts) {
          entries.push({ inlineCode: null, rawName: part });
        }
        idx += 1;
        continue;
      }

      if (sanitizeLecturerName(curr) !== null) {
        entries.push({ inlineCode: null, rawName: curr });
      }
      idx += 1;
    }
  }

  return entries;
}

/**
 * Parses inline patterns like "GV001 - Nguyễn Văn A", "GV/N-20311 - Trần B", or "OANHNT: Nguyễn Thị Oanh".
 */
function splitInlineCodeAndName(
  explicitCode: string | null,
  rawName: string
): { maGV: string | null; hoTen: string | null } {
  if (explicitCode) {
    return { maGV: sanitizeLecturerCode(explicitCode), hoTen: sanitizeLecturerName(rawName) };
  }

  const match = rawName.trim().match(/^([A-Za-z0-9/_.-]{2,40})\s*[-–:]\s*(.+)$/);
  if (match) {
    const candidateCode = sanitizeLecturerCode(match[1]);
    const candidateName = sanitizeLecturerName(match[2]);
    if (candidateCode && candidateName) {
      return { maGV: candidateCode, hoTen: candidateName };
    }
  }

  return { maGV: null, hoTen: sanitizeLecturerName(rawName) };
}

function extractLecturerNamesFromTkbString(tkb: string): string | null {
  const found: string[] = [];
  const regex = /(?:^|[,;\n<\s])GV(?:\s*:\s*|\s+)([^,;\n<]+)/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(tkb)) !== null) {
    const candidate = match[1].replace(/\s+\d{1,2}\/\d{1,2}\/\d{2,4}.*$/, '').trim();
    if (candidate && sanitizeLecturerName(candidate) !== null) {
      found.push(candidate);
    }
  }
  return found.length > 0 ? found.join('; ') : null;
}

function extractCandidatesFromSingleObject(
  obj: Record<string, any> | null | undefined,
  fallbackSubject?: string | null
): NormalizedLecturerCandidate[] {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return [];

  const subject =
    formatSubjectLabel(
      obj.ma_mon ?? obj.maMH ?? obj.subjectCode,
      obj.ten_mon ?? obj.tenMH ?? obj.subjectName
    ) ||
    fallbackSubject ||
    null;

  const rawCode = pickFirstClean(obj, [
    'ma_gv',
    'ma_giang_vien',
    'ma_cb',
    'ma_can_bo',
    'maGV',
    'id_gv',
  ]);
  const rawName = pickFirstClean(obj, [
    'gv',
    'ten_gv',
    'ho_ten_gv',
    'giang_vien',
    'ten_giang_vien',
    'ho_ten',
    'hoTen',
    'lecturer',
  ]);
  const rawPhone = pickFirstClean(obj, [
    'dt_gv',
    'dien_thoai_gv',
    'so_dien_thoai_gv',
    'sdt_gv',
    'dt_giang_vien',
    'dien_thoai',
    'so_dien_thoai',
    'soDienThoai',
  ]);

  let fallbackNameFromTkb: string | null = null;
  if (!rawName && typeof obj.tkb === 'string') {
    fallbackNameFromTkb = extractLecturerNamesFromTkbString(obj.tkb);
  }

  const effectiveRawName = rawName || fallbackNameFromTkb;
  if (!effectiveRawName) return [];

  const parsedEntries = parseLecturerEntriesFromRawName(effectiveRawName);
  if (parsedEntries.length === 0) return [];

  const codes = splitMultiValues(rawCode);
  const phones = splitMultiValues(rawPhone);

  const results: NormalizedLecturerCandidate[] = [];
  for (let i = 0; i < parsedEntries.length; i++) {
    const entry = parsedEntries[i];
    const explicitCode =
      codes.length === parsedEntries.length
        ? codes[i]
        : codes.length === 1 && parsedEntries.length === 1
          ? codes[0]
          : entry.inlineCode;
    const rawPhoneItem =
      phones.length === parsedEntries.length
        ? phones[i]
        : phones.length === 1 && parsedEntries.length === 1
          ? phones[0]
          : null;

    const { maGV, hoTen } = splitInlineCodeAndName(explicitCode, entry.rawName);
    if (!hoTen) continue;

    results.push({
      maGV,
      hoTen,
      hoTenNormalized: normalizeVietnameseForSearch(hoTen),
      soDienThoai: sanitizePhoneNumber(rawPhoneItem),
      subjects: subject ? [subject] : [],
    });
  }

  return results;
}

/**
 * Deduplicates an array of extracted lecturer candidates in memory before DB persistence.
 */
export function dedupeLecturerCandidates(
  candidates: NormalizedLecturerCandidate[]
): NormalizedLecturerCandidate[] {
  const byCode = new Map<string, NormalizedLecturerCandidate>();
  const codeless: NormalizedLecturerCandidate[] = [];

  const mergeInto = (target: NormalizedLecturerCandidate, incoming: NormalizedLecturerCandidate) => {
    if (!target.maGV && incoming.maGV) target.maGV = incoming.maGV;
    if (!target.soDienThoai && incoming.soDienThoai) target.soDienThoai = incoming.soDienThoai;
    if (incoming.hoTen.length > target.hoTen.length) {
      target.hoTen = incoming.hoTen;
      target.hoTenNormalized = incoming.hoTenNormalized;
    }
    target.subjects = mergeSubjectLists(target.subjects, incoming.subjects).merged;
  };

  for (const cand of candidates) {
    if (!cand.hoTen || !cand.hoTenNormalized) continue;

    if (cand.maGV) {
      const existingByCode = byCode.get(cand.maGV);
      if (existingByCode) {
        mergeInto(existingByCode, cand);
        continue;
      }

      // Check if an earlier codeless candidate matches this coded lecturer -> upgrade it
      const matchIdx = codeless.findIndex(
        (c) =>
          c.hoTenNormalized === cand.hoTenNormalized &&
          (!c.soDienThoai || !cand.soDienThoai || c.soDienThoai === cand.soDienThoai)
      );
      if (matchIdx >= 0) {
        const upgraded = codeless.splice(matchIdx, 1)[0];
        mergeInto(upgraded, cand);
        upgraded.maGV = cand.maGV;
        byCode.set(cand.maGV, upgraded);
      } else {
        byCode.set(cand.maGV, { ...cand, subjects: [...cand.subjects] });
      }
      continue;
    }

    // Codeless candidate: try matching an existing coded lecturer first
    let matchedCoded: NormalizedLecturerCandidate | undefined;
    for (const coded of byCode.values()) {
      if (
        coded.hoTenNormalized === cand.hoTenNormalized &&
        (!cand.soDienThoai || !coded.soDienThoai || coded.soDienThoai === cand.soDienThoai)
      ) {
        matchedCoded = coded;
        break;
      }
    }
    if (matchedCoded) {
      mergeInto(matchedCoded, cand);
      continue;
    }

    // Otherwise merge with matching codeless entry
    const existingCodeless = codeless.find(
      (c) =>
        c.hoTenNormalized === cand.hoTenNormalized &&
        (!cand.soDienThoai || !c.soDienThoai || c.soDienThoai === cand.soDienThoai)
    );
    if (existingCodeless) {
      mergeInto(existingCodeless, cand);
    } else {
      codeless.push({ ...cand, subjects: [...cand.subjects] });
    }
  }

  return [...byCode.values(), ...codeless];
}

/**
 * Extracts and deduplicates lecturers from QLDTTX schedule/course arrays (`ds_nhom_to`, `courses`, `rawList`, `ds_kqdkmh`).
 */
export function extractLecturersFromScheduleItems(
  rawItems: unknown[],
  fallbackSubject?: string | null
): NormalizedLecturerCandidate[] {
  if (!Array.isArray(rawItems) || rawItems.length === 0) return [];
  const collected: NormalizedLecturerCandidate[] = [];

  for (const raw of rawItems) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) continue;
    const item = raw as Record<string, any>;
    const itemSubject =
      formatSubjectLabel(
        item.ma_mon ?? item.maMH ?? item.to_hoc?.ma_mon,
        item.ten_mon ?? item.tenMH ?? item.to_hoc?.ten_mon
      ) ||
      fallbackSubject ||
      null;

    collected.push(...extractCandidatesFromSingleObject(item, itemSubject));

    if (item.to_hoc && typeof item.to_hoc === 'object') {
      collected.push(...extractCandidatesFromSingleObject(item.to_hoc, itemSubject));
    }

    if (Array.isArray(item.schedules)) {
      for (const sch of item.schedules) {
        collected.push(...extractCandidatesFromSingleObject(sch, itemSubject));
      }
    }

    if (Array.isArray(item.ds_giang_vien)) {
      for (const gvObj of item.ds_giang_vien) {
        collected.push(...extractCandidatesFromSingleObject(gvObj, itemSubject));
      }
    }
  }

  return dedupeLecturerCandidates(collected);
}

/**
 * Extracts any lecturer metadata returned alongside `w-locdssinhvientheotohoc` (`parsed.data`).
 */
export function extractLecturersFromCourseGroupPayload(
  dataObj: Record<string, any> | null | undefined,
  subjectContext?: { maMon?: string | null; tenMon?: string | null }
): NormalizedLecturerCandidate[] {
  if (!dataObj || typeof dataObj !== 'object' || Array.isArray(dataObj)) return [];
  const subject = formatSubjectLabel(subjectContext?.maMon, subjectContext?.tenMon);
  const collected: NormalizedLecturerCandidate[] = [];

  collected.push(...extractCandidatesFromSingleObject(dataObj, subject));
  if (dataObj.giang_vien && typeof dataObj.giang_vien === 'object') {
    collected.push(...extractCandidatesFromSingleObject(dataObj.giang_vien, subject));
  }
  if (dataObj.to_hoc && typeof dataObj.to_hoc === 'object') {
    collected.push(...extractCandidatesFromSingleObject(dataObj.to_hoc, subject));
  }
  if (Array.isArray(dataObj.ds_giang_vien)) {
    collected.push(...extractLecturersFromScheduleItems(dataObj.ds_giang_vien, subject));
  }
  if (Array.isArray(dataObj.ds_nhom_to)) {
    collected.push(...extractLecturersFromScheduleItems(dataObj.ds_nhom_to, subject));
  }

  return dedupeLecturerCandidates(collected);
}

/**
 * Extracts lecturers from persisted `StudentTimetableRecord.rawData` or `CourseRegistration.data` JSON.
 */
export function extractLecturersFromStoredJson(rawJson: string | null | undefined): NormalizedLecturerCandidate[] {
  if (!rawJson) return [];
  try {
    const parsed = JSON.parse(rawJson);
    const items: unknown[] = [];

    if (Array.isArray(parsed)) {
      items.push(...parsed);
    } else if (parsed && typeof parsed === 'object') {
      if (Array.isArray(parsed.rawList)) items.push(...parsed.rawList);
      if (Array.isArray(parsed.rawNhomTo)) items.push(...parsed.rawNhomTo);
      if (Array.isArray(parsed.courses)) items.push(...parsed.courses);
      if (Array.isArray(parsed.allCourses)) items.push(...parsed.allCourses);
      if (Array.isArray(parsed.semesters)) {
        for (const sem of parsed.semesters) {
          if (!sem || typeof sem !== 'object') continue;
          if (Array.isArray(sem.rawNhomTo)) items.push(...sem.rawNhomTo);
          if (Array.isArray(sem.courses)) items.push(...sem.courses);
        }
      }
      if (Array.isArray(parsed.ds_nhom_to)) items.push(...parsed.ds_nhom_to);
      if (Array.isArray(parsed.ds_kqdkmh)) items.push(...parsed.ds_kqdkmh);
      if (Array.isArray(parsed.data?.ds_kqdkmh)) items.push(...parsed.data.ds_kqdkmh);
      if (Array.isArray(parsed.data?.data?.ds_kqdkmh)) items.push(...parsed.data.data.ds_kqdkmh);
      if (Array.isArray(parsed.data?.ds_nhom_to)) items.push(...parsed.data.ds_nhom_to);
      if (Array.isArray(parsed.events)) items.push(...parsed.events);
    }

    return extractLecturersFromScheduleItems(items);
  } catch {
    return [];
  }
}
