"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils/cn";

const EYEBROW_CLASS =
  "text-[10px] font-bold uppercase tracking-[0.2em] text-[#7C5067]";
const LABEL_CLASS = "block text-[12px] font-semibold text-[#4A3240]";
const INPUT_CLASS =
  "h-[50px] rounded-xl border-[#E7D8D0] bg-white pl-4 pr-4 text-[14px] text-[#2B1B24] placeholder:text-[#8A6B79] focus-visible:ring-[#7C5067] focus-visible:ring-offset-white";
const ERROR_CLASS =
  "mt-1.5 flex items-start gap-1.5 text-[11px] font-medium leading-relaxed text-[#B3261E]";

type VerifyStatus = "idle" | "submitting" | "success";

interface TrialVerifyViewProps {
  onActivated: (code: string) => void;
}

export function TrialVerifyView({ onActivated }: TrialVerifyViewProps) {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<VerifyStatus>("idle");

  const inputRef = useRef<HTMLInputElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const isBusy = status !== "idle";

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isBusy) return;

    const trimmedCode = code.trim();

    if (!trimmedCode) {
      setError("Enter the one-time code from your workshop.");
      inputRef.current?.focus();
      return;
    }

    if (!/^[A-Za-z0-9-]{4,}$/.test(trimmedCode)) {
      setError("Use at least 4 letters or numbers from your code.");
      inputRef.current?.focus();
      return;
    }

    setError(null);
    setStatus("submitting");

    timerRef.current = setTimeout(() => {
      setStatus("success");
      timerRef.current = null;
      onActivated(trimmedCode);
    }, 800);
  };

  return (
    <div>
      <header>
        <h2 className="text-[28px] font-extrabold tracking-[-0.025em] text-[#2B1B24] sm:text-[32px]">
          Start your 24-hour Trial
        </h2>
        <p className="mt-2 max-w-[780px] text-[13px] leading-relaxed text-[#6F5A66] sm:text-sm">
          Scan the workshop QR in another browser, then verify the one-time code provided by the
          offline workshop.
        </p>
      </header>

      <div className="mt-8 grid gap-5 lg:grid-cols-2 lg:gap-4">
        <section
          aria-labelledby="trial-code-title"
          className="rounded-2xl border border-[#EFE4DD] bg-white p-6 shadow-[0_10px_30px_-26px_rgba(74,38,55,0.4)] sm:p-8"
        >
          <p className={EYEBROW_CLASS}>01 · Verify your code</p>
          <h3
            id="trial-code-title"
            className="mt-2 text-[20px] font-extrabold tracking-[-0.02em] text-[#2B1B24]"
          >
            Welcome to ServisRoda
          </h3>

          <form className="mt-6" onSubmit={handleSubmit} noValidate>
            <label htmlFor="trial-code" className={LABEL_CLASS}>
              Workshop Trial code
            </label>
            <Input
              ref={inputRef}
              id="trial-code"
              name="trial-code"
              type="text"
              autoComplete="one-time-code"
              autoCapitalize="characters"
              spellCheck={false}
              placeholder="Enter your one-time code"
              value={code}
              onChange={(event) => {
                setCode(event.target.value);
                if (error) setError(null);
              }}
              hasError={Boolean(error)}
              aria-describedby={error ? "trial-code-error" : undefined}
              className={cn(INPUT_CLASS, "mt-2")}
            />

            {error ? (
              <p id="trial-code-error" role="alert" className={ERROR_CLASS}>
                <i className="bi bi-exclamation-circle mt-px leading-none" aria-hidden="true" />
                <span>{error}</span>
              </p>
            ) : null}

            {status === "success" ? (
              <span role="status" className="sr-only">
                Trial activated. Opening your portal.
              </span>
            ) : null}

            <Button
              type="submit"
              disabled={isBusy}
              className="mt-5 h-[50px] rounded-lg bg-[#F6C8A5] px-5 text-[13px] font-bold text-[#3A2431] shadow-sm hover:bg-[#F2B990] focus-visible:ring-[#7C5067] focus-visible:ring-offset-white disabled:opacity-90"
            >
              {status === "submitting" ? (
                <>
                  <i
                    className="bi bi-arrow-repeat animate-spin text-base leading-none motion-reduce:animate-none"
                    aria-hidden="true"
                  />
                  <span>Activating Trial…</span>
                </>
              ) : status === "success" ? (
                <>
                  <i className="bi bi-check2-circle text-base leading-none" aria-hidden="true" />
                  <span>Trial activated</span>
                </>
              ) : (
                <span>Verify &amp; activate Trial</span>
              )}
            </Button>
          </form>
        </section>

        <aside
          aria-labelledby="trial-included-title"
          className="flex flex-col rounded-2xl border border-[#F6DEE6] bg-[#FDF1F5] p-6 sm:p-8"
        >
          <p className={EYEBROW_CLASS}>What&apos;s included</p>
          <h3
            id="trial-included-title"
            className="mt-2 text-[20px] font-extrabold tracking-[-0.02em] text-[#2B1B24]"
          >
            Explore before you join
          </h3>
          <p className="mt-3 text-[13px] leading-relaxed text-[#5E4653]">
            Browse workshops and send a service booking request for 24 hours. Service history and
            Negotiation are reserved for full accounts.
          </p>
          <span className="mt-6 inline-flex w-fit rounded-full bg-[#FBE4CC] px-3.5 py-1.5 text-[11px] font-semibold text-[#6B4A1E]">
            Trial · 24 hours
          </span>
        </aside>
      </div>

      <p className="mt-8 text-center text-[11px] leading-relaxed text-[#6F5A66]">
        Already have an account?{" "}
        <a
          href="/login"
          className="text-[#7C5067] font-semibold underline underline-offset-4 hover:text-[#5E3A4D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5067]"
        >
          Sign in
        </a>
      </p>
    </div>
  );
}
