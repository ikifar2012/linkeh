"use client";

import { useRef, useState, type FormEvent } from "react";
import { validateUsername } from "@/lib/username";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function HomeAddress() {
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  function validateAddress(event: FormEvent<HTMLFormElement>) {
    const result = validateUsername(name);
    if (!result.ok) {
      event.preventDefault();
      setError(result.error);
      inputRef.current?.focus();
    }
  }
  return (
    <div className="home-address mt-12 w-full max-w-lg">
      <div
        className="flex min-w-0 items-baseline justify-center whitespace-nowrap text-[clamp(1.8rem,6vw,4.5rem)] font-medium tracking-[-.065em]"
        style={
          name
            ? {
                fontSize: `clamp(0.9rem, ${Math.min(6, 75 / (name.length + 10))}vw, ${Math.min(4.5, 55 / (name.length + 10))}rem)`,
              }
            : undefined
        }
        aria-label="Your Linkeh address"
      >
        {name ? (
          <span className="text-ink">{name.toLowerCase()}</span>
        ) : (
          <span className="name-cycle" aria-hidden="true">
            <span>maya</span>
            <span>alex</span>
            <span>jules</span>
            <span>you</span>
          </span>
        )}
        <span className="home-address-suffix text-muted-foreground">.linkeh.ca</span>
      </div>
      <form
        action="/signup"
        method="get"
        noValidate
        onSubmit={validateAddress}
        className="home-address-form mt-9 flex w-full flex-col gap-2 rounded-3xl border border-line bg-surface p-2 sm:flex-row sm:rounded-full"
      >
        <label className="sr-only" htmlFor="username">
          Choose your username
        </label>
        <Input
          id="username"
          ref={inputRef}
          name="username"
          required
          minLength={3}
          maxLength={30}
          pattern="[A-Za-z0-9]([A-Za-z0-9-]*[A-Za-z0-9])?"
          placeholder="yourname"
          autoComplete="off"
          data-lpignore="true"
          data-form-type="other"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            if (error) setError("");
          }}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "username-error" : "username-hint"}
          className="min-w-0 flex-1 !border-0 !bg-transparent px-5 py-3 text-base text-ink outline-none placeholder:text-muted-foreground focus:!shadow-none"
        />
        <Button
          type="submit"
          className="home-address-button rounded-full bg-accent px-6 py-3.5 text-sm font-semibold text-accent-contrast"
        >
          Get started{" "}
          <span aria-hidden="true" className="home-address-arrow">
            ↗
          </span>
        </Button>
      </form>
      {error ? (
        <p id="username-error" role="alert" className="mt-3 text-sm text-danger">
          {error}
        </p>
      ) : (
        <p id="username-hint" className="mt-3 text-xs text-muted-foreground">
          We’ll check if it’s available when you create your page.
        </p>
      )}
    </div>
  );
}
