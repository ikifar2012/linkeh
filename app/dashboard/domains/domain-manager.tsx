"use client";

import { PaidFeaturePreview } from "@/components/paid-feature-preview";
import { useEffect, useEffectEvent, useState } from "react";
import Link from "next/link";
import ArrowDown from "lucide-react/icons/arrow-down";
import ArrowRight from "lucide-react/icons/arrow-right";
import ArrowUpRight from "lucide-react/icons/arrow-up-right";
import Check from "lucide-react/icons/check";
import Copy from "lucide-react/icons/copy";
import Download from "lucide-react/icons/download";
import Globe2 from "lucide-react/icons/earth";
import Link2 from "lucide-react/icons/link-2";
import ShieldCheck from "lucide-react/icons/shield-check";
import Sparkles from "lucide-react/icons/sparkles";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from "@/components/ui/accordion";
import {
  addCustomDomain,
  connectDomainDns,
  pollCustomDomain,
  refreshCustomDomain,
  removeCustomDomain,
} from "./actions";

type Initial = Awaited<ReturnType<typeof import("./actions").listCustomDomains>>;
type Domain = Extract<Initial, { ok: true }>["domains"][number];
type Details = Extract<Awaited<ReturnType<typeof refreshCustomDomain>>, { ok: true }>["domain"];
type DnsEntry = {
  type: string;
  name: string;
  value: string;
  ttl?: number;
  purpose?: "routing" | "ownership" | "certificate" | "other";
  status?: "pending" | "valid" | "invalid" | "unknown";
};
const setupSteps = [
  {
    id: "ownership",
    title: "Verify ownership",
    description: "Proves you control this domain.",
    purposes: ["ownership", "other"],
  },
  {
    id: "certificate",
    title: "Issue the certificate",
    description:
      "Lets Cloudflare issue HTTPS for your domain. Cloudflare creates these records after step 1, so they can take a minute to appear.",
    purposes: ["certificate"],
  },
  {
    id: "routing",
    title: "Route traffic",
    description: "Sends visitors to your Linkeh page.",
    purposes: ["routing"],
  },
] as const;

function zoneFileText(hostname: string, label: string, records: DnsEntry[]) {
  return [
    `; Linkeh DNS setup for ${hostname}: ${label}`,
    "; Only the records for this step are included. Unrelated records in your DNS zone are not.",
    `$ORIGIN ${hostname}.`,
    "$TTL 300",
    ...records.map((record) => {
      const name = record.name.endsWith(".") ? record.name : `${record.name}.`;
      const value =
        record.type === "TXT"
          ? `"${record.value.replaceAll("\\", "\\\\").replaceAll('"', '\\"')}"`
          : record.type === "CNAME" && !record.value.endsWith(".")
            ? `${record.value}.`
            : record.value;
      return `${name} ${record.ttl ?? 300} IN ${record.type} ${value}`;
    }),
    "",
  ].join("\n");
}

const recordKey = (record: DnsEntry) => `${record.type}|${record.name}|${record.value}`;

function domainDnsRecords(
  domain: Domain,
  cnameTarget: string | null,
  providerRecords: Details["records"] = [],
): DnsEntry[] {
  const records: DnsEntry[] = [
    {
      type: "TXT",
      name: `_linkeh-verification.${domain.hostname}`,
      value: domain.verificationTxt,
      purpose: "ownership",
      status: domain.verified ? "valid" : "pending",
    },
  ];
  if (cnameTarget)
    records.push({
      type: "CNAME",
      name: domain.hostname,
      value: cnameTarget,
      purpose: "routing",
      status: domain.status === "active" ? "valid" : "pending",
    });

  const included = new Set(
    records.map((record) => `${record.type}|${record.name}|${record.value}`),
  );
  for (const record of providerRecords) {
    if (record.type === "CNAME" && record.purpose === "routing" && cnameTarget) continue;
    const key = `${record.type}|${record.name}|${record.value}`;
    if (included.has(key)) continue;
    included.add(key);
    records.push(record);
  }
  return records;
}

