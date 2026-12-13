"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { BrandMark } from "@/components/brand-mark";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CheckIcon, type CheckIconHandle } from "@/components/ui/check";
import { KeyIcon } from "@/components/animated-icons/key";
import { MailCheckIcon } from "@/components/animated-icons/mail-check";
import { ShieldCheckIcon } from "@/components/animated-icons/shield-check";
import { FingerprintIcon } from "@/components/animated-icons/fingerprint";
import { UserIcon } from "@/components/animated-icons/user";
import { authClient } from "@/lib/client/auth";
import { beginSignup, confirmSignup } from "./actions";

const steps = ["Your name", "Email", "Passkey", "Verify", "Finish"];
const symbols = [UserIcon, ShieldCheckIcon, KeyIcon, MailCheckIcon, FingerprintIcon, CheckIcon];
function SetupSymbol({ step, keyboard }: { step: number; keyboard: boolean }) {
  const icon = useRef<CheckIconHandle>(null);
  const Icon = symbols[step];
  useEffect(() => {
    if (keyboard || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const frame = requestAnimationFrame(() => icon.current?.startAnimation());
    return () => cancelAnimationFrame(frame);
  }, [step, keyboard]);
  return (
    <div className="setup-emblem mx-auto" aria-hidden="true">
      <Icon ref={icon} size={44} />
    </div>
  );
}
const empty = { firstName: "", lastName: "", email: "", passkeyName: "" };

export default function SignupForm({
  username,
  privacyAvailable,
  recoveryAvailable,
}: {
  username: string;
  privacyAvailable: boolean;
  recoveryAvailable: boolean;
}) {
  const [details, setDetails] = useState(empty);
  const [step, setStep] = useState(0);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [verifiedId, setVerifiedId] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const [keyboard, setKeyboard] = useState(false);
  const keyboardInput = useRef(false);
  const first = details.firstName.trim();
  const path = username
    ? `/dashboard/profile?username=${encodeURIComponent(username)}`
    : "/dashboard/profile";
  const titles = [
    "Hello.",
    `Welcome, ${first}.`,
    "Name your passkey.",
    "Check your inbox.",
    "Ready when you are.",
    "You’re all set.",
  ];
  const descriptions = [
    "Let’s set up your Linkeh account. You’ll choose a public display name later.",
    "Verify an email you can access if you ever lose your passkey.",
    "Choose a label you’ll recognize in Settings. You can use a device name or a password manager.",
    `We sent an eight-digit code to ${details.email}. It expires in 15 minutes.`,
    "Your device will ask you to confirm with your fingerprint, face, PIN or security key.",
    "Your passkey is saved. Next, choose how your page looks to visitors.",
  ];
  useEffect(() => {
    if (!cooldown) return;
    const timer = window.setTimeout(() => setCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);
  useEffect(() => {
    if (!step) return;
    const field = window.document.querySelector<HTMLInputElement>("[data-setup-step] input");
    if (field && window.matchMedia("(pointer:fine)").matches) field.focus({ preventScroll: true });
    else heading.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [step]);
  function go(next: number) {
    setKeyboard(keyboardInput.current);
    setError("");
    setStep(next);
  }
  async function send() {
    setBusy(true);
    setError("");
    try {
      const result = await beginSignup(details);
      if (result.error) {
        setError(result.error);
        return;
      }
      setCode("");
      setCooldown(60);
      go(3);
    } catch {
      setError("We couldn’t send your code. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !recoveryAvailable) return;
    setError("");
    if (step === 0) {
      if (!first || !details.lastName.trim()) return setError("Enter your first and last name.");
      go(1);
      return;
    }
    if (step === 1) {
      setDetails({ ...details, email: details.email.trim().toLowerCase() });
      go(2);
      return;
    }
    if (step === 2) {
      if (!details.passkeyName.trim()) return setError("Give this passkey a name.");
      await send();
      return;
    }
    setBusy(true);
    try {
      if (step === 3) {
        const result = await confirmSignup(code);
        if (!result.details) {
          setError(result.error);
          return;
        }
        setCooldown(0);
        setVerifiedId(result.id);
        setDetails(result.details);
        setCode("");
        go(4);
      } else if (step === 4) {
        const result = await authClient.passkey.addPasskey({
          context: `linkeh-signup:${verifiedId}`,
          createSession: true,
        });
        if (result.error) {
          setError(result.error.message || "Passkey setup was cancelled. Try again.");
          return;
        }
        go(5);
      }
    } catch {
      setError(
        step === 3
          ? "Couldn’t confirm your email. Please try again."
          : "Couldn’t finish passkey setup. Try again or restart verification.",
      );
    } finally {
      setBusy(false);
    }
  }
  function field(
    key: keyof typeof empty,
    label: string,
    placeholder: string,
    autocomplete: string,
  ) {
    return (
      <label className="setup-field">
        <span>{label}</span>
        <Input
          name={key}
          autoCapitalize={key === "email" ? "none" : "words"}
          spellCheck={false}
          required
          type={key === "email" ? "email" : "text"}
          autoComplete={autocomplete}
          maxLength={key === "email" ? 254 : 80}
          value={details[key]}
          placeholder={placeholder}
          onChange={(event) => setDetails({ ...details, [key]: event.target.value })}
        />
      </label>
    );
  }
  return (
    <main
      className="setup-stage studio-shell"
      data-phase={step}
      onPointerDown={() => {
        keyboardInput.current = false;
      }}
      onKeyDown={() => {
        keyboardInput.current = true;
      }}
    >
      <header className="flex w-full items-center justify-between gap-2 px-5 py-4 sm:px-10 sm:py-6">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-2 text-xl font-semibold tracking-tight"
        >
          <BrandMark />
          linkeh.
        </Link>
        {step < 5 && (
          <Link
            className="inline-flex min-h-11 items-center rounded-full border border-line bg-surface/60 px-5 text-sm hover:bg-surface"
            href={`/login?next=${encodeURIComponent(path)}`}
          >
            Sign in
          </Link>
        )}
      </header>
      <div className="grid w-full flex-1 place-items-center px-5 py-4 sm:py-8">
        <div className="w-full min-w-0 max-w-[26rem]">
          <SetupSymbol key={`icon-${step}`} step={step} keyboard={keyboard} />
          <div key={step} data-setup-step className={keyboard ? "" : "setup-enter"}>
            <h1
              tabIndex={-1}
              ref={heading}
              className="mt-6 text-center text-[clamp(2.15rem,6vw,3.3rem)] leading-[1.07] font-semibold tracking-[-.055em] text-balance outline-none [overflow-wrap:anywhere]"
            >
              {titles[step]}
            </h1>
            <p className="mt-4 text-center text-sm leading-6 text-pretty text-muted-foreground [overflow-wrap:anywhere] sm:text-base">
              {descriptions[step]}
            </p>
            {!step && username && (
              <p className="mt-2 break-all text-center text-sm text-accent">
                Preferred address · {username}.linkeh.ca
              </p>
            )}
            {step === 5 ? (
              <Button
                className="mt-8 w-full !rounded-full"
                onClick={() => window.location.assign(path)}
              >
                Set up my page
              </Button>
            ) : (
              <form className="mt-7" onSubmit={submit}>
                <fieldset className="grid min-w-0 gap-3" disabled={busy}>
                  {step === 0 && (
                    <>
                      {field("firstName", "First name", "Alex", "given-name")}
                      {field("lastName", "Last name", "Morgan", "family-name")}
                    </>
                  )}
                  {step === 1 && field("email", "Recovery email", "you@example.com", "email")}
                  {step === 2 && (
                    <>
                      {field("passkeyName", "Passkey name", "e.g. My MacBook", "off")}
                      <p className="text-xs leading-5 text-muted-foreground">
                        We’ll email a code to{" "}
                        <span className="break-all text-ink">{details.email}</span> before you
                        create your passkey.
                      </p>
                    </>
                  )}
                  {step === 3 && (
                    <>
                      <label className="setup-field setup-code">
                        <span>Verification code</span>
                        <Input
                          className="!font-mono !text-xl tracking-[.24em]"
                          required
                          pattern="[0-9]{8}"
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          placeholder="••••••••"
                          value={code}
                          onChange={(event) =>
                            setCode(event.target.value.replace(/\D/g, "").slice(0, 8))
                          }
                        />
                      </label>
                      <button
                        type="button"
                        className="min-h-11 text-sm text-accent disabled:text-muted-foreground"
                        disabled={cooldown > 0}
                        onClick={() => void send()}
                      >
                        {cooldown ? `Resend in ${cooldown}s` : "Send a new code"}
                      </button>
                    </>
                  )}
                  {step === 4 && (
                    <div className="grid gap-1 rounded-2xl border border-line bg-surface/80 p-4 text-sm [overflow-wrap:anywhere]">
                      <strong>{details.passkeyName}</strong>
                      <span className="flex items-center gap-2 text-muted-foreground">
                        <CheckIcon size={16} className="shrink-0 text-success" aria-hidden="true" />
                        {details.email}
                      </span>
                    </div>
                  )}
                  {error && (
                    <div
                      role="alert"
                      className="text-sm leading-6 text-danger [overflow-wrap:anywhere]"
                    >
                      {error}{" "}
                      {step >= 3 && (
                        <Link className="underline" href="/recovery">
                          Recover account
                        </Link>
                      )}
                    </div>
                  )}
                  {!recoveryAvailable && (
                    <p role="status" className="text-sm text-muted-foreground">
                      Email verification is temporarily unavailable. Please return later.
                    </p>
                  )}
                  <Button
                    type="submit"
                    disabled={!recoveryAvailable || busy}
                    className="mt-1 w-full !rounded-full !min-h-12"
                  >
                    {busy
                      ? step === 4
                        ? "Waiting for your device…"
                        : step === 3
                          ? "Checking…"
                          : "Sending…"
                      : [
                          "Continue",
                          "Continue",
                          "Send verification code",
                          "Verify email",
                          "Create passkey",
                        ][step]}
                  </Button>
                  {step > 0 && (
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => {
                        setCode("");
                        go(step === 4 ? 2 : step - 1);
                      }}
                    >
                      {step === 4 ? "Edit and verify again" : "Back"}
                    </Button>
                  )}
                </fieldset>
              </form>
            )}
          </div>
        </div>
      </div>
      <footer className="grid justify-items-center gap-3 px-5 pb-8 text-xs text-muted-foreground">
        <div
          role="progressbar"
          aria-label="Account setup"
          aria-valuemin={1}
          aria-valuemax={5}
          aria-valuenow={Math.min(5, step + 1)}
          aria-valuetext={steps[step] ?? "Complete"}
          className="flex gap-2"
        >
          {steps.map((label, index) => (
            <span
              key={label}
              className="setup-dot"
              data-current={index === step}
              data-done={index < step}
            />
          ))}
        </div>
        {privacyAvailable && (
          <Link className="inline-flex min-h-11 items-center hover:underline" href="/privacy">
            Privacy notice
          </Link>
        )}
      </footer>
    </main>
  );
}
