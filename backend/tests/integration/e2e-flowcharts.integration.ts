import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  ApprovalDecidedPayloadSchema,
  QueueChangedPayloadSchema,
  TicketUpdatedPayloadSchema,
  type CreateApprovalResponseDto,
  type CreateTicketResponseDto,
  type DecideApprovalResponseDto,
  type HealthCheckDto,
  type ListTicketsResponseDto,
  type PublicTicketDto,
  type StaffLogoutResponseDto,
  type StaffSessionDto,
  type TicketItemDto,
  type UpdateTicketStatusResponseDto,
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

const TEST_PORT = 3201;
const BASE_URL = `http://127.0.0.1:${TEST_PORT}`;

const SEEDED_WORKSHOP_ID = '11111111-1111-4111-8111-111111111101';
const SEEDED_STAFF_EMAIL = 'staff@servisroda.local';
const SEEDED_STAFF_PASSWORD = 'ServisRodaDemo123!';

const adminClient = createClient(SUPABASE_URL, SECRET_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const createdTicketIds: string[] = [];
let serverProcess: ChildProcess | null = null;
const serverLogs: string[] = [];

class CookieJar {
  private readonly cookies = new Map<string, string>();

  public absorb(headers: Headers): void {
    const rawSetCookies = headers.getSetCookie();
    for (const raw of rawSetCookies) {
      const firstPart = raw.split(';', 1)[0];
      if (!firstPart) {
        continue;
      }
      const eqIdx = firstPart.indexOf('=');
      if (eqIdx <= 0) {
        continue;
      }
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
    if (this.cookies.size === 0) {
      return undefined;
    }
    return Array.from(this.cookies.entries())
      .map(([name, value]) => `${name}=${value}`)
      .join('; ');
  }

  public clear(): void {
    this.cookies.clear();
  }
}

interface HttpResult<T> {
  status: number;
  body: T;
  headers: Headers;
}

async function apiRequest<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH';
    body?: unknown;
    headers?: Record<string, string>;
    jar?: CookieJar;
  } = {}
): Promise<HttpResult<T>> {
  const reqHeaders: Record<string, string> = {
    ...(options.headers ?? {}),
  };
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
  const parsed = (await res.json()) as T;
  return { status: res.status, body: parsed, headers: res.headers };
}

