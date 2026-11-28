import {
  ApiErrorSchema,
  type AddTicketItemRequest,
  type CreateApprovalRequest,
  type CreateApprovalResponseDto,
  type CreateTicketRequest,
  type CreateTicketResponseDto,
  type DecideApprovalRequest,
  type DecideApprovalResponseDto,
  type HealthCheckDto,
  type ListTicketsQuery,
  type ListTicketsResponseDto,
  type PublicTicketDto,
  type StaffLoginRequest,
  type StaffLogoutResponseDto,
  type StaffSessionDto,
  type TicketDetailDto,
  type TicketItemDto,
  type UpdateTicketStatusRequest,
  type UpdateTicketStatusResponseDto,
} from '@/contracts';
import type { z } from 'zod';
import { ApiClientError } from './errors';
import { mockStore } from './mock-store';

export type ApiClientMode = 'mock' | 'live';

export interface ServisRodaApiClientOptions {
  mode?: ApiClientMode;
  baseUrl?: string;
  fetchImpl?: typeof fetch;
}

export interface ServisRodaApiClient {
  getHealth(): Promise<HealthCheckDto>;
  loginStaff(input: StaffLoginRequest): Promise<StaffSessionDto>;
  logoutStaff(): Promise<StaffLogoutResponseDto>;
  createTicket(
    input: CreateTicketRequest,
    options?: { idempotencyKey?: string }
  ): Promise<CreateTicketResponseDto>;
  listTickets(query?: ListTicketsQuery): Promise<ListTicketsResponseDto>;
  getTicketDetail(ticketId: string): Promise<TicketDetailDto>;
  updateTicketStatus(
    ticketId: string,
    input: UpdateTicketStatusRequest
  ): Promise<UpdateTicketStatusResponseDto>;
  addTicketItem(
    ticketId: string,
    input: AddTicketItemRequest
  ): Promise<TicketItemDto>;
  createApproval(
    ticketId: string,
    input: CreateApprovalRequest
  ): Promise<CreateApprovalResponseDto>;
  getPublicTrack(token: string): Promise<PublicTicketDto>;
  decideApproval(
    token: string,
    approvalId: string,
    input: DecideApprovalRequest
  ): Promise<DecideApprovalResponseDto>;
}

function resolveDefaultMode(): ApiClientMode {
  return process.env.NEXT_PUBLIC_API_MODE === 'mock' ? 'mock' : 'live';
}

function normalizeBaseUrl(baseUrl?: string): string {
  const raw = baseUrl?.trim() ?? '';
  return raw.replace(/\/+$/, '');
}

async function requestJson<T>(
  fetchImpl: typeof fetch,
  url: string,
  init: RequestInit,
  dataSchema?: z.ZodType<T>
): Promise<T> {
  const response = await fetchImpl(url, {
    ...init,
    credentials: 'include',
    cache: 'no-store',
  });

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new ApiClientError({
      code: 'INTERNAL_ERROR',
      httpStatus: response.status || 500,
      message: 'Respons server bukan JSON yang valid.',
    });
  }

  if (!response.ok) {
    const parsedError = ApiErrorSchema.safeParse(payload);
    if (parsedError.success) {
      throw new ApiClientError({
        code: parsedError.data.error.code,
        httpStatus: response.status,
        message: parsedError.data.error.message,
        fields: parsedError.data.error.fields,
        requestId: parsedError.data.error.requestId,
      });
    }

    throw new ApiClientError({
      code: 'INTERNAL_ERROR',
      httpStatus: response.status,
      message: `Permintaan gagal dengan status HTTP ${response.status}.`,
    });
  }

  if (typeof payload !== 'object' || payload === null || !('data' in payload)) {
    throw new ApiClientError({
      code: 'INTERNAL_ERROR',
      httpStatus: response.status,
      message: 'Format respons server tidak sesuai kontrak { data }.',
    });
  }

  const envelope = payload as { data: unknown };
  if (dataSchema) {
    return dataSchema.parse(envelope.data);
  }

  return envelope.data as T;
}

