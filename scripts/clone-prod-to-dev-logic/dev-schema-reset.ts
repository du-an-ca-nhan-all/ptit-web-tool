import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { PrismaClient } from '@prisma/client';
import { assertSafeSqlIdentifier } from '../../src/lib/sqlSafety';
import { getPublicTables } from './schema-introspection';

/**
 * 4. Xoá sạch toàn bộ tables / schema cũ trên DEV
 */
export async function dropAllDevTables(devPrisma: PrismaClient, devSchema = 'public') {
  const safeSchema = assertSafeSqlIdentifier(devSchema, 'schema name');
  try {
    // Drop và tạo lại schema đích (nhanh và sạch 100%)
    await devPrisma.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${safeSchema}" CASCADE;`);
    await devPrisma.$executeRawUnsafe(`CREATE SCHEMA "${safeSchema}";`);
    if (safeSchema === 'public') {
      await devPrisma.$executeRawUnsafe(`GRANT ALL ON SCHEMA "public" TO public;`).catch(() => {});
      await devPrisma.$executeRawUnsafe(`COMMENT ON SCHEMA "public" IS 'standard public schema';`).catch(() => {});
    }
  } catch {
    // Fallback: Tìm tất cả bảng và view trong schema đích để DROP CASCADE
    await devPrisma.$executeRawUnsafe(`CREATE SCHEMA IF NOT EXISTS "${safeSchema}";`).catch(() => {});

    const tables: any = await devPrisma.$queryRawUnsafe(
      `SELECT tablename FROM pg_tables WHERE schemaname = $1;`,
      safeSchema
    );
    if (Array.isArray(tables) && tables.length > 0) {
      for (const { tablename } of tables) {
        const safeTable = assertSafeSqlIdentifier(tablename, 'table name');
        await devPrisma.$executeRawUnsafe(`DROP TABLE IF EXISTS "${safeSchema}"."${safeTable}" CASCADE;`);
      }
    }

    // Drop enum types nếu có
    const types: any = await devPrisma.$queryRawUnsafe(
      `
      SELECT t.typname FROM pg_type t
      JOIN pg_namespace n ON t.typnamespace = n.oid
      WHERE n.nspname = $1 AND t.typtype = 'e';
    `,
      safeSchema
    );
    if (Array.isArray(types) && types.length > 0) {
      for (const { typname } of types) {
        const safeType = assertSafeSqlIdentifier(typname, 'type name');
        await devPrisma.$executeRawUnsafe(`DROP TYPE IF EXISTS "${safeSchema}"."${safeType}" CASCADE;`);
      }
    }
  }
}

/**
 * 5. Tái tạo cấu trúc bảng từ schema.prisma qua Prisma CLI
 */
export function pushSchemaToDev(devUrl: string, devDirectUrl = devUrl) {
  const prismaBin = path.join(process.cwd(), 'node_modules', '.bin', 'prisma');
  const prismaCmd = fs.existsSync(prismaBin) ? `"${prismaBin}"` : 'npx prisma';

  execSync(`${prismaCmd} db push --accept-data-loss --skip-generate`, {
    env: {
      ...process.env,
      DATABASE_URL: devUrl,
      DATABASE_DIRECT_URL: devDirectUrl,
    },
    stdio: 'inherit',
  });
}

