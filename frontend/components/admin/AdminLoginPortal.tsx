"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, KeyRound, Lock, Mail, ShieldCheck, Zap } from "lucide-react";
import { BrandLogo } from "@/components/layout/BrandLogo";
import {
  DEMO_ADMIN_CREDENTIALS,
  readAdminSession,
  writeAdminSession,
} from "@/lib/data/admin-auth";
import type { AdminLanguage } from "@/lib/data/admin-mock";

const ADMIN_PREFS_KEY = "servisroda_admin_prefs_v1";

export function AdminLoginPortal() {
  const router = useRouter();
  const [language, setLanguage] = useState<AdminLanguage>("id");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isId = language === "id";

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      // If already signed in, go straight to /admin
      if (readAdminSession()) {
        router.replace("/admin");
        return;
      }
      try {
        const raw = window.localStorage.getItem(ADMIN_PREFS_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw) as { language?: AdminLanguage };
        if (parsed.language === "en" || parsed.language === "id") {
          setLanguage(parsed.language);
        }
      } catch {
        // Ignore malformed prefs
      }
    });
    return () => {
      cancelled = true;
    };
  }, [router]);

  function completeLogin(targetEmail: string, displayName: string) {
    setSubmitting(true);
    writeAdminSession({
      email: targetEmail,
      displayName,
      role: DEMO_ADMIN_CREDENTIALS.role,
      loggedInAt: new Date().toISOString(),
    });
    router.replace("/admin");
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    const cleanPass = password.trim();

    if (!cleanEmail || !cleanPass) {
      setError(
        isId
          ? "Masukkan email dan kata sandi admin."
          : "Enter your admin email and password.",
      );
      return;
    }

    if (cleanPass.length < 6) {
      setError(
        isId
          ? "Kata sandi minimal 6 karakter (atau gunakan tombol Demo Cepat)."
          : "Password must be at least 6 characters (or use Quick Demo Login).",
      );
      return;
    }

    setError(null);
    const derivedName =
      cleanEmail === DEMO_ADMIN_CREDENTIALS.email
        ? DEMO_ADMIN_CREDENTIALS.displayName
        : cleanEmail.split("@")[0]?.replace(/[._-]/g, " ") || "Admin";
    completeLogin(cleanEmail, derivedName);
  }

  function handleQuickDemoLogin() {
    setError(null);
    setEmail(DEMO_ADMIN_CREDENTIALS.email);
    setPassword(DEMO_ADMIN_CREDENTIALS.password);
    completeLogin(DEMO_ADMIN_CREDENTIALS.email, DEMO_ADMIN_CREDENTIALS.displayName);
  }

  function handleFillDemoOnly() {
    setError(null);
    setEmail(DEMO_ADMIN_CREDENTIALS.email);
    setPassword(DEMO_ADMIN_CREDENTIALS.password);
  }

  return (
    <main
      id="main-content"
      className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#FDFBF7] px-4 py-10 text-[#3B2633]"
    >
      {/* Subtle top burgundy header strip */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-56 rounded-b-[36px] bg-[#7B5267]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#F4CE6A]/15 blur-3xl"
      />

      {/* Top minimal bar */}
      <div className="relative z-10 mb-6 flex w-full max-w-md items-center justify-between">
        <div className="flex items-center gap-2.5">
          <BrandLogo
            theme="dark"
            variant="iconOnly"
            size="sm"
            wordmarkClassName="[&>span>span]:text-[#F8DEA4]"
          />
          <span className="rounded-md bg-[#F4CE6A]/20 px-2 py-0.5 text-[10px] font-bold tracking-wider text-[#F4CE6A]">
            ADMIN
          </span>
        </div>

        <button
          type="button"
          onClick={() => setLanguage((prev) => (prev === "id" ? "en" : "id"))}
          className="rounded-lg border border-white/20 bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F4CE6A]"
        >
          {isId ? "ID · EN" : "EN · ID"}
        </button>
      </div>

      {/* Main Centered Admin Login Card */}
      <section className="relative z-10 w-full max-w-md rounded-2xl border border-[#EFE6E1] bg-white p-6 shadow-[0_20px_50px_rgba(91,62,79,0.12)] sm:p-8">
        <div className="mb-6">
          <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#7B5267]">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            {isId ? "Portal Konsol Admin" : "Admin Console Portal"}
          </p>
          <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight text-[#3B2633]">
            {isId ? "Masuk ke Operasional" : "Sign in to Operations"}
          </h1>
          <p className="mt-1 text-xs text-[#7C6873]">
            {isId
              ? "Akses cepat manajemen permintaan servis, bengkel, laporan, dan staf."
              : "Fast access to service requests, workshops, reports, and staff."}
          </p>
        </div>

        {/* Fast Demo Hint + 1-Click Demo Login */}
        <div className="mb-6 rounded-xl border border-[#F4E3B2] bg-[#FCF7E3] p-3.5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-[11px] font-bold text-[#5B3E4F]">
                <KeyRound className="h-3.5 w-3.5 text-[#B47B19]" aria-hidden="true" />
                {isId ? "Hint Akses Demo" : "Demo Access Hint"}
              </p>
              <p className="mt-1 truncate text-[11px] text-[#6E5C65]">
                Email: <code className="font-semibold text-[#3B2633]">{DEMO_ADMIN_CREDENTIALS.email}</code>
              </p>
              <p className="text-[11px] text-[#6E5C65]">
                Pass: <code className="font-semibold text-[#3B2633]">{DEMO_ADMIN_CREDENTIALS.password}</code>
              </p>
            </div>
            <button
              type="button"
              onClick={handleFillDemoOnly}
              className="shrink-0 rounded-lg border border-[#E6D19A] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#5B3E4F] transition hover:bg-[#FDF6DD]"
            >
              {isId ? "Isi form" : "Fill"}
            </button>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={handleQuickDemoLogin}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-[#F4CE6A] px-4 py-2.5 text-xs font-bold text-[#3B2633] shadow-sm transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#EFC250] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7B5267] disabled:opacity-60"
          >
            <Zap className="h-4 w-4" aria-hidden="true" />
            {isId ? "Masuk Cepat (Demo Super Admin)" : "Quick Demo Login (Super Admin)"}
          </button>
        </div>

        {/* Manual Sign-in Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block space-y-1.5 text-xs font-semibold text-[#5B4753]">
            {isId ? "Email admin" : "Admin email"}
            <div className="relative flex items-center">
              <Mail
                className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#9B8792]"
                aria-hidden="true"
              />
              <input
                type="email"
                autoComplete="email"
                placeholder={DEMO_ADMIN_CREDENTIALS.email}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (error) setError(null);
                }}
                className="h-10 w-full rounded-xl border border-[#E6DCE2] bg-white pl-10 pr-3.5 text-xs font-normal text-[#3B2633] placeholder:text-[#A4929C] focus:border-[#7B5267] focus:outline-none focus:ring-2 focus:ring-[#7B5267]/20"
              />
            </div>
          </label>

          <label className="block space-y-1.5 text-xs font-semibold text-[#5B4753]">
            {isId ? "Kata sandi" : "Password"}
            <div className="relative flex items-center">
              <Lock
                className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#9B8792]"
                aria-hidden="true"
              />
              <input
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError(null);
                }}
                className="h-10 w-full rounded-xl border border-[#E6DCE2] bg-white pl-10 pr-10 text-xs font-normal text-[#3B2633] placeholder:text-[#A4929C] focus:border-[#7B5267] focus:outline-none focus:ring-2 focus:ring-[#7B5267]/20"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-2.5 rounded-lg p-1 text-[#8E7A85] hover:bg-[#FAF6F8] hover:text-[#3B2633]"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </label>

          {error ? (
            <p
              role="alert"
              className="rounded-xl bg-[#FBEAE8] px-3.5 py-2.5 text-xs font-medium text-[#9A3D37]"
            >
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-[#5B3E4F] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#4A3140] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7B5267] disabled:opacity-60"
          >
            {submitting
              ? isId
                ? "Memuat konsol..."
                : "Opening console..."
              : isId
                ? "Masuk ke Dashboard Admin"
                : "Sign in to Admin Dashboard"}
          </button>
        </form>
      </section>

      <p className="relative z-10 mt-6 text-center text-[11px] text-[#8E7A85]">
        {isId
          ? "ServisRoda Operations · Sesi demo lokal (siap disambungkan ke /api/auth/login)"
          : "ServisRoda Operations · Local demo session (ready for /api/auth/login)"}
      </p>
    </main>
  );
}
