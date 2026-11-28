import 'server-only';

import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { NextResponse, type NextRequest } from 'next/server';
import {
  getSupabaseAdminConfig,
  getSupabasePublicConfig,
  STAFF_SESSION_COOKIE_MAX_AGE_SECONDS,
} from './env';

export function buildStaffCookieOptions(
  options: CookieOptions,
  isProduction: boolean = process.env.NODE_ENV === 'production'
): CookieOptions {
  const isDeleting = options.maxAge === 0;
  return {
    ...options,
    path: options.path ?? '/',
    sameSite: options.sameSite ?? 'lax',
    httpOnly: true,
    secure: isProduction,
    maxAge: isDeleting ? 0 : STAFF_SESSION_COOKIE_MAX_AGE_SECONDS,
  };
}

export async function createSupabaseSsrClient(
  responseHeaders?: Headers
): Promise<SupabaseClient> {
  const { url, publishableKey } = getSupabasePublicConfig();
  const cookieStore = await cookies();

  return createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet, headers) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, buildStaffCookieOptions(options));
          }
          if (responseHeaders) {
            for (const [key, value] of Object.entries(headers)) {
              responseHeaders.set(key, value);
            }
          }
        } catch {
          // Server Components cannot mutate cookies directly; src/proxy.ts refreshes tokens.
        }
      },
    },
  });
}

export function createSupabaseProxyClient(
  request: NextRequest,
  getResponse: () => NextResponse,
  setResponse: (next: NextResponse) => void
): SupabaseClient {
  const { url, publishableKey } = getSupabasePublicConfig();

  return createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }

        const refreshedResponse = NextResponse.next({
          request,
        });

        for (const { name, value, options } of cookiesToSet) {
          refreshedResponse.cookies.set(
            name,
            value,
            buildStaffCookieOptions(options)
          );
        }

        for (const [key, value] of Object.entries(headers)) {
          refreshedResponse.headers.set(key, value);
        }

        const existingResponse = getResponse();
        existingResponse.headers.forEach((value, key) => {
          if (!refreshedResponse.headers.has(key)) {
            refreshedResponse.headers.set(key, value);
          }
        });

        setResponse(refreshedResponse);
      },
    },
  });
}

export function createSupabaseAdminClient(): SupabaseClient {
  const { url, secretKey } = getSupabaseAdminConfig();
  return createClient(url, secretKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
