"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { openBillingPortal, startCheckout } from "./actions";

export default function BillingControls({
  plan,
  canManage,
}: {
  plan: "free" | "pro";
  canManage: boolean;
}) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function openBilling() {
    setBusy(true);
    setError("");
    try {
      const result = canManage ? await openBillingPortal() : await startCheckout();
      if (!result.ok) throw new Error(result.error);
      window.location.assign(result.url);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not open billing.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Button onClick={() => void openBilling()} disabled={busy} className="mt-5">
        {busy
          ? "Opening…"
          : canManage
            ? "Manage subscription"
            : plan === "free"
              ? "Continue to checkout"
              : "Manage billing"}
      </Button>
      {error && (
        <p role="alert" className="mt-3 text-sm text-danger">
          {error}
        </p>
      )}
    </>
  );
}
