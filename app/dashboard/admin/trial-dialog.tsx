"use client";

import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { grantTrial, revokeTrial } from "./actions";

function SubmitButton({ active, revoke = false }: { active: boolean; revoke?: boolean }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant={revoke ? "destructive-ghost" : "primary"} disabled={pending}>
      {pending ? "Please wait…" : revoke ? "Revoke trial" : active ? "Extend trial" : "Grant trial"}
    </Button>
  );
}

export function TrialDialog({
  userId,
  name,
  trialExpiresAt,
  lastActivity,
  context,
}: {
  userId: string;
  name: string;
  trialExpiresAt: number | null;
  lastActivity: string | null;
  context: { q: string; filter: string; page: string };
}) {
  const active = trialExpiresAt !== null;
  const fields = Object.entries({ ...context, userId }).map(([key, value]) => (
    <input key={key} type="hidden" name={key} value={value} />
  ));
  const expiration = active
    ? new Intl.DateTimeFormat("en-CA", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "UTC",
      }).format(new Date(trialExpiresAt))
    : null;
  return (
    <Dialog>
      <DialogTrigger render={<Button type="button" variant="secondary" />}>
        {active ? "Manage trial" : "Grant trial"}
      </DialogTrigger>
      <DialogContent className="max-w-md !overflow-y-auto p-6">
        <DialogTitle className="text-lg font-semibold">
          {active ? "Manage free trial" : "Grant a free trial"}
        </DialogTitle>
        <DialogDescription className="mt-2 break-words text-sm leading-6 text-muted-foreground">
          {name} · {active ? `Active until ${expiration} UTC.` : "No active free trial."}
        </DialogDescription>
        <p className="mt-4 text-sm leading-6 text-muted-foreground">
          {active
            ? "Add days to the current end date. "
            : "Choose how long this account can use paid features. "}
          No payment method is required and the trial ends automatically.
        </p>
        <form action={grantTrial} className="mt-5">
          {fields}
          <label className="grid max-w-40 gap-2 text-sm">
            {active ? "Days to add" : "Trial length (days)"}
            <Input
              name="days"
              type="number"
              min="1"
              max="365"
              step="1"
              defaultValue="14"
              required
            />
          </label>
          <div className="mt-5 flex flex-wrap gap-2">
            <SubmitButton active={active} />
            <DialogClose render={<Button type="button" variant="secondary" />}>Cancel</DialogClose>
          </div>
        </form>
        {active && (
          <form action={revokeTrial} className="mt-5 border-t border-line pt-4">
            {fields}
            <p className="mb-2 text-xs leading-5 text-muted-foreground">
              Revoking ends trial access now. Any paid subscription remains active.
            </p>
            <SubmitButton active revoke />
          </form>
        )}
        {lastActivity && (
          <p className="mt-4 break-words text-xs leading-5 text-muted-foreground">{lastActivity}</p>
        )}
      </DialogContent>
    </Dialog>
  );
}