export function createServisRodaApiClient(
  options: ServisRodaApiClientOptions = {}
): ServisRodaApiClient {
  const mode = options.mode ?? resolveDefaultMode();
  const baseUrl = normalizeBaseUrl(options.baseUrl);
  const fetchImpl = options.fetchImpl ?? fetch;

  if (mode === 'mock') {
    return {
      getHealth: () => mockStore.getHealth(),
      loginStaff: (input) => mockStore.loginStaff(input),
      logoutStaff: () => mockStore.logoutStaff(),
      createTicket: (input, reqOpts) =>
        mockStore.createTicket(
          input,
          reqOpts?.idempotencyKey ?? crypto.randomUUID()
        ),
      listTickets: (query) => mockStore.listTickets(query),
      getTicketDetail: (ticketId) => mockStore.getTicketDetail(ticketId),
      updateTicketStatus: (ticketId, input) =>
        mockStore.updateTicketStatus(ticketId, input),
      addTicketItem: (ticketId, input) =>
        mockStore.addTicketItem(ticketId, input),
      createApproval: (ticketId, input) =>
        mockStore.createApproval(ticketId, input),
      getPublicTrack: (token) => mockStore.getPublicTrack(token),
      decideApproval: (token, approvalId, input) =>
        mockStore.decideApproval(token, approvalId, input),
    };
  }

  return {
    getHealth() {
      return requestJson<HealthCheckDto>(fetchImpl, `${baseUrl}/api/health`, {
        method: 'GET',
      });
    },

    loginStaff(input) {
      return requestJson<StaffSessionDto>(
        fetchImpl,
        `${baseUrl}/api/auth/login`,
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(input),
        }
      );
    },

    logoutStaff() {
      return requestJson<StaffLogoutResponseDto>(
        fetchImpl,
        `${baseUrl}/api/auth/logout`,
        {
          method: 'POST',
        }
      );
    },

    createTicket(input, reqOpts) {
      const idempotencyKey = reqOpts?.idempotencyKey ?? crypto.randomUUID();
      return requestJson<CreateTicketResponseDto>(
        fetchImpl,
        `${baseUrl}/api/tickets`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'x-idempotency-key': idempotencyKey,
          },
          body: JSON.stringify(input),
        }
      );
    },

    listTickets(query) {
      const search = new URLSearchParams();
      if (query?.status) search.set('status', query.status);
      if (query?.date) search.set('date', query.date);
      if (query?.plate) search.set('plate', query.plate);
      const qs = search.toString();
      const url = `${baseUrl}/api/tickets${qs ? `?${qs}` : ''}`;
      return requestJson<ListTicketsResponseDto>(fetchImpl, url, {
        method: 'GET',
      });
    },

    getTicketDetail(ticketId) {
      return requestJson<TicketDetailDto>(
        fetchImpl,
        `${baseUrl}/api/tickets/${encodeURIComponent(ticketId)}`,
        {
          method: 'GET',
        }
      );
    },

    updateTicketStatus(ticketId, input) {
      return requestJson<UpdateTicketStatusResponseDto>(
        fetchImpl,
        `${baseUrl}/api/tickets/${encodeURIComponent(ticketId)}/status`,
        {
          method: 'PATCH',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(input),
        }
      );
    },

    addTicketItem(ticketId, input) {
      return requestJson<TicketItemDto>(
        fetchImpl,
        `${baseUrl}/api/tickets/${encodeURIComponent(ticketId)}/items`,
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(input),
        }
      );
    },

    createApproval(ticketId, input) {
      return requestJson<CreateApprovalResponseDto>(
        fetchImpl,
        `${baseUrl}/api/tickets/${encodeURIComponent(ticketId)}/approvals`,
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(input),
        }
      );
    },

    getPublicTrack(token) {
      return requestJson<PublicTicketDto>(
        fetchImpl,
        `${baseUrl}/api/public/track/${encodeURIComponent(token)}`,
        {
          method: 'GET',
        }
      );
    },

    decideApproval(token, approvalId, input) {
      return requestJson<DecideApprovalResponseDto>(
        fetchImpl,
        `${baseUrl}/api/public/track/${encodeURIComponent(token)}/approvals/${encodeURIComponent(approvalId)}`,
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(input),
        }
      );
    },
  };
}

export const getHealth: ServisRodaApiClient['getHealth'] = () =>
  createServisRodaApiClient().getHealth();

export const loginStaff: ServisRodaApiClient['loginStaff'] = (input) =>
  createServisRodaApiClient().loginStaff(input);

export const logoutStaff: ServisRodaApiClient['logoutStaff'] = () =>
  createServisRodaApiClient().logoutStaff();

export const createTicket: ServisRodaApiClient['createTicket'] = (
  input,
  options
) => createServisRodaApiClient().createTicket(input, options);

export const listTickets: ServisRodaApiClient['listTickets'] = (query) =>
  createServisRodaApiClient().listTickets(query);

export const getTicketDetail: ServisRodaApiClient['getTicketDetail'] = (
  ticketId
) => createServisRodaApiClient().getTicketDetail(ticketId);

export const updateTicketStatus: ServisRodaApiClient['updateTicketStatus'] = (
  ticketId,
  input
) => createServisRodaApiClient().updateTicketStatus(ticketId, input);

export const addTicketItem: ServisRodaApiClient['addTicketItem'] = (
  ticketId,
  input
) => createServisRodaApiClient().addTicketItem(ticketId, input);

export const createApproval: ServisRodaApiClient['createApproval'] = (
  ticketId,
  input
) => createServisRodaApiClient().createApproval(ticketId, input);

export const getPublicTrack: ServisRodaApiClient['getPublicTrack'] = (token) =>
  createServisRodaApiClient().getPublicTrack(token);

export const decideApproval: ServisRodaApiClient['decideApproval'] = (
  token,
  approvalId,
  input
) => createServisRodaApiClient().decideApproval(token, approvalId, input);
