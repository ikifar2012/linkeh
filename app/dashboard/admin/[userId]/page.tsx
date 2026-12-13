import { env } from "cloudflare:workers";
import Link from "next/link";
import { notFound } from "next/navigation";
import ExternalLink from "lucide-react/icons/external-link";
import { creatorAddress } from "@/lib/profile/address";
import { DashboardNumber } from "@/components/dashboard-number";
import { checkSupportDomain, getSupportAccount } from "@/lib/server/admin/support";

export const dynamic = "force-dynamic";
const date = (time: number) =>
  new Intl.DateTimeFormat("en-CA", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(new Date(time));

export default async function SupportAccountPage({
  params,
  searchParams,
}: {
  params: Promise<{ userId: string }>;
  searchParams: Promise<{ domain?: string }>;
}) {
  const { userId } = await params;
  const { domain } = await searchParams;
  const result = await getSupportAccount(userId);
  if (!result) notFound();
  const cnameTarget = (env as unknown as CloudflareEnv).CLOUDFLARE_CNAME_TARGET;
  const checked =
    typeof domain === "string" && result.pages.some((page) => page.domainId === domain)
      ? await checkSupportDomain(userId, domain)
      : null;
  return (
    <main className="mx-auto w-full max-w-5xl px-4 pb-12 pt-8 sm:px-6 lg:px-8 lg:pt-10">
      <Link
        href="/dashboard/admin"
        className="inline-flex min-h-11 items-center text-sm text-muted-foreground hover:text-ink"
      >
        Back to subscribers
      </Link>
      <header className="mt-6 border-b border-line pb-7">
        <p className="text-sm text-muted-foreground">Account support</p>
        <h1 className="mt-2 [overflow-wrap:anywhere] text-2xl font-semibold tracking-tight sm:text-3xl">
          {result.account.firstName && result.account.lastName
            ? `${result.account.firstName} ${result.account.lastName}`
            : (result.account.email ?? "No verified recovery email")}
        </h1>
        {result.account.firstName && result.account.lastName && result.account.email && (
          <p className="mt-2 [overflow-wrap:anywhere] text-sm text-muted-foreground">
            {result.account.email}
          </p>
        )}
        <p className="mt-2 [overflow-wrap:anywhere] text-sm text-muted-foreground">
          User ID: {result.account.id}
        </p>
        <p className="mt-2 text-sm text-muted-foreground">
          Joined {date(result.account.createdAt.getTime())} UTC
        </p>
      </header>
      <div className="mt-8">
        <h2 className="text-xl font-semibold">Pages and domains</h2>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">
          Review page configuration and investigate custom domain connections.
        </p>
      </div>
      <div className="mt-4 space-y-4">
        {result.pages.length === 0 && (
          <p className="rounded-2xl border border-line bg-surface p-5 text-sm text-muted-foreground">
            This account has no pages.
          </p>
        )}
        {result.pages.map((page) => (
          <article key={page.id} className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="[overflow-wrap:anywhere] text-lg font-medium">@{page.username}</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Page status: {page.status} ·{" "}
                  {page.publishedAt ? `Published ${date(page.publishedAt)} UTC` : "Not published"}
                </p>
              </div>
              <a
                href={creatorAddress(page.username, env.BASE_DOMAIN, env.APP_URL)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-line px-3 text-sm hover:bg-surface-raised"
              >
                Open page <ExternalLink size={14} aria-hidden="true" />
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </div>
            <div className="mt-5 grid gap-4 border-t border-line pt-5 text-sm grid-cols-[repeat(auto-fit,minmax(min(100%,16rem),1fr))]">
              <div>
                <p className="text-xs text-muted-foreground">Short links</p>
                <p className="mt-1">
                  <DashboardNumber value={page.activeShortLinkCount} /> active of{" "}
                  <DashboardNumber value={page.shortLinkCount} />
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Analytics collection</p>
                <p className="mt-1">{page.analyticsEnabled ? "Enabled" : "Disabled"}</p>
              </div>
            </div>
            <section
              className="mt-5 rounded-xl border border-line bg-canvas p-4"
              aria-label={`Custom domain for ${page.username}`}
            >
              <h4 className="font-medium">Custom domain</h4>
              {page.hostname ? (
                <>
                  <p className="mt-2 [overflow-wrap:anywhere] text-sm">{page.hostname}</p>
                  <p className="mt-2 text-sm text-muted-foreground">
                    Saved status: {page.domainStatus} · Ownership:{" "}
                    {page.domainVerifiedAt
                      ? `verified ${date(page.domainVerifiedAt)} UTC`
                      : "not verified"}
                  </p>
                  {page.domainCreatedAt && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      Added {date(page.domainCreatedAt)} UTC
                    </p>
                  )}
                  <p className="mt-2 text-xs leading-5 text-muted-foreground">
                    Saved status is the last recorded connection state. Check Cloudflare for the
                    current provider status.
                  </p>
                  {!page.domainVerifiedAt && (
                    <div className="mt-3 [overflow-wrap:anywhere] rounded-lg border border-line p-3 text-xs leading-5">
                      <p className="font-medium">Ownership TXT record</p>
                      <p className="mt-1">Name: _linkeh-verification.{page.hostname}</p>
                      <p>Value: linkeh-verify={page.domainId}</p>
                    </div>
                  )}
                  {page.domainVerifiedAt && cnameTarget && (
                    <p className="mt-3 [overflow-wrap:anywhere] text-xs text-muted-foreground">
                      CNAME target: {cnameTarget}
                    </p>
                  )}
                  <Link
                    href={`/dashboard/admin/${encodeURIComponent(userId)}?domain=${encodeURIComponent(page.domainId!)}`}
                    prefetch={false}
                    className="mt-4 inline-flex min-h-11 items-center rounded-lg border border-line px-3 text-sm font-medium hover:bg-surface-raised"
                  >
                    Check Cloudflare status
                  </Link>
                  {domain === page.domainId && checked && (
                    <div className="mt-4 border-t border-line pt-4 text-sm">
                      {"error" in checked ? (
                        <p className="text-danger">{checked.error}</p>
                      ) : (
                        <>
                          <p>
                            Cloudflare: {checked.status} · Certificate: {checked.certificate}
                          </p>
                          {checked.issues.length > 0 && (
                            <ul className="mt-3 list-disc space-y-1 pl-5 text-muted-foreground">
                              {checked.issues.map((issue, index) => (
                                <li key={`${issue.code}-${index}`}>{issue.message}</li>
                              ))}
                            </ul>
                          )}
                          {checked.records.length > 0 && (
                            <div className="mt-4">
                              <p className="font-medium">Provider DNS records</p>
                              <ul className="mt-2 space-y-2">
                                {checked.records.map((record, index) => (
                                  <li
                                    className="[overflow-wrap:anywhere] rounded-lg border border-line p-3 text-xs"
                                    key={`${record.type}-${record.name}-${index}`}
                                  >
                                    <span className="font-medium">{record.type}</span> {record.name}
                                    <br />
                                    {record.value}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                          <p className="mt-3 text-xs text-muted-foreground">
                            Live provider information was fetched for this request; it does not
                            update the saved status.
                          </p>
                        </>
                      )}
                    </div>
                  )}
                </>
              ) : (
                <p className="mt-2 text-sm text-muted-foreground">No custom domain connected.</p>
              )}
            </section>
          </article>
        ))}
      </div>
    </main>
  );
}
