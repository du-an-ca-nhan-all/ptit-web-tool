import { assertSafeSqlIdentifier } from './sqlSafety';

const DEFAULT_POSTGRES_SCHEMA = 'public';

function parseSearchPathSchema(optionsParam: string | null): string | null {
  if (!optionsParam) return null;
  const match = optionsParam.match(/(?:^|\s)(?:-c\s*|--)?search_path\s*=\s*([^\s]+)/i);
  if (!match?.[1]) return null;
  const firstEntry = match[1].split(',')[0]?.trim();
  if (!firstEntry) return null;
  const unquoted = firstEntry.replace(/^["']|["']$/g, '').trim();
  if (!unquoted || unquoted.startsWith('$')) return null;
  return unquoted;
}

/**
 * Trích xuất tên PostgreSQL schema từ connection URL (hỗ trợ `?schema=...` và `options=-c search_path=...`).
 */
export function extractSchemaFromDatabaseUrl(url?: string | null): string | null {
  const trimmed = url?.trim();
  if (!trimmed) return null;

  let rawSchema: string | null = null;

  try {
    const parsed = new URL(trimmed);
    const schemaParam = parsed.searchParams.get('schema')?.trim();
    if (schemaParam) {
      rawSchema = schemaParam;
    } else {
      rawSchema = parseSearchPathSchema(parsed.searchParams.get('options'));
    }
  } catch {
    const fallbackMatch = trimmed.match(/[?&]schema=([^&#]+)/i);
    if (fallbackMatch?.[1]) {
      rawSchema = decodeURIComponent(fallbackMatch[1]).trim();
    }
  }

  if (!rawSchema) return null;
  const unquoted = rawSchema.replace(/^["']|["']$/g, '').trim();
  if (!unquoted) return null;

  return assertSafeSqlIdentifier(unquoted, 'schema name');
}

/**
 * Xác định schema từ DATABASE_URL hoặc DATABASE_DIRECT_URL (ưu tiên DATABASE_URL, fallback sang DATABASE_DIRECT_URL, cuối cùng là 'public').
 */
export function resolveDatabaseSchema(options?: {
  databaseUrl?: string | null;
  directUrl?: string | null;
  fallback?: string;
}): string {
  const databaseUrl = options?.databaseUrl !== undefined ? options.databaseUrl : process.env.DATABASE_URL;
  const directUrl = options?.directUrl !== undefined ? options.directUrl : process.env.DATABASE_DIRECT_URL;
  const fallback = options?.fallback ?? DEFAULT_POSTGRES_SCHEMA;

  const fromPrimary = extractSchemaFromDatabaseUrl(databaseUrl);
  if (fromPrimary) return fromPrimary;

  const fromDirect = extractSchemaFromDatabaseUrl(directUrl);
  if (fromDirect) return fromDirect;

  return assertSafeSqlIdentifier(fallback, 'schema name');
}

/**
 * Lấy schema hiện tại của ứng dụng từ biến môi trường DATABASE_URL / DATABASE_DIRECT_URL.
 */
export function getDatabaseSchema(): string {
  return resolveDatabaseSchema();
}

/**
 * Đảm bảo connection URL có tham số `?schema=<schema>` nếu chưa có.
 */
export function ensureSchemaInDatabaseUrl(url: string, schema: string): string {
  const safeSchema = assertSafeSqlIdentifier(schema, 'schema name');
  if (extractSchemaFromDatabaseUrl(url)) return url;

  try {
    const parsed = new URL(url);
    parsed.searchParams.set('schema', safeSchema);
    return parsed.toString();
  } catch {
    const separator = url.includes('?') ? '&' : '?';
    return `${url}${separator}schema=${encodeURIComponent(safeSchema)}`;
  }
}

/**
 * Tạo datasource URL hiệu lực cho PrismaClient:
 * - Nếu DATABASE_URL không khai báo `?schema=...` nhưng DATABASE_DIRECT_URL có khai báo, tự động kế thừa schema đó.
 * - Nếu không có DATABASE_URL nhưng có DATABASE_DIRECT_URL, fallback sang DATABASE_DIRECT_URL.
 */
export function resolvePrismaDatasourceUrl(
  databaseUrl: string | undefined = process.env.DATABASE_URL,
  directUrl: string | undefined = process.env.DATABASE_DIRECT_URL
): string | undefined {
  const primary = databaseUrl?.trim();
  const direct = directUrl?.trim();

  if (!primary && !direct) return undefined;
  if (!primary && direct) return direct;

  if (primary && !extractSchemaFromDatabaseUrl(primary) && direct) {
    const directSchema = extractSchemaFromDatabaseUrl(direct);
    if (directSchema) {
      return ensureSchemaInDatabaseUrl(primary, directSchema);
    }
  }

  return undefined;
}
