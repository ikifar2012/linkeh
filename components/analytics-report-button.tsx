"use client";

import { useState } from "react";
import Download from "lucide-react/icons/download";
import { Button } from "@/components/ui/button";
import type { AnalyticsSummary } from "@/app/dashboard/analytics/actions";
import { analyticsCsv } from "@/lib/profile/analytics-csv";

export function AnalyticsReportButton({ summary }: { summary: AnalyticsSummary }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function download() {
    setBusy(true);
    setError("");
    try {
      const [module, regular, bold] = await Promise.all([
        import("@/lib/profile/analytics-report"),
        fetch("/report-fonts/Inter-Regular.ttf"),
        fetch("/report-fonts/Inter-SemiBold.ttf"),
      ]);
      if (!regular.ok || !bold.ok) throw new Error("Could not load report fonts.");
      const regularBytes = new Uint8Array(await regular.arrayBuffer());
      const boldBytes = new Uint8Array(await bold.arrayBuffer());
      let report = await module.createAnalyticsReport(summary, regularBytes, boldBytes);
      if (report.missingGlyphs) {
        try {
          const fallback = await fetch("/report-fonts/DejaVuSans.ttf");
          const fallbacks: Uint8Array[] = fallback.ok
            ? [new Uint8Array(await fallback.arrayBuffer())]
            : [];
          if (fallbacks.length)
            report = await module.createAnalyticsReport(
              summary,
              regularBytes,
              boldBytes,
              fallbacks,
            );
          if (report.missingGlyphs) {
            const { loadReportFallbackFonts } = await import("@/lib/profile/report-font-fallback");
            fallbacks.push(...(await loadReportFallbackFonts(report.missingCharacters)));
          }
          if (report.missingGlyphs && fallbacks.length)
            report = await module.createAnalyticsReport(
              summary,
              regularBytes,
              boldBytes,
              fallbacks,
            );
        } catch {
          /* The first report remains available with an explicit warning. */
        }
      }
      const blob = new Blob([new Uint8Array(report.bytes)], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `linkeh-${summary.username ?? "creator"}-${summary.range}d-report.pdf`;
      link.click();
      if (report.missingGlyphs)
        setError(
          "The report font could not display some characters; they appear as ?. Check the PDF before sharing.",
        );
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch {
      setError("Couldn’t create the report. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  const exportCsv = () => {
    const url = URL.createObjectURL(
      new Blob([analyticsCsv(summary)], { type: "text/csv;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `linkeh-${summary.username ?? "creator"}-${summary.range}d-analytics.csv`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  };
  return (
    <div className="flex flex-wrap items-start gap-2">
      <Button type="button" onClick={download} disabled={busy || !summary.username}>
        <Download size={16} aria-hidden="true" />
        {busy ? "Preparing PDF…" : "Download brand report"}
      </Button>
      <Button type="button" variant="secondary" onClick={exportCsv} disabled={!summary.username}>
        Export CSV
      </Button>
      {error && (
        <p role="alert" className="mt-2 text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