async function recreateCustomTableFromProd(
  prodPrisma: PrismaClient,
  devPrisma: PrismaClient,
  table: string,
  prodSchema: string,
  devSchema: string
): Promise<void> {
  const safeProdSchema = assertSafeSqlIdentifier(prodSchema, 'schema name');
  const safeDevSchema = assertSafeSqlIdentifier(devSchema, 'schema name');
  try {
    const columns: any = await prodPrisma.$queryRawUnsafe(
      `
      SELECT
        column_name,
        data_type,
        udt_name,
        is_nullable,
        column_default
      FROM information_schema.columns
      WHERE table_schema = $1 AND table_name = $2
      ORDER BY ordinal_position;
    `,
      safeProdSchema,
      table
    );

    if (!Array.isArray(columns) || columns.length === 0) return;
    const safeTable = assertSafeSqlIdentifier(table, 'table name');
    const colDefs = columns.map((c: any) => {
      const safeColumn = assertSafeSqlIdentifier(c.column_name, 'column name');
      let typeStr = c.udt_name || c.data_type;
      if (typeStr === 'varchar') typeStr = 'text';
      if (typeStr === 'int4') typeStr = 'integer';
      if (typeStr === 'int8') typeStr = 'bigint';
      if (typeStr === 'bool') typeStr = 'boolean';
      const nullStr = c.is_nullable === 'NO' ? ' NOT NULL' : '';
      return `"${safeColumn}" ${typeStr}${nullStr}`;
    });

    await devPrisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS "${safeDevSchema}"."${safeTable}" (
        ${colDefs.join(',\n')}
      );
    `);
    console.log(`  ➕ Đã tự động tái tạo cấu trúc bảng tuỳ chỉnh "${safeDevSchema}"."${table}" trên DEV.`);
  } catch (err: any) {
    console.warn(`  ⚠️ Không thể tự động tạo DDL cho bảng "${table}":`, err.message);
  }
}

/**
 * 6. Tự động kiểm tra và tạo bù bất kỳ bảng nào có trên PROD nhưng chưa có trên DEV
 *    (Đặc biệt là _prisma_migrations hoặc các bảng ngoài schema.prisma)
 */
export async function ensureMissingTablesCreated(
  prodPrisma: PrismaClient,
  devPrisma: PrismaClient,
  prodTables: string[],
  prodSchema = 'public',
  devSchema = 'public'
) {
  const safeDevSchema = assertSafeSqlIdentifier(devSchema, 'schema name');
  const devTables = await getPublicTables(devPrisma, safeDevSchema);
  const missingTables = prodTables.filter((t) => !devTables.includes(t));

  for (const table of missingTables) {
    if (table === '_prisma_migrations') {
      await devPrisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS "${safeDevSchema}"."_prisma_migrations" (
          "id" VARCHAR(36) NOT NULL,
          "checksum" VARCHAR(64) NOT NULL,
          "finished_at" TIMESTAMPTZ,
          "migration_name" VARCHAR(255) NOT NULL,
          "logs" TEXT,
          "rolled_back_at" TIMESTAMPTZ,
          "started_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "applied_steps_count" INTEGER NOT NULL DEFAULT 0,
          CONSTRAINT "_prisma_migrations_pkey" PRIMARY KEY ("id")
        );
      `);
      console.log(`  ➕ Đã tự động tạo bảng hệ thống "${safeDevSchema}"."_prisma_migrations" trên DEV.`);
    } else {
      await recreateCustomTableFromProd(prodPrisma, devPrisma, table, prodSchema, safeDevSchema);
    }
  }
}

/**
 * 7. Tự động đồng bộ TẤT CẢ auto-increment sequences trên DEV
 *    (Không cần hardcode danh sách TABLES_WITH_ID)
 */
export async function syncAllDevSequences(devPrisma: PrismaClient, devSchema = 'public'): Promise<number> {
  const safeSchema = assertSafeSqlIdentifier(devSchema, 'schema name');
  const seqCols: any = await devPrisma.$queryRawUnsafe(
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

  let count = 0;
  if (Array.isArray(seqCols)) {
    for (const { table_name, column_name, seq_name } of seqCols) {
      if (!seq_name) continue;
      const safeTable = assertSafeSqlIdentifier(table_name, 'table name');
      const safeColumn = assertSafeSqlIdentifier(column_name, 'column name');
      try {
        await devPrisma.$executeRawUnsafe(
          `
          SELECT setval(
            $1,
            COALESCE((SELECT MAX("${safeColumn}") FROM "${safeSchema}"."${safeTable}"), 1),
            (SELECT MAX("${safeColumn}") IS NOT NULL FROM "${safeSchema}"."${safeTable}")
          );
        `,
          seq_name
        );
        count++;
      } catch (caughtError) {
        console.warn(`[dev-schema-reset] Non-fatal error:`, caughtError);
      }
    }
  }
  return count;
}
