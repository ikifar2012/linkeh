"use client";
import { useEffect, useState } from "react";
import ChartNoAxesCombined from "lucide-react/icons/chart-no-axes-combined";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { analyticsPrivacySetting, clearAnalyticsData, setAnalyticsPrivacy } from "./actions";

export function AnalyticsPrivacy() {
  const [setting, setSetting] = useState<{ enabled: boolean; username: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    void analyticsPrivacySetting()
      .then(setSetting)
      .catch(() => setError("Couldn’t load analytics settings."));
  }, []);
  async function toggle(enabled: boolean) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await setAnalyticsPrivacy(enabled);
      if (!result.ok) throw new Error();
      setSetting((current) => current && { ...current, enabled });
      setMessage(
        enabled ? "Analytics enabled for this page." : "Analytics disabled for this page.",
      );
    } catch {
      setError("Couldn’t update analytics settings.");
    } finally {
      setBusy(false);
    }
  }
  async function clear() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await clearAnalyticsData();
      if (!result.ok) throw new Error();
      setMessage("Analytics data cleared for this page.");
    } catch {
      setError("Couldn’t clear analytics data.");
    } finally {
      setBusy(false);
    }
  }
  if (!setting && !error) return null;
  return (
    <section className="mt-4 rounded-2xl border border-line bg-surface p-5 sm:p-6">
      <div className="flex items-center gap-3">
        <span className="flex size-10 items-center justify-center rounded-xl bg-surface-raised text-ink">
          <ChartNoAxesCombined size={19} aria-hidden="true" />
        </span>
        <h3 className="font-medium">Analytics privacy</h3>
      </div>
      {setting && (
        <>
          <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
            Choose whether to collect page visits and short-link clicks for {setting.username}.
            Turning this off stops new collection; existing counts remain until cleared.
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
            <label htmlFor="analytics-enabled" className="text-sm font-medium">
              Collect analytics for this page
            </label>
            <Switch
              id="analytics-enabled"
              checked={setting.enabled}
              disabled={busy}
              onCheckedChange={(checked) => void toggle(checked)}
            />
          </div>
          <Button
            variant="destructive-ghost"
            className="mt-3"
            disabled={busy}
            onClick={() => setConfirm(true)}
          >
            Clear this page’s analytics
          </Button>
        </>
      )}
      {message && (
        <p role="status" className="mt-3 text-sm">
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm text-danger">
          {error}
        </p>
      )}
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title="Clear analytics?"
        description="This permanently removes this page’s visit and click history, including its short-link counts."
        actionLabel="Clear analytics"
        disabled={busy}
        onConfirm={() => {
          setConfirm(false);
          void clear();
        }}
      />
    </section>
  );
}