function RecordValue({ label, value }: { label: string; value: string }) {
  const [status, setStatus] = useState<"idle" | "copied" | "error">("idle");
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setStatus("copied");
    } catch {
      setStatus("error");
    }
  }
  return (
    <div className="min-w-0 py-3 sm:grid sm:grid-cols-[84px_minmax(0,1fr)_auto] sm:items-center sm:gap-3">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <code className="mt-1 block min-w-0 break-all font-mono text-[13px] leading-5 text-ink sm:mt-0">
        {value}
      </code>
      <Button
        type="button"
        variant="ghost"
        onClick={() => void copy()}
        aria-label={`Copy ${label}: ${value}`}
        className="mt-2 inline-flex min-h-11 items-center gap-1.5 rounded-md px-2 text-xs text-muted-foreground hover:bg-surface-raised hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent sm:mt-0"
      >
        {status === "copied" ? (
          <Check size={14} aria-hidden="true" />
        ) : (
          <Copy size={14} aria-hidden="true" />
        )}
        {status === "copied" ? "Copied" : "Copy"}
      </Button>
      <span
        role="status"
        className={status === "error" ? "text-xs text-danger sm:col-start-2" : "sr-only"}
      >
        {status === "error"
          ? "Couldn’t copy. Select the value to copy it."
          : status === "copied"
            ? `${label} copied.`
            : ""}
      </span>
    </div>
  );
}

function DnsRecord({ type, name, value, status, isNew }: DnsEntry & { isNew?: boolean }) {
  return (
    <div className="overflow-hidden rounded-xl border border-line bg-canvas px-4">
      <div className="flex items-center gap-2 border-b border-line py-3">
        <span className="rounded-md border border-line bg-surface-raised px-2 py-1 font-mono text-xs font-semibold text-ink">
          {type}
        </span>
        <span className="text-xs text-muted-foreground">DNS record</span>
        {isNew && (
          <span className="rounded-md bg-accent px-2 py-1 text-xs font-medium text-accent-contrast">
            New
          </span>
        )}
        {status === "valid" && (
          <span className="ml-auto flex items-center gap-1 text-xs text-success">
            <Check size={13} aria-hidden="true" /> Detected
          </span>
        )}
      </div>
      <div className="divide-y divide-line">
        <RecordValue label="Name" value={name} />
        <RecordValue label={type === "CNAME" ? "Target" : "Value"} value={value} />
      </div>
    </div>
  );
}

