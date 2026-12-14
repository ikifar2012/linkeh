import { Suspense } from "react";
import { Link2Icon } from "@/components/animated-icons/link-2";
import { PaletteIcon } from "@/components/animated-icons/palette";
import { UserIcon } from "@/components/animated-icons/user";
import { TrafficOverview } from "./analytics/traffic-overview";
import Link from "next/link";
import { env } from "cloudflare:workers";
import { headers } from "next/headers";
import { ArrowUpRightIcon as ArrowUpRight } from "@/components/ui/arrow-up-right";
import { loadAnalyticsOverview } from "./analytics/actions";
import { listCustomDomains } from "./domains/actions";
import { loadProfile } from "./profile/actions";
import { CopyLink } from "@/components/copy-link";
import { buttonVariants } from "@/components/ui/button";
import { PublicProfile } from "@/components/public-profile";

async function Activity({ data }: { data: ReturnType<typeof loadAnalyticsOverview> }) {
  const traffic = await data;
  return <TrafficOverview traffic={traffic?.enabled ? traffic : null} />;
}

export default async function DashboardPage() {
  const analytics = loadAnalyticsOverview();
  const [profile, domains] = await Promise.all([loadProfile(), listCustomDomains()]);
  const username = profile?.publishedUsername ?? profile?.username ?? "";
  const displayName = profile?.document.profile.displayName || "Your page";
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
  const status = profile?.draftRecovery
    ? "Draft needs attention"
    : pageUnavailable
      ? "Unavailable"
      : pageLive
        ? profile?.hasUnpublishedChanges
          ? "Changes ready to publish"
          : "Published"
        : username
          ? "Draft"
          : "Not set up";
  const needsSetup = !profile?.username || profile.draftRecovery || pageUnavailable;
  const action = profile?.draftRecovery
    ? "Recover draft"
    : pageUnavailable
      ? "Review page"
      : !profile?.username
        ? "Set up page"
        : !pageLive
          ? "Finish your page"
          : profile.hasUnpublishedChanges
            ? "Review changes"
            : "Edit page";
  const shortcuts = [
    {
      title: "Links & content",
      detail: "Add a link, image or social profile",
      href: "/dashboard/profile#blocks",
      Icon: Link2Icon,
    },
    {
      title: "Design",
      detail: "Change colors, type and layout",
      href: "/dashboard/profile#appearance",
      Icon: PaletteIcon,
    },
    {
      title: "Profile details",
      detail: "Edit your name, photo and bio",
      href: "/dashboard/profile#details",
      Icon: UserIcon,
    },
  ];
  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <span
              className={`size-2 rounded-full ${profile?.draftRecovery || pageUnavailable ? "bg-danger" : pageLive && !profile?.hasUnpublishedChanges ? "bg-success" : "bg-amber-300"}`}
            />
            {status}
          </p>
          <h1 className="mt-2 text-balance text-3xl font-semibold tracking-[-.045em] [overflow-wrap:anywhere] sm:text-4xl">
            {profile?.username ? displayName : "Create your first page"}
          </h1>
        </div>
        <Link href="/dashboard/profile" className={buttonVariants("primary")}>
          {action}
          <ArrowUpRight size={16} aria-hidden="true" />
        </Link>
      </header>
      {pageLive && profileHref && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-xl border border-line bg-surface px-4 py-2">
          <a
            href={profileHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 min-w-0 items-center gap-2 text-sm font-medium hover:underline"
          >
            <span className="truncate">{profileHref.replace(/^https?:\/\//, "")}</span>
            <ArrowUpRight size={15} aria-hidden="true" className="shrink-0" />
          </a>
          <CopyLink key={profileHref} url={profileHref} compact />
        </div>
      )}
      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(320px,1fr)]">
        <div className="grid min-w-0 gap-6">
          {needsSetup ? (
            <section className="studio-welcome rounded-2xl border border-line p-6">
              <h2 className="text-xl font-semibold tracking-tight">
                {profile?.draftRecovery
                  ? "Restore your draft"
                  : pageUnavailable
                    ? "This page is paused"
                    : "Start with your address"}
              </h2>
              <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">
                {profile?.draftRecovery
                  ? "Review recovery options before editing your saved page."
                  : pageUnavailable
                    ? "Reactivate your profile to make it visible again."
                    : "Choose a username, add your details and publish when you're ready."}
              </p>
              <Link href="/dashboard/profile" className={buttonVariants("secondary", "mt-5")}>
                {action}
              </Link>
            </section>
          ) : (
            <section aria-labelledby="edit-heading">
              <h2 id="edit-heading" className="mb-3 font-semibold tracking-tight">
                Edit your page
              </h2>
              <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
                {shortcuts.map(({ title, detail, href, Icon }) => (
                  <Link
                    key={href}
                    href={href}
                    className="studio-shortcut group flex items-center gap-3 p-4 sm:gap-4 sm:px-5"
                  >
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-surface-raised text-ink">
                      <Icon size={19} aria-hidden="true" className="pointer-events-none" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm font-medium">{title}</h3>
                      <p className="mt-0.5 text-xs leading-5 text-muted-foreground">{detail}</p>
                    </div>
                    <ArrowUpRight
                      size={16}
                      aria-hidden="true"
                      className="shrink-0 text-muted-foreground group-hover:text-ink"
                    />
                  </Link>
                ))}
              </div>
            </section>
          )}
          <section aria-label="Page activity" className="grid gap-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-semibold tracking-tight">Activity</h2>
              <Link
                href="/dashboard/analytics"
                className="inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground hover:text-ink"
              >
                View analytics <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
            </div>
            <Suspense
              fallback={
                <div
                  role="status"
                  className="min-h-52 rounded-2xl border border-line bg-surface p-6 text-sm text-muted-foreground motion-safe:animate-pulse"
                >
                  Loading activity…
                </div>
              }
            >
              <Activity data={analytics} />
            </Suspense>
          </section>
        </div>
        <aside
          aria-label="Page preview"
          className="studio-preview min-w-0 rounded-3xl border border-line p-5 sm:p-8 xl:sticky xl:top-8"
        >
          <div className="mx-auto w-full max-w-[390px]">
            <h2 className="mb-3 text-sm font-medium">
              {profile?.draftRecovery ? "Preview unavailable" : "Draft preview"}
            </h2>
            {profile?.draftRecovery ? (
              <p className="text-sm leading-6 text-muted-foreground">
                Your draft couldn’t be read. Review the recovery options to restore or import it.
              </p>
            ) : profile?.username ? (
              <div
                className="max-h-[min(68dvh,680px)] overflow-y-auto overscroll-contain rounded-[1.75rem] border border-white/10 shadow-xl [scrollbar-width:thin]"
                role="region"
                aria-label="Scroll your draft page"
                tabIndex={0}
              >
                <PublicProfile
                  preview
                  marketingHref="#"
                  profile={{
                    username: profile.username,
                    document: profile.document,
                    publishedAt: null,
                    analyticsEnabled: false,
                  }}
                />
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                Set up your page to see a preview here.
              </p>
            )}
          </div>
        </aside>
      </div>
      {activeDomain && linkehHref && (
        <p className="mt-5 text-xs leading-5 text-muted-foreground">
          Your Linkeh address still works:{" "}
          <a
            href={linkehHref}
            target="_blank"
            rel="noopener noreferrer"
            className="break-all font-medium text-ink hover:text-muted-foreground"
          >
            {linkehHref.replace(/^https?:\/\//, "")}
          </a>
        </p>
      )}
    </main>
  );
}
