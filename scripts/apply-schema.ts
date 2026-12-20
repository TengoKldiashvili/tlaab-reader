import postgres from 'postgres';
import fs from 'fs/promises';
import path from 'path';
import * as dotenv from 'dotenv';

// Load environment variables from .env or .env.local
dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  console.error('❌ Error: DATABASE_URL environment variable is not defined.');
  process.exit(1);
}

async function main() {
  console.log('⚡ Applying database schema from schema.sql...');

  const schemaPath = path.resolve(process.cwd(), 'schema.sql');
  let schemaSql: string;

  try {
    schemaSql = await fs.readFile(schemaPath, 'utf8');
  } catch (error) {
    console.error(`❌ Error reading schema.sql at ${schemaPath}:`, error);
    process.exit(1);
  }

  // Force SSL if in production or default SSL options matching database connection rules
  const useSsl = process.env.NODE_ENV === 'production' && process.env.DB_DISABLE_SSL !== 'true';
  const sql = postgres(databaseUrl!, {
    ssl: useSsl ? { rejectUnauthorized: false } : undefined,
  });

  try {
    // Execute all SQL statements in schema.sql
    await sql.unsafe(schemaSql);
    console.log('✅ Database schema applied successfully.');
  } catch (error) {
    console.error('❌ Error applying schema:', error);
    process.exit(1);
  } finally {
    await sql.end();
  }
}

main();
