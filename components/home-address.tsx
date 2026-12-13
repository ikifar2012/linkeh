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
    <div className="home-address mx-auto mt-8 w-full max-w-lg lg:ml-0">
      <form
        action="/signup"
        method="get"
        noValidate
        onSubmit={validateAddress}
        className="home-address-form flex w-full flex-col gap-2 rounded-3xl border border-line bg-surface p-2 sm:flex-row sm:items-center sm:rounded-full"
      >
        <label className="sr-only" htmlFor="username">
          Choose your username on linkeh.ca
        </label>
        <div className="flex min-w-0 flex-1 items-center gap-1 pr-3">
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
            className="min-w-0 flex-1 !border-0 !bg-transparent !pl-4 !pr-0 py-3 text-right text-base text-ink outline-none placeholder:text-muted-foreground focus:!shadow-none"
          />
          <span
            className="home-address-suffix shrink-0 text-base tracking-tight text-muted-foreground"
            aria-hidden="true"
          >
            .linkeh.ca
          </span>
        </div>
        <Button
          type="submit"
          className="home-address-button min-h-12! w-full rounded-2xl! px-6! whitespace-nowrap font-semibold! sm:w-auto sm:rounded-full!"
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
