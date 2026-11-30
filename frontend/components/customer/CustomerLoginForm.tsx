"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils/cn";

interface FieldErrors {
  email?: string;
  password?: string;
}

type SubmitStatus = "idle" | "submitting" | "success";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const DEMO_EMAIL = "alex@servisroda.demo";
const DEMO_PASSWORD = "servisroda";

const LABEL_CLASS = "block text-[13px] font-semibold text-[#4A3240]";
const ERROR_CLASS =
  "mt-1.5 flex items-start gap-1.5 text-xs font-medium leading-relaxed text-[#B3261E]";
const INPUT_CLASS =
  "h-[52px] rounded-xl border-[#E7D8D0] bg-[#FFFDFB] pl-11 pr-4 text-[15px] text-[#2E1D26] placeholder:text-[#8A6B79] focus-visible:ring-[#7C5067] focus-visible:ring-offset-[#FFFDFB]";

function validateFields(email: string, password: string): FieldErrors {
  const nextErrors: FieldErrors = {};
  const trimmedEmail = email.trim();

  if (!trimmedEmail) {
    nextErrors.email = "Enter your email address.";
  } else if (!EMAIL_PATTERN.test(trimmedEmail)) {
    nextErrors.email = "Enter a valid email address.";
  }

  if (!password) {
    nextErrors.password = "Enter your password.";
  } else if (password.length < 6) {
    nextErrors.password = "Password must be at least 6 characters.";
  }

  return nextErrors;
}

