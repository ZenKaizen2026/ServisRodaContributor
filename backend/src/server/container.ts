import 'server-only';

import type {
  ApprovalRpcPort,
  StaffAuthPort,
  TicketRepoPort,
} from '@/contracts';
import {
  createApprovalRpcPort,
  createStaffAuthPort,
  createTicketRepoPort,
  getRateLimiterPort,
} from '@/server/db';
import { setAuthRuntimeOverride } from '@/server/db/runtime';
import {
  registerApprovalsDeps,
  resetApprovalsDeps,
} from '@/server/modules/approvals';
import { createWaLinkBuilder } from '@/server/modules/notifications';
import { createRealtimePublisher } from '@/server/modules/realtime';
import {
  registerTicketsDeps,
  resetTicketsDeps,
} from '@/server/modules/tickets';

const CONTAINER_STATE_KEY = Symbol.for('servisroda.server.containerState');

interface ContainerState {
  initialized: boolean;
  cachedTicketRepo: TicketRepoPort | null;
  cachedApprovalRpc: ApprovalRpcPort | null;
}

interface GlobalContainerStore {
  [CONTAINER_STATE_KEY]?: ContainerState;
}

function getContainerState(): ContainerState {
  const store = globalThis as GlobalContainerStore;
  if (!store[CONTAINER_STATE_KEY]) {
    store[CONTAINER_STATE_KEY] = {
      initialized: false,
      cachedTicketRepo: null,
      cachedApprovalRpc: null,
    };
  }
  return store[CONTAINER_STATE_KEY];
}

function getOrCreateTicketRepo(): TicketRepoPort {
  const state = getContainerState();
  if (state.cachedTicketRepo === null) {
    state.cachedTicketRepo = createTicketRepoPort();
  }
  return state.cachedTicketRepo;
}

function getOrCreateApprovalRpc(): ApprovalRpcPort {
  const state = getContainerState();
  if (state.cachedApprovalRpc === null) {
    state.cachedApprovalRpc = createApprovalRpcPort();
  }
  return state.cachedApprovalRpc;
}

const requestScopedStaffAuth: StaffAuthPort = {
  async getAuthenticatedStaff() {
    const authPort = await createStaffAuthPort();
    return authPort.getAuthenticatedStaff();
  },
  async requireAuthenticatedStaff() {
    const authPort = await createStaffAuthPort();
    return authPort.requireAuthenticatedStaff();
  },
  async loginStaff(input) {
    const authPort = await createStaffAuthPort();
    return authPort.loginStaff(input);
  },
  async logoutStaff() {
    const authPort = await createStaffAuthPort();
    return authPort.logoutStaff();
  },
};

const lazyTicketRepo: TicketRepoPort = {
  checkHealth() {
    return getOrCreateTicketRepo().checkHealth();
  },
  findTicketByIdempotencyKey(workshopId, idempotencyKey) {
    return getOrCreateTicketRepo().findTicketByIdempotencyKey(
      workshopId,
      idempotencyKey
    );
  },
  createTicket(input) {
    return getOrCreateTicketRepo().createTicket(input);
  },
  listTickets(workshopId, filters) {
    return getOrCreateTicketRepo().listTickets(workshopId, filters);
  },
  getTicketDetailById(workshopId, ticketId) {
    return getOrCreateTicketRepo().getTicketDetailById(workshopId, ticketId);
  },
  updateTicketStatus(input) {
    return getOrCreateTicketRepo().updateTicketStatus(input);
  },
  addTicketItem(input) {
    return getOrCreateTicketRepo().addTicketItem(input);
  },
  getPublicTicketByToken(trackingToken) {
    return getOrCreateTicketRepo().getPublicTicketByToken(trackingToken);
  },
};

const lazyApprovalRpc: ApprovalRpcPort = {
  createCostApprovalAtomic(input) {
    return getOrCreateApprovalRpc().createCostApprovalAtomic(input);
  },
  decideCostApprovalAtomic(input) {
    return getOrCreateApprovalRpc().decideCostApprovalAtomic(input);
  },
};

export function initServerContainer(): void {
  const state = getContainerState();
  if (state.initialized) {
    return;
  }

  const rateLimiter = getRateLimiterPort();
  const waLinkBuilder = createWaLinkBuilder();
  const realtimePublisher = createRealtimePublisher();
  const appBaseUrl =
    process.env.NEXT_PUBLIC_APP_URL?.trim() || 'http://localhost:3000';

  setAuthRuntimeOverride({
    createStaffAuth: createStaffAuthPort,
    rateLimiter,
  });

  registerTicketsDeps({
    staffAuth: requestScopedStaffAuth,
    ticketRepo: lazyTicketRepo,
    waLinkBuilder,
    realtimePublisher,
    rateLimiter,
    appBaseUrl,
  });

  registerApprovalsDeps({
    staffAuth: requestScopedStaffAuth,
    approvalRpc: lazyApprovalRpc,
    waLinkBuilder,
    realtimePublisher,
    rateLimiter,
    appBaseUrl,
  });

  state.initialized = true;
}

export function resetServerContainer(): void {
  const state = getContainerState();
  state.initialized = false;
  state.cachedTicketRepo = null;
  state.cachedApprovalRpc = null;
  setAuthRuntimeOverride(null);
  resetTicketsDeps();
  resetApprovalsDeps();
}

export function isServerContainerInitialized(): boolean {
  return getContainerState().initialized;
}
