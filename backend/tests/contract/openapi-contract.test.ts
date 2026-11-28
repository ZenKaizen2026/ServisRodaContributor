import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const { mockHeaders } = vi.hoisted(() => ({
  mockHeaders: vi.fn<() => Promise<Headers>>(),
}));
vi.mock('next/headers', () => ({
  headers: mockHeaders,
}));

import {
  AddTicketItemRequestSchema,
  ApiErrorSchema,
  ApprovalDecisionSchema,
  ApprovalDtoSchema,
  ApprovalStatusSchema,
  CreateApprovalRequestSchema,
  CreateApprovalResponseDtoSchema,
  CreateTicketRequestSchema,
  CreateTicketResponseDtoSchema,
  DashboardSummaryDtoSchema,
  DecideApprovalRequestSchema,
  DecideApprovalResponseDtoSchema,
  ERROR_HTTP_STATUS,
  ErrorCodeSchema,
  HealthCheckDtoSchema,
  HistoryResponseDtoSchema,
  HistoryTicketDtoSchema,
  ListTicketsResponseDtoSchema,
  PublicApprovalDtoSchema,
  PublicTicketDtoSchema,
  PublicTicketItemDtoSchema,
  PublicTimelineEntryDtoSchema,
  StaffLoginRequestSchema,
  StaffLogoutResponseDtoSchema,
  StaffRoleSchema,
  StaffSessionDtoSchema,
  StatusLogDtoSchema,
  TicketBoardItemDtoSchema,
  TicketCountsByStatusSchema,
  TicketDetailDtoSchema,
  TicketItemDtoSchema,
  TicketStatusSchema,
  UpdateTicketStatusRequestSchema,
  UpdateTicketStatusResponseDtoSchema,
  createApiSuccessSchema,
  type RateLimiterPort,
  type RealtimePublisherPort,
  type StaffAuthPort,
  type StaffSessionDto,
  type TicketDetailRecord,
  type TicketRecord,
  type TicketRepoPort,
  type WaLinkBuilderPort,
} from '@/contracts';
import { GET as getHealthRoute } from '@/app/api/health/route';
import { POST as postPublicDecideApproval } from '@/app/api/public/track/[token]/approvals/[approvalId]/route';
import { GET as getPublicTrackRoute } from '@/app/api/public/track/[token]/route';
import { POST as postStaffApproval } from '@/app/api/tickets/[id]/approvals/route';
import { POST as addTicketItemRoute } from '@/app/api/tickets/[id]/items/route';
import { GET as getTicketDetailRoute } from '@/app/api/tickets/[id]/route';
import { PATCH as updateTicketStatusRoute } from '@/app/api/tickets/[id]/status/route';
import {
  GET as listTicketsRoute,
  POST as createTicketRoute,
} from '@/app/api/tickets/route';
import {
  registerApprovalsDeps,
  resetApprovalsDeps,
} from '@/server/modules/approvals';
import { createWaLinkBuilder } from '@/server/modules/notifications';
import {
  registerTicketsDeps,
  resetTicketsDeps,
} from '@/server/modules/tickets';
import { NextRequest } from 'next/server';

const ROOT_DIR = process.cwd();
const REPO_ROOT = join(ROOT_DIR, '..');
const OPENAPI_PATH = join(REPO_ROOT, 'docs', 'openapi.yaml');
const openapiText = readFileSync(OPENAPI_PATH, 'utf8');

interface OpenApiSchemaShape {
  enumValues: string[];
  required: string[];
  properties: string[];
}

function extractOpenApiSection(sectionHeader: string): string {
  const lines = openapiText.split(/\r?\n/);
  const startIdx = lines.findIndex((line) => line === sectionHeader);
  if (startIdx < 0) {
    throw new Error(`Missing section ${sectionHeader} in docs/openapi.yaml`);
  }
  const result: string[] = [];
  for (let i = startIdx + 1; i < lines.length; i++) {
    const line = lines[i] ?? '';
    if (line.length > 0 && !line.startsWith(' ')) {
      break;
    }
    result.push(line);
  }
  return result.join('\n');
}

