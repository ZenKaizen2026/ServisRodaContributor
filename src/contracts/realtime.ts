// Contract Version: 1.0.0 (Fase 1 Baseline — Pending Gate 1 Approval)
// Sole Maintainer: arsitek (docs/.agents/arsitek.md)
// Pure TypeScript + Zod only. Strictly zero PII in Broadcast payloads (.strict()).

import { z } from 'zod';
import { ApprovalDecisionSchema } from './approval';
import { IsoDateTimeSchema, IsoDateWibSchema, UuidSchema } from './common';
import { TicketStatusSchema } from './ticket';

export const TicketTopicSchema = z
  .string()
  .regex(
    /^ticket:[A-Za-z0-9_-]{16,64}$/,
    'Topic channel pelanggan harus berformat ticket:<tracking_token>'
  );

export const WorkshopTopicSchema = z
  .string()
  .regex(
    /^workshop:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/,
    'Topic channel bengkel harus berformat workshop:<workshop_id>'
  );

export const TicketUpdatedPayloadSchema = z
  .object({
    ticket_id: UuidSchema,
    ticket_code: z.string().min(1),
    ticket_status: TicketStatusSchema,
    updated_at: IsoDateTimeSchema,
  })
  .strict();

export type TicketUpdatedPayload = z.infer<typeof TicketUpdatedPayloadSchema>;

export const QueueChangedPayloadSchema = z
  .object({
    workshop_id: UuidSchema,
    ticket_id: UuidSchema,
    ticket_status: TicketStatusSchema,
    queue_date: IsoDateWibSchema,
    updated_at: IsoDateTimeSchema,
  })
  .strict();

export type QueueChangedPayload = z.infer<typeof QueueChangedPayloadSchema>;

export const ApprovalDecidedPayloadSchema = z
  .object({
    workshop_id: UuidSchema,
    ticket_id: UuidSchema,
    ticket_code: z.string().min(1),
    approval_id: UuidSchema,
    approval_status: ApprovalDecisionSchema,
    ticket_status: z.literal('DIKERJAKAN'),
    customer_decided_at: IsoDateTimeSchema,
  })
  .strict();

export type ApprovalDecidedPayload = z.infer<
  typeof ApprovalDecidedPayloadSchema
>;

export const TicketUpdatedBroadcastEventSchema = z
  .object({
    topic: TicketTopicSchema,
    event: z.literal('ticket.updated'),
    payload: TicketUpdatedPayloadSchema,
  })
  .strict();

export const QueueChangedBroadcastEventSchema = z
  .object({
    topic: WorkshopTopicSchema,
    event: z.literal('queue.changed'),
    payload: QueueChangedPayloadSchema,
  })
  .strict();

export const ApprovalDecidedBroadcastEventSchema = z
  .object({
    topic: WorkshopTopicSchema,
    event: z.literal('approval.decided'),
    payload: ApprovalDecidedPayloadSchema,
  })
  .strict();

export const BroadcastEventSchema = z.discriminatedUnion('event', [
  TicketUpdatedBroadcastEventSchema,
  QueueChangedBroadcastEventSchema,
  ApprovalDecidedBroadcastEventSchema,
]);

export type BroadcastEvent = z.infer<typeof BroadcastEventSchema>;

export function buildTicketChannelTopic(trackingToken: string): string {
  return `ticket:${trackingToken}`;
}

export function buildWorkshopChannelTopic(workshopId: string): string {
  return `workshop:${workshopId}`;
}
