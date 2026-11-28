import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { SupabaseApprovalRpcAdapter } from '@/server/db/approval-rpc-adapter';
import { SupabaseTicketRepoAdapter } from '@/server/db/ticket-repo-adapter';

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

const SEEDED_WORKSHOP_ID = '11111111-1111-4111-8111-111111111101';
const SEEDED_MECHANIC_ID = '33333333-3333-4333-8333-333333333301';
const SEEDED_PENDING_TICKET_ID = '44444444-4444-4444-8444-444444444404';
const SEEDED_FINAL_TICKET_ID = '44444444-4444-4444-8444-444444444405';

const anonClient = createClient(SUPABASE_URL, PUBLISHABLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const adminClient = createClient(SUPABASE_URL, SECRET_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const staffClient = createClient(SUPABASE_URL, PUBLISHABLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const ticketRepo = new SupabaseTicketRepoAdapter(adminClient);
const approvalRpc = new SupabaseApprovalRpcAdapter(adminClient);

let otherWorkshopId = '';
let otherMechanicId = '';
let otherUserId = '';
const createdTicketIds: string[] = [];

describe('Live Local Supabase RLS, ACID RPC, Immutability, & Realtime Security', () => {
  beforeAll(async () => {
    const { error: loginError } = await staffClient.auth.signInWithPassword({
      email: 'staff@servisroda.local',
      password: 'ServisRodaDemo123!',
    });
    expect(loginError).toBeNull();

    // Provision a second isolated workshop + staff user to verify multi-tenant RLS isolation
    const { data: wData, error: wErr } = await adminClient
      .from('workshops')
      .insert({
        name: 'Bengkel Isolasi Test',
        whatsapp_number: '6281100009999',
      })
      .select('id')
      .single();
    expect(wErr).toBeNull();
    otherWorkshopId = (wData as { id: string }).id;

    const { data: mechData, error: mechErr } = await adminClient
      .from('mechanics')
      .insert({
        workshop_id: otherWorkshopId,
        name: 'Mekanik Isolasi B',
        whatsapp_number: '6281100009998',
      })
      .select('id')
      .single();
    expect(mechErr).toBeNull();
    otherMechanicId = (mechData as { id: string }).id;

    const { data: userData, error: userErr } =
      await adminClient.auth.admin.createUser({
        email: `outsider-${Date.now()}@servisroda.local`,
        password: 'OutsiderDemo123!',
        email_confirm: true,
      });
    expect(userErr).toBeNull();
    expect(userData.user).not.toBeNull();
    if (!userData.user) {
      throw new Error('Failed to create isolation test user');
    }
    otherUserId = userData.user.id;

    const { error: memberErr } = await adminClient
      .from('workshop_members')
      .insert({
        workshop_id: otherWorkshopId,
        user_id: otherUserId,
        role: 'owner',
      });
    expect(memberErr).toBeNull();
  });

  afterAll(async () => {
    for (const ticketId of createdTicketIds) {
      await adminClient.from('service_tickets').delete().eq('id', ticketId);
    }
    if (otherWorkshopId) {
      await adminClient.from('workshops').delete().eq('id', otherWorkshopId);
    }
    if (otherUserId) {
      await adminClient.auth.admin.deleteUser(otherUserId);
    }
    await staffClient.auth.signOut();
  });

  it('denies anon SELECT and INSERT across all 8 public tables', async () => {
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
      const selectRes = await anonClient.from(table).select('*').limit(1);
      expect(selectRes.error).not.toBeNull();
      expect(selectRes.data).toBeNull();
    }

    const insertRes = await anonClient.from('service_tickets').insert({
      workshop_id: SEEDED_WORKSHOP_ID,
      queue_number: 999,
      license_plate: 'D 9999 ANON',
      customer_whatsapp: '6281100009999',
      complaint: 'Unauthorized anon insert attempt',
    });
    expect(insertRes.error).not.toBeNull();
  });

  it('denies anon and authenticated from calling service_role-only RPCs', async () => {
    const anonRpc = await anonClient.rpc('rpc_create_cost_approval_atomic', {
      p_ticket_id: SEEDED_PENDING_TICKET_ID,
      p_workshop_id: SEEDED_WORKSHOP_ID,
      p_amount: 10000,
      p_description: 'Bypass attempt',
      p_actor: 'anon',
    });
    expect(anonRpc.error).not.toBeNull();

    const staffRpc = await staffClient.rpc('rpc_decide_cost_approval_atomic', {
      p_tracking_token: 'demo0004000000000000000000000004',
      p_approval_id: '00000000-0000-0000-0000-000000000000',
      p_decision: 'approved',
    });
    expect(staffRpc.error).not.toBeNull();
  });

  it('isolates authenticated staff to their own workshop and blocks DELETE/UPDATE on immutable tables', async () => {
    // Staff can read own workshop tickets
    const ownTickets = await staffClient
      .from('service_tickets')
      .select('id, workshop_id')
      .eq('workshop_id', SEEDED_WORKSHOP_ID);
    expect(ownTickets.error).toBeNull();
    expect((ownTickets.data ?? []).length).toBeGreaterThanOrEqual(6);

    // Staff cannot read or insert into other workshop
    const otherInsert = await staffClient.from('service_tickets').insert({
      workshop_id: otherWorkshopId,
      queue_number: 1,
      license_plate: 'B 1234 OTH',
      customer_whatsapp: '6281100008888',
      complaint: 'Cross-tenant insert attempt',
    });
    expect(otherInsert.error).not.toBeNull();

    const otherSelect = await staffClient
      .from('service_tickets')
      .select('id')
      .eq('workshop_id', otherWorkshopId);
    expect(otherSelect.data ?? []).toHaveLength(0);

    // Staff cannot DELETE from service_tickets
    const staffDelete = await staffClient
      .from('service_tickets')
      .delete()
      .eq('id', SEEDED_PENDING_TICKET_ID);
    expect(staffDelete.error).not.toBeNull();
  });

  it('enforces strict append-only status_logs and terminal cost_approvals immutability even for service_role', async () => {
    const { data: logRow } = await adminClient
      .from('status_logs')
      .select('id')
      .eq('service_ticket_id', SEEDED_FINAL_TICKET_ID)
      .limit(1)
      .single();
    expect(logRow).not.toBeNull();

    const updateLog = await adminClient
      .from('status_logs')
      .update({ changed_at_note: 'Tampered note' })
      .eq('id', (logRow as { id: string }).id);
    expect(updateLog.error).not.toBeNull();
    expect(updateLog.error?.message).toContain('SERVISRODA_IMMUTABLE_AUDIT_LOG');

    const deleteLog = await adminClient
      .from('status_logs')
      .delete()
      .eq('id', (logRow as { id: string }).id);
    expect(deleteLog.error).not.toBeNull();
    expect(deleteLog.error?.message).toContain('SERVISRODA_IMMUTABLE_AUDIT_LOG');

    const { data: finalApproval } = await adminClient
      .from('cost_approvals')
      .select('id, approval_status')
      .eq('service_ticket_id', SEEDED_FINAL_TICKET_ID)
      .limit(1)
      .single();
    expect((finalApproval as { approval_status: string }).approval_status).toBe(
      'approved'
    );

    const mutateFinalApproval = await adminClient
      .from('cost_approvals')
      .update({ approval_status: 'rejected' })
      .eq('id', (finalApproval as { id: string }).id);
    expect(mutateFinalApproval.error).not.toBeNull();
    expect(mutateFinalApproval.error?.message).toContain(
      'SERVISRODA_IMMUTABLE_APPROVAL'
    );
  });

  it('blocks manual bypass out of MENUNGGU_APPROVAL_BIAYA while pending approval exists', async () => {
    const bypassViaRepo = await ticketRepo.updateTicketStatus({
      workshop_id: SEEDED_WORKSHOP_ID,
      ticket_id: SEEDED_PENDING_TICKET_ID,
      expected_current_status: 'MENUNGGU_APPROVAL_BIAYA',
      next_status: 'DIKERJAKAN',
      actor_name: 'Mekanik Nakal',
    });
    expect(bypassViaRepo).toEqual({ kind: 'pending_approval_unresolved' });

    const bypassDirect = await adminClient
      .from('service_tickets')
      .update({ ticket_status: 'DIKERJAKAN' })
      .eq('id', SEEDED_PENDING_TICKET_ID);
    expect(bypassDirect.error).not.toBeNull();
    expect(bypassDirect.error?.message).toContain(
      'SERVISRODA_PENDING_APPROVAL_UNRESOLVED'
    );

    // Non-DIKERJAKAN exits (e.g. SELESAI, ANTRE, DIAMBIL) also enforce P0412 precedence over P0409
    for (const targetStatus of ['ANTRE', 'SELESAI', 'DIAMBIL', 'DIBATALKAN'] as const) {
      const directOther = await adminClient
        .from('service_tickets')
        .update({ ticket_status: targetStatus })
        .eq('id', SEEDED_PENDING_TICKET_ID);
      expect(directOther.error).not.toBeNull();
      expect(directOther.error?.message).toContain(
        'SERVISRODA_PENDING_APPROVAL_UNRESOLVED'
      );

      const rpcOther = await ticketRepo.updateTicketStatus({
        workshop_id: SEEDED_WORKSHOP_ID,
        ticket_id: SEEDED_PENDING_TICKET_ID,
        expected_current_status: 'MENUNGGU_APPROVAL_BIAYA',
        next_status: targetStatus,
        actor_name: 'Mekanik Nakal',
      });
      expect(rpcOther).toEqual({ kind: 'pending_approval_unresolved' });
    }

    // Self-transition (S -> S) on MENUNGGU_APPROVAL_BIAYA returns invalid_transition without mutating updated_at
    const { data: beforePending } = await adminClient
      .from('service_tickets')
      .select('updated_at')
      .eq('id', SEEDED_PENDING_TICKET_ID)
      .single();

    const selfPending = await ticketRepo.updateTicketStatus({
      workshop_id: SEEDED_WORKSHOP_ID,
      ticket_id: SEEDED_PENDING_TICKET_ID,
      expected_current_status: 'MENUNGGU_APPROVAL_BIAYA',
      next_status: 'MENUNGGU_APPROVAL_BIAYA',
      actor_name: 'Mekanik Nakal',
    });
    expect(selfPending).toEqual({
      kind: 'invalid_transition',
      current_status: 'MENUNGGU_APPROVAL_BIAYA',
    });

    const { data: afterPending } = await adminClient
      .from('service_tickets')
      .select('updated_at')
      .eq('id', SEEDED_PENDING_TICKET_ID)
      .single();
    expect(afterPending?.updated_at).toBe(beforePending?.updated_at);
  });

  it('runs full lifecycle: atomic intake + idempotency + ACID cost approval + single status_log + TICKET_LOCKED + zero-PII public view', async () => {
    const idempKey = `live-test-${Date.now()}`;

    const created = await ticketRepo.createTicket({
      workshop_id: SEEDED_WORKSHOP_ID,
      mechanic_id: null,
      license_plate: 'D 7777 LIVE',
      customer_whatsapp: '6281100007777',
      customer_name_initial: 'Tester L.',
      complaint: 'Uji siklus hidup penuh',
      idempotency_key: idempKey,
      actor_name: 'Tester L.',
    });
    expect(created.kind).toBe('created');
    if (created.kind !== 'created') return;
    createdTicketIds.push(created.ticket.id);

    expect(created.ticket.tracking_token).toMatch(/^[a-f0-9]{32}$/);
    expect(created.ticket.ticket_code).toMatch(/^SR-\d{8}-\d{4}$/);

    // Idempotency hit & conflict
    const hit = await ticketRepo.createTicket({
      workshop_id: SEEDED_WORKSHOP_ID,
      mechanic_id: null,
      license_plate: 'D 7777 LIVE',
      customer_whatsapp: '6281100007777',
      customer_name_initial: 'Tester L.',
      complaint: 'Uji siklus hidup penuh',
      idempotency_key: idempKey,
      actor_name: 'Tester L.',
    });
    expect(hit.kind).toBe('idempotency_hit');

    const conflict = await ticketRepo.createTicket({
      workshop_id: SEEDED_WORKSHOP_ID,
      mechanic_id: null,
      license_plate: 'D 8888 DIFF',
      customer_whatsapp: '6281100007777',
      customer_name_initial: 'Tester L.',
      complaint: 'Different plate',
      idempotency_key: idempKey,
      actor_name: 'Tester L.',
    });
    expect(conflict).toEqual({
      kind: 'idempotency_conflict',
      existing_license_plate: 'D 7777 LIVE',
    });

    // Move ANTRE -> DIKERJAKAN
    const started = await ticketRepo.updateTicketStatus({
      workshop_id: SEEDED_WORKSHOP_ID,
      ticket_id: created.ticket.id,
      expected_current_status: 'ANTRE',
      next_status: 'DIKERJAKAN',
      actor_name: 'Mekanik Demo A',
    });
    expect(started.kind).toBe('updated');

    // Stale optimistic concurrency check
    const stale = await ticketRepo.updateTicketStatus({
      workshop_id: SEEDED_WORKSHOP_ID,
      ticket_id: created.ticket.id,
      expected_current_status: 'ANTRE',
      next_status: 'SELESAI',
      actor_name: 'Mekanik Demo A',
    });
    expect(stale).toEqual({
      kind: 'stale_state',
      current_status: 'DIKERJAKAN',
    });

    // ACID Create Cost Approval
    const approvalCreated = await approvalRpc.createCostApprovalAtomic({
      ticket_id: created.ticket.id,
      workshop_id: SEEDED_WORKSHOP_ID,
      additional_cost_amount: 85000,
      description: 'Ganti bearing roda depan',
      actor: 'Mekanik Demo A',
    });
    expect(approvalCreated.kind).toBe('created');
    if (approvalCreated.kind !== 'created') return;

    // Anti-IDOR 404 on wrong tracking token
    const idorAttempt = await approvalRpc.decideCostApprovalAtomic({
      tracking_token: 'demo0001000000000000000000000001',
      approval_id: approvalCreated.approval.id,
      decision: 'approved',
    });
    expect(idorAttempt).toEqual({ kind: 'not_found' });

    // Customer rejects approval
    const decided = await approvalRpc.decideCostApprovalAtomic({
      tracking_token: created.ticket.tracking_token,
      approval_id: approvalCreated.approval.id,
      decision: 'rejected',
    });
    expect(decided.kind).toBe('decided');
    if (decided.kind === 'decided') {
      expect(decided.approval_status).toBe('rejected');
      expect(decided.ticket_status).toBe('DIKERJAKAN');
    }

    // Double-click replay returns approval_already_decided
    const replay = await approvalRpc.decideCostApprovalAtomic({
      tracking_token: created.ticket.tracking_token,
      approval_id: approvalCreated.approval.id,
      decision: 'approved',
    });
    expect(replay).toEqual({
      kind: 'approval_already_decided',
      current_status: 'rejected',
    });

    // Verify status_logs has exactly 1 row per transition (no duplicate log from RPC + trigger)
    const { data: logs } = await adminClient
      .from('status_logs')
      .select('previous_status, new_status, changed_by')
      .eq('service_ticket_id', created.ticket.id)
      .order('created_at', { ascending: true });
    expect(logs).toHaveLength(4);
    expect(logs?.[3]).toEqual({
      previous_status: 'MENUNGGU_APPROVAL_BIAYA',
      new_status: 'DIKERJAKAN',
      changed_by: 'customer',
    });

    // Finish ticket -> ready_at populated & ticket_items locked
    const finished = await ticketRepo.updateTicketStatus({
      workshop_id: SEEDED_WORKSHOP_ID,
      ticket_id: created.ticket.id,
      expected_current_status: 'DIKERJAKAN',
      next_status: 'SELESAI',
      actor_name: 'Mekanik Demo A',
    });
    expect(finished.kind).toBe('updated');
    if (finished.kind === 'updated') {
      expect(finished.ticket.ready_at).not.toBeNull();
    }

    const lockedItem = await ticketRepo.addTicketItem({
      workshop_id: SEEDED_WORKSHOP_ID,
      ticket_id: created.ticket.id,
      item_name: 'Item Terlambat',
      quantity: 1,
      price: 10000,
    });
    expect(lockedItem).toEqual({
      kind: 'ticket_locked',
      current_status: 'SELESAI',
    });

    // Public tracker returns zero customer_whatsapp
    const publicTicket = await ticketRepo.getPublicTicketByToken(
      created.ticket.tracking_token
    );
    expect(publicTicket).not.toBeNull();
    expect(Object.keys(publicTicket ?? {})).not.toContain(
      'customer_whatsapp'
    );

    // Non-status column update (OLD.ticket_status IS NOT DISTINCT FROM NEW.ticket_status) succeeds cleanly
    const nonStatusUpdate = await adminClient
      .from('service_tickets')
      .update({ complaint: 'Uji siklus hidup penuh (updated)' })
      .eq('id', created.ticket.id);
    expect(nonStatusUpdate.error).toBeNull();

    // Move SELESAI -> DIAMBIL and verify terminal self-transition DIAMBIL -> DIAMBIL is rejected without mutating updated_at
    const pickedUp = await ticketRepo.updateTicketStatus({
      workshop_id: SEEDED_WORKSHOP_ID,
      ticket_id: created.ticket.id,
      expected_current_status: 'SELESAI',
      next_status: 'DIAMBIL',
      actor_name: 'Mekanik Demo A',
    });
    expect(pickedUp.kind).toBe('updated');
    if (pickedUp.kind !== 'updated') return;

    const terminalSelfTransition = await ticketRepo.updateTicketStatus({
      workshop_id: SEEDED_WORKSHOP_ID,
      ticket_id: created.ticket.id,
      expected_current_status: 'DIAMBIL',
      next_status: 'DIAMBIL',
      actor_name: 'Mekanik Demo A',
    });
    expect(terminalSelfTransition).toEqual({
      kind: 'invalid_transition',
      current_status: 'DIAMBIL',
    });

    const { data: afterTerminalSelf } = await adminClient
      .from('service_tickets')
      .select('updated_at, ticket_status')
      .eq('id', created.ticket.id)
      .single();
    expect(afterTerminalSelf?.ticket_status).toBe('DIAMBIL');
    expect(
      new Date(afterTerminalSelf?.updated_at as string).toISOString()
    ).toBe(new Date(pickedUp.ticket.updated_at).toISOString());
  });

  it('enforces SELECT-only realtime.messages policies (anon cannot broadcast/insert via private channel)', async () => {
    const channel = anonClient.channel(
      'ticket:demo0001000000000000000000000001',
      {
        config: { private: true },
      }
    );

    const subscribeStatus = await new Promise<string>((resolve) => {
      const timeout = setTimeout(() => resolve('TIMEOUT'), 5000);
      channel.subscribe((status) => {
        if (
          status === 'SUBSCRIBED' ||
          status === 'CHANNEL_ERROR' ||
          status === 'TIMED_OUT'
        ) {
          clearTimeout(timeout);
          resolve(status);
        }
      });
    });
    expect(subscribeStatus).toBe('SUBSCRIBED');

    // Attempt client broadcast spoofing (httpSend requires INSERT on realtime.messages -> must reject!)
    await expect(
      channel.httpSend('ticket.updated', { spoofed: true })
    ).rejects.toThrow(/Unauthorized/i);

    await anonClient.removeChannel(channel);

    // server (service_role) CAN publish via httpSend on private channel
    const serverChannel = adminClient.channel(
      'ticket:demo0001000000000000000000000001',
      { config: { private: true } }
    );
    const serverSendResult = await serverChannel.httpSend('ticket.updated', {
      ticket_id: '44444444-4444-4444-8444-444444444401',
      ticket_code: 'SR-20261128-9001',
      ticket_status: 'ANTRE',
      updated_at: new Date().toISOString(),
    });
    expect(serverSendResult.success).toBe(true);
    await adminClient.removeChannel(serverChannel);

    // anon cannot subscribe to workshop:<uuid> private channel (must not reach SUBSCRIBED)
    const anonWorkshopChannel = anonClient.channel(
      `workshop:${SEEDED_WORKSHOP_ID}`,
      { config: { private: true } }
    );
    const anonWorkshopStatus = await new Promise<string>((resolve) => {
      const timeout = setTimeout(() => resolve('TIMED_OUT'), 2500);
      anonWorkshopChannel.subscribe((status) => {
        if (
          status === 'SUBSCRIBED' ||
          status === 'CHANNEL_ERROR' ||
          status === 'TIMED_OUT'
        ) {
          clearTimeout(timeout);
          resolve(status);
        }
      });
    });
    expect(anonWorkshopStatus).not.toBe('SUBSCRIBED');
    await expect(
      anonWorkshopChannel.httpSend('queue.changed', { spoofed: true })
    ).rejects.toThrow(/Unauthorized/i);
    await anonClient.removeChannel(anonWorkshopChannel);

    // authenticated staff CAN subscribe to own workshop:<uuid>, CANNOT httpSend, and CANNOT subscribe to another workshop
    const staffOwnChannel = staffClient.channel(
      `workshop:${SEEDED_WORKSHOP_ID}`,
      { config: { private: true } }
    );
    const staffOwnStatus = await new Promise<string>((resolve) => {
      const timeout = setTimeout(() => resolve('TIMED_OUT'), 5000);
      staffOwnChannel.subscribe((status) => {
        if (
          status === 'SUBSCRIBED' ||
          status === 'CHANNEL_ERROR' ||
          status === 'TIMED_OUT'
        ) {
          clearTimeout(timeout);
          resolve(status);
        }
      });
    });
    expect(staffOwnStatus).toBe('SUBSCRIBED');
    await expect(
      staffOwnChannel.httpSend('queue.changed', { spoofed: true })
    ).rejects.toThrow(/Unauthorized/i);
    await staffClient.removeChannel(staffOwnChannel);

    const staffOtherChannel = staffClient.channel(
      `workshop:${otherWorkshopId}`,
      { config: { private: true } }
    );
    const staffOtherStatus = await new Promise<string>((resolve) => {
      const timeout = setTimeout(() => resolve('TIMED_OUT'), 2500);
      staffOtherChannel.subscribe((status) => {
        if (
          status === 'SUBSCRIBED' ||
          status === 'CHANNEL_ERROR' ||
          status === 'TIMED_OUT'
        ) {
          clearTimeout(timeout);
          resolve(status);
        }
      });
    });
    expect(staffOtherStatus).not.toBe('SUBSCRIBED');
    await staffClient.removeChannel(staffOtherChannel);
  });

  it('validates mechanic_id existence (404) & workshop ownership (403) in createTicket and escapes SQL LIKE wildcards in listTickets', async () => {
    await expect(
      ticketRepo.createTicket({
        workshop_id: SEEDED_WORKSHOP_ID,
        mechanic_id: '99999999-9999-4999-8999-999999999999',
        license_plate: 'D 9101 MEC',
        customer_whatsapp: '6281100009101',
        customer_name_initial: 'M.N.',
        complaint: 'Nonexistent mechanic validation',
        idempotency_key: null,
        actor_name: 'Tester M.',
      })
    ).rejects.toMatchObject({ code: 'NOT_FOUND', httpStatus: 404 });

    await expect(
      ticketRepo.createTicket({
        workshop_id: SEEDED_WORKSHOP_ID,
        mechanic_id: otherMechanicId,
        license_plate: 'D 9102 MEC',
        customer_whatsapp: '6281100009102',
        customer_name_initial: 'M.F.',
        complaint: 'Cross-workshop mechanic validation',
        idempotency_key: null,
        actor_name: 'Tester M.',
      })
    ).rejects.toMatchObject({ code: 'FORBIDDEN', httpStatus: 403 });

    const validMechTicket = await ticketRepo.createTicket({
      workshop_id: SEEDED_WORKSHOP_ID,
      mechanic_id: SEEDED_MECHANIC_ID,
      license_plate: 'D 9103 MEC',
      customer_whatsapp: '6281100009103',
      customer_name_initial: 'M.O.',
      complaint: 'Own workshop mechanic validation',
      idempotency_key: null,
      actor_name: 'Tester M.',
    });
    expect(validMechTicket.kind).toBe('created');
    if (validMechTicket.kind === 'created') {
      createdTicketIds.push(validMechTicket.ticket.id);
      expect(validMechTicket.ticket.mechanic_id).toBe(SEEDED_MECHANIC_ID);
    }

    const wildcardSearch = await ticketRepo.listTickets(SEEDED_WORKSHOP_ID, {
      plate: '%',
    });
    expect(wildcardSearch).toEqual([]);
  });
});
