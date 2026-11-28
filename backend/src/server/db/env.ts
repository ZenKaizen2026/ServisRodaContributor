import 'server-only';

export const STAFF_SESSION_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days

export interface SupabasePublicConfig {
  url: string;
  publishableKey: string;
}

export interface SupabaseAdminConfig extends SupabasePublicConfig {
  secretKey: string;
}

function assertServerRuntime(): void {
  if (typeof window !== 'undefined') {
    throw new Error(
      'Supabase server configuration must never be accessed in a browser context.'
    );
  }
}

export function getSupabasePublicConfig(): SupabasePublicConfig {
  assertServerRuntime();

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const publishableKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!url) {
    throw new Error('Missing environment variable: NEXT_PUBLIC_SUPABASE_URL');
  }

  if (!publishableKey) {
    throw new Error(
      'Missing environment variable: NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY'
    );
  }

  return { url, publishableKey };
}

export function getSupabaseAdminConfig(): SupabaseAdminConfig {
  assertServerRuntime();

  const publicConfig = getSupabasePublicConfig();
  const secretKey =
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!secretKey) {
    throw new Error('Missing environment variable: SUPABASE_SECRET_KEY');
  }

  return {
    ...publicConfig,
    secretKey,
  };
}
