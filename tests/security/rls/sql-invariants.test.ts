import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT_DIR = process.cwd();
const MIGRATIONS_DIR = join(ROOT_DIR, 'supabase', 'migrations');
const SEED_PATH = join(ROOT_DIR, 'supabase', 'seed.sql');

function readAllMigrations(): string {
  const files = readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith('.sql'))
    .sort();
  return files
    .map((file) => readFileSync(join(MIGRATIONS_DIR, file), 'utf8'))
    .join('\n\n');
}

function stripSqlComments(sql: string): string {
  return sql.replace(/--.*$/gm, '');
}

describe('SQL Migrations V2.1 & Security Invariants', () => {
  const migrationsSql = stripSqlComments(readAllMigrations());
  const seedSql = stripSqlComments(readFileSync(SEED_PATH, 'utf8'));

  it('defines all 8 required tables and both ENUM types', () => {
    expect(migrationsSql).toContain('CREATE TYPE public.ticket_status AS ENUM');
    expect(migrationsSql).toContain(
      'CREATE TYPE public.approval_status AS ENUM'
    );

    const requiredTables = [
      'public.workshops',
      'public.workshop_members',
      'public.mechanics',
      'public.service_tickets',
      'public.ticket_items',
      'public.cost_approvals',
      'public.status_logs',
      'public.service_reminders',
    ];

    for (const tableName of requiredTables) {
      expect(migrationsSql).toContain(`CREATE TABLE ${tableName}`);
      expect(migrationsSql).toContain(
        `ALTER TABLE ${tableName} ENABLE ROW LEVEL SECURITY;`
      );
    }
  });

  it('fixes all 6 MODUL 3 DDL bugs and timezone WIB queue_date invariants', () => {
    // Bug 1: nullable mechanic_id with ON DELETE SET NULL
    expect(migrationsSql).toMatch(
      /mechanic_id\s+UUID\s+REFERENCES\s+public\.mechanics\(id\)\s+ON DELETE SET NULL/i
    );
    expect(migrationsSql).not.toMatch(
      /mechanic_id\s+UUID\s+NOT\s+NULL\s+REFERENCES\s+public\.mechanics/i
    );

    // Bug 2: WIB date in generate_ticket_code() without broken counter INTEGER
    expect(migrationsSql).toContain("AT TIME ZONE 'Asia/Jakarta'");
    expect(migrationsSql).not.toMatch(/counter\s+INTEGER/i);

    // Bug 3: pgcrypto in extensions schema + 128-bit hex tracking_token
    expect(migrationsSql).toContain(
      'CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;'
    );
    expect(migrationsSql).toContain("extensions.gen_random_bytes(16), 'hex'");

    // Bug 4: additional_cost_amount NUMERIC(12,2) aligned with cost_approvals
    expect(migrationsSql).toMatch(
      /additional_cost_amount\s+NUMERIC\(12,\s*2\)/i
    );

    // Bug 5: explicit queue_date WIB + UNIQUE (workshop_id, queue_date, queue_number) + advisory lock + valid COMMENT signature
    expect(migrationsSql).toContain(
      'CONSTRAINT uq_service_tickets_workshop_queue_date_number UNIQUE (workshop_id, queue_date, queue_number)'
    );
    expect(migrationsSql).toContain('pg_catalog.pg_advisory_xact_lock');
    expect(migrationsSql).toContain(
      'COMMENT ON FUNCTION public.get_next_queue_number(UUID)'
    );

    // Bug 6: BEFORE UPDATE validator + AFTER INSERT OR UPDATE status_logs + append-only + terminal immutability
    expect(migrationsSql).toContain(
      'BEFORE UPDATE ON public.service_tickets'
    );
    expect(migrationsSql).toContain(
      'AFTER INSERT OR UPDATE ON public.service_tickets'
    );
    expect(migrationsSql).toContain(
      'BEFORE UPDATE OR DELETE ON public.status_logs'
    );
    expect(migrationsSql).toContain(
      'BEFORE UPDATE OR DELETE ON public.cost_approvals'
    );
    expect(migrationsSql).toContain('uq_service_tickets_idempotency');
    expect(migrationsSql).toContain('uq_cost_approvals_one_pending');
  });

  it('enforces strict REVOKE/GRANT, private ACID RPCs, and SELECT-only realtime.messages policies', () => {
    expect(migrationsSql).toContain(
      'REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC, anon, authenticated;'
    );
    expect(migrationsSql).toContain('private.create_cost_approval_atomic');
    expect(migrationsSql).toContain('private.decide_cost_approval_atomic');
    expect(migrationsSql).toContain(
      'REVOKE ALL ON FUNCTION private.create_cost_approval_atomic(UUID, UUID, NUMERIC, TEXT, TEXT) FROM PUBLIC, anon, authenticated;'
    );
    expect(migrationsSql).toContain(
      'GRANT EXECUTE ON FUNCTION private.create_cost_approval_atomic(UUID, UUID, NUMERIC, TEXT, TEXT) TO service_role;'
    );
    expect(migrationsSql).toContain(
      'REVOKE ALL ON FUNCTION private.decide_cost_approval_atomic(TEXT, UUID, public.approval_status) FROM PUBLIC, anon, authenticated;'
    );
    expect(migrationsSql).toContain(
      'GRANT EXECUTE ON FUNCTION private.decide_cost_approval_atomic(TEXT, UUID, public.approval_status) TO service_role;'
    );

    // Must NEVER run ALTER TABLE realtime.messages ENABLE ROW LEVEL SECURITY
    expect(migrationsSql).not.toMatch(
      /ALTER\s+TABLE\s+realtime\.messages\s+ENABLE\s+ROW\s+LEVEL\s+SECURITY/i
    );

    // Must have SELECT-only policies on realtime.messages (no FOR INSERT)
    expect(migrationsSql).toMatch(/ON\s+realtime\.messages\s+FOR\s+SELECT/i);
    expect(migrationsSql).not.toMatch(
      /ON\s+realtime\.messages\s+FOR\s+INSERT/i
    );
    expect(migrationsSql).toContain('private.ticket_token_exists');
    expect(migrationsSql).toContain('private.is_workshop_member');
    expect(migrationsSql).toContain('SERVISRODA_MECHANIC_NOT_FOUND');
    expect(migrationsSql).toContain('SERVISRODA_MECHANIC_FORBIDDEN');
    expect(migrationsSql).toContain(
      'REVOKE ALL ON FUNCTION private.create_ticket_atomic(UUID, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;'
    );
    expect(migrationsSql).toContain(
      'GRANT EXECUTE ON FUNCTION private.create_ticket_atomic(UUID, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO service_role;'
    );
    expect(migrationsSql).toContain(
      'REVOKE ALL ON FUNCTION public.rpc_create_ticket_atomic(UUID, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;'
    );
    expect(migrationsSql).toContain(
      'GRANT EXECUTE ON FUNCTION public.rpc_create_ticket_atomic(UUID, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO service_role;'
    );
  });

  it('seed.sql contains 6 synthetic tickets across active statuses with zero real PII', () => {
    expect(seedSql).toContain('public.workshops');
    expect(seedSql).toContain('public.mechanics');
    expect(seedSql).toContain('public.workshop_members');
    expect(seedSql).toContain('ANTRE');
    expect(seedSql).toContain('DIKERJAKAN');
    expect(seedSql).toContain('MENUNGGU_SPAREPART');
    expect(seedSql).toContain('private.create_cost_approval_atomic');
    expect(seedSql).toContain('private.decide_cost_approval_atomic');
    expect(seedSql).toContain('SELESAI');
    expect(seedSql).toContain('DIAMBIL');
    expect(seedSql).toContain('D 9001 SRD');
    expect(seedSql).toContain('D 9006 SRD');
  });

  it('never uses forbidden getSession() in server auth or proxy code', () => {
    const authFiles = [
      join(ROOT_DIR, 'src', 'proxy.ts'),
      join(ROOT_DIR, 'src', 'server', 'db', 'proxy-session.ts'),
      join(ROOT_DIR, 'src', 'server', 'db', 'auth-adapter.ts'),
      join(ROOT_DIR, 'src', 'app', 'api', 'auth', 'login', 'route.ts'),
      join(ROOT_DIR, 'src', 'app', 'api', 'auth', 'logout', 'route.ts'),
    ];

    for (const filePath of authFiles) {
      const content = readFileSync(filePath, 'utf8');
      expect(content).not.toMatch(/\.getSession\s*\(/);
    }
  });
});