async function waitForServerReady(): Promise<void> {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${BASE_URL}/api/health`);
      if (res.status === 200) {
        return;
      }
    } catch {
      // Server still booting
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(
    `Next.js server failed to become ready on ${BASE_URL}.\nLogs:\n${serverLogs.join('')}`
  );
}

describe('ServisRoda E2E Integration — Flowcharts 1–3 (Real Next.js + Local Supabase)', () => {
  const staffJar = new CookieJar();

  beforeAll(async () => {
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

    serverProcess.stdout?.on('data', (chunk: Buffer) => {
      serverLogs.push(chunk.toString('utf8'));
    });
    serverProcess.stderr?.on('data', (chunk: Buffer) => {
      serverLogs.push(chunk.toString('utf8'));
    });

    await waitForServerReady();
  });

  afterAll(async () => {
    for (const ticketId of createdTicketIds) {
      await adminClient.from('service_tickets').delete().eq('id', ticketId);
    }
    if (serverProcess && !serverProcess.killed) {
      serverProcess.kill();
    }
  });

  it('verifies GET /api/health and POST /api/auth/login (401 invalid, 200 valid with session cookies)', async () => {
    const healthRes = await apiRequest<{ data: HealthCheckDto }>('/api/health');
    expect(healthRes.status).toBe(200);
    expect(healthRes.body.data.status).toBe('ok');
    expect(healthRes.body.data.database).toBe('connected');

    const invalidLogin = await apiRequest<{
      error: { code: string; message: string; requestId: string };
    }>('/api/auth/login', {
      method: 'POST',
      body: {
        email: SEEDED_STAFF_EMAIL,
        password: 'WrongPassword999!',
      },
    });
    expect(invalidLogin.status).toBe(401);
    expect(invalidLogin.body.error.code).toBe('UNAUTHORIZED');

    const validLogin = await apiRequest<{ data: StaffSessionDto }>(
      '/api/auth/login',
      {
        method: 'POST',
        body: {
          email: SEEDED_STAFF_EMAIL,
          password: SEEDED_STAFF_PASSWORD,
        },
        jar: staffJar,
      }
    );
    expect(validLogin.status).toBe(200);
    expect(validLogin.body.data.workshop_id).toBe(SEEDED_WORKSHOP_ID);
    expect(validLogin.body.data.role).toBe('owner');
    expect(staffJar.toHeaderValue()).toBeTruthy();
  });

  it('executes Flowchart 1 end-to-end (intake <30s, idempotency, queue board, items, 7-state FSM guards, zero-PII tracker)', async () => {
    const idempotencyKey = `e2e-flow1-${Date.now()}`;

    // 1. Intake POST /api/tickets
    const createRes = await apiRequest<{ data: CreateTicketResponseDto }>(
      '/api/tickets',
      {
        method: 'POST',
        headers: { 'X-Idempotency-Key': idempotencyKey },
        body: {
          license_plate: 'd 8101 e2e',
          customer_whatsapp: '081234567801',
          customer_name_initial: 'Budi S.',
          complaint: 'Ganti oli dan stel rantai',
        },
        jar: staffJar,
      }
    );
    expect(createRes.status).toBe(201);
    const ticket = createRes.body.data;
    createdTicketIds.push(ticket.id);

    expect(ticket.ticket_status).toBe('ANTRE');
    expect(ticket.license_plate).toBe('D 8101 E2E');
    expect(ticket.ticket_code).toMatch(/^SR-\d{8}-\d{4}$/);
    expect(ticket.tracking_token).toMatch(/^[a-f0-9]{32}$/);
    expect(ticket.tracking_url).toBe(`${BASE_URL}/track/${ticket.tracking_token}`);
    expect(ticket.wa_link).toMatch(/^https:\/\/wa\.me\/6281234567801\?text=/);

    // 2. X-Idempotency-Key replay (same plate -> returns same ticket)
    const replayRes = await apiRequest<{ data: CreateTicketResponseDto }>(
      '/api/tickets',
      {
        method: 'POST',
        headers: { 'X-Idempotency-Key': idempotencyKey },
        body: {
          license_plate: 'D 8101 E2E',
          customer_whatsapp: '081234567801',
          complaint: 'Ganti oli dan stel rantai',
        },
        jar: staffJar,
      }
    );
    expect([200, 201]).toContain(replayRes.status);
    expect(replayRes.body.data.id).toBe(ticket.id);
    expect(replayRes.body.data.ticket_code).toBe(ticket.ticket_code);

    // 3. X-Idempotency-Key conflict (different plate -> 409 IDEMPOTENCY_KEY_REUSED)
    const conflictRes = await apiRequest<{ error: { code: string } }>(
      '/api/tickets',
      {
        method: 'POST',
        headers: { 'X-Idempotency-Key': idempotencyKey },
        body: {
          license_plate: 'D 9999 BEDA',
          customer_whatsapp: '081234567801',
          complaint: 'Keluhan lain',
        },
        jar: staffJar,
      }
    );
    expect(conflictRes.status).toBe(409);
    expect(conflictRes.body.error.code).toBe('IDEMPOTENCY_KEY_REUSED');

    // 4. GET /api/tickets (queue board sorted & allowed_next_statuses)
    const boardRes = await apiRequest<{ data: ListTicketsResponseDto }>(
      '/api/tickets',
      { jar: staffJar }
    );
    expect(boardRes.status).toBe(200);
    const boardTickets = boardRes.body.data.tickets;
    const foundOnBoard = boardTickets.find((t) => t.id === ticket.id);
    expect(foundOnBoard).toBeDefined();
    expect(foundOnBoard?.allowed_next_statuses).toEqual(['DIKERJAKAN']);
    for (let i = 1; i < boardTickets.length; i++) {
      const prev = boardTickets[i - 1]!;
      const curr = boardTickets[i]!;
      const ordered =
        prev.queue_date < curr.queue_date ||
        (prev.queue_date === curr.queue_date &&
          prev.queue_number <= curr.queue_number);
      expect(ordered).toBe(true);
    }

    // 5. Transition ANTRE -> DIKERJAKAN
    const toDikerjakan = await apiRequest<{
      data: UpdateTicketStatusResponseDto;
    }>(`/api/tickets/${ticket.id}/status`, {
      method: 'PATCH',
      body: {
        expected_current_status: 'ANTRE',
        next_status: 'DIKERJAKAN',
        note: 'Mekanik mulai pengerjaan',
      },
      jar: staffJar,
    });
    expect(toDikerjakan.status).toBe(200);
    expect(toDikerjakan.body.data.ticket_status).toBe('DIKERJAKAN');

    // 6. Stale expected_current_status -> 409 STALE_TICKET_STATE
    const staleRes = await apiRequest<{ error: { code: string } }>(
      `/api/tickets/${ticket.id}/status`,
      {
        method: 'PATCH',
        body: {
          expected_current_status: 'ANTRE',
          next_status: 'DIKERJAKAN',
        },
        jar: staffJar,
      }
    );
    expect(staleRes.status).toBe(409);
    expect(staleRes.body.error.code).toBe('STALE_TICKET_STATE');

    // 7. Add sparepart item on DIKERJAKAN
    const addItemRes = await apiRequest<{ data: TicketItemDto }>(
      `/api/tickets/${ticket.id}/items`,
      {
        method: 'POST',
        body: {
          item_name: 'Oli Mesin 0.8L',
          quantity: 1,
          price: 65000,
        },
        jar: staffJar,
      }
    );
    expect(addItemRes.status).toBe(201);
    expect(addItemRes.body.data.item_name).toBe('Oli Mesin 0.8L');

    // 8. DIKERJAKAN -> MENUNGGU_SPAREPART -> DIKERJAKAN -> SELESAI
    const toSparepart = await apiRequest<{
      data: UpdateTicketStatusResponseDto;
    }>(`/api/tickets/${ticket.id}/status`, {
      method: 'PATCH',
      body: {
        expected_current_status: 'DIKERJAKAN',
        next_status: 'MENUNGGU_SPAREPART',
        note: 'Menunggu stok rantai',
      },
      jar: staffJar,
    });
    expect(toSparepart.status).toBe(200);
    expect(toSparepart.body.data.ticket_status).toBe('MENUNGGU_SPAREPART');

    const backToDikerjakan = await apiRequest<{
      data: UpdateTicketStatusResponseDto;
    }>(`/api/tickets/${ticket.id}/status`, {
      method: 'PATCH',
      body: {
        expected_current_status: 'MENUNGGU_SPAREPART',
        next_status: 'DIKERJAKAN',
        note: 'Sparepart tiba, lanjut pasang',
      },
      jar: staffJar,
    });
    expect(backToDikerjakan.status).toBe(200);
    expect(backToDikerjakan.body.data.ticket_status).toBe('DIKERJAKAN');

    const toSelesai = await apiRequest<{
      data: UpdateTicketStatusResponseDto;
    }>(`/api/tickets/${ticket.id}/status`, {
      method: 'PATCH',
      body: {
        expected_current_status: 'DIKERJAKAN',
        next_status: 'SELESAI',
        note: 'Servis selesai siap diambil',
      },
      jar: staffJar,
    });
    expect(toSelesai.status).toBe(200);
    expect(toSelesai.body.data.ticket_status).toBe('SELESAI');
    expect(toSelesai.body.data.ready_at).not.toBeNull();

    // 9. Item mutation on SELESAI -> 409 TICKET_LOCKED
    const lockedItemRes = await apiRequest<{ error: { code: string } }>(
      `/api/tickets/${ticket.id}/items`,
      {
        method: 'POST',
        body: {
          item_name: 'Item Terlambat',
          quantity: 1,
          price: 10000,
        },
        jar: staffJar,
      }
    );
    expect(lockedItemRes.status).toBe(409);
    expect(lockedItemRes.body.error.code).toBe('TICKET_LOCKED');

    // 10. SELESAI -> DIAMBIL
    const toDiambil = await apiRequest<{
      data: UpdateTicketStatusResponseDto;
    }>(`/api/tickets/${ticket.id}/status`, {
      method: 'PATCH',
      body: {
        expected_current_status: 'SELESAI',
        next_status: 'DIAMBIL',
        note: 'Motor diserahkan ke pemilik',
      },
      jar: staffJar,
    });
    expect(toDiambil.status).toBe(200);
    expect(toDiambil.body.data.ticket_status).toBe('DIAMBIL');
    expect(toDiambil.body.data.picked_up_at).not.toBeNull();
    expect(toDiambil.body.data.allowed_next_statuses).toEqual([]);

    // 11. Public tracker GET /api/public/track/[token] -> zero customer_whatsapp + masked plate
    const publicRes = await apiRequest<{ data: PublicTicketDto }>(
      `/api/public/track/${ticket.tracking_token}`
    );
    expect(publicRes.status).toBe(200);
    const pub = publicRes.body.data;
    expect(pub.license_plate_masked).toBe('D **** E2E');
    expect(pub.ticket_status).toBe('DIAMBIL');
    expect(pub.items).toHaveLength(1);
    expect(pub.timeline).toHaveLength(6);
    expect(Object.keys(pub)).not.toContain('customer_whatsapp');
    expect(JSON.stringify(pub)).not.toContain('6281234567801');
  });

  it('executes Flowchart 2 end-to-end (ACID approvals, duplicate guard, bypass block, anti-IDOR 404, approved & rejected, exact 1 status_log per transition)', async () => {
    // Ticket A: Approved flow
    const createA = await apiRequest<{ data: CreateTicketResponseDto }>(
      '/api/tickets',
      {
        method: 'POST',
        body: {
          license_plate: 'D 8201 E2E',
          customer_whatsapp: '081234567802',
          complaint: 'Cek rem depan berdecit',
        },
        jar: staffJar,
      }
    );
    expect(createA.status).toBe(201);
    const ticketA = createA.body.data;
    createdTicketIds.push(ticketA.id);

    await apiRequest(`/api/tickets/${ticketA.id}/status`, {
      method: 'PATCH',
      body: { expected_current_status: 'ANTRE', next_status: 'DIKERJAKAN' },
      jar: staffJar,
    });

    const approvalCreateA = await apiRequest<{
      data: CreateApprovalResponseDto;
    }>(`/api/tickets/${ticketA.id}/approvals`, {
      method: 'POST',
      body: {
        additional_cost_amount: 145000,
        description: 'Kampas rem dan minyak rem perlu diganti',
      },
      jar: staffJar,
    });
    expect(approvalCreateA.status).toBe(201);
    expect(approvalCreateA.body.data.ticket_status).toBe(
      'MENUNGGU_APPROVAL_BIAYA'
    );
    expect(approvalCreateA.body.data.approval_url).toBe(
      `${BASE_URL}/track/${ticketA.tracking_token}#approval`
    );
    expect(approvalCreateA.body.data.wa_link).toContain('%23approval');

    const approvalIdA = approvalCreateA.body.data.approval.id;

    // Duplicate pending approval -> 409 PENDING_APPROVAL_EXISTS
    const dupApproval = await apiRequest<{ error: { code: string } }>(
      `/api/tickets/${ticketA.id}/approvals`,
      {
        method: 'POST',
        body: {
          additional_cost_amount: 50000,
          description: 'Biaya tambahan duplikat',
        },
        jar: staffJar,
      }
    );
    expect(dupApproval.status).toBe(409);
    expect(dupApproval.body.error.code).toBe('PENDING_APPROVAL_EXISTS');

    // Manual bypass PATCH /status -> 409 PENDING_APPROVAL_UNRESOLVED
    const bypassRes = await apiRequest<{ error: { code: string } }>(
      `/api/tickets/${ticketA.id}/status`,
      {
        method: 'PATCH',
        body: {
          expected_current_status: 'MENUNGGU_APPROVAL_BIAYA',
          next_status: 'DIKERJAKAN',
        },
        jar: staffJar,
      }
    );
    expect(bypassRes.status).toBe(409);
    expect(bypassRes.body.error.code).toBe('PENDING_APPROVAL_UNRESOLVED');

    // Anti-IDOR with wrong tracking token -> 404 NOT_FOUND
    const wrongToken = 'ffffffffffffffffffffffffffffffff';
    const idorRes = await apiRequest<{ error: { code: string } }>(
      `/api/public/track/${wrongToken}/approvals/${approvalIdA}`,
      {
        method: 'POST',
        body: { decision: 'approved' },
      }
    );
    expect(idorRes.status).toBe(404);
    expect(idorRes.body.error.code).toBe('NOT_FOUND');

    // Customer approves
    const decideApprove = await apiRequest<{
      data: DecideApprovalResponseDto;
    }>(`/api/public/track/${ticketA.tracking_token}/approvals/${approvalIdA}`, {
      method: 'POST',
      body: { decision: 'approved' },
    });
    expect(decideApprove.status).toBe(200);
    expect(decideApprove.body.data.approval_status).toBe('approved');
    expect(decideApprove.body.data.ticket_status).toBe('DIKERJAKAN');

    // Double-click -> 409 APPROVAL_ALREADY_DECIDED
    const doubleClick = await apiRequest<{ error: { code: string } }>(
      `/api/public/track/${ticketA.tracking_token}/approvals/${approvalIdA}`,
      {
        method: 'POST',
        body: { decision: 'rejected' },
      }
    );
    expect(doubleClick.status).toBe(409);
    expect(doubleClick.body.error.code).toBe('APPROVAL_ALREADY_DECIDED');

    // Verify status_logs has EXACTLY 4 rows (NULL->ANTRE, ANTRE->DIKERJAKAN, DIKERJAKAN->MENUNGGU_APPROVAL_BIAYA, MENUNGGU_APPROVAL_BIAYA->DIKERJAKAN)
    const { data: logsA, error: logsAErr } = await adminClient
      .from('status_logs')
      .select('previous_status, new_status, changed_by, changed_at_note')
      .eq('service_ticket_id', ticketA.id)
      .order('created_at', { ascending: true });
    expect(logsAErr).toBeNull();
    expect(logsA).toHaveLength(4);
    expect(logsA?.[3]).toMatchObject({
      previous_status: 'MENUNGGU_APPROVAL_BIAYA',
      new_status: 'DIKERJAKAN',
      changed_by: 'customer',
    });

    // Ticket B: Rejected flow
    const createB = await apiRequest<{ data: CreateTicketResponseDto }>(
      '/api/tickets',
      {
        method: 'POST',
        body: {
          license_plate: 'D 8202 E2E',
          customer_whatsapp: '081234567803',
          complaint: 'Mesin brebet saat digas',
        },
        jar: staffJar,
      }
    );
    expect(createB.status).toBe(201);
    const ticketB = createB.body.data;
    createdTicketIds.push(ticketB.id);

    await apiRequest(`/api/tickets/${ticketB.id}/status`, {
      method: 'PATCH',
      body: { expected_current_status: 'ANTRE', next_status: 'DIKERJAKAN' },
      jar: staffJar,
    });

    const approvalCreateB = await apiRequest<{
      data: CreateApprovalResponseDto;
    }>(`/api/tickets/${ticketB.id}/approvals`, {
      method: 'POST',
      body: {
        additional_cost_amount: 320000,
        description: 'Penggantian fuel pump assy',
      },
      jar: staffJar,
    });
    expect(approvalCreateB.status).toBe(201);

    const decideReject = await apiRequest<{
      data: DecideApprovalResponseDto;
    }>(
      `/api/public/track/${ticketB.tracking_token}/approvals/${approvalCreateB.body.data.approval.id}`,
      {
        method: 'POST',
        body: { decision: 'rejected' },
      }
    );
    expect(decideReject.status).toBe(200);
    expect(decideReject.body.data.approval_status).toBe('rejected');
    expect(decideReject.body.data.ticket_status).toBe('DIKERJAKAN');

    const { data: logsB, error: logsBErr } = await adminClient
      .from('status_logs')
      .select('previous_status, new_status, changed_by, changed_at_note')
      .eq('service_ticket_id', ticketB.id)
      .order('created_at', { ascending: true });
    expect(logsBErr).toBeNull();
    expect(logsB).toHaveLength(4);
    expect(logsB?.[3]?.changed_by).toBe('customer');
    expect(logsB?.[3]?.changed_at_note ?? '').toMatch(/menolak|rejected/i);
  });

  it('executes Flowchart 3 end-to-end (Private Realtime Broadcast delivery with zero PII + POST /api/auth/logout)', async () => {
    const createRt = await apiRequest<{ data: CreateTicketResponseDto }>(
      '/api/tickets',
      {
        method: 'POST',
        body: {
          license_plate: 'D 8301 E2E',
          customer_whatsapp: '081234567804',
          complaint: 'Uji sinkronisasi realtime broadcast',
        },
        jar: staffJar,
      }
    );
    expect(createRt.status).toBe(201);
    const ticketRt = createRt.body.data;
    createdTicketIds.push(ticketRt.id);

    const anonRealtime = createClient(SUPABASE_URL, PUBLISHABLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const staffRealtime = createClient(SUPABASE_URL, PUBLISHABLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { error: staffRtAuthErr } =
      await staffRealtime.auth.signInWithPassword({
        email: SEEDED_STAFF_EMAIL,
        password: SEEDED_STAFF_PASSWORD,
      });
    expect(staffRtAuthErr).toBeNull();

    const receivedTicketEvents: unknown[] = [];
    const receivedQueueEvents: unknown[] = [];
    const receivedApprovalEvents: unknown[] = [];

    const ticketChannel = anonRealtime
      .channel(`ticket:${ticketRt.tracking_token}`, {
        config: { private: true },
      })
      .on('broadcast', { event: 'ticket.updated' }, (msg) => {
        receivedTicketEvents.push(msg.payload);
      });

    const workshopChannel = staffRealtime
      .channel(`workshop:${SEEDED_WORKSHOP_ID}`, {
        config: { private: true },
      })
      .on('broadcast', { event: 'queue.changed' }, (msg) => {
        receivedQueueEvents.push(msg.payload);
      })
      .on('broadcast', { event: 'approval.decided' }, (msg) => {
        receivedApprovalEvents.push(msg.payload);
      });

    const subscribeChannel = (
      ch: ReturnType<typeof anonRealtime.channel>
    ): Promise<string> =>
      new Promise((resolveSub) => {
        const timeout = setTimeout(() => resolveSub('TIMEOUT'), 8000);
        ch.subscribe((status) => {
          if (
            status === 'SUBSCRIBED' ||
            status === 'CHANNEL_ERROR' ||
            status === 'TIMED_OUT'
          ) {
            clearTimeout(timeout);
            resolveSub(status);
          }
        });
      });

    const [ticketSubStatus, workshopSubStatus] = await Promise.all([
      subscribeChannel(ticketChannel),
      subscribeChannel(workshopChannel),
    ]);
    expect(ticketSubStatus).toBe('SUBSCRIBED');
    expect(workshopSubStatus).toBe('SUBSCRIBED');

    // Trigger status update + approval create + customer decision via Next.js HTTP API
    const patchRes = await apiRequest(`/api/tickets/${ticketRt.id}/status`, {
      method: 'PATCH',
      body: { expected_current_status: 'ANTRE', next_status: 'DIKERJAKAN' },
      jar: staffJar,
    });
    expect(patchRes.status).toBe(200);

    const approvalRes = await apiRequest<{ data: CreateApprovalResponseDto }>(
      `/api/tickets/${ticketRt.id}/approvals`,
      {
        method: 'POST',
        body: {
          additional_cost_amount: 85000,
          description: 'Ganti v-belt retak',
        },
        jar: staffJar,
      }
    );
    expect(approvalRes.status).toBe(201);

    const decideRes = await apiRequest<{ data: DecideApprovalResponseDto }>(
      `/api/public/track/${ticketRt.tracking_token}/approvals/${approvalRes.body.data.approval.id}`,
      {
        method: 'POST',
        body: { decision: 'approved' },
      }
    );
    expect(decideRes.status).toBe(200);

    // Wait briefly for WebSocket delivery
    const waitDeadline = Date.now() + 5000;
    while (
      Date.now() < waitDeadline &&
      (receivedTicketEvents.length < 3 ||
        receivedQueueEvents.length < 3 ||
        receivedApprovalEvents.length < 1)
    ) {
      await new Promise((r) => setTimeout(r, 150));
    }

    expect(receivedTicketEvents.length).toBeGreaterThanOrEqual(3);
    expect(receivedQueueEvents.length).toBeGreaterThanOrEqual(3);
    expect(receivedApprovalEvents.length).toBeGreaterThanOrEqual(1);

    for (const payload of receivedTicketEvents) {
      TicketUpdatedPayloadSchema.parse(payload);
      expect(JSON.stringify(payload)).not.toContain('6281234567804');
      expect(JSON.stringify(payload)).not.toContain('customer_whatsapp');
    }
    for (const payload of receivedQueueEvents) {
      QueueChangedPayloadSchema.parse(payload);
      expect(JSON.stringify(payload)).not.toContain('6281234567804');
    }
    for (const payload of receivedApprovalEvents) {
      ApprovalDecidedPayloadSchema.parse(payload);
      expect(JSON.stringify(payload)).not.toContain('6281234567804');
    }

    await anonRealtime.removeChannel(ticketChannel);
    await staffRealtime.removeChannel(workshopChannel);
    await staffRealtime.auth.signOut({ scope: 'local' });

    // Logout via POST /api/auth/logout
    const logoutRes = await apiRequest<{ data: StaffLogoutResponseDto }>(
      '/api/auth/logout',
      {
        method: 'POST',
        jar: staffJar,
      }
    );
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.body.data.logged_out).toBe(true);

    // After logout (and clearing cookies), GET /api/tickets must return 401
    staffJar.clear();
    const afterLogoutTickets = await apiRequest<{ error: { code: string } }>(
      '/api/tickets',
      { jar: staffJar }
    );
    expect(afterLogoutTickets.status).toBe(401);
    expect(afterLogoutTickets.body.error.code).toBe('UNAUTHORIZED');
  });
});
