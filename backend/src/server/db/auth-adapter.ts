import type { SupabaseClient } from '@supabase/supabase-js';
import {
  AppError,
  StaffRoleSchema,
  type StaffAuthPort,
  type StaffLoginRequest,
  type StaffLogoutResponseDto,
  type StaffSessionDto,
} from '@/contracts';

interface WorkshopRelation {
  id: string;
  name: string;
  is_active: boolean;
}

interface WorkshopMemberRow {
  workshop_id: string;
  role: string;
  workshops: WorkshopRelation | WorkshopRelation[] | null;
}

type SessionResolution =
  | { kind: 'unauthenticated' }
  | { kind: 'forbidden' }
  | { kind: 'authenticated'; session: StaffSessionDto };

function extractWorkshop(
  relation: WorkshopRelation | WorkshopRelation[] | null
): WorkshopRelation | null {
  if (!relation) {
    return null;
  }
  if (Array.isArray(relation)) {
    return relation[0] ?? null;
  }
  return relation;
}

export class SupabaseStaffAuthAdapter implements StaffAuthPort {
  private readonly ssrClient: SupabaseClient;
  private readonly adminClient: SupabaseClient;

  public constructor(deps: {
    ssrClient: SupabaseClient;
    adminClient: SupabaseClient;
  }) {
    this.ssrClient = deps.ssrClient;
    this.adminClient = deps.adminClient;
  }

  public async getAuthenticatedStaff(): Promise<StaffSessionDto | null> {
    const resolved = await this.resolveStaffSession();
    return resolved.kind === 'authenticated' ? resolved.session : null;
  }

  public async requireAuthenticatedStaff(): Promise<StaffSessionDto> {
    const resolved = await this.resolveStaffSession();

    if (resolved.kind === 'unauthenticated') {
      throw new AppError(
        'UNAUTHORIZED',
        'Autentikasi staf bengkel diperlukan untuk mengakses sumber daya ini.'
      );
    }

    if (resolved.kind === 'forbidden') {
      throw new AppError(
        'FORBIDDEN',
        'Akun Anda tidak terdaftar sebagai anggota bengkel aktif.'
      );
    }

    return resolved.session;
  }

  public async loginStaff(input: StaffLoginRequest): Promise<StaffSessionDto> {
    const { data, error } = await this.ssrClient.auth.signInWithPassword({
      email: input.email,
      password: input.password,
    });

    if (error || !data.user) {
      throw new AppError(
        'UNAUTHORIZED',
        'Email atau kata sandi staf bengkel tidak valid.'
      );
    }

    const membership = await this.lookupMembership(data.user.id);
    if (!membership) {
      await this.ssrClient.auth.signOut();
      throw new AppError(
        'FORBIDDEN',
        'Akun ini tidak terdaftar pada bengkel aktif ServisRoda.'
      );
    }

    return membership;
  }

  public async logoutStaff(): Promise<StaffLogoutResponseDto> {
    const { data, error } = await this.ssrClient.auth.getUser();

    if (error || !data.user) {
      throw new AppError(
        'UNAUTHORIZED',
        'Sesi staf tidak ditemukan atau telah berakhir.'
      );
    }

    const { error: signOutError } = await this.ssrClient.auth.signOut();
    if (signOutError) {
      throw new AppError(
        'INTERNAL_ERROR',
        'Gagal membersihkan sesi staf bengkel.'
      );
    }

    return { logged_out: true };
  }

  private async resolveStaffSession(): Promise<SessionResolution> {
    // Mandatory server-side JWT/user verification via getUser() — NEVER getSession().
    const { data, error } = await this.ssrClient.auth.getUser();

    if (error || !data.user) {
      return { kind: 'unauthenticated' };
    }

    const membership = await this.lookupMembership(data.user.id);
    if (!membership) {
      return { kind: 'forbidden' };
    }

    return { kind: 'authenticated', session: membership };
  }

  private async lookupMembership(
    userId: string
  ): Promise<StaffSessionDto | null> {
    const { data, error } = await this.adminClient
      .from('workshop_members')
      .select('workshop_id, role, workshops!inner(id, name, is_active)')
      .eq('user_id', userId)
      .limit(5);

    if (error || !data || data.length === 0) {
      return null;
    }

    for (const rawRow of data as WorkshopMemberRow[]) {
      const workshop = extractWorkshop(rawRow.workshops);
      if (!workshop || !workshop.is_active) {
        continue;
      }

      const parsedRole = StaffRoleSchema.safeParse(rawRow.role);
      if (!parsedRole.success) {
        continue;
      }

      return {
        user_id: userId,
        workshop_id: rawRow.workshop_id,
        workshop_name: workshop.name,
        role: parsedRole.data,
      };
    }

    return null;
  }
}
