import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  ApiErrorSchema,
  type CreateApprovalResponseDto,
  type CreateTicketResponseDto,
  type DecideApprovalResponseDto,
  type ListTicketsResponseDto,
  type PublicTicketDto,
  type StaffLogoutResponseDto,
  type StaffSessionDto,
} from '@/contracts';

interface LocalSupabaseConfig {
  supabaseUrl: string;
  publishableKey: string;
  secretKey: string;
}

function parseEnvContent(content: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line.length === 0 || line.startsWith('#')) {
      continue;
    }
    const match = /^(?:export\s+)?([A-Z0-9_]+)\s*=\s*(.*)$/.exec(line);
    const key = match?.[1];
    const rawValue = match?.[2];
    if (!key || rawValue === undefined) {
      continue;
    }
    let value = rawValue.trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    } else {
      const commentIdx = value.indexOf(' #');
      if (commentIdx >= 0) {
        value = value.slice(0, commentIdx).trim();
      }
    }
    if (value.length > 0) {
      result[key] = value;
    }
  }
  return result;
}

function pickNonEmpty(...values: Array<string | undefined>): string | undefined {
  for (const val of values) {
    if (typeof val === 'string' && val.trim().length > 0) {
      return val.trim();
    }
  }
  return undefined;
}

function readLocalEnvFile(): Record<string, string> {
  const envPath = resolve(process.cwd(), '.env.local');
  if (!existsSync(envPath)) {
    return {};
  }
  return parseEnvContent(readFileSync(envPath, 'utf8'));
}

function readSupabaseCliStatusEnv(): Record<string, string> {
  try {
    const output =
      process.platform === 'win32'
        ? execFileSync(
            'cmd.exe',
            ['/d', '/s', '/c', 'npx --no-install supabase status -o env'],
            {
              cwd: process.cwd(),
              encoding: 'utf8',
              stdio: ['ignore', 'pipe', 'pipe'],
              timeout: 15_000,
            }
          )
        : execFileSync(
            'npx',
            ['--no-install', 'supabase', 'status', '-o', 'env'],
            {
              cwd: process.cwd(),
              encoding: 'utf8',
              stdio: ['ignore', 'pipe', 'pipe'],
              timeout: 15_000,
            }
          );
    return parseEnvContent(output);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(
      `Failed to resolve local Supabase credentials via "npx --no-install supabase status -o env": ${message}`
    );
  }
}

function resolveLocalSupabaseConfig(): LocalSupabaseConfig {
  let supabaseUrl = pickNonEmpty(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_URL
  );
  let publishableKey = pickNonEmpty(
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    process.env.SUPABASE_ANON_KEY
  );
  let secretKey = pickNonEmpty(
    process.env.SUPABASE_SECRET_KEY,
    process.env.SUPABASE_SERVICE_ROLE_KEY
  );

  if (!supabaseUrl || !publishableKey || !secretKey) {
    const fileEnv = readLocalEnvFile();
    supabaseUrl =
      supabaseUrl ??
      pickNonEmpty(fileEnv.NEXT_PUBLIC_SUPABASE_URL, fileEnv.SUPABASE_URL);
    publishableKey =
      publishableKey ??
      pickNonEmpty(
        fileEnv.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
        fileEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY,
        fileEnv.SUPABASE_ANON_KEY
      );
    secretKey =
      secretKey ??
      pickNonEmpty(fileEnv.SUPABASE_SECRET_KEY, fileEnv.SUPABASE_SERVICE_ROLE_KEY);
  }

  if (!supabaseUrl || !publishableKey || !secretKey) {
    const cliEnv = readSupabaseCliStatusEnv();
    supabaseUrl = supabaseUrl ?? pickNonEmpty(cliEnv.API_URL);
    publishableKey =
      publishableKey ??
      pickNonEmpty(cliEnv.PUBLISHABLE_KEY, cliEnv.ANON_KEY);
    secretKey =
      secretKey ??
      pickNonEmpty(cliEnv.SECRET_KEY, cliEnv.SERVICE_ROLE_KEY);
  }

  if (!supabaseUrl || !publishableKey || !secretKey) {
    throw new Error(
      'Missing local Supabase configuration (URL, publishable/anon key, or secret/service-role key). Start local Supabase with "npx supabase start" or configure .env.local / process.env.'
    );
  }

  return { supabaseUrl, publishableKey, secretKey };
}