function extractSchemaShape(schemaName: string): OpenApiSchemaShape {
  const schemasSection = extractOpenApiSection('  schemas:')
    ? openapiText
    : '';
  void schemasSection;
  const lines = openapiText.split(/\r?\n/);
  const headerIdx = lines.findIndex((line) => line === `    ${schemaName}:`);
  if (headerIdx < 0) {
    throw new Error(`Schema ${schemaName} not found in docs/openapi.yaml`);
  }

  const block: string[] = [];
  for (let i = headerIdx + 1; i < lines.length; i++) {
    const line = lines[i] ?? '';
    if (/^    [A-Za-z0-9_]+:$/.test(line) || /^  [a-z]+:$/.test(line) || /^[a-z]+:$/.test(line)) {
      break;
    }
    block.push(line);
  }

  const enumValues: string[] = [];
  const required: string[] = [];
  const properties: string[] = [];
  let mode: 'none' | 'enum' | 'required' | 'properties' = 'none';

  for (const line of block) {
    if (line === '      enum:') {
      mode = 'enum';
      continue;
    }
    if (line.startsWith('      required: [')) {
      const inline = line
        .slice('      required: ['.length, line.lastIndexOf(']'))
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      required.push(...inline);
      mode = 'none';
      continue;
    }
    if (line === '      required:') {
      mode = 'required';
      continue;
    }
    if (line === '      properties:') {
      mode = 'properties';
      continue;
    }
    if (/^      [a-zA-Z_]+:/.test(line)) {
      mode = 'none';
      continue;
    }

    if (mode === 'enum') {
      const m = /^        - (.+)$/.exec(line);
      if (m?.[1]) {
        enumValues.push(m[1].trim());
      }
    } else if (mode === 'required') {
      const m = /^        - (.+)$/.exec(line);
      if (m?.[1]) {
        required.push(m[1].trim());
      }
    } else if (mode === 'properties') {
      const m = /^        ([A-Za-z0-9_]+):/.exec(line);
      if (m?.[1]) {
        properties.push(m[1].trim());
      }
    }
  }

  return { enumValues, required, properties };
}

function extractOpenApiPaths(): Array<{
  path: string;
  methods: Array<{ method: string; tags: string[] }>;
}> {
  const pathsBlock = extractOpenApiSection('paths:');
  const lines = pathsBlock.split(/\r?\n/);
  const endpoints: Array<{
    path: string;
    methods: Array<{ method: string; tags: string[] }>;
  }> = [];

  let currentPath: {
    path: string;
    methods: Array<{ method: string; tags: string[] }>;
  } | null = null;
  let currentMethod: { method: string; tags: string[] } | null = null;

  for (const line of lines) {
    const pathMatch = /^  (\/api\/[^:]+):$/.exec(line);
    if (pathMatch?.[1]) {
      currentPath = { path: pathMatch[1], methods: [] };
      endpoints.push(currentPath);
      currentMethod = null;
      continue;
    }

    const methodMatch = /^    (get|post|patch|put|delete):$/.exec(line);
    if (methodMatch?.[1] && currentPath) {
      currentMethod = { method: methodMatch[1].toUpperCase(), tags: [] };
      currentPath.methods.push(currentMethod);
      continue;
    }

    const tagsMatch = /^      tags: \[(.+)\]$/.exec(line);
    if (tagsMatch?.[1] && currentMethod) {
      currentMethod.tags = tagsMatch[1].split(',').map((t) => t.trim());
    }
  }

  return endpoints;
}

