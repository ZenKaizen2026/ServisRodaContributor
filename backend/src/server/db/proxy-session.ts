import { NextResponse, type NextRequest } from 'next/server';

export interface ProxyAuthClient {
  auth: {
    getUser: () => Promise<{ data: { user: unknown }; error: unknown }>;
  };
}

export type ProxyClientFactory = (
  request: NextRequest,
  getResponse: () => NextResponse,
  setResponse: (next: NextResponse) => void
) => ProxyAuthClient;

export function hasSupabasePublicEnv(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  return Boolean(url && key);
}

export async function refreshSupabaseSessionInProxy(
  request: NextRequest,
  createClient: ProxyClientFactory,
  isConfigured: () => boolean = hasSupabasePublicEnv
): Promise<NextResponse> {
  let response = NextResponse.next({
    request,
  });

  if (!isConfigured()) {
    return response;
  }

  const supabase = createClient(
    request,
    () => response,
    (nextResponse) => {
      response = nextResponse;
    }
  );

  // IMPORTANT: Always verify session via getUser()/getClaims() in proxy, NEVER getSession().
  await supabase.auth.getUser();

  return response;
}
