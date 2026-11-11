import Link from "next/link";
import { env } from "cloudflare:workers";
import { headers } from "next/headers";
import { loadAnalytics } from "./analytics/actions";
import { loadBillingState } from "./billing/actions";
import { listCustomDomains } from "./domains/actions";
import { loadProfile } from "./profile/actions";
import { CopyLink } from "@/components/copy-link";

export default async function DashboardPage() {
  const [profile, billing, analytics, domains] = await Promise.all([
    loadProfile(),
    loadBillingState(),
    loadAnalytics(),
    listCustomDomains(),
  ]);
  const username = profile?.publishedUsername ?? profile?.username ?? "";
  const baseDomain = env.BASE_DOMAIN.toLowerCase();
  const host = (await headers()).get("host") ?? "";
  const localPort = /:(\d+)$/.exec(host)?.[1];
  const linkehHref = username
    ? baseDomain === "localhost"
      ? `http://${username}.localhost${localPort ? `:${localPort}` : ""}`
      : `https://${username}.${baseDomain}`
    : null;
  const activeDomain =
    profile?.published && domains.ok && domains.profileActive && domains.canAdd
      ? domains.domains.find((domain) => domain.status === "active" && domain.verified)
      : undefined;
  const profileHref = activeDomain ? `https://${activeDomain.hostname}` : linkehHref;
  const pageUnavailable = Boolean(profile?.published && domains.ok && !domains.profileActive);
  const pageLive = Boolean(profile?.published && !pageUnavailable);

  return (
    <main className="mx-auto max-w-6xl p-6 sm:p-10">
      <header className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="text-sm text-muted">Your studio</p>
          <h1 className="mt-2 text-3xl font-medium tracking-[-.06em]">Welcome back.</h1>
          <p className="mt-2 text-sm text-muted">
            Keep your page fresh and see how it is working for you.
          </p>
        </div>
        <Link
          href="/dashboard/profile"
          className="rounded-full bg-accent px-5 py-3 text-sm font-medium text-accent-contrast hover:bg-accent-hover"
        >
          Edit my page →
        </Link>
      </header>
      <section className="mt-9 grid gap-4 sm:grid-cols-3">
        <article className="rounded-3xl border border-line bg-surface p-6">
          <p className="text-sm text-muted">Your page</p>
          <p className="mt-4 text-xl font-medium tracking-[-.04em]">
            {pageUnavailable
              ? "Unavailable"
              : pageLive
                ? "Published"
                : username
                  ? "Draft"
                  : "Not set up"}
          </p>
          {pageUnavailable && (
            <p className="mt-2 text-sm leading-6 text-muted">
              Your page is currently unavailable. Your saved content is still here.
            </p>
          )}
          {profile?.hasUnpublishedChanges && (
            <p className="mt-2 text-sm text-muted">You have saved changes to publish.</p>
          )}
          {profileHref ? (
            <Link
              href={pageLive ? profileHref : "/dashboard/profile"}
              target={pageLive ? "_blank" : undefined}
              rel={pageLive ? "noopener noreferrer" : undefined}
              className="mt-5 inline-block break-all text-sm font-medium text-accent"
            >
              {pageLive
                ? `${profileHref.replace(/^https?:\/\//, "")} ↗`
                : "Continue editing your draft →"}
            </Link>
          ) : (
            <Link
              href="/dashboard/profile"
              className="mt-5 inline-block text-sm font-medium text-accent"
            >
              Set up your profile →
            </Link>
          )}
          {pageLive && profileHref && <CopyLink url={profileHref} compact />}
          {activeDomain && linkehHref && (
            <p className="mt-4 text-xs leading-5 text-muted">
              Your Linkeh address still works:{" "}
              <a
                href={linkehHref}
                target="_blank"
                rel="noopener noreferrer"
                className="break-all underline underline-offset-4 hover:text-foreground"
              >
                {linkehHref.replace(/^https?:\/\//, "")} ↗
              </a>
            </p>
          )}
        </article>
        <article className="rounded-3xl border border-line bg-surface p-6">
          <p className="text-sm text-muted">Page views · 30 days</p>
          <p className="mt-4 text-xl font-medium tracking-[-.04em]">
            {analytics?.enabled ? analytics.views30d.toLocaleString("en-US") : "Linkeh Pro"}
          </p>
          <Link
            href="/dashboard/analytics"
            className="mt-5 inline-block text-sm font-medium text-accent"
          >
            {analytics?.enabled ? "View analytics →" : "Explore analytics →"}
          </Link>
        </article>
        <article className="rounded-3xl border border-line bg-surface p-6">
          <p className="text-sm text-muted">Your plan</p>
          <p className="mt-4 text-xl font-medium tracking-[-.04em]">
            {billing?.plan === "pro" ? "Linkeh Pro" : "Free"}
          </p>
          <Link
            href="/dashboard/billing"
            className="mt-5 inline-block text-sm font-medium text-accent"
          >
            Manage plan →
          </Link>
        </article>
      </section>
      <section className="mt-8 rounded-3xl border border-line bg-surface p-7 sm:p-9">
        <p className="text-xs font-medium text-muted">Next step</p>
        <h2 className="mt-3 text-2xl font-medium tracking-[-.05em]">
          {pageUnavailable
            ? "Your page is currently unavailable."
            : pageLive
              ? "Your page is out in the world."
              : "Your page is waiting for you."}
        </h2>
        <p className="mt-2 max-w-lg text-sm leading-6 text-muted">
          {pageUnavailable
            ? "Your content is saved, but your page cannot be viewed while your profile is inactive."
            : pageLive
              ? "Add new links or refresh your details whenever you have something to share."
              : "Choose your link, add a little about yourself, and publish when you are ready to share it."}
        </p>
        <Link
          href="/dashboard/profile"
          className="mt-6 inline-flex rounded-full border border-line px-5 py-3 text-sm font-medium hover:bg-surface-raised"
        >
          Open profile editor →
        </Link>
      </section>
    </main>
  );
}
