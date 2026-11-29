import { DashboardNumber } from "@/components/dashboard-number";
import Link from "next/link";
import { env } from "cloudflare:workers";
import { headers } from "next/headers";
import ArrowUpRight from "lucide-react/icons/arrow-up-right";
import Eye from "lucide-react/icons/eye";
import MousePointer2 from "lucide-react/icons/mouse-pointer-2";
import Plus from "lucide-react/icons/plus";
import { loadAnalyticsOverview } from "./analytics/actions";
import { listCustomDomains } from "./domains/actions";
import { loadProfile } from "./profile/actions";
import { CopyLink } from "@/components/copy-link";
import { buttonVariants } from "@/components/ui/button";
import type { ProfileBlock } from "@/lib/profile/schema";
import { borderRadiusFor, fontFamilyFor } from "@/lib/profile/theme";

export default async function DashboardPage() {
  const [profile, analytics, domains] = await Promise.all([
    loadProfile(),
    loadAnalyticsOverview(),
    listCustomDomains(),
  ]);
  const username = profile?.publishedUsername ?? profile?.username ?? "";
  const displayName = profile?.document.profile.displayName || "Your page";
  const theme = profile?.document.theme;
  const foreground = theme?.foreground ?? "#F5F5F7";
  const background = theme?.background ?? "#101010";
  const avatarPosition = `${profile?.document.profile.avatarPosition?.x ?? 50}% ${profile?.document.profile.avatarPosition?.y ?? 20}%`;
  const mainLinks =
    profile?.document.blocks.filter(
      (block): block is Extract<ProfileBlock, { type: "link" }> =>
        block.enabled && block.type === "link" && !block.data.groupId,
    ) ?? [];
  const hasOtherLinks =
    profile?.document.blocks.some(
      (block) => block.enabled && block.type === "link" && Boolean(block.data.groupId),
    ) ?? false;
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
  const nextStep = profile?.draftRecovery
    ? {
        title: "Let’s protect your draft.",
        body: "Your saved draft needs attention. Review the available recovery options before editing.",
        action: "Review recovery options",
      }
    : pageUnavailable
      ? {
          title: "Your saved page is paused.",
          body: "Reactivate your profile to make it visible again.",
          action: "Review profile",
        }
      : pageLive && profile?.hasUnpublishedChanges
        ? {
            title: "Your updates are ready.",
            body: "Publish your saved changes to update the page visitors see.",
            action: "Review changes",
          }
        : pageLive
          ? {
              title: "Your page is out there.",
              body: "Add a link or refresh your details whenever there is something new to share.",
              action: "Add to your page",
            }
          : {
              title: "Start with the essentials.",
              body: "Choose your address, add a little about yourself, and publish when you are ready.",
              action: username ? "Finish your page" : "Set up your page",
            };

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-5">
        <div>
          <p className="text-sm text-muted-foreground">Creator studio</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-[-.04em]">Your page, at a glance.</h1>
        </div>
        <Link href="/dashboard/profile" className={buttonVariants("primary")}>
          Edit page <ArrowUpRight size={16} aria-hidden="true" />
        </Link>
      </header>

      <section className="grid overflow-hidden rounded-[1.75rem] bg-ink text-canvas shadow-sm lg:grid-cols-[1.1fr_0.9fr]">
        <div className="flex min-h-[240px] flex-col items-start justify-between gap-7 p-6 sm:p-9">
          <div>
            <div className="flex items-center gap-2 text-sm text-canvas/65">
              <span
                className={`size-2 rounded-full ${profile?.draftRecovery || pageUnavailable ? "bg-danger" : pageLive ? "bg-success" : "bg-canvas/40"}`}
              />
              {status}
            </div>
            <h2 className="mt-7 max-w-xl text-3xl font-semibold leading-tight tracking-[-.05em] sm:text-4xl">
              {nextStep.title}
            </h2>
            <p className="mt-3 max-w-md text-sm leading-6 text-canvas/70">{nextStep.body}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/dashboard/profile"
              className={buttonVariants("primary", "!bg-canvas !text-ink hover:!bg-canvas/85")}
            >
              {nextStep.action} <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
            {pageLive && profileHref && (
              <>
                <Link
                  href={profileHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonVariants("ghost", "!text-canvas hover:!bg-canvas/10")}
                >
                  View page <ArrowUpRight size={15} aria-hidden="true" />
                </Link>
                <CopyLink url={profileHref} compact />
              </>
            )}
          </div>
        </div>

        <div className="relative flex min-h-[220px] items-center justify-center overflow-hidden bg-accent px-6 py-8 sm:px-9">
          <div
            aria-hidden="true"
            className="absolute -right-20 -top-20 size-72 rounded-full border border-white/20"
          />
          <div
            aria-hidden="true"
            className="absolute -right-8 -top-8 size-48 rounded-full border border-white/20"
          />
          <div
            className="relative w-full max-w-sm overflow-hidden rounded-2xl border border-ink/10 p-5 shadow-xl shadow-ink/10"
            style={{
              background,
              color: foreground,
              fontFamily: theme ? fontFamilyFor(theme.font) : undefined,
            }}
          >
            <p className="mb-4 text-xs font-medium opacity-70">
              {profile?.draftRecovery ? "Preview unavailable" : "Draft preview"}
            </p>
            {profile?.draftRecovery ? (
              <p className="text-sm leading-6 opacity-75">
                Your draft couldn’t be read. Review the recovery options to restore or import it.
              </p>
            ) : (
              <>
                <div className="flex items-center gap-3">
                  {profile?.document.profile.avatar ? (
                    <span className="size-12 shrink-0 overflow-hidden rounded-full">
                      <img
                        src={profile.document.profile.avatar}
                        alt=""
                        className="size-full object-cover"
                        style={{
                          objectPosition: avatarPosition,
                          transformOrigin: avatarPosition,
                          scale: profile.document.profile.avatarZoom ?? 1,
                        }}
                      />
                    </span>
                  ) : (
                    <span
                      className="grid size-12 shrink-0 place-items-center rounded-full text-lg font-semibold"
                      style={{ background: `color-mix(in srgb, ${foreground} 10%, transparent)` }}
                    >
                      {displayName.slice(0, 1)}
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="truncate font-semibold tracking-tight">{displayName}</p>
                    <p className="truncate text-sm opacity-70">
                      {profile?.username ? `@${profile.username}` : "Choose your address"}
                    </p>
                  </div>
                </div>
                {profile?.document.profile.bio ? (
                  <p className="mt-4 line-clamp-2 whitespace-pre-wrap text-sm leading-5 opacity-75">
                    {profile.document.profile.bio}
                  </p>
                ) : (
                  <p className="mt-4 text-sm opacity-70">A little space for everything you are.</p>
                )}
                <div className="mt-5 space-y-2">
                  {mainLinks.slice(0, 2).map((block) => (
                    <div
                      key={block.id}
                      className="truncate border px-3 py-2 text-xs font-medium"
                      style={{
                        borderRadius: borderRadiusFor(block.style.radius ?? theme?.buttonStyle),
                        borderColor: `color-mix(in srgb, ${block.style.accent ?? foreground} 25%, transparent)`,
                        background:
                          block.style.background ??
                          `color-mix(in srgb, ${foreground} 7%, transparent)`,
                        color: block.style.foreground ?? foreground,
                        textAlign: block.style.alignment ?? "center",
                      }}
                    >
                      {block.data.title || "Untitled link"}
                    </div>
                  ))}
                  {mainLinks.length === 0 && (
                    <div
                      className="flex items-center justify-center gap-2 rounded-lg border border-dashed px-3 py-3 text-center text-xs opacity-70"
                      style={{ borderColor: `color-mix(in srgb, ${foreground} 25%, transparent)` }}
                    >
                      <Plus size={14} aria-hidden="true" />
                      {hasOtherLinks ? "No links in Main yet" : "Your links will appear here"}
                    </div>
                  )}
                </div>
                <p className="mt-4 text-center text-[10px] font-medium tracking-[.16em] opacity-60">
                  LINKEH
                </p>
              </>
            )}
          </div>
        </div>
      </section>

      <section aria-label="Recent activity" className="mt-5 grid gap-4 sm:grid-cols-2">
        <article className="flex items-center justify-between gap-4 rounded-xl border border-line bg-surface p-5 sm:p-6">
          <div>
            <p className="text-sm text-muted-foreground">
              Page views{" "}
              <span className="text-muted-foreground/70">
                {analytics?.enabled ? "/ last 30 days" : "/ no page yet"}
              </span>
            </p>
            <p className="mt-2 text-3xl font-semibold tracking-[-.04em]">
              {analytics?.enabled ? (
                <DashboardNumber value={analytics.views30d} animateOnMount />
              ) : (
                "—"
              )}
            </p>
          </div>
          <span className="grid size-11 place-items-center rounded-xl bg-accent/10 text-accent">
            <Eye size={19} aria-hidden="true" />
          </span>
        </article>
        <article className="flex items-center justify-between gap-4 rounded-xl border border-line bg-surface p-5 sm:p-6">
          <div>
            <p className="text-sm text-muted-foreground">
              Link clicks{" "}
              <span className="text-muted-foreground/70">
                {analytics?.enabled ? "/ last 30 days" : "/ no page yet"}
              </span>
            </p>
            <p className="mt-2 text-3xl font-semibold tracking-[-.04em]">
              {analytics?.enabled ? <DashboardNumber value={analytics.clicks30d} /> : "—"}
            </p>
          </div>
          <span className="grid size-11 place-items-center rounded-xl bg-accent/10 text-accent">
            <MousePointer2 size={19} aria-hidden="true" />
          </span>
        </article>
      </section>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line bg-surface px-5 py-4">
        <div>
          <p className="font-medium">Keep your page moving</p>
          <p className="mt-1 text-sm text-muted-foreground">
            See which links bring people back and where they come from.
          </p>
        </div>
        <Link
          href="/dashboard/analytics"
          className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-accent hover:text-accent-hover"
        >
          Open analytics <ArrowUpRight size={15} aria-hidden="true" />
        </Link>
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
