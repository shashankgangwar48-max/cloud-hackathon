import crypto from 'node:crypto';
import { Pool } from 'pg';
import type { EstimateResult, SavedScenario, WorkloadInput } from './types';

declare global {
  // eslint-disable-next-line no-var
  var __cloudwisePgPool: Pool | undefined;
  // eslint-disable-next-line no-var
  var __cloudwiseSchemaReady: boolean | undefined;
}

export class DatabaseNotConfiguredError extends Error {
  constructor() {
    super(
      'Cloud database is not configured. Set DATABASE_URL (Neon Free or Supabase Postgres Free) in your environment variables.'
    );
    this.name = 'DatabaseNotConfiguredError';
  }
}

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.trim().length > 0);
}

function getPool(): Pool {
  if (!isDatabaseConfigured()) {
    throw new DatabaseNotConfiguredError();
  }
  if (!globalThis.__cloudwisePgPool) {
    const connectionString = process.env.DATABASE_URL!;
    const needsSsl =
      connectionString.includes('neon.tech') ||
      connectionString.includes('supabase.co') ||
      connectionString.includes('sslmode=require') ||
      process.env.NODE_ENV === 'production';

    globalThis.__cloudwisePgPool = new Pool({
      connectionString,
      max: 5,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
      ssl: needsSsl ? { rejectUnauthorized: false } : undefined,
    });
  }
  return globalThis.__cloudwisePgPool;
}

async function ensureSchema(): Promise<Pool> {
  const pool = getPool();
  if (!globalThis.__cloudwiseSchemaReady) {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS scenarios (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        input_json JSONB NOT NULL,
        estimate_json JSONB NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_scenarios_created_at ON scenarios (created_at DESC);
    `);
    globalThis.__cloudwiseSchemaReady = true;
  }
  return pool;
}

function mapRow(row: {
  id: string;
  name: string;
  input_json: WorkloadInput;
  estimate_json: EstimateResult;
  created_at: Date | string;
}): SavedScenario {
  return {
    id: row.id,
    name: row.name,
    input: row.input_json,
    estimate: row.estimate_json,
    createdAt:
      row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
  };
}

export async function createScenario(
  input: WorkloadInput,
  estimate: EstimateResult
): Promise<SavedScenario> {
  const pool = await ensureSchema();
  const id = crypto.randomBytes(6).toString('base64url');
  const result = await pool.query(
    `INSERT INTO scenarios (id, name, input_json, estimate_json)
     VALUES ($1, $2, $3::jsonb, $4::jsonb)
     RETURNING id, name, input_json, estimate_json, created_at`,
    [id, input.name, JSON.stringify(input), JSON.stringify(estimate)]
  );
  return mapRow(result.rows[0]);
}

export async function listScenarios(limit = 50): Promise<SavedScenario[]> {
  const pool = await ensureSchema();
  const result = await pool.query(
    `SELECT id, name, input_json, estimate_json, created_at
     FROM scenarios
     ORDER BY created_at DESC
     LIMIT $1`,
    [Math.min(Math.max(limit, 1), 100)]
  );
  return result.rows.map(mapRow);
}

export async function getScenarioById(id: string): Promise<SavedScenario | null> {
  const pool = await ensureSchema();
  const result = await pool.query(
    `SELECT id, name, input_json, estimate_json, created_at
     FROM scenarios
     WHERE id = $1`,
    [id]
  );
  if (result.rows.length === 0) return null;
  return mapRow(result.rows[0]);
}

export async function deleteScenarioById(id: string): Promise<boolean> {
  const pool = await ensureSchema();
  const result = await pool.query(`DELETE FROM scenarios WHERE id = $1`, [id]);
  return (result.rowCount ?? 0) > 0;
}
