import type { NextRequest, ProxyConfig } from 'next/server';
import { createSupabaseProxyClient } from '@/server/db/client';
import { refreshSupabaseSessionInProxy } from '@/server/db/proxy-session';

export async function proxy(request: NextRequest) {
  return refreshSupabaseSessionInProxy(request, createSupabaseProxyClient);
}

export const config: ProxyConfig = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
