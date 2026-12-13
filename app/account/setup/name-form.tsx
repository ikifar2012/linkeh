"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { saveAccountName } from "./actions";

export function NameForm({
  firstName = "",
  lastName = "",
  destination,
}: {
  firstName?: string;
  lastName?: string;
  destination?: string;
}) {
  const [first, setFirst] = useState(firstName);
  const [last, setLast] = useState(lastName);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  async function save() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await saveAccountName({ firstName: first, lastName: last });
      if (!result.ok) setError(result.error);
      else if (destination) window.location.assign(destination);
      else setMessage("Account name saved.");
    } catch {
      setError("Couldn’t save your name. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form
      className="mt-4"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-2 text-sm font-medium">
          First name
          <Input
            name="firstName"
            autoComplete="given-name"
            value={first}
            onChange={(event) => setFirst(event.target.value)}
            maxLength={80}
            required
            disabled={busy}
          />
        </label>
        <label className="grid gap-2 text-sm font-medium">
          Last name
          <Input
            name="lastName"
            autoComplete="family-name"
            value={last}
            onChange={(event) => setLast(event.target.value)}
            maxLength={80}
            required
            disabled={busy}
          />
        </label>
      </div>
      <Button
        type="submit"
        className="mt-5 w-full sm:w-auto"
        disabled={busy || !first.trim() || !last.trim()}
      >
        {busy ? "Saving…" : destination ? "Continue" : "Save name"}
      </Button>
      {error && (
        <p role="alert" className="mt-3 text-sm text-danger">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="mt-3 text-sm text-success">
          {message}
        </p>
      )}
    </form>
  );
}
