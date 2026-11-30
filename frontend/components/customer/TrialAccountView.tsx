"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils/cn";
import {
  DEMO_PREVIEW_PROFILE,
  SAMPLE_VEHICLE_TOKENS,
  resolveVehicleToken,
  type PreviewProfileInput,
  type PreviewSessionProfile,
} from "@/components/customer/trial-data";

const EYEBROW_CLASS =
  "text-[10px] font-bold uppercase tracking-[0.2em] text-[#7C5067]";
const LABEL_CLASS = "block text-[12px] font-semibold text-[#4A3240]";
const HELPER_CLASS = "mt-1.5 text-[12px] leading-relaxed text-[#7E6270]";
const ERROR_CLASS =
  "mt-1.5 flex items-start gap-1.5 text-[11px] font-medium leading-relaxed text-[#B3261E]";
const INPUT_CLASS =
  "h-[50px] rounded-xl border-[#E7D8D0] bg-white pl-4 pr-4 text-[14px] text-[#2B1B24] placeholder:text-[#8A6B79] focus-visible:ring-[#7C5067] focus-visible:ring-offset-white";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_PATTERN = /^[+()\d\s-]+$/;

type AccountStatus = "idle" | "submitting" | "demo-submitting" | "success";

interface AccountErrors {
  name?: string;
  email?: string;
  phone?: string;
  vehicleToken?: string;
}

function validateAccount(values: {
  name: string;
  email: string;
  phone: string;
  tokenStatus: "empty" | "resolved" | "unrecognized";
}): AccountErrors {
  const errors: AccountErrors = {};
  const name = values.name.trim();
  const email = values.email.trim();
  const phone = values.phone.trim();

  if (name.length < 2) {
    errors.name = "Enter your name.";
  }

  if (!email) {
    errors.email = "Enter your email address.";
  } else if (!EMAIL_PATTERN.test(email)) {
    errors.email = "Enter a valid email address.";
  }

  const digits = phone.replace(/\D/g, "");

  if (!phone) {
    errors.phone = "Enter your phone number.";
  } else if (!PHONE_PATTERN.test(phone)) {
    errors.phone = "Use digits, spaces, +, -, or parentheses only.";
  } else if (digits.length < 7 || digits.length > 15) {
    errors.phone = "Enter a phone number with 7–15 digits, including the country code.";
  }

  if (values.tokenStatus === "unrecognized") {
    errors.vehicleToken =
      "Enter a recognized vehicle token (e.g. SR-CIVIC-19) or leave this field blank.";
  }

  return errors;
}

interface TrialAccountViewProps {
  existingPreview?: PreviewSessionProfile | null;
  onPreviewCreated: (profile: PreviewProfileInput) => void;
  onContinue: () => void;
}

