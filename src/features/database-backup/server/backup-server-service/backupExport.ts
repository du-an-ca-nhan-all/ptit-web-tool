import { prisma } from '@/src/lib/prisma';
import { getDatabaseSchema } from '@/src/lib/databaseConfig';
import { assertSafeSqlIdentifier } from '@/src/lib/sqlSafety';
import type { DatabaseStats } from './types';
import { chunkArray, getTableAliases, sqlVal, toCamelCase } from './utils';
import { getDatabaseStats, getPublicTables, getTableDependencyOrder } from './postgresMetadata';

/**
 * 6. Xuất toàn bộ cơ sở dữ liệu sang JSON (Tự động quét tất cả bảng & cột)
 */
export async function exportDatabaseAsJson(): Promise<{
  metadata: {
    appName: string;
    version: string;
    exportedAt: string;
    database: string;
    schema: string;
    tables: string[];
    stats: DatabaseStats;
  };
  data: Record<string, any[]>;
}> {
  const safeSchema = assertSafeSqlIdentifier(getDatabaseSchema(), 'schema name');
  const stats = await getDatabaseStats(safeSchema);
  const tables = await getPublicTables(prisma, safeSchema);
  const sortedTables = await getTableDependencyOrder(prisma, tables, safeSchema);

  const data: Record<string, any[]> = {};

  for (const tableName of sortedTables) {
    const safeTableName = assertSafeSqlIdentifier(tableName, 'table name');
    try {
      const rows: any[] = await prisma.$queryRawUnsafe(`SELECT * FROM "${safeSchema}"."${safeTableName}";`);
      const rowData = Array.isArray(rows) ? rows : [];
      data[tableName] = rowData;

      // Tạo thêm alias camelCase và plural để tương thích ngược 100% với code cũ
      const camel = toCamelCase(tableName);
      data[camel] = rowData;
      for (const alias of getTableAliases(tableName)) {
        data[alias] = rowData;
      }
    } catch (err: any) {
      console.warn(`[BackupService] Lỗi khi đọc dữ liệu bảng ${safeSchema}.${tableName}:`, err.message);
      data[tableName] = [];
    }
  }

  return {
    metadata: {
      appName: 'PTIT Web Tool - Exam & Schedule Portal',
      version: '2.0.0',
      exportedAt: new Date().toISOString(),
      database: 'PostgreSQL',
      schema: safeSchema,
      tables: sortedTables,
      stats,
    },
    data,
  };
}

/**
 * 7. Xuất toàn bộ cơ sở dữ liệu sang SQL Dump (Tự động 100% bảng, cột & sequences)
 */
export async function exportDatabaseAsSqlDump(): Promise<string> {
  const safeSchema = assertSafeSqlIdentifier(getDatabaseSchema(), 'schema name');
  const stats = await getDatabaseStats(safeSchema);
  const tables = await getPublicTables(prisma, safeSchema);
  const sortedTables = await getTableDependencyOrder(prisma, tables, safeSchema);

  const lines: string[] = [];
  lines.push('-- ================================================================');
  lines.push('-- PTIT WEB TOOL - DYNAMIC POSTGRESQL DATABASE BACKUP (.sql)');
  lines.push(`-- App: PTIT Web Tool (v2.0.0)`);
  lines.push(`-- Schema: ${safeSchema}`);
  lines.push(`-- Exported At: ${new Date().toISOString()}`);
  lines.push(`-- Total Records: ${stats.totalRecords.toLocaleString('vi-VN')}`);
  lines.push(`-- Total Tables: ${tables.length} (${tables.join(', ')})`);
  lines.push('-- ================================================================');
  lines.push('');
  lines.push('BEGIN;');
  lines.push("SET session_replication_role = 'replica';");
  lines.push('');

  // 1. Truncate theo thứ tự đảo ngược ràng buộc (con trước, cha sau)
  const cleanTables = [...sortedTables].reverse();
  const truncateList = cleanTables
    .map((t) => `"${safeSchema}"."${assertSafeSqlIdentifier(t, 'table name')}"`)
    .join(', ');
  if (truncateList) {
    lines.push('-- 1. Clean existing records in cascade');
    lines.push(`TRUNCATE TABLE ${truncateList} CASCADE;`);
    lines.push('');
  }

  // 2. Nạp dữ liệu từng bảng động theo thứ tự cha trước con sau
  for (const tableName of sortedTables) {
    const safeTableName = assertSafeSqlIdentifier(tableName, 'table name');
    try {
      const rows: any[] = await prisma.$queryRawUnsafe(`SELECT * FROM "${safeSchema}"."${safeTableName}";`);
      if (!Array.isArray(rows) || rows.length === 0) {
        continue;
      }

      lines.push(`-- Table: "${safeSchema}"."${safeTableName}" (${rows.length} rows)`);
      const columns = Object.keys(rows[0]);
      const quotedCols = columns.map((c) => `"${assertSafeSqlIdentifier(c, 'column name')}"`).join(', ');

      // Nhóm theo chunk 100 dòng cho mỗi câu lệnh INSERT để file gọn và tốc độ nạp nhanh
      const rowChunks = chunkArray(rows, 100);
      for (const chunk of rowChunks) {
        const valuesList = chunk.map((r) => {
          const vals = columns.map((col) => sqlVal(r[col]));
          return `(${vals.join(', ')})`;
        });
        lines.push(`INSERT INTO "${safeSchema}"."${safeTableName}" (${quotedCols}) VALUES`);
        lines.push(`  ${valuesList.join(',\n  ')};`);
      }
      lines.push('');
    } catch (err: any) {
      console.warn(`[BackupService] Lỗi khi tạo SQL dump cho bảng ${safeSchema}.${tableName}:`, err.message);
    }
  }

  lines.push("SET session_replication_role = 'origin';");
  lines.push('');
  lines.push('-- Reset all auto-increment sequences dynamically');

  try {
    const seqCols: any = await prisma.$queryRawUnsafe(
      `
      SELECT
        c.table_name,
        c.column_name,
        pg_get_serial_sequence('"' || c.table_schema || '"."' || c.table_name || '"', c.column_name) AS seq_name
      FROM information_schema.columns c
      WHERE c.table_schema = $1
        AND pg_get_serial_sequence('"' || c.table_schema || '"."' || c.table_name || '"', c.column_name) IS NOT NULL;
    `,
      safeSchema
    );

    const validSeqCols = Array.isArray(seqCols) ? seqCols.filter((c: any) => Boolean(c.seq_name)) : [];
    for (const { table_name, column_name, seq_name } of validSeqCols) {
      const safeTable = assertSafeSqlIdentifier(table_name, 'table name');
      const safeCol = assertSafeSqlIdentifier(column_name, 'column name');
      const escapedSeqName = String(seq_name).replace(/'/g, "''");
      lines.push(`SELECT setval('${escapedSeqName}', coalesce(max("${safeCol}"), 1), max("${safeCol}") IS NOT NULL) FROM "${safeSchema}"."${safeTable}";`);
    }
  } catch (caughtError) {
    console.warn(`[backupExport] Non-fatal error:`, caughtError);
  }

  lines.push('');
  lines.push('COMMIT;');
  lines.push('');

  return lines.join('\n');
}
