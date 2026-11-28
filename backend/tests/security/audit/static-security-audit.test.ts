import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { runInNewContext } from 'node:vm';
import { NextRequest } from 'next/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import {
  ApiErrorSchema,
  BroadcastEventSchema,
  type StaffSessionDto,
} from '@/contracts';
import { createErrorResponse } from '@/server/db/runtime';
import {
  handleCreateApprovalRequest,
  registerApprovalsDeps,
  resetApprovalsDeps,
} from '@/server/modules/approvals';
import { createWaLinkBuilder } from '@/server/modules/notifications';
import { jsonError } from '@/server/modules/tickets';

const ROOT_DIR = process.cwd();

function listFilesRecursive(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      results.push(...listFilesRecursive(full));
    } else if (/\.(ts|tsx)$/.test(entry)) {
      results.push(full);
    }
  }
  return results;
}

function stripTsComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|\s)\/\/.*$/gm, '$1');
}

function stripSqlComments(sql: string): string {
  return sql
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/--.*$/gm, '');
}

describe('Sumbu 2 & 3 — Static Security, Architecture Boundary, & Anti Test-Cheating Audit', () => {
  it('enforces zero getSession() usage anywhere in src/', () => {
    const srcFiles = listFilesRecursive(join(ROOT_DIR, 'src'));
    for (const file of srcFiles) {
      const code = stripTsComments(readFileSync(file, 'utf8'));
      expect(code, `Forbidden getSession() in ${relative(ROOT_DIR, file)}`).not.toMatch(
        /\.getSession\s*\(/
      );
    }
  });

  it('enforces strict port isolation (modules never import db; contracts & shared stay pure)', () => {
    const contractsFiles = listFilesRecursive(join(ROOT_DIR, 'src', 'contracts'));
    for (const file of contractsFiles) {
      const code = stripTsComments(readFileSync(file, 'utf8'));
      expect(code, `Forbidden server import in ${relative(ROOT_DIR, file)}`).not.toMatch(
        /from\s+['"](@\/server|@supabase|next\/)/
      );
    }

    const moduleFiles = listFilesRecursive(join(ROOT_DIR, 'src', 'server', 'modules'));
    for (const file of moduleFiles) {
      const code = stripTsComments(readFileSync(file, 'utf8'));
      expect(code, `Cross-module db import in ${relative(ROOT_DIR, file)}`).not.toMatch(
        /from\s+['"](@\/server\/db|\.\.\/db)/
      );
    }

    const sharedFiles = listFilesRecursive(join(ROOT_DIR, 'src', 'shared'));
    for (const file of sharedFiles) {
      const code = stripTsComments(readFileSync(file, 'utf8'));
      expect(code, `Forbidden server import in ${relative(ROOT_DIR, file)}`).not.toMatch(
        /from\s+['"](@\/server|@supabase)/
      );
    }
  });

  it('enforces zero explicit any, zero TS suppressions, and zero skipped/todo tests', () => {
    const srcFiles = listFilesRecursive(join(ROOT_DIR, 'src'));
    const testFiles = listFilesRecursive(join(ROOT_DIR, 'tests')).filter(
      (f) => !f.endsWith('static-security-audit.test.ts')
    );

    for (const file of [...srcFiles, ...testFiles]) {
      const raw = readFileSync(file, 'utf8');
      const rel = relative(ROOT_DIR, file);
      expect(raw, `TS suppression found in ${rel}`).not.toMatch(
        /@ts-ignore|@ts-expect-error|@ts-nocheck|eslint-disable/
      );

      const code = stripTsComments(raw);
      expect(code, `Explicit any type found in ${rel}`).not.toMatch(
        /(:\s*any\b|\bas\s+any\b|<any>|Array<any>)/
      );
    }

    for (const file of testFiles) {
      const code = stripTsComments(readFileSync(file, 'utf8'));
      const rel = relative(ROOT_DIR, file);
      expect(code, `Skipped/todo/only test found in ${rel}`).not.toMatch(
        /\b(it|test|describe)\.(skip|only|todo)\s*\(/
      );
    }
  });

  it('verifies SQL migrations never enable RLS on realtime.messages, enforce SELECT-only broadcast policies, and lock immutability & RPC privileges', () => {
    const migrationsDir = join(ROOT_DIR, 'supabase', 'migrations');
    const files = readdirSync(migrationsDir)
      .filter((f) => f.endsWith('.sql'))
      .sort();
    expect(files.length).toBeGreaterThanOrEqual(2);

    const allSql = stripSqlComments(
      files.map((f) => readFileSync(join(migrationsDir, f), 'utf8')).join('\n\n')
    );

    expect(allSql).not.toMatch(
      /ALTER\s+TABLE\s+realtime\.messages\s+ENABLE\s+ROW\s+LEVEL\s+SECURITY/i
    );
    expect(allSql).toMatch(/ON\s+realtime\.messages\s+FOR\s+SELECT/i);
    expect(allSql).not.toMatch(
      /ON\s+realtime\.messages\s+FOR\s+(INSERT|UPDATE|DELETE)/i
    );

    expect(allSql).toContain(
      'REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC, anon, authenticated;'
    );
    expect(allSql).not.toMatch(/GRANT\s+[^;]*\bON\s+(?:TABLE\s+)?public\.[^;]*\bTO\s+[^;]*\banon\b/i);

    expect(allSql).toMatch(/BEFORE\s+UPDATE\s+OR\s+DELETE\s+ON\s+public\.status_logs/i);
    expect(allSql).toMatch(/BEFORE\s+UPDATE\s+OR\s+DELETE\s+ON\s+public\.cost_approvals/i);
    expect(allSql).toMatch(/BEFORE\s+INSERT\s+ON\s+public\.ticket_items/i);

    expect(allSql).toMatch(/private\.create_cost_approval_atomic[\s\S]*FOR\s+UPDATE/i);
    expect(allSql).toMatch(/private\.decide_cost_approval_atomic[\s\S]*FOR\s+UPDATE/i);
    expect(allSql).toContain(
      'REVOKE ALL ON FUNCTION private.create_cost_approval_atomic(UUID, UUID, NUMERIC, TEXT, TEXT) FROM PUBLIC, anon, authenticated;'
    );
    expect(allSql).toContain(
      'GRANT EXECUTE ON FUNCTION private.create_cost_approval_atomic(UUID, UUID, NUMERIC, TEXT, TEXT) TO service_role;'
    );
    expect(allSql).toContain(
      'REVOKE ALL ON FUNCTION private.decide_cost_approval_atomic(TEXT, UUID, public.approval_status) FROM PUBLIC, anon, authenticated;'
    );
    expect(allSql).toContain(
      'GRANT EXECUTE ON FUNCTION private.decide_cost_approval_atomic(TEXT, UUID, public.approval_status) TO service_role;'
    );
  });

  it('verifies zero tracked .env secrets and zero real credentials in .env.example', () => {
    const tracked = execFileSync('git', ['ls-files'], {
      cwd: ROOT_DIR,
      encoding: 'utf8',
    })
      .split(/\r?\n/)
      .filter(Boolean);

    const trackedEnvFiles = tracked.filter(
      (f) => /(^|\/)\.env(\.|$)/.test(f) && f !== '.env.example'
    );
    expect(trackedEnvFiles).toEqual([]);

    const envExample = readFileSync(join(ROOT_DIR, '.env.example'), 'utf8');
    expect(envExample).not.toMatch(/eyJhbGciOi/);
    expect(envExample).not.toContain('sb_secret_N7UND0UgjKTVK');
    expect(envExample).toContain('SUPABASE_SECRET_KEY=sb_secret_your_local_or_project_secret_key');
  });

  it('enforces BroadcastEventSchema strict zero-PII validation across all 3 event types', () => {
    const baseEvents = [
      {
        topic: 'ticket:9f84a2c0e71b4d1289ab0123cd45ef67',
        event: 'ticket.updated',
        payload: {
          ticket_id: '8e1f7c22-1111-4111-8111-111111111111',
          ticket_code: 'SR-20261128-0001',
          ticket_status: 'DIKERJAKAN',
          updated_at: '2026-11-28T01:00:00.000Z',
        },
      },
      {
        topic: 'workshop:11111111-1111-4111-8111-111111111101',
        event: 'queue.changed',
        payload: {
          workshop_id: '11111111-1111-4111-8111-111111111101',
          ticket_id: '8e1f7c22-1111-4111-8111-111111111111',
          ticket_status: 'DIKERJAKAN',
          queue_date: '2026-11-28',
          updated_at: '2026-11-28T01:00:00.000Z',
        },
      },
      {
        topic: 'workshop:11111111-1111-4111-8111-111111111101',
        event: 'approval.decided',
        payload: {
          workshop_id: '11111111-1111-4111-8111-111111111101',
          ticket_id: '8e1f7c22-1111-4111-8111-111111111111',
          ticket_code: 'SR-20261128-0001',
          approval_id: '44444444-4444-4444-8444-444444444444',
          approval_status: 'approved',
          ticket_status: 'DIKERJAKAN',
          customer_decided_at: '2026-11-28T01:05:00.000Z',
        },
      },
    ] as const;

    for (const valid of baseEvents) {
      expect(BroadcastEventSchema.safeParse(valid).success).toBe(true);

      for (const forbiddenKey of [
        'customer_whatsapp',
        'license_plate',
        'phone',
        'email',
        'secret',
      ]) {
        const mutated = {
          ...valid,
          payload: {
            ...valid.payload,
            [forbiddenKey]: 'leak-value',
          },
        };
        expect(
          BroadcastEventSchema.safeParse(mutated).success,
          `${valid.event} accepted forbidden field ${forbiddenKey}`
        ).toBe(false);
      }
    }
  });

  it('enforces extractAppError HTTP status bounds, safe fields, and cross-realm AppError in db/runtime, tickets/http, and approvals/http', async () => {
    const crossRealmErr = runInNewContext(
      "Object.assign(new Error('Audit cross-realm error'), { name: 'AppError', code: 'CONFLICT_TEST', httpStatus: 999 })"
    ) as unknown;
    const unknownCodeRes = createErrorResponse(crossRealmErr, 'req-unknown');
    expect(unknownCodeRes.status).toBe(500);
    expect(ApiErrorSchema.parse(await unknownCodeRes.json()).error.code).toBe(
      'INTERNAL_ERROR'
    );

    const badBoundsErr = runInNewContext(
      "Object.assign(new Error('Clamped error'), { name: 'AppError', code: 'UNAUTHORIZED', httpStatus: 200, fields: ['bad'] })"
    ) as unknown;

    const dbRes = createErrorResponse(badBoundsErr, 'req-db');
    expect(dbRes.status).toBe(401);
    expect(ApiErrorSchema.parse(await dbRes.json()).error.fields).toBeUndefined();

    const ticketsRes = jsonError(badBoundsErr);
    expect(ticketsRes.status).toBe(401);
    expect(ApiErrorSchema.parse(await ticketsRes.json()).error.fields).toBeUndefined();

    const STAFF: StaffSessionDto = {
      user_id: '11111111-1111-4111-8111-111111111111',
      workshop_id: '22222222-2222-4222-8222-222222222222',
      workshop_name: 'Bengkel Audit',
      role: 'mechanic',
    };
    registerApprovalsDeps({
      staffAuth: {
        getAuthenticatedStaff: async () => STAFF,
        requireAuthenticatedStaff: async () => {
          throw badBoundsErr;
        },
        loginStaff: async () => STAFF,
        logoutStaff: async () => ({ logged_out: true }),
      },
      approvalRpc: {
        createCostApprovalAtomic: vi.fn(),
        decideCostApprovalAtomic: vi.fn(),
      },
      waLinkBuilder: createWaLinkBuilder(),
      realtimePublisher: { publish: async () => ({ ok: true }) },
    });

    const approvalsRes = await handleCreateApprovalRequest(
      new NextRequest(
        'http://localhost:3000/api/tickets/33333333-3333-4333-8333-333333333333/approvals',
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            additional_cost_amount: 50000,
            description: 'Kampas rem',
          }),
        }
      ),
      { id: '33333333-3333-4333-8333-333333333333' }
    );
    resetApprovalsDeps();

    expect(approvalsRes.status).toBe(401);
    expect(ApiErrorSchema.parse(await approvalsRes.json()).error.fields).toBeUndefined();
  });

  it('redacts Indonesian phone PII in approvals/http 500 error logs and escapes SQL LIKE wildcards in ticket-repo-adapter', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const STAFF: StaffSessionDto = {
        user_id: '11111111-1111-4111-8111-111111111111',
        workshop_id: '22222222-2222-4222-8222-222222222222',
        workshop_name: 'Bengkel Audit PII',
        role: 'mechanic',
      };
      registerApprovalsDeps({
        staffAuth: {
          getAuthenticatedStaff: async () => STAFF,
          requireAuthenticatedStaff: async () => STAFF,
          loginStaff: async () => STAFF,
          logoutStaff: async () => ({ logged_out: true }),
        },
        approvalRpc: {
          createCostApprovalAtomic: vi
            .fn()
            .mockRejectedValue(
              new Error('Unexpected DB failure for 081234567890 and +62 813-9999-8888')
            ),
          decideCostApprovalAtomic: vi.fn(),
        },
        waLinkBuilder: createWaLinkBuilder(),
        realtimePublisher: { publish: async () => ({ ok: true }) },
      });

      const res = await handleCreateApprovalRequest(
        new NextRequest(
          'http://localhost:3000/api/tickets/33333333-3333-4333-8333-333333333333/approvals',
          {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
              additional_cost_amount: 50000,
              description: 'Kampas rem',
            }),
          }
        ),
        { id: '33333333-3333-4333-8333-333333333333' }
      );
      expect(res.status).toBe(500);
      expect(errorSpy).toHaveBeenCalledTimes(1);
      const logged = String(errorSpy.mock.calls[0]?.[0] ?? '');
      expect(logged).toContain('[REDACTED_PHONE]');
      expect(logged).not.toContain('081234567890');
      expect(logged).not.toContain('813-9999-8888');
    } finally {
      resetApprovalsDeps();
      errorSpy.mockRestore();
    }

    const ticketRepoSrc = stripTsComments(
      readFileSync(join(ROOT_DIR, 'src/server/db/ticket-repo-adapter.ts'), 'utf8')
    );
    expect(ticketRepoSrc).toContain('escapeSqlLikePattern');
  });
});
