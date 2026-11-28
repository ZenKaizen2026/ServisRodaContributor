import { mockRepository } from "./mock-repository";
import { supabaseRepository } from "./supabase-repository";
import type { TicketRepository } from "./ticket-repository";

/**
 * Default true selama pengembangan frontend lokal.
 * Catatan: Jalur Supabase (NEXT_PUBLIC_USE_MOCK=false) BELUM TERUJI tanpa kredensial Supabase.
 */
export const isMockMode = process.env.NEXT_PUBLIC_USE_MOCK !== "false";

export const ticketRepository: TicketRepository = isMockMode
  ? mockRepository
  : supabaseRepository;