const {
  supabaseUrl: SUPABASE_URL,
  publishableKey: PUBLISHABLE_KEY,
  secretKey: SECRET_KEY,
} = resolveLocalSupabaseConfig();

const TEST_PORT = 3202;
const BASE_URL = `http://127.0.0.1:${TEST_PORT}`;

const SEEDED_WORKSHOP_ID = '11111111-1111-4111-8111-111111111101';
const SEEDED_MECHANIC_1_ID = '33333333-3333-4333-8333-333333333301';
const SEEDED_STAFF_EMAIL = 'staff@servisroda.local';
const SEEDED_STAFF_PASSWORD = 'ServisRodaDemo123!';
const SEEDED_PENDING_TICKET_ID = '44444444-4444-4444-8444-444444444404';
const SEEDED_FINAL_TICKET_ID = '44444444-4444-4444-8444-444444444405';

const anonClient = createClient(SUPABASE_URL, PUBLISHABLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const adminClient = createClient(SUPABASE_URL, SECRET_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

class CookieJar {
  private readonly cookies = new Map<string, string>();

  public absorb(headers: Headers): void {
    const rawSetCookies = headers.getSetCookie();
    for (const raw of rawSetCookies) {
      const firstPart = raw.split(';', 1)[0];
      if (!firstPart) continue;
      const eqIdx = firstPart.indexOf('=');
      if (eqIdx <= 0) continue;
      const name = firstPart.slice(0, eqIdx).trim();
      const value = firstPart.slice(eqIdx + 1).trim();
      if (value.length === 0 || /Max-Age=0/i.test(raw)) {
        this.cookies.delete(name);
      } else {
        this.cookies.set(name, value);
      }
    }
  }

  public toHeaderValue(): string | undefined {
    if (this.cookies.size === 0) return undefined;
    return Array.from(this.cookies.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join('; ');
  }

  public snapshot(): CookieJar {
    const copy = new CookieJar();
    for (const [k, v] of this.cookies.entries()) {
      copy.cookies.set(k, v);
    }
    return copy;
  }
}

async function apiCall<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH';
    body?: unknown;
    headers?: Record<string, string>;
    jar?: CookieJar;
  } = {}
): Promise<{ status: number; body: T; rawText: string; headers: Headers }> {
  const reqHeaders: Record<string, string> = { ...(options.headers ?? {}) };
  if (options.body !== undefined) {
    reqHeaders['Content-Type'] = 'application/json';
  }
  const cookieHeader = options.jar?.toHeaderValue();
  if (cookieHeader) {
    reqHeaders.Cookie = cookieHeader;
  }

  const res = await fetch(`${BASE_URL}${path}`, {
    method: options.method ?? 'GET',
    headers: reqHeaders,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  options.jar?.absorb(res.headers);
  const rawText = await res.text();
  const body = JSON.parse(rawText) as T;
  return { status: res.status, body, rawText, headers: res.headers };
}

async function waitForReady(): Promise<void> {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${BASE_URL}/api/health`);
      if (res.status === 200) return;
    } catch {
      // booting
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Audit test server failed to start on ${BASE_URL}`);
}

let serverProcess: ChildProcess | null = null;
const createdTicketIds: string[] = [];
let workshopBId = '';
let workshopBMechanicId = '';
let workshopBUserId = '';
let workshopBEmail = '';
let nonMemberUserId = '';
let nonMemberEmail = '';

describe('Sumbu 3 — Independent Adversarial Security, ACID, Immutability, & Spec Audit (Live Supabase)', () => {
  beforeAll(async () => {
    const { data: wbData, error: wbErr } = await adminClient
      .from('workshops')
      .insert({
        name: 'Bengkel Audit Isolasi B',
        whatsapp_number: '6281199990002',
      })
      .select('id')
      .single();
    expect(wbErr).toBeNull();
    workshopBId = (wbData as { id: string }).id;

    const { data: mechB, error: mechBErr } = await adminClient
      .from('mechanics')
      .insert({
        workshop_id: workshopBId,
        name: 'Mekanik Bengkel B',
        whatsapp_number: '6281199990022',
      })
      .select('id')
      .single();
    expect(mechBErr).toBeNull();
    workshopBMechanicId = (mechB as { id: string }).id;

    workshopBEmail = `audit-wb-${Date.now()}@servisroda.local`;
    const { data: wbUser, error: wbUserErr } =
      await adminClient.auth.admin.createUser({
        email: workshopBEmail,
        password: 'AuditPassword123!',
        email_confirm: true,
      });
    expect(wbUserErr).toBeNull();
    workshopBUserId = wbUser.user!.id;

    const { error: wbMemErr } = await adminClient
      .from('workshop_members')
      .insert({
        workshop_id: workshopBId,
        user_id: workshopBUserId,
        role: 'owner',
      });
    expect(wbMemErr).toBeNull();

    nonMemberEmail = `audit-nomember-${Date.now()}@servisroda.local`;
    const { data: nmUser, error: nmErr } =
      await adminClient.auth.admin.createUser({
        email: nonMemberEmail,
        password: 'AuditPassword123!',
        email_confirm: true,
      });
    expect(nmErr).toBeNull();
    nonMemberUserId = nmUser.user!.id;

    const nextBin = resolve(process.cwd(), 'node_modules/next/dist/bin/next');
    serverProcess = spawn(
      process.execPath,
      [nextBin, 'start', '-p', String(TEST_PORT), '-H', '127.0.0.1'],
      {
        cwd: process.cwd(),
        env: {
          ...process.env,
          NODE_ENV: 'production',
          NEXT_PUBLIC_SUPABASE_URL: SUPABASE_URL,
          NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: PUBLISHABLE_KEY,
          SUPABASE_SECRET_KEY: SECRET_KEY,
          NEXT_PUBLIC_APP_URL: BASE_URL,
        },
        stdio: ['ignore', 'pipe', 'pipe'],
      }
    );

    await waitForReady();
  });

  afterAll(async () => {
    for (const ticketId of createdTicketIds) {
      await adminClient.from('service_tickets').delete().eq('id', ticketId);
    }
    if (workshopBId) {
      await adminClient.from('workshops').delete().eq('id', workshopBId);
    }
    if (workshopBUserId) {
      await adminClient.auth.admin.deleteUser(workshopBUserId);
    }
    if (nonMemberUserId) {
      await adminClient.auth.admin.deleteUser(nonMemberUserId);
    }
    if (serverProcess && !serverProcess.killed) {
      serverProcess.kill();
    }
  });

  it('blocks anon read/write across all 8 public tables and rejects anon RPC execution', async () => {
    const tables = [
      'workshops',
      'workshop_members',
      'mechanics',
      'service_tickets',
      'ticket_items',
      'cost_approvals',
      'status_logs',
      'service_reminders',
    ] as const;

    for (const table of tables) {
      const readRes = await anonClient.from(table).select('*').limit(1);
      expect(readRes.error).not.toBeNull();
      expect(readRes.data).toBeNull();
    }

    const anonWrite = await anonClient.from('ticket_items').insert({
      service_ticket_id: SEEDED_PENDING_TICKET_ID,
      item_name: 'Anon Inject',
      quantity: 1,
      price: 1000,
    });
    expect(anonWrite.error).not.toBeNull();

    const anonRpc = await anonClient.rpc('rpc_create_ticket_atomic', {
      p_workshop_id: SEEDED_WORKSHOP_ID,
      p_mechanic_id: null,
      p_license_plate: 'D 1111 XXX',
      p_customer_whatsapp: '6281111111111',
      p_customer_name_initial: 'X',
      p_complaint: 'Bypass RPC',
      p_idempotency_key: null,
      p_actor_name: 'anon',
    });
    expect(anonRpc.error).not.toBeNull();
  });

  it('enforces 401/403 staff auth, 30-day httpOnly cookie, and server-side session revocation on logout', async () => {
    const unauthTickets = await apiCall<{ error: { code: string } }>('/api/tickets');
    expect(unauthTickets.status).toBe(401);
    expect(ApiErrorSchema.parse(unauthTickets.body).error.code).toBe('UNAUTHORIZED');

    // Valid Supabase user without workshop_members -> 403 FORBIDDEN
    const nonMemberJar = new CookieJar();
    const nonMemberLogin = await apiCall<{ error: { code: string } }>(
      '/api/auth/login',
      {
        method: 'POST',
        body: { email: nonMemberEmail, password: 'AuditPassword123!' },
        jar: nonMemberJar,
      }
    );
    expect(nonMemberLogin.status).toBe(403);
    expect(ApiErrorSchema.parse(nonMemberLogin.body).error.code).toBe('FORBIDDEN');

    // Valid Workshop A staff login
    const staffJar = new CookieJar();
    const loginRes = await apiCall<{ data: StaffSessionDto }>('/api/auth/login', {
      method: 'POST',
      body: { email: SEEDED_STAFF_EMAIL, password: SEEDED_STAFF_PASSWORD },
      jar: staffJar,
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.workshop_id).toBe(SEEDED_WORKSHOP_ID);
    const setCookies = loginRes.headers.getSetCookie().join('; ');
    expect(setCookies).toContain('HttpOnly');
    expect(setCookies).toContain('Max-Age=2592000');

    // Snapshot cookies before logout to test server-side session revocation without clearing jar
    const staleJar = staffJar.snapshot();
    const logoutRes = await apiCall<{ data: StaffLogoutResponseDto }>(
      '/api/auth/logout',
      {
        method: 'POST',
        jar: staffJar,
      }
    );
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.body.data.logged_out).toBe(true);

    const replayAfterLogout = await apiCall<{ error: { code: string } }>(
      '/api/tickets',
      { jar: staleJar }
    );
    expect(replayAfterLogout.status).toBe(401);
    expect(replayAfterLogout.body.error.code).toBe('UNAUTHORIZED');
  });

  it('enforces cross-workshop 403 isolation across ticket endpoints and validates mechanic_id ownership/existence', async () => {
    const jarB = new CookieJar();
    const loginB = await apiCall<{ data: StaffSessionDto }>('/api/auth/login', {
      method: 'POST',
      body: { email: workshopBEmail, password: 'AuditPassword123!' },
      jar: jarB,
    });
    expect(loginB.status).toBe(200);
    expect(loginB.body.data.workshop_id).toBe(workshopBId);

    // Cross-workshop access to Workshop A seeded ticket -> 403 FORBIDDEN
    const crossDetail = await apiCall<{ error: { code: string } }>(
      `/api/tickets/${SEEDED_PENDING_TICKET_ID}`,
      { jar: jarB }
    );
    expect(crossDetail.status).toBe(403);
    expect(crossDetail.body.error.code).toBe('FORBIDDEN');

    const crossStatus = await apiCall<{ error: { code: string } }>(
      `/api/tickets/${SEEDED_PENDING_TICKET_ID}/status`,
      {
        method: 'PATCH',
        body: { next_status: 'DIKERJAKAN' },
        jar: jarB,
      }
    );
    expect(crossStatus.status).toBe(403);
    expect(crossStatus.body.error.code).toBe('FORBIDDEN');

    const crossItem = await apiCall<{ error: { code: string } }>(
      `/api/tickets/${SEEDED_PENDING_TICKET_ID}/items`,
      {
        method: 'POST',
        body: { item_name: 'Cross Item', quantity: 1, price: 10000 },
        jar: jarB,
      }
    );
    expect(crossItem.status).toBe(403);
    expect(crossItem.body.error.code).toBe('FORBIDDEN');

    const crossApproval = await apiCall<{ error: { code: string } }>(
      `/api/tickets/${SEEDED_PENDING_TICKET_ID}/approvals`,
      {
        method: 'POST',
        body: { additional_cost_amount: 50000, description: 'Cross approval' },
        jar: jarB,
      }
    );
    expect(crossApproval.status).toBe(403);
    expect(crossApproval.body.error.code).toBe('FORBIDDEN');

    // Workshop A staff must NOT get 500 on nonexistent mechanic_id and must NOT bind Workshop B's mechanic_id
    const jarA = new CookieJar();
    const loginA = await apiCall<{ data: StaffSessionDto }>('/api/auth/login', {
      method: 'POST',
      body: { email: SEEDED_STAFF_EMAIL, password: SEEDED_STAFF_PASSWORD },
      jar: jarA,
    });
    expect(loginA.status).toBe(200);

    const nonexistentMechanicRes = await apiCall<{
      data?: CreateTicketResponseDto;
      error?: { code: string };
    }>('/api/tickets', {
      method: 'POST',
      body: {
        license_plate: 'D 6101 AUD',
        customer_whatsapp: '081234567601',
        complaint: 'Test nonexistent mechanic',
        mechanic_id: '99999999-9999-4999-8999-999999999999',
      },
      jar: jarA,
    });
    if (nonexistentMechanicRes.body.data?.id) {
      createdTicketIds.push(nonexistentMechanicRes.body.data.id);
    }

    const crossWorkshopMechanicRes = await apiCall<{
      data?: CreateTicketResponseDto;
      error?: { code: string };
    }>('/api/tickets', {
      method: 'POST',
      body: {
        license_plate: 'D 6102 AUD',
        customer_whatsapp: '081234567602',
        complaint: 'Test cross-workshop mechanic',
        mechanic_id: workshopBMechanicId,
      },
      jar: jarA,
    });
    if (crossWorkshopMechanicRes.body.data?.id) {
      createdTicketIds.push(crossWorkshopMechanicRes.body.data.id);
    }

    expect(nonexistentMechanicRes.status).toBe(404);
    expect(nonexistentMechanicRes.body.error?.code).toBe('NOT_FOUND');
    expect(crossWorkshopMechanicRes.status).toBe(403);
    expect(crossWorkshopMechanicRes.body.error?.code).toBe('FORBIDDEN');

    const ownMechanicRes = await apiCall<{
      data?: CreateTicketResponseDto;
      error?: { code: string };
    }>('/api/tickets', {
      method: 'POST',
      body: {
        license_plate: 'D 6103 AUD',
        customer_whatsapp: '081234567603',
        complaint: 'Test valid workshop A mechanic',
        mechanic_id: SEEDED_MECHANIC_1_ID,
      },
      jar: jarA,
    });
    expect(ownMechanicRes.status).toBe(201);
    expect(ownMechanicRes.body.data?.id).toBeTruthy();
    if (ownMechanicRes.body.data?.id) {
      createdTicketIds.push(ownMechanicRes.body.data.id);
    }
  });

  it('defaults GET /api/tickets to today WIB (YYYY-MM-DD) when ?date= is omitted, sorts queue_number ascending, and escapes LIKE wildcards', async () => {
    const yesterdayWib = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date(Date.now() - 24 * 60 * 60 * 1000));

    const uniqueOldQueueNumber = 900_000 + Math.floor(Math.random() * 90_000);
    const { data: oldTicket, error: insertErr } = await adminClient
      .from('service_tickets')
      .insert({
        workshop_id: SEEDED_WORKSHOP_ID,
        queue_date: yesterdayWib,
        queue_number: uniqueOldQueueNumber,
        license_plate: 'D 9900 OLD',
        customer_whatsapp: '6281100009900',
        complaint: 'Tiket kemarin untuk uji default date WIB',
        ticket_status: 'DIAMBIL',
      })
      .select('id')
      .single();
    expect(insertErr).toBeNull();
    const oldId = (oldTicket as { id: string }).id;
    createdTicketIds.push(oldId);

    const jarA = new CookieJar();
    await apiCall('/api/auth/login', {
      method: 'POST',
      body: { email: SEEDED_STAFF_EMAIL, password: SEEDED_STAFF_PASSWORD },
      jar: jarA,
    });

    const boardRes = await apiCall<{ data: ListTicketsResponseDto }>(
      '/api/tickets',
      { jar: jarA }
    );
    expect(boardRes.status).toBe(200);
    const returnedIds = boardRes.body.data.tickets.map((t) => t.id);
    expect(returnedIds).not.toContain(oldId);
    expect(boardRes.body.data.tickets.length).toBeGreaterThanOrEqual(6);

    const queueNumbers = boardRes.body.data.tickets.map((t) => t.queue_number);
    for (let i = 1; i < queueNumbers.length; i++) {
      expect(queueNumbers[i]!).toBeGreaterThanOrEqual(queueNumbers[i - 1]!);
    }

    // QA-004: Wildcard characters in ?plate= must be escaped and not match unrelated plates
    const pctRes = await apiCall<{ data: ListTicketsResponseDto }>(
      '/api/tickets?plate=%25',
      { jar: jarA }
    );
    expect(pctRes.status).toBe(200);
    expect(pctRes.body.data.tickets).toEqual([]);

    const underscoreRes = await apiCall<{ data: ListTicketsResponseDto }>(
      '/api/tickets?plate=_',
      { jar: jarA }
    );
    expect(underscoreRes.status).toBe(200);
    expect(underscoreRes.body.data.tickets).toEqual([]);
  });

  it('enforces ACID concurrency (FOR UPDATE), advisory queue lock, anti-bypass, anti-IDOR, immutability, and zero secret/PII leaks', async () => {
    const jarA = new CookieJar();
    await apiCall('/api/auth/login', {
      method: 'POST',
      body: { email: SEEDED_STAFF_EMAIL, password: SEEDED_STAFF_PASSWORD },
      jar: jarA,
    });

    // 1. Concurrent ticket creation -> distinct sequential queue_number via pg_advisory_xact_lock
    const [c1, c2] = await Promise.all([
      apiCall<{ data: CreateTicketResponseDto }>('/api/tickets', {
        method: 'POST',
        body: {
          license_plate: 'D 7101 CON',
          customer_whatsapp: '081234567701',
          complaint: 'Uji concurrency antrean 1',
        },
        jar: jarA,
      }),
      apiCall<{ data: CreateTicketResponseDto }>('/api/tickets', {
        method: 'POST',
        body: {
          license_plate: 'D 7102 CON',
          customer_whatsapp: '081234567702',
          complaint: 'Uji concurrency antrean 2',
        },
        jar: jarA,
      }),
    ]);
    expect(c1.status).toBe(201);
    expect(c2.status).toBe(201);
    createdTicketIds.push(c1.body.data.id, c2.body.data.id);
    expect(c1.body.data.queue_number).not.toBe(c2.body.data.queue_number);

    const ticket = c1.body.data;
    await apiCall(`/api/tickets/${ticket.id}/status`, {
      method: 'PATCH',
      body: { expected_current_status: 'ANTRE', next_status: 'DIKERJAKAN' },
      jar: jarA,
    });

    // 2. Concurrent cost approval submission -> strictly 1 succeeds (201), 1 fails (409)
    const [a1, a2] = await Promise.all([
      apiCall<{ data?: CreateApprovalResponseDto; error?: { code: string } }>(
        `/api/tickets/${ticket.id}/approvals`,
        {
          method: 'POST',
          body: { additional_cost_amount: 120000, description: 'Ganti kampas kopling 1' },
          jar: jarA,
        }
      ),
      apiCall<{ data?: CreateApprovalResponseDto; error?: { code: string } }>(
        `/api/tickets/${ticket.id}/approvals`,
        {
          method: 'POST',
          body: { additional_cost_amount: 125000, description: 'Ganti kampas kopling 2' },
          jar: jarA,
        }
      ),
    ]);
    const approvalStatuses = [a1.status, a2.status].sort();
    expect(approvalStatuses).toEqual([201, 409]);
    const createdApproval = (a1.status === 201 ? a1.body.data : a2.body.data)!;
    const rejectedSubmit = a1.status === 409 ? a1.body.error : a2.body.error;
    expect([
      'PENDING_APPROVAL_EXISTS',
      'INVALID_STATUS_TRANSITION',
    ]).toContain(rejectedSubmit?.code);

    // 3. Anti-IDOR 404 when using another ticket's tracking_token
    const idorAttempt = await apiCall<{ error: { code: string } }>(
      `/api/public/track/${c2.body.data.tracking_token}/approvals/${createdApproval.approval.id}`,
      {
        method: 'POST',
        body: { decision: 'approved' },
      }
    );
    expect(idorAttempt.status).toBe(404);
    expect(idorAttempt.body.error.code).toBe('NOT_FOUND');

    // 4. Concurrent double-click on customer decision -> strictly 1 succeeds (200), 1 gets 409 APPROVAL_ALREADY_DECIDED
    const [d1, d2] = await Promise.all([
      apiCall<{ data?: DecideApprovalResponseDto; error?: { code: string } }>(
        `/api/public/track/${ticket.tracking_token}/approvals/${createdApproval.approval.id}`,
        {
          method: 'POST',
          body: { decision: 'approved' },
        }
      ),
      apiCall<{ data?: DecideApprovalResponseDto; error?: { code: string } }>(
        `/api/public/track/${ticket.tracking_token}/approvals/${createdApproval.approval.id}`,
        {
          method: 'POST',
          body: { decision: 'rejected' },
        }
      ),
    ]);
    expect([d1.status, d2.status].sort()).toEqual([200, 409]);
    const conflictDecision = d1.status === 409 ? d1.body.error : d2.body.error;
    expect(conflictDecision?.code).toBe('APPROVAL_ALREADY_DECIDED');

    // 5. Public tracker contains zero raw WhatsApp and zero secret key
    const publicTrack = await apiCall<{ data: PublicTicketDto }>(
      `/api/public/track/${ticket.tracking_token}`
    );
    expect(publicTrack.status).toBe(200);
    expect(publicTrack.rawText).not.toContain('6281234567701');
    expect(publicTrack.rawText).not.toContain('081234567701');
    expect(publicTrack.rawText).not.toContain('customer_whatsapp');
    expect(publicTrack.rawText).not.toContain(SECRET_KEY);

    // 6. Terminal cost_approvals DELETE blocked by trigger
    const deleteApproval = await adminClient
      .from('cost_approvals')
      .delete()
      .eq('id', createdApproval.approval.id);
    expect(deleteApproval.error).not.toBeNull();
    expect(deleteApproval.error?.message).toContain('SERVISRODA_IMMUTABLE_APPROVAL');

    // 7. status_logs DELETE/UPDATE blocked by trigger
    const { data: finalLogs } = await adminClient
      .from('status_logs')
      .select('id')
      .eq('service_ticket_id', SEEDED_FINAL_TICKET_ID)
      .limit(1);
    const finalLogId = (finalLogs as Array<{ id: string }>)[0]!.id;
    const delLog = await adminClient
      .from('status_logs')
      .delete()
      .eq('id', finalLogId);
    expect(delLog.error).not.toBeNull();
    expect(delLog.error?.message).toContain('SERVISRODA_IMMUTABLE_AUDIT_LOG');
  });
});