function DomainIllustration() {
  return (
    <div
      className="relative overflow-hidden rounded-2xl border border-line bg-canvas p-5 sm:p-6"
      aria-label="Your domain connects visitors to your Linkeh page"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_75%_0%,rgba(255,255,255,0.06),transparent_65%)]"
      />
      <div className="relative flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <div className="grid size-12 shrink-0 place-items-center rounded-2xl border border-line bg-surface-raised text-ink">
            <Globe2 size={24} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink">Your address</p>
            <p className="mt-1 break-all text-xs text-muted-foreground">links.yourname.com</p>
          </div>
        </div>
        <div
          className="flex items-center pl-4 text-muted-foreground sm:min-w-8 sm:flex-1 sm:gap-1 sm:pl-0"
          aria-hidden="true"
        >
          <ArrowDown size={16} className="sm:hidden" />
          <span className="hidden h-px flex-1 bg-current sm:block" />
          <ArrowRight size={16} className="hidden sm:block" />
        </div>
        <div className="flex min-w-0 items-center gap-3">
          <div className="grid size-12 shrink-0 place-items-center rounded-2xl border border-line bg-surface-raised text-ink">
            <Sparkles size={22} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink">Your page</p>
            <p className="mt-1 text-xs text-muted-foreground">Made with Linkeh</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function DomainManager({
  initial,
  setup = false,
}: {
  initial: Initial;
  setup?: boolean;
}) {
  const [state, setState] = useState(initial);
  const [hostname, setHostname] = useState("");
  const [details, setDetails] = useState<Details | null>(
    initial.ok ? initial.initialDetails : null,
  );
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [method, setMethod] = useState<"choose" | "manual" | "auto">(
    initial.ok && initial.domainConnectAvailable ? "choose" : "manual",
  );
  const [autoNotice, setAutoNotice] = useState("");
  const [removeId, setRemoveId] = useState<string | null>(null);
  const [copiedStep, setCopiedStep] = useState<string | null>(null);
  const [seenKeys, setSeenKeys] = useState<Set<string> | null>(null);
  const [newKeys, setNewKeys] = useState<Set<string>>(new Set());
  useEffect(() => {
    try {
      const domain =
        initial.ok && initial.domainConnectAvailable
          ? initial.domains.find((item) => !item.verified)
          : undefined;
      if (domain && sessionStorage.getItem(`linkeh-domain-connect-${domain.id}`) === "started")
        setMethod("auto");
    } catch {
      // Setup remains available when browser storage is blocked.
    }
  }, [initial]);
  async function add() {
    setBusy(true);
    setMessage("");
    try {
      const result = await addCustomDomain(hostname, state.ok ? state.profileId : "");
      if (result.ok && state.ok) {
        setDetails(result.providerDetails);
        setState({
          ...state,
          domains: [...state.domains, { ...result.domain, createdAt: Date.now(), verified: false }],
        });
        setHostname("");
      } else if (!result.ok) setMessage(result.error);
    } catch {
      setMessage("Couldn’t add your domain. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  async function refresh(id: string) {
    setBusy(true);
    setMessage("");
    try {
      const result = await refreshCustomDomain(id, state.ok ? state.profileId : "");
      if (result.ok && state.ok) {
        setDetails(result.domain);
        try {
          sessionStorage.removeItem(`linkeh-domain-connect-${id}`);
        } catch {
          /* Browser storage is optional. */
        }
        setAutoNotice("");
        setState({
          ...state,
          domains: state.domains.map((d) =>
            d.id === id
              ? {
                  ...d,
                  verified: true,
                  status: result.domain.status === "active" ? "active" : "pending",
                }
              : d,
          ),
        });
      } else if (!result.ok) setMessage(result.error);
    } catch {
      setMessage("Couldn’t check your domain. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  async function connect(id: string) {
    setBusy(true);
    setMessage("");
    try {
      const result = await connectDomainDns(id, state.ok ? state.profileId : "");
      if (result.ok) {
        try {
          sessionStorage.setItem(`linkeh-domain-connect-${id}`, "started");
        } catch {
          /* Browser storage is optional. */
        }
        setMethod("auto");
        window.location.assign(result.url);
      } else {
        setMethod("manual");
        setAutoNotice(
          "Automatic setup isn’t available for this domain. Add the record below to continue.",
        );
      }
    } catch {
      setMethod("manual");
      setAutoNotice("Automatic setup isn’t available right now. Add the record below to continue.");
    } finally {
      setBusy(false);
    }
  }
  async function remove(id: string) {
    setBusy(true);
    setMessage("");
    try {
      const result = await removeCustomDomain(id, state.ok ? state.profileId : "");
      if (result.ok && state.ok) {
        setState({ ...state, domains: state.domains.filter((d) => d.id !== id) });
        setDetails(null);
        setMethod("choose");
        setAutoNotice("");
        try {
          sessionStorage.removeItem(`linkeh-domain-connect-${id}`);
        } catch {
          /* Browser storage is optional. */
        }
      } else if (!result.ok) setMessage(result.error);
    } catch {
      setMessage("Couldn’t remove your domain. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  const pendingId = state.ok
    ? state.domains.find((d) => !(d.status === "active" && d.verified))?.id
    : undefined;
  const profileId = state.ok ? state.profileId : "";
  const poll = useEffectEvent(async (id: string) => {
    try {
      const result = await pollCustomDomain(id, profileId);
      if (!result.ok) return;
      setDetails(result.domain);
      if (result.verified)
        setState((current) =>
          current.ok
            ? {
                ...current,
                domains: current.domains.map((d) =>
                  d.id === id
                    ? {
                        ...d,
                        verified: true,
                        status: result.domain.status === "active" ? "active" : "pending",
                      }
                    : d,
                ),
              }
            : current,
        );
    } catch {
      // The next tick or a manual check will retry.
    }
  });
  useEffect(() => {
    if (!pendingId || !details) return;
    const started = Date.now();
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - started > 20 * 60_000) return window.clearInterval(timer);
      void poll(pendingId);
    }, 10_000);
    return () => window.clearInterval(timer);
  }, [pendingId, details]);
  useEffect(() => {
    const keys = new Set((details?.records ?? []).map(recordKey));
    if (!details) return;
    if (seenKeys === null) return setSeenKeys(keys);
    const fresh = [...keys].filter((key) => !seenKeys.has(key));
    if (fresh.length) {
      setNewKeys((current) => new Set([...current, ...fresh]));
      setSeenKeys(new Set([...seenKeys, ...fresh]));
    }
  }, [details, seenKeys]);
  async function copyStep(stepId: string, records: DnsEntry[]) {
    const text = records
      .map((record) => `${record.type}\t${record.name}\t${record.value}`)
      .join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopiedStep(stepId);
      window.setTimeout(
        () => setCopiedStep((current) => (current === stepId ? null : current)),
        2000,
      );
    } catch {
      setMessage("Couldn’t copy. Select the records and copy them manually.");
    }
  }
  function downloadStep(
    domain: Domain,
    step: (typeof setupSteps)[number],
    index: number,
    records: DnsEntry[],
  ) {
    const label = `Step ${index + 1}, ${step.title}`;
    const url = URL.createObjectURL(
      new Blob([zoneFileText(domain.hostname, label, records)], { type: "text/dns;charset=utf-8" }),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${domain.hostname}-step-${index + 1}-${step.id}.zone`;
    anchor.click();
    URL.revokeObjectURL(url);
  }
  if (!setup) {
    const domain = state.ok ? state.domains[0] : undefined;
    return (
      <section className="mt-6 rounded-xl border border-line bg-surface p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold">Custom domain</h2>
            {!state.ok ? (
              <p className="mt-1 text-sm text-muted-foreground">
                Create a page before connecting a domain.
              </p>
            ) : domain ? (
              <>
                <p className="mt-2 break-all text-base font-medium">{domain.hostname}</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {!state.canAdd
                    ? "Paid access required; domain unavailable"
                    : domain.verified && domain.status === "active"
                      ? state.profileActive
                        ? "Connected and ready"
                        : "Connected; your page is unavailable"
                      : "Setup in progress"}
                </p>
              </>
            ) : (
              <p className="mt-1 text-sm leading-6 text-muted-foreground">
                Use a domain you own for your Linkeh page.
              </p>
            )}
          </div>
          <Link
            href={!state.ok ? "/dashboard/profile" : "/dashboard/domains/connect"}
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-accent px-4 text-sm font-medium text-accent-contrast"
          >
            {!state.ok
              ? "Create your page"
              : !state.canAdd && !domain
                ? "Preview custom domains"
                : domain
                  ? domain.verified && domain.status === "active"
                    ? "Manage domain"
                    : "Continue setup"
                  : "Connect a domain"}
          </Link>
        </div>
      </section>
    );
  }
  if (state.ok && !state.canAdd) {
    const domain = state.domains[0];
    return (
      <section>
        <PaidFeaturePreview feature="domains" />
        {domain && (
          <div className="mt-6 border-t border-line pt-5">
            <p className="break-all text-sm font-medium">{domain.hostname}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              You can disconnect this domain at any time.
            </p>
            <Button
              variant="destructive-ghost"
              className="mt-3"
              disabled={busy}
              onClick={() => void remove(domain.id)}
            >
              {busy ? "Removing…" : "Disconnect domain"}
            </Button>
          </div>
        )}
        {message && (
          <p role="status" className="mt-4 text-sm">
            {message}
          </p>
        )}
      </section>
    );
  }
  return (
    <section className="mt-6 overflow-hidden rounded-2xl border border-line bg-surface p-5 sm:p-7">
      {!state.ok ? (
        <div>
          <h2 className="text-base font-semibold">Create your page first</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            You’ll be able to connect a domain after you create a page.
          </p>
          <Link
            href="/dashboard/profile"
            className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-accent px-4 text-sm font-medium text-accent-contrast"
          >
            Create your page
          </Link>
        </div>
      ) : (
        <>
          {state.domains.length === 0 && (
            <>
              <div className="max-w-2xl">
                <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">
                  Make your page feel like yours.
                </h2>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  Have a domain? Connect an address you own so visitors can find your Linkeh page
                  there. Your Linkeh address will still work too.
                </p>
              </div>
              <div className="mt-5">
                <DomainIllustration />
              </div>
            </>
          )}
          {state.domains.length === 0 && (
            <div className="mt-6">
              <aside className="mb-6 rounded-xl border border-line bg-canvas p-4 sm:p-5">
                <h3 className="text-sm font-semibold">
                  Need a domain? We recommend Cloudflare Registrar.
                </h3>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">
                  You can buy a domain and manage its DNS with Cloudflare. Already have a domain?
                  Keep it with your current provider and connect it here.
                </p>
                <a
                  href="https://www.cloudflare.com/products/registrar/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-ink hover:text-muted-foreground"
                >
                  Explore Cloudflare Registrar <ArrowUpRight size={14} aria-hidden="true" />
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              </aside>
              <label htmlFor="custom-domain" className="text-sm font-medium">
                Domain address
              </label>
              <p className="mt-1 text-sm text-muted-foreground">
                Enter the address you want visitors to use, such as yourname.com or
                links.yourname.com.
              </p>
              <form
                className="mt-3 flex flex-col gap-2 sm:flex-row"
                onSubmit={(event) => {
                  event.preventDefault();
                  void add();
                }}
              >
                <Input
                  id="custom-domain"
                  className="editor-input min-w-0 flex-1"
                  inputMode="url"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  value={hostname}
                  onChange={(event) => setHostname(event.target.value)}
                  placeholder="links.yourname.com"
                />
                <Button type="submit" disabled={busy || !hostname.trim()}>
                  {busy ? "Adding…" : "Continue"}
                </Button>
              </form>
            </div>
          )}
          {state.domains.map((domain) => {
            const connected = domain.status === "active" && domain.verified;
            const dnsRecords = domainDnsRecords(domain, state.cnameTarget, details?.records);
            return (
              <article key={domain.id} className="mt-6 border-t border-line pt-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="break-all text-lg font-semibold tracking-tight">
                      {domain.hostname}
                    </h3>
                    <p
                      className={`mt-1 flex items-center gap-2 text-sm ${connected && state.profileActive ? "text-success" : "text-muted-foreground"}`}
                    >
                      <span
                        className={`size-1.5 rounded-full ${connected && state.profileActive ? "bg-success" : "bg-muted-foreground"}`}
                        aria-hidden="true"
                      />
                      {connected
                        ? state.profileActive
                          ? "Connected and ready"
                          : "Connected; your page is unavailable"
                        : domain.verified
                          ? "Waiting for connection"
                          : "Verification needed"}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2">
                    <Button
                      variant="destructive-ghost"
                      disabled={busy}
                      onClick={() => setRemoveId(domain.id)}
                    >
                      Remove
                    </Button>
                  </div>
                </div>
                <section
                  aria-label="DNS records"
                  className="mt-5 rounded-xl border border-line bg-canvas p-4 sm:p-5"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h4 className="text-sm font-semibold">DNS records</h4>
                    {details && (
                      <span className="text-xs text-muted-foreground">
                        {dnsRecords.length} {dnsRecords.length === 1 ? "record" : "records"}
                      </span>
                    )}
                  </div>
                  {details ? (
                    <>
                      <p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">
                        Work through the steps at your DNS provider. Each step has its own copy
                        button and zone file. Cloudflare issues some records in stages, so more may
                        appear here. We check automatically while this page is open.
                      </p>
                      {newKeys.size > 0 && (
                        <div
                          role="status"
                          className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-surface-raised p-3 text-sm text-ink"
                        >
                          <span>
                            Cloudflare issued {newKeys.size === 1 ? "a new record" : "new records"}.
                            Add {newKeys.size === 1 ? "it" : "them"} at your DNS provider too.
                          </span>
                          <Button variant="ghost" onClick={() => setNewKeys(new Set())}>
                            Dismiss
                          </Button>
                        </div>
                      )}
                      <ol className="mt-4 grid gap-6">
                        {setupSteps.map((step, index) => {
                          const records = dnsRecords.filter((record) =>
                            (step.purposes as readonly string[]).includes(
                              record.purpose ?? "other",
                            ),
                          );
                          return (
                            <li key={step.id} aria-label={`Step ${index + 1}: ${step.title}`}>
                              <div className="flex flex-wrap items-start justify-between gap-3">
                                <div className="min-w-0">
                                  <h5 className="text-sm font-semibold">
                                    Step {index + 1}: {step.title}
                                  </h5>
                                  <p className="mt-1 max-w-xl text-sm leading-6 text-muted-foreground">
                                    {step.description}
                                  </p>
                                </div>
                                {records.length > 0 && (
                                  <div className="flex shrink-0 flex-wrap gap-2">
                                    <Button
                                      variant="secondary"
                                      onClick={() => void copyStep(step.id, records)}
                                    >
                                      {copiedStep === step.id ? (
                                        <Check size={15} aria-hidden="true" />
                                      ) : (
                                        <Copy size={15} aria-hidden="true" />
                                      )}
                                      {copiedStep === step.id ? "Copied" : "Copy"}
                                    </Button>
                                    <Button
                                      variant="secondary"
                                      onClick={() => downloadStep(domain, step, index, records)}
                                    >
                                      <Download size={15} aria-hidden="true" />
                                      Zone file
                                    </Button>
                                  </div>
                                )}
                              </div>
                              <div className="mt-3 grid gap-3">
                                {records.map((record, recordIndex) => (
                                  <DnsRecord
                                    key={`${record.type}-${record.name}-${record.value}-${recordIndex}`}
                                    {...record}
                                    isNew={newKeys.has(recordKey(record))}
                                  />
                                ))}
                                {records.length === 0 && (
                                  <div
                                    role="status"
                                    className="rounded-xl border border-dashed border-line px-4 py-3 text-sm leading-6 text-muted-foreground"
                                  >
                                    Cloudflare hasn’t issued these records yet. They’ll appear here
                                    automatically, so keep this page open.
                                  </div>
                                )}
                              </div>
                            </li>
                          );
                        })}
                      </ol>
                    </>
                  ) : (
                    <div role="alert" className="mt-3 rounded-lg border border-danger/30 p-3">
                      <p className="text-sm text-ink">
                        {state.ok && state.providerDetailsError
                          ? state.providerDetailsError
                          : "The complete DNS record list is not available yet. Reload to try again."}
                      </p>
                      <Button
                        type="button"
                        variant="secondary"
                        className="mt-2"
                        onClick={() => window.location.reload()}
                      >
                        Reload DNS records
                      </Button>
                    </div>
                  )}
                </section>
                {!connected && (
                  <div className="mt-6">
                    {!domain.verified ? (
                      <section aria-label="Verify ownership" className="mt-2">
                        <h4 className="text-lg font-semibold tracking-tight">
                          Verify you own this domain
                        </h4>
                        {method === "choose" && (
                          <>
                            <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
                              First, we need to confirm the address belongs to you. If your DNS is
                              managed by Cloudflare, we can add the Linkeh ownership TXT record for
                              you. Add the other records from the list as well.
                            </p>
                            <div className="mt-5 flex flex-wrap gap-2">
                              <Button disabled={busy} onClick={() => void connect(domain.id)}>
                                <ShieldCheck size={16} aria-hidden="true" />
                                {busy ? "Checking availability…" : "Continue with Cloudflare"}
                              </Button>
                              <Button
                                variant="secondary"
                                disabled={busy}
                                onClick={() => {
                                  setMethod("manual");
                                  setMessage("");
                                }}
                              >
                                Set up manually
                              </Button>
                            </div>
                            <p className="mt-3 text-xs leading-5 text-muted-foreground">
                              Using another DNS provider? Choose manual setup.
                            </p>
                          </>
                        )}
                        {method === "auto" && (
                          <>
                            <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
                              Cloudflare added the Linkeh ownership TXT record. Add the remaining
                              certificate and routing records from the list, then check
                              verification. Approval alone doesn’t verify ownership.
                            </p>
                            <div className="mt-5 flex flex-wrap gap-2">
                              <Button disabled={busy} onClick={() => void refresh(domain.id)}>
                                {busy ? "Checking…" : "Check verification"}
                              </Button>
                              <Button
                                variant="secondary"
                                disabled={busy}
                                onClick={() => {
                                  setMethod("manual");
                                  setMessage("");
                                }}
                              >
                                Use manual setup
                              </Button>
                            </div>
                          </>
                        )}
                        {method === "manual" && (
                          <>
                            {autoNotice && (
                              <p
                                role="status"
                                className="mt-3 rounded-lg border border-line bg-surface-raised p-3 text-sm leading-6 text-ink"
                              >
                                {autoNotice}
                              </p>
                            )}
                            <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
                              Add all the records from the list. We’ll check automatically, or you
                              can check now.
                            </p>
                            <div className="mt-5 flex flex-wrap gap-2">
                              <Button disabled={busy} onClick={() => void refresh(domain.id)}>
                                {busy ? "Checking…" : "Check verification"}
                              </Button>
                              {state.ok && state.domainConnectAvailable && (
                                <Button
                                  variant="ghost"
                                  disabled={busy}
                                  onClick={() => {
                                    setMethod("choose");
                                    setMessage("");
                                    setAutoNotice("");
                                  }}
                                >
                                  Back
                                </Button>
                              )}
                            </div>
                          </>
                        )}
                      </section>
                    ) : (
                      <section aria-label="Connect domain" className="mt-2">
                        <h4 className="text-lg font-semibold tracking-tight">
                          Point your domain to Linkeh
                        </h4>
                        <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
                          Ownership verified. The full DNS record list is above. Check the
                          connection after saving any remaining records.
                        </p>
                        {!state.cnameTarget && (
                          <p className="mt-3 text-sm text-muted-foreground">
                            The connection target is not configured yet. Please try again later.
                          </p>
                        )}
                        <p className="mt-3 text-xs leading-5 text-muted-foreground">
                          DNS changes and the security certificate can take a little while to become
                          ready.
                        </p>
                        <Button
                          className="mt-5"
                          disabled={busy}
                          onClick={() => void refresh(domain.id)}
                        >
                          <Link2 size={15} aria-hidden="true" />
                          {busy ? "Checking…" : "Check connection"}
                        </Button>
                      </section>
                    )}
                  </div>
                )}
                {connected && (
                  <div className="mt-5 rounded-xl border border-line bg-canvas p-4 text-sm text-muted-foreground">
                    Your domain is connected.{" "}
                    <Button
                      variant="ghost"
                      disabled={busy}
                      onClick={() => void refresh(domain.id)}
                      className="min-h-11 px-2 font-medium text-ink hover:text-muted-foreground"
                    >
                      {busy ? "Checking…" : "Check connection"}
                    </Button>
                  </div>
                )}
                {details?.issues.map((issue, index) => (
                  <p key={`${issue.code}-${index}`} className="mt-3 text-sm text-muted-foreground">
                    {issue.message}
                  </p>
                ))}
              </article>
            );
          })}
          <Accordion className="mt-6 border-t border-line">
            <AccordionItem value="dns">
              <AccordionTrigger>Need help with DNS?</AccordionTrigger>
              <AccordionContent>
                <div className="mt-4 max-w-2xl space-y-4 text-sm leading-6 text-muted-foreground">
                  <p>
                    DNS records are settings that tell the internet what to do with your domain.
                    Your DNS provider may be different from the company where you bought it.
                  </p>
                  <ol className="list-decimal space-y-2 pl-5">
                    <li>
                      Sign in to the service that manages your domain’s DNS and open its DNS records
                      settings.
                    </li>
                    <li>
                      Add every record shown in the DNS records section above. The TXT record
                      verifies ownership, and the CNAME sends visitors to your Linkeh page. Return
                      here and check verification, then check the connection after it is verified.
                    </li>
                  </ol>
                  <p>
                    Some providers add your domain to the name automatically. For example, for{" "}
                    <code className="text-ink">links.example.com</code>, a provider may ask for{" "}
                    <code className="text-ink">links</code> rather than the full name. Use the
                    default or automatic TTL if asked.
                  </p>
                  <p>
                    DNS changes can take time to appear. If a check fails, confirm the record type,
                    name, and value, then try again later. An existing record at the same name can
                    conflict with a CNAME; check with your DNS provider before changing it.
                  </p>
                </div>
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="dnssec">
              <AccordionTrigger>What is DNSSEC?</AccordionTrigger>
              <AccordionContent>
                <div className="mt-4 max-w-2xl space-y-3 text-sm leading-6 text-muted-foreground">
                  <p>
                    DNSSEC is a separate security feature that helps visitors verify that DNS
                    answers for your domain are authentic. It is not the TXT or CNAME record used to
                    connect your Linkeh page.
                  </p>
                  <p>
                    If you choose to enable DNSSEC, follow your DNS provider’s instructions. If you
                    move DNS providers, follow their migration steps carefully; mismatched DNSSEC
                    settings can interrupt your website or email.
                  </p>
                  <div className="flex flex-wrap gap-x-5 gap-y-2">
                    <a
                      href="https://developers.cloudflare.com/registrar/get-started/enable-dnssec/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-ink hover:text-muted-foreground"
                    >
                      Cloudflare DNSSEC guide <ArrowUpRight size={13} aria-hidden="true" />
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                    <a
                      href="https://developers.cloudflare.com/dns/dnssec/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-ink hover:text-muted-foreground"
                    >
                      DNSSEC and changing providers <ArrowUpRight size={13} aria-hidden="true" />
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  </div>
                </div>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </>
      )}
      <ConfirmDialog
        open={removeId !== null}
        onOpenChange={(open) => {
          if (!open) setRemoveId(null);
        }}
        title="Remove custom domain?"
        description="This address will stop serving your page. Your Linkeh address will keep working."
        actionLabel="Remove domain"
        disabled={busy}
        onConfirm={() => {
          if (removeId) void remove(removeId);
          setRemoveId(null);
        }}
      />
      {message && (
        <p
          role="status"
          className="mt-4 rounded-xl border border-danger/20 bg-danger/10 p-3 text-sm text-danger"
        >
          {message}
        </p>
      )}
    </section>
  );
}
