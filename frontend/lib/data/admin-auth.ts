export const ADMIN_SESSION_KEY = "servisroda_admin_session_v1";

export const DEMO_ADMIN_CREDENTIALS = {
  email: "avery@servisroda.example",
  password: "admin123",
  displayName: "Avery Brooks",
  role: "Super Admin",
} as const;

export interface AdminSession {
  email: string;
  displayName: string;
  role: string;
  loggedInAt: string;
}

export function readAdminSession(): AdminSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(ADMIN_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AdminSession>;
    if (!parsed.email || !parsed.displayName) return null;
    return {
      email: parsed.email,
      displayName: parsed.displayName,
      role: parsed.role ?? "Super Admin",
      loggedInAt: parsed.loggedInAt ?? new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function writeAdminSession(session: AdminSession): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearAdminSession(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(ADMIN_SESSION_KEY);
  } catch {
    // Ignore storage errors
  }
}