export function TrialAccountView({
  existingPreview,
  onPreviewCreated,
  onContinue,
}: TrialAccountViewProps) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [vehicleToken, setVehicleToken] = useState("");
  const [errors, setErrors] = useState<AccountErrors>({});
  const [status, setStatus] = useState<AccountStatus>("idle");

  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const tokenRef = useRef<HTMLInputElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const isBusy = status !== "idle";
  const tokenResolution = resolveVehicleToken(vehicleToken);

  const clearError = (field: keyof AccountErrors) => {
    setErrors((previous) => {
      if (!previous[field]) return previous;
      const next = { ...previous };
      delete next[field];
      return next;
    });
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isBusy) return;

    const nextErrors = validateAccount({
      name,
      email,
      phone,
      tokenStatus: tokenResolution.status,
    });
    setErrors(nextErrors);

    if (nextErrors.name || nextErrors.email || nextErrors.phone || nextErrors.vehicleToken) {
      if (nextErrors.name) {
        nameRef.current?.focus();
      } else if (nextErrors.email) {
        emailRef.current?.focus();
      } else if (nextErrors.phone) {
        phoneRef.current?.focus();
      } else {
        tokenRef.current?.focus();
      }
      return;
    }

    const profile: PreviewProfileInput = {
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
      vehicleToken: tokenResolution.normalizedToken,
      vehicle: tokenResolution.vehicle,
    };

    setStatus("submitting");

    timerRef.current = setTimeout(() => {
      setStatus("success");
      timerRef.current = null;
      onPreviewCreated(profile);
    }, 600);
  };

  const handleUseDemoPreview = () => {
    if (isBusy) return;

    setName(DEMO_PREVIEW_PROFILE.name);
    setEmail(DEMO_PREVIEW_PROFILE.email);
    setPhone(DEMO_PREVIEW_PROFILE.phone);
    setVehicleToken(DEMO_PREVIEW_PROFILE.vehicleToken ?? "");
    setErrors({});
    setStatus("demo-submitting");

    timerRef.current = setTimeout(() => {
      setStatus("success");
      timerRef.current = null;
      onPreviewCreated(DEMO_PREVIEW_PROFILE);
    }, 450);
  };

  return (
    <div>
      <header>
        <h2 className="text-[28px] font-extrabold tracking-[-0.025em] text-[#2B1B24] sm:text-[32px]">
          Account options
        </h2>
        <p className="mt-2 max-w-[780px] text-[13px] leading-relaxed text-[#6F5A66] sm:text-sm">
          Preview the full ServisRoda experience without a password.
        </p>
      </header>

      <section
        aria-labelledby="demo-preview-account-title"
        className="mt-6 rounded-2xl border border-[#F1D9A2] bg-[#FFF4DC] p-4 shadow-[0_10px_24px_-20px_rgba(74,38,55,0.35)] sm:p-5"
      >
        <div className="flex flex-col gap-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <span
              aria-hidden="true"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F8DEA4] text-[14px] font-extrabold text-[#3A2431]"
            >
              A
            </span>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#8A6A2E]">
                Instant demo access
              </p>
              <h3
                id="demo-preview-account-title"
                className="mt-0.5 text-[15px] font-extrabold tracking-[-0.015em] text-[#2B1B24]"
              >
                Try a ready-made demo preview account
              </h3>
              <p className="mt-0.5 text-[12px] leading-relaxed text-[#5E4620]">
                {DEMO_PREVIEW_PROFILE.name} · {DEMO_PREVIEW_PROFILE.email} ·{" "}
                {DEMO_PREVIEW_PROFILE.vehicle?.label} ({DEMO_PREVIEW_PROFILE.vehicleToken})
              </p>
            </div>
          </div>

          <Button
            type="button"
            disabled={isBusy}
            onClick={handleUseDemoPreview}
            className="h-[46px] shrink-0 rounded-xl border border-[#E7C67F] bg-[#FFFDFB] px-4 text-[13px] font-bold text-[#3A2431] shadow-sm hover:bg-[#FFF9EE] focus-visible:ring-[#7C5067] focus-visible:ring-offset-[#FFF4DC] disabled:opacity-90"
          >
            {status === "demo-submitting" ? (
              <>
                <i
                  className="bi bi-arrow-repeat animate-spin text-base leading-none motion-reduce:animate-none"
                  aria-hidden="true"
                />
                <span>Opening demo preview…</span>
              </>
            ) : (
              <>
                <i className="bi bi-stars text-sm leading-none text-[#7C5067]" aria-hidden="true" />
                <span>Use demo preview account</span>
              </>
            )}
          </Button>
        </div>
      </section>

      <div className="mt-6 grid gap-5 lg:grid-cols-2 lg:gap-4">
        <section
          aria-labelledby="account-preview-title"
          className="rounded-2xl border border-[#EFE4DD] bg-white p-6 shadow-[0_10px_30px_-26px_rgba(74,38,55,0.4)] sm:p-8"
        >
          <p className={EYEBROW_CLASS}>Create account preview</p>
          <h3
            id="account-preview-title"
            className="mt-2 text-[20px] font-extrabold tracking-[-0.02em] text-[#2B1B24]"
          >
            Tell us who you are
          </h3>

          <form className="mt-6 space-y-4" onSubmit={handleSubmit} noValidate>
            <div>
              <label htmlFor="trial-name" className={LABEL_CLASS}>
                Name
              </label>
              <Input
                ref={nameRef}
                id="trial-name"
                name="name"
                type="text"
                autoComplete="name"
                placeholder="e.g. Alex Morgan"
                value={name}
                onChange={(event) => {
                  setName(event.target.value);
                  clearError("name");
                }}
                hasError={Boolean(errors.name)}
                aria-describedby={errors.name ? "trial-name-error" : undefined}
                className={cn(INPUT_CLASS, "mt-2")}
              />
              {errors.name ? (
                <p id="trial-name-error" role="alert" className={ERROR_CLASS}>
                  <i className="bi bi-exclamation-circle mt-px leading-none" aria-hidden="true" />
                  <span>{errors.name}</span>
                </p>
              ) : null}
            </div>

            <div>
              <label htmlFor="trial-email" className={LABEL_CLASS}>
                Email
              </label>
              <Input
                ref={emailRef}
                id="trial-email"
                name="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="you@example.com"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  clearError("email");
                }}
                hasError={Boolean(errors.email)}
                aria-describedby={errors.email ? "trial-email-error" : undefined}
                className={cn(INPUT_CLASS, "mt-2")}
              />
              {errors.email ? (
                <p id="trial-email-error" role="alert" className={ERROR_CLASS}>
                  <i className="bi bi-exclamation-circle mt-px leading-none" aria-hidden="true" />
                  <span>{errors.email}</span>
                </p>
              ) : null}
            </div>

            <div>
              <label htmlFor="trial-phone" className={LABEL_CLASS}>
                Phone number
              </label>
              <Input
                ref={phoneRef}
                id="trial-phone"
                name="phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="e.g. +1 555 123 4567"
                value={phone}
                onChange={(event) => {
                  setPhone(event.target.value);
                  clearError("phone");
                }}
                hasError={Boolean(errors.phone)}
                aria-describedby={
                  errors.phone ? "trial-phone-helper trial-phone-error" : "trial-phone-helper"
                }
                className={cn(INPUT_CLASS, "mt-2")}
              />
              <p id="trial-phone-helper" className={HELPER_CLASS}>
                Include your country code if needed (7–15 digits).
              </p>
              {errors.phone ? (
                <p id="trial-phone-error" role="alert" className={ERROR_CLASS}>
                  <i className="bi bi-exclamation-circle mt-px leading-none" aria-hidden="true" />
                  <span>{errors.phone}</span>
                </p>
              ) : null}
            </div>

            <div>
              <label htmlFor="trial-vehicle-token" className={LABEL_CLASS}>
                Vehicle token <span className="font-normal text-[#7E6270]">(optional)</span>
              </label>
              <Input
                ref={tokenRef}
                id="trial-vehicle-token"
                name="vehicle-token"
                type="text"
                autoComplete="off"
                spellCheck={false}
                placeholder="e.g. SR-CIVIC-19 or demo-token-antre-001"
                value={vehicleToken}
                onChange={(event) => {
                  setVehicleToken(event.target.value);
                  clearError("vehicleToken");
                }}
                hasError={Boolean(errors.vehicleToken)}
                aria-describedby={
                  errors.vehicleToken
                    ? "trial-vehicle-token-helper trial-vehicle-token-status trial-vehicle-token-error"
                    : "trial-vehicle-token-helper trial-vehicle-token-status"
                }
                className={cn(INPUT_CLASS, "mt-2")}
              />
              <p id="trial-vehicle-token-helper" className={HELPER_CLASS}>
                Enter a vehicle token to link vehicle details to this preview. Leave blank to
                preview without vehicle data. A token is not identity verification.
              </p>

              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-medium text-[#7E6270]">Sample tokens:</span>
                {SAMPLE_VEHICLE_TOKENS.map((sample) => {
                  const isSelected =
                    tokenResolution.status === "resolved" &&
                    tokenResolution.normalizedToken === sample.token;

                  return (
                    <button
                      key={sample.token}
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        setVehicleToken(sample.token);
                        clearError("vehicleToken");
                      }}
                      className={cn(
                        "inline-flex items-center rounded-lg border px-2 py-1 font-mono text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5067]",
                        isSelected
                          ? "border-[#7C5067] bg-[#F5D3DF] text-[#2B1B24]"
                          : "border-[#E7D8D0] bg-[#FFF9F5] text-[#5E4653] hover:bg-[#F5EDE9]"
                      )}
                    >
                      {sample.token}
                    </button>
                  );
                })}
                {vehicleToken ? (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => {
                      setVehicleToken("");
                      clearError("vehicleToken");
                    }}
                    className="inline-flex items-center rounded-lg px-2 py-1 text-[11px] font-semibold text-[#7C5067] underline underline-offset-2 hover:text-[#5E3A4D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5067]"
                  >
                    Clear
                  </button>
                ) : null}
              </div>

              <div id="trial-vehicle-token-status" aria-live="polite" className="mt-2.5">
                {tokenResolution.status === "empty" ? (
                  <p className="text-[12px] font-medium leading-relaxed text-[#5E4653]">
                    No token entered — your preview will have no vehicle data.
                  </p>
                ) : tokenResolution.status === "resolved" ? (
                  <div className="rounded-xl border border-[#CBE3D2] bg-[#F1F8F3] p-3">
                    <div className="flex items-start gap-2">
                      <i
                        className="bi bi-check-circle-fill mt-0.5 text-sm leading-none text-[#2F7A4C]"
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <p className="text-[12px] font-bold text-[#245B39]">
                          Vehicle matched · {tokenResolution.vehicle.label}
                        </p>
                        <p className="mt-0.5 text-[11px] leading-relaxed text-[#3D7052]">
                          {tokenResolution.vehicle.plate} · {tokenResolution.vehicle.vehicleType} ·{" "}
                          {tokenResolution.vehicle.fuelType} · Preferred:{" "}
                          {tokenResolution.vehicle.preferredService}
                        </p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl border border-[#F1D9A2] bg-[#FFF4DC] p-3">
                    <p className="text-[12px] font-semibold text-[#6B4A1E]">
                      Token &ldquo;{tokenResolution.normalizedToken}&rdquo; was not recognized.
                    </p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-[#7A5A1F]">
                      Pick a sample token above or clear the field to preview without vehicle data.
                    </p>
                  </div>
                )}
              </div>

              {errors.vehicleToken ? (
                <p id="trial-vehicle-token-error" role="alert" className={ERROR_CLASS}>
                  <i className="bi bi-exclamation-circle mt-px leading-none" aria-hidden="true" />
                  <span>{errors.vehicleToken}</span>
                </p>
              ) : null}
            </div>

            {status === "success" ? (
              <span role="status" className="sr-only">
                Preview created. Opening your portal.
              </span>
            ) : null}

            <Button
              type="submit"
              disabled={isBusy}
              className="h-[50px] rounded-lg bg-[#F6C8A5] px-5 text-[13px] font-bold text-[#3A2431] shadow-sm hover:bg-[#F2B990] focus-visible:ring-[#7C5067] focus-visible:ring-offset-white disabled:opacity-90"
            >
              {status === "submitting" ? (
                <>
                  <i
                    className="bi bi-arrow-repeat animate-spin text-base leading-none motion-reduce:animate-none"
                    aria-hidden="true"
                  />
                  <span>Saving preview…</span>
                </>
              ) : status === "success" ? (
                <>
                  <i className="bi bi-check2-circle text-base leading-none" aria-hidden="true" />
                  <span>Preview created</span>
                </>
              ) : (
                <span>Create account preview</span>
              )}
            </Button>
          </form>
        </section>

        <aside
          aria-labelledby="account-returning-title"
          className="flex flex-col self-start rounded-2xl border border-[#F6DEE6] bg-[#FDF1F5] p-6 sm:p-8"
        >
          <p className={EYEBROW_CLASS}>Returning here?</p>
          <h3
            id="account-returning-title"
            className="mt-2 text-[20px] font-extrabold tracking-[-0.02em] text-[#2B1B24]"
          >
            Continue your preview
          </h3>
          <p className="mt-3 text-[13px] leading-relaxed text-[#5E4653]">
            After creating a preview in this open browser session, return to its full-feature view
            here.
          </p>
          {existingPreview ? (
            <div className="mt-4 rounded-xl border border-[#ECCBD8] bg-[#FFFDFB] p-3">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#7C5067]">
                Active browser preview
              </p>
              <p className="mt-1 text-[13px] font-bold text-[#2B1B24]">{existingPreview.name}</p>
              <p className="mt-0.5 text-[11px] text-[#5E4653]">
                {existingPreview.vehicle
                  ? `${existingPreview.vehicle.label} (${existingPreview.vehicleToken})`
                  : "No vehicle linked"}
              </p>
            </div>
          ) : null}
          <button
            type="button"
            onClick={onContinue}
            className="mt-5 inline-flex min-h-[44px] w-fit items-center rounded-lg bg-[#5E3A4D] px-4 text-[13px] font-semibold text-white shadow-sm transition-colors hover:bg-[#4C2E40] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5067] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FDF1F5]"
          >
            Continue to full preview
          </button>
          <p className="mt-4 max-w-[340px] text-[11px] leading-relaxed text-[#7E6270]">
            This is not a secure login. No password or identity verification is available in this
            page.
          </p>
        </aside>
      </div>

<div className="mt-6 rounded-2xl border border-[#EEDFD7] bg-[#FFFDFB] p-4 shadow-[0_10px_24px_-18px_rgba(74,38,55,0.35)]">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#2B1B24]">
              Already have an account?
            </p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-[#766770]">
              Sign in with your full account to view service history, negotiations, and saved bookings.
            </p>
          </div>
          <a
            href="/login"
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#D8C2B8] bg-[#FFF9F5] px-3.5 py-2 text-xs font-bold text-[#2B1B24] transition-colors hover:bg-[#F5E8E2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5067] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FFFDFB]"
          >
            <span>Sign in</span>
            <i className="bi bi-arrow-right text-xs leading-none" aria-hidden="true" />
          </a>
        </div>
      </div>
    </div>
  );
}