export function CustomerLoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [status, setStatus] = useState<SubmitStatus>("idle");
  const [resetNotice, setResetNotice] = useState(false);
  const [demoFilled, setDemoFilled] = useState(false);

  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const clearPendingTimer = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const clearError = (field: keyof FieldErrors) => {
    setErrors((previous) => {
      if (!previous[field]) return previous;
      const next = { ...previous };
      delete next[field];
      return next;
    });
  };

  const resetFeedback = () => {
    setDemoFilled(false);
    setResetNotice(false);
    clearPendingTimer();
    if (status !== "idle") setStatus("idle");
  };

  const handleEmailChange = (value: string) => {
    setEmail(value);
    clearError("email");
    resetFeedback();
  };

  const handlePasswordChange = (value: string) => {
    setPassword(value);
    clearError("password");
    resetFeedback();
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const nextErrors = validateFields(email, password);
    setErrors(nextErrors);
    setResetNotice(false);

    if (nextErrors.email || nextErrors.password) {
      setStatus("idle");
      if (nextErrors.email) {
        emailRef.current?.focus();
      } else {
        passwordRef.current?.focus();
      }
      return;
    }

    setDemoFilled(false);
    setStatus("submitting");

    clearPendingTimer();
    timerRef.current = setTimeout(() => {
      setStatus("success");
      timerRef.current = null;
      router.push("/customer");
    }, 900);
  };

  const fillDemoCredentials = () => {
    clearPendingTimer();
    setEmail(DEMO_EMAIL);
    setPassword(DEMO_PASSWORD);
    setErrors({});
    setStatus("idle");
    setShowPassword(false);
    setResetNotice(false);
    setDemoFilled(true);
  };

  const isSubmitting = status === "submitting";

  return (
    <div className="rounded-[26px] border border-[#EEDFD7] bg-[#FFFDFB] p-5 shadow-[0_30px_70px_-40px_rgba(74,38,55,0.45)] sm:rounded-[28px] sm:p-7">
      <div className="flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#F5D3DF] text-[#6B4257]">
          <i className="bi bi-person-badge text-xl leading-none" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#856776]">
            Customer portal
          </p>
          <h2 className="mt-1 text-[28px] font-extrabold leading-tight tracking-[-0.025em] text-[#2E1D26] sm:text-[32px]">
            Welcome back
          </h2>
        </div>
      </div>

      <p className="mt-3 text-sm leading-relaxed text-[#7A6270] text-pretty">
        Sign in to manage your bookings, revisit service history, and keep your vehicle in top
        shape.
      </p>

      {status === "success" ? (
        <div
          role="status"
          aria-live="polite"
          className="mt-5 flex items-start gap-3 rounded-2xl border border-[#CBE3D2] bg-[#F1F8F3] p-3.5"
        >
          <i
            className="bi bi-check-circle-fill mt-0.5 text-base leading-none text-[#2F7A4C]"
            aria-hidden="true"
          />
          <div className="min-w-0">
            <p className="text-sm font-bold text-[#245B39]">You&apos;re signed in (demo)</p>
            <p className="mt-0.5 text-xs leading-relaxed text-[#3D7052]">
              Welcome back, Alex. No real session was created — this is a preview of the customer
              portal.
            </p>
          </div>
        </div>
      ) : null}

      <form className="mt-6 space-y-4" onSubmit={handleSubmit} noValidate>
        <div>
          <label htmlFor="customer-email" className={LABEL_CLASS}>
            Email address
          </label>
          <div className="group relative mt-1.5">
            <i
              className="bi bi-envelope pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[16px] leading-none text-[#8A6B79] transition-colors group-focus-within:text-[#7C5067]"
              aria-hidden="true"
            />
            <Input
              ref={emailRef}
              id="customer-email"
              name="email"
              type="email"
              autoComplete="email"
              inputMode="email"
              autoCapitalize="none"
              spellCheck={false}
              required
              placeholder="you@example.com"
              value={email}
              onChange={(event) => handleEmailChange(event.target.value)}
              hasError={Boolean(errors.email)}
              aria-describedby={errors.email ? "customer-email-error" : undefined}
              className={INPUT_CLASS}
            />
          </div>
          {errors.email ? (
            <p id="customer-email-error" role="alert" className={ERROR_CLASS}>
              <i className="bi bi-exclamation-circle mt-px leading-none" aria-hidden="true" />
              <span>{errors.email}</span>
            </p>
          ) : null}
        </div>

        <div>
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="customer-password" className={LABEL_CLASS}>
              Password
            </label>
            <button
              type="button"
              onClick={() => setResetNotice((visible) => !visible)}
              aria-expanded={resetNotice}
              aria-controls="customer-password-reset-note"
              className="rounded text-xs font-semibold text-[#7C5067] underline-offset-4 transition-colors hover:text-[#5E3A4D] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5067] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FFFDFB]"
            >
              Forgot password?
            </button>
          </div>

          <div className="group relative mt-1.5">
            <i
              className="bi bi-lock pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[16px] leading-none text-[#8A6B79] transition-colors group-focus-within:text-[#7C5067]"
              aria-hidden="true"
            />
            <Input
              ref={passwordRef}
              id="customer-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              placeholder="Enter your password"
              value={password}
              onChange={(event) => handlePasswordChange(event.target.value)}
              hasError={Boolean(errors.password)}
              aria-describedby={errors.password ? "customer-password-error" : undefined}
              className={cn(INPUT_CLASS, "pr-14")}
            />
            <button
              type="button"
              onClick={() => setShowPassword((visible) => !visible)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-[#8A6B79] transition-colors hover:bg-[#F5EDE9] hover:text-[#5E3A4D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5067]"
            >
              <i
                className={cn(
                  "bi text-[17px] leading-none",
                  showPassword ? "bi-eye-slash" : "bi-eye"
                )}
                aria-hidden="true"
              />
            </button>
          </div>

          {errors.password ? (
            <p id="customer-password-error" role="alert" className={ERROR_CLASS}>
              <i className="bi bi-exclamation-circle mt-px leading-none" aria-hidden="true" />
              <span>{errors.password}</span>
            </p>
          ) : null}

          {resetNotice ? (
            <p
              id="customer-password-reset-note"
              role="status"
              className="mt-2 flex items-start gap-1.5 rounded-lg bg-[#FFF4DC] px-2.5 py-2 text-[11px] font-medium leading-relaxed text-[#7A5A1F]"
            >
              <i className="bi bi-info-circle mt-px leading-none" aria-hidden="true" />
              <span>
                Password reset is disabled in this demo. Use the demo account shown below.
              </span>
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-0.5">
          <label
            htmlFor="customer-remember"
            className="flex min-h-[44px] cursor-pointer items-center gap-2.5 text-[13px] font-medium text-[#6B5563]"
          >
            <input
              id="customer-remember"
              name="remember"
              type="checkbox"
              checked={remember}
              onChange={(event) => setRemember(event.target.checked)}
              className="h-4 w-4 cursor-pointer rounded border-[#D8C4BA] accent-[#7C5067] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5067] focus-visible:ring-offset-2"
            />
            Keep me signed in
          </label>
          <span className="text-[11px] font-medium text-[#8A6B79]">Demo only</span>
        </div>

        <Button
          type="submit"
          disabled={isSubmitting}
          className="h-[52px] w-full rounded-xl bg-[#7C5067] text-[15px] font-semibold text-white shadow-[0_14px_26px_-14px_rgba(124,80,103,0.85)] hover:bg-[#6B4358] focus-visible:ring-[#7C5067] focus-visible:ring-offset-[#FFFDFB] disabled:opacity-70"
        >
          {isSubmitting ? (
            <>
              <i
                className="bi bi-arrow-repeat animate-spin text-base leading-none motion-reduce:animate-none"
                aria-hidden="true"
              />
              <span>Signing in…</span>
            </>
          ) : (
            <>
              <span>Sign in</span>
              <i className="bi bi-arrow-right text-base leading-none" aria-hidden="true" />
            </>
          )}
        </Button>
      </form>

      <div className="my-5 flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.18em] text-[#8A6B79]">
        <span aria-hidden="true" className="h-px flex-1 bg-[#EFE1D9]" />
        <span>Demo access</span>
        <span aria-hidden="true" className="h-px flex-1 bg-[#EFE1D9]" />
      </div>

      <div className="rounded-2xl border border-[#F1D9A2] bg-[#FFF4DC] p-3.5">
        <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-3 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F8DEA4] text-sm font-bold text-[#5C3A4C]">
            A
          </span>
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#8A6A2E]">
              Demo account
            </p>
            <p className="mt-1 break-all font-mono text-[12px] leading-relaxed text-[#5E4620]">
              {DEMO_EMAIL}
            </p>
            <p className="break-all font-mono text-[12px] leading-relaxed text-[#5E4620]">
              {DEMO_PASSWORD}
            </p>
          </div>
          <button
            type="button"
            onClick={fillDemoCredentials}
            className="col-span-2 inline-flex min-h-[44px] w-full items-center justify-center rounded-lg border border-[#E7C67F] bg-[#FFFDFB] px-3 text-[11px] font-semibold text-[#6B4A1E] transition-colors hover:bg-[#FFF9EE] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5067] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FFF4DC] sm:col-span-1 sm:w-auto"
          >
            Use demo
          </button>
        </div>
        {demoFilled ? (
          <p
            role="status"
            className="mt-2.5 flex items-center gap-1.5 border-t border-[#EED9A8] pt-2.5 text-[11px] font-medium text-[#7A5A1F]"
          >
            <i className="bi bi-check2-circle leading-none" aria-hidden="true" />
            Credentials filled — press Sign in to continue.
          </p>
        ) : null}
      </div>

      <p className="mt-5 text-center text-[11px] leading-relaxed text-[#8A6B79]">
        By signing in you agree to the ServisRoda demo terms. No real account is created.
      </p>
    </div>
  );
}