function getTodayWibDate(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

afterEach(() => {
  resetTicketsDeps();
  resetApprovalsDeps();
  vi.restoreAllMocks();
});

describe('Sumbu 1 — OpenAPI 3.1 vs src/contracts vs Next.js App Router Routes', () => {
  it('covers all 11 MVP v1 endpoints in OpenAPI + Route Handlers and holds [PLANNED] endpoints for T12', () => {
    const endpoints = extractOpenApiPaths();
    const mvpOps: string[] = [];
    const plannedOps: string[] = [];

    for (const ep of endpoints) {
      for (const m of ep.methods) {
        const opKey = `${m.method} ${ep.path}`;
        if (m.tags.includes('Planned')) {
          plannedOps.push(opKey);
        } else {
          mvpOps.push(opKey);
        }
      }
    }

    expect(mvpOps.sort()).toEqual(
      [
        'GET /api/health',
        'POST /api/auth/login',
        'POST /api/auth/logout',
        'POST /api/tickets',
        'GET /api/tickets',
        'GET /api/tickets/{id}',
        'PATCH /api/tickets/{id}/status',
        'POST /api/tickets/{id}/items',
        'POST /api/tickets/{id}/approvals',
        'GET /api/public/track/{token}',
        'POST /api/public/track/{token}/approvals/{approvalId}',
      ].sort()
    );

    expect(plannedOps.sort()).toEqual(
      ['GET /api/dashboard/summary', 'GET /api/history'].sort()
    );

    const routeFiles: Record<string, string[]> = {
      'src/app/api/health/route.ts': ['GET'],
      'src/app/api/auth/login/route.ts': ['POST'],
      'src/app/api/auth/logout/route.ts': ['POST'],
      'src/app/api/tickets/route.ts': ['POST', 'GET'],
      'src/app/api/tickets/[id]/route.ts': ['GET'],
      'src/app/api/tickets/[id]/status/route.ts': ['PATCH'],
      'src/app/api/tickets/[id]/items/route.ts': ['POST'],
      'src/app/api/tickets/[id]/approvals/route.ts': ['POST'],
      'src/app/api/public/track/[token]/route.ts': ['GET'],
      'src/app/api/public/track/[token]/approvals/[approvalId]/route.ts': [
        'POST',
      ],
    };

    for (const [relPath, methods] of Object.entries(routeFiles)) {
      const fullPath = join(ROOT_DIR, relPath);
      expect(existsSync(fullPath)).toBe(true);
      const src = readFileSync(fullPath, 'utf8');
      expect(src).toContain("export const dynamic = 'force-dynamic'");
      for (const method of methods) {
        expect(src).toMatch(
          new RegExp(`export\\s+async\\s+function\\s+${method}\\s*\\(`)
        );
      }
    }

    expect(
      existsSync(join(ROOT_DIR, 'src/app/api/dashboard/summary/route.ts'))
    ).toBe(false);
    expect(existsSync(join(ROOT_DIR, 'src/app/api/history/route.ts'))).toBe(
      false
    );
  });

  it('matches all 13 ErrorCodes, 7 TicketStatuses, Approval enums, and StaffRole 1:1 with OpenAPI', () => {
    expect(extractSchemaShape('ErrorCode').enumValues).toEqual(
      ErrorCodeSchema.options
    );
    expect(ErrorCodeSchema.options).toHaveLength(13);
    expect(Object.keys(ERROR_HTTP_STATUS).sort()).toEqual(
      [...ErrorCodeSchema.options].sort()
    );

    expect(extractSchemaShape('TicketStatus').enumValues).toEqual(
      TicketStatusSchema.options
    );
    expect(TicketStatusSchema.options).toHaveLength(7);

    expect(extractSchemaShape('ApprovalStatus').enumValues).toEqual(
      ApprovalStatusSchema.options
    );
    expect(extractSchemaShape('ApprovalDecision').enumValues).toEqual(
      ApprovalDecisionSchema.options
    );
    expect(extractSchemaShape('StaffRole').enumValues).toEqual(
      StaffRoleSchema.options
    );
  });

  it('matches OpenAPI component property keys and required fields 1:1 against Zod contracts', () => {
    const schemaPairs: Array<[string, { shape: Record<string, { isOptional: () => boolean }> }]> = [
      ['ApiErrorDetail', ApiErrorDetailSchemaCompat()],
      ['ApiError', ApiErrorSchema],
      ['HealthCheckDto', HealthCheckDtoSchema],
      ['StaffLoginRequest', StaffLoginRequestSchema],
      ['StaffSessionDto', StaffSessionDtoSchema],
      ['StaffLogoutResponseDto', StaffLogoutResponseDtoSchema],
      ['CreateTicketRequest', CreateTicketRequestSchema],
      ['CreateTicketResponseDto', CreateTicketResponseDtoSchema],
      ['TicketBoardItemDto', TicketBoardItemDtoSchema],
      ['ListTicketsResponseDto', ListTicketsResponseDtoSchema],
      ['AddTicketItemRequest', AddTicketItemRequestSchema],
      ['TicketItemDto', TicketItemDtoSchema],
      ['PublicTicketItemDto', PublicTicketItemDtoSchema],
      ['StatusLogDto', StatusLogDtoSchema],
      ['PublicTimelineEntryDto', PublicTimelineEntryDtoSchema],
      ['ApprovalDto', ApprovalDtoSchema],
      ['PublicApprovalDto', PublicApprovalDtoSchema],
      ['TicketDetailDto', TicketDetailDtoSchema],
      ['UpdateTicketStatusRequest', UpdateTicketStatusRequestSchema],
      ['UpdateTicketStatusResponseDto', UpdateTicketStatusResponseDtoSchema],
      ['CreateApprovalRequest', CreateApprovalRequestSchema],
      ['CreateApprovalResponseDto', CreateApprovalResponseDtoSchema],
      ['DecideApprovalRequest', DecideApprovalRequestSchema],
      ['DecideApprovalResponseDto', DecideApprovalResponseDtoSchema],
      ['PublicTicketDto', PublicTicketDtoSchema],
      ['TicketCountsByStatus', TicketCountsByStatusSchema],
      ['DashboardSummaryDto', DashboardSummaryDtoSchema],
      ['HistoryTicketDto', HistoryTicketDtoSchema],
      ['HistoryResponseDto', HistoryResponseDtoSchema],
    ];

    for (const [openApiName, zodSchema] of schemaPairs) {
      const openApiShape = extractSchemaShape(openApiName);
      const zodKeys = Object.keys(zodSchema.shape).sort();
      const openApiProps = [...openApiShape.properties].sort();
      expect(zodKeys, `${openApiName} properties mismatch`).toEqual(openApiProps);

      const zodRequired = Object.entries(zodSchema.shape)
        .filter(([, field]) => !field.isOptional())
        .map(([key]) => key)
        .sort();
      const openApiRequired = [...openApiShape.required].sort();
      expect(zodRequired, `${openApiName} required fields mismatch`).toEqual(
        openApiRequired
      );
    }
  });

  it('verifies container wiring, instrumentation, zero AI APIs, and label honesty', () => {
    const instrumentationSrc = readFileSync(
      join(ROOT_DIR, 'src/instrumentation.ts'),
      'utf8'
    );
    expect(instrumentationSrc).toContain("@/server/container");
    expect(instrumentationSrc).toContain('initServerContainer');

    const containerSrc = readFileSync(
      join(ROOT_DIR, 'src/server/container.ts'),
      'utf8'
    );
    expect(containerSrc).toContain('registerTicketsDeps');
    expect(containerSrc).toContain('registerApprovalsDeps');
    expect(containerSrc).toContain('setAuthRuntimeOverride');

    const pkg = readFileSync(join(ROOT_DIR, 'package.json'), 'utf8');
    expect(pkg).not.toMatch(/openai|anthropic|@google\/genai|generative/i);

    const readme = readFileSync(join(REPO_ROOT, 'README.md'), 'utf8');
    if (readme.includes('[IMPLEMENTED / MVP v1]')) {
      const qaReport = readFileSync(join(REPO_ROOT, 'docs/QA_REPORT.md'), 'utf8');
      const statusMd = readFileSync(
        join(REPO_ROOT, 'docs/.agents/STATUS.md'),
        'utf8'
      );
      expect(qaReport).toContain('LOLOS');
      expect(qaReport).toMatch(/Verdict[:\s*`]+LOLOS/i);
      expect(statusMd).toMatch(/Gate 2[^\r\n]*disetujui/i);
      expect(statusMd).toMatch(/\|\s*T09\s*\|[^\r\n]*\|\s*DONE\s*\|/);
      expect(readme).toContain('[PLANNED / SEMIFINAL-FINAL]');
      expect(readme).toContain('[OUT OF SCOPE v1 / STRETCH GOAL]');
    }
  });

  it('validates HTTP Route Handler response envelopes, allowed_next_statuses, and default WIB date contract', async () => {
    const STAFF: StaffSessionDto = {
      user_id: '11111111-1111-4111-8111-111111111111',
      workshop_id: '22222222-2222-4222-8222-222222222222',
      workshop_name: 'Bengkel Contract Test',
      role: 'owner',
    };
    const TICKET_ID = '33333333-3333-4333-8333-333333333333';
    const APPROVAL_ID = '44444444-4444-4444-8444-444444444444';
    const TRACKING_TOKEN = '9f84a2c0e71b4d1289ab0123cd45ef67';
    const todayWib = getTodayWibDate();

    const makeTicket = (overrides: Partial<TicketRecord> = {}): TicketRecord => ({
      id: TICKET_ID,
      workshop_id: STAFF.workshop_id,
      workshop_name: STAFF.workshop_name,
      workshop_address: 'Jl. Kontrak No. 1',
      mechanic_id: null,
      ticket_code: 'SR-20261128-0001',
      queue_date: todayWib,
      queue_number: 1,
      license_plate: 'D 1234 KTR',
      customer_whatsapp: '6281234567890',
      customer_name_initial: 'K.T.',
      complaint: 'Cek rem & oli',
      ticket_status: 'ANTRE',
      tracking_token: TRACKING_TOKEN,
      has_pending_approval: false,
      ready_at: null,
      picked_up_at: null,
      created_at: '2026-11-28T01:00:00.000Z',
      updated_at: '2026-11-28T01:00:00.000Z',
      ...overrides,
    });

    const listSpy = vi.fn<TicketRepoPort['listTickets']>(async () => [
      makeTicket({
        ticket_status: 'MENUNGGU_APPROVAL_BIAYA',
        has_pending_approval: true,
      }),
    ]);

    const staffAuth: StaffAuthPort = {
      getAuthenticatedStaff: async () => STAFF,
      requireAuthenticatedStaff: async () => STAFF,
      loginStaff: async () => STAFF,
      logoutStaff: async () => ({ logged_out: true }),
    };

    const ticketRepo: TicketRepoPort = {
      checkHealth: async () => ({ database: 'connected' }),
      findTicketByIdempotencyKey: async () => null,
      createTicket: async () => ({ kind: 'created', ticket: makeTicket() }),
      listTickets: listSpy,
      getTicketDetailById: async () => ({
        kind: 'found',
        ticket: {
          ...makeTicket({ ticket_status: 'DIKERJAKAN' }),
          items: [],
          approvals: [],
          timeline: [],
        } satisfies TicketDetailRecord,
      }),
      updateTicketStatus: async () => ({
        kind: 'updated',
        ticket: makeTicket({
          ticket_status: 'SELESAI',
          ready_at: '2026-11-28T02:00:00.000Z',
        }),
      }),
      addTicketItem: async () => ({
        kind: 'created',
        item: {
          id: '55555555-5555-4555-8555-555555555555',
          service_ticket_id: TICKET_ID,
          item_name: 'Oli Mesin',
          quantity: 1,
          price: 55000,
          created_at: '2026-11-28T01:30:00.000Z',
        },
      }),
      getPublicTicketByToken: async () => ({
        workshop_name: STAFF.workshop_name,
        workshop_address: 'Jl. Kontrak No. 1',
        ticket_code: 'SR-20261128-0001',
        queue_date: todayWib,
        queue_number: 1,
        license_plate: 'D 1234 KTR',
        customer_name_initial: 'K.T.',
        complaint: 'Cek rem & oli',
        ticket_status: 'MENUNGGU_APPROVAL_BIAYA',
        ready_at: null,
        picked_up_at: null,
        items: [],
        active_approval: {
          id: APPROVAL_ID,
          additional_cost_amount: 75000,
          description: 'Kampas rem aus',
          approval_status: 'pending',
          customer_decided_at: null,
          created_at: '2026-11-28T01:20:00.000Z',
        },
        timeline: [],
      }),
    };

    const waLinkBuilder: WaLinkBuilderPort = createWaLinkBuilder();
    const realtimePublisher: RealtimePublisherPort = {
      publish: async () => ({ ok: true }),
    };
    const rateLimiter: RateLimiterPort = {
      check: async () => ({
        allowed: true,
        remaining: 50,
        reset_at_epoch_ms: Date.now() + 60_000,
      }),
    };

    registerTicketsDeps({
      staffAuth,
      ticketRepo,
      waLinkBuilder,
      realtimePublisher,
      rateLimiter,
      appBaseUrl: 'https://servisroda.vercel.app',
    });

    registerApprovalsDeps({
      staffAuth,
      approvalRpc: {
        createCostApprovalAtomic: async () => ({
          kind: 'created',
          approval: {
            id: APPROVAL_ID,
            service_ticket_id: TICKET_ID,
            additional_cost_amount: 75000,
            description: 'Kampas rem aus',
            approval_status: 'pending',
            customer_decided_at: null,
            created_at: '2026-11-28T01:20:00.000Z',
          },
          ticket_status: 'MENUNGGU_APPROVAL_BIAYA',
          workshop_id: STAFF.workshop_id,
          tracking_token: TRACKING_TOKEN,
          customer_whatsapp: '6281234567890',
          ticket_code: 'SR-20261128-0001',
          queue_date: todayWib,
          queue_number: 1,
          license_plate: 'D 1234 KTR',
          workshop_name: STAFF.workshop_name,
          workshop_address: 'Jl. Kontrak No. 1',
          updated_at: '2026-11-28T01:20:00.000Z',
        }),
        decideCostApprovalAtomic: async () => ({
          kind: 'decided',
          approval_id: APPROVAL_ID,
          approval_status: 'approved',
          customer_decided_at: '2026-11-28T01:25:00.000Z',
          ticket_status: 'DIKERJAKAN',
          workshop_id: STAFF.workshop_id,
          ticket_id: TICKET_ID,
          ticket_code: 'SR-20261128-0001',
          queue_date: todayWib,
          queue_number: 1,
          tracking_token: TRACKING_TOKEN,
          updated_at: '2026-11-28T01:25:00.000Z',
        }),
      },
      waLinkBuilder,
      realtimePublisher,
      rateLimiter,
      appBaseUrl: 'https://servisroda.vercel.app',
    });

    mockHeaders.mockResolvedValue(new Headers());

    const healthJson = await (await getHealthRoute()).json();
    createApiSuccessSchema(HealthCheckDtoSchema).parse(healthJson);

    const createdJson = await (
      await createTicketRoute(
        new Request('http://localhost/api/tickets', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            license_plate: 'D 1234 KTR',
            customer_whatsapp: '081234567890',
            complaint: 'Cek rem & oli',
          }),
        })
      )
    ).json();
    createApiSuccessSchema(CreateTicketResponseDtoSchema).parse(createdJson);

    const listRes = await listTicketsRoute(
      new Request('http://localhost/api/tickets')
    );
    const listJson = createApiSuccessSchema(ListTicketsResponseDtoSchema).parse(
      await listRes.json()
    );
    expect(listJson.data.tickets[0]?.allowed_next_statuses).toEqual([]);
    // OpenAPI contract: GET /api/tickets without ?date= defaults to today WIB (YYYY-MM-DD)
    expect(listSpy).toHaveBeenCalledWith(
      STAFF.workshop_id,
      expect.objectContaining({ date: todayWib })
    );

    const detailJson = await (
      await getTicketDetailRoute(
        new Request(`http://localhost/api/tickets/${TICKET_ID}`),
        { params: Promise.resolve({ id: TICKET_ID }) }
      )
    ).json();
    createApiSuccessSchema(TicketDetailDtoSchema).parse(detailJson);

    const statusJson = await (
      await updateTicketStatusRoute(
        new Request(`http://localhost/api/tickets/${TICKET_ID}/status`, {
          method: 'PATCH',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            expected_current_status: 'DIKERJAKAN',
            next_status: 'SELESAI',
          }),
        }),
        { params: Promise.resolve({ id: TICKET_ID }) }
      )
    ).json();
    createApiSuccessSchema(UpdateTicketStatusResponseDtoSchema).parse(statusJson);

    const itemJson = await (
      await addTicketItemRoute(
        new Request(`http://localhost/api/tickets/${TICKET_ID}/items`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            item_name: 'Oli Mesin',
            quantity: 1,
            price: 55000,
          }),
        }),
        { params: Promise.resolve({ id: TICKET_ID }) }
      )
    ).json();
    createApiSuccessSchema(TicketItemDtoSchema).parse(itemJson);

    const approvalJson = await (
      await postStaffApproval(
        new NextRequest(`http://localhost/api/tickets/${TICKET_ID}/approvals`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            additional_cost_amount: 75000,
            description: 'Kampas rem aus',
          }),
        }),
        { params: Promise.resolve({ id: TICKET_ID }) }
      )
    ).json();
    createApiSuccessSchema(CreateApprovalResponseDtoSchema).parse(approvalJson);

    const publicJson = await (
      await getPublicTrackRoute(
        new Request(`http://localhost/api/public/track/${TRACKING_TOKEN}`),
        { params: Promise.resolve({ token: TRACKING_TOKEN }) }
      )
    ).json();
    createApiSuccessSchema(PublicTicketDtoSchema).parse(publicJson);

    const decideJson = await (
      await postPublicDecideApproval(
        new NextRequest(
          `http://localhost/api/public/track/${TRACKING_TOKEN}/approvals/${APPROVAL_ID}`,
          {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ decision: 'approved' }),
          }
        ),
        {
          params: Promise.resolve({
            token: TRACKING_TOKEN,
            approvalId: APPROVAL_ID,
          }),
        }
      )
    ).json();
    createApiSuccessSchema(DecideApprovalResponseDtoSchema).parse(decideJson);
  });
});

function ApiErrorDetailSchemaCompat() {
  return ApiErrorSchema.shape.error;
}
